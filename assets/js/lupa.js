/* lupa.js : halaman lupa password. Server mengirim link reset langsung ke email akun. */
$('#form-lupa').onsubmit = async ev => {
  ev.preventDefault();
  const f = ev.target;
  const tombol = f.querySelector('button');
  $('#error').textContent = '';

  tombol.disabled = true;
  tombol.textContent = 'Mengirim...';

  try {
    // server memeriksa username DAN email cocok, lalu mengirim email berisi link reset
    const hasil = (await api('auth.php', {
      method: 'POST',
      query: { aksi: 'lupa' },
      body: { username: f.username.value.trim(), email: f.email.value.trim() },
    })).data;

    f.hidden = true;
    $('#sukses').hidden = false;
    $('#email-tujuan').textContent = hasil.email;
  } catch (e) {
    $('#error').textContent = e.message;
    tombol.disabled = false;
    tombol.textContent = 'Kirim Link Reset';
  }
};
