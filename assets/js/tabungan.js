/* tabungan.js : halaman tabungan (target tabungan, setoran, tarik/batal setoran, & penjagaan saldo) */

const formTarget = $('#form-target');
const formSetor = $('#form-setor');
const filterRiwayat = $('#filter-riwayat-target');


/* ---------- 1. Ringkasan, kartu target, & riwayat setoran ---------- */

function isiFilterRiwayat() {
  const dipilih = filterRiwayat.value;
  filterRiwayat.innerHTML = '<option value="">Semua Target (' + daftarSetoran.length + ' catatan)</option>' +
    daftarTarget.map(t => {
      const n = daftarSetoran.filter(s => s.targetId === t.id).length;
      return `<option value="${t.id}">${amankan(t.nama)} (${n})</option>`;
    }).join('');
  if ([...filterRiwayat.options].some(o => o.value === dipilih)) {
    filterRiwayat.value = dipilih;
  }
}

function tampilkanRiwayatSetoran() {
  const targetId = Number(filterRiwayat.value);
  const hasil = [...daftarSetoran]
    .filter(s => !targetId || s.targetId === targetId)
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id);

  $('#isi-riwayat-setoran').innerHTML = hasil.map((s, i) => {
    const namaTarget = daftarTarget.find(t => t.id === s.targetId)?.nama || 'Target';
    return `
      <tr>
        <td class="text-body-secondary">${i + 1}</td>
        <td class="text-nowrap">${formatTanggal(s.tanggal)}</td>
        <td class="fw-medium">${amankan(namaTarget)}</td>
        <td class="text-end fw-bold tabular-nums text-success text-nowrap">+ ${rupiah(s.nominal)}</td>
        <td class="text-end text-nowrap">
          <button class="btn btn-sm btn-outline-danger rounded-pill px-3" type="button" onclick="hapusSetoran(${s.id})" title="Ambil kembali ke Uang Siap Pakai">
            <i class="bi bi-arrow-counterclockwise me-1"></i>Ambil Kembali
          </button>
        </td>
      </tr>`;
  }).join('') || `
    <tr>
      <td colspan="5" class="text-center py-4 text-body-secondary">
        <i class="bi bi-clock-history fs-3 opacity-50 d-block mb-2"></i>
        Belum ada catatan menabung.
      </td>
    </tr>`;
}

function tampilkan() {
  $('#daftar-target').innerHTML = [...daftarTarget].reverse().map(t => {
    const kumpul = terkumpul(t.id);
    const persenBar = Math.min(100, (kumpul / t.target) * 100);
    const tercapai = kumpul >= t.target;
    const jumlahSetoran = daftarSetoran.filter(s => s.targetId === t.id).length;

    return `
      <div class="col-md-6">
        <div class="card card-interactive h-100 ${tercapai ? 'card-saldo' : ''}">
          <div class="card-body p-4 d-flex flex-column justify-content-between">
            <div>
              <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
                <div class="d-flex align-items-center gap-3 min-w-0">
                  <span class="icon-tile ${tercapai ? 'icon-tile-gold' : 'icon-tile-emerald'}">
                    <i class="bi ${tercapai ? 'bi-trophy-fill' : 'bi-bullseye'}"></i>
                  </span>
                  <div class="min-w-0">
                    <h6 class="fw-bold mb-1 text-truncate">${amankan(t.nama)}</h6>
                    <div class="d-flex flex-wrap align-items-center gap-1">
                      <span class="badge rounded-pill ${tercapai ? 'bg-warning bg-opacity-25 text-warning-emphasis' : 'bg-success bg-opacity-10 text-success'}">
                        ${tercapai ? 'Tercapai' : 'Sedang Berjalan'}
                      </span>
                      <small class="text-body-secondary">· ${jumlahSetoran}x menabung</small>
                    </div>
                  </div>
                </div>
                <span class="fw-bold tabular-nums small">${formatPersen(kumpul, t.target, 100)}</span>
              </div>

              <div class="progress mb-3">
                <div class="progress-bar ${tercapai ? 'bg-warning' : 'bg-success'}" style="width: ${persenBar}%"></div>
              </div>

              <div class="d-flex justify-content-between align-items-baseline flex-wrap gap-2 small">
                <span class="tabular-nums">
                  <b class="fs-6">${rupiah(kumpul)}</b>
                  <span class="text-body-secondary">dari ${rupiah(t.target)}</span>
                </span>
                <span class="text-body-secondary tabular-nums">
                  ${tercapai
                    ? (kumpul > t.target ? `<span class="text-success fw-semibold">+${rupiah(kumpul - t.target)} di atas target</span>` : '<span class="text-success fw-semibold">Target terpenuhi!</span>')
                    : `Kurang ${rupiah(Math.max(0, t.target - kumpul))}`}
                </span>
              </div>
            </div>

            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-4 pt-3 border-top border-secondary border-opacity-10">
              <button class="btn btn-sm btn-success rounded-pill px-3" type="button" onclick="nabung(${t.id})">
                <i class="bi bi-plus-lg me-1"></i>Nabung
              </button>
              <div class="d-flex gap-2">
                <button class="btn btn-sm btn-outline-secondary rounded-pill px-3" type="button" onclick="editTarget(${t.id})">
                  <i class="bi bi-pencil me-1"></i>Ubah
                </button>
                <button class="btn btn-sm btn-outline-danger rounded-pill px-3" type="button" onclick="hapusTarget(${t.id})">
                  <i class="bi bi-trash3 me-1"></i>Hapus
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }).join('') || `
    <div class="col-12">
      <div class="card">
        <div class="card-body text-center py-5 text-body-secondary">
          <i class="bi bi-piggy-bank fs-1 opacity-50 d-block mb-2"></i>
          Belum ada target tabungan. Buat satu, misalnya <b>"Laptop baru"</b> atau <b>"Dana darurat"</b>.
        </div>
      </div>
    </div>`;

  const { saldo, tabungan } = hitungSaldo();
  $('#total-tabungan').textContent = rupiah(tabungan);
  $('#saldo-tersedia').textContent = rupiah(saldo);

  isiFilterRiwayat();
  tampilkanRiwayatSetoran();
}

filterRiwayat.addEventListener('change', tampilkanRiwayatSetoran);
siap.then(tampilkan);


/* ---------- 2. Target: tambah, ubah, hapus ---------- */

document.querySelectorAll('[data-isi-target]').forEach(btn => {
  btn.addEventListener('click', () => {
    isiInputNominal(formTarget.jumlah, Number(btn.dataset.isiTarget));
    formTarget.jumlah.focus();
  });
});

function tambahTarget() {
  formTarget.reset();
  formTarget.idTarget.value = '';
  $('#judul-modal').textContent = 'Target Tabungan Baru';
  bukaModal('modal-target');
}

function editTarget(id) {
  const t = daftarTarget.find(x => x.id === id);
  if (!t) return;

  formTarget.reset();
  formTarget.idTarget.value = t.id;
  formTarget.nama.value = t.nama;
  isiInputNominal(formTarget.jumlah, t.target);
  $('#judul-modal').textContent = 'Ubah Target Tabungan';
  bukaModal('modal-target');
}

async function hapusTarget(id) {
  const t = daftarTarget.find(x => x.id === id);
  const kumpul = t ? terkumpul(t.id) : 0;
  const infoKembali = kumpul > 0
    ? `Target "${t.nama}" akan dihapus dan uang tabungan sebesar ${rupiah(kumpul)} akan dikembalikan ke Uang Siap Pakai.`
    : 'Target tabungan ini akan dihapus.';

  if (!(await konfirmasiHapus(infoKembali, 'Hapus Target?'))) return;

  const berhasil = await coba(async () => {
    await api('tabungan.php', { method: 'DELETE', query: { res: 'target', id } });
    await muatData();
  });

  if (berhasil) {
    tampilkan();
    toast(kumpul > 0 ? `Target dihapus. ${rupiah(kumpul)} kembali ke Uang Siap Pakai.` : 'Target tabungan berhasil dihapus.');
  }
}

async function hapusSetoran(id) {
  const s = daftarSetoran.find(x => x.id === id);
  if (!s) return;
  const namaTarget = daftarTarget.find(t => t.id === s.targetId)?.nama || 'Target';

  const yakin = await konfirmasiHapus(
    `Uang ${rupiah(s.nominal)} dari tabungan "${namaTarget}" (${formatTanggal(s.tanggal)}) akan diambil dan dikembalikan ke Uang Siap Pakai.`,
    'Ambil Kembali Tabungan?'
  );
  if (!yakin) return;

  const berhasil = await coba(async () => {
    await api('tabungan.php', { method: 'DELETE', query: { res: 'setoran', id } });
    await muatData();
  });

  if (berhasil) {
    tampilkan();
    toast(`${rupiah(s.nominal)} berhasil dikembalikan ke Uang Siap Pakai.`);
  }
}

formTarget.onsubmit = async ev => {
  ev.preventDefault();
  const f = formTarget;
  const tombol = $('#btn-simpan-target');
  const data = { nama: f.nama.value.trim(), target: angkaNominal(f.jumlah.value) };
  const id = Number(f.idTarget.value);

  if (!data.nama) return toast('Nama target wajib diisi.', true);
  if (!Number.isInteger(data.target) || data.target < 1) {
    return toast('Masukkan jumlah target yang benar (minimal Rp 1).', true);
  }

  setTombolLoading(tombol, true, 'Menyimpan...');

  const berhasil = await coba(async () => {
    await api('tabungan.php', { method: id ? 'PUT' : 'POST', query: { res: 'target' }, body: id ? { id, ...data } : data });
    await muatData();
  });

  setTombolLoading(tombol, false);

  if (berhasil) {
    tutupModal('modal-target');
    tampilkan();
    toast('Target tabungan berhasil disimpan.');
  }
};


/* ---------- 3. Nabung (setoran) + Validasi Saldo ---------- */

function perbaruiInfoSetor() {
  const { saldo } = hitungSaldo();
  const nominal = angkaNominal(formSetor.nominal.value);
  const targetId = Number(formSetor.idTarget.value);
  const t = daftarTarget.find(x => x.id === targetId);
  const kurangTarget = t ? Math.max(0, t.target - terkumpul(t.id)) : 0;

  const cek = cekSaldoAman(saldo, saldo - nominal);
  const box = $('#info-saldo-setor');
  const inputNom = formSetor.nominal;
  const btnCepat = $('#btn-isi-cepat-setor');

  if (saldo > 0 && kurangTarget > 0) {
    const saran = Math.min(saldo, kurangTarget);
    btnCepat.hidden = false;
    btnCepat.textContent = saran === kurangTarget ? `Penuhi target (${rupiah(saran)})` : `Pakai semua uang siap pakai (${rupiah(saran)})`;
    btnCepat.onclick = () => {
      isiInputNominal(inputNom, saran);
      perbaruiInfoSetor();
    };
  } else {
    btnCepat.hidden = true;
  }

  if (saldo <= 0) {
    inputNom.classList.toggle('is-invalid', nominal > 0);
    box.className = 'mt-2 p-2 px-3 rounded-3 small bg-warning bg-opacity-25 text-warning-emphasis';
    box.innerHTML = `
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span><i class="bi bi-exclamation-circle me-1"></i>Uang siap pakai <b>Rp 0</b>. Catat pemasukan dulu ya.</span>
        <a href="transaksi.html?tambah=1" class="fw-semibold text-decoration-none">Catat Pemasukan →</a>
      </div>`;
  } else if (!cek.aman) {
    inputNom.classList.add('is-invalid');
    box.className = 'mt-2 p-2 px-3 rounded-3 small bg-danger bg-opacity-10 text-danger d-flex justify-content-between align-items-center flex-wrap gap-1';
    box.innerHTML = `
      <span><i class="bi bi-exclamation-triangle-fill me-1"></i>Uang siap pakai tidak cukup (kurang <b>${rupiah(cek.kekurangan)}</b>)</span>
      <span class="tabular-nums">Siap pakai: <b>${rupiah(cek.tersedia)}</b></span>`;
  } else {
    inputNom.classList.remove('is-invalid');
    box.className = 'mt-2 p-2 px-3 rounded-3 small bg-success bg-opacity-10 text-success d-flex justify-content-between align-items-center flex-wrap gap-1';
    box.innerHTML = `
      <span>Uang siap pakai: <b class="tabular-nums">${rupiah(cek.tersedia)}</b></span>
      <span class="tabular-nums">${nominal > 0 ? `Sisa uang nanti: <b>${rupiah(saldo - nominal)}</b>` : (kurangTarget > 0 ? `Kurang target: <b>${rupiah(kurangTarget)}</b>` : 'Target sudah tercapai!')}</span>`;
  }
}

formSetor.nominal.addEventListener('input', perbaruiInfoSetor);

document.querySelectorAll('[data-tambah-setor]').forEach(btn => {
  btn.addEventListener('click', () => {
    const sekarangNom = angkaNominal(formSetor.nominal.value);
    isiInputNominal(formSetor.nominal, sekarangNom + Number(btn.dataset.tambahSetor));
    perbaruiInfoSetor();
    formSetor.nominal.focus();
  });
});

function nabung(id) {
  const t = daftarTarget.find(x => x.id === id);
  if (!t) return;

  formSetor.reset();
  formSetor.idTarget.value = t.id;
  formSetor.nama.value = t.nama;
  formSetor.tanggal.value = hariIni;
  perbaruiInfoSetor();
  bukaModal('modal-setor');

  if (hitungSaldo().saldo <= 0) {
    toast('Uang siap pakai masih Rp 0. Catat pemasukan dulu sebelum menabung ya.', true);
  }
}

formSetor.onsubmit = async ev => {
  ev.preventDefault();
  const f = formSetor;
  const tombol = $('#btn-simpan-setor');
  const nom = angkaNominal(f.nominal.value);

  if (!Number.isInteger(nom) || nom < 1) {
    return toast('Masukkan jumlah uang yang ingin ditabung (minimal Rp 1).', true);
  }

  const { saldo } = hitungSaldo();
  const cek = cekSaldoAman(saldo, saldo - nom);
  if (!cek.aman) {
    perbaruiInfoSetor();
    return toast(
      `Uang siap pakai tidak cukup (tersedia ${rupiah(cek.tersedia)}, kurang ${rupiah(cek.kekurangan)}).`,
      true
    );
  }

  setTombolLoading(tombol, true, 'Menyimpan...');

  const berhasil = await coba(async () => {
    await api('tabungan.php', {
      method: 'POST',
      query: { res: 'setoran' },
      body: { tanggal: f.tanggal.value, targetId: Number(f.idTarget.value), nominal: nom },
    });
    await muatData();
  });

  setTombolLoading(tombol, false);

  if (berhasil) {
    tutupModal('modal-setor');
    tampilkan();
    toast('Tabungan berhasil ditambah. Makin dekat ke targetmu!');
  }
};
