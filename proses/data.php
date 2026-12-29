<?php
/* data.php : mengambil semua data milik akun yang sedang login dalam satu permintaan */
require __DIR__ . '/../pengaturan-sistem/fungsi-bantu.php';

if (metode() !== 'GET') {
    gagal('Metode tidak diizinkan.', 405);
}

$u = wajibLogin(true);
$uid = (int) $u['id'];

$hasil = ['user' => formatUser($u), 'kategori' => [], 'transaksi' => []];

// Akun yang wajib ganti password belum boleh melihat data keuangan
if ($u['wajib_ganti']) {
    keluar($hasil);
}

foreach (semua(q("SELECT id, nama, jenis FROM kategori WHERE user_id = ? ORDER BY id", 'i', [$uid])) as $r) {
    $hasil['kategori'][] = ['id' => (int) $r['id'], 'nama' => $r['nama'], 'jenis' => $r['jenis']];
}

pastikanKolomJam();

foreach (semua(q("SELECT id, kategori_id, tanggal, jam, nominal, keterangan FROM transaksi WHERE user_id = ? ORDER BY id", 'i', [$uid])) as $r) {
    $hasil['transaksi'][] = ['id' => (int) $r['id'], 'tanggal' => $r['tanggal'],
                             'jam' => $r['jam'] === null ? '' : substr($r['jam'], 0, 5),
                             'kategoriId' => (int) $r['kategori_id'],
                             'nominal' => (int) $r['nominal'], 'keterangan' => $r['keterangan']];
}

keluar($hasil);
