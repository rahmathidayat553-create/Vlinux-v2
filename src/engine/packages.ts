import type { ServiceName } from './types';

export interface PackageSpec {
  canonical: string;
  description: string;
  service?: ServiceName;
  dirs: string[];
  files: Record<string, string>;
}

export const PACKAGE_ALIASES: Record<string, string> = {
  ssh: 'openssh-server',
  openssh: 'openssh-server',
  'openssh-server': 'openssh-server',
  ftp: 'vsftpd',
  vsftpd: 'vsftpd',
  dhcp: 'isc-dhcp-server',
  dhcpd: 'isc-dhcp-server',
  'isc-dhcp-server': 'isc-dhcp-server',
  bind: 'bind9',
  bind9: 'bind9',
  dnsutils: 'dnsutils',
  postfix: 'postfix',
  dovecot: 'dovecot-imapd',
  'dovecot-imapd': 'dovecot-imapd',
  'dovecot-core': 'dovecot-imapd',
  apache: 'apache2',
  apache2: 'apache2',
  httpd: 'apache2',
  mariadb: 'mariadb-server',
  'mariadb-server': 'mariadb-server',
  'mysql-server': 'mariadb-server',
  mysql: 'mariadb-server',
  ufw: 'ufw',
  curl: 'curl',
  mailutils: 'mailutils',
};

export const PACKAGE_SPECS: Record<string, PackageSpec> = {
  'openssh-server': {
    canonical: 'openssh-server',
    description: 'OpenBSD Secure Shell server and client',
    service: 'ssh',
    dirs: ['/etc/ssh'],
    files: {
      '/etc/ssh/sshd_config': [
        '# Konfigurasi OpenSSH Daemon — Vlinux',
        '# Ubah Port dan PermitRootLogin sesuai kebijakan keamanan',
        '#Port 22',
        'AddressFamily any',
        'ListenAddress 0.0.0.0',
        '#PermitRootLogin prohibit-password',
        'PasswordAuthentication yes',
        'PubkeyAuthentication yes',
        'UsePAM yes',
        'X11Forwarding no',
      ].join('\n'),
    },
  },
  vsftpd: {
    canonical: 'vsftpd',
    description: 'Very Secure FTP Daemon',
    service: 'vsftpd',
    dirs: ['/etc', '/srv/ftp'],
    files: {
      '/etc/vsftpd.conf': [
        '# Konfigurasi vsftpd — Vlinux',
        'listen=NO',
        'listen_ipv6=YES',
        'anonymous_enable=YES',
        '#local_enable=YES',
        '#write_enable=YES',
        'dirmessage_enable=YES',
        'use_localtime=YES',
        'xferlog_enable=YES',
        'connect_from_port_20=YES',
        'secure_chroot_dir=/var/run/vsftpd/empty',
      ].join('\n'),
    },
  },
  'isc-dhcp-server': {
    canonical: 'isc-dhcp-server',
    description: 'ISC DHCP server for automatic IP address assignment',
    service: 'isc-dhcp-server',
    dirs: ['/etc/dhcp', '/etc/default'],
    files: {
      '/etc/default/isc-dhcp-server': [
        '# Konfigurasi interface isc-dhcp-server',
        'INTERFACESv4=""',
        'INTERFACESv6=""',
      ].join('\n'),
      '/etc/dhcp/dhcpd.conf': [
        '# Konfigurasi ISC DHCP Server — Vlinux',
        'option domain-name "smk.sch.id";',
        'option domain-name-servers 192.168.10.10;',
        'default-lease-time 600;',
        'max-lease-time 7200;',
        'ddns-update-style none;',
        '',
        '# Tambahkan blok subnet di bawah ini:',
        '# subnet 192.168.10.0 netmask 255.255.255.0 {',
        '#   range 192.168.10.50 192.168.10.150;',
        '#   option routers 192.168.10.1;',
        '# }',
      ].join('\n'),
    },
  },
  bind9: {
    canonical: 'bind9',
    description: 'Internet Domain Name Server (BIND 9)',
    service: 'bind9',
    dirs: ['/etc/bind'],
    files: {
      '/etc/bind/named.conf': [
        '// Konfigurasi utama BIND9',
        'include "/etc/bind/named.conf.options";',
        'include "/etc/bind/named.conf.local";',
      ].join('\n'),
      '/etc/bind/named.conf.options': [
        'options {',
        '  directory "/var/cache/bind";',
        '  recursion yes;',
        '  allow-query { any; };',
        '  listen-on { any; };',
        '};',
      ].join('\n'),
      '/etc/bind/named.conf.local': [
        '// Deklarasikan zona lokal di sini',
        '// Contoh:',
        '// zone "smk.sch.id" {',
        '//   type master;',
        '//   file "/etc/bind/db.smk.sch.id";',
        '// };',
      ].join('\n'),
      '/etc/bind/db.local': [
        '$TTL\t604800',
        '@\tIN\tSOA\tlocalhost. root.localhost. (',
        '\t\t\t      2\t\t; Serial',
        '\t\t\t 604800\t\t; Refresh',
        '\t\t\t  86400\t\t; Retry',
        '\t\t\t2419200\t\t; Expire',
        '\t\t\t 604800 )\t; Negative Cache TTL',
        ';',
        '@\tIN\tNS\tlocalhost.',
        '@\tIN\tA\t127.0.0.1',
      ].join('\n'),
    },
  },
  postfix: {
    canonical: 'postfix',
    description: 'High-performance Mail Transport Agent (SMTP)',
    service: 'postfix',
    dirs: ['/etc/postfix'],
    files: {
      '/etc/postfix/main.cf': [
        '# Konfigurasi Postfix SMTP — Vlinux',
        'smtpd_banner = $myhostname ESMTP $mail_name',
        'biff = no',
        'append_dot_mydomain = no',
        'myhostname = vlinux.localdomain',
        '#mydomain = smk.sch.id',
        'myorigin = /etc/mailname',
        'mydestination = $myhostname, localhost.localdomain, localhost',
        'inet_interfaces = all',
        'inet_protocols = ipv4',
        '#home_mailbox = Maildir/',
      ].join('\n'),
    },
  },
  'dovecot-imapd': {
    canonical: 'dovecot-imapd',
    description: 'Secure IMAP and POP3 server',
    service: 'dovecot',
    dirs: ['/etc/dovecot', '/etc/dovecot/conf.d'],
    files: {
      '/etc/dovecot/dovecot.conf': [
        '# Konfigurasi Dovecot — Vlinux',
        'protocols = imap pop3',
        'listen = *',
        '#mail_location = maildir:~/Maildir',
        'disable_plaintext_auth = no',
      ].join('\n'),
      '/etc/dovecot/conf.d/10-mail.conf': [
        '# Lokasi penyimpanan kotak surat Dovecot',
        '#mail_location = maildir:~/Maildir',
      ].join('\n'),
    },
  },
  apache2: {
    canonical: 'apache2',
    description: 'Apache HTTP Server',
    service: 'apache2',
    dirs: [
      '/etc/apache2',
      '/etc/apache2/sites-available',
      '/etc/apache2/sites-enabled',
      '/var/www',
      '/var/www/html',
    ],
    files: {
      '/etc/apache2/apache2.conf': [
        'ServerRoot "/etc/apache2"',
        'Timeout 300',
        'KeepAlive On',
        'IncludeOptional sites-enabled/*.conf',
      ].join('\n'),
      '/etc/apache2/sites-available/000-default.conf': [
        '<VirtualHost *:80>',
        '  ServerAdmin webmaster@localhost',
        '  DocumentRoot /var/www/html',
        '</VirtualHost>',
      ].join('\n'),
      '/etc/apache2/sites-enabled/000-default.conf':
        '@link:/etc/apache2/sites-available/000-default.conf',
      '/var/www/html/index.html':
        '<!doctype html><html><body><h1>Apache2 Default Page</h1><p>It works!</p></body></html>',
    },
  },
  'mariadb-server': {
    canonical: 'mariadb-server',
    description: 'MariaDB database server',
    service: 'mariadb',
    dirs: ['/etc/mysql', '/etc/mysql/mariadb.conf.d'],
    files: {
      '/etc/mysql/mariadb.conf.d/50-server.cnf': [
        '[mysqld]',
        'user = mysql',
        'port = 3306',
        'bind-address = 127.0.0.1',
        'datadir = /var/lib/mysql',
      ].join('\n'),
    },
  },
  ufw: {
    canonical: 'ufw',
    description: 'Uncomplicated Firewall',
    dirs: ['/etc/ufw'],
    files: {},
  },
  curl: {
    canonical: 'curl',
    description: 'Command line tool for transferring data with URLs',
    dirs: [],
    files: {},
  },
  dnsutils: {
    canonical: 'dnsutils',
    description: 'Clients provided with BIND (dig, nslookup)',
    dirs: [],
    files: {},
  },
  mailutils: {
    canonical: 'mailutils',
    description: 'GNU mailutils utilities for sending mail',
    dirs: [],
    files: {},
  },
};

export function resolvePackageName(input: string): string | null {
  const key = input.trim().toLowerCase();
  return PACKAGE_ALIASES[key] ?? null;
}
