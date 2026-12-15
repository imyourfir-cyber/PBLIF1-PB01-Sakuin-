/* login.js : halaman login */

function tampilError(pesan) {
  const el = $('#error');
  el.textContent = pesan || '';
  el.classList.toggle('d-none', !pesan);
}

// Alamat login.html?logout=1 berarti pengguna menekan Logout
const logout = new URLSearchParams(location.search).get('logout');

async function periksaSesi() {
  try {
    if (logout) {
      await api('auth.php', { method: 'POST', query: { aksi: 'logout' }, body: {} });
      history.replaceState(null, '', 'login.html');
      toast('Anda telah keluar dari akun.');
      return;
    }
    const akun = (await api('auth.php', { query: { aksi: 'me' } })).data;
    if (akun) location.replace(akun.wajibGanti ? 'ganti-password.html' : '../pages/dashboard.html');
  } catch (e) {
    tampilError(e.message);
  }
}

periksaSesi();

$('#form-login').onsubmit = async ev => {
  ev.preventDefault();
  const f = ev.target;
  const tombol = $('#btn-login');
  tampilError('');
  setTombolLoading(tombol, true, 'Memeriksa...');

  try {
    const akun = (await api('auth.php', {
      method: 'POST',
      query: { aksi: 'login' },
      body: { username: f.username.value.trim(), password: f.password.value },
    })).data;

    location.href = akun.wajibGanti ? 'ganti-password.html' : '../pages/dashboard.html';
  } catch (e) {
    tampilError(e.message);
    setTombolLoading(tombol, false);
  }
};
