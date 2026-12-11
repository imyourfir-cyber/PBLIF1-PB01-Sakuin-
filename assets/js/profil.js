/* profil.js : halaman profil (lihat, ubah data, ganti foto) */

const formProfil = $('#form-profil');


/* ---------- 1. Tampilkan data ---------- */

function tampilkan() {
  const baris = [
    ['Nama', user.nama],
    ['Username', user.username],
    ['Email', user.email],
    ['NIM (opsional)', user.nim],
  ];

  $('#info-akun').innerHTML = baris.map(([label, isi]) => `
    <div class="d-flex justify-content-between py-2 border-bottom">
      <span class="text-body-secondary">${label}</span>
      <b>${amankan(isi || '-')}</b>
    </div>`).join('');
}

// tunggu data dimuat dari server (lihat app.js), baru tampilkan
siap.then(() => {
  $('#foto-profil').src = urlFoto(user);
  tampilkan();
});


/* ---------- 2. Ubah profil ---------- */

function ubahProfil() {
  formProfil.nama.value = user.nama;
  formProfil.username.value = user.username;
  formProfil.email.value = user.email;
  formProfil.nim.value = user.nim;
  bukaModal('modal-profil');
}

formProfil.onsubmit = async ev => {
  ev.preventDefault();

  const berhasil = await coba(async () => {
    user = (await api('profil.php', {
      method: 'PUT',
      body: {
        nama: formProfil.nama.value.trim(),
        email: formProfil.email.value.trim(),
        nim: formProfil.nim.value.trim(),
      },
    })).data;
  });

  if (berhasil) {
    $('#nama-user').textContent = user.nama;     // nama di topbar ikut berubah
    $('#menu-nama').textContent = user.nama;
    tampilkan();
    tutupModal('modal-profil');
    toast('Profil berhasil disimpan.');
  }
};


/* ---------- 3. Ganti foto ---------- */

$('#input-foto').onchange = async ev => {
  const file = ev.target.files[0];
  if (!file) return;

  // pemeriksaan awal di browser; server memeriksa sekali lagi dari isi file
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    ev.target.value = '';
    return toast('Format foto harus JPEG, PNG, atau WebP.', true);
  }
  if (file.size > 2 * 1024 * 1024) {
    ev.target.value = '';
    return toast('Foto maksimal 2 MB.', true);
  }

  // foto dikirim ke server (api/foto.php) dan disimpan di folder uploads/foto
  const data = new FormData();
  data.append('foto', file);

  const berhasil = await coba(async () => {
    user = (await api('foto.php', { method: 'POST', body: data })).data;
  });
  ev.target.value = '';                          // supaya foto yang sama bisa dipilih lagi

  if (berhasil) {
    $('#foto-profil').src = urlFoto(user);
    $('#foto-user').src = urlFoto(user);         // foto di topbar ikut berubah
    toast('Foto profil berhasil diubah.');
  }
};
