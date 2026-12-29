/* laporan.js : halaman laporan keuangan ringkas, jelas, & unduh PDF/Excel */

const JENIS_VALID = ['Ringkasan', 'Pemasukan', 'Pengeluaran'];
let jenisAktif = new URLSearchParams(location.search).get('jenis');
if (!JENIS_VALID.includes(jenisAktif)) jenisAktif = 'Ringkasan';

const form = $('#form-laporan');
const pilihPeriode = $('#pilih-periode');
const barisKustom = $('#baris-tanggal-kustom');
const btnReset = $('#btn-reset-laporan');
const tombolTab = document.querySelectorAll('#tab-jenis button');

let chartDonat = null;
let modeDonatSemua = 'Pengeluaran';

const PALET_DONAT = ['#2563eb', '#7c3aed', '#0ea5e9', '#f97316', '#64748b', '#d946ef', '#4338ca'];


/* ---------- 1. Fungsi bantu tampilan ---------- */

function dalamRentang(tanggal, dari, sampai) {
  return (!dari || tanggal >= dari) && (!sampai || tanggal <= sampai);
}

function formatSisa(angka) {
  const bulat = Math.round(Number(angka) || 0);
  if (bulat > 0) return '+ ' + rupiah(bulat);
  if (bulat < 0) return '- ' + rupiah(Math.abs(bulat));
  return rupiah(0);
}

function uraiPilihan(nilaiMentah) {
  const v = String(nilaiMentah || '').trim();
  if (!v) return { tipe: '', id: 0 };
  if (v.startsWith('kat:')) return { tipe: 'kategori', id: Number(v.slice(4)) || 0 };
  const n = Number(v);
  if (!n) return { tipe: '', id: 0 };
  return { tipe: 'kategori', id: n };
}

function hancurkanChart() {
  if (chartDonat) {
    chartDonat.destroy();
    chartDonat = null;
  }
}

function kartuRingkas({ label, nilai, info = '', ikon, tileKelas = 'icon-tile-emerald', kelasWarna = '', kartuSaldo = false, kolomKelas = 'col-md-4' }) {
  return `
    <div class="${kolomKelas}">
      <div class="card card-interactive h-100 ${kartuSaldo ? 'card-saldo' : ''}">
        <div class="card-body p-4 d-flex justify-content-between align-items-center gap-3">
          <div class="min-w-0">
            <small class="text-body-secondary d-block mb-1">${label}</small>
            <h3 class="fw-bold mb-1 tabular-nums text-truncate ${kelasWarna}">${nilai}</h3>
            ${info}
          </div>
          <span class="icon-tile ${tileKelas}"><i class="bi ${ikon}"></i></span>
        </div>
      </div>
    </div>`;
}

function kotakTabel({ judul, labelJumlah, kepala, baris, kaki = '', kolom, pesanKosong = 'Belum ada catatan pada waktu ini.' }) {
  return `
    <div class="card">
      <div class="card-body p-3 p-md-4">
        <div class="d-flex justify-content-between align-items-center gap-2 mb-3">
          <h6 class="fw-bold mb-0">${judul}</h6>
          <span class="badge rounded-pill bg-secondary bg-opacity-10 text-body-secondary fw-medium px-3 py-1">${labelJumlah}</span>
        </div>
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead><tr class="small text-body-secondary text-uppercase">${kepala}</tr></thead>
            <tbody>${baris || `
              <tr>
                <td colspan="${kolom}" class="text-center py-5 text-body-secondary">
                  <i class="bi bi-inbox fs-2 opacity-50 d-block mb-2"></i>
                  ${pesanKosong}
                </td>
              </tr>`}</tbody>
            ${baris && kaki ? `<tfoot class="table-footer-sakuin">${kaki}</tfoot>` : ''}
          </table>
        </div>
      </div>
    </div>`;
}


/* ---------- 2. Pilihan filter kategori ---------- */

function isiPilihan() {
  const dipilih = form.pilihan.value;

  if (jenisAktif === 'Ringkasan') {
    const katMasuk = daftarKategori.filter(k => k.jenis === 'Pemasukan');
    const katKeluar = daftarKategori.filter(k => k.jenis === 'Pengeluaran');
    let html = '<option value="">Semua Kategori</option>';
    if (katMasuk.length) {
      html += '<optgroup label="Pemasukan">' +
        katMasuk.map(k => `<option value="kat:${k.id}">${amankan(k.nama)}</option>`).join('') +
        '</optgroup>';
    }
    if (katKeluar.length) {
      html += '<optgroup label="Pengeluaran">' +
        katKeluar.map(k => `<option value="kat:${k.id}">${amankan(k.nama)}</option>`).join('') +
        '</optgroup>';
    }
    $('#pilihan').innerHTML = html;
  } else {
    $('#pilihan').innerHTML = '<option value="">Semua Kategori</option>' +
      daftarKategori.filter(k => k.jenis === jenisAktif)
        .map(k => `<option value="kat:${k.id}">${amankan(k.nama)}</option>`).join('');
  }

  form.pilihan.value = [...$('#pilihan').options].some(o => o.value === dipilih) ? dipilih : '';
}

function rekapKategoriData(daftar) {
  const peta = new Map();
  daftar.forEach(t => {
    const kat = cariKategori(t.kategoriId);
    const item = peta.get(t.kategoriId) || { filterVal: `kat:${t.kategoriId}`, nama: kat?.nama || 'Lainnya', nominal: 0, jumlah: 0 };
    item.nominal += t.nominal;
    item.jumlah += 1;
    peta.set(t.kategoriId, item);
  });
  return [...peta.values()].sort((a, b) => b.nominal - a.nominal);
}


/* ---------- 3. Grafik Donat + Daftar Rincian Interaktif ---------- */

function seksiVisualKategori(rekap, total, judul, saklarHtml = '') {
  if (!rekap.length || total <= 0) return '';

  const itemHtml = rekap.map((it, idx) => {
    const warna = PALET_DONAT[idx % PALET_DONAT.length];
    const persenBar = Math.min(100, (it.nominal / total) * 100);
    return `
      <div class="kat-donat-item row-interactive px-2 py-2 rounded-3" data-kat-idx="${idx}" data-filter-val="${amankan(it.filterVal)}" style="cursor: pointer;" title="Klik untuk filter ${amankan(it.nama)}">
        <div class="d-flex justify-content-between align-items-center gap-2 mb-1 small">
          <div class="d-flex align-items-center gap-2 min-w-0">
            <span class="dot-kategori" style="background: ${warna};"></span>
            <span class="fw-semibold text-truncate">${amankan(it.nama)}</span>
            <span class="text-body-secondary">(${it.jumlah}x)</span>
          </div>
          <div class="tabular-nums text-nowrap">
            <span class="fw-bold">${rupiah(it.nominal)}</span>
            <span class="text-body-secondary ms-1">${formatPersen(it.nominal, total, 100)}</span>
          </div>
        </div>
        <div class="progress" style="height: 5px;">
          <div class="progress-bar" style="width: ${persenBar}%; background-color: ${warna};"></div>
        </div>
      </div>`;
  }).join('');

  return `
    <div class="card mb-4">
      <div class="card-body p-3 p-md-4">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <h6 class="fw-bold mb-0">${judul}</h6>
          ${saklarHtml}
        </div>
        <div class="row align-items-center g-4">
          <div class="col-md-5">
            <div style="position: relative; height: 205px;">
              <canvas id="grafik-donat"></canvas>
            </div>
          </div>
          <div class="col-md-7 d-flex flex-column gap-2">
            ${itemHtml}
          </div>
        </div>
      </div>
    </div>`;
}

function gambarDonat(rekap) {
  hancurkanChart();
  const canvas = $('#grafik-donat');
  if (!canvas || !rekap.length || !window.Chart) return;

  const gelap = document.documentElement.getAttribute('data-bs-theme') === 'dark';
  const total = rekap.reduce((n, r) => n + r.nominal, 0);

  chartDonat = new Chart(canvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: rekap.map(r => r.nama),
      datasets: [{
        data: rekap.map(r => r.nominal),
        backgroundColor: rekap.map((_, i) => PALET_DONAT[i % PALET_DONAT.length]),
        borderColor: gelap ? '#12221b' : '#ffffff',
        borderWidth: 2.5,
        hoverOffset: 8,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      onClick: (_, elements) => {
        if (!elements.length) return;
        const item = rekap[elements[0].index];
        if (item && item.filterVal) {
          form.pilihan.value = item.filterVal;
          tampilkan();
        }
      },
      onHover: (ev, elements) => {
        if (ev?.native?.target) {
          ev.native.target.style.cursor = elements.length ? 'pointer' : 'default';
        }
        document.querySelectorAll('.kat-donat-item').forEach((el, idx) => {
          el.classList.toggle('kat-donat-aktif', elements.length > 0 && elements[0].index === idx);
        });
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: gelap ? 'rgba(15, 31, 25, 0.94)' : 'rgba(255, 255, 255, 0.96)',
          titleColor: gelap ? '#f0cf7c' : '#0e6b4d',
          bodyColor: gelap ? '#e6efe9' : '#212529',
          borderColor: gelap ? 'rgba(255,255,255,0.12)' : 'rgba(14,107,77,0.15)',
          borderWidth: 1,
          padding: 10,
          cornerRadius: 10,
          callbacks: {
            label: c => ` ${rupiah(c.parsed)} (${formatPersen(c.parsed, total, 100)})`,
          },
        },
      },
    },
  });
}

function pasangInteraksiDonat() {
  document.querySelectorAll('.kat-donat-item').forEach(el => {
    const idx = Number(el.dataset.katIdx);
    const filterVal = el.dataset.filterVal;

    el.addEventListener('mouseenter', () => {
      if (!chartDonat) return;
      chartDonat.setActiveElements([{ datasetIndex: 0, index: idx }]);
      chartDonat.update();
    });

    el.addEventListener('mouseleave', () => {
      if (!chartDonat) return;
      chartDonat.setActiveElements([]);
      chartDonat.update();
    });

    el.addEventListener('click', () => {
      if (!filterVal) return;
      form.pilihan.value = filterVal;
      tampilkan();
    });
  });

  document.querySelectorAll('#saklar-donat button').forEach(btn => {
    btn.onclick = () => {
      modeDonatSemua = btn.dataset.donat;
      tampilkan();
    };
  });
}


/* ---------- 4A. Tab "Semua" (Pemasukan & Pengeluaran) ---------- */

function laporanSemua(dari, sampai) {
  const trxPeriode = daftarTransaksi
    .filter(t => dalamRentang(t.tanggal, dari, sampai))
    .sort(urutTerbaru);

  const daftarMasuk = transaksiJenis('Pemasukan', trxPeriode);
  const daftarKeluar = transaksiJenis('Pengeluaran', trxPeriode);
  const masuk = totalNominal(daftarMasuk);
  const keluar = totalNominal(daftarKeluar);
  const sisa = masuk - keluar;

  const subSisa = sisa > 0
    ? '<span class="badge rounded-pill bg-success bg-opacity-10 text-success">Masih sisa</span>'
    : sisa < 0
      ? '<span class="badge rounded-pill bg-danger bg-opacity-10 text-danger">Defisit</span>'
      : '<span class="badge rounded-pill bg-secondary bg-opacity-10 text-body-secondary">Impas</span>';

  const kpiHtml = `
    <div class="row g-3 g-lg-4 mb-4">
      ${kartuRingkas({
        label: 'Total Pemasukan',
        nilai: rupiah(masuk),
        info: `<small class="text-body-secondary">${daftarMasuk.length} catatan</small>`,
        ikon: 'bi-arrow-down-left-circle',
        tileKelas: 'icon-tile-emerald',
        kelasWarna: 'text-success',
      })}
      ${kartuRingkas({
        label: 'Total Pengeluaran',
        nilai: rupiah(keluar),
        info: `<small class="text-body-secondary">${daftarKeluar.length} catatan</small>`,
        ikon: 'bi-arrow-up-right-circle',
        tileKelas: 'icon-tile-danger',
        kelasWarna: 'text-danger',
      })}
      ${kartuRingkas({
        label: 'Sisa Uang',
        nilai: formatSisa(sisa),
        info: subSisa,
        ikon: sisa >= 0 ? 'bi-wallet2' : 'bi-exclamation-circle',
        tileKelas: sisa >= 0 ? 'icon-tile-gold' : 'icon-tile-danger',
        kelasWarna: sisa > 0 ? 'text-success' : sisa < 0 ? 'text-danger' : '',
        kartuSaldo: sisa >= 0,
      })}
    </div>`;

  const opsiTersedia = [];
  if (daftarKeluar.length) opsiTersedia.push(['Pengeluaran', 'Pengeluaran']);
  if (daftarMasuk.length) opsiTersedia.push(['Pemasukan', 'Pemasukan']);

  if (opsiTersedia.length && !opsiTersedia.some(([kode]) => kode === modeDonatSemua)) {
    modeDonatSemua = opsiTersedia[0][0];
  }

  let rekapUntukDonat = [];
  let totalDonat = 0;
  let judulVisual = '';

  if (modeDonatSemua === 'Pemasukan') {
    rekapUntukDonat = rekapKategoriData(daftarMasuk);
    totalDonat = masuk;
    judulVisual = 'Sumber Pemasukan';
  } else {
    rekapUntukDonat = rekapKategoriData(daftarKeluar);
    totalDonat = keluar;
    judulVisual = 'Rincian Pengeluaran';
  }

  const saklar = opsiTersedia.length > 1 ? `
    <div class="nav nav-pills-sakuin small" id="saklar-donat">
      ${opsiTersedia.map(([kode, label]) => `
        <button type="button" class="nav-link py-1 px-3 small ${modeDonatSemua === kode ? 'active' : ''}" data-donat="${kode}">${label}</button>
      `).join('')}
    </div>` : '';

  const visualHtml = seksiVisualKategori(rekapUntukDonat, totalDonat, judulVisual, saklar);

  const baris = trxPeriode.map(t => {
    const kat = cariKategori(t.kategoriId);
    const isMasuk = kat?.jenis === 'Pemasukan';
    const tile = isMasuk ? 'icon-tile-emerald' : 'icon-tile-danger';
    const ikon = isMasuk ? 'bi-arrow-down-left' : 'bi-arrow-up-right';
    const waktu = t.jam ? `${formatTanggal(t.tanggal)} · ${formatJam(t.jam)}` : formatTanggal(t.tanggal);
    const nilaiHtml = isMasuk
      ? `<td class="text-end fw-bold tabular-nums text-nowrap text-success">+ ${rupiah(t.nominal)}</td>`
      : `<td class="text-end fw-bold tabular-nums text-nowrap text-danger">- ${rupiah(t.nominal)}</td>`;

    return `
      <tr>
        <td class="text-nowrap text-body-secondary tabular-nums">${waktu}</td>
        <td>
          <div class="d-flex align-items-center gap-2">
            <span class="icon-tile ${tile}" style="width: 30px; height: 30px; font-size: 0.85rem; border-radius: 0.6rem;">
              <i class="bi ${ikon}"></i>
            </span>
            <span class="fw-semibold">${amankan(kat?.nama || '-')}</span>
          </div>
        </td>
        <td class="text-body-secondary">${t.keterangan ? amankan(t.keterangan) : '-'}</td>
        ${nilaiHtml}
      </tr>`;
  }).join('');

  const warnaSisa = sisa > 0 ? 'text-success' : sisa < 0 ? 'text-danger' : '';
  const kaki = `
    <tr>
      <td colspan="3" class="fw-bold">Sisa Uang</td>
      <td class="text-end fw-bold tabular-nums text-nowrap ${warnaSisa}">${formatSisa(sisa)}</td>
    </tr>`;

  $('#hasil').innerHTML =
    kpiHtml +
    visualHtml +
    kotakTabel({
      judul: 'Daftar Catatan',
      labelJumlah: `${trxPeriode.length} catatan`,
      kepala: '<th>Waktu</th><th>Kategori</th><th>Catatan</th><th class="text-end">Jumlah</th>',
      baris,
      kaki,
      kolom: 4,
    });

  gambarDonat(rekapUntukDonat);
  pasangInteraksiDonat();
}


/* ---------- 4B. Tab Pemasukan / Pengeluaran (atau 1 Kategori) ---------- */

function laporanSatuJenis(dari, sampai, jenisFokus, kategoriId = 0) {
  const { saldo } = hitungSaldo();
  const masuk = jenisFokus === 'Pemasukan';
  const katTerpilih = kategoriId ? cariKategori(kategoriId) : null;

  const dataTabel = transaksiJenis(jenisFokus, daftarTransaksi)
    .filter(t => dalamRentang(t.tanggal, dari, sampai) && (!kategoriId || t.kategoriId === kategoriId))
    .sort(urutTerbaru);

  const total = totalNominal(dataTabel);
  const judulTotal = katTerpilih ? katTerpilih.nama : `Total ${jenisFokus}`;

  const kpiHtml = `
    <div class="row g-3 g-lg-4 mb-4">
      ${kartuRingkas({
        label: judulTotal,
        nilai: rupiah(total),
        info: `<small class="text-body-secondary">${dataTabel.length} catatan</small>`,
        ikon: masuk ? 'bi-arrow-down-left-circle' : 'bi-arrow-up-right-circle',
        tileKelas: masuk ? 'icon-tile-emerald' : 'icon-tile-danger',
        kelasWarna: masuk ? 'text-success' : 'text-danger',
        kolomKelas: 'col-md-6',
      })}
      ${kartuRingkas({
        label: 'Sisa Uang',
        nilai: rupiah(saldo),
        info: '<small class="text-body-secondary">Saldo saat ini</small>',
        ikon: 'bi-wallet2',
        tileKelas: 'icon-tile-emerald',
        kartuSaldo: true,
        kolomKelas: 'col-md-6',
      })}
    </div>`;

  const rekapUntukDonat = !kategoriId ? rekapKategoriData(dataTabel) : [];
  const judulVisual = masuk ? 'Sumber Pemasukan' : 'Rincian Pengeluaran';
  const visualHtml = !kategoriId ? seksiVisualKategori(rekapUntukDonat, total, judulVisual) : '';

  const baris = dataTabel.map(t => {
    const kat = cariKategori(t.kategoriId);
    const waktu = t.jam ? `${formatTanggal(t.tanggal)} · ${formatJam(t.jam)}` : formatTanggal(t.tanggal);
    return `
      <tr>
        <td class="text-nowrap text-body-secondary tabular-nums">${waktu}</td>
        <td>
          <div class="d-flex align-items-center gap-2">
            <span class="icon-tile ${masuk ? 'icon-tile-emerald' : 'icon-tile-danger'}" style="width: 30px; height: 30px; font-size: 0.85rem; border-radius: 0.6rem;">
              <i class="bi ${masuk ? 'bi-arrow-down-left' : 'bi-arrow-up-right'}"></i>
            </span>
            <span class="fw-semibold">${amankan(kat?.nama || '-')}</span>
          </div>
        </td>
        <td class="text-body-secondary">${t.keterangan ? amankan(t.keterangan) : '-'}</td>
        <td class="text-end fw-bold tabular-nums text-nowrap ${masuk ? 'text-success' : 'text-danger'}">
          ${masuk ? '+' : '-'} ${rupiah(t.nominal)}
        </td>
      </tr>`;
  }).join('');

  const kaki = `
    <tr>
      <td colspan="3" class="fw-bold">${amankan(judulTotal)}</td>
      <td class="text-end fw-bold tabular-nums text-nowrap ${masuk ? 'text-success' : 'text-danger'}">${rupiah(total)}</td>
    </tr>`;

  $('#hasil').innerHTML =
    kpiHtml +
    visualHtml +
    kotakTabel({
      judul: katTerpilih ? `Daftar ${amankan(katTerpilih.nama)}` : `Daftar ${jenisFokus}`,
      labelJumlah: `${dataTabel.length} catatan`,
      kepala: '<th>Waktu</th><th>Kategori</th><th>Catatan</th><th class="text-end">Jumlah</th>',
      baris,
      kaki,
      kolom: 4,
    });

  gambarDonat(rekapUntukDonat);
  pasangInteraksiDonat();
}


/* ---------- 5. Paket data Unduh PDF & Unduh Excel ---------- */

function susunPaketEksporLaporan() {
  const dari = form.dari.value;
  const sampai = form.sampai.value;
  const filterPilihan = uraiPilihan(form.pilihan.value);
  const infoPeriode = labelPeriode(dari, sampai);
  const { saldo } = hitungSaldo();
  const stamp = hariIni;
  const kategoriId = filterPilihan.tipe === 'kategori' ? filterPilihan.id : 0;

  if (jenisAktif === 'Ringkasan' && !kategoriId) {
    const trxPeriode = daftarTransaksi
      .filter(t => dalamRentang(t.tanggal, dari, sampai))
      .sort(urutTerlama);

    if (trxPeriode.length === 0) {
      toast('Belum ada catatan pada waktu ini untuk diunduh.', true);
      return null;
    }

    const masukPeriode = totalNominal(transaksiJenis('Pemasukan', trxPeriode));
    const keluarPeriode = totalNominal(transaksiJenis('Pengeluaran', trxPeriode));
    const sisaPeriode = masukPeriode - keluarPeriode;

    const petaKat = new Map();
    trxPeriode.forEach(t => {
      const kat = cariKategori(t.kategoriId);
      const jenis = kat?.jenis || '-';
      const kunci = `${jenis}_${kat?.nama || '-'}`;
      const item = petaKat.get(kunci) || { jenis, nama: kat?.nama || '-', jumlah: 0, total: 0 };
      item.jumlah += 1;
      item.total += t.nominal;
      petaKat.set(kunci, item);
    });
    const rekapKat = [...petaKat.values()].sort((a, b) => a.jenis.localeCompare(b.jenis) || b.total - a.total);

    const daftarTabel = [];
    if (rekapKat.length > 0) {
      daftarTabel.push({
        namaSheet: 'Per Kategori',
        judul: 'Ringkasan per Kategori',
        kolom: [
          { judul: 'No', lebar: 6, rata: 'tengah' },
          { judul: 'Jenis', lebar: 15, rata: 'tengah' },
          { judul: 'Kategori', lebar: 26, rata: 'kiri' },
          { judul: 'Jumlah', lebar: 14, rata: 'tengah' },
          { judul: 'Total Uang', lebar: 20, rata: 'kanan', format: 'rupiah' },
        ],
        baris: rekapKat.map((r, i) => [i + 1, r.jenis, r.nama, `${r.jumlah}x`, r.total]),
      });
    }

    if (trxPeriode.length > 0) {
      daftarTabel.push({
        namaSheet: 'Transaksi',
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
        baris: trxPeriode.map((t, i) => {
          const kat = cariKategori(t.kategoriId);
          const isMasuk = kat?.jenis === 'Pemasukan';
          return [i + 1, formatTanggal(t.tanggal), formatJam(t.jam), kat?.jenis || '-', kat?.nama || '-', t.keterangan || '-', isMasuk ? t.nominal : -t.nominal];
        }),
        total: ['SISA UANG', '', '', '', `${trxPeriode.length} catatan`, '', sisaPeriode],
      });
    }

    return {
      judul: 'Laporan Keuangan',
      namaFile: `Laporan_Keuangan_Sakuin_${stamp}`,
      periode: infoPeriode,
      filterLabel: 'Semua Kategori',
      ringkasan: [
        { label: 'Total Pemasukan', nilai: masukPeriode, format: 'rupiah', warna: 'hijau' },
        { label: 'Total Pengeluaran', nilai: keluarPeriode, format: 'rupiah', warna: 'merah' },
        { label: 'Sisa Uang', nilai: sisaPeriode, format: 'rupiah_selisih', warna: sisaPeriode >= 0 ? 'hijau' : 'merah' },
      ],
      tabel: daftarTabel,
    };
  }

  const jenisFokus = kategoriId ? (cariKategori(kategoriId)?.jenis || 'Pengeluaran') : jenisAktif;
  const dataTabel = transaksiJenis(jenisFokus, daftarTransaksi)
    .filter(t => dalamRentang(t.tanggal, dari, sampai) && (!kategoriId || t.kategoriId === kategoriId))
    .sort(urutTerlama);

  if (dataTabel.length === 0) {
    toast('Belum ada catatan pada filter ini untuk diunduh.', true);
    return null;
  }

  const totalJenis = totalNominal(dataTabel);
  const namaKat = kategoriId ? (cariKategori(kategoriId)?.nama || 'Kategori') : 'Semua Kategori';
  const daftarTabel = [];

  if (!kategoriId) {
    const rekapKat = rekapKategoriData(dataTabel);
    if (rekapKat.length > 0) {
      daftarTabel.push({
        namaSheet: 'Per Kategori',
        judul: `Ringkasan ${jenisFokus} per Kategori`,
        kolom: [
          { judul: 'No', lebar: 6, rata: 'tengah' },
          { judul: 'Kategori', lebar: 32, rata: 'kiri' },
          { judul: 'Jumlah', lebar: 18, rata: 'tengah' },
          { judul: 'Total Uang', lebar: 22, rata: 'kanan', format: 'rupiah', warna: jenisFokus === 'Pemasukan' ? 'hijau' : 'merah' },
        ],
        baris: rekapKat.map((r, i) => [i + 1, r.nama, `${r.jumlah}x`, r.nominal]),
      });
    }
  }

  daftarTabel.push({
    namaSheet: jenisFokus,
    judul: `Daftar ${jenisFokus} (${infoPeriode})`,
    kolom: [
      { judul: 'No', lebar: 5, rata: 'tengah' },
      { judul: 'Tanggal', lebar: 13, rata: 'tengah' },
      { judul: 'Jam', lebar: 8, rata: 'tengah' },
      { judul: 'Kategori', lebar: 19, rata: 'kiri' },
      { judul: 'Catatan', lebar: 31, rata: 'kiri' },
      { judul: 'Jumlah', lebar: 20, rata: 'kanan', format: 'rupiah', warna: jenisFokus === 'Pemasukan' ? 'hijau' : 'merah' },
    ],
    baris: dataTabel.map((t, i) => [
      i + 1,
      formatTanggal(t.tanggal),
      formatJam(t.jam),
      cariKategori(t.kategoriId)?.nama || '-',
      t.keterangan || '-',
      t.nominal,
    ]),
    total: [`TOTAL ${jenisFokus.toUpperCase()}`, '', '', `${dataTabel.length} catatan`, '', totalJenis],
  });

  return {
    judul: `Laporan ${jenisFokus}`,
    namaFile: `Laporan_${jenisFokus}_Sakuin_${stamp}`,
    periode: infoPeriode,
    filterLabel: namaKat,
    ringkasan: [
      { label: kategoriId ? `Total ${namaKat}` : `Total ${jenisFokus}`, nilai: totalJenis, format: 'rupiah', warna: jenisFokus === 'Pemasukan' ? 'hijau' : 'merah' },
      { label: 'Sisa Uang', nilai: saldo, format: 'rupiah', warna: 'netral' },
    ],
    tabel: daftarTabel,
  };
}


/* ---------- 6. Kontrol Interaktif ---------- */

function tampilkan() {
  sinkronRentangTanggal(form.dari, form.sampai);
  tombolTab.forEach(t => t.classList.toggle('active', t.dataset.jenis === jenisAktif));
  isiPilihan();

  const adaFilter = pilihPeriode.value !== 'semua' || form.pilihan.value !== '';
  btnReset.hidden = !adaFilter;

  const dari = form.dari.value;
  const sampai = form.sampai.value;
  const pil = uraiPilihan(form.pilihan.value);

  if (jenisAktif === 'Ringkasan') {
    if (pil.tipe === 'kategori' && pil.id) {
      const jenisKat = cariKategori(pil.id)?.jenis || 'Pengeluaran';
      laporanSatuJenis(dari, sampai, jenisKat, pil.id);
    } else {
      laporanSemua(dari, sampai);
    }
  } else {
    laporanSatuJenis(dari, sampai, jenisAktif, pil.id);
  }
}

tombolTab.forEach(tombol => {
  tombol.onclick = () => {
    jenisAktif = tombol.dataset.jenis;
    form.pilihan.value = '';
    tampilkan();
  };
});

pilihPeriode.onchange = () => {
  const mode = pilihPeriode.value;
  if (mode === 'kustom') {
    barisKustom.hidden = false;
    if (!form.dari.value && !form.sampai.value) {
      form.dari.value = awalBulanIni;
      form.sampai.value = hariIni;
    }
  } else {
    barisKustom.hidden = true;
    const p = rentangPreset(mode);
    form.dari.value = p.dari;
    form.sampai.value = p.sampai;
  }
  tampilkan();
};

['dari', 'sampai', 'pilihan'].forEach(nama => {
  form[nama].addEventListener('change', tampilkan);
});

form.onsubmit = ev => {
  ev.preventDefault();
  tampilkan();
};

btnReset.onclick = () => {
  form.reset();
  pilihPeriode.value = 'semua';
  barisKustom.hidden = true;
  tampilkan();
};

window.addEventListener('sakuin:tema', () => {
  if ($('#grafik-donat')) tampilkan();
});

$('#btn-export-pdf').onclick = () => {
  const paket = susunPaketEksporLaporan();
  if (!paket) return;
  eksporKePdf(paket);
  toast('File PDF berhasil diunduh.');
};

$('#btn-export-excel').onclick = () => {
  const paket = susunPaketEksporLaporan();
  if (!paket) return;
  eksporKeExcel(paket);
  toast('File Excel berhasil diunduh.');
};

siap.then(tampilkan);
