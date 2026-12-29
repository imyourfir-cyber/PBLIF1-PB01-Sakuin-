-- Jalankan SEKALI di phpMyAdmin (pilih database "sakuin" -> tab SQL) kalau database sudah terlanjur diimpor
-- dan kamu tidak mau mengimpor ulang (impor ulang menghapus semua data).
USE sakuin;
ALTER TABLE permintaan_reset
  ADD COLUMN token_hash  CHAR(64) NULL AFTER waktu,
  ADD COLUMN kedaluwarsa DATETIME NULL AFTER token_hash,
  ADD KEY idx_reset_token (token_hash);
