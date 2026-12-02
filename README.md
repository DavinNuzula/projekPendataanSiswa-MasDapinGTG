# Aplikasi Pendataan Kondisi dan Dukungan Siswa

Aplikasi web berbasis **Node.js**, **Express.js**, **EJS**, **Tailwind CSS**, dan **MySQL** untuk memfasilitasi siswa SMK Negeri 8 Malang dalam melaporkan kondisi tempat tinggal, kondisi hunian, kondisi keluarga, kendala, serta foto pendukung secara aman, sekaligus membantu petugas BK/sekolah dalam memantau dan mencatat tindak lanjut.

## Fitur Utama

### 1. Autentikasi & Manajemen Peran (Role-Based Access Control)
- **Registrasi & Login** dengan enkripsi password menggunakan **bcrypt** dan manajemen sesi menggunakan **express-session**.
- Pemisahan hak akses ketat melalui middleware `requireRole` untuk dua peran pengguna: **Siswa** dan **Petugas**.
- Pencatatan otomatis aktivitas penting (`login`, `lihat`, `ubah`, `ekspor`) ke tabel `audit_log`.

### 2. Portal Siswa (`/siswa`)
- Pengisian dan pembaruan formulir kondisi siswa dengan pilihan jawaban yang empatik (tersedia opsi *"Tidak ingin menjawab"* untuk pertanyaan sensitif).
- **Unggah Foto Pendukung** menggunakan **Multer** dengan validasi format (`JPG`, `JPEG`, `PNG`, `WEBP`), batas ukuran maksimal **2 MB**, dan pembatasan **1 foto per siswa** untuk mencegah penumpukan data.
- **Live Preview & Modal Preview Foto** sebelum maupun sesudah foto tersimpan.
- **Notifikasi Mengambang (*Floating Toast*)** di tengah layar untuk umpan balik keberhasilan maupun pesan kesalahan (*error* ukuran/format file).
- Pemantauan status pengajuan dan pesan tindak lanjut (`pesan_siswa`) dari petugas tanpa mengekspos `catatan_internal`.

### 3. Dashboard Petugas (`/petugas`)
- **Ringkasan Statistik per Status** (`belum_ditinjau`, `perlu_komunikasi`, `dirujuk_bk`, `dalam_pendampingan`, `selesai`) secara agregat tanpa menampilkan nama maupun alamat pribadi siswa.
- **Daftar Pengajuan Siswa** dilengkapi fitur pencarian nama, filter status, *thumbnail* foto pendukung, dan modal *preview* foto ukuran penuh.
- **Halaman Detail & Tindak Lanjut** untuk memperbarui status pengajuan, mengirim `pesan_siswa`, dan mencatat `catatan_internal` khusus petugas, diikuti *redirect* otomatis kembali ke daftar pengajuan beserta notifikasi mengambang.
- **Ekspor Laporan CSV** (`laporan-pengajuan-siswa.csv`) dan halaman riwayat **Audit Log** (`/petugas/audit-log`).

---

## Teknologi yang Digunakan

- **Backend:** Node.js, Express.js
- **Template Engine & Styling:** EJS, Tailwind CSS (CDN), Plus Jakarta Sans
- **Database:** MySQL (`mysql2/promise`)
- **Autentikasi & Keamanan:** `express-session`, `bcrypt`, `dotenv`, parameterized SQL queries
- **Upload File:** `multer`

---

## Struktur Folder Proyek

```text
projekPendataanSiswa-MasDapinGTG/
├── config/
│   └── database.js           # Konfigurasi koneksi pool MySQL (mysql2/promise)
├── controllers/
│   ├── authController.js     # Logika register, login, dan logout
│   ├── petugasController.js  # Logika dashboard, tindak lanjut, audit log, & ekspor CSV
│   └── siswaController.js    # Logika pengajuan kondisi & manajemen foto siswa
├── database/
│   └── sqema.sql             # Skema DDL pembuatan database dan tabel
├── middlewares/
│   ├── authMiddleware.js     # Middleware pengecekan sesi login & role pengguna
│   └── uploadMiddleware.js   # Middleware Multer (filter ekstensi & batas ukuran 2 MB)
├── public/
│   └── uploads/              # Direktori penyimpanan file foto pendukung siswa
├── routes/
│   ├── authRoutes.js         # Endpoint autentikasi (/login, /register, /logout)
│   ├── petugasRoutes.js      # Endpoint khusus petugas (/petugas/*)
│   └── siswaRoutes.js        # Endpoint khusus siswa (/siswa/*)
├── views/
│   ├── detail-log.ejs        # Halaman detail pengajuan & riwayat audit log
│   ├── login.ejs             # Halaman login pengguna
│   ├── petugas.ejs           # Halaman dashboard & daftar pengajuan petugas
│   ├── register.ejs          # Halaman registrasi akun siswa
│   └── siswa.ejs             # Halaman dashboard & formulir kondisi siswa
├── .env                      # Variabel lingkungan (tidak di-commit ke Git)
├── .gitignore                # Daftar file/folder yang diabaikan Git
├── app.js                    # Entry point aplikasi Express
└── package.json              # Daftar dependensi dan script aplikasi
