// $('#id') = singkatan dari document.querySelector('#id')
const $ = selector => document.querySelector(selector);


/* ========== 1. TANGGAL ========== */

const sekarang = new Date();
const tahun = sekarang.getFullYear();
const bulan = String(sekarang.getMonth() + 1).padStart(2, '0');

function formatISO(tgl) {
  const y = tgl.getFullYear();
  const m = String(tgl.getMonth() + 1).padStart(2, '0');
  const d = String(tgl.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// tanggalBulanIni(5) -> "2026-10-05"
function tanggalBulanIni(hari) {
  return `${tahun}-${bulan}-${String(hari).padStart(2, '0')}`;
}

const hariIni = tanggalBulanIni(sekarang.getDate());
const awalBulanIni = tanggalBulanIni(1);
const akhirBulanIni = formatISO(new Date(tahun, sekarang.getMonth() + 1, 0));

// Preset rentang tanggal cepat untuk filter Transaksi & Laporan
function rentangPreset(kode) {
  if (kode === 'hari') {
    return { dari: hariIni, sampai: hariIni, label: 'Hari Ini' };
  }
  if (kode === '7hari') {
    const d = new Date(sekarang);
    d.setDate(sekarang.getDate() - 6);
    return { dari: formatISO(d), sampai: hariIni, label: '7 Hari Terakhir' };
  }
  if (kode === 'bulan') {
    return { dari: awalBulanIni, sampai: akhirBulanIni, label: `${NAMA_BULAN[sekarang.getMonth()]} ${tahun}` };
  }
  if (kode === 'bulan_lalu') {
    const awal = new Date(tahun, sekarang.getMonth() - 1, 1);
    const akhir = new Date(tahun, sekarang.getMonth(), 0);
    return {
      dari: formatISO(awal),
      sampai: formatISO(akhir),
      label: `${NAMA_BULAN[awal.getMonth()]} ${awal.getFullYear()}`,
    };
  }
  return { dari: '', sampai: '', label: 'Semua Waktu' };
}

function labelPeriode(dari, sampai) {
  if (!dari && !sampai) return 'Semua Waktu';
  if (dari && sampai) {
    if (dari === sampai) return formatTanggal(dari);
    if (dari === awalBulanIni && sampai === akhirBulanIni) return `${NAMA_BULAN[sekarang.getMonth()]} ${tahun}`;
    return `${formatTanggal(dari)} – ${formatTanggal(sampai)}`;
  }
  if (dari) return `Mulai ${formatTanggal(dari)}`;
  return `Sampai ${formatTanggal(sampai)}`;
}


/* ========== 2. KOMUNIKASI DENGAN SERVER (folder api/) ========== */
// Semua data sekarang disimpan di database MySQL lewat file PHP di folder api/.

// Alamat folder api/, dihitung dari lokasi file data.js ini
const ALAMAT_API = new URL('../../api/', document.currentScript.src).href;

// Error dari server: membawa kode status (401, 409, ...) dan isi balasannya
class ErrorApi extends Error {
  constructor(pesan, status, isi) {
    super(pesan);
    this.status = status;
    this.isi = isi || {};
  }
}

// api('transaksi.php', { method: 'POST', body: {...}, query: { id: 3 } })
// Mengembalikan balasan server, atau melempar ErrorApi kalau gagal.
async function api(file, { method = 'GET', query, body } = {}) {
  const alamat = ALAMAT_API + file + (query ? '?' + new URLSearchParams(query) : '');
  const opsi = { method, credentials: 'same-origin', headers: { 'X-Sakuin': '1' } };

  if (body instanceof FormData) {
    opsi.body = body;                                   // unggah file: browser mengatur sendiri tipenya
  } else if (body !== undefined) {
    opsi.headers['Content-Type'] = 'application/json';
    opsi.body = JSON.stringify(body);
  }

  let balasan, isi;
  try {
    balasan = await fetch(alamat, opsi);
    isi = await balasan.json();
  } catch (e) {
    throw new ErrorApi('Tidak bisa terhubung ke server. Pastikan Apache dan MySQL menyala, lalu buka lewat http://localhost/...', 0);
  }

  if (!balasan.ok || isi.sukses === false) {
    throw new ErrorApi(isi.pesan || 'Terjadi kesalahan.', balasan.status, isi);
  }
  return isi;
}


/* ========== 3. DATA PENGGUNA DAN DATA KEUANGAN ========== */
// Diisi oleh muatData() setelah halaman terbuka. Bentuknya sama seperti sebelumnya,
// bedanya sekarang datanya berasal dari database, bukan localStorage.

let user = null;              // akun yang sedang login
let daftarKategori = [];
let daftarTransaksi = [];
let daftarAnggaran = [];      // kategoriId = null artinya batas total pengeluaran sebulan
let daftarTarget = [];
let daftarSetoran = [];

// Ambil semua data milik akun yang sedang login. Panggil lagi setelah tambah/ubah/hapus.
async function muatData() {
  const d = (await api('data.php')).data;
  user = d.user;
  daftarKategori = d.kategori;
  daftarTransaksi = d.transaksi;
  daftarAnggaran = d.anggaran;
  daftarTarget = d.target;
  daftarSetoran = d.setoran;
}

// Alamat gambar foto profil (halaman ada di folder pages/ atau auth/)
function urlFoto(akun) {
  return akun && akun.foto ? '../uploads/foto/' + akun.foto : '../assets/img/user_1.jpg';
}

// Email admin: tujuan permintaan reset password
const EMAIL_ADMIN = ['imyourfir@gmail.com', 'ghizellarahmaazzahra@gmail.com'];


/* ========== 5. FUNGSI BANTU: TAMPILAN ========== */

const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
                    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// 1500000 -> "Rp 1.500.000" (mendukung angka negatif: "-Rp 200.000")
function rupiah(angka) {
  const bulat = Math.round(Number(angka) || 0);
  if (bulat < 0) return '-Rp ' + Math.abs(bulat).toLocaleString('id-ID');
  return 'Rp ' + bulat.toLocaleString('id-ID');
}

// 1500000 -> "1.500.000" (untuk tampilan input nominal)
function formatRibuan(angka) {
  const n = Math.round(Number(angka) || 0);
  return n > 0 ? n.toLocaleString('id-ID') : '';
}

// Membaca angka bulat murni dari input nominal (baik "1.500.000" maupun "1500000")
function angkaNominal(nilai) {
  if (typeof nilai === 'number') return Number.isFinite(nilai) ? Math.round(nilai) : 0;
  const bersih = String(nilai ?? '').replace(/\D/g, '');
  return bersih ? Number(bersih) : 0;
}

// Mengisi nilai ke input nominal (otomatis diformat ribuan jika memakai data-rupiah)
function isiInputNominal(input, nilai) {
  if (!input) return;
  const n = angkaNominal(nilai);
  input.value = input.hasAttribute('data-rupiah') ? formatRibuan(n) : (n > 0 ? String(n) : '');
}

// Format persentase akurat (tidak membulatkan 99,7% menjadi 100% sebelum benar-benar penuh,
// dan tidak membulatkan 100,2% menjadi 100% saat batas sudah terlewati)
function formatPersen(pembilang, penyebut, batasAtas = null) {
  if (!penyebut || penyebut <= 0 || !pembilang || pembilang <= 0) return '0%';
  const mentah = (pembilang / penyebut) * 100;
  if (mentah > 0 && mentah < 1) return '<1%';
  let bulat = Math.round(mentah);
  if (pembilang < penyebut && bulat >= 100) bulat = 99;
  if (pembilang > penyebut && bulat <= 100) bulat = 101;
  if (batasAtas !== null) bulat = Math.min(batasAtas, bulat);
  return bulat + '%';
}

// "2026-10-05" -> "5 Okt 2026"
function formatTanggal(teks) {
  if (!teks || !teks.includes('-')) return '-';
  const [thn, bln, hari] = teks.split('-');
  return Number(hari) + ' ' + NAMA_BULAN[Number(bln) - 1].slice(0, 3) + ' ' + thn;
}

// Mengubah karakter < > & " ' supaya teks buatan pengguna aman dimasukkan ke HTML
function amankan(teks) {
  return String(teks ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}


/* ========== 6. FUNGSI BANTU: HITUNGAN ========== */

function cariKategori(id) {
  return daftarKategori.find(k => k.id === id);
}

// Jumlah semua nominal dalam sebuah daftar
function totalNominal(daftar) {
  return daftar.reduce((jumlah, item) => jumlah + item.nominal, 0);
}

// Ambil transaksi yang jenisnya 'Pemasukan' atau 'Pengeluaran'
function transaksiJenis(jenis, daftar = daftarTransaksi) {
  return daftar.filter(t => cariKategori(t.kategoriId)?.jenis === jenis);
}

function transaksiBulanIni() {
  return daftarTransaksi.filter(t => t.tanggal.startsWith(`${tahun}-${bulan}`));
}

// Total yang sudah ditabung untuk satu target
function terkumpul(targetId) {
  return totalNominal(daftarSetoran.filter(s => s.targetId === targetId));
}

// Saldo = pemasukan - pengeluaran - tabungan
function hitungSaldo() {
  const masuk = totalNominal(transaksiJenis('Pemasukan'));
  const keluar = totalNominal(transaksiJenis('Pengeluaran'));
  const tabungan = totalNominal(daftarSetoran);
  return { masuk, keluar, saldo: masuk - keluar - tabungan, tabungan };
}

// Periksa apakah perubahan saldo masih aman (tidak menjadi minus)
function cekSaldoAman(saldoSekarang, saldoSetelah) {
  const aman = !(saldoSetelah < saldoSekarang && saldoSetelah < 0);
  return {
    aman,
    tersedia: Math.max(0, saldoSekarang),
    kekurangan: aman ? 0 : Math.abs(saldoSetelah),
  };
}

// Setiap anggaran + berapa yang sudah terpakai bulan ini
function hitungAnggaran() {
  return daftarAnggaran.map(a => {
    const pengeluaran = transaksiJenis('Pengeluaran', transaksiBulanIni())
      .filter(t => a.kategoriId === null || t.kategoriId === a.kategoriId);

    return {
      ...a,
      nama: a.kategoriId === null ? 'Total pengeluaran bulanan' : (cariKategori(a.kategoriId)?.nama || 'Kategori'),
      terpakai: totalNominal(pengeluaran),
    };
  });
}
