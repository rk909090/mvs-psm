# MVS — Management Values Survey (web app)

Aplikasi web pengganti master Excel **IMPAC MVS II** dan formulir online:

- **Peserta** mengisi survei 82 pernyataan lewat tautan unik per proyek. Tampilannya ramah HP, jawaban tersimpan otomatis, dan tersedia teks Inggris.
- **Admin** langsung melihat hasilnya: persentil per skala dan level, Value Matrix, Skill Inventory, profil individu, analisis item, impor Excel (.xlsx) atau CSV dari sistem/formulir lama, serta ekspor CSV.
- **Satu perusahaan = satu PRE + satu POST** (dijaga database: `UNIQUE (company_key, phase)`). **Data karyawan** (Nama, Jabatan, Level, Departemen, Telepon) melekat pada perusahaan, bukan pada PRE/POST: terisi otomatis dari survei online dan impor (kolom kosong dilengkapi, data yang ada tidak ditimpa), bisa ditambah/diubah di tab *Karyawan*, dan dipakai untuk memasangkan peserta PRE ↔ POST di halaman Perbandingan.
- Impor membaca angka 1–5 sebagai 1 = Sangat Setuju … 5 = Sangat Tidak Setuju (urutan kuesioner); kolom pernyataan boleh berjudul `Q1…Q82`, `1…82`, atau `1. <teks>`. Nama yang sudah ada di survei yang sama dilewati, jadi file yang sama aman diimpor ulang.

Perhitungan mengikuti master Excel. Tabel normanya disalin sel per sel ke `src/lib/mvs/data.ts`. Bedanya, kesalahan rumus di Excel sudah diperbaiki (lihat menu **Panduan skoring** di aplikasi). Mesin skoring (`src/lib/mvs/engine.ts`) sudah diuji dengan 345 responden sintetis dan hasilnya identik dengan Excel, setelah koreksi bug.

## Teknologi

- Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4
- Database: **MySQL** di produksi, **SQLite** bawaan Node.js untuk pengembangan lokal. SQL yang dipakai sama untuk keduanya.
- Tanpa ORM. Tabel dibuat otomatis saat aplikasi pertama kali berjalan.

## Menjalankan di lokal

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Pada kunjungan pertama Anda diminta membuat akun admin (halaman `/setup`).

Data contoh (opsional):

```bash
node scripts/seed-demo.mjs data/synthetic.json
```

## Analisis naratif AI (OpenRouter)

- Analisis tersedia di tab **Ringkasan** setiap proyek (PRE/POST) dan di tab **Perbandingan**. AI hanya dipanggil saat tombol "Buat/Perbarui analisis" ditekan; hasilnya disimpan di tabel `analyses`.
- **Model:** `anthropic/claude-opus-5.5` (ID diverifikasi dari `GET https://openrouter.ai/api/v1/models`). Endpoint: `POST /api/v1/chat/completions` dengan `reasoning: { effort, exclude: true }`. Reasoning wajib aktif untuk model ini, dan `temperature` tidak dikirim karena tidak didukung.
- **API key:** diisi admin di menu **Analisis AI**. Key diverifikasi lewat `GET /api/v1/key` lalu disimpan terenkripsi (AES-256-GCM, kunci diturunkan dari `SESSION_SECRET`). Variabel lingkungan `OPENROUTER_API_KEY`, bila ada, didahulukan.
- **Privasi:** yang dikirim hanya angka agregat per level dan per pernyataan. Nama, email, nomor WA, dan nama perusahaan tidak dikirim.
- **Prompt** (`src/lib/ai/prompt.ts`): metode MVS dijelaskan sesuai instrumen (skala dan itemnya, arah jawaban tepat, persentil norma, Value Matrix, Skill Inventory). Model dilarang mengarang angka atau mengklaim landasan teori, karena dokumen sumber tidak memuat teorinya. Panduan interpretasi tambahan (mis. manual IMPAC) bisa ditempel di menu Analisis AI.
- **Proses:** panggilan model berjalan di latar belakang dengan `after()` dari `next/server`, sehingga tidak terkena batas waktu HTTP. Halaman memeriksa status setiap 5 detik. Analisis yang datanya sudah berubah ditandai "perlu diperbarui".

## Deploy (produksi)

Live di **https://mvs.humplus.com**. Server: akun Hostinger HPI `u183414973` (Cloud), aplikasi Node.js 24, database MySQL `u183414973_mvs`.

- **Build:** `npm run build` (`next build --webpack`). Turbopack gagal di server Hostinger karena loader CSS-nya berjalan di proses Node terpisah, jadi produksi memakai webpack. Pengembangan lokal tetap memakai Turbopack.
- **Environment variables** (hPanel → Node.js → Environment variables):
  - `DATABASE_URL` (+ `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`): koneksi MySQL.
  - `SESSION_SECRET`: kunci tanda tangan cookie login.
  - `SETUP_TOKEN`: kode sekali pakai untuk halaman `/setup`. Halaman ini hanya bisa dipakai selama belum ada admin.
  - Endpoint "replace" di Hostinger menimpa **semua** variabel sekaligus, jadi selalu kirim set lengkapnya.
- **Cek kesehatan:** `GET /api/health` → `{"ok":true,"db":"mysql"}`.
- **Deploy ulang:** saat ini dari arsip (`git archive` dari commit terbaru), karena GitHub belum disambungkan di hPanel. Setelah disambungkan (Websites → Manage → Advanced → Git), deploy bisa berjalan otomatis setiap `git push` ke `main`.

Deploy di server Node.js lain: set `DATABASE_URL`, `SESSION_SECRET`, dan `SETUP_TOKEN`, lalu jalankan `npm run build` dan `npm start`. Tabel dibuat otomatis.

## Struktur

```
src/lib/mvs/data.ts      82 pernyataan (ID + EN), item terbalik, item per skala, tabel norma (dihasilkan dari Excel)
src/lib/mvs/engine.ts    skoring individu & grup (persentil, value matrix, skill inventory, analisis item)
src/lib/db.ts            adapter MySQL / SQLite + skema
src/lib/auth.ts          login admin (scrypt + cookie bertanda tangan HMAC)
src/app/s/[code]         halaman survei peserta
src/app/admin            dashboard admin
src/components/charts.tsx  chart SVG (dirender di server)
```
