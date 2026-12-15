/* reset.js : halaman buat password baru dari link di email (reset-password.html?token=...) */

function tampilError(pesan) {
  const el = $('#error');
  el.textContent = pesan || '';
  el.classList.toggle('d-none', !pesan);
}

function tampilkanTokenTidakValid(pesan) {
  $('#cek-token').hidden = true;
  $('#form-reset').hidden = true;
  $('#sukses-reset').hidden = true;
  $('#pesan-token-invalid').textContent = pesan;
  $('#token-invalid').hidden = false;
}

const token = new URLSearchParams(location.search).get('token') || '';

(async () => {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    tampilkanTokenTidakValid('Tautan reset tidak valid atau tidak lengkap. Silakan ajukan permintaan reset password baru.');
    return;
  }

  try {
    await api('auth.php', { query: { aksi: 'cek_token', token } });
    $('#cek-token').hidden = true;
    $('#form-reset').hidden = false;
  } catch (e) {
    tampilkanTokenTidakValid(e.message || 'Tautan reset sudah kedaluwarsa atau sudah pernah digunakan.');
  }
})();

$('#form-reset').onsubmit = async ev => {
  ev.preventDefault();
  const f = ev.target;
  const tombol = $('#btn-reset');
  tampilError('');

  if (f.baru.value.length < 6) {
    tampilError('Password baru minimal 6 karakter.');
    return;
  }
  if (f.baru.value !== f.konfirmasi.value) {
    tampilError('Konfirmasi password tidak sama.');
    return;
  }

  setTombolLoading(tombol, true, 'Menyimpan...');

  try {
    await api('auth.php', {
      method: 'POST',
      query: { aksi: 'reset_token' },
      body: { token, baru: f.baru.value, konfirmasi: f.konfirmasi.value },
    });

    $('#form-reset').hidden = true;
    $('#sukses-reset').hidden = false;
    toast('Password berhasil diperbarui. Silakan masuk dengan password baru.');
  } catch (e) {
    tampilError(e.message);
    toast(e.message, true);
    setTombolLoading(tombol, false);
  }
};
