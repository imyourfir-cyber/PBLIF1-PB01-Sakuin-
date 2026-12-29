<?php
/* foto.php : POST (multipart) = ganti foto profil. Hanya JPEG/PNG/WebP, maksimal 2 MB. */
require __DIR__ . '/../pengaturan-sistem/fungsi-bantu.php';

$u = wajibLogin();

if (metode() !== 'POST') {
    gagal('Metode tidak diizinkan.', 405);
}
// Form dari situs lain tidak bisa menambah header sendiri, jadi ini penangkal CSRF
if (($_SERVER['HTTP_X_SAKUIN'] ?? '') !== '1') {
    gagal('Permintaan tidak sah.', 403);
}

$f = $_FILES['foto'] ?? null;
if (!$f || $f['error'] === UPLOAD_ERR_NO_FILE) {
    gagal('Pilih file foto dulu.');
}
if ($f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE || $f['size'] > 2 * 1024 * 1024) {
    gagal('Foto maksimal 2 MB.', 413);
}
if ($f['error'] !== UPLOAD_ERR_OK) {
    gagal('Foto gagal diunggah.', 500);
}

// Jenis file dibaca dari isi file, bukan dari nama atau tipe kiriman browser
$mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
$ekstensi = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'][$mime] ?? null;
if (!$ekstensi || @getimagesize($f['tmp_name']) === false) {
    gagal('Format foto harus JPEG, PNG, atau WebP.', 415);
}

$folder = __DIR__ . '/../uploads/foto/';
$nama = bin2hex(random_bytes(16)) . '.' . $ekstensi;

if (!move_uploaded_file($f['tmp_name'], $folder . $nama)) {
    gagal('Foto gagal disimpan di server.', 500);
}

// hapus foto lama
if ($u['foto'] && is_file($folder . basename($u['foto']))) {
    unlink($folder . basename($u['foto']));
}

q("UPDATE users SET foto = ? WHERE id = ?", 'si', [$nama, $u['id']]);
keluar(formatUser(penggunaLogin()));
