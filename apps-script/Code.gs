/**
 * Audit 5R & GMP — Backend Tahap 0 (uji teknis)
 *
 * Yang dibuktikan di tahap ini:
 *   (a) beberapa auditor bisa login (Gmail) dan upload foto temuan,
 *   (b) foto disimpan privat di Google Drive lalu disalin ke dalam sel Google Sheet,
 *   (c) laporan .xlsx bisa diunduh dan fotonya tampil di Excel
 *       (diuji dua cara: foto DI DALAM sel dan foto MELAYANG di atas sel).
 *
 * Cara pasang: lihat docs/TAHAP-0-SETUP.md
 */

const SHEET_TEMUAN = 'Temuan';
const SHEET_TEMUAN_UJI = 'Temuan Uji';   // temuan dari login kode tester
const SHEET_AUDITOR = 'Auditor';
const SHEET_AREA = 'Area';
const SHEET_SCOPE = 'Scope';
const KATEGORI = ['Minor', 'Major', 'Serius', 'Kritis'];
const MAX_TEMUAN_LAPORAN_UJI = 20;
const TESTER_SESSION_HOURS = 12;
const TESTER_MAX_FAIL_PER_HOUR = 10;   // dihitung untuk semua perangkat bersama-sama

const HEADER_TEMUAN = [
  'ID', 'Waktu', 'Auditor', 'Area', 'Scope', 'Aspek', 'Kategori', 'Nilai',
  'Uraian', 'Foto', 'File ID', 'Link Foto', 'Ukuran Foto', 'Client ID'
];
const COL = {};
HEADER_TEMUAN.forEach(function (h, i) { COL[h] = i + 1; });

/* ------------------------------------------------------------------ */
/* SETUP — jalankan sekali dari editor Apps Script                     */
/* ------------------------------------------------------------------ */

/**
 * Membuat Google Sheet data + folder Drive privat, mengisi contoh master,
 * dan mendaftarkan akun Anda sebagai Ketua Auditor.
 * Aman dijalankan ulang: yang sudah ada tidak dibuat dua kali.
 */
function setup() {
  const props = PropertiesService.getScriptProperties();
  const owner = Session.getEffectiveUser().getEmail();

  let folderId = props.getProperty('FOLDER_ID');
  if (!folderId) {
    const folder = DriveApp.createFolder('Audit 5R GMP - Data (privat)');
    folderId = folder.getId();
    props.setProperty('FOLDER_ID', folderId);
  }
  const folder = DriveApp.getFolderById(folderId);

  let ssId = props.getProperty('SPREADSHEET_ID');
  if (!ssId) {
    const ss = SpreadsheetApp.create('Audit 5R GMP - Database');
    ssId = ss.getId();
    DriveApp.getFileById(ssId).moveTo(folder);
    props.setProperty('SPREADSHEET_ID', ssId);
  }
  const ss = SpreadsheetApp.openById(ssId);

  ensureSheet_(ss, SHEET_TEMUAN, HEADER_TEMUAN, function (sh) {
    sh.setColumnWidth(COL['Foto'], 170);
    sh.setColumnWidth(COL['Uraian'], 260);
  });
  ensureSheet_(ss, SHEET_AUDITOR, ['Email', 'Nama', 'Peran', 'Aktif'], function (sh) {
    sh.appendRow([owner, 'Ketua Auditor', 'Ketua', 'Ya']);
  });
  ensureSheet_(ss, SHEET_AREA, ['Area', 'PIC', 'Aktif'], function (sh) {
    sh.getRange(2, 1, 3, 3).setValues([
      ['Contoh: Gudang Bahan Baku', '', 'Ya'],
      ['Contoh: Produksi Line 1', '', 'Ya'],
      ['Contoh: Packing', '', 'Ya']
    ]);
  });
  ensureSheet_(ss, SHEET_SCOPE,
    ['No', 'Scope', 'Aspek (pisahkan dengan ;)', 'Nilai Minor', 'Nilai Major', 'Nilai Serius', 'Nilai Kritis'],
    function (sh) {
      sh.getRange(2, 1, 3, 7).setValues([
        [1, 'Contoh: Kebersihan lantai', 'Ringkas; Rapi; Resik', 1, 3, 5, 10],
        [2, 'Contoh: Penyimpanan bahan', 'Label; FIFO; Kontaminasi silang', 1, 3, 5, 10],
        [3, 'Contoh: Kebersihan personel', 'APD; Cuci tangan; Perhiasan', 1, 3, 5, 10]
      ]);
      sh.getRange(1, 1, 1, 7).setNote('Ganti contoh ini dengan 35 scope standar beserta nilai tetapnya.');
    });

  const def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (def && ss.getSheets().length > 1) ss.deleteSheet(def);

  Logger.log('Selesai.');
  Logger.log('Database : ' + ss.getUrl());
  Logger.log('Folder   : ' + folder.getUrl());
  Logger.log('Ketua    : ' + owner);
  Logger.log('Langkah berikut: isi Script Property CLIENT_ID, lalu Deploy sebagai Web app.');
}

function ensureSheet_(ss, name, header, onCreate) {
  let sh = ss.getSheetByName(name);
  if (sh) return sh;
  sh = ss.insertSheet(name);
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#e8eef6');
  sh.setFrozenRows(1);
  if (onCreate) onCreate(sh);
  return sh;
}

/* ------------------------------------------------------------------ */
/* WEB APP                                                             */
/* ------------------------------------------------------------------ */

function doGet() {
  return json_({ ok: true, app: 'audit-5r-gmp', tahap: 0 });
}

/**
 * Semua permintaan dari aplikasi web masuk ke sini (POST, body JSON sebagai text/plain
 * agar browser tidak mengirim preflight CORS).
 */
function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents || '{}');
    if (req.action === 'testerLogin') return json_({ ok: true, result: testerLogin_(req.data || {}) });
    const user = authenticate_(req.idToken);
    switch (req.action) {
      case 'whoami': return json_({ ok: true, user: user, master: readMaster_() });
      case 'upload': return json_({ ok: true, result: saveTemuan_(user, req.data || {}) });
      case 'report': return json_({ ok: true, result: buildTestReport_(user) });
      default: throw new Error('Aksi tidak dikenal: ' + req.action);
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ */
/* LOGIN                                                               */
/* ------------------------------------------------------------------ */

/**
 * Memeriksa ID token Google dari tombol "Login dengan Google" di aplikasi,
 * lalu mencocokkan email dengan daftar di sheet Auditor.
 */
function authenticate_(idToken) {
  if (!idToken) throw new Error('Belum login.');
  if (String(idToken).indexOf('tst.') === 0) return verifyTesterToken_(idToken);
  const clientId = PropertiesService.getScriptProperties().getProperty('CLIENT_ID');
  if (!clientId) throw new Error('Server belum dikonfigurasi: Script Property CLIENT_ID kosong.');

  const cache = CacheService.getScriptCache();
  const key = 'tok_' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken)).slice(0, 40);
  let info = null;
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
  const rows = sheet_(SHEET_AUDITOR).getDataRange().getValues().slice(1);
  const row = rows.find(function (r) { return String(r[0]).trim().toLowerCase() === email; });
  if (!row || String(row[3]).trim().toLowerCase() !== 'ya') {
    throw new Error('Akun ' + email + ' belum terdaftar sebagai auditor aktif. Hubungi Ketua Auditor.');
  }
  return { email: email, name: row[1] || info.name || email, role: row[2] || 'Auditor' };
}

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

function sheet_(name) {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Server belum disetup: jalankan fungsi setup() dulu.');
  const sh = SpreadsheetApp.openById(id).getSheetByName(name);
  if (!sh) throw new Error('Sheet "' + name + '" tidak ditemukan.');
  return sh;
}

function readMaster_() {
  const areas = sheet_(SHEET_AREA).getDataRange().getValues().slice(1)
    .filter(function (r) { return r[0] && String(r[2]).trim().toLowerCase() !== 'tidak'; })
    .map(function (r) { return { nama: String(r[0]), pic: String(r[1] || '') }; });
  const scopes = sheet_(SHEET_SCOPE).getDataRange().getValues().slice(1)
    .filter(function (r) { return r[1]; })
    .map(function (r) {
      return {
        no: r[0], nama: String(r[1]),
        aspek: String(r[2] || '').split(';').map(function (s) { return s.trim(); }).filter(String),
        nilai: { Minor: Number(r[3]) || 0, Major: Number(r[4]) || 0, Serius: Number(r[5]) || 0, Kritis: Number(r[6]) || 0 }
      };
    });
  return { areas: areas, scopes: scopes, kategori: KATEGORI };
}

function saveTemuan_(user, d) {
  ['area', 'scope', 'kategori', 'photo'].forEach(function (k) {
    if (!d[k]) throw new Error('Data belum lengkap: ' + k);
  });
  if (KATEGORI.indexOf(d.kategori) < 0) throw new Error('Kategori tidak valid.');
  const m = /^data:image\/jpeg;base64,(.+)$/.exec(d.photo);
  if (!m) throw new Error('Format foto harus JPEG.');

  const master = readMaster_();
  const scope = master.scopes.find(function (s) { return s.nama === d.scope; });
  if (!scope) throw new Error('Scope tidak dikenal: ' + d.scope);
  const nilai = scope.nilai[d.kategori];

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = temuanSheet_(user);
    // Cegah data ganda kalau HP mengirim ulang upload yang sama.
    if (d.clientId) {
      const found = sh.getRange(1, COL['Client ID'], sh.getLastRow(), 1)
        .createTextFinder(d.clientId).matchEntireCell(true).findNext();
      if (found) {
        const id = sh.getRange(found.getRow(), COL['ID']).getValue();
        return { id: id, duplikat: true };
      }
    }

    const tz = Session.getScriptTimeZone();
    const now = new Date();
    const id = 'T' + Utilities.formatDate(now, tz, 'yyMMdd-HHmmss') + '-' +
      Math.random().toString(36).slice(2, 5).toUpperCase();

    const blob = Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/jpeg',
      safeName_(id + '_' + d.area + '_' + d.scope) + '.jpg');
    const file = monthFolder_(now, user.tester).createFile(blob);

    sh.appendRow([
      id, now, user.tester ? user.name : user.email, d.area, d.scope, d.aspek || '', d.kategori, nilai,
      d.uraian || '', '', file.getId(), file.getUrl(),
      (d.width && d.height) ? d.width + 'x' + d.height : '', d.clientId || ''
    ]);
    const row = sh.getLastRow();
    sh.getRange(row, COL['Foto']).setValue(cellImage_(d.photo, id));
    sh.setRowHeight(row, 120);
    return { id: id, nilai: nilai, duplikat: false };
  } finally {
    lock.releaseLock();
  }
}

function monthFolder_(date, tester) {
  const root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  const name = (tester ? 'Foto Uji Tester ' : 'Foto ') + Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM');
  const it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

function safeName_(s) {
  return String(s).replace(/[^\w\-]+/g, '_').slice(0, 80);
}

function cellImage_(dataUrl, title) {
  return SpreadsheetApp.newCellImage().setSourceUrl(dataUrl).setAltTextTitle(title).build();
}

/* ------------------------------------------------------------------ */
/* LAPORAN UJI (.xlsx)                                                 */
/* ------------------------------------------------------------------ */

/**
 * Membuat file laporan uji berisi temuan terbaru dalam dua sheet:
 *   - "Foto di Sel"     : foto ditanam di dalam sel
 *   - "Foto Melayang"   : foto diletakkan di atas sel
 * lalu mengirimkannya ke aplikasi sebagai .xlsx.
 */
function buildTestReport_(user) {
  const src = temuanSheet_(user);
  const judul = user.tester ? 'Laporan Uji Tester' : 'Laporan Uji Tahap 0';
  const last = src.getLastRow();
  if (last < 2) throw new Error('Belum ada temuan untuk dibuatkan laporan.');
  const first = Math.max(2, last - MAX_TEMUAN_LAPORAN_UJI + 1);
  const rows = src.getRange(first, 1, last - first + 1, HEADER_TEMUAN.length).getValues();

  const tz = Session.getScriptTimeZone();
  const stamp = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HHmm');
  const rep = SpreadsheetApp.create(judul + ' - ' + stamp);
  const root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  DriveApp.getFileById(rep.getId()).moveTo(root);

  const head = ['No', 'ID', 'Waktu', 'Auditor', 'Area', 'Scope', 'Aspek', 'Kategori', 'Nilai', 'Uraian', 'Foto'];
  const fotoCol = head.length;
  const s1 = rep.getSheets()[0].setName('Foto di Sel');
  const s2 = rep.insertSheet('Foto Melayang');

  [s1, s2].forEach(function (s) {
    s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e8eef6');
    s.setFrozenRows(1);
    s.setColumnWidth(fotoCol, 170);
    s.setColumnWidth(10, 260);
  });

  rows.forEach(function (r, i) {
    const out = [i + 1, r[COL['ID'] - 1], Utilities.formatDate(new Date(r[COL['Waktu'] - 1]), tz, 'dd-MM-yyyy HH:mm'),
      r[COL['Auditor'] - 1], r[COL['Area'] - 1], r[COL['Scope'] - 1], r[COL['Aspek'] - 1],
      r[COL['Kategori'] - 1], r[COL['Nilai'] - 1], r[COL['Uraian'] - 1], ''];
    const rowNo = i + 2;
    const blob = DriveApp.getFileById(r[COL['File ID'] - 1]).getBlob();

    // Sheet 1: foto di dalam sel
    s1.getRange(rowNo, 1, 1, out.length).setValues([out]);
    s1.getRange(rowNo, fotoCol).setValue(
      cellImage_('data:image/jpeg;base64,' + Utilities.base64Encode(blob.getBytes()), String(out[1])));
    s1.setRowHeight(rowNo, 120);

    // Sheet 2: foto melayang di atas sel
    s2.getRange(rowNo, 1, 1, out.length).setValues([out]);
    s2.setRowHeight(rowNo, 120);
    const size = fitSize_(r[COL['Ukuran Foto'] - 1], 160, 112);
    s2.insertImage(blob, fotoCol, rowNo, 4, 4).setWidth(size.w).setHeight(size.h);
  });

  [s1, s2].forEach(function (s) {
    s.getRange(2, 1, rows.length, head.length).setVerticalAlignment('middle').setWrap(true);
  });
  SpreadsheetApp.flush();

  const res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + rep.getId() + '/export?format=xlsx', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) throw new Error('Gagal mengekspor .xlsx (kode ' + res.getResponseCode() + ').');

  return {
    fileName: judul + ' - ' + stamp + '.xlsx',
    base64: Utilities.base64Encode(res.getBlob().getBytes()),
    jumlah: rows.length,
    sheetUrl: user.role === 'Ketua' ? rep.getUrl() : ''
  };
}

function fitSize_(wxh, maxW, maxH) {
  const m = /^(\d+)x(\d+)$/.exec(String(wxh || ''));
  const w = m ? Number(m[1]) : 4, h = m ? Number(m[2]) : 3;
  const k = Math.min(maxW / w, maxH / h);
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

/* ------------------------------------------------------------------ */
/* LOGIN TESTER (tanpa Gmail)                                          */
/* ------------------------------------------------------------------ */
/*
 * Aktif hanya bila Script Property TESTER_CODE diisi. Mengosongkan atau
 * mengganti TESTER_CODE langsung membatalkan semua sesi tester yang berjalan.
 * Temuan tester masuk ke sheet "Temuan Uji" dan subfolder "Foto Uji Tester ...".
 */

function testerLogin_(d) {
  const code = PropertiesService.getScriptProperties().getProperty('TESTER_CODE');
  if (!code) throw new Error('Login tester sedang tidak aktif.');

  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('tester_fail') || 0);
  if (fails >= TESTER_MAX_FAIL_PER_HOUR) {
    throw new Error('Terlalu banyak percobaan kode yang salah. Coba lagi dalam 1 jam.');
  }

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
  if (parts.length !== 3 || testerSign_(parts[1], code) !== parts[2]) {
    throw new Error('Sesi tester tidak valid. Silakan login ulang.');
  }
  const info = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[1])).getDataAsString('UTF-8'));
  if (Number(info.exp) * 1000 < Date.now()) throw new Error('Sesi tester kedaluwarsa. Silakan login ulang.');
  return { email: 'tester', name: 'Tester: ' + info.name, role: 'Tester', tester: true };
}

/** Tanda tangan sesi; kuncinya ikut kode tester, jadi ganti kode = semua sesi lama batal. */
function testerSign_(payload, code) {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('SESSION_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('SESSION_SECRET', secret);
  }
  const sig = Utilities.computeHmacSha256Signature(payload, secret + '|' + code);
  return Utilities.base64EncodeWebSafe(sig);
}

function temuanSheet_(user) {
  if (!user.tester) return sheet_(SHEET_TEMUAN);
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'));
  return ensureSheet_(ss, SHEET_TEMUAN_UJI, HEADER_TEMUAN, function (sh) {
    sh.setColumnWidth(COL['Foto'], 170);
    sh.setColumnWidth(COL['Uraian'], 260);
    sh.setTabColor('#d08a00');
  });
}
