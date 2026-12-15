/* kategori.js : halaman kategori (tampil, cari, tambah, ubah, hapus) */

let jenisAktif = 'Pemasukan';
const formKategori = $('#form-kategori');


/* ---------- 1. Tampilkan tabel ---------- */

function tampilkan() {
  const kata = $('#form-cari').kata.value.trim().toLowerCase();
  const hasil = daftarKategori.filter(k => k.jenis === jenisAktif && k.nama.toLowerCase().includes(kata));
  const masuk = jenisAktif === 'Pemasukan';

  // Tampilkan jumlah kategori pada masing-masing tab
  document.querySelectorAll('#tab-jenis button').forEach(btn => {
    const j = btn.dataset.jenis;
    const n = daftarKategori.filter(k => k.jenis === j).length;
    btn.textContent = `${j} (${n})`;
  });

  $('#isi-tabel').innerHTML = hasil.map((k, i) => {
    const jumlah = daftarTransaksi.filter(t => t.kategoriId === k.id);
    const total = totalNominal(jumlah);
    const dipakai = jumlah.length > 0;

    return `
      <tr>
        <td class="text-body-secondary">${i + 1}</td>
        <td>
          <div class="d-flex align-items-center gap-2">
            <span class="icon-tile ${masuk ? 'icon-tile-emerald' : 'icon-tile-gold'}" style="width: 34px; height: 34px; font-size: 0.95rem;">
              <i class="bi bi-tag"></i>
            </span>
            <div>
              <div class="fw-semibold">${amankan(k.nama)}</div>
              <small class="text-body-secondary">${jumlah.length} catatan</small>
            </div>
          </div>
        </td>
        <td class="text-end fw-bold tabular-nums ${masuk ? 'text-success' : 'text-danger'}">${rupiah(total)}</td>
        <td class="text-end text-nowrap">
          <button class="btn btn-glass-icon me-1" type="button" onclick="editKategori(${k.id})" title="Ubah kategori" aria-label="Ubah">
            <i class="bi bi-pencil"></i>
          </button>
          <button class="btn btn-glass-icon text-danger ${dipakai ? 'opacity-50' : ''}" type="button" onclick="hapusKategori(${k.id})" title="${dipakai ? 'Masih dipakai di ' + jumlah.length + ' catatan' : 'Hapus kategori'}" aria-label="Hapus">
            <i class="bi bi-trash3"></i>
          </button>
        </td>
      </tr>`;
  }).join('') || `
    <tr>
      <td colspan="4" class="text-center py-5 text-body-secondary">
        <i class="bi bi-tags fs-2 opacity-50 d-block mb-2"></i>
        Kategori tidak ditemukan.
      </td>
    </tr>`;
}

document.querySelectorAll('#tab-jenis button').forEach(tombol => {
  tombol.onclick = () => {
    jenisAktif = tombol.dataset.jenis;
    document.querySelectorAll('#tab-jenis button').forEach(t => t.classList.toggle('active', t === tombol));
    tampilkan();
  };
});

$('#form-cari').onsubmit = ev => {
  ev.preventDefault();
  tampilkan();
};

$('#form-cari').kata.addEventListener('input', tampilkan);

siap.then(tampilkan);


/* ---------- 2. Tambah, ubah, hapus ---------- */

function tambahKategori() {
  formKategori.reset();
  formKategori.idKategori.value = '';
  formKategori.jenis.value = jenisAktif;
  $('#judul-modal').textContent = 'Tambah Kategori';
  bukaModal('modal-kategori');
}

function editKategori(id) {
  const k = daftarKategori.find(x => x.id === id);

  formKategori.reset();
  formKategori.idKategori.value = k.id;
  formKategori.nama.value = k.nama;
  formKategori.jenis.value = k.jenis;
  $('#judul-modal').textContent = 'Ubah Kategori';
  bukaModal('modal-kategori');
}

async function hapusKategori(id) {
  if (daftarTransaksi.some(t => t.kategoriId === id)) {
    return toast('Kategori ini masih dipakai di catatan keuangan. Hapus atau ubah catatannya dulu ya.', true);
  }
  if (!(await konfirmasiHapus('Kategori dan batas pengeluaran terkait akan ikut terhapus.', 'Hapus Kategori?'))) return;

  const berhasil = await coba(async () => {
    await api('kategori.php', { method: 'DELETE', query: { id } });
    await muatData();
  });

  if (berhasil) {
    tampilkan();
    toast('Kategori berhasil dihapus.');
  }
}

formKategori.onsubmit = async ev => {
  ev.preventDefault();
  const f = formKategori;
  const tombol = $('#btn-simpan-kategori');
  const nama = f.nama.value.trim();
  const jenis = f.jenis.value;
  const id = Number(f.idKategori.value);

  const kembar = daftarKategori.some(k => k.id !== id && k.jenis === jenis && k.nama.toLowerCase() === nama.toLowerCase());
  if (kembar) return toast('Kategori sudah ada.', true);

  if (id) {
    const lama = daftarKategori.find(k => k.id === id);
    if (lama && lama.jenis !== jenis && jenis === 'Pengeluaran') {
      const totalKat = totalNominal(daftarTransaksi.filter(t => t.kategoriId === id));
      if (totalKat > 0) {
        const { saldo } = hitungSaldo();
        const cek = cekSaldoAman(saldo, saldo - 2 * totalKat);
        if (!cek.aman) {
          return toast(
            `Jenis kategori belum bisa diubah ke Pengeluaran karena uang siap pakai akan kurang ${rupiah(cek.kekurangan)}.`,
            true
          );
        }
      }
    }
  }

  setTombolLoading(tombol, true, 'Menyimpan...');

  const berhasil = await coba(async () => {
    await api('kategori.php', { method: id ? 'PUT' : 'POST', body: id ? { id, nama, jenis } : { nama, jenis } });
    await muatData();
  });

  setTombolLoading(tombol, false);

  if (berhasil) {
    tutupModal('modal-kategori');
    tampilkan();
    toast('Kategori berhasil disimpan.');
  }
};
