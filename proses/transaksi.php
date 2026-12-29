<?php
/* transaksi.php : POST = tambah, PUT = ubah, DELETE = hapus (?id=)
   Menjaga saldo pengguna tidak pernah menjadi minus pada setiap mutasi. */
require __DIR__ . '/../pengaturan-sistem/fungsi-bantu.php';

$u = wajibLogin();
$uid = (int) $u['id'];
pastikanKolomJam();

function bacaTransaksi(array $in, int $uid): array {
    $tgl = tanggal($in['tanggal'] ?? null);
    $jam = jam($in['jam'] ?? null);
    $kategoriId = idDari($in['kategoriId'] ?? null, 'Kategori');
    $nominal = nominal($in['nominal'] ?? null, 'Jumlah uang');
    $ket = teks($in['keterangan'] ?? '', 'Catatan', 200);

    $k = satu(q("SELECT jenis FROM kategori WHERE id = ? AND user_id = ?", 'ii', [$kategoriId, $uid]));
    if (!$k) {
        gagal('Kategori tidak ditemukan.', 404);
    }
    return [$tgl, $jam, $kategoriId, $nominal, $ket, $k['jenis']];
}

switch (metode()) {

    case 'POST':
        $in = masukan();
        $id = denganKunciSaldo($uid, function () use ($in, $uid) {
            [$tgl, $jam, $kid, $nom, $ket, $jenis] = bacaTransaksi($in, $uid);
            $saldoSekarang = saldoUser($uid);
            $efek = ($jenis === 'Pemasukan') ? $nom : -$nom;
            pastikanSaldoTidakMinus($saldoSekarang, $saldoSekarang + $efek, 'mencatat pengeluaran ini');

            q("INSERT INTO transaksi (user_id, kategori_id, tanggal, jam, nominal, keterangan) VALUES (?, ?, ?, ?, ?, ?)",
              'iissis', [$uid, $kid, $tgl, $jam, $nom, $ket]);
            return idBaru();
        });
        keluar(['id' => $id], 201);

    case 'PUT':
        $in = masukan();
        $id = idDari($in['id'] ?? null);
        denganKunciSaldo($uid, function () use ($in, $id, $uid) {
            $lama = satu(q(
                "SELECT t.nominal, k.jenis
                 FROM transaksi t
                 JOIN kategori k ON k.id = t.kategori_id
                 WHERE t.id = ? AND t.user_id = ?",
                'ii', [$id, $uid]
            ));
            if (!$lama) {
                gagal('Transaksi tidak ditemukan.', 404);
            }

            [$tgl, $jam, $kid, $nom, $ket, $jenisBaru] = bacaTransaksi($in, $uid);
            $saldoSekarang = saldoUser($uid);
            $efekLama = ($lama['jenis'] === 'Pemasukan') ? (int) $lama['nominal'] : -(int) $lama['nominal'];
            $efekBaru = ($jenisBaru === 'Pemasukan') ? $nom : -$nom;

            pastikanSaldoTidakMinus($saldoSekarang, $saldoSekarang - $efekLama + $efekBaru, 'mengubah transaksi ini');

            q("UPDATE transaksi SET kategori_id = ?, tanggal = ?, jam = ?, nominal = ?, keterangan = ? WHERE id = ? AND user_id = ?",
              'issisii', [$kid, $tgl, $jam, $nom, $ket, $id, $uid]);
        });
        keluar(['id' => $id]);

    case 'DELETE':
        $id = idDari($_GET['id'] ?? null);
        denganKunciSaldo($uid, function () use ($id, $uid) {
            $lama = satu(q(
                "SELECT t.nominal, k.jenis
                 FROM transaksi t
                 JOIN kategori k ON k.id = t.kategori_id
                 WHERE t.id = ? AND t.user_id = ?",
                'ii', [$id, $uid]
            ));
            if (!$lama) {
                gagal('Transaksi tidak ditemukan.', 404);
            }

            $saldoSekarang = saldoUser($uid);
            $efekLama = ($lama['jenis'] === 'Pemasukan') ? (int) $lama['nominal'] : -(int) $lama['nominal'];
            pastikanSaldoTidakMinus($saldoSekarang, $saldoSekarang - $efekLama, 'menghapus pemasukan ini (uangnya sudah terpakai)');

            q("DELETE FROM transaksi WHERE id = ? AND user_id = ?", 'ii', [$id, $uid]);
        });
        keluar(null);

    default:
        gagal('Metode tidak diizinkan.', 405);
}
