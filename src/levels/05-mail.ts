import type { LevelDef } from '../engine/types';

function activeCfg(raw: string): string {
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .join('\n');
}

export const level05Mail: LevelDef = {
  id: 5,
  key: 'mail',
  name: 'Mail Server Postfix & Dovecot',
  subtitle: 'SMTP & IMAP · Format Maildir @smk.sch.id',
  serviceLabel: 'Postfix + Dovecot',
  color: 'rose',
  ip: '192.168.10.30',
  story:
    'Sekolah membangun sistem email internal @smk.sch.id. Konfigurasikan Postfix sebagai pengirim (SMTP) dan Dovecot sebagai penyedia kotak surat IMAP dengan format Maildir/.',
  objectives: [
    {
      id: 'mail-pkgs',
      text: 'Instal paket postfix dan dovecot-imapd',
      hints: [
        'Kamu bisa menginstal dua paket sekaligus dalam satu perintah sudo apt install.',
        'Jalankan: sudo apt install postfix dovecot-imapd',
      ],
      check: (s) => s.pkgs.has('postfix') && s.pkgs.has('dovecot-imapd'),
    },
    {
      id: 'mail-postfix',
      text: 'Atur myhostname = mail.smk.sch.id, mydomain = smk.sch.id, dan home_mailbox = Maildir/ di /etc/postfix/main.cf',
      hints: [
        'Buka /etc/postfix/main.cf dengan sudo nano dan hapus # pada mydomain serta home_mailbox.',
        'Pastikan tertulis: myhostname = mail.smk.sch.id, mydomain = smk.sch.id, home_mailbox = Maildir/',
      ],
      check: (s) => {
        const cfg = activeCfg(s.files['/etc/postfix/main.cf'] ?? '');
        return (
          /myhostname\s*=\s*mail\.smk\.sch\.id/.test(cfg) &&
          /mydomain\s*=\s*smk\.sch\.id/.test(cfg) &&
          /home_mailbox\s*=\s*Maildir\//.test(cfg)
        );
      },
    },
    {
      id: 'mail-dovecot',
      text: 'Aktifkan mail_location = maildir:~/Maildir di /etc/dovecot/dovecot.conf',
      hints: [
        'Buka /etc/dovecot/dovecot.conf (atau 10-mail.conf) lalu aktifkan baris mail_location.',
        'Hapus tanda # agar menjadi: mail_location = maildir:~/Maildir',
      ],
      check: (s) => {
        const combined = activeCfg(
          `${s.files['/etc/dovecot/dovecot.conf'] ?? ''}\n${s.files['/etc/dovecot/conf.d/10-mail.conf'] ?? ''}`,
        );
        return /mail_location\s*=\s*maildir:~\/Maildir/.test(combined);
      },
    },
    {
      id: 'mail-svc',
      text: 'Restart layanan postfix dan dovecot hingga keduanya berstatus active',
      hints: [
        'Restart kedua layanan menggunakan systemctl.',
        'Jalankan: sudo systemctl restart postfix && sudo systemctl restart dovecot',
      ],
      check: (s) => s.services.postfix.active && s.services.dovecot.active,
    },
    {
      id: 'mail-test',
      text: 'Kirim email uji coba dengan perintah mail siswa@smk.sch.id',
      hints: [
        'Gunakan perintah mail untuk menguji pengiriman lewat Postfix.',
        'Ketik: mail siswa@smk.sch.id',
      ],
      check: (s) => Boolean(s.marks.mail_sent),
    },
  ],
  tutorContext: {
    files: ['/etc/postfix/main.cf', '/etc/dovecot/dovecot.conf'],
    concepts: ['Postfix SMTP', 'Dovecot IMAP', 'Maildir format', 'myhostname & mydomain'],
  },
};
