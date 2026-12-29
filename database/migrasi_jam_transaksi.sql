-- Jalankan SEKALI di phpMyAdmin (pilih database "sakuin" -> tab SQL) kalau database sudah terlanjur diimpor
-- dan kamu tidak mau mengimpor ulang (impor ulang menghapus semua data).
-- Menambahkan kolom jam transaksi (transaksi lama akan tampil dengan jam "-" sampai diubah).
USE sakuin;
ALTER TABLE transaksi
  ADD COLUMN jam TIME NULL AFTER tanggal;
