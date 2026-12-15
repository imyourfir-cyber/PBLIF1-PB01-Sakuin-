/* anggaran.js : halaman anggaran (batas pengeluaran bulanan & per kategori) */

const formAnggaran = $('#form-anggaran');
let modeEditKategori = null; // null = mode bebas pilih, selain itu = terkunci pada kategori yang sedang diedit

$('#judul-bulan').textContent = 'Batas Pengeluaran – ' + NAMA_BULAN[sekarang.getMonth()] + ' ' + tahun;

function cariAnggaranKategori(kategoriId) {
  return daftarAnggaran.find(a => a.kategoriId === kategoriId);
}

function isiPilihan() {
  const adaTotal = cariAnggaranKategori(null);
  const labelTotal = 'Total semua pengeluaran sebulan' + (adaTotal ? ` (Saat ini: ${rupiah(adaTotal.batas)})` : '');

  $('#pilih-kategori').innerHTML =
    `<option value="">${amankan(labelTotal)}</option>` +
    daftarKategori
      .filter(k => k.jenis === 'Pengeluaran')
      .map(k => {
        const ada = cariAnggaranKategori(k.id);
        const info = ada ? ` — Saat ini: ${rupiah(ada.batas)}` : '';
        return `<option value="${k.id}">${amankan(k.nama + info)}</option>`;
      })
      .join('');
}


/* ---------- 1. Tampilkan ringkasan & kartu anggaran ---------- */

function tampilkan() {
  isiPilihan();

  const daftar = hitungAnggaran();
  const totalKeluarBulan = totalNominal(transaksiJenis('Pengeluaran', transaksiBulanIni()));
  const jumlahLewat = daftar.filter(a => a.terpakai > a.batas).length;
  const jumlahHampir = daftar.filter(a => a.terpakai <= a.batas && (a.terpakai / a.batas) >= 0.8).length;

  $('#ringkasan-atas-anggaran').innerHTML = daftar.length ? `
    <div class="row g-3 mb-4">
      <div class="col-sm-4">
        <div class="card h-100">
          <div class="card-body p-3 p-md-4 d-flex justify-content-between align-items-center gap-2">
            <div>
              <small class="text-body-secondary d-block mb-1">Pengeluaran Bulan Ini</small>
              <h5 class="fw-bold text-danger mb-0 tabular-nums">${rupiah(totalKeluarBulan)}</h5>
            </div>
            <span class="icon-tile icon-tile-danger" style="width: 40px; height: 40px; font-size: 1.05rem;"><i class="bi bi-arrow-up-right-circle"></i></span>
          </div>
        </div>
      </div>
      <div class="col-sm-4">
        <div class="card h-100">
          <div class="card-body p-3 p-md-4 d-flex justify-content-between align-items-center gap-2">
            <div>
              <small class="text-body-secondary d-block mb-1">Batas yang Diatur</small>
              <h5 class="fw-bold mb-0 tabular-nums">${daftar.length} Batas</h5>
            </div>
            <span class="icon-tile icon-tile-emerald" style="width: 40px; height: 40px; font-size: 1.05rem;"><i class="bi bi-sliders"></i></span>
          </div>
        </div>
      </div>
      <div class="col-sm-4">
        <div class="card h-100">
          <div class="card-body p-3 p-md-4 d-flex justify-content-between align-items-center gap-2">
            <div>
              <small class="text-body-secondary d-block mb-1">Kondisi Bulan Ini</small>
              <h6 class="fw-bold mb-0 ${jumlahLewat ? 'text-danger' : jumlahHampir ? 'text-warning-emphasis' : 'text-success'}">
                ${jumlahLewat ? `${jumlahLewat} Lewat Batas` : jumlahHampir ? `${jumlahHampir} Hampir Penuh` : 'Masih Aman'}
              </h6>
            </div>
            <span class="icon-tile ${jumlahLewat ? 'icon-tile-danger' : jumlahHampir ? 'icon-tile-gold' : 'icon-tile-emerald'}" style="width: 40px; height: 40px; font-size: 1.05rem;">
              <i class="bi ${jumlahLewat ? 'bi-exclamation-triangle-fill' : jumlahHampir ? 'bi-exclamation-circle-fill' : 'bi-shield-check'}"></i>
            </span>
          </div>
        </div>
      </div>
    </div>` : '';

  $('#daftar-anggaran').innerHTML = daftar.map(a => {
    const persenMentah = (a.terpakai / a.batas) * 100;
    const lewat = a.terpakai > a.batas;
    const hampir = !lewat && persenMentah >= 80;

    const warna = lewat ? 'bg-danger' : hampir ? 'bg-warning' : 'bg-success';
    const badgeKelas = lewat
      ? 'bg-danger bg-opacity-10 text-danger'
      : hampir
        ? 'bg-warning bg-opacity-25 text-warning-emphasis'
        : 'bg-success bg-opacity-10 text-success';
    const labelStatus = lewat ? 'Lewat Batas' : hampir ? 'Hampir Penuh' : 'Masih Aman';

    return `
      <div class="col-md-6">
        <div class="card card-interactive h-100 ${lewat ? 'border-danger border-opacity-50' : ''}">
          <div class="card-body p-4 d-flex flex-column justify-content-between">
            <div>
              <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
                <div class="d-flex align-items-center gap-3 min-w-0">
                  <span class="icon-tile ${lewat ? 'icon-tile-danger' : hampir ? 'icon-tile-gold' : 'icon-tile-emerald'}">
                    <i class="bi ${a.kategoriId === null ? 'bi-speedometer' : 'bi-pie-chart'}"></i>
                  </span>
                  <div class="min-w-0">
                    <h6 class="fw-bold mb-1 text-truncate">${amankan(a.nama)}</h6>
                    <span class="badge rounded-pill ${badgeKelas}">${labelStatus}</span>
                  </div>
                </div>
                <span class="fw-bold tabular-nums small ${lewat ? 'text-danger' : ''}">${formatPersen(a.terpakai, a.batas)}</span>
              </div>

              <div class="progress mb-3">
                <div class="progress-bar ${warna}" style="width: ${Math.min(100, persenMentah)}%"></div>
              </div>

              <div class="d-flex justify-content-between align-items-baseline flex-wrap gap-2 small">
                <span class="tabular-nums">
                  <b class="fs-6">${rupiah(a.terpakai)}</b>
                  <span class="text-body-secondary">dari ${rupiah(a.batas)}</span>
                </span>
                ${lewat
                  ? `<span class="fw-bold text-danger tabular-nums">Lewat ${rupiah(a.terpakai - a.batas)}</span>`
                  : `<span class="text-body-secondary tabular-nums">Sisa ${rupiah(a.batas - a.terpakai)}</span>`}
              </div>
            </div>

            <div class="d-flex justify-content-end gap-2 mt-4 pt-3 border-top border-secondary border-opacity-10">
              <button class="btn btn-sm btn-outline-secondary rounded-pill px-3" type="button" onclick="editAnggaran(${a.id})">
                <i class="bi bi-pencil me-1"></i>Ubah Batas
              </button>
              <button class="btn btn-sm btn-outline-danger rounded-pill px-3" type="button" onclick="hapusAnggaran(${a.id})">
                <i class="bi bi-trash3 me-1"></i>Hapus
              </button>
            </div>
          </div>
        </div>
      </div>`;
  }).join('') || `
    <div class="col-12">
      <div class="card">
        <div class="card-body text-center py-5 text-body-secondary">
          <i class="bi bi-pie-chart fs-1 opacity-50 d-block mb-2"></i>
          Belum ada batas anggaran. Klik <b>"+ Atur Batas"</b> untuk membuat batas bulanan atau per kategori.
        </div>
      </div>
    </div>`;
}

siap.then(tampilkan);


/* ---------- 2. Atur, ubah, hapus ---------- */

$('#pilih-kategori').addEventListener('change', () => {
  if (modeEditKategori !== null) return;
  const kid = formAnggaran.kategori.value ? Number(formAnggaran.kategori.value) : null;
  const ada = cariAnggaranKategori(kid);
  if (ada) isiInputNominal(formAnggaran.batas, ada.batas);
});

document.querySelectorAll('[data-isi-batas]').forEach(btn => {
  btn.addEventListener('click', () => {
    isiInputNominal(formAnggaran.batas, Number(btn.dataset.isiBatas));
    formAnggaran.batas.focus();
  });
});

function aturBatas() {
  modeEditKategori = null;
  formAnggaran.reset();
  formAnggaran.kategori.disabled = false;
  $('#judul-modal-anggaran').textContent = 'Atur Batas Pengeluaran';
  $('#info-pilih-kategori').textContent = 'Bisa untuk seluruh pengeluaran sebulan atau khusus 1 kategori.';

  const adaTotal = cariAnggaranKategori(null);
  if (adaTotal) isiInputNominal(formAnggaran.batas, adaTotal.batas);
  bukaModal('modal-anggaran');
}

function editAnggaran(id) {
  const a = daftarAnggaran.find(x => x.id === id);
  if (!a) return;

  modeEditKategori = { kategoriId: a.kategoriId };
  formAnggaran.reset();
  formAnggaran.kategori.value = a.kategoriId ?? '';
  formAnggaran.kategori.disabled = true;
  isiInputNominal(formAnggaran.batas, a.batas);
  $('#judul-modal-anggaran').textContent = 'Ubah Batas Pengeluaran';
  $('#info-pilih-kategori').textContent = 'Kategori dikunci saat mengubah batas yang sudah ada.';
  bukaModal('modal-anggaran');
}

async function hapusAnggaran(id) {
  if (!(await konfirmasiHapus('Batas anggaran ini akan dihapus.', 'Hapus Anggaran?'))) return;

  const berhasil = await coba(async () => {
    await api('anggaran.php', { method: 'DELETE', query: { id } });
    await muatData();
  });

  if (berhasil) {
    tampilkan();
    toast('Batas anggaran berhasil dihapus.');
  }
}

formAnggaran.onsubmit = async ev => {
  ev.preventDefault();
  const f = formAnggaran;
  const tombol = $('#btn-simpan-anggaran');
  const kategoriId = modeEditKategori !== null
    ? modeEditKategori.kategoriId
    : (f.kategori.value ? Number(f.kategori.value) : null);
  const batas = angkaNominal(f.batas.value);

  if (!Number.isInteger(batas) || batas < 1) {
    return toast('Masukkan jumlah batas pengeluaran yang benar (minimal Rp 1).', true);
  }

  setTombolLoading(tombol, true, 'Menyimpan...');

  const berhasil = await coba(async () => {
    await api('anggaran.php', { method: 'POST', body: { kategoriId, batas } });
    await muatData();
  });

  setTombolLoading(tombol, false);

  if (berhasil) {
    tutupModal('modal-anggaran');
    tampilkan();
    toast('Batas pengeluaran berhasil disimpan.');
  }
};
