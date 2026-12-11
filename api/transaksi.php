<?php
/* transaksi.php : POST = tambah, PUT = ubah, DELETE = hapus (?id=) */
require __DIR__ . '/../config/helper.php';

$u = wajibLogin();
$uid = (int) $u['id'];

function bacaTransaksi(array $in, int $uid): array {
    $tgl = tanggal($in['tanggal'] ?? null);
    $kategoriId = idDari($in['kategoriId'] ?? null, 'Kategori');
    $nominal = nominal($in['nominal'] ?? null, 'Nominal');
    $ket = teks($in['keterangan'] ?? '', 'Keterangan', 200, false);

    if (!milik('kategori', $kategoriId, $uid)) {
        gagal('Kategori tidak ditemukan.', 404);
    }
    return [$tgl, $kategoriId, $nominal, $ket];
}

switch (metode()) {

    case 'POST':
        [$tgl, $kid, $nom, $ket] = bacaTransaksi(masukan(), $uid);
        q("INSERT INTO transaksi (user_id, kategori_id, tanggal, nominal, keterangan) VALUES (?, ?, ?, ?, ?)",
          'iisis', [$uid, $kid, $tgl, $nom, $ket]);
        keluar(['id' => idBaru()], 201);

    case 'PUT':
        $in = masukan();
        $id = idDari($in['id'] ?? null);
        if (!milik('transaksi', $id, $uid)) {
            gagal('Transaksi tidak ditemukan.', 404);
        }
        [$tgl, $kid, $nom, $ket] = bacaTransaksi($in, $uid);
        q("UPDATE transaksi SET kategori_id = ?, tanggal = ?, nominal = ?, keterangan = ? WHERE id = ? AND user_id = ?",
          'isisii', [$kid, $tgl, $nom, $ket, $id, $uid]);
        keluar(['id' => $id]);

    case 'DELETE':
        $id = idDari($_GET['id'] ?? null);
        if (!milik('transaksi', $id, $uid)) {
            gagal('Transaksi tidak ditemukan.', 404);
        }
        q("DELETE FROM transaksi WHERE id = ? AND user_id = ?", 'ii', [$id, $uid]);
        keluar(null);

    default:
        gagal('Metode tidak diizinkan.', 405);
}
