# MVS — Management Values Survey (web app)

Aplikasi web pengganti master Excel **IMPAC MVS II** dan formulir online:

- **Peserta** mengisi survei 82 pernyataan lewat tautan unik per proyek. Tampilannya ramah HP, jawaban tersimpan otomatis, dan tersedia teks Inggris.
- **Admin** langsung melihat hasilnya: persentil per skala dan level, Value Matrix, Skill Inventory, profil individu, analisis item, impor CSV dari formulir lama, serta ekspor CSV.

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
