import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialServerState, completeTabInput } from './shell/commands';
import { executeCommand } from './shell/executor';
import { calculateLevelScore, getRankFromScore, buildModuleProgressData } from './scoring';
import { LEVELS } from '../levels';
import { level01Ssh } from '../levels/01-ssh';
import { level02Ftp } from '../levels/02-ftp';
import { level03Dhcp } from '../levels/03-dhcp';
import { level04Dns } from '../levels/04-dns';
import { level05Mail } from '../levels/05-mail';
import { level06Web } from '../levels/06-web';
import { level07Db } from '../levels/07-db';

test('Shell permission & dangerous rm blocking', () => {
  const s0 = createInitialServerState();
  const r1 = executeCommand(s0, 'nano /etc/ssh/sshd_config');
  assert.equal(r1.exitCode, 1);
  assert.equal(r1.openEditor, undefined);
  assert.match(r1.output[0].text, /sudo/i);

  const r2 = executeCommand(s0, 'sudo rm -rf /');
  assert.equal(r2.exitCode, 1);
  assert.match(r2.output[0].text, /diblokir/i);
});

test('Shell pipes, redirection, && chains, and Tab completion', () => {
  const s0 = createInitialServerState();
  const r1 = executeCommand(s0, 'echo "baris satu" > catatan.txt && echo "baris dua" >> catatan.txt && cat catatan.txt | grep dua');
  assert.equal(r1.exitCode, 0);
  assert.equal(r1.output[0].text, 'baris dua');

  const tab = completeTabInput(r1.state, 'cat cata');
  assert.equal(tab.completed, 'cat catatan.txt ');
});

test('Level 1 (SSH) full walkthrough and config snapshot validation', () => {
  let s = createInitialServerState(level01Ssh.ip);
  s = executeCommand(s, 'sudo apt update && sudo apt install openssh-server').state;
  assert.equal(level01Ssh.objectives[0].check(s), true);

  // Edit config without restart -> service check still false
  s.files['/etc/ssh/sshd_config'] = s.files['/etc/ssh/sshd_config']
    .replace('#Port 22', 'Port 2222')
    .replace('#PermitRootLogin prohibit-password', 'PermitRootLogin no');
  assert.equal(level01Ssh.objectives[1].check(s), true);
  assert.equal(level01Ssh.objectives[2].check(s), true);
  assert.equal(level01Ssh.objectives[3].check(s), false);

  // Bad port validation
  const badState = { ...s, files: { ...s.files, ['/etc/ssh/sshd_config']: 'Port abc\n' } };
  const badRes = executeCommand(badState, 'sudo systemctl restart ssh');
  assert.equal(badRes.exitCode, 1);
  assert.equal(badRes.state.services.ssh.failed, true);

  // Valid restart
  s = executeCommand(s, 'sudo systemctl restart ssh').state;
  assert.equal(level01Ssh.objectives[3].check(s), true);

  // UFW + ssh test
  s = executeCommand(s, 'sudo ufw allow 2222/tcp && sudo ufw enable && ssh admin@localhost -p 2222').state;
  assert.equal(level01Ssh.objectives[4].check(s), true);
});

test('Level 2 (FTP) full walkthrough', () => {
  let s = createInitialServerState(level02Ftp.ip);
  s = executeCommand(s, 'sudo apt install vsftpd && sudo adduser siswa').state;
  s.files['/etc/vsftpd.conf'] = [
    'listen=NO',
    'anonymous_enable=NO',
    'local_enable=YES',
    'write_enable=YES',
  ].join('\n');
  s = executeCommand(s, 'sudo systemctl restart vsftpd && sudo systemctl enable vsftpd && ftp localhost').state;
  for (const obj of level02Ftp.objectives) {
    assert.equal(obj.check(s), true, `Failed objective: ${obj.text}`);
  }
});

test('Level 3 (DHCP) syntax error detection and full walkthrough', () => {
  let s = createInitialServerState(level03Dhcp.ip);
  s = executeCommand(s, 'sudo apt install isc-dhcp-server').state;

  // Missing semicolon error
  s.files['/etc/default/isc-dhcp-server'] = 'INTERFACESv4="eth0"\n';
  s.files['/etc/dhcp/dhcpd.conf'] = 'subnet 192.168.10.0 netmask 255.255.255.0 {\n  range 192.168.10.50 192.168.10.150\n}\n';
  const errCheck = executeCommand(s, 'sudo dhcpd -t');
  assert.equal(errCheck.exitCode, 1);
  assert.match(errCheck.output[0].text, /semicolon expected/i);

  // Valid config
  s.files['/etc/dhcp/dhcpd.conf'] = [
    'subnet 192.168.10.0 netmask 255.255.255.0 {',
    '  range 192.168.10.50 192.168.10.150;',
    '  option routers 192.168.10.1;',
    '}',
  ].join('\n');
  s = executeCommand(s, 'sudo dhcpd -t && sudo systemctl restart isc-dhcp-server').state;
  for (const obj of level03Dhcp.objectives) {
    assert.equal(obj.check(s), true, `Failed objective: ${obj.text}`);
  }
});

test('Level 4 (DNS) full walkthrough', () => {
  let s = createInitialServerState(level04Dns.ip);
  s = executeCommand(s, 'sudo apt install bind9').state;
  s.files['/etc/bind/named.conf.local'] = 'zone "smk.sch.id" {\n  type master;\n  file "/etc/bind/db.smk.sch.id";\n};';
  s.files['/etc/bind/db.smk.sch.id'] = [
    '$TTL 604800',
    '@ IN SOA ns.smk.sch.id. root.smk.sch.id. ( 2 604800 86400 2419200 604800 )',
    '@ IN NS ns.smk.sch.id.',
    '@ IN A 192.168.10.10',
    'www IN A 192.168.10.10',
  ].join('\n');
  s = executeCommand(
    s,
    'sudo named-checkconf && sudo named-checkzone smk.sch.id /etc/bind/db.smk.sch.id && sudo systemctl restart bind9 && nslookup www.smk.sch.id',
  ).state;
  for (const obj of level04Dns.objectives) {
    assert.equal(obj.check(s), true, `Failed objective: ${obj.text}`);
  }
});

test('Level 5 (Mail) full walkthrough', () => {
  let s = createInitialServerState(level05Mail.ip);
  s = executeCommand(s, 'sudo apt install postfix dovecot-imapd').state;
  s.files['/etc/postfix/main.cf'] = 'myhostname = mail.smk.sch.id\nmydomain = smk.sch.id\nhome_mailbox = Maildir/\n';
  s.files['/etc/dovecot/dovecot.conf'] = 'protocols = imap pop3\nmail_location = maildir:~/Maildir\n';
  s = executeCommand(s, 'sudo systemctl restart postfix && sudo systemctl restart dovecot && mail siswa@smk.sch.id').state;
  for (const obj of level05Mail.objectives) {
    assert.equal(obj.check(s), true, `Failed objective: ${obj.text}`);
  }
});

test('Level 6 (Web Apache) full walkthrough', () => {
  let s = createInitialServerState(level06Web.ip);
  s = executeCommand(s, 'sudo apt install apache2 && sudo mkdir -p /var/www/smk').state;
  s.files['/var/www/smk/index.html'] = '<h1>Portal SMK</h1>';
  s.files['/etc/apache2/sites-available/smk.conf'] =
    '<VirtualHost *:80>\n  ServerName portal.smk.sch.id\n  DocumentRoot /var/www/smk\n</VirtualHost>';
  s = executeCommand(s, 'sudo a2ensite smk.conf && sudo apache2ctl configtest && sudo systemctl restart apache2 && curl http://portal.smk.sch.id').state;
  for (const obj of level06Web.objectives) {
    assert.equal(obj.check(s), true, `Failed objective: ${obj.text}`);
  }
});

test('Level 7 (MariaDB & SQL) full walkthrough including multi-line SQL and error codes', () => {
  let s = createInitialServerState(level07Db.ip);
  s = executeCommand(s, 'sudo apt install mariadb-server && sudo systemctl start mariadb && sudo mysql_secure_installation').state;
  s = executeCommand(s, 'sudo mysql').state;
  assert.equal(s.mode, 'sql');

  // Error 1046 when no db selected
  const noDbRes = executeCommand(s, 'SHOW TABLES;');
  assert.match(noDbRes.output[0].text, /ERROR 1046/);

  // Multi-line SQL buffer
  s = executeCommand(s, 'CREATE DATABASE').state;
  assert.equal(s.sql.buffer, 'CREATE DATABASE');
  s = executeCommand(s, 'db_sekolah;').state;
  assert.equal(s.sql.buffer, '');

  s = executeCommand(s, "CREATE USER 'guru'@'localhost' IDENTIFIED BY 'tkj123';").state;
  s = executeCommand(s, "GRANT ALL PRIVILEGES ON db_sekolah.* TO 'guru'@'localhost'; FLUSH PRIVILEGES;").state;
  s = executeCommand(s, 'USE db_sekolah;').state;
  s = executeCommand(s, 'CREATE TABLE siswa (id INT, nama VARCHAR(50));').state;
  s = executeCommand(s, "INSERT INTO siswa (id, nama) VALUES (1, 'Rina');").state;
  const sel = executeCommand(s, 'SELECT * FROM siswa;');
  assert.equal(sel.exitCode, 0);
  assert.match(sel.output[0].text, /Rina/);

  for (const obj of level07Db.objectives) {
    assert.equal(obj.check(s), true, `Failed objective: ${obj.text}`);
  }

  s = executeCommand(s, 'exit').state;
  assert.equal(s.mode, 'sh');
});

test('Scoring & rank thresholds', () => {
  const perfect = calculateLevelScore({
    objectiveCount: 5,
    hintsUsed: 0,
    tutorTier3Count: 0,
    tutorSessions: 0,
    tutorMode: 'belajar',
    elapsedSeconds: 90,
  });
  assert.equal(perfect.total, 600);
  assert.equal(perfect.stars, 3);

  const penalized = calculateLevelScore({
    objectiveCount: 5,
    hintsUsed: 20,
    tutorTier3Count: 10,
    tutorSessions: 2,
    tutorMode: 'belajar',
    elapsedSeconds: 700,
  });
  assert.equal(penalized.total, 150); // floor 5 * 30
  assert.equal(penalized.stars, 1);

  assert.equal(getRankFromScore(0).title, 'Calon Teknisi');
  assert.equal(getRankFromScore(3600).title, 'Linux Master');
});

test('Service module progress chart data transformation', () => {
  const data = buildModuleProgressData(LEVELS, {
    1: { best: 600, stars: 3 },
    4: { best: 450, stars: 2 },
  });
  assert.equal(data.length, 7);
  assert.equal(data[0].module, 'SSH');
  assert.equal(data[0].completed, true);
  assert.equal(data[0].score, 600);
  assert.equal(data[0].stars, 3);
  assert.equal(data[1].module, 'FTP');
  assert.equal(data[1].completed, false);
  assert.equal(data[1].score, 0);
  assert.equal(data[3].module, 'DNS');
  assert.equal(data[3].completed, true);
  assert.equal(data[3].progressPct, 75);
});
