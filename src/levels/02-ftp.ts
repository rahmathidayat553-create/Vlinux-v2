import type { LevelDef } from '../engine/types';

function activeCfg(raw: string): string {
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .join('\n');
}

export const level02Ftp: LevelDef = {
  id: 2,
  key: 'ftp',
  name: 'File Server FTP dengan vsftpd',
  subtitle: 'vsftpd · Akun Lokal & Nonaktifkan Anonim',
  serviceLabel: 'vsftpd',
  color: 'emerald',
  ip: '192.168.10.20',
  story:
    'Tim desain sekolah membutuhkan server FTP lokal untuk mengunggah aset proyek. Buat pengguna khusus "siswa", matikan akses anonim, dan izinkan pengguna lokal menulis file.',
  objectives: [
    {
      id: 'ftp-pkg',
      text: 'Instal paket vsftpd',
      hints: [
        'Pasang paket server FTP menggunakan apt dengan sudo.',
        'Perintah: sudo apt install vsftpd',
      ],
      check: (s) => s.pkgs.has('vsftpd'),
    },
    {
      id: 'ftp-user',
      text: 'Buat akun pengguna Linux bernama siswa (adduser siswa)',
      hints: [
        'Membuat user baru di Linux membutuhkan hak root/sudo.',
        'Jalankan: sudo adduser siswa',
      ],
      check: (s) => s.users.has('siswa'),
    },
    {
      id: 'ftp-cfg',
      text: 'Atur anonymous_enable=NO, local_enable=YES, dan write_enable=YES di /etc/vsftpd.conf',
      hints: [
        'Buka /etc/vsftpd.conf dengan sudo nano dan periksa baris yang masih diawali #.',
        'Pastikan ketiga opsi aktif tanpa #: anonymous_enable=NO, local_enable=YES, write_enable=YES',
      ],
      check: (s) => {
        const cfg = activeCfg(s.files['/etc/vsftpd.conf'] ?? '');
        return (
          /anonymous_enable\s*=\s*NO/i.test(cfg) &&
          /local_enable\s*=\s*YES/i.test(cfg) &&
          /write_enable\s*=\s*YES/i.test(cfg)
        );
      },
    },
    {
      id: 'ftp-svc',
      text: 'Restart dan enable layanan vsftpd',
      hints: [
        'Restart layanan agar konfigurasi baru terbaca, lalu enable agar otomatis jalan saat boot.',
        'Jalankan: sudo systemctl restart vsftpd && sudo systemctl enable vsftpd',
      ],
      check: (s) => {
        const snapCfg = activeCfg(s.running.vsftpd?.configs['/etc/vsftpd.conf'] ?? '');
        return (
          s.services.vsftpd.active &&
          s.services.vsftpd.enabled &&
          /anonymous_enable\s*=\s*NO/i.test(snapCfg) &&
          /local_enable\s*=\s*YES/i.test(snapCfg) &&
          /write_enable\s*=\s*YES/i.test(snapCfg)
        );
      },
    },
    {
      id: 'ftp-test',
      text: 'Uji koneksi ke server FTP dengan perintah ftp localhost',
      hints: [
        'Setelah layanan vsftpd aktif, lakukan pengujian koneksi dari terminal.',
        'Ketik: ftp localhost',
      ],
      check: (s) => Boolean(s.marks.ftp_tested),
    },
  ],
  tutorContext: {
    files: ['/etc/vsftpd.conf'],
    concepts: ['vsftpd', 'anonymous_enable', 'local_enable & write_enable', 'adduser', 'systemctl enable'],
  },
};
