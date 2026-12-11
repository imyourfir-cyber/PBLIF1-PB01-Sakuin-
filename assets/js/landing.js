/* landing.js : halaman utama (index.html) */

/* ---------- 1. Tema terang / gelap ---------- */

const tombolTema = document.querySelector('#tombol-tema');

function setTema(tema) {
  document.documentElement.setAttribute('data-bs-theme', tema);
  localStorage.setItem('tema', tema);
  tombolTema.textContent = tema === 'dark' ? '☀️' : '🌙';     // ikon menunjukkan tema tujuan
}

setTema(localStorage.getItem('tema') || 'light');

tombolTema.onclick = () => {
  const sekarang = document.documentElement.getAttribute('data-bs-theme');
  setTema(sekarang === 'dark' ? 'light' : 'dark');
};


/* ---------- 2. Form kontak ---------- */
// Pesan disimpan di database (tabel pesan_kontak) lewat api/kontak.php.

const formKontak = document.querySelector('#form-kontak');

formKontak.onsubmit = async ev => {
  ev.preventDefault();
  formKontak.classList.add('was-validated');        // tampilkan pesan error Bootstrap

  if (!formKontak.checkValidity()) return;          // ada isian yang belum benar

  const info = document.querySelector('#info-kirim');
  info.textContent = 'Mengirim pesan...';

  try {
    const balasan = await fetch('api/kontak.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nama: formKontak.nama.value,
        email: formKontak.email.value,
        pesan: formKontak.pesan.value,
      }),
    });
    const isi = await balasan.json();
    if (!balasan.ok) throw new Error(isi.pesan || 'Pesan gagal dikirim.');
  } catch (e) {
    info.textContent = e instanceof SyntaxError || e instanceof TypeError
      ? 'Tidak bisa terhubung ke server. Buka halaman ini lewat http://localhost/...'
      : e.message;
    return;
  }

  info.textContent = 'Pesan terkirim. Terima kasih, kami akan segera menghubungimu!';
  formKontak.reset();
  formKontak.classList.remove('was-validated');
};
