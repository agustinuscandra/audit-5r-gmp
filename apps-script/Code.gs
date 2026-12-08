/**
 * Audit 5R & GMP — Backend Tahap 1–4 (audit lapangan, laporan Excel, penilaian kedua, dashboard)
 *
 * File di project Apps Script:
 *   Code.gs        (file ini)
 *   Standar.gs     (35 scope awal)
 *   Laporan.gs     (Tahap 2: laporan resmi .xlsx)
 *   Penilaian.gs   (Tahap 3: penilaian kedua)
 *   Dashboard.gs   (Tahap 4: dashboard 6 bulan + rekap Excel)
 *   Reset.gs       (reset data uji / data asli, khusus Ketua)
 *   appsscript.json
 *
 * Cara pasang / upgrade: lihat docs/TAHAP-1-SETUP.md, TAHAP-2-SETUP.md, TAHAP-3-SETUP.md, TAHAP-4-SETUP.md
 */

const SH = {
  SESI: 'Sesi', TEMUAN: 'Temuan', AUDITOR: 'Auditor', AREA: 'Area', STANDAR: 'Standar', LOG: 'Log',
  SESI_UJI: 'Sesi Uji', TEMUAN_UJI: 'Temuan Uji',
  AUDITOR_UJI: 'Auditor Uji', AREA_UJI: 'Area Uji', STANDAR_UJI: 'Standar Uji'
};
const KATEGORI = ['Minor', 'Major', 'Serius', 'Kritis'];
const ASPEK_5R = ['Ringkas', 'Rapi', 'Resik', 'Rawat', 'Rajin'];
const MAX_FOTO = 4;
const POIN_PER_TEMUAN = 0.5;
const TESTER_SESSION_HOURS = 12;
const TESTER_MAX_FAIL_PER_HOUR = 10;   // dihitung untuk semua perangkat bersama-sama

const HEADER = {
  SESI: ['Kode', 'Area', 'PIC', 'Auditor', 'Mulai', 'Selesai', 'Bulan', 'Status', 'Jumlah Temuan', 'UID'],
  TEMUAN: ['Kode', 'Waktu', 'Bulan', 'Area', 'Auditor', 'Kelompok', 'Scope ID', 'Scope', 'Kategori Standar',
    'Kategori', 'Alasan Ubah Kategori', 'Aspek 5R', 'Uraian', 'Foto 1', 'Foto 2', 'Foto 3', 'Foto 4',
    'Jumlah Foto', 'Status', 'Diubah', 'Kode Sesi', 'UID', 'Sesi UID', 'File Foto',
    // Tahap 3 (ditambahkan otomatis di ujung kanan sheet lama oleh ensureTemuanCols_)
    'Batas Waktu', 'Batas Perpanjangan', 'Tanggal Penilaian', 'Penilai', 'Catatan Penilaian', 'Foto Sesudah', 'File Foto Sesudah'],
  AUDITOR: ['Email', 'Nama', 'Peran', 'Aktif'],
  AREA: ['Area', 'PIC', 'Aktif'],
  STANDAR: ['ID', 'Kelompok', 'No', 'Scope', 'Kriteria', 'Kategori', 'Aktif'],
  LOG: ['Waktu', 'Pengguna', 'Aksi', 'Kode', 'Detail']
};
const C = {};   // nomor kolom, contoh: C.TEMUAN['UID'] -> 22
Object.keys(HEADER).forEach(function (k) {
  C[k] = {};
  HEADER[k].forEach(function (h, i) { C[k][h] = i + 1; });
});

/* ================================================================== */
/* SETUP — jalankan dari editor Apps Script (aman diulang)             */
/* ================================================================== */

function setup() {
  const props = PropertiesService.getScriptProperties();
  const owner = Session.getEffectiveUser().getEmail();

  let folderId = props.getProperty('FOLDER_ID');
  if (!folderId) {
    folderId = DriveApp.createFolder('Audit 5R GMP - Data (privat)').getId();
    props.setProperty('FOLDER_ID', folderId);
  }
  const folder = DriveApp.getFolderById(folderId);

  let ssId = props.getProperty('SPREADSHEET_ID');
  if (!ssId) {
    ssId = SpreadsheetApp.create('Audit 5R GMP - Database').getId();
    DriveApp.getFileById(ssId).moveTo(folder);
    props.setProperty('SPREADSHEET_ID', ssId);
  }
  const ss = SpreadsheetApp.openById(ssId);

  // Upgrade dari Tahap 0: sheet lama diberi akhiran "Tahap0", tidak dihapus.
  ['Temuan', 'Temuan Uji'].forEach(function (n) {
    const old = ss.getSheetByName(n);
    if (old && old.getRange(1, 1, 1, old.getLastColumn()).getValues()[0].indexOf('Sesi UID') < 0) {
      old.setName(n + ' Tahap0');
    }
  });
  const oldScope = ss.getSheetByName('Scope');
  if (oldScope) oldScope.setName('Scope Tahap0');

  ensureSheet_(ss, SH.SESI, HEADER.SESI);
  ensureSheet_(ss, SH.TEMUAN, HEADER.TEMUAN, formatTemuan_);
  ensureSheet_(ss, SH.AUDITOR, HEADER.AUDITOR, function (sh) {
    sh.appendRow([owner, 'Ketua Auditor', 'Ketua', 'Ya']);
  });
  ensureSheet_(ss, SH.AREA, HEADER.AREA, function (sh) {
    sh.appendRow(['Contoh: Gudang Bahan Baku', '', 'Ya']);
  });
  ensureSheet_(ss, SH.STANDAR, HEADER.STANDAR, function (sh) {
    const rows = STANDAR_AWAL.map(function (r) { return r.concat(['Ya']); });
    sh.getRange(2, 1, rows.length, HEADER.STANDAR.length).setValues(rows);
    sh.setColumnWidth(4, 260);
    sh.setColumnWidth(5, 420);
    sh.getRange(2, 5, rows.length, 1).setWrap(true);
  });
  ensureSheet_(ss, SH.LOG, HEADER.LOG);
  ensureSheet_(ss, SH.SESI_UJI, HEADER.SESI, tabUji_);
  ensureSheet_(ss, SH.TEMUAN_UJI, HEADER.TEMUAN, function (sh) { formatTemuan_(sh); tabUji_(sh); });
  ensureUjiMaster_(ss);
  ensureTemuanCols_(ss.getSheetByName(SH.TEMUAN));
  ensureTemuanCols_(ss.getSheetByName(SH.TEMUAN_UJI));

  ['Sheet1', 'Lembar1'].forEach(function (n) {
    const s = ss.getSheetByName(n);
    if (s && ss.getSheets().length > 1) ss.deleteSheet(s);
  });

  Logger.log('Selesai (Tahap 1–4).');
  Logger.log('Database : ' + ss.getUrl());
  Logger.log('Folder   : ' + folder.getUrl());
}

function ensureSheet_(ss, name, header, onCreate) {
  let sh = ss.getSheetByName(name);
  if (sh) return sh;
  sh = ss.insertSheet(name);
  if (sh.getMaxColumns() < header.length) sh.insertColumnsAfter(sh.getMaxColumns(), header.length - sh.getMaxColumns());
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#e8eef6');
  sh.setFrozenRows(1);
  if (onCreate) onCreate(sh);
  return sh;
}

function formatTemuan_(sh) {
  for (let i = 1; i <= MAX_FOTO; i++) sh.setColumnWidth(C.TEMUAN['Foto ' + i], 150);
  sh.setColumnWidth(C.TEMUAN['Uraian'], 260);
  sh.setColumnWidth(C.TEMUAN['Scope'], 200);
  sh.hideColumns(C.TEMUAN['UID'], 3);   // UID, Sesi UID, File Foto: untuk sistem
  sh.setColumnWidth(C.TEMUAN['Foto Sesudah'], 150);
  sh.setColumnWidth(C.TEMUAN['Catatan Penilaian'], 220);
  sh.hideColumns(C.TEMUAN['File Foto Sesudah']);
}

function tabUji_(sh) { sh.setTabColor('#d08a00'); }

/**
 * Data master versi uji untuk tester (Menu Ketua versi uji).
 * Area Uji & Standar Uji disalin dari data asli saat pertama dibuat; Auditor Uji hanya simulasi
 * dan TIDAK memberi hak login (login tetap dari sheet Auditor asli).
 */
function ensureUjiMaster_(ss) {
  const copy = function (src, dst, header) {
    if (ss.getSheetByName(dst)) return;
    ensureSheet_(ss, dst, header, function (sh) {
      tabUji_(sh);
      const from = ss.getSheetByName(src);
      const rows = from ? from.getDataRange().getValues().slice(1).filter(function (r) { return r[0]; }) : [];
      if (rows.length) sh.getRange(2, 1, rows.length, header.length).setValues(rows.map(function (r) { return r.slice(0, header.length); }));
    });
  };
  copy(SH.AREA, SH.AREA_UJI, HEADER.AREA);
  copy(SH.STANDAR, SH.STANDAR_UJI, HEADER.STANDAR);
  ensureSheet_(ss, SH.AUDITOR_UJI, HEADER.AUDITOR, function (sh) {
    tabUji_(sh);
    sh.appendRow(['contoh.auditor@gmail.com', 'Contoh Auditor (simulasi)', 'Auditor', 'Ya']);
    sh.getRange(1, 1).setNote('Simulasi untuk tester. Mengisi sheet ini TIDAK memberi hak login.');
  });
}

/* ================================================================== */
/* WEB APP                                                             */
/* ================================================================== */

function doGet() {
  return json_({ ok: true, app: 'audit-5r-gmp', tahap: 4 });
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents || '{}');
    if (req.action === 'testerLogin') return json_({ ok: true, result: testerLogin_(req.data || {}) });
    const user = authenticate_(req.idToken);
    const d = req.data || {};
    let result;
    // HP yang menyimpan data dari sebelum reset ditolak (versi aplikasi lama tanpa nomor reset tidak dicek).
    if (req.epoch != null && ['sesiStart', 'sesiClose', 'temuanSave', 'temuanDelete', 'pkSimpan'].indexOf(req.action) >= 0) cekEpoch_(user, req.epoch);
    switch (req.action) {
      case 'whoami':
        if (user.tester) withLock_(function () { ensureUjiMaster_(ss_()); });
        result = { user: user, master: readMaster_(false, user), epoch: epoch_(!!user.tester) }; break;
      case 'dashboard': result = dashboard_(user, d); break;
      case 'sesiStart': result = sesiStart_(user, d); break;
      case 'sesiClose': result = sesiClose_(user, d); break;
      case 'temuanSave': result = temuanSave_(user, d); break;
      case 'temuanDelete': result = temuanDelete_(user, d); break;
      case 'laporanInfo': result = laporanInfo_(user, d); break;
      case 'pkDaftar': result = pkDaftar_(user); break;
      case 'pkPeriode': result = pkPeriode_(user, d); break;
      case 'pkFoto': result = pkFoto_(user, d); break;
      case 'pkSimpan': result = pkSimpan_(user, d); break;
      case 'laporanBuat': result = laporanBuat_(user, d); break;
      case 'dbData': result = dbData_(user, d); break;
      case 'dbRekap': result = dbRekapBuat_(user, d); break;
      case 'resetInfo': result = resetInfo_(user); break;
      case 'resetUji': result = resetUji_(user, d); break;
      case 'resetAsli': result = resetAsli_(user, d); break;
      case 'adminData': requireKetua_(user); result = adminData_(user); break;
      case 'adminSave': requireKetua_(user); result = adminSave_(user, d); break;
      default: throw new Error('Aksi tidak dikenal: ' + req.action + '. Pastikan backend sudah di-deploy versi terbaru.');
    }
    return json_({ ok: true, result: result });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ================================================================== */
/* LOGIN                                                               */
/* ================================================================== */

function authenticate_(idToken) {
  if (!idToken) throw new Error('Belum login.');
  if (String(idToken).indexOf('tst.') === 0) return verifyTesterToken_(idToken);
  const clientId = PropertiesService.getScriptProperties().getProperty('CLIENT_ID');
  if (!clientId) throw new Error('Server belum dikonfigurasi: Script Property CLIENT_ID kosong.');

  const cache = CacheService.getScriptCache();
  const key = 'tok_' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken)).slice(0, 40);
  let info;
  const cached = cache.get(key);
  if (cached) {
    info = JSON.parse(cached);
  } else {
    const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
      { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('Sesi login tidak valid atau kedaluwarsa. Silakan login ulang.');
    info = JSON.parse(res.getContentText());
    if (info.aud !== clientId) throw new Error('Token bukan untuk aplikasi ini.');
    if (String(info.email_verified) !== 'true') throw new Error('Email Google belum terverifikasi.');
    const ttl = Math.max(0, Math.min(600, Number(info.exp) - Math.floor(Date.now() / 1000) - 30));
    if (ttl > 0) cache.put(key, JSON.stringify({ email: info.email, name: info.name, exp: info.exp }), ttl);
  }
  if (Number(info.exp) * 1000 < Date.now()) throw new Error('Sesi login kedaluwarsa. Silakan login ulang.');

  const email = String(info.email).toLowerCase();
  const row = values_(SH.AUDITOR).find(function (r) { return String(r[0]).trim().toLowerCase() === email; });
  if (!row || !isYa_(row[3])) {
    throw new Error('Akun ' + email + ' belum terdaftar sebagai auditor aktif. Hubungi Ketua Auditor.');
  }
  return { email: email, name: String(row[1] || info.name || email), role: String(row[2] || 'Auditor') };
}

function requireKetua_(user) {
  if (user.tester) return withLock_(function () { ensureUjiMaster_(ss_()); });   // tester: Menu Ketua versi uji
  if (user.role !== 'Ketua') throw new Error('Menu ini khusus Ketua Auditor.');
}

/* ---- Login tester (tanpa Gmail). Aktif bila Script Property TESTER_CODE diisi. ---- */

function testerLogin_(d) {
  const code = PropertiesService.getScriptProperties().getProperty('TESTER_CODE');
  if (!code) throw new Error('Login tester sedang tidak aktif.');
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('tester_fail') || 0);
  if (fails >= TESTER_MAX_FAIL_PER_HOUR) throw new Error('Terlalu banyak percobaan kode yang salah. Coba lagi dalam 1 jam.');
  const name = String(d.name || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 40);
  if (!name) throw new Error('Isi nama Anda dulu.');
  if (String(d.code || '').trim() !== code) {
    cache.put('tester_fail', String(fails + 1), 3600);
    throw new Error('Kode tester salah.');
  }
  const exp = Math.floor(Date.now() / 1000) + TESTER_SESSION_HOURS * 3600;
  const payload = Utilities.base64EncodeWebSafe(JSON.stringify({ name: name, exp: exp }), Utilities.Charset.UTF_8);
  return { token: 'tst.' + payload + '.' + testerSign_(payload, code), name: name, exp: exp };
}

function verifyTesterToken_(token) {
  const code = PropertiesService.getScriptProperties().getProperty('TESTER_CODE');
  if (!code) throw new Error('Login tester sudah dimatikan. Silakan login ulang.');
  const parts = String(token).split('.');
  if (parts.length !== 3 || testerSign_(parts[1], code) !== parts[2]) throw new Error('Sesi tester tidak valid. Silakan login ulang.');
  const info = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[1])).getDataAsString('UTF-8'));
  if (Number(info.exp) * 1000 < Date.now()) throw new Error('Sesi tester kedaluwarsa. Silakan login ulang.');
  return { email: 'tester', name: 'Tester: ' + info.name, role: 'Tester', tester: true };
}

function testerSign_(payload, code) {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('SESSION_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('SESSION_SECRET', secret);
  }
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret + '|' + code));
}

/* ================================================================== */
/* DATA DASAR                                                          */
/* ================================================================== */

function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Server belum disetup: jalankan fungsi setup() dulu.');
  return SpreadsheetApp.openById(id);
}

function sheet_(name) {
  const sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('Sheet "' + name + '" tidak ditemukan. Jalankan setup() lagi.');
  return sh;
}

function values_(name) { return sheet_(name).getDataRange().getValues().slice(1); }
function isYa_(v) { return String(v).trim().toLowerCase() === 'ya'; }
function sesiSheet_(user) { return sheet_(user.tester ? SH.SESI_UJI : SH.SESI); }
function temuanSheet_(user) { return sheet_(user.tester ? SH.TEMUAN_UJI : SH.TEMUAN); }
function fmt_(d, p) { return Utilities.formatDate(d, Session.getScriptTimeZone(), p); }
/** Bulan disimpan sebagai teks "2026-12" (tanda ' mencegah Sheets mengubahnya jadi tanggal). */
function bulanText_(d) { return "'" + fmt_(d, 'yyyy-MM'); }
function bulanOf_(v) { return v instanceof Date ? fmt_(v, 'yyyy-MM') : String(v).replace(/^'/, ''); }

/** Nama sheet master sesuai pengguna: tester memakai versi uji. */
function mSheet_(user, name) {
  if (!user || !user.tester) return name;
  return { Auditor: SH.AUDITOR_UJI, Area: SH.AREA_UJI, Standar: SH.STANDAR_UJI }[name] || name;
}

function readMaster_(all, user) {
  const areas = values_(mSheet_(user, SH.AREA)).filter(function (r) { return r[0] && (all || isYa_(r[2])); })
    .map(function (r) { return { nama: String(r[0]), pic: String(r[1] || ''), aktif: isYa_(r[2]) }; });
  const standar = values_(mSheet_(user, SH.STANDAR)).filter(function (r) { return r[0] && (all || isYa_(r[6])); })
    .map(function (r) {
      return { id: String(r[0]), kelompok: String(r[1]), no: r[2], scope: String(r[3]),
        kriteria: String(r[4] || ''), kategori: String(r[5]), aktif: isYa_(r[6]) };
    });
  return { areas: areas, standar: standar, kategori: KATEGORI, aspek: ASPEK_5R, maxFoto: MAX_FOTO };
}

/** Nomor baris dari nilai unik di satu kolom (0 bila tidak ada). */
function findRow_(sh, col, value) {
  if (!value || sh.getLastRow() < 2) return 0;
  const f = sh.getRange(2, col, sh.getLastRow() - 1, 1).createTextFinder(String(value)).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}

function log_(user, aksi, kode, detail) {
  if (user.tester) return;
  sheet_(SH.LOG).appendRow([new Date(), user.email, aksi, kode || '', detail || '']);
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function parseTime_(iso) {
  const t = iso ? new Date(iso) : new Date();
  if (isNaN(t.getTime())) return new Date();
  return t.getTime() > Date.now() + 86400000 ? new Date() : t;   // jam HP ngawur: pakai jam server
}

function kode_(prefix, t) {
  return prefix + fmt_(t, 'yyMMdd-HHmm') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase();
}

/* ================================================================== */
/* SESI AUDIT (1 sesi = 1 area per kunjungan)                          */
/* ================================================================== */

function sesiStart_(user, d) {
  if (!d.uid || !d.area) throw new Error('Data sesi belum lengkap.');
  const area = readMaster_(true, user).areas.find(function (a) { return a.nama === d.area; });
  if (!area) throw new Error('Area tidak dikenal: ' + d.area);
  return withLock_(function () {
    const sh = sesiSheet_(user);
    const row = findRow_(sh, C.SESI['UID'], d.uid);
    if (row) return { kode: sh.getRange(row, C.SESI['Kode']).getValue() };
    const t = parseTime_(d.mulai);
    const kode = kode_('S', t);
    sh.appendRow([kode, area.nama, area.pic, user.tester ? user.name : user.email, t, '', bulanText_(t),
      'Berjalan', 0, d.uid]);
    return { kode: kode };
  });
}

function sesiClose_(user, d) {
  return withLock_(function () {
    const sh = sesiSheet_(user);
    const row = findRow_(sh, C.SESI['UID'], d.uid);
    if (!row) throw new Error('Sesi tidak ditemukan di server.');
    sh.getRange(row, C.SESI['Selesai']).setValue(parseTime_(d.selesai));
    sh.getRange(row, C.SESI['Status']).setValue('Selesai');
    updateJumlah_(user, d.uid);
    return { ok: true };
  });
}

function updateJumlah_(user, sesiUid) {
  const sh = sesiSheet_(user);
  const row = findRow_(sh, C.SESI['UID'], sesiUid);
  if (!row) return;
  const tm = temuanSheet_(user);
  const n = tm.getLastRow() < 2 ? 0 : tm.getRange(2, C.TEMUAN['Sesi UID'], tm.getLastRow() - 1, 1)
    .createTextFinder(sesiUid).matchEntireCell(true).findAll().length;
  sh.getRange(row, C.SESI['Jumlah Temuan']).setValue(n);
}

/* ================================================================== */
/* TEMUAN                                                              */
/* ================================================================== */

/**
 * Simpan temuan baru atau perubahan temuan (kunci: UID dari HP).
 * d.photos: [{id, dataUrl?}] — dataUrl hanya dikirim untuk foto yang belum pernah diupload.
 */
function temuanSave_(user, d) {
  if (!d.uid || !d.sesiUid) throw new Error('Data temuan belum lengkap.');
  if (ASPEK_5R.indexOf(d.aspek) < 0) throw new Error('Aspek 5R belum dipilih.');
  if (KATEGORI.indexOf(d.kategori) < 0) throw new Error('Kategori tidak valid.');
  const photos = (d.photos || []).slice(0, MAX_FOTO);
  if (!photos.length) throw new Error('Minimal 1 foto.');
  const sc = readMaster_(true, user).standar.find(function (s) { return s.id === d.scopeId; });
  if (!sc) throw new Error('Scope tidak dikenal: ' + d.scopeId);
  ensureTemuanCols_(temuanSheet_(user));

  return withLock_(function () {
    const ssh = sesiSheet_(user);
    const sRow = findRow_(ssh, C.SESI['UID'], d.sesiUid);
    if (!sRow) throw new Error('Sesi temuan belum tercatat di server.');
    const sesi = ssh.getRange(sRow, 1, 1, HEADER.SESI.length).getValues()[0];
    const area = sesi[C.SESI['Area'] - 1];

    const sh = temuanSheet_(user);
    let row = findRow_(sh, C.TEMUAN['UID'], d.uid);
    const isNew = !row;
    const t = parseTime_(d.waktu);

    // Foto: simpan yang baru ke Drive (privat), buang yang dihapus auditor.
    const oldFiles = isNew ? {} : JSON.parse(sh.getRange(row, C.TEMUAN['File Foto']).getValue() || '{}');
    const files = {};
    const dataUrls = [];
    photos.forEach(function (p, i) {
      let fileId = oldFiles[p.id];
      if (!fileId) {
        const m = /^data:image\/jpeg;base64,(.+)$/.exec(p.dataUrl || '');
        if (!m) throw new Error('Foto belum terkirim lengkap, akan dicoba ulang.');
        const blob = Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/jpeg',
          safeName_(fmt_(t, 'yyMMdd-HHmmss') + '_' + area + '_' + sc.id + '_' + (i + 1)) + '.jpg');
        fileId = monthFolder_(t, user.tester).createFile(blob).getId();
      }
      dataUrls.push(p.dataUrl || null);
      files[p.id] = fileId;
    });
    Object.keys(oldFiles).forEach(function (pid) {
      if (!files[pid]) trash_(oldFiles[pid]);
    });

    if (isNew) {
      sh.appendRow([kode_('T', t)]);
      row = sh.getLastRow();
    }
    const cur = sh.getRange(row, 1, 1, HEADER.TEMUAN.length).getValues()[0];
    const kode = cur[0];
    const vals = [kode, t, bulanText_(t), area, user.tester ? user.name : user.email,
      sc.kelompok, sc.id, sc.scope, sc.kategori, d.kategori, d.kategori === sc.kategori ? '' : String(d.alasan || ''),
      d.aspek, String(d.uraian || '')];
    const after = [photos.length, isNew ? 'Open' : cur[C.TEMUAN['Status'] - 1], isNew ? '' : new Date(),
      sesi[C.SESI['Kode'] - 1], d.uid, d.sesiUid, JSON.stringify(files)];
    const f1 = C.TEMUAN['Foto 1'];
    sh.getRange(row, 1, 1, vals.length).setValues([vals]);
    sh.getRange(row, f1 + MAX_FOTO, 1, after.length).setValues([after]);
    sh.getRange(row, C.TEMUAN['Batas Waktu']).setValue(tambahBulan_(tanggal_(t))).setNumberFormat('dd-mm-yyyy');

    // Foto di dalam sel: tulis ulang hanya bila susunan foto berubah.
    const order = photos.map(function (p) { return p.id; });
    if (isNew || JSON.stringify(Object.keys(oldFiles)) !== JSON.stringify(order)) {
      for (let i = 0; i < MAX_FOTO; i++) {
        const cell = sh.getRange(row, f1 + i);
        if (i >= photos.length) { cell.clearContent(); continue; }
        const url = dataUrls[i] || ('data:image/jpeg;base64,' +
          Utilities.base64Encode(DriveApp.getFileById(files[order[i]]).getBlob().getBytes()));
        cell.setValue(SpreadsheetApp.newCellImage().setSourceUrl(url).setAltTextTitle(kode + ' foto ' + (i + 1)).build());
      }
      sh.setRowHeight(row, 110);
    }

    updateJumlah_(user, d.sesiUid);
    if (!isNew) log_(user, 'Edit temuan', kode, area + ' · ' + sc.scope + ' · ' + d.kategori);
    return { kode: kode, photoIds: order };
  });
}

function temuanDelete_(user, d) {
  ensureTemuanCols_(temuanSheet_(user));
  return withLock_(function () {
    const sh = temuanSheet_(user);
    const row = findRow_(sh, C.TEMUAN['UID'], d.uid);
    if (!row) return { ok: true, sudahTidakAda: true };
    const r = sh.getRange(row, 1, 1, HEADER.TEMUAN.length).getValues()[0];
    const files = JSON.parse(r[C.TEMUAN['File Foto'] - 1] || '{}');
    Object.keys(files).forEach(function (k) { trash_(files[k]); });
    const after = JSON.parse(r[C.TEMUAN['File Foto Sesudah'] - 1] || '{}');
    Object.keys(after).forEach(function (k) { trash_(after[k]); });
    sh.deleteRow(row);
    updateJumlah_(user, r[C.TEMUAN['Sesi UID'] - 1]);
    log_(user, 'Hapus temuan', r[0], [r[C.TEMUAN['Area'] - 1], r[C.TEMUAN['Scope'] - 1],
      r[C.TEMUAN['Kategori'] - 1], r[C.TEMUAN['Uraian'] - 1]].join(' · '));
    return { ok: true };
  });
}

function trash_(fileId) {
  try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e) { /* sudah tidak ada */ }
}

function monthFolder_(date, tester) {
  const root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  const name = (tester ? 'Foto Uji Tester ' : 'Foto ') + fmt_(date, 'yyyy-MM');
  const it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

function safeName_(s) { return String(s).replace(/[^\w\-]+/g, '_').slice(0, 90); }

/* ================================================================== */
/* POIN AREA PER BULAN: 100 − (jumlah temuan × 0,5)                    */
/* ================================================================== */

function dashboard_(user, d) {
  const bulan = /^\d{4}-\d{2}$/.test(d.bulan || '') ? d.bulan : fmt_(new Date(), 'yyyy-MM');
  const count = {}, kritis = {};
  const sh = temuanSheet_(user);
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, C.TEMUAN['Kategori']).getValues().forEach(function (r) {
      if (bulanOf_(r[C.TEMUAN['Bulan'] - 1]) !== bulan) return;
      const a = r[C.TEMUAN['Area'] - 1];
      count[a] = (count[a] || 0) + 1;
      if (r[C.TEMUAN['Kategori'] - 1] === 'Kritis') kritis[a] = (kritis[a] || 0) + 1;
    });
  }
  const areas = readMaster_(false, user).areas.map(function (a) {
    const n = count[a.nama] || 0, k = kritis[a.nama] || 0;
    const poin = 100 - n * POIN_PER_TEMUAN;
    return { nama: a.nama, pic: a.pic, temuan: n, kritis: k, poin: poin, predikat: predikat_(poin, k) };
  });
  return { bulan: bulan, areas: areas };
}

/* ================================================================== */
/* MENU KETUA                                                          */
/* ================================================================== */

function adminData_(user) {
  const auditors = values_(mSheet_(user, SH.AUDITOR)).filter(function (r) { return r[0]; }).map(function (r) {
    return { email: String(r[0]).trim(), nama: String(r[1] || ''), peran: String(r[2] || 'Auditor'), aktif: isYa_(r[3]) };
  });
  const m = readMaster_(true, user);
  return { uji: !!user.tester, auditors: auditors, areas: m.areas, standar: m.standar, site: getSetting_(user, SITE_KEY) };
}

/** d.type: 'auditor' | 'area' | 'standar' | 'site'; d.key: kunci lama (kosong = data baru); d.v: isian. */
function adminSave_(user, d) {
  const v = d.v || {};
  const ya = function (b) { return b ? 'Ya' : 'Tidak'; };
  return withLock_(function () {
    if (d.type === 'auditor') {
      const email = String(v.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Email tidak valid.');
      if (['Ketua', 'Auditor'].indexOf(v.peran) < 0) throw new Error('Peran tidak valid.');
      if (d.key && String(d.key).toLowerCase() === user.email && (email !== user.email || !v.aktif || v.peran !== 'Ketua')) {
        throw new Error('Akun Anda sendiri tidak bisa diubah email, peran, atau status aktifnya.');
      }
      upsert_(mSheet_(user, SH.AUDITOR), d.key, [email, String(v.nama || '').trim(), v.peran, ya(v.aktif)],
        function (k) { return String(k).trim().toLowerCase(); });
    } else if (d.type === 'area') {
      const nama = String(v.nama || '').trim();
      if (!nama) throw new Error('Nama area wajib diisi.');
      if (d.key && d.key !== nama) throw new Error('Nama area tidak bisa diganti karena dipakai di data temuan. Nonaktifkan lalu buat area baru.');
      upsert_(mSheet_(user, SH.AREA), d.key, [nama, String(v.pic || '').trim(), ya(v.aktif)],
        function (k) { return String(k).trim(); });
    } else if (d.type === 'standar') {
      if (KATEGORI.indexOf(v.kategori) < 0) throw new Error('Kategori tidak valid.');
      const scope = String(v.scope || '').trim();
      if (!scope) throw new Error('Nama scope wajib diisi.');
      const sh = sheet_(mSheet_(user, SH.STANDAR));
      const row = findRow_(sh, 1, d.key);
      if (!row) throw new Error('Scope tidak ditemukan.');
      sh.getRange(row, 4, 1, 4).setValues([[scope, String(v.kriteria || ''), v.kategori, ya(v.aktif)]]);
    } else if (d.type === 'site') {
      const site = String(v.site || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120);
      if (!site) throw new Error('Nama pabrik / site wajib diisi.');
      setSetting_(user, SITE_KEY, site);
    } else {
      throw new Error('Jenis data tidak dikenal.');
    }
    log_(user, 'Ubah ' + d.type, d.key || '(baru)', JSON.stringify(v).slice(0, 400));
    return adminData_(user);
  });
}

/** Tambah (key kosong) atau ubah baris berdasarkan kolom pertama. */
function upsert_(name, key, rowValues, norm) {
  const sh = sheet_(name);
  const keys = sh.getDataRange().getValues().map(function (r) { return norm(r[0]); });
  const newKey = norm(rowValues[0]);
  const at = key ? keys.indexOf(norm(key)) : -1;
  const clash = keys.findIndex(function (k, i) { return i > 0 && k === newKey && i !== at; });
  if (clash > 0) throw new Error('"' + rowValues[0] + '" sudah ada.');
  if (!key) { sh.appendRow(rowValues); return; }
  if (at < 1) throw new Error('Data tidak ditemukan.');
  sh.getRange(at + 1, 1, 1, rowValues.length).setValues([rowValues]);
}
