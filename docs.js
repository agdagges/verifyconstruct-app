// VerifyConstruct: the Documents tab (12/24/26). User: "what if this could be the section where you import project documents", "Allow me to import
// documents stored from cloud services like onedrive or locally", "Every document i file should be organized in its respective location".
// It took the place of More. One row per group; a group opens alone on the screen with its imported documents first and the stored ones under them.
// An imported document is kept on this phone at once (it opens with no signal) and is then sent to the service into its group's own folder,
// imports/<group>/<id>/<file name> (services/stage_match, /imports). tools/docs/file_imports.py on the Mac copies it into the group's folder of the
// project folder. Until the service has /imports the row says "On this phone".
// "Files" opens the phone's own file browser, which also lists the cloud services whose apps are on the phone (OneDrive, iCloud, Google Drive, Dropbox).
// 12/26/26 (user, on the drawn proposal: "Proceed with this design implementation"): the tab is one line per group under two headings, Progress under them, and
// "+ Import documents" is the bar pinned over the tabs like the Add bar of Daily Diary. The Import sheet is laid out like "Add to the diary": a row of the six sections
// (where the document goes), then Files and Scan with camera. The section row took the place of "Goes in" on every picked document.
// 12/26/26, a section opened (user: "Proceed with this design implementation and make sure each import replaces the existing sheets themselves"): every section has the
// same layout: a search box, then its own documents on one line each; the long books open one level at a time (the plan set by plan section, the two
// specification books by section, the Standard Plans by letter series with "Revised on this contract" first); an imported document is one more row of the list,
// under no heading. An imported plan PDF is read page by page (`scan`): every page that is a sheet of the plan set takes that sheet's place wherever the app opens
// it (`rep`, used by field.js's viewer); the earlier sheet stays in storage and can be opened from the viewer.
// 12/29/26 (user: "When I import an RFI document it will supersede any governing project requirement or plan"; "i don't want to manually fill out any information when I
// import this RFI document"): a PDF imported into RFIs and CCOs is read the same way, and more: its sheets take the plan sheets' place, ringed where its number is printed,
// the open RFI question it settles is answered, and one request has the affected diagrams made again. Nothing is typed (the block "An RFI document supersedes ..." below).
// Shares index.html's globals: $, esc, mdy, TODAY, APPCODE, MATCH_URL, ITEMS, openItem, rfiLog, rfiQs, rfiRead, rfiSave, rfiWhere, rfiAnswer, and VF (field.js).
const VDOC = (() => {
  // The groups, in the order shown. The same keys are in services/stage_match/stage_match.js (IMPORT_GROUPS) and tools/docs/file_imports.py (FOLDERS).
  const G = [{k: 'plans', n: 'Project plans', s: 'Layouts, drainage, details'}, {k: 'sp', n: 'Special provisions', s: 'Changes to the specifications'}, {k: 'stdplans', n: 'Standard plans', s: 'Standard Plans'},
    {k: 'stdspecs', n: 'Standard specifications', s: 'Standard Specifications'}, {k: 'bid', n: 'Bid item list', s: 'Items and quantities'}, {k: 'rfi', n: 'RFIs and CCOs', s: 'RFI log, answers, change orders'}];
  // The project's own names for these lines come with the app's data (today.json proj, from projects/<id>/project.json and its standards pack), never from this public script (12/25/26).
  const PJ = () => (typeof PROJ !== 'undefined' && PROJ && PROJ.rows ? PROJ : null);
  const sub = g => { const p = PJ(); if (!p) return g.s; const sp = /\(([^)]+)\)/.exec((p.documents || {}).sp || ''); return g.k === 'sp' && sp ? sp[1] : (g.k === 'stdplans' || g.k === 'stdspecs') && p.standards_name ? p.standards_name : g.k === 'bid' && p.contract ? p.contract : g.s; };
  const GK = Object.fromEntries(G.map(g => [g.k, g])), MAX = 95 * 1048576;
  const base = () => MATCH_URL.replace(/\/+$/, ''), enc = k => k.split('/').map(encodeURIComponent).join('/');
  const sz = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const ext = n => (/\.([a-z0-9]{1,5})$/i.exec(n) || [, ''])[1].toLowerCase();

  // ---- what is on this phone: the list (kv 'list') and each file (store 'f', by id). Kept for good: nothing here is ever cleared by the app. ----
  let dbp = null; const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('vc-docs', 1); r.onupgradeneeded = () => { r.result.createObjectStore('f'); r.result.createObjectStore('kv'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (st, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(st, mode), q = fn(t.objectStore(st)); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error || new Error('Storage refused.')); }); };
  let L = [], REM = [], REMAT = 0, loading = null, MAPS = {}, RIX = null; const UP = {}, SC = {};      // MAPS[id]: {s: [[sheet number, page], ...], n: pages} of an imported plan PDF (kv 'maps'); SC[id]: 'Reading sheets 3 of 12'; RIX: sheet number -> its newest replacement
        // L: {id, name, size, type, g, at, st: 'phone' | 'stored', key, big, gone}; REM: stored imports this phone does not hold; UP[id]: percent sent
  const load = () => loading || (loading = Promise.all([tx('kv', 'readonly', s => s.get('list')).then(l => { L = Array.isArray(l) ? l : []; }), tx('kv', 'readonly', s => s.get('maps')).then(m => { MAPS = m && typeof m === 'object' ? m : {}; })]).catch(() => {}));
  const keep = () => { RIX = null; return tx('kv', 'readwrite', s => s.put(L, 'list')).catch(() => {}); }, keepMaps = () => { RIX = null; return tx('kv', 'readwrite', s => s.put(MAPS, 'maps')).catch(() => {}); };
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
    if (!VF.on() || Date.now() - REMAT < 60000 || !(await svc())) return; REMAT = Date.now(); plRead();
    await load(); const had = L.filter(m => m.st === 'stored' && m.key && !m.gone && !m.rd);
    try { const j = await (await api('/docs/imports/')).json(); RIX = null;
      if (!j.cursor) for (const m of had.filter(x => !j.objects.some(o => o.key === x.key))) {      // taken off on another device (12/29/26): it leaves this one too, once the service itself says that the file is not there; an RFI follows its record (rdShared)
        const r = await fetch(base() + '/docs/' + enc(m.key), {method: 'HEAD', headers: {'X-VC-Code': APPCODE}}); if (r.status !== 404) continue;
        L = L.filter(x => x !== m); await tx('f', 'readwrite', s => s.delete(m.id)).catch(() => {}); if (MAPS[m.id]) { delete MAPS[m.id]; await keepMaps(); } await keep(); }
      REM = j.objects.map(o => { const p = o.key.split('/'); return p.length === 4 && GK[p[1]] ? {id: p[2], g: p[1], name: p[3], size: o.size, at: Date.parse(o.uploaded) || 0, st: 'stored', key: o.key} : null; }).filter(Boolean); again(); await rdSync().catch(() => {}); scanAll(); } catch (e) {}
  }
  // What Project setup decided about every imported sheet (12/30/26): plans/changes.json, written by the program (tools/setup/setup.py) as soon as a run is done and read here before any
  // publish. PC.imports[id].sheets[number] = {st: replaced | same | older | unclear, why}; PC.changes = the lines that differ on a replaced sheet, was and now. Kept for no signal.
  // Until a sheet is decided the governing one stays: an older sheet never opens in its place (his go-ahead on "Check the revision before replacing a sheet").
  let PC = null; try { PC = JSON.parse(localStorage.getItem('vc-plchg') || 'null'); } catch (e) {}
  async function plRead() {
    try { const r = await fetch(base() + '/docs/' + 'plans/changes.json', {headers: {'X-VC-Code': APPCODE}, cache: 'no-store'}); if (!r.ok) return; plTake(await r.json()); } catch (e) {}
  }
  function plTake(j) {
    if (!j || j.format !== 'vc-plan-changes/1' || JSON.stringify(j) === JSON.stringify(PC)) return; PC = j; RIX = null; try { localStorage.setItem('vc-plchg', JSON.stringify(j)); } catch (e) {} again(); if (document.body.dataset.tab === 'docs' && $('page').hidden) draw();
  }
  const plOf = id => (PC && PC.imports && PC.imports[id]) || null, plSt = (id, no) => ((plOf(id) || {sheets: {}}).sheets[no] || {}).st || '', plN = (id, ...s) => Object.values((plOf(id) || {sheets: {}}).sheets).filter(x => s.includes(x.st)).length;
  function plChanged(key) {      // {codes, d} when a governing sheet this diagram cites was replaced after the diagram was made, else null
    const it = PC && (PC.changes || []).length && (typeof ITEMS !== 'undefined' ? ITEMS : []).find(i => i.key === key); if (!it) return null; const made = it.at || (typeof BUNDLE !== 'undefined' && BUNDLE && BUNDLE.at) || 0;
    if (it.plans && it.plans === PC.version) return null;      // made from the plans as they are now
    const c = PC.changes.filter(x => x.at > made && x.code && !(x.same || []).includes(key) && affected({sheets: [x.code]}, [it]).length);      // same: the builder's program proved that nothing this item takes from the sheet changed (tools/batch/after_import.py, 12/30/26) return c.length ? {codes: [...new Set(c.map(x => x.code))], d: mdy(new Date(Math.max(...c.map(x => x.at))))} : null;
  }
  const send = (m, blob) => new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('PUT', `${base()}/imports/${enc(`${m.g}/${m.id}/${m.name}`)}`); x.setRequestHeader('X-VC-Code', APPCODE); x.setRequestHeader('Content-Type', blob.type || 'application/octet-stream');
    x.upload.onprogress = e => { if (e.lengthComputable) { const n = Math.min(99, Math.round(e.loaded / e.total * 100)); if (n !== UP[m.id]) { UP[m.id] = n; again(); } } };
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) {} if (x.status >= 200 && x.status < 300 && j.key) return res(j); const e = new Error(j.error || `The service answered ${x.status}.`); e.status = x.status; rej(e); };
    x.onerror = x.ontimeout = () => rej(new Error('No signal.')); UP[m.id] = 0; again(); x.send(blob); });
  let busy = false;
  async function pump() {      // send what is only on this phone, oldest first; take off what was removed
    await load(); if (busy) return; const s = await svc(); if (!s) return; busy = true;
    try {
      for (const m of L.filter(x => x.gone)) { try { const r = await fetch(`${base()}/imports/${enc(m.key.slice(8))}`, {method: 'DELETE', headers: {'X-VC-Code': APPCODE}}); if (r.ok) { L = L.filter(x => x !== m); if (m.g === 'plans') REMV++; keep(); } } catch (e) { break; } }
      for (const m of L.filter(x => x.st === 'phone' && !x.big && !x.gone).reverse()) {
        if (m.size > (s.max || MAX)) { m.big = 1; keep(); again(); continue; }
        const b = await blobOf(m.id); if (!b) continue; let stop = false;
        try { const j = await send(m, b); m.st = 'stored'; m.key = j.key; delete m.err; } catch (e) { m.err = e.message; if (e.status === 413) m.big = 1; stop = !e.status || e.status === 429 || e.status === 401; }
        delete UP[m.id]; keep(); again(); if (stop) break;
      }
      setupSend(s);
    } finally { busy = false; }
  }
  // One request per import (12/30/26, on the design "Project setup as a program"): sent when the last file of the import is in storage, because the setup reads it there. The program
  // does the seven steps, and asks for the diagrams itself afterwards when Prepare diagrams was on: the two never run at once, and nothing is read twice.
    function setupSend(s) {
    const mine = L.filter(m => m.ask && !m.gone), left = mine.filter(m => m.st === 'phone' && !m.big && m.size <= (s.max || MAX)); if (left.length) return;
    const ok = mine.filter(m => m.st === 'stored'), out = REMV; if (!ok.length && !out) return; const g = ok[0] ? ok[0].g : 'plans', prep = ok.some(m => m.ask === 2), n = ok.length;
    for (const m of mine) delete m.ask; REMV = 0; keep(); setupAsk(g, n, prep);
  }
  let REMV = 0;      // plan documents taken off since the last request: what they replaced comes back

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
  async function words(f) {      // the words on the first two pages of a PDF ('' for anything else): what the document names (cites)
    if (ext(f.name) !== 'pdf' || f.size > 60 * 1048576) return '';
    try { const P = await VF.pdfjs(), doc = await P.getDocument({data: await f.arrayBuffer(), isEvalSupported: false}).promise; let t = '';
      for (let i = 1; i <= Math.min(2, doc.numPages); i++) t += ' ' + (await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' ').slice(0, 4000);
      return t; } catch (e) { return ''; }
  }
  // ---- rows: the Activities row (two lines; a check when the group has documents) ----
  const GO = '<span class="ago" aria-hidden="true">›</span>', OK = '<span class="ack" role="img" aria-label="Has documents">✓</span>';
  const row = (attr, w, f, end, more) => `<div class="act"><button type="button" class="acth" ${attr}><span class="m"><span class="w">${esc(w)}</span>${f ? `<span class="f">${esc(f)}</span>` : ''}${more || ''}</span>${end || GO}</button></div>`;
  // one line: the name, then on the right what the app knows (a count, the name of the book) and, in the accent color, what waits; `more` is a bar under the line
  const line = (attr, w, r, wait, more) => `<div class="act"><button type="button" class="acth" ${attr}><span class="m"><span class="dl"><span class="w">${esc(w)}</span><span class="r">${esc(r || '')}${r && wait ? ' · ' : ''}${wait ? `<b>${esc(wait)}</b>` : ''}</span></span>${more || ''}</span>${GO}</button></div>`;
  const say = m => UP[m.id] != null ? `Uploading ${UP[m.id]}%` : m.st === 'stored' ? '' : m.big ? 'On this phone only: over 95 MB' : 'On this phone';
  const plSay = m => { const r = plN(m.id, 'replaced'), h = plN(m.id, 'older', 'unclear'), s = plN(m.id, 'same'), a = plN(m.id, 'added'), w = suNew().filter(q => q.id === m.id).length; return plOf(m.id) ? [r ? `Replaced ${plural(r, 'sheet')}` : '', h ? `${h} not applied` : '', a ? `${plural(a, 'sheet')} added` : '', w ? `${plural(w, 'page')} not in your plan set` : '', !r && !h && !a && !w ? (s ? 'Same as the governing sheets' : 'No sheet of the plan set found in it') : ''].filter(Boolean).join(' · ') : ''; };
  const repSay = m => SC[m.id] || (m.g === 'plans' && plSay(m)) || (MAPS[m.id] ? (MAPS[m.id].s.length ? (m.g === 'rfi' ? 'Replaces ' : 'Checking the revision of ') + plural(MAPS[m.id].s.length, 'sheet') + (MAPS[m.id].n > MAPS[m.id].s.length ? ` · ${plural(MAPS[m.id].n - MAPS[m.id].s.length, 'page')} not a sheet of the plan set` : '') : 'No sheet of the plan set found in it') : '');
  const note = m => m.g === 'rfi' && (m.rd || SC[m.id]) ? [SC[m.id] || rdSay(m), say(m)].filter(Boolean).join(' · ') : [repSay(m), say(m)].filter(Boolean).join(' · ');
  const docRow = m => `<div class="swx" data-sw="doc:${m.id}">${line(`data-im="${m.id}"`, m.name, mdy(new Date(m.at)), '', (note(m) ? `<span class="f">${esc(note(m))}</span>` : '') + (UP[m.id] != null ? `<span class="dgp"><i style="width:${UP[m.id]}%"></i></span>` : ''))}<button type="button" class="swr" data-imrm="${m.id}">Remove</button></div>`;

  // ---- the tab ----
  // the right side of a group's line: the count the readiness list states for it (2,353 sheets, 589 plans, 352 items) or the name of the Special Provisions; nothing where the data states neither
  const tag = g => { const p = PJ(), r = p && p.rows.find(x => x.k === g.k), m = r && /^([\d,]+) (sheets|plans|items)\b/.exec(r.l || ''); if (m) return `${m[1]} ${m[2]}`; const t = sub(g); return g.k === 'sp' && t !== g.s ? t : ''; };
  const right = g => { const mine = shown(g.k), up = mine.find(m => UP[m.id] != null); return up ? `Uploading ${UP[up.id]}%` : tag(g); };
  // RFI documents at a glance (12/29/26): on the RFIs and CCOs line, what still waits ("1 not applied", "Updating"); above the groups, one line per document whose update has ended and was not looked at yet
  const rdDocs = () => L.filter(m => m.g === 'rfi' && m.rd && !m.gone), rdWait = () => { const o = rdDocs().map(rdOf), p = o.filter(x => x.st === 'part').length; return p ? `${p} not applied` : o.some(x => x.st === 'upd') ? 'Updating' : ''; };
  const rdEnd = m => { const o = rdOf(m), v = [...Object.values(o.dg).map(x => x[0]), ...Object.values(o.ans)], n = s => v.filter(x => x === s).length; return [n('in') ? `${plural(n('in'), 'diagram')} updated` : '', n('part') || m.rd.miss ? `${n('part') || 1} not applied` : '', !n('in') && !n('part') && !m.rd.miss ? 'No change' : ''].filter(Boolean).join(' · '); };
  const rdNews = () => { const l = rdDocs().filter(m => !m.rd.seen && (m.rd.rq || m.rd.ans.length) && !['upd', 'read', 'sup'].includes(rdOf(m).st)); return l.length ? `<div class="acts rdnw">${l.map(m => line(`data-rdn="${m.id}"`, m.rd.lab, '', rdEnd(m))).join('')}</div>` : ''; };
  const rdW = g => g.k === 'rfi' ? rdWait() : '';
  const TOP = ['plans', 'sp', 'bid', 'rfi'], STD = ['stdplans', 'stdspecs'], grp = ks => `<div class="acts">${ks.map(k => line(`data-dg="${k}"`, GK[k].n, right(GK[k]), rdW(GK[k]))).join('')}</div>`;
  async function draw() {
    await load(); const t = $('t-docs'); if (!t) return; t.classList.toggle('q', !!$('shq').value.trim()); const p = PJ();
    if ($('tabbar') && $('tabbar').offsetHeight) document.documentElement.style.setProperty('--dvtab', $('tabbar').offsetHeight + 'px');      // where the Import bar stops: the top of the tab bar
    rdSettle(); rdBreak(); $('dglist').innerHTML = rdNews() + lbl('Project') + grp(TOP) + lbl(p && p.standards_name ? p.standards_name + ' standards' : 'Standards') + grp(STD) + progRows();
    pump(); remote();
  }
  function again() { if (document.body.dataset.tab === 'docs' && $('page').hidden) draw0(); if (CUR && !$('page').hidden && $('dgrows')) rows(); }
  let dq = 0; const draw0 = () => { cancelAnimationFrame(dq); dq = requestAnimationFrame(() => { const t = $('dglist'); if (!t) return; for (const g of G) { const b = t.querySelector(`[data-dg="${g.k}"] .r`), r = right(g), w = rdW(g); if (b) b.innerHTML = esc(r) + (r && w ? ' · ' : '') + (w ? `<b>${esc(w)}</b>` : ''); } }); };

  // ---- a section, alone on the screen (12/26/26): a search box, then its own documents. SEGS: the rows shown with nothing typed, in one or more cards (a card may have a
  // heading); ALL: every document of the section, which a typed search looks through (so "L-21" typed on Project plans finds the sheet, not only its plan section);
  // an imported document is a row of the same list: by date among the files of RFIs and CCOs and the Bid item list, after the section's own rows in the books. ----
  let CUR = null, SEGS = [], ALL = [], VIS = [], FILED = new Set(), HOT = '';      // VIS: the rows as drawn (data-row is an index into it); FILED: names of the stored files (an import the Mac has filed and copied back shows once); HOT: the import just made, lit once
  const list = async pre => (await (await api('/docs/' + pre)).json()).objects.filter(o => !o.key.endsWith('/'));
  const stored = o => { const name = o.key.split('/').pop(); const at = Date.parse(o.uploaded) || 0; return {w: name, r: at ? mdy(new Date(at)) : sz(o.size), at, open: () => openStored({key: o.key, size: o.size, name})}; };
  const mine = () => CUR ? shown(CUR.k).filter(m => !(m.st === 'stored' && FILED.has(m.name))) : [];
  const SECN = () => { const p = PJ(); return (p && p.spec_sections) || {}; }, secName = n => SECN()[n] ? `${n} ${SECN()[n]}` : `Section ${n}`,      // "Section 19" on a phone whose data is older than the titles
    serOf = c => (/^[A-Z]+/.exec(c) || ['Other'])[0];
  const sheetRow = d => { const rp = rep(d); return {w: d.code || 'Sheet ' + d.no, r: 'Sheet ' + d.no, f: [rp ? `${rp.rfi ? 'Superseded by ' + rp.rfi : 'Replaced by ' + rp.name}, ${mdy(new Date(rp.at))}` : '', d.rev, d.warn].filter(Boolean).join(' · '), q: d.name, open: () => VF.openDoc(d)}; };
  const stdRow = d => ({w: d.code, r: d.no, f: [d.name, d.warn].filter(Boolean).join(' · '), open: () => VF.openDoc(d)});
  const specRow = d => ({w: `${d.code} ${d.name}`.trim(), r: d.no.replace(/^.* p\. /, 'p. '), open: () => VF.openDoc(d)});
  const HOLD = {plans: 'Sheet number or title', sp: 'Section number or title', stdspecs: 'Section number or title', stdplans: 'Plan number or title', bid: 'Name', rfi: 'Name'};
  async function group(k, sub, hot) {
    await load(); CUR = {k, sub: sub || '', q: ''}; SEGS = []; ALL = []; FILED = new Set(); HOT = hot || '';
    const title = !sub ? GK[k].n : k === 'plans' ? sub : k === 'stdplans' ? (sub === 'rev' ? 'Revised on this contract' : sub + ' plans') : secName(sub);
    VF.page(title, `<label class="sr" for="dgq">Search this section</label><input class="txt" style="flex:none;width:100%;margin-bottom:10px" id="dgq" type="search" placeholder="${HOLD[k]}" autocomplete="off" autocapitalize="off"><div id="dgrows"><p class="hint"><span class="spin" aria-hidden="true"></span>Opening…</p></div><div id="dgst"></div>`, sub ? () => setTimeout(() => group(k), 0) : () => { CUR = null; if (document.body.dataset.tab === 'docs') draw(); });
    $('pbody').onclick = click; $('pbody').oninput = e => { if (e.target.id === 'dgq' && CUR) { CUR.q = e.target.value; rows(); } };
    const cur = CUR; let msg = '';
    if (VF.on()) try {
      if (k === 'rfi' || k === 'bid') {
        const files = k === 'rfi' ? (await list('rfi/')).map(o => { const r = stored(o), m = L.find(x => x.key === o.key && x.rd && !x.gone); return m ? {...r, f: rdSay(m), open: () => rdPage(m.id)} : r; }) : (await list('specs/')).filter(o => /quantity|bid/i.test(o.key)).map(stored); FILED = new Set(files.map(r => r.w)); if (k === 'rfi') { RDFAT = 0; rdFolder().then(() => rdSettle()).catch(() => {}); }
        SEGS = [{pin: k === 'rfi' ? [{w: 'RFI log', r: 'Answers to fill out', open: () => rfiLog()}] : bidPin(), rows: files, dated: 1}];
      } else { const S = await VF.sheets();
        if (k === 'plans') { const by = new Map(); for (const d of S.plans) { const n = d.grp || 'Other sheets'; by.has(n) || by.set(n, []); by.get(n).push(d); }
          if (sub) SEGS = [{rows: (by.get(sub) || []).map(sheetRow)}];
          else { SEGS = [{rows: [...by].map(([n, l]) => { const c = l.map(d => d.code).filter(Boolean); return {w: n, r: c.length > 1 ? `${c[0]} to ${c[c.length - 1]}` : c[0] || `Sheet ${l[0].no}`, open: () => group('plans', n)}; }), own: 1}]; ALL = S.plans.map(sheetRow); } }
        else if (k === 'stdplans') { const std = S.D.filter(d => d.t === 'std'), rev = S.plans.filter(d => d.rsp);
          if (sub === 'rev') SEGS = [{rows: rev.map(d => ({...sheetRow(d), f: [d.name, d.rev, d.warn].filter(Boolean).join(' · ')}))}];
          else if (sub) SEGS = [{rows: std.filter(d => serOf(d.code) === sub).map(stdRow)}];
          else { const by = new Map(); for (const d of std) { const n = serOf(d.code); by.set(n, (by.get(n) || 0) + 1); }
            SEGS = [...(rev.length ? [{h: 'This contract', rows: [{w: 'Revised on this contract', hot: String(rev.length), open: () => group(k, 'rev')}]}] : []), {h: `All ${std.length} plans`, rows: [...by].map(([n, c]) => ({w: n + ' plans', r: String(c), open: () => group(k, n)})), own: 1}];
            ALL = [...rev.map(d => ({...sheetRow(d), f: [d.name, d.rev, d.warn].filter(Boolean).join(' · ')})), ...std.map(stdRow)]; } }
        else { const book = S.D.filter(d => d.t === 'spec' && d.book === (k === 'sp' ? 'sp' : 'ss')), secOf = d => d.code.split('-')[0];
          if (sub) SEGS = [{rows: book.filter(d => secOf(d) === sub).map(specRow)}];
          else { const by = new Map(); for (const d of book) { const n = secOf(d); by.set(n, (by.get(n) || 0) + 1); }
            SEGS = [{rows: [...by].map(([n]) => ({w: secName(n), q: 'section ' + n, open: () => group(k, n)})), own: 1}]; ALL = book.map(specRow); } }
      }
    } catch (e) { msg = navigator.onLine === false || !e.status ? 'No signal. The stored documents of this section show when there is signal.' : e.message; }
    if (CUR !== cur || $('page').hidden || !$('dgrows')) return;
    if (!SEGS.length) SEGS = [{pin: k === 'bid' ? bidPin() : [], rows: [], own: 1, dated: k === 'rfi' || k === 'bid'}];
    $('dgst').innerHTML = msg ? `<p class="hint">${esc(msg)}</p>` : ''; rows();
  }
  // ---- Bid items (12/27/26): every line of the bid item list with the item type it belongs to (tools/batch/bid_map.py, today.json proj.bids: [number, name, place, types, note, unit, quantity, F]):
  // its own type, part of a type, nothing built, or No type yet. So a kind of work no item type draws yet shows here instead of being missed. ----
  const bidsOf = () => { const p = PJ(); return (p && p.bids) || []; };
  const bidPin = () => { const B = bidsOf(); return B.length ? [{w: 'Bid items', r: `${B.filter(b => b[2] !== 'open').length} of ${B.length} placed`, open: () => bidPage()}] : []; };      // on top of the Bid item list, with no signal too
  const bidName = n => { const t = n.toLowerCase().replace(/\((mvp|jpcp|rsc|ea|ls|lf|cy|sqft|sqyd|wday)\)/g, m => m.toUpperCase()).replace(/\btype ([a-z0-9]+(?:-[a-z0-9]+)?)/g, (m, x) => 'Type ' + x.toUpperCase()).replace(/\b(hma|uc|oh|hp|mr|bth|cl|ii|iii|r|l|vina|vista|mission|etiwanda|airport|ontario|mills|rochester|philadelphia|riverside|arrow|day canyon)\b/g, m => m.length < 4 ? m.toUpperCase() : m.replace(/\b[a-z]/g, c => c.toUpperCase())); return t.charAt(0).toUpperCase() + t.slice(1); };
  const bidOpen = () => { const G = new Map(); for (const b of bidsOf()) if (b[2] === 'open') G.set(b[4] || 'Other', (G.get(b[4] || 'Other') || 0) + 1); return [...G].sort((a, b) => b[1] - a[1]); };      // [kind of work, bid items] with no item type yet, most first (12/30/26: shown once, under Diagrams)
  function bidPage(cur0, back) {
    const B = bidsOf(), O = B.filter(b => b[2] === 'open'); let cur = cur0 || 0;
    const say = b => b[2] === 'type' ? b[3].map(famN).join(', ') : b[2] === 'part' ? 'Part of ' + b[3].map(famN).join(', ') : b[2] === 'none' ? 'No diagram' : 'No type yet' + (b[4] ? ' · ' + b[4] : '');
    const list = q => { const hit = (cur ? O : B).filter(b => !q || `${b[0]} ${b[1]} ${say(b)}`.toLowerCase().includes(q)); const row = b => { const go = b[2] !== 'open' && b[2] !== 'none' && b[3].length === 1 && pgT(b[3][0]), t = `<span class="m"><span class="w">${b[0]}${b[7] ? ' (F)' : ''} · ${esc(bidName(b[1]))}</span><span class="f">${esc(say(b))}</span></span>`; return `<div class="act">${go ? `<button type="button" class="acth" data-bt="${esc(b[3][0])}">${t}${GO}</button>` : `<div class="acth rdy">${t}</div>`}</div>`; };
      if (!cur || q) return hit.length ? `<div class="acts">${hit.map(row).join('')}</div>` : '<p class="hint">Nothing matches.</p>';
      const G = new Map(); for (const b of hit) { const g = b[4] || 'Other'; if (!G.has(g)) G.set(g, []); G.get(g).push(b); } return [...G].map(([g, l]) => lbl(`${g} · ${l.length}`) + `<div class="acts">${l.map(row).join('')}</div>`).join(''); };
    const seg = () => [['All', B.length], ['No type yet', O.length]].map(([n, c], j) => `<button type="button" data-bseg="${j}" aria-pressed="${j === cur}">${n} · ${c}</button>`).join('');
    VF.page('Bid items', `<div class="pgtop"><p class="hint">${B.length - O.length} of ${B.length} placed · ${O.length} with no type yet</p>${pgBar(B.length - O.length, B.length)}</div><div class="seg pg2" id="bsg" role="group" aria-label="Show">${seg()}</div><label class="sr" for="bq">Search the bid items</label><input class="txt pgq" id="bq" type="search" placeholder="Number, name or item type" autocomplete="off" autocapitalize="off"><div id="bl">${list('')}</div>`, back || (() => setTimeout(() => group('bid'), 0)));
    const q = () => $('bq').value.trim().toLowerCase();
    $('pbody').oninput = e => { if (e.target.id === 'bq') $('bl').innerHTML = list(q()); };
    $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.bseg) { cur = +b.dataset.bseg; $('bsg').innerHTML = seg(); $('bl').innerHTML = list(q()); return; } if (b.dataset.bt) { const t = b.dataset.bt, c = cur; if (pgProof(t) && !pgOff(pgT(t))) return pgItemList(t, () => setTimeout(() => bidPage(c, back), 0)); progress(t); } };
  }
  function rows() {
    const b = $('dgrows'); if (!b || !CUR) return; const q = (CUR.q || '').trim().toLowerCase(), im = CUR.sub ? [] : mine().map(m => ({im: m, w: m.name, at: m.at})); VIS = [];
    const txt = r => `${r.w} ${r.r || ''} ${r.f || ''} ${r.q || ''}`.toLowerCase(), put = r => { VIS.push(r); const i = VIS.length - 1; return r.im ? docRow(r.im) : line(`data-row="${i}"`, r.w, r.r, r.hot, r.f ? `<span class="f">${esc(r.f)}</span>` : ''); };
    const card = l => l.length ? `<div class="acts">${l.map(put).join('')}</div>` : ''; let h = '';
    if (q) { const src = [...(ALL.length ? ALL : SEGS.flatMap(g => [...(g.pin || []), ...g.rows])), ...im], hit = src.filter(r => txt(r).includes(q));
      h = card(hit.slice(0, 80)) + (hit.length > 80 ? `<p class="hint">${hit.length - 80} more. Type more of the number or the title.</p>` : !hit.length ? '<p class="hint">Nothing matches.</p>' : ''); }
    else { let left = 0; SEGS.forEach((g, n) => { const last = n === SEGS.length - 1; let l = g.dated ? [...g.rows, ...im].sort((x, y) => (y.at || 0) - (x.at || 0)) : last ? [...g.rows, ...im] : g.rows; l = [...(g.pin || []), ...l];
        const cutAt = l.length > 400 ? 400 : l.length; left += l.length - cutAt; h += (g.h && l.length ? lbl(g.h) : '') + card(l.slice(0, cutAt)); });
      if (left) h += `<p class="hint">${left} more. Type a number or part of the title.</p>`; if (!VIS.length && VF.on() && !$('dgst').textContent) h = '<p class="hint">Nothing in this section yet. Import documents adds to it.</p>'; }
    b.innerHTML = h;
    if (HOT) { const e = b.querySelector(`[data-im="${HOT}"]`), x = e && e.closest('.swx'); HOT = ''; if (x) { x.classList.add('isnew'); x.scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); } }
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.imrm) return drop(d.imrm); if (d.im) { const m = L.find(x => x.id === d.im); return m && m.rd ? rdPage(d.im) : openIm(d.im); } if (d.row && VIS[+d.row] && VIS[+d.row].open) return VIS[+d.row].open();
  }

  // ---- an imported plan PDF replaces the sheets it holds (12/26/26). Every page is read on the phone: the page is the sheet whose code is printed large on it (the
  // title block; codes in notes and callouts are small) or, on a sheet without a code, whose number stands under SHEET beside TOTAL in the header. MAPS[id] keeps
  // [sheet number, page] for the pages that are sheets of the plan set. The newest import that holds a sheet takes its place in the viewer, the section lists and the
  // search; removing the import brings the earlier sheet back. Nothing in storage is replaced: the earlier sheet stays there, and the viewer can open it.
  // A document stored by another phone is read here once (up to 40 MB) so both devices show the same sheets. ----
  const pdfEnd = doc => { try { if (doc.destroy) doc.destroy(); else if (doc.loadingTask) doc.loadingTask.destroy(); } catch (e) {} };      // 12/29/26: this pdf.js has no destroy() on a document; the call threw, so what followed it in scan (the sheets the import names, for Diagrams affected) never ran
  const isPlanPdf = m => (m.g === 'plans' || m.g === 'rfi') && !m.gone && ext(m.name) === 'pdf';      // 12/29/26: an RFI or CCO document supersedes the sheets it holds, like an imported plan PDF
  function sheetOfPage(items, S, long) {
    const it = items.filter(i => i.str && i.str.trim()).map(i => ({s: i.str.trim().toUpperCase(), h: Math.hypot(i.transform[0], i.transform[1]) || i.height || 0, x: i.transform[4], y: i.transform[5]}));
    const by = new Map(); for (const i of it) if (S.by['plan' + i.s] && i.h > (by.get(i.s) || 0)) by.set(i.s, i.h);
    const ord = [...by].sort((a, b) => b[1] - a[1]);
    if (ord.length && ord[0][1] >= long * 0.009 && (ord.length === 1 || ord[0][1] >= ord[1][1] * 1.4)) return String(S.by['plan' + ord[0][0]][0].no);
    const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), tot = it.filter(i => i.s === 'TOTAL'), nums = it.filter(i => /^\d{1,4}[A-Z]?$/.test(i.s));
    for (const a of it.filter(i => i.s === 'SHEET')) { if (!tot.some(t => far(a, t) < long * 0.05)) continue; const n = nums.map(n => [far(a, n), n.s]).sort((x, y) => x[0] - y[0])[0]; if (n && n[0] < long * 0.03 && S.plans.some(d => String(d.no) === n[1])) return n[1]; }
    return '';
  }
  async function scan(m, blob) {
    if (SC[m.id] || MAPS[m.id] || !VF.on()) return; SC[m.id] = 'Reading sheets'; again();
    try { const S = await VF.sheets(), P = await VF.pdfjs(), doc = await P.getDocument({data: await blob.arrayBuffer(), isEvalSupported: false}).promise, out = [], seen = new Set();
      const rfi = m.g === 'rfi', cand = {}, form = [];
      for (let p = 1; p <= doc.numPages; p++) { const pg = await doc.getPage(p), v = pg.getViewport({scale: 1}), tc = (await pg.getTextContent()).items, no = sheetOfPage(tc, S, Math.max(v.width, v.height)); pg.cleanup();
        if (no && !seen.has(no)) { seen.add(no); out.push([no, p]); }
        if (rfi && no) cand[p] = tc.map(i => { const k = rdMarkOf(i.str); if (!k) return null; const q = v.convertToViewportPoint(i.transform[4], i.transform[5]); return [k, Math.round(q[0] / v.width * 1000) / 1000, Math.round(q[1] / v.height * 1000) / 1000]; }).filter(Boolean);
        else if (rfi && form.length < 6) form.push(rdLines(tc));
        if (p % 5 === 0 || p === doc.numPages) { SC[m.id] = `Reading ${rfi ? 'page' : 'sheets'} ${p} of ${doc.numPages}`; again(); } }
      MAPS[m.id] = {s: out, n: doc.numPages}; if (rfi) { const lab = rdLabel(m.name, form.join('\n'), Object.values(cand).flat().map(c => c[0])); MAPS[m.id].rfi = lab; MAPS[m.id].k = rdMarks(cand, lab); MAPS[m.id].f = form.join('\n').slice(0, 8000); }
      await keepMaps(); pdfEnd(doc);
      const codes = out.map(([no]) => (S.plans.find(d => String(d.no) === no) || {}).code).filter(Boolean), own = L.find(x => x.id === m.id);      // the diagrams that cite a replaced sheet show under Diagrams affected
      if (own && codes.length) { own.cites = own.cites || {sheets: [], std: [], sections: []}; own.cites.sheets = [...new Set([...(own.cites.sheets || []), ...codes])]; await keep(); }
      if (own && rfi && !own.rd) { SC[m.id] = 'Applying'; again(); await rdApply(own, blob, form.join('\n')).catch(() => {}); }      // the import is the only thing the inspector does (user, 12/29/26)
    } catch (e) {} delete SC[m.id]; again(); if (document.body.dataset.tab === 'docs' && $('page').hidden) draw();
  }
  let scanning = false;
  async function scanAll() {      // what this phone holds, then what another phone stored; one document at a time
    if (scanning || !VF.on()) return; scanning = true;
    try { await load(); for (const m of L.filter(x => isPlanPdf(x) && !MAPS[x.id])) { const b = await blobOf(m.id); if (b) await scan(m, b); }
      for (const m of L.filter(x => x.g === 'rfi' && !x.gone && !x.rd && (x.pic || (isPlanPdf(x) && MAPS[x.id])))) { const b = await blobOf(m.id); if (b) { SC[m.id] = 'Applying'; again(); await rdApply(m, b, (MAPS[m.id] || {}).f || '').catch(() => {}); delete SC[m.id]; again(); } }
      await rdFolder().catch(() => {}); await rdSync().catch(() => {}); rdSettle();      // read before, not applied yet (the app was closed meanwhile)
      for (const m of REM.filter(x => isPlanPdf(x) && !MAPS[x.id] && !L.some(y => y.id === x.id) && x.size <= 40 * 1048576)) { try { await scan(m, await (await api('/docs/' + enc(m.key))).blob()); } catch (e) { break; } }
    } finally { scanning = false; }
  }
  function rep(d) {      // the import that takes this sheet's place: {id, name, at, p (its page), key}
    if (!d || d.t !== 'plan') return null;
    if (!RIX) { RIX = new Map(); for (const m of [...L, ...REM]) { if (!isPlanPdf(m) || !MAPS[m.id]) continue; for (const [no, p] of MAPS[m.id].s) { if (m.g !== 'rfi' && plSt(m.id, no) !== 'replaced') continue; const c = RIX.get(no); if (!c || m.at > c.at) RIX.set(no, {id: m.id, name: m.name, at: m.at, p, key: m.key || '', ...(m.g === 'rfi' ? {rfi: MAPS[m.id].rfi || m.name, marks: (MAPS[m.id].k || {})[p] || []} : {})}); } } }
    return RIX.get(String(d.no)) || null;
  }

  // ---- An RFI document supersedes the plans and requirements it covers (user, 12/29/26: "When I import an RFI document it will supersede any governing project
  // requirement or plan"; "i don't want to manually fill out any information when I import this RFI document"; "Proceed with this design implementation").
  // The import into RFIs and CCOs is the only thing the inspector does. The phone then, by itself:
  //   1 reads the document (scan): every page that is a sheet of the plan set, the places on it marked with the document's own number ("RFI 405"), and the
  //     words of the pages that are no sheet (a form with the question and the answer);
  //   2 supersedes: each such sheet opens as the document's page everywhere in the app, ringed at the marked places (rep, field.js's viewer); the earlier
  //     sheet stays and can be opened;
  //   3 answers the open RFI questions the document settles (rdPlan: a question that carries its number, or the one question of the item the answer names
  //     whose value the answer gives), through the same save as a typed answer (rfiSave), so their diagrams are made again;
  //   4 asks the builder, in ONE request, to make again every built diagram that cites a superseded sheet or is named in the answer. The request carries
  //     pictures of the document's pages, because the document itself may be on this phone only (CLOUD_BUILDER.md, An RFI document was imported).
  // Nothing is typed and nothing is asked. What cannot be read is never guessed: it stays on the plan value and the row says "Not applied yet" with the reason.
  // m.rd = {lab, q, a, sh: [[code, sheet no, page, marks]], dg: [[key, title, why]], more, ans: [[question key, title, items]], rq, miss, at}; a short copy goes
  // to the shared record (item _rfi, field rfi:doc<id>, s = 'doc'), which tools/rfi/doc.py lists for chats and the builder. Remove puts everything back (rdUndo). ----
  const RDRQ = 'RFI document', RDW = {read: 'Reading', upd: 'Updating', in: 'In the diagrams', part: 'Not applied yet', none: 'No change', sup: 'In the plan sheets'};
  const RDMISS = {pic: 'This file is not a PDF or a picture, so it cannot be read. Import the PDF or a photo of it.', text: 'No sheet of the plan set and no answer could be read in this document.'};
  const RDMAX = 40, RDCUT = Date.UTC(2026, 11, 29, 8);      // pages sent to the builder at most; a file in the RFI folder counts as an import from 12/29/26 on (the day the user asked for it)
  const rdNum = s => String(s || '').replace(/^0+(?=\d)/, ''), rdKey = l => { const m = /^(RFI|CCO) (\w+)$/.exec(l || ''); return m ? m[1] + ' ' + rdNum(m[2]) : ''; };
  function rdMarkOf(str) {      // "RFI 405" or "CCO 18" printed alone: the label a revision is marked with on a sheet
    const m = /^\s*(RFI|CCO)\s*(?:No\.?|#)?\s*(\d{1,5}[A-Z]?)\s*$/i.exec(String(str || '')); return m ? `${m[1].toUpperCase()} ${m[2].toUpperCase()}` : '';
  }
  function rdLabel(name, text, marks) {      // the document's own name: "RFI 405" from its file name, else from its form, else the label most of its sheets are marked with, else the file name
    const R = /(?:^|[^A-Za-z])(RFI|CCO|Change\s+Order)\s*(?:No\.?|Number|#)?\s*[:.]?\s*(\d{1,5}[A-Z]?)(?![A-Za-z0-9])/i, f = t => { const m = R.exec(String(t || '').replace(/[_]+/g, ' ')); return m ? `${/^r/i.test(m[1]) ? 'RFI' : 'CCO'} ${m[2].toUpperCase()}` : ''; };
    const by = {}; for (const k of marks || []) by[k] = (by[k] || 0) + 1; const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    return f(name) || f(String(text || '').slice(0, 3000)) || (top ? top[0] : '') || String(name || 'RFI document').replace(/\.[a-z0-9]{1,5}$/i, '').slice(0, 60);
  }
  function rdMarks(cand, lab) {      // {page: [[x, y], ...]}: where the document's own label stands on each sheet, as parts of the page's width and height; the same place twice counts once
    const k = rdKey(lab), out = {}; if (!k) return out;
    for (const [p, l] of Object.entries(cand || {})) { const pts = []; for (const [t, x, y] of l) if (rdKey(t) === k && !pts.some(q => Math.hypot(q[0] - x, q[1] - y) < 0.012)) pts.push([x, y]); if (pts.length) out[p] = pts; }
    return out;
  }
  function rdLines(items) {      // the words of a page in reading order: lines from the top down, each from the left
    const it = items.filter(i => i.str && i.str.trim()).map(i => ({s: i.str.trim(), x: i.transform[4], y: i.transform[5], h: Math.hypot(i.transform[0], i.transform[1]) || i.height || 10})).sort((a, b) => b.y - a.y || a.x - b.x), Lq = [];
    for (const i of it) { const l = Lq[Lq.length - 1]; if (l && Math.abs(l.y - i.y) < Math.max(3, i.h * 0.5)) l.t.push(i); else Lq.push({y: i.y, t: [i]}); }
    return Lq.map(l => l.t.sort((a, b) => a.x - b.x).map(i => i.s).join(' ')).join('\n').slice(0, 6000);
  }
  // A form's words: what follows a line that begins Question or Description, and what follows a line that begins Response or Answer, each up to the next heading.
  // A heading is the word at the start of a line with a colon after it (a few words between are fine: "Response to RFI 0370:"), a dash, or nothing more on the line.
  // A page with no such line gives '' for both: nothing is guessed from loose text.
  const RDA = /^(?:(?:engineer|designer|owner|agency|caltrans|sbcta)(?:'?s)?\s+)?(?:response|answer|reply|resolution|disposition)\b(?!\s+(?:required|needed|due|date|requested|by|time)\b)(?:[^:]{0,30}:|\s*[-–.]|\s*$)\s*/i,
    RDQ = /^(?:rfi\s+)?(?:question|description|request(?!\s+for\s+information)|query|information\s+requested|clarification\s+requested|issue)\b(?!\s+(?:date|by|no\.?|number)\b)(?:[^:]{0,30}:|\s*[-–.]|\s*$)\s*/i,
    RDE = /^(?:attachments?|enclosures?|signature|signed|(?:response|answered|prepared|submitted|reviewed|requested)\s+by|response\s+(?:required|needed|due|date)|distribution|cc\b|date\b|cost\s+impact|schedule\s+impact|page\s+\d+)/i;
  function rdRead(text) {
    const Ls = String(text || '').split(/\n+/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean); let q = '', a = '', on = '';
    for (const l of Ls) { if (RDE.test(l)) on = ''; else if (RDA.test(l)) { on = 'a'; a += ' ' + l.replace(RDA, ''); } else if (RDQ.test(l) && !a) { on = 'q'; q += ' ' + l.replace(RDQ, ''); } else if (on === 'a') a += ' ' + l; else if (on === 'q') q += ' ' + l; }
    return {q: q.replace(/\s+/g, ' ').trim().slice(0, 500), a: a.replace(/\s+/g, ' ').trim().slice(0, 1400)};
  }
  const RDNAME = {MVP: 'MVP|Maintenance Vehicle Pullouts?', DS: 'DS|Drainage Systems?', RW: 'RW|Retaining Walls?', SW: 'SW|Sound ?walls?', 'RETAINING WALL': 'RW|Retaining Walls?', 'SOUND WALL': 'SW|Sound ?walls?', 'DRAINAGE SYSTEM': 'DS|Drainage Systems?'};
  function rdNamed(text, title) {      // does the text name this item by its own number ("MVP No. 44", "Drainage System 147")? A stretch or a run has no number of its own: it is found by its sheets
    const m = /^(MVP|DS|RW|SW|Retaining Wall|Sound Wall|Drainage System)\s*(?:No\.?\s*)?(\d+[A-Z]?)(?![0-9A-Za-z+])/i.exec(String(title || '')); if (!m) return false;
    return new RegExp('(?:^|[^A-Za-z0-9])(?:' + RDNAME[m[1].toUpperCase()] + ')\\s*(?:No\\.?|#)?\\s*0*' + m[2] + '(?![0-9A-Za-z+])', 'i').test(String(text || ''));
  }
  function rdPlan(r, c) {      // what the document changes, with nothing asked: {dg: [{key, title, why, named}], ans: [{k, keys, set}], cites}. r = {lab, q, a, sheets: codes it holds}; c = {items, qs, read}
    const text = [r.q, r.a].filter(Boolean).join(' '), nm = cites('', text, 'rfi'), ct = {sheets: [...new Set([...(r.sheets || []), ...nm.sheets])], std: nm.std, sections: nm.sections};
    const dg = affected(ct, c.items); for (const it of c.items || []) if (rdNamed(text, it.title)) { const x = dg.find(d => d.key === it.key); if (x) x.named = 1; else dg.push({key: it.key, title: it.title, why: ['named in the answer'], named: 1}); }
    const ans = [];
    if (r.a) { const open = (c.qs || []).filter(Q => Q.s !== 'answered' && !Q.part && !Q.gone && Q.pi === undefined),      // one of several short questions of a point (pi) is left to the builder: the document's answer is one text
      no = rdNum((/(\w+)$/.exec(r.lab || '') || [])[1]), mine = /^RFI /.test(r.lab || '') ? open.filter(Q => Q.no && rdNum(String(Q.no).replace(/^RFI\s*/i, '')) === no) : [];
      const named = new Set(dg.filter(d => d.named).map(d => d.key)), one = mine.length ? [] : open.filter(Q => Q.keys.length && Q.keys.every(k => named.has(k)) && c.read(Q, r.a));
      for (const Q of mine.length ? mine : one.length === 1 ? one : []) ans.push({k: Q.k, keys: Q.keys.slice(), set: !!c.read(Q, r.a)}); }      // two questions the answer could settle: neither is answered; the builder reads the document
    return {dg, ans, cites: ct};
  }
  const rdJpeg = async (draw, w0, h0, up) => { for (const [side, ql] of [[3000, 0.8], [2400, 0.72], [1800, 0.65]]) { const k = up ? side / Math.max(w0, h0) : Math.min(1, side / Math.max(w0, h0)), cv = document.createElement('canvas'); cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k); const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); await draw(g, cv); const b = await new Promise(res => cv.toBlob(res, 'image/jpeg', ql)); cv.width = cv.height = 0; if (b && b.size < 3.8 * 1048576) return b; } return null; };      // a JPEG the service takes (under 4 MB): the long side about 3000 px, smaller only if it must
  async function rdPicture(blob) {      // an imported photo or scan as one such JPEG
    const im = await createImageBitmap(blob); try { return await rdJpeg(async (g, cv) => g.drawImage(im, 0, 0, cv.width, cv.height), im.width, im.height); } finally { if (im.close) im.close(); }
  }
  async function rdShots(blob, pages, each) {      // pictures of a PDF's pages, a plan sheet stays readable; each(page, picture) is called as every page is ready, so none is held longer than needed. Without each: [{p, b}]
    const P = await VF.pdfjs(), doc = await P.getDocument({data: await blob.arrayBuffer(), standardFontDataUrl: new URL('pdfjs/standard_fonts/', location.href).href, wasmUrl: new URL('pdfjs/wasm/', location.href).href, isEvalSupported: false}).promise, out = [];
    for (const p of pages) { try { const pg = await doc.getPage(p), v0 = pg.getViewport({scale: 1}), b = await rdJpeg(async (g, cv) => { await pg.render({canvasContext: g, canvas: cv, viewport: pg.getViewport({scale: cv.width / v0.width})}).promise; }, v0.width, v0.height, true); pg.cleanup(); if (b) { if (each) await each(p, b); else out.push({p, b}); } } catch (e) {} }
    pdfEnd(doc); return out;
  }
  async function rdAsk(m, rd, blob, mp) {      // ONE request for all the diagrams, and EVERY page of the document for the builder (up to RDMAX): the form first, then the marked sheets the diagrams cite, the other marked sheets, the cited sheets with no mark, the rest in order.
    // The request itself can name 8 pictures (the service keeps 8); all of them are named in the shared record (rfi:docp<id>, pg = [[page, picture id]]), where tools/rfi/doc.py pages finds them. So the page limit is gone without a change to the service (12/29/26).
    const cited = new Set(rd.dg.flatMap(d => d[2].split(', '))), ord = [...rd.sh.filter(s => s[3] && cited.has(s[0])), ...rd.sh.filter(s => s[3] && !cited.has(s[0])), ...rd.sh.filter(s => !s[3] && cited.has(s[0]))].map(s => s[2]), form = [], all = [];
    for (let p = 1; p <= mp.n; p++) { all.push(p); if (form.length < 2 && !mp.s.some(x => x[1] === p)) form.push(p); }
    const pages = [...new Set([...form, ...ord, ...all])].slice(0, RDMAX), pg = [];
    if (m.pic) { const b = await rdPicture(blob).catch(() => null), id = b ? (await VF.keepShots([b]))[0] : ''; if (id) pg.push([1, id]); }
    else await rdShots(blob, pages, async (p, b) => { SC[m.id] = `Sending page ${pg.length + 1} of ${pages.length}`; again(); const id = (await VF.keepShots([b]))[0]; if (id) pg.push([p, id]); }).catch(() => {});
    if (rd.scan && !pg.length) return '';      // a scan no picture could be made of: nothing for the builder to read
    if (pg.length) rdPages(m, rd.lab, pg);
    const what = p => { const s = rd.sh.find(x => x[2] === p); return s ? s[0] + (s[3] ? ` (${plural(s[3], 'place')} marked ${rd.lab})` : '') : rd.scan ? 'a scanned page' : 'the form'; }, n = m.pic ? 1 : mp.n, left = n - pg.length;
    const head = `${RDRQ} [rfi:${m.id}] "${rd.lab}" was imported (file "${m.name.slice(0, 80)}"). It supersedes the plans and specifications where they differ. ` + (rd.scan ? 'NOT READ on the phone (a scan or a picture, no text): read the pictures, find the sheets it holds and the diagrams it changes yourself, and report the sheets with close --sheets. ' : '') +
      `Diagrams <${rd.dg.slice(0, 40).map(d => d[0]).join(' ')}>${rd.dg.length > 40 || rd.more ? ' and every other diagram that cites ' + [...cited].slice(0, 8).join(', ') : ''}. Photos, in order: ${pg.slice(0, 8).map((x, i) => `${i + 1} = p. ${x[0]}, ${what(x[0])}`).join('; ') || 'none could be made'}.` +
      `${pg.length > 8 ? ` All ${pg.length} pages: tools/rfi/doc.py pages.` : ''}${left > 0 ? ` ${plural(left, 'more page')} on the inspector's phone only.` : ''} Never ask: end with tools/rfi/doc.py close (CLOUD_BUILDER.md, An RFI document was imported).`;
    return VF.newBuild(`${RDRQ}: ${rd.lab}`.slice(0, 120), '', (head + (rd.a ? ` Answer: ${rd.a}` : '')).slice(0, 1960), pg.map(x => x[1]));
  }
  function rdPut(m, gone) {      // the short copy in the shared record: other devices, chats and the builder see what the document superseded (tools/rfi/doc.py)
    const rd = m.rd; if (!rd || !VF.rfiPut) return;
    VF.rfiPut('doc' + m.id, gone ? {s: 'gone', title: rd.lab} : {s: 'doc', title: rd.lab, name: m.name.slice(0, 120), d: mdy(new Date(m.at)), q: (rd.q || '').slice(0, 300), a: (rd.a || '').slice(0, 1200), sh: rd.sh.slice(0, 40).map(s => [s[0], s[3]]), dg: rd.dg.slice(0, 40).map(d => d[0]), ans: rd.ans.map(x => x[0]), rq: rd.rq || '', miss: rd.miss || '', ...(rd.scan ? {scan: 1, set: rd.set || 0} : {}), more: rd.more || 0, at: m.at, w: rd.dg.slice(0, 40).map(d => String(d[2]).slice(0, 40)), aw: rd.ans.map(x => String(x[1]).slice(0, 60)), pic: m.pic || 0});
  }
  async function rdApply(m, blob, form) {      // steps 3 and 4, once, on the phone that imported the document
    const mp = MAPS[m.id] || {s: [], n: m.pic ? 1 : 0}, S = await VF.sheets(), lab = mp.rfi || rdLabel(m.name, form, []), r = {...rdRead(form), lab};
    const sh = mp.s.map(([no, p]) => { const d = S.plans.find(x => String(x.no) === no) || {}; return [d.code || 'Sheet ' + no, no, p, ((mp.k || {})[p] || []).length]; });
    const items = typeof ITEMS !== 'undefined' ? ITEMS : [], qs = typeof rfiQs === 'function' ? rfiQs() : [], plainNo = t => t.replace(/\bNos?\.\s*(?=\d)/g, '');      // "MVP No. 2" is a name: its "No" is not the word that makes an answer unclear (rfiRead)
    const P = rdPlan({...r, sheets: sh.map(x => x[0])}, {items, qs, read: (Q, t) => typeof rfiRead === 'function' ? rfiRead(Q, plainNo(t)) : null});
    const rd = {lab, q: r.q, a: r.a, sh, dg: [], more: 0, ans: [], at: Date.now()};
    for (const x of P.ans) { const Q = qs.find(q => q.k === x.k); if (!Q) continue; try { rfiSave(Q, `${plainNo(r.a).slice(0, 1300)} (${lab})`); rd.ans.push([x.k, Q.t, x.keys.length]); } catch (e) {} }
    const done = new Set(rd.ans.length ? P.ans.flatMap(x => x.keys) : []), todo = P.dg.filter(d => !done.has(d.key));      // a diagram whose question was just answered is made again by that answer's own request
    rd.dg = todo.slice(0, 60).map(d => [d.key, d.title, d.why.join(', ')]); rd.more = Math.max(0, todo.length - 60);
    if (!sh.length && !r.a) rd.scan = 1;      // nothing to read on the phone (a scan): the builder reads the pictures and reports the sheets and the diagrams (rdSettle)
    rd.rq = await rdAsk(m, rd, blob, mp).catch(() => '') || '';      // always (12/29/26, What changed): the builder lists what the document changes, also when no built diagram cites its sheets (the request then names no diagram)
    if (rd.scan && !rd.rq) { delete rd.scan; rd.miss = 'text'; }
    m.rd = rd; m.asked = Date.now(); await keep(); rdPut(m); await rdShare().catch(() => {});
  }
  // ---- One set of documents on every device (user, 12/29/26: "I imported an RFI document and it shows on the app here but not in my mobile app. Please makesure that every ... change in the
  // application always updates to the movile application automatically"). An imported RFI document was kept only on the device that imported it. The shared record already had its short copy
  // (rfi:doc<id>) and the pictures of its pages (rfi:docp<id>, field-photos/); docp now also says which page is which sheet and where the changes stand (sh, k). The device that holds the document
  // sees to it that both are there (rdShare); every other device makes the document from them (rdShared): a PDF of the page pictures, in the list like an import of its own, so its sheets,
  // rings, page and results are the same everywhere. Removed on one device, it leaves the others. When the service takes imports (/imports) the file itself takes the place of the pictures. ----
  function rdPages(m, lab, pg) {
    const mp = MAPS[m.id] || {}, v = {s: 'pages', title: lab, pg, n: mp.n || pg.length, sh: (mp.s || []).slice(0, 60), k: mp.k || {}}; if (JSON.stringify(v).length > 3700) v.k = {}; if (VF.rfiPut) VF.rfiPut('docp' + m.id, v); }
  let sharing = false;
  async function rdShare() {      // this device imported it: its record, the pictures of its pages and what each page is
    if (sharing || !VF.on() || !VF.ready() || !VF.rfis) return; sharing = true;
    try { const R = VF.rfis(); for (const m of L.filter(x => x.g === 'rfi' && x.rd && !x.gone && !x.src)) { const d = R['doc' + m.id], p = R['docp' + m.id]; if (d && d.s === 'gone') continue;
      if (!d || d.at === undefined) rdPut(m); if (p && p.sh && (p.sh.length || !(MAPS[m.id] || {s: []}).s.length)) continue; if (p && (p.pg || []).length) { rdPages(m, m.rd.lab, p.pg); continue; } if (m.rd.miss === 'pic') continue;
      const b = await blobOf(m.id), pg = []; if (!b) continue; const one = async (q, x) => { const id = (await VF.keepShots([x]))[0]; if (id) pg.push([q, id]); };
      if (m.pic) { const x = await rdPicture(b).catch(() => null); if (x) await one(1, x); } else { const mp = MAPS[m.id]; if (!mp) continue; await rdShots(b, Array.from({length: Math.min(mp.n, RDMAX)}, (_, i) => i + 1), one).catch(() => {}); }
      if (pg.length) rdPages(m, m.rd.lab, pg); } } finally { sharing = false; }
  }
  async function rdPdf(pics) {      // a PDF with one page per JPEG, 11 x 17 in. wide at most, so the app's own viewer opens it like the document
    const E = new TextEncoder(), P = [], off = []; let n = 0; const put = x => { const b = typeof x === 'string' ? E.encode(x) : x; P.push(b); n += b.length; }, obj = (i, x) => { off[i] = n; put(`${i} 0 obj\n`); put(x); put('\nendobj\n'); };
    put('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${pics.length}/Kids[${pics.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
    for (let i = 0; i < pics.length; i++) { const im = await createImageBitmap(pics[i]), w = im.width, h = im.height, f = 1224 / Math.max(w, h), W = (w * f).toFixed(2), H = (h * f).toFixed(2), a = 3 + i * 3, c = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`, d = new Uint8Array(await pics[i].arrayBuffer()); if (im.close) im.close();
      obj(a, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${a + 1} 0 R>>>>/Contents ${a + 2} 0 R>>`);
      off[a + 1] = n; put(`${a + 1} 0 obj\n<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${d.length}>>stream\n`); put(d); put('\nendstream\nendobj\n'); obj(a + 2, `<</Length ${c.length}>>stream\n${c}\nendstream`); }
    const x = n, k = off.length; put(`xref\n0 ${k}\n0000000000 65535 f \n`); for (let i = 1; i < k; i++) put(String(off[i]).padStart(10, '0') + ' 00000 n \n'); put(`trailer<</Size ${k}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`); return new Blob(P, {type: 'application/pdf'}); }
  let taking = false; const LATE = {}, waits = () => L.some(m => m.src === 'shared' && m.rd && !m.gone && !m.rv && (!LATE[m.id] || LATE[m.id].n < 5 || Date.now() - LATE[m.id].at > 300000));      // a document whose pages had not all arrived (12/30/26): asked for again at the next looks, five times, then every five minutes; before, only when another entry came in
  async function rdShared() {      // the documents other devices imported, and the ones another device removed
    if (taking || !VF.on() || !VF.ready() || !VF.rfis) return; taking = true; let any = false;
    try { await load(); const R = VF.rfis();
      for (const [key, d] of Object.entries(R)) { const id = (/^doc([a-z0-9]{8,32})$/.exec(key) || [])[1], m0 = id && L.find(x => x.id === id); if (!id) continue;
        if (d.s === 'gone') { if (m0 && m0.src !== 'folder' && !m0.gone) { L = L.filter(x => x !== m0); REM = REM.filter(x => x.id !== id); await tx('f', 'readwrite', s => s.delete(id)).catch(() => {}); if (MAPS[id]) { delete MAPS[id]; await keepMaps(); } await keep(); any = true; } continue; }
        if (d.s !== 'doc' || (m0 && m0.src !== 'shared')) continue;
        const p = R['docp' + id] || {}, r = REM.find(x => x.id === id), rv = [d.t, p.t || 0, r ? r.key : ''].join('|'); if (m0 && m0.rv === rv) continue;
        const T = k => ((typeof ITEMS !== 'undefined' ? ITEMS : []).find(i => i.key === k) || {}).title || k, S = await VF.sheets(), at = d.at || d.t, noOf = c => String(((S.by['plan' + String(c).toUpperCase()] || [])[0] || {}).no || ''),
          pn = (p.pg || []).map(x => x[0]).sort((u, v) => u - v), all = !d.scan && pn.length < 40 && pn.length === (d.sh || []).length && pn.every((q, i) => q === i + 1),      // a record from before this (RFI 403): as many sheets as pages, both in page order, so each page is its sheet; otherwise it waits for the device that holds the document
          sh = p.sh || (all ? d.sh.map((x, i) => [noOf(x[0]), i + 1]).filter(x => x[0]) : []);
        const m = m0 || {id, g: 'rfi', src: 'shared', st: 'stored', size: 0}; Object.assign(m, {name: d.name || d.title, at, type: d.pic ? 'image/jpeg' : 'application/pdf', ...(d.pic ? {pic: 1} : {}), ...(r ? {key: r.key, size: r.size} : {})});
        m.rd = {lab: d.title, q: d.q || '', a: d.a || '', dg: (d.dg || []).map((k, i) => [k, T(k), (d.w || [])[i] || '']), more: d.more || 0, ans: (d.ans || []).map((k, i) => [k, (d.aw || [])[i] || 'RFI question', 0]), rq: d.rq || '', miss: d.miss || '', at, ...(d.scan ? {scan: 1, set: d.set || 0} : {}), ...(m0 && m0.rd && m0.rd.seen ? {seen: 1} : {}),
          sh: (d.sh || []).map(([c, k]) => { const no = noOf(c), q = sh.find(z => String(z[0]) === no); return [c, no, q ? q[1] : 0, k || 0]; })};
        if (!m0) L.push(m); any = true; delete m.rv; const w = LATE[id] || (LATE[id] = {n: 0}); w.n++; w.at = Date.now();
        try { let b = null, order = null;
          if (r) b = await (await api('/docs/' + enc(r.key))).blob();
          else if ((p.pg || []).length) { const pg = p.pg.slice().sort((u, v) => u[0] - v[0]), pics = []; for (const [, x] of pg) pics.push(await (await api(`/docs/field-photos/${x}.jpg`)).blob()); b = d.pic ? pics[0] : await rdPdf(pics); order = new Map(pg.map((x, i) => [x[0], i + 1])); }
          if (b) { await tx('f', 'readwrite', s => s.put(b, id)); m.size = b.size; const to = q => order ? order.get(q) : q, k = {}; for (const [q, l] of Object.entries(p.k || {})) if (to(+q)) k[to(+q)] = l;
            if (!d.pic) { MAPS[id] = {s: sh.filter(z => to(z[1])).map(z => [String(z[0]), to(z[1])]), n: order ? order.size : p.n || 0, rfi: d.title, k, f: ''}; await keepMaps(); } }
          m.rv = rv; } catch (e) {}      // no signal, or a picture still on its way: tried again
        await keep(); }
    } catch (e) {} finally { taking = false; }
    if (any) { RIX = null; again(); if (document.body.dataset.tab === 'docs' && $('page').hidden) draw(); }
  }
  async function rdSync() { await rdShared(); await rdShare(); }
  const rdHash = t => { let h1 = 5381, h2 = 52711; for (const c of t) { const n = c.codePointAt(0); h1 = ((h1 * 33) ^ n) >>> 0; h2 = ((h2 * 31) + n) >>> 0; } return ('f' + h1.toString(36) + h2.toString(36)).slice(0, 12).padEnd(12, '0'); };
  let RDFAT = 0;
  async function rdFolder() {      // user, 12/29/26, on the proposal ("RFIs filed in your OneDrive RFI folder count as imports"): "Proceed with this design implementation". A PDF the Mac's sync stored under rfi/ on or after RDCUT is read and applied once, like an import: the first device that sees it applies it, the others take what it wrote in the shared record. Earlier files (already in the plans) are left alone.
    if (!VF.on() || navigator.onLine === false || Date.now() - RDFAT < 600000) return; RDFAT = Date.now(); let l; try { l = await list('rfi/'); } catch (e) { RDFAT = 0; return; }
    for (const o of l) { const name = o.key.split('/').pop(), at = Date.parse(o.uploaded) || 0; if (ext(name) !== 'pdf' || at < RDCUT || o.size > 40 * 1048576 || L.some(m => m.key === o.key)) continue;
      const id = rdHash(o.key), v = VF.rfis ? VF.rfis()['doc' + id] : null, m = {id, name, size: o.size, type: 'application/pdf', g: 'rfi', at, st: 'stored', key: o.key, src: 'folder'};
      if (v && v.s === 'doc') m.rd = {lab: v.title || rdLabel(name, '', []), q: v.q || '', a: v.a || '', sh: (v.sh || []).map(x => [x[0], '', 0, x[1] || 0]), dg: (v.dg || []).map(k => [k, ((typeof ITEMS !== 'undefined' ? ITEMS : []).find(i => i.key === k) || {}).title || k, '']), more: 0, ans: (v.ans || []).map(k => [k, 'RFI question', 0]), rq: v.rq || '', at, seen: 1};      // applied by another device
      try { const b = await (await api('/docs/' + enc(o.key))).blob(); await tx('f', 'readwrite', st => st.put(b, id)); L = L.filter(x => x.id !== id); L.unshift(m); await keep(); if (!MAPS[id]) await scan(m, b); } catch (e) { RDFAT = 0; break; } }
  }
  const rdRq = rd => rd && rd.rq && VF.on() && VF.allRqs ? VF.allRqs().find(x => x.id === rd.rq) : null;
  function rdClose(msg) {      // the builder's last words, as tools/rfi/doc.py close writes them: "Changed [k k]: … No change [k]. Not applied [k]: why." gives {key: ['in' | 'none' | 'part', words]}
    const out = {}, re = /(Changed|No change|Not applied)\s*\[([a-z0-9_ -]*)\]\s*:?\s*([^]*?)(?=(?:Changed|No change|Not applied)\s*\[|$)/gi; let x;
    while ((x = re.exec(String(msg || '')))) { const st = /^c/i.test(x[1]) ? 'in' : /^no c/i.test(x[1]) ? 'none' : 'part', w = x[3].replace(/^[\s.:]+/, '').trim().replace(/\s+/g, ' '); for (const k of x[2].split(/\s+/).filter(Boolean)) out[k] = [st, w ? w[0].toUpperCase() + w.slice(1) : '']; }
    return out;
  }
  const rdSheets = msg => { const x = /Sheets\s*\[([^\]]*)\]/i.exec(String(msg || '')); return x ? x[1].split(/\s+/).map(t => /^(\d+)=(.+)$/.exec(t)).filter(Boolean).map(t => [+t[1], t[2]]) : []; };      // "Sheets [1=D-9 2=DD-16]": page = sheet code, from tools/rfi/doc.py close --sheets
  function rdSettle() {      // when the builder has ended a scan's request: the sheets it found take the plan sheets' place, and the diagrams it names are listed. Once per document.
    let any = false;
    for (const m of L) { const rd = m.rd; if (!rd || !rd.scan || rd.set || m.gone) continue; const rq = rdRq(rd); if (!rq || rq.status !== 'ready') continue; rd.set = 1; any = true;
      const C = rdClose(rq.msg), items = typeof ITEMS !== 'undefined' ? ITEMS : []; rd.dg = Object.keys(C).map(k => [k, (items.find(i => i.key === k) || {}).title || k, 'read by the builder']);
      const sh = rdSheets(rq.msg); if (sh.length && !m.pic) VF.sheets().then(S => { const out = []; for (const [p, code] of sh) { const d = (S.by['plan' + code.toUpperCase()] || [])[0]; if (d) out.push([String(d.no), p, d.code]); }
        if (out.length) { MAPS[m.id] = {s: out.map(x => [x[0], x[1]]), n: (MAPS[m.id] || {}).n || out.length, rfi: rd.lab, k: {}}; rd.sh = out.map(x => [x[2], x[0], x[1], 0]); keepMaps(); keep(); if (m.src !== 'shared') { rdPut(m); rdShare().catch(() => {}); } again(); } }).catch(() => {});
      if (m.src !== 'shared') rdPut(m); }
    if (any) keep(); return any;
  }
  function rdOf(m) {      // where the document stands: {st, dg: {key: [upd | in | none | part, words]}, ans: {question key: upd | in | part}}
    const rd = m.rd; if (!rd) return {st: 'read', dg: {}, ans: {}};
    const rq = rdRq(rd), C = rq && rq.status === 'ready' ? rdClose(rq.msg) : {}, any = Object.keys(C).length > 0, dg = {}, ans = {};
    if (rd.scan && !rd.set) return {st: !rq && Date.now() - rd.at > 6 * 3600000 ? 'part' : rq && (rq.status === 'cancelled' || rq.status === 'needs info') ? 'part' : 'upd', dg, ans, scan: 1};      // a scan: the builder is reading it
    for (const [k] of rd.dg) dg[k] = !rd.rq ? ['part', 'The request has not left this phone yet.'] : !rq ? (Date.now() - rd.at < 6 * 3600000 ? ['upd', ''] : ['part', 'The update is no longer listed.']) : rq.status === 'cancelled' ? ['part', 'The update was stopped.'] : rq.status === 'needs info' ? ['part', rq.msg || '']
      : rq.status !== 'ready' ? ['upd', rq.msg || ''] : C[k] || ['part', any ? 'The builder did not report on this diagram.' : rq.msg || 'The builder ended without a result.'];
    const Q = typeof rfiQs === 'function' ? rfiQs() : []; for (const [k] of rd.ans) { const q = Q.find(x => x.k === k), w = q && typeof rfiWhere === 'function' ? rfiWhere(q).st : 'none'; ans[k] = w === 'upd' ? 'upd' : w === 'stop' || w === 'wait' ? 'part' : 'in'; }
    const all = [...Object.values(dg).map(x => x[0]), ...Object.values(ans)], has = s => all.includes(s);
    return {st: rd.miss ? 'part' : has('upd') ? 'upd' : has('part') ? 'part' : has('in') ? 'in' : rd.sh.length ? 'sup' : 'none', dg, ans};
  }
  const rdSay = m => { const o = rdOf(m), n = ((m.rd || {}).sh || []).length; return [n ? `Supersedes ${plural(n, 'sheet')}` : '', o.st === 'sup' ? '' : RDW[o.st]].filter(Boolean).join(' · '); };
  const rdWhy = (m, o) => o.scan && o.st === 'upd' ? 'This is a scan, so the builder is reading it. Nothing to do.' : o.st === 'upd' ? 'The diagrams are being made again. Nothing to do.' : o.st === 'in' ? 'Read, applied and rebuilt. Nothing to do.' : o.st === 'sup' ? 'These sheets now open as this document\'s pages. ' + (m.rd.dg.length ? 'The diagrams that cite them needed no change.' : 'No built diagram cites them.') : o.st === 'none' ? 'Nothing in the app changes.'
    : RDMISS[m.rd.miss] || 'Part of this document is not in the diagrams yet. Those diagrams stay on the plan values. Nothing was guessed.';
  const rdBusy = () => (typeof VF !== 'undefined' && VF.on && VF.on() ? VF.openRqs() : []).filter(x => String(x.item || '').startsWith(RDRQ)).flatMap(x => ((/Diagrams <([^>]*)>/.exec(x.note || '') || [])[1] || '').split(' ').filter(Boolean));      // the diagrams an open RFI document update is making again (index.html rfiUpd: their rows say Updating)
  function rdChanged(key) {      // {lab, d, rows: [{re, was, lab}]} when an imported RFI document changed this diagram, else null. The line comes from this phone's own documents (the builder's "Changed") or the project's list; the rows' earlier values from the project's list (projects/<id>/facts/rfi_docs.json changes, today.json proj.rfd)
    const p = PJ(), C = ((p && p.rfd && p.rfd.changes) || {})[key] || [], mine = rdDocs().filter(m => (rdOf(m).dg[key] || [])[0] === 'in').sort((a, b) => b.at - a.at)[0];
    if (!mine && !C.length) return null; const rows = []; for (const c of C) { try { rows.push({re: new RegExp(c.row, 'i'), was: c.was, lab: c.lab}); } catch (e) {} }
    return {lab: mine ? mine.rd.lab : C[C.length - 1].lab, d: mine ? mdy(new Date(mine.at)) : C[C.length - 1].d || '', rows};
  }
  // What an RFI document changes, as a breakdown (user, 12/29/26: "seeing a breakdown on what change from the existing design to new RFI design ... This would help the user understand
  // the RFI design change fully"; "clear, simple, organized, and concise, straight to the point"; on the drawn screens, "Proceed with this design implementation"). The builder writes it when
  // it reads the document's pages (tools/rfi/doc.py close --breakdown, or changes) and stores it as one file; the request's last words name the file ("Breakdown [fingerprint]"). The app
  // fetches it once per fingerprint, keeps it with the document, lists it on the document's page as "What changed", and draws one change on its own screen: limits as a Before and After
  // strip along the line, values as was and now, a detail as its sentence, each with the button to the sheet's Before | After. Nothing is typed, and nothing here is worked out by the app.
  const RDK = {limits: 'Limits', quantity: 'Quantity', detail: 'Detail', see: 'See sheet'}, rdBdOf = msg => (/Breakdown\s*\[([a-f0-9]{16})\]/i.exec(String(msg || '')) || [])[1] || '';
  const rdStn = v => { const n = Math.round(v * 100), h = Math.floor(n / 10000), r = (n - h * 10000) / 100; return h + '+' + (r < 10 ? '0' : '') + r.toFixed(2); };
  function rdBdRead(f, id) {      // the stored file as the app keeps it: only what it draws, cut to length; null when it is not this document's breakdown
    if (!f || f.format !== 'vc-rfi-doc/1' || f.doc !== id || !Array.isArray(f.changes)) return null; const t = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n), out = [];
    const strip = l => Array.isArray(l) ? l.slice(0, 5).filter(g => Array.isArray(g) && t(g[0], 24) && [g[1], g[2]].every(v => v == null || typeof v === 'number') && (g[1] != null || g[2] != null)).map(g => [t(g[0], 24), g[1] == null ? null : g[1], g[2] == null ? null : g[2], g[3] ? 1 : 0]) : [];
    for (const c of f.changes.slice(0, 12)) { if (!c || !RDK[c.k] || !t(c.t, 70)) continue; const e = {t: t(c.t, 70), k: c.k, sh: (Array.isArray(c.sh) ? c.sh : []).slice(0, 6).map(x => t(x, 12)).filter(Boolean)};
      if (t(c.at, 90)) e.at = t(c.at, 90); if (c.k === 'limits') { e.was = strip(c.was); e.now = strip(c.now); if (!e.was.length || !e.now.length) continue; }
      const rows = (Array.isArray(c.rows) ? c.rows : []).slice(0, 6).filter(r => Array.isArray(r) && t(r[0], 44) && t(r[2], 28)).map(r => [t(r[0], 44), t(r[1], 28), t(r[2], 28)]); if (rows.length) e.rows = rows;
      if (c.k !== 'see' && t(c.say, 300)) e.say = t(c.say, 300); out.push(e); }
    return out.length ? out : null;
  }
  function rdStrip(segs) {      // the pieces along the line as one bar with the stations under their begins: widths by length, a piece that runs on past the drawing is open and takes a fixed share
    const len = segs.reduce((n, g) => n + (g[1] != null && g[2] != null ? g[2] - g[1] : 0), 0) || 1, w = g => g[1] != null && g[2] != null ? Math.max(g[2] - g[1], 0.01) : len * 0.4; let hund = null;
    const st = v => { const h = Math.floor(Math.round(v * 100) / 10000), full = rdStn(v), out = h === hund ? full.slice(String(h).length) : full; hund = h; return out; };
    const names = segs.map(g => `<span class="rdsg${g[3] ? ' c' : ''}${g[1] == null || g[2] == null ? ' o' : ''}" title="${esc(g[0])}">${esc(g[0])}</span>`).join('');
    const stns = segs.map((g, i) => { const a = g[1] != null ? st(g[1]) : '', b = i === segs.length - 1 && g[2] != null ? st(g[2]) : ''; return `<span class="rdsn">${a ? `<i>${a}</i>` : '<i></i>'}${b ? `<i>${b}</i>` : ''}</span>`; }).join('');
    return `<div class="rdbar" style="grid-template-columns:${segs.map(g => `minmax(60px,${w(g).toFixed(2)}fr)`).join(' ')}">${names}${stns}</div>`;
  }
  // For the items near the live station (index.html, revApply; user 12/29/26: "When you align live stationing to project plans it should always include the latest and most
  // updated revised plans including CCO and RFI updates"): every imported RFI or CCO document that stands, oldest first, with its sheets and its breakdown (null while it is being read).
  const revs = () => rdDocs().map(m => ({id: m.id, lab: m.rd.lab, at: m.rd.at || 0, sh: (m.rd.sh || []).map(x => x[0]), bd: m.rd.bd || null, bh: m.rd.bh || ''})).sort((a, b) => a.at - b.at);
  const RDGET = {};
  function rdBreak() {      // a breakdown the builder has stored and this phone does not hold yet: fetched once per fingerprint, kept with the document
    if (typeof VF === 'undefined' || !VF.docJson || !VF.on || !VF.on()) return;
    for (const m of L) { const rd = m.rd; if (!rd || m.gone) continue; const rq = rdRq(rd), h = rq && rq.status === 'ready' ? rdBdOf(rq.msg) : ''; if (!h || rd.bh === h || RDGET[m.id + h]) continue; RDGET[m.id + h] = 1;
      VF.docJson(`item-data/data/rfi-${m.id}.${h}.json`, h).then(f => { const bd = rdBdRead(f, m.id); if (!bd) return; rd.bd = bd; rd.bh = h; keep(); again();
        if (!$('page').hidden && $('pt').textContent === rd.lab && $('pbody').querySelector('[data-rdopen]')) rdPage(m.id, RDB); }).catch(() => { delete RDGET[m.id + h]; }); }
  }
  function rdChg(id, i) {      // one change on its own screen
    const m = L.find(x => x.id === id), c = m && m.rd && (m.rd.bd || [])[i]; if (!c) return; const rd = m.rd; let h = c.at ? `<p class="hint rdat">${esc(c.at)}</p>` : '';
    if (c.k === 'limits') h += `<div class="cardx rdcd"><p class="rdbl">Before</p>${rdStrip(c.was)}<p class="rdbl">After · ${esc(rd.lab)}</p>${rdStrip(c.now)}</div>`;
    if (c.say) h += `<div class="cardx rdcd"><span style="font-size:15px;line-height:1.45">${esc(c.say)}</span></div>`;
    if (c.k === 'see') h += `<div class="cardx rdcd"><span style="font-size:15px;line-height:1.45">This change could not be read with certainty. Compare the sheet before and after.</span></div>`;
    if (c.rows) h += `<div class="acts rdrs">${c.rows.map(r => `<div class="act"><div class="acth rdrw"><span class="w">${esc(r[0])}</span><span class="r">${r[1] ? `<s>${esc(r[1])}</s> ` : ''}<b>${esc(r[2])}</b></span></div></div>`).join('')}</div>`;
    if (c.sh.length) h += lbl(c.sh.length > 1 ? 'Sheets' : 'Sheet') + `<div class="acts">${c.sh.map(x => line(`data-rdsh="${esc(x)}"`, x, 'Before | After')).join('')}</div>`;
    VF.page(c.t, h, () => setTimeout(() => rdPage(id, RDB), 0)); $('pbody').oninput = null;
    $('pbody').onclick = async e => { const b = e.target.closest('button'), d = b && b.dataset; if (!d || !d.rdsh) return;
      try { const S = await VF.sheets(), sh = (S.by['plan' + d.rdsh.toUpperCase()] || [])[0]; if (sh) VF.openDoc({...sh, rfz: 1}); } catch (x) {} };
  }
  let RDB = null;      // where Back goes when the page was opened from Project setup, kept while its own pages are open
  function rdPage(id, from) {      // one page per RFI document: where it stands, what it said, what it superseded, which diagrams
    const m = L.find(x => x.id === id); if (!m || !m.rd) return openIm(id); const rd = m.rd, o = rdOf(m), c = CUR, W = {upd: 'Updating', in: 'In the diagram', part: 'Not applied yet', none: 'No change'}, hot = s => s === 'upd' || s === 'part';
    const st = (s, w) => hot(s) ? ['', w] : [w, '']; if (o.st !== 'upd' && !rd.seen) { rd.seen = 1; keep(); }
    let h = `<p class="rdst${hot(o.st) ? ' hot' : ''}" role="status">${esc(RDW[o.st])}</p><p class="hint">${esc(rdWhy(m, o))}</p>`;
    if ((rd.bd || []).length) h += lbl(`What changed · ${rd.bd.length}`) + `<div class="acts">${rd.bd.map((x, i) => line(`data-rdc="${i}"`, x.t, [RDK[x.k], x.sh.join(', ')].filter(Boolean).join(' · '))).join('')}</div>`;
    if (rd.a) h += lbl('Answer') + `<div class="cardx"><span style="font-size:15px;line-height:1.45">${esc(rd.a)}</span></div>`;
    if (rd.ans.length) h += lbl('Questions answered') + `<div class="acts">${rd.ans.map(x => line(`data-rdq="${esc(x[0])}"`, x[1], ...st(o.ans[x[0]], W[o.ans[x[0]]] || ''))).join('')}</div>`;
    if (rd.dg.length) h += lbl(`Diagrams · ${rd.dg.length + (rd.more || 0)}`) + `<div class="acts">${rd.dg.map(d => { const s = o.dg[d[0]] || ['upd', '']; return line(`data-rddg="${esc(d[0])}"`, d[1], ...st(s[0], W[s[0]]), `<span class="f">${esc(s[1] || 'Cites ' + d[2])}</span>`); }).join('')}</div>` + (rd.more ? `<p class="hint">${rd.more} more cite the same sheets.</p>` : '');
    if (rd.sh.length) h += lbl(`Supersedes · ${plural(rd.sh.length, 'sheet')}`) + `<div class="acts">${rd.sh.map(s => line(`data-rdsh="${esc(s[0])}"`, s[0], s[3] ? `${plural(s[3], 'change')} marked` : 'Whole sheet')).join('')}</div>`;
    h += `<div class="acts" style="margin-top:16px">${line('data-rdopen="1"', 'Open the document', sz(m.size))}</div>`;
    RDB = from || null; VF.page(rd.lab, h, from ? from : c ? () => setTimeout(() => group(c.k, c.sub), 0) : () => { if (document.body.dataset.tab === 'docs') draw(); }); $('pbody').oninput = null; rdBreak();
    $('pbody').onclick = async e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.rdopen) return openIm(id); if (d.rdc) return rdChg(id, +d.rdc);
      if (d.rddg) { if (!(typeof ITEMS !== 'undefined' ? ITEMS : []).some(i => i.key === d.rddg)) return; VF.closePage && VF.closePage(); return openItem(d.rddg); }
      if (d.rdq && typeof rfiAnswer === 'function') return rfiAnswer(d.rdq, () => setTimeout(() => rdPage(id, RDB), 0));
      if (d.rdsh) { try { const S = await VF.sheets(), s = (S.by['plan' + d.rdsh.toUpperCase()] || [])[0] || S.plans.find(x => 'Sheet ' + x.no === d.rdsh); if (s) VF.openDoc({...s, rfz: 1}); } catch (x) {} } };      // opens on the first marked change (field.js)
  }
  function rdUndo(m) {      // Remove: the plan values are back. The answers it gave are taken back (their diagrams follow, as for any answer taken back), an update still open is withdrawn, and the diagrams it changed are asked for again
    const rd = m.rd, o = rdOf(m), Q = typeof rfiQs === 'function' ? rfiQs() : [];
    for (const [k] of rd.ans) { const q = Q.find(x => x.k === k); if (q && q.s === 'answered' && String(q.a || '').endsWith(`(${rd.lab})`)) try { rfiSave(q, ''); } catch (e) {} }
    const rq = rdRq(rd), back = rd.dg.filter(d => (o.dg[d[0]] || [])[0] === 'in').map(d => d[0]);
    if (rq && ['phone', 'new', 'building'].includes(rq.status) && VF.dropRequest) VF.dropRequest(rq.id);
    if (back.length && VF.on()) VF.newBuild(`${RDRQ}: ${rd.lab} removed`.slice(0, 120), '', `${RDRQ} [rfi:${m.id}] "${rd.lab}" was removed from the app by the inspector. Make these diagrams again as the plans and specifications state, without what this document changed. Diagrams <${back.slice(0, 40).join(' ')}>. Never ask: end with tools/rfi/doc.py close (CLOUD_BUILDER.md, An RFI document was imported).`).catch(() => {});
    rdPut(m, true);
  }

  // ---- the project (12/25/26; user: "i want this design proposal to be scalable to other project documents"): one line above the groups with the project's name;
  // it opens the readiness list (what the engine has read from this project's documents and what still needs someone: tools/packs/readiness.py), the other projects
  // and "New project". A project made here is kept on this phone until a chat sets it up (tools/packs/new_project.py); the engine, the standards pack and the app are shared. ----
  const WARN = '<span class="ack awn" role="img" aria-label="Needs someone">!</span>', OFF = '<span class="ack aoff" role="img" aria-label="Not read yet"></span>', READ = '<span class="ack" role="img" aria-label="Read">✓</span>';
  const mark = st => st === 'ok' ? READ : st === 'todo' ? WARN : OFF, open = rows => rows.filter(r => r.s !== 'ok').length;
  const rdy = (rows, own) => `<div class="acts">${rows.map(r => { const t = `<span class="m"><span class="w">${esc(r.t)}</span><span class="f">${esc(r.l)}</span></span>`; return own && r.k === 'lines' && LN() ? `<div class="act"><button type="button" class="acth" data-lns="1">${t}<span class="pjm">${mark(r.s)}${GO}</span></button></div>` : `<div class="act"><div class="acth rdy">${t}${mark(r.s)}</div></div>`; }).join('')}</div>`;
  const lbl = t => `<p class="plbl">${esc(t)}</p>`;
  const NEW = () => { try { const l = JSON.parse(localStorage.getItem('vc-newproj') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }, newKeep = l => { try { localStorage.setItem('vc-newproj', JSON.stringify(l)); } catch (e) {} };
  const blank = n => { const p = PJ(), pk = ((p && p.packs) || []).find(x => x.id === n.pack); return (p ? p.rows : []).map(r => r.k === 'standards' ? {...r, s: pk ? 'ok' : 'none', l: pk ? pk.name + ' pack' : 'No standards pack chosen'} : r.k === 'stdplans' && pk ? {...r, s: 'ok', l: 'With the ' + pk.name + ' pack'} : {...r, s: 'none', l: 'Not read yet'}); };      // a project just made: the same rows, nothing read
  // The lower half of the tab in three groups (12/30/26; user: "do you think we should make the project setup it's own seperate sectin on this application for monitoring?"; on the drawn
  // screens, "Proceed with this design implementation and make everything organized, clear, and concise"): Needs you = what he has to do, gone when nothing waits; Progress = how far the
  // project is (Project setup, always here with one status, Diagrams, and Each step: the count of every step Monitor explains, app/steps.js, 1/1/27); How it is built = the parts for whoever looks after the app. Every number is the one its own page shows.
  function progRows() {
    const p = PJ(); if (!p) return ''; const A = affAll(), ny = needs().length, hd = suHeld().length, nw = suNew().length, g = (t, r) => { const x = r.filter(Boolean).join(''); return x ? lbl(t) + `<div class="acts">${x}</div>` : ''; }, [st, wait] = suStatus();
    return g('Needs you', [ny ? line('data-ny="1"', 'To answer', '', String(ny)) : '', hd ? line('data-nh="1"', 'Sheets not applied', '', String(hd)) : '', nw ? line('data-nw="1"', 'Pages not in your plan set', '', String(nw)) : '', A.n ? line('data-afp="1"', 'Diagrams affected', '', String(A.n)) : ''])
      + g('Progress', [line('data-pj="1"', SETUP, wait ? '' : st, wait ? st : ''), prepRow(), VSTP.row()]) + g('How it is built', [bmLine(), dzLine(), pwLine()]);
  }
  // ---- Project setup runs by itself (12/30/26; user: "Propose a design for the project setup progress to be automative. I shouldn't have to type anything in the chat. The
  // stationed lines and item types should already be found automatically with imported project documents"; "I want all information to be synchronous and coherent with no
  // duplication or confusion"; on the drawn screens, "Proceed with this design implementation"). One home for each thing: Project setup holds the documents that were read
  // and the stationed lines (today.json proj.lines, made by tools/lines/lines.py); item types and items are counted only under Diagrams. An import of project documents sends
  // the one request "Project setup" (setupAsk): the builder reads what the documents change (CLOUD_BUILDER.md, Project setup). While that request is open the row says what
  // it is reading. "To answer" is one list of every
  // row of the progress data that waits on the inspector and every request that asks him something: a view of the same data, nothing of its own. ----
  const LN = () => { const p = PJ(); return p && p.lines && Array.isArray(p.lines.lines) ? p.lines : null; };
  const SETUP = 'Project setup', setupRq = () => VF.on() ? VF.openRqs().find(x => x.item === SETUP) : null;
  const setupSay = () => { const x = setupRq(); return !x ? '' : x.status === 'building' ? (x.msg ? String(x.msg).slice(0, 40) : 'Reading') : 'Waiting'; };
  function setupAsk(g, n, prep, use, pick) {      // an import is the inspector's approval to read it: one request, however many documents; an RFI document has its own request. use = 'import:sheet' of a sheet he chose with Use it anyway; with pick (add, leave) it is 'import:page' of a page that is not in the plan set
    if (g === 'rfi' || !VF.on() || !GK[g]) return;
    const what = pick ? `the inspector chose to ${pick === 'add' ? 'add a page as a new sheet' : 'leave a page out'}` : use ? 'the inspector chose a sheet that was not applied' : n ? `the inspector imported ${plural(n, 'document')} into ${GK[g].n}` : 'the inspector removed an imported document';
    return VF.newBuild(SETUP, '', `Sent from Documents (Project setup): ${what}. His tap is the approval. Seven programmed steps, tools/setup/setup.py; what needs judgment is handed over (CLOUD_BUILDER.md, Project setup).${prep ? ' [prepare:on]' : ''}${use ? ` [${pick || 'use'}:${use}]` : ''}`).then(() => { if (document.body.dataset.tab === 'docs' && $('page').hidden) draw(); }).catch(() => {});
  }
  function needs() {      // [{g heading, w, f, open}]: the builder's questions first, then each item type's rows that wait on the inspector, in the order a diagram is built
    const g = PG(), out = [], W = (g && g.words) || [];
    if (VF.on()) for (const x of VF.openRqs().filter(x => x.status === 'needs info')) out.push({g: 'Questions', w: x.item, f: String(x.msg || '').slice(0, 160), open: () => { VF.closePage && VF.closePage(); location.hash = 'diagrams'; }});
    for (const t of g ? g.types : []) for (const e of t.todo || []) if (e.you) out.push({g: W[e.k] || 'Other', k: e.k, w: famN(t.type), f: `${e.do} · ${e.job ? '1 job' : plural(e.n, 'item')}`, open: () => progress(t.type, '', () => setTimeout(needsPage, 0))});
    return out.sort((a, b) => (a.k == null ? -1 : a.k) - (b.k == null ? -1 : b.k));
  }
  function needsPage() {
    const l = needs(), G = new Map(); l.forEach((x, i) => { if (!G.has(x.g)) G.set(x.g, []); G.get(x.g).push(i); });
    const h = l.length ? [...G].map(([g, r]) => lbl(g) + `<div class="acts">${r.map(i => line(`data-nyi="${i}"`, l[i].w, '', 'Answer', `<span class="f">${esc(l[i].f)}</span>`)).join('')}</div>`).join('') : '<p class="hint">Nothing waits on you.</p>';
    VF.page('To answer', h, () => { if (document.body.dataset.tab === 'docs') draw(); }); $('pbody').oninput = null;
    $('pbody').onclick = e => { const b = e.target.closest('[data-nyi]'); if (b && l[+b.dataset.nyi]) l[+b.dataset.nyi].open(); };
  }
  // The seven steps of Project setup and who does each, and the trial run (projects/<id>/setup.json, made by tools/setup/setup.py). While a run is open its step is marked.
  const SU = () => { const p = PJ(); return p && p.setup && Array.isArray(p.setup.steps) ? p.setup : null; }, suAt = () => { const x = setupRq(), m = x && x.status === 'building' && /^Step (\d+) of/.exec(x.msg || ''); return m ? +m[1] : 0; };
  const suHeld = () => PC ? Object.entries(PC.imports || {}).filter(([, m]) => !m.gone).flatMap(([id, m]) => Object.entries(m.sheets || {}).filter(([, x]) => x.st === 'older' || x.st === 'unclear').map(([no, x]) => ({id, no, x, m}))) : [];
  // A page of an imported plan PDF that is no sheet of the plan set (12/31/26; user: "Proceed with this design", on "List any page with no match under Needs you"): the setup lists it with what it prints of
  // itself, and he adds it or leaves it. st: new = it prints a code or a number of its own, none = it prints neither, twin = a stored sheet has its number and another text; added, left = answered.
  const suNew = () => PC ? Object.entries(PC.imports || {}).filter(([, m]) => !m.gone).flatMap(([id, m]) => Object.entries(m.new || {}).filter(([, x]) => x.st === 'new' || x.st === 'none' || x.st === 'twin').map(([pg, x]) => ({id, pg, x, m}))) : [];
  const newNm = x => x.code || (x.no ? 'Sheet ' + x.no : `Page ${x.page}`);
  function suStatus() {      // [the one status of the setup, whether it asks for a look]: what runs now, else what was never read, else Up to date. A sheet not applied is said once, under Needs you
    const x = setupRq(), at = suAt(), p = PJ(), left = p ? open(p.rows) : 0, S = SU();
    return x && at ? [`Step ${at} of ${S ? S.steps.length : 7}`, 1] : x ? [/^For the AI run:/.test(x.msg || '') ? 'Builder is reading' : 'Waiting to start', 1] : left ? [`${left} not read`, 1] : ['Up to date', 0];
  }
  const suImports = () => { const l = new Map([...REM, ...L].filter(m => !m.gone).map(m => [m.id, m])); return [...l.values()].sort((a, b) => b.at - a.at); };      // every imported document, newest first
  const suSay = m => m.g === 'plans' ? plSay(m) || 'Checking' : m.g === 'rfi' ? (m.rd ? rdSay(m) : 'Imported') : plOf(m.id) ? 'Read' : 'Checking';
  function setupPage(back) {      // Now · Needs you · Imports · Details: one page for everything about the setup
    const p = PJ(); if (!p) return; const bk = back || (() => { if (document.body.dataset.tab === 'docs') draw(); }), me = () => setTimeout(() => setupPage(back), 0), S = SU(), at = suAt(), [st] = suStatus(), run = setupRq(), H = suHeld(), W = suNew(), I = suImports(), all = p.rows.length, T = S && S.trial ? S.trial.rows : [], df = T.filter(r => r.n !== r.of).length;
    const now = run ? (at && S ? S.steps[at - 1].name : st) : 'Nothing is running', sig = () => JSON.stringify([suStatus(), suHeld().length, suNew().length, suImports().length]), was = sig();
    const h = lbl('Now') + `<div class="acts" data-su="1"><div class="act"><div class="acth rdy"><span class="m"><span class="w">${esc(run ? st : 'Up to date')}</span><span class="f">${esc(run && at ? now : run ? 'It starts by itself' : now)}</span></span>${run ? '' : READ}</div></div></div>`
      + (H.length || W.length ? lbl('Needs you') + `<div class="acts">${H.map((q, i) => row(`data-suh="${i}"`, q.x.code || 'Sheet ' + q.no, q.x.why)).join('')}${W.map((q, i) => row(`data-suw="${i}"`, newNm(q.x), q.x.why)).join('')}</div>` : '')
      + lbl('Imports') + (I.length ? `<div class="acts">${I.slice(0, 12).map((m, i) => row(`data-sui="${i}"`, m.name, [mdy(new Date(m.at)), suSay(m)].filter(Boolean).join(' · '))).join('')}</div>` : '<p class="hint">No document imported yet.</p>') + (I.length > 12 ? `<p class="hint">${I.length - 12} earlier.</p>` : '')
      + lbl('Details') + `<div class="acts">${line('data-sud="docs"', 'Read from your documents', `${all - open(p.rows)} of ${all}`)}${S ? line('data-sud="steps"', 'The steps', String(S.steps.length)) : ''}${T.length ? line('data-sud="trial"', 'Trial run', df ? '' : 'No difference', df ? `${df} differ` : '') : ''}${line('data-sud="projects"', 'Projects', String(1 + (p.others || []).length + NEW().length))}</div>`;
    VF.page(SETUP, h, bk); $('pbody').oninput = null;
    $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.suh) return plPage(H[+d.suh].id, me); if (d.suw) return plPage(W[+d.suw].id, me); if (d.sui) { const m = I[+d.sui]; return m.g === 'plans' && plOf(m.id) ? plPage(m.id, me) : m.g === 'rfi' && m.rd ? rdPage(m.id, me) : openIm(m.id, 1); }
      if (d.sud) return ({docs: setupDocs, steps: setupSteps, trial: setupTrial, projects: setupProjects})[d.sud](me); };
    const look = setInterval(() => { if ($('page').hidden || !$('pbody').querySelector('[data-su]')) return clearInterval(look); if (sig() !== was) { clearInterval(look); const y = $('pbody').scrollTop; setupPage(back); $('pbody').scrollTop = y; } }, 3000);      // the page follows a run while it is open, at the same place
  }
  const suBack = b => b || (() => setTimeout(() => setupPage(), 0));
  function setupDocs(back) { const p = PJ(), n = p.rows.length, k = n - open(p.rows); VF.page('Read from your documents', `<div class="pgtop"><p class="hint">${k} of ${n} read</p>${pgBar(k, n)}</div>` + rdy(p.rows, true), suBack(back)); $('pbody').oninput = null; $('pbody').onclick = e => { if (e.target.closest('[data-lns]')) linesPage(() => setTimeout(() => setupDocs(back), 0)); }; }
  function setupSteps(back) {
    const s = SU(), at = suAt(), b = BM(); if (!s) return; const go = x => x.k === 'callouts' && ST(), one = (x, i) => `<span class="m"><span class="w">${i + 1} ${esc(x.name)}</span><span class="f">${esc(at === i + 1 ? 'Working now' : x.does)}</span></span>${b && b.who ? `<span class="pjw">${bmTag(x.by)}</span>` : ''}`;
    VF.page('The steps', `<div class="pgtop"><p class="hint">They run in this order on every import.</p></div><div class="acts">${s.steps.map((x, i) => `<div class="act">${go(x) ? `<button type="button" class="acth" data-sta="1">${one(x, i)}${GO}</button>` : `<div class="acth rdy">${one(x, i)}</div>`}</div>`).join('')}</div>`, suBack(back)); $('pbody').oninput = null;
    $('pbody').onclick = e => { if (e.target.closest('[data-sta]')) stationsPage(() => setTimeout(() => setupSteps(back), 0)); };
  }
  // ---- Stations on every sheet (step 4 of Project setup, 12/31/26; user, on the drawn screens: "Proceed with building step 1 and the project setup section to monitor"): every station printed on the
  // sheets that locate items, one row for each callout, by sheet. A tap on a row opens the governing sheet right there. today.json proj.printed, one line of text made by tools/stations/printed.py
  // and read when a page of it is opened. It only shows the list: what item a row belongs to is the Item Value Engine's. ----
  const ST = () => { const p = PJ(), t = p && p.printed; if (!t) return null; if (ST.t !== t) { ST.t = t; try { ST.d = JSON.parse(t); } catch (e) { ST.d = null; } } return ST.d; };
  const SKW = {B: 'Begin', E: 'End', EB: 'End, Begin', P: 'Point', R: 'Range'}, sFmt = f => { const c = Math.round(f * 100), h = Math.floor(c / 10000); return `${h}+${((c - h * 10000) / 100).toFixed(2).padStart(5, '0')}`; }, sOff = o => o == null ? 'No offset printed' : o === 0 ? 'On the line' : `${Math.abs(o).toFixed(2)}\u2032 ${o < 0 ? 'Lt' : 'Rt'}`;
  const sName = l => /^(RW|SW) No\. /.test(l) ? l : `"${l}"`, sKey = (c, r) => `${c}|${r[1]}|${r[2].toFixed(2)}|${r[4] == null ? '' : r[4].toFixed(2)}|${r[0]}`, sLine = r => `${sName(r[1])} ${sFmt(r[2])}${r[3] ? ` to ${sFmt(r[3])}` : ''}`, sTie = r => r[11] ? `= ${sName(r[11][0])} ${sFmt(r[11][1])}${r[11][2] == null ? '' : ', ' + sOff(r[11][2])}` : '';
  const sNum = n => n.toLocaleString('en-US'), sBad = () => { const o = VF.on() && VF.ready() ? VF.spots() : {}; return k => (o[k] || {}).v === 'w'; };
  function stationsPage(back) {
    const d = ST(); if (!d) return; const me = () => setTimeout(() => stationsPage(back), 0), C = Object.values(d.s), sum = f => C.reduce((n, s) => n + f(s), 0), u = sum(s => s[2].length), rows = c => d.s[c][1].length;
    VF.page('Stations on every sheet', `<div class="pgtop"><p class="hint">${sNum(sum(s => s[1].length))} callouts saved from ${sNum(C.length)} sheets. A program reads them, no AI.</p></div>`
      + (u ? lbl('Look at') + `<div class="acts">${line('data-stu="1"', 'Not settled', '', sNum(u), '<span class="f">Each with its reason</span>')}</div>` : '')
      + lbl('Sheets that locate items') + `<div class="acts">${d.g.map(([g, l], i) => line(`data-stg="${i}"`, g, l.some(rows) ? sNum(l.reduce((n, c) => n + rows(c), 0)) : 'None', '', `<span class="f">${plural(l.length, 'sheet')}${l.some(rows) ? '' : ' \u00b7 no stations printed'}</span>`)).join('')}</div>`
      + lbl('For checking only, never a location') + `<div class="acts">${d.c.map(([g, n]) => `<div class="act"><div class="acth rdy"><span class="m"><span class="w">${esc(g)}</span><span class="f">${plural(n, 'sheet')} \u00b7 not read here</span></span></div></div>`).join('')}</div>`, suBack(back)); $('pbody').oninput = null;
    $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.stu) return staOpen(me); if (b.dataset.stg) staGroup(+b.dataset.stg, me); };
  }
  function staGroup(i, back) {
    const d = ST(), [g, l] = d.g[i], me = () => setTimeout(() => staGroup(i, back), 0), some = l.filter(c => d.s[c][1].length || d.s[c][2].length), none = l.filter(c => !some.includes(c));
    VF.page(g, (some.length ? `<div class="acts">${some.map(c => line(`data-sts="${esc(c)}"`, c, d.s[c][1].length ? plural(d.s[c][1].length, 'callout') : '', d.s[c][2].length ? `${d.s[c][2].length} not settled` : '')).join('')}</div>` : '') + (none.length ? lbl('No stations printed') + `<p class="hint">${none.map(esc).join(', ')}</p>` : ''), back); $('pbody').oninput = null;
    $('pbody').onclick = e => { const b = e.target.closest('[data-sts]'); if (b) staSheet(b.dataset.sts, d.s[b.dataset.sts][1].length ? 'all' : 'open', me); };
  }
  const sItem = (c, i) => ((ST().m || {})[c] || {})[i] || '';      // the item that begins or ends at a callout: the Diagram builder names it (tools/stations/marks.py), step 4 only saves what is printed
  const staRow = (c, r, i, bad) => row(`data-str="${esc(c)}|${i}"`, sLine(r), [r[0] === 'R' ? '' : sOff(r[4]), r[5]].filter(Boolean).join(' \u00b7 ') + (r[11] ? (r[5] || r[4] != null ? ' \u00b7 ' : '') + sTie(r) : '') + (sItem(c, i) ? ` \u00b7 Item: ${sItem(c, i)}` : ''), `<span class="stk${bad ? ' stw' : ''}">${bad ? 'Marked wrong' : SKW[r[0]]}</span>${GO}`), staU = (c, u, i, code) => row(`data-stx="${esc(c)}|${i}"`, u[1], (code ? c + ' \u00b7 ' : '') + u[0]);
  const staTap = e => { const d = ST(), b = e.target.closest('[data-str], [data-stx]'); if (!b) return false; const [c, i] = (b.dataset.str || b.dataset.stx).split('|'); VF.openAt(c, b.dataset.str ? d.s[c][1][+i].slice(6, 10) : d.s[c][2][+i].slice(2, 6)); return true; };      // the governing sheet, at that callout
  function staSheet(c, cut, back) {
    const s = ST().s[c], bad = sBad(), R = s[1].map((r, i) => [r, i]), ends = R.filter(([r]) => r[0] !== 'P'), chips = [['all', 'All', R.length], ['ends', 'Begin and end', ends.length], ['open', 'Not settled', s[2].length]].filter(x => x[2]);
    const list = cut === 'open' ? s[2].map((u, i) => staU(c, u, i)).join('') : (cut === 'ends' ? ends : R).map(([r, i]) => staRow(c, r, i, bad(sKey(c, r)))).join('');
    VF.page(`${c} stations`, `<div class="pgtop"><p class="hint">Tap a row to see it on the sheet.</p></div>${chips.length > 1 ? `<div class="chips">${chips.map(([k, w, n]) => `<button type="button" class="chip" data-stc="${k}" aria-pressed="${k === cut}">${w} ${n}</button>`).join('')}</div>` : ''}<div class="acts">${list}</div>`, back); $('pbody').oninput = null;
    $('pbody').onclick = e => { const b = e.target.closest('[data-stc]'); if (b) return staSheet(c, b.dataset.stc, back); staTap(e); };
  }
  function staOpen(back) {      // everything not settled, by its reason, the fewest first: those are the ones the sheets themselves have to answer for
    const d = ST(), me = () => setTimeout(() => staOpen(back), 0), W = new Map(); for (const [c, s] of Object.entries(d.s)) s[2].forEach((u, i) => { const w = d.w[u[7]]; if (!W.has(w)) W.set(w, []); W.get(w).push([c, u, i]); }); const L = [...W].sort((a, b) => a[1].length - b[1].length);
    VF.page('Not settled', `<div class="pgtop"><p class="hint">A station its sheet does not prove. It is listed with the reason, never guessed.</p></div><div class="acts">${L.map(([w, l], i) => line(`data-stw="${i}"`, w, '', sNum(l.length))).join('')}</div>`, back); $('pbody').oninput = null;
    $('pbody').onclick = e => { const b = e.target.closest('[data-stw]'); if (b) staWhy(...L[+b.dataset.stw], 60, me); };
  }
  function staWhy(w, l, n, back) {
    VF.page(w, `<div class="acts">${l.slice(0, n).map(([c, u, i]) => staU(c, u, i, 1)).join('')}</div>${l.length > n ? `<button type="button" class="btn alt" data-stm="1">Show ${Math.min(60, l.length - n)} more of ${sNum(l.length)}</button>` : ''}`, back); $('pbody').oninput = null;
    $('pbody').onclick = e => { if (e.target.closest('[data-stm]')) { const y = $('pbody').scrollTop; staWhy(w, l, n + 60, back); $('pbody').scrollTop = y; return; } staTap(e); };
  }
  function staNone(back) {      // the callouts that say Begin or End and have no item, by what they say: an item that may be missing from the list stands first
    const d = ST(), me = () => setTimeout(() => staNone(back), 0), L = d && d.x; if (!L) return;
    VF.page('Begin or End with no item', `<div class="pgtop"><p class="hint">Each callout is compared with where your items begin and end. These match none.</p></div><div class="acts">${L.map(([w, l], i) => line(`data-stw="${i}"`, w, i ? sNum(l.length) : '', i ? '' : sNum(l.length))).join('')}</div>`, back); $('pbody').oninput = null;
    $('pbody').onclick = e => { const b = e.target.closest('[data-stw]'); if (b) staNoneOf(...L[+b.dataset.stw], 60, me); };
  }
  function staNoneOf(w, l, n, back) {
    const d = ST(), bad = sBad();
    VF.page(w, `<div class="acts">${l.slice(0, n).map(([c, i]) => { const r = d.s[c][1][i]; return row(`data-str="${esc(c)}|${i}"`, sLine(r), [c, r[0] === 'R' ? '' : sOff(r[4]), r[5]].filter(Boolean).join(' \u00b7 '), `<span class="stk${bad(sKey(c, r)) ? ' stw' : ''}">${SKW[r[0]]}</span>${GO}`); }).join('')}</div>${l.length > n ? `<button type="button" class="btn alt" data-stm="1">Show ${Math.min(60, l.length - n)} more of ${sNum(l.length)}</button>` : ''}`, back); $('pbody').oninput = null;
    $('pbody').onclick = e => { if (e.target.closest('[data-stm]')) { const y = $('pbody').scrollTop; staNoneOf(w, l, n + 60, back); $('pbody').scrollTop = y; return; } staTap(e); };
  }
  function setupTrial(back) {
    const t = (SU() || {}).trial; if (!t) return; VF.page('Trial run', `<div class="pgtop"><p class="hint">${esc(t.at)} · your stored documents read again and compared</p></div><div class="acts">${t.rows.map(r => `<div class="act"><div class="acth rdy"><span class="m"><span class="w">${esc(r.what)}</span><span class="f">${r.n.toLocaleString()} of ${r.of.toLocaleString()}</span></span>${mark(r.n === r.of ? 'ok' : 'todo')}</div></div>`).join('')}</div>${t.rows.every(r => r.n === r.of) ? '' : '<p class="hint">Setup keeps the stored values where the two differ.</p>'}`, suBack(back)); $('pbody').oninput = null; $('pbody').onclick = null;
  }
  function setupProjects(back) {
    const p = PJ(); if (!p) return; VF.page('Projects', `<div class="acts">${row('data-pjo=""', p.name, [p.contract, p.standards_name].filter(Boolean).join(' · '), READ)}${(p.others || []).map(x => row(`data-pjo="${esc(x.id)}"`, x.name, [x.contract, x.standards_name].filter(Boolean).join(' · ')))
      .join('')}${NEW().map(x => `<div class="swx" data-sw="np:${esc(x.id)}">${row(`data-pjo="${esc(x.id)}"`, x.name, [x.contract, 'Not set up'].filter(Boolean).join(' · '))}<button type="button" class="swr" data-nprm="${esc(x.id)}">Remove</button></div>`).join('')}${row('data-pjn="1"', 'New project', '', '<span class="ago" aria-hidden="true">+</span>')}</div>`, suBack(back)); $('pbody').oninput = null; $('pbody').onclick = pclick;
  }
  const lnName = x => `"${x.n}"${x.w ? ' ' + x.w : ''}`;
  function linesPage(back) {      // every stationed line, and every line the plans name that is not proven yet with its reason
    const L = LN(); if (!L) return; const wait = L.lines.filter(x => x.st !== 'ok'), ok = L.lines.filter(x => x.st === 'ok');
    const r = x => row(`data-ln="${esc(x.n)}"`, lnName(x), [x.sh, x.st === 'ok' ? (x.it ? plural(x.it, 'item') : '') : x.why].filter(Boolean).join(' · '));
    const h = `<div class="pgtop"><p class="hint">${L.n} of ${L.of} stationed${L.carry ? ` · ${L.carry} more carry items` : ''}</p>${pgBar(L.n, L.of)}</div>` + (wait.length ? lbl('Found on the plans, not stationed') + `<div class="acts">${wait.map(r).join('')}</div>` : '') + lbl('Stationed') + `<div class="acts">${ok.map(r).join('')}</div>`;
    VF.page('Stationed lines', h, back || (() => setTimeout(() => setupDocs(), 0))); $('pbody').oninput = null;
    $('pbody').onclick = e => { const b = e.target.closest('[data-ln]'); if (b) linePage(b.dataset.ln); };
  }
  function linePage(n) {      // one line: where it starts, its direction, its curves and the point it was checked against, each as the plans give it
    const L = LN(), x = L && L.lines.find(y => y.n === n); if (!x) return; const sh = (x.rows.find(r => r[2]) || [])[2] || (x.sh || '').split(/,| to /)[0].trim();
    const h = (x.st === 'ok' ? '' : `<p class="hint pgtop">Not stationed: ${esc(x.why || 'not read yet')}. Nothing is guessed.</p>`) + `<div class="acts">${x.rows.map(r => `<div class="act"><div class="acth rdy"><span class="m"><span class="w">${esc(r[0])}</span><span class="f">${esc(r[1])}${r[2] ? ' · ' + esc(r[2]) : ''}</span></span></div></div>`).join('')}</div>` + (sh ? `<div class="acts" style="margin-top:16px">${row('data-lnsh="1"', 'Open ' + sh, 'The sheet the line is read from')}</div>` : '');
    VF.page(`${lnName(x)} line`, h, () => setTimeout(linesPage, 0)); $('pbody').oninput = null;
    $('pbody').onclick = async e => { if (!e.target.closest('[data-lnsh]')) return; try { const S = await VF.sheets(), d = (S.by['plan' + sh.toUpperCase()] || [])[0]; if (d) VF.openDoc(d); } catch (x) {} };
  }
  // ---- Diagram Design (named "How diagrams are built" until 12/28/26 and "Engine architecture" and "Diagram Architecture" until 12/30/26; user of the new name: "proceed with this recommended name for this section"; 12/27/26; user: "Propose a design to where i can track how construction item diagrams are built whenever a feature, program, or component gets
  // added"; "i want to understand the components, programs, features, etc. of how construction item diagrams are built"; on the drawn screens, "Proceed with this design
  // implementation"): the third row of Progress. Its page lists the seven steps of the progress screens in build order, each with the engine that does it and how many
  // pieces it has; a step opens its pieces, a piece opens on its own page (what it does, kind, the day it was added, what it holds, the
  // check that guards it, its files). Read-only; every word and number is the stored data (today.json proj.built, made by
  // tools/batch/build_map.py from tools/batch/pieces.json: a new program of the engine that is on no piece stops the checks, so this screen cannot fall behind).
  // New = added on or after the day the inspector last opened the screen (kept on the phone, vc-bmseen); before the first visit, the last two days.
  // 12/28/26 (user, on the three drawn recommendations: "Proceed with this design implementation"): In and Out on top of every step; a bar on every piece whose count
  // has a total ("4 of 15 item types"); Holds on a piece opens the list behind the count (bmList). The same day (user: "remove the what changed log in the how diagrams
  // are built section. This is not needed") the list "What changed" left the page and the piece's own page: the seven steps are all the page shows.
  // 12/28/26 (user, on the drawn design for the architecture: "Proceed with this full design implementation"; "Keep the componenets of every engine clear and concise
  // with being easy to read"): the steps stand under their engine (four headings, each with its job; Requirements first); a step shows In, Out and its Gate, and a long
  // step shows its pieces in groups (Diagram: Draw, Check, Publish); a piece's row is its name with its kind under it, and a step's row says how many features, programs and components it has (he first
  // asked whether to take the kind out, then: "Preserving showing the feature and program parts of an engine is important as well just makesure everything is clear and organized"); "Around the steps" holds Tracking and Item types (the item types by kind of item, each with whether it has a plan reader and a recipe); a "What
  // changed" is not shown anywhere (user, 12/28/26, in another chat: "remove the what changed log in the how diagrams are built section. This is not needed").
  // 12/30/26 (user: "Propose a design for seeing the order of how construction item diagrams are built in chronological order with the engine architecture section"; "I also want to see the
  // order of how each component of an engine is built"; "Proceed with this design implementation"; "I also want to see on each component of the engine if AI is used or not"): the page has a
  // switch, Build order | Engines, kept as left. Build order (boList) is the pieces in the order they run: the steps done before any diagram, each opened to its pieces (3.2 = the second
  // piece of step 3), what runs for one diagram after Build is tapped (6 to 14), what runs after it is built, and what stands beside the build. A piece that belongs to a step but runs
  // at another place is a pointer there, so a number is used once. With an item type picked, the steps say where that type stands, in the words of its progress screen (pgLeft). Numbers
  // mean "when it runs" and nothing else: the steps under Engines carry none, a piece has the same number everywhere. Every piece's row says who does it (Program, AI once, AI helps, AI).
  // The order is data (proj.built.order, from `order` of tools/batch/pieces.json), compared by check 6y with engine/build.py.
  const BM = () => { const p = PJ(); return p && p.built && p.built.steps && p.built.pieces ? p.built : null; };
  const bmDay = t => { const m = /^(\d\d)\/(\d\d)\/(\d\d)$/.exec(t || ''); return m ? new Date(2000 + +m[3], +m[1] - 1, +m[2]).getTime() : 0; }, bmToday = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const bmSeen = () => { let t = 0; try { t = bmDay(localStorage.getItem('vc-bmseen')); } catch (e) {} return t || bmToday() - 864e5; };
  let bmSince = 0;      // the day "New" counts from during one visit of the screen
  const bmNew = (d, since) => bmDay(d) >= (since || bmSince || bmSeen());
  const bmHold = c => c ? `${c.n}${c.of != null ? ' of ' + c.of : ''}` : '', bmHolds = c => c ? `${bmHold(c)} ${c.word}` : '', bmBar = c => c && c.of != null ? pgBar(c.n, c.of) : '', bmPara = t => `<p class="pgnt pgpp">${esc(t)}</p>`;
  const bmRow = (attr, name, sub, right, bar) => `<button type="button" class="isf pgi" ${attr}><span><span class="pgw"><b>${esc(name)}</b>${right ? `<span class="pgn">${right}</span>` : ''}</span>${bar || ''}${sub ? `<small>${esc(sub)}</small>` : ''}</span><i aria-hidden="true">›</i></button>`;
  // ---- AI use (12/29/26; user: "Show me which components are read by AI and programmed in this construction item diagram system"; "Propose a design for implementing this kind of
  // monitoring into the applicatiion. It is important to know which componenets are automated and used by AI so we can limit friction"; on the drawn screens and the four
  // recommendations, "Proceed with this design implementation"). Every piece says who does it (pieces.json `by`, checked: a piece without it stops the checks): Program, AI once
  // (AI wrote it once, a program runs it), AI helps (AI steps in only where a program cannot) or AI (for every item). A step's row shows one word, worked out from its pieces
  // (build_map.py step_by); the words that mean AI work are in the accent color, like everything that waits. "AI use" is the first row of the page: the friction list, most items
  // first, each with what would remove it. Its numbers are counted here from the prepare list the app already has (items not built, of the item types whose values no program
  // stores), so they move with every build and cannot fall behind; build times and the route of a build come from the requests and the stamp cloud.py publish puts on a diagram
  // (`values`: record or read), and a route with no build on record shows no number.
  const bmBy = (b, by) => ((b.who || {})[by] || [''])[0], bmIsAI = by => by === 'ai' || by === 'ai_helps';
  const bmWord = (b, by) => { const w = bmBy(b, by); return !w ? '' : bmIsAI(by) ? `<b class="bmn">${esc(w)}</b>` : esc(w); };
  const STAG = {program: 'Program', both: 'Both', ai_once: 'Both', ai_helps: 'Both', ai: 'AI'}, bmTag = by => !STAG[by] ? '' : by === 'program' ? STAG[by] : `<b class="bmn">${STAG[by]}</b>`;      // a whole step has one tag, the same here, on Project setup and on Monitor (12/31/26); a piece keeps its own word (AI once, AI helps)
  const bmSide = (b, s) => { if (!b.who || !s.by) return bmCount(b, s.pieces); const nw = s.pieces.filter(i => bmNew(b.pieces[i].added)).length; return [bmTag(s.tag || s.by), nw ? `<b class="bmn">${nw} new</b>` : ''].filter(Boolean).join(' · '); };      // a step's row: its one word, and what is new
  const bmWaits = b => { const pp = PP(), by = {}; if (pp) pp.types.forEach(t => { by[t.type] = Math.max(0, (t.total || 0) - (t.ready || 0)); }); return (b.types || []).filter(t => !t.values && by[t.t] > 0).map(t => [t.t, by[t.t]]).sort((x, y) => y[1] - x[1]); };      // the item types whose values no program stores, each with its items not built yet, most first
  const bmPc = (b, id) => { const x = b.pieces[id]; return bmRow(`data-bmp="${esc(id)}"`, boNo(b, id) + x.name, [x.kind, bmHold(x.count)].filter(Boolean).join(' · '), [bmWord(b, x.by), bmNew(x.added) ? '<b class="bmn">New</b>' : ''].filter(Boolean).join(' · '), bmBar(x.count)); };      // who does it on every row (user, 12/30/26: "on each component of the engine if AI is used or not"); the count moved to the line under the name
  const BO = b => b && b.order && b.order.each ? b.order : null, boNo = (b, id) => { const o = BO(b), n = o && o.no[id]; return n ? n + ' ' : ''; };
  const boWhen = (b, id) => { const o = BO(b), n = o && o.no[id]; return !o ? '' : !n ? (o.beside.includes(id) ? 'Alongside the build' : 'After it is built') : n.includes('.') ? 'Step ' + n : `${n} of ${o.total}`; };      // where a piece runs, on its own page
  const bmCount = (b, l) => { const nw = l.filter(i => bmNew(b.pieces[i].added)).length; return esc(plural(l.length, 'piece')) + (nw ? ` · <b class="bmn">${nw} new</b>` : ''); };
  const bmKinds = (b, l) => ['Feature', 'Program', 'Component'].map(k => { const n = l.filter(i => b.pieces[i].kind === k).length; return n ? plural(n, k.toLowerCase()) : ''; }).filter(Boolean).join(' · ');      // what a step is made of, by kind: "1 feature · 3 programs · 1 component" (user, 12/28/26: "Preserving showing the feature and program parts of an engine is important")
  const bmGroups = (b, l) => { const g = []; for (const i of l) { const n = b.pieces[i].group || '', z = g[g.length - 1]; if (z && z[0] === n) z[1].push(i); else g.push([n, [i]]); } return g.map(([n, m]) => `${n ? `<p class="isarea">${esc(n)}</p>` : ''}<div class="isg">${m.map(i => bmPc(b, i)).join('')}</div>`).join(''); };
  function bmLine() { const b = BM(); if (!b) return ''; const l = Object.values(b.pieces), k = l.filter(x => bmNew(x.added, bmSeen())).length; return line('data-bm="1"', 'Diagram Design', plural(l.length, 'piece'), k ? `${k} new` : ''); }
  const pgLeft = (x, k, byAI) => { const v = x.n[k], pf = k === 0 && x.proof, VALS = PG().steps.indexOf('Values read'); if (pf && !pgOff(x)) return pf.word === 'Proven' ? '' : pf.word; return v === null ? (k === 0 ? 'Not read' : k === VALS && byAI ? 'Read by AI' : 'Not tracked yet') : v < x.total ? (k === 2 ? `${v} of ${x.total}` : `${x.total - v} left`) : pgOff(x) ? `${v} so far` : ''; };      // what is left at a step of an item type, on its progress screen and in Build order; '' = done. A type whose plans were not read never gets a check: nobody knows how many items it has
  const boRow = (attr, no, name, sub, right, cls) => `<button type="button" class="isf pgi bor${cls ? ' ' + cls : ''}" ${attr}>${no}<span><span class="pgw"><b>${esc(name)}</b>${right ? `<span class="pgn">${right}</span>` : ''}</span>${sub ? `<small>${sub}</small>` : ''}</span><i aria-hidden="true">›</i></button>`;
  const boBig = n => `<span class="bon">${esc(n)}</span>`, boSm = n => `<span class="bos">${esc(n)}</span>`;
  function boList(b, type) {
    const o = BO(b), P = b.pieces, x = type && pgT(type), t = x && (b.types || []).find(z => z.t === type), byAI = !!t && !t.values, W = PG() && PG().words || [];
    const pc = (id, n) => boRow(`data-bmp="${esc(id)}"`, boSm(n), P[id].name, esc(P[id].kind), bmWord(b, P[id].by), 'bopc'), shut = w => PREF.get('bo:' + w, 1) ? 0 : 1;
    // two parts, two headings, and who is at work (12/30/26): Project setup reads the documents, the Diagram builder makes everything about the items from what it stored
    const su = SU(), at = suAt(), run = VF.on() ? VF.openRqs().find(x => x.status === 'building' && x.item !== SETUP) : null;
    let h = `<p class="hint bowk" role="status">${esc(at ? `Working now: Project setup, step ${at} of ${su ? su.steps.length : 7}` : run ? `Working now: Diagram builder, ${run.item}` : 'Nothing is running.')}</p>` + (su ? `<h3 class="pgh boh">Project setup</h3><div class="isg">${boRow('data-bosu="1"', boBig(su.steps.length), 'Reads the documents', 'On every import. It never makes an item.', bmWord(b, 'program'))}</div>` : '')
      + '<h3 class="pgh boh">Diagram builder, before any diagram</h3>', eng = null;
    for (const s of o.before) {
      if (s.engine !== eng) { h += `${eng === null ? '' : '</div>'}<p class="isarea">${esc(s.engine)} · ${esc(s.job)}</p><div class="isg">`; eng = s.engine; }
      const k = W.indexOf(s.w), left = x && k >= 0 ? pgLeft(x, k, byAI) : null, ai = left === 'Read by AI', st = b.steps.find(z => z.w === s.w), off = shut(s.w);
      h += boRow(`data-bof="${esc(s.w)}" aria-expanded="${!off}"`, boBig(s.n), s.w, ai ? '<span class="bmn">Read by AI when Build is tapped</span>' : esc(x && s.w === 'Values' ? 'Every value with its source' : s.gives), left === null ? bmTag(st.tag || st.by) : left === '' ? '<span role="img" aria-label="done">✓</span>' : ai ? '' : esc(left), 'bost');
      if (!off) h += s.pieces.map(i => pc(i, o.no[i])).join('') + (s.later || []).map(i => boRow(`data-bmp="${esc(i)}"`, boSm('→'), `${o.no[i]} ${P[i].name}`, '', '', 'bopc bolt')).join('');
    }
    h += '</div><h3 class="pgh boh">Each diagram, after Build is tapped</h3><div class="isg">' + o.each.map(r => { const one = r.pieces.length === 1 && P[r.pieces[0]], e = ((b.steps.find(z => z.w === P[r.pieces[0]].step) || {}).engine || '').replace(/ engine$/i, '');
      return one ? boRow(`data-bmp="${esc(r.pieces[0])}"`, boBig(r.n), one.name, esc(`${one.kind} · ${e}`) + (r.pieces[0] === 'package_maker' && byAI ? '<br><span class="bmn">AI writes the package from the plans</span>' : ''), bmWord(b, one.by))
        : `<div class="isf pgi bor bonb">${boBig(r.n)}<span><span class="pgw"><b>${esc(r.name)}</b></span><small>${esc(e)}</small></span></div>` + r.pieces.map(i => pc(i, '')).join(''); }).join('') + '</div>';
    h += '<h3 class="pgh boh">After it is built</h3><div class="isg">' + o.after.map(([m, i]) => pc(i, m)).join('') + '</div>';
    return h + '<h3 class="pgh boh">Alongside the build</h3><div class="isg">' + o.beside.map(i => pc(i, '')).join('') + '</div>';
  }
  let boTop = 0;      // where the list stood when a piece was opened from it: Back returns there
  function bmPage(q0) {
    const b = BM(); if (!b) return; const ordr = BO(b) && PREF.get('bmv', 'order') === 'order', q1 = typeof q0 === 'string' ? q0 : '', ar = b.around || [];
    if (typeof q0 !== 'string') { bmSince = bmSeen(); try { const d = new Date(), z = n => String(n).padStart(2, '0'); localStorage.setItem('vc-bmseen', `${z(d.getMonth() + 1)}/${z(d.getDate())}/${z(d.getFullYear() % 100)}`); } catch (e) {} }      // a new visit: New counts from the last one, and this one is kept
    const list = q => {
      if (!q) {
        let h = b.who ? (() => { const w = bmWaits(b).reduce((n, t) => n + t[1], 0); return `<div class="isg">${bmRow('data-bmai="1"', 'AI use', 'Most items first', w ? `<b class="bmn">${esc(plural(w, 'item'))} waiting</b>` : '')}</div>`; })() : '', eng = null;
        b.steps.forEach((s, k) => { if (s.engine !== eng) { h += `${eng === null ? '' : '</div>'}<p class="isarea">${esc(s.engine)}${s.job ? ' · ' + esc(s.job) : ''}</p><div class="isg">`; eng = s.engine; } h += bmRow(`data-bms="${k}"`, s.w, bmKinds(b, s.pieces), bmSide(b, s)); });
        h += `${eng === null ? '' : '</div>'}<p class="isarea">Around the steps</p><div class="isg">${ar.map((a, j) => bmRow(`data-bma="${j}"`, a.w, bmKinds(b, a.pieces), bmSide(b, a))).join('')}${b.types ? bmRow('data-bmt="1"', 'Item types', 'By kind of item', String(b.types.length)) : ''}</div>`;
        return h;
      }
      const hit = (x, s) => [x.name, x.kind, x.does, x.check || '', x.group || '', s.w, s.engine || '', x.files.join(' ')].join(' ').toLowerCase().includes(q);
      return b.steps.concat(ar).map(s => { const l = s.pieces.filter(i => hit(b.pieces[i], s)); return l.length ? `<p class="isarea">${esc(s.w)}</p><div class="isg">${l.map(i => bmPc(b, i)).join('')}</div>` : ''; }).join('') || '<p class="hint">Nothing matches.</p>';
    };
    const sw = BO(b) ? `<div class="seg pg2" id="bmsw" role="group" aria-label="Show">${[['order', 'Build order'], ['eng', 'Engines']].map(([k, n]) => `<button type="button" data-bmv="${k}" aria-pressed="${ordr === (k === 'order')}">${n}</button>`).join('')}</div>` : '';
    const ty = ordr && b.types && PG() ? PREF.get('bmty', '') : '', tyOk = (b.types || []).some(t => t.t === ty && pgT(ty)) ? ty : '';
    const shr = (() => { const s = SH(); if (!s) return ''; const n = s.pieces.filter(p => p.st === 'built').length; return `<div class="isg shr">${bmRow('data-shs="1"', 'Shared pieces', 'One tool, many item types', `${n} of ${s.pieces.length} built`)}</div>`; })();
    const h = ordr ? `${sw}${shr}${b.types && PG() ? `<label class="sr" for="boty">Item type</label><select class="txt pgsel bosl" id="boty"><option value="">All item types</option>${b.types.filter(t => pgT(t.t)).map(t => `<option${t.t === tyOk ? ' selected' : ''}>${esc(t.t)}</option>`).join('')}</select>` : ''}<div id="bol" class="pgl bml">${boList(b, tyOk)}</div>` : `${sw}${shr}<label class="sr" for="bmq">Search a piece</label><input class="txt pgq" id="bmq" type="search" placeholder="Search a piece" autocomplete="off" autocapitalize="off" value="${esc(q1)}"><div id="bml" class="pgl bml">${list(q1.trim().toLowerCase())}</div>`;
    VF.page('Diagram Design', h, () => { bmSince = 0; if (document.body.dataset.tab === 'docs') draw(); });
    if (ordr) $('pbody').scrollTop = typeof q0 === 'string' ? boTop : 0;
    const redo = () => { $('bol').innerHTML = boList(b, $('boty') ? $('boty').value : ''); };
    $('pbody').oninput = e => { if (e.target.id === 'boty') { PREF.set('bmty', e.target.value); return redo(); } if (e.target.id === 'bmq') $('bml').innerHTML = list(e.target.value.trim().toLowerCase()); };
    $('pbody').onclick = e => { const x = e.target.closest('button'); if (!x) return; const q = $('bmq') ? $('bmq').value : '', again = () => setTimeout(() => bmPage(q), 0);
      if (x.dataset.bmv) { PREF.set('bmv', x.dataset.bmv); boTop = 0; bmPage(''); const on = document.querySelector('#bmsw [aria-pressed="true"]'); if (on) on.focus({preventScroll: true}); return; }
      if (x.dataset.bof) { const w = x.dataset.bof; PREF.set('bo:' + w, PREF.get('bo:' + w, 1) ? 0 : 1); redo(); const f = [...$('bol').querySelectorAll('[data-bof]')].find(z => z.dataset.bof === w); if (f) f.focus({preventScroll: true}); return; }
      boTop = $('pbody').scrollTop;
      if (x.dataset.shs) return shPage(again); if (x.dataset.bosu) return setupPage(again); if (x.dataset.bmai) return bmAI(again); if (x.dataset.bms) return bmStep(+x.dataset.bms, again); if (x.dataset.bma) return bmStep(+x.dataset.bma, again, true); if (x.dataset.bmt) return bmTypes(again); if (x.dataset.bmp) return bmPiece(x.dataset.bmp, again); };
  }
  function bmStep(k, back, beside) {      // one step: its engine, what goes in, what comes out and its gate, then its pieces by name, in groups where the step has them, each with a bar when its count has a total. beside: one of the names around the steps (Tracking), which has no In, Out or Gate
    const b = BM(), s = b && (beside ? b.around || [] : b.steps)[k]; if (!s) return;
    const io = !beside && s.in && s.out ? `<div class="bmio">${lbl('In')}${bmPara(s.in)}${lbl('Out')}${bmPara(s.out)}${s.gate ? lbl('Gate') + bmPara(s.gate) : ''}</div>` : '';
    VF.page(s.w, `<div class="pgtop"><p class="hint">${esc((s.engine ? s.engine + ' · ' : '') + plural(s.pieces.length, 'piece'))}${b.who && s.by ? ' · ' + bmTag(s.tag || s.by) : ''}</p></div>${io}<div class="pgl bml">${bmGroups(b, s.pieces)}</div>`, back);
    $('pbody').oninput = null; $('pbody').onclick = e => { const x = e.target.closest('button'); if (x && x.dataset.bmp) bmPiece(x.dataset.bmp, () => setTimeout(() => bmStep(k, back, beside), 0)); };
  }
  function bmPiece(id, back) {      // one piece, read-only: every line is the stored data. Holds is a row to tap: it opens the names behind the count, with a bar when the count has a total
    // 12/28/26 (user, of this page: "Propose a design that is clearer, simple, and concise for this section We don't need to see the recency date of a particular component of an engine";
    // on the drawn page, "Proceed with this design implementation"): the kind stands under the name in the bar (as on the piece's row in the list), then one sentence and one card:
    // Engine (Where for a piece beside the steps), Holds, File. No Added row, no Step row (the page is opened from its step, and the engine is named), no line that explains the kind, no File heading.
    const b = BM(), x = b && b.pieces[id]; if (!x) return; const s = b.steps.find(z => z.w === x.step), c = x.count;
    const row = r => `<div class="act">${r[2] ? `<button type="button" class="acth rdy bmh" ${r[2]}>` : '<div class="acth rdy">'}<span class="m"><span class="dl"><span class="w">${esc(r[0])}</span><span class="r">${esc(r[1])}</span></span>${r[3] || ''}</span>${r[2] ? GO + '</button>' : '</div>'}</div>`;
    const kv = rows => `<div class="acts pgv pgkv">${rows.filter(r => r[1]).map(row).join('')}</div>`;
    const file = f => f.split('/').pop();
    let h = `<p class="rqst">${esc(x.does)}</p>`;
    h += kv([['Order', boWhen(b, id)], s ? ['Engine', s.engine] : ['Where', x.step], ['Done by', bmBy(b, x.by)], ['Target', x.to ? bmBy(b, x.to) : ''], ['Holds', bmHolds(c), c && (x.has || []).length ? 'data-bml="1"' : '', bmBar(c)], [x.files.length === 1 ? 'File' : 'Files', x.files.map(file).join(', ')]]);
    if (x.check) h += lbl('Check') + bmPara(x.check);
    if (x.ai) h += lbl('AI') + bmPara(x.ai) + (x.less ? lbl('Removed by') + bmPara(x.less) : '');
    if (x.to) h += lbl('Target') + bmPara(x.how) + (x.waits ? lbl('Waits on') + bmPara(x.waits) : '');      // where the piece should be, what gets it there and what it waits on (12/29/26)
    const o = BO(b), at = o ? o.seq.indexOf(id) : -1, oth = i => o.no[i] !== o.no[id], pv = at > 0 ? o.seq.slice(0, at).reverse().find(oth) || '' : '', nx = at >= 0 ? o.seq.slice(at).find(oth) || '' : '';      // the pieces before and after it in the order they run, so the whole build can be walked from here (12/30/26); Back still returns to where the page was opened from
    if (pv || nx) h += `<div class="bonv">${pv ? `<button type="button" class="btn alt" data-bon="${esc(pv)}" aria-label="Before: ${esc(o.no[pv] + ' ' + b.pieces[pv].name)}">‹ ${esc(o.no[pv])}</button>` : ''}${nx ? `<button type="button" class="btn" data-bon="${esc(nx)}">Next: ${esc(o.no[nx] + ' ' + b.pieces[nx].name)} ›</button>` : ''}</div>`;
    VF.page(x.name, h, back); $('pt').innerHTML = `${esc(x.name)}<small class="ptk">${esc(x.kind)}</small>`; $('pbody').oninput = null;
    $('pbody').onclick = e => { const n = e.target.closest('[data-bon]'); if (n) return bmPiece(n.dataset.bon, back); if (e.target.closest('[data-bml]')) bmList(id, () => setTimeout(() => bmPiece(id, back), 0)); };
  }
  function bmList(id, back) {      // the names behind a piece's count: with a total, the ones that have it (checked) and the ones that do not yet; without one, the plain list
    const b = BM(), x = b && b.pieces[id], c = x && x.count; if (!c) return; const has = x.has || [], lack = x.lack || [];
    const rows = (l, ok) => `<div class="acts pgv pgkv bmls">${l.map(n => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="r">${esc(n)}</span>${ok ? '<span class="w bmok" role="img" aria-label="Has it">✓</span>' : ''}</span></span></div></div>`).join('')}</div>`;
    let h = `<div class="pgtop"><p class="hint">${esc(bmHolds(c))}</p>${bmBar(c)}</div>`;
    h += c.of != null ? lbl(c.yes || 'Has it') + rows(has, true) + (lack.length ? lbl(c.no || 'Not yet') + rows(lack, false) : '') : rows(has, false);
    VF.page(x.name, h, back); $('pbody').oninput = null; $('pbody').onclick = null;
  }
  function bmAI(back) {      // AI use: where AI still does the work, most items first, each with what would remove it. Read-only; rows open the item type's progress or the piece's own page
    const b = BM(); if (!b || !b.who) return; const again = () => setTimeout(() => bmAI(back), 0), wt = bmWaits(b), W = wt.reduce((n, t) => n + t[1], 0), ids = Object.keys(b.pieces);
    const flat = (w, f, r) => `<div class="act"><div class="acth rdy"><span class="m"><span class="w">${esc(w)}</span>${f ? `<span class="f">${esc(f)}</span>` : ''}</span>${r ? `<span class="r">${esc(r)}</span>` : ''}</div></div>`;
    const tRow = (t, n, sub, word) => bmRow(`data-bmty="${esc(t)}"`, t, sub, `<b class="bmn">${esc(plural(n, 'item'))}${word ? ' ' + word : ''}</b>`);
    let h = `<div class="pgtop"><p class="hint">${W ? esc(plural(W, 'item')) + ' wait on an AI read' : 'No item waits on an AI read'}</p></div><div class="pgl bml">`;
    // Target (12/29/26; user: "Propose a design to improve this engine architecture with finding which parts should be programmed, used with AI, or AI"; "The vision here is preserving
    // speed and accuracy"; on the drawn screen, "Proceed with this design"): the pieces that are not yet done the way they should be, each with who does it now and who should (pieces.json
    // `to`, made by build_map.py as `targets`), how far it is (its goal count, with a bar) or what it waits on. A piece that reaches its target leaves the list by itself: the data no longer names it.
    const tg = (b.targets || []).filter(i => b.pieces[i] && b.pieces[i].to);
    if (tg.length) h += `<p class="isarea">Target</p><div class="isg">${tg.map(i => { const x = b.pieces[i], g = x.goal, far = g && g.of != null;
      return bmRow(`data-bmp="${esc(i)}"`, x.name, x.step + (far ? ` · ${g.n} of ${g.of} ${g.word}` : x.waits ? ' · waits on the owner' : ''), `<b class="bmn">${esc(bmBy(b, x.by))}</b> → ${esc(bmBy(b, x.to))}`, far ? pgBar(g.n, g.of) : ''); }).join('')}</div>`;
    if (wt.length) h += `<p class="isarea">Next to automate</p><div class="isg">${tRow(wt[0][0], wt[0][1], 'Values · a plan reader removes it', '')}</div>`;
    ids.filter(i => b.pieces[i].by === 'ai').forEach(i => { const x = b.pieces[i]; h += `<p class="isarea">${esc(x.step)} · ${esc(bmBy(b, 'ai'))}, every item</p><div class="isg">${bmPc(b, i)}${wt.map(t => tRow(t[0], t[1], 'Values', 'waiting')).join('')}</div>`; });
    const hl = ids.filter(i => b.pieces[i].by === 'ai_helps');
    if (hl.length) h += `<p class="isarea">${esc(bmBy(b, 'ai_helps'))}, only where a program cannot</p><div class="isg">${hl.map(i => { const x = b.pieces[i]; return bmRow(`data-bmp="${esc(i)}"`, x.name, x.step, ''); }).join('')}</div>`;
    h += '</div>';
    const bt = typeof VF !== 'undefined' && VF.buildTimes ? VF.buildTimes() : null, one = (w, t) => flat(w, t && t.n ? 'Middle of ' + plural(t.n, 'build') : 'No build on record yet', t && t.n ? t.min + ' min' : '');
    if (bt) h += lbl('Build time') + `<div class="acts pgv pgkv">${one('From stored values', bt.record)}${one('AI reads the plans', bt.read)}</div>`;
    if ((b.outside || []).length) h += lbl('Outside the build steps') + `<div class="acts pgv pgkv">${b.outside.map(o => flat(o.name, o.does + ' ' + o.less, '')).join('')}</div>`;
    VF.page('AI use', h, back); $('pbody').oninput = null;
    $('pbody').onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.bmty && pgT(x.dataset.bmty)) return progress(x.dataset.bmty, undefined, again); if (x.dataset.bmp) return bmPiece(x.dataset.bmp, again); };
  }
  function bmTypes(back) {      // every item type under its kind of item (numbered, run, segment, place), each with whether a program reads it from the plans and whether it has a recipe: one line for every item, by kind of item
    const b = BM(); if (!b || !b.types) return; const yn = (on, yes, no) => on ? `<span class="bmy">${yes} ✓</span>` : `<span class="bmno">${no}</span>`;
    const h = `<div class="pgtop"><p class="hint">${esc(plural(b.types.length, 'item type'))} · by kind of item</p></div>` + (b.item_kinds || []).map(([key, label, what]) => { const l = b.types.filter(t => t.kind === key);
      return l.length ? `${lbl(label)}${what ? `<p class="hint bmkd">${esc(what)}</p>` : ''}<div class="acts pgv pgkv bmls bmty">${l.map(t => `<div class="act"><button type="button" class="acth" data-bmtn="${esc(t.t)}"><span class="m"><span class="dl"><span class="r">${esc(t.t)}</span><span class="w">${yn(t.reader, 'Reader', 'No reader')} · ${yn(t.recipe, 'Recipe', 'No recipe')}</span></span></span>${GO}</button></div>`).join('')}</div>` : ''; }).join('');
    VF.page('Item types', h, back); $('pbody').oninput = null; $('pbody').onclick = e => { const x = e.target.closest('[data-bmtn]'); if (x && ND(x.dataset.bmtn)) ndPage(x.dataset.bmtn, () => setTimeout(() => bmTypes(back), 0)); };      // a type opens its Needs: the pieces its kind picks (12/30/26)
  }
  // ---- Design updates (12/28/26; since 12/29/26 on the shared rules, user: a rule change on every diagram "without having to rebuild"; "I want this to happen automatically"; on the drawn screen,
  // "Proceed with this full design implementation"): the fourth row of Progress. A diagram is its own facts; how it looks and what it says come from the one page code and rule book the app holds (today.json
  // proj.page, proj.rules), so Look and Wording are current for every diagram that is tied to them. Shape (stages, parts, geometry) and the stage sheets carry the version they were made with (the
  // record's `design`, VF.designs()), compared here with the engine's (proj.design). Nothing is typed or remembered. A diagram a check stopped keeps the last good rules and shows the check's own words.
  // Read-only: everything runs with no one in the app. No "What changed" list here (user, 12/28/26: "This is not needed").
  const DZ = () => { const p = PJ(); return p && p.design && p.design.page && p.design.build ? p.design : null; }, DZL = ['page', 'build', 'print'], DZS = {page: 'rule book', print: 'stage sheets', build: 'shape'};
  const dzV = (z, c, l) => l === 'page' ? z.page : l === 'print' ? z.print : z.build[(c.design || {}).recipe] || '';
  const dzOk = (z, c) => { const d = c.design || {}; return {page: d.page === 'shared', print: c.sheets === 0 || (!!d.print && d.print === z.print), build: !!d.recipe && !!z.build[d.recipe] && d.build === z.build[d.recipe]}; };
  const dzHeld = (z, c, l) => { const h = ((c.design || {}).held || {})[l]; return h && h.v === dzV(z, c, l) ? h : null; };
  /*dzSum*/ function dzSum(z, list) {      // the counts and the diagrams behind, from the versions and the diagrams' stamps alone; a diagram is current when its rules and shape are: its paper follows by itself
    const n = list.length, per = {page: 0, print: 0, build: 0}, behind = []; let cur = 0, paper = 0;
    for (const c of list) { const ok = dzOk(z, c); DZL.forEach(l => { if (ok[l]) per[l]++; }); if (c.sheets !== 0) paper++; if (ok.page && ok.build) cur++;
      const off = DZL.filter(l => !ok[l]); if (!off.length) continue; const held = off.map(l => dzHeld(z, c, l)).find(Boolean); if (!held && ok.page && ok.build) continue;
      behind.push({key: c.key, title: c.title, type: c.type, off, why: held ? held.why : !c.design ? 'Not checked against the rules yet' : 'Waiting for the update: ' + off.map(l => DZS[l]).join(', '), held: !!held}); }
    behind.sort((a, b) => (b.held - a.held) || a.title.localeCompare(b.title, undefined, {numeric: true}));
    return {n, cur, per, behind, paper, printed: paper - (n - per.print)};
  } /*end dzSum*/
  const dzList = () => typeof VF !== 'undefined' && VF.designs ? VF.designs() : [];
  const dzRun = z => typeof VF !== 'undefined' && VF.on && VF.on() ? VF.openRqs().find(x => x.item === (z.ask || 'Design update')) : null;
  function dzLine() { const z = DZ(), l = dzList(); if (!z || !l.length) return ''; const t = dzSum(z, l), run = dzRun(z); return line('data-dz="1"', 'Design updates', `${t.cur} of ${t.n}`, run ? 'updating' : t.behind.length ? `${t.behind.length} behind` : '', pgBar(t.cur, t.n)); }
  // ---- Plan Walk (12/30/26; user: "where can i see the progress of this plan view feature and it's components on this application? Where do you recommend i track this
  // information"; on the drawn row and page, "Proceed"): one row under Progress and its page. The steps of the work are the project's own list (planwalk_in.json steps);
  // each stretch's counts are what the layout data holds (planwalk.json, made by tools/planwalk/layout_read.py): today.json proj.planwalk. Nothing is typed, nothing is
  // counted twice: the plan on Verify draws from the same file. PLAN_WALK.md keeps the design.
  const PW = () => { const p = PJ(); return p && p.planwalk && p.planwalk.stretches ? p.planwalk : null; };
  const pwSta = s => { const p = Math.round(s); return `${Math.floor(p / 100)}+${String(p % 100).padStart(2, '0')}`; };
  function pwLine() { const w = PW(); if (!w) return ''; const st = w.steps || [], cur = Math.min(st.length, st.filter(x => x[1] === 'done').length + 1), a = w.stretches.reduce((n, x) => n + x.offsets, 0), N = w.stretches.reduce((n, x) => n + x.items, 0); return line('data-pw="1"', 'Plan Walk', st.length ? `Step ${cur} of ${st.length}` : '', `${a} of ${N} located`, pgBar(a, N)); }
  function pwPage() {
    const w = PW(); if (!w) return; const row = (k, v) => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">${esc(k)}</span><span class="r">${esc(v)}</span></span></span></div></div>`;
    let h = lbl('Steps') + `<div class="acts pgv">${(w.steps || []).map((x, i) => `<div class="act"><div class="acth rdy"><span class="m"><span class="w">${i + 1} · ${esc(x[0])}</span><span class="f">${esc(x[1] === 'done' ? 'Done' + (x[2] ? ' ' + x[2] : '') : x[1] === 'now' ? 'In progress' : 'Not started')}</span></span>${x[1] === 'done' ? READ : x[1] === 'now' ? WARN.replace('Needs someone', 'In progress').replace('>!<', '>…<') : OFF}</div></div>`).join('')}</div>`;
    const d = w.drawn; if (d) h += lbl('Whole project') + `<div class="acts pgv">${row('Drawn on Plan Walk', `${d.drawn} of ${d.located} located`)}${row('Shape read from its sheet', d.by_sheet)}${row('Straight between its begin and end', d.straight)}${row('Marked at one end', d.mark)}</div>`;      // 12/31/26: every located item is drawn, on every line
    for (const x of w.stretches) h += lbl(`${x.name} · "${x.line}" ${pwSta(x.beg)} to ${pwSta(x.end)}`) + `<div class="acts pgv">${row('Lane lines', x.lanes ? 'Read' : 'Not read')}${row('Stations', `${x.items} of ${x.items}`)}${row('Offsets', `${x.offsets} of ${x.items}`)}${row('Finished sizes', `${x.sizes} of ${x.items}`)}${row('Location and size shared with the diagram', `${x.items} of ${x.items}`)}</div>` + (x.waiting.length ? lbl('Still to read from the plans') + `<div class="isg pgshl">${x.waiting.map(t => `<div class="isf pgi"><span><span class="pgw"><b>${esc(t)}</b></span></span></div>`).join('')}</div>` : '');
    VF.page('Plan Walk', h, () => { if (document.body.dataset.tab === 'docs') draw(); }); $('pbody').oninput = null; $('pbody').onclick = null;
  }
  function dzPage() {
    const z = DZ(), l = dzList(); if (!z) return; const t = dzSum(z, l), run = dzRun(z);
    const row = (w, s, r) => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">${esc(w)}</span><span class="r">${esc(r)}</span></span><small class="dzs">${esc(s)}</small></span></div></div>`;
    let h = `<div class="pgtop"><p class="hint">${esc(t.n ? `${t.cur} of ${t.n} diagrams on the current rules` : 'The diagrams are read when the app has a signal.')}${run ? ` · <b class="bmn">${esc(run.msg || 'Updating')}</b>` : ''}</p>${t.n ? pgBar(t.cur, t.n) : ''}</div>`;
    if (t.n) h += lbl('Current rules') + `<div class="acts pgv">${row('Look', 'Layout, colors, dimension style', `${t.per.page} of ${t.n}`)}${row('Wording', 'Stage names, requirements', `${t.per.page} of ${t.n}`)}${row('Shape', 'Stages, parts, geometry', `${t.per.build} of ${t.n}`)}${t.paper ? row('Stage sheets', 'Printed in the background', `${t.printed} of ${t.paper}`) : ''}</div>`;
    h += lbl(`On the last good rules${t.behind.length ? ` · ${t.behind.length}` : ''}`) + (t.behind.length ? `<div class="isg pgshl dzb">${t.behind.map(b => `<div class="isf pgi"><span><span class="pgw"><b>${esc(b.title)}</b></span><small${b.held ? ' class="dzh"' : ''}>${esc(b.why)}</small></span></div>`).join('')}</div>` : '<p class="hint">None</p>');
    VF.page('Design updates', h, () => { if (document.body.dataset.tab === 'docs') draw(); }); $('pbody').oninput = null; $('pbody').onclick = null;
  }
  // ---- Diagrams (prepare at import, Phase 0, 12/25/26): what the batch builder knows about every item the plans list (today.json proj.prepare, tools/batch/prepare.py):
  // how many diagrams are ready, how many it can prepare by itself, how many need someone and why. "Prepare all diagrams" is the one approval for all of them (the rule of
  // 12/23/26, a build only on the inspector's tap, stays: one tap for the import, not one per item); the builder then prepares the queue with no one in the chat. The button is
  // only there when there is something to prepare. Since 12/26/26 the page is the progress of every item type (below): one line and one bar, the types still to build
  // with what is next, the fully built types folded; the count cells and the list of reasons are gone (each reason is on its item type's screen as what to do). ----
  const PREPALL = 'Prepare all diagrams', PP = () => { const p = PJ(); return p && p.prepare ? p.prepare : null; }, prepRq = () => VF.on() ? VF.openRqs().find(x => x.item === PREPALL) : null;
  function prepRow() { const p = PP(); if (!p) return ''; const t = p.totals, g = PG(), w = (t.preparing || 0) + (t.needs || 0); const nu = p.types.filter(pgOff).length; return line('data-pp="1"', 'Diagrams', `${t.ready} of ${t.total}`, prepRq() ? `preparing ${t.preparing}` : w ? `${w} waiting` : '', (g ? pgBar(g.totals.built, g.totals.total) : '') + (nu ? `<span class="pgnr"><i></i>${plural(nu, 'item type')} not read</span>` : '')); }
  // Since 12/26/26 (user: "Organize Diagrams in the same design as the diagrams section of this application for the documents section"; "Proceed with this design
  // implementation. Add a search item bar on top similar to the one on the diagram section of this application as well") the page follows the Diagrams tab: a search box,
  // then every item type under the Diagrams tab's own headings and in its order (FAMS), each row with the type's picture, its name, its bar and its count. The fully
  // built types sit in their groups ("All built"); the folded line and the "Next:" line are gone (what is next is on the type's own screen). A search lists the item
  // types and the items that match, each item under its type; an item opens as it does on the Diagrams tab (its diagram, or its requirements page).
  const pgRows = () => typeof isRows === 'function' ? isRows() : [], pgAt = r => { const v = r && typeof sOrd === 'function' ? sOrd(r) : null; return v == null ? 1e9 : v; };
  const pgLoc = r => { const v = r && typeof sOrd === 'function' ? sOrd(r) : null; return v == null || typeof GPS === 'undefined' || !GPS ? (r && r.line && r.line !== 'A' ? 'Ramps' : 'Other') : GPS.areaOf(v); };      // the Diagrams tab's locations: the cross-street stretch, else Ramps or Other
  const pgPic = (t, rows) => { const it = (rows.filter(r => r.type === t && r.it && r.it.stages && r.it.stages.length).sort((a, b) => pgAt(a) - pgAt(b) || a.key.localeCompare(b.key))[0] || {}).it; return `<span class="sth"${it ? ` data-s3="${esc(it.key)}|${it.stages.length - 1}"` : ''}>${typeof TYPEICON === 'string' ? TYPEICON : ''}</span>`; };      // the picture the Diagrams tab shows for the type
  // a progress item is matched to its row of the Diagrams tab by its type and name (the app's copy of the progress carries the item's name, not its key)
  // The row of the Diagrams tab that an item of the progress data is: by its title, or by its diagram's key (12/27/26: a JPCP stretch is listed as "JPCP · 4th St SB loop on-ramp" and its diagram is titled
  // "JPCP FR6 43+73 to 58+54", so it read "Built. Its diagram is not on this device yet." and its RFI points could not be answered from its screen)
  // Many items of a type have one name ("HMA dike (Type C)", 12/27/26: every one showed the first one's station and opened it), so an item is known by its name and its station.
  const pgId = i => i.sta ? `${i.t} @ ${i.sta}` : i.t, pgIt = (type, id) => { const l = (pgT(type) || {}).items || []; return l.find(z => pgId(z) === id) || l.find(z => z.t === id); };
  const pgMatch = (rows, it, id) => { const ks = (it && it.k) || [], nm = it ? it.t : id, same = rows.filter(x => x.title === nm); return rows.find(x => ks.includes(x.key)) || (same.length > 1 && it && it.sta ? same.find(x => (x.sub || '').includes(it.sta)) : null) || same[0]; };
  const pgRowOf = (type, id) => pgMatch(pgRows().filter(x => x.type === type), pgIt(type, id), id);
  const pgOpen = id => { const [type, name] = id.split('|'), r = pgRowOf(type, name); if (!r) return false; VF.page('', '', null); VF.closePage(); location.hash = 'diagrams'; setTimeout(() => r.it ? openItem(r.key) : typeof reqPage === 'function' && reqPage(r.key), 0); return true; };
  const pgItem = (type, i, sub) => `<button type="button" class="isf pgi" data-pgi="${esc(type + '|' + pgId(i))}"><span><b>${esc(i.t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><i aria-hidden="true">›</i></button>`;
  function prepare(q0) {
    const p = PP(); if (!p) return; const t = p.totals, rq = prepRq(), g = PG(), rows = pgRows(), q1 = typeof q0 === 'string' ? q0 : '';
    const fams = typeof FAMS !== 'undefined' ? FAMS : [], known = new Set(fams.flatMap(([, l]) => l.map(x => x[0]))), rest = p.types.filter(x => !known.has(x.type)).map(x => [x.type, x.type]);
    const tr = x => `<button type="button" class="isf pgf" data-ppt="${esc(x.type)}">${pgPic(x.type, rows)}<span><span class="pgw"><b>${esc(famN(x.type))}</b><span class="pgn">${pgCnt(x.ready, x.total, pgOpenEnd(x.type, x.ready, x.total, pgOff(x)))}</span></span>${pgBarX(x.ready, x.total, pgOpenEnd(x.type, x.ready, x.total, pgOff(x)))}${pgOff(x) ? PNR : pgShort(x.type) ? SHO : ''}</span><i aria-hidden="true">›</i></button>`;
    const list = q => {
      const grp = (name, l) => l.length ? `<p class="isarea">${esc(name)}</p><div class="isg">${l.join('')}</div>` : '';
      if (!q) return [...fams, ['Other', rest]].map(([name, l]) => grp(name, l.map(([k]) => p.types.find(x => x.type === k)).filter(Boolean).map(tr))).join('') + grp('Found on the bid item list', bidOpen().map(([n, c]) => `<button type="button" class="isf pgi" data-ppb="1"><span><span class="pgw"><b>${esc(n)}</b><span class="pgn">${plural(c, 'bid item')}</span></span></span><i aria-hidden="true">›</i></button>`));
      const ty = p.types.filter(x => famN(x.type).toLowerCase().includes(q) || x.type.toLowerCase().includes(q)); let h = grp('Item types', ty.map(tr)), n = 0;
      for (const x of g ? g.types.slice().sort((a, b) => famN(a.type).localeCompare(famN(b.type))) : []) {
        const hit = x.items.filter(i => (i.t + ' ' + (i.sta || '') + ' ' + i.r.filter(Boolean).join(' ')).toLowerCase().includes(q)).slice(0, Math.max(0, 60 - n)); n += hit.length;
        h += grp(famN(x.type), hit.map(i => pgItem(x.type, i, [i.sta, [...new Set(i.r.filter(Boolean))][0] || (i.s[g.steps.indexOf('Built')] ? 'Built' : '')].filter(Boolean).join(' · '))));
      }
      return h || '<p class="hint">Nothing matches.</p>';
    };
    let h = `<label class="sr" for="ppq">Search an item</label><input class="txt pgq" id="ppq" type="search" placeholder="Search an item" autocomplete="off" autocapitalize="off" value="${esc(q1)}">`;
    const nu = p.types.filter(pgOff).length;
    h += `<div class="pgtop"><p class="hint">${t.ready} of ${t.total} built${t.preparing ? ` · ${t.preparing} to prepare` : ''}${nu ? ` · ${plural(nu, 'item type')} not read from the plans` : ''}${setupSay() ? ` · <b class="bmn">${esc(setupSay())}</b>` : ''}</p>${pgBar(t.ready, t.total)}</div>`;
    if (rq) h += `<p class="hint pgtop">Preparing ${t.preparing} diagram${t.preparing === 1 ? '' : 's'}. Each one shows under Ready on the Diagrams tab when it is done.</p>`;
    else if (t.preparing && VF.on()) h += `<button type="button" class="btn pbw" data-ppgo="1">Prepare all diagrams · ${t.preparing}</button><p class="hint pgtop">One approval for all ${t.preparing}. They are prepared without you, in the order of the plans, south to north.</p>`;
    if (VF.on() && everyRq()) h += `<p class="hint pgtop">Preparing everything. Each item type shows where its job stands.</p>`;
    else if (VF.on() && everyN() && !rq) h += `<button type="button" class="btn pbw" data-pego="1">Prepare everything</button><p class="hint pgtop">${plural(everyN(), 'job')} for the builder, most diagrams first, then the diagrams. Three pilots of each new item type wait for your look.</p>`;
    h += `<div id="ppnx">${q1.trim() ? '' : nxList()}</div><div id="ppl" class="pgl">${list(q1.trim().toLowerCase())}</div><p class="hint" style="margin-top:12px">List made ${esc(p.made)}${p.approval ? ` · approved ${esc(p.approval.at || '')}` : ''}</p>`;
    VF.page('Diagrams', h, () => { if (document.body.dataset.tab === 'docs') draw(); });
    const fill = () => { if (typeof s3Fill === 'function') s3Fill($('ppl')); }; fill();
    $('pbody').oninput = e => { if (e.target.id === 'ppq') { $('ppnx').innerHTML = e.target.value.trim() ? '' : nxList(); $('ppl').innerHTML = list(e.target.value.trim().toLowerCase()); fill(); } };
    $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return; const q = $('ppq') ? $('ppq').value : '', nx = b.closest('[data-nxt]');
      if (nx && jobTap(nx.dataset.nxt, b, () => setTimeout(() => prepare(q), 0))) return;
      if (b.dataset.pego) { b.disabled = true; return everyGo('Sent from Documents (Prepare everything).').then(() => prepare(q)).catch(() => { b.disabled = false; }); }
      if (b.dataset.ppgo) { b.disabled = true; return VF.newBuild(PREPALL, '', 'Sent from Documents (Prepare all diagrams).').then(() => prepare(q)).catch(() => { b.disabled = false; }); }
      if (b.dataset.pgi) return pgOpen(b.dataset.pgi);
      if (b.dataset.ppb) return bidPage(1, () => setTimeout(() => prepare(q), 0));
      if (b.dataset.ppt && pgT(b.dataset.ppt)) return progress(b.dataset.ppt, q);
      if (b.dataset.ppt && typeof openFam === 'function') { VF.closePage(); location.hash = 'diagrams'; setTimeout(() => openFam(b.dataset.ppt), 0); } };
  }
  // ---- Progress (12/26/26; user: "Is there a way we can track the progress of every construction item I want to see exactly what has already been done ... and what is
  // waiting"; "I want this progress bar to be scalabale to all construction items"; "Make this design clean, simple, and concise"; "I want this design to be more simple
  // and concise for tracking with more detail on how to resolve each item type"; "do you think we can merge the 5 step counts with this design proposal to keep everything
  // organized and concise"; "Are there any more progress rows you recommend we add?"; "Proceed with this design implementation"). The same steps for every item type,
  // counted by tools/batch/progress.py from the item list, the requirement library, the item records, the diagrams in the app and the RFI register (today.json
  // proj.progress), never typed: Listed, Requirements ready, Located, Values read, Recipe covers it, Built, RFI points settled.
  //   Diagrams: one line and one bar (built of all), then every item type that still has diagrams to build with its bar and "Next: ..." (the first thing to do, in build
  //   order); the item types that are fully built fold into one line, which opens them.
  //   An item type: its steps as headings with their counts, always in the order a full diagram is built (user, 12/26/26: "Makesure the progress is always listed in the
  //   chronological order of how the full construction item diagram is built"), and under each step what to do about the items that wait on it: what, who, how many items
  //   (or "1 job" for one piece of work for the whole type). The orange dot is on a row where the inspector has a part (a decision, a field reading, sending an RFI). A
  //   step with nothing waiting is one line with a check; Located and Values read say "Not tracked yet" on a type that is not on the Item Value Engine, and the row under
  //   them is the job that starts the tracking. The words come from tools/batch/resolutions.json, the same table for every item type.
  //   A row opens its items, south to north, each with its station and its reason. No legend, no squares, no page per item. ----
  const PG = () => { const p = PJ(); return p && p.progress && p.progress.types ? p.progress : null; }, pgT = t => { const p = PG(); return p ? p.types.find(x => x.type === t) : null; };
  const pgOrd = () => { const p = PG(), n = (p.steps || []).length; return p.order && p.order.length === n ? p.order : Array.from({length: n}, (z, k) => k); };      // the order the steps are shown in (progress.json order, 12/28/26: Requirements first, so each engine's steps sit together); the data keeps its positions
  const pgW = k => { const p = PG(); return (p.words || p.steps)[k]; }, RECS = 4, DIAS = 5, ASKS = 6, TOWORK = 'answered, to work in';      // the one word of a step (progress.json words); the steps the screens treat on their own: Recipe, Diagram, RFI
  const pct = (a, n) => n ? Math.round(1000 * a / n) / 10 : 0, famN = t => typeof famName === 'function' ? famName(t) : t, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  // Plans not read (user, 12/26/26, on "JPCP · All built" with two diagrams built and the plans never read: "this is wrong ... I don't want false information on the
  // application like this"): an item type whose items were never listed from the plans (prepare.json and progress.json, listed: false) holds only the diagrams already
  // built, so nobody knows how many it has. It never reads "All built" or "N of N" and its bar is never full: the count is "N built", with "Plans not read" under a bar that ends
  // in the dashed rest of the Diagrams tab; its Listed step reads "Plans not read" and opens the one job that lists its items. pgCnt and pgBarX are the only places a
  // type's count and bar are written (tests/progress_views_check.py stops "All built" anywhere else).
  const pgOff = x => !!x && x.listed === false, pgCnt = (a, n, off) => off ? `${a} built` : a >= n ? 'All built' : `${a} of ${n}`;
  const PNR = '<span class="pgnr"><i></i>Not read</span>';      // the Diagrams tab's own line and dashed mark (.isnr), under the bar of a row
  // Is every item of the type found on the plans? (tools/facts/items.py; user, 12/27/26: "Identifying Items under an item type is extremely important"; "Proceed with this proposed design
  // implementation"): one word, Proven, Short or Not read. The Items row has a check only when the list is proven, and a type whose list is short is never "All built".
  const pgProof = t => { const x = pgT(t); return (x && x.proof) || null; }, pgShort = t => (pgProof(t) || {}).word === 'Short', pgOpenEnd = (t, a, n, off) => off || a >= n && pgShort(t);
  const SHO = '<span class="pgnr"><i></i>Items short</span>';
  const pgBarX = (a, n, off) => off ? `<span class="pgb pgo" aria-hidden="true">${a ? '<i></i>' : ''}<b></b></span>` : pgBar(a, n);
  const pgBar = (a, n) => `<span class="pgb" aria-hidden="true"><i style="width:${pct(a, n)}%"></i></span>`, YOU = '<span class="pgy" role="img" aria-label="Needs you"></span>';
  // Item type jobs (12/30/26; user: "i agree that we should build from the app"; "Proceed with your recommendation for this implementation"): a row the cloud builder does for
  // the whole item type (progress.json todo, go; tools/jobs/jobs.json) has a Start button, on the type's screen under its step and on the row's own list. The tap is the request
  // "Item type job: <type> · <row>". After the three pilots of a type's first run the row "Look at the three pilots" has "Build the rest", the request "Build the rest: <type>".
  // The line says where the request stands in one word (Waiting, Working, Needs you, Done) with the builder's own words; Stop while it waits or works. Nothing is typed here.
  // Prepare everything (12/30/26, the same go-ahead; the proposal: "The import starts everything"): one request for every job the builder can do and every diagram that can then be built
  // (CLOUD_BUILDER.md, Prepare everything). Sent by the Import sheet when its switch "Prepare diagrams" is on (kept on the phone, on at first), and by the button on Diagrams.
  const EVERY = 'Prepare everything', everyRq = () => VF.on() ? VF.openRqs().find(x => x.item === EVERY) : null, everyN = () => { const g = PG(); return g ? g.types.reduce((n, x) => n + (x.todo || []).filter(t => t.go && t.go !== 'look').length, 0) : 0; };
  const everyGo = why => VF.on() ? VF.newBuild(EVERY, '', why) : Promise.resolve('');
  const JOBRQ = 'Item type job: ', RESTRQ = 'Build the rest: ', jobItem = (type, t) => (t.go === 'look' ? RESTRQ + type : `${JOBRQ}${type} · ${t.do}`).slice(0, 120);
  const jobRq = (type, t) => { if (!VF.on() || !VF.allRqs) return null; const it = jobItem(type, t), end = t.sh ? ' · ' + t.do : ''; return VF.allRqs().filter(x => (x.item === it || end && x.item.startsWith(JOBRQ) && x.item.endsWith(end)) && x.status !== 'cancelled' && !(x.status === 'ready' && Date.now() - (x.upd || x.at) > 6 * 36e5)).sort((a, b) => (b.upd || b.at) - (a.upd || a.at))[0] || null; };      // a finished job whose row is still there after six hours can be started again
  function jobLine(type, j, of) {      // of: the row under Next says which item types and how many items instead of '1 job'
    const x = pgT(type), t = x && (x.todo || [])[j]; if (!t || !t.go) return '';
    const rq = jobRq(type, t), st = rq ? rq.status : '', look = t.go === 'look', open = ['phone', 'new', 'building', 'waiting for Mac'].includes(st);
    const word = !rq ? '' : st === 'building' ? 'Working' : st === 'needs info' ? 'Needs you' : st === 'ready' ? 'Done' : 'Waiting';
    const f = rq ? [word, ['building', 'needs info', 'ready'].includes(st) && rq.msg ? rq.msg.slice(0, 160) : ''].filter(Boolean).join(' · ') : look ? t.who : of || `${t.job ? '1 job' : plural(t.n, 'item')}${VF.on() ? '' : ' · ' + t.who}`;
    const btn = !VF.on() ? '' : open ? `<button type="button" class="btn sm stp" data-jstop="${esc(rq.id)}" data-jt="${esc(t.do)}">Stop</button>` : st === 'needs info' ? `<button type="button" class="btn sm" data-jans="1">Answer</button>` : rq ? '' : `<button type="button" class="btn sm" data-jgo="${j}">${look ? `Build the rest · ${t.n}` : 'Start'}</button>`;
    return `<div class="act pgjob"><div class="acth"><span class="m"><span class="w">${look || st === 'needs info' ? YOU : ''}${esc(t.do)}</span><span class="f">${esc(f)}</span></span>${btn}</div></div>`;
  }
  function jobTap(type, b, again) {      // true when the tap was on a job's line
    const d = b.dataset; if (d.jans) { VF.request(); return true; }
    if (d.jstop) { VF.stopAsk(d.jstop, d.jt); const D = document.querySelector('dialog.stopd'); if (D) D.addEventListener('close', again); return true; }
    if (d.jgo === undefined) return false;
    const x = pgT(type), t = x && (x.todo || [])[+d.jgo]; if (!t || !t.go) return true; b.disabled = true;
    VF.newBuild(jobItem(type, t), '', t.go === 'look' ? `Sent from Documents (${type}): the inspector looked at the three pilots. Build the rest of the item type.` : `Sent from Documents (${type}): do this job for the whole item type (CLOUD_BUILDER.md, An item type job).`).then(again).catch(() => { b.disabled = false; });
    return true;
  }
  function progress(type, all, ret) {      // ret: where Back goes when the screen was not opened from the list of item types (AI use, 12/29/26)
    const x = pgT(type), p = PG(); if (!x) return; const me = () => setTimeout(() => progress(type, all, ret), 0), bt = ((BM() || {}).types || []).find(t => t.t === type), byAI = !!(BM() || {}).who && !!bt && !bt.values; const bi = p.steps.indexOf('Built'), todo = (x.todo || []).map((t, j) => [t, j]);
    let h = `<div class="pgtop pgpin"><p class="hint">${pgOff(x) ? `${x.n[bi]} built · not read from the plans` : `${x.n[bi]} of ${x.total} built`}</p>${pgBarX(x.n[bi], x.total, pgOff(x))}</div>`;      // pinned while the steps scroll, as the bar of an open type on the Diagrams tab
    // One word per row (user, 12/26/26 evening: "notice how the progress rows have a lot of bluff and aren't straight to the point. Propose a design for one word descriptions of the
    // progress"; "Should we merge the two?" of the recipe step and the recipe row; on the drawn screens, "Proceed with this design implementation"): Items, Requirements, Location, Values,
    // Recipe, Diagram, always in the order a diagram is built, each with what is left ("2 left") or a check when nothing is. RFI is its own card with its open points: it holds no diagram
    // back. The recipe and its parts are inside Recipe; the built diagrams are the Done list of Diagram, so there is no "Open diagrams" row. The words are data (progress.json words).
    // Needs (12/30/26; user: "So essentially the project setup will fill the 5 trays with data that the diagram builder can analyze?"): what the builder needs for this type, five exact
    // lines filled by a program (projects/<id>/needs.json). The items' own trays are the steps below: each opens its list with the reason an item waits.
    const nd = ND(type); if (nd) h += `<div class="acts pgsl">${line('data-nd="1"', 'Needs', `${nd.ready} of ${nd.lines.length} ready`)}</div>`;
    const pp = pgPartsOf(type), live = x.items.filter(i => (i.q || []).length).every(i => (pgRowOf(type, pgId(i)) || {rf: []}).rf.length);
    const qs = live && typeof rfiQs === 'function' ? rfiQs().filter(o => !o.part && o.types.has(type)) : null, pts = qs ? qs.filter(o => o.s === 'open').length : new Set(x.items.flatMap(i => (i.q || []).filter(q => q[1] !== TOWORK).map(q => q[0]))).size, wt = qs && typeof rfiWhere === 'function' ? qs.filter(o => o.s === 'answered' && ['wait', 'stop', 'upd'].includes(rfiWhere(o).st)).length : 0;      // the points still to answer, as the RFI log counts them, so an answer shows at once; from the project data when a diagram is not on this device
    const stp = (k, r, you) => `<div class="act"><button type="button" class="acth pgsr" data-pgs="${k}" aria-label="${esc(pgW(k))}: ${esc(r || 'done')}, open the list"><span class="m"><span class="dl"><span class="w">${you === false ? '' : you || todo.some(([t]) => t.k === k && t.you) ? YOU : ''}${esc(pgW(k))}</span><span class="r">${r ? esc(r) : '<span role="img" aria-label="done">✓</span>'}</span></span></span>${GO}</button></div>`;
    const left = k => pgLeft(x, k, byAI);
    const jobs = k => todo.filter(([t]) => t.k === k && t.go).map(([, j]) => jobLine(type, j)).join('');      // the builder's rows of the step, each with its Start (12/30/26)
    h += `<div class="acts pgsl">${pgOrd().filter(k => k < (p.build || 6)).map(k => [p.steps[k], k]).map(([s, k]) => stp(k, left(k), k === RECS && pp && pp.todo) + jobs(k)).join('')}</div>`;
    if (p.steps.length > ASKS) h += `<div class="acts" style="margin-top:16px">${stp(ASKS, pts || wt ? [pts ? `${pts} to answer` : '', wt ? `${wt} waiting on the diagram` : ''].filter(Boolean).join(' · ') : x.n[ASKS] >= x.total && !pgOff(x) ? '' : 'None to answer', qs ? !!pts && undefined : undefined)}</div>`;
    VF.page(famN(type), h, ret || (() => setTimeout(() => prepare(all), 0)));
    const pin = $('pbody').querySelector('.pgpin'); if (pin && pin.offsetHeight) $('pbody').style.setProperty('--pgph', pin.offsetHeight + 'px');
    $('pbody').oninput = null;
    $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (jobTap(type, b, me)) return;
      if (+d.pgs === ASKS && typeof rfiQs === 'function' && rfiQs().some(o => !o.part && o.types.has(type))) return rfiLog(type, 0, me);      // RFI opens the type's questions in their groups: To answer, Waiting on the diagram, Answered (12/27/26)
      if (d.nd) return ndPage(type, me); if (d.pgs) return pgGo(type, +d.pgs, me); };
  }
  const ND = type => { const p = PJ(); return p && Array.isArray(p.needs) ? p.needs.find(x => x.type === type) || null : null; };
  function ndPage(type, back) {      // six lines, the same words in the same order as the steps (12/30/26), each with the shared pieces it uses; a tap on a line opens its pieces
    const n = ND(type); if (!n) return; const W = {ok: 'Ready', part: 'Part', stale: 'Read again', gap: 'Missing'}, S = SH(), t = S && S.types.find(z => z.t === type), pcs = k => ((t && t.use[k]) || []).map(([i]) => i);
    const say = x => [x.gap || x.have, x.stale ? 'Replaced: ' + x.stale.join(', ') : '', x.note || ''].filter(Boolean).join(' · '), pc = x => [(x.use || []).join(', '), (x.join || []).length ? 'to join: ' + x.join.join(', ') : '', (x.build || []).length ? 'to build: ' + x.build.join(', ') : ''].filter(Boolean).join(' · ');
    const row = (x, i) => { const p = pcs(x.k).length, m = `<span class="m"><span class="w">${i + 1} ${esc(x.k)}</span><span class="f">${esc(say(x))}</span>${pc(x) ? `<span class="f shpc">${esc(pc(x).replace(/^to /, 'To '))}</span>` : ''}</span><span class="pjw">${x.st === 'ok' ? 'Ready' : `<b class="bmn">${W[x.st]}</b>`}</span>`; return `<div class="act">${p ? `<button type="button" class="acth" data-shn="${esc(x.k)}">${m}${GO}</button>` : `<div class="acth rdy">${m}</div>`}</div>`; };
    VF.page('Needs', `<div class="pgtop"><p class="hint">${esc(famN(type))} · ${n.ready} of ${n.lines.length} ready</p>${pgBar(n.ready, n.lines.length)}</div><div class="acts">${n.lines.map(row).join('')}</div>${n.one ? `<p class="hint">One item is ${esc(n.one)}.</p>` : ''}`, back);
    const me = () => setTimeout(() => ndPage(type, back), 0); $('pbody').oninput = null; $('pbody').onclick = e => { const b = e.target.closest('[data-shn]'); if (!b) return; const l = pcs(b.dataset.shn); return l.length === 1 ? shPiece(l[0], me) : shPage(me, b.dataset.shn, type); };
  }
  // ---- Shared pieces (12/30/26; user: "I want this shared piece to be scalable to all construction items on the project"; "explain to me how the pieces would work with similar items"; on the
  // drawn screens, "Proceed with this design implementation"): the shelf every item type is put together from. Documents, Diagram Design, Shared pieces: every piece under its step, Built or
  // To build with the items that wait on it; a piece opens what it reads, what it gives and who uses it. Made by tools/batch/shelf.py from the item types' own data; nothing is typed or counted here.
  // A new item type of the same kind takes the same pieces and brings only its requirements and its recipe.
  const SH = () => { const p = PJ(); return p && p.shelf && p.shelf.pieces ? p.shelf : null; };
  const shWord = p => p.st === 'built' ? 'Built' : '<b class="bmn">To build</b>', shSub = p => { const on = p.use.filter(u => u.s === 'on').length, w = p.use.length - on; return [on ? `${plural(on, 'item type')} use${on === 1 ? 's' : ''} it` : '', w ? `${plural(w, 'item type')} ${w === 1 ? 'waits' : 'wait'}, ${plural(p.wait, 'item')}` : ''].filter(Boolean).join(' · '); };
  function shPage(back, step, type) {      // the whole shelf, or one step of one item type
    const s = SH(); if (!s) return; const t = type && s.types.find(z => z.t === type), only = t ? new Set(t.use[step].map(x => x[0])) : null, b = s.pieces.filter(p => p.st === 'built').length;
    const l = s.steps.map(w => [w, s.pieces.filter(p => p.step === w && (!only || only.has(p.id)))]).filter(x => x[1].length);
    VF.page(t ? step : 'Shared pieces', `<div class="pgtop"><p class="hint">${t ? esc(famN(type)) : `${b} of ${s.pieces.length} built · one tool, many item types`}</p>${t ? '' : pgBar(b, s.pieces.length)}</div><div class="pgl bml">${l.map(([w, ps]) => `${t ? '' : `<p class="isarea">${esc(w)}</p>`}<div class="isg">${ps.map(p => bmRow(`data-shp="${esc(p.id)}"`, p.name, shSub(p), shWord(p))).join('')}</div>`).join('')}</div>`, back);
    const me = () => setTimeout(() => shPage(back, step, type), 0); $('pbody').oninput = null; $('pbody').onclick = e => { const x = e.target.closest('[data-shp]'); if (x) shPiece(x.dataset.shp, me); };
  }
  function shPiece(id, back) {
    const s = SH(), p = s && s.pieces.find(z => z.id === id); if (!p) return; const W = {on: 'Uses it', join: 'Joins next', build: 'Waits'};
    const kv = (w, r) => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">${esc(w)}</span><span class="r">${esc(r)}</span></span></span></div></div>`;
    VF.page(p.name, `<p class="rqst">${esc(p.does)}</p><div class="acts pgv pgkv">${kv('Step', p.step)}${kv('Reads', p.reads)}${kv('Gives', p.gives)}${kv('Status', p.st === 'built' ? 'Built' : 'To build')}</div>${lbl('Used by')}<div class="acts">${p.use.map(u => line(`data-sht="${esc(u.t)}"`, famN(u.t), u.s === 'on' ? W.on : plural(u.n, 'item'), u.s === 'on' ? '' : W[u.s])).join('')}</div>`, back);
    const me = () => setTimeout(() => shPiece(id, back), 0); $('pbody').oninput = null; $('pbody').onclick = e => { const b = e.target.closest('[data-sht]'); if (b && pgT(b.dataset.sht)) progress(b.dataset.sht, undefined, me); };
  }
  // Next (12/30/26, the same go-ahead): the builder's jobs that hold the most items, first on Diagrams, each with its Start. One job that serves several item types (todo sh: a shared piece) is one row,
  // and an item type offers the first step it waits on, so a location is read before the values that need it.
  function nxRows() {
    const g = PG(), m = new Map(); if (!g) return []; g.types.forEach(x => (x.todo || []).forEach((t, j) => { if (!t.go || t.go === 'look') return; const k = t.sh ? t.do : x.type + '|' + t.do, r = m.get(k) || {n: 0, on: [], j, type: x.type, top: 0, first: false}; if ((x.todo || []).findIndex(z => z.go && z.go !== 'look') === j) r.first = true; r.n += t.n; r.on.push(famN(x.type)); if (t.n > r.top) { r.top = t.n; r.type = x.type; r.j = j; } m.set(k, r); }));
    return [...m.values()].filter(r => r.first).sort((a, b) => b.n - a.n);
  }
  const nxList = () => { const l = nxRows().slice(0, 3); return l.length ? `<p class="isarea">Next · most items first</p><div class="acts nxl">${l.map(r => `<div data-nxt="${esc(r.type)}">${jobLine(r.type, r.j, `${r.on.join(', ')} · ${plural(r.n, 'item')}`)}</div>`).join('')}</div>` : ''; };
  // Since 12/26/26 (user: "Create a design proposal that is clear and concise for viewing every progress list. For example "Requirements Ready" should prompt me to
  // a list of MVP's to select from which will allow me to see the requirements tied to each MVP"; "Proceed with this design implementation") every step heading of an
  // item type opens the list of the type's items for that step (Done | Waiting), and an item opens one read-only screen with its seven steps in build order, the step
  // you came from open. Everything shown is what progress.json says (tools/batch/progress.py writes it from the plan, the item records and the recipes); nothing is typed here.
  function pgList(type, o) {      // one list of a type's items: south to north under the Diagrams tab's location headings, with its search and its Locations filter. o = {title, who, seg, cur, items(cur), why(i, cur), open(name, cur), back}
    let cur = o.cur || 0; const RW = pgRows().filter(r => r.type === type), R = new Map(), row = i => { if (!R.has(i)) R.set(i, pgMatch(RW, i, i.t)); return R.get(i); }, sub = i => [(row(i) && row(i).sub) || i.sta, o.why(i, cur)].filter(Boolean).join(' · ');
    const srt = (a, b) => pgAt(row(a)) - pgAt(row(b)) || a.t.localeCompare(b.t, undefined, {numeric: true}), loc = i => pgLoc(row(i)), sorted = () => o.items(cur).slice().sort(srt);
    const typeLocs = [...new Set(RW.slice().sort((a, b) => pgAt(a) - pgAt(b) || a.title.localeCompare(b.title, undefined, {numeric: true})).map(pgLoc))];      // the locations of the whole type, as the Diagrams tab lists them
    const list = q => { const own = o.rows && o.rows(cur, q); if (own) return own; const all = sorted(), off = typeof locOff === 'function' ? locOff() : [], hit = all.filter(i => (!q || (i.t + ' ' + sub(i)).toLowerCase().includes(q)) && (q || !off.includes(loc(i)))), G = new Map();
      for (const i of hit.slice(0, 120)) { const g = loc(i); if (!G.has(g)) G.set(g, []); G.get(g).push(i); }
      return ([...G].map(([g, l]) => `<div class="isgr"><p class="isarea" data-area="${esc(g)}"><span>${esc(g)}</span></p>${l.map(i => pgItem(type, i, sub(i))).join('')}</div>`).join('') || `<p class="hint">${q ? 'Nothing matches.' : all.length ? 'None in the locations shown.' : 'None right now.'}</p>`) + (hit.length > 120 ? `<p class="hint">${hit.length - 120} more. Type a number, a station or a reason.</p>` : ''); };
    const offN = () => typeof locOff === 'function' ? typeLocs.filter(g => locOff().includes(g)).length : 0;
    const flt = () => typeof locSheet === 'function' && !(o.rows && cur) ? `<button type="button" id="pgfl" class="secf${offN() ? ' on' : ''}" aria-haspopup="dialog" aria-label="Locations shown${offN() ? `, ${offN()} hidden` : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/></svg></button>` : '';
    const seg = () => o.seg ? o.seg.map(([n, c], j) => `<button type="button" data-pgseg="${j}" aria-pressed="${j === cur}">${esc(n)} · ${c}</button>`).join('') : '', hint = () => `${plural(o.items(cur).length, o.rows && cur ? 'row' : 'item')}${o.who ? ' · ' + esc(o.who) : ''}`;
    const h = `<div class="pgtop pgpin pgir">${o.seg ? `<div class="seg pg2${o.seg.length > 2 ? ' pg3' : ''}" id="pgsg" role="group" aria-label="Show">${seg()}</div>` : ''}<span class="pgiq"><label class="sr" for="pgq">Search these items</label><input class="txt pgq" id="pgq" type="search" placeholder="Search an item" autocomplete="off" autocapitalize="off"></span><span id="pgfb">${flt()}</span><p class="hint" id="pghn">${hint()}</p></div><div id="pgjb">${o.top ? o.top(cur) : ''}</div><div id="pgl" class="pgl isfo own">${list('')}</div>`;
    VF.page(o.title, h, o.back);
    const pin = $('pbody').querySelector('.pgpin'); if (pin && pin.offsetHeight) $('pbody').style.setProperty('--pgph', pin.offsetHeight + 'px');
    const paint = () => { $('pgl').innerHTML = list($('pgq').value.trim().toLowerCase()); $('pgfb').innerHTML = flt(); $('pghn').innerHTML = hint(); if ($('pgsg')) $('pgsg').innerHTML = seg(); $('pgjb').innerHTML = o.top ? o.top(cur) : ''; };
    $('pbody').oninput = e => { if (e.target.id === 'pgq') $('pgl').innerHTML = list(e.target.value.trim().toLowerCase()); };
    $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return;
      if (o.tap && o.tap(b)) return;
      if (b.dataset.pgsheet) return o.sheet(b.dataset.pgsheet);
      if (b.dataset.pgi) return o.open(b.dataset.pgi.split('|')[1], cur);
      if (b.dataset.pgr && o.job) return o.job(+b.dataset.pgr, cur);
      if (b.dataset.pgk && o.step) return o.step(+b.dataset.pgk, cur);
      if (b.dataset.pgseg) { cur = +b.dataset.pgseg; paint(); $('pbody').scrollTop = 0; const f = $('pgsg').querySelector('[aria-pressed="true"]'); if (f) f.focus({preventScroll: true}); return; }
      if (b.id === 'pgfl') {      // the Locations sheet of the Diagrams tab, for this type's locations; what it switches off stays off there too (one setting)
        const was = FAM; FAM = type; ISLOC = typeLocs.slice(); locSheet(); const d = $('locd');
        const done = () => { d.removeEventListener('close', done); FAM = was; if (typeof window.draw === 'function') window.draw(); if (!$('page').hidden && $('pgl')) { paint(); const f = $('pgfl'); if (f) f.focus({preventScroll: true}); } };
        if (d) d.addEventListener('close', done); } };
  }
  function pgItems(type, j, back, ret) {      // the items one row of an item type clears; an item opens its screen at the row's step
    const x = pgT(type), t = x && (x.todo || [])[j]; if (!t) return; const bi = PG().steps.indexOf('Built'), uniq = l => [...new Set(l)].join(' · ');
    const mine = q => (t.all === 'apply') === (q[1] === TOWORK), qs = i => (i.q || []).filter(mine);      // an answer a chat still has to work in has its own row
    const all = x.items.filter(i => t.all === 'type' ? true : t.all === 'unbuilt' ? !i.s[bi] : t.all === 'rfi' || t.all === 'apply' ? qs(i).length : i.r.some(z => z && t.w.includes(z)));
    const why = i => t.all === 'rfi' || t.all === 'apply' ? uniq(qs(i).map(q => q[0] + (q[2] ? ` (RFI ${q[2]})` : ''))) : uniq(i.r.filter(z => z && (t.all || t.w.includes(z))));
    pgList(type, {title: t.do, who: t.who, top: () => t.go ? `<div class="acts pgjt">${jobLine(type, j)}</div>` : '', tap: b => jobTap(type, b, () => setTimeout(() => pgItems(type, j, back, ret), 0)), items: () => all, why, back: ret || (() => setTimeout(() => progress(type, back), 0)), open: name => pgOne(type, name, t.k, () => setTimeout(() => pgItems(type, j, back, ret), 0))});      // ret = where Back goes when the row was opened from a step's Waiting list
  }
  // Every step opens its list; Recipe opens the recipe itself, which is the same Done | Waiting (a type with no recipe has the plain list, with "Write the recipe" on top).
  const pgGo = (type, k, ret, cur) => k === 0 && pgProof(type) && !pgOff(pgT(type)) ? pgItemList(type, ret, cur) : k === RECS && (pgT(type) || {}).recipe ? pgRecipe(type, ret, cur) : pgStep(type, k, ret, cur);
  // What clears the waiting items of a step (12/26/26). A reason is said once, at the step it belongs to (user, 12/26/26 evening): items that wait on an earlier step are one row
  // with that step's word, which opens that step's Waiting list; only the rows of work of this step itself are written out. [{k, n}] of the earlier steps, [[t, j, n]] of its own rows.
  function pgClears(type, k) {
    const x = pgT(type), T = (x.todo || []).map((t, j) => [t, j]), wait = x.items.filter(i => !i.s[k]); if (x.n[k] === null) return {early: [], own: T.filter(([t]) => t.k === k).map(([t, j]) => [t, j, t.n])};
    const reader = T.find(([t]) => t.all === 'unbuilt' && t.k < DIAS), E = new Map(), own = new Map(); let rest = 0;
    for (const i of wait) { const hit = T.find(([t]) => (t.w || []).includes(i.r[k])), at = hit ? hit[0].k : reader && k > reader[0].k && !i.s[DIAS] ? reader[0].k : k;      // the values of a type with no reader yet
      if (at < k) E.set(at, (E.get(at) || 0) + 1); else if (hit) own.set(hit[1], (own.get(hit[1]) || 0) + 1); else if (!i.s[DIAS]) k > DIAS ? E.set(DIAS, (E.get(DIAS) || 0) + 1) : rest++; }
    for (const [t, j] of T) if (t.k === k && !(t.w || []).length) { const n = t.all === 'unbuilt' ? (k === DIAS ? rest : 0) : Math.min(t.n, wait.length); if (n) own.set(j, n); }
    return {early: [...E].sort((a, b) => a[0] - b[0]).map(([k, n]) => ({k, n})), own: T.filter(([, j]) => own.has(j)).map(([t, j]) => [t, j, own.get(j)])};
  }
  function pgClear(type, k) {
    const c = pgClears(type, k), say = k === DIAS ? 'The diagrams build once this is done' : k === ASKS ? 'RFI points are named when the diagram is built' : '', r = (attr, w, f, n, you) => `<div class="act"><button type="button" class="acth" ${attr}><span class="m"><span class="w">${you ? YOU : ''}${esc(w)}</span>${f ? `<span class="f">${esc(f)}</span>` : ''}</span><span class="pgn">${n}</span>${GO}</button></div>`;
    return c.early.length + c.own.length ? `<p class="plbl pgjl">What clears these</p><div class="acts">${c.early.map(e => r(`data-pgk="${e.k}"`, pgW(e.k), say, e.n)).join('')}${c.own.map(([t, j, n]) => r(`data-pgr="${j}"`, t.do, t.who, t.job ? '1 job' : n, t.you)).join('')}</div>` : '';
  }
  // Items (12/27/26): Found | Missing | Left out. Found is the type's items; Missing and Left out are rows under the sheet they stand on, each with its reason, and a row opens that
  // sheet. On top the word and how the list was proven, in one line; on Missing also what to ask the Engineer. All of it is facts/proof.json (progress.json, proof); nothing is typed here.
  function pgItemList(type, ret, cur) {
    const x = pgT(type), f = pgProof(type), M = f.missing || [], L = f.left || [], A = f.ask || [], again = c => () => setTimeout(() => pgItemList(type, ret, c), 0), at = r => [r[1], r[3]].filter(Boolean).join(' · ');
    const card = (l, q) => { const hit = l.filter(r => !q || r.join(' ').toLowerCase().includes(q)), G = new Map(); for (const r of hit) { const g = r[2] || 'No sheet'; if (!G.has(g)) G.set(g, []); G.get(g).push(r); }
      return [...G].map(([g, rs]) => `<div class="isgr"><p class="isarea"><span>${esc(g)}</span></p>${rs.map(r => r[2] ? `<button type="button" class="isf pgi" data-pgsheet="${esc(r[2])}"><span><b>${esc(r[0])}</b><small>${esc(at(r))}</small></span><i aria-hidden="true">›</i></button>` : `<div class="isf pgi pgst"><span><b>${esc(r[0])}</b><small>${esc(at(r))}</small></span></div>`).join('')}</div>`).join('') || `<p class="hint">${q ? 'Nothing matches.' : l === M ? 'Nothing is missing.' : 'Nothing is left out.'}</p>`; };
    pgList(type, {title: pgW(0), seg: [['Found', x.items.length], ['Missing', M.length], ['Left out', L.length]], cur: cur != null ? cur : M.length ? 1 : 0, items: c => c === 0 ? x.items : c === 1 ? M : L, why: () => '', back: ret, rows: (c, q) => c ? card(c === 1 ? M : L, q) : null, sheet: openSheetNo,
      top: c => `<div class="acts pgv"><div class="act"><div class="acth rdy"><span class="m"><span class="w">${f.word === 'Proven' ? '<span aria-hidden="true">✓</span> ' : ''}${esc(f.word)}</span>${f.how ? `<span class="f">${esc(f.how)}</span>` : ''}</span></div></div></div>` + (c === 1 && A.length ? `<p class="plbl pgjl">Ask the Engineer</p><div class="acts pgv">${A.map(q => `<div class="act"><div class="acth rdy"><span class="m"><span class="f pgask">${esc(q)}</span></span></div></div>`).join('')}</div>` : ''),
      open: (name, c) => pgOne(type, name, 0, again(c))});
  }
  async function openSheetNo(code) { try { const S = await VF.sheets(), d = S.plans.find(p => p.code === code); if (d) VF.openDoc(d); } catch (e) {} }      // the governing copy, as Project plans opens it
  function pgStep(type, k, ret, cur) {      // every item of the type at one step: Done | Waiting (a step that is not tracked for the type lists every item)
    const x = pgT(type); if (!x) return; const nt = x.n[k] === null, done = x.items.filter(i => i.s[k]), wait = x.items.filter(i => !i.s[k]), again = c => () => setTimeout(() => pgStep(type, k, ret, c), 0);
    pgList(type, {title: pgW(k), top: c => nt || c === 1 ? pgClear(type, k) : '', job: (j, c) => pgItems(type, j, null, again(c)), step: (q, c) => pgGo(type, q, again(c), 1), who: k === LOCS && !nt ? 'Shown on Plan Walk' : nt ? (k === 0 ? 'Not read: only the built diagrams are listed' : 'Not tracked yet for this item type') : '', seg: nt ? null : k === LOCS ? [['Located', done.length], ['Not located', wait.length]] : [['Done', done.length], ['Waiting', wait.length]], cur: cur != null ? cur : done.length ? 0 : 1,
      items: c => nt ? x.items : c ? wait : done, why: (i, c) => !nt && c ? i.r[k] || '' : '', back: ret,
      open: (name, c) => { if (k === DIAS && !c && (pgRowOf(type, name) || {}).it) return pgOpen(type + '|' + name); (k === LOCS ? pgPlace : pgOne)(type, name, k === LOCS ? again(c) : k, k === LOCS ? undefined : again(c)); }});      // a built item of Diagram opens its diagram
  }
  // Location of one item (12/30/26; user: "Should we use the locations of construction items from the diagram to this plan view feature or isolate these 2 features"; on the
  // drawn page, "Proceed with implementing this design"): line, begin, end and offset with the sheet each comes from, what a revision changed, then the two places that read
  // it: Plan Walk and the diagram. The rows are step 3's own (facts/locations.json, tools/facts/locate.py): there is no second copy to fall behind.
  const LOCS = 2;
  function pgPlaceRows(type, i, r, said) {      // said: the step's own rows name what is missing
    const mk = d => { const m = String(d || '').match(/(\d\d)\/(\d\d)\/(\d\d)/); return m ? +(m[3] + m[1] + m[2]) : 0; }, bd = r && r.it && (r.it.built || r.it.date) || '', old = d => i.s[DIAS] && d && bd && mk(bd) < mk(d), late = old(i.c) ? 'Location changed ' + i.c : old(i.cz) ? 'Size changed ' + i.cz : '';      // built before its location changed
    const L = (i.d || []).filter(d => d[0] === LOCS), go = (at, w, v, o) => `<div class="act"><button type="button" class="acth pgsr" ${at}><span class="m"><span class="dl"><span class="w">${o ? YOU : ''}${esc(w)}</span><span class="r">${esc(v)}</span></span></span>${GO}</button></div>`;
    return (i.wa ? `<p class="pgwas">${esc(i.wa)}</p>` : '') + (L.length ? `<div class="acts pgv pgkv">${L.map(d => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">${esc(d[1])}</span><span class="r">${esc(d[2] || '')}</span></span>${d[3] ? `<span class="f">${esc(d[3])}</span>` : ''}</span></div></div>`).join('')}</div>` : '')
      + (i.s[LOCS] || said ? '' : `<div class="acts pgv"><div class="act"><div class="acth rdy"><span class="m"><span class="w">${esc(i.r[LOCS] || 'Not located')}</span></span></div></div></div>`)
      + `<div class="acts">${i.l ? go(`data-pgw="${esc(i.l)}"`, 'Show on Plan Walk', '') : ''}${go('data-pgdi="1"', 'Diagram', late || (i.s[DIAS] ? 'Built' : 'Not built'), late)}</div>`;
  }
  function pgPlaceTap(b, type, name, back) {
    if (b.dataset.pgw) return typeof vgoItem === 'function' && vgoItem(b.dataset.pgw) || true;
    if (b.dataset.pgdi) { const i = pgIt(type, name), r = pgRowOf(type, name); if (i && i.s[DIAS] && r && r.it) pgOpen(type + '|' + name); else pgOne(type, name, DIAS, back); return true; }
  }
  function pgPlace(type, name, back) {
    const i = pgIt(type, name); if (!i) return; VF.page(i.t, `<p class="hint">Location</p>` + pgPlaceRows(type, i, pgRowOf(type, name)), back); $('pbody').oninput = null;
    $('pbody').onclick = e => { const b = e.target.closest('button'); if (b) pgPlaceTap(b, type, name, () => setTimeout(() => pgPlace(type, name, back), 0)); };
  }
  const pgPts = r => { if (!r || !(r.rf || []).length || typeof rfiAll !== 'function') return null; const ks = r.rf.map(([, t, x]) => rfiId(t, x)); return rfiAll().filter(o => ks.includes(o.k)); };      // null: the item's points are not on this device
  function pgOne(type, name, k, back) {      // one item: its seven steps in the order a diagram is built, each with what that step found for it; read-only
    const x = pgT(type), p = PG(), i = x && pgIt(type, name); if (!i) return;
    const r = pgRowOf(type, name), D = i.d || [], of = n => D.filter(d => d[0] === n), bi = p.steps.indexOf('Built'), note = t => `<p class="hint">${esc(t)}</p>`;
    const kv = l => `<div class="acts pgv pgkv">${l.map(d => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">${esc(d[1])}</span><span class="r">${esc(d[2] || '')}</span></span>${d[3] ? `<span class="f">${esc(d[3])}</span>` : ''}</span></div></div>`).join('')}</div>`;
    const T = x.todo || [], job = j => T.find(t => (t.w || []).includes(i.r[j])) || (j === bi && i.s.slice(0, bi).every(v => v !== 0) ? T.find(t => t.all === 'unbuilt') : j > bi && (i.q || []).length ? T.find(t => t.all === 'rfi') : null);      // what clears the step: the row of work that names its reason (a step often waits on an earlier one); else the builder, or the Engineer's answers
    const wait = j => { const t = job(j); return `<div class="acts pgv"><div class="act"><div class="acth rdy"><span class="m"><span class="w">${YOU && t && t.you ? YOU : ''}${esc(i.r[j] || 'Waiting')}</span>${t ? `<span class="f">${esc('Next: ' + t.do + (t.who ? ' · ' + t.who : ''))}</span>` : ''}</span></div></div></div>`; };
    const st = q => q[1] === 'answered, to work in' ? 'Answered · a chat works it in' : q[1] === 'answered' ? 'Answered' : 'Needs an answer',      /* answer only (12/26/26): a point needs an answer or has one */ cs = D.filter(d => d[1] === 'Section' || d[1] === 'Ground').map(d => d[2]).join(' · ');
    // the item's RFI points as the diagram names them, each with its answer from the shared record: a row opens the one answer screen and comes back here (user, 12/26/26: "I don't have any option or area where i can fill out the answeer to an RFI")
    const rq = pgPts(r), rw = rq ? rq.flatMap(o => rfiSplit(rfiOne(o))) : [], open = rw.filter(o => o.s === 'open'),      /* the short questions of the item's points (12/29/26) */
       upd = rq && typeof rfiUpd === 'function' ? rfiUpd() : new Set(), nin = rq && r ? rq.filter(o => rfiDone(o) && o.by !== 'rec' && o.ch !== 'none' && (o.bk || []).includes(r.key)).length : 0;
    const ask = o => { const dn = rfiDone(o), p = o.pts[0], f = dn ? rfiAnsOf(o) + (rfiWhere(o).st === 'part' ? ' · ' + rfiWhereTxt(o) : rfiDone(p) && p.by !== 'rec' && p.ch !== 'none' && r && (p.bk || []).includes(r.key) ? (upd.has(r.key) ? ' · Updating' : ' · Not in the diagram yet') : '') : [rfiRecShort(o), rfiMany({k: o.k})].filter(Boolean).join(' · '); return `<div class="act"><button type="button" class="acth" data-pgq="${esc(o.k)}"><span class="m"><span class="w">${dn ? '<span role="img" aria-label="answered">✓</span> ' : YOU}${esc(o.t)}</span>${f ? `<span class="f">${esc(f)}</span>` : ''}</span><span class="pgq2${dn ? ' dn' : ''}">${dn ? 'Change' : 'Answer'}</span>${GO}</button></div>`; };
    // Values in two groups (12/31/26; user: "i agree that planwalk should share the same location and values from the diagram builder"; on the drawn screens, "Proceed with this full design implementation"):
    // the finished size, which Plan Walk shows too (proj.sizes, one stored size for both), and what only the diagram needs
    const grp = (w, r) => `<p class="pgvg"><b>${esc(w)}</b><span>${esc(r)}</span></p>`, fin = () => { const S = PJ() && PJ().sizes, z = S && i.l && S.items[i.l], t = z && z.ty && S.types[z.ty]; if (!z) return ''; const rs = z.rows || (t ? t.dims.map(d => [d[0], d[1], String(t.src).split(/[:;(]/)[0].trim()]) : []);
      return grp('Finished size', 'Shown on Plan Walk') + (rs.length ? kv(rs.map(d => [3, d[0], d[1], (z.state === 'typical' ? 'Typical · ' : '') + d[2]])) : note(z.what || z.why || 'Its size is not read yet')) + (z.own ? note(`Drawn on its own on ${z.own}: that size is not read yet.`) : '') + `<div class="acts">${row(`data-pgw="${esc(i.l)}"`, 'Show on Plan Walk', '')}</div>`; };
    const body = j => { const s = p.steps[j], ok = i.s[j]; if (s === 'Values read') { const f = fin(), b = (of(3).length ? kv(of(3)) : '') + (ok == null ? note(i.s[DIAS] ? 'In its diagram.' : 'Not read yet for this item type.') : ok ? '' : wait(j)); return f + (b ? (f ? grp('Build details', 'Diagram only') : '') + b : ''); } if (j === ASKS && rq) return `<div class="acts">${open.concat(rw.filter(rfiDone)).map(ask).join('')}</div>`;
      if (ok == null) return note(j === 0 ? 'The plans were not read for this item type. This item is listed because its diagram was built.' : 'Not tracked yet for this item type.');
      if (s === 'Listed') return kv([[0, 'Listed on', (i.sh || []).join(' · ') || 'the station lists', ''], ...of(0)]);
      if (s === 'Requirements ready') return ok ? (typeof reqChecksHTML === 'function' && reqChecksHTML(type)) || note('The checks of this item type are read.') : wait(j);
      if (s === 'Located') return i.l || of(2).length ? pgPlaceRows(type, i, r, 1) + (ok ? '' : wait(j)) : (i.sta ? kv([[2, 'Stations', i.sta.replace(/"/g, ''), '']]) : '') + (ok ? '' : wait(j));
      if (s === 'Recipe covers it') return (ok ? (cs ? kv([[4, 'Type', cs, '']]) : '') : wait(j)) + (x.recipe ? `<div class="acts">${row('data-pgrc="1"', 'Recipe', [x.recipe.file, x.recipe.version && 'version ' + x.recipe.version].filter(Boolean).join(' · '))}</div>` : '');
      if (s === 'Built') return ok && r && r.it ? `<div class="acts">${row('data-pgo="1"', 'Open the diagram', (r.sub || i.sta || '').replace(/"/g, ''))}</div>` : ok ? note('Built. Its diagram is not on this device yet.') : wait(j);
      return (i.q || []).length ? kv(i.q.map(q => [6, q[0], st(q), q[2] ? 'RFI ' + q[2] : ''])) + (ok ? '' : wait(j)) : ok ? note('No open RFI point.') : wait(j); };
    const n = i.s.filter((v, j) => j === ASKS && rq ? !open.length : v).length, state = (v, j) => j === ASKS && rq && open.length ? `${open.length} to answer` : j === ASKS && rq && nin ? `${nin} not in the diagram yet` : j === ASKS && rq ? '<span role="img" aria-label="done">✓</span> Done' : v == null ? (j === 0 ? 'Not read' : 'Not tracked') : v ? '<span role="img" aria-label="done">✓</span> Done' : 'Waiting';
    let h = `<p class="rqst">${typeof staHTML === 'function' ? staHTML((r && r.sub) || i.sta || '') : esc(i.sta || '')}</p><p class="hint">${n} of ${p.steps.length} steps done</p>`;
    h += pgOrd().map(j => [p.steps[j], j]).map(([s, j]) => `<details class="pgd"${j === k ? ' open' : ''}><summary class="pgh"><span>${esc(pgW(j))}</span><span class="${(j === ASKS && rq ? !open.length : i.s[j]) ? 'ok' : i.s[j] == null ? '' : 'wt'}">${state(i.s[j], j)}<i aria-hidden="true">›</i></span></summary><div class="pgdb">${body(j)}</div></details>`).join('');
    VF.page(i.t, h, back);
    $('pbody').oninput = null; const at = $('pbody').querySelector('details[open]'); if (at && k > 1) at.scrollIntoView({block: 'start'});
    $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.pgw || b.dataset.pgdi) return pgPlaceTap(b, type, name, () => setTimeout(() => pgOne(type, name, LOCS, back), 0));
      if (b.dataset.pgo) return pgOpen(type + '|' + name);
      if (b.dataset.pgq) { const l = open.map(o => o.k); return rfiAnswer(b.dataset.pgq, () => setTimeout(() => pgOne(type, name, ASKS, back), 0), 0, l.includes(b.dataset.pgq) ? {l} : null); }      // Save goes on to the item's next question
      if (b.dataset.pgrc) return pgRecipe(type, () => setTimeout(() => pgOne(type, name, RECS, back), 0)); };
  }
  // ---- The recipe of an item type: one layout for every type (user, 12/26/26, asked for "a clear and concise recipe for each construction item listing in the documents section";
  // on the drawn screens, "Proceed with this design implementation"). The same sections in the same order on every recipe, so a recipe never looks different from the next:
  // Since the evening of 12/26/26 the recipe and the Recipe step are one screen (user: "what is the purpose of putting a recipe row and then an item recipe row underneath. Do you think this
  // duplicates information?"; on the drawn screens, "Proceed with this design implementation"), with the Done | Waiting switch and the search of every other step:
  //   Done        Types (every case the recipe draws, with its picture and how many items it covers; it opens its section, plan and items), then one line each, opened in place:
  //               Stages (of the type picked), Inputs (what is read from the plans), Parts (only on a recipe that places parts), References, Bid items. The file and version are last.
  //   Waiting     What clears these, then the Types it does not draw yet; each opens its items.
  // The word is Types, not Cases or Shapes, because every item type uses this screen; Inputs, because Values is a step of its own.
  // All of it is data: cases, stages and reads come from the CARD each recipe file states (tools/batch/progress.py, check 6r); the built items of a type that carries no case per
  // item yet are put under the case whose stages their diagram has. ----
  const DRAWS = 'Items the recipe draws', NREC = 'Not recorded yet', RCN = {cov: 4, gap: 4}; let RC = {type: '', open: new Set(), pick: ''};
  function rcModel(type) {
    const x = pgT(type), c = x && x.recipe; if (!c) return null;
    const cases = c.cases || [], RT = new Map(pgRows().filter(r => r.type === type).map(r => [r.title, r])), dev = l => (l || []).map(t => RT.get(t)).filter(r => r && r.it && r.it.stages && r.it.stages.length);
    const same = (a, b) => a.length === b.length && a.filter((v, k) => v !== b[k]).length <= 1, st = w => { const f = cases.find(v => v[0] === w); return f ? f[1] : cases.length === 1 ? cases[0][1] : undefined; };
    const gen = c.covers.find(v => v[0] === DRAWS); let cov;
    if (gen && cases.length > 1) { const built = pgRows().filter(r => r.type === type && r.it && r.it.stages && r.it.stages.length).sort((a, b) => pgAt(a) - pgAt(b));      // every diagram of the type on this device (the list's own titles differ from the diagrams' titles)
      const of = r => { const k = cases.findIndex(v => v[1] && same(v[1], r.it.stages)), n = cases.map((v, j) => v[1] && v[1].length === r.it.stages.length ? j : -1).filter(j => j >= 0); return k >= 0 ? k : n.length === 1 ? n[0] : -1; };      // the same stages; or, when an item renamed some of its stages, the only case with that many
      cov = cases.map(([w, t], j) => ({w, n: null, st: t, rows: built.filter(r => of(r) === j)})); }      // no case per item yet: a built item goes under the case whose stages its diagram has
    else cov = c.covers.map(([w, n, l]) => ({w: w === DRAWS ? famN(type) : w, n, st: st(w), rows: dev(l)})).concat(cases.filter(v => !c.covers.some(q => q[0] === v[0])).map(([w, t]) => ({w, n: 0, st: t, rows: []})));
    const lens = cov.map(v => v.st === undefined ? c.stages : v.st).filter(Boolean).map(t => t.length).filter(Boolean), lo = Math.min(...lens), hi = Math.max(...lens);
    return {x, c, cov, gaps: c.gaps || [], covered: c.covers.reduce((a, v) => a + v[1], 0), stages: !lens.length ? (cov.some(v => v.st === null) ? 'Per item' : '') : lo === hi ? `${lo}` : `${lo} to ${hi}`};
  }
  function pgRecipe(type, back, cur, q0) {
    const m = rcModel(type); if (!m) return; const {x, c, cov, gaps} = m, done = x.items.filter(i => i.s[RECS]), wait = x.items.filter(i => !i.s[RECS]); if (RC.type !== type) RC = {type, open: new Set(), pick: ''}; cur = cur != null ? cur : done.length ? 0 : 1;
    const lbl = t => `<p class="plbl">${esc(t)}</p>`, ICON = typeof TYPEICON === 'string' ? TYPEICON : '', pp = pgPartsOf(type);
    const kv = l => `<div class="acts pgv pgkv pgrd">${l.map(([w, r]) => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">${esc(w)}</span><span class="r">${esc(r || '')}</span></span></span></div></div>`).join('')}</div>`;
    const refs = typeof reqRefs === 'function' ? reqRefs(type) : [], bid = typeof PROJ !== 'undefined' && PROJ && PROJ.reqs && PROJ.reqs.types[type] ? PROJ.reqs.types[type].bid : [];
    const cut = (k, l) => RC.open.has(k) || l.length <= RCN[k] + 1 ? l : l.slice(0, RCN[k]), more = (k, l) => RC.open.has(k) || l.length <= RCN[k] + 1 ? '' : row(`data-rcmore="${k}"`, `${l.length - RCN[k]} more`, '');
    // one line per section, opened in place; a section with nothing says so and keeps its place
    const fold = (k, w, n, body) => { const on = RC.open.has(k); return `<div class="act">${body ? `<button type="button" class="acth pgsr" data-rcfold="${k}" aria-expanded="${on}">` : '<div class="acth rdy pgsr">'}<span class="m"><span class="dl"><span class="w">${esc(w)}</span><span class="r">${esc(body ? n : NREC)}</span></span></span>${body ? `<span class="ago" aria-hidden="true">›</span></button>` : '</div>'}${body && on ? `<div class="pgfb">${body}</div>` : ''}</div>`; };
    // the stages on show: a type with its own stages, or (stages set for each item) a built item of that type
    const opts = cov.flatMap((v, j) => v.st === null ? v.rows.map(r => ({id: 'i' + r.it.key, w: r.title, st: r.it.stages})) : [{id: 'c' + j, w: v.w, st: v.st === undefined ? c.stages : v.st}]).filter(o => o.st && o.st.length), perItem = cov.some(v => v.st === null);
    // the items of a type of the recipe: all of them when the recipe has one, else the ones the data names
    const own = j => c.covers.length === 1 && cov.length === 1 ? done : c.covers[j] && cov[j].n !== null ? done.filter(i => (c.covers[j][2] || []).includes(i.t)) : [];
    const cs = (v, j) => { const r = v.rows[0], n = v.n === null ? (v.rows.length ? `${v.rows.length} built` : '') : v.n, can = r || own(j).length;
      const inner = `<span class="sth"${r ? ` data-s3="${esc(r.it.key)}|${r.it.stages.length - 1}"` : ''}>${ICON}</span><span><b>${esc(v.w)}</b></span><span class="pgn">${n}</span>`;
      return can ? `<button type="button" class="isf pgf" data-pgsh="${j}">${inner}<i aria-hidden="true">›</i></button>` : `<div class="isf pgf">${inner}</div>`; };
    const gp = ([w, n], j) => `<button type="button" class="isf pgf" data-pggp="${j}"><span class="sth pgno">${ICON}</span><span><b>${esc(w)}</b></span><span class="pgn">${n}</span><i aria-hidden="true">›</i></button>`;
    // Stage rules (12/27/26, engine/stage_rules.py): one word for where a stage's place in the build order comes from (Detail, Spec or Practice), "If fill" on a stage that
    // applies only in that condition; the line opens to what says so. Data of the recipe (c.rules), nothing typed here; a recipe with no rules yet shows the names alone.
    const sline = t => { const r = (c.rules || {})[t], w = r ? [r[1] ? 'If ' + r[1] : '', r[0]].filter(Boolean).join(' · ') : '', why = r && r[2] && r[2].length ? r[2] : null;
      return !w ? esc(t) : why ? `<details class="pgsd"><summary><span>${esc(t)}</span><span class="pgsw">${esc(w)}</span></summary>${why.map(x => `<p class="hint">${esc(x)}</p>`).join('')}</details>` : `<span class="pgsq"><span>${esc(t)}</span><span class="pgsw">${esc(w)}</span></span>`; };
    const stages = () => { const o = opts.find(o => o.id === RC.pick) || opts[0]; if (!o) return perItem ? '<p class="hint">Set for each item. No diagram of this item type is on this device yet.</p>' : '';
      return (perItem ? '<p class="hint">Set for each item. Showing a built one:</p>' : '') + (opts.length > 1 ? `<label class="sr" for="rcst">Stages of</label><select class="txt pgsel" id="rcst" data-rcst="1">${opts.map(v => `<option value="${esc(v.id)}"${v === o ? ' selected' : ''}>${esc(v.w)}</option>`).join('')}</select>` : perItem ? `<p class="hint">${esc(o.w)}</p>` : '') + `<ol class="pgol">${o.st.map(t => `<li>${sline(t)}</li>`).join('')}</ol>`; };
    const RW = pgRows().filter(r => r.type === type), at = i => (pgMatch(RW, i, i.t) || {}).sub || i.sta || '';
    const sorted = l => l.slice().sort((a, b) => pgAt(R.get(a.t)) - pgAt(R.get(b.t)) || a.t.localeCompare(b.t, undefined, {numeric: true}));
    const found = q => { const l = sorted(cur ? wait : done).filter(i => (i.t + ' ' + at(i) + ' ' + (cur ? i.r[RECS] || '' : '')).toLowerCase().includes(q)); return l.length ? `<div class="pgl isfo own">${l.slice(0, 60).map(i => pgItem(type, i, [at(i), cur ? i.r[RECS] : ''].filter(Boolean).join(' · '))).join('')}</div>` + (l.length > 60 ? `<p class="hint">${l.length - 60} more. Type a number or a station.</p>` : '') : '<p class="hint">Nothing matches.</p>'; };
    const paint = () => {
      const q = $('pgq').value.trim().toLowerCase(); if (q) return found(q);
      if (cur) return wait.length ? pgClear(type, RECS) + lbl('Types') + `<div class="acts pgshl pgcs">${cut('gap', gaps).map(gp).join('')}${more('gap', gaps)}</div>` : '<p class="hint">None right now.</p>';
      const all = cov.some((v, j) => v.n === null || own(j).length < v.n), n = pp ? pp.have.length + pp.miss.length : 0;
      return lbl('Types') + `<div class="acts pgshl pgcs">${cut('cov', cov).map((v, j) => cs(v, j)).join('')}${more('cov', cov)}${all && done.length ? row('data-rcall="1"', `All ${done.length} items`, '') : ''}</div>`
        + `<div class="acts" style="margin-top:16px">${fold('stages', 'Stages', m.stages, stages())}${fold('reads', 'Inputs', c.reads.length, c.reads.length ? kv(c.reads) : '')}`
        + (n ? `<div class="act"><button type="button" class="acth pgsr" data-pgps="1"><span class="m"><span class="dl"><span class="w">${pp.todo ? YOU : ''}Parts</span><span class="r">${pp.miss.length ? `${pp.have.length} of ${n}` : n}</span></span></span>${GO}</button></div>` : '')
        + fold('refs', 'References', refs.length, refs.length ? `<p class="pgrf">${refs.map(esc).join(' · ')}</p>` : '')
        + fold('bid', 'Bid items', bid.length, bid.length ? `<div class="acts pgv">${bid.map(q => `<div class="act"><div class="acth rdy"><span class="m"><span class="w">${esc(q[1])}</span><span class="f">${esc(`BI ${q[0]} · ${q[2]}${q[3] ? ' · (' + q[3] + ') final pay' : ''}`)}</span></span></div></div>`).join('')}</div>` : '')
        + `</div><p class="hint pgnr" style="margin-top:14px">${esc([c.file, c.version && 'version ' + c.version].filter(Boolean).join(' · '))}</p>`;
    };
    const seg = () => [['Done', done.length], ['Waiting', wait.length]].map(([n, v], j) => `<button type="button" data-pgseg="${j}" aria-pressed="${j === cur}">${n} · ${v}</button>`).join('');
    VF.page(pgW(RECS), `<div class="pgtop pgpin pgir"><div class="seg pg2" id="pgsg" role="group" aria-label="Show">${seg()}</div><span class="pgiq"><label class="sr" for="pgq">Search these items</label><input class="txt pgq" id="pgq" type="search" placeholder="Search an item" autocomplete="off" autocapitalize="off" value="${esc(q0 || '')}"></span></div><div id="rcb"></div>`, back);
    const again = () => { const el = $('rcb'); if (el) { el.innerHTML = paint(); if (typeof s3Fill === 'function') s3Fill(el); } }; again();
    $('pbody').oninput = e => { if (e.target.id === 'pgq') again(); }; $('pbody').onchange = e => { if (e.target.dataset.rcst) { RC.pick = e.target.value; again(); const el = $('rcst'); el && el.focus(); } };
    $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, q = $('pgq').value, here = () => setTimeout(() => pgRecipe(type, back, cur, q), 0);
      if (d.pgseg) { cur = +d.pgseg; $('pgsg').innerHTML = seg(); again(); $('pbody').scrollTop = 0; const f = $('pgsg').querySelector('[aria-pressed="true"]'); if (f) f.focus({preventScroll: true}); return; }
      if (d.rcmore) { RC.open.add(d.rcmore); return again(); }
      if (d.rcfold) { const k = d.rcfold; RC.open.has(k) ? RC.open.delete(k) : RC.open.add(k); again(); const f = $('rcb').querySelector(`[data-rcfold="${k}"]`); if (f) f.focus({preventScroll: true}); return; }
      if (d.pgi) return pgOne(type, d.pgi.split('|')[1], RECS, here);
      if (d.pgr) return pgItems(type, +d.pgr, null, here);
      if (d.pgk) return pgGo(type, +d.pgk, here, 1);
      if (d.pgps) return pgParts(type, here);
      if (d.rcall) return pgList(type, {title: 'All items', items: () => done, why: () => '', back: here, open: name => pgOne(type, name, RECS, () => setTimeout(() => $('page') && pgRecipe(type, back, cur, q), 0))});
      if (d.pggp) { const w = gaps[+d.pggp][0], open = () => pgList(type, {title: w, items: () => wait.filter(i => i.r[RECS] === w), why: () => '', back: here, open: name => pgOne(type, name, RECS, () => setTimeout(open, 0))}); return open(); }
      if (d.pgsh) { const j = +d.pgsh, v = cov[j], l = sorted(own(j)); if (v.rows[0]) return pgShape(type, {w: v.w, r: v.rows[0], items: l, at}, here); const open = () => pgList(type, {title: v.w, items: () => l, why: () => '', back: here, open: name => pgOne(type, name, RECS, () => setTimeout(open, 0))}); open(); } };
  }
  // The parts of an item type: the ones in the parts library, and the ones not in it yet with the answer each needs (the same point as in the RFI log, index.html rfiAll).
  function pgPartsOf(type) { const PT = (PJ() || {}).parts, pt = PT && PT.types[type]; if (!pt) return null; const st = typeof VF !== 'undefined' && VF.rfis ? VF.rfis() : {};
    const miss = pt.missing.map(j => { const m = PT.missing[j], v = typeof partKey === 'function' ? st[partKey(m.part)] : null; return {m, v: v ? (v.s === 'answered' ? v : null) : m.answer ? {no: m.answer.rfi_no, d: m.answer.answered, a: m.answer.answer} : null}; });      // the shared record first (the newest); else the answer stored with the app's data
    return {have: pt.parts.map(k => [k, PT.parts[k]]), miss, todo: miss.filter(x => !x.v).length}; }
  function pgParts(type, back) {
    const pp = pgPartsOf(type); if (!pp) return; const lbl = t => `<p class="plbl">${esc(t)}</p>`, ICON = typeof TYPEICON === 'string' ? TYPEICON : '';
    const why = m => m.status === 'no dimension' ? 'No dimension on the sheets' : m.status === 'to read' ? 'Sheet still to read' : 'Read, not drawn yet';
    let h = `<p class="hint">${esc(famN(type))} · ${pp.have.length} of ${pp.have.length + pp.miss.length} in the library</p>`;
    h += lbl(`In the library · ${pp.have.length}`) + (pp.have.length ? `<div class="acts pgshl">${pp.have.map(([k, q]) => `<button type="button" class="isf pgf" data-pgpt="${esc(k)}"><span class="sth pgps">${q.svg || ICON}</span><span><b>${esc(q.name)}</b><small>${esc(q.source.split(/[,:;(]/)[0].trim())}</small></span><i aria-hidden="true">›</i></button>`).join('')}</div>` : '<p class="hint pgnr">None yet.</p>');
    if (pp.miss.length) h += lbl(`Not in the library yet · ${pp.miss.length}`) + `<div class="acts">${pp.miss.map(({m, v}, j) => `<div class="act"><button type="button" class="acth" data-pgpa="${j}"><span class="m"><span class="w">${v ? '' : YOU}${esc(m.part)}</span><span class="f">${esc(v ? `Answered${v.no ? ' · RFI ' + v.no : ''}${v.d ? ' · ' + v.d : ''} · a chat adds the part` : 'Needs an answer · ' + why(m))}</span></span>${GO}</button></div>`).join('')}</div>`;
    VF.page('Parts', h, back);
    $('pbody').oninput = null; $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return; const here = () => setTimeout(() => pgParts(type, back), 0);
      if (b.dataset.pgpt) return pgPart(b.dataset.pgpt, here);
      if (b.dataset.pgpa && typeof rfiAnswer === 'function') rfiAnswer(partKey(pp.miss[+b.dataset.pgpa].m.part), here); };      // the answer is typed on the one answer screen; Save and Back come here
  }
  function pgPart(key, back) {      // one part of the parts library, as its part sheet shows it: drawing, dimensions, how it is placed, what is simplified or not drawn, what is checked before filing, the diagrams that use it. Read-only; every line is the stored data
    const q = ((PJ() || {}).parts || {parts: {}}).parts[key]; if (!q) return; const lbl = t => `<p class="plbl">${esc(t)}</p>`, para = t => `<p class="pgnt pgpp">${esc(t)}</p>`;
    let h = `<p class="rqst">${esc(q.source)}</p><p class="hint">${esc(q.family + ' · read ' + q.read)}</p>`;
    h += `<div class="pgsv pgpd">${q.svg || 'No drawing is stored for this part.'}</div>`;
    if (q.dims.length) h += lbl('Dimensions') + `<div class="acts pgv pgkv">${q.dims.map(d => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">${esc(d[0])}</span><span class="r">${esc(d[1])}</span></span></span></div></div>`).join('')}</div>` + (q.closes ? para('Closes: ' + q.closes) : '');
    if (q.placement) h += lbl('How it is placed') + para(q.placement);
    if (q.approx) h += lbl('Drawn simplified') + para(q.approx);
    if (q.not_drawn) h += lbl('Not drawn') + para(q.not_drawn);
    if (q.checks.length) h += lbl('Checked before filing') + para('Drawn size compared with the sheet: ' + q.checks.join(', ') + '. A mismatch stops the build.');
    h += lbl('Used by') + (q.used.length ? `<div class="acts pgv">${q.used.map(u => `<div class="act"><div class="acth rdy"><span class="m"><span class="f" style="margin:0;color:inherit">${esc(u)}</span></span></div></div>`).join('')}</div>` : para('No diagram yet.'));
    VF.page(q.name, h, back); $('pbody').oninput = null; $('pbody').onclick = null;
  }
  function pgShape(type, x, back) {      // one shape of a recipe: the section and the plan its diagram draws at the last stage (the finished item), with the diagram's own dimensions, legend and numbered dimension rows
    const r = x && x.r; if (!r || typeof s3Shape !== 'function') return; const lbl = t => `<p class="plbl">${esc(t)}</p>`;
    const h = `<p class="rqst">${esc('Drawn from ' + r.title)}${r.sub ? ' · ' + (typeof staHTML === 'function' ? staHTML(r.sub) : esc(r.sub)) : ''}</p><div id="pgshv" aria-live="polite">${lbl('Section')}<div class="pgsv">Drawing…</div></div><div class="acts" style="margin-top:16px">${row('data-pgo="1"', 'Open the diagram', 'Every stage, with its checks')}</div>${(x.items || []).length ? lbl(plural(x.items.length, 'item')) + `<div class="pgl isfo own">${x.items.map(i => pgItem(type, i, x.at(i))).join('')}</div>` : ''}`;
    VF.page(x.w, h, back);
    $('pbody').oninput = null; $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.pgo) return pgOpen(type + '|' + r.title); if (b.dataset.pgi) pgOne(type, b.dataset.pgi.split('|')[1], RECS, () => setTimeout(() => pgShape(type, x, back), 0)); };
    const leg = v => v.leg.map(l => l.join('|')).join('\n'), view = (name, v, first) => v ? lbl(name) + `<div class="pgsv"><img src="${v.src}" alt="${esc(v.alt || name + ' of ' + x.w)}"></div>` + (v.note && !(first && first.note === v.note) ? `<p class="pgnt">${esc(v.note)}</p>` : '') + (v.leg.length && !(first && leg(first) === leg(v)) ? `<p class="pglg">${v.leg.map(([f, t]) => `<span><i style="background:${esc(f)}"></i>${esc(t)}</span>`).join('')}</p>` : '') : '';      // a legend or a note the section already shows is not repeated under the plan
    s3Shape(r.it).then(o => { const at = $('pgshv'); if (!at || $('pt').textContent !== x.w) return; const dims = [...new Set([...(o.sec ? o.sec.dims : []), ...(o.plan ? o.plan.dims : [])])];
      at.innerHTML = view('Section', o.sec) + view('Plan', o.plan, o.sec) + (dims.length ? lbl('Dimensions') + `<div class="acts pgv">${dims.map(t => `<div class="act"><div class="acth rdy"><span class="m"><span class="f" style="margin:0;color:inherit">${esc(t)}</span></span></div></div>`).join('')}</div>` : ''); },
      () => { const at = $('pgshv'); if (at) at.innerHTML = lbl('Section') + '<div class="pgsv">The drawing could not be loaded. Open the diagram instead.</div>'; });
  }
  function project(id) {      // the readiness list of another project; without an id, this project's Project setup page
    const p = PJ(); if (!p) return; if (!id) return setupPage();
    const o = (p.others || []).find(x => x.id === id), nw = o ? null : NEW().find(x => x.id === id), rows = o ? o.rows : nw ? blank(nw) : p.rows;
    VF.page(o ? o.name : nw ? nw.name : p.name, lbl('Readiness') + rdy(rows, false), () => setTimeout(() => setupProjects(), 0)); $('pbody').onclick = pclick;
  }
  function newProject() {
    const p = PJ(); if (!p) return;
    VF.page('New project', `<div class="npf"><label class="sr" for="npn">Project name</label><input class="txt" id="npn" placeholder="Project name" autocomplete="off" maxlength="80"><label class="sr" for="npc">Contract number</label><input class="txt" id="npc" placeholder="Contract number" autocomplete="off" maxlength="40">
<label class="sr" for="nps">Standards</label><select class="txt" id="nps" style="font:inherit;font-size:16px;color:inherit">${(p.packs || []).map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select><p class="hint" id="nperr" role="alert" aria-live="polite"></p><button type="button" class="btn pbw" id="npgo" style="justify-content:center">Create</button></div>`, () => setTimeout(() => setupProjects(), 0));
    $('pbody').onclick = e => { if (!e.target.closest('#npgo')) return; const name = $('npn').value.replace(/\s+/g, ' ').trim(); if (!name) { $('nperr').textContent = 'Enter the project name.'; $('npn').focus(); return; }
      const l = NEW(), id = 'n' + Date.now().toString(36); if (l.some(x => x.name.toLowerCase() === name.toLowerCase()) || name.toLowerCase() === p.name.toLowerCase()) { $('nperr').textContent = 'A project has this name already.'; return; }
      l.push({id, name, contract: $('npc').value.trim(), pack: $('nps').value, at: Date.now()}); newKeep(l); project(id); };
    $('pbody').oninput = e => { if (e.target.id === 'npn') $('nperr').textContent = ''; };
  }
  function pclick(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.lns) return linesPage();
    if (d.nprm) { newKeep(NEW().filter(x => x.id !== d.nprm)); return setupProjects(); }
    if (d.pjn) return newProject(); if (d.pjo !== undefined && d.pjo) return project(d.pjo);
    if (d.afi) { VF.closePage && VF.closePage(); return openItem(d.afi); } if (d.afgo !== undefined) return rebuild(d.afgo);
  }

  // ---- re-check on a new document (12/25/26): the sheets, Standard Plans and specification sections a document names (its file name and the words on its first two pages),
  // and the built diagrams whose references cite one of them. Worked out on the phone from the app's own list of diagrams, at once, with no service. A chat's re-check
  // of the whole document set (tools/packs/recheck.py) comes with the app's data and shows in the same place. The inspector decides: Rebuild sends each diagram's request. ----
  function cites(name, text, g) {
    const t = (' ' + String(name || '').replace(/\.[a-z0-9]{1,5}$/i, '').replace(/[_]+/g, ' ') + ' ' + String(text || '')).slice(0, 12000), uniq = l => [...new Set(l)].slice(0, 12);
    const sheets = uniq([...t.matchAll(/(?<![A-Za-z0-9-])([A-Z]{1,3}\d{0,2}[A-Z]?-\d{1,3}[a-z]?)(?![A-Za-z0-9-])/g)].map(m => m[1]).filter(c => !/^(RFI|CCO|NTB|SP|EA|BR|SR|US|CA|I|NO|ID|PR|RE)-/.test(c)));
    const std = uniq([...t.matchAll(/(?:Std\.?\s+Plans?|Standard\s+Plans?|RSP)\s+([A-Z]{1,2}-?\d+[A-Z]{0,2}\d*[A-Z]?(?:-\d+[A-Z]?)?)(?![A-Za-z0-9])/gi)].map(m => m[1].toUpperCase()));      // every number form in the book (A77N1, A77N5A, B9-6, ES-1A); until 12/25/26 a digit after the letters (A77N1) was not read
    const sections = uniq([...t.matchAll(/(?:sections?|§)\s+(\d{1,2}-\d+(?:\.\d+[A-Z]?)?)/gi)].map(m => m[1]));
    return {sheets: g === 'stdplans' || g === 'stdspecs' || g === 'sp' ? [] : sheets, std, sections};
  }
  const tokRe = c => new RegExp('(^|[^A-Za-z0-9])' + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z0-9]|$)');
  function affected(c, items) {      // [{key, title, why}] of the diagrams whose references cite what the document names
    const out = [];
    for (const it of items || []) { const L = (it.refs || []).flat().map(String), why = [];
      for (const s of c.sheets || []) if (L.some(l => !/^(Std|Standard|RSP|SP\b|Revised)/i.test(l) && tokRe(s).test(l))) why.push(s);
      for (const s of c.std || []) if (L.some(l => /^(Revised\s+)?(Std\.?\s+Plan|Standard\s+Plan|RSP)/i.test(l) && tokRe(s).test(l))) why.push('Std Plan ' + s);
      for (const s of c.sections || []) if (L.some(l => /^(Std\.?\s+Spec|Standard\s+Spec|SP\b|Special)/i.test(l) && new RegExp('(^|[^0-9])' + s.replace(/[.]/g, '\\.') + '(?![0-9])').test(l))) why.push('section ' + s);
      if (why.length) out.push({key: it.key, title: it.title, why}); }
    return out;
  }
  function affAll() {      // every source with diagrams waiting: imported documents not yet asked for, and the chat's re-check
    const items = typeof ITEMS !== 'undefined' ? ITEMS : [], by = [], p = PJ();
    for (const m of L) { if (m.gone || m.asked || !m.cites || m.g === 'rfi') continue; const P = plOf(m.id), a = affected(P && isPlanPdf(m) ? {...m.cites, sheets: Object.values(P.sheets).filter(x => x.st === 'replaced' && x.code).map(x => x.code)} : m.g === 'plans' && isPlanPdf(m) ? {...m.cites, sheets: []} : m.cites, items); if (a.length) by.push({id: m.id, name: m.name, list: a}); }
    if (p && p.recheck && (p.recheck.affected || []).length && !localStorage.getItem('vc-rck-' + p.recheck.at)) by.push({id: '', name: p.recheck.doc || 'Document set re-checked ' + p.recheck.at, list: p.recheck.affected.map(x => ({key: x.key, title: x.title, why: x.why})).filter(x => items.some(i => i.key === x.key))});
    const keys = new Set(by.flatMap(b => b.list.map(x => x.key))); return {n: keys.size, by: by.filter(b => b.list.length)};
  }
  function affPage() {
    const A = affAll(); if (!A.n) { if (document.body.dataset.tab === 'docs') draw(); return; }
    VF.page('Diagrams affected', A.by.map(b => lbl(b.name) + `<div class="acts">${b.list.map(x => row(`data-afi="${esc(x.key)}"`, x.title, 'Cites ' + x.why.join(', '))).join('')}</div>${VF.on() ? `<button type="button" class="btn pbw" data-afgo="${esc(b.id)}">Rebuild ${b.list.length > 1 ? b.list.length + ' diagrams' : 'this diagram'}</button>` : ''}`).join(''), () => { if (document.body.dataset.tab === 'docs') draw(); });
    $('pbody').onclick = pclick;
  }
  async function rebuild(id) {      // the inspector's tap: one request per diagram, each naming the document; the builder reads that document and rebuilds the diagram that exists (CLOUD_BUILDER.md)
    const b = affAll().by.find(x => x.id === id); if (!b || !VF.on()) return; const items = typeof ITEMS !== 'undefined' ? ITEMS : [];
    for (const x of b.list) { const it = items.find(i => i.key === x.key); if (it) await VF.newBuild(it.title, (it.loc || [''])[0] || '', `Rebuild after a document change: "${b.name}" (cites ${x.why.join(', ')}). Rebuild the diagram that exists (${x.key}); do not make a second one.`); }
    if (id) { const m = L.find(x => x.id === id); if (m) { m.asked = Date.now(); await keep(); } } else { const p = PJ(); try { localStorage.setItem('vc-rck-' + p.recheck.at, '1'); } catch (e) {} }
    affPage();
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
  // An imported plan document (12/30/26): the sheets it replaced, the ones not applied with the reason, and what changed on each. Use it anyway is the way past a sheet the program held back.
  let PLB = null;      // where Back goes from a document's page: the setup page it was opened from, else its section
  function plPage(id, from) {
    const m = L.find(x => x.id === id) || REM.find(x => x.id === id), P = plOf(id); if (!m || !P) return; const all = Object.entries(P.sheets), of = (...s) => all.filter(([, x]) => s.includes(x.st)), nm = (no, x) => x.code || 'Sheet ' + no, bk = PLB = from || back();
    const ch = no => (PC.changes || []).find(c => c.import === id && c.no === no), run = setupRq(), nw = Object.entries(P.new || {}).filter(([, x]) => ['new', 'none', 'twin'].includes(x.st));
    const h = lbl(mdy(new Date(m.at))) + `<div class="acts">${row('data-plo="1"', 'Open the document', P.pages ? plural(P.pages, 'page') : '')}</div>`
      + (of('replaced').length ? lbl('Replaced') + `<div class="acts">${of('replaced').map(([no, x]) => { const c = ch(no); return row(`data-plc="${esc(no)}"`, nm(no, x), [x.why, c ? plural(c.n, 'line') + ' changed' : ''].filter(Boolean).join(' · ')); }).join('')}</div>` : '')
      + (of('older', 'unclear').length ? lbl('Not applied') + `<div class="acts">${of('older', 'unclear').map(([no, x]) => `<div class="act"><div class="acth rdy"><span class="m"><span class="w">${esc(nm(no, x))}</span><span class="f">${esc(x.why)}</span></span>${VF.on() ? `<button type="button" class="btn sm" data-plu="${esc(no)}"${run ? ' disabled' : ''}>Use it anyway</button>` : ''}</div></div>`).join('')}</div>` : '')
      + (nw.length ? lbl('Not in your plan set') + `<div class="acts">${nw.map(([pg, x]) => `<div class="act"><div class="acth rdy plnw"><span class="m"><span class="w">${esc(newNm(x))}</span><span class="f">${esc(x.code || x.no ? `Page ${x.page} · ${x.why}` : x.why)}</span></span>${VF.on() ? `<span class="plnb">${x.st === 'new' ? `<button type="button" class="btn sm" data-pln="add:${esc(pg)}"${run ? ' disabled' : ''}>Add as a new sheet</button>` : ''}<button type="button" class="btn sm alt" data-pln="leave:${esc(pg)}"${run ? ' disabled' : ''}>Leave it</button></span>` : ''}</div></div>`).join('')}</div>` : '')
      + (of('added').length ? lbl('Added to your plan set') + `<div class="acts">${of('added').map(([no, x]) => row(`data-pls="${esc(no)}"`, nm(no, x), x.why)).join('')}</div>` : '') + (of('same').length ? lbl('Same as the governing sheet') + `<div class="acts">${of('same').map(([no, x]) => row(`data-pls="${esc(no)}"`, nm(no, x), '')).join('')}</div>` : '') + (P.note || !all.length ? `<p class="hint">${esc(P.note || (nw.length ? '' : 'No sheet of the plan set was found in this document.'))}</p>` : '');
    VF.page(m.name, h, bk); $('pbody').oninput = null;
    $('pbody').onclick = async e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.plo) return openIm(id, 1); if (d.plc) return plSheet(id, d.plc);
      if (d.pln) { const [what, pg] = d.pln.split(':'); for (const q of b.parentNode.children) q.disabled = true; b.textContent = 'Asked'; return setupAsk('plans', 0, 0, `${id}:${pg}`, what); }
      if (d.plu) { b.disabled = true; b.textContent = 'Asked'; return setupAsk('plans', 0, 0, `${id}:${d.plu}`); }
      if (d.pls) try { const S = await VF.sheets(), s = S.plans.find(x => String(x.no) === d.pls); if (s) VF.openDoc(s); } catch (x) {} };
  }
  function heldGo(l) { const h = l || suHeld(), one = new Set(h.map(q => q.id)).size === 1; one ? plPage(h[0].id, () => { if (document.body.dataset.tab === 'docs') draw(); }) : setupPage(); }      // one document holds them all: straight to it
  function plSheet(id, no) {      // what changed on one sheet: was and now, stations and dimensions first
    const x = (plOf(id) || {sheets: {}}).sheets[no], c = (PC.changes || []).find(q => q.import === id && q.no === no); if (!x) return; const R = (c && c.rows) || [], n = x.code || 'Sheet ' + no;
    VF.page(n, `<div class="pgtop"><p class="hint">${esc(x.why)}</p></div><div class="acts">${row('data-pls="1"', 'Open the sheet', '')}</div>` + (R.length ? lbl('Changed on this sheet') + `<div class="acts plw">${R.map(r => `<div class="act"><div class="acth rdy"><span class="m">${r.was ? `<span class="f"><s>${esc(r.was)}</s></span>` : '<span class="f">New</span>'}<span class="w">${esc(r.now || 'Taken off')}</span></span></div></div>`).join('')}</div>${c.n > R.length ? `<p class="hint">${c.n - R.length} more on the sheet.</p>` : ''}` : ''), () => setTimeout(() => plPage(id, PLB), 0));
    $('pbody').oninput = null; $('pbody').onclick = async e => { if (!e.target.closest('[data-pls]')) return; try { const S = await VF.sheets(), s = S.plans.find(q => String(q.no) === no); if (s) VF.openDoc(s); } catch (q) {} };
  }
  async function openIm(id, raw) {
    const m = L.find(x => x.id === id) || REM.find(x => x.id === id); if (!m) return; const b = await blobOf(id); if (b && isPlanPdf(m) && !MAPS[m.id]) scan(m, b);
    if (m.g === 'plans' && plOf(id) && !raw) return plPage(id);
    if (!b) return m.key ? openStored(m) : alertLine(m.src === 'shared' ? 'This document has not arrived on this phone yet. It opens when there is signal.' : 'This document is no longer on this phone.');
    if (ext(m.name) === 'pdf') return VF.openDoc({t: 'doc', code: m.name, no: sz(m.size), key: 'phone/' + m.id, v: '1', blob: async () => b});
    show(m.name, b, back());
  }
  function alertLine(t) { const s = $('dgst'); if (!s) return; let p = $('dgmsg'); if (!p) { p = document.createElement('p'); p.id = 'dgmsg'; p.className = 'hint'; p.setAttribute('role', 'status'); s.prepend(p); } p.textContent = t; }

  // ---- remove (swipe, then Remove): off this phone at once; a stored copy is taken off the list by the service, which keeps it under versions/ ----
  function drop(id) {
    const m = L.find(x => x.id === id), r = REM.find(x => x.id === id); if (!m && !r) return; if (m && m.rd) rdUndo(m);
    if (m && (m.st !== 'stored' || (m.src === 'shared' && !m.key))) L = L.filter(x => x !== m); else if (m) m.gone = 1; else L.push({...r, gone: 1});
    REM = REM.filter(x => x.id !== id); tx('f', 'readwrite', s => s.delete(id)).catch(() => {}); if (MAPS[id]) { delete MAPS[id]; keepMaps(); } keep(); again(); pump();
  }

  // ---- import (12/26/26, laid out like "Add to the diary"): the row of sections says where the documents go, then Files (the phone's file browser, with the cloud
  // services on the phone) or Scan with camera. Every picked document goes into the section that is pressed when Import is tapped; the button names it. ----
  let PICK = [], SEC = 'plans';
  const ORDER = ['plans', 'sp', 'bid', 'stdplans', 'stdspecs', 'rfi'], SHORT = {stdspecs: 'Standard specs'};      // the order of the two headings of the tab; one name is shortened to fit a third of the row
  const clean = n => (n || 'Document').replace(/[\/\\\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150) || 'Document';
  function imDraw() {
    $('imsec').innerHTML = ORDER.map(k => `<button type="button" data-imsec="${k}" aria-pressed="${SEC === k}">${SHORT[k] || GK[k].n}</button>`).join('');
    $('imlist').innerHTML = PICK.map((p, i) => `<div class="imf"><div class="n"><b>${esc(p.name)}<small>${sz(p.f.size)}</small></b><button type="button" data-imx="${i}" aria-label="Take ${esc(p.name)} off">×</button></div></div>`).join('');
    const pr = $('imprep'); if (pr) { pr.hidden = !VF.on() || SEC === 'rfi'; $('imprepsw').setAttribute('aria-checked', PREF.get('imprep', 1) ? 'true' : 'false'); }      // an RFI document already runs by itself
    $('imgo').hidden = !PICK.length; $('imgo').textContent = (PICK.length > 1 ? `Import ${PICK.length} documents to ` : 'Import to ') + GK[SEC].n;
  }
  function imOpen() { PICK = []; SEC = 'plans'; $('imerr').textContent = ''; imDraw(); $('imsheet').hidden = false; $('imx').focus({preventScroll: true}); }
  function imClose() { $('imsheet').hidden = true; PICK = []; $('imfile').value = $('imscan').value = ''; imDraw(); const b = $('dimp'); if (b && $('page').hidden) b.focus({preventScroll: true}); }
  function imAdd(files, scan) {
    $('imerr').textContent = ''; const now = new Date(), hm = now.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}).replace(/:/g, '.').replace(/\s+/g, ' ');
    PICK.push(...[...files].map((f, i) => ({f, name: scan ? `Scan ${TODAY.replace(/\//g, '-')} ${hm}${i ? ' ' + (i + 1) : ''}.${ext(f.name) || 'jpg'}` : clean(f.name)}))); imDraw();
    $('imfile').value = $('imscan').value = '';      // the same file can be picked again after it was taken off
  }
  async function imGo() {
    if (!PICK.length) return; await load(); const done = [], g = SEC; $('imgo').disabled = true;
    try { for (const p of PICK) { const id = [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
      await tx('f', 'readwrite', s => s.put(p.f, id)); const m = {id, name: p.name, size: p.f.size, type: p.f.type || '', g, at: Date.now(), st: 'phone'}; const c = cites(p.name, await words(p.f), g); if (c.sheets.length || c.std.length || c.sections.length) m.cites = c; if (g === 'rfi' && ext(p.name) !== 'pdf') { if (/^(jpe?g|png|webp|heic|heif)$/.test(ext(p.name)) || /^image\//.test(p.f.type || '')) m.pic = 1; else m.rd = {lab: rdLabel(p.name, '', []), sh: [], dg: [], ans: [], miss: 'pic', at: Date.now()}; } L.unshift(m); done.push(m); } }
    catch (e) { $('imerr').textContent = done.length ? `${done.length} of ${PICK.length} imported. This phone has no room for the rest.` : 'This phone has no room for this document.'; }
    $('imgo').disabled = false; await keep(); if (!done.length) return; if (done.length < PICK.length) { PICK = PICK.slice(done.length); imDraw(); } else imClose();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if (g !== 'rfi') for (const m of done) m.ask = PREF.get('imprep', 1) ? 2 : 1;      // the request goes when the files are in storage (setupSend); 2 = with Prepare diagrams on
    await keep(); await group(g, '', done[0].id); pump(); scanAll();
  }

  function init() {
    if (!$('t-docs')) return;
    $('dimp').addEventListener('click', imOpen); $('imx').addEventListener('click', imClose); $('imgo').addEventListener('click', imGo);
    $('imsheet').addEventListener('click', e => { if (e.target === $('imsheet')) imClose(); });
    if ($('imprepsw')) $('imprepsw').addEventListener('click', () => { PREF.set('imprep', PREF.get('imprep', 1) ? 0 : 1); imDraw(); });
    $('imfile').addEventListener('change', e => { imAdd(e.target.files, false); }); $('imscan').addEventListener('change', e => { imAdd(e.target.files, true); });
    $('imlist').addEventListener('click', e => { const b = e.target.closest('[data-imx]'); if (b) { PICK.splice(+b.dataset.imx, 1); imDraw(); } });
    $('imsec').addEventListener('click', e => { const b = e.target.closest('[data-imsec]'); if (!b || !GK[b.dataset.imsec]) return; SEC = b.dataset.imsec; imDraw(); const n = $('imsec').querySelector('[aria-pressed="true"]'); if (n) n.focus({preventScroll: true}); });
    $('dglist').addEventListener('click', e => { const n = e.target.closest('[data-rdn]'); if (n) { CUR = null; return rdPage(n.dataset.rdn); } const b = e.target.closest('[data-dg]'); if (b) return group(b.dataset.dg); if (e.target.closest('[data-stp]')) return VSTP.list(); if (e.target.closest('[data-ny]')) return needsPage(); if (e.target.closest('[data-pj]')) return setupPage(); if (e.target.closest('[data-nh]')) return heldGo(); if (e.target.closest('[data-nw]')) return heldGo(suNew()); if (e.target.closest('[data-pp]')) return prepare(); if (e.target.closest('[data-bm]')) return bmPage(); if (e.target.closest('[data-dz]')) return dzPage(); if (e.target.closest('[data-pw]')) return pwPage(); if (e.target.closest('[data-afp]')) affPage(); });
    $('shq').addEventListener('input', () => { $('t-docs').classList.toggle('q', !!$('shq').value.trim()); });      // the search itself is field.js's sheet search (VF.wire): typing shows its results in place of the groups
    $('gear').addEventListener('click', () => { $('setsheet').hidden = false; });
    $('setx').addEventListener('click', () => { $('setsheet').hidden = true; });
    $('setsheet').addEventListener('click', e => { if (e.target === $('setsheet')) $('setsheet').hidden = true; });
    addEventListener('online', () => { pump(); scanAll(); });
    setInterval(() => { if (!document.hidden && L.some(m => (m.st === 'phone' && !m.big) || m.gone)) pump(); if (!document.hidden && rdSettle()) again(); if (!document.hidden) { remote(); rdBreak(); } }, 60000);
    setTimeout(() => { pump(); remote(); }, 5000);      // soon after opening, on any tab
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { pump(); remote(); }, 1500); });      // back in front: what other devices imported
    if (document.body.dataset.tab === 'docs') draw();
    setTimeout(() => load().then(scanAll), 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
  // a page of this tab opened from a step (app/steps.js) or from Monitor (12/30/26): closing it returns there
  const openPage = (k, back) => { ({design: bmPage, planwalk: pwPage, setup: setupPage, stations: () => stationsPage(back), noitem: () => staNone(back)})[k](); if (back) VF.after(back); };
  const openStep = (type, k, back) => pgStep(type, k, back, 1);      // the items that wait at one step, from its page (app/steps.js)
  function jobRows(type, k) {      // what is left at one step of an item type, for its page (app/steps.js, 12/31/26): the builder's jobs with Start, Working or Stop, and work no job covers with who does it
    const x = pgT(type); return ((x && x.todo) || []).map((t, j) => t.k !== k ? '' : t.go ? jobLine(type, j) : `<div class="act pgjob"><div class="acth"><span class="m"><span class="w">${t.you ? YOU : ''}${esc(t.do)}</span><span class="f">${esc(`${plural(t.n, 'item')} · ${t.who}`)}</span></span></div></div>`).join('');
  }
  function bestJob(k) {      // the one job the builder can start that moves the most items at one step (k), for its page (app/steps.js, 12/31/26): {type, n, row: its line with Start, Working or Stop}
    let b = null; for (const x of (PG() || {types: []}).types) if (x.listed) (x.todo || []).forEach((t, j) => { if (t.k === k && t.go && t.go !== 'look' && (!b || t.n > b.n)) b = {type: x.type, n: t.n, j}; });
    return b && {...b, row: jobLine(b.type, b.j, `${b.type} · ${plural(b.n, 'item')}`)};
  }
  return {draw, suAt, stationsPage, sta: {data: ST, key: sKey, line: sLine, off: sOff, tie: sTie, kind: SKW}, jobRows, bestJob, suImports, suHeld, suNew, suSay, affAll, jobTap, openPage, openTrial: setupTrial, openStep, openSheetNo, group, guess, cites, affected, project, setupPage, suStatus, needs, needsPage, linesPage, linePage, setupAsk, open: imOpen, rep, repBlob: id => blobOf(id), sheetOfPage, rdLabel, rdMarkOf, rdMarks, rdRead, rdPlan, rdClose, rdBusy, rdPage, rdBdOf, rdBdRead, rdStrip, rdStn, rdShots, rdSheets, rdChanged, plChanged, plPage, plSheet, plTake, setupSend, rdHash, revs, rdWait, rdChg, fromRecord: () => rdSync(), waits, rdPdf, drop, state: () => ({L, REM, SVC, MAPS})};
})();
