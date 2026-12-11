<?php
/* data.php : mengambil semua data milik akun yang sedang login dalam satu permintaan */
require __DIR__ . '/../config/helper.php';

if (metode() !== 'GET') {
    gagal('Metode tidak diizinkan.', 405);
}

$u = wajibLogin(true);
$uid = (int) $u['id'];

$hasil = ['user' => formatUser($u), 'kategori' => [], 'transaksi' => [],
          'anggaran' => [], 'target' => [], 'setoran' => []];

// Akun yang wajib ganti password belum boleh melihat data keuangan
if ($u['wajib_ganti']) {
    keluar($hasil);
}

foreach (semua(q("SELECT id, nama, jenis FROM kategori WHERE user_id = ? ORDER BY id", 'i', [$uid])) as $r) {
    $hasil['kategori'][] = ['id' => (int) $r['id'], 'nama' => $r['nama'], 'jenis' => $r['jenis']];
}

foreach (semua(q("SELECT id, kategori_id, tanggal, nominal, keterangan FROM transaksi WHERE user_id = ? ORDER BY id", 'i', [$uid])) as $r) {
    $hasil['transaksi'][] = ['id' => (int) $r['id'], 'tanggal' => $r['tanggal'], 'kategoriId' => (int) $r['kategori_id'],
                             'nominal' => (int) $r['nominal'], 'keterangan' => $r['keterangan']];
}

foreach (semua(q("SELECT id, kategori_id, batas FROM anggaran WHERE user_id = ? ORDER BY id", 'i', [$uid])) as $r) {
    $hasil['anggaran'][] = ['id' => (int) $r['id'], 'kategoriId' => $r['kategori_id'] === null ? null : (int) $r['kategori_id'],
                            'batas' => (int) $r['batas']];
}

foreach (semua(q("SELECT id, nama, target FROM target_tabungan WHERE user_id = ? ORDER BY id", 'i', [$uid])) as $r) {
    $hasil['target'][] = ['id' => (int) $r['id'], 'nama' => $r['nama'], 'target' => (int) $r['target']];
}

foreach (semua(q("SELECT id, target_id, tanggal, nominal FROM setoran WHERE user_id = ? ORDER BY id", 'i', [$uid])) as $r) {
    $hasil['setoran'][] = ['id' => (int) $r['id'], 'tanggal' => $r['tanggal'], 'targetId' => (int) $r['target_id'],
                           'nominal' => (int) $r['nominal']];
}

keluar($hasil);
