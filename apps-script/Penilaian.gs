/**
 * Audit 5R & GMP — Tahap 3: Penilaian kedua (Done / Not Done), perpanjangan 30 hari, Poin Akhir.
 *
 * Status temuan: Open -> Done | Not Done | Diperpanjang (Not Done + batas baru 30 hari, hanya 1 kali)
 *                Diperpanjang -> Done | Not Done (hasil akhir).
 * Poin Akhir = 100 − (Not Done × 0,5); tampil setelah tidak ada temuan Open.
 * Temuan Diperpanjang dihitung Not Done (sementara) sampai dinilai ulang.
 * Semua auditor boleh menilai dan mengubah hasil; setiap simpan tercatat di Log.
 */

const STATUS_NILAI = ['Done', 'Not Done'];
const PERPANJANG_HARI = 30;
const MAX_FOTO_SESUDAH = 4;

/* ================================================================== */
/* KOLOM BARU DI SHEET TEMUAN (otomatis, aman diulang)                  */
/* ================================================================== */

const kolomSiap_ = {};

/** Tambah kolom Tahap 3 di ujung kanan sheet Temuan / Temuan Uji bila belum ada. */
function ensureTemuanCols_(sh) {
  const name = sh.getName();
  if (kolomSiap_[name]) return sh;
  const n = HEADER.TEMUAN.length;
  if (sh.getLastColumn() >= n && sh.getRange(1, n).getValue() === HEADER.TEMUAN[n - 1]) {
    kolomSiap_[name] = true;
    return sh;
  }
  withLock_(function () {
    const have = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    if (have[n - 1] === HEADER.TEMUAN[n - 1]) return;
    if (have[C.TEMUAN['File Foto'] - 1] !== 'File Foto') throw new Error('Susunan kolom sheet "' + name + '" tidak dikenal. Hubungi admin.');
    if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
    const first = C.TEMUAN['File Foto'] + 1;
    const baru = HEADER.TEMUAN.slice(first - 1);   // kolom Tahap 3
    sh.getRange(1, first, 1, baru.length).setValues([baru]).setFontWeight('bold').setBackground('#e8eef6');
    sh.setColumnWidth(C.TEMUAN['Foto Sesudah'], 150);
    sh.setColumnWidth(C.TEMUAN['Catatan Penilaian'], 220);
    sh.hideColumns(C.TEMUAN['File Foto Sesudah']);
    // Isi Batas Waktu & Status untuk temuan lama.
    if (sh.getLastRow() > 1) {
      const rows = sh.getLastRow() - 1;
      const waktu = sh.getRange(2, C.TEMUAN['Waktu'], rows, 1).getValues();
      sh.getRange(2, C.TEMUAN['Batas Waktu'], rows, 1)
        .setValues(waktu.map(function (r) { return [r[0] ? tambahBulan_(tanggal_(r[0])) : '']; }))
        .setNumberFormat('dd-mm-yyyy');
    }
  });
  kolomSiap_[name] = true;
  return sh;
}

/* ================================================================== */
/* BACA TEMUAN                                                         */
/* ================================================================== */

/** Fungsi email -> nama dari sheet Auditor (selain itu apa adanya). */
function namaMap_() {
  const nama = {};
  values_(SH.AUDITOR).forEach(function (r) { if (r[0]) nama[String(r[0]).trim().toLowerCase()] = String(r[1] || r[0]); });
  return function (v) { return nama[String(v).trim().toLowerCase()] || String(v); };
}

function temuanObj_(r, namaOf) {
  const g = function (h) { return r[C.TEMUAN[h] - 1]; };
  const files = JSON.parse(g('File Foto') || '{}');
  const after = JSON.parse(g('File Foto Sesudah') || '{}');
  const tgl = tanggal_(g('Waktu'));
  const bb = g('Batas Perpanjangan'), tn = g('Tanggal Penilaian');
  return {
    uid: String(g('UID')), kode: String(g('Kode')), area: String(g('Area')), bulan: bulanOf_(g('Bulan')),
    tgl: tgl, bw: tambahBulan_(tgl), bb: bb instanceof Date ? tanggal_(bb) : null,
    auditor: namaOf(g('Auditor')), kelompok: String(g('Kelompok')), scopeId: String(g('Scope ID')), scope: String(g('Scope')),
    kategoriStandar: String(g('Kategori Standar')), kategori: String(g('Kategori')), aspek: String(g('Aspek 5R')),
    uraian: String(g('Uraian')), status: String(g('Status') || 'Open'),
    tglNilai: tn instanceof Date ? tn : null, penilai: g('Penilai') ? namaOf(g('Penilai')) : '',
    catatan: String(g('Catatan Penilaian') || ''),
    fotoIds: Object.keys(files).map(function (k) { return files[k]; }),
    sesudah: Object.keys(after).map(function (k) { return { id: k, fileId: after[k] }; })
  };
}

/** Semua temuan milik pengguna (asli / uji), opsional disaring area + bulan. */
function temuanRows_(user, area, bulan) {
  const sh = ensureTemuanCols_(temuanSheet_(user));
  if (sh.getLastRow() < 2) return [];
  const namaOf = namaMap_();
  return sh.getRange(2, 1, sh.getLastRow() - 1, HEADER.TEMUAN.length).getValues()
    .filter(function (r) {
      return r[C.TEMUAN['UID'] - 1] && (!area || r[C.TEMUAN['Area'] - 1] === area) && (!bulan || bulanOf_(r[C.TEMUAN['Bulan'] - 1]) === bulan);
    })
    .map(function (r) { return temuanObj_(r, namaOf); });
}

/** Ringkasan penilaian kedua untuk satu kumpulan temuan. */
function akhir_(rows) {
  const c = function (f) { return rows.filter(f).length; };
  const open = c(function (r) { return r.status === 'Open'; });
  const ext = c(function (r) { return r.status === 'Diperpanjang'; });
  const done = c(function (r) { return r.status === 'Done'; });
  const nd = rows.length - open - done;                       // Not Done + Diperpanjang
  const kritisNd = c(function (r) { return r.kategori === 'Kritis' && r.status !== 'Done' && r.status !== 'Open'; });
  const poin = 100 - nd * POIN_PER_TEMUAN;
  const ndPer = {};
  URUT_TK.forEach(function (k) {
    ndPer[k] = c(function (r) { return r.kategori === k && (r.status === 'Not Done' || r.status === 'Diperpanjang'); });
  });
  return { n: rows.length, open: open, ext: ext, done: done, nd: nd, ndPer: ndPer, dinilai: rows.length - open,
    tampil: rows.length > 0 && open === 0, final: open === 0 && ext === 0, poin: poin, predikat: predikat_(poin, kritisNd) };
}

function batasAktif_(r) { return r.status === 'Diperpanjang' && r.bb ? r.bb : r.bw; }
function tambahHari_(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function ymd_(d) { return d ? fmt_(d, 'yyyy-MM-dd') : ''; }

/* ================================================================== */
/* AKSI                                                                */
/* ================================================================== */

/** Daftar periode (area + bulan): yang masih perlu dinilai, lalu yang selesai (12 terakhir). */
function pkDaftar_(user) {
  const today = tanggal_(new Date());
  const grup = {};
  temuanRows_(user).forEach(function (r) {
    const k = r.area + '|' + r.bulan;
    (grup[k] = grup[k] || []).push(r);
  });
  const list = Object.keys(grup).map(function (k) {
    const rows = grup[k], a = akhir_(rows), kritis = rows.filter(function (r) { return r.kategori === 'Kritis'; }).length;
    const lewat = rows.filter(function (r) { return (r.status === 'Open' || r.status === 'Diperpanjang') && batasAktif_(r) < today; }).length;
    const poinAwal = 100 - rows.length * POIN_PER_TEMUAN;
    return { area: rows[0].area, bulan: rows[0].bulan, n: rows.length, lewat: lewat,
      poinAwal: poinAwal, predikatAwal: predikat_(poinAwal, kritis), akhir: a };
  });
  const perlu = list.filter(function (p) { return !p.akhir.final; }).sort(function (a, b) { return a.bulan.localeCompare(b.bulan) || a.area.localeCompare(b.area); });
  const selesai = list.filter(function (p) { return p.akhir.final; }).sort(function (a, b) { return b.bulan.localeCompare(a.bulan) || a.area.localeCompare(b.area); }).slice(0, 12);
  return { perlu: perlu, selesai: selesai, hariIni: ymd_(today) };
}

/** Isi satu periode untuk layar penilaian (disimpan di HP agar bisa dipakai tanpa sinyal). */
function pkPeriode_(user, d) {
  if (!d.area || !/^\d{4}-\d{2}$/.test(d.bulan || '')) throw new Error('Periode tidak valid.');
  const rows = temuanRows_(user, d.area, d.bulan)
    .sort(function (a, b) { return a.tgl - b.tgl || a.kode.localeCompare(b.kode); });
  const area = readMaster_(true, user).areas.find(function (a) { return a.nama === d.area; });
  const kritis = rows.filter(function (r) { return r.kategori === 'Kritis'; }).length;
  const poinAwal = 100 - rows.length * POIN_PER_TEMUAN;
  return {
    area: d.area, bulan: d.bulan, pic: area ? area.pic : '', poinAwal: poinAwal, predikatAwal: predikat_(poinAwal, kritis),
    hariIni: ymd_(tanggal_(new Date())),
    temuan: rows.map(function (r) {
      return { uid: r.uid, kode: r.kode, scope: r.scope, scopeId: r.scopeId, kelompok: r.kelompok, kategori: r.kategori,
        aspek: r.aspek, uraian: r.uraian, auditor: r.auditor, tgl: ymd_(r.tgl), batas: ymd_(r.bw), batasBaru: ymd_(r.bb),
        status: r.status, penilai: r.penilai, tglNilai: ymd_(r.tglNilai), catatan: r.catatan,
        nFoto: r.fotoIds.length, sesudahIds: r.sesudah.map(function (s) { return s.id; }) };
    })
  };
}

/** Foto satu temuan (saat audit + sesudah perbaikan) sebagai data URL. */
function pkFoto_(user, d) {
  const r = temuanRows_(user).find(function (x) { return x.uid === d.uid; });
  if (!r) throw new Error('Temuan tidak ditemukan.');
  const url = function (fileId) {
    try { return 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(fileId).getBlob().getBytes()); } catch (e) { return null; }
  };
  return {
    uid: r.uid,
    awal: r.fotoIds.map(url).filter(function (u) { return u; }),
    sesudah: r.sesudah.map(function (s) { return { id: s.id, dataUrl: url(s.fileId) }; }).filter(function (s) { return s.dataUrl; })
  };
}

/**
 * Simpan hasil penilaian (aman dikirim ulang dari antrean HP).
 * d: {uid, status:'Done'|'Not Done', perpanjang, catatan, waktu, photos:[{id, dataUrl?}]}
 */
function pkSimpan_(user, d) {
  if (STATUS_NILAI.indexOf(d.status) < 0) throw new Error('Pilih Done atau Not Done.');
  const photos = (d.photos || []).slice(0, MAX_FOTO_SESUDAH);
  const sh = ensureTemuanCols_(temuanSheet_(user));
  return withLock_(function () {
    const row = findRow_(sh, C.TEMUAN['UID'], d.uid);
    if (!row) throw new Error('Temuan tidak ditemukan di server (mungkin sudah dihapus auditor).');
    const cur = sh.getRange(row, 1, 1, HEADER.TEMUAN.length).getValues()[0];
    const r = temuanObj_(cur, function (v) { return String(v); });
    const t = parseTime_(d.waktu);

    let status = d.status, bb = r.bb;
    if (d.status === 'Not Done' && d.perpanjang) {
      if (!bb) { bb = tambahHari_(r.bw, PERPANJANG_HARI); status = 'Diperpanjang'; }
      else if (r.status === 'Diperpanjang') status = 'Diperpanjang';        // kiriman ulang yang sama
      // sudah pernah diperpanjang & dinilai ulang: perpanjangan hanya 1 kali -> tetap Not Done
    }

    // Foto sesudah: simpan yang baru ke Drive, buang yang dihapus.
    const oldFiles = JSON.parse(cur[C.TEMUAN['File Foto Sesudah'] - 1] || '{}');
    const files = {}, dataUrls = [];
    photos.forEach(function (p, i) {
      let fileId = oldFiles[p.id];
      if (!fileId) {
        const m = /^data:image\/jpeg;base64,(.+)$/.exec(p.dataUrl || '');
        if (!m) throw new Error('Foto sesudah belum terkirim lengkap, akan dicoba ulang.');
        const blob = Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/jpeg',
          safeName_(fmt_(t, 'yyMMdd-HHmmss') + '_' + r.area + '_' + r.scopeId + '_sesudah_' + (i + 1)) + '.jpg');
        fileId = monthFolder_(t, user.tester).createFile(blob).getId();
      }
      files[p.id] = fileId;
      dataUrls.push(p.dataUrl || null);
    });
    Object.keys(oldFiles).forEach(function (pid) { if (!files[pid]) trash_(oldFiles[pid]); });

    const set = function (h, v) { sh.getRange(row, C.TEMUAN[h]).setValue(v); };
    set('Status', status);
    set('Batas Waktu', r.bw);
    set('Batas Perpanjangan', bb || '');
    set('Tanggal Penilaian', t);
    set('Penilai', user.tester ? user.name : user.email);
    set('Catatan Penilaian', String(d.catatan || '').slice(0, 500));
    set('File Foto Sesudah', JSON.stringify(files));
    sh.getRange(row, C.TEMUAN['Batas Waktu'], 1, 2).setNumberFormat('dd-mm-yyyy');

    const order = photos.map(function (p) { return p.id; });
    const cell = sh.getRange(row, C.TEMUAN['Foto Sesudah']);
    if (!order.length) cell.clearContent();
    else if (Object.keys(oldFiles)[0] !== order[0]) {
      const url = dataUrls[0] || ('data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(files[order[0]]).getBlob().getBytes()));
      cell.setValue(SpreadsheetApp.newCellImage().setSourceUrl(url).setAltTextTitle(r.kode + ' sesudah').build());
      sh.setRowHeight(row, 110);
    }

    log_(user, 'Penilaian kedua', r.kode, r.area + ' · ' + r.scope + ' · ' + status + (bb ? ' (batas baru ' + fmt_(bb, 'dd-MM-yyyy') + ')' : ''));
    return { uid: r.uid, status: status, batasBaru: ymd_(bb), photoIds: order };
  });
}
