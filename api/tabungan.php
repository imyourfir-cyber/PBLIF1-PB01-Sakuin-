<?php
/* tabungan.php : target tabungan dan setoran
   ?res=target   -> POST tambah | PUT ubah | DELETE hapus (?id=, setorannya ikut terhapus)
   ?res=setoran  -> POST nabung (dengan penjagaan saldo) | DELETE hapus (?id=) */
require __DIR__ . '/../config/helper.php';

$u = wajibLogin();
$uid = (int) $u['id'];
$res = $_GET['res'] ?? '';
$m = metode();

/* ---------- Target tabungan ---------- */
if ($res === 'target') {
    if ($m === 'POST' || $m === 'PUT') {
        $in = masukan();
        $nama = teks($in['nama'] ?? '', 'Nama target', 100);
        $target = nominal($in['target'] ?? null, 'Jumlah target');

        if ($m === 'POST') {
            q("INSERT INTO target_tabungan (user_id, nama, target) VALUES (?, ?, ?)", 'isi', [$uid, $nama, $target]);
            keluar(['id' => idBaru()], 201);
        }
        $id = idDari($in['id'] ?? null);
        if (!milik('target_tabungan', $id, $uid)) {
            gagal('Target tidak ditemukan.', 404);
        }
        q("UPDATE target_tabungan SET nama = ?, target = ? WHERE id = ? AND user_id = ?", 'siii', [$nama, $target, $id, $uid]);
        keluar(['id' => $id]);
    }

    if ($m === 'DELETE') {
        $id = idDari($_GET['id'] ?? null);
        if (!milik('target_tabungan', $id, $uid)) {
            gagal('Target tidak ditemukan.', 404);
        }
        q("DELETE FROM target_tabungan WHERE id = ? AND user_id = ?", 'ii', [$id, $uid]);
        keluar(null);
    }
    gagal('Metode tidak diizinkan.', 405);
}

/* ---------- Setoran ---------- */
if ($res === 'setoran') {
    if ($m === 'POST') {
        $in = masukan();
        $id = denganKunciSaldo($uid, function () use ($in, $uid) {
            $targetId = idDari($in['targetId'] ?? null, 'Target');
            $tgl = tanggal($in['tanggal'] ?? null);
            $nom = nominal($in['nominal'] ?? null, 'Nominal');

            if (!milik('target_tabungan', $targetId, $uid)) {
                gagal('Target tidak ditemukan.', 404);
            }

            $saldoSekarang = saldoUser($uid);
            pastikanSaldoTidakMinus($saldoSekarang, $saldoSekarang - $nom, 'setoran tabungan ini');

            q("INSERT INTO setoran (user_id, target_id, tanggal, nominal) VALUES (?, ?, ?, ?)",
              'iisi', [$uid, $targetId, $tgl, $nom]);
            return idBaru();
        });
        keluar(['id' => $id], 201);
    }

    if ($m === 'DELETE') {
        $id = idDari($_GET['id'] ?? null);
        if (!milik('setoran', $id, $uid)) {
            gagal('Setoran tidak ditemukan.', 404);
        }
        q("DELETE FROM setoran WHERE id = ? AND user_id = ?", 'ii', [$id, $uid]);
        keluar(null);
    }
    gagal('Metode tidak diizinkan.', 405);
}

gagal('Sumber data tidak dikenal.', 404);
