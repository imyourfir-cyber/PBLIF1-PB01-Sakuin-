/* register.js : halaman daftar akun */

function tampilError(pesan) {
  const el = $('#error');
  el.textContent = pesan || '';
  el.classList.toggle('d-none', !pesan);
}

function periksaForm(f) {
  const username = f.username.value.trim();

  if (!f.nama.value.trim()) {
    return 'Nama lengkap wajib diisi.';
  }
  if (!/^[A-Za-z0-9_.]{3,50}$/.test(username)) {
    return 'Username 3-50 karakter: huruf, angka, titik, atau garis bawah.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim())) {
    return 'Format email tidak valid.';
  }
  if (f.password.value.length < 6) {
    return 'Password minimal 6 karakter.';
  }
  if (f.password.value !== f.konfirmasi.value) {
    return 'Konfirmasi password tidak sama.';
  }
  return '';
}

$('#form-daftar').onsubmit = async ev => {
  ev.preventDefault();
  const f = ev.target;
  const tombol = $('#btn-register');

  const error = periksaForm(f);
  if (error) {
    tampilError(error);
    return;
  }
  tampilError('');
  setTombolLoading(tombol, true, 'Mendaftarkan...');

  try {
    await api('auth.php', {
      method: 'POST',
      query: { aksi: 'register' },
      body: {
        nama: f.nama.value.trim(),
        username: f.username.value.trim(),
        email: f.email.value.trim(),
        password: f.password.value,
        konfirmasi: f.konfirmasi.value,
      },
    });
  } catch (e) {
    tampilError(e.message);
    setTombolLoading(tombol, false);
    return;
  }

  pesanNanti('Akun berhasil dibuat. Silakan masuk.');
  location.href = 'login.html';
};
