import type { LevelDef } from '../engine/types';

function activeCfg(raw: string): string {
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .join('\n');
}

export const level03Dhcp: LevelDef = {
  id: 3,
  key: 'dhcp',
  name: 'Server DHCP Otomatis',
  subtitle: 'isc-dhcp-server · Pool IP Lab Komputer',
  serviceLabel: 'ISC DHCP',
  color: 'amber',
  ip: '192.168.10.1',
  story:
    'Lab Komputer 1 memiliki 30 PC klien yang harus menerima IP otomatis pada jaringan 192.168.10.0/24 dengan rentang 192.168.10.50–192.168.10.150 dan gateway 192.168.10.1.',
  objectives: [
    {
      id: 'dhcp-pkg',
      text: 'Instal paket isc-dhcp-server',
      hints: [
        'Gunakan apt untuk memasang layanan DHCP server.',
        'Perintah: sudo apt install isc-dhcp-server',
      ],
      check: (s) => s.pkgs.has('isc-dhcp-server'),
    },
    {
      id: 'dhcp-iface',
      text: 'Atur INTERFACESv4="eth0" di /etc/default/isc-dhcp-server',
      hints: [
        'DHCP server perlu tahu interface jaringan mana yang mendengarkan permintaan klien.',
        'Edit /etc/default/isc-dhcp-server dengan sudo nano dan ubah menjadi INTERFACESv4="eth0"',
      ],
      check: (s) => /INTERFACESv4\s*=\s*"eth0"/.test(activeCfg(s.files['/etc/default/isc-dhcp-server'] ?? '')),
    },
    {
      id: 'dhcp-subnet',
      text: 'Konfigurasi subnet 192.168.10.0/24, range .50–.150, dan option routers 192.168.10.1 di /etc/dhcp/dhcpd.conf',
      hints: [
        'Jangan lupa titik koma (;) di akhir setiap baris opsi, kecuali kurung kurawal { dan }.',
        'Tambahkan blok: subnet 192.168.10.0 netmask 255.255.255.0 { range 192.168.10.50 192.168.10.150; option routers 192.168.10.1; }',
      ],
      check: (s) => {
        const cfg = activeCfg(s.files['/etc/dhcp/dhcpd.conf'] ?? '');
        return (
          /subnet\s+192\.168\.10\.0\s+netmask\s+255\.255\.255\.0/.test(cfg) &&
          /range\s+192\.168\.10\.50\s+192\.168\.10\.150\s*;/.test(cfg) &&
          /option\s+routers\s+192\.168\.10\.1\s*;/.test(cfg)
        );
      },
    },
    {
      id: 'dhcp-test',
      text: 'Uji sintaks konfigurasi dengan perintah sudo dhcpd -t',
      hints: [
        'Sebelum me-restart layanan DHCP, cek dulu sintaks dhcpd.conf.',
        'Jalankan: sudo dhcpd -t',
      ],
      check: (s) => Boolean(s.marks.dhcpd_checked),
    },
    {
      id: 'dhcp-svc',
      text: 'Jalankan layanan isc-dhcp-server hingga berstatus active',
      hints: [
        'Restart layanan isc-dhcp-server dengan systemctl.',
        'Jalankan: sudo systemctl restart isc-dhcp-server',
      ],
      check: (s) => {
        const snapCfg = activeCfg(s.running['isc-dhcp-server']?.configs['/etc/dhcp/dhcpd.conf'] ?? '');
        return (
          s.services['isc-dhcp-server'].active &&
          /range\s+192\.168\.10\.50\s+192\.168\.10\.150\s*;/.test(snapCfg)
        );
      },
    },
  ],
  tutorContext: {
    files: ['/etc/default/isc-dhcp-server', '/etc/dhcp/dhcpd.conf'],
    concepts: ['ISC DHCP', 'INTERFACESv4', 'subnet & netmask', 'range & option routers', 'dhcpd -t'],
  },
};
