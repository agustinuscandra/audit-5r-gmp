/* Audit 5R & GMP — aplikasi lapangan, Tahap 1–4 */
(function () {
  'use strict';

  const CFG = window.APP_CONFIG || {};
  const MAX_SIDE = 1280, MAX_PIXELS = 950000, JPEG_QUALITY = 0.75;   // < 1 juta piksel: syarat foto di sel Sheets
  const KEEP_DAYS = 30;                                               // riwayat sesi selesai disimpan di HP
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const fmtPoin = (n) => Number(n).toFixed(1).replace('.', ',');
  const fmtTgl = (iso) => new Date(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtJam = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const ym = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  const bulanIni = () => ym(new Date());   // waktu lokal HP (bukan UTC)
  const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const bulanLabel = (b) => BULAN_ID[Number(b.slice(5, 7)) - 1] + ' ' + b.slice(0, 4);
  const PREDIKAT = ['Baik Sekali', 'Baik', 'Cukup', 'Perlu Perbaikan'];
  const predBadge = (t) => t ? `<span class="pred p${PREDIKAT.indexOf(t)}">${esc(t)}</span>` : '';

  const st = {
    token: null, user: null, master: null,
    page: 'login', params: {}, stack: [],
    draft: null, admin: null, syncing: false, syncMsg: '', syncErr: false
  };

  /* =================================================================== */
  /* Penyimpanan di HP (IndexedDB)                                       */
  /* =================================================================== */
  const db = {
    _p: null,
    open() {
      if (this._p) return this._p;
      this._p = new Promise((resolve, reject) => {
        const r = indexedDB.open('audit5r', 2);
        r.onupgradeneeded = () => {
          const d = r.result, has = (n) => d.objectStoreNames.contains(n);
          if (!has('sesi')) d.createObjectStore('sesi', { keyPath: 'uid' });
          if (!has('temuan')) d.createObjectStore('temuan', { keyPath: 'uid' }).createIndex('sesiUid', 'sesiUid');
          if (!has('kv')) d.createObjectStore('kv');
          if (!has('nilai')) d.createObjectStore('nilai', { keyPath: 'uid' });   // Tahap 3: antrean penilaian kedua
        };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      return this._p;
    },
    async tx(store, mode, fn) {
      const d = await this.open();
      return new Promise((resolve, reject) => {
        const t = d.transaction(store, mode);
        const out = fn(t.objectStore(store));
        t.oncomplete = () => resolve(out && 'result' in out ? out.result : out);
        t.onerror = () => reject(t.error);
      });
    },
    get(store, key) { return this.tx(store, 'readonly', (s) => s.get(key)); },
    put(store, val, key) { return this.tx(store, 'readwrite', (s) => s.put(val, key)); },
    del(store, key) { return this.tx(store, 'readwrite', (s) => s.delete(key)); },
    all(store) { return this.tx(store, 'readonly', (s) => s.getAll()); },
    byIndex(store, idx, key) { return this.tx(store, 'readonly', (s) => s.index(idx).getAll(key)); }
  };
  const owner = () => (st.user ? st.user.email + '|' + st.user.name : '');
  async function mySesi() { return (await db.all('sesi')).filter((s) => s.owner === owner()); }
  async function temuanOf(sesiUid) { return (await db.byIndex('temuan', 'sesiUid', sesiUid)).filter((t) => !t.deleted).sort((a, b) => a.waktu.localeCompare(b.waktu)); }
  const isDirty = (t) => t.deleted ? !!t.everSynced : t.rev !== t.syncedRev;
  const prefs = { get: (k, d) => { const v = localStorage.getItem('pref.' + k); return v == null ? d : JSON.parse(v); }, set: (k, v) => localStorage.setItem('pref.' + k, JSON.stringify(v)) };

  /* =================================================================== */
  /* Komunikasi dengan backend                                           */
  /* =================================================================== */
  async function api(action, data) {
    let res;
    try {
      res = await fetch(CFG.BACKEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // tanpa preflight CORS
        body: JSON.stringify({ action, idToken: st.token, epoch: st.epoch, data })
      });
    } catch (e) {
      const err = new Error('Tidak ada koneksi ke server.'); err.offline = true; throw err;
    }
    const out = await res.json().catch(() => ({ ok: false, error: 'Jawaban server tidak terbaca.' }));
    if (!out.ok) {
      const err = new Error(out.error || 'Gagal.');
      err.auth = /login|kedaluwarsa|token|belum terdaftar|tidak valid/i.test(out.error || '');
      throw err;
    }
    return out.result;
  }

  /* =================================================================== */
  /* Login                                                               */
  /* =================================================================== */
  function decodeJwt(token) {
    const p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(p))));
  }
  function tokenValid(token) {
    try { return decodeJwt(token).exp * 1000 > Date.now() + 60000; } catch (e) { return false; }
  }
  function loadGis() {
    if (window.google && google.accounts) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  let gisReady = false;
  async function initGis() {
    await loadGis();
    if (!gisReady) {
      google.accounts.id.initialize({ client_id: CFG.GOOGLE_CLIENT_ID, callback: (r) => onToken(r.credential), auto_select: true });
      gisReady = true;
    }
  }

  async function onToken(token, quiet) {
    st.token = token;
    sessionStorage.setItem('idToken', token);
    try {
      const out = await api('whoami');
      const sameUser = st.user && st.user.email === out.user.email && st.user.name === out.user.name;
      st.user = out.user;
      st.master = out.master;
      localStorage.setItem('lastUser', JSON.stringify(out.user));
      await db.put('kv', out.master, 'master');
      updateWho();
      const dibuang = await terapkanEpoch(out.epoch);
      if (!sameUser || st.page === 'login' || dibuang) { st.stack = []; await resumeOrHome(); }
      else render();
      sync();
    } catch (e) {
      if (e.offline && st.user) { render(); return; }   // offline: tetap pakai data di HP
      if (!quiet) toLogin(e.message);
    }
  }

  async function resumeOrHome() {
    const aktif = (await mySesi()).find((s) => s.status === 'berjalan');
    st.stack = [];
    if (aktif) { st.stack = [['home', {}]]; history.pushState({ n: 1 }, ''); show('sesi', { uid: aktif.uid }); } else show('home');
  }

  function toLogin(msg) {
    st.token = null;
    sessionStorage.removeItem('idToken');
    st.page = 'login'; st.params = { msg: msg || '' }; st.stack = [];
    render();
  }

  async function logout() {
    const pending = (await pendingCount());
    if (!confirm(pending ? `Masih ada ${pending} data yang belum terupload. Data tetap tersimpan di HP dan terkirim setelah Anda login lagi. Keluar?` : 'Keluar dari aplikasi?')) return;
    if (st.user && st.user.role !== 'Tester' && window.google && google.accounts) google.accounts.id.disableAutoSelect();
    st.user = null; st.master = null; st.epoch = undefined;
    localStorage.removeItem('lastUser');
    updateWho();
    toLogin('');
  }

  function updateWho() {
    const w = $('#who');
    w.hidden = !st.user;
    if (st.user) w.textContent = st.user.name + ' · ' + st.user.role;
    const b = $('#banner');
    if (st.user && st.user.role === 'Tester') {
      b.hidden = false; b.className = 'banner tester';
      b.textContent = 'Mode tester: temuan dan Menu Ketua memakai sheet uji terpisah (tab oranye), tidak mengubah data audit asli.';
    } else b.hidden = true;
  }

  /* =================================================================== */
  /* Navigasi                                                            */
  /* =================================================================== */
  function show(page, params) {
    if (page !== 'home') st.notice = '';
    st.page = page; st.params = params || {};
    render(); window.scrollTo(0, 0);
  }
  function go(page, params) {
    st.stack.push([st.page, st.params]);
    history.pushState({ n: st.stack.length }, '');
    show(page, params);
  }
  function back() {
    const prev = st.stack.pop();
    if (prev) show(prev[0], prev[1]); else show('home');
  }
  window.addEventListener('popstate', () => { if (st.stack.length) back(); });
  $('#back').onclick = () => history.back();
  $('#who').onclick = logout;

  function setTop(title, sub) {
    $('#title').innerHTML = esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    $('#back').hidden = !st.stack.length || st.page === 'login';
  }
  function setFab(label, fn) {
    const f = $('#fab');
    if (!label) { f.hidden = true; return; }
    f.hidden = false; f.textContent = label; f.onclick = fn;
  }

  async function render() {
    const page = st.page;
    document.body.classList.toggle('wide', page === 'dashboard' && window.innerWidth >= 1000);
    const html = await pages[page](st.params);
    if (page !== st.page) return;   // pindah halaman saat menunggu
    $('#view').innerHTML = html;
    const after = afterRender[page];
    if (after) after(st.params);
  }

  /* =================================================================== */
  /* Halaman                                                             */
  /* =================================================================== */
  const pages = {};
  const afterRender = {};

  /* ---------- Login ---------- */
  pages.login = (p) => {
    setTop('Audit 5R & GMP'); setFab(null);
    return `<section class="card">
      <h2 style="font-size:20px">Masuk</h2>
      <p>Login dengan akun Gmail yang sudah didaftarkan Ketua Auditor.</p>
      <div id="gBtn"></div>
      <form id="testerForm" novalidate>
        <div class="or"><span>atau, untuk tester tanpa Gmail</span></div>
        <label class="field"><span>Nama Anda</span><input id="testerName" type="text" autocomplete="name" maxlength="40" placeholder="contoh: Budi" value="${esc(localStorage.getItem('testerName') || '')}"></label>
        <label class="field"><span>Kode tester</span><input id="testerCode" type="password" autocomplete="off" autocapitalize="characters"></label>
        <button id="testerBtn" class="btn" type="submit">Masuk sebagai Tester</button>
      </form>
      <p id="loginMsg" class="msg ${p.msg ? 'err' : ''}" role="alert">${esc(p.msg || '')}</p></section>`;
  };
  afterRender.login = () => {
    $('#testerForm').onsubmit = onTesterLogin;
    if (!CFG.GOOGLE_CLIENT_ID || !CFG.BACKEND_URL) { msg('loginMsg', 'config.js belum diisi (GOOGLE_CLIENT_ID / BACKEND_URL).', 'err'); return; }
    initGis().then(() => {
      google.accounts.id.renderButton($('#gBtn'), { theme: 'filled_blue', size: 'large', text: 'signin_with', locale: 'id', width: 280 });
      google.accounts.id.prompt();
    }).catch(() => msg('loginMsg', 'Gagal memuat layanan login Google. Periksa koneksi.', 'err'));
  };
  async function onTesterLogin(ev) {
    ev.preventDefault();
    const name = $('#testerName').value.trim(), code = $('#testerCode').value.trim();
    if (!name || !code) { msg('loginMsg', 'Isi nama dan kode tester.', 'err'); return; }
    $('#testerBtn').disabled = true; msg('loginMsg', 'Memeriksa kode…');
    try {
      st.token = null;
      const out = await api('testerLogin', { name, code });
      localStorage.setItem('testerName', name);
      await onToken(out.token);
    } catch (e) {
      msg('loginMsg', e.message, 'err');
      if ($('#testerBtn')) $('#testerBtn').disabled = false;
    }
  }

  /* ---------- Beranda ---------- */
  pages.home = async () => {
    setTop('Audit 5R & GMP', new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }));
    const sesi = await mySesi();
    const aktif = sesi.find((s) => s.status === 'berjalan');
    setFab(aktif ? null : '+ Mulai audit', () => go('mulai'));
    const dash = await db.get('kv', 'dash|' + owner());
    const riwayat = sesi.filter((s) => s.status === 'selesai').sort((a, b) => b.mulai.localeCompare(a.mulai)).slice(0, 15);
    const rows = await Promise.all(riwayat.map(async (s) => {
      const n = (await temuanOf(s.uid)).length;
      return `<li><button class="item plain" data-sesi="${s.uid}"><span><b>${esc(s.area)}</b><span class="muted">${esc(fmtTgl(s.mulai))} · ${n} temuan</span></span><span>›</span></button></li>`;
    }));
    return `${st.notice ? `<div class="qa">${esc(st.notice)}</div>` : ''}${aktif ? `<div class="card"><h2>Sesi berjalan</h2><p><b>${esc(aktif.area)}</b> · mulai ${fmtJam(aktif.mulai)}</p><button class="btn primary" data-sesi="${aktif.uid}">Lanjutkan sesi</button></div>` : ''}
      ${await syncBar()}
      <div class="card"><h2>Poin area bulan ini</h2>
        ${dash ? `<table class="tbl">${dash.areas.map((a) => `<tr><td>${esc(a.nama)}<div class="muted">${a.temuan} temuan${a.kritis ? ` · ${a.kritis} Kritis` : ''}</div></td><td class="num">${fmtPoin(a.poin)}<div>${predBadge(a.predikat)}</div></td></tr>`).join('')}</table>
        <p class="muted" style="margin:8px 0 0">Poin = 100 − (jumlah temuan bulan ini × 0,5). Predikat turun 1 tingkat bila ada temuan Kritis. Diperbarui ${esc(new Date(dash.at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }))}.</p>`
        : '<p class="muted" style="margin:0">Memuat…</p>'}</div>
      ${await pkHomeCard()}
      <div class="card"><h2>Dashboard</h2><p>Peringkat area, tren poin 6 bulan, dan temuan yang belum selesai.</p><button class="btn" data-go="dashboard">Buka dashboard</button></div>
      <div class="card"><h2>Laporan bulanan</h2><p>Laporan resmi Excel per area per bulan, untuk manajemen.</p><button class="btn" data-go="laporan">Buat laporan</button></div>
      ${riwayat.length ? `<div class="card"><h2>Riwayat sesi di HP ini</h2><ul class="list">${rows.join('')}</ul><p class="muted" style="margin:8px 0 0">Sesi selesai disimpan ${KEEP_DAYS} hari; temuannya masih bisa diedit atau dihapus.</p></div>` : ''}
      ${isKetuaMenu() ? `<div class="card menu"><h2>Menu Ketua${uji() ? ' <span class="muted">(data uji)</span>' : ''}</h2>
        <button data-go="adminAuditor">Auditor <span>›</span></button>
        <button data-go="adminArea">Area &amp; PIC <span>›</span></button>
        <button data-go="adminStandar">Standar 35 scope <span>›</span></button>
        <button data-go="adminSite">Nama pabrik / site <span>›</span></button>
        ${isKetuaAsli() ? '<button data-go="adminReset">Reset data <span>›</span></button>' : ''}</div>` : ''}`;
  };
  afterRender.home = () => {
    bindCommon();
    refreshDashboard();
  };
  let dashFetched = 0;
  async function refreshDashboard(force) {
    if (!force && Date.now() - dashFetched < 60000) return;
    dashFetched = Date.now();
    try {
      const d = await api('dashboard', { bulan: bulanIni() });
      d.at = new Date().toISOString();
      await db.put('kv', d, 'dash|' + owner());
      if (st.page === 'home') render();
      const pk = await api('pkDaftar');
      pk.at = new Date().toISOString();
      await db.put('kv', pk, 'pkd|' + owner());
      if (st.page === 'home') render();
    } catch (e) { if (e.auth) toLogin(e.message); }
  }

  /* ---------- Mulai sesi ---------- */
  pages.mulai = () => {
    setTop('Mulai audit'); setFab(null);
    const areas = st.master.areas;
    if (!areas.length) return '<div class="card"><p>Belum ada area aktif. Ketua Auditor perlu menambah area dulu.</p></div>';
    const last = prefs.get('lastArea', '');
    const sel = areas.find((a) => a.nama === last) || areas[0];
    return `<div class="card">
      <label class="field"><span>Area</span><select id="selArea">${areas.map((a) => `<option ${a === sel ? 'selected' : ''}>${esc(a.nama)}</option>`).join('')}</select></label>
      <p>PIC area: <b id="pic">${esc(sel.pic || '—')}</b> (ikut gemba walk, tanpa login)</p>
      <p>Tanggal: <b>${esc(fmtTgl(new Date().toISOString()))}</b><br>Auditor: <b>${esc(st.user.name)}</b></p>
      <button id="startBtn" class="btn primary">Mulai gemba walk</button></div>
      <p class="muted">Temuan tersimpan di HP dulu, lalu diupload. Sinyal hilang di tengah area tidak masalah.</p>`;
  };
  afterRender.mulai = () => {
    if (!$('#selArea')) return;
    $('#selArea').onchange = (e) => { $('#pic').textContent = st.master.areas[e.target.selectedIndex].pic || '—'; };
    $('#startBtn').onclick = async () => {
      const a = st.master.areas[$('#selArea').selectedIndex];
      prefs.set('lastArea', a.nama);
      const s = { uid: uid(), owner: owner(), area: a.nama, pic: a.pic, mulai: new Date().toISOString(), selesai: null, status: 'berjalan', started: false, closeSynced: false, kode: null };
      await db.put('sesi', s);
      st.stack = [['home', {}]];
      show('sesi', { uid: s.uid });
      sync();
    };
  };

  /* ---------- Sesi (berjalan atau riwayat) ---------- */
  pages.sesi = async (p) => {
    const s = await db.get('sesi', p.uid);
    if (!s) { setTop('Sesi'); setFab(null); return '<div class="card"><p>Sesi tidak ditemukan di HP ini.</p></div>'; }
    const list = await temuanOf(s.uid);
    const open = s.status === 'berjalan';
    setTop(s.area, (s.kode ? s.kode + ' · ' : '') + 'PIC: ' + (s.pic || '—'));
    setFab(open ? '+ Temuan' : null, () => newTemuan(s));
    const items = list.length ? list.map((t) => `<li><button class="item" data-temuan="${t.uid}">
        <span class="thumb-wrap"><img class="thumb" src="${t.photos[0] ? t.photos[0].dataUrl : ''}" alt=""><i>${t.photos.length}</i></span>
        <span><b>${esc(t.scope.scope)}</b><span class="muted">${esc(t.aspek)} · </span><span class="badge k-${t.kategori}">${t.kategori}</span></span>
        <span class="st ${isDirty(t) ? 'wait' : 'ok'}" title="${isDirty(t) ? 'Menunggu upload' : 'Terupload ' + esc(t.kode || '')}">${isDirty(t) ? '⏳' : '✓'}</span></button></li>`).join('')
      : `<li class="muted">${open ? 'Belum ada temuan. Tekan “+ Temuan” untuk memotret.' : 'Tidak ada temuan.'}</li>`;
    return `${await syncBar()}
      ${open ? `<label class="card check"><span>Upload hanya saat Wi-Fi</span><input id="wifiOnly" type="checkbox" ${prefs.get('wifiOnly', false) ? 'checked' : ''}></label>`
        : `<div class="card"><p style="margin:0">Sesi selesai · ${esc(fmtTgl(s.mulai))}, ${fmtJam(s.mulai)}–${s.selesai ? fmtJam(s.selesai) : ''}</p></div>`}
      <div class="card"><h2>Temuan (${list.length})</h2><ul class="list">${items}</ul></div>
      ${open ? '<button id="closeBtn" class="btn">Tutup sesi &amp; lihat ringkasan</button>' : `<button class="btn" data-ring="${s.uid}">Lihat ringkasan</button>`}`;
  };
  afterRender.sesi = (p) => {
    bindCommon();
    const w = $('#wifiOnly');
    if (w) w.onchange = () => { prefs.set('wifiOnly', w.checked); sync(); };
    document.querySelectorAll('[data-temuan]').forEach((b) => { b.onclick = () => editTemuan(b.dataset.temuan); });
    const c = $('#closeBtn');
    if (c) c.onclick = () => go('ringkasan', { uid: p.uid, closing: true });
  };

  /* ---------- Form temuan ---------- */
  function newTemuan(s) {
    st.draft = { uid: uid(), sesiUid: s.uid, isNew: true, waktu: new Date().toISOString(), photos: [], scope: null, kategori: null, alasan: '', aspek: null, uraian: '', ubah: false };
    go('temuan');
    setTimeout(() => $('#camera').click(), 50);   // langsung buka kamera
  }
  async function editTemuan(id) {
    const t = await db.get('temuan', id);
    st.draft = Object.assign(JSON.parse(JSON.stringify(t)), { isNew: false, ubah: false });
    go('temuan');
  }

  pages.temuan = async () => {
    const d = st.draft;
    const s = await db.get('sesi', d.sesiUid);
    setTop(d.isNew ? 'Temuan baru' : 'Edit temuan', s ? s.area : '');
    setFab(null);
    const max = st.master.maxFoto || 4, sc = d.scope;
    const photos = d.photos.map((ph, i) => `<div class="ph-box"><img src="${ph.dataUrl}" alt="Foto ${i + 1}"><button type="button" data-rmfoto="${i}" aria-label="Hapus foto ${i + 1}">×</button></div>`).join('');
    const katBlock = !sc ? '<p class="muted" style="margin:0">Pilih scope dulu; kategori terisi otomatis.</p>' :
      `<div class="kat"><span class="badge k-${d.kategori}">${d.kategori}</span>
        <span class="muted">${d.kategori !== sc.kategori ? 'diubah dari standar <b>' + sc.kategori + '</b>' : 'standar scope'}</span>
        <button type="button" class="btn sm" id="ubahKat">${d.ubah ? 'Tutup' : 'Ubah'}</button></div>
       ${d.ubah ? `<div class="chips" style="margin-top:8px">${st.master.kategori.map((k) => `<button type="button" class="chip ${d.kategori === k ? 'on' : ''}" data-kat="${k}">${k}</button>`).join('')}</div>` : ''}
       ${d.kategori !== sc.kategori ? `<label class="field" style="margin:10px 0 0"><span>Alasan ubah kategori (opsional)</span><input id="alasan" type="text" value="${esc(d.alasan)}" placeholder="boleh dikosongkan"></label>` : ''}`;
    return `<div class="card">
      <div class="field"><span>Foto (${d.photos.length}/${max})</span>
        <div class="photos">${photos}${d.photos.length < max ? '<button type="button" class="ph-add" id="addFoto">+ Foto</button>' : ''}</div>
        ${fotoPeringatan(d.photos)}<span class="muted" id="fotoInfo">Contoh: 1 foto jarak jauh + 1 foto close-up. Tanggal &amp; jam foto tercetak otomatis.</span></div>
      <div class="field"><span>Scope</span><button type="button" class="picker" id="pickScope">${sc ? `<span>${esc(sc.scope)}<br><span class="muted">${esc(sc.kelompok)}</span></span>` : '<span class="ph">Pilih dari standar scope…</span>'}<span>›</span></button></div>
      ${sc ? `<div class="field"><span>Kriteria standar</span><div class="krit">${esc(sc.kriteria)}</div></div>` : ''}
      <div class="field"><span>Kategori GMP</span>${katBlock}</div>
      <div class="field"><span>Aspek 5R</span><div class="chips">${st.master.aspek.map((a) => `<button type="button" class="chip ${d.aspek === a ? 'on' : ''}" data-aspek="${a}">${a}</button>`).join('')}</div></div>
      <label class="field"><span>Uraian</span><textarea id="uraian" rows="3" placeholder="Kondisi yang ditemukan">${esc(d.uraian)}</textarea></label>
      <button type="button" class="btn primary" id="saveBtn">Simpan temuan</button>
      ${!d.isNew ? '<button type="button" class="btn danger" id="delBtn" style="margin-top:8px">Hapus temuan</button>' : ''}
      <p class="msg err" id="formMsg"></p></div>`;
  };
  afterRender.temuan = () => {
    const d = st.draft;
    const keep = () => { d.uraian = $('#uraian').value; if ($('#alasan')) d.alasan = $('#alasan').value; };
    if ($('#addFoto')) $('#addFoto').onclick = () => { keep(); $('#camera').click(); };
    document.querySelectorAll('[data-rmfoto]').forEach((b) => { b.onclick = () => { keep(); d.photos.splice(+b.dataset.rmfoto, 1); render(); }; });
    $('#pickScope').onclick = () => { keep(); go('pilihScope'); };
    if ($('#ubahKat')) $('#ubahKat').onclick = () => { keep(); d.ubah = !d.ubah; render(); };
    document.querySelectorAll('[data-kat]').forEach((b) => { b.onclick = () => { keep(); d.kategori = b.dataset.kat; if (d.kategori === d.scope.kategori) d.alasan = ''; render(); }; });
    document.querySelectorAll('[data-aspek]').forEach((b) => { b.onclick = () => { keep(); d.aspek = b.dataset.aspek; render(); }; });
    $('#saveBtn').onclick = () => { keep(); saveTemuan(); };
    if ($('#delBtn')) $('#delBtn').onclick = deleteTemuan;
  };

  $('#camera').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    const target = st.page === 'temuan' ? st.draft : st.page === 'pkTemuan' ? st.pkDraft : null;
    if (!file || !target) return;
    if (st.page === 'pkTemuan') pkKeep();
    if ($('#fotoInfo')) $('#fotoInfo').textContent = 'Mengompres foto…';
    try {
      const taken = await fotoWaktu(file);
      const ph = await compress(file, taken);
      target.photos.push({ id: uid(), dataUrl: ph.dataUrl, w: ph.width, h: ph.height, up: false, taken: taken.toISOString(), added: new Date().toISOString() });
      render();
    } catch (err) {
      if ($('#fotoInfo')) $('#fotoInfo').textContent = 'Foto tidak bisa dibaca. Coba potret ulang.';
    }
  };

  /** Waktu foto diambil: EXIF DateTimeOriginal, selain itu tanggal file, selain itu sekarang. */
  async function fotoWaktu(file) {
    try {
      const v = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
      if (v.getUint16(0) === 0xFFD8) {
        let o = 2;
        while (o + 4 < v.byteLength) {
          const m = v.getUint16(o), len = v.getUint16(o + 2);
          if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {          // "Exif"
            const t = o + 10, le = v.getUint16(t) === 0x4949;
            const u16 = (x) => v.getUint16(x, le), u32 = (x) => v.getUint32(x, le);
            const ascii = (ifd, tag) => {
              const n = u16(t + ifd);
              for (let i = 0; i < n; i++) {
                const e = t + ifd + 2 + i * 12;
                if (u16(e) !== tag) continue;
                if (tag === 0x8769) return u32(e + 8);
                const off = t + u32(e + 8); let str = '';
                for (let k = 0; k < 19; k++) str += String.fromCharCode(v.getUint8(off + k));
                return str;
              }
              return null;
            };
            const ifd0 = u32(t + 4), exif = ascii(ifd0, 0x8769);
            const str = (exif && ascii(exif, 0x9003)) || ascii(ifd0, 0x0132);
            const mm = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(str || '');
            if (mm) { const d = new Date(+mm[1], +mm[2] - 1, +mm[3], +mm[4], +mm[5], +mm[6]); if (!isNaN(d) && d.getFullYear() > 2000) return d; }
            break;
          }
          if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
          o += 2 + len;
        }
      }
    } catch (e) { /* tanpa EXIF */ }
    if (file.lastModified && file.lastModified > Date.UTC(2000, 0, 1)) return new Date(file.lastModified);
    return new Date();
  }
  const fmtCap = (d) => { const z = (n) => String(n).padStart(2, '0'); return `${z(d.getDate())}-${z(d.getMonth() + 1)}-${d.getFullYear()}  ${z(d.getHours())}:${z(d.getMinutes())}`; };
  /** Cap tanggal & jam permanen di pojok kanan bawah. */
  function capWaktu(ctx, w, h, d) {
    const t = fmtCap(d), fs = Math.max(14, Math.round(Math.min(w, h) * 0.045));
    ctx.font = `700 ${fs}px "Segoe UI", Roboto, Arial, sans-serif`;
    const tw = ctx.measureText(t).width, pad = Math.round(fs * 0.45), m = Math.round(fs * 0.5);
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(w - tw - pad * 2 - m, h - fs - pad * 2 - m, tw + pad * 2, fs + pad * 2);
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    ctx.fillText(t, w - tw - pad - m, h - m - pad - fs / 2);
  }
  /** Peringatan untuk foto yang tanggal ambilnya bukan hari foto ditambahkan (mis. foto lama dari galeri). */
  function fotoPeringatan(photos) {
    const ymdL = (iso) => { const d = new Date(iso); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
    return photos.map((ph, i) => (ph.taken && ph.added && ymdL(ph.taken) !== ymdL(ph.added))
      ? `<p class="fwarn">⚠ Foto ke-${i + 1} diambil <b>${esc(new Date(ph.taken).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }))}</b>, bukan hari ini. Tetap bisa dipakai; tanggal aslinya tercetak di foto.</p>` : '').join('');
  }

  async function compress(file, taken) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {
      src = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = URL.createObjectURL(file); });
    }
    const w0 = src.width, h0 = src.height;
    const k = Math.min(1, MAX_SIDE / Math.max(w0, h0), Math.sqrt(MAX_PIXELS / (w0 * h0)));
    const w = Math.round(w0 * k), h = Math.round(h0 * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(src, 0, 0, w, h);
    if (src.close) src.close();
    capWaktu(ctx, w, h, taken || new Date());
    return { dataUrl: c.toDataURL('image/jpeg', JPEG_QUALITY), width: w, height: h };
  }

  async function saveTemuan() {
    const d = st.draft, miss = [];
    if (!d.photos.length) miss.push('foto');
    if (!d.scope) miss.push('scope');
    if (!d.aspek) miss.push('aspek 5R');
    if (miss.length) { msg('formMsg', 'Lengkapi dulu: ' + miss.join(', ') + '.', 'err'); return; }
    const prev = d.isNew ? null : await db.get('temuan', d.uid);
    const rec = {
      uid: d.uid, sesiUid: d.sesiUid, owner: owner(), waktu: d.waktu, scope: d.scope, kategori: d.kategori,
      alasan: d.kategori === d.scope.kategori ? '' : (d.alasan || '').trim(), aspek: d.aspek, uraian: (d.uraian || '').trim(),
      photos: d.photos, kode: prev ? prev.kode : null, everSynced: prev ? prev.everSynced : false,
      rev: (prev ? prev.rev : 0) + 1, syncedRev: prev ? prev.syncedRev : 0, deleted: false
    };
    await db.put('temuan', rec);
    st.draft = null;
    history.back();
    sync();
  }

  async function deleteTemuan() {
    const t = await db.get('temuan', st.draft.uid);
    if (!confirm('Hapus temuan ini?' + (t && t.everSynced ? ' Temuan dan fotonya juga dihapus dari Sheet dan Drive.' : ''))) return;
    if (t && t.everSynced) { t.deleted = true; await db.put('temuan', t); } else await db.del('temuan', st.draft.uid);
    st.draft = null;
    history.back();
    sync();
  }

  /* ---------- Pilih scope ---------- */
  pages.pilihScope = () => {
    setTop('Pilih scope'); setFab(null);
    const S = st.master.standar;
    const groups = [...new Set(S.map((s) => s.kelompok))];
    return `<input id="q" type="search" placeholder="Cari scope atau kata di kriteria…" aria-label="Cari scope">
      <div class="card" style="padding:4px 10px" id="scList">${groups.map((g) => `<div class="group">${esc(g)} (${S.filter((s) => s.kelompok === g).length})</div>` +
        S.filter((s) => s.kelompok === g).map((s) => `<button class="sc" data-id="${esc(s.id)}" data-q="${esc((s.scope + ' ' + s.kriteria).toLowerCase())}"><span>${esc(s.scope)}</span><span class="badge k-${s.kategori}">${s.kategori}</span></button>`).join('')).join('')}</div>`;
  };
  afterRender.pilihScope = () => {
    $('#q').oninput = (e) => {
      const q = e.target.value.toLowerCase().trim();
      document.querySelectorAll('#scList .sc').forEach((b) => { b.hidden = !!q && !b.dataset.q.includes(q); });
      document.querySelectorAll('#scList .group').forEach((g) => { g.hidden = !!q; });
    };
    document.querySelectorAll('#scList .sc').forEach((b) => {
      b.onclick = () => {
        const s = st.master.standar.find((x) => x.id === b.dataset.id);
        const d = st.draft;
        d.scope = { id: s.id, kelompok: s.kelompok, scope: s.scope, kriteria: s.kriteria, kategori: s.kategori };
        d.kategori = s.kategori; d.alasan = ''; d.ubah = false;
        history.back();
      };
    });
  };

  /* ---------- Ringkasan sesi ---------- */
  pages.ringkasan = async (p) => {
    const s = await db.get('sesi', p.uid);
    const list = await temuanOf(p.uid);
    setTop('Ringkasan sesi', s.area); setFab(null);
    const dash = await db.get('kv', 'dash|' + owner());
    const area = dash && dash.areas.find((a) => a.nama === s.area);
    const belum = list.filter((t) => !t.everSynced).length;   // belum masuk hitungan server
    const nBulan = area ? area.temuan + (p.closing && s.mulai.slice(0, 7) === dash.bulan ? belum : 0) : null;
    const cnt = (key, vals) => vals.map((v) => `<tr><td>${v}</td><td class="num">${list.filter((t) => t[key] === v).length}</td></tr>`).join('');
    const pending = list.filter(isDirty).length;
    return `<div class="card"><div class="kpi">
        <div><b>${list.length}</b><span>temuan sesi ini</span></div>
        <div><b>${nBulan == null ? '–' : fmtPoin(100 - nBulan * 0.5)}</b><span>poin ${esc(s.area)} bulan ini${nBulan == null ? ' (butuh koneksi)' : ` (${nBulan} temuan)`}</span></div></div></div>
      <div class="card"><h2>Kategori GMP</h2><table class="tbl">${cnt('kategori', ['Kritis', 'Serius', 'Major', 'Minor'])}</table></div>
      <div class="card"><h2>Aspek 5R</h2><table class="tbl">${cnt('aspek', st.master.aspek)}</table></div>
      ${p.closing ? `${pending ? `<div class="qbar wait">${pending} temuan belum terupload. Sesi tetap bisa ditutup; upload jalan sendiri saat ada sinyal.</div>` : ''}
        <button id="doClose" class="btn primary">Tutup sesi</button><button class="btn" onclick="history.back()">Kembali ke temuan</button>` : ''}`;
  };
  afterRender.ringkasan = (p) => {
    const b = $('#doClose');
    if (!b) return;
    b.onclick = async () => {
      const s = await db.get('sesi', p.uid);
      s.status = 'selesai'; s.selesai = new Date().toISOString();
      await db.put('sesi', s);
      st.stack = [];
      history.go(-(history.state && history.state.n ? history.state.n : 0));
      show('home');
      sync();
    };
  };

  /* ---------- Laporan bulanan (Tahap 2) ---------- */
  function daftarBulan(n) {
    const out = [], d = new Date(); d.setDate(1);
    for (let i = 0; i < n; i++) { out.push(ym(d)); d.setMonth(d.getMonth() - 1); }
    return out;
  }
  pages.laporan = (p) => {
    setTop('Laporan bulanan', uji() ? 'data uji' : ''); setFab(null);
    const areas = st.master.areas;
    if (!areas.length) return '<div class="card"><p>Belum ada area aktif.</p></div>';
    if (!areas.some((a) => a.nama === p.area)) p.area = (areas.find((a) => a.nama === prefs.get('lapArea', '')) || areas[0]).nama;
    if (!p.bulan) p.bulan = bulanIni();
    return `<div class="card">
        <label class="field"><span>Area</span><select id="lapArea">${areas.map((a) => `<option ${a.nama === p.area ? 'selected' : ''}>${esc(a.nama)}</option>`).join('')}</select></label>
        <label class="field" style="margin:0"><span>Bulan</span><select id="lapBulan">${daftarBulan(12).map((b) => `<option value="${b}" ${b === p.bulan ? 'selected' : ''}>${bulanLabel(b)}</option>`).join('')}</select></label></div>
      <div class="card" id="lapPrev"><h2>Pratinjau</h2><p class="muted" style="margin:0">Memuat…</p></div>
      <button id="lapBtn" class="btn primary">Unduh laporan (.xlsx)</button>
      <p id="lapMsg" class="msg" role="status"></p>
      <div class="qa">Isi file: Ringkasan Eksekutif · Temuan (foto pertama di sel) · Prioritas Perbaikan · Rekap &amp; Penilaian · Standar 5R &amp; GMP · Metode Penilaian.
        Salinannya otomatis tersimpan di folder Drive <b>${uji() ? 'Laporan Uji' : 'Laporan'}</b>; membuat ulang laporan yang sama menimpa salinan lama. Butuh internet. Temuan yang belum terupload belum ikut di laporan.</div>`;
  };
  let lapSeq = 0;
  async function lapPreview(p) {
    const seq = ++lapSeq, box = $('#lapPrev');
    box.innerHTML = '<h2>Pratinjau</h2><p class="muted" style="margin:0">Memuat…</p>';
    try {
      const x = await api('laporanInfo', { area: p.area, bulan: p.bulan });
      if (seq !== lapSeq || st.page !== 'laporan') return;
      const kunj = x.tanggal.length ? `${x.tanggal.length} kunjungan (${x.tanggal.map((t) => Number(t.slice(8, 10))).join(', ')} ${BULAN_ID[Number(p.bulan.slice(5, 7)) - 1].slice(0, 3)})` : 'belum ada kunjungan';
      box.innerHTML = `<h2>Pratinjau</h2>
        <div class="kpi"><div><b>${x.n}</b><span>temuan · ${esc(kunj)}</span></div><div><b>${fmtPoin(x.poin)}</b><span>Poin Awal</span></div></div>
        <p style="margin:12px 0 4px">Predikat: ${predBadge(x.predikat)}${x.cnt.Kritis ? ` <span class="muted">(turun 1 tingkat karena ${x.cnt.Kritis} temuan Kritis)</span>` : ''}</p>
        ${x.akhir && x.n ? `<p style="margin:4px 0">Poin Akhir: ${x.akhir.tampil ? `<b style="color:var(--ink)">${fmtPoin(x.akhir.poin)}</b> ${predBadge(x.akhir.predikat)}${x.akhir.final ? '' : ' <span class="muted">(sementara)</span>'}` : `<span class="muted">${x.akhir.dinilai ? `— (${x.akhir.open} dari ${x.n} belum dinilai)` : 'menunggu penilaian kedua'}</span>`}</p>` : ''}
        ${x.n ? `<table class="tbl">${['Kritis', 'Serius', 'Major', 'Minor'].map((k) => `<tr><td><span class="badge k-${k}">${k}</span></td><td class="num">${x.cnt[k]}</td></tr>`).join('')}</table>` : `<p class="muted">Tidak ada temuan di area ini pada ${bulanLabel(p.bulan)}. Laporan tetap bisa dibuat.</p>`}
        <p class="muted" style="margin:8px 0 0">${x.site ? esc(x.site) : '<i>Nama pabrik / site belum diatur Ketua</i>'} · PIC ${esc(x.pic || '—')}</p>`;
    } catch (e) {
      if (seq !== lapSeq) return;
      if (e.auth) return toLogin(e.message);
      box.innerHTML = `<h2>Pratinjau</h2><p class="msg err" style="margin:0">${esc(e.offline ? 'Butuh internet untuk pratinjau dan laporan.' : e.message)}</p>`;
    }
  }
  afterRender.laporan = (p) => {
    if (!$('#lapArea')) return;
    const change = () => { p.area = $('#lapArea').value; p.bulan = $('#lapBulan').value; prefs.set('lapArea', p.area); msg('lapMsg', ''); lapPreview(p); };
    $('#lapArea').onchange = change; $('#lapBulan').onchange = change;
    $('#lapBtn').onclick = () => unduhLaporan(p);
    lapPreview(p);
  };
  /** File .xlsx dari server (base64) -> unduhan di perangkat. */
  function unduhB64(r) {
    const bin = atob(r.b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const a = document.createElement('a');
    a.href = url; a.download = r.nama; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  }
  async function unduhLaporan(p) {
    const btn = $('#lapBtn');
    btn.disabled = true; msg('lapMsg', 'Menyusun laporan di Google… (±10–60 detik, jangan tutup aplikasi)');
    try {
      const r = await api('laporanBuat', { area: p.area, bulan: p.bulan });
      unduhB64(r);
      msg('lapMsg', `✓ ${r.nama} terunduh. Salinannya ada di folder Drive ${uji() ? 'Laporan Uji' : 'Laporan'}.`, 'ok');
    } catch (e) {
      if (e.auth) return toLogin(e.message);
      msg('lapMsg', e.offline ? 'Tidak ada koneksi. Laporan butuh internet; coba lagi saat ada sinyal/Wi-Fi.' : e.message, 'err');
    } finally {
      if ($('#lapBtn')) $('#lapBtn').disabled = false;
    }
  }

  /* ---------- Reset data (khusus Ketua) ---------- */
  const KATA = { uji: 'RESET UJI', asli: 'RESET DATA ASLI' };
  const isKetuaAsli = () => !!(st.user && st.user.role === 'Ketua' && !uji());

  /** Buang semua data milik pengguna ini di HP (sesi, temuan, antrean penilaian, cache). */
  async function buangDataLokal() {
    const o = owner();
    for (const s of await mySesi()) {
      for (const t of await db.byIndex('temuan', 'sesiUid', s.uid)) await db.del('temuan', t.uid);
      await db.del('sesi', s.uid);
    }
    for (const v of (await db.all('nilai')).filter((v) => v.owner === o)) await db.del('nilai', v.uid);
    await db.tx('kv', 'readwrite', (s) => {
      const req = s.openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return;
        const k = String(c.key);
        if (/^(dash|pkd|pkp|pkf|dbd)\|/.test(k) && k.slice(k.indexOf('|') + 1).startsWith(o)) c.delete();
        c.continue();
      };
      return null;
    });
  }
  /** Samakan nomor reset dengan server; bila Ketua sudah reset, data lama di HP dibuang. Return true bila ada yang dibuang. */
  async function terapkanEpoch(n) {
    n = Number(n || 0);
    const key = 'epoch|' + owner(), simpan = await db.get('kv', key), lama = Number(simpan || 0);
    st.epoch = n;
    if (n === lama) { if (simpan === undefined) await db.put('kv', n, key); return false; }
    await db.put('kv', n, key);
    if (n < lama) return false;
    // Pertama kali di HP ini tanpa data lama: cukup catat nomornya.
    if (simpan === undefined && !(await mySesi()).length && !(await db.all('nilai')).some((v) => v.owner === owner())) return false;
    await buangDataLokal();
    st.notice = 'Ketua sudah melakukan reset data. Riwayat lama dan data yang belum terupload di HP ini sudah dibuang.';
    return true;
  }

  pages.adminReset = async () => {
    setTop('Reset data', 'khusus Ketua'); setFab(null);
    if (!isKetuaAsli()) return '<div class="card"><p class="msg err" style="margin:0">Reset data hanya untuk Ketua (login Google, bukan tester).</p></div>';
    let x;
    try { x = await api('resetInfo'); } catch (e) {
      if (e.auth) { toLogin(e.message); return ''; }
      return `<div class="card"><p class="msg err" style="margin:0">${esc(e.offline ? 'Butuh internet untuk reset data.' : e.message)}</p></div>`;
    }
    st.resetInfo = x;
    const tb = (i, uji) => `<table class="tbl"><tr><td>Sesi${uji ? ' uji' : ''}</td><td class="num">${i.sesi}</td></tr><tr><td>Temuan${uji ? ' uji' : ''}</td><td class="num">${i.temuan}</td></tr>
      <tr><td>Foto${uji ? ' uji (folder Foto Uji Tester …)' : ' (folder Foto yyyy-MM)'}</td><td class="num">${i.foto}</td></tr><tr><td>Laporan &amp; rekap${uji ? ' uji (folder Laporan Uji)' : ' (folder Laporan)'}</td><td class="num">${i.laporan}</td></tr></table>`;
    return `<div class="card"><h2>Reset data uji</h2>
        <p>Menghapus semua yang dibuat lewat login tester. <b>Data audit asli tidak tersentuh.</b></p>${tb(x.uji, true)}
        <label class="check boxed" style="margin-top:10px"><span>Kembalikan juga Area, Standar &amp; nama site uji agar sama dengan data asli</span><input type="checkbox" id="rsMaster" checked></label>
        <button type="button" class="btn danger" style="margin-top:12px" data-reset="uji">Reset data uji…</button></div>
      <div class="card"><h2>Reset sebelum dipakai sungguhan</h2>
        <p>Mengosongkan semua sesi dan temuan <b>asli</b>, misalnya untuk membuang data percobaan sebelum audit resmi pertama.</p>${tb(x.asli, false)}
        <p class="muted" style="margin:10px 0 0"><b>Tetap disimpan:</b> Auditor, Area &amp; PIC, Standar 35 scope, nama pabrik/site, dan sheet Log.<br>
        <b>Cadangan otomatis:</b> sebelum dikosongkan, seluruh Sheet disalin ke folder Drive <b>Cadangan</b>, dan folder foto + laporan dipindah ke <b>Cadangan/Arsip [tanggal]</b> (tidak dihapus).</p>
        <button type="button" class="btn danger" style="margin-top:12px" data-reset="asli">Reset data asli…</button></div>
      <div class="qa">Hanya akun dengan peran <b>Ketua</b> (login Google, bukan tester) yang melihat menu ini. Butuh internet. Setiap reset tercatat di sheet Log.</div>`;
  };
  afterRender.adminReset = () => {
    document.querySelectorAll('[data-reset]').forEach((b) => {
      b.onclick = () => go('resetKonfirmasi', { jenis: b.dataset.reset, master: $('#rsMaster') ? $('#rsMaster').checked : true });
    });
  };

  pages.resetKonfirmasi = (p) => {
    const asli = p.jenis === 'asli', i = st.resetInfo && st.resetInfo[asli ? 'asli' : 'uji'];
    setTop(asli ? 'Reset data asli' : 'Reset data uji', 'konfirmasi'); setFab(null);
    if (!i || !isKetuaAsli()) { setTimeout(() => history.back(), 0); return ''; }
    return `<div class="card"><h2>${asli ? 'Yakin mengosongkan data audit asli?' : 'Yakin menghapus semua data uji?'}</h2>
        <p>${asli ? `${i.sesi} sesi, ${i.temuan} temuan, ${i.foto} foto dan ${i.laporan} laporan akan dikeluarkan dari aplikasi, dashboard dan laporan. Salinannya tetap ada di folder Drive <b>Cadangan</b>.`
          : `${i.sesi} sesi uji, ${i.temuan} temuan uji, ${i.foto} foto uji dan ${i.laporan} laporan uji akan dihapus (folder Drive masuk Sampah, bisa dipulihkan 30 hari).${p.master ? ' Area, Standar dan nama site uji disamakan dengan data asli.' : ''}`}</p>
        ${asli ? '<div class="qa" style="margin-bottom:12px">Sebelum reset: minta semua auditor membuka aplikasi dengan internet sampai tidak ada data yang menunggu upload. Data yang belum terupload di HP mana pun akan <b>dibuang</b> saat HP itu dibuka berikutnya.</div>' : ''}
        <label class="field"><span>Ketik <b>${KATA[p.jenis]}</b> untuk melanjutkan</span><input type="text" id="rsKata" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
        <button type="button" class="btn danger" id="rsGo" disabled>${asli ? 'Kosongkan data asli' : 'Hapus data uji'}</button>
        <p id="rsMsg" class="msg" role="status"></p></div>`;
  };
  afterRender.resetKonfirmasi = (p) => {
    if (!$('#rsKata')) return;
    const cocok = () => $('#rsKata').value.trim().toUpperCase() === KATA[p.jenis];
    $('#rsKata').oninput = () => { $('#rsGo').disabled = !cocok(); };
    $('#rsGo').onclick = async () => {
      if (!cocok()) return;
      $('#rsGo').disabled = true; $('#rsKata').disabled = true;
      msg('rsMsg', p.jenis === 'asli' ? 'Membuat cadangan dan mengosongkan data… (±10–60 detik, jangan tutup aplikasi)' : 'Menghapus data uji…');
      try {
        const r = await api(p.jenis === 'asli' ? 'resetAsli' : 'resetUji', { kata: KATA[p.jenis], master: !!p.master });
        if (r.epoch != null) { await terapkanEpoch(r.epoch); st.notice = ''; }
        st.stack = [['home', {}]];
        show('resetSelesai', { r });
      } catch (e) {
        if (e.auth) return toLogin(e.message);
        msg('rsMsg', e.offline ? 'Tidak ada koneksi. Reset butuh internet; tidak ada data yang berubah.' : e.message, 'err');
        $('#rsKata').disabled = false; $('#rsGo').disabled = !cocok();
      }
    };
  };

  pages.resetSelesai = (p) => {
    const r = p.r, asli = r && r.jenis === 'asli';
    setTop('Reset selesai'); setFab(null);
    if (!r) return '';
    return `<div class="card"><h2>✓ ${asli ? 'Data asli dikosongkan' : 'Data uji dihapus'}</h2>
        <p>${asli ? `Sheet Sesi dan Temuan sekarang kosong. Cadangan: <b>${esc(r.cadangan)}</b> (Sheet) dan <b>${esc(r.arsip)}</b> (foto &amp; laporan).`
          : `Sheet … Uji kosong${r.master ? '; Area, Standar dan nama site uji disamakan dengan data asli' : ''}. Folder foto &amp; laporan uji ada di Sampah Drive (30 hari).`}</p>
        <p class="muted">${asli ? 'HP auditor otomatis membersihkan riwayat lama saat dibuka berikutnya.' : 'HP tester otomatis membersihkan data uji lama saat dibuka berikutnya.'} Tercatat di sheet Log.</p>
        <button type="button" class="btn primary" id="rsHome">Ke Beranda</button></div>`;
  };
  afterRender.resetSelesai = () => { if ($('#rsHome')) $('#rsHome').onclick = () => { st.stack = []; show('home'); refreshDashboard(true); }; };

  /* ---------- Dashboard 6 bulan (Tahap 4) ---------- */
  const DB_WARNA = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
  const TK = ['Kritis', 'Serius', 'Major', 'Minor'];
  const bulanPendek = (b) => BULAN_ID[Number(b.slice(5, 7)) - 1].slice(0, 3);
  const isWide = () => window.innerWidth >= 1000;
  const predOf = (poin, kritis) => { let i = poin >= 95 ? 0 : poin >= 90 ? 1 : poin >= 85 ? 2 : 3; if (kritis) i = Math.min(3, i + 1); return PREDIKAT[i]; };
  const dbKey = () => 'dbd|' + owner();
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);

  function dbUrut(x, i) {
    const v = (a) => { const p = x.per[a]; return p.akhir[i] != null ? p.akhir[i] : p.awal[i]; };
    return x.areas.slice().sort((a, b) => {
      const va = v(a), vb = v(b);
      if (va == null || vb == null) return va == null ? (vb == null ? 0 : 1) : -1;
      return vb - va || x.per[a].k[i] - x.per[b].k[i] || x.areas.indexOf(a) - x.areas.indexOf(b);
    });
  }

  /** Grafik garis poin per area: satu sumbu, garis 2px, titik 8px, nama area di ujung garis. */
  function dbTren(x, mode, wide) {
    const A = x.areas, W = wide ? 640 : 340, H = wide ? 250 : 190, L = 34, Rr = wide ? 140 : 100, T = 10, B = 24;
    const val = (a, i) => x.per[a][mode][i];
    const all = A.flatMap((a) => x.bulan.map((_, i) => val(a, i))).filter((v) => v != null);
    const min = all.length ? Math.min(...all) : 100;
    const step = min < 76 ? 10 : 4, y0 = Math.min(100 - 3 * step, Math.floor(min / step) * step), y1 = 100;
    const X = (i) => L + i * (W - L - Rr) / (x.bulan.length - 1), Y = (v) => T + (y1 - v) / (y1 - y0) * (H - T - B);
    let g = '';
    for (let v = y0; v <= y1; v += step) g += `<line x1="${L}" x2="${W - Rr + 6}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6ebf0"/><text x="${L - 6}" y="${Y(v) + 4}" font-size="10" text-anchor="end" fill="#5d6b7a">${v}</text>`;
    x.bulan.forEach((b, i) => { g += `<text x="${X(i)}" y="${H - 6}" font-size="10" text-anchor="middle" fill="#5d6b7a">${bulanPendek(b)}</text>`; });
    const ends = [];
    A.forEach((a, j) => {
      const c = DB_WARNA[j] || '#8a96a3';
      let seg = [];
      const flush = () => { if (seg.length > 1) g += `<polyline fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" points="${seg.join(' ')}"/>`; seg = []; };
      x.bulan.forEach((_, i) => { const v = val(a, i); if (v == null) flush(); else seg.push(X(i) + ',' + Y(v)); });
      flush();
      let last = null;
      x.bulan.forEach((b, i) => {
        const v = val(a, i); if (v == null) return;
        last = { x: X(i), y: Y(v) };
        g += `<circle cx="${X(i)}" cy="${Y(v)}" r="4" fill="${c}" stroke="#fff" stroke-width="2"><title>${esc(a)} · ${bulanLabel(b)}: ${fmtPoin(v)}</title></circle>`;
      });
      if (last) ends.push({ a, c, y: last.y });
    });
    ends.sort((p, q) => p.y - q.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 12) ends[i].y = ends[i - 1].y + 12;
    ends.forEach((e) => { g += `<rect x="${W - Rr + 18}" y="${e.y - 3}" width="7" height="7" rx="2" fill="${e.c}"/><text x="${W - Rr + 29}" y="${e.y + 4}" font-size="10" fill="#1b2430">${esc(wide ? e.a : e.a.replace(/^Gudang /, 'Gd. '))}</text>`; });
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Tren ${mode === 'awal' ? 'Poin Awal' : 'Poin Akhir'} per area">${g}</svg>
      <div class="legend">${A.map((a, j) => `<span><i style="background:${DB_WARNA[j] || '#8a96a3'}"></i>${esc(a)}</span>`).join('')}</div>`;
  }

  function dbTingkat(x, sel, wide) {
    const tk = x.bulan.map((_, i) => TK.map((k, j) => sum(sel.map((a) => x.per[a].tk[i][j]))));
    const mx = Math.max(1, ...tk.map(sum)), bh = wide ? 170 : 120, stepX = wide ? 70 : 50, bw = wide ? 40 : 30;
    const KC = TK.map((k) => `var(--${k})`);
    let s = '';
    tk.forEach((r, i) => {
      let y = bh + 10;
      r.forEach((v, j) => {
        if (!v) return;
        const h = v / mx * bh; y -= h;
        s += `<rect x="${30 + i * stepX}" y="${y + 1}" width="${bw}" height="${Math.max(h - 2, 1)}" fill="${KC[j]}"><title>${bulanLabel(x.bulan[i])} · ${TK[j]}: ${v}</title></rect>`;
      });
      const cx = 30 + bw / 2 + i * stepX;
      s += `<text x="${cx}" y="${bh + 26}" font-size="10" text-anchor="middle" fill="#5d6b7a">${bulanPendek(x.bulan[i])}</text><text x="${cx}" y="${y - 3}" font-size="10" text-anchor="middle" fill="#1b2430">${sum(r)}</text>`;
    });
    return `<svg viewBox="0 0 ${60 + stepX * x.bulan.length} ${bh + 32}" width="100%" role="img" aria-label="Temuan per tingkat per bulan">${s}</svg>
      <div class="legend">${TK.map((k, j) => `<span><i style="background:${KC[j]}"></i>${k}</span>`).join('')}</div>`;
  }

  const hbar = (label, v, max, cls) => `<div class="hbar${cls ? ' ' + cls : ''}"><span>${label}</span><span class="t" style="width:${max ? v / max * 100 : 0}%"></span><b>${v}</b></div>`;

  pages.dashboard = async (p) => {
    const x = await db.get('kv', dbKey());
    setTop('Dashboard', x ? `${bulanLabel(x.bulan[0])} – ${bulanLabel(x.bulan[x.bulan.length - 1])}${uji() ? ' · data uji' : ''}` : '6 bulan terakhir'); setFab(null);
    if (!x) return `<div class="card" id="dbStatus"><p class="muted" style="margin:0">${p.err ? esc(p.err) : 'Memuat data dashboard…'}</p></div>`;
    const wide = isWide(), A = x.areas, N = x.bulan.length;
    if (!A.length) return '<div class="card"><p style="margin:0">Belum ada area aktif.</p></div>';
    if (p.b == null || p.b >= N) { p.b = N - 1; while (p.b > 0 && A.filter((a) => x.per[a].audit[p.b]).length * 2 < A.length) p.b--; }
    p.mode = p.mode || 'awal';
    if (!A.includes(p.area)) p.area = '';
    const bi = p.b, sel = p.area ? [p.area] : A;
    const dot = (a) => `<i class="dot" style="background:${DB_WARNA[A.indexOf(a)] || '#8a96a3'}"></i>`;
    const segB = `<div class="seg" role="group" aria-label="Bulan">${x.bulan.map((b, i) => `<button type="button" data-db-b="${i}" class="${i === bi ? 'on' : ''}">${bulanPendek(b)}</button>`).join('')}</div>`;
    const segM = `<div class="seg" role="group" aria-label="Tampilan tren">${[['awal', 'Poin Awal'], ['akhir', 'Poin Akhir'], ['tabel', 'Tabel']].map(([k, l]) => `<button type="button" data-db-mode="${k}" class="${(k === 'tabel' ? p.tabel : !p.tabel && p.mode === k) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const areaSel = `<select id="dbArea"><option value="">Semua area</option>${A.map((a) => `<option ${a === p.area ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>`;
    const bLabel = bulanLabel(x.bulan[bi]);

    // Peringkat (selalu semua area)
    const urut = dbUrut(x, bi);
    const rank = wide
      ? `<table class="dt"><thead><tr><th>#</th><th>Area</th><th class="r">Temuan</th><th class="r">Kritis</th><th class="r">Poin Awal</th><th>Predikat</th><th class="r">Poin Akhir</th><th>Predikat</th></tr></thead><tbody>${urut.map((a, i) => {
          const q = x.per[a];
          if (!q.audit[bi]) return `<tr><td>${i + 1}</td><td>${dot(a)}${esc(a)}</td><td colspan="6" class="muted">belum diaudit</td></tr>`;
          return `<tr><td>${i + 1}</td><td>${dot(a)}${esc(a)}</td><td class="r">${q.n[bi]}</td><td class="r ${q.k[bi] ? 'late' : ''}">${q.k[bi]}</td><td class="r">${fmtPoin(q.awal[bi])}</td><td>${predBadge(q.predAwal[bi])}</td>
            <td class="r">${q.akhir[bi] == null ? '—' : fmtPoin(q.akhir[bi])}</td><td>${q.akhir[bi] == null ? '<span class="muted">—</span>' : predBadge(q.predAkhir[bi]) + (q.final[bi] ? '' : ' <span class="muted">sementara</span>')}</td></tr>`;
        }).join('')}</tbody></table>`
      : `<table class="tbl rank">${urut.map((a, i) => {
          const q = x.per[a];
          return `<tr><td class="rk">${i + 1}</td><td>${dot(a)}${esc(a)}<div class="muted">${q.audit[bi] ? `Awal ${fmtPoin(q.awal[bi])} ${predBadge(q.predAwal[bi])}` : 'belum diaudit'}</div></td>
            <td class="num">${q.akhir[bi] == null ? '<span class="muted" style="font-weight:400">Akhir —</span>' : `Akhir ${fmtPoin(q.akhir[bi])}<div>${predBadge(q.predAkhir[bi])}${q.final[bi] ? '' : ' <span class="muted" style="font-weight:400">sementara</span>'}</div>`}</td></tr>`;
        }).join('')}</table>`;
    const rankNote = '<p class="muted" style="margin:8px 0 0">Diurutkan dari Poin Akhir (bila penilaian kedua sudah ada), selain itu Poin Awal.</p>';

    // Tren
    const modeKey = p.mode === 'akhir' ? 'akhir' : 'awal';
    const tren = p.tabel
      ? ['awal', 'akhir'].map((m) => `<p style="margin:8px 0 4px"><b>${m === 'awal' ? 'Poin Awal' : 'Poin Akhir'}</b></p><div class="scroll-x"><table class="dt"><thead><tr><th></th>${x.bulan.map((b) => `<th class="r">${bulanPendek(b)}</th>`).join('')}</tr></thead><tbody>${A.map((a) => `<tr><td>${dot(a)}${esc(a)}</td>${x.bulan.map((_, i) => `<td class="r">${x.per[a][m][i] == null ? '—' : fmtPoin(x.per[a][m][i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`).join('')
      : dbTren(x, modeKey, wide);
    const trenNote = !p.tabel && modeKey === 'akhir' ? '<p class="muted" style="margin:6px 0 0">Titik kosong: Poin Akhir belum ada (masih ada temuan Open) atau area belum diaudit.</p>' : '';

    // Aspek, scope
    const asp = (x.aspek[A[0]] ? Object.keys(x.aspek[A[0]]) : []).map((s) => [s, sum(sel.map((a) => x.aspek[a][s]))]);
    const aMax = Math.max(0, ...asp.map((q) => q[1]));
    const aspek = asp.map(([s, v]) => hbar(s, v, aMax)).join('') + '<p class="muted" style="margin:6px 0 0">Total 6 bulan.</p>';
    const top = x.scope.map((s) => ({ s, n: sum(sel.map((a) => s.per[a] || 0)) })).filter((q) => q.n).sort((a, b) => b.n - a.n || a.s.id.localeCompare(b.s.id)).slice(0, 5);
    const scope = top.length ? top.map((q) => hbar(`${esc(q.s.scope)} <span class="badge k-${esc(q.s.kategori)} xs">${esc(q.s.kategori)}</span>`, q.n, top[0].n)).join('') : '<p class="muted" style="margin:0">Belum ada temuan.</p>';

    // Belum selesai
    const op = sel.reduce((s, a) => { const t = x.terbuka[a]; return [s[0] + t.open, s[1] + t.lewat, s[2] + t.ext]; }, [0, 0, 0]);
    const tiles = `<div class="tiles"><div><b>${op[0]}</b><span>Open</span></div><div><b class="${op[1] ? 'late' : ''}">${op[1]}</b><span>lewat batas waktu</span></div><div><b>${op[2]}</b><span>diperpanjang</span></div></div>`;
    const openTbl = `<table class="dt" style="margin-top:10px"><thead><tr><th>Area</th><th class="r">Open</th><th class="r">Lewat batas</th><th class="r">Diperpanjang</th></tr></thead><tbody>${sel.map((a) => { const t = x.terbuka[a]; return `<tr><td>${dot(a)}${esc(a)}</td><td class="r">${t.open}</td><td class="r ${t.lewat ? 'late' : ''}">${t.lewat}</td><td class="r">${t.ext}</td></tr>`; }).join('')}</tbody></table>`;

    // Penyelesaian
    const pen = sel.map((a) => {
      const q = x.per[a]; let d = 0, n = 0;
      const per = x.bulan.map((_, i) => { if (!q.final[i] || !q.n[i]) return null; d += q.done[i]; n += q.n[i]; return Math.round(q.done[i] / q.n[i] * 100); });
      return { a, d, n, pct: n ? Math.round(d / n * 100) : null, per };
    });
    const penBars = pen.map((q) => `<div class="hbar pen"><span>${esc(q.a)}<br><span class="muted">${q.n ? `${q.d}/${q.n} temuan` : 'belum ada yang selesai dinilai'}</span></span><span class="t ok" style="width:${q.pct || 0}%"></span><b>${q.pct == null ? '—' : q.pct + '%'}</b></div>`).join('');
    const penTbl = `<div class="scroll-x"><table class="dt" style="margin-top:10px"><thead><tr><th>Area</th>${x.bulan.map((b) => `<th class="r">${bulanPendek(b)}</th>`).join('')}<th class="r">Total</th></tr></thead><tbody>${pen.map((q) => `<tr><td>${dot(q.a)}${esc(q.a)}</td>${q.per.map((v) => `<td class="r">${v == null ? '—' : v + '%'}</td>`).join('')}<td class="r"><b>${q.pct == null ? '—' : q.pct + '%'}</b></td></tr>`).join('')}</tbody></table></div>`;
    const penNote = '<p class="muted" style="margin:6px 0 0">Hanya bulan yang penilaian keduanya sudah selesai (tidak ada Open / Diperpanjang).</p>';

    const at = `Data per ${new Date(x.at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`;
    const unduh = `<button type="button" id="dbUnduh" class="btn primary${wide ? ' sm' : ''}">Unduh rekap 6 bulan (.xlsx)</button>`;
    const info = `<p id="dbMsg" class="msg" role="status"></p><p class="muted" id="dbAt" style="margin:0">${esc(at)}${p.offline ? ' · tidak ada koneksi, menampilkan data terakhir' : ''}</p>`;
    const areaLabel = p.area || 'Semua area';

    if (wide) {
      const nTot = sum(sel.map((a) => x.per[a].n[bi])), nK = sum(sel.map((a) => x.per[a].k[bi]));
      const aud = sel.filter((a) => x.per[a].audit[bi]), avg = aud.length ? sum(aud.map((a) => x.per[a].awal[bi])) / aud.length : null;
      return `<div class="dash">
        <div class="fbar"><label>Bulan</label>${segB}<label for="dbArea">Area</label>${areaSel}<span class="grow"></span>${unduh}</div>
        <div class="kpi4">
          <div class="card"><span>Temuan ${esc(bLabel)}</span><b>${nTot}</b><small>${nK} Kritis</small></div>
          <div class="card"><span>Rata-rata Poin Awal ${esc(bulanPendek(x.bulan[bi]))}</span><b>${avg == null ? '—' : fmtPoin(avg)}</b><small>${avg == null ? 'belum ada audit' : predBadge(predOf(avg, 0))}</small></div>
          <div class="card"><span>Belum selesai</span><b>${op[0] + op[2]}</b><small>${op[2]} diperpanjang</small></div>
          <div class="card"><span>Lewat batas waktu</span><b class="${op[1] ? 'late' : ''}">${op[1]}</b><small><button type="button" class="link" data-go="pkList">Buka penilaian kedua</button></small></div>
        </div>
        <div class="card s6"><h2>Peringkat area · ${esc(bLabel)}</h2>${rank}${rankNote}</div>
        <div class="card s6"><div class="ch"><h2>Tren poin 6 bulan</h2>${segM}</div>${tren}${trenNote}</div>
        <div class="card s6"><h2>Temuan per tingkat · ${esc(areaLabel)}</h2>${dbTingkat(x, sel, true)}</div>
        <div class="card s3"><h2>Aspek 5R</h2>${aspek}</div>
        <div class="card s3"><h2>Scope paling sering</h2>${scope}</div>
        <div class="card s5"><h2>Temuan belum selesai</h2>${tiles}${openTbl}</div>
        <div class="card s7"><h2>Penyelesaian (% Done)</h2>${penBars}${penTbl}${penNote}</div>
        <div class="s12">${info}</div></div>`;
    }
    return `<div class="card"><h2>1. Peringkat area</h2><div style="margin-bottom:8px">${segB}</div>${rank}${rankNote}</div>
      <div class="card"><h2>2. Tren poin 6 bulan</h2><div style="margin-bottom:8px">${segM}</div>${tren}${trenNote}</div>
      <label class="field" style="margin:0"><span>Area untuk kartu 3–6</span>${areaSel}</label>
      <div class="card"><h2>3. Temuan per tingkat &amp; aspek 5R</h2>${dbTingkat(x, sel, false)}<div style="margin-top:12px">${aspek}</div></div>
      <div class="card"><h2>4. Scope paling sering jadi temuan</h2>${scope}</div>
      <div class="card"><h2>5. Temuan belum selesai</h2>${tiles}<button type="button" class="btn" style="margin-top:10px" data-go="pkList">Buka penilaian kedua</button></div>
      <div class="card"><h2>6. Penyelesaian (% Done)</h2>${penBars}${penNote}</div>
      ${unduh}${info}`;
  };

  let dbFetched = 0, dbBusy = false;
  async function dbRefresh(p, force) {
    if (dbBusy || (!force && Date.now() - dbFetched < 60000)) return;
    dbBusy = true;
    try {
      const x = await api('dbData', { akhir: bulanIni() });
      x.at = new Date().toISOString();
      await db.put('kv', x, dbKey());
      dbFetched = Date.now(); p.offline = false; p.err = '';
    } catch (e) {
      if (e.auth) { dbBusy = false; return toLogin(e.message); }
      p.offline = !!e.offline;
      p.err = e.offline ? 'Dashboard butuh internet. Belum ada data tersimpan di perangkat ini.' : e.message;
    }
    dbBusy = false;
    if (st.page === 'dashboard') render();
  }
  afterRender.dashboard = (p) => {
    bindCommon();
    document.querySelectorAll('[data-db-b]').forEach((b) => { b.onclick = () => { p.b = Number(b.dataset.dbB); render(); }; });
    document.querySelectorAll('[data-db-mode]').forEach((b) => {
      b.onclick = () => { if (b.dataset.dbMode === 'tabel') p.tabel = !p.tabel; else { p.mode = b.dataset.dbMode; p.tabel = false; } render(); };
    });
    if ($('#dbArea')) $('#dbArea').onchange = () => { p.area = $('#dbArea').value; render(); };
    if ($('#dbUnduh')) $('#dbUnduh').onclick = () => unduhRekap();
    dbRefresh(p);
  };
  async function unduhRekap() {
    const btn = $('#dbUnduh');
    btn.disabled = true; msg('dbMsg', 'Menyusun rekap di Google… (±10–60 detik, jangan tutup aplikasi)');
    try {
      const r = await api('dbRekap', { akhir: bulanIni() });
      unduhB64(r);
      msg('dbMsg', `✓ ${r.nama} terunduh. Salinannya ada di folder Drive ${uji() ? 'Laporan Uji' : 'Laporan'}.`, 'ok');
    } catch (e) {
      if (e.auth) return toLogin(e.message);
      msg('dbMsg', e.offline ? 'Tidak ada koneksi. Rekap butuh internet; coba lagi saat ada sinyal/Wi-Fi.' : e.message, 'err');
    } finally {
      if ($('#dbUnduh')) $('#dbUnduh').disabled = false;
    }
  }
  let wasWide = isWide();
  window.addEventListener('resize', () => {
    clearTimeout(window._dbRz);
    window._dbRz = setTimeout(() => { if (isWide() !== wasWide) { wasWide = isWide(); if (st.page === 'dashboard') render(); } }, 150);
  });

  /* ---------- Penilaian kedua (Tahap 3) ---------- */
  const ymdToDate = (s) => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  const fmtD = (s) => s ? ymdToDate(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const ymdLocal = (d) => ym(d) + '-' + String(d.getDate()).padStart(2, '0');
  const tambahHari = (s, n) => { const d = ymdToDate(s); d.setDate(d.getDate() + n); return ymdLocal(d); };
  const hariIni = () => ymdLocal(new Date());
  const spill = (s) => `<span class="sp sp-${s.replace(' ', '')}">${esc(s)}</span>`;
  const pkpKey = (area, bulan) => 'pkp|' + owner() + '|' + area + '|' + bulan;
  const pkfKey = (u) => 'pkf|' + owner() + '|' + u;
  const batasAktif = (t) => (t.status === 'Diperpanjang' && t.batasBaru ? t.batasBaru : t.batas);
  const lewatHari = (t) => {
    if (t.status !== 'Open' && t.status !== 'Diperpanjang') return 0;
    return Math.max(0, Math.round((ymdToDate(hariIni()) - ymdToDate(batasAktif(t))) / 86400000));
  };

  /** Sama dengan akhir_ di backend. */
  function pkAkhir(ts) {
    const c = (f) => ts.filter(f).length;
    const open = c((t) => t.status === 'Open'), ext = c((t) => t.status === 'Diperpanjang'), done = c((t) => t.status === 'Done');
    const nd = ts.length - open - done, kritisNd = c((t) => t.kategori === 'Kritis' && t.status !== 'Done' && t.status !== 'Open');
    const poin = 100 - nd * 0.5;
    let i = poin >= 95 ? 0 : poin >= 90 ? 1 : poin >= 85 ? 2 : 3;
    if (kritisNd) i = Math.min(3, i + 1);
    return { n: ts.length, open, ext, done, nd, dinilai: ts.length - open, tampil: ts.length > 0 && !open, final: !open && !ext, poin, predikat: PREDIKAT[i] };
  }

  /** Data periode dari HP + penilaian yang belum terupload di atasnya. */
  async function pkMerged(area, bulan) {
    const c = await db.get('kv', pkpKey(area, bulan));
    if (!c) return null;
    const loc = (await db.all('nilai')).filter((v) => v.owner === owner());
    c.temuan = c.temuan.map((t) => {
      const v = loc.find((x) => x.uid === t.uid);
      if (!v || v.rev === v.syncedRev) return t;
      const ext = v.status === 'Not Done' && v.perpanjang && !t.batasBaru;
      return Object.assign({}, t, { status: ext ? 'Diperpanjang' : v.status, batasBaru: ext ? tambahHari(t.batas, 30) : t.batasBaru,
        catatan: v.catatan, pending: true });
    });
    return c;
  }

  async function pkApplyResult(v, r) {
    const key = pkpKey(v.area, v.bulan), c = await db.get('kv', key);
    if (c) {
      const t = c.temuan.find((x) => x.uid === v.uid);
      if (t) Object.assign(t, { status: r.status, batasBaru: r.batasBaru, penilai: st.user.name, tglNilai: hariIni(), catatan: v.catatan, sesudahIds: r.photoIds });
      await db.put('kv', c, key);
    }
    const f = (await db.get('kv', pkfKey(v.uid))) || { awal: [], at: new Date().toISOString() };
    f.sesudah = v.photos.filter((p) => p.dataUrl).map((p) => ({ id: p.id, dataUrl: p.dataUrl }));
    await db.put('kv', f, pkfKey(v.uid));
  }

  async function pkHomeCard() {
    const d = await db.get('kv', 'pkd|' + owner());
    if (!d) return '';
    const lewat = d.perlu.reduce((a, p) => a + p.lewat, 0);
    return `<div class="card"><h2>Penilaian kedua</h2>
      <p>${d.perlu.length ? `${d.perlu.length} periode perlu dinilai` : 'Tidak ada yang perlu dinilai'}${lewat ? ` · <span class="late">${lewat} temuan lewat batas waktu</span>` : ''}</p>
      <button class="btn" data-go="pkList">Buka penilaian kedua</button></div>`;
  }

  pages.pkList = async (p) => {
    setTop('Penilaian kedua', uji() ? 'data uji' : ''); setFab(null);
    const d = await db.get('kv', 'pkd|' + owner());
    if (!d) return `<div class="card"><p class="muted" style="margin:0">${p.err ? esc(p.err) : 'Memuat…'}</p></div>`;
    const loc = (await db.all('nilai')).filter((v) => v.owner === owner() && v.rev !== v.syncedRev);
    const card = (x) => {
      const a = x.akhir, wait = loc.filter((v) => v.area === x.area && v.bulan === x.bulan).length;
      return `<li><button class="item plain" data-pk="${esc(x.area)}|${x.bulan}"><span><b>${esc(x.area)} · ${bulanLabel(x.bulan)}</b>
        <span class="muted">${a.dinilai}/${x.n} dinilai${a.ext ? ` · ${a.ext} diperpanjang` : ''}${x.lewat ? ` · <span class="late">${x.lewat} lewat batas</span>` : ''}${wait ? ` · ⏳ ${wait} belum terupload` : ''}</span>
        <span class="bar"><i style="width:${x.n ? a.dinilai / x.n * 100 : 0}%"></i></span></span>
        <span class="muted" style="text-align:right">Poin Akhir<br><b class="big">${a.tampil ? fmtPoin(a.poin) : '—'}</b>${a.tampil && !a.final ? '<br>sementara' : ''}</span></button></li>`;
    };
    return `${await syncBar()}
      <div class="card"><h2>Perlu dinilai</h2><ul class="list">${d.perlu.map(card).join('') || '<li class="muted">Tidak ada.</li>'}</ul></div>
      <div class="card"><h2>Selesai</h2><ul class="list">${d.selesai.map(card).join('') || '<li class="muted">Belum ada.</li>'}</ul></div>
      ${p.err ? `<p class="msg err">${esc(p.err)}</p>` : ''}
      <div class="qa">Penilaian kedua ±1 bulan setelah audit, per area per bulan, oleh auditor mana pun. Buka periodenya sekali saat ada internet; setelah itu penilaian bisa dilakukan tanpa sinyal dan terupload otomatis.</div>`;
  };
  afterRender.pkList = (p) => {
    bindCommon();
    document.querySelectorAll('[data-pk]').forEach((b) => { const [area, bulan] = b.dataset.pk.split('|'); b.onclick = () => go('pkPeriode', { area, bulan, f: 'belum' }); });
    if (p.fresh) return;
    p.fresh = true;
    api('pkDaftar').then(async (d) => {
      d.at = new Date().toISOString(); await db.put('kv', d, 'pkd|' + owner());
      if (st.page === 'pkList') render();
    }).catch((e) => {
      if (e.auth) return toLogin(e.message);
      p.err = e.offline ? 'Tidak ada koneksi; menampilkan data terakhir di HP.' : e.message;
      if (st.page === 'pkList') render();
    });
  };

  pages.pkPeriode = async (p) => {
    setTop(p.area, bulanLabel(p.bulan) + (uji() ? ' · data uji' : '')); setFab(null);
    const c = await pkMerged(p.area, p.bulan);
    if (!c) return `<div class="card"><p class="${p.err ? 'msg err' : 'muted'}" style="margin:0">${p.err ? esc(p.err) + ' Periode ini perlu dibuka sekali saat ada internet.' : 'Memuat…'}</p></div>`;
    const ts = c.temuan, a = pkAkhir(ts), f = p.f || 'belum';
    const cnt = { belum: ts.filter((t) => t.status === 'Open').length, ext: ts.filter((t) => t.status === 'Diperpanjang').length,
      sudah: ts.filter((t) => t.status === 'Done' || t.status === 'Not Done').length };
    const list = ts.filter((t) => f === 'semua' || (f === 'belum' && t.status === 'Open') || (f === 'ext' && t.status === 'Diperpanjang') || (f === 'sudah' && (t.status === 'Done' || t.status === 'Not Done')));
    const chip = (k, l) => `<button class="chip ${f === k ? 'on' : ''}" data-f="${k}">${l}${k !== 'semua' ? ' (' + cnt[k] + ')' : ''}</button>`;
    const fotos = await Promise.all(list.map((t) => db.get('kv', pkfKey(t.uid))));
    return `<div class="card"><div class="kpi">
        <div><b>${fmtPoin(c.poinAwal)}</b><span>Poin Awal</span><div>${predBadge(c.predikatAwal)}</div></div>
        <div><b>${a.tampil ? fmtPoin(a.poin) : '—'}</b><span>Poin Akhir${a.tampil ? (a.final ? '' : ' (sementara)') : ` · ${a.open} belum dinilai`}</span><div>${a.tampil ? predBadge(a.predikat) : ''}</div></div></div>
        <div class="prog"><span>Dinilai ${a.dinilai}/${a.n}</span><span>Not Done ${a.nd}${a.ext ? ` (${a.ext} diperpanjang)` : ''}</span></div>
        <div class="bar"><i style="width:${a.n ? a.dinilai / a.n * 100 : 0}%"></i></div>
        <p class="muted" style="margin:8px 0 0">PIC: ${esc(c.pic || '—')}</p></div>
      ${await syncBar()}
      <div class="chips">${chip('belum', 'Belum dinilai')}${chip('ext', 'Diperpanjang')}${chip('sudah', 'Sudah')}${chip('semua', 'Semua')}</div>
      <div class="card"><ul class="list">${list.map((t, i) => `<li><button class="item" data-nilai="${esc(t.uid)}">
          ${fotos[i] && fotos[i].awal[0] ? `<img class="thumb" src="${fotos[i].awal[0]}" alt="">` : `<span class="thumb" data-thumb="${esc(t.uid)}"></span>`}
          <span><b>${esc(t.scope)}</b><span class="badge k-${t.kategori}">${t.kategori}</span>
            <span class="muted"> · batas ${fmtD(batasAktif(t))}${lewatHari(t) ? ` <span class="late">(lewat ${lewatHari(t)} hari)</span>` : ''}</span></span>
          <span style="text-align:right">${spill(t.status)}${t.pending ? '<br><span class="st wait">⏳</span>' : ''}</span></button></li>`).join('') || '<li class="muted">Tidak ada temuan di filter ini.</li>'}</ul></div>
      ${p.err ? `<p class="msg err">${esc(p.err)}</p>` : ''}
      <p class="muted">Poin Akhir = 100 − (Not Done × 0,5). Tampil setelah semua temuan dinilai; temuan yang diperpanjang dihitung Not Done sampai dinilai ulang. Predikat turun 1 tingkat bila masih ada temuan Kritis yang belum Done.</p>`;
  };
  afterRender.pkPeriode = (p) => {
    bindCommon();
    document.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { p.f = b.dataset.f; render(); }; });
    document.querySelectorAll('[data-nilai]').forEach((b) => { b.onclick = () => pkOpen(p.area, p.bulan, b.dataset.nilai); });
    if (p.fresh) { pkPrefetch(p); return; }
    p.fresh = true;
    api('pkPeriode', { area: p.area, bulan: p.bulan }).then(async (c) => {
      c.at = new Date().toISOString(); await db.put('kv', c, pkpKey(p.area, p.bulan));
      if (st.page === 'pkPeriode' && st.params === p) render();
    }).catch((e) => {
      if (e.auth) return toLogin(e.message);
      p.err = e.offline ? 'Tidak ada koneksi; menampilkan data terakhir di HP.' : e.message;
      if (st.page === 'pkPeriode' && st.params === p) render();
    });
  };

  /** Unduh foto temuan satu per satu (untuk dipakai tanpa sinyal). */
  let prefetching = false;
  async function pkPrefetch(p) {
    if (prefetching || !navigator.onLine) return;
    prefetching = true;
    try {
      const c = await db.get('kv', pkpKey(p.area, p.bulan));
      for (const t of (c ? c.temuan : [])) {
        if (st.page !== 'pkPeriode' || st.params !== p) break;
        if (await db.get('kv', pkfKey(t.uid))) continue;
        const f = await api('pkFoto', { uid: t.uid });
        await db.put('kv', { awal: f.awal, sesudah: f.sesudah, at: new Date().toISOString() }, pkfKey(t.uid));
        const el = document.querySelector(`[data-thumb="${CSS.escape(t.uid)}"]`);
        if (el && f.awal[0]) el.outerHTML = `<img class="thumb" src="${f.awal[0]}" alt="">`;
      }
    } catch (e) { /* coba lagi saat halaman dibuka lagi */ } finally { prefetching = false; }
  }

  async function pkOpen(area, bulan, u) {
    const srv = (await db.get('kv', pkpKey(area, bulan))).temuan.find((x) => x.uid === u);   // keadaan di server
    const v = await db.get('nilai', u), f = await db.get('kv', pkfKey(u));
    const ids = srv.sesudahIds || [];
    let photos;
    if (v) photos = JSON.parse(JSON.stringify(v.photos));
    else if (f && f.sesudah && f.sesudah.length === ids.length) photos = f.sesudah.map((x) => ({ id: x.id, dataUrl: x.dataUrl, up: true }));
    else photos = ids.map((id) => ({ id, dataUrl: null, up: true }));   // foto lama tetap disimpan walau belum terunduh
    st.pkDraft = {
      area, bulan, uid: u,
      ulang: !!srv.batasBaru,   // sudah pernah diperpanjang: ini penilaian ulang, tanpa perpanjangan lagi
      status: v ? v.status : (srv.status === 'Done' || srv.status === 'Not Done') ? srv.status : null,
      perpanjang: v ? !!v.perpanjang : false, catatan: v ? v.catatan : (srv.catatan || ''), photos
    };
    go('pkTemuan', { area, bulan, uid: u });
  }
  function pkKeep() { if ($('#pkCatatan') && st.pkDraft) st.pkDraft.catatan = $('#pkCatatan').value; }

  pages.pkTemuan = async (p) => {
    const d = st.pkDraft;
    setFab(null);
    if (!d || d.uid !== p.uid) { setTop('Nilai temuan'); return '<div class="card"><p class="muted" style="margin:0">Buka lagi dari daftar temuan.</p></div>'; }
    setTop('Nilai temuan', p.area + ' · ' + bulanLabel(p.bulan));
    const c = await pkMerged(p.area, p.bulan), t = c.temuan.find((x) => x.uid === p.uid), f = await db.get('kv', pkfKey(p.uid));
    const awal = f && f.awal.length ? f.awal.map((u, i) => `<div class="ph-box"><img src="${u}" alt="Foto audit ${i + 1}"></div>`).join('')
      : `<p class="muted" style="margin:0" id="awalInfo">${t.nFoto} foto belum terunduh${navigator.onLine ? '; memuat…' : ' (butuh internet)'}</p>`;
    const after = d.photos.map((ph, i) => `<div class="ph-box">${ph.dataUrl ? `<img src="${ph.dataUrl}" alt="Foto sesudah ${i + 1}">` : '<span class="ph-saved">tersimpan</span>'}<button type="button" data-rm="${i}" aria-label="Hapus foto sesudah ${i + 1}">×</button></div>`).join('');
    const batasBaru = tambahHari(t.batas, 30);
    return `<div class="card">
        <div class="field" style="margin-bottom:10px"><span>Foto saat audit</span><div class="photos">${awal}</div></div>
        <p style="margin-bottom:6px"><b style="color:var(--ink)">${esc(t.scope)}</b> <span class="badge k-${t.kategori}">${t.kategori}</span> <span class="muted">${esc(t.aspek)}</span></p>
        <p>${esc(t.uraian)}</p>
        <p class="muted" style="margin:0">Audit ${fmtD(t.tgl)} oleh ${esc(t.auditor)} · batas waktu ${fmtD(t.batas)}${d.ulang ? ` · <b>diperpanjang s/d ${fmtD(t.batasBaru)}</b>` : ''}</p></div>
      <div class="card">
        <h2>${d.ulang ? 'Penilaian setelah perpanjangan' : 'Hasil penilaian kedua'}</h2>
        <div class="pick2"><button type="button" class="${d.status === 'Done' ? 'on-Done' : ''}" data-st="Done">✓ Done</button>
          <button type="button" class="${d.status === 'Not Done' ? 'on-NotDone' : ''}" data-st="Not Done">✗ Not Done</button></div>
        ${d.status === 'Not Done' && !d.ulang ? `<label class="check boxed"><span>Perpanjang 30 hari<br><span class="muted">batas baru: ${fmtD(batasBaru)}</span></span><input id="pkExt" type="checkbox" ${d.perpanjang ? 'checked' : ''}></label>` : ''}
        ${d.status === 'Not Done' && d.ulang ? '<p class="muted" style="margin:10px 0 0">Perpanjangan hanya 1 kali. Not Done ini menjadi hasil akhir.</p>' : ''}
        <div class="field" style="margin-top:14px"><span>Foto sesudah perbaikan (opsional, ${d.photos.length}/4)</span>
          <div class="photos">${after}${d.photos.length < 4 ? '<button type="button" class="ph-add" id="pkAddFoto">+ Foto</button>' : ''}</div>${fotoPeringatan(d.photos)}
          <span class="muted" id="fotoInfo"></span></div>
        <label class="field"><span>Catatan (opsional)</span><textarea id="pkCatatan" rows="2" maxlength="500" placeholder="mis. sudah diganti baru / menunggu kontraktor">${esc(d.catatan)}</textarea></label>
        <button type="button" class="btn primary" id="pkSave" ${d.status ? '' : 'disabled'}>Simpan penilaian</button>
        ${t.tglNilai ? `<p class="muted" style="margin:10px 0 0">Terakhir dinilai ${fmtD(t.tglNilai)} oleh ${esc(t.penilai)}. Boleh diubah; perubahan tercatat di Log.</p>` : ''}</div>`;
  };
  afterRender.pkTemuan = (p) => {
    const d = st.pkDraft;
    if (!d || d.uid !== p.uid) return;
    document.querySelectorAll('[data-st]').forEach((b) => { b.onclick = () => { pkKeep(); d.status = b.dataset.st; if (d.status === 'Done') d.perpanjang = false; render(); }; });
    if ($('#pkExt')) $('#pkExt').onchange = () => { d.perpanjang = $('#pkExt').checked; };
    if ($('#pkAddFoto')) $('#pkAddFoto').onclick = () => { pkKeep(); $('#camera').click(); };
    document.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { pkKeep(); d.photos.splice(+b.dataset.rm, 1); render(); }; });
    $('#pkSave').onclick = pkSave;
    if ($('#awalInfo') && navigator.onLine) {
      api('pkFoto', { uid: p.uid }).then(async (f) => {
        await db.put('kv', { awal: f.awal, sesudah: f.sesudah, at: new Date().toISOString() }, pkfKey(p.uid));
        d.photos.forEach((ph) => { const s = f.sesudah.find((x) => x.id === ph.id); if (s && !ph.dataUrl) ph.dataUrl = s.dataUrl; });
        if (st.page === 'pkTemuan' && st.pkDraft === d) { pkKeep(); render(); }
      }).catch((e) => { if ($('#awalInfo')) $('#awalInfo').textContent = e.offline ? 'Foto belum terunduh (butuh internet).' : e.message; });
    }
  };
  async function pkSave() {
    pkKeep();
    const d = st.pkDraft;
    if (!d.status) return;
    const prev = await db.get('nilai', d.uid);
    await db.put('nilai', {
      uid: d.uid, owner: owner(), area: d.area, bulan: d.bulan, status: d.status,
      perpanjang: d.status === 'Not Done' && !d.ulang && !!d.perpanjang, catatan: (d.catatan || '').trim(),
      photos: d.photos, waktu: new Date().toISOString(),
      rev: (prev ? prev.rev : 0) + 1, syncedRev: prev ? prev.syncedRev : 0
    });
    st.pkDraft = null;
    history.back();
    sync();
  }

  /* ---------- Menu Ketua (tester: versi uji, data di sheet salinan) ---------- */
  const uji = () => !!(st.user && st.user.role === 'Tester');
  const isKetuaMenu = () => !!(st.user && (st.user.role === 'Ketua' || uji()));
  const ujiNote = () => uji() ? '<div class="qbar wait"><span>Data uji: perubahan di sini hanya masuk ke sheet <b>… Uji</b>, tidak mengubah data asli.</span></div>' : '';
  async function loadAdmin(force) {
    if (!st.admin || force) st.admin = await api('adminData');
    return st.admin;
  }
  const adminErr = (e) => `<div class="card"><p class="msg err">${esc(e.message)}</p></div>`;

  pages.adminAuditor = async () => {
    setTop('Auditor', uji() ? 'data uji' : ''); setFab('+ Tambah auditor', () => go('adminForm', { type: 'auditor' }));
    try {
      const a = await loadAdmin(true);
      return `${ujiNote()}<div class="card"><ul class="list">${a.auditors.map((x) => `<li><button class="item plain" data-edit="${esc(x.email)}"><span><b>${esc(x.nama || x.email)}</b><span class="muted">${esc(x.email)}</span></span><span class="muted">${esc(x.peran)}${x.aktif ? '' : ' (nonaktif)'}</span></button></li>`).join('')}</ul></div>
        <p class="muted">${uji() ? 'Simulasi: auditor yang ditambahkan di sini TIDAK mendapat hak login.' : 'Gmail auditor baru juga harus ditambahkan di Google Auth Platform → Audience → Test users, selama aplikasi masih berstatus Testing.'}</p>`;
    } catch (e) { return adminErr(e); }
  };
  afterRender.adminAuditor = () => document.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = () => go('adminForm', { type: 'auditor', key: b.dataset.edit }); });

  pages.adminArea = async () => {
    setTop('Area & PIC', uji() ? 'data uji' : ''); setFab('+ Tambah area', () => go('adminForm', { type: 'area' }));
    try {
      const a = await loadAdmin(true);
      return `${ujiNote()}<div class="card"><ul class="list">${a.areas.map((x) => `<li><button class="item plain" data-edit="${esc(x.nama)}"><span><b>${esc(x.nama)}</b><span class="muted">PIC: ${esc(x.pic || '—')}</span></span><span class="muted">${x.aktif ? '' : 'nonaktif'} ›</span></button></li>`).join('')}</ul></div>`;
    } catch (e) { return adminErr(e); }
  };
  afterRender.adminArea = () => document.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = () => go('adminForm', { type: 'area', key: b.dataset.edit }); });

  pages.adminStandar = async () => {
    setTop('Standar scope', uji() ? 'data uji' : ''); setFab(null);
    try {
      const a = await loadAdmin(true);
      const c = (k) => a.standar.filter((s) => s.aktif && s.kategori === k).length;
      return `${ujiNote()}<div class="card"><div class="kpi"><div><b>${a.standar.filter((s) => s.aktif).length}</b><span>scope aktif</span></div><div><b>${c('Minor')}/${c('Major')}/${c('Serius')}/${c('Kritis')}</b><span>Minor/Major/Serius/Kritis</span></div></div></div>
        <div class="card" style="padding:4px 10px">${a.standar.map((s) => `<button class="sc ${s.aktif ? '' : 'off'}" data-edit="${esc(s.id)}"><span>${esc(s.scope)}<br><span class="muted">${esc(s.id)} · ${esc(s.kelompok)}${s.aktif ? '' : ' · nonaktif'}</span></span><span class="badge k-${s.kategori}">${s.kategori}</span></button>`).join('')}</div>
        <p class="muted">Perubahan berlaku untuk temuan baru. Temuan lama tetap menyimpan kategori saat dicatat.</p>`;
    } catch (e) { return adminErr(e); }
  };
  afterRender.adminStandar = () => document.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = () => go('adminForm', { type: 'standar', key: b.dataset.edit }); });

  pages.adminForm = async (p) => {
    setFab(null);
    const a = await loadAdmin();
    let body;
    if (p.type === 'auditor') {
      const x = a.auditors.find((r) => r.email === p.key) || { email: '', nama: '', peran: 'Auditor', aktif: true };
      setTop(p.key ? 'Edit auditor' : 'Tambah auditor');
      body = `<label class="field"><span>Email Gmail</span><input id="f_email" type="email" value="${esc(x.email)}" autocomplete="off"></label>
        <label class="field"><span>Nama</span><input id="f_nama" type="text" value="${esc(x.nama)}"></label>
        <label class="field"><span>Peran</span><select id="f_peran">${['Auditor', 'Ketua'].map((r) => `<option ${x.peran === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
        <label class="check"><span>Aktif</span><input id="f_aktif" type="checkbox" ${x.aktif ? 'checked' : ''}></label>`;
    } else if (p.type === 'area') {
      const x = a.areas.find((r) => r.nama === p.key) || { nama: '', pic: '', aktif: true };
      setTop(p.key ? 'Edit area' : 'Tambah area');
      body = `<label class="field"><span>Nama area</span><input id="f_nama" type="text" value="${esc(x.nama)}" ${p.key ? 'readonly' : ''}></label>
        ${p.key ? '<p class="muted">Nama area tidak bisa diganti karena dipakai di data temuan. Untuk mengganti, nonaktifkan lalu buat area baru.</p>' : ''}
        <label class="field"><span>PIC</span><input id="f_pic" type="text" value="${esc(x.pic)}"></label>
        <label class="check"><span>Aktif</span><input id="f_aktif" type="checkbox" ${x.aktif ? 'checked' : ''}></label>`;
    } else {
      const x = a.standar.find((r) => r.id === p.key);
      setTop('Edit scope', x.id + ' · ' + x.kelompok);
      body = `<label class="field"><span>Scope</span><input id="f_scope" type="text" value="${esc(x.scope)}"></label>
        <label class="field"><span>Kriteria</span><textarea id="f_kriteria" rows="6">${esc(x.kriteria)}</textarea></label>
        <label class="field"><span>Kategori standar</span><select id="f_kategori">${['Minor', 'Major', 'Serius', 'Kritis'].map((k) => `<option ${x.kategori === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
        <label class="check"><span>Aktif (muncul di pilihan auditor)</span><input id="f_aktif" type="checkbox" ${x.aktif ? 'checked' : ''}></label>`;
    }
    return `<div class="card">${body}<button id="adminSave" class="btn primary">Simpan</button><p id="adminMsg" class="msg"></p></div>`;
  };
  afterRender.adminForm = (p) => {
    $('#adminSave').onclick = async () => {
      const val = (id) => ($('#' + id) ? $('#' + id).value : '');
      const v = { aktif: $('#f_aktif').checked };
      if (p.type === 'auditor') Object.assign(v, { email: val('f_email'), nama: val('f_nama'), peran: val('f_peran') });
      if (p.type === 'area') Object.assign(v, { nama: val('f_nama'), pic: val('f_pic') });
      if (p.type === 'standar') Object.assign(v, { scope: val('f_scope'), kriteria: val('f_kriteria'), kategori: val('f_kategori') });
      $('#adminSave').disabled = true; msg('adminMsg', 'Menyimpan…');
      try {
        st.admin = await api('adminSave', { type: p.type, key: p.key || '', v });
        refreshMaster();
        history.back();
      } catch (e) {
        msg('adminMsg', e.message, 'err');
        $('#adminSave').disabled = false;
      }
    };
  };
  pages.adminSite = async () => {
    setTop('Nama pabrik / site', uji() ? 'data uji' : ''); setFab(null);
    try {
      const a = await loadAdmin(true);
      return `${ujiNote()}<div class="card"><label class="field"><span>Nama pabrik / site</span><input id="f_site" type="text" maxlength="120" value="${esc(a.site || '')}" placeholder="contoh: PT Contoh Tekstil – Pabrik Bandung"></label>
        <p class="muted">Tampil di judul setiap laporan Excel.</p>
        <button id="siteSave" class="btn primary">Simpan</button><p id="siteMsg" class="msg"></p></div>`;
    } catch (e) { return adminErr(e); }
  };
  afterRender.adminSite = () => {
    if (!$('#siteSave')) return;
    $('#siteSave').onclick = async () => {
      $('#siteSave').disabled = true; msg('siteMsg', 'Menyimpan…');
      try {
        st.admin = await api('adminSave', { type: 'site', v: { site: $('#f_site').value } });
        history.back();
      } catch (e) { msg('siteMsg', e.message, 'err'); $('#siteSave').disabled = false; }
    };
  };
  async function refreshMaster() {
    try { const out = await api('whoami'); st.master = out.master; await db.put('kv', out.master, 'master'); } catch (e) { /* nanti */ }
  }

  /* =================================================================== */
  /* Antrean upload                                                      */
  /* =================================================================== */
  async function pendingCount() {
    if (!st.user) return 0;
    const sesi = await mySesi();
    let n = sesi.filter((s) => !s.started || (s.status === 'selesai' && !s.closeSynced)).length;
    for (const t of await db.all('temuan')) if (t.owner === owner() && isDirty(t)) n++;
    for (const v of await db.all('nilai')) if (v.owner === owner() && v.rev !== v.syncedRev) n++;
    return n;
  }

  async function syncBar() {
    const n = await pendingCount();
    if (st.syncErr) return `<div class="qbar err"><span>⚠ ${esc(st.syncMsg)}</span><button class="btn sm" data-sync>Coba lagi</button></div>`;
    if (!n) return '<div class="qbar done"><span>✓ Semua data sudah terupload</span></div>';
    return `<div class="qbar wait"><span>⏳ ${n} data menunggu upload${st.syncing ? ' · mengirim…' : st.syncMsg ? ' · ' + esc(st.syncMsg) : ''}</span>${st.syncing ? '' : '<button class="btn sm" data-sync>Upload sekarang</button>'}</div>`;
  }

  function bindCommon() {
    document.querySelectorAll('[data-sync]').forEach((b) => { b.onclick = () => sync(true); });
    document.querySelectorAll('[data-sesi]').forEach((b) => { b.onclick = () => go('sesi', { uid: b.dataset.sesi }); });
    document.querySelectorAll('[data-ring]').forEach((b) => { b.onclick = () => go('ringkasan', { uid: b.dataset.ring }); });
    document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
  }

  function onCellular() {
    const c = navigator.connection;
    return !!(c && c.type === 'cellular');
  }

  async function sync(manual) {
    if (st.syncing || !st.user) return;
    if (!navigator.onLine) { st.syncMsg = 'tidak ada sinyal'; st.syncErr = false; refreshBars(); return; }
    if (!manual && prefs.get('wifiOnly', false) && onCellular()) { st.syncMsg = 'menunggu Wi-Fi'; st.syncErr = false; refreshBars(); return; }
    if (!tokenValid(st.token)) {
      if (manual) { toLogin('Sesi login habis. Login lagi untuk mengupload; data tetap aman di HP.'); return; }
      if (st.user.role !== 'Tester' && gisReady) google.accounts.id.prompt();
      st.syncMsg = 'login ulang untuk upload'; st.syncErr = true; refreshBars(); return;
    }
    st.syncing = true; st.syncErr = false; st.syncMsg = ''; refreshBars();
    try {
      const sesiList = (await mySesi()).sort((a, b) => a.mulai.localeCompare(b.mulai));
      for (const s of sesiList) {
        if (!s.started) {
          const r = await api('sesiStart', { uid: s.uid, area: s.area, mulai: s.mulai });
          Object.assign(s, { started: true, kode: r.kode }); await db.put('sesi', s);
        }
        const all = (await db.byIndex('temuan', 'sesiUid', s.uid)).sort((a, b) => a.waktu.localeCompare(b.waktu));
        for (const t of all) {
          if (t.deleted) {
            if (t.everSynced) await api('temuanDelete', { uid: t.uid });
            await db.del('temuan', t.uid);
            continue;
          }
          if (t.rev === t.syncedRev) continue;
          const rev = t.rev;
          const r = await api('temuanSave', {
            uid: t.uid, sesiUid: s.uid, waktu: t.waktu, scopeId: t.scope.id, kategori: t.kategori, alasan: t.alasan,
            aspek: t.aspek, uraian: t.uraian, photos: t.photos.map((p) => (p.up ? { id: p.id } : { id: p.id, dataUrl: p.dataUrl }))
          });
          const fresh = await db.get('temuan', t.uid);   // bisa diedit saat sedang dikirim
          if (!fresh) continue;
          fresh.kode = r.kode; fresh.everSynced = true; fresh.syncedRev = rev;
          fresh.photos.forEach((p) => { if (r.photoIds.includes(p.id) && t.photos.some((q) => q.id === p.id)) p.up = true; });
          await db.put('temuan', fresh);
          refreshBars();
        }
        if (s.status === 'selesai' && !s.closeSynced) {
          await api('sesiClose', { uid: s.uid, selesai: s.selesai });
          s.closeSynced = true; await db.put('sesi', s);
        }
      }
      await syncNilai();
      await prune();
      st.syncMsg = '';
      if (st.page === 'home') refreshDashboard(true);
    } catch (e) {
      st.syncErr = !e.offline;
      st.syncMsg = e.offline ? 'tidak ada sinyal' : e.message;
      const rs = /^RESET:(\d+):/.exec(e.message || '');
      if (rs) {
        st.syncErr = false; st.syncMsg = '';
        await terapkanEpoch(rs[1]);
        st.syncing = false; st.stack = []; show('home'); return;
      }
      if (e.auth && st.user.role === 'Tester') { st.syncing = false; toLogin(e.message); return; }
    } finally {
      st.syncing = false;
      refreshBars();
    }
  }

  async function refreshBars() {
    if (['home', 'sesi', 'pkList', 'pkPeriode'].includes(st.page)) render();
  }

  /** Kirim antrean penilaian kedua (aman dikirim ulang). */
  async function syncNilai() {
    for (const v of await db.all('nilai')) {
      if (v.owner !== owner() || v.rev === v.syncedRev) continue;
      const rev = v.rev;
      let r;
      try {
        r = await api('pkSimpan', { uid: v.uid, status: v.status, perpanjang: !!v.perpanjang, catatan: v.catatan, waktu: v.waktu,
          photos: v.photos.map((p) => (p.up ? { id: p.id } : { id: p.id, dataUrl: p.dataUrl })) });
      } catch (e) {
        if (!e.offline && !e.auth && /tidak ditemukan/i.test(e.message)) { await db.del('nilai', v.uid); continue; }   // temuan sudah dihapus
        throw e;
      }
      await pkApplyResult(v, r);
      const fresh = await db.get('nilai', v.uid);
      if (!fresh) continue;
      if (fresh.rev === rev) await db.del('nilai', v.uid);
      else { fresh.syncedRev = rev; fresh.photos.forEach((p) => { if (r.photoIds.includes(p.id)) p.up = true; }); await db.put('nilai', fresh); }
      refreshBars();
    }
  }

  async function prune() {
    // Data penilaian kedua yang disimpan untuk dipakai tanpa sinyal: buang yang tidak dibuka 60 hari.
    const lim = new Date(Date.now() - 60 * 86400000).toISOString();
    await db.tx('kv', 'readwrite', (s) => {
      const req = s.openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return;
        if (/^(pk[pf]|dbd)\|/.test(String(c.key)) && c.value && c.value.at && c.value.at < lim) c.delete();
        c.continue();
      };
      return null;
    });
    const limit = new Date(Date.now() - KEEP_DAYS * 86400000).toISOString();
    for (const s of await mySesi()) {
      if (s.status !== 'selesai' || !s.closeSynced || s.selesai > limit) continue;
      const ts = await db.byIndex('temuan', 'sesiUid', s.uid);
      if (ts.some(isDirty)) continue;
      for (const t of ts) await db.del('temuan', t.uid);
      await db.del('sesi', s.uid);
    }
  }

  function msg(id, text, cls) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    el.className = 'msg' + (cls ? ' ' + cls : '');
  }

  /* =================================================================== */
  /* Mulai                                                               */
  /* =================================================================== */
  window.addEventListener('online', () => sync());
  if (navigator.connection) navigator.connection.addEventListener('change', () => sync());
  setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });

  (async function start() {
    const saved = sessionStorage.getItem('idToken');
    const lastUser = JSON.parse(localStorage.getItem('lastUser') || 'null');
    if (saved && lastUser) {
      // Buka langsung dengan data di HP (bisa tanpa sinyal), lalu cek ke server.
      st.token = saved; st.user = lastUser; st.master = await db.get('kv', 'master');
      st.epoch = Number((await db.get('kv', 'epoch|' + owner())) || 0);
      if (st.master) { updateWho(); await resumeOrHome(); }
      if (tokenValid(saved)) onToken(saved, true);
      else if (lastUser.role !== 'Tester') initGis().then(() => google.accounts.id.prompt()).catch(() => {});
      if (!st.master) toLogin('');
    } else if (lastUser && lastUser.role !== 'Tester') {
      // Token Google habis (mis. HP direstart): coba login otomatis tanpa klik.
      st.user = lastUser; st.master = await db.get('kv', 'master');
      st.epoch = Number((await db.get('kv', 'epoch|' + owner())) || 0);
      if (st.master) { updateWho(); await resumeOrHome(); initGis().then(() => google.accounts.id.prompt()).catch(() => {}); } else toLogin('');
    } else {
      toLogin('');
    }
  })();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
