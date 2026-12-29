/* transaksi.js : halaman transaksi (tampil, filter sinkron, tambah, ubah, hapus, jaga saldo, & ekspor PDF/Excel) */

const formFilter = $('#form-filter');
const formTransaksi = $('#form-transaksi');
const pilihPeriodeTrx = $('#pilih-periode-trx');
const barisTanggalTrx = $('#baris-tanggal-trx');
const tombolPilihJenis = document.querySelectorAll('[data-pilih-jenis]');


/* ---------- 1. Isi pilihan kategori (sinkron dengan Jenis) & proyeksi saldo ---------- */

function isiFilterKategori() {
  const dipilih = formFilter.kategori.value;
  const jenisFilter = formFilter.jenis.value;

  let html = '<option value="">Semua Kategori</option>';
  if (jenisFilter) {
    html += daftarKategori
      .filter(k => k.jenis === jenisFilter)
      .map(k => `<option value="${k.id}">${amankan(k.nama)}</option>`)
      .join('');
  } else {
    const katMasuk = daftarKategori.filter(k => k.jenis === 'Pemasukan');
    const katKeluar = daftarKategori.filter(k => k.jenis === 'Pengeluaran');
    if (katMasuk.length) {
      html += '<optgroup label="Pemasukan">' +
        katMasuk.map(k => `<option value="${k.id}">${amankan(k.nama)}</option>`).join('') +
        '</optgroup>';
    }
    if (katKeluar.length) {
      html += '<optgroup label="Pengeluaran">' +
        katKeluar.map(k => `<option value="${k.id}">${amankan(k.nama)}</option>`).join('') +
        '</optgroup>';
    }
  }

  $('#filter-kategori').innerHTML = html;
  if ([...$('#filter-kategori').options].some(o => o.value === dipilih)) {
    formFilter.kategori.value = dipilih;
  } else {
    formFilter.kategori.value = '';
  }
}

function setJenisModal(jenis, kategoriTerpilih) {
  $('#form-jenis').value = jenis;
  tombolPilihJenis.forEach(btn => {
    const aktif = btn.dataset.pilihJenis === jenis;
    btn.classList.toggle('active-masuk', aktif && jenis === 'Pemasukan');
    btn.classList.toggle('active-keluar', aktif && jenis === 'Pengeluaran');
  });
  isiKategoriForm(jenis, kategoriTerpilih);
  perbaruiInfoSaldoTransaksi();
}

function isiKategoriForm(jenis, dipilih) {
  const daftar = daftarKategori.filter(k => k.jenis === jenis);
  if (daftar.length === 0) {
    $('#form-kategori').innerHTML = `<option value="">Belum ada kategori ${amankan(jenis)} (buat di menu Kategori)</option>`;
    return;
  }
  $('#form-kategori').innerHTML = daftar
    .map(k => `<option value="${k.id}">${amankan(k.nama)}</option>`)
    .join('');

  if (dipilih) $('#form-kategori').value = dipilih;
}

function hitungProyeksiTransaksi() {
  const { saldo } = hitungSaldo();
  const id = Number(formTransaksi.idTransaksi.value);
  const lama = id ? daftarTransaksi.find(x => x.id === id) : null;
  const jenisLama = lama ? cariKategori(lama.kategoriId)?.jenis : null;
  const efekLama = lama ? (jenisLama === 'Pemasukan' ? lama.nominal : -lama.nominal) : 0;

  const jenisBaru = formTransaksi.jenis.value;
  const nominalBaru = angkaNominal(formTransaksi.nominal.value);
  const efekBaru = jenisBaru === 'Pemasukan' ? nominalBaru : -nominalBaru;
  const saldoSetelah = saldo - efekLama + efekBaru;
  return { saldoSekarang: saldo, saldoSetelah, nominalBaru, ...cekSaldoAman(saldo, saldoSetelah) };
}

function perbaruiInfoSaldoTransaksi() {
  const box = $('#info-saldo-transaksi');
  const info = hitungProyeksiTransaksi();
  const inputNom = formTransaksi.nominal;
  const adalahMasuk = formTransaksi.jenis.value === 'Pemasukan';

  if (!info.aman) {
    inputNom.classList.add('is-invalid');
    box.className = 'mt-2 p-2 px-3 rounded-3 small bg-danger bg-opacity-10 text-danger d-flex justify-content-between align-items-center flex-wrap gap-1';
    box.innerHTML = `
      <span><i class="bi bi-exclamation-triangle-fill me-1"></i>Uang siap pakai tidak cukup (kurang <b>${rupiah(info.kekurangan)}</b>)</span>
      <span class="tabular-nums">Tersedia: <b>${rupiah(info.tersedia)}</b></span>`;
  } else {
    inputNom.classList.remove('is-invalid');
    const labelSetelah = adalahMasuk ? 'Setelah ditambah' : 'Sisa nanti';
    box.className = 'mt-2 p-2 px-3 rounded-3 small bg-success bg-opacity-10 text-success d-flex justify-content-between align-items-center flex-wrap gap-1';
    box.innerHTML = `
      <span>Siap pakai: <b class="tabular-nums">${rupiah(info.tersedia)}</b></span>
      <span class="tabular-nums">${info.nominalBaru > 0 ? `${labelSetelah}: <b>${rupiah(info.saldoSetelah)}</b>` : ''}</span>`;
  }
}

tombolPilihJenis.forEach(btn => {
  btn.addEventListener('click', () => setJenisModal(btn.dataset.pilihJenis));
});

document.querySelectorAll('[data-tambah-nominal]').forEach(btn => {
  btn.addEventListener('click', () => {
    const sekarangNom = angkaNominal(formTransaksi.nominal.value);
    isiInputNominal(formTransaksi.nominal, sekarangNom + Number(btn.dataset.tambahNominal));
    perbaruiInfoSaldoTransaksi();
    formTransaksi.nominal.focus();
  });
});

formTransaksi.nominal.addEventListener('input', perbaruiInfoSaldoTransaksi);
formTransaksi.keterangan.addEventListener('input', () => {
  if (formTransaksi.keterangan.value.trim()) {
    formTransaksi.keterangan.classList.remove('is-invalid');
  }
});


/* ---------- 2. Filter & tampilkan tabel ---------- */

function cocokFilter(t) {
  const f = formFilter;
  const kategori = cariKategori(t.kategoriId);
  const kata = f.kata.value.trim().toLowerCase();

  return (!kata || (t.keterangan + ' ' + (kategori?.nama || '')).toLowerCase().includes(kata))
    && (!f.jenis.value || kategori?.jenis === f.jenis.value)
    && (!f.kategori.value || t.kategoriId === Number(f.kategori.value))
    && (!f.dari.value || t.tanggal >= f.dari.value)
    && (!f.sampai.value || t.tanggal <= f.sampai.value);
}

function ambilTransaksiTerfilter() {
  return daftarTransaksi
    .filter(cocokFilter)
    .sort(urutTerbaru);
}

function tampilkan() {
  sinkronRentangTanggal(formFilter.dari, formFilter.sampai);

  const hasil = ambilTransaksiTerfilter();
  const { saldo } = hitungSaldo();

  $('#saldo-transaksi-badge').textContent = `Uang Siap Pakai: ${rupiah(saldo)}`;
  $('#jumlah-transaksi').textContent = `Menampilkan ${hasil.length} catatan`;

  $('#isi-tabel').innerHTML = hasil.map((t, i) => {
    const kategori = cariKategori(t.kategoriId);
    const masuk = kategori?.jenis === 'Pemasukan';
    const waktu = t.jam ? `${formatTanggal(t.tanggal)} · ${formatJam(t.jam)}` : formatTanggal(t.tanggal);

    return `
      <tr>
        <td class="text-body-secondary">${i + 1}</td>
        <td class="text-nowrap tabular-nums">${waktu}</td>
        <td>
          <span class="badge rounded-pill ${masuk ? 'bg-success bg-opacity-10 text-success' : 'bg-danger bg-opacity-10 text-danger'} px-3 py-2">
            ${masuk ? 'Pemasukan' : 'Pengeluaran'}
          </span>
        </td>
        <td class="fw-medium">${amankan(kategori?.nama || '-')}</td>
        <td class="text-end fw-bold tabular-nums text-nowrap ${masuk ? 'text-success' : 'text-danger'}">
          ${masuk ? '+' : '-'} ${rupiah(t.nominal)}
        </td>
        <td class="text-body-secondary">${t.keterangan ? amankan(t.keterangan) : '<span class="opacity-50">—</span>'}</td>
        <td class="text-end text-nowrap">
          <button class="btn btn-glass-icon me-1" type="button" onclick="editTransaksi(${t.id})" title="Ubah transaksi" aria-label="Ubah">
            <i class="bi bi-pencil"></i>
          </button>
          <button class="btn btn-glass-icon text-danger" type="button" onclick="hapusTransaksi(${t.id})" title="Hapus transaksi" aria-label="Hapus">
            <i class="bi bi-trash3"></i>
          </button>
        </td>
      </tr>`;
  }).join('') || `
    <tr>
      <td colspan="7" class="text-center py-5 text-body-secondary">
        <i class="bi bi-inbox fs-2 opacity-50 d-block mb-2"></i>
        Belum ada catatan yang cocok dengan pencarian ini.
      </td>
    </tr>`;
}

formFilter.onsubmit = ev => {
  ev.preventDefault();
  tampilkan();
};

formFilter.kata.addEventListener('input', tampilkan);
formFilter.jenis.addEventListener('change', () => {
  isiFilterKategori();
  tampilkan();
});
['kategori', 'dari', 'sampai'].forEach(nama => {
  formFilter[nama].addEventListener('change', tampilkan);
});

pilihPeriodeTrx.onchange = () => {
  const mode = pilihPeriodeTrx.value;
  if (mode === 'kustom') {
    barisTanggalTrx.hidden = false;
    if (!formFilter.dari.value && !formFilter.sampai.value) {
      formFilter.dari.value = awalBulanIni;
      formFilter.sampai.value = hariIni;
    }
  } else {
    barisTanggalTrx.hidden = true;
    const p = rentangPreset(mode);
    formFilter.dari.value = p.dari;
    formFilter.sampai.value = p.sampai;
  }
  tampilkan();
};

$('#btn-reset-filter').onclick = () => {
  formFilter.reset();
  pilihPeriodeTrx.value = 'semua';
  barisTanggalTrx.hidden = true;
  isiFilterKategori();
  tampilkan();
};


/* ---------- 3. Ekspor daftar transaksi terfilter ke PDF / Excel ---------- */

function susunPaketEksporTransaksi() {
  const hasil = [...ambilTransaksiTerfilter()].reverse();
  if (hasil.length === 0) {
    toast('Belum ada catatan pada filter ini untuk diunduh.', true);
    return null;
  }

  const f = formFilter;
  const infoPeriode = labelPeriode(f.dari.value, f.sampai.value);
  const bagianFilter = [];
  if (f.jenis.value) bagianFilter.push(f.jenis.value);
  if (f.kategori.value) bagianFilter.push(cariKategori(Number(f.kategori.value))?.nama || '');
  if (f.kata.value.trim()) bagianFilter.push(`Pencarian "${f.kata.value.trim()}"`);

  const masuk = totalNominal(transaksiJenis('Pemasukan', hasil));
  const keluar = totalNominal(transaksiJenis('Pengeluaran', hasil));
  const sisaFilter = masuk - keluar;

  return {
    judul: 'Daftar Catatan Keuangan',
    namaFile: `Catatan_Keuangan_Sakuin_${hariIni}`,
    periode: infoPeriode,
    filterLabel: bagianFilter.length ? bagianFilter.join(' · ') : 'Semua Catatan',
    ringkasan: [
      { label: 'Total Pemasukan', nilai: masuk, format: 'rupiah', warna: 'hijau' },
      { label: 'Total Pengeluaran', nilai: keluar, format: 'rupiah', warna: 'merah' },
      { label: 'Sisa Uang', nilai: sisaFilter, format: 'rupiah_selisih', warna: sisaFilter >= 0 ? 'hijau' : 'merah' },
    ],
    tabel: [
      {
        namaSheet: 'Daftar Transaksi',
        judul: `Daftar Transaksi (${infoPeriode})`,
        kolom: [
          { judul: 'No', lebar: 5, rata: 'tengah' },
          { judul: 'Tanggal', lebar: 13, rata: 'tengah' },
          { judul: 'Jam', lebar: 8, rata: 'tengah' },
          { judul: 'Jenis', lebar: 13, rata: 'tengah' },
          { judul: 'Kategori', lebar: 17, rata: 'kiri' },
          { judul: 'Catatan', lebar: 26, rata: 'kiri' },
          { judul: 'Jumlah', lebar: 18, rata: 'kanan', format: 'rupiah_mutasi' },
        ],
        baris: hasil.map((t, i) => {
          const kat = cariKategori(t.kategoriId);
          const isMasuk = kat?.jenis === 'Pemasukan';
          return [i + 1, formatTanggal(t.tanggal), formatJam(t.jam), isMasuk ? 'Pemasukan' : 'Pengeluaran', kat?.nama || '-', t.keterangan || '-', isMasuk ? t.nominal : -t.nominal];
        }),
        total: ['SISA UANG', '', '', '', `${hasil.length} transaksi`, '', sisaFilter],
      },
    ],
  };
}

$('#btn-export-pdf-trx').onclick = () => {
  const paket = susunPaketEksporTransaksi();
  if (!paket) return;
  eksporKePdf(paket);
  toast('File PDF berhasil diunduh.');
};

$('#btn-export-excel-trx').onclick = () => {
  const paket = susunPaketEksporTransaksi();
  if (!paket) return;
  eksporKeExcel(paket);
  toast('File Excel berhasil diunduh.');
};

siap.then(() => {
  isiFilterKategori();
  tampilkan();
  if (new URLSearchParams(location.search).get('tambah') === '1') {
    const jenisAwal = new URLSearchParams(location.search).get('jenis') === 'Pengeluaran' ? 'Pengeluaran' : 'Pemasukan';
    tambahTransaksi(jenisAwal);
  }
});


/* ---------- 4. Tambah, ubah, hapus ---------- */

function tambahTransaksi(jenisAwal = 'Pemasukan') {
  formTransaksi.reset();
  formTransaksi.idTransaksi.value = '';
  formTransaksi.tanggal.value = hariIni;
  formTransaksi.jam.value = jamSekarang();
  formTransaksi.keterangan.classList.remove('is-invalid');
  $('#judul-modal').textContent = 'Catat Transaksi Baru';
  setJenisModal(jenisAwal);
  bukaModal('modal-transaksi');
}

function editTransaksi(id) {
  const t = daftarTransaksi.find(x => x.id === id);
  if (!t) return;
  const kategori = cariKategori(t.kategoriId);

  formTransaksi.reset();
  formTransaksi.idTransaksi.value = t.id;
  formTransaksi.tanggal.value = t.tanggal;
  formTransaksi.jam.value = t.jam || jamSekarang();
  formTransaksi.keterangan.classList.remove('is-invalid');
  isiInputNominal(formTransaksi.nominal, t.nominal);
  formTransaksi.keterangan.value = t.keterangan;
  $('#judul-modal').textContent = 'Ubah Transaksi';
  setJenisModal(kategori?.jenis || 'Pemasukan', t.kategoriId);
  bukaModal('modal-transaksi');
}

async function hapusTransaksi(id) {
  const t = daftarTransaksi.find(x => x.id === id);
  const jenis = cariKategori(t?.kategoriId)?.jenis;
  if (t && jenis === 'Pemasukan') {
    const { saldo } = hitungSaldo();
    const cek = cekSaldoAman(saldo, saldo - t.nominal);
    if (!cek.aman) {
      return toast(
        `Catatan pemasukan ini belum bisa dihapus karena uangnya sudah terpakai (kurang ${rupiah(cek.kekurangan)}). Hapus atau kurangi pengeluaran terlebih dahulu ya.`,
        true
      );
    }
  }

  if (!(await konfirmasiHapus('Catatan yang dihapus tidak bisa dikembalikan.', 'Hapus Catatan Ini?'))) return;

  const berhasil = await coba(async () => {
    await api('transaksi.php', { method: 'DELETE', query: { id } });
    await muatData();
  });

  if (berhasil) {
    tampilkan();
    toast('Catatan berhasil dihapus.');
  }
}

formTransaksi.onsubmit = async ev => {
  ev.preventDefault();
  const f = formTransaksi;
  const tombol = $('#btn-simpan-transaksi');

  const data = {
    tanggal: f.tanggal.value,
    jam: f.jam.value,
    kategoriId: Number(f.kategori.value),
    nominal: angkaNominal(f.nominal.value),
    keterangan: f.keterangan.value.trim(),
  };

  if (!data.tanggal) return toast('Tanggal transaksi wajib diisi.', true);
  if (!/^\d{2}:\d{2}/.test(data.jam)) return toast('Jam transaksi wajib diisi.', true);
  if (!data.kategoriId) return toast('Pilih atau buat kategori dulu ya.', true);
  if (!Number.isInteger(data.nominal) || data.nominal < 1) {
    return toast('Masukkan jumlah uang yang benar (minimal Rp 1).', true);
  }
  if (!data.keterangan) {
    f.keterangan.classList.add('is-invalid');
    f.keterangan.focus();
    return toast('Catatan transaksi wajib diisi.', true);
  }

  const info = hitungProyeksiTransaksi();
  if (!info.aman) {
    perbaruiInfoSaldoTransaksi();
    return toast(
      `Uang siap pakai tidak cukup (tersedia ${rupiah(info.tersedia)}, kurang ${rupiah(info.kekurangan)}).`,
      true
    );
  }

  const id = Number(f.idTransaksi.value);
  setTombolLoading(tombol, true, 'Menyimpan...');

  const berhasil = await coba(async () => {
    await api('transaksi.php', { method: id ? 'PUT' : 'POST', body: id ? { id, ...data } : data });
    await muatData();
  });

  setTombolLoading(tombol, false);

  if (berhasil) {
    tutupModal('modal-transaksi');
    tampilkan();
    toast('Catatan berhasil disimpan.');
  }
};
