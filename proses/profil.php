<?php
/* profil.php : PUT = ubah nama, email, NIM */
require __DIR__ . '/../pengaturan-sistem/fungsi-bantu.php';

$u = wajibLogin();

if (metode() !== 'PUT') {
    gagal('Metode tidak diizinkan.', 405);
}

$in = masukan();
$nama  = teks($in['nama'] ?? '', 'Nama lengkap', 100);
$email = strtolower(teks($in['email'] ?? '', 'Email', 100));
$nim   = nimValid($in['nim'] ?? '');

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    gagal('Format email tidak valid.');
}
if (satu(q("SELECT id FROM users WHERE email = ? AND id <> ?", 'si', [$email, $u['id']]))) {
    gagal('Email sudah dipakai akun lain.', 409);
}
if (satu(q("SELECT id FROM users WHERE nim = ? AND id <> ?", 'si', [$nim, $u['id']]))) {
    gagal('NIM sudah dipakai akun lain.', 409);
}

q("UPDATE users SET nama = ?, email = ?, nim = ? WHERE id = ?", 'sssi', [$nama, $email, $nim, $u['id']]);
keluar(formatUser(penggunaLogin()));
