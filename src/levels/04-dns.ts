import type { LevelDef } from '../engine/types';

export const level04Dns: LevelDef = {
  id: 4,
  key: 'dns',
  name: 'Domain Name System dengan Bind9',
  subtitle: 'BIND9 · Zona Forward smk.sch.id',
  serviceLabel: 'BIND9 DNS',
  color: 'violet',
  ip: '192.168.10.10',
  story:
    'Sekolah ingin domain internal smk.sch.id dan subdomain www.smk.sch.id bisa diakses seluruh warga sekolah mengarah ke IP 192.168.10.10.',
  objectives: [
    {
      id: 'dns-pkg',
      text: 'Instal paket bind9',
      hints: [
        'Pasang paket server DNS BIND9 menggunakan apt.',
        'Perintah: sudo apt install bind9',
      ],
      check: (s) => s.pkgs.has('bind9'),
    },
    {
      id: 'dns-local',
      text: 'Deklarasikan zone "smk.sch.id" (type master; file "/etc/bind/db.smk.sch.id";) di /etc/bind/named.conf.local',
      hints: [
        'Edit /etc/bind/named.conf.local dan perhatikan tanda titik koma di setiap baris serta setelah tutup kurung };.',
        'Isi: zone "smk.sch.id" { type master; file "/etc/bind/db.smk.sch.id"; };',
      ],
      check: (s) => {
        const raw = s.files['/etc/bind/named.conf.local'] ?? '';
        const clean = raw
          .split('\n')
          .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('#'))
          .join(' ');
        return (
          /zone\s+"smk\.sch\.id"/.test(clean) &&
          /type\s+master\s*;/.test(clean) &&
          /file\s+"\/etc\/bind\/db\.smk\.sch\.id"\s*;/.test(clean)
        );
      },
    },
    {
      id: 'dns-zone',
      text: 'Buat file zona /etc/bind/db.smk.sch.id berisi SOA, NS, dan A record ke 192.168.10.10',
      hints: [
        'Kamu bisa menyalin /etc/bind/db.local ke /etc/bind/db.smk.sch.id lalu mengeditnya dengan nano.',
        'Pastikan ada record SOA, NS, @ IN A 192.168.10.10, dan www IN A 192.168.10.10.',
      ],
      check: (s) => {
        const z = s.files['/etc/bind/db.smk.sch.id'] ?? '';
        return (
          /\bSOA\b/.test(z) &&
          /\bNS\b/.test(z) &&
          /www\s+(?:IN\s+)?A\s+192\.168\.10\.10/.test(z)
        );
      },
    },
    {
      id: 'dns-check',
      text: 'Validasi dengan named-checkconf dan named-checkzone smk.sch.id /etc/bind/db.smk.sch.id',
      hints: [
        'Jalankan kedua alat verifikasi BIND9 untuk memastikan tidak ada error sintaks.',
        'Perintah: sudo named-checkconf && sudo named-checkzone smk.sch.id /etc/bind/db.smk.sch.id',
      ],
      check: (s) => Boolean(s.marks.named_checkconf) && s.marks.named_checkzone === 'smk.sch.id',
    },
    {
      id: 'dns-svc',
      text: 'Restart layanan bind9 dan uji resolusi dengan nslookup atau dig www.smk.sch.id',
      hints: [
        'Restart bind9 dengan systemctl, lalu uji menggunakan nslookup www.smk.sch.id.',
        'Jalankan: sudo systemctl restart bind9 && nslookup www.smk.sch.id',
      ],
      check: (s) => s.services.bind9.active && Boolean(s.marks.dns_tested),
    },
  ],
  tutorContext: {
    files: ['/etc/bind/named.conf.local', '/etc/bind/db.smk.sch.id'],
    concepts: ['BIND9', 'named.conf.local', 'SOA & NS record', 'A record', 'named-checkconf & named-checkzone'],
  },
};
