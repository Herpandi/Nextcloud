# Supabase Edge Function: nextcloud-files

Set secrets menggunakan Supabase CLI (jangan masukkan nilainya ke Git):

```bash
supabase secrets set NEXTCLOUD_URL="https://cloud.domain-anda.com"
supabase secrets set NEXTCLOUD_USERNAME="akun-service-nextcloud"
supabase secrets set NEXTCLOUD_APP_PASSWORD="APP_PASSWORD_NEXTCLOUD"
supabase secrets set APP_ORIGIN="https://domain-website-anda"
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` disediakan oleh environment Supabase Edge Functions. Jangan pernah mengekspos service role key di browser.

Deploy:
```bash
supabase functions deploy nextcloud-files
```

Catatan:
- Nextcloud harus sudah tersedia dengan HTTPS dan WebDAV aktif.
- Buat akun layanan khusus di Nextcloud dan gunakan App Password, bukan kata sandi utama.
- Pastikan akun tersebut memiliki kuota dan folder yang cukup.
- Share link memerlukan public sharing aktif di pengaturan Nextcloud.
- Kode demo membatasi unggahan sekitar 9 MB karena payload dikirim sebagai Base64. Untuk file besar, implementasikan upload streaming/chunked dan batas ukuran server.
- Untuk pemakaian produksi, batasi CORS ke domain aplikasi dan tambahkan rate limit, audit log, antivirus file, serta kebijakan retensi.
