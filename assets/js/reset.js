/* reset.js : halaman buat password baru dari link di email (reset-password.html?token=...) */

const token = new URLSearchParams(location.search).get('token') || '';

// tanpa token, form tidak ada gunanya
if (!/^[a-f0-9]{64}$/.test(token)) {
  $('#form-reset').hidden = true;
  $('#error').textContent = 'Link tidak valid. Minta link baru lewat halaman Lupa password.';
}

$('#form-reset').onsubmit = async ev => {
  ev.preventDefault();
  const f = ev.target;
  $('#error').textContent = '';

  if (f.baru.value.length < 6) {
    $('#error').textContent = 'Password baru minimal 6 karakter.';
    return;
  }
  if (f.baru.value !== f.konfirmasi.value) {
    $('#error').textContent = 'Konfirmasi password tidak sama.';
    return;
  }

  try {
    await api('auth.php', {
      method: 'POST',
      query: { aksi: 'reset_token' },
      body: { token, baru: f.baru.value, konfirmasi: f.konfirmasi.value },
    });
  } catch (e) {
    $('#error').textContent = e.message;   // contoh: link kedaluwarsa
    return;
  }

  pesanNanti('Password berhasil diubah. Silakan login.');
  location.href = 'login.html';
};
