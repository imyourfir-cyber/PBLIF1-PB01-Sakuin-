<?php
/* surat.php : mengirim email lewat SMTP (SSL port 465 atau STARTTLS port 587)
   Mendukung environment variables / file .env dengan fallback ke pengaturan-sistem/email.php */

function muatEnvLokal(): array {
    static $env = null;
    if ($env !== null) return $env;

    $env = [];
    $file = dirname(__DIR__) . '/.env';
    if (!is_file($file) || !is_readable($file)) return $env;

    foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $baris) {
        $baris = trim($baris);
        if ($baris === '' || $baris[0] === '#' || strpos($baris, '=') === false) continue;
        [$kunci, $nilai] = explode('=', $baris, 2);
        $kunci = trim($kunci);
        $nilai = trim($nilai, " \t\n\r\0\x0B\"'");
        if ($kunci !== '') $env[$kunci] = $nilai;
    }
    return $env;
}

function bacaEnv(string $kunci, string $cadangan = ''): string {
    $v = getenv($kunci);
    if ($v !== false && $v !== '') return $v;
    if (isset($_ENV[$kunci]) && $_ENV[$kunci] !== '') return (string) $_ENV[$kunci];
    $lokal = muatEnvLokal();
    if (isset($lokal[$kunci]) && $lokal[$kunci] !== '') return $lokal[$kunci];
    return $cadangan;
}

function deteksiBaseUrl(string $cadangan): string {
    $envUrl = bacaEnv('APP_BASE_URL', bacaEnv('SAKUIN_BASE_URL'));
    if ($envUrl !== '') return rtrim($envUrl, '/');

    if (!empty($_SERVER['HTTP_HOST']) && !empty($_SERVER['SCRIPT_NAME'])) {
        $skema = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $root  = rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME']))), '/');
        return $skema . '://' . $_SERVER['HTTP_HOST'] . $root;
    }
    return rtrim($cadangan, '/');
}

function pengaturanEmail(): array {
    $fileCfg = __DIR__ . '/email.php';
    $cfg = is_file($fileCfg) ? (require $fileCfg) : [];

    return [
        'host'     => bacaEnv('SMTP_HOST', bacaEnv('SAKUIN_SMTP_HOST', (string) ($cfg['host'] ?? 'smtp.gmail.com'))),
        'port'     => (int) bacaEnv('SMTP_PORT', bacaEnv('SAKUIN_SMTP_PORT', (string) ($cfg['port'] ?? 465))),
        'user'     => bacaEnv('SMTP_USER', bacaEnv('SAKUIN_SMTP_USER', (string) ($cfg['user'] ?? ''))),
        'sandi'    => bacaEnv('SMTP_PASS', bacaEnv('SAKUIN_SMTP_PASS', (string) ($cfg['sandi'] ?? ''))),
        'nama'     => bacaEnv('SMTP_FROM_NAME', bacaEnv('SAKUIN_SMTP_FROM_NAME', (string) ($cfg['nama'] ?? 'Sakuin'))),
        'base_url' => deteksiBaseUrl((string) ($cfg['base_url'] ?? 'http://localhost')),
    ];
}

function smtpTerkonfigurasi(?array $c = null): bool {
    $c = $c ?? pengaturanEmail();
    $sandi = str_replace(' ', '', $c['sandi']);
    return $c['host'] !== ''
        && $c['port'] > 0
        && filter_var($c['user'], FILTER_VALIDATE_EMAIL) !== false
        && $sandi !== ''
        && stripos($sandi, 'ISI_SANDI') !== 0
        && stripos($sandi, 'isi_16_digit') !== 0;
}

function kirimEmail(string $tujuan, string $subjek, string $isi): bool {
    $c = pengaturanEmail();
    $sandi = str_replace(' ', '', $c['sandi']);

    if (!filter_var($tujuan, FILTER_VALIDATE_EMAIL)) {
        error_log('[Sakuin] Alamat tujuan email tidak valid.');
        return false;
    }
    if (!smtpTerkonfigurasi($c)) {
        error_log('[Sakuin] Konfigurasi SMTP belum diisi (ENV atau pengaturan-sistem/email.php).');
        return false;
    }

    $skema = ($c['port'] === 465) ? 'ssl' : 'tcp';
    $soket = @stream_socket_client("$skema://{$c['host']}:{$c['port']}", $no, $pesanErr, 15);
    if (!$soket) {
        error_log("[Sakuin] Tidak bisa terhubung ke SMTP: $pesanErr ($no)");
        return false;
    }
    stream_set_timeout($soket, 15);

    $baca = function () use ($soket): string {
        $balasan = '';
        while (($baris = fgets($soket, 515)) !== false) {
            $balasan .= $baris;
            if (strlen($baris) < 4 || $baris[3] === ' ') break;
        }
        return $balasan;
    };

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

        if ($c['port'] === 587) {
            $kirim('STARTTLS', '220');
            if (!@stream_socket_enable_crypto($soket, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new RuntimeException('Gagal memulai enkripsi STARTTLS.');
            }
            $kirim('EHLO localhost', '250');
        }

        $kirim('AUTH LOGIN', '334');
        $kirim(base64_encode($c['user']), '334');
        $kirim(base64_encode($sandi), '235');
        $kirim('MAIL FROM:<' . $c['user'] . '>', '250');
        $kirim('RCPT TO:<' . $tujuan . '>', '250');
        $kirim('DATA', '354');

        $judul    = '=?UTF-8?B?' . base64_encode($subjek) . '?=';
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
