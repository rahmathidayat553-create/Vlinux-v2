import type { LevelDef } from '../engine/types';

function activeCfg(raw: string): string {
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .join('\n');
}

export const level01Ssh: LevelDef = {
  id: 1,
  key: 'ssh',
  name: 'Remote Server Aman dengan SSH',
  subtitle: 'OpenSSH Server · Port Kustom & Keamanan Root',
  serviceLabel: 'OpenSSH',
  color: 'sky',
  ip: '192.168.10.10',
  story:
    'Server baru baru saja dipasang di lab TKJ. Kamu ditugaskan memasang layanan SSH dan mengamankannya dengan mengganti port default 22 ke 2222 serta melarang login langsung sebagai root.',
  objectives: [
    {
      id: 'ssh-pkg',
      text: 'Instal paket openssh-server menggunakan apt',
      hints: [
        'Jalankan pembaruan daftar paket lalu pasang openssh-server sebagai administrator (sudo).',
        'Perintah: sudo apt update && sudo apt install openssh-server',
      ],
      check: (s) => s.pkgs.has('openssh-server'),
    },
    {
      id: 'ssh-port',
      text: 'Ubah Port di /etc/ssh/sshd_config menjadi 2222 (hapus tanda #)',
      hints: [
        'Buka /etc/ssh/sshd_config dengan nano menggunakan sudo.',
        'Hapus tanda # di depan baris #Port 22 lalu ubah angkanya menjadi: Port 2222',
      ],
      check: (s) => /\bPort\s+2222\b/.test(activeCfg(s.files['/etc/ssh/sshd_config'] ?? '')),
    },
    {
      id: 'ssh-root',
      text: 'Atur PermitRootLogin no di /etc/ssh/sshd_config',
      hints: [
        'Cari baris PermitRootLogin di dalam /etc/ssh/sshd_config.',
        'Ubah menjadi baris aktif (tanpa #): PermitRootLogin no',
      ],
      check: (s) => /\bPermitRootLogin\s+no\b/i.test(activeCfg(s.files['/etc/ssh/sshd_config'] ?? '')),
    },
    {
      id: 'ssh-svc',
      text: 'Restart layanan ssh agar konfigurasi aktif (status active)',
      hints: [
        'Perubahan file konfigurasi baru berlaku setelah layanan di-restart dengan systemctl.',
        'Jalankan: sudo systemctl restart ssh',
      ],
      check: (s) =>
        s.services.ssh.active &&
        (s.running.ssh?.port ?? 22) === 2222 &&
        /\bPermitRootLogin\s+no\b/i.test(activeCfg(s.running.ssh?.configs['/etc/ssh/sshd_config'] ?? '')),
    },
    {
      id: 'ssh-test',
      text: 'Aktifkan firewall ufw, izinkan 2222/tcp, lalu uji dengan ssh admin@localhost -p 2222',
      hints: [
        'Gunakan sudo ufw allow 2222/tcp dan sudo ufw enable sebelum menguji koneksi SSH.',
        'Setelah ufw aktif, uji login lokal dengan: ssh admin@localhost -p 2222',
      ],
      check: (s) =>
        s.ufw.enabled &&
        (s.ufw.allow.has('2222/tcp') || s.ufw.allow.has('2222')) &&
        s.marks.ssh_tested === 'admin:2222',
    },
  ],
  tutorContext: {
    files: ['/etc/ssh/sshd_config'],
    concepts: ['OpenSSH', 'Port forwarding & hardening', 'PermitRootLogin', 'systemctl restart', 'UFW firewall'],
  },
};
