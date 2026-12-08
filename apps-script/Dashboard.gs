/**
 * Audit 5R & GMP — Tahap 4: Dashboard 6 bulan + rekap Excel.
 *
 * dbData_      : semua angka dashboard (peringkat, tren, tingkat, aspek 5R, scope, temuan terbuka, % Done)
 * dbRekapBuat_ : file rekap .xlsx 7 sheet (salinan di folder Drive "Laporan" / "Laporan Uji")
 * Hanya membaca data; tidak mengubah sheet Temuan / Sesi.
 */

const DB_BULAN = 6;
/** Warna area (urutan tetap, mengikuti urutan sheet Area — bukan peringkat). Area ke-9 dst abu-abu. */
const DB_WARNA = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const DB_ABU = '#8a96a3';

/* ================================================================== */
/* DATA                                                                */
/* ================================================================== */

function dbBulanList_(akhir) {
  const y = Number(akhir.slice(0, 4)), m = Number(akhir.slice(5, 7)) - 1, out = [];
  for (let i = DB_BULAN - 1; i >= 0; i--) out.push(fmt_(new Date(y, m - i, 1), 'yyyy-MM'));
  return out;
}

function dbData_(user, d) {
  const now = new Date(), today = tanggal_(now);
  const akhir = /^\d{4}-\d{2}$/.test((d && d.akhir) || '') ? d.akhir : fmt_(now, 'yyyy-MM');
  const bulan = dbBulanList_(akhir), idx = {};
  bulan.forEach(function (b, i) { idx[b] = i; });

  const rows = temuanRows_(user);

  // Area + bulan yang sudah diaudit (ada sesi), walau tanpa temuan.
  const diaudit = {};
  const ssh = sesiSheet_(user);
  if (ssh.getLastRow() > 1) {
    ssh.getRange(2, 1, ssh.getLastRow() - 1, HEADER.SESI.length).getValues().forEach(function (r) {
      if (r[C.SESI['Area'] - 1]) diaudit[r[C.SESI['Area'] - 1] + '|' + bulanOf_(r[C.SESI['Bulan'] - 1])] = true;
    });
  }

  // Urutan area = urutan sheet Area (aktif), lalu area lain yang punya data.
  const master = readMaster_(true, user).areas, pic = {};
  master.forEach(function (a) { pic[a.nama] = a.pic; });
  const names = master.filter(function (a) { return a.aktif; }).map(function (a) { return a.nama; });
  const tambah = function (a) { if (a && names.indexOf(a) < 0) names.push(a); };
  rows.forEach(function (r) {
    if (idx[r.bulan] != null || r.status === 'Open' || r.status === 'Diperpanjang') tambah(r.area);
  });

  const grup = {};
  rows.forEach(function (r) {
    if (idx[r.bulan] == null) return;
    const k = r.area + '|' + r.bulan;
    (grup[k] = grup[k] || []).push(r);
  });

  const per = {};
  names.forEach(function (a) {
    const x = { pic: pic[a] || '', audit: [], n: [], k: [], tk: [], awal: [], predAwal: [], akhir: [], predAkhir: [], final: [], done: [] };
    bulan.forEach(function (b) {
      const list = grup[a + '|' + b] || [], n = list.length;
      const aud = n > 0 || !!diaudit[a + '|' + b];
      const k = list.filter(function (r) { return r.kategori === 'Kritis'; }).length;
      const ak = akhir_(list);
      const awal = aud ? 100 - n * POIN_PER_TEMUAN : null;
      const pAkhir = !aud ? null : n === 0 ? 100 : ak.tampil ? ak.poin : null;
      x.audit.push(aud); x.n.push(n); x.k.push(k);
      x.tk.push(URUT_TK.map(function (t) { return list.filter(function (r) { return r.kategori === t; }).length; }));
      x.awal.push(awal); x.predAwal.push(aud ? predikat_(awal, k) : '');
      x.akhir.push(pAkhir); x.predAkhir.push(pAkhir == null ? '' : n === 0 ? predikat_(100, 0) : ak.predikat);
      x.final.push(aud && (n === 0 || ak.final)); x.done.push(ak.done);
    });
    per[a] = x;
  });

  // Aspek 5R dan scope: total 6 bulan, per area.
  const aspek = {}, scope = {};
  names.forEach(function (a) { aspek[a] = {}; ASPEK_5R.forEach(function (s) { aspek[a][s] = 0; }); });
  rows.forEach(function (r) {
    if (idx[r.bulan] == null || !per[r.area]) return;
    if (aspek[r.area][r.aspek] != null) aspek[r.area][r.aspek]++;
    const s = scope[r.scopeId] = scope[r.scopeId] || { id: r.scopeId, scope: r.scope, kelompok: r.kelompok, kategori: r.kategoriStandar || r.kategori, per: {} };
    s.per[r.area] = (s.per[r.area] || 0) + 1;
  });

  // Temuan belum selesai (semua bulan, termasuk sebelum 6 bulan terakhir).
  const terbuka = {}, lewat = [];
  names.forEach(function (a) { terbuka[a] = { open: 0, ext: 0, lewat: 0 }; });
  rows.forEach(function (r) {
    if (r.status !== 'Open' && r.status !== 'Diperpanjang') return;
    const t = terbuka[r.area];
    if (r.status === 'Open') t.open++; else t.ext++;
    const batas = batasAktif_(r);
    if (batas < today) {
      t.lewat++;
      lewat.push({ area: r.area, bulan: r.bulan, kode: r.kode, scope: r.scope, uraian: r.uraian, kategori: r.kategori,
        status: r.status, batas: ymd_(batas), hari: Math.round((today - batas) / 86400000) });
    }
  });
  lewat.sort(function (p, q) { return q.hari - p.hari || p.area.localeCompare(q.area); });

  return { bulan: bulan, hariIni: ymd_(today), areas: names, per: per, aspek: aspek,
    scope: Object.keys(scope).map(function (k) { return scope[k]; }), terbuka: terbuka, lewat: lewat,
    site: getSetting_(user, SITE_KEY) || '' };
}

/* ================================================================== */
/* REKAP EXCEL                                                         */
/* ================================================================== */

function dbBulanPendek_(b) { return BULAN_ID[Number(b.slice(5, 7)) - 1].slice(0, 3) + ' ' + b.slice(0, 4); }
function dbWarna_(i) { return i < DB_WARNA.length ? DB_WARNA[i] : DB_ABU; }
/** Peringkat: Poin Akhir bila ada, selain itu Poin Awal; area belum diaudit di bawah. */
function dbUrut_(x, i) {
  return x.areas.slice().sort(function (a, b) {
    const pa = x.per[a], pb = x.per[b];
    const va = pa.akhir[i] != null ? pa.akhir[i] : pa.awal[i], vb = pb.akhir[i] != null ? pb.akhir[i] : pb.awal[i];
    if (va == null || vb == null) return va == null ? (vb == null ? 0 : 1) : -1;
    return vb - va || pa.k[i] - pb.k[i] || x.areas.indexOf(a) - x.areas.indexOf(b);
  });
}
function dbPred_(sh, r, c, list) {
  const warna = { 'Baik Sekali': '#C6EFCE', 'Baik': '#DDEBF7', 'Cukup': '#FFF2CC', 'Perlu Perbaikan': '#FFC7CE' };
  if (!list.length) return;
  sh.getRange(r, c, list.length, 1).setBackgrounds(list.map(function (t) { return [warna[t] || '#FFFFFF']; })).setHorizontalAlignment('center');
}

function dbRekapBuat_(user, d) {
  const x = dbData_(user, d);
  const b0 = x.bulan[0], b5 = x.bulan[DB_BULAN - 1];
  const fileName = (user.tester ? 'UJI_' : '') + 'Rekap_Audit_5R_GMP_' + b0 + '_sd_' + b5 + '.xlsx';
  const sub = (x.site ? x.site + ' · ' : '') + dbBulanPendek_(b0) + ' – ' + dbBulanPendek_(b5) +
    ' · dibuat ' + fmt_(new Date(), 'dd-MM-yyyy HH:mm') + ' oleh ' + user.name + (user.tester ? ' · DATA UJI' : '');

  const tmp = SpreadsheetApp.create('(sementara) ' + fileName.replace(/\.xlsx$/, ''));
  const tmpFile = DriveApp.getFileById(tmp.getId());
  try {
    tmpFile.moveTo(laporanFolder_(user));
    tmp.setSpreadsheetTimeZone(Session.getScriptTimeZone());
    const s1 = tmp.getSheets()[0].setName('Peringkat');
    dbSheetPeringkat_(s1, x, sub);
    dbSheetTren_(tmp.insertSheet('Tren Poin'), x, sub);
    dbSheetTingkat_(tmp.insertSheet('Temuan per Tingkat'), x, sub);
    dbSheetAspek_(tmp.insertSheet('Aspek 5R'), x, sub);
    dbSheetScope_(tmp.insertSheet('Scope Teratas'), x, sub);
    dbSheetTerbuka_(tmp.insertSheet('Temuan Terbuka'), x, sub);
    dbSheetSelesai_(tmp.insertSheet('Penyelesaian'), x, sub);
    tmp.getSheets().forEach(function (s) { s.setHiddenGridlines(true); });
    tmp.setActiveSheet(s1);
    SpreadsheetApp.flush();

    const res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + tmp.getId() + '/export?format=xlsx', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) throw new Error('Gagal mengekspor rekap ke Excel (kode ' + res.getResponseCode() + '). Coba lagi.');
    const blob = res.getBlob().setName(fileName)
      .setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const folder = laporanFolder_(user);
    withLock_(function () {
      const it = folder.getFilesByName(fileName);
      while (it.hasNext()) it.next().setTrashed(true);
      folder.createFile(blob);
    });
    log_(user, 'Buat rekap', b0 + ' s/d ' + b5, x.areas.length + ' area');
    return { nama: fileName, b64: Utilities.base64Encode(blob.getBytes()) };
  } finally {
    try { tmpFile.setTrashed(true); } catch (e) { /* abaikan */ }
  }
}

function dbSheetPeringkat_(sh, x, sub) {
  lTitle_(sh, 'Rekap Audit 5R & GMP – Peringkat Area', sub);
  let r = 4;
  for (let i = DB_BULAN - 1; i >= 0; i--) {
    lSec_(sh, r, 1, BULAN_ID[Number(x.bulan[i].slice(5, 7)) - 1] + ' ' + x.bulan[i].slice(0, 4));
    lHead_(sh, r + 1, 1, ['Peringkat', 'Area', 'PIC', 'Temuan', 'Kritis', 'Poin Awal', 'Predikat Awal', 'Poin Akhir', 'Predikat Akhir']);
    const urut = dbUrut_(x, i);
    const data = urut.map(function (a, j) {
      const p = x.per[a];
      if (!p.audit[i]) return [j + 1, a, p.pic, '', '', '—', 'Belum diaudit', '—', ''];
      return [j + 1, a, p.pic, p.n[i], p.k[i], p.awal[i], p.predAwal[i],
        p.akhir[i] == null ? '—' : p.akhir[i], p.akhir[i] == null ? 'Belum dinilai' : p.predAkhir[i] + (p.final[i] ? '' : ' (sementara)')];
    });
    if (data.length) {
      lTable_(sh, r + 2, 1, data);
      lCenter_(sh, r + 2, 1, data.length, 1); lCenter_(sh, r + 2, 4, data.length, 3); lCenter_(sh, r + 2, 8, data.length, 1);
      sh.getRange(r + 2, 6, data.length, 1).setNumberFormat('0.0'); sh.getRange(r + 2, 8, data.length, 1).setNumberFormat('0.0');
      dbPred_(sh, r + 2, 7, data.map(function (q) { return q[6]; }));
      dbPred_(sh, r + 2, 9, data.map(function (q) { return String(q[8]).replace(' (sementara)', ''); }));
      sh.getRange(r + 2, 5, data.length, 1).setFontColors(data.map(function (q) { return [q[4] > 0 ? '#C00000' : '#000000']; }));
    }
    r += data.length + 3;
  }
  lWidths_(sh, [10, 26, 16, 9, 8, 10, 18, 10, 22]);
  sh.setFrozenRows(3);
}

function dbSheetTren_(sh, x, sub) {
  lTitle_(sh, 'Tren Poin per Area (6 bulan)', sub);
  const head = ['Bulan'].concat(x.areas);
  const blok = [['Poin Awal', 'awal', 4], ['Poin Akhir', 'akhir', 24]];
  blok.forEach(function (bk) {
    lSec_(sh, bk[2], 1, bk[0]);
    lHead_(sh, bk[2] + 1, 1, head);
    const data = x.bulan.map(function (b, i) {
      return [dbBulanPendek_(b)].concat(x.areas.map(function (a) { const v = x.per[a][bk[1]][i]; return v == null ? '' : v; }));
    });
    lTable_(sh, bk[2] + 2, 1, data);
    sh.getRange(bk[2] + 2, 2, DB_BULAN, x.areas.length).setNumberFormat('0.0').setHorizontalAlignment('center');
    x.areas.forEach(function (a, j) { sh.getRange(bk[2] + 1, 2 + j).setBackground(dbWarna_(j)).setFontColor(j >= 1 && j <= 4 ? '#0b0b0b' : '#FFFFFF'); });
    if (!x.areas.length) return;
    sh.insertChart(sh.newChart().setChartType(Charts.ChartType.LINE)
      .addRange(sh.getRange(bk[2] + 1, 1, DB_BULAN + 1, x.areas.length + 1)).setNumHeaders(1)
      .setPosition(bk[2], x.areas.length + 3, 0, 0)
      .setOption('title', bk[0] + ' per area').setOption('width', 620).setOption('height', 300)
      .setOption('colors', x.areas.map(function (a, j) { return dbWarna_(j); }))
      .setOption('lineWidth', 2).setOption('pointSize', 7).setOption('interpolateNulls', false)
      .setOption('vAxis', { minValue: 85, maxValue: 100, viewWindow: { min: 85, max: 100 } })
      .setOption('legend', { position: 'right' })
      .build());
  });
  sh.getRange(24 + DB_BULAN + 3, 1).setValue('Sel kosong: bulan itu belum diaudit, atau Poin Akhir belum ada (masih ada temuan Open).')
    .setFontStyle('italic').setFontColor(L_GREY);
  lWidths_(sh, [12].concat(x.areas.map(function () { return 14; })));
}

function dbSheetTingkat_(sh, x, sub) {
  lTitle_(sh, 'Temuan per Tingkat', sub);
  lHead_(sh, 4, 1, ['Bulan'].concat(URUT_TK).concat(['Total']));
  const data = x.bulan.map(function (b, i) {
    const t = URUT_TK.map(function (k, j) { return x.areas.reduce(function (s, a) { return s + x.per[a].tk[i][j]; }, 0); });
    return [dbBulanPendek_(b)].concat(t).concat([t.reduce(function (s, v) { return s + v; }, 0)]);
  });
  lTable_(sh, 5, 1, data);
  lCenter_(sh, 5, 2, DB_BULAN, 5);
  URUT_TK.forEach(function (k, j) { sh.getRange(5, 2 + j, DB_BULAN, 1).setBackground(L_TK[k][0]).setFontColor(L_TK[k][1]); });
  sh.getRange(5, 6, DB_BULAN, 1).setFontWeight('bold');

  const r = 7 + DB_BULAN;
  lSec_(sh, r, 1, 'Per area (total 6 bulan)');
  lHead_(sh, r + 1, 1, ['Area'].concat(URUT_TK).concat(['Total']));
  const pa = x.areas.map(function (a) {
    const t = URUT_TK.map(function (k, j) { return x.per[a].tk.reduce(function (s, m) { return s + m[j]; }, 0); });
    return [a].concat(t).concat([t.reduce(function (s, v) { return s + v; }, 0)]);
  });
  if (pa.length) {
    lTable_(sh, r + 2, 1, pa);
    lCenter_(sh, r + 2, 2, pa.length, 5);
    URUT_TK.forEach(function (k, j) { sh.getRange(r + 2, 2 + j, pa.length, 1).setBackground(L_TK[k][0]).setFontColor(L_TK[k][1]); });
    sh.getRange(r + 2, 6, pa.length, 1).setFontWeight('bold');
  }
  sh.insertChart(sh.newChart().setChartType(Charts.ChartType.COLUMN)
    .addRange(sh.getRange(4, 1, DB_BULAN + 1, 5)).setNumHeaders(1)
    .setPosition(4, 8, 0, 0)
    .setOption('title', 'Temuan per tingkat per bulan').setOption('isStacked', true)
    .setOption('colors', URUT_TK.map(function (k) { return L_TK[k][1]; }))
    .setOption('legend', { position: 'right' }).setOption('width', 560).setOption('height', 300)
    .build());
  lWidths_(sh, [26, 9, 9, 9, 9, 9]);
}

function dbSheetAspek_(sh, x, sub) {
  lTitle_(sh, 'Temuan per Aspek 5R per Area (total 6 bulan)', sub);
  lHead_(sh, 4, 1, ['Area'].concat(ASPEK_5R).concat(['Total']));
  const data = x.areas.map(function (a) {
    const v = ASPEK_5R.map(function (s) { return x.aspek[a][s]; });
    return [a].concat(v).concat([v.reduce(function (p, q) { return p + q; }, 0)]);
  });
  const tot = ['Total'].concat(ASPEK_5R.map(function (s, j) { return data.reduce(function (p, q) { return p + q[1 + j]; }, 0); }));
  tot.push(tot.slice(1).reduce(function (p, q) { return p + q; }, 0));
  data.push(tot);
  lTable_(sh, 5, 1, data);
  lCenter_(sh, 5, 2, data.length, ASPEK_5R.length + 1);
  sh.getRange(5 + data.length - 1, 1, 1, ASPEK_5R.length + 2).setFontWeight('bold');
  sh.getRange(5, ASPEK_5R.length + 2, data.length, 1).setFontWeight('bold');
  lWidths_(sh, [26, 10, 10, 10, 10, 10, 10]);
}

function dbSheetScope_(sh, x, sub) {
  lTitle_(sh, 'Scope yang Paling Sering Jadi Temuan (10 teratas, 6 bulan)', sub);
  lHead_(sh, 4, 1, ['No', 'Kode', 'Scope', 'Kelompok', 'Tingkat standar', 'Jumlah temuan', 'Area terbanyak']);
  const top = x.scope.map(function (s) {
    const n = Object.keys(s.per).reduce(function (p, a) { return p + s.per[a]; }, 0);
    const maxA = Object.keys(s.per).sort(function (a, b) { return s.per[b] - s.per[a]; })[0];
    return { s: s, n: n, area: maxA + ' (' + s.per[maxA] + ')' };
  }).sort(function (a, b) { return b.n - a.n || a.s.id.localeCompare(b.s.id); }).slice(0, 10);
  if (!top.length) { sh.getRange(5, 1).setValue('Belum ada temuan dalam 6 bulan ini.').setFontColor(L_GREY); return; }
  const data = top.map(function (t, i) { return [i + 1, t.s.id, t.s.scope, t.s.kelompok, t.s.kategori, t.n, t.area]; });
  lTable_(sh, 5, 1, data);
  lCenter_(sh, 5, 1, data.length, 1); lCenter_(sh, 5, 6, data.length, 1);
  lTk_(sh, 5, 5, data.map(function (q) { return q[4]; }));
  sh.getRange(5, 6, data.length, 1).setFontWeight('bold');
  lWidths_(sh, [6, 10, 30, 12, 14, 14, 28]);
}

function dbSheetTerbuka_(sh, x, sub) {
  lTitle_(sh, 'Temuan Belum Selesai (per ' + fmt_(tanggal_(x.hariIni), 'dd-MM-yyyy') + ')', sub);
  lHead_(sh, 4, 1, ['Area', 'Open', 'Lewat batas waktu', 'Diperpanjang', 'Total belum selesai']);
  const data = x.areas.map(function (a) { const t = x.terbuka[a]; return [a, t.open, t.lewat, t.ext, t.open + t.ext]; });
  if (data.length) {
    lTable_(sh, 5, 1, data);
    lCenter_(sh, 5, 2, data.length, 4);
    sh.getRange(5, 3, data.length, 1).setFontColors(data.map(function (q) { return [q[2] > 0 ? '#C00000' : '#000000']; }));
    sh.getRange(5, 5, data.length, 1).setFontWeight('bold');
  }
  const r = 7 + data.length;
  lSec_(sh, r, 1, 'Daftar temuan lewat batas waktu');
  lHead_(sh, r + 1, 1, ['Area', 'Bulan audit', 'Kode', 'Scope', 'Uraian', 'Tingkat', 'Status', 'Batas waktu', 'Terlambat (hari)']);
  if (!x.lewat.length) { sh.getRange(r + 2, 1).setValue('Tidak ada.').setFontColor(L_GREY); }
  else {
    const rows = x.lewat.map(function (t) { return [t.area, dbBulanPendek_(t.bulan), t.kode, t.scope, t.uraian, t.kategori, t.status, tanggal_(t.batas), t.hari]; });
    lTable_(sh, r + 2, 1, rows);
    lTk_(sh, r + 2, 6, rows.map(function (q) { return q[5]; }));
    sh.getRange(r + 2, 8, rows.length, 1).setNumberFormat('dd-mm-yyyy');
    sh.getRange(r + 2, 9, rows.length, 1).setFontColor('#C00000').setHorizontalAlignment('center');
  }
  lWidths_(sh, [24, 12, 16, 22, 44, 10, 13, 12, 12]);
}

function dbSheetSelesai_(sh, x, sub) {
  lTitle_(sh, 'Penyelesaian Temuan (% Done)', sub);
  lHead_(sh, 4, 1, ['Area'].concat(x.bulan.map(dbBulanPendek_)).concat(['Total Done', 'Total temuan', '% Done']));
  const data = x.areas.map(function (a) {
    const p = x.per[a];
    let d = 0, n = 0;
    const per = x.bulan.map(function (b, i) {
      if (!p.final[i] || !p.n[i]) return '';
      d += p.done[i]; n += p.n[i];
      return p.done[i] / p.n[i];
    });
    return [a].concat(per).concat([d, n, n ? d / n : '']);
  });
  if (data.length) {
    lTable_(sh, 5, 1, data);
    lCenter_(sh, 5, 2, data.length, DB_BULAN + 3);
    sh.getRange(5, 2, data.length, DB_BULAN).setNumberFormat('0%');
    sh.getRange(5, DB_BULAN + 4, data.length, 1).setNumberFormat('0%').setFontWeight('bold');
  }
  sh.getRange(6 + data.length, 1).setValue('Hanya bulan yang penilaian keduanya sudah selesai (tidak ada temuan Open atau Diperpanjang). Sel kosong: belum selesai atau tanpa temuan.')
    .setFontStyle('italic').setFontColor(L_GREY);
  lWidths_(sh, [26].concat(x.bulan.map(function () { return 11; })).concat([11, 12, 10]));
}
