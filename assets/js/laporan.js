/* laporan.js : halaman laporan keuangan dengan bahasa sehari-hari yang mudah dipahami & unduh PDF/Excel */

const JENIS_VALID = ['Ringkasan', 'Pemasukan', 'Pengeluaran', 'Tabungan'];
let jenisAktif = new URLSearchParams(location.search).get('jenis');
if (!JENIS_VALID.includes(jenisAktif)) jenisAktif = 'Ringkasan';

const form = $('#form-laporan');
const pilihPeriode = $('#pilih-periode');
const barisKustom = $('#baris-tanggal-kustom');
const btnReset = $('#btn-reset-laporan');
const tombolTab = document.querySelectorAll('#tab-jenis button');

let chartDonat = null;
let modeDonatSemua = 'Pengeluaran';

const PALET_DONAT = ['#0e6b4d', '#c9993a', '#dc3545', '#2563eb', '#7c3aed', '#ea580c', '#0891b2'];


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

function labelRamahJenis(jenis) {
  return jenis;
}

function hancurkanChart() {
  if (chartDonat) {
    chartDonat.destroy();
    chartDonat = null;
  }
}

function kartuRingkas({ label, nilai, info = '', ikon, tileKelas = 'icon-tile-emerald', kelasWarna = '', kartuSaldo = false }) {
  return `
    <div class="col-md-4">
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

function kotakTabel({ judul, labelJumlah, kepala, baris, kaki = '', kolom, pesanKosong = 'Belum ada catatan pada waktu yang dipilih.' }) {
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


/* ---------- 2. Pilihan filter kategori / target ---------- */

function isiPilihan() {
  const dipilih = form.pilihan.value;

  if (jenisAktif === 'Tabungan') {
    $('#pilihan').innerHTML = '<option value="">Semua Target</option>' +
      daftarTarget.map(t => `<option value="${t.id}">${amankan(t.nama)}</option>`).join('');
  } else if (jenisAktif === 'Ringkasan') {
    const katMasuk = daftarKategori.filter(k => k.jenis === 'Pemasukan');
    const katKeluar = daftarKategori.filter(k => k.jenis === 'Pengeluaran');
    let html = '<option value="">Semua Kategori</option>';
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
    $('#pilihan').innerHTML = html;
  } else {
    $('#pilihan').innerHTML = '<option value="">Semua Kategori</option>' +
      daftarKategori.filter(k => k.jenis === jenisAktif)
        .map(k => `<option value="${k.id}">${amankan(k.nama)}</option>`).join('');
  }

  form.pilihan.value = [...$('#pilihan').options].some(o => o.value === dipilih) ? dipilih : '';
}

function rekapKategoriData(daftar) {
  const peta = new Map();
  daftar.forEach(t => {
    const kat = cariKategori(t.kategoriId);
    const kunci = t.kategoriId;
    const item = peta.get(kunci) || { id: t.kategoriId, nama: kat?.nama || 'Lainnya', nominal: 0, jumlah: 0 };
    item.nominal += t.nominal;
    item.jumlah += 1;
    peta.set(kunci, item);
  });
  return [...peta.values()].sort((a, b) => b.nominal - a.nominal);
}


/* ---------- 3. Grafik Donat + Daftar Kategori Interaktif ---------- */

function seksiVisualKategori(rekap, total, judul, saklarHtml = '') {
  if (!rekap.length || total <= 0) return '';

  const itemHtml = rekap.map((it, idx) => {
    const warna = PALET_DONAT[idx % PALET_DONAT.length];
    const persenBar = Math.min(100, (it.nominal / total) * 100);
    return `
      <div class="kat-donat-item row-interactive px-2 py-2 rounded-3" data-kat-idx="${idx}" data-kat-id="${it.id}" style="cursor: pointer;" title="Klik untuk memfilter kategori ${amankan(it.nama)}">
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
        const kat = rekap[elements[0].index];
        if (kat && kat.id) {
          form.pilihan.value = String(kat.id);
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


/* ---------- 4. Tampilan Catatan Keuangan (Semua / Pemasukan / Pengeluaran) ---------- */

function laporanTransaksi(dari, sampai, kategoriId) {
  const dalamPeriode = daftarTransaksi
    .filter(t => dalamRentang(t.tanggal, dari, sampai) && (!kategoriId || t.kategoriId === kategoriId))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id);

  const daftarMasuk = transaksiJenis('Pemasukan', dalamPeriode);
  const daftarKeluar = transaksiJenis('Pengeluaran', dalamPeriode);
  const masuk = totalNominal(daftarMasuk);
  const keluar = totalNominal(daftarKeluar);
  const sisa = masuk - keluar;

  const badgeSisa = sisa > 0
    ? '<span class="badge rounded-pill bg-success bg-opacity-10 text-success">Masih sisa</span>'
    : sisa < 0
      ? '<span class="badge rounded-pill bg-danger bg-opacity-10 text-danger">Pengeluaran lebih besar</span>'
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
        info: badgeSisa,
        ikon: sisa >= 0 ? 'bi-wallet2' : 'bi-exclamation-circle',
        tileKelas: sisa >= 0 ? 'icon-tile-gold' : 'icon-tile-danger',
        kelasWarna: sisa > 0 ? 'text-success' : sisa < 0 ? 'text-danger' : '',
        kartuSaldo: sisa >= 0,
      })}
    </div>`;

  const dataTabel = jenisAktif === 'Ringkasan'
    ? dalamPeriode
    : (jenisAktif === 'Pemasukan' ? daftarMasuk : daftarKeluar);

  let visualHtml = '';
  let rekapUntukDonat = [];

  if (!kategoriId) {
    if (jenisAktif === 'Ringkasan') {
      if (modeDonatSemua === 'Pengeluaran' && !daftarKeluar.length && daftarMasuk.length) {
        modeDonatSemua = 'Pemasukan';
      } else if (modeDonatSemua === 'Pemasukan' && !daftarMasuk.length && daftarKeluar.length) {
        modeDonatSemua = 'Pengeluaran';
      }
      const sumberDonat = modeDonatSemua === 'Pemasukan' ? daftarMasuk : daftarKeluar;
      rekapUntukDonat = rekapKategoriData(sumberDonat);
      const judulVisual = modeDonatSemua === 'Pemasukan'
        ? 'Sumber Pemasukan'
        : 'Pengeluaran Dipakai untuk Apa?';
      const saklar = (daftarMasuk.length && daftarKeluar.length) ? `
        <div class="nav nav-pills-sakuin small" id="saklar-donat">
          <button type="button" class="nav-link py-1 px-3 small ${modeDonatSemua === 'Pengeluaran' ? 'active' : ''}" data-donat="Pengeluaran">Pengeluaran</button>
          <button type="button" class="nav-link py-1 px-3 small ${modeDonatSemua === 'Pemasukan' ? 'active' : ''}" data-donat="Pemasukan">Pemasukan</button>
        </div>` : '';
      visualHtml = seksiVisualKategori(rekapUntukDonat, totalNominal(sumberDonat), judulVisual, saklar);
    } else {
      rekapUntukDonat = rekapKategoriData(dataTabel);
      const judulVisual = jenisAktif === 'Pemasukan'
        ? 'Sumber Pemasukan'
        : 'Pengeluaran Dipakai untuk Apa?';
      visualHtml = seksiVisualKategori(rekapUntukDonat, totalNominal(dataTabel), judulVisual);
    }
  }

  const baris = dataTabel.map(t => {
    const kat = cariKategori(t.kategoriId);
    const isMasuk = kat?.jenis === 'Pemasukan';
    return `
      <tr>
        <td class="text-nowrap text-body-secondary">${formatTanggal(t.tanggal)}</td>
        <td>
          <div class="d-flex align-items-center gap-2">
            <span class="icon-tile ${isMasuk ? 'icon-tile-emerald' : 'icon-tile-danger'}" style="width: 30px; height: 30px; font-size: 0.85rem; border-radius: 0.6rem;">
              <i class="bi ${isMasuk ? 'bi-arrow-down-left' : 'bi-arrow-up-right'}"></i>
            </span>
            <span class="fw-semibold">${amankan(kat?.nama || '-')}</span>
          </div>
        </td>
        <td class="text-body-secondary">${t.keterangan ? amankan(t.keterangan) : '<span class="opacity-50">—</span>'}</td>
        <td class="text-end fw-bold tabular-nums text-nowrap ${isMasuk ? 'text-success' : 'text-danger'}">
          ${isMasuk ? '+' : '-'} ${rupiah(t.nominal)}
        </td>
      </tr>`;
  }).join('');

  const nilaiTotal = jenisAktif === 'Ringkasan' ? sisa : totalNominal(dataTabel);
  const warnaTotal = jenisAktif === 'Ringkasan'
    ? (sisa > 0 ? 'text-success' : sisa < 0 ? 'text-danger' : '')
    : (jenisAktif === 'Pemasukan' ? 'text-success' : 'text-danger');
  const teksTotal = jenisAktif === 'Ringkasan' ? formatSisa(nilaiTotal) : rupiah(nilaiTotal);
  const labelFooter = jenisAktif === 'Ringkasan' ? 'Sisa Uang' : 'Total ' + labelRamahJenis(jenisAktif);

  const kaki = `
    <tr>
      <td colspan="3" class="fw-bold">${labelFooter}</td>
      <td class="text-end fw-bold tabular-nums text-nowrap ${warnaTotal}">${teksTotal}</td>
    </tr>`;

  $('#hasil').innerHTML =
    kpiHtml +
    visualHtml +
    kotakTabel({
      judul: jenisAktif === 'Ringkasan' ? 'Daftar Catatan' : 'Daftar ' + labelRamahJenis(jenisAktif),
      labelJumlah: `${dataTabel.length} catatan`,
      kepala: '<th>Tanggal</th><th>Kategori</th><th>Catatan</th><th class="text-end">Jumlah</th>',
      baris,
      kaki,
      kolom: 4,
    });

  gambarDonat(rekapUntukDonat);

  // Interaksi dua arah antara daftar kategori dan irisan grafik donat
  document.querySelectorAll('.kat-donat-item').forEach(el => {
    const idx = Number(el.dataset.katIdx);
    const katId = Number(el.dataset.katId);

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
      if (!katId) return;
      form.pilihan.value = String(katId);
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


/* ---------- 5. Tampilan Tabungan ---------- */

function laporanTabungan(dari, sampai, targetId) {
  hancurkanChart();

  const hasil = daftarSetoran
    .filter(s => dalamRentang(s.tanggal, dari, sampai) && (!targetId || s.targetId === targetId))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id);

  const { saldo, tabungan } = hitungSaldo();
  const daftarTargetTampil = targetId ? daftarTarget.filter(t => t.id === targetId) : daftarTarget;
  const totalDitabung = totalNominal(hasil);

  const kartuTargetHtml = daftarTargetTampil.length ? `
    <div class="row g-3 mb-4">
      ${daftarTargetTampil.map(t => {
        const kumpul = terkumpul(t.id);
        const persenBar = Math.min(100, (kumpul / t.target) * 100);
        const tercapai = kumpul >= t.target;
        return `
          <div class="col-md-6">
            <div class="card h-100">
              <div class="card-body p-3 p-md-4">
                <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
                  <div class="d-flex align-items-center gap-2 min-w-0">
                    <i class="bi ${tercapai ? 'bi-trophy-fill text-gold' : 'bi-bullseye text-success'}"></i>
                    <span class="fw-bold text-truncate">${amankan(t.nama)}</span>
                  </div>
                  <span class="badge rounded-pill ${tercapai ? 'bg-warning bg-opacity-25 text-warning-emphasis' : 'bg-success bg-opacity-10 text-success'} tabular-nums">
                    ${formatPersen(kumpul, t.target, 100)}
                  </span>
                </div>
                <div class="progress mb-2" style="height: 7px;">
                  <div class="progress-bar ${tercapai ? 'bg-warning' : 'bg-success'}" style="width: ${persenBar}%"></div>
                </div>
                <div class="d-flex justify-content-between small text-body-secondary tabular-nums">
                  <span class="fw-semibold text-body">Terkumpul ${rupiah(kumpul)}</span>
                  <span>Target ${rupiah(t.target)}</span>
                </div>
              </div>
            </div>
          </div>`;
      }).join('')}
    </div>` : '';

  const barisRekap = hasil.map(s => `
    <tr>
      <td class="text-nowrap text-body-secondary">${formatTanggal(s.tanggal)}</td>
      <td class="fw-semibold">${amankan(daftarTarget.find(t => t.id === s.targetId)?.nama || '-')}</td>
      <td class="text-end fw-bold tabular-nums text-success text-nowrap">+ ${rupiah(s.nominal)}</td>
    </tr>`).join('');

  const kakiRekap = `
    <tr>
      <td colspan="2" class="fw-bold">Total Ditabung</td>
      <td class="text-end fw-bold tabular-nums text-success">${rupiah(totalDitabung)}</td>
    </tr>`;

  $('#hasil').innerHTML =
    `<div class="row g-3 g-lg-4 mb-4">
      ${kartuRingkas({
        label: 'Uang yang Ditabung',
        nilai: rupiah(totalDitabung),
        info: `<small class="text-body-secondary">${hasil.length} kali menabung</small>`,
        ikon: 'bi-piggy-bank',
        tileKelas: 'icon-tile-emerald',
        kelasWarna: 'text-success',
      })}
      ${kartuRingkas({
        label: 'Total di Tabungan',
        nilai: rupiah(tabungan),
        info: `<small class="text-body-secondary">${daftarTarget.length} target tabungan</small>`,
        ikon: 'bi-safe',
        tileKelas: 'icon-tile-gold',
      })}
      ${kartuRingkas({
        label: 'Uang Siap Pakai',
        nilai: rupiah(saldo),
        info: '<small class="text-body-secondary">Di luar tabungan</small>',
        ikon: 'bi-wallet2',
        tileKelas: 'icon-tile-emerald',
        kartuSaldo: true,
      })}
    </div>` +
    kartuTargetHtml +
    kotakTabel({
      judul: 'Catatan Menabung',
      labelJumlah: `${hasil.length} catatan`,
      kepala: '<th>Tanggal</th><th>Untuk Target</th><th class="text-end">Jumlah</th>',
      baris: barisRekap,
      kaki: kakiRekap,
      kolom: 3,
      pesanKosong: 'Belum ada catatan menabung pada waktu yang dipilih.',
    });
}


/* ---------- 6. Susun paket data untuk Unduh PDF & Unduh Excel ---------- */

function susunPaketEksporLaporan() {
  const dari = form.dari.value;
  const sampai = form.sampai.value;
  const pilihan = Number(form.pilihan.value);
  const infoPeriode = labelPeriode(dari, sampai);
  const { saldo, tabungan } = hitungSaldo();
  const stamp = hariIni;

  if (jenisAktif === 'Tabungan') {
    const daftarTargetTampil = pilihan ? daftarTarget.filter(t => t.id === pilihan) : daftarTarget;
    const hasilSetor = daftarSetoran
      .filter(s => dalamRentang(s.tanggal, dari, sampai) && (!pilihan || s.targetId === pilihan))
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id - b.id);

    if (daftarTargetTampil.length === 0 && hasilSetor.length === 0) {
      toast('Belum ada data tabungan yang bisa diunduh.', true);
      return null;
    }

    const totalSetor = totalNominal(hasilSetor);
    const totalKumpul = daftarTargetTampil.reduce((n, t) => n + terkumpul(t.id), 0);
    const totalTarget = daftarTargetTampil.reduce((n, t) => n + t.target, 0);
    const namaTarget = pilihan ? (daftarTarget.find(t => t.id === pilihan)?.nama || 'Target Terpilih') : 'Semua Target';

    return {
      judul: 'Laporan Tabungan',
      namaFile: `Laporan_Tabungan_Sakuin_${stamp}`,
      periode: infoPeriode,
      filterLabel: namaTarget,
      ringkasan: [
        { label: 'Uang yang Ditabung', nilai: totalSetor, format: 'rupiah', warna: 'hijau' },
        { label: 'Total di Tabungan', nilai: tabungan, format: 'rupiah', warna: 'emas' },
        { label: 'Uang Siap Pakai', nilai: saldo, format: 'rupiah', warna: 'netral' },
      ],
      tabel: [
        {
          namaSheet: 'Target Tabungan',
          judul: 'Perkembangan Target Tabungan',
          kolom: [
            { judul: 'No', lebar: 6, rata: 'tengah' },
            { judul: 'Nama Target', lebar: 28, rata: 'kiri' },
            { judul: 'Terkumpul', lebar: 18, rata: 'kanan', format: 'rupiah' },
            { judul: 'Target', lebar: 18, rata: 'kanan', format: 'rupiah' },
            { judul: 'Kurang', lebar: 18, rata: 'kanan', format: 'rupiah' },
            { judul: 'Tercapai', lebar: 12, rata: 'kanan' },
          ],
          baris: daftarTargetTampil.map((t, i) => {
            const kumpul = terkumpul(t.id);
            return [i + 1, t.nama, kumpul, t.target, Math.max(0, t.target - kumpul), formatPersen(kumpul, t.target, 100)];
          }),
          total: ['TOTAL', '', totalKumpul, totalTarget, Math.max(0, totalTarget - totalKumpul), formatPersen(totalKumpul, totalTarget, 100)],
        },
        {
          namaSheet: 'Catatan Menabung',
          judul: `Catatan Menabung (${infoPeriode})`,
          kolom: [
            { judul: 'No', lebar: 6, rata: 'tengah' },
            { judul: 'Tanggal', lebar: 16, rata: 'tengah' },
            { judul: 'Untuk Target', lebar: 32, rata: 'kiri' },
            { judul: 'Jumlah Ditabung', lebar: 20, rata: 'kanan', format: 'rupiah', warna: 'hijau' },
          ],
          baris: hasilSetor.map((s, i) => [
            i + 1,
            formatTanggal(s.tanggal),
            daftarTarget.find(t => t.id === s.targetId)?.nama || '-',
            s.nominal,
          ]),
          total: ['TOTAL DITABUNG', '', `${hasilSetor.length} kali menabung`, totalSetor],
        },
      ],
    };
  }

  const dalamPeriodeSemua = daftarTransaksi
    .filter(t => dalamRentang(t.tanggal, dari, sampai) && (!pilihan || t.kategoriId === pilihan));
  const dataTabel = (jenisAktif === 'Ringkasan' ? dalamPeriodeSemua : transaksiJenis(jenisAktif, dalamPeriodeSemua))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id - b.id);

  if (dataTabel.length === 0) {
    toast('Belum ada catatan keuangan yang bisa diunduh pada filter ini.', true);
    return null;
  }

  const masukPeriode = totalNominal(transaksiJenis('Pemasukan', dalamPeriodeSemua));
  const keluarPeriode = totalNominal(transaksiJenis('Pengeluaran', dalamPeriodeSemua));
  const sisaPeriode = masukPeriode - keluarPeriode;
  const namaKat = pilihan ? (cariKategori(pilihan)?.nama || 'Kategori Terpilih') : 'Semua Kategori';
  const labelJenis = labelRamahJenis(jenisAktif);

  const petaKat = new Map();
  dataTabel.forEach(t => {
    const kat = cariKategori(t.kategoriId);
    const labelJ = labelRamahJenis(kat?.jenis || '-');
    const kunci = `${labelJ}_${kat?.nama || '-'}`;
    const item = petaKat.get(kunci) || { jenis: labelJ, nama: kat?.nama || '-', jumlah: 0, total: 0 };
    item.jumlah += 1;
    item.total += t.nominal;
    petaKat.set(kunci, item);
  });
  const rekapKat = [...petaKat.values()].sort((a, b) => a.jenis.localeCompare(b.jenis) || b.total - a.total);

  const daftarTabel = [];
  if (!pilihan && rekapKat.length > 0) {
    daftarTabel.push({
      namaSheet: 'Per Kategori',
      judul: 'Ringkasan per Kategori',
      kolom: [
        { judul: 'No', lebar: 6, rata: 'tengah' },
        { judul: 'Jenis', lebar: 15, rata: 'tengah' },
        { judul: 'Kategori', lebar: 26, rata: 'kiri' },
        { judul: 'Jumlah Catatan', lebar: 16, rata: 'tengah' },
        { judul: 'Total Uang', lebar: 20, rata: 'kanan', format: 'rupiah' },
      ],
      baris: rekapKat.map((r, i) => [i + 1, r.jenis, r.nama, `${r.jumlah}x`, r.total]),
    });
  }

  if (jenisAktif === 'Ringkasan') {
    daftarTabel.push({
      namaSheet: 'Daftar Catatan',
      judul: `Daftar Catatan Keuangan (${infoPeriode})`,
      kolom: [
        { judul: 'No', lebar: 6, rata: 'tengah' },
        { judul: 'Tanggal', lebar: 15, rata: 'tengah' },
        { judul: 'Jenis', lebar: 14, rata: 'tengah' },
        { judul: 'Kategori', lebar: 20, rata: 'kiri' },
        { judul: 'Catatan', lebar: 28, rata: 'kiri' },
        { judul: 'Jumlah', lebar: 18, rata: 'kanan', format: 'rupiah_mutasi' },
      ],
      baris: dataTabel.map((t, i) => {
        const kat = cariKategori(t.kategoriId);
        return [i + 1, formatTanggal(t.tanggal), labelRamahJenis(kat?.jenis || '-'), kat?.nama || '-', t.keterangan || '-', kat?.jenis === 'Pemasukan' ? t.nominal : -t.nominal];
      }),
      total: ['SISA UANG', '', '', `${dataTabel.length} catatan`, '', sisaPeriode],
    });
  } else {
    const totalJenis = totalNominal(dataTabel);
    daftarTabel.push({
      namaSheet: labelJenis,
      judul: `Daftar ${labelJenis} (${infoPeriode})`,
      kolom: [
        { judul: 'No', lebar: 6, rata: 'tengah' },
        { judul: 'Tanggal', lebar: 15, rata: 'tengah' },
        { judul: 'Kategori', lebar: 22, rata: 'kiri' },
        { judul: 'Catatan', lebar: 34, rata: 'kiri' },
        { judul: 'Jumlah', lebar: 20, rata: 'kanan', format: 'rupiah', warna: jenisAktif === 'Pemasukan' ? 'hijau' : 'merah' },
      ],
      baris: dataTabel.map((t, i) => [i + 1, formatTanggal(t.tanggal), cariKategori(t.kategoriId)?.nama || '-', t.keterangan || '-', t.nominal]),
      total: [`TOTAL ${labelJenis.toUpperCase()}`, '', `${dataTabel.length} catatan`, '', totalJenis],
    });
  }

  return {
    judul: jenisAktif === 'Ringkasan' ? 'Laporan Keuangan' : `Laporan ${labelJenis}`,
    namaFile: `Laporan_${jenisAktif === 'Ringkasan' ? 'Keuangan' : labelJenis.replace(/\s+/g, '_')}_Sakuin_${stamp}`,
    periode: infoPeriode,
    filterLabel: namaKat,
    ringkasan: [
      { label: 'Total Pemasukan', nilai: masukPeriode, format: 'rupiah', warna: 'hijau' },
      { label: 'Total Pengeluaran', nilai: keluarPeriode, format: 'rupiah', warna: 'merah' },
      { label: 'Sisa Uang', nilai: sisaPeriode, format: 'rupiah_selisih', warna: sisaPeriode >= 0 ? 'hijau' : 'merah' },
    ],
    tabel: daftarTabel,
  };
}


/* ---------- 7. Kontrol Interaktif ---------- */

function tampilkan() {
  sinkronRentangTanggal(form.dari, form.sampai);
  tombolTab.forEach(t => t.classList.toggle('active', t.dataset.jenis === jenisAktif));
  isiPilihan();

  const adaFilter = pilihPeriode.value !== 'semua' || form.pilihan.value !== '';
  btnReset.hidden = !adaFilter;

  const dari = form.dari.value;
  const sampai = form.sampai.value;
  const pilihan = Number(form.pilihan.value);

  if (jenisAktif === 'Tabungan') laporanTabungan(dari, sampai, pilihan);
  else laporanTransaksi(dari, sampai, pilihan);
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
