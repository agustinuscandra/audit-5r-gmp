/* Audit 5R & GMP — aplikasi lapangan, Tahap 0 (uji teknis) */
(function () {
  'use strict';

  const CFG = window.APP_CONFIG || {};
  const DEMO = !CFG.BACKEND_URL;
  const MAX_SIDE = 1280;          // sisi terpanjang foto setelah dikompres
  const MAX_PIXELS = 950000;      // batas Google Sheets untuk foto di dalam sel: < 1 juta piksel
  const JPEG_QUALITY = 0.75;

  const $ = (id) => document.getElementById(id);
  const state = { token: null, user: null, master: null, photo: null };

  /* ---------------- Mode demo: data contoh tanpa server ---------------- */
  const DEMO_MASTER = {
    areas: [{ nama: 'Gudang Bahan Baku' }, { nama: 'Produksi Line 1' }, { nama: 'Packing' }],
    scopes: [
      { nama: 'Kebersihan lantai', aspek: ['Ringkas', 'Rapi', 'Resik'], nilai: { Minor: 1, Major: 3, Serius: 5, Kritis: 10 } },
      { nama: 'Penyimpanan bahan', aspek: ['Label', 'FIFO', 'Kontaminasi silang'], nilai: { Minor: 1, Major: 3, Serius: 5, Kritis: 10 } },
      { nama: 'Kebersihan personel', aspek: ['APD', 'Cuci tangan', 'Perhiasan'], nilai: { Minor: 1, Major: 3, Serius: 5, Kritis: 10 } }
    ],
    kategori: ['Minor', 'Major', 'Serius', 'Kritis']
  };

  /* ---------------- Komunikasi dengan backend ---------------- */
  async function api(action, data) {
    if (DEMO) return demoApi(action, data);
    let res;
    try {
      res = await fetch(CFG.BACKEND_URL, {
        method: 'POST',
        // text/plain agar browser tidak mengirim preflight CORS ke Apps Script
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, idToken: state.token, data })
      });
    } catch (e) {
      throw new Error('Tidak ada koneksi ke server. Periksa sinyal lalu coba lagi.');
    }
    const out = await res.json().catch(() => ({ ok: false, error: 'Jawaban server tidak terbaca.' }));
    if (!out.ok) {
      if (/login|kedaluwarsa|token/i.test(out.error || '')) showLogin(out.error);
      throw new Error(out.error || 'Gagal.');
    }
    return out;
  }

  async function demoApi(action, data) {
    await new Promise((r) => setTimeout(r, 600));
    if (action === 'whoami') return { ok: true, user: state.user, master: DEMO_MASTER };
    if (action === 'testerLogin') throw new Error('Login tester butuh backend; di mode demo pakai tombol "Masuk mode demo".');
    if (action === 'upload') {
      const s = DEMO_MASTER.scopes.find((x) => x.nama === data.scope);
      return { ok: true, result: { id: 'DEMO-' + Date.now().toString(36).toUpperCase(), nilai: s ? s.nilai[data.kategori] : 0 } };
    }
    if (action === 'report') throw new Error('Laporan .xlsx dibuat oleh Google Sheet, jadi hanya bisa diuji setelah backend terpasang.');
    throw new Error('Aksi tidak dikenal.');
  }

  /* ---------------- Login ---------------- */
  function decodeJwt(token) {
    const p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(p))));
  }

  function tokenValid(token) {
    try { return decodeJwt(token).exp * 1000 > Date.now() + 60000; } catch (e) { return false; }
  }

  function showLogin(msg) {
    state.token = null;
    sessionStorage.removeItem('idToken');
    $('formView').hidden = true;
    $('userBox').hidden = true;
    $('loginView').hidden = false;
    $('testerBanner').hidden = true;
    setMsg('loginMsg', msg || '', msg ? 'err' : '');
    $('testerName').value = localStorage.getItem('testerName') || '';
    if (DEMO) { $('demoLoginBtn').hidden = false; $('testerForm').hidden = true; return; }
    if (!CFG.GOOGLE_CLIENT_ID) { setMsg('loginMsg', 'GOOGLE_CLIENT_ID belum diisi di config.js.', 'err'); return; }
    loadGis().then(() => {
      google.accounts.id.initialize({ client_id: CFG.GOOGLE_CLIENT_ID, callback: (r) => onToken(r.credential), auto_select: true });
      google.accounts.id.renderButton($('gBtn'), { theme: 'filled_blue', size: 'large', text: 'signin_with', locale: 'id', width: 280 });
      google.accounts.id.prompt();
    }).catch(() => setMsg('loginMsg', 'Gagal memuat layanan login Google. Periksa koneksi.', 'err'));
  }

  function loadGis() {
    if (window.google && google.accounts) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function onToken(token) {
    state.token = token;
    sessionStorage.setItem('idToken', token);
    setMsg('loginMsg', 'Memeriksa akun…');
    try {
      const out = await api('whoami');
      state.user = out.user;
      state.master = out.master;
      startForm();
    } catch (e) {
      if (!$('loginView').hidden || !state.user) showLogin(e.message);
    }
  }

  function logout() {
    const wasTester = state.user && state.user.role === 'Tester';
    if (!DEMO && !wasTester && window.google && google.accounts) google.accounts.id.disableAutoSelect();
    state.user = null;
    state.formReady = false;
    resetForm();
    showLogin('');
  }

  /* ---------------- Form temuan ---------------- */
  function startForm() {
    $('loginView').hidden = true;
    $('formView').hidden = false;
    $('userBox').hidden = false;
    $('testerBanner').hidden = state.user.role !== 'Tester';
    $('userName').textContent = state.user.name + (state.user.role === 'Ketua' ? ' (Ketua)' : '');
    if (state.formReady) return;   // login ulang di tengah sesi: isi form dibiarkan
    state.formReady = true;
    fillSelect($('area'), state.master.areas.map((a) => a.nama), 'Pilih area');
    fillSelect($('scope'), state.master.scopes.map((s) => s.nama), 'Pilih scope');
    const last = localStorage.getItem('lastArea');
    if (last && state.master.areas.some((a) => a.nama === last)) $('area').value = last;
    onScopeChange();
  }

  function fillSelect(sel, items, placeholder) {
    sel.innerHTML = '';
    const o0 = new Option(placeholder, '');
    o0.disabled = true; o0.selected = true;
    sel.add(o0);
    items.forEach((t) => sel.add(new Option(t, t)));
  }

  function currentScope() {
    return state.master.scopes.find((s) => s.nama === $('scope').value);
  }

  function onScopeChange() {
    const s = currentScope();
    const aspek = s ? s.aspek : [];
    fillSelect($('aspek'), aspek, aspek.length ? 'Pilih aspek' : '—');
    $('aspek').disabled = !aspek.length;
    renderKategori(s);
  }

  function renderKategori(scope) {
    const box = $('kategori');
    const prev = (box.querySelector('input:checked') || {}).value;
    box.innerHTML = '';
    state.master.kategori.forEach((k) => {
      const lbl = document.createElement('label');
      lbl.className = 'k-' + k;
      const nilai = scope ? scope.nilai[k] : null;
      lbl.innerHTML = '<input type="radio" name="kategori" value="' + k + '"><span>' + k +
        '<small>' + (nilai != null ? nilai + ' poin' : '&nbsp;') + '</small></span>';
      if (k === prev) lbl.querySelector('input').checked = true;
      box.appendChild(lbl);
    });
  }

  /* ---------------- Foto: kompres di HP sebelum dikirim ---------------- */
  async function onPhoto() {
    const file = $('photo').files[0];
    if (!file) return;
    $('photoInfo').textContent = 'Mengompres foto…';
    try {
      state.photo = await compress(file);
      $('photoPreview').src = state.photo.dataUrl;
      $('photoPreview').hidden = false;
      $('photoBox').classList.add('has-img');
      $('photoHint').textContent = 'Ganti foto';
      $('photoInfo').textContent = 'Foto siap: ' + state.photo.width + '×' + state.photo.height + ' px, ' +
        Math.round(state.photo.bytes / 1024) + ' KB (asli ' + Math.round(file.size / 1024) + ' KB)';
    } catch (e) {
      state.photo = null;
      $('photoInfo').textContent = 'Foto tidak bisa dibaca. Coba potret ulang.';
    }
  }

  async function compress(file) {
    let src;
    try {
      src = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch (e) {
      src = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
      });
    }
    const w0 = src.width, h0 = src.height;
    const k = Math.min(1, MAX_SIDE / Math.max(w0, h0), Math.sqrt(MAX_PIXELS / (w0 * h0)));
    const w = Math.round(w0 * k), h = Math.round(h0 * k);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(src, 0, 0, w, h);
    if (src.close) src.close();
    const dataUrl = c.toDataURL('image/jpeg', JPEG_QUALITY);
    return { dataUrl, width: w, height: h, bytes: Math.round((dataUrl.length - 23) * 3 / 4) };
  }

  /* ---------------- Upload ---------------- */
  async function onSubmit(ev) {
    ev.preventDefault();
    const kat = $('kategori').querySelector('input:checked');
    const missing = [];
    if (!$('area').value) missing.push('area');
    if (!state.photo) missing.push('foto');
    if (!$('scope').value) missing.push('scope');
    if (!kat) missing.push('kategori');
    if (missing.length) { setMsg('formMsg', 'Lengkapi dulu: ' + missing.join(', ') + '.', 'err'); return; }
    if (!DEMO && !tokenValid(state.token)) { showLogin('Sesi login habis. Silakan login ulang, data form tetap tersimpan.'); return; }

    const data = {
      clientId: (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random()),
      area: $('area').value,
      scope: $('scope').value,
      aspek: $('aspek').value || '',
      kategori: kat.value,
      uraian: $('uraian').value.trim(),
      photo: state.photo.dataUrl,
      width: state.photo.width,
      height: state.photo.height,
      takenAt: new Date().toISOString()
    };
    localStorage.setItem('lastArea', data.area);

    const item = addHistory(data);
    $('uploadBtn').disabled = true;
    setMsg('formMsg', 'Mengupload…');
    try {
      const out = await sendWithRetry(data);
      setHistory(item, 'ok', out.result.id + ' · ' + out.result.nilai + ' poin');
      setMsg('formMsg', 'Tersimpan (' + out.result.id + '). Siap untuk temuan berikutnya.', 'ok');
      resetForm();
    } catch (e) {
      setHistory(item, 'err', 'Gagal');
      setMsg('formMsg', e.message + ' Data form belum dihapus, tekan Upload lagi.', 'err');
    } finally {
      $('uploadBtn').disabled = false;
    }
  }

  // Coba ulang sekali bila koneksi terputus; server menolak data ganda lewat clientId.
  async function sendWithRetry(data) {
    try { return await api('upload', data); } catch (e) {
      if (!/koneksi/i.test(e.message)) throw e;
      await new Promise((r) => setTimeout(r, 2000));
      return api('upload', data);
    }
  }

  function resetForm() {
    state.photo = null;
    $('photo').value = '';
    $('photoPreview').hidden = true;
    $('photoPreview').removeAttribute('src');
    $('photoBox').classList.remove('has-img');
    $('photoHint').textContent = 'Ketuk untuk memotret';
    $('photoInfo').textContent = '';
    $('uraian').value = '';
    const k = $('kategori').querySelector('input:checked');
    if (k) k.checked = false;
  }

  function addHistory(d) {
    const ul = $('history');
    const empty = ul.querySelector('.empty');
    if (empty) empty.remove();
    const li = document.createElement('li');
    const img = document.createElement('img');
    img.src = d.photo; img.alt = '';
    const txt = document.createElement('div');
    const b = document.createElement('b');
    b.textContent = d.scope + ' · ' + d.kategori;
    txt.append(b, document.createTextNode(d.area));
    const st = document.createElement('span');
    st.className = 'st wait';
    st.textContent = 'Mengirim…';
    li.append(img, txt, st);
    ul.prepend(li);
    return st;
  }

  function setHistory(st, cls, text) {
    st.className = 'st ' + cls;
    st.textContent = text;
  }

  /* ---------------- Laporan uji ---------------- */
  async function onReport() {
    $('reportBtn').disabled = true;
    setMsg('reportMsg', 'Membuat laporan… bisa 20–60 detik.');
    try {
      const out = await api('report');
      const r = out.result;
      const bin = atob(r.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = r.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      setMsg('reportMsg', 'Laporan berisi ' + r.jumlah + ' temuan sudah diunduh.', 'ok');
    } catch (e) {
      setMsg('reportMsg', e.message, 'err');
    } finally {
      $('reportBtn').disabled = false;
    }
  }

  /* ---------------- Login tester (tanpa Gmail) ---------------- */
  async function onTesterLogin(ev) {
    ev.preventDefault();
    const name = $('testerName').value.trim();
    const code = $('testerCode').value.trim();
    if (!name || !code) { setMsg('loginMsg', 'Isi nama dan kode tester.', 'err'); return; }
    $('testerBtn').disabled = true;
    setMsg('loginMsg', 'Memeriksa kode…');
    try {
      state.token = null;
      const out = await api('testerLogin', { name, code });
      localStorage.setItem('testerName', name);
      $('testerCode').value = '';
      await onToken(out.result.token);
    } catch (e) {
      setMsg('loginMsg', e.message, 'err');
    } finally {
      $('testerBtn').disabled = false;
    }
  }

  function setMsg(id, text, cls) {
    const el = $(id);
    el.textContent = text;
    el.className = 'msg' + (cls ? ' ' + cls : '');
  }

  /* ---------------- Mulai ---------------- */
  $('scope').addEventListener('change', onScopeChange);
  $('photo').addEventListener('change', onPhoto);
  $('temuanForm').addEventListener('submit', onSubmit);
  $('reportBtn').addEventListener('click', onReport);
  $('logoutBtn').addEventListener('click', logout);
  $('testerForm').addEventListener('submit', onTesterLogin);
  $('demoLoginBtn').addEventListener('click', () => {
    state.user = { email: 'demo@contoh', name: 'Auditor Demo', role: 'Ketua' };
    onToken('demo');
  });

  if (DEMO) $('demoBanner').hidden = false;
  const saved = sessionStorage.getItem('idToken');
  if (!DEMO && saved && tokenValid(saved)) onToken(saved); else showLogin('');

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
