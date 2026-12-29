<?php
/* reset_password.php versi hanya bisa dijalankan dari terminal / CMD)

   Lihat permintaan reset yang menunggu :  php admin/reset_password.php --daftar
   Reset password sebuah akun           :  php admin/reset_password.php username

   Password sementara ditampilkan di layar -> kirim ke email pengguna.
   Saat pengguna login, dia wajib membuat password baru. */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Hanya bisa dijalankan dari terminal.');
}

require __DIR__ . '/../pengaturan-sistem/koneksi.php';

$arg = $argv[1] ?? '';

if ($arg === '' ) {
    exit("Cara pakai:\n  php admin/reset_password.php --daftar\n  php admin/reset_password.php <username>\n");
}

/* ---------- Daftar permintaan yang menunggu ---------- */
if ($arg === '--daftar') {
    $r = mysqli_query($koneksi,
        "SELECT p.waktu, u.username, u.nama, u.email
         FROM permintaan_reset p JOIN users u ON u.id = p.user_id
         WHERE p.status = 'menunggu' ORDER BY p.waktu");
    if (mysqli_num_rows($r) === 0) {
        exit("Tidak ada permintaan reset.\n");
    }
    while ($b = mysqli_fetch_assoc($r)) {
        echo "{$b['waktu']}  {$b['username']}  ({$b['nama']}, {$b['email']})\n";
    }
    exit;
}

/* ---------- Reset satu akun ---------- */
$st = mysqli_prepare($koneksi, "SELECT id, nama, email FROM users WHERE username = ?");
mysqli_stmt_bind_param($st, 's', $arg);
mysqli_stmt_execute($st);
$u = mysqli_fetch_assoc(mysqli_stmt_get_result($st));

if (!$u) {
    exit("Username '$arg' tidak ditemukan.\n");
}

// 10 karakter acak, tanpa huruf yang mirip (0/O, 1/l/I)
$huruf = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
$sementara = '';
for ($i = 0; $i < 10; $i++) {
    $sementara .= $huruf[random_int(0, strlen($huruf) - 1)];
}

$hash = password_hash($sementara, PASSWORD_BCRYPT);
$st = mysqli_prepare($koneksi, "UPDATE users SET password = ?, wajib_ganti = 1 WHERE id = ?");
mysqli_stmt_bind_param($st, 'si', $hash, $u['id']);
mysqli_stmt_execute($st);

echo "Password {$u['nama']} ({$arg}) sudah direset.\n";
echo "Password sementara : $sementara\n";
echo "Kirim ke email     : {$u['email']}\n";
