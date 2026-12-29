/* ========== 1. TEMA (terang / gelap) ========== */
// Bootstrap mengatur warna lewat atribut data-bs-theme di tag <html>.
// Tema dan notifikasi adalah pilihan tampilan di perangkat ini, jadi tetap di localStorage.

function perbaruiTombolTema(tema) {
  document.querySelectorAll('[data-tema-toggle]').forEach(btn => {
    btn.innerHTML = tema === 'dark'
      ? '<i class="bi bi-sun-fill text-gold"></i>'
      : '<i class="bi bi-moon-stars-fill"></i>';
    btn.setAttribute('title', tema === 'dark' ? 'Mode terang' : 'Mode gelap');
  });
}

function setTema(tema) {
  document.documentElement.setAttribute('data-bs-theme', tema);
  localStorage.setItem('tema', tema);
  perbaruiTombolTema(tema);
  window.dispatchEvent(new CustomEvent('sakuin:tema', { detail: tema }));
}

setTema(localStorage.getItem('tema') || 'light');

document.addEventListener('DOMContentLoaded', () => {
  perbaruiTombolTema(localStorage.getItem('tema') || 'light');
  document.querySelectorAll('[data-tema-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const sekarang = document.documentElement.getAttribute('data-bs-theme');
      setTema(sekarang === 'dark' ? 'light' : 'dark');
    });
  });

  // Tombol tampilkan / sembunyikan password pada input group
  document.querySelectorAll('[data-toggle-password]').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = btn.closest('.input-group')?.querySelector('input');
      const ikon = btn.querySelector('i');
      if (!input) return;
      const sembunyi = input.type === 'password';
      input.type = sembunyi ? 'text' : 'password';
      if (ikon) {
        ikon.className = sembunyi ? 'bi bi-eye-slash' : 'bi bi-eye';
      }
    });
  });

  // Umpan balik langsung kecocokan password pada form daftar / reset / ganti / pengaturan
  ['#form-daftar', '#form-reset', '#form-ganti', '#form-password'].forEach(sel => {
    const form = document.querySelector(sel);
    if (!form) return;
    const utama = form.baru || form.password;
    const konf = form.konfirmasi;
    if (!utama || !konf) return;

    const info = document.createElement('div');
    info.className = 'small mt-2';
    konf.closest('.input-group')?.parentElement?.appendChild(info);

    const perbarui = () => {
      if (!konf.value) {
        info.textContent = '';
        return;
      }
      if (utama.value.length < 6) {
        info.className = 'small mt-2 text-warning-emphasis';
        info.textContent = 'Password minimal 6 karakter.';
      } else if (utama.value === konf.value) {
        info.className = 'small mt-2 text-success fw-medium';
        info.textContent = 'Konfirmasi password cocok.';
      } else {
        info.className = 'small mt-2 text-danger';
        info.textContent = 'Konfirmasi password belum sama.';
      }
    };

    utama.addEventListener('input', perbarui);
    konf.addEventListener('input', perbarui);
  });

  // Format otomatis titik ribuan pada semua input nominal bertanda [data-rupiah]
  document.addEventListener('input', ev => {
    const el = ev.target;
    if (!el || !el.matches || !el.matches('input[data-rupiah]')) return;

    const kursorAsal = el.selectionStart ?? el.value.length;
    const digitSebelumKursor = el.value.slice(0, kursorAsal).replace(/\D/g, '').length;
    const digitBersih = el.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 11);
    const terformat = digitBersih ? Number(digitBersih).toLocaleString('id-ID') : '';

    if (el.value !== terformat) {
      el.value = terformat;
      let posBaru = 0;
      let hitungDigit = 0;
      while (posBaru < terformat.length && hitungDigit < digitSebelumKursor) {
        if (/\d/.test(terformat[posBaru])) hitungDigit++;
        posBaru++;
      }
      try {
        el.setSelectionRange(posBaru, posBaru);
      } catch (_) {}
    }
  });

  // Navigasi cepat bawah khusus layar HP / tablet (< 992px) agar perpindahan menu nyaman dengan satu tangan
  const halamanAktif = document.body.dataset.halaman;
  if (halamanAktif && !document.querySelector('.mobile-bottom-nav')) {
    const itemMenu = [
      ['dashboard', 'dashboard.html', 'bi-grid-1x2', 'Dashboard'],
      ['transaksi', 'transaksi.html', 'bi-arrow-left-right', 'Transaksi'],
      ['kategori', 'kategori.html', 'bi-tags', 'Kategori'],
      ['laporan', 'laporan.html', 'bi-file-earmark-bar-graph', 'Laporan'],
    ];
    const navBawah = document.createElement('nav');
    navBawah.className = 'mobile-bottom-nav d-lg-none';
    navBawah.setAttribute('aria-label', 'Navigasi cepat bawah');
    navBawah.innerHTML = itemMenu.map(([kode, href, ikon, label]) => `
      <a href="${href}" class="${halamanAktif === kode ? 'active' : ''}">
        <i class="bi ${ikon}"></i>
        <span class="text-truncate">${label}</span>
      </a>`).join('');
    document.body.appendChild(navBawah);
  }

  // Efek kilau spotlight halus mengikuti posisi kursor pada setiap .card
  document.addEventListener('pointermove', ev => {
    const kartu = ev.target.closest?.('.card');
    if (!kartu) return;
    const kotak = kartu.getBoundingClientRect();
    kartu.style.setProperty('--card-x', `${ev.clientX - kotak.left}px`);
    kartu.style.setProperty('--card-y', `${ev.clientY - kotak.top}px`);
  }, { passive: true });
});

// Sinkronisasi & validasi rentang tanggal (mencegah Dari Tanggal > Sampai Tanggal)
function sinkronRentangTanggal(inputDari, inputSampai) {
  if (!inputDari || !inputSampai) return false;
  if (inputDari.value && inputSampai.value && inputDari.value > inputSampai.value) {
    const tmp = inputDari.value;
    inputDari.value = inputSampai.value;
    inputSampai.value = tmp;
    toast('Rentang tanggal disesuaikan otomatis karena tanggal awal melebihi tanggal akhir.');
    return true;
  }
  return false;
}


/* ========== 2. NOTIFIKASI TOAST ========== */

function wadahToast() {
  let wadah = document.getElementById('sakuin-toast-container');
  if (!wadah) {
    wadah = document.createElement('div');
    wadah.id = 'sakuin-toast-container';
    wadah.className = 'toast-container position-fixed bottom-0 end-0 p-3';
    wadah.style.zIndex = 2000;
    document.body.appendChild(wadah);
  }
  return wadah;
}

function toast(pesan, error = false) {
  // notifikasi bisa dimatikan di Pengaturan (pesan error tetap tampil)
  if (localStorage.getItem('notif') === 'off' && !error) return;

  const wadah = wadahToast();
  const el = document.createElement('div');
  el.className = 'toast align-items-center border-0 rounded-4 overflow-hidden';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', error ? 'assertive' : 'polite');

  const isi = document.createElement('div');
  isi.className = 'd-flex align-items-center gap-2 px-3 py-2';

  const ikon = document.createElement('i');
  ikon.className = error
    ? 'bi bi-exclamation-triangle-fill text-danger fs-5 flex-shrink-0'
    : 'bi bi-check-circle-fill text-success fs-5 flex-shrink-0';

  const teksEl = document.createElement('div');
  teksEl.className = 'toast-body px-1 py-2 fw-medium flex-grow-1';
  teksEl.textContent = pesan;

  const tutup = document.createElement('button');
  tutup.type = 'button';
  tutup.className = 'btn-close ms-1 flex-shrink-0';
  tutup.setAttribute('data-bs-dismiss', 'toast');
  tutup.setAttribute('aria-label', 'Tutup');

  isi.append(ikon, teksEl, tutup);
  el.appendChild(isi);
  wadah.appendChild(el);

  if (window.bootstrap && bootstrap.Toast) {
    const inst = bootstrap.Toast.getOrCreateInstance(el, { delay: error ? 4200 : 3200 });
    el.addEventListener('hidden.bs.toast', () => el.remove());
    inst.show();
  } else {
    el.classList.add('show');
    setTimeout(() => el.remove(), 3200);
  }
}

// Pesan untuk ditampilkan di halaman berikutnya (contoh: setelah daftar, pindah ke login)
function pesanNanti(pesan) {
  sessionStorage.setItem('pesan', pesan);
}

if (sessionStorage.getItem('pesan')) {
  const pesanTersimpan = sessionStorage.getItem('pesan');
  sessionStorage.removeItem('pesan');
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => toast(pesanTersimpan));
  } else {
    toast(pesanTersimpan);
  }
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
  if ($('#nama-user')) $('#nama-user').textContent = user.nama;
  if ($('#foto-user')) $('#foto-user').src = urlFoto(user);

  // isi bagian atas menu pengguna (nama dan @username)
  if ($('#menu-nama')) $('#menu-nama').textContent = user.nama;
  if ($('#menu-username')) $('#menu-username').textContent = '@' + user.username;

  // Pengingat bagi akun lama yang belum mengisi NIM (karena NIM sekarang wajib)
  if (!user.nim && document.body.dataset.halaman !== 'profil') {
    const main = document.querySelector('main');
    if (main && !document.getElementById('banner-nim')) {
      const banner = document.createElement('div');
      banner.id = 'banner-nim';
      banner.className = 'alert alert-warning border-0 glass-card d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3';
      banner.innerHTML = `
        <div class="d-flex align-items-center gap-2">
          <i class="bi bi-mortarboard-fill fs-5"></i>
          <span>Lengkapi <b>NIM</b> pada halaman Profil.</span>
        </div>
        <a href="profil.html" class="btn btn-sm btn-warning rounded-pill px-3 fw-semibold">Isi NIM</a>`;
      main.prepend(banner);
    }
  }
})();


/* ========== 4. MODAL, LOADING, & KONFIRMASI ========== */

function bukaModal(id) {
  bootstrap.Modal.getOrCreateInstance($('#' + id)).show();
}

function tutupModal(id) {
  bootstrap.Modal.getOrCreateInstance($('#' + id)).hide();
}

function setTombolLoading(tombol, loading, teksLoading = 'Memproses...') {
  if (!tombol) return;
  if (loading) {
    if (!tombol.dataset.labelAsli) tombol.dataset.labelAsli = tombol.innerHTML;
    tombol.disabled = true;
    tombol.classList.add('disabled');
    tombol.innerHTML = `<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>${amankan(teksLoading)}`;
  } else {
    tombol.disabled = false;
    tombol.classList.remove('disabled');
    if (tombol.dataset.labelAsli) {
      tombol.innerHTML = tombol.dataset.labelAsli;
      delete tombol.dataset.labelAsli;
    }
  }
}

function konfirmasiHapus(pesan = 'Data yang sudah dihapus tidak dapat dikembalikan.', judul = 'Hapus Data?') {
  if (!window.bootstrap || !bootstrap.Modal) {
    return Promise.resolve(confirm(pesan));
  }

  let modalEl = document.getElementById('modal-konfirmasi-hapus');
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'modal-konfirmasi-hapus';
    modalEl.className = 'modal fade';
    modalEl.tabIndex = -1;
    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered modal-sm">
        <div class="modal-content p-2">
          <div class="modal-body text-center p-4">
            <span class="icon-tile icon-tile-danger mx-auto mb-3"><i class="bi bi-trash3"></i></span>
            <h5 class="fw-bold mb-2" id="konfirmasi-judul"></h5>
            <p class="text-body-secondary small mb-4" id="konfirmasi-pesan"></p>
            <div class="d-flex gap-2 justify-content-center">
              <button type="button" class="btn btn-outline-secondary rounded-pill px-3 flex-fill" data-bs-dismiss="modal">Batal</button>
              <button type="button" class="btn btn-danger rounded-pill px-3 flex-fill" id="konfirmasi-ya">Hapus</button>
            </div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modalEl);
  }

  modalEl.querySelector('#konfirmasi-judul').textContent = judul;
  modalEl.querySelector('#konfirmasi-pesan').textContent = pesan;

  return new Promise(resolve => {
    const inst = bootstrap.Modal.getOrCreateInstance(modalEl);
    let terjawab = false;
    const btnYa = modalEl.querySelector('#konfirmasi-ya');

    const selesai = hasil => {
      if (terjawab) return;
      terjawab = true;
      btnYa.removeEventListener('click', onYa);
      modalEl.removeEventListener('hidden.bs.modal', onTutup);
      resolve(hasil);
    };

    const onYa = () => {
      selesai(true);
      inst.hide();
    };
    const onTutup = () => selesai(false);

    btnYa.addEventListener('click', onYa);
    modalEl.addEventListener('hidden.bs.modal', onTutup);
    inst.show();
  });
}


/* ========== 5. MENJALANKAN AKSI KE SERVER ========== */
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
