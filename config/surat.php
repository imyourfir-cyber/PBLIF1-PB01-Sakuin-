<?php
/* surat.php : mengirim email lewat SMTP (tanpa library tambahan)
   Pemakaian:  kirimEmail('tujuan@email.com', 'Subjek', "Isi pesan\nbaris dua");
   Mengembalikan true kalau berhasil. Detail kegagalan ditulis ke log error server. */

function pengaturanEmail(): array {
    return require __DIR__ . '/email.php';
}

function kirimEmail(string $tujuan, string $subjek, string $isi): bool {
    $c = pengaturanEmail();
    $sandi = str_replace(' ', '', $c['sandi']);

    if (!filter_var($tujuan, FILTER_VALIDATE_EMAIL)) {
        error_log('[Sakuin] Alamat tujuan email tidak valid.');
        return false;
    }
    if ($sandi === '' || strpos($sandi, 'ISI_SANDI') === 0) {
        error_log('[Sakuin] Sandi aplikasi Gmail belum diisi di config/email.php');
        return false;
    }

    $soket = @stream_socket_client("ssl://{$c['host']}:{$c['port']}", $no, $pesanErr, 15);
    if (!$soket) {
        error_log("[Sakuin] Tidak bisa terhubung ke SMTP: $pesanErr ($no)");
        return false;
    }
    stream_set_timeout($soket, 15);

    // baca balasan server (bisa beberapa baris: "250-..." lalu "250 ...")
    $baca = function () use ($soket): string {
        $balasan = '';
        while (($baris = fgets($soket, 515)) !== false) {
            $balasan .= $baris;
            if (strlen($baris) < 4 || $baris[3] === ' ') break;
        }
        return $balasan;
    };
    // kirim satu perintah, pastikan balasannya diawali kode yang diharapkan
    $kirim = function (string $perintah, string $harap) use ($soket, $baca): void {
        fwrite($soket, $perintah . "\r\n");
        $balasan = $baca();
        if (strpos($balasan, $harap) !== 0) {
            throw new RuntimeException('Balasan SMTP tidak sesuai: ' . trim($balasan));
        }
    };

    try {
        $sapa = $baca();
        if (strpos($sapa, '220') !== 0) {
            throw new RuntimeException('Salam SMTP tidak sesuai: ' . trim($sapa));
        }
        $kirim('EHLO localhost', '250');
        $kirim('AUTH LOGIN', '334');
        $kirim(base64_encode($c['user']), '334');
        $kirim(base64_encode($sandi), '235');
        $kirim('MAIL FROM:<' . $c['user'] . '>', '250');
        $kirim('RCPT TO:<' . $tujuan . '>', '250');
        $kirim('DATA', '354');

        $judul  = '=?UTF-8?B?' . base64_encode($subjek) . '?=';
        $pengirim = '=?UTF-8?B?' . base64_encode($c['nama']) . '?= <' . $c['user'] . '>';
        $pesan = implode("\r\n", [
            'Date: ' . date('r'),
            'From: ' . $pengirim,
            'To: <' . $tujuan . '>',
            'Subject: ' . $judul,
            'Message-ID: <' . bin2hex(random_bytes(10)) . '@sakuin.local>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            rtrim(chunk_split(base64_encode(str_replace("\r\n", "\n", $isi)), 76, "\r\n")),
        ]);
        // base64 tidak pernah menghasilkan baris yang diawali titik, jadi aman tanpa dot-stuffing
        $kirim($pesan . "\r\n.", '250');
        fwrite($soket, "QUIT\r\n");
        fclose($soket);
        return true;
    } catch (Throwable $e) {
        error_log('[Sakuin] Gagal kirim email: ' . $e->getMessage());
        @fclose($soket);
        return false;
    }
}
