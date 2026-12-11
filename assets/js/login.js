/* login.js : halaman login */

// Alamat login.html?logout=1 berarti pengguna menekan Logout
const logout = new URLSearchParams(location.search).get('logout');

async function periksaSesi() {
  try {
    if (logout) {
      await api('auth.php', { method: 'POST', query: { aksi: 'logout' }, body: {} });   // hapus sesi di server
      return;
    }
    // sudah login -> langsung ke dashboard
    const akun = (await api('auth.php', { query: { aksi: 'me' } })).data;
    if (akun) location.replace(akun.wajibGanti ? 'ganti-password.html' : '../pages/dashboard.html');
  } catch (e) {
    $('#error').textContent = e.message;
  }
}

periksaSesi();

$('#form-login').onsubmit = async ev => {
  ev.preventDefault();
  const f = ev.target;
  $('#error').textContent = '';

  try {
    const akun = (await api('auth.php', {
      method: 'POST',
      query: { aksi: 'login' },
      body: { username: f.username.value.trim(), password: f.password.value },
    })).data;

    // berhasil: pindah halaman
    location.href = akun.wajibGanti ? 'ganti-password.html' : '../pages/dashboard.html';
  } catch (e) {
    $('#error').textContent = e.message;       // contoh: "Username atau password salah."
  }
};
