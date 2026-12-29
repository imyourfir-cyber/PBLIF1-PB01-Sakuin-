<?php
/* fungsi-bantu.php : fungsi bantu yang dipakai semua file di folder proses/
   - keluaran JSON, validasi input, session login, dan query aman (prepared statement) */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

/* ---------- 1. Keluaran JSON ---------- */

function keluar($data = null, int $kode = 200) {
    http_response_code($kode);
    echo json_encode(['sukses' => true, 'data' => $data], JSON_UNESCAPED_UNICODE);
    exit;
}

function gagal(string $pesan, int $kode = 400, array $tambahan = []) {
    global $koneksi;
    if (!empty($GLOBALS['_sakuinInTx']) && $koneksi) {
        @mysqli_rollback($koneksi);
        $GLOBALS['_sakuinInTx'] = false;
    }
    http_response_code($kode);
    echo json_encode(['sukses' => false, 'pesan' => $pesan] + $tambahan, JSON_UNESCAPED_UNICODE);
    exit;
}

// Error tak terduga: detail ditulis ke log server, pengguna hanya melihat pesan umum
set_exception_handler(function ($e) {
    error_log('[Sakuin] ' . $e->getMessage());
    gagal('Terjadi kesalahan pada server. Pastikan MySQL menyala dan database sudah diimpor.', 500);
});

require_once __DIR__ . '/koneksi.php';


/* ---------- 2. Session login ---------- */

session_name('SAKUINSESS');
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,           // tidak bisa dibaca JavaScript
    'samesite' => 'Lax',          // tidak ikut terkirim dari situs lain (anti CSRF)
    'secure'   => !empty($_SERVER['HTTPS']),
]);
session_start();


/* ---------- 3. Query aman (prepared statement) ---------- */
// Contoh: q("SELECT * FROM kategori WHERE user_id = ? AND jenis = ?", "is", [$uid, $jenis])
// Tipe: i = angka bulat, s = teks

function q(string $sql, string $tipe = '', array $param = []): mysqli_stmt {
    global $koneksi;
    $st = mysqli_prepare($koneksi, $sql);
    if ($tipe !== '') {
        mysqli_stmt_bind_param($st, $tipe, ...$param);
    }
    mysqli_stmt_execute($st);
    return $st;
}

function semua(mysqli_stmt $st): array {
    return mysqli_fetch_all(mysqli_stmt_get_result($st), MYSQLI_ASSOC);
}

function satu(mysqli_stmt $st): ?array {
    return mysqli_fetch_assoc(mysqli_stmt_get_result($st)) ?: null;
}

function idBaru(): int {
    global $koneksi;
    return (int) mysqli_insert_id($koneksi);
}

// Apakah baris dengan id ini milik user yang sedang login?
function milik(string $tabel, int $id, int $uid): bool {
    $boleh = ['kategori', 'transaksi'];
    if (!in_array($tabel, $boleh, true)) {
        throw new LogicException('Tabel tidak dikenal: ' . $tabel);
    }
    return satu(q("SELECT id FROM $tabel WHERE id = ? AND user_id = ?", 'ii', [$id, $uid])) !== null;
}


/* ---------- 4. Membaca dan memeriksa input ---------- */

function metode(): string {
    return $_SERVER['REQUEST_METHOD'];
}

// Isi permintaan (JSON). Wajib Content-Type: application/json supaya tidak bisa
// dikirim dari form situs lain (browser meminta izin dulu untuk tipe ini).
function masukan(): array {
    $tipe = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($tipe, 'application/json') !== 0) {
        gagal('Content-Type harus application/json.', 415);
    }
    $data = json_decode(file_get_contents('php://input'), true);
    if (!is_array($data)) {
        gagal('Data yang dikirim tidak valid.', 400);
    }
    return $data;
}

// Teks: dipangkas spasinya, wajib diisi (kecuali $wajib = false), maksimal $maks karakter
function teks($nilai, string $label, int $maks, bool $wajib = true): string {
    $t = is_scalar($nilai) ? trim((string) $nilai) : '';
    if ($wajib && $t === '') {
        gagal("$label wajib diisi.");
    }
    // panjang dihitung per karakter (bukan per byte), tanpa bergantung pada ekstensi mbstring
    $panjang = function_exists('mb_strlen') ? mb_strlen($t) : (int) preg_match_all('/./us', $t);
    if ($panjang > $maks) {
        gagal("$label maksimal $maks karakter.");
    }
    return $t;
}

// Angka bulat positif (nominal uang)
function nominal($nilai, string $label): int {
    if (is_float($nilai) && floor($nilai) == $nilai) {
        $nilai = (int) $nilai;
    }
    if (is_string($nilai) && ctype_digit($nilai)) {
        $nilai = (int) $nilai;
    }
    if (!is_int($nilai) || $nilai < 1 || $nilai > 99999999999) {
        gagal("$label harus berupa angka bulat antara 1 dan 99.999.999.999.");
    }
    return $nilai;
}

// Id (angka bulat > 0)
function idDari($nilai, string $label = 'Id'): int {
    if (is_string($nilai) && ctype_digit($nilai)) {
        $nilai = (int) $nilai;
    }
    if (!is_int($nilai) || $nilai < 1) {
        gagal("$label tidak valid.");
    }
    return $nilai;
}

// Tanggal format YYYY-MM-DD yang benar-benar ada di kalender
function tanggal($nilai, string $label = 'Tanggal'): string {
    $t = is_string($nilai) ? $nilai : '';
    $d = DateTime::createFromFormat('!Y-m-d', $t);
    if (!$d || $d->format('Y-m-d') !== $t) {
        gagal("$label tidak valid.");
    }
    return $t;
}

// Jam format HH:MM (atau HH:MM:SS) -> disimpan sebagai "HH:MM:00"
function jam($nilai, string $label = 'Jam transaksi'): string {
    $t = is_string($nilai) ? trim($nilai) : '';
    if (!preg_match('/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/', $t, $m)) {
        gagal("$label wajib diisi dengan format JJ:MM (contoh 13:45).");
    }
    return "{$m[1]}:{$m[2]}:00";
}

// NIM wajib diisi: 5-20 karakter huruf/angka tanpa spasi
function nimValid($nilai): string {
    $nim = strtoupper(teks($nilai, 'NIM', 20));
    if (!preg_match('/^[A-Z0-9]{5,20}$/', $nim)) {
        gagal('NIM harus 5-20 karakter berupa angka atau huruf tanpa spasi.');
    }
    return $nim;
}

// Pastikan kolom `jam` tersedia pada tabel `transaksi` (migrasi otomatis aman untuk database lama)
function pastikanKolomJam(): void {
    if (!empty($_SESSION['skema_jam_ok'])) {
        return;
    }
    global $koneksi;
    $cek = mysqli_query($koneksi, "SHOW COLUMNS FROM transaksi LIKE 'jam'");
    if ($cek && mysqli_num_rows($cek) === 0) {
        mysqli_query($koneksi, "ALTER TABLE transaksi ADD COLUMN jam TIME NULL AFTER tanggal");
    }
    $_SESSION['skema_jam_ok'] = true;
}


/* ---------- 5. Pengguna yang sedang login ---------- */

function penggunaLogin(): ?array {
    if (empty($_SESSION['uid'])) {
        return null;
    }
    return satu(q("SELECT * FROM users WHERE id = ?", 'i', [$_SESSION['uid']]));
}

// Hentikan permintaan kalau belum login. Kalau password baru saja direset admin,
// pengguna hanya boleh membuat password baru ($izinkanWajibGanti = true).
function wajibLogin(bool $izinkanWajibGanti = false): array {
    $u = penggunaLogin();
    if (!$u) {
        gagal('Silakan login terlebih dahulu.', 401);
    }
    if ($u['wajib_ganti'] && !$izinkanWajibGanti) {
        gagal('Buat password baru dulu sebelum melanjutkan.', 403, ['wajibGanti' => true]);
    }
    return $u;
}

// Bentuk data akun yang dikirim ke browser (tanpa password)
function formatUser(array $u): array {
    return [
        'nama'       => $u['nama'],
        'username'   => $u['username'],
        'email'      => $u['email'],
        'nim'        => $u['nim'],
        'foto'       => $u['foto'],
        'wajibGanti' => (bool) $u['wajib_ganti'],
    ];
}

function validasiPasswordBaru(string $baru, string $konfirmasi): void {
    if (strlen($baru) < 6) {
        gagal('Password baru minimal 6 karakter.');
    }
    if (strlen($baru) > 72) {
        gagal('Password maksimal 72 karakter.');
    }
    if ($baru !== $konfirmasi) {
        gagal('Konfirmasi password tidak sama.');
    }
}


/* ---------- 6. Perhitungan dan Penjagaan Saldo ---------- */

function formatRupiahServer(int $angka): string {
    return 'Rp ' . number_format($angka, 0, ',', '.');
}

function saldoUser(int $uid): int {
    $masuk = (int) (satu(q(
        "SELECT COALESCE(SUM(t.nominal), 0) AS total
         FROM transaksi t
         JOIN kategori k ON k.id = t.kategori_id
         WHERE t.user_id = ? AND k.jenis = 'Pemasukan'",
        'i', [$uid]
    ))['total'] ?? 0);

    $keluar = (int) (satu(q(
        "SELECT COALESCE(SUM(t.nominal), 0) AS total
         FROM transaksi t
         JOIN kategori k ON k.id = t.kategori_id
         WHERE t.user_id = ? AND k.jenis = 'Pengeluaran'",
        'i', [$uid]
    ))['total'] ?? 0);

    return $masuk - $keluar;
}

function denganKunciSaldo(int $uid, callable $fn) {
    global $koneksi;
    mysqli_begin_transaction($koneksi);
    $GLOBALS['_sakuinInTx'] = true;
    try {
        q("SELECT id FROM users WHERE id = ? FOR UPDATE", 'i', [$uid]);
        $hasil = $fn();
        mysqli_commit($koneksi);
        $GLOBALS['_sakuinInTx'] = false;
        return $hasil;
    } catch (Throwable $e) {
        if ($GLOBALS['_sakuinInTx']) {
            @mysqli_rollback($koneksi);
            $GLOBALS['_sakuinInTx'] = false;
        }
        throw $e;
    }
}

function pastikanSaldoTidakMinus(int $saldoSekarang, int $saldoSetelah, string $aksiLabel = 'transaksi ini'): void {
    if ($saldoSetelah < $saldoSekarang && $saldoSetelah < 0) {
        $kekurangan = abs($saldoSetelah);
        $tersedia   = max(0, $saldoSekarang);
        gagal(
            "Uang siap pakai tidak cukup untuk $aksiLabel. Uang siap pakai saat ini "
            . formatRupiahServer($tersedia)
            . " (kurang " . formatRupiahServer($kekurangan) . ").",
            422,
            ['saldoTersedia' => $tersedia, 'kekurangan' => $kekurangan]
        );
    }
}
