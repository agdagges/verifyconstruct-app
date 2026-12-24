// VerifyConstruct: the Documents tab (12/24/26). User: "what if this could be the section where you import project documents", "Allow me to import
// documents stored from cloud services like onedrive or locally", "Every document i file should be organized in its respective location".
// It took the place of More. One row per group; a group opens alone on the screen with its imported documents first and the stored ones under them.
// An imported document is kept on this phone at once (it opens with no signal) and is then sent to the service into its group's own folder,
// imports/<group>/<id>/<file name> (services/stage_match, /imports). tools/docs/file_imports.py on the Mac copies it into the group's folder of the
// project folder. Until the service has /imports the row says "On this phone".
// "Files" opens the phone's own file browser, which also lists the cloud services whose apps are on the phone (OneDrive, iCloud, Google Drive, Dropbox).
// Shares index.html's globals: $, esc, mdy, TODAY, APPCODE, MATCH_URL, rfiLog, and VF (field.js).
const VDOC = (() => {
  // The groups, in the order shown. The same keys are in services/stage_match/stage_match.js (IMPORT_GROUPS) and tools/docs/file_imports.py (FOLDERS).
  const G = [{k: 'plans', n: 'Project plans', s: 'Layouts, drainage, details'}, {k: 'sp', n: 'Special provisions', s: 'Delta 5'}, {k: 'stdplans', n: 'Standard plans', s: '2022 Caltrans'},
    {k: 'stdspecs', n: 'Standard specifications', s: '2022 Caltrans'}, {k: 'bid', n: 'Bid item list', s: '0820000075'}, {k: 'rfi', n: 'RFIs and CCOs', s: 'RFI log, answers, change orders'}];
  const GK = Object.fromEntries(G.map(g => [g.k, g])), MAX = 95 * 1048576;
  const base = () => MATCH_URL.replace(/\/+$/, ''), enc = k => k.split('/').map(encodeURIComponent).join('/');
  const sz = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const ext = n => (/\.([a-z0-9]{1,5})$/i.exec(n) || [, ''])[1].toLowerCase();

  // ---- what is on this phone: the list (kv 'list') and each file (store 'f', by id). Kept for good: nothing here is ever cleared by the app. ----
  let dbp = null; const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('vc-docs', 1); r.onupgradeneeded = () => { r.result.createObjectStore('f'); r.result.createObjectStore('kv'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (st, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(st, mode), q = fn(t.objectStore(st)); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error || new Error('Storage refused.')); }); };
  let L = [], REM = [], REMAT = 0, loading = null; const UP = {};      // L: {id, name, size, type, g, at, st: 'phone' | 'stored', key, big, gone}; REM: stored imports this phone does not hold; UP[id]: percent sent
  const load = () => loading || (loading = tx('kv', 'readonly', s => s.get('list')).then(l => { L = Array.isArray(l) ? l : []; }).catch(() => {}));
  const keep = () => tx('kv', 'readwrite', s => s.put(L, 'list')).catch(() => {});
  const blobOf = id => tx('f', 'readonly', s => s.get(id)).catch(() => null);
  const shown = k => [...L.filter(m => m.g === k && !m.gone), ...REM.filter(m => m.g === k && !L.some(x => x.id === m.id))].sort((a, b) => b.at - a.at);

  // ---- the service ----
  let SVC = null, SVCAT = 0;      // null: not asked yet; false: the service has no /imports yet; else its answer {max}
  async function svc() {
    if (!VF.on() || navigator.onLine === false) return false; if (SVC !== null && Date.now() - SVCAT < 600000) return SVC;
    try { const r = await fetch(base() + '/imports', {headers: {'X-VC-Code': APPCODE}}), j = await r.json().catch(() => ({})); SVC = r.ok && j.imports ? j : false; SVCAT = Date.now(); } catch (e) { return false; }
    return SVC;
  }
  const api = async path => { const r = await fetch(base() + path, {headers: {'X-VC-Code': APPCODE}}); if (!r.ok) { const e = new Error(`The service answered ${r.status}.`); e.status = r.status; throw e; } return r; };
  async function remote() {      // imports stored by another phone or a chat
    if (!VF.on() || Date.now() - REMAT < 60000 || !(await svc())) return; REMAT = Date.now();
    try { const j = await (await api('/docs/imports/')).json(); REM = j.objects.map(o => { const p = o.key.split('/'); return p.length === 4 && GK[p[1]] ? {id: p[2], g: p[1], name: p[3], size: o.size, at: Date.parse(o.uploaded) || 0, st: 'stored', key: o.key} : null; }).filter(Boolean); again(); } catch (e) {}
  }
  const send = (m, blob) => new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('PUT', `${base()}/imports/${enc(`${m.g}/${m.id}/${m.name}`)}`); x.setRequestHeader('X-VC-Code', APPCODE); x.setRequestHeader('Content-Type', blob.type || 'application/octet-stream');
    x.upload.onprogress = e => { if (e.lengthComputable) { const n = Math.min(99, Math.round(e.loaded / e.total * 100)); if (n !== UP[m.id]) { UP[m.id] = n; again(); } } };
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) {} if (x.status >= 200 && x.status < 300 && j.key) return res(j); const e = new Error(j.error || `The service answered ${x.status}.`); e.status = x.status; rej(e); };
    x.onerror = x.ontimeout = () => rej(new Error('No signal.')); UP[m.id] = 0; again(); x.send(blob); });
  let busy = false;
  async function pump() {      // send what is only on this phone, oldest first; take off what was removed
    await load(); if (busy) return; const s = await svc(); if (!s) return; busy = true;
    try {
      for (const m of L.filter(x => x.gone)) { try { const r = await fetch(`${base()}/imports/${enc(m.key.slice(8))}`, {method: 'DELETE', headers: {'X-VC-Code': APPCODE}}); if (r.ok) { L = L.filter(x => x !== m); keep(); } } catch (e) { break; } }
      for (const m of L.filter(x => x.st === 'phone' && !x.big && !x.gone).reverse()) {
        if (m.size > (s.max || MAX)) { m.big = 1; keep(); again(); continue; }
        const b = await blobOf(m.id); if (!b) continue; let stop = false;
        try { const j = await send(m, b); m.st = 'stored'; m.key = j.key; delete m.err; } catch (e) { m.err = e.message; if (e.status === 413) m.big = 1; stop = !e.status || e.status === 429 || e.status === 401; }
        delete UP[m.id]; keep(); again(); if (stop) break;
      }
    } finally { busy = false; }
  }

  // ---- which group a document goes in: from its name, then from the first pages of a PDF. '' when neither says: the inspector chooses. ----
  function guess(name, text) {
    const s = (' ' + name.replace(/\.[a-z0-9]{1,5}$/i, '') + ' ' + (text || '')).toLowerCase().replace(/[_.]+/g, ' ');
    if (/\brfi\b|request for information|\bcco\b|change order/.test(s)) return 'rfi';
    if (/bid item|item quantity list|construction item quantity/.test(s)) return 'bid';
    if (/special[\s-]*prov|notice to bidders|\bntb\b|\bdelta \d/.test(s)) return 'sp';
    if (/(standard|std)[\s-]*plan|\brsp\b|revised standard plan/.test(s)) return 'stdplans';
    if (/(standard|std)[\s-]*spec|\brss\b|revised standard spec/.test(s)) return 'stdspecs';
    if (/plan|sheet|layout|drainage|cross\s*section|typical section|construction detail|addend|as\s*-?\s*built|profile|\b[a-z]{1,3}-\d{1,3}[a-z]?\b/.test(s)) return 'plans';
    return '';
  }
  async function peek(f) {      // the words on the first two pages of a PDF
    if (ext(f.name) !== 'pdf' || f.size > 60 * 1048576) return '';
    try { const P = await VF.pdfjs(), doc = await P.getDocument({data: await f.arrayBuffer(), isEvalSupported: false}).promise; let t = '';
      for (let i = 1; i <= Math.min(2, doc.numPages); i++) t += ' ' + (await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' ').slice(0, 4000);
      return guess('', t); } catch (e) { return ''; }
  }

  // ---- rows: the Activities row (two lines; a check when the group has documents) ----
  const GO = '<span class="ago" aria-hidden="true">›</span>', OK = '<span class="ack" role="img" aria-label="Has documents">✓</span>';
  const row = (attr, w, f, end, more) => `<div class="act"><button type="button" class="acth" ${attr}><span class="m"><span class="w">${esc(w)}</span>${f ? `<span class="f">${esc(f)}</span>` : ''}${more || ''}</span>${end || GO}</button></div>`;
  const say = m => UP[m.id] != null ? `Uploading ${UP[m.id]}%` : m.st === 'stored' ? '' : m.big ? 'On this phone only: over 95 MB' : 'On this phone';
  const docRow = m => `<div class="swx" data-sw="doc:${m.id}">${row(`data-im="${m.id}"`, m.name, [mdy(new Date(m.at)), sz(m.size), say(m)].filter(Boolean).join(' · '), GO, UP[m.id] != null ? `<span class="dgp"><i style="width:${UP[m.id]}%"></i></span>` : '')}<button type="button" class="swr" data-imrm="${m.id}">Remove</button></div>`;

  // ---- the tab ----
  async function draw() {
    await load(); const t = $('t-docs'); if (!t) return; t.classList.toggle('q', !!$('shq').value.trim());
    $('dglist').innerHTML = `<div class="acts">${G.map(g => { const mine = shown(g.k), up = mine.find(m => UP[m.id] != null); return row(`data-dg="${g.k}"`, g.n, up ? `Uploading ${UP[up.id]}%` : g.s, VF.on() || mine.length ? OK : GO); }).join('')}</div>`;
    pump(); remote();
  }
  function again() { if (document.body.dataset.tab === 'docs' && $('page').hidden) draw0(); if (CUR && !$('page').hidden && $('dgim')) $('dgim').innerHTML = imRows(); }
  let dq = 0; const draw0 = () => { cancelAnimationFrame(dq); dq = requestAnimationFrame(() => { const t = $('dglist'); if (!t) return; for (const g of G) { const b = t.querySelector(`[data-dg="${g.k}"] .f`), up = shown(g.k).find(m => UP[m.id] != null); if (b) b.textContent = up ? `Uploading ${UP[up.id]}%` : g.s; } }); };

  // ---- a group, alone on the screen: its imported documents, then what storage holds for it ----
  let CUR = null, ROWS = [], FILED = new Set();      // ROWS: {w, f, open} of the stored documents of the open page; FILED: their names (an import the Mac has filed and copied back shows once, as the stored document)
  const imRows = () => { const l = shown(CUR.k).filter(m => !(m.st === 'stored' && FILED.has(m.name))); return CUR.sub || !l.length ? '' : `<div class="acts">${l.map(docRow).join('')}</div>`; };
  const list = async pre => (await (await api('/docs/' + pre)).json()).objects.filter(o => !o.key.endsWith('/'));
  const stored = o => { const name = o.key.split('/').pop(); return {w: name, f: sz(o.size), open: () => openStored({key: o.key, size: o.size, name})}; };
  async function group(k, sub) {
    await load(); CUR = {k, sub: sub || '', q: ''}; ROWS = []; FILED = new Set();
    VF.page(sub || GK[k].n, `<div id="dgim">${imRows()}</div><div id="dgst"><p class="hint"><span class="spin" aria-hidden="true"></span>Opening…</p></div>`, sub ? () => setTimeout(() => group(k), 0) : () => { CUR = null; if (document.body.dataset.tab === 'docs') draw(); });
    $('pbody').onclick = click; $('pbody').oninput = e => { if (e.target.id === 'dgq' && CUR) { CUR.q = e.target.value; rows(); } };
    const mine = CUR; let msg = '';
    if (VF.on()) try {
      if (k === 'rfi') ROWS = [{w: 'RFI log', f: 'Open, sent, answered', open: () => rfiLog()}, ...(await list('rfi/')).map(stored)];
      else if (k === 'bid') ROWS = (await list('specs/')).filter(o => /quantity|bid/i.test(o.key)).map(stored);
      else { const S = await VF.sheets(), doc = d => () => VF.openDoc(d);
        if (k === 'plans' && !sub) { const by = new Map(); for (const d of S.plans) { const n = d.grp || 'Other sheets'; by.has(n) || by.set(n, []); by.get(n).push(d); }
          ROWS = [...by].map(([n, l]) => { const c = l.map(d => d.code).filter(Boolean); return {w: n, f: c.length > 1 ? `${c[0]} to ${c[c.length - 1]}` : c[0] || `Sheet ${l[0].no}`, open: () => group('plans', n)}; }); }
        else if (k === 'plans') ROWS = S.plans.filter(d => (d.grp || 'Other sheets') === sub).map(d => ({w: d.code || 'Sheet ' + d.no, f: `Sheet ${d.no}${d.rev ? ' · ' + d.rev : ''}${d.warn ? ' · ' + d.warn : ''}`, open: doc(d)}));
        else if (k === 'stdplans') ROWS = S.D.filter(d => d.t === 'std').map(d => ({w: d.code, f: `${d.name} · ${d.no}${d.warn ? ' · ' + d.warn : ''}`, open: doc(d)}));
        else ROWS = S.D.filter(d => d.t === 'spec' && d.book === (k === 'sp' ? 'sp' : 'ss')).map(d => ({w: `${d.code} ${d.name}`.trim(), f: d.no, open: doc(d)}));
      }
    } catch (e) { msg = navigator.onLine === false || !e.status ? 'No signal. The stored documents of this group show when there is signal.' : e.message; }
    if (CUR !== mine || $('page').hidden || !$('dgst')) return;
    if (k === 'rfi' || k === 'bid') { FILED = new Set(ROWS.map(r => r.w)); $('dgim').innerHTML = imRows(); }
    $('dgst').innerHTML = (ROWS.length > 40 ? `<label class="sr" for="dgq">Search this group</label><input class="txt" style="flex:none;width:100%" id="dgq" type="search" placeholder="Number or title" autocomplete="off" autocapitalize="off">` : '') + `<div id="dgrows"></div>` + (msg ? `<p class="hint">${esc(msg)}</p>` : '');
    rows();
  }
  function rows() {
    const q = (CUR.q || '').trim().toLowerCase(), hit = ROWS.map((r, i) => [r, i]).filter(([r]) => !q || (r.w + ' ' + r.f).toLowerCase().includes(q)), b = $('dgrows'); if (!b) return;
    b.innerHTML = (hit.length ? `<div class="acts">${hit.slice(0, 80).map(([r, i]) => row(`data-row="${i}"`, r.w, r.f)).join('')}</div>` : '') + (hit.length > 80 ? `<p class="hint">${hit.length - 80} more. Type a number or part of the title.</p>` : !hit.length && q ? '<p class="hint">Nothing matches.</p>' : '');
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.imrm) return drop(d.imrm); if (d.im) return openIm(d.im); if (d.row && ROWS[+d.row]) return ROWS[+d.row].open();
  }

  // ---- open a document ----
  async function show(name, blob, back) {      // anything that is not a PDF
    const x = ext(name);
    if (/^(jpe?g|png|webp|gif|heic)$/.test(x) || /^image\//.test(blob.type)) return VF.page(name, `<img src="${URL.createObjectURL(blob)}" alt="${esc(name)}" style="width:100%;border-radius:8px">`, back);
    if (/^(txt|md|csv)$/.test(x)) return VF.page(name, `<pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.5;margin:0">${esc(await blob.text())}</pre>`, back);
    const f = new File([blob], name, {type: blob.type || 'application/octet-stream'});
    try { if (navigator.canShare && navigator.canShare({files: [f]})) return void await navigator.share({files: [f]}); } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const back = () => { const c = CUR; return c ? () => setTimeout(() => group(c.k, c.sub), 0) : null; };
  async function openStored(o) {
    if (ext(o.name) === 'pdf') return VF.openDoc({t: 'doc', code: o.name, no: sz(o.size), key: o.key, v: String(o.size)});
    try { await show(o.name, await (await api('/docs/' + enc(o.key))).blob(), back()); } catch (e) { alertLine(navigator.onLine === false || !e.status ? 'No signal. This document opens when there is signal.' : e.message); }
  }
  async function openIm(id) {
    const m = L.find(x => x.id === id) || REM.find(x => x.id === id); if (!m) return; const b = await blobOf(id);
    if (!b) return m.key ? openStored(m) : alertLine('This document is no longer on this phone.');
    if (ext(m.name) === 'pdf') return VF.openDoc({t: 'doc', code: m.name, no: sz(m.size), key: 'phone/' + m.id, v: '1', blob: async () => b});
    show(m.name, b, back());
  }
  function alertLine(t) { const s = $('dgst'); if (!s) return; let p = $('dgmsg'); if (!p) { p = document.createElement('p'); p.id = 'dgmsg'; p.className = 'hint'; p.setAttribute('role', 'status'); s.prepend(p); } p.textContent = t; }

  // ---- remove (swipe, then Remove): off this phone at once; a stored copy is taken off the list by the service, which keeps it under versions/ ----
  function drop(id) {
    const m = L.find(x => x.id === id), r = REM.find(x => x.id === id); if (!m && !r) return;
    if (m && m.st !== 'stored') L = L.filter(x => x !== m); else if (m) m.gone = 1; else L.push({...r, gone: 1});
    REM = REM.filter(x => x.id !== id); tx('f', 'readwrite', s => s.delete(id)).catch(() => {}); keep(); again(); pump();
  }

  // ---- import: Files (the phone's file browser, with the cloud services on the phone) or Scan (the camera) ----
  let PICK = [];
  const clean = n => (n || 'Document').replace(/[\/\\\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150) || 'Document';
  function imDraw() {
    $('imlist').innerHTML = PICK.map((p, i) => `<div class="imf"><div class="n"><b>${esc(p.name)}<small>${sz(p.f.size)}</small></b><button type="button" data-imx="${i}" aria-label="Take ${esc(p.name)} off">×</button></div><label>Goes in<select data-img="${i}" aria-label="Goes in, ${esc(p.name)}"><option value="">Choose</option>${G.map(g => `<option value="${g.k}"${g.k === p.g ? ' selected' : ''}>${g.n}</option>`).join('')}</select></label></div>`).join('');
    $('imgo').hidden = !PICK.length; $('imgo').textContent = PICK.length > 1 ? `Import ${PICK.length} documents` : 'Import';
  }
  function imOpen() { PICK = []; $('imerr').textContent = ''; imDraw(); $('imsheet').hidden = false; }
  function imClose() { $('imsheet').hidden = true; PICK = []; $('imfile').value = $('imscan').value = ''; imDraw(); }
  async function imAdd(files, scan) {
    $('imerr').textContent = ''; const now = new Date(), hm = now.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}).replace(/:/g, '.').replace(/\s+/g, ' ');
    const add = [...files].map((f, i) => ({f, name: scan ? `Scan ${TODAY.replace(/\//g, '-')} ${hm}${i ? ' ' + (i + 1) : ''}.${ext(f.name) || 'jpg'}` : clean(f.name)})); for (const p of add) p.g = scan ? '' : guess(p.name);
    PICK.push(...add); imDraw();
    for (const p of add) if (!p.g && !scan) { const g = await peek(p.f); if (g && PICK.includes(p) && !p.g) { p.g = g; imDraw(); } }
  }
  async function imGo() {
    const i = PICK.findIndex(p => !p.g); if (i >= 0) { $('imerr').textContent = PICK.length > 1 ? 'Choose where each document goes.' : 'Choose where it goes.'; const s = $('imlist').querySelector(`[data-img="${i}"]`); if (s) s.focus(); return; }
    await load(); const done = []; $('imgo').disabled = true;
    try { for (const p of PICK) { const id = [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
      await tx('f', 'readwrite', s => s.put(p.f, id)); const m = {id, name: p.name, size: p.f.size, type: p.f.type || '', g: p.g, at: Date.now(), st: 'phone'}; L.unshift(m); done.push(m); } }
    catch (e) { $('imerr').textContent = done.length ? `${done.length} of ${PICK.length} imported. This phone has no room for the rest.` : 'This phone has no room for this document.'; }
    $('imgo').disabled = false; await keep(); if (!done.length) return; if (done.length < PICK.length) { PICK = PICK.slice(done.length); imDraw(); } else imClose();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    await group(done[0].g); pump();
  }

  function init() {
    if (!$('t-docs')) return;
    $('dimp').addEventListener('click', imOpen); $('imx').addEventListener('click', imClose); $('imgo').addEventListener('click', imGo);
    $('imsheet').addEventListener('click', e => { if (e.target === $('imsheet')) imClose(); });
    $('imfile').addEventListener('change', e => { imAdd(e.target.files, false); }); $('imscan').addEventListener('change', e => { imAdd(e.target.files, true); });
    $('imlist').addEventListener('click', e => { const b = e.target.closest('[data-imx]'); if (b) { PICK.splice(+b.dataset.imx, 1); imDraw(); } });
    $('imlist').addEventListener('change', e => { const s = e.target.closest('[data-img]'); if (s && PICK[+s.dataset.img]) { PICK[+s.dataset.img].g = s.value; $('imerr').textContent = ''; } });
    $('dglist').addEventListener('click', e => { const b = e.target.closest('[data-dg]'); if (b) group(b.dataset.dg); });
    $('shq').addEventListener('input', () => { $('t-docs').classList.toggle('q', !!$('shq').value.trim()); });      // the search itself is field.js's sheet search (VF.wire): typing shows its results in place of the groups
    $('gear').addEventListener('click', () => { $('setsheet').hidden = false; }); $('setx').addEventListener('click', () => { $('setsheet').hidden = true; });
    $('setsheet').addEventListener('click', e => { if (e.target === $('setsheet')) $('setsheet').hidden = true; });
    addEventListener('online', () => pump());
    setInterval(() => { if (!document.hidden && L.some(m => (m.st === 'phone' && !m.big) || m.gone)) pump(); }, 60000);
    if (document.body.dataset.tab === 'docs') draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
  return {draw, group, guess, open: imOpen, state: () => ({L, REM, SVC})};
})();
