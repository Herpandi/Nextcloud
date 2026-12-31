# CloudSpace — Nextcloud + Supabase

Starter project untuk tugas Cloud Computing berjudul:

**Implementasi Private Cloud Storage Berbasis Nextcloud dengan Integrasi Supabase untuk Pengelolaan, Penyimpanan, dan Berbagi File Secara Online.**

## Arsitektur

- **Frontend**: Vite + HTML/CSS/JavaScript.
- **Autentikasi**: Supabase Auth.
- **Metadata file**: Supabase PostgreSQL (`cloud_files`) dengan Row Level Security.
- **Penyimpanan file**: Nextcloud melalui WebDAV.
- **Backend penghubung**: Supabase Edge Function `nextcloud-files`. Kredensial Nextcloud disimpan sebagai Supabase secrets, bukan di browser.

Supabase di sini **bukan** database internal Nextcloud. Nextcloud tetap harus di-install dan menggunakan database internal yang didukung Nextcloud (misalnya MariaDB atau PostgreSQL). Supabase mengelola autentikasi dan metadata untuk aplikasi portal ini.

## Fitur starter

1. Daftar dan masuk akun.
2. Unggah file ke Nextcloud (batas demo sekitar 9 MB per file).
3. Daftar file berdasarkan akun yang sedang masuk.
4. Hapus file dari Nextcloud.
5. Buat tautan berbagi publik melalui Nextcloud OCS API (perlu public sharing diaktifkan).

## Persiapan layanan

Anda perlu:
- Project Supabase.
- Instance Nextcloud yang dapat diakses publik melalui HTTPS.
- Akun layanan Nextcloud dengan App Password.
- Hosting web yang dapat menyajikan hasil build Vite (`dist/`) sebagai static website.
- Supabase CLI untuk deploy Edge Function.

## Langkah 1 — Supabase

1. Buat project di https://supabase.com/.
2. Buka **Project Settings → API**. Catat Project URL dan `anon`/publishable key.
3. Buka **SQL Editor**, jalankan seluruh isi `supabase/schema.sql`.
4. Buka **Authentication → Providers → Email**, aktifkan Email provider. Untuk demo, atur email confirmation sesuai kebijakan project.
5. Pada komputer lokal, salin `public/config.example.js` menjadi `public/config.js`.
6. Isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY`. File `config.js` tidak berisi secret admin.

## Langkah 2 — Nextcloud

1. Siapkan Nextcloud pada server/domain HTTPS tersendiri. Untuk deployment sungguhan, jangan menaruh Nextcloud di hosting static biasa; gunakan VPS/hosting yang memenuhi persyaratan resmi Nextcloud.
2. Buat akun layanan khusus, misalnya `cloudspace-service`.
3. Dari pengaturan keamanan akun tersebut, buat **App Password**.
4. Pastikan WebDAV aktif (default pada Nextcloud) dan catat URL dasar Nextcloud, contoh `https://cloud.contoh.id`.
5. Aktifkan public link sharing jika fitur Bagikan ingin digunakan.
6. Jangan pernah menaruh password atau App Password Nextcloud pada frontend.

## Langkah 3 — Deploy Edge Function

Pasang Supabase CLI dan login. Dari folder project:

```bash
supabase login
supabase link --project-ref PROJECT_REF_ANDA
```

Atur secret (ganti dengan nilai milik Anda):

```bash
supabase secrets set NEXTCLOUD_URL="https://cloud.contoh.id"
supabase secrets set NEXTCLOUD_USERNAME="cloudspace-service"
supabase secrets set NEXTCLOUD_APP_PASSWORD="APP_PASSWORD"
supabase secrets set APP_ORIGIN="https://domain-website-anda"
```

Deploy function:

```bash
supabase functions deploy nextcloud-files
```

Edge Function memakai `SUPABASE_SERVICE_ROLE_KEY` hanya di sisi server. Jangan pernah menyalin key tersebut ke `config.js`.

## Langkah 4 — Jalankan di komputer

Butuh Node.js versi 18 atau lebih baru.

```bash
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite. Untuk build produksi:

```bash
npm run build
```

Hasil website ada di folder `dist/`.

## Langkah 5 — Hosting Fireshell

Nama “Fireshell” belum cukup untuk memastikan jenis layanan dan dukungan runtime. Jika layanan yang Anda maksud menyediakan **static website hosting**, unggah isi folder `dist/` (bukan folder source saja) ke document root sesuai panel hosting. Pastikan file `config.js` sudah dibuat dan ikut ter-copy ke `dist/`.

Jika Fireshell yang Anda gunakan adalah shared hosting, cek dahulu apakah mendukung static files, HTTPS, custom domain, dan konfigurasi SPA/fallback. Portal ini hanya membutuhkan static hosting karena backend berjalan pada Supabase Edge Functions. Nextcloud tetap harus berjalan pada server yang mendukung Nextcloud.

**Jangan anggap Nextcloud dapat dijalankan pada semua paket shared hosting.** Pastikan dukungan PHP, database, cron, storage, ukuran upload, dan persyaratan versi sesuai dokumentasi Nextcloud serta penyedia hosting.

## Uji coba

1. Buka website dengan HTTPS.
2. Daftar akun menggunakan email.
3. Konfirmasi email jika diminta, lalu masuk.
4. Unggah file kecil (misalnya PDF atau gambar).
5. Pastikan file muncul pada daftar portal dan pada akun layanan Nextcloud.
6. Uji Bagikan, lalu buka tautan di jendela privat.
7. Uji Hapus dan pastikan file hilang dari daftar serta Nextcloud.
8. Buat akun kedua dan pastikan akun kedua tidak dapat melihat metadata file akun pertama.

## Catatan keamanan dan batasan demo

- Upload Base64 demo dibatasi sekitar 9 MB. Ini bukan rancangan upload skala besar.
- File disimpan pada Nextcloud, tetapi daftar file/metadata disimpan pada Supabase.
- Tautan publik berarti siapa pun yang memiliki tautan mungkin dapat mengakses file sesuai izin Nextcloud. Bagikan hanya file yang memang boleh dibagikan.
- RLS membatasi pembacaan metadata per pengguna. Operasi tulis dan hapus dilakukan Edge Function setelah memverifikasi JWT dan kepemilikan file.
- Tambahkan rate limiting, pemindaian malware, logging, backup, batas kuota, dan pengujian keamanan sebelum penggunaan nyata.
- Gunakan HTTPS untuk portal dan Nextcloud.
- Jangan commit `public/config.js` jika kebijakan project mengharuskan konfigurasi dipisah. Anon key memang public-facing, tetapi service role key dan App Password adalah rahasia.
- Starter ini bukan distribusi resmi Nextcloud dan belum diuji pada akun Fireshell tertentu.

## Struktur folder

```text
private-cloud-nextcloud-supabase/
├── index.html
├── src.js
├── style.css
├── package.json
├── public/
│   └── config.example.js
└── supabase/
    ├── schema.sql
    └── functions/
        └── nextcloud-files/
            ├── index.ts
            └── README.md
```

## Referensi dokumentasi

- Nextcloud: https://docs.nextcloud.com/
- Nextcloud WebDAV: https://docs.nextcloud.com/server/latest/developer_manual/client_apis/WebDAV/
- Nextcloud Sharing API: https://docs.nextcloud.com/server/latest/developer_manual/client_apis/OCS/ocs-share-api.html
- Supabase: https://supabase.com/docs
- Supabase Edge Functions: https://supabase.com/docs/guides/functions
- Supabase Auth: https://supabase.com/docs/guides/auth
