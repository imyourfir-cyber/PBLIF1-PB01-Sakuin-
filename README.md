# Sakuin — Aplikasi Pencatat Keuangan Mahasiswa (PHP + MySQL)

Sebelumnya semua data disimpan di `localStorage` browser. Sekarang datanya disimpan di
**database MySQL** lewat **backend PHP** (mysqli, sama seperti yang dipakai di Praktikum 8–10).

## Cara menjalankan (XAMPP / Laragon)

1. Letakkan folder project ini di `xampp/htdocs/` (atau `laragon/www/`).
2. Nyalakan **Apache** dan **MySQL**.
3. Buka `http://localhost/phpmyadmin` → tab **Import** → pilih `database/sakuin.sql` → **Go**.
   (Database `sakuin` dibuat otomatis. Mengimpor ulang akan mengosongkan dan membuat ulang semua tabel.)
4. Kalau MySQL-mu memakai password, ubah `config/koneksi.php` (`$pass`).
5. Buka `http://localhost/PBLIF1-PB01-Sakuin--main/`  
   **Wajib lewat `http://localhost/...`**, bukan klik dua kali file `.html` (file:// tidak menjalankan PHP).
6. Login dengan akun contoh: **username `andi`**, **password `123456`** — atau daftar akun baru.

## Struktur folder baru

```
config/koneksi.php      koneksi database (mirip koneksi.php di praktikum)
config/helper.php       fungsi bantu: JSON, validasi input, session, query aman
api/auth.php            login, daftar, logout, lupa password, ganti password
api/data.php            ambil semua data milik akun yang login (1x per halaman)
api/kategori.php        POST tambah | PUT ubah | DELETE hapus
api/transaksi.php       POST tambah | PUT ubah | DELETE hapus
api/anggaran.php        POST atur batas (tambah/ubah) | DELETE hapus
api/tabungan.php        ?res=target dan ?res=setoran
api/profil.php          PUT ubah nama / email / NIM
api/foto.php            POST unggah foto profil  -> disimpan di uploads/foto/
api/kontak.php          POST pesan dari form Kontak di halaman utama
admin/reset_password.php  alat admin (terminal) untuk reset password manual
admin/tes_email.php     tes kirim email dari terminal
assets/js/export.js     mesin ekspor Laporan & Transaksi ke PDF (.pdf) dan Excel (.xlsx) offline
config/email.php        pengaturan SMTP Gmail (rahasia)
config/surat.php        fungsi kirimEmail()
auth/reset-password.html  halaman buat password baru dari link email
database/sakuin.sql     struktur tabel + data contoh
```

File di `assets/js/` diubah supaya memanggil API (`fetch`) alih-alih `localStorage`.
File HTML tidak diubah.

## Database `sakuin`

| Tabel | Isi |
|---|---|
| `users` | akun (password disimpan sebagai **hash bcrypt**), foto, tanda wajib ganti password |
| `kategori` | kategori pemasukan / pengeluaran milik tiap akun |
| `transaksi` | transaksi; kategori yang masih dipakai **tidak bisa dihapus** (`RESTRICT`) |
| `anggaran` | batas pengeluaran; `kategori_id` NULL = batas total bulanan |
| `target_tabungan`, `setoran` | target tabungan dan setorannya (ikut terhapus bersama target) |
| `permintaan_reset` | catatan "lupa password" untuk admin |
| `percobaan_login` | pembatas login gagal (5x / 10 menit) |
| `pesan_kontak` | pesan dari form Kontak |

Semua tabel data punya `user_id`, dan setiap query di server selalu memfilter dengan akun yang login,
jadi satu akun tidak bisa melihat atau mengubah data akun lain.

## Lupa password (email otomatis)

Pengguna mengisi username + email di halaman *Lupa password* → server mengirim **link reset** ke email akun
lewat SMTP Gmail (`config/surat.php`). Link berlaku 1 jam dan hanya bisa dipakai sekali. Pengguna membuka link,
membuat password baru (`auth/reset-password.html`), lalu login. Di database hanya tersimpan **hash** token.

### Pengaturan email (wajib, sekali saja)

1. Buka `config/email.php`, isi `sandi` dengan **Sandi Aplikasi Gmail** untuk `appsakuin@gmail.com`
   (Akun Google → Keamanan → Verifikasi 2 Langkah → Sandi aplikasi). Bukan password login Gmail biasa.
2. Pastikan `base_url` sesuai alamat aplikasi di browser.
3. Database lama: jalankan `database/migrasi_reset_email.sql` sekali (atau impor ulang `sakuin.sql`).
4. Tes: `php admin/tes_email.php emailkamu@gmail.com`

`config/email.php` berisi sandi dan sudah masuk `.gitignore`, jangan di-upload ke GitHub.

### Cadangan lewat admin (opsional)

`php admin/reset_password.php andi` tetap bisa dipakai untuk membuat password sementara secara manual.

## Keamanan yang sudah ditangani

- Semua query memakai *prepared statement* (aman dari SQL injection).
- Password di-hash (`password_hash`), sesi di-regenerate saat login, cookie `HttpOnly` + `SameSite=Lax`.
- Permintaan tulis wajib `Content-Type: application/json` (penangkal CSRF); unggah foto wajib header khusus.
- Unggah foto: tipe dicek dari isi file, maksimal 2 MB, nama file diacak, eksekusi PHP di folder upload diblokir.
- Folder `config/`, `database/`, `admin/` ditutup lewat `.htaccess`.

## Catatan

- Tema (terang/gelap) dan notifikasi ON/OFF tetap disimpan di browser karena itu pengaturan tampilan per perangkat.
- Akun baru mendapat 5 kategori bawaan tetapi **tanpa** transaksi contoh (di versi lama, akun baru ikut melihat data contoh).
- Pesan dari form Kontak dibaca langsung di tabel `pesan_kontak` lewat phpMyAdmin.
