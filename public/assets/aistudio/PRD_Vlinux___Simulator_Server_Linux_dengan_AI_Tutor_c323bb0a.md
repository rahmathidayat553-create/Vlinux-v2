# PRD Vlinux — Simulator Server Linux dengan AI Tutor

Nov 28, 2026 · @Rahmat Hidayat

## 1. Ringkasan produk

Vlinux adalah simulator server Linux berbasis web untuk siswa SMK jurusan TKJ/ASJ, dibangun ulang dari prototype SysAdmin Quest menjadi aplikasi TypeScript + React tanpa database, dengan AI tutor interaktif bertenaga Gemini API.

**Masalah.** Praktik administrasi server butuh VM atau lab fisik. Banyak sekolah punya perangkat terbatas, siswa takut "merusak" server, dan guru tidak bisa mendampingi 36 siswa sekaligus saat mereka buntu.

**Solusi.** Terminal Linux simulasi yang berjalan sepenuhnya di peramban. Siswa mengetik perintah sungguhan (`sudo`, `apt`, `nano`, `systemctl`) untuk mengonfigurasi 7 layanan jaringan dalam format game berlevel. AI tutor membaca konteks terminal siswa dan membimbing dengan pertanyaan, bukan sekadar memberi jawaban.

**Dasar dari prototype (sudah terbukti jalan):**

- 7 level: SSH, FTP (vsftpd), DHCP (isc-dhcp-server), DNS (bind9), Mail (Postfix + Dovecot), Web (Apache VirtualHost), Database (MariaDB + SQL)
- Emulator shell: filesystem virtual, izin root/sudo, pipa `|`, `&&`, redireksi `>`/`>>`, Tab completion, riwayat
- Validasi konfigurasi realistis: layanan gagal start bila konfigurasi salah, dengan pesan error mirip asli
- Skor, bintang, bonus kecepatan, petunjuk berjenjang, progres di `localStorage`, mode guru

**Yang berubah di Vlinux:** nama dan identitas baru, kode dipecah menjadi modul TypeScript bertipe ketat di React, petunjuk statis digantikan AI tutor Gemini yang kontekstual, dan konten level dipisah menjadi data agar mudah ditambah.

## 2. Tujuan, non-tujuan, dan metrik

Vlinux berhasil bila siswa bisa menyelesaikan konfigurasi 7 layanan secara mandiri, dengan AI tutor sebagai pendamping yang membuat mereka berpikir, bukan menyalin.

**Tujuan**

1. Siswa memahami alur kerja sysadmin: instal paket, edit konfigurasi, restart layanan, verifikasi, uji dari klien.
2. Siswa yang buntu mendapat bantuan kontekstual dalam hitungan detik tanpa menunggu guru.
3. Guru bisa memakai Vlinux di kelas tanpa server, tanpa akun, tanpa instalasi.
4. Basis kode TypeScript modular sehingga level baru bisa ditambah lewat file data.

**Non-tujuan (versi 1)**

- Bukan emulator Linux penuh (bukan VM, bukan WebAssembly kernel); hanya perintah yang relevan dengan materi.
- Tidak ada database, akun pengguna, atau login.
- Tidak ada dasbor guru real-time lintas perangkat (progres hanya di peramban siswa).
- Tidak ada konfigurasi jaringan multi-mesin (klien-server sungguhan).

**Metrik keberhasilan**

| Metrik | Target v1 | Cara ukur (tanpa DB) |
| --- | --- | --- |
| Tingkat penyelesaian Level 1 | ≥ 85% siswa yang memulai | Uji kelas, laporan ekspor JSON dari siswa |
| Rata-rata level tuntas per siswa | ≥ 5 dari 7 dalam 4 pertemuan | Ekspor progres / tangkapan layar sertifikat |
| Pertanyaan ke AI tutor yang dijawab relevan | ≥ 90% (dinilai guru pada sampel 50 percakapan) | Ulasan manual |
| Waktu respons AI tutor (p50) | < 3 detik | Log konsol / telemetri anonim opsional |
| Skor kepuasan siswa | ≥ 4/5 | Kuesioner Google Form setelah uji kelas |
| Pemuatan awal di Chromebook / HP Android kelas menengah | < 3 detik di 4G | Lighthouse |

## 3. Pengguna sasaran dan persona

Pengguna utama adalah siswa SMK kelas XI–XII jurusan TKJ dengan mata pelajaran Administrasi Sistem Jaringan; pengguna kedua adalah guru produktif TKJ.

| Persona | Konteks | Kebutuhan utama | Hambatan |
| --- | --- | --- | --- |
| Rina, siswa XI TKJ | Belajar di lab atau di HP sendiri, sering pertama kali melihat terminal | Langkah jelas, umpan balik cepat, tidak takut salah | Lupa sintaks, bingung membaca pesan error berbahasa Inggris |
| Dimas, siswa XII TKJ (persiapan UKK) | Sudah paham dasar, ingin latihan cepat | Tantangan tanpa petunjuk, skor untuk dibandingkan | Bosan dengan materi yang terlalu menuntun |
| Bu Sari, guru produktif TKJ | Mengajar 2–3 rombel, lab terbatas | Media praktik tanpa instalasi, bisa dipakai di proyektor, mode buka semua level | Tidak sempat mendampingi tiap siswa, khawatir AI memberi jawaban langsung |
| Peserta pelatihan guru | Guru non-TKJ atau pelatihan inovasi pembelajaran | Contoh aplikasi pembelajaran berbasis AI yang bisa dideploy sendiri | Belum terbiasa dengan API key dan deploy |

**User story inti**

- Sebagai siswa, saya ingin bertanya ke tutor "kenapa layanan saya gagal start?" dan tutor membaca error terakhir saya, agar saya paham penyebabnya.
- Sebagai siswa, saya ingin tutor menjelaskan pesan error dalam bahasa Indonesia.
- Sebagai siswa yang mahir, saya ingin mematikan tutor dan petunjuk untuk mendapat skor penuh.
- Sebagai guru, saya ingin mengatur agar tutor tidak pernah memberi perintah lengkap pada mode ujian.
- Sebagai guru, saya ingin men-deploy Vlinux ke Vercel/Netlify dengan satu API key milik sekolah.

## 4. Lingkup dan fitur utama

Versi 1 memindahkan seluruh fitur prototype ke React/TypeScript dan menambahkan AI tutor; fitur bertanda P0 wajib ada saat rilis.

| ID | Fitur | Prioritas | Asal |
| --- | --- | --- | --- |
| F1 | Terminal simulasi (shell, filesystem virtual, sudo, pipa, redireksi, Tab, riwayat) | P0 | Prototype |
| F2 | Editor nano simulasi (modal, Ctrl+S, Esc, Tab) | P0 | Prototype |
| F3 | Emulasi paket & layanan (apt, systemctl, validasi konfigurasi, status) | P0 | Prototype |
| F4 | 7 level misi dengan pengecekan otomatis per tujuan | P0 | Prototype |
| F5 | Konsol MariaDB simulasi (subset SQL) | P0 | Prototype |
| F6 | **AI Tutor Gemini**: chat kontekstual, penjelas error, petunjuk Sokratik | P0 | Baru |
| F7 | Skor, bintang, bonus waktu, pangkat, konfeti, suara | P0 | Prototype |
| F8 | Materi & cheat sheet per layanan | P0 | Prototype |
| F9 | Penyimpanan progres lokal + ekspor/impor JSON | P0 | Prototype + baru |
| F10 | Pengaturan tutor: mode Belajar / Latihan / Ujian | P1 | Baru |
| F11 | Tombol "Jelaskan output ini" pada setiap blok output terminal | P1 | Baru |
| F12 | Kuis refleksi singkat dari AI setelah level selesai | P1 | Baru |
| F13 | Sertifikat penyelesaian (PNG/PDF, dibuat di peramban) | P2 | Baru |
| F14 | Mode bebas (sandbox) tanpa misi | P2 | Baru |
| F15 | PWA: dapat dipasang dan simulator bekerja offline (tutor butuh internet) | P2 | Baru |

**Di luar lingkup v1:** akun dan login, leaderboard online, dasbor guru terpusat, multiplayer, level buatan pengguna lewat UI.

## 5. Spesifikasi AI Tutor (Gemini API)

AI tutor adalah pendamping Sokratik yang melihat keadaan server simulasi siswa dan membimbing dengan pertanyaan bertahap; ia tidak pernah mengubah state server dan, di mode Ujian, tidak pernah memberi perintah lengkap.

**Model.** Default `gemini-3.6-flash` (stabil, seimbang antara kecepatan dan kemampuan), cadangan hemat `gemini-3.5-flash-lite`. Nama model disimpan di variabel lingkungan agar bisa diganti tanpa ubah kode. SDK: `@google/genai`. ([daftar model Gemini](https://ai.google.dev/gemini-api/docs/models))

**Cara memanggil API tanpa membocorkan key**

| Opsi | Cara kerja | Kelebihan | Kekurangan |
| --- | --- | --- | --- |
| A. Proxy serverless (default) | React memanggil `/api/tutor`; fungsi Vercel/Netlify menyimpan `GEMINI_API_KEY` di env dan meneruskan ke Gemini | Key tidak pernah sampai ke peramban; bisa batasi kuota per IP | Perlu hosting dengan serverless function |
| B. Bawa key sendiri (BYOK) | Siswa/guru menempel API key di Pengaturan; disimpan di `localStorage`, dipanggil langsung dari peramban | Bisa di-host statis murni (GitHub Pages) | Key terlihat di peramban pengguna; tidak cocok untuk key milik sekolah |

Keduanya tetap "no DB": proxy bersifat stateless dan tidak menyimpan percakapan.

**Konteks yang dikirim per pertanyaan (dipangkas ≤ 6.000 token)**

- Level aktif, cerita, daftar tujuan dan status selesai/belum, tujuan saat ini
- 15 perintah terakhir beserta output (output panjang dipotong)
- Error terakhir dan `systemctl status` terakhir
- Isi file konfigurasi yang relevan dengan level (mis. `/etc/ssh/sshd_config`), sudah dipotong ke baris aktif
- Mode tutor, jumlah petunjuk yang sudah dipakai, riwayat chat 8 giliran terakhir

**Perilaku tutor (system instruction)**

1. Berbahasa Indonesia santai-sopan, kalimat pendek, istilah teknis tetap dalam bahasa aslinya.
2. Jenjang bantuan: (1) pertanyaan pancingan → (2) konsep + lokasi file/opsi → (3) contoh perintah. Naik jenjang hanya bila siswa meminta lagi.
3. Selalu mengaitkan jawaban dengan state nyata siswa ("baris `#Port 22` di file kamu masih berawalan #").
4. Menjelaskan pesan error baris per baris bila diminta.
5. Menolak topik di luar Linux/jaringan dengan sopan dan mengarahkan kembali ke misi.
6. Tidak mengarang perintah yang tidak didukung simulator; daftar perintah yang didukung ikut dikirim.

**Mode tutor**

| Mode | Jenjang maksimum | Pengurangan poin | Untuk |
| --- | --- | --- | --- |
| Belajar | 3 (contoh perintah) | −5 per pertanyaan yang naik ke jenjang 3 | Pertemuan awal |
| Latihan | 2 (konsep + lokasi) | −10 per sesi tutor per misi | Latihan mandiri |
| Ujian | Tutor nonaktif, hanya penjelas error | Tidak ada tutor | Penilaian / UKK |

**Format respons.** Tutor diminta mengembalikan JSON terstruktur (`responseSchema`): `{ reply, level: 1|2|3, suggestedCommand?, relatedObjective? }`. UI menampilkan `suggestedCommand` sebagai tombol "Tempel ke terminal" (tidak dijalankan otomatis). Jawaban di-stream agar terasa cepat.

**Pengaman**

- Batas klien: 1 permintaan / 4 detik, maksimal 40 per jam per peramban; proxy menambah batas per IP.
- Timeout 15 detik, lalu pesan ramah + fallback ke petunjuk statis dari data level.
- Saat offline atau kuota habis, tombol 💡 Petunjuk statis (dari prototype) tetap berfungsi.
- Output tutor dirender sebagai teks/markdown aman (tanpa HTML mentah).
- Tidak ada data pribadi yang dikirim; tidak ada nama siswa di prompt.

## 6. Kebutuhan fungsional rinci

Setiap kebutuhan diberi kode agar bisa dirujuk di tiket pengembangan dan uji penerimaan.

**6.1 Terminal & shell (F1)**

- FR-1.1 Prompt dinamis `user@vlinux:path$` / `#` untuk root, `MariaDB [db]>` di mode SQL.
- FR-1.2 Tokenizer mendukung kutip tunggal/ganda, escape `\`, operator `|`, `>`, `>>`, `&&`, `;`.
- FR-1.3 Perintah minimal setara prototype: `pwd ls cd cat head tail grep echo tee touch mkdir cp mv rm nano sudo apt systemctl service ufw ss ip ifconfig ping ssh ftp curl nslookup dig mail mysql dhcpd named-checkconf named-checkzone a2ensite a2dissite apache2ctl adduser mysql_secure_installation help hint misi clear history whoami hostname date uname df free`.
- FR-1.4 Izin: path di `/etc /var /usr /opt /root` butuh `sudo`; pesan "Permission denied" menyertakan saran dalam bahasa Indonesia.
- FR-1.5 Tab completion untuk perintah dan path; ↑/↓ riwayat; Ctrl+L bersihkan; Ctrl+C batal.
- FR-1.6 Chip perintah cepat untuk layar sentuh.
- FR-1.7 Perintah berbahaya (`rm -r /`, `/etc`, `/home`) diblokir dengan pesan edukatif.

**6.2 Editor (F2)**

- FR-2.1 Modal editor bergaya nano, Ctrl/Cmd+S simpan, Esc batal, Tab menyisipkan tab.
- FR-2.2 Penulisan ke path terlindung tanpa sudo ditolak sebelum editor dibuka.
- FR-2.3 (P1) Penomoran baris dan sorot baris komentar `#`.

**6.3 Paket & layanan (F3)**

- FR-3.1 `apt install` memasang file konfigurasi bawaan realistis per paket dan alias paket umum.
- FR-3.2 `systemctl start|stop|restart|reload|enable|disable|status|is-active` dengan alias unit (`sshd`, `named`, `mysql`, `httpd`).
- FR-3.3 Layanan memakai *snapshot* konfigurasi saat terakhir (re)start; edit file tanpa restart tidak berdampak, sesuai perilaku asli.
- FR-3.4 Validator per layanan menghasilkan error mirip asli (titik koma DHCP, kurung named.conf, SOA zona, port SSH).

**6.4 Level & misi (F4)**

- FR-4.1 Level didefinisikan sebagai data TypeScript (`LevelDef`), bukan kode UI.
- FR-4.2 Setiap tujuan punya fungsi `check(state)` murni; dievaluasi setelah tiap perintah dan setiap simpan editor.
- FR-4.3 Level berikutnya terbuka bila level sebelumnya tuntas, atau mode guru aktif.
- FR-4.4 Tombol Ulangi mengembalikan state server level ke awal.

**6.5 Konsol SQL (F5)**

- FR-5.1 Subset SQL: `SHOW DATABASES/TABLES/GRANTS`, `CREATE DATABASE/USER/TABLE`, `USE`, `GRANT`, `FLUSH PRIVILEGES`, `INSERT`, `SELECT` (WHERE =, LIMIT, COUNT(\*)).
- FR-5.2 Pernyataan multi-baris sampai titik koma; `exit` kembali ke shell.
- FR-5.3 Error mengikuti kode MariaDB (1046, 1049, 1064, 1146, dst.).

**6.6 AI Tutor (F6, F10, F11, F12)**

- FR-6.1 Panel chat tutor di samping terminal (desktop) atau tab ketiga (mobile).
- FR-6.2 Pertanyaan bebas + tombol cepat: "Aku buntu", "Jelaskan error terakhir", "Apa langkah berikutnya?", "Cek konfigurasi saya".
- FR-6.3 Perintah terminal `tanya <pertanyaan>` mengirim pertanyaan ke tutor dari terminal.
- FR-6.4 Tombol "Jelaskan" pada blok output error (F11).
- FR-6.5 `suggestedCommand` ditampilkan sebagai tombol tempel, tidak pernah dieksekusi otomatis.
- FR-6.6 Riwayat chat per level tersimpan di `sessionStorage`, dihapus saat level diulang.
- FR-6.7 Setelah level tuntas (P1), tutor membuat 3 soal pilihan ganda refleksi dari langkah yang baru dikerjakan; skor kuis tidak memengaruhi bintang.
- FR-6.8 Indikator status: mengetik, gagal, kuota habis, offline.

**6.7 Skor & progres (F7, F9)**

- FR-7.1 Poin per tujuan 100, minimal 30 setelah penalti petunjuk/tutor; bonus kecepatan maks. 100; bintang dari jumlah bantuan.
- FR-7.2 Pangkat dari total skor (Calon Teknisi → Linux Master).
- FR-7.3 Progres di `localStorage` dengan versi skema; ekspor/impor sebagai file JSON; tombol hapus progres dengan konfirmasi.

**6.8 Pengaturan**

- FR-8.1 Mode tutor, suara, mode guru (buka semua level), tema, ukuran huruf terminal.
- FR-8.2 (Opsi BYOK) kolom API key dengan tombol uji koneksi dan hapus key.

## 7. Kebutuhan non-fungsional

Vlinux harus ringan untuk perangkat sekolah, aman untuk siswa di bawah umur, dan mudah dirawat guru-pengembang.

| Aspek | Kebutuhan |
| --- | --- |
| Kinerja | Bundle awal < 250 KB gzip (tanpa materi); respons perintah simulasi < 50 ms; pemuatan < 3 detik di 4G |
| Kompatibilitas | Chrome/Edge/Firefox 2 versi terakhir, Safari iOS 16+, Android Chrome; lebar layar 360 px ke atas |
| Aksesibilitas | WCAG 2.1 AA: kontras, navigasi keyboard penuh, `aria-live` untuk output terminal dan tutor, ukuran huruf dapat diubah |
| Privasi | Tanpa login, tanpa cookie pelacak; tidak ada data pribadi di prompt; pemberitahuan singkat bahwa pertanyaan dikirim ke Google Gemini |
| Keamanan | API key hanya di env serverless (opsi A); CSP ketat; output AI tidak dirender sebagai HTML; batas laju di klien dan proxy |
| Keandalan | Simulator berfungsi penuh tanpa internet setelah dimuat; kegagalan AI tidak memblokir permainan |
| Bahasa | UI dan tutor Bahasa Indonesia; teks dipisah ke file i18n agar bisa ditambah Bahasa Inggris |
| Kualitas kode | TypeScript `strict`, ESLint + Prettier, cakupan uji unit engine ≥ 80% |
| Biaya | Default model Flash agar biaya per siswa per pertemuan tetap rendah; batas kuota per jam dapat diatur lewat env |

## 8. Arsitektur teknis (TypeScript + React, tanpa DB)

Vlinux adalah SPA statis; seluruh simulasi berjalan di peramban, dan satu-satunya komponen server adalah fungsi serverless stateless untuk meneruskan pertanyaan ke Gemini.

&#91;embedded content: arsitektur Vlinux · peramban, proxy, Gemini\]

Engine tidak bergantung pada React, sehingga bisa diuji unit dan dipakai ulang (mis. untuk mode CLI atau ekstensi di masa depan).

**Tumpukan teknologi**

| Lapisan | Pilihan | Alasan |
| --- | --- | --- |
| Bahasa | TypeScript 5 (`strict`) | Tipe untuk state server, level, dan kontrak API |
| UI | React 19 + Vite | Cepat dibangun, hasil statis kecil |
| Styling | Tailwind CSS (token warna dari prototype) | Konsisten, mudah dibuat responsif |
| State | `useReducer` + Context atau Zustand | Ringan, tanpa backend |
| AI | `@google/genai` di fungsi serverless | SDK resmi Gemini, mendukung streaming dan output JSON |
| Suara & efek | Web Audio API, canvas konfeti | Sama dengan prototype, tanpa aset |
| Uji | Vitest (engine), Testing Library (UI), Playwright (alur level) | Hook `window.__SQ` di prototype menjadi API uji resmi |
| Hosting | Vercel atau Netlify (opsi A); GitHub Pages (opsi B BYOK) | Gratis untuk skala kelas |

**Struktur folder**

```
vlinux/
├─ api/tutor.ts              # fungsi serverless → Gemini
├─ src/
│  ├─ engine/                # TS murni, tanpa React
│  │  ├─ shell/              # tokenizer, pipeline, commands/*.ts
│  │  ├─ fs.ts  packages.ts  services.ts  validators/*.ts
│  │  └─ sql/                # parser & executor MariaDB subset
│  ├─ levels/                # 01-ssh.ts … 07-db.ts (LevelDef)
│  ├─ content/               # materi & cheat sheet (MDX/TS)
│  ├─ tutor/                 # context builder, client, prompts
│  ├─ store/                 # reducer, persistence (localStorage)
│  ├─ components/            # Terminal, Editor, MissionPanel, TutorPanel …
│  └─ pages/                 # Home, Game
└─ tests/
```

## 9. Model data dan state (tanpa database)

Semua data hidup di memori peramban; hanya progres dan pengaturan yang disimpan ke `localStorage`, dan riwayat chat ke `sessionStorage`.

```typescript
// Server simulasi — dibuat ulang setiap level dimulai
interface ServerState {
  ip: string; cwd: string; user: 'admin' | 'root';
  files: Record<string, string>;        // path -> isi ('@link:' untuk symlink)
  dirs: Set<string>;
  pkgs: Set<string>;
  services: Record<ServiceName, ServiceState>;
  running: Partial<Record<ServiceName, ServiceSnapshot>>; // konfigurasi saat start
  users: Set<string>; ufw: { enabled: boolean; allow: Set<string> };
  sql: SqlState; marks: Record<string, boolean | string>;
  history: string[]; mode: 'sh' | 'sql';
}

interface ServiceState { active: boolean; enabled: boolean; failed: boolean; error: string }

// Definisi level — file data, satu per layanan
interface LevelDef {
  id: number; key: TopicKey; icon: string; name: string; subtitle: string;
  color: string; ip: string; story: string;
  objectives: Objective[];
  tutorContext: { files: string[]; concepts: string[] }; // dikirim ke AI
}
interface Objective { text: string; hints: [string, string]; check: (s: ServerState) => boolean }

// Disimpan di localStorage key 'vlinux.v1'
interface SaveData {
  schema: 1;
  scores: Record<number, { best: number; stars: 0 | 1 | 2 | 3 }>;
  settings: { sound: boolean; teacherMode: boolean; tutorMode: 'belajar' | 'latihan' | 'ujian';
              fontSize: number; byokKey?: string };
}

// Kontrak proxy POST /api/tutor
interface TutorRequest { mode: TutorMode; level: number; objectiveIndex: number;
  context: TutorContext; messages: { role: 'user' | 'model'; text: string }[] }
interface TutorReply { reply: string; level: 1 | 2 | 3; suggestedCommand?: string; relatedObjective?: number }
```

**Aturan state**

- Engine bersifat murni: `execute(state, input) → { state, output }`, sehingga mudah diuji tanpa React.
- React memegang state lewat `useReducer` + Context (atau Zustand); tidak ada state server di komponen UI.
- Kunci `localStorage` diberi versi; migrasi otomatis dari `sysadminquest.v1` milik prototype bila ditemukan.
- Semua akses storage dibungkus `try/catch`; aplikasi tetap jalan di mode privat.

## 10. UX/UI dan alur pengguna

Tampilan mempertahankan gaya gelap bernuansa terminal dari prototype, dengan tiga panel di desktop dan tiga tab di mobile.

**Layar**

| Layar | Isi | Catatan |
| --- | --- | --- |
| Beranda | Hero Vlinux, statistik (skor, level tuntas, pangkat), cara bermain, tab Misi / Materi / Cheat Sheet | Kartu level terkunci tampil redup dengan ikon gembok |
| Permainan (desktop ≥ 1024 px) | Kiri: misi & materi (360 px) · Tengah: terminal · Kanan: AI tutor (360 px, bisa diciutkan) | Tutor tertutup secara default pada layar 1024–1280 px |
| Permainan (mobile) | Tab: 📋 Misi · 💻 Terminal · 🤖 Tutor | Chip perintah cepat di atas keyboard |
| Editor nano | Modal layar penuh di mobile | Tombol Simpan/Batal besar |
| Selesai level | Bintang, rincian poin, kuis refleksi AI (P1), tombol lanjut | Konfeti + suara |
| Pengaturan | Mode tutor, suara, mode guru, ukuran huruf, (opsional) API key | Dialog |

**Alur utama siswa**

1. Buka Vlinux → pilih Level 1 → baca cerita dan tujuan.
2. Ketik perintah di terminal; tujuan tercentang otomatis dengan poin dan suara.
3. Buntu → tekan "Aku buntu" di panel tutor → tutor bertanya "File mana yang mengatur port SSH?".
4. Siswa menjawab atau mencoba; bila error, tekan "Jelaskan" pada output error.
5. Semua tujuan selesai → layar skor → kuis refleksi → level berikutnya terbuka.

**Alur guru**

1. Deploy ke Vercel dengan `GEMINI_API_KEY` (panduan di README) atau bagikan versi BYOK.
2. Di kelas, aktifkan mode guru untuk demo level mana saja di proyektor.
3. Untuk penilaian, minta siswa memilih mode Ujian dan mengirim ekspor JSON atau sertifikat.

**Prinsip desain**

- Tutor ditandai jelas sebagai AI (ikon 🤖, label "Tutor AI — bisa keliru").
- Saran perintah dari tutor tidak pernah langsung dieksekusi; siswa tetap mengetik atau menekan Enter sendiri.
- Warna status konsisten: hijau berhasil, merah error, kuning petunjuk, biru info.

## 11. Roadmap, risiko, dan pertanyaan terbuka

Usulan jadwal: v1 rilis dalam 8 minggu kerja oleh 1–2 pengembang, dengan AI tutor dikerjakan setelah simulator mencapai paritas penuh dengan prototype.

&#91;embedded content: roadmap v1 · 4 fase, 4 gerbang (usulan)\]

Gerbang: *Paritas engine* = semua skenario 7 level prototype lulus sebagai uji Vitest; *Paritas prototype* = semua level bisa dimainkan di UI baru; *Tutor lulus ulasan* = guru menilai ≥ 90% dari 50 jawaban sampel relevan dan tidak membocorkan jawaban di mode Latihan.

**Risiko dan mitigasi**

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| API key bocor bila dipanggil dari peramban | Kuota habis, tagihan tak terduga | Default proxy serverless; BYOK hanya untuk key milik pengguna sendiri |
| Tutor memberi jawaban langsung atau keliru | Siswa menyalin tanpa paham | System instruction berjenjang, output JSON dengan `level`, mode Ujian, label "bisa keliru" |
| Tutor menyarankan perintah yang tidak didukung simulator | Siswa bingung | Daftar perintah didukung dikirim di konteks; validasi `suggestedCommand` di klien |
| Kuota/rate limit Gemini saat 36 siswa bertanya bersamaan | Tutor lambat atau gagal | Batas per klien, model Flash-Lite cadangan, fallback petunjuk statis |
| Perubahan nama/ketersediaan model Gemini | Tutor berhenti bekerja | Nama model di env, uji koneksi harian sederhana |
| Simulasi menyimpang dari perilaku Linux asli | Miskonsepsi | Pesan error disalin dari sistem asli; ulasan guru TKJ tiap level |
| Progres hilang karena `localStorage` dihapus | Siswa kecewa | Ekspor/impor JSON, sertifikat sebagai bukti |

**Pertanyaan terbuka**

- [ ] Opsi hosting mana yang dipakai untuk rilis pertama: proxy serverless (A) atau BYOK (B)?
- [ ] Siapa pemilik API key sekolah dan berapa batas kuota per hari?
- [ ] Apakah level 8+ (mis. firewall iptables, Samba, NTP, proxy Squid) masuk v1.1?
- [ ] Perlukah versi Bahasa Inggris untuk dipakai di luar sekolah?
- [ ] Format bukti penilaian yang diterima guru: ekspor JSON, sertifikat PNG, atau keduanya?
