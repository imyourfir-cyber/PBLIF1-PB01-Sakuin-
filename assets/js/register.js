/* register.js : halaman daftar akun */

// Periksa isi form di browser dulu (cepat). Kembalikan pesan error pertama, atau '' kalau benar.
// Pemeriksaan username/email kembar dilakukan server.
function periksaForm(f) {
  const username = f.username.value.trim();

  if (!/^[A-Za-z0-9_.]{3,50}$/.test(username)) {
    return 'Username 3-50 karakter: huruf, angka, titik, atau garis bawah.';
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

  const error = periksaForm(f);
  if (error) {
    $('#error').textContent = error;
    return;
  }
  $('#error').textContent = '';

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
    $('#error').textContent = e.message;       // contoh: "Username sudah dipakai."
    return;
  }

  // akun tersimpan di database, pindah ke halaman login
  pesanNanti('Akun berhasil dibuat. Silakan masuk.');
  location.href = 'login.html';
};
