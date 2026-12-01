# Find Back

**Tagline:** Lost Something? Find It Back.

Find Back adalah aplikasi web Lost & Found untuk membantu pengguna melaporkan barang hilang, melaporkan barang yang ditemukan, mencari laporan berdasarkan kata kunci/kategori, dan mengajukan klaim kepada pemilik laporan.

## Teknologi

- React + Vite: antarmuka web.
- Supabase Auth: pendaftaran dan login.
- Supabase Database (PostgreSQL): laporan dan klaim.
- Supabase Storage: foto barang.
- GitHub: version control dan kolaborasi.
- Vercel: deployment web.

## Fitur MVP

- Melihat daftar laporan publik.
- Mencari berdasarkan nama barang, deskripsi, lokasi, dan kategori.
- Filter laporan hilang/ditemukan dan kategori.
- Daftar, masuk, dan keluar akun.
- Membuat laporan barang hilang/ditemukan.
- Upload foto barang (maks. 5 MB; JPEG, PNG, WebP).
- Mengajukan klaim dan meninjau klaim oleh pemilik laporan.
- Menandai barang telah dikembalikan.

## 1. Prasyarat

1. Install Node.js 22 LTS (atau Node.js yang memenuhi versi Vite saat ini).
2. Install Git.
3. Punya akun GitHub.
4. Punya akun Supabase untuk database dan autentikasi.

## 2. Jalankan di komputer

Buka terminal/PowerShell di folder proyek, lalu jalankan:

```bash
npm install
npm run dev
```

Buka alamat yang muncul di terminal, biasanya `http://localhost:5173`.

Tanpa konfigurasi Supabase, aplikasi tampil dalam **mode pratinjau** dengan data contoh. Daftar/masuk, penyimpanan laporan, upload foto, dan klaim memerlukan Supabase.

## 3. Siapkan Supabase

1. Buat project baru di [Supabase](https://supabase.com/dashboard).
2. Tunggu database selesai dibuat.
3. Buka **SQL Editor** di dashboard Supabase.
4. Buka file `supabase/schema.sql` di proyek ini, salin seluruh isinya, tempel ke SQL Editor, lalu klik **Run**.
5. Buka **Project Settings / API** atau tombol **Connect** untuk mendapatkan Project URL dan publishable key.
6. Salin `.env.example` menjadi `.env.local` di folder utama proyek.
7. Isi dua variabel berikut dengan nilai dari project Supabase:

```env
VITE_SUPABASE_URL=https://PROJECT-REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

8. Simpan file lalu hentikan dan jalankan ulang server (`Ctrl+C`, kemudian `npm run dev`).

**Penting:** Jangan pernah memasukkan `service_role` key atau secret key Supabase ke variabel `VITE_*`, frontend, atau GitHub. Frontend hanya boleh menggunakan publishable key. Keamanan akses data diatur melalui Row Level Security (RLS) di SQL.

## 4. Atur autentikasi Supabase

Di Supabase Dashboard, buka **Authentication > URL Configuration**. Untuk pengembangan lokal, tambahkan `http://localhost:5173` ke daftar URL yang diizinkan (Site URL / Redirect URLs sesuai pengaturan dashboard). Atur konfirmasi email sesuai kebutuhan tim. Jika konfirmasi email aktif, pengguna perlu memeriksa email setelah mendaftar.

## 5. Uji fitur

1. Daftarkan dua akun uji dengan email yang bisa diakses.
2. Masuk dengan akun pertama dan buat laporan barang ditemukan.
3. Keluar, lalu masuk dengan akun kedua.
4. Cari laporan akun pertama dan kirim klaim dengan deskripsi ciri kepemilikan.
5. Masuk kembali ke akun pertama, buka **Aktivitas saya**, lalu setujui atau tolak klaim.
6. Jika disetujui, akun pemilik dapat menandai laporan sebagai sudah dikembalikan setelah serah terima dilakukan.

Jangan gunakan data pribadi sungguhan saat demo. Jangan meminta atau membagikan PIN, password, nomor identitas lengkap, atau bukti sensitif pada deskripsi publik.

## 6. Simpan ke GitHub

Buat repository kosong bernama `find-back` di GitHub. Jangan centang Add README jika kamu sudah memakai README dari proyek ini. Di terminal, pada folder proyek, jalankan:

```bash
git init
git add .
git commit -m "chore: initial Find Back MVP"
git branch -M main
git remote add origin https://github.com/USERNAME/find-back.git
git push -u origin main
```

Ganti `USERNAME` dengan username GitHub pemilik repository. Jangan upload `.env.local`; file tersebut sudah diabaikan oleh `.gitignore`.

## 7. Cara kerja tim

- `main`: branch stabil.
- Setiap anggota membuat branch, misalnya `feature/report-form` atau `feature/search`.
- Push branch ke GitHub dan buat Pull Request ke `main`.
- Anggota lain melakukan review dan memeriksa tab **Checks**.
- Merge setelah review disetujui dan CI berstatus hijau.

Contoh:

```bash
git checkout -b feature/report-form
# edit kode
 git add .
git commit -m "feat: add report form"
git push -u origin feature/report-form
```

Lanjutkan dengan membuat Pull Request melalui halaman repository GitHub.

## 8. Deploy ke Vercel

1. Push repository ke GitHub.
2. Masuk ke [Vercel](https://vercel.com/) dan pilih **Add New > Project**.
3. Import repository `find-back`.
4. Framework preset biasanya terdeteksi sebagai **Vite**. Build command `npm run build`, output directory `dist`.
5. Tambahkan Environment Variables dengan nama yang sama seperti `.env.local`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
6. Klik **Deploy**.
7. Setelah mendapat domain Vercel, tambahkan URL production tersebut ke Supabase Authentication URL Configuration.

Setiap push ke branch yang terhubung dapat memicu deployment otomatis. Pull Request juga dapat memiliki preview deployment.

## Catatan keamanan dan batas MVP

- Foto di bucket `item-photos` bersifat publik agar foto barang terlihat pada daftar. Jangan unggah foto identitas, kartu dengan nomor lengkap, dokumen, atau data sensitif.
- RLS membatasi pembuatan laporan ke akun pemilik, perubahan laporan ke pemilik, dan pembacaan klaim ke pengaju/pemilik laporan.
- Untuk produksi publik, tambahkan moderasi laporan, rate limiting/CAPTCHA, verifikasi email, mekanisme pelaporan penyalahgunaan, kebijakan retensi data, dan prosedur serah terima yang aman.
- Versi awal ini belum memiliki chat real-time, peta interaktif, notifikasi email, atau panel admin khusus.
