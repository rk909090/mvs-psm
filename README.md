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

## Deploy ke Hostinger (Node.js + MySQL)

Diperlukan paket Hostinger yang mendukung **aplikasi Node.js** (Business / Cloud), Node.js 20.9 atau lebih baru.

1. **Buat database MySQL** di hPanel → Databases. Catat nama database, user, dan kata sandinya.
2. **Buat aplikasi Node.js** di hPanel → Websites → Node.js. Sumbernya bisa dari repositori Git atau upload folder proyek ini, **tanpa** `node_modules`, `.next`, dan `data/`.
   - Build command: `npm run build`
   - Start command: `npm start`
3. **Environment variables**:
   - `DATABASE_URL=mysql://USER:PASSWORD@127.0.0.1:3306/NAMA_DATABASE`. Gunakan `127.0.0.1` karena aplikasi dan MySQL berada di server yang sama.
   - `SESSION_SECRET=` berisi string acak ≥ 32 karakter (lihat `.env.example`).
4. Deploy, buka domain Anda, lalu buat akun admin di `/setup`.

Tabel `users`, `projects`, dan `respondents` dibuat otomatis. Skema lengkapnya ada di `src/lib/db.ts`.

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
