/**
 * Audit 5R & GMP — Tahap 2: Laporan resmi Excel per area per bulan (+ hasil penilaian kedua, Tahap 3).
 *
 * Alur: data Temuan/Sesi -> Google Sheet sementara (6 sheet, foto pertama di dalam sel, 2 grafik)
 *       -> ekspor .xlsx -> salinan disimpan di folder Drive "Laporan" -> file dikirim ke HP.
 * Semua auditor boleh membuat laporan. Tester memakai data uji dan folder "Laporan Uji".
 */

const PREDIKAT = ['Baik Sekali', 'Baik', 'Cukup', 'Perlu Perbaikan'];
const URUT_TK = ['Kritis', 'Serius', 'Major', 'Minor'];
const KELOMPOK = ['Fasilitas', 'Sistem', 'SDM'];
const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September',
  'Oktober', 'November', 'Desember'];
const L_NAVY = '#1F3864';
const L_GREY = '#595959';
const L_TK = { Kritis: ['#FFC7CE', '#C00000'], Serius: ['#FCE4D6', '#ED7D31'], Major: ['#FFF2CC', '#BF8F00'], Minor: ['#E2EFDA', '#548235'] };
const SITE_KEY = 'Nama pabrik / site';

/** Predikat persis seperti contoh laporan: turun satu tingkat bila ada temuan Kritis. */
function predikat_(poin, kritis) {
  let i = poin >= 95 ? 0 : poin >= 90 ? 1 : poin >= 85 ? 2 : 3;
  if (kritis > 0) i = Math.min(3, i + 1);
  return PREDIKAT[i];
}

/* ================================================================== */
/* PENGATURAN (nama pabrik / site)                                     */
/* ================================================================== */

function setSheetName_(user) { return user && user.tester ? 'Pengaturan Uji' : 'Pengaturan'; }

function getSetting_(user, key) {
  const sh = ss_().getSheetByName(setSheetName_(user));
  if (!sh) return '';
  const row = sh.getDataRange().getValues().find(function (r) { return r[0] === key; });
  return row ? String(row[1] || '') : '';
}

function setSetting_(user, key, value) {
  const sh = ensureSheet_(ss_(), setSheetName_(user), ['Kunci', 'Nilai'], function (s) {
    s.setColumnWidth(1, 180); s.setColumnWidth(2, 360);
    if (user && user.tester) tabUji_(s);
  });
  const vals = sh.getDataRange().getValues();
  const i = vals.findIndex(function (r) { return r[0] === key; });
  if (i > 0) sh.getRange(i + 1, 2).setValue(value);
  else sh.appendRow([key, value]);
}

/* ================================================================== */
/* DATA LAPORAN                                                        */
/* ================================================================== */

function laporanData_(user, area, bulan) {
  if (!/^\d{4}-\d{2}$/.test(bulan || '')) throw new Error('Bulan tidak valid.');
  const m = readMaster_(true, user);
  const ar = m.areas.find(function (a) { return a.nama === area; });
  if (!ar) throw new Error('Area tidak dikenal: ' + area);

  const rows = temuanRows_(user, area, bulan);
  rows.forEach(function (r) {
    r.fotoId = r.fotoIds[0] || '';
    r.fotoSesudahId = r.sesudah.length ? r.sesudah[0].fileId : '';
  });
  rows.sort(function (a, b) { return a.tgl - b.tgl || a.kode.localeCompare(b.kode); });
  rows.forEach(function (r, i) { r.no = i + 1; });

  // Tanggal kunjungan: dari sheet Sesi (kunjungan tanpa temuan tetap terhitung).
  const tglSet = {};
  const ss = sesiSheet_(user);
  if (ss.getLastRow() > 1) {
    ss.getRange(2, 1, ss.getLastRow() - 1, HEADER.SESI.length).getValues().forEach(function (r) {
      if (r[C.SESI['Area'] - 1] === area && bulanOf_(r[C.SESI['Bulan'] - 1]) === bulan && r[C.SESI['Mulai'] - 1]) {
        tglSet[fmt_(tanggal_(r[C.SESI['Mulai'] - 1]), 'yyyy-MM-dd')] = true;
      }
    });
  }
  rows.forEach(function (r) { tglSet[fmt_(r.tgl, 'yyyy-MM-dd')] = true; });
  const tanggal = Object.keys(tglSet).sort().map(function (s) { return tanggal_(s); });

  const cnt = {};
  URUT_TK.forEach(function (k) { cnt[k] = rows.filter(function (r) { return r.kategori === k; }).length; });
  const aspek = {};
  ASPEK_5R.forEach(function (a) { aspek[a] = rows.filter(function (r) { return r.aspek === a; }).length; });
  const n = rows.length;
  const poin = 100 - n * POIN_PER_TEMUAN;
  const auditors = [];
  rows.forEach(function (r) { if (auditors.indexOf(r.auditor) < 0) auditors.push(r.auditor); });
  const nilaiSet = {};
  rows.forEach(function (r) { if (r.tglNilai) nilaiSet[fmt_(r.tglNilai, 'yyyy-MM-dd')] = true; });
  const y = Number(bulan.slice(0, 4)), mo = Number(bulan.slice(5, 7));
  return {
    area: area, pic: ar.pic, bulan: bulan, bulanLabel: BULAN_ID[mo - 1] + ' ' + y, site: getSetting_(user, SITE_KEY),
    rows: rows, n: n, cnt: cnt, aspek: aspek, poin: poin, predikat: predikat_(poin, cnt.Kritis),
    tanggal: tanggal, auditors: auditors, standar: m.standar,
    akhir: akhir_(rows), tglNilai: Object.keys(nilaiSet).sort().map(function (s) { return tanggal_(s); })
  };
}

/** Tanggal saja (tanpa jam), zona waktu Jakarta. */
function tanggal_(v) {
  const s = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : fmt_(v instanceof Date ? v : new Date(v), 'yyyy-MM-dd');
  return new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
}

/** +1 bulan; 31 Jan -> 28/29 Feb (tidak melompat ke Maret). */
function tambahBulan_(d) {
  const y = d.getFullYear(), m = d.getMonth() + 1;
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(d.getDate(), last));
}

/** Pratinjau di aplikasi (tanpa membuat file). */
function laporanInfo_(user, d) {
  const x = laporanData_(user, d.area, d.bulan);
  return { area: x.area, pic: x.pic, bulan: x.bulan, bulanLabel: x.bulanLabel, site: x.site, n: x.n, cnt: x.cnt,
    poin: x.poin, predikat: x.predikat, tanggal: x.tanggal.map(function (t) { return fmt_(t, 'yyyy-MM-dd'); }), akhir: x.akhir };
}

/* ================================================================== */
/* MEMBUAT LAPORAN                                                     */
/* ================================================================== */

function laporanBuat_(user, d) {
  const x = laporanData_(user, d.area, d.bulan);
  const fileName = (user.tester ? 'UJI_' : '') + 'Laporan_Audit_5R_GMP_' + safeName_(x.area) + '_' + x.bulan + '.xlsx';

  const tmp = SpreadsheetApp.create('(sementara) ' + fileName.replace(/\.xlsx$/, ''));
  const tmpFile = DriveApp.getFileById(tmp.getId());
  try {
    tmpFile.moveTo(laporanFolder_(user));
    tmp.setSpreadsheetTimeZone(Session.getScriptTimeZone());
    const sheets = {
      ring: tmp.getSheets()[0].setName('Ringkasan Eksekutif'),
      temuan: tmp.insertSheet('Temuan'),
      prio: tmp.insertSheet('Prioritas Perbaikan'),
      rekap: tmp.insertSheet('Rekap & Penilaian'),
      std: tmp.insertSheet('Standar 5R & GMP'),
      metode: tmp.insertSheet('Metode Penilaian')
    };
    const ringPos = sheetRingkasan_(sheets.ring, x);
    sheetTemuan_(sheets.temuan, x);
    sheetPrioritas_(sheets.prio, x);
    const rekapPos = sheetRekap_(sheets.rekap, x);
    sheetStandar_(sheets.std, x);
    sheetMetode_(sheets.metode);
    grafik_(sheets.ring, ringPos, sheets.rekap, rekapPos);
    tmp.getSheets().forEach(function (s) { s.setHiddenGridlines(true); });
    tmp.setActiveSheet(sheets.ring);
    SpreadsheetApp.flush();

    const res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + tmp.getId() + '/export?format=xlsx', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) throw new Error('Gagal mengekspor laporan ke Excel (kode ' + res.getResponseCode() + '). Coba lagi.');
    const blob = res.getBlob().setName(fileName)
      .setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    // Salinan di Drive: laporan lama dengan nama sama dibuang ke sampah (bisa dipulihkan 30 hari).
    const folder = laporanFolder_(user);
    withLock_(function () {
      const it = folder.getFilesByName(fileName);
      while (it.hasNext()) it.next().setTrashed(true);
      folder.createFile(blob);
    });
    log_(user, 'Buat laporan', x.area + ' ' + x.bulan, x.n + ' temuan · poin ' + x.poin + ' · ' + x.predikat);
    return { nama: fileName, b64: Utilities.base64Encode(blob.getBytes()), n: x.n, poin: x.poin, predikat: x.predikat };
  } finally {
    try { tmpFile.setTrashed(true); } catch (e) { /* abaikan */ }
  }
}

function laporanFolder_(user) {
  const root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  const name = user.tester ? 'Laporan Uji' : 'Laporan';
  const it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

/* ---------------- alat bantu format ---------------- */

function lBox_(rg) {
  return rg.setBorder(true, true, true, true, true, true, '#BFBFBF', SpreadsheetApp.BorderStyle.SOLID);
}
function lTitle_(sh, t, sub) {
  sh.getRange('A1').setValue(t).setFontWeight('bold').setFontSize(16).setFontColor(L_NAVY);
  if (sub) sh.getRange('A2').setValue(sub).setFontColor(L_GREY).setFontStyle('italic');
}
function lSec_(sh, r, c, t) {
  sh.getRange(r, c).setValue(t).setFontWeight('bold').setFontSize(12).setFontColor(L_NAVY);
}
function lHead_(sh, r, c, labels) {
  const rg = sh.getRange(r, c, 1, labels.length);
  rg.setValues([labels]).setBackground(L_NAVY).setFontColor('#FFFFFF').setFontWeight('bold')
    .setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);
  return lBox_(rg);
}
/** Tabel isi: nilai + garis + rata atas + wrap. */
function lTable_(sh, r, c, rows) {
  if (!rows.length) return null;
  const rg = sh.getRange(r, c, rows.length, rows[0].length);
  rg.setValues(rows).setVerticalAlignment('top').setWrap(true);
  return lBox_(rg);
}
/** Warnai sel tingkat temuan (Kritis/Serius/Major/Minor) dalam satu kolom. */
function lTk_(sh, r, c, kats) {
  if (!kats.length) return;
  sh.getRange(r, c, kats.length, 1)
    .setBackgrounds(kats.map(function (k) { return [(L_TK[k] || ['#FFFFFF'])[0]]; }))
    .setFontColors(kats.map(function (k) { return [(L_TK[k] || ['', '#000000'])[1]]; }))
    .setFontWeight('bold').setHorizontalAlignment('center');
}
function lWidths_(sh, chars) {
  chars.forEach(function (w, i) { sh.setColumnWidth(i + 1, Math.round(w * 7 + 5)); });
}
/** Isi sel kiri-atas saja, lalu gabungkan (sel lain dibiarkan kosong). */
function lMerge_(rg, value) {
  rg.getCell(1, 1).setValue(value);
  return rg.merge().setWrap(true);
}
function lCenter_(sh, r, c, nr, nc) { if (nr > 0) sh.getRange(r, c, nr, nc).setHorizontalAlignment('center'); }
const D_FMT = 'dd-mm-yyyy';

/* ---------------- 1. Ringkasan Eksekutif ---------------- */

function sheetRingkasan_(sh, x) {
  lWidths_(sh, [2, 30, 14, 18, 16, 14, 10, 10, 14, 14]);
  lTitle_(sh, 'LAPORAN AUDIT 5R DAN GMP', 'Ringkasan Eksekutif untuk Manajemen');
  lSec_(sh, 4, 2, 'Identitas Audit');
  const tglTxt = x.tanggal.length
    ? x.tanggal.map(function (t) { return fmt_(t, 'dd-MM-yyyy'); }).join(', ') + '  (' + x.tanggal.length + ' kunjungan)'
    : 'Belum ada kunjungan';
  const last = x.tanggal.length ? x.tanggal[x.tanggal.length - 1] : null;
  const ident = [
    ['Nama pabrik / site', x.site || '(belum diatur Ketua)'],
    ['Area yang diaudit', x.area], ['PIC area', x.pic || '-'], ['Periode', x.bulanLabel],
    ['Tanggal audit', tglTxt], ['Auditor', x.auditors.join(', ') || '-'],
    ['Tanggal penilaian kedua', x.tglNilai.length
      ? x.tglNilai.map(function (t) { return fmt_(t, 'dd-MM-yyyy'); }).join(', ')
      : last ? fmt_(tambahBulan_(last), 'dd-MM-yyyy') + ' (rencana: 1 bulan setelah audit terakhir)' : '-']
  ];
  sh.getRange(5, 2, ident.length, 2).setValues(ident);
  sh.getRange(5, 2, ident.length, 1).setFontWeight('bold');
  ident.forEach(function (_, i) { sh.getRange(5 + i, 3, 1, 6).merge(); });

  const r0 = 13;
  lSec_(sh, r0, 2, 'Hasil Penilaian');
  lHead_(sh, r0 + 1, 2, ['Penilaian', 'Poin', 'Predikat', 'Jumlah temuan']);
  const ak = x.akhir;
  lTable_(sh, r0 + 2, 2, [['Audit pertama (Poin Awal)', x.poin, x.predikat, x.n],
    ['Penilaian kedua (Poin Akhir)', ak.tampil ? ak.poin : 'Menunggu', ak.tampil ? ak.predikat + (ak.final ? '' : ' (sementara)') : '', ak.tampil ? ak.nd + ' Not Done' : '']]);
  sh.getRange(r0 + 2, 3, 2, 1).setNumberFormat('0.0').setFontWeight('bold').setFontColor(L_NAVY);
  sh.getRange(r0 + 2, 4, 2, 1).setFontWeight('bold');
  lCenter_(sh, r0 + 2, 3, 2, 3);
  sh.getRange(r0 + 4, 2).setValue('Status penilaian kedua: ' + statusNilai_(x)).setFontColor(L_GREY).setFontStyle('italic');

  const r1 = r0 + 6;
  lSec_(sh, r1, 2, 'Jumlah temuan per tingkat (GMP)');
  lSec_(sh, r1, 6, 'Jumlah temuan per aspek 5R');
  lHead_(sh, r1 + 1, 2, ['Tingkat', 'Jumlah', 'Not Done']);
  lTable_(sh, r1 + 2, 2, URUT_TK.map(function (k) { return [k, x.cnt[k], ak.tampil ? ak.ndPer[k] : '']; })
    .concat([['Total', x.n, ak.tampil ? ak.nd : '']]));
  lTk_(sh, r1 + 2, 2, URUT_TK);
  sh.getRange(r1 + 6, 2, 1, 3).setFontWeight('bold');
  lCenter_(sh, r1 + 2, 3, 5, 2);
  lHead_(sh, r1 + 1, 6, ['Aspek', 'Jumlah', '%']);
  lTable_(sh, r1 + 2, 6, ASPEK_5R.map(function (a) { return [a, x.aspek[a], x.n ? x.aspek[a] / x.n : 0]; })
    .concat([['Total', x.n, x.n ? 1 : 0]]));
  sh.getRange(r1 + 2, 8, 6, 1).setNumberFormat('0%');
  sh.getRange(r1 + 7, 6, 1, 3).setFontWeight('bold');
  lCenter_(sh, r1 + 2, 7, 6, 2);

  const rc = r1 + 10;            // tempat 2 grafik (±16 baris)
  const r2 = rc + 17;
  lSec_(sh, r2, 2, '5 Prioritas Perbaikan Teratas');
  lHead_(sh, r2 + 1, 2, ['No', 'Tingkat', 'Kriteria Standar', 'Uraian Temuan', '', 'Batas Waktu', '', 'PIC']);
  sh.getRange(r2 + 1, 5, 1, 2).merge(); sh.getRange(r2 + 1, 7, 1, 2).merge();
  const prio = prioritas_(x.rows).slice(0, 5);
  if (prio.length) {
    lTable_(sh, r2 + 2, 2, prio.map(function (r, i) { return [i + 1, r.kategori, r.scope, r.uraian, '', r.bw, '', x.pic]; }));
    lTk_(sh, r2 + 2, 3, prio.map(function (r) { return r.kategori; }));
    prio.forEach(function (_, i) {
      sh.getRange(r2 + 2 + i, 5, 1, 2).merge(); sh.getRange(r2 + 2 + i, 7, 1, 2).merge();
      sh.setRowHeight(r2 + 2 + i, 58);
    });
    sh.getRange(r2 + 2, 7, prio.length, 1).setNumberFormat(D_FMT);
    lCenter_(sh, r2 + 2, 2, prio.length, 1); lCenter_(sh, r2 + 2, 7, prio.length, 1);
  } else {
    sh.getRange(r2 + 2, 2).setValue('Tidak ada temuan.').setFontColor(L_GREY).setFontStyle('italic');
  }

  const r3 = r2 + 8;
  lSec_(sh, r3, 2, 'Kesimpulan');
  lMerge_(sh.getRange(r3 + 1, 2, 4, 9), kesimpulan_(x)).setVerticalAlignment('top');
  for (let k = 0; k < 4; k++) sh.setRowHeight(r3 + 1 + k, 24);
  lSec_(sh, r3 + 6, 2, 'Catatan auditor (opsional)');
  lBox_(sh.getRange(r3 + 7, 2, 3, 9).merge()).setVerticalAlignment('top').setWrap(true);
  return { tkRow: r1 + 2, chartRow: rc };
}

/** Kalimat status penilaian kedua. */
function statusNilai_(x) {
  const a = x.akhir;
  if (!x.n) return 'Tidak ada temuan.';
  if (!a.dinilai) return 'Belum dilakukan.';
  if (a.open) return 'Sebagian: ' + a.dinilai + ' dari ' + x.n + ' temuan sudah dinilai.';
  const extRows = x.rows.filter(function (r) { return r.bb; });
  let s = (a.final ? 'Selesai. ' : 'Hampir selesai. ') + a.done + ' Done, ' + (a.nd - a.ext) + ' Not Done';
  if (a.ext) {
    s += ', ' + a.ext + ' diperpanjang menunggu penilaian ulang (batas ' + x.rows.filter(function (r) { return r.status === 'Diperpanjang'; })
      .map(function (r) { return fmt_(r.bb, 'dd-MM-yyyy'); }).filter(function (v, i, arr) { return arr.indexOf(v) === i; }).join(', ') + ')';
  }
  if (a.final && extRows.length) s += ' (' + extRows.length + ' temuan sempat diperpanjang 30 hari)';
  return s + '.';
}

function kesimpulan_(x) {
  const c = x.cnt;
  let s = 'Audit 5R dan GMP di ' + x.area + ' periode ' + x.bulanLabel + ' (' + x.tanggal.length + ' kunjungan) mencatat ' + x.n + ' temuan';
  if (!x.n) return s + ' dengan Poin Awal ' + x.poin.toFixed(1).replace('.', ',') + ' dan predikat ' + x.predikat + '. Kondisi area sesuai standar; pertahankan.';
  s += ' (' + c.Kritis + ' Kritis, ' + c.Serius + ' Serius, ' + c.Major + ' Major, ' + c.Minor + ' Minor) dengan Poin Awal '
    + x.poin.toFixed(1).replace('.', ',') + ' dan predikat ' + x.predikat + '. ';
  const top = ASPEK_5R.reduce(function (a, b) { return x.aspek[b] > x.aspek[a] ? b : a; });
  s += 'Aspek 5R dengan temuan terbanyak adalah ' + top + ' (' + Math.round(x.aspek[top] / x.n * 100) + '%). ';
  if (c.Kritis) s += 'Terdapat temuan Kritis sehingga predikat diturunkan satu tingkat. ';
  s += (c.Kritis + c.Serius)
    ? 'Manajemen disarankan memprioritaskan penyelesaian ' + (c.Kritis + c.Serius) + ' temuan Kritis dan Serius terlebih dahulu, kemudian Major dan Minor, seluruhnya paling lambat 1 bulan setelah tanggal audit.'
    : 'Tidak ada temuan Kritis maupun Serius. Perbaikan temuan Major dan Minor diselesaikan paling lambat 1 bulan setelah tanggal audit.';
  const a = x.akhir;
  if (a.tampil) {
    const sisa = x.rows.filter(function (r) { return r.status !== 'Done'; });
    s += ' Pada penilaian kedua ' + a.done + ' temuan sudah diperbaiki (Done) dan ' + a.nd + ' belum'
      + (a.ext ? ' (termasuk ' + a.ext + ' yang diperpanjang 30 hari)' : '') + ', sehingga Poin Akhir '
      + a.poin.toFixed(1).replace('.', ',') + ' dengan predikat ' + a.predikat + (a.final ? '' : ' (sementara)') + '.';
    const kritisSerius = sisa.filter(function (r) { return r.kategori === 'Kritis' || r.kategori === 'Serius'; }).length;
    if (sisa.length) {
      s += (kritisSerius ? ' Masih ada ' + kritisSerius + ' temuan Kritis/Serius yang belum selesai.' : ' Seluruh temuan Kritis dan Serius sudah selesai.')
        + ' Sisa ' + sisa.length + ' temuan (' + sisa.map(function (r) { return r.scope; }).join(', ') + ') perlu ditindaklanjuti PIC area.';
    } else {
      s += ' Seluruh temuan sudah diperbaiki.';
    }
  }
  return s;
}

function prioritas_(rows) {
  return rows.slice().sort(function (a, b) { return URUT_TK.indexOf(a.kategori) - URUT_TK.indexOf(b.kategori) || a.no - b.no; });
}

/* ---------------- 2. Temuan (foto pertama di dalam sel) ---------------- */

function sheetTemuan_(sh, x) {
  const cols = [['No', 5], ['Foto', 26], ['Foto Sesudah', 26], ['Kriteria Standar', 30], ['Nilai Temuan', 11], ['Kelompok', 11],
    ['Aspek 5R', 10], ['Uraian Temuan', 40], ['Rekomendasi Perbaikan', 34], ['PIC / Departemen', 16], ['Tanggal Audit', 12],
    ['Batas Waktu', 12], ['Batas Waktu Perpanjangan', 13], ['Auditor', 12], ['Status', 12], ['Tanggal Penilaian', 12],
    ['Penilai', 12], ['Catatan Penilaian', 30], ['Kode Temuan', 18]];
  lWidths_(sh, cols.map(function (c) { return c[1]; }));
  lTitle_(sh, 'DAFTAR TEMUAN AUDIT 5R DAN GMP', (x.site ? x.site + '  |  ' : '') + x.area + '  |  ' + x.bulanLabel);
  sh.getRange('A3').setValue('Dibuat otomatis dari aplikasi. Kolom Rekomendasi Perbaikan dapat diisi manual. Status, foto sesudah, dan perpanjangan diisi dari penilaian kedua di aplikasi. Foto lain tersimpan di Google Drive.')
    .setFontColor(L_GREY).setFontStyle('italic');
  lHead_(sh, 5, 1, cols.map(function (c) { return c[0]; }));
  sh.setRowHeight(5, 36);
  sh.setFrozenRows(5);
  const n = x.rows.length;
  if (!n) { sh.getRange(6, 1).setValue('Tidak ada temuan pada periode ini.').setFontStyle('italic'); return; }

  lTable_(sh, 6, 1, x.rows.map(function (r) {
    return [r.no, '', r.fotoSesudahId ? '' : '-', r.scopeId + ' - ' + r.scope, r.kategori, r.kelompok, r.aspek, r.uraian, '', x.pic,
      r.tgl, r.bw, r.bb || '-', r.auditor, r.status, r.tglNilai ? tanggal_(r.tglNilai) : '', r.penilai, r.catatan, r.kode];
  }));
  lTk_(sh, 6, 5, x.rows.map(function (r) { return r.kategori; }));
  sh.getRange(6, 11, n, 3).setNumberFormat(D_FMT);
  sh.getRange(6, 16, n, 1).setNumberFormat(D_FMT);
  [1, 3, 6, 7, 11, 12, 13, 14, 15, 16, 17].forEach(function (c) { lCenter_(sh, 6, c, n, 1); });
  sh.getRange(6, 2, n, 2).setVerticalAlignment('middle').setHorizontalAlignment('center');
  sh.setRowHeights(6, n, 135);

  const status = sh.getRange(6, 15, n, 1);
  status.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Open', 'Done', 'Not Done', 'Diperpanjang'], true).build());
  sh.setConditionalFormatRules(statusRules_(status));
  sh.getRange(5, 1, n + 1, cols.length).createFilter();

  x.rows.forEach(function (r, i) {
    selFoto_(sh.getRange(6 + i, 2), r.fotoId, r.kode + ' foto 1');
    if (r.fotoSesudahId) selFoto_(sh.getRange(6 + i, 3), r.fotoSesudahId, r.kode + ' sesudah');
  });
}

function statusRules_(rg) {
  const rule = function (t, bg, fg) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(t).setBackground(bg).setFontColor(fg).setRanges([rg]).build();
  };
  return [rule('Not Done', '#FFC7CE', '#9C0006'), rule('Done', '#C6EFCE', '#006100'), rule('Diperpanjang', '#FFF2CC', '#7F6000')];
}

/** Foto dari Drive ke dalam sel. */
function selFoto_(cell, fileId, alt) {
  if (!fileId) return;
  try {
    const url = 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(fileId).getBlob().getBytes());
    cell.setValue(SpreadsheetApp.newCellImage().setSourceUrl(url).setAltTextTitle(alt).build());
  } catch (e) {
    cell.setValue('(foto tidak ditemukan)');
  }
}

/* ---------------- 3. Prioritas Perbaikan ---------------- */

function sheetPrioritas_(sh, x) {
  const cols = [['Prioritas', 9], ['Nilai Temuan', 11], ['Kriteria Standar', 30], ['Aspek 5R', 10], ['Uraian Temuan', 40],
    ['Rekomendasi Perbaikan', 34], ['PIC / Departemen', 16], ['Batas Waktu', 12], ['Status', 10], ['No Temuan', 10]];
  lWidths_(sh, cols.map(function (c) { return c[1]; }));
  lTitle_(sh, 'PRIORITAS PERBAIKAN', 'Urutan: Kritis → Serius → Major → Minor. Batas waktu: 1 bulan setelah tanggal audit (temuan yang diperpanjang: +30 hari).');
  lHead_(sh, 4, 1, cols.map(function (c) { return c[0]; }));
  sh.setFrozenRows(4);
  const p = prioritas_(x.rows);
  if (!p.length) { sh.getRange(5, 1).setValue('Tidak ada temuan pada periode ini.').setFontStyle('italic'); return; }
  lTable_(sh, 5, 1, p.map(function (r, i) {
    return [i + 1, r.kategori, r.scopeId + ' - ' + r.scope, r.aspek, r.uraian, '', x.pic, r.bb || r.bw, r.status, r.no];
  }));
  sh.setConditionalFormatRules(statusRules_(sh.getRange(5, 9, p.length, 1)));
  lTk_(sh, 5, 2, p.map(function (r) { return r.kategori; }));
  sh.getRange(5, 8, p.length, 1).setNumberFormat(D_FMT);
  [1, 4, 8, 9, 10].forEach(function (c) { lCenter_(sh, 5, c, p.length, 1); });
}

/* ---------------- 4. Rekap & Penilaian ---------------- */

function sheetRekap_(sh, x) {
  const ak = x.akhir;
  lWidths_(sh, [36, 14, 48, 10, 10, 10]);
  lTitle_(sh, 'REKAP DAN PENILAIAN', x.area + '  |  ' + x.bulanLabel);
  lSec_(sh, 4, 1, '1. Jumlah temuan per kelompok scope dan tingkat');
  lHead_(sh, 5, 1, ['Kelompok'].concat(URUT_TK).concat(['Total']));
  const grp = KELOMPOK.map(function (g) {
    const v = URUT_TK.map(function (k) { return x.rows.filter(function (r) { return r.kelompok === g && r.kategori === k; }).length; });
    return [g].concat(v).concat([v.reduce(function (a, b) { return a + b; }, 0)]);
  });
  lTable_(sh, 6, 1, grp.concat([['Total'].concat(URUT_TK.map(function (k) { return x.cnt[k]; })).concat([x.n])]));
  sh.getRange(9, 1, 1, 6).setFontWeight('bold'); sh.getRange(6, 6, 4, 1).setFontWeight('bold');
  lCenter_(sh, 6, 2, 4, 5);

  lSec_(sh, 11, 1, '2. Perhitungan poin');
  lHead_(sh, 12, 1, ['Komponen', 'Nilai', 'Keterangan']);
  lTable_(sh, 13, 1, [
    ['Jumlah temuan awal', x.n, 'Seluruh temuan bulan ini (semua kunjungan)'],
    ['Poin Awal', x.poin, '100 − (jumlah temuan × 0,5)'],
    ['Jumlah temuan Kritis', x.cnt.Kritis, ''],
    ['Predikat Poin Awal', x.predikat, 'Turun satu tingkat bila ada temuan Kritis'],
    ['Jumlah temuan Not Done', ak.tampil ? ak.nd : '', 'Hasil penilaian kedua; temuan yang diperpanjang dihitung Not Done sampai dinilai ulang'],
    ['Poin Akhir', ak.tampil ? ak.poin : '', '100 − (jumlah temuan Not Done × 0,5)' + (ak.tampil && !ak.final ? ' — sementara' : '')],
    ['Temuan Kritis Not Done', ak.tampil ? ak.ndPer.Kritis : '', ''],
    ['Predikat Poin Akhir', ak.tampil ? ak.predikat : '', 'Turun satu tingkat bila masih ada temuan Kritis Not Done'],
    ['Penilaian kedua sudah dilakukan?', !ak.dinilai ? 'Belum' : ak.final ? 'Sudah' : 'Sebagian', statusNilai_(x)]
  ]);
  sh.getRange(14, 2).setNumberFormat('0.0'); sh.getRange(18, 2).setNumberFormat('0.0');
  [14, 16, 18, 20].forEach(function (r) { sh.getRange(r, 2).setFontWeight('bold'); });
  lCenter_(sh, 13, 2, 9, 1);

  lSec_(sh, 23, 1, '3. Jumlah temuan per aspek 5R');
  lHead_(sh, 24, 1, ['Aspek', 'Jumlah', '% dari total']);
  lTable_(sh, 25, 1, ASPEK_5R.map(function (a) { return [a, x.aspek[a], x.n ? x.aspek[a] / x.n : 0]; }));
  sh.getRange(25, 3, 5, 1).setNumberFormat('0%');
  lCenter_(sh, 25, 2, 5, 1);

  lSec_(sh, 31, 1, '4. Jumlah temuan per scope');
  lHead_(sh, 32, 1, ['Scope', 'Kategori standar', 'Kelompok', 'Jumlah']);
  const per = [];
  x.standar.forEach(function (s) {
    const c = x.rows.filter(function (r) { return r.scopeId === s.id; }).length;
    if (c) per.push([s.id + ' - ' + s.scope, s.kategori, s.kelompok, c]);
  });
  if (per.length) { lTable_(sh, 33, 1, per); lCenter_(sh, 33, 2, per.length, 1); lCenter_(sh, 33, 4, per.length, 1); }
  sh.getRange(33 + Math.max(per.length, 1), 1)
    .setValue('Kategori temuan boleh berbeda dari kategori standar bila auditor mengubahnya di lapangan.')
    .setFontColor(L_GREY).setFontStyle('italic');
  return { grpRange: sh.getRange(5, 1, 4, 5) };   // Kelompok × 4 tingkat (dengan judul) untuk grafik
}

/* ---------------- 5. Standar 5R & GMP ---------------- */

function sheetStandar_(sh, x) {
  lWidths_(sh, [9, 11, 32, 70, 12, 10]);
  lTitle_(sh, 'STANDAR 5R DAN GMP PERUSAHAAN', 'Sumber: Standard 5R dan GMP (sheet Standar di database aplikasi)');
  lHead_(sh, 4, 1, ['Kode', 'Kelompok', 'Scope', 'Kriteria', 'Nilai Temuan Standar', 'Jumlah Temuan']);
  sh.setFrozenRows(4);
  const list = x.standar.filter(function (s) {
    return s.aktif || x.rows.some(function (r) { return r.scopeId === s.id; });
  });
  if (!list.length) return;
  lTable_(sh, 5, 1, list.map(function (s) {
    return [s.id, s.kelompok, s.scope, s.kriteria, s.kategori, x.rows.filter(function (r) { return r.scopeId === s.id; }).length];
  }));
  lTk_(sh, 5, 5, list.map(function (s) { return s.kategori; }));
  lCenter_(sh, 5, 6, list.length, 1);
}

/* ---------------- 6. Metode Penilaian ---------------- */

function sheetMetode_(sh) {
  lWidths_(sh, [20, 30, 16, 80]);
  lTitle_(sh, 'METODE PENILAIAN', 'Mengacu pada file standar perusahaan "Standard 5R dan GMP".');
  lSec_(sh, 4, 1, '1. Tingkat temuan dan urutan prioritas');
  lHead_(sh, 5, 1, ['Tingkat', 'Prioritas', 'Pengurang poin', 'Keterangan']);
  lTable_(sh, 6, 1, [
    ['Kritis', 1, 0.5, 'Penyimpangan yang dapat langsung menyebabkan produk tercemar/tidak aman, membahayakan keselamatan, atau melanggar peraturan. Dikerjakan paling awal.'],
    ['Serius', 2, 0.5, 'Penyimpangan pada pengendalian penting (K3, APD, FIFO, kalibrasi, IK) yang berisiko tinggi bila dibiarkan.'],
    ['Major', 3, 0.5, 'Penyimpangan sistem atau kondisi fasilitas yang berpotensi menurunkan mutu atau efisiensi.'],
    ['Minor', 4, 0.5, 'Penyimpangan kecil yang tidak berdampak langsung pada mutu produk maupun keselamatan.']
  ]);
  lTk_(sh, 6, 1, URUT_TK);
  lCenter_(sh, 6, 2, 4, 2);

  lSec_(sh, 11, 1, '2. Perhitungan poin (per area per bulan)');
  lHead_(sh, 12, 1, ['Komponen', 'Rumus', '', 'Keterangan']);
  lTable_(sh, 13, 1, [
    ['Poin Awal', '100 − (Jumlah temuan × 0,5)', '', 'Seluruh temuan area tersebut dalam 1 bulan (semua kunjungan).'],
    ['Poin Akhir', '100 − (Jumlah temuan Not Done × 0,5)', '', 'Dihitung pada penilaian kedua, 1 bulan setelah audit.']
  ]);
  sh.getRange(13, 1, 2, 1).setFontWeight('bold');

  lSec_(sh, 16, 1, '3. Predikat');
  lHead_(sh, 17, 1, ['Batas bawah poin', 'Predikat', 'Urutan', 'Keterangan']);
  lTable_(sh, 18, 1, [[95, 'Baik Sekali', 1, 'Poin ≥ 95'], [90, 'Baik', 2, 'Poin 90 – 94,9'], [85, 'Cukup', 3, 'Poin 85 – 89,9'], [0, 'Perlu Perbaikan', 4, 'Poin < 85']]);
  lCenter_(sh, 18, 1, 4, 1); lCenter_(sh, 18, 3, 4, 1);
  lMerge_(sh.getRange(22, 1, 1, 4), 'Aturan temuan Kritis: bila ada minimal 1 temuan Kritis, predikat Poin Awal turun satu tingkat. Pada Poin Akhir, penurunan berlaku bila masih ada temuan Kritis berstatus Not Done.');
  sh.setRowHeight(22, 36);

  lSec_(sh, 24, 1, '4. Batas waktu perbaikan');
  lMerge_(sh.getRange(25, 1, 1, 4), 'Semua temuan wajib selesai paling lambat 1 bulan setelah tanggal audit. Pengerjaan mengikuti urutan prioritas: Kritis → Serius → Major → Minor.');
}

/* ---------------- Grafik di Ringkasan ---------------- */

function grafik_(ring, pos, rekap, rp) {
  ring.insertChart(ring.newChart().setChartType(Charts.ChartType.COLUMN)
    .addRange(ring.getRange(pos.tkRow - 1, 2, 5, 2)).setNumHeaders(1)
    .setPosition(pos.chartRow, 2, 0, 0)
    .setOption('title', 'Temuan per tingkat').setOption('legend', { position: 'none' })
    .setOption('colors', [L_NAVY]).setOption('width', 430).setOption('height', 300)
    .build());
  ring.insertChart(ring.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(rp.grpRange).setNumHeaders(1)
    .setPosition(pos.chartRow, 5, 40, 0)
    .setOption('title', 'Temuan per kelompok scope').setOption('isStacked', true)
    .setOption('colors', URUT_TK.map(function (k) { return L_TK[k][1]; }))
    .setOption('legend', { position: 'right' }).setOption('width', 470).setOption('height', 300)
    .build());
}
