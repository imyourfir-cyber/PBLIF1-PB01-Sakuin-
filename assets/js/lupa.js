/* lupa.js : halaman Forgot Password. Memvalidasi email & meminta link reset secara aman. */

function tampilError(pesan) {
  const el = $('#error');
  el.textContent = pesan || '';
  el.classList.toggle('d-none', !pesan);
}

const formLupa = $('#form-lupa');
const blokSukses = $('#sukses');

formLupa.onsubmit = async ev => {
  ev.preventDefault();
  const f = ev.target;
  const tombol = $('#btn-lupa');
  const email = f.email.value.trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    tampilError('Masukkan alamat email yang valid.');
    f.email.focus();
    return;
  }

  tampilError('');
  setTombolLoading(tombol, true, 'Mengirim tautan...');

  try {
    const hasil = (await api('auth.php', {
      method: 'POST',
      query: { aksi: 'lupa' },
      body: { email },
    })).data;

    formLupa.hidden = true;
    blokSukses.hidden = false;
    $('#pesan-sukses').textContent = hasil?.pesan
      || 'Jika alamat email tersebut terdaftar di Sakuin, kami telah mengirimkan tautan untuk mereset password Anda.';
    toast('Permintaan reset password diproses.');
  } catch (e) {
    tampilError(e.message);
    toast(e.message, true);
  } finally {
    setTombolLoading(tombol, false);
  }
};

$('#btn-kirim-ulang').onclick = () => {
  blokSukses.hidden = true;
  formLupa.hidden = false;
  formLupa.reset();
  tampilError('');
  formLupa.email.focus();
};
