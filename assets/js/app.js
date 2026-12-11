/* ========== 1. TEMA (terang / gelap) ========== */
// Bootstrap mengatur warna lewat atribut data-bs-theme di tag <html>.
// Tema dan notifikasi adalah pilihan tampilan di perangkat ini, jadi tetap di localStorage.

function setTema(tema) {
  document.documentElement.setAttribute('data-bs-theme', tema);
  localStorage.setItem('tema', tema);
}

setTema(localStorage.getItem('tema') || 'light');


/* ========== 2. NOTIFIKASI ========== */

function toast(pesan, error = false) {
  // notifikasi bisa dimatikan di Pengaturan (pesan error tetap tampil)
  if (localStorage.getItem('notif') === 'off' && !error) return;

  const kotak = document.createElement('div');
  kotak.className = 'alert shadow position-fixed bottom-0 end-0 m-3 ' + (error ? 'alert-danger' : 'alert-success');
  kotak.style.zIndex = 2000;
  kotak.textContent = pesan;
  document.body.appendChild(kotak);

  setTimeout(() => kotak.remove(), 3000);
}

// Pesan untuk ditampilkan di halaman berikutnya (contoh: setelah daftar, pindah ke login)
function pesanNanti(pesan) {
  sessionStorage.setItem('pesan', pesan);
}

if (sessionStorage.getItem('pesan')) {
  toast(sessionStorage.getItem('pesan'));
  sessionStorage.removeItem('pesan');
}


/* ========== 3. PENJAGA LOGIN (khusus halaman aplikasi) ========== */
// Halaman aplikasi punya atribut data-halaman di <body>. Halaman login tidak punya.
// `siap` adalah janji (Promise): file JS tiap halaman menunggu sampai data selesai
// dimuat dari server, baru menampilkannya:   siap.then(() => { ... })

const siap = (async () => {
  if (!document.body.dataset.halaman) return;       // halaman login / daftar: tidak perlu data

  try {
    await muatData();                               // server memeriksa sesi login
  } catch (e) {
    if (e.status === 401) {
      location.replace('../auth/login.html');       // belum login
    } else {
      toast(e.message, true);                       // server mati / error lain
    }
    return new Promise(() => {});                   // hentikan: kode halaman tidak dijalankan
  }

  if (user.wajibGanti) {
    location.replace('../auth/ganti-password.html'); // password habis direset admin
    return new Promise(() => {});
  }

  // isi nama dan foto di pojok kanan atas
  $('#nama-user').textContent = user.nama;
  $('#foto-user').src = urlFoto(user);

  // isi bagian atas menu pengguna (nama dan @username)
  $('#menu-nama').textContent = user.nama;
  $('#menu-username').textContent = '@' + user.username;
})();


/* ========== 4. MODAL (jendela form) ========== */

function bukaModal(id) {
  bootstrap.Modal.getOrCreateInstance($('#' + id)).show();
}

function tutupModal(id) {
  bootstrap.Modal.getOrCreateInstance($('#' + id)).hide();
}


/* ========== 5. KONFIRMASI HAPUS ========== */

function konfirmasiHapus() {
  return confirm('Hapus data ini? Data yang sudah dihapus tidak bisa dikembalikan.');
}


/* ========== 6. MENJALANKAN AKSI KE SERVER ========== */
// coba(async () => {...}) menjalankan aksi; kalau server menolak, pesannya tampil
// sebagai notifikasi merah. Mengembalikan true kalau berhasil.

async function coba(aksi) {
  try {
    await aksi();
    return true;
  } catch (e) {
    toast(e.message, true);
    return false;
  }
}
