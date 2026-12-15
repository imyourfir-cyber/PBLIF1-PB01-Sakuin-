/* ganti.js : halaman buat password baru (setelah password direset admin) */

function tampilError(pesan) {
  const el = $('#error');
  el.textContent = pesan || '';
  el.classList.toggle('d-none', !pesan);
}

(async () => {
  try {
    const akun = (await api('auth.php', { query: { aksi: 'me' } })).data;
    if (!akun) location.replace('login.html');
    else if (!akun.wajibGanti) location.replace('../pages/dashboard.html');
  } catch (e) {
    tampilError(e.message);
  }
})();

$('#form-ganti').onsubmit = async ev => {
  ev.preventDefault();
  const f = ev.target;
  const tombol = $('#btn-ganti');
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
      query: { aksi: 'ganti_wajib' },
      body: { baru: f.baru.value, konfirmasi: f.konfirmasi.value },
    });
  } catch (e) {
    tampilError(e.message);
    setTombolLoading(tombol, false);
    return;
  }

  pesanNanti('Password baru berhasil disimpan.');
  location.href = '../pages/dashboard.html';
};
