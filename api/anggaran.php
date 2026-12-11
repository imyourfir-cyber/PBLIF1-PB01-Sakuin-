<?php
/* anggaran.php : POST = atur batas (tambah atau ubah), DELETE = hapus (?id=)
   Satu batas untuk satu kategori: kalau sudah ada, nilainya diganti.
   kategoriId = null berarti batas total pengeluaran sebulan. */
require __DIR__ . '/../config/helper.php';

$u = wajibLogin();
$uid = (int) $u['id'];

switch (metode()) {

    case 'POST':
        $in = masukan();
        $batas = nominal($in['batas'] ?? null, 'Batas');
        $kid = null;

        if (isset($in['kategoriId']) && $in['kategoriId'] !== '') {
            $kid = idDari($in['kategoriId'], 'Kategori');
            $k = satu(q("SELECT jenis FROM kategori WHERE id = ? AND user_id = ?", 'ii', [$kid, $uid]));
            if (!$k) {
                gagal('Kategori tidak ditemukan.', 404);
            }
            if ($k['jenis'] !== 'Pengeluaran') {
                gagal('Batas hanya untuk kategori pengeluaran.');
            }
        }

        // <=> membandingkan dengan aman, termasuk NULL
        $ada = satu(q("SELECT id FROM anggaran WHERE user_id = ? AND kategori_id <=> ?", 'ii', [$uid, $kid]));
        if ($ada) {
            q("UPDATE anggaran SET batas = ? WHERE id = ?", 'ii', [$batas, $ada['id']]);
            keluar(['id' => (int) $ada['id']]);
        }
        q("INSERT INTO anggaran (user_id, kategori_id, batas) VALUES (?, ?, ?)", 'iii', [$uid, $kid, $batas]);
        keluar(['id' => idBaru()], 201);

    case 'DELETE':
        $id = idDari($_GET['id'] ?? null);
        if (!milik('anggaran', $id, $uid)) {
            gagal('Anggaran tidak ditemukan.', 404);
        }
        q("DELETE FROM anggaran WHERE id = ? AND user_id = ?", 'ii', [$id, $uid]);
        keluar(null);

    default:
        gagal('Metode tidak diizinkan.', 405);
}
