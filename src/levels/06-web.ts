import type { LevelDef } from '../engine/types';

export const level06Web: LevelDef = {
  id: 6,
  key: 'web',
  name: 'Web Server Apache VirtualHost',
  subtitle: 'Apache2 · Hosting portal.smk.sch.id',
  serviceLabel: 'Apache2',
  color: 'cyan',
  ip: '192.168.10.40',
  story:
    'Portal berita sekolah portal.smk.sch.id akan dipublikasikan. Siapkan direktori web khusus di /var/www/smk, buat konfigurasi VirtualHost smk.conf, aktifkan situsnya, dan uji via curl.',
  objectives: [
    {
      id: 'web-pkg',
      text: 'Instal paket apache2',
      hints: [
        'Pasang web server Apache2 menggunakan apt.',
        'Perintah: sudo apt install apache2',
      ],
      check: (s) => s.pkgs.has('apache2'),
    },
    {
      id: 'web-root',
      text: 'Buat direktori /var/www/smk dan file /var/www/smk/index.html',
      hints: [
        'Gunakan sudo mkdir -p /var/www/smk lalu buat index.html dengan sudo nano /var/www/smk/index.html.',
        'Isi /var/www/smk/index.html dengan tag HTML, misalnya <h1>Portal SMK</h1>',
      ],
      check: (s) =>
        s.dirs.has('/var/www/smk') &&
        Boolean((s.files['/var/www/smk/index.html'] ?? '').trim().length > 0),
    },
    {
      id: 'web-vhost',
      text: 'Buat VirtualHost /etc/apache2/sites-available/smk.conf dengan ServerName portal.smk.sch.id dan DocumentRoot /var/www/smk',
      hints: [
        'Buat file smk.conf di /etc/apache2/sites-available/ memakai sudo nano.',
        'Isi blok <VirtualHost *:80> dengan ServerName portal.smk.sch.id dan DocumentRoot /var/www/smk lalu tutup dengan </VirtualHost>.',
      ],
      check: (s) => {
        const cfg = s.files['/etc/apache2/sites-available/smk.conf'] ?? '';
        return (
          /<VirtualHost\s+[^>]+>/i.test(cfg) &&
          /<\/VirtualHost>/i.test(cfg) &&
          /ServerName\s+portal\.smk\.sch\.id/i.test(cfg) &&
          /DocumentRoot\s+\/var\/www\/smk/i.test(cfg)
        );
      },
    },
    {
      id: 'web-enable',
      text: 'Aktifkan situs dengan sudo a2ensite smk.conf dan uji dengan sudo apache2ctl configtest',
      hints: [
        'Situs di sites-available belum aktif sampai dibuat symlink ke sites-enabled lewat a2ensite.',
        'Jalankan: sudo a2ensite smk.conf && sudo apache2ctl configtest',
      ],
      check: (s) => Boolean(s.files['/etc/apache2/sites-enabled/smk.conf']),
    },
    {
      id: 'web-test',
      text: 'Restart apache2 dan uji akses menggunakan curl http://portal.smk.sch.id',
      hints: [
        'Restart layanan apache2 agar VirtualHost baru aktif, lalu panggil dengan curl.',
        'Jalankan: sudo systemctl restart apache2 && curl http://portal.smk.sch.id',
      ],
      check: (s) => s.services.apache2.active && Boolean(s.marks.web_tested),
    },
  ],
  tutorContext: {
    files: ['/etc/apache2/sites-available/smk.conf', '/var/www/smk/index.html'],
    concepts: ['Apache VirtualHost', 'DocumentRoot', 'a2ensite', 'apache2ctl configtest', 'curl'],
  },
};
