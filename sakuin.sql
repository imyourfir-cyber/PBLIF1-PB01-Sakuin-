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
                     transaksi, kategori, users;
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
  jam         TIME         NULL,                   -- jam transaksi (NULL = data lama tanpa jam)
  nominal     BIGINT UNSIGNED NOT NULL,
  keterangan  VARCHAR(200) NOT NULL DEFAULT '',    -- catatan transaksi (wajib diisi)
  PRIMARY KEY (id),
  KEY idx_transaksi_user_tanggal (user_id, tanggal),
  CONSTRAINT fk_transaksi_user     FOREIGN KEY (user_id)     REFERENCES users(id)    ON DELETE CASCADE,
  CONSTRAINT fk_transaksi_kategori FOREIGN KEY (kategori_id) REFERENCES kategori(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. permintaan_reset : catatan "lupa password" + token link reset (disimpan sebagai hash)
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
-- 5. percobaan_login : pembatas percobaan login yang gagal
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
-- 6. pesan_kontak : pesan dari form Kontak di halaman utama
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

INSERT INTO transaksi (user_id, kategori_id, tanggal, jam, nominal, keterangan) VALUES
  (1, 1, DATE_ADD(@awal, INTERVAL 0  DAY), '08:15:00', 1500000, 'Kiriman bulanan'),
  (1, 2, DATE_ADD(@awal, INTERVAL 2  DAY), '10:30:00', 2000000, 'Beasiswa semester ganjil'),
  (1, 3, DATE_ADD(@awal, INTERVAL 1  DAY), '12:10:00',   45000, 'Makan siang kantin'),
  (1, 4, DATE_ADD(@awal, INTERVAL 3  DAY), '07:20:00',   30000, 'Ojek online ke kampus'),
  (1, 3, DATE_ADD(@awal, INTERVAL 5  DAY), '19:00:00',  120000, 'Makan bareng teman'),
  (1, 5, DATE_ADD(@awal, INTERVAL 6  DAY), '20:45:00',   75000, 'Nonton bioskop'),
  (1, 3, DATE_ADD(@awal, INTERVAL 8  DAY), '16:30:00',   85000, 'Belanja bahan makanan'),
  (1, 4, DATE_ADD(@awal, INTERVAL 9  DAY), '09:05:00',   50000, 'Isi bensin'),
  (1, 3, DATE_ADD(@awal, INTERVAL 11 DAY), '18:40:00',   90000, 'Makan malam');
