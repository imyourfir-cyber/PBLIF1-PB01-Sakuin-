/* dashboard.js : halaman dashboard */

let chartKeuangan = null;
let rentangGrafik = 'bulan';

siap.then(() => {
  const transaksiBulan = transaksiBulanIni();
  const masukBulan = transaksiJenis('Pemasukan', transaksiBulan);
  const keluarBulan = transaksiJenis('Pengeluaran', transaksiBulan);
  const { saldo } = hitungSaldo();


  /* ---------- 1. Sapaan & Kartu Ringkasan ---------- */

  const nomMasukBulan = totalNominal(masukBulan);
  const nomKeluarBulan = totalNominal(keluarBulan);
  const namaBulanIni = `${NAMA_BULAN[sekarang.getMonth()]} ${tahun}`;

  $('#sapaan').textContent = 'Halo, ' + user.nama.split(' ')[0] + '!';
  $('#sub-sapaan').textContent = `Ringkasan keuanganmu di bulan ${namaBulanIni}`;
  $('#total-masuk').textContent = rupiah(nomMasukBulan);
  $('#total-keluar').textContent = rupiah(nomKeluarBulan);
  $('#saldo').textContent = rupiah(saldo);
  if ($('#info-saldo')) $('#info-saldo').textContent = 'Saldo saat ini';
  $('#info-masuk').textContent = `${masukBulan.length} catatan`;
  $('#info-keluar').textContent = `${keluarBulan.length} catatan`;


  /* ---------- 2. Grafik Keuangan (Chart.js Area Chart) ---------- */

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


  /* ---------- 3. Transaksi Terbaru (5 data) ---------- */

  const terbaru = [...daftarTransaksi]
    .sort(urutTerbaru)
    .slice(0, 5);

  $('#terbaru').innerHTML = terbaru.map(t => {
    const kategori = cariKategori(t.kategoriId);
    const masuk = kategori?.jenis === 'Pemasukan';
    const waktuTeks = t.jam ? `${formatTanggal(t.tanggal)}, ${formatJam(t.jam)}` : formatTanggal(t.tanggal);

    return `
      <a href="transaksi.html" class="row-interactive d-flex align-items-center justify-content-between gap-2 px-2 py-2 text-decoration-none text-body">
        <div class="d-flex align-items-center gap-3 min-w-0">
          <span class="icon-tile ${masuk ? 'icon-tile-emerald' : 'icon-tile-danger'}" style="width: 38px; height: 38px; font-size: 1rem;">
            <i class="bi ${masuk ? 'bi-arrow-down-left' : 'bi-arrow-up-right'}"></i>
          </span>
          <div class="min-w-0">
            <div class="fw-semibold text-truncate">${amankan(kategori?.nama || 'Kategori')}</div>
            <small class="text-body-secondary text-truncate d-block">${waktuTeks} · ${amankan(t.keterangan || '-')}</small>
          </div>
        </div>
        <span class="fw-bold tabular-nums text-nowrap ${masuk ? 'text-success' : 'text-danger'}">
          ${masuk ? '+' : '-'} ${rupiah(t.nominal)}
        </span>
      </a>`;
  }).join('') || `
    <div class="text-center py-4 text-body-secondary">
      <i class="bi bi-receipt fs-2 opacity-50 d-block mb-2"></i>
      Belum ada transaksi yang dicatat.
    </div>`;
});
