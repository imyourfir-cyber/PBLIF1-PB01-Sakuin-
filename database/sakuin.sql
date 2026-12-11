-- =====================================================================
--  Database Sakuin (MySQL / MariaDB)
--  Cara pakai: phpMyAdmin -> tab Import -> pilih file ini -> Go
--  (file ini membuat database "sakuin" otomatis)
--  Akun contoh: username  andi   |  password  123456
-- =====================================================================

CREATE DATABASE IF NOT EXISTS sakuin
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sakuin;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS pesan_kontak, percobaan_login, permintaan_reset,
                     setoran, target_tabungan, anggaran, transaksi, kategori, users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- 1. users : akun pengguna
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama        VARCHAR(100) NOT NULL,
  username    VARCHAR(50)  NOT NULL,
  email       VARCHAR(100) NOT NULL,
  nim         VARCHAR(20)  NOT NULL DEFAULT '',
  password    VARCHAR(255) NOT NULL,               -- hash bcrypt, BUKAN teks asli
  foto        VARCHAR(100) NULL,                   -- nama file di folder uploads/foto
  wajib_ganti TINYINT(1)   NOT NULL DEFAULT 0,     -- 1 = password habis direset admin
  dibuat_pada TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_username (username),
  UNIQUE KEY uq_email (email)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. kategori : kategori pemasukan / pengeluaran milik tiap akun
-- ---------------------------------------------------------------------
CREATE TABLE kategori (
  id      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  nama    VARCHAR(50)  NOT NULL,
  jenis   ENUM('Pemasukan','Pengeluaran') NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_kategori (user_id, jenis, nama),
  CONSTRAINT fk_kategori_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. transaksi : kategori yang masih dipakai tidak boleh dihapus (RESTRICT)
-- ---------------------------------------------------------------------
CREATE TABLE transaksi (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  kategori_id INT UNSIGNED NOT NULL,
  tanggal     DATE         NOT NULL,
  nominal     BIGINT UNSIGNED NOT NULL,
  keterangan  VARCHAR(200) NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  KEY idx_transaksi_user_tanggal (user_id, tanggal),
  CONSTRAINT fk_transaksi_user     FOREIGN KEY (user_id)     REFERENCES users(id)    ON DELETE CASCADE,
  CONSTRAINT fk_transaksi_kategori FOREIGN KEY (kategori_id) REFERENCES kategori(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. anggaran : kategori_id NULL = batas total pengeluaran sebulan
--    Anggaran ikut terhapus kalau kategorinya dihapus (CASCADE)
-- ---------------------------------------------------------------------
CREATE TABLE anggaran (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  kategori_id INT UNSIGNED NULL,
  batas       BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_anggaran_user     FOREIGN KEY (user_id)     REFERENCES users(id)    ON DELETE CASCADE,
  CONSTRAINT fk_anggaran_kategori FOREIGN KEY (kategori_id) REFERENCES kategori(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. target_tabungan dan 6. setoran (setoran ikut terhapus bersama targetnya)
-- ---------------------------------------------------------------------
CREATE TABLE target_tabungan (
  id      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  nama    VARCHAR(100) NOT NULL,
  target  BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_target_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE setoran (
  id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id   INT UNSIGNED NOT NULL,
  target_id INT UNSIGNED NOT NULL,
  tanggal   DATE NOT NULL,
  nominal   BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_setoran_user   FOREIGN KEY (user_id)   REFERENCES users(id)            ON DELETE CASCADE,
  CONSTRAINT fk_setoran_target FOREIGN KEY (target_id) REFERENCES target_tabungan(id)  ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. permintaan_reset : catatan "lupa password" + token link reset (disimpan sebagai hash)
-- ---------------------------------------------------------------------
CREATE TABLE permintaan_reset (
  id      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  status  ENUM('menunggu','selesai') NOT NULL DEFAULT 'menunggu',
  waktu   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  token_hash  CHAR(64)  NULL,                      -- SHA-256 dari token di link email
  kedaluwarsa DATETIME  NULL,                      -- link mati setelah waktu ini
  PRIMARY KEY (id),
  KEY idx_reset_token (token_hash),
  CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 8. percobaan_login : pembatas percobaan login yang gagal
-- ---------------------------------------------------------------------
CREATE TABLE percobaan_login (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  ip       VARCHAR(45) NOT NULL,
  waktu    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_percobaan (username, ip, waktu)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 9. pesan_kontak : pesan dari form Kontak di halaman utama
-- ---------------------------------------------------------------------
CREATE TABLE pesan_kontak (
  id    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama  VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL,
  pesan TEXT NOT NULL,
  waktu TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;


-- =====================================================================
--  DATA CONTOH (sama seperti data contoh di versi localStorage)
--  Tanggal dibuat relatif terhadap bulan berjalan supaya dashboard tidak kosong.
-- =====================================================================
INSERT INTO users (id, nama, username, email, nim, password)
VALUES (1, 'Andi Pratama', 'andi', 'andi@email.com', '2301234', '$2y$10$xDYWIqGLcNTrZsMAW6Cqo.XIoc.V7C4OWTbYulnf93V4TcPtIdzMK');

INSERT INTO kategori (id, user_id, nama, jenis) VALUES
  (1, 1, 'Uang Saku',    'Pemasukan'),
  (2, 1, 'Beasiswa',     'Pemasukan'),
  (3, 1, 'Makan',        'Pengeluaran'),
  (4, 1, 'Transportasi', 'Pengeluaran'),
  (5, 1, 'Hiburan',      'Pengeluaran');

SET @awal := DATE_FORMAT(CURDATE(), '%Y-%m-01');

INSERT INTO transaksi (user_id, kategori_id, tanggal, nominal, keterangan) VALUES
  (1, 1, DATE_ADD(@awal, INTERVAL 0  DAY), 1500000, 'Kiriman bulanan'),
  (1, 2, DATE_ADD(@awal, INTERVAL 2  DAY), 2000000, 'Beasiswa semester ganjil'),
  (1, 3, DATE_ADD(@awal, INTERVAL 1  DAY),   45000, 'Makan siang kantin'),
  (1, 4, DATE_ADD(@awal, INTERVAL 3  DAY),   30000, 'Ojek online ke kampus'),
  (1, 3, DATE_ADD(@awal, INTERVAL 5  DAY),  120000, 'Makan bareng teman'),
  (1, 5, DATE_ADD(@awal, INTERVAL 6  DAY),   75000, 'Nonton bioskop'),
  (1, 3, DATE_ADD(@awal, INTERVAL 8  DAY),   85000, 'Belanja bahan makanan'),
  (1, 4, DATE_ADD(@awal, INTERVAL 9  DAY),   50000, 'Isi bensin'),
  (1, 3, DATE_ADD(@awal, INTERVAL 11 DAY),   90000, 'Makan malam');

INSERT INTO anggaran (user_id, kategori_id, batas) VALUES
  (1, NULL, 2000000),
  (1, 3,     300000),
  (1, 5,     150000);

INSERT INTO target_tabungan (id, user_id, nama, target) VALUES
  (1, 1, 'Laptop baru',  8000000),
  (2, 1, 'Dana darurat', 2000000);

INSERT INTO setoran (user_id, target_id, tanggal, nominal) VALUES
  (1, 1, DATE_ADD(@awal, INTERVAL 4  DAY), 500000),
  (1, 1, DATE_ADD(@awal, INTERVAL 7  DAY), 300000),
  (1, 2, DATE_ADD(@awal, INTERVAL 10 DAY), 200000);
