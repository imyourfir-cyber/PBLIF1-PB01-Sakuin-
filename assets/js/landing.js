/* landing.js : halaman utama (index.html) */

/* ---------- 1. Tema terang / gelap ---------- */

const tombolTema = document.querySelector('#tombol-tema');

function setTema(tema) {
  document.documentElement.setAttribute('data-bs-theme', tema);
  localStorage.setItem('tema', tema);
  if (tombolTema) {
    tombolTema.innerHTML = tema === 'dark'
      ? '<i class="bi bi-sun-fill text-gold"></i>'
      : '<i class="bi bi-moon-stars-fill"></i>';
    tombolTema.setAttribute('title', tema === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap');
  }
}

setTema(localStorage.getItem('tema') || 'light');

if (tombolTema) {
  tombolTema.onclick = () => {
    const sekarang = document.documentElement.getAttribute('data-bs-theme');
    setTema(sekarang === 'dark' ? 'light' : 'dark');
  };
}

// Efek kilau spotlight halus mengikuti posisi kursor pada setiap .card di beranda
document.addEventListener('pointermove', ev => {
  const kartu = ev.target.closest?.('.card');
  if (!kartu) return;
  const kotak = kartu.getBoundingClientRect();
  kartu.style.setProperty('--card-x', `${ev.clientX - kotak.left}px`);
  kartu.style.setProperty('--card-y', `${ev.clientY - kotak.top}px`);
}, { passive: true });


/* ---------- 2. Form kontak ---------- */
// Pesan disimpan di database (tabel pesan_kontak) lewat proses/kontak.php.

const formKontak = document.querySelector('#form-kontak');

if (formKontak) {
  formKontak.onsubmit = async ev => {
    ev.preventDefault();
    formKontak.classList.add('was-validated');

    if (!formKontak.checkValidity()) return;

    const info = document.querySelector('#info-kirim');
    const tombol = document.querySelector('#btn-kirim-kontak');
    const labelAsli = tombol.innerHTML;

    info.className = 'small text-center mt-3 text-body-secondary';
    info.textContent = 'Mengirim pesan...';
    tombol.disabled = true;
    tombol.innerHTML = '<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Mengirim...';

    try {
      const balasan = await fetch('proses/kontak.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama: formKontak.nama.value.trim(),
          email: formKontak.email.value.trim(),
          pesan: formKontak.pesan.value.trim(),
        }),
      });
      const isi = await balasan.json();
      if (!balasan.ok || isi.sukses === false) {
        throw new Error(isi.pesan || 'Pesan gagal dikirim.');
      }

      info.className = 'small text-center mt-3 text-success fw-semibold';
      info.textContent = 'Pesan terkirim. Terima kasih, kami akan segera menghubungimu!';
      formKontak.reset();
      formKontak.classList.remove('was-validated');
    } catch (e) {
      info.className = 'small text-center mt-3 text-danger fw-medium';
      info.textContent = e instanceof SyntaxError || e instanceof TypeError
        ? 'Tidak bisa terhubung ke server. Buka halaman ini lewat http://localhost/...'
        : e.message;
    } finally {
      tombol.disabled = false;
      tombol.innerHTML = labelAsli;
    }
  };
}
