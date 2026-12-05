# Update: Sales Monitor pindah ke Supabase + fokus SP Kebayoran

Isi zip ini (timpa file yang sama di repo): `api/data.js`, `src/lib/store.js`, `src/App.jsx`, `src/components/Gate.jsx`, plus file baru `supabase/schema.sql`.

## 1. Supabase (sekali saja)
1. Supabase > SQL Editor > New query > paste isi `supabase/schema.sql` > Run. Harus muncul "Success".
2. Settings > API Keys: salin **Project URL** (tanpa `/rest/v1/`) dan **Secret key** (`sb_secret_...`).
   Secret key HANYA masuk ke Vercel (langkah 3). Jangan ditaruh di kode GitHub dan jangan dikirim ke chat.

## 2. GitHub
Timpa file dari zip ini di repo, commit, push.

## 3. Vercel
Project > Settings > Environment Variables, tambah (Production + Preview):
- `SUPABASE_URL` = Project URL
- `SUPABASE_SERVICE_KEY` = Secret key
Lalu Deployments > Redeploy.

## 4. Cek
Buka web, masuk Monitoring Sales > pilih tim. Kalau muncul error "Supabase tidak bisa diakses", cek dua variabel di atas.
Upload satu file lalu refresh: data harus tetap ada. Cek juga di Supabase > Table Editor > `slots`.

## Catatan
- Depo Kapuk dihilangkan dari pilihan; web langsung ke SP Kebayoran.
- Data lama di Vercel Blob tidak ikut pindah, jadi upload ulang sekali.
- Batas ukuran per slot tetap 4,3 MB.


## PIN masuk (update 21)
Di Vercel > Settings > Environment Variables tambah `APP_PIN` (angka 4 sampai 8 digit, misal 482913), lalu Redeploy.
PIN dicek di server, jadi data tidak bisa dibuka lewat URL API tanpa PIN. Kalau `APP_PIN` dikosongkan, web terbuka tanpa PIN.
Ganti PIN: ubah nilai `APP_PIN` lalu Redeploy.
