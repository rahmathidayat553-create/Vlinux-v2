import type { LevelDef } from '../engine/types';

export const level07Db: LevelDef = {
  id: 7,
  key: 'db',
  name: 'Database Server MariaDB & SQL',
  subtitle: 'MariaDB · Basis Data, Hak Akses & Kueri',
  serviceLabel: 'MariaDB',
  color: 'indigo',
  ip: '192.168.10.50',
  story:
    'Aplikasi sekolah membutuhkan database db_sekolah di MariaDB dan user khusus "guru" dengan hak penuh atas database tersebut. Amankan server lalu buat tabel siswa dan masukkan data awal.',
  objectives: [
    {
      id: 'db-pkg',
      text: 'Instal mariadb-server dan jalankan layanan mariadb (active)',
      hints: [
        'Instal mariadb-server lalu start atau restart layanan mariadb.',
        'Perintah: sudo apt install mariadb-server && sudo systemctl start mariadb',
      ],
      check: (s) => s.pkgs.has('mariadb-server') && s.services.mariadb.active,
    },
    {
      id: 'db-secure',
      text: 'Amankan instalasi dengan perintah sudo mysql_secure_installation',
      hints: [
        'Jalankan skrip pengamanan bawaan MariaDB.',
        'Ketik: sudo mysql_secure_installation',
      ],
      check: (s) => s.sql.secured,
    },
    {
      id: 'db-create',
      text: 'Masuk ke konsol mysql lalu buat database db_sekolah (CREATE DATABASE db_sekolah;)',
      hints: [
        'Masuk konsol SQL dengan perintah sudo mysql, lalu jalankan SQL diakhiri titik koma (;).',
        'Di prompt MariaDB>: CREATE DATABASE db_sekolah;',
      ],
      check: (s) => Boolean(s.sql.databases.db_sekolah),
    },
    {
      id: 'db-grant',
      text: "Buat user 'guru'@'localhost' dan berikan GRANT ALL PRIVILEGES ON db_sekolah.* lalu FLUSH PRIVILEGES;",
      hints: [
        'Buat akun guru dulu lalu berikan hak akses ke db_sekolah.* dan muat ulang hak akses.',
        "Jalankan: CREATE USER 'guru'@'localhost' IDENTIFIED BY 'tkj123'; GRANT ALL PRIVILEGES ON db_sekolah.* TO 'guru'@'localhost'; FLUSH PRIVILEGES;",
      ],
      check: (s) =>
        s.sql.users.some(
          (u) =>
            u.user === 'guru' &&
            u.grants.some((g) => /db_sekolah\.\*/i.test(g)),
        ),
    },
    {
      id: 'db-table',
      text: 'Pilih USE db_sekolah;, buat tabel siswa, lalu isi minimal 1 baris dengan INSERT INTO',
      hints: [
        'Gunakan USE db_sekolah; sebelum CREATE TABLE siswa (id INT, nama VARCHAR(50));.',
        "Contoh: USE db_sekolah; CREATE TABLE siswa (id INT, nama VARCHAR(50)); INSERT INTO siswa VALUES (1, 'Rina'); SELECT * FROM siswa;",
      ],
      check: (s) => {
        const tbl = s.sql.databases.db_sekolah?.tables.siswa;
        return Boolean(tbl && tbl.rows.length > 0);
      },
    },
  ],
  tutorContext: {
    files: ['/etc/mysql/mariadb.conf.d/50-server.cnf'],
    concepts: ['MariaDB', 'mysql_secure_installation', 'CREATE DATABASE & USER', 'GRANT PRIVILEGES', 'CREATE TABLE & INSERT'],
  },
};
