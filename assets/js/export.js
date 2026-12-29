/* export.js : mesin ekspor dokumen Laporan & Transaksi ke PDF (.pdf) dan Excel (.xlsx)
   Berjalan 100% lokal (offline-ready tanpa ketergantungan CDN eksternal). */

(function () {

  /* =====================================================================
     BAGIAN 1: FUNGSI BANTU UMUM & UNDUH FILE
     ===================================================================== */

  function unduhBlob(blob, namaFile) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = namaFile;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function waktuCetakLengkap() {
    const d = new Date();
    const tgl = `${d.getDate()} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}`;
    const jam = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return `${tgl}, ${jam} WIB`;
  }

  function formatNilaiTeks(nilai, format) {
    if (typeof nilai !== 'number' || !Number.isFinite(nilai)) return String(nilai ?? '');
    const bulat = Math.round(nilai);
    if (format === 'rupiah') return rupiah(bulat);
    if (format === 'rupiah_mutasi' || format === 'rupiah_selisih') {
      if (bulat > 0) return '+ ' + rupiah(bulat);
      if (bulat < 0) return '- ' + rupiah(Math.abs(bulat));
      return rupiah(0);
    }
    return String(bulat);
  }

  function identitasPengguna() {
    if (!user) return 'Pengguna Sakuin';
    const bagian = [`${user.nama} (@${user.username})`];
    if (user.nim) bagian.push(`NIM: ${user.nim}`);
    return bagian.join('  |  ');
  }


  /* =====================================================================
     BAGIAN 2: GENERATOR EXCEL ASLI (.XLSX — OPENXML WORKBOOK + ZIP)
     ===================================================================== */

  // Tabel CRC-32 standar IEEE 802.3 untuk kontainer ZIP .xlsx
  const TABEL_CRC32 = (() => {
    const tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      tbl[i] = c >>> 0;
    }
    return tbl;
  })();

  function hitungCrc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = TABEL_CRC32[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function kemasZipStore(daftarBerkas) {
    const enc = new TextEncoder();
    const sekarang = new Date();
    const dosTime = ((sekarang.getHours() & 0x1F) << 11)
      | ((sekarang.getMinutes() & 0x3F) << 5)
      | ((sekarang.getSeconds() >> 1) & 0x1F);
    const dosDate = (((Math.max(1980, sekarang.getFullYear()) - 1980) & 0x7F) << 9)
      | (((sekarang.getMonth() + 1) & 0x0F) << 5)
      | (sekarang.getDate() & 0x1F);

    const bagianLokal = [];
    const bagianSentral = [];
    let offsetLokal = 0;

    daftarBerkas.forEach(berkas => {
      const namaBytes = enc.encode(berkas.path);
      const dataBytes = berkas.isi instanceof Uint8Array ? berkas.isi : enc.encode(berkas.isi);
      const crc = hitungCrc32(dataBytes);
      const ukuran = dataBytes.length;

      // Local File Header (30 byte + nama)
      const hLokal = new Uint8Array(30 + namaBytes.length);
      const vLokal = new DataView(hLokal.buffer);
      vLokal.setUint32(0, 0x04034b50, true);
      vLokal.setUint16(4, 20, true);          // versi 2.0
      vLokal.setUint16(6, 0x0800, true);      // UTF-8 nama file
      vLokal.setUint16(8, 0, true);           // metode 0 = STORE
      vLokal.setUint16(10, dosTime, true);
      vLokal.setUint16(12, dosDate, true);
      vLokal.setUint32(14, crc, true);
      vLokal.setUint32(18, ukuran, true);
      vLokal.setUint32(22, ukuran, true);
      vLokal.setUint16(26, namaBytes.length, true);
      vLokal.setUint16(28, 0, true);
      hLokal.set(namaBytes, 30);

      // Central Directory Header (46 byte + nama)
      const hSentral = new Uint8Array(46 + namaBytes.length);
      const vSentral = new DataView(hSentral.buffer);
      vSentral.setUint32(0, 0x02014b50, true);
      vSentral.setUint16(4, 20, true);
      vSentral.setUint16(6, 20, true);
      vSentral.setUint16(8, 0x0800, true);
      vSentral.setUint16(10, 0, true);
      vSentral.setUint16(12, dosTime, true);
      vSentral.setUint16(14, dosDate, true);
      vSentral.setUint32(16, crc, true);
      vSentral.setUint32(20, ukuran, true);
      vSentral.setUint32(24, ukuran, true);
      vSentral.setUint16(28, namaBytes.length, true);
      vSentral.setUint16(30, 0, true);
      vSentral.setUint16(32, 0, true);
      vSentral.setUint16(34, 0, true);
      vSentral.setUint16(36, 0, true);
      vSentral.setUint32(38, 0, true);
      vSentral.setUint32(42, offsetLokal, true);
      hSentral.set(namaBytes, 46);

      bagianLokal.push(hLokal, dataBytes);
      bagianSentral.push(hSentral);
      offsetLokal += hLokal.length + ukuran;
    });

    const ukuranSentral = bagianSentral.reduce((n, b) => n + b.length, 0);
    const eocd = new Uint8Array(22);
    const vEocd = new DataView(eocd.buffer);
    vEocd.setUint32(0, 0x06054b50, true);
    vEocd.setUint16(4, 0, true);
    vEocd.setUint16(6, 0, true);
    vEocd.setUint16(8, daftarBerkas.length, true);
    vEocd.setUint16(10, daftarBerkas.length, true);
    vEocd.setUint32(12, ukuranSentral, true);
    vEocd.setUint32(16, offsetLokal, true);
    vEocd.setUint16(20, 0, true);

    const totalPanjang = offsetLokal + ukuranSentral + 22;
    const hasil = new Uint8Array(totalPanjang);
    let pos = 0;
    [...bagianLokal, ...bagianSentral, eocd].forEach(b => {
      hasil.set(b, pos);
      pos += b.length;
    });
    return hasil;
  }

  function escXml(teks) {
    return String(teks ?? '')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function hurufKolomExcel(indeksNol) {
    let n = indeksNol + 1;
    let s = '';
    while (n > 0) {
      const r = (n - 1) % 26;
      s = String.fromCharCode(65 + r) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function bersihkanNamaSheet(nama, indeks, dipakai) {
    let bersih = String(nama || `Sheet ${indeks + 1}`)
      .replace(/[:\\/?*\[\]]/g, ' ')
      .trim()
      .slice(0, 28) || `Sheet ${indeks + 1}`;
    let kandidat = bersih;
    let n = 2;
    while (dipakai.has(kandidat.toLowerCase())) {
      kandidat = `${bersih.slice(0, 24)} (${n++})`;
    }
    dipakai.add(kandidat.toLowerCase());
    return kandidat;
  }

  // Indeks gaya sel (cellXfs) pada xl/styles.xml:
  // 0: Teks dasar
  // 1: Judul dokumen (14pt Bold Emerald)
  // 2: Subjudul / metadata (10pt Abu)
  // 3: Label ringkasan KPI (Bold, latar krem/emas lembut, border tipis)
  // 4: Nilai ringkasan KPI Rupiah netral (Bold, latar krem, numFmt 164)
  // 5: Nilai ringkasan KPI Rupiah hijau (Bold hijau, latar krem, numFmt 165)
  // 6: Nilai ringkasan KPI Rupiah merah (Bold merah, latar krem, numFmt 165)
  // 7: Header tabel rata kiri/tengah (Putih Bold, latar Emerald #0E6B4D)
  // 8: Header tabel rata kanan (Putih Bold, latar Emerald #0E6B4D)
  // 9: Sel data teks rata kiri (border tipis)
  // 10: Sel data teks rata tengah (border tipis)
  // 11: Sel data teks rata kanan (border tipis)
  // 12: Sel data Rupiah netral (border tipis, numFmt 164)
  // 13: Sel data Rupiah positif / hijau (Bold hijau, border tipis, numFmt 164)
  // 14: Sel data Rupiah negatif / merah (Bold merah, border tipis, numFmt 164)
  // 15: Sel data mutasi +/- hijau (Bold hijau, border tipis, numFmt 165)
  // 16: Sel data mutasi +/- merah (Bold merah, border tipis, numFmt 165)
  // 17: Baris TOTAL label (Bold, latar hijau muda, border tebal atas-bawah)
  // 18: Baris TOTAL Rupiah (Bold, latar hijau muda, border tebal, numFmt 164)
  // 19: Baris TOTAL Selisih +/- (Bold, latar hijau muda, border tebal, numFmt 165)
  // 20: Baris keterangan arti angka (10pt abu-gelap, latar krem lembut, wrapText)
  function buatStylesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0;&quot;-Rp &quot;#,##0;&quot;Rp &quot;0"/>
    <numFmt numFmtId="165" formatCode="&quot;+Rp &quot;#,##0;&quot;-Rp &quot;#,##0;&quot;Rp &quot;0"/>
  </numFmts>
  <fonts count="7">
    <font><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/></font>
    <font><b/><sz val="15"/><color rgb="FF0E6B4D"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF4B5563"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0E6B4D"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFDC3545"/><name val="Calibri"/></font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0E6B4D"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE8F5EF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFCF8EE"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD1DBD6"/></left>
      <right style="thin"><color rgb="FFD1DBD6"/></right>
      <top style="thin"><color rgb="FFD1DBD6"/></top>
      <bottom style="thin"><color rgb="FFD1DBD6"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FFD1DBD6"/></left>
      <right style="thin"><color rgb="FFD1DBD6"/></right>
      <top style="medium"><color rgb="FF0E6B4D"/></top>
      <bottom style="double"><color rgb="FF0E6B4D"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="21">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="4" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="165" fontId="5" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="165" fontId="6" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="6" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="6" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="164" fontId="5" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="4" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;
  }

  function selExcelXml(kolIndeks, nomorBaris, nilai, gaya = 0, paksaTeks = false) {
    const ref = hurufKolomExcel(kolIndeks) + nomorBaris;
    if (!paksaTeks && typeof nilai === 'number' && Number.isFinite(nilai)) {
      return `<c r="${ref}" t="n" s="${gaya}"><v>${Math.round(nilai)}</v></c>`;
    }
    return `<c r="${ref}" t="inlineStr" s="${gaya}"><is><t xml:space="preserve">${escXml(nilai ?? '')}</t></is></c>`;
  }

  function bangunSheetXml(paket, tbl, sertakanRingkasan) {
    const jmlKol = Math.max(2, tbl.kolom.length);
    const lebarKol = tbl.kolom.map(k => Math.max(8, k.lebar || 14));
    const barisXml = [];
    const mergeRefs = [];
    let r = 1;

    const tambahBaris = (daftarSel, tinggi = null) => {
      const attrTinggi = tinggi ? ` ht="${tinggi}" customHeight="1"` : '';
      barisXml.push(`<row r="${r}"${attrTinggi}>${daftarSel.join('')}</row>`);
      r++;
    };

    const kolomTerakhir = hurufKolomExcel(jmlKol - 1);

    // Kop dokumen di bagian atas setiap worksheet
    tambahBaris([selExcelXml(0, r, `SAKUIN — ${paket.judul.toUpperCase()}`, 1, true)], 24);
    mergeRefs.push(`A${r - 1}:${kolomTerakhir}${r - 1}`);

    tambahBaris([selExcelXml(0, r, `Akun: ${identitasPengguna()}`, 2, true)], 18);
    mergeRefs.push(`A${r - 1}:${kolomTerakhir}${r - 1}`);

    tambahBaris([selExcelXml(0, r, `Waktu: ${paket.periode}   |   Filter: ${paket.filterLabel}   |   Diunduh: ${waktuCetakLengkap()}`, 2, true)], 18);
    mergeRefs.push(`A${r - 1}:${kolomTerakhir}${r - 1}`);

    r++; // spasi 1 baris kosong

    // Blok Ringkasan KPI di sheet pertama
    if (sertakanRingkasan && Array.isArray(paket.ringkasan) && paket.ringkasan.length) {
      paket.ringkasan.forEach(item => {
        let gayaNilai = 4;
        if (item.format === 'rupiah_selisih') {
          gayaNilai = item.nilai >= 0 ? 5 : 6;
        }
        tambahBaris([
          selExcelXml(0, r, item.label, 3, true),
          selExcelXml(1, r, '', 3, true),
          selExcelXml(2, r, item.nilai, gayaNilai),
        ], 20);
        mergeRefs.push(`A${r - 1}:B${r - 1}`);
      });
      if (lebarKol[0] < 10) lebarKol[0] = 10;
      if (lebarKol[1] < 18) lebarKol[1] = 18;
      if (lebarKol[2] && lebarKol[2] < 20) lebarKol[2] = 20;
      r++; // spasi setelah ringkasan
    }

    // Blok penjelasan arti angka (agar pembaca tidak salah membedakan angka periode vs saldo saat ini)
    if (sertakanRingkasan && Array.isArray(paket.catatan) && paket.catatan.length) {
      paket.catatan.forEach(ket => {
        const selKet = Array.from({ length: jmlKol }, (_, i) =>
          selExcelXml(i, r, i === 0 ? `Keterangan: ${ket}` : '', 20, true)
        );
        tambahBaris(selKet, 30);
        mergeRefs.push(`A${r - 1}:${kolomTerakhir}${r - 1}`);
      });
      r++;
    }

    // Subjudul tabel
    if (tbl.judul) {
      tambahBaris([selExcelXml(0, r, tbl.judul, 1, true)], 22);
      mergeRefs.push(`A${r - 1}:${kolomTerakhir}${r - 1}`);
    }

    // Baris header kolom
    const selHeader = tbl.kolom.map((k, idx) =>
      selExcelXml(idx, r, k.judul, k.rata === 'kanan' ? 8 : 7, true)
    );
    tambahBaris(selHeader, 24);

    // Baris data
    tbl.baris.forEach(baris => {
      const selBaris = tbl.kolom.map((k, idx) => {
        const nilai = baris[idx] ?? '';
        // Perlebar kolom otomatis bila isi teks panjang
        const panjangTeks = typeof nilai === 'number' ? 16 : String(nilai).length + 3;
        if (panjangTeks > lebarKol[idx]) {
          lebarKol[idx] = Math.min(46, panjangTeks);
        }

        if (k.format === 'rupiah') {
          const gaya = k.warna === 'hijau' ? 13 : k.warna === 'merah' ? 14 : 12;
          return selExcelXml(idx, r, nilai, gaya);
        }
        if (k.format === 'rupiah_mutasi') {
          const gaya = Number(nilai) >= 0 ? 15 : 16;
          return selExcelXml(idx, r, nilai, gaya);
        }
        const gayaTeks = k.rata === 'tengah' ? 10 : k.rata === 'kanan' ? 11 : 9;
        const sebagaiAngka = idx === 0 && typeof nilai === 'number';
        return selExcelXml(idx, r, nilai, gayaTeks, !sebagaiAngka);
      });
      tambahBaris(selBaris, 20);
    });

    // Baris Total di bawah tabel
    if (Array.isArray(tbl.total) && tbl.total.length) {
      const selTotal = tbl.kolom.map((k, idx) => {
        const nilai = tbl.total[idx] ?? '';
        if (typeof nilai === 'number' && (k.format === 'rupiah' || k.format === 'rupiah_mutasi')) {
          return selExcelXml(idx, r, nilai, k.format === 'rupiah_mutasi' ? 19 : 18);
        }
        return selExcelXml(idx, r, nilai, 17, true);
      });
      tambahBaris(selTotal, 22);
    }

    const colsXml = lebarKol.map((w, idx) =>
      `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
    ).join('');

    const mergeXml = mergeRefs.length
      ? `<mergeCells count="${mergeRefs.length}">${mergeRefs.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
      : '';

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="19"/>
  <cols>${colsXml}</cols>
  <sheetData>${barisXml.join('')}</sheetData>
  ${mergeXml}
  <pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
</worksheet>`;
  }

  function eksporKeExcel(paket) {
    const dipakai = new Set();
    const daftarSheet = paket.tabel.map((tbl, idx) => ({
      nama: bersihkanNamaSheet(tbl.namaSheet || tbl.judul, idx, dipakai),
      xml: bangunSheetXml(paket, tbl, idx === 0),
    }));

    const berkas = [];

    berkas.push({
      path: '[Content_Types].xml',
      isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${daftarSheet.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n  ')}
</Types>`,
    });

    berkas.push({
      path: '_rels/.rels',
      isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    });

    berkas.push({
      path: 'xl/workbook.xml',
      isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${daftarSheet.map((s, i) => `<sheet name="${escXml(s.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('\n    ')}
  </sheets>
</workbook>`,
    });

    berkas.push({
      path: 'xl/_rels/workbook.xml.rels',
      isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${daftarSheet.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n  ')}
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    });

    berkas.push({ path: 'xl/styles.xml', isi: buatStylesXml() });

    daftarSheet.forEach((s, i) => {
      berkas.push({ path: `xl/worksheets/sheet${i + 1}.xml`, isi: s.xml });
    });

    const zipBytes = kemasZipStore(berkas);
    const blob = new Blob([zipBytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    unduhBlob(blob, `${paket.namaFile || 'Laporan_Sakuin'}.xlsx`);
  }


  /* =====================================================================
     BAGIAN 3: GENERATOR PDF VEKTOR ASLI (.PDF — PDF-1.4 A4 MULTI-HALAMAN)
     ===================================================================== */

  const LEBAR_A4 = 595.28;
  const TINGGI_A4 = 841.89;
  const MARGIN_X = 38;
  const LEBAR_ISI = LEBAR_A4 - MARGIN_X * 2;
  const BATAS_BAWAH = 786;

  // Lebar proporsional karakter Helvetica (per 1000 unit em) untuk perataan kanan & bungkus teks presisi
  const LEBAR_KARAKTER = {
    ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191,
    '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278,
    ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015,
    'A': 667, 'B': 667, 'C': 722, 'D': 722, 'E': 667, 'F': 611, 'G': 778, 'H': 722,
    'I': 278, 'J': 500, 'K': 667, 'L': 556, 'M': 833, 'N': 722, 'O': 778, 'P': 667,
    'Q': 778, 'R': 722, 'S': 667, 'T': 611, 'U': 722, 'V': 667, 'W': 944, 'X': 667,
    'Y': 667, 'Z': 611, '[': 278, '\\': 278, ']': 278, '_': 556,
    'a': 556, 'b': 556, 'c': 500, 'd': 556, 'e': 556, 'f': 278, 'g': 556, 'h': 556,
    'i': 222, 'j': 222, 'k': 500, 'l': 222, 'm': 833, 'n': 556, 'o': 556, 'p': 556,
    'q': 556, 'r': 333, 's': 500, 't': 278, 'u': 556, 'v': 500, 'w': 722, 'x': 500,
    'y': 500, 'z': 500, '|': 260,
  };

  function normalisasiTeksPdf(teks) {
    return String(teks ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[−–—]/g, '-')
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/•/g, '-')
      .replace(/→/g, '->')
      .trim();
  }

  function escPdfLiteral(teks) {
    const s = normalisasiTeksPdf(teks);
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const kode = s.charCodeAt(i);
      const ch = s[i];
      if (ch === '\\' || ch === '(' || ch === ')') {
        out += '\\' + ch;
      } else if (kode >= 32 && kode <= 126) {
        out += ch;
      } else if (kode >= 160 && kode <= 255) {
        out += '\\' + kode.toString(8).padStart(3, '0');
      } else {
        out += '?';
      }
    }
    return out;
  }

  function ukurTeksPdf(teks, ukuran, tebal = false) {
    const s = normalisasiTeksPdf(teks);
    let total = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      const w = (ch >= '0' && ch <= '9') ? 556 : (LEBAR_KARAKTER[ch] ?? 556);
      total += w;
    }
    const faktor = tebal ? 1.04 : 1.0;
    return (total / 1000) * ukuran * faktor;
  }

  function bungkusTeksPdf(teks, lebarMaks, ukuran, tebal = false) {
    const bersih = normalisasiTeksPdf(teks);
    if (!bersih) return ['-'];
    if (ukurTeksPdf(bersih, ukuran, tebal) <= lebarMaks) return [bersih];

    const kataKata = bersih.split(/\s+/);
    const baris = [];
    let saatIni = '';

    const potongKataPanjang = kata => {
      let potongan = '';
      for (const ch of kata) {
        if (ukurTeksPdf(potongan + ch, ukuran, tebal) > lebarMaks && potongan) {
          baris.push(potongan);
          potongan = ch;
        } else {
          potongan += ch;
        }
      }
      return potongan;
    };

    kataKata.forEach(kata => {
      const kandidat = saatIni ? `${saatIni} ${kata}` : kata;
      if (ukurTeksPdf(kandidat, ukuran, tebal) <= lebarMaks) {
        saatIni = kandidat;
      } else {
        if (saatIni) baris.push(saatIni);
        saatIni = ukurTeksPdf(kata, ukuran, tebal) > lebarMaks ? potongKataPanjang(kata) : kata;
      }
    });
    if (saatIni) baris.push(saatIni);
    return baris.slice(0, 6);
  }

  function fmtAngkaPdf(n) {
    return Number(n).toFixed(2).replace(/\.00$/, '');
  }

  const WARNA_PDF = {
    emerald: [14 / 255, 107 / 255, 77 / 255],
    emeraldMuda: [234 / 255, 245 / 255, 240 / 255],
    emas: [201 / 255, 153 / 255, 58 / 255],
    emasMuda: [252 / 255, 248 / 255, 236 / 255],
    merah: [210 / 255, 48 / 255, 64 / 255],
    merahMuda: [253 / 255, 242 / 255, 243 / 255],
    putih: [1, 1, 1],
    zebra: [246 / 255, 250 / 255, 248 / 255],
    kartu: [248 / 255, 250 / 255, 249 / 255],
    garis: [215 / 255, 224 / 255, 219 / 255],
    teks: [31 / 255, 41 / 255, 55 / 255],
    abu: [100 / 255, 116 / 255, 125 / 255],
  };

  function rgbIsi(rgb) {
    return `${fmtAngkaPdf(rgb[0])} ${fmtAngkaPdf(rgb[1])} ${fmtAngkaPdf(rgb[2])} rg`;
  }

  function rgbGaris(rgb) {
    return `${fmtAngkaPdf(rgb[0])} ${fmtAngkaPdf(rgb[1])} ${fmtAngkaPdf(rgb[2])} RG`;
  }

  function kotakIsi(x, topY, w, h, warnaIsi, warnaGaris = null, tebalGaris = 0.6) {
    const py = TINGGI_A4 - topY - h;
    const cmd = [rgbIsi(warnaIsi)];
    if (warnaGaris) {
      cmd.push(rgbGaris(warnaGaris), `${fmtAngkaPdf(tebalGaris)} w`, `${fmtAngkaPdf(x)} ${fmtAngkaPdf(py)} ${fmtAngkaPdf(w)} ${fmtAngkaPdf(h)} re B`);
    } else {
      cmd.push(`${fmtAngkaPdf(x)} ${fmtAngkaPdf(py)} ${fmtAngkaPdf(w)} ${fmtAngkaPdf(h)} re f`);
    }
    return cmd.join('\n');
  }

  function garisDatar(x1, x2, topY, warna, tebal = 0.6) {
    const py = TINGGI_A4 - topY;
    return [
      rgbGaris(warna),
      `${fmtAngkaPdf(tebal)} w`,
      `${fmtAngkaPdf(x1)} ${fmtAngkaPdf(py)} m ${fmtAngkaPdf(x2)} ${fmtAngkaPdf(py)} l S`,
    ].join('\n');
  }

  function teksPdf(teks, x, topYBaseline, { font = 'F1', ukuran = 9.5, warna = WARNA_PDF.teks, rata = 'kiri', lebarKol = 0 } = {}) {
    const tebal = font === 'F2';
    let posX = x;
    if (rata === 'kanan' && lebarKol > 0) {
      posX = x + lebarKol - ukurTeksPdf(teks, ukuran, tebal);
    } else if (rata === 'tengah' && lebarKol > 0) {
      posX = x + Math.max(0, (lebarKol - ukurTeksPdf(teks, ukuran, tebal)) / 2);
    }
    const py = TINGGI_A4 - topYBaseline;
    return `BT /${font} ${fmtAngkaPdf(ukuran)} Tf ${rgbIsi(warna)} ${fmtAngkaPdf(posX)} ${fmtAngkaPdf(py)} Td (${escPdfLiteral(teks)}) Tj ET`;
  }

  function eksporKePdf(paket) {
    const halamanStream = [];
    let perintah = [];
    let y = 36;

    const bukaHalamanBaru = (judulLanjutan = '') => {
      if (perintah.length) halamanStream.push(perintah);
      perintah = [];
      y = 38;

      if (judulLanjutan) {
        perintah.push(
          kotakIsi(MARGIN_X, y, LEBAR_ISI, 22, WARNA_PDF.emeraldMuda),
          teksPdf(`SAKUIN  |  ${paket.judul} (Lanjutan)`, MARGIN_X + 10, y + 14.5, { font: 'F2', ukuran: 9, warna: WARNA_PDF.emerald }),
          teksPdf(`Periode: ${paket.periode}`, MARGIN_X + LEBAR_ISI - 190, y + 14.5, { font: 'F1', ukuran: 8.5, warna: WARNA_PDF.abu, rata: 'kanan', lebarKol: 180 })
        );
        y += 32;
      }
    };

    // --- HALAMAN 1: KOP DOKUMEN SAKUIN ---
    perintah.push(
      kotakIsi(MARGIN_X, y, LEBAR_ISI, 58, WARNA_PDF.emerald),
      kotakIsi(MARGIN_X, y + 55, LEBAR_ISI, 3, WARNA_PDF.emas),
      teksPdf('SAKUIN', MARGIN_X + 16, y + 23, { font: 'F2', ukuran: 16, warna: WARNA_PDF.putih }),
      teksPdf('Aplikasi Pencatat Keuangan Mahasiswa', MARGIN_X + 86, y + 22.5, { font: 'F1', ukuran: 9.5, warna: WARNA_PDF.emasMuda }),
      teksPdf(paket.judul.toUpperCase(), MARGIN_X + 16, y + 43, { font: 'F2', ukuran: 11.5, warna: WARNA_PDF.putih }),
      teksPdf(`Diunduh: ${waktuCetakLengkap()}`, MARGIN_X + LEBAR_ISI - 226, y + 23, { font: 'F1', ukuran: 8.5, warna: WARNA_PDF.putih, rata: 'kanan', lebarKol: 210 }),
      teksPdf(`Waktu: ${paket.periode}`, MARGIN_X + LEBAR_ISI - 226, y + 42, { font: 'F2', ukuran: 9, warna: WARNA_PDF.emasMuda, rata: 'kanan', lebarKol: 210 })
    );
    y += 66;

    // Baris Identitas Akun & Filter
    perintah.push(
      kotakIsi(MARGIN_X, y, LEBAR_ISI, 24, WARNA_PDF.kartu, WARNA_PDF.garis, 0.6),
      teksPdf(`Akun: ${identitasPengguna()}`, MARGIN_X + 12, y + 15.5, { font: 'F2', ukuran: 8.8, warna: WARNA_PDF.teks }),
      teksPdf(`Filter: ${paket.filterLabel}`, MARGIN_X + LEBAR_ISI - 222, y + 15.5, { font: 'F1', ukuran: 8.8, warna: WARNA_PDF.abu, rata: 'kanan', lebarKol: 210 })
    );
    y += 34;

    // --- KARTU RINGKASAN KPI ---
    if (Array.isArray(paket.ringkasan) && paket.ringkasan.length) {
      const jmlKartu = paket.ringkasan.length;
      const celah = 8;
      const lebarKartu = (LEBAR_ISI - celah * (jmlKartu - 1)) / jmlKartu;
      const tinggiKartu = 50;

      paket.ringkasan.forEach((item, idx) => {
        const kx = MARGIN_X + idx * (lebarKartu + celah);
        const aksen = item.warna === 'merah'
          ? WARNA_PDF.merah
          : item.warna === 'emas'
            ? WARNA_PDF.emas
            : WARNA_PDF.emerald;
        const latar = item.warna === 'merah'
          ? WARNA_PDF.merahMuda
          : item.warna === 'emas'
            ? WARNA_PDF.emasMuda
            : WARNA_PDF.emeraldMuda;
        const teksNilai = formatNilaiTeks(item.nilai, item.format || 'rupiah');

        perintah.push(
          kotakIsi(kx, y, lebarKartu, tinggiKartu, latar, WARNA_PDF.garis, 0.5),
          kotakIsi(kx, y, lebarKartu, 3, aksen),
          teksPdf(item.label, kx + 9, y + 18, { font: 'F1', ukuran: 8, warna: WARNA_PDF.abu }),
          teksPdf(teksNilai, kx + 9, y + 37, { font: 'F2', ukuran: jmlKartu >= 4 ? 10.2 : 11.5, warna: item.warna === 'emas' ? WARNA_PDF.teks : aksen })
        );
      });
      y += tinggiKartu + 12;
    }

    // --- KOTAK PENJELASAN ARTI ANGKA ---
    if (Array.isArray(paket.catatan) && paket.catatan.length) {
      const barisKet = [];
      paket.catatan.forEach(ket => {
        bungkusTeksPdf(`- ${ket}`, LEBAR_ISI - 22, 8).forEach(b => barisKet.push(b));
      });
      const tinggiKet = barisKet.length * 10.5 + 11;
      perintah.push(kotakIsi(MARGIN_X, y, LEBAR_ISI, tinggiKet, WARNA_PDF.emasMuda, WARNA_PDF.garis, 0.5));
      barisKet.forEach((b, idxB) => {
        perintah.push(teksPdf(b, MARGIN_X + 11, y + 13 + idxB * 10.5, { font: 'F1', ukuran: 8, warna: WARNA_PDF.teks }));
      });
      y += tinggiKet + 14;
    }

    // --- TABEL-TABEL LAPORAN ---
    paket.tabel.forEach((tbl, indeksTabel) => {
      if (indeksTabel > 0) y += 8;
      if (y + 62 > BATAS_BAWAH) bukaHalamanBaru(tbl.judul);

      if (tbl.judul) {
        perintah.push(
          teksPdf(tbl.judul, MARGIN_X, y + 11, { font: 'F2', ukuran: 10.5, warna: WARNA_PDF.emerald })
        );
        y += 17;
      }

      // Hitung proporsi lebar tiap kolom agar pas di LEBAR_ISI
      const totalBobot = tbl.kolom.reduce((n, k) => n + (k.lebar || 12), 0);
      const lebarKolPt = tbl.kolom.map(k => ((k.lebar || 12) / totalBobot) * LEBAR_ISI);

      const gambarHeaderTabel = () => {
        const hHeader = 23;
        perintah.push(kotakIsi(MARGIN_X, y, LEBAR_ISI, hHeader, WARNA_PDF.emerald));
        let kolX = MARGIN_X;
        tbl.kolom.forEach((k, i) => {
          perintah.push(
            teksPdf(k.judul, kolX + 6, y + 15, {
              font: 'F2',
              ukuran: 8.5,
              warna: WARNA_PDF.putih,
              rata: k.rata || 'kiri',
              lebarKol: lebarKolPt[i] - 12,
            })
          );
          kolX += lebarKolPt[i];
        });
        y += hHeader;
      };

      gambarHeaderTabel();

      // Baris isi tabel
      tbl.baris.forEach((baris, idxBaris) => {
        const selBungkus = tbl.kolom.map((k, idxKol) => {
          const mentah = baris[idxKol];
          const teksSel = (k.format === 'rupiah' || k.format === 'rupiah_mutasi')
            ? formatNilaiTeks(mentah, k.format)
            : String(mentah ?? '-');
          return bungkusTeksPdf(teksSel, Math.max(24, lebarKolPt[idxKol] - 12), 8.6, Boolean(k.format));
        });

        const maksBarisTeks = Math.max(1, ...selBungkus.map(b => b.length));
        const tinggiBaris = Math.max(20, maksBarisTeks * 11 + 8);

        if (y + tinggiBaris > BATAS_BAWAH) {
          bukaHalamanBaru(tbl.judul);
          gambarHeaderTabel();
        }

        if (idxBaris % 2 === 1) {
          perintah.push(kotakIsi(MARGIN_X, y, LEBAR_ISI, tinggiBaris, WARNA_PDF.zebra));
        }
        perintah.push(garisDatar(MARGIN_X, MARGIN_X + LEBAR_ISI, y + tinggiBaris, WARNA_PDF.garis, 0.45));

        let kolX = MARGIN_X;
        tbl.kolom.forEach((k, idxKol) => {
          const mentah = baris[idxKol];
          let warnaSel = WARNA_PDF.teks;
          let fontSel = 'F1';

          if (k.format === 'rupiah') {
            fontSel = 'F2';
            if (k.warna === 'hijau') warnaSel = WARNA_PDF.emerald;
            else if (k.warna === 'merah') warnaSel = WARNA_PDF.merah;
          } else if (k.format === 'rupiah_mutasi') {
            fontSel = 'F2';
            warnaSel = Number(mentah) >= 0 ? WARNA_PDF.emerald : WARNA_PDF.merah;
          }

          selBungkus[idxKol].forEach((barisTeks, idxSub) => {
            perintah.push(
              teksPdf(barisTeks, kolX + 6, y + 13 + idxSub * 11, {
                font: fontSel,
                ukuran: 8.6,
                warna: warnaSel,
                rata: k.rata || 'kiri',
                lebarKol: lebarKolPt[idxKol] - 12,
              })
            );
          });
          kolX += lebarKolPt[idxKol];
        });

        y += tinggiBaris;
      });

      // Baris Total tabel
      if (Array.isArray(tbl.total) && tbl.total.length) {
        const tinggiTotal = 23;
        if (y + tinggiTotal > BATAS_BAWAH) {
          bukaHalamanBaru(tbl.judul);
          gambarHeaderTabel();
        }
        perintah.push(
          kotakIsi(MARGIN_X, y, LEBAR_ISI, tinggiTotal, WARNA_PDF.emeraldMuda),
          garisDatar(MARGIN_X, MARGIN_X + LEBAR_ISI, y, WARNA_PDF.emerald, 0.9),
          garisDatar(MARGIN_X, MARGIN_X + LEBAR_ISI, y + tinggiTotal, WARNA_PDF.emerald, 1.1)
        );

        let kolX = MARGIN_X;
        tbl.kolom.forEach((k, idxKol) => {
          const nilai = tbl.total[idxKol];
          if (nilai !== undefined && nilai !== '') {
            const adalahUang = typeof nilai === 'number' && (k.format === 'rupiah' || k.format === 'rupiah_mutasi');
            const teksTampil = adalahUang
              ? formatNilaiTeks(nilai, k.format === 'rupiah_mutasi' ? 'rupiah_selisih' : 'rupiah')
              : String(nilai);
            const warnaTot = (k.format === 'rupiah_mutasi' && Number(nilai) < 0) || k.warna === 'merah'
              ? WARNA_PDF.merah
              : WARNA_PDF.emerald;

            perintah.push(
              teksPdf(teksTampil, kolX + 6, y + 15, {
                font: 'F2',
                ukuran: 8.8,
                warna: adalahUang ? warnaTot : WARNA_PDF.teks,
                rata: k.rata || 'kiri',
                lebarKol: lebarKolPt[idxKol] - 12,
              })
            );
          }
          kolX += lebarKolPt[idxKol];
        });
        y += tinggiTotal;
      }
    });

    if (perintah.length) halamanStream.push(perintah);

    // Tambahkan footer nomor halaman ke semua halaman
    const totalHal = halamanStream.length;
    halamanStream.forEach((daftarCmd, idx) => {
      daftarCmd.push(
        garisDatar(MARGIN_X, MARGIN_X + LEBAR_ISI, 800, WARNA_PDF.garis, 0.5),
        teksPdf('Diunduh dari aplikasi Sakuin', MARGIN_X, 814, { font: 'F3', ukuran: 8, warna: WARNA_PDF.abu }),
        teksPdf(`Halaman ${idx + 1} dari ${totalHal}`, MARGIN_X + LEBAR_ISI - 120, 814, { font: 'F2', ukuran: 8, warna: WARNA_PDF.abu, rata: 'kanan', lebarKol: 120 })
      );
    });

    // Rakit struktur objek biner PDF-1.4
    // Objek 1: Catalog, 2: Pages, 3..5: Font Helvetica, 6: Info, 7+: Stream & Page tiap halaman
    const objek = [];
    const idHalaman = [];

    halamanStream.forEach((_, idx) => {
      idHalaman.push(7 + idx * 2 + 1);
    });

    objek[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objek[2] = `<< /Type /Pages /Kids [ ${idHalaman.map(id => `${id} 0 R`).join(' ')} ] /Count ${totalHal} >>`;
    objek[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objek[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    objek[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>';
    objek[6] = `<< /Title (${escPdfLiteral(paket.judul + ' - Sakuin')}) /Creator (Sakuin Web App) /Producer (Sakuin PDF Engine) >>`;

    halamanStream.forEach((daftarCmd, idx) => {
      const idStream = 7 + idx * 2;
      const idPage = idStream + 1;
      const isiStream = daftarCmd.join('\n');
      objek[idStream] = `<< /Length ${isiStream.length} >>\nstream\n${isiStream}\nendstream`;
      objek[idPage] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LEBAR_A4} ${TINGGI_A4}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${idStream} 0 R >>`;
    });

    const potongan = ['%PDF-1.4\n'];
    let panjangByte = potongan[0].length;
    const offsetObjek = [0];

    for (let id = 1; id < objek.length; id++) {
      offsetObjek[id] = panjangByte;
      const blok = `${id} 0 obj\n${objek[id]}\nendobj\n`;
      potongan.push(blok);
      panjangByte += blok.length;
    }

    const posisiXref = panjangByte;
    let xref = `xref\n0 ${objek.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objek.length; id++) {
      xref += `${String(offsetObjek[id]).padStart(10, '0')} 00000 n \n`;
    }
    potongan.push(xref);

    const trailer = `trailer\n<< /Size ${objek.length} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${posisiXref}\n%%EOF`;
    potongan.push(trailer);

    // Seluruh stream telah diamankan ke karakter ASCII 7-bit + escape oktal WinAnsi
    const pdfAscii = potongan.join('');
    const pdfBytes = new Uint8Array(pdfAscii.length);
    for (let i = 0; i < pdfAscii.length; i++) {
      pdfBytes[i] = pdfAscii.charCodeAt(i) & 0xFF;
    }

    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    unduhBlob(blob, `${paket.namaFile || 'Laporan_Sakuin'}.pdf`);
  }

  window.eksporKeExcel = eksporKeExcel;
  window.eksporKePdf = eksporKePdf;
})();
