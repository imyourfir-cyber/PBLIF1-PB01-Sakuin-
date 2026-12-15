<?php
/* kategori.php : POST = tambah, PUT = ubah, DELETE = hapus (?id=) */
require __DIR__ . '/../config/helper.php';

$u = wajibLogin();
$uid = (int) $u['id'];

function bacaKategori(array $in, int $uid, int $idSendiri = 0): array {
    $nama  = teks($in['nama'] ?? '', 'Nama kategori', 50);
    $jenis = $in['jenis'] ?? '';
    if (!in_array($jenis, ['Pemasukan', 'Pengeluaran'], true)) {
        gagal('Jenis harus Pemasukan atau Pengeluaran.');
    }
    $kembar = satu(q("SELECT id FROM kategori WHERE user_id = ? AND jenis = ? AND nama = ? AND id <> ?",
                     'issi', [$uid, $jenis, $nama, $idSendiri]));
    if ($kembar) {
        gagal('Kategori sudah ada.', 409);
    }
    return [$nama, $jenis];
}

switch (metode()) {

    case 'POST':
        [$nama, $jenis] = bacaKategori(masukan(), $uid);
        q("INSERT INTO kategori (user_id, nama, jenis) VALUES (?, ?, ?)", 'iss', [$uid, $nama, $jenis]);
        keluar(['id' => idBaru()], 201);

    case 'PUT':
        $in = masukan();
        $id = idDari($in['id'] ?? null);
        denganKunciSaldo($uid, function () use ($in, $id, $uid) {
            $lama = satu(q("SELECT jenis FROM kategori WHERE id = ? AND user_id = ?", 'ii', [$id, $uid]));
            if (!$lama) {
                gagal('Kategori tidak ditemukan.', 404);
            }
            [$nama, $jenis] = bacaKategori($in, $uid, $id);

            if ($lama['jenis'] !== $jenis && $jenis === 'Pengeluaran') {
                $totalKategori = (int) (satu(q(
                    "SELECT COALESCE(SUM(nominal), 0) AS total FROM transaksi WHERE user_id = ? AND kategori_id = ?",
                    'ii', [$uid, $id]
                ))['total'] ?? 0);

                if ($totalKategori > 0) {
                    $saldoSekarang = saldoUser($uid);
                    pastikanSaldoTidakMinus(
                        $saldoSekarang,
                        $saldoSekarang - (2 * $totalKategori),
                        'mengubah jenis kategori ini ke Pengeluaran'
                    );
                }
            }

            q("UPDATE kategori SET nama = ?, jenis = ? WHERE id = ? AND user_id = ?", 'ssii', [$nama, $jenis, $id, $uid]);
            if ($jenis !== 'Pengeluaran') {
                q("DELETE FROM anggaran WHERE kategori_id = ? AND user_id = ?", 'ii', [$id, $uid]);
            }
        });
        keluar(['id' => $id]);

    case 'DELETE':
        $id = idDari($_GET['id'] ?? null);
        if (!milik('kategori', $id, $uid)) {
            gagal('Kategori tidak ditemukan.', 404);
        }
        $dipakai = satu(q("SELECT COUNT(*) AS n FROM transaksi WHERE kategori_id = ?", 'i', [$id]))['n'];
        if ($dipakai > 0) {
            gagal('Kategori masih dipakai transaksi, hapus transaksinya dulu.', 409);
        }
        q("DELETE FROM kategori WHERE id = ? AND user_id = ?", 'ii', [$id, $uid]);
        keluar(null);

    default:
        gagal('Metode tidak diizinkan.', 405);
}
