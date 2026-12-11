<?php
/* auth.php : login, daftar, logout, lupa password, ganti password
   Dipanggil dengan ?aksi=...  (me | login | register | logout | lupa | reset_token | ganti_wajib | ganti_password) */
require __DIR__ . '/../config/helper.php';
require __DIR__ . '/../config/surat.php';

$aksi = $_GET['aksi'] ?? '';

/* ---------- Siapa yang sedang login? ---------- */
if ($aksi === 'me' && metode() === 'GET') {
    $u = penggunaLogin();
    keluar($u ? formatUser($u) : null);
}

if (metode() !== 'POST') {
    gagal('Metode tidak diizinkan.', 405);
}

$in = masukan();

switch ($aksi) {

    /* ---------- Login ---------- */
    case 'login':
        $username = teks($in['username'] ?? '', 'Username', 50);
        $password = (string) ($in['password'] ?? '');
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';

        // maksimal 5 kali salah dalam 10 menit (per username + alamat IP)
        $gagalBaru = satu(q(
            "SELECT COUNT(*) AS n FROM percobaan_login
             WHERE username = ? AND ip = ? AND waktu > NOW() - INTERVAL 10 MINUTE",
            'ss', [$username, $ip]
        ))['n'];
        if ($gagalBaru >= 5) {
            gagal('Terlalu banyak percobaan. Coba lagi dalam 10 menit.', 429);
        }

        $u = satu(q("SELECT * FROM users WHERE username = ?", 's', [$username]));

        // password_verify dijalankan juga saat akun tidak ada, supaya waktunya sama
        $hash = $u['password'] ?? '$2y$10$usesomesillystringforsaltexample.invalidhashvalue000000000';
        if (!password_verify($password, $hash) || !$u) {
            q("INSERT INTO percobaan_login (username, ip) VALUES (?, ?)", 'ss', [$username, $ip]);
            gagal('Username atau password salah.', 401);
        }

        q("DELETE FROM percobaan_login WHERE username = ? AND ip = ?", 'ss', [$username, $ip]);
        session_regenerate_id(true);
        $_SESSION['uid'] = (int) $u['id'];
        keluar(formatUser($u));

    /* ---------- Daftar akun baru ---------- */
    case 'register':
        $nama     = teks($in['nama'] ?? '', 'Nama lengkap', 100);
        $username = teks($in['username'] ?? '', 'Username', 50);
        $email    = strtolower(teks($in['email'] ?? '', 'Email', 100));
        $password = (string) ($in['password'] ?? '');

        if (!preg_match('/^[A-Za-z0-9_.]{3,50}$/', $username)) {
            gagal('Username 3-50 karakter: huruf, angka, titik, atau garis bawah.');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            gagal('Format email tidak valid.');
        }
        validasiPasswordBaru($password, (string) ($in['konfirmasi'] ?? ''));

        if (satu(q("SELECT id FROM users WHERE username = ?", 's', [$username]))) {
            gagal('Username sudah dipakai.', 409);
        }
        if (satu(q("SELECT id FROM users WHERE email = ?", 's', [$email]))) {
            gagal('Email sudah terdaftar.', 409);
        }

        global $koneksi;
        mysqli_begin_transaction($koneksi);
        try {
            q("INSERT INTO users (nama, username, email, password) VALUES (?, ?, ?, ?)",
              'ssss', [$nama, $username, $email, password_hash($password, PASSWORD_BCRYPT)]);
            $uid = idBaru();

            // kategori bawaan untuk akun baru
            $bawaan = [['Uang Saku', 'Pemasukan'], ['Beasiswa', 'Pemasukan'],
                       ['Makan', 'Pengeluaran'], ['Transportasi', 'Pengeluaran'], ['Hiburan', 'Pengeluaran']];
            foreach ($bawaan as [$n, $j]) {
                q("INSERT INTO kategori (user_id, nama, jenis) VALUES (?, ?, ?)", 'iss', [$uid, $n, $j]);
            }
            mysqli_commit($koneksi);
        } catch (mysqli_sql_exception $e) {
            mysqli_rollback($koneksi);
            if ($e->getCode() === 1062) {
                gagal('Username atau email sudah terdaftar.', 409);
            }
            throw $e;
        }
        keluar(null, 201);

    /* ---------- Logout ---------- */
    case 'logout':
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $c = session_get_cookie_params();
            setcookie(session_name(), '', time() - 3600, $c['path'], $c['domain'], $c['secure'], $c['httponly']);
        }
        session_destroy();
        keluar(null);

    /* ---------- Lupa password: kirim link reset ke email pengguna ---------- */
    case 'lupa':
        $username = teks($in['username'] ?? '', 'Username', 50);
        $email    = strtolower(teks($in['email'] ?? '', 'Email', 100));

        $u = satu(q("SELECT id, nama, username, email FROM users WHERE username = ? AND email = ?",
                    'ss', [$username, $email]));
        if (!$u) {
            gagal('Username dan email tidak cocok dengan akun mana pun.', 404);
        }

        $ada = satu(q("SELECT id FROM permintaan_reset WHERE user_id = ? AND status = 'menunggu'", 'i', [$u['id']]));

        // cegah email dikirim berulang-ulang: minimal jeda 1 menit
        if ($ada && satu(q("SELECT id FROM permintaan_reset WHERE id = ? AND waktu > NOW() - INTERVAL 1 MINUTE",
                           'i', [$ada['id']]))) {
            gagal('Link reset baru saja dikirim. Cek emailmu (termasuk folder Spam) atau tunggu 1 menit.', 429);
        }

        // token acak; yang disimpan di database hanya hash-nya, link asli hanya ada di email
        $token = bin2hex(random_bytes(32));
        $hash  = hash('sha256', $token);
        if ($ada) {
            q("UPDATE permintaan_reset SET token_hash = ?, kedaluwarsa = NOW() + INTERVAL 1 HOUR, waktu = NOW() WHERE id = ?",
              'si', [$hash, $ada['id']]);
        } else {
            q("INSERT INTO permintaan_reset (user_id, token_hash, kedaluwarsa) VALUES (?, ?, NOW() + INTERVAL 1 HOUR)",
              'is', [$u['id'], $hash]);
        }

        $link = rtrim(pengaturanEmail()['base_url'], '/') . '/auth/reset-password.html?token=' . $token;
        $isi  = "Halo {$u['nama']},\n\n"
              . "Kami menerima permintaan reset password untuk akun Sakuin dengan username \"{$u['username']}\".\n\n"
              . "Klik link berikut untuk membuat password baru (berlaku 1 jam):\n$link\n\n"
              . "Kalau kamu tidak merasa memintanya, abaikan saja email ini. Passwordmu tidak berubah.\n\n"
              . "Salam,\nTim Sakuin";

        if (!kirimEmail($u['email'], 'Reset Password Sakuin', $isi)) {
            gagal('Email gagal dikirim. Coba lagi nanti atau hubungi admin.', 500);
        }

        // email disamarkan: a***@gmail.com
        [$depan, $domain] = explode('@', $u['email'], 2);
        keluar(['email' => substr($depan, 0, 1) . '***@' . $domain]);

    /* ---------- Buat password baru lewat link di email ---------- */
    case 'reset_token':
        $token = (string) ($in['token'] ?? '');
        $tidakValid = 'Link reset tidak valid atau sudah kedaluwarsa. Minta link baru lewat "Lupa password".';
        if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
            gagal($tidakValid, 400);
        }
        $r = satu(q("SELECT p.id, u.id AS uid, u.username
                     FROM permintaan_reset p JOIN users u ON u.id = p.user_id
                     WHERE p.token_hash = ? AND p.status = 'menunggu' AND p.kedaluwarsa > NOW()",
                    's', [hash('sha256', $token)]));
        if (!$r) {
            gagal($tidakValid, 400);
        }
        validasiPasswordBaru((string) ($in['baru'] ?? ''), (string) ($in['konfirmasi'] ?? ''));

        q("UPDATE users SET password = ?, wajib_ganti = 0 WHERE id = ?",
          'si', [password_hash((string) $in['baru'], PASSWORD_BCRYPT), $r['uid']]);
        // link hanya bisa dipakai sekali
        q("UPDATE permintaan_reset SET status = 'selesai', token_hash = NULL WHERE id = ?", 'i', [$r['id']]);
        q("DELETE FROM percobaan_login WHERE username = ?", 's', [$r['username']]);
        keluar(null);

    /* ---------- Buat password baru (setelah direset admin) ---------- */
    case 'ganti_wajib':
        $u = wajibLogin(true);
        if (!$u['wajib_ganti']) {
            gagal('Akunmu tidak sedang diminta mengganti password.', 400);
        }
        $baru = (string) ($in['baru'] ?? '');
        validasiPasswordBaru($baru, (string) ($in['konfirmasi'] ?? ''));
        if (password_verify($baru, $u['password'])) {
            gagal('Password baru tidak boleh sama dengan password sementara.');
        }
        q("UPDATE users SET password = ?, wajib_ganti = 0 WHERE id = ?",
          'si', [password_hash($baru, PASSWORD_BCRYPT), $u['id']]);
        q("UPDATE permintaan_reset SET status = 'selesai' WHERE user_id = ? AND status = 'menunggu'", 'i', [$u['id']]);
        keluar(null);

    /* ---------- Ubah password (dari halaman Pengaturan) ---------- */
    case 'ganti_password':
        $u = wajibLogin();
        if (!password_verify((string) ($in['lama'] ?? ''), $u['password'])) {
            gagal('Password lama salah.', 403);
        }
        $baru = (string) ($in['baru'] ?? '');
        validasiPasswordBaru($baru, (string) ($in['konfirmasi'] ?? ''));
        q("UPDATE users SET password = ? WHERE id = ?", 'si', [password_hash($baru, PASSWORD_BCRYPT), $u['id']]);
        keluar(null);

    default:
        gagal('Aksi tidak dikenal.', 404);
}
