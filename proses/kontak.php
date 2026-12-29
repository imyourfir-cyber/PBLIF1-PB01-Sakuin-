<?php
/* kontak.php : form Kontak di halaman utama (boleh diakses tanpa login) */
require __DIR__ . '/../pengaturan-sistem/fungsi-bantu.php';

if (metode() !== 'POST') {
    gagal('Metode tidak diizinkan.', 405);
}

// jeda 30 detik antar pesan dari browser yang sama
if (isset($_SESSION['kontak_terakhir']) && time() - $_SESSION['kontak_terakhir'] < 30) {
    gagal('Tunggu sebentar sebelum mengirim pesan lagi.', 429);
}

$in = masukan();
$nama  = teks($in['nama'] ?? '', 'Nama', 100);
$email = teks($in['email'] ?? '', 'Email', 100);
$pesan = teks($in['pesan'] ?? '', 'Pesan', 2000);

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    gagal('Format email tidak valid.');
}

q("INSERT INTO pesan_kontak (nama, email, pesan) VALUES (?, ?, ?)", 'sss', [$nama, $email, $pesan]);
$_SESSION['kontak_terakhir'] = time();
keluar(null, 201);
