/**
 * Audit 5R & GMP — Reset data (khusus Ketua, login Google; tester tidak bisa).
 *
 * resetInfo_ : jumlah data yang akan terkena (data uji & data asli)
 * resetUji_  : kosongkan Sesi Uji + Temuan Uji, folder foto & laporan uji ke Sampah,
 *              opsional samakan Area Uji / Standar Uji / site uji dengan data asli
 * resetAsli_ : salin seluruh Sheet ke folder Cadangan, pindahkan folder foto & laporan ke
 *              Cadangan/Arsip <tanggal> (tidak dihapus), lalu kosongkan Sesi + Temuan.
 *              Auditor, Area, Standar, Pengaturan dan Log tetap.
 *
 * Setiap reset menaikkan nomor "epoch". HP yang masih menyimpan data dari sebelum reset
 * membuangnya saat dibuka berikutnya, dan server menolak data lama itu (tidak hidup lagi).
 */

const KATA_RESET_UJI = 'RESET UJI';
const KATA_RESET_ASLI = 'RESET DATA ASLI';
const RE_FOTO_ASLI = /^Foto \d{4}-\d{2}$/;
const RE_FOTO_UJI = /^Foto Uji Tester \d{4}-\d{2}$/;

function requireKetuaAsli_(user) {
  if (user.tester || user.role !== 'Ketua') throw new Error('Reset data hanya untuk Ketua (login Google, bukan tester).');
}

/* ================================================================== */
/* EPOCH                                                               */
/* ================================================================== */

function epochKey_(tester) { return tester ? 'RESET_EPOCH_UJI' : 'RESET_EPOCH'; }
function epoch_(tester) { return Number(PropertiesService.getScriptProperties().getProperty(epochKey_(tester)) || 0); }
function naikEpoch_(tester) {
  const n = epoch_(tester) + 1;
  PropertiesService.getScriptProperties().setProperty(epochKey_(tester), String(n));
  return n;
}
/** Tolak kiriman dari HP yang datanya dibuat sebelum reset terakhir. */
function cekEpoch_(user, reqEpoch) {
  const cur = epoch_(!!user.tester);
  if (Number(reqEpoch || 0) !== cur) {
    throw new Error('RESET:' + cur + ': Data di HP ini dibuat sebelum reset data oleh Ketua, jadi tidak dikirim dan dibuang dari HP.');
  }
}

/* ================================================================== */
/* INFO                                                                */
/* ================================================================== */

function rootFolder_() { return DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID')); }

function hitung_(user, tester) {
  const sesi = sheet_(tester ? SH.SESI_UJI : SH.SESI), tem = ensureTemuanCols_(sheet_(tester ? SH.TEMUAN_UJI : SH.TEMUAN));
  let foto = 0;
  if (tem.getLastRow() > 1) {
    const n = tem.getLastRow() - 1;
    const a = tem.getRange(2, C.TEMUAN['File Foto'], n, 1).getValues();
    const b = tem.getRange(2, C.TEMUAN['File Foto Sesudah'], n, 1).getValues();
    a.concat(b).forEach(function (r) {
      try { foto += Object.keys(JSON.parse(r[0] || '{}')).length; } catch (e) { /* abaikan */ }
    });
  }
  let laporan = 0;
  const it = rootFolder_().getFoldersByName(tester ? 'Laporan Uji' : 'Laporan');
  while (it.hasNext()) { const f = it.next().getFiles(); while (f.hasNext()) { f.next(); laporan++; } }
  return {
    sesi: values_(tester ? SH.SESI_UJI : SH.SESI).filter(function (r) { return r[0] || r[C.SESI['UID'] - 1]; }).length,
    temuan: Math.max(0, tem.getLastRow() - 1), foto: foto, laporan: laporan
  };
}

function resetInfo_(user) {
  requireKetuaAsli_(user);
  return { uji: hitung_(user, true), asli: hitung_(user, false) };
}

/* ================================================================== */
/* RESET                                                               */
/* ================================================================== */

/** Hapus semua baris data (header tetap). */
function kosongkan_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return 0;
  if (sh.getMaxRows() <= last) sh.insertRowsAfter(last, 1);   // tidak boleh menghapus semua baris
  sh.deleteRows(2, last - 1);
  return last - 1;
}

function salinMaster_(ss, src, dst, header) {
  const to = ss.getSheetByName(dst), from = ss.getSheetByName(src);
  if (!to || !from) return;
  kosongkan_(to);
  const rows = from.getDataRange().getValues().slice(1).filter(function (r) { return r[0]; });
  if (rows.length) to.getRange(2, 1, rows.length, header.length).setValues(rows.map(function (r) { return r.slice(0, header.length); }));
}

function resetUji_(user, d) {
  requireKetuaAsli_(user);
  if (String(d.kata || '').trim() !== KATA_RESET_UJI) throw new Error('Ketik ' + KATA_RESET_UJI + ' untuk melanjutkan.');
  const ss = ss_();
  ensureUjiMaster_(ss);
  const info = hitung_(user, true);
  withLock_(function () {
    kosongkan_(sheet_(SH.SESI_UJI));
    kosongkan_(sheet_(SH.TEMUAN_UJI));
    const root = rootFolder_(), it = root.getFolders();
    while (it.hasNext()) {
      const f = it.next(), n = f.getName();
      if (RE_FOTO_UJI.test(n) || n === 'Laporan Uji') f.setTrashed(true);
    }
    if (d.master) {
      salinMaster_(ss, SH.AREA, SH.AREA_UJI, HEADER.AREA);
      salinMaster_(ss, SH.STANDAR, SH.STANDAR_UJI, HEADER.STANDAR);
      setSetting_({ tester: true }, SITE_KEY, getSetting_({}, SITE_KEY) || '');
    }
    naikEpoch_(true);
  });
  log_(user, 'Reset data uji', '', info.sesi + ' sesi · ' + info.temuan + ' temuan · ' + info.foto + ' foto · ' + info.laporan + ' laporan' + (d.master ? ' · master uji disamakan' : ''));
  return { jenis: 'uji', info: info, master: !!d.master };
}

function resetAsli_(user, d) {
  requireKetuaAsli_(user);
  if (String(d.kata || '').trim() !== KATA_RESET_ASLI) throw new Error('Ketik ' + KATA_RESET_ASLI + ' untuk melanjutkan.');
  const info = hitung_(user, false);
  const waktu = fmt_(new Date(), 'yyyy-MM-dd HH.mm');
  let cadangan = '', arsip = '';
  withLock_(function () {
    const root = rootFolder_();
    const it = root.getFoldersByName('Cadangan');
    const cad = it.hasNext() ? it.next() : root.createFolder('Cadangan');
    // 1. Salinan seluruh Sheet (semua tab, termasuk Log).
    const ssFile = DriveApp.getFileById(ss_().getId());
    cadangan = ssFile.getName() + ' – sebelum reset ' + waktu;
    ssFile.makeCopy(cadangan, cad);
    // 2. Folder foto & laporan dipindah ke arsip (tidak dihapus).
    arsip = 'Arsip ' + waktu;
    const ar = cad.createFolder(arsip);
    const fs = root.getFolders(), pindah = [];
    while (fs.hasNext()) {
      const f = fs.next(), n = f.getName();
      if (RE_FOTO_ASLI.test(n) || n === 'Laporan') pindah.push(f);
    }
    pindah.forEach(function (f) { f.moveTo(ar); });
    // 3. Kosongkan Sesi + Temuan.
    kosongkan_(sheet_(SH.SESI));
    kosongkan_(sheet_(SH.TEMUAN));
    naikEpoch_(false);
  });
  log_(user, 'Reset data asli', '', info.sesi + ' sesi · ' + info.temuan + ' temuan · ' + info.foto + ' foto · ' + info.laporan +
    ' laporan · cadangan: Cadangan/' + cadangan + ' · arsip: Cadangan/' + arsip);
  return { jenis: 'asli', info: info, cadangan: 'Cadangan/' + cadangan, arsip: 'Cadangan/' + arsip, epoch: epoch_(false) };
}
