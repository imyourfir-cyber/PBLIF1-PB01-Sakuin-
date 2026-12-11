/* ganti.js : halaman buat password baru (setelah password direset admin) */

// Penjaga halaman: hanya untuk akun yang sedang diwajibkan ganti password
(async () => {
  try {
    const akun = (await api('auth.php', { query: { aksi: 'me' } })).data;
    if (!akun) location.replace('login.html');                              // belum login
    else if (!akun.wajibGanti) location.replace('../pages/dashboard.html'); // tidak sedang diwajibkan
  } catch (e) {
    $('#error').textContent = e.message;
  }
})();

$('#form-ganti').onsubmit = async ev => {
  ev.preventDefault();
  const f = ev.target;

  if (f.baru.value.length < 6) {
    $('#error').textContent = 'Password baru minimal 6 karakter.';
    return;
  }
  if (f.baru.value !== f.konfirmasi.value) {
    $('#error').textContent = 'Konfirmasi password tidak sama.';
    return;
  }

  try {
    // server menyimpan password baru dan menghapus tanda "wajib ganti"
    await api('auth.php', {
      method: 'POST',
      query: { aksi: 'ganti_wajib' },
      body: { baru: f.baru.value, konfirmasi: f.konfirmasi.value },
    });
  } catch (e) {
    $('#error').textContent = e.message;     // contoh: "Password baru tidak boleh sama dengan password sementara."
    return;
  }

  pesanNanti('Password baru berhasil disimpan.');
  location.href = '../pages/dashboard.html';
};
