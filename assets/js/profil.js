/* profil.js : halaman profil (lihat, statistik, salin data, ubah data, ganti foto) */

const formProfil = $('#form-profil');


/* ---------- 1. Salin teks interaktif ---------- */

async function salinData(teks, label, tombol) {
  if (!teks || teks === '-') return;
  try {
    await navigator.clipboard.writeText(teks);
    const ikon = tombol.querySelector('i');
    if (ikon) ikon.className = 'bi bi-check2 text-success';
    toast(`${label} disalin.`);
    setTimeout(() => {
      if (ikon) ikon.className = 'bi bi-clipboard';
    }, 1500);
  } catch (e) {
    toast('Gagal menyalin ke clipboard.', true);
  }
}


/* ---------- 2. Tampilkan data ---------- */

function tampilkan() {
  $('#profil-judul-nama').textContent = user.nama;
  $('#profil-judul-username').textContent = '@' + user.username;

  const badgeNim = $('#profil-badge-nim');
  if (user.nim) {
    badgeNim.hidden = false;
    badgeNim.textContent = 'NIM ' + user.nim;
  } else {
    badgeNim.hidden = true;
  }

  const { saldo } = hitungSaldo();
  $('#stat-transaksi').textContent = daftarTransaksi.length;
  $('#stat-target').textContent = daftarTarget.length;
  $('#stat-saldo').textContent = rupiah(saldo);

  const baris = [
    ['Nama Lengkap', user.nama, 'bi-person', false],
    ['Username', '@' + user.username, 'bi-at', user.username],
    ['Email', user.email, 'bi-envelope', user.email],
    ['NIM', user.nim || '-', 'bi-mortarboard', user.nim || ''],
  ];

  $('#info-akun').innerHTML = baris.map(([label, isi, ikon, nilaiSalin]) => `
    <div class="row-interactive d-flex justify-content-between align-items-center px-3 py-2 gap-3">
      <span class="text-body-secondary d-flex align-items-center gap-2">
        <i class="bi ${ikon} text-success"></i>${label}
      </span>
      <div class="d-flex align-items-center gap-2 min-w-0">
        <span class="fw-semibold text-truncate">${amankan(isi)}</span>
        ${nilaiSalin ? `
          <button type="button" class="btn btn-glass-icon flex-shrink-0" style="width: 30px; height: 30px;"
            onclick="salinData('${amankan(nilaiSalin)}', '${amankan(label)}', this)" title="Salin ${amankan(label)}" aria-label="Salin ${amankan(label)}">
            <i class="bi bi-clipboard small"></i>
          </button>` : ''}
      </div>
    </div>`).join('');
}

siap.then(() => {
  $('#foto-profil').src = urlFoto(user);
  tampilkan();
});


/* ---------- 3. Ubah profil ---------- */

function ubahProfil() {
  formProfil.nama.value = user.nama;
  formProfil.username.value = user.username;
  formProfil.email.value = user.email;
  formProfil.nim.value = user.nim;
  bukaModal('modal-profil');
}

formProfil.onsubmit = async ev => {
  ev.preventDefault();
  const tombol = $('#btn-simpan-profil');
  setTombolLoading(tombol, true, 'Menyimpan...');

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

  setTombolLoading(tombol, false);

  if (berhasil) {
    $('#nama-user').textContent = user.nama;
    $('#menu-nama').textContent = user.nama;
    tampilkan();
    tutupModal('modal-profil');
    toast('Profil berhasil disimpan.');
  }
};


/* ---------- 4. Ganti foto ---------- */

$('#input-foto').onchange = async ev => {
  const file = ev.target.files[0];
  if (!file) return;

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    ev.target.value = '';
    return toast('Format foto harus JPEG, PNG, atau WebP.', true);
  }
  if (file.size > 2 * 1024 * 1024) {
    ev.target.value = '';
    return toast('Foto maksimal 2 MB.', true);
  }

  const label = $('#label-ganti-foto');
  setTombolLoading(label, true, 'Mengunggah...');

  const data = new FormData();
  data.append('foto', file);

  const berhasil = await coba(async () => {
    user = (await api('foto.php', { method: 'POST', body: data })).data;
  });
  ev.target.value = '';
  setTombolLoading(label, false);

  if (berhasil) {
    $('#foto-profil').src = urlFoto(user);
    $('#foto-user').src = urlFoto(user);
    toast('Foto profil berhasil diubah.');
  }
};
