/* dashboard.js : halaman dashboard */

let chartKeuangan = null;
let rentangGrafik = 'bulan';

siap.then(() => {
  const transaksiBulan = transaksiBulanIni();
  const masukBulan = transaksiJenis('Pemasukan', transaksiBulan);
  const keluarBulan = transaksiJenis('Pengeluaran', transaksiBulan);
  const { saldo, tabungan } = hitungSaldo();


  /* ---------- 1. Sapaan & Kartu Ringkasan ---------- */

  const nomMasukBulan = totalNominal(masukBulan);
  const nomKeluarBulan = totalNominal(keluarBulan);
  const selisihBulan = nomMasukBulan - nomKeluarBulan;

  $('#sapaan').textContent = 'Halo, ' + user.nama.split(' ')[0] + '!';
  $('#sub-sapaan').textContent = `Ringkasan uang sakumu di bulan ${NAMA_BULAN[sekarang.getMonth()]} ${tahun}`;
  $('#total-masuk').textContent = rupiah(nomMasukBulan);
  $('#total-keluar').textContent = rupiah(nomKeluarBulan);
  $('#saldo').textContent = rupiah(saldo);
  $('#info-tabungan').textContent = tabungan > 0
    ? `Di luar tabungan ${rupiah(tabungan)}`
    : 'Bisa langsung dipakai';
  $('#info-masuk').textContent = `${masukBulan.length} catatan pemasukan`;
  $('#info-keluar').textContent = `${keluarBulan.length} catatan pengeluaran`;
  if ($('#total-tabungan-kpi')) $('#total-tabungan-kpi').textContent = rupiah(tabungan);
  if ($('#info-selisih-bulan')) {
    $('#info-selisih-bulan').textContent = daftarTarget.length > 0
      ? `Untuk ${daftarTarget.length} target tabungan`
      : 'Belum ada target tabungan';
  }


  /* ---------- 2. Peringatan Anggaran ---------- */

  const peringatan = hitungAnggaran().filter(a => a.terpakai > a.batas);
  $('#peringatan').innerHTML = peringatan.map(a => `
    <div class="alert alert-warning border-0 glass-card d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
      <div class="d-flex align-items-center gap-3">
        <span class="icon-tile icon-tile-gold"><i class="bi bi-exclamation-triangle-fill"></i></span>
        <div>
          <div class="fw-bold">Pengeluaran Melewati Batas!</div>
          <small class="text-body-secondary">
            <b>${amankan(a.nama)}</b> sudah lewat <b class="text-danger">${rupiah(a.terpakai - a.batas)}</b> dari batas ${rupiah(a.batas)}.
          </small>
        </div>
      </div>
      <a href="anggaran.html" class="btn btn-sm btn-warning rounded-pill px-3 fw-semibold">Cek Batas</a>
    </div>`).join('');


  /* ---------- 3. Grafik Keuangan (Chart.js Area Chart) ---------- */

  function siapkanRentangGrafik() {
    if (rentangGrafik === '7hari') {
      const daftarHari = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(sekarang);
        d.setDate(sekarang.getDate() - i);
        daftarHari.push(formatISO(d));
      }
      const sumber = daftarTransaksi.filter(t => t.tanggal >= daftarHari[0] && t.tanggal <= daftarHari[6]);
      return { sumber, daftarTanggal: sumber.length ? daftarHari : [] };
    }
    const daftarTanggal = [...new Set(transaksiBulan.map(t => t.tanggal))].sort();
    return { sumber: transaksiBulan, daftarTanggal };
  }

  function gambarGrafik() {
    const { sumber, daftarTanggal } = siapkanRentangGrafik();
    const area = $('#area-grafik');

    $('#sub-grafik').textContent = rentangGrafik === '7hari'
      ? 'Perbandingan pemasukan dan pengeluaran 7 hari terakhir'
      : 'Perbandingan pemasukan dan pengeluaran bulan ini';

    if (daftarTanggal.length === 0) {
      if (chartKeuangan) {
        chartKeuangan.destroy();
        chartKeuangan = null;
      }
      area.style.height = 'auto';
      area.innerHTML = `
        <div class="text-center py-5 text-body-secondary">
          <i class="bi bi-graph-up fs-1 opacity-50 d-block mb-2"></i>
          Belum ada catatan keuangan pada waktu ini.
        </div>`;
      return;
    }

    if (!$('#grafik')) {
      area.style.height = '290px';
      area.innerHTML = '<canvas id="grafik"></canvas>';
    }

    const totalPerTanggal = jenis => daftarTanggal.map(tanggal =>
      totalNominal(transaksiJenis(jenis, sumber).filter(t => t.tanggal === tanggal))
    );

    const canvas = $('#grafik');
    const ctx = canvas.getContext('2d');
    const gelap = document.documentElement.getAttribute('data-bs-theme') === 'dark';

    const gradMasuk = ctx.createLinearGradient(0, 0, 0, 270);
    gradMasuk.addColorStop(0, gelap ? 'rgba(38, 184, 136, 0.35)' : 'rgba(14, 107, 77, 0.25)');
    gradMasuk.addColorStop(1, 'rgba(14, 107, 77, 0)');

    const gradKeluar = ctx.createLinearGradient(0, 0, 0, 270);
    gradKeluar.addColorStop(0, 'rgba(220, 53, 69, 0.24)');
    gradKeluar.addColorStop(1, 'rgba(220, 53, 69, 0)');

    if (chartKeuangan) chartKeuangan.destroy();

    chartKeuangan = new Chart(ctx, {
      type: 'line',
      data: {
        labels: daftarTanggal.map(formatTanggal),
        datasets: [
          {
            label: 'Pemasukan',
            data: totalPerTanggal('Pemasukan'),
            borderColor: gelap ? '#2bc491' : '#0e6b4d',
            backgroundColor: gradMasuk,
            borderWidth: 2.5,
            fill: true,
            tension: 0.38,
            pointRadius: 3.5,
            pointHoverRadius: 6,
            pointBackgroundColor: gelap ? '#2bc491' : '#0e6b4d',
          },
          {
            label: 'Pengeluaran',
            data: totalPerTanggal('Pengeluaran'),
            borderColor: '#dc3545',
            backgroundColor: gradKeluar,
            borderWidth: 2.5,
            fill: true,
            tension: 0.38,
            pointRadius: 3.5,
            pointHoverRadius: 6,
            pointBackgroundColor: '#dc3545',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              color: gelap ? '#e6efe9' : '#212529',
            },
          },
          tooltip: {
            backgroundColor: gelap ? 'rgba(15, 31, 25, 0.92)' : 'rgba(255, 255, 255, 0.96)',
            titleColor: gelap ? '#f0cf7c' : '#0e6b4d',
            bodyColor: gelap ? '#e6efe9' : '#212529',
            borderColor: gelap ? 'rgba(255,255,255,0.12)' : 'rgba(14,107,77,0.15)',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 12,
            callbacks: {
              label: c => ` ${c.dataset.label}: ${rupiah(c.parsed.y)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: gelap ? 'rgba(230,239,233,0.65)' : 'rgba(33,37,41,0.65)' },
          },
          y: {
            beginAtZero: true,
            grid: { color: gelap ? 'rgba(255,255,255,0.06)' : 'rgba(14,107,77,0.07)' },
            ticks: {
              color: gelap ? 'rgba(230,239,233,0.65)' : 'rgba(33,37,41,0.65)',
              callback: v => 'Rp ' + Number(v).toLocaleString('id-ID'),
            },
          },
        },
      },
    });
  }

  document.querySelectorAll('#tab-grafik button').forEach(btn => {
    btn.onclick = () => {
      rentangGrafik = btn.dataset.rentang;
      document.querySelectorAll('#tab-grafik button').forEach(b => b.classList.toggle('active', b === btn));
      gambarGrafik();
    };
  });

  gambarGrafik();
  window.addEventListener('sakuin:tema', gambarGrafik);


  /* ---------- 4. Transaksi Terbaru (5 data) ---------- */

  const terbaru = [...daftarTransaksi]
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id)
    .slice(0, 5);

  $('#terbaru').innerHTML = terbaru.map(t => {
    const kategori = cariKategori(t.kategoriId);
    const masuk = kategori?.jenis === 'Pemasukan';

    return `
      <a href="transaksi.html" class="row-interactive d-flex align-items-center justify-content-between gap-2 px-2 py-2 text-decoration-none text-body">
        <div class="d-flex align-items-center gap-3 min-w-0">
          <span class="icon-tile ${masuk ? 'icon-tile-emerald' : 'icon-tile-danger'}" style="width: 38px; height: 38px; font-size: 1rem;">
            <i class="bi ${masuk ? 'bi-arrow-down-left' : 'bi-arrow-up-right'}"></i>
          </span>
          <div class="min-w-0">
            <div class="fw-semibold text-truncate">${amankan(kategori?.nama || 'Kategori')}</div>
            <small class="text-body-secondary text-truncate d-block">${formatTanggal(t.tanggal)} · ${amankan(t.keterangan || '-')}</small>
          </div>
        </div>
        <span class="fw-bold tabular-nums text-nowrap ${masuk ? 'text-success' : 'text-danger'}">
          ${masuk ? '+' : '-'} ${rupiah(t.nominal)}
        </span>
      </a>`;
  }).join('') || `
    <div class="text-center py-4 text-body-secondary">
      <i class="bi bi-receipt fs-2 opacity-50 d-block mb-2"></i>
      Belum ada catatan keuangan.
    </div>`;


  /* ---------- 5. Ringkasan Anggaran & Target Tabungan ---------- */

  const topAnggaran = hitungAnggaran().slice(0, 3);
  $('#ringkasan-anggaran').innerHTML = topAnggaran.map(a => {
    const persenMentah = (a.terpakai / a.batas) * 100;
    const lewat = a.terpakai > a.batas;
    const warna = lewat ? 'bg-danger' : persenMentah >= 80 ? 'bg-warning' : 'bg-success';
    return `
      <a href="anggaran.html" class="row-interactive d-block p-2 text-decoration-none text-body">
        <div class="d-flex justify-content-between align-items-center small mb-1">
          <span class="fw-semibold">${amankan(a.nama)}</span>
          <span class="tabular-nums text-body-secondary">${rupiah(a.terpakai)} / ${rupiah(a.batas)} (${formatPersen(a.terpakai, a.batas)})</span>
        </div>
        <div class="progress">
          <div class="progress-bar ${warna}" style="width: ${Math.min(100, persenMentah)}%"></div>
        </div>
      </a>`;
  }).join('') || '<p class="text-body-secondary small mb-0">Belum ada batas anggaran yang diatur.</p>';

  const topTarget = [...daftarTarget].reverse().slice(0, 3);
  $('#ringkasan-tabungan').innerHTML = topTarget.map(t => {
    const kumpul = terkumpul(t.id);
    const persenBar = Math.min(100, (kumpul / t.target) * 100);
    const tercapai = kumpul >= t.target;
    return `
      <a href="tabungan.html" class="row-interactive d-block p-2 text-decoration-none text-body">
        <div class="d-flex justify-content-between align-items-center small mb-1">
          <span class="fw-semibold">${amankan(t.nama)}</span>
          <span class="tabular-nums text-body-secondary">${rupiah(kumpul)} / ${rupiah(t.target)} (${formatPersen(kumpul, t.target, 100)})</span>
        </div>
        <div class="progress">
          <div class="progress-bar ${tercapai ? 'bg-warning' : 'bg-success'}" style="width: ${persenBar}%"></div>
        </div>
      </a>`;
  }).join('') || '<p class="text-body-secondary small mb-0">Belum ada target tabungan yang dibuat.</p>';
});
