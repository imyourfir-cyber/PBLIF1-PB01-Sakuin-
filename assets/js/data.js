// $('#id') = singkatan dari document.querySelector('#id')
const $ = selector => document.querySelector(selector);


/* ========== 1. TANGGAL ========== */

const sekarang = new Date();
const tahun = sekarang.getFullYear();
const bulan = String(sekarang.getMonth() + 1).padStart(2, '0');

// tanggalBulanIni(5) -> "2026-10-05"
function tanggalBulanIni(hari) {
  return `${tahun}-${bulan}-${String(hari).padStart(2, '0')}`;
}

const hariIni = tanggalBulanIni(sekarang.getDate());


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

// 1500000 -> "Rp 1.500.000"
function rupiah(angka) {
  return 'Rp ' + Math.round(angka).toLocaleString('id-ID');
}

// "2026-10-05" -> "5 Okt 2026"
function formatTanggal(teks) {
  const [thn, bln, hari] = teks.split('-');
  return Number(hari) + ' ' + NAMA_BULAN[bln - 1].slice(0, 3) + ' ' + thn;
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
  return daftar.filter(t => cariKategori(t.kategoriId).jenis === jenis);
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
  return { saldo: masuk - keluar - tabungan, tabungan: tabungan };
}

// Setiap anggaran + berapa yang sudah terpakai bulan ini
function hitungAnggaran() {
  return daftarAnggaran.map(a => {
    const pengeluaran = transaksiJenis('Pengeluaran', transaksiBulanIni())
      .filter(t => a.kategoriId === null || t.kategoriId === a.kategoriId);

    return {
      ...a,
      nama: a.kategoriId === null ? 'Total pengeluaran bulanan' : cariKategori(a.kategoriId).nama,
      terpakai: totalNominal(pengeluaran),
    };
  });
}
