import type { TopicKey } from '../engine/types';

export interface ServiceMaterial {
  key: TopicKey;
  title: string;
  summary: string;
  workflow: string[];
  configPaths: string[];
  cheatSheet: { cmd: string; desc: string }[];
  commonErrors: string[];
}

export const SERVICE_MATERIALS: ServiceMaterial[] = [
  {
    key: 'ssh',
    title: 'SSH Server (OpenSSH)',
    summary:
      'Secure Shell (SSH) memungkinkan administrator mengendalikan server Linux dari jarak jauh secara terenkripsi. Untuk keamanan produksi, port bawaan 22 sering dipindah ke port lain dan login root langsung dimatikan.',
    workflow: [
      'Perbarui repositori dan instal openssh-server.',
      'Edit /etc/ssh/sshd_config: aktifkan Port 2222 (hapus tanda #) dan ubah PermitRootLogin menjadi no.',
      'Restart layanan ssh lewat systemctl agar konfigurasi baru aktif.',
      'Buka port baru di firewall ufw lalu uji koneksi dengan ssh -p 2222.',
    ],
    configPaths: ['/etc/ssh/sshd_config'],
    cheatSheet: [
      { cmd: 'sudo apt update && sudo apt install openssh-server', desc: 'Instal paket OpenSSH server' },
      { cmd: 'sudo nano /etc/ssh/sshd_config', desc: 'Edit port dan PermitRootLogin' },
      { cmd: 'sudo systemctl restart ssh', desc: 'Terapkan konfigurasi SSH baru' },
      { cmd: 'sudo ufw allow 2222/tcp && sudo ufw enable', desc: 'Buka port 2222 dan aktifkan firewall' },
      { cmd: 'ssh admin@localhost -p 2222', desc: 'Uji login SSH pada port kustom' },
    ],
    commonErrors: [
      'Lupa menghapus tanda pagar (#) di depan #Port 22 sehingga SSH masih berjalan di port 22.',
      'Mengedit sshd_config tetapi lupa menjalankan systemctl restart ssh.',
    ],
  },
  {
    key: 'ftp',
    title: 'FTP Server (vsftpd)',
    summary:
      'vsftpd (Very Secure FTP Daemon) digunakan untuk transfer file antar klien dan server. Pada lingkungan sekolah, akses anonim wajib dimatikan dan akun lokal diizinkan menulis file.',
    workflow: [
      'Instal paket vsftpd.',
      'Buat akun pengguna khusus menggunakan adduser.',
      'Edit /etc/vsftpd.conf: atur anonymous_enable=NO, local_enable=YES, write_enable=YES.',
      'Restart dan enable layanan vsftpd lalu uji dengan perintah ftp localhost.',
    ],
    configPaths: ['/etc/vsftpd.conf'],
    cheatSheet: [
      { cmd: 'sudo apt install vsftpd', desc: 'Instal daemon FTP' },
      { cmd: 'sudo adduser siswa', desc: 'Buat user lokal untuk FTP' },
      { cmd: 'sudo nano /etc/vsftpd.conf', desc: 'Atur opsi anonymous, local, dan write' },
      { cmd: 'sudo systemctl restart vsftpd && sudo systemctl enable vsftpd', desc: 'Restart & aktifkan saat boot' },
      { cmd: 'ftp localhost', desc: 'Uji koneksi ke server FTP' },
    ],
    commonErrors: [
      'Penulisan nilai boolean salah (harus huruf besar YES atau NO).',
      'Baris local_enable=YES atau write_enable=YES masih dikomentari dengan #.',
    ],
  },
  {
    key: 'dhcp',
    title: 'DHCP Server (isc-dhcp-server)',
    summary:
      'DHCP Server membagikan alamat IP, subnet mask, dan default gateway secara otomatis ke PC klien di jaringan lokal.',
    workflow: [
      'Instal paket isc-dhcp-server.',
      'Tentukan kartu jaringan pada INTERFACESv4="eth0" di /etc/default/isc-dhcp-server.',
      'Deklarasikan blok subnet, netmask, range, dan option routers di /etc/dhcp/dhcpd.conf.',
      'Validasi sintaks menggunakan dhcpd -t sebelum menjalankan layanan.',
    ],
    configPaths: ['/etc/default/isc-dhcp-server', '/etc/dhcp/dhcpd.conf'],
    cheatSheet: [
      { cmd: 'sudo apt install isc-dhcp-server', desc: 'Instal server DHCP' },
      { cmd: 'sudo nano /etc/default/isc-dhcp-server', desc: 'Set INTERFACESv4="eth0"' },
      { cmd: 'sudo nano /etc/dhcp/dhcpd.conf', desc: 'Atur blok subnet & range IP' },
      { cmd: 'sudo dhcpd -t', desc: 'Cek sintaks file konfigurasi DHCP' },
      { cmd: 'sudo systemctl restart isc-dhcp-server', desc: 'Jalankan layanan DHCP' },
    ],
    commonErrors: [
      'Lupa menuliskan tanda titik koma (;) di akhir baris range atau option routers.',
      'INTERFACESv4 masih kosong ("") sehingga daemon menolak mendengar interface.',
    ],
  },
  {
    key: 'dns',
    title: 'DNS Server (BIND9)',
    summary:
      'BIND9 menerjemahkan nama domain seperti www.smk.sch.id menjadi alamat IP server. Konfigurasi terdiri atas deklarasi zona di named.conf.local dan isi record di file zona.',
    workflow: [
      'Instal paket bind9.',
      'Tambahkan blok zone "smk.sch.id" di /etc/bind/named.conf.local.',
      'Salin template /etc/bind/db.local ke /etc/bind/db.smk.sch.id dan lengkapi SOA, NS, dan A record.',
      'Jalankan named-checkconf dan named-checkzone sebelum restart bind9.',
    ],
    configPaths: ['/etc/bind/named.conf.local', '/etc/bind/db.smk.sch.id'],
    cheatSheet: [
      { cmd: 'sudo apt install bind9', desc: 'Instal DNS server BIND9' },
      { cmd: 'sudo cp /etc/bind/db.local /etc/bind/db.smk.sch.id', desc: 'Salin template file zona' },
      { cmd: 'sudo named-checkconf', desc: 'Validasi sintaks named.conf' },
      { cmd: 'sudo named-checkzone smk.sch.id /etc/bind/db.smk.sch.id', desc: 'Validasi record file zona' },
      { cmd: 'nslookup www.smk.sch.id', desc: 'Uji resolusi domain' },
    ],
    commonErrors: [
      'Lupa tanda titik koma setelah kurung tutup }; pada blok zone di named.conf.local.',
      'File zona belum memiliki record SOA atau NS yang wajib ada.',
    ],
  },
  {
    key: 'mail',
    title: 'Mail Server (Postfix + Dovecot)',
    summary:
      'Postfix bertugas mengirim email antar server (SMTP port 25), sedangkan Dovecot melayani pengambilan email oleh klien (IMAP/POP3) menggunakan format penyimpanan Maildir.',
    workflow: [
      'Instal paket postfix dan dovecot-imapd.',
      'Atur myhostname, mydomain, dan home_mailbox = Maildir/ di /etc/postfix/main.cf.',
      'Aktifkan mail_location = maildir:~/Maildir di konfigurasi Dovecot.',
      'Restart postfix dan dovecot, lalu kirim email uji dengan perintah mail.',
    ],
    configPaths: ['/etc/postfix/main.cf', '/etc/dovecot/dovecot.conf'],
    cheatSheet: [
      { cmd: 'sudo apt install postfix dovecot-imapd', desc: 'Instal SMTP & IMAP server' },
      { cmd: 'sudo nano /etc/postfix/main.cf', desc: 'Atur domain dan Maildir Postfix' },
      { cmd: 'sudo nano /etc/dovecot/dovecot.conf', desc: 'Aktifkan mail_location Maildir' },
      { cmd: 'sudo systemctl restart postfix && sudo systemctl restart dovecot', desc: 'Jalankan kedua layanan' },
      { cmd: 'mail siswa@smk.sch.id', desc: 'Kirim email uji coba' },
    ],
    commonErrors: [
      'Format Maildir di Postfix lupa diakhiri garis miring (Maildir/).',
      'Baris mail_location di Dovecot masih bertanda # sehingga layanan gagal start.',
    ],
  },
  {
    key: 'web',
    title: 'Web Server (Apache2 VirtualHost)',
    summary:
      'Apache VirtualHost memungkinkan satu server melayani beberapa situs berbeda berdasarkan ServerName dan direktori DocumentRoot masing-masing.',
    workflow: [
      'Instal paket apache2.',
      'Buat folder dokumen /var/www/smk dan isi /var/www/smk/index.html.',
      'Buat file konfigurasi /etc/apache2/sites-available/smk.conf.',
      'Aktifkan situs dengan a2ensite smk.conf, cek apache2ctl configtest, restart apache2, lalu uji dengan curl.',
    ],
    configPaths: ['/etc/apache2/sites-available/smk.conf', '/var/www/smk/index.html'],
    cheatSheet: [
      { cmd: 'sudo apt install apache2', desc: 'Instal web server Apache2' },
      { cmd: 'sudo mkdir -p /var/www/smk', desc: 'Buat folder DocumentRoot situs' },
      { cmd: 'sudo a2ensite smk.conf', desc: 'Aktifkan konfigurasi VirtualHost' },
      { cmd: 'sudo apache2ctl configtest', desc: 'Periksa sintaks konfigurasi Apache' },
      { cmd: 'curl http://portal.smk.sch.id', desc: 'Uji respons HTTP dari terminal' },
    ],
    commonErrors: [
      'Sudah membuat file di sites-available tetapi lupa menjalankan sudo a2ensite.',
      'Direktori yang ditulis pada DocumentRoot belum dibuat dengan mkdir.',
    ],
  },
  {
    key: 'db',
    title: 'Database Server (MariaDB & SQL)',
    summary:
      'MariaDB menyimpan data terstruktur untuk aplikasi web. Praktik standar meliputi pengamanan awal, pembuatan database, pembuatan user dengan hak terbatas, dan manipulasi tabel SQL.',
    workflow: [
      'Instal mariadb-server dan jalankan layanan mariadb.',
      'Jalankan mysql_secure_installation untuk mengamankan akun root.',
      'Masuk ke konsol mysql, buat database dan user dengan GRANT PRIVILEGES + FLUSH PRIVILEGES.',
      'Pilih database dengan USE, buat tabel, masukkan baris (INSERT), dan verifikasi (SELECT).',
    ],
    configPaths: ['/etc/mysql/mariadb.conf.d/50-server.cnf'],
    cheatSheet: [
      { cmd: 'sudo apt install mariadb-server && sudo systemctl start mariadb', desc: 'Instal & jalankan MariaDB' },
      { cmd: 'sudo mysql_secure_installation', desc: 'Amankan instalasi awal database' },
      { cmd: 'sudo mysql', desc: 'Masuk ke prompt interaktif MariaDB' },
      { cmd: 'CREATE DATABASE db_sekolah;', desc: 'Buat database baru (di konsol SQL)' },
      { cmd: "GRANT ALL PRIVILEGES ON db_sekolah.* TO 'guru'@'localhost';", desc: 'Beri hak akses ke user' },
    ],
    commonErrors: [
      'Lupa menulis titik koma (;) di akhir pernyataan SQL.',
      'Menjalankan CREATE TABLE atau SELECT sebelum memilih database dengan perintah USE.',
    ],
  },
];

export const GENERAL_CHEATSHEET: { group: string; items: { cmd: string; desc: string }[] }[] = [
  {
    group: 'Navigasi & File',
    items: [
      { cmd: 'pwd / ls -la / cd <dir>', desc: 'Cek posisi, daftar file rinci, dan pindah direktori' },
      { cmd: 'cat <file> | grep <kata>', desc: 'Baca isi file dan saring baris tertentu' },
      { cmd: 'sudo nano <file>', desc: 'Edit file konfigurasi sistem dengan hak root' },
      { cmd: 'mkdir -p <dir> / cp / mv', desc: 'Buat folder bertingkat, salin, atau pindahkan file' },
    ],
  },
  {
    group: 'Layanan & Diagnostik',
    items: [
      { cmd: 'sudo systemctl restart <layanan>', desc: 'Muat ulang layanan setelah mengedit konfigurasi' },
      { cmd: 'systemctl status <layanan>', desc: 'Periksa apakah layanan active atau failed + pesan error' },
      { cmd: 'ss -tulpn', desc: 'Lihat port TCP yang sedang listening di server' },
      { cmd: 'tanya <pertanyaan>', desc: 'Kirim pertanyaan langsung ke AI Tutor dari terminal' },
    ],
  },
];
