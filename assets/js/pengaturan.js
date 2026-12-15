/* pengaturan.js : halaman pengaturan (notifikasi, tema, ubah password) */

const saklarNotif = $('#saklar-notif');


/* ---------- 1. Notifikasi ON / OFF ---------- */

saklarNotif.checked = localStorage.getItem('notif') !== 'off';

function tandaiNotif() {
  $('#label-notif').textContent = saklarNotif.checked ? 'Aktif' : 'Nonaktif';
}

tandaiNotif();

saklarNotif.onchange = () => {
  tandaiNotif();
  if (saklarNotif.checked) {
    localStorage.setItem('notif', 'on');
    toast('Pemberitahuan diaktifkan.');
  } else {
    toast('Pemberitahuan dimatikan.');
    localStorage.setItem('notif', 'off');
  }
};


/* ---------- 2. Tema terang / gelap ---------- */

function tandaiTema() {
  const gelap = localStorage.getItem('tema') === 'dark';
  $('#tema-gelap').classList.toggle('active', gelap);
  $('#tema-terang').classList.toggle('active', !gelap);
}

$('#tema-terang').onclick = () => { setTema('light'); tandaiTema(); };
$('#tema-gelap').onclick = () => { setTema('dark'); tandaiTema(); };
window.addEventListener('sakuin:tema', tandaiTema);

tandaiTema();


/* ---------- 3. Ubah password ---------- */

$('#form-password').onsubmit = async ev => {
  ev.preventDefault();
  const f = ev.target;
  const tombol = $('#btn-simpan-password');

  if (f.baru.value.length < 6) return toast('Password baru minimal 6 karakter.', true);
  if (f.baru.value !== f.konfirmasi.value) return toast('Konfirmasi password tidak sama.', true);

  setTombolLoading(tombol, true, 'Menyimpan...');

  const berhasil = await coba(() => api('auth.php', {
    method: 'POST',
    query: { aksi: 'ganti_password' },
    body: { lama: f.lama.value, baru: f.baru.value, konfirmasi: f.konfirmasi.value },
  }));

  setTombolLoading(tombol, false);

  if (berhasil) {
    tutupModal('modal-password');
    f.reset();
    toast('Password berhasil diubah.');
  }
};

siap.then(() => {
  if (location.hash === '#password') bukaModal('modal-password');
});
