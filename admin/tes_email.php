<?php
/* tes_email.php : mencoba kirim email dari terminal 
   Pakai :  php admin/tes_email.php emailkamu@gmail.com */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Hanya bisa dijalankan dari terminal.');
}

require __DIR__ . '/../pengaturan-sistem/surat.php';

$tujuan = $argv[1] ?? '';
if ($tujuan === '') {
    exit("Cara pakai:\n  php admin/tes_email.php emailkamu@gmail.com\n");
}

ini_set('log_errors', '1');
ini_set('error_log', 'php://stderr');   // tampilkan detail error di layar

echo kirimEmail($tujuan, 'Tes email Sakuin', "Halo!\n\nKalau email ini masuk, pengaturan email Sakuin sudah benar.")
    ? "Berhasil terkirim ke $tujuan. Cek inbox (atau folder Spam).\n"
    : "GAGAL. Lihat pesan [Sakuin] di atas untuk alasannya.\n";
