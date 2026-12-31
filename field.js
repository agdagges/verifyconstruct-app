// VerifyConstruct: field-check record, sheet viewer and diagram requests (12/21/26). Used by the installed app only: it needs the
// vc-stage-match service (meta vc-match) and the access code. index.html calls VF.* and works without them on the Claude page.
// Shares index.html's globals: camFor, ITEMS, MEM, TODAY, DAYS, GPS, APPCODE, MATCH_URL, $, esc, copyFrom, shrink, camRead, readWhere, stampLines, stampPhoto, position, exifGps, openItem, pendRun, stakeMerge, PREF.
const VF = (() => {
  const on = () => !!(MATCH_URL && APPCODE), base = () => MATCH_URL.replace(/\/+$/, '');
  const call = async (path, opt = {}) => {
    const r = await fetch(base() + path, {...opt, headers: {'X-VC-Code': APPCODE, ...(opt.json ? {'Content-Type': 'application/json'} : {}), ...(opt.headers || {})}, body: opt.json ? JSON.stringify(opt.json) : opt.body});
    const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || `The service answered ${r.status}.`); e.status = r.status; throw e; } return j;
  };
  const uid = p => p + '-' + [...crypto.getRandomValues(new Uint8Array(12))].map(b => (b % 36).toString(36)).join('') + Date.now().toString(36);
  const iso = d => { const [m, dd, y] = d.split('/'); return `20${y}-${m}-${dd}`; }, us = d => { const [y, m, dd] = d.split('-'); return `${m}/${dd}/${y.slice(2)}`; };
  const clock = t => new Date(t).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});

  // ---- phone storage (IndexedDB): kv holds the record copy, the waiting entries and the waiting requests; blobs holds waiting photos ----
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('vc-field', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('blobs'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error); }); };
  const get = (s, k) => tx(s, 'readonly', o => o.get(k)), put = (s, k, v) => tx(s, 'readwrite', o => o.put(v, k)), del = (s, k) => tx(s, 'readwrite', o => o.delete(k)), keys = s => tx(s, 'readonly', o => o.getAllKeys());

  // ---- record: R.cur["day|item|stage|field"] = newest entry; R.q = entries not yet uploaded. Entries are only ever added on the service. ----
  // fields: c:<check no.> and xc:<text> = checked; m:<check no.> and xm:<text> = measured value; note; photo:<id>
  let SH = {}; const PU = {};      // SH = stored Item Stage PDFs, location maps and their pictures; PU = field photos already loaded
  let R = {dev: '', since: 0, cur: {}, q: [], rq: [], bad: 0}, ready = false, err = '', busy = false, timer = 0;
  // An entry is saved with the number and the name its stage had that day (12/29/26, VRules.stage). When a stage is added, moved or renamed on the diagram later, the entry is read at the place its stage has
  // now; a stage the diagram no longer has keeps its entries in the history (stage 900 and up shows on no sheet). Requirement rows need nothing: a requirement never changes its number.
  const itemOf = k => ITEMS.find(i => i.key === k), RB = () => typeof PROJ !== 'undefined' && PROJ && PROJ.rules || null;
  const seated = e => { const it = itemOf(e.item); if (!it || !it.sk || e.item[0] === '_') return e; const s0 = e.s0 === undefined ? e.stage : e.s0, to = VRules.stage(it, RB(), e.sname, s0, e.at), n = to < 0 ? 900 + s0 : to; if (n === e.stage) return e; return {...e, s0, stage: n}; };
  let FITS = '';
  function refit() {      // after the diagrams or the rules changed: every entry at its stage of today; today's ticks on this phone and the diary's items follow
    const sig = JSON.stringify(ITEMS.filter(i => i.sk).map(i => [i.key, i.sk, i.sl.length])); if (sig === FITS) return; FITS = sig; let moved = false;
    for (const [k, e] of Object.entries(R.cur)) { const x = seated(e); if (x === e) continue; moved = true; delete R.cur[k]; const n = K(x), c = R.cur[n]; if (!c || x.at >= c.at) R.cur[n] = x; }
    let was = {}; try { was = JSON.parse(localStorage.getItem('vc-sk') || '{}'); } catch (e) {} const now = {};
    for (const it of ITEMS) if (it.sk) { now[it.key] = it.sk; const o = was[it.key]; if (!o || o.join('|') === it.sk.join('|')) continue; const to = o.map(k => it.sk.indexOf(k)); moved = true;
      for (const d of Object.values(MEM)) { const s = (d.items || {})[it.key]; if (!s) continue; const n = {}; for (const [i, v] of Object.entries(s)) { const j = +i < to.length ? to[+i] : +i; n[j < 0 ? 900 + +i : j] = v; } d.items[it.key] = n; }
      try { VD.restage(it.key, to); } catch (e) {} }
    try { localStorage.setItem('vc-sk', JSON.stringify(now)); if (moved) localStorage.setItem(STORE, JSON.stringify(MEM)); } catch (e) {} if (moved && ready) keep();
  }
  const K = e => `${e.day}|${e.item}|${e.stage}|${e.f}`, STAKE = '_stake', RFI = '_rfi', WAITS = '_wait';
  const keep = () => put('kv', 'rec', R).catch(() => { err = 'This phone could not store the record. Free some space.'; });
  function info(item, stage, f) {
    const it = ITEMS.find(i => i.key === item) || {}, k = f.match(/^[cm]:(\d+)$/), c = k && ((it.checks || [])[stage] || [])[+k[1]];
    return {title: it.title || item, sname: (it.stages || [])[stage] || '', label: c ? c[1] : /^x[cm]:/.test(f) ? f.slice(3) : '', how: c ? c[0] : /^x[cm]:/.test(f) ? 'measure' : ''};
  }
  function add(day, item, stage, f, v, at) {
    const e = {id: uid('ev'), day, item, stage: +stage, f, v: String(v), at: at || Date.now(), dev: R.dev, ...info(item, +stage, f)}; R.cur[K(e)] = e; R.q.push(e); return e;
  }
  const flat = s => { const o = {}; for (const [k, v] of Object.entries(s.c || {})) if (v) o['c:' + k] = '1'; for (const [k, v] of Object.entries(s.m || {})) if (String(v).trim()) o['m:' + k] = String(v).trim();
    for (const [t, x] of Object.entries(s.x || {})) { if (x.c) o['xc:' + t] = '1'; if (String(x.m || '').trim()) o['xm:' + t] = String(x.m).trim(); } if ((s.note || '').trim()) o.note = s.note.trim(); return o; };
  function record() {      // whatever the screen holds and the record does not becomes a new entry
    if (!ready || !ITEMS.length) return; let n = 0;
    for (const [d, dv] of Object.entries(MEM)) for (const [item, stages] of Object.entries(dv.items || {})) for (const [i, s] of Object.entries(stages)) {
      const day = iso(d), now = flat(s), at = d === TODAY ? 0 : dv.t, pre = `${day}|${item}|${i}|`;
      for (const [f, v] of Object.entries(now)) { const c = R.cur[pre + f]; if (!c || c.v !== v) { if (d !== TODAY && c) continue; add(day, item, i, f, v, at); n++; } }
      if (d === TODAY) for (const k of Object.keys(R.cur)) if (k.startsWith(pre)) { const f = k.slice(pre.length); if (!f.startsWith('photo:') && R.cur[k].v && !(f in now)) { add(day, item, i, f, ''); n++; } }
    }
    if (n) { keep(); sync(); } paint();
  }
  function changed() { clearTimeout(timer); timer = setTimeout(record, 1200); }
  function clearStage(item, stage) { clearTimeout(timer); const pre = `${iso(TODAY)}|${item}|${stage}|`; let n = 0; for (const k of Object.keys(R.cur)) if (k.startsWith(pre) && !k.slice(pre.length).startsWith('photo:') && R.cur[k].v) { add(iso(TODAY), item, stage, k.slice(pre.length), ''); n++; } if (n) { keep(); sync(); } }
  function toScreen(e) {      // an entry from another device goes into the day's screen copy
    if (e.f.startsWith('photo:') || e.item[0] === '_' || iso(TODAY) !== e.day) return false;
    const d = MEM[TODAY] || (MEM[TODAY] = {t: Date.now(), items: {}}), it = d.items[e.item] || (d.items[e.item] = {}), s = it[e.stage] || (it[e.stage] = {c: {}, m: {}, x: {}, note: ''}); if (!s.x) s.x = {};
    const f = e.f, a = f.slice(f.indexOf(':') + 1); if (f === 'note') s.note = e.v; else if (f.startsWith('c:')) s.c[a] = !!e.v; else if (f.startsWith('m:')) s.m[a] = e.v; else { const x = s.x[a] || (s.x[a] = {}); if (f.startsWith('xc:')) x.c = !!e.v; else x.m = e.v; } return true;
  }
  let more1 = false;
  async function sync(quiet) {      // quiet: the look every half minute while the app is open (12/29/26); the lists are drawn again only when something came in
    if (busy && !quiet) more1 = true;      // something was saved while a send was under way: sent right after it (12/30/26: the last page picture of an imported RFI could stay on the device that way)
    if (!ready || !on() || busy) return; busy = true; more1 = false; let sent = false, came = !quiet || !!R.q.length, held = null;
    const go = async f => { if (held && !held.status) return; try { await f(); } catch (e) { held = held && held.status && e.status ? held : e; } };      // one part that is refused never stops the others, nor what comes in from the other devices (12/29/26); with no signal the rest is not tried
    try { fixUp();
      for (const id of await keys('blobs')) await go(async () => { const b = await get('blobs', id); if (b) await call(`/photos/${id}.jpg`, {method: 'PUT', body: b, headers: {'Content-Type': 'image/jpeg'}}); await del('blobs', id); });
      await go(async () => { while (R.q.length) {
        const part = R.q.slice(0, 100); let ids;
        try { ids = new Set((await call('/checks', {method: 'POST', json: {events: part}})).saved); }
        catch (e) { if (e.status !== 400) throw e; ids = new Set(); for (const x of part) { try { await call('/checks', {method: 'POST', json: {events: [x]}}); } catch (y) { if (y.status !== 400) throw y; R.bad++; } ids.add(x.id); } }
        R.q = R.q.filter(e => !ids.has(e.id)); await keep();
      } });
      const tried = new Set();
      for (let x; (x = R.rq.find(q => !q.held && !tried.has(q.id)));) { tried.add(x.id); await go(async () => { await call('/requests', {method: 'POST', json: x}); const y = R.rq.find(q => q.id === x.id); R.rq = R.rq.filter(q => q.id !== x.id); if (!y) (R.drop = R.drop || []).push(x.id); else if (y.held) await call(`/requests/${x.id}/cancel`, {method: 'POST', json: {stop: 1}}).catch(() => {}); else if (!RQ.some(q => q.id === x.id)) RQ.push({...x, photos: JSON.stringify(rqPhotos(x)), status: 'new', msg: '', upd: Date.now()}); sent = true; await keep(); }); }      // dropped or stopped while it was being sent: taken back; sent: on the list at once, not only after the next read (12/29/26)
      await go(async () => { while ((R.drop || []).length) { try { await call(`/requests/${R.drop[0]}/cancel`, {method: 'POST', json: {}}); } catch (e) { if (![404, 409].includes(e.status)) throw e; } R.drop.shift(); sent = true; await keep(); } });
      let more = true, seen = false;
      while (more) { const r = await call('/checks?since=' + R.since); more = r.more; if (r.events.length) came = true;
        for (const e0 of r.events) { R.since = Math.max(R.since, e0.n); const e = seated({id: e0.id, day: e0.day, item: e0.item, stage: e0.stage, f: e0.f, v: e0.v, at: e0.at, dev: e0.dev, title: e0.title, sname: e0.sname, label: e0.label, how: e0.how}), k = K(e), c = R.cur[k]; if (!c || e.at > c.at) { R.cur[k] = e; if (toScreen(e)) seen = true; } } }
      try { if (came) actsMerge(); } catch (e) {}
      try { if (came) flimMerge(); } catch (e) {}
      try { if (typeof VDOC !== 'undefined' && VDOC.fromRecord && (came || VDOC.waits())) VDOC.fromRecord().catch(() => {}); } catch (e) {}      // documents imported or removed on another device (12/29/26)
      try { if (came && !document.body.classList.contains('viewing')) drawWork(); } catch (e) {}
      if (seen) { try { localStorage.setItem(STORE, JSON.stringify(MEM)); } catch (e) {} if (!document.body.classList.contains('viewing')) { const y = scrollY; route(); scrollTo(0, y); } else { const f = $('frame').contentDocument, el = f && f.activeElement; if (!(el && /INPUT|TEXTAREA/.test(el.tagName))) redraw(); } }
      err = ''; synced = true; await keep(); try { stakeMerge(); } catch (e) {}
      if (held) throw held;      // said on the screen, tried again at the next look
    } catch (e) { err = navigator.onLine === false || !e.status ? 'offline' : e.message; }
    busy = false; paint(); if ((R.q.length || more1) && !err) sync(); else autoStage(); if (sent) pullRq();      // a sheet just asked for shows as queued on its card and in Daily Diary
  }
  const waiting = () => R.q.length + R.rq.filter(x => !x.held).length;
  function status() {
    if (!on()) return 'Entries are kept on this device only.';
    const n = waiting(); if (err && err !== 'offline') return err;
    if (n) return `${n} ${n > 1 ? 'entries' : 'entry'} saved on this phone, waiting for signal.`;
    return err === 'offline' ? 'No signal. Everything entered so far is already in the record.' : 'All entries are in the record.' + (R.bad ? ` ${R.bad} could not be read by the service.` : '');
  }
  function paint() { document.querySelectorAll('[data-sync]').forEach(e => { e.textContent = status(); }); try { const e = $('frame').contentDocument.getElementById('vc-sync'); if (e) e.textContent = status(); } catch (x) {} }

  // ---- field photos: saved under the day they were taken, with the item and stage they show; each day + item + stage is one card under Daily Diary, Item Stage (user 12/22/26: "the field photos combine with the item stage") ----
  const dayOf = t => iso(mdy(new Date(t)));
  const dayEnd = day => Date.parse(day + 'T23:59:59'), sheetId = (day, item, stage) => `ss-${day.replace(/-/g, '')}-${item}-s${VRules.was(itemOf(item), +stage, dayEnd(day)) + 1}`;      // a sheet keeps the number its stage had on its day
  // A sheet can be asked for again (a photo came back to the stage, or a new one was added after the sheet was made): the new request is <sheet id>-r2, -r3...
  const sheetOf = id => id.replace(/-r\d+$/, ''), rev = id => +(id.match(/-r(\d+)$/) || [0, 1])[1];
  const sheetReq = sid => { const p = R.rq.find(x => sheetOf(x.id) === sid); return p ? {...p, status: 'phone'} : RQ.filter(x => sheetOf(x.id) === sid).sort((a, b) => rev(b.id) - rev(a.id))[0]; };      // the newest request for a sheet
  function sheetRq(day, item, stage, t) {      // one Item Stage (stage sheet) request per card; the service starts the builder for these in batches
    const sid = sheetId(day, item, stage), old = sheetReq(sid); if (old && !['ready', 'cancelled', 'building'].includes(old.status)) return;      // building: this photo came too late for it, so the sheet is made once more
    const id = old ? `${sid}-r${rev(old.id) + 1}` : sid; if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return; if (old) t = Date.now();
    const i = info(item, stage, 'photo:');
    R.rq.push({id, at: t || Date.now(), item: `Work · ${i.title} · Stage ${+stage + 1} · ${us(day)}`, stations: '', gps: '', photos: [],
      note: `Diary stage sheet for ${us(day)}, Stage ${+stage + 1} (${i.sname}) of item ${item}. Use every field photo the record holds for this day, item and stage.`});
  }
  async function savePhoto(url, item, stage, m, where, taken, at, more) {      // returns where it was saved; more = {heading, hacc}: the compass reading of a photo taken in the app
    if (!on()) return null; const id = uid('ph'); await put('blobs', id, await (await fetch(url)).blob());
    const t = at || Date.now(), day = dayOf(t);
    add(day, item, stage, 'photo:' + id, JSON.stringify({id, at: t, where: where || '', taken: taken || '', by: m && m.item_key === item && m.stage === stage + 1 ? 'matched' : 'picked', confidence: (m && m.confidence) || '', evidence: (m && m.evidence) || '', ...(m && m.item_key === item && m.stage === stage + 1 && Array.isArray(m.seen) && m.seen.length ? {seen: m.seen} : {}), ...(more || {})}), t);
    sheetRq(day, item, stage, t); keep(); sync(); return {id, day, item, stage};
  }
  function movePhoto(w, item, stage) {      // the inspector says the photo shows another stage: taken off the old card, put on the new one
    const k = `${w.day}|${w.item}|${w.stage}|photo:${w.id}`, old = R.cur[k]; if (!old || !old.v) return w;
    let v = old.v; try { const o = JSON.parse(old.v); if (o.by === 'matched' && w.item === item && +w.stage !== +stage) fixAdd(item, +w.stage, +stage, o.evidence); delete o.seen; v = JSON.stringify({...o, by: 'picked'}); } catch (e) {}
    add(w.day, w.item, w.stage, 'photo:' + w.id, ''); add(w.day, item, stage, 'photo:' + w.id, v); sheetRq(w.day, item, stage, old.at); keep(); sync();
    return {id: w.id, day: w.day, item, stage};
  }
  function settle(day, item, stage) {      // after photos left a stage: its Item Stage PDF is made again from the ones that stay; with none left the PDF still asked for is withdrawn
    if (stagePhotos(day, item, stage).length) sheetRq(day, item, stage);
    else { const q = sheetReq(sheetId(day, item, stage)); if (q && !['ready', 'cancelled'].includes(q.status)) { dropRequest(q.id); const x = RQ.find(r => r.id === q.id); if (x) x.status = 'cancelled'; } }
    keep(); sync();
  }
  function dropPhoto(w) { add(w.day, w.item, w.stage, 'photo:' + w.id, ''); keep(); sync(); }      // taken off its card (the inspector named another item)
  const limOf = s => s && s.lim ? limText(s.lim.b, s.lim.e) : '', limNote = s => limOf(s) ? ` Begin and end set by the inspector: ${limOf(s)}.` : '';      // (plan) = he took the plan station; without a mark he typed it
  async function autoRequest(shot, name, sta) {      // no diagram matched the photo: it goes to the builder as a request. sta = the plan stations of an item picked from the list in the camera
    const id = uid('ph'); await put('blobs', id, await (await fetch(shot.url)).blob());
    const rq = {id: uid('rq'), at: shot.at || Date.now(), item: name ? name.slice(0, 120) : `Field photo ${shot.taken || ''} (no diagram matched)`.replace('  ', ' '), stations: [sta || shot.gps, limOf(shot)].filter(Boolean).join(' · ').slice(0, 300), gps: shot.gps || '', photos: [id],
      note: (sta ? `Sent from Verify: the inspector picked this item in the camera for the photo taken ${shot.taken || ''}. Plan stations from the app's station list: ${sta}. No diagram on the phone has it.` : name ? `Sent from Verify: the inspector typed this item for the photo taken ${shot.taken || ''}; no diagram on the phone has it.` : 'Sent from Verify: no existing diagram matched this photo. Work out the construction item from the photo and its location.') + (shot.m && shot.m.evidence ? ' Match service: ' + String(shot.m.evidence).slice(0, 1000) : '') + limNote(shot) + TAPPED};
    R.rq.push(rq); await keep(); sync().then(pullRq); return rq.id;
  }
  // A Ready item (stored facts, tools/facts): the builder generates it in about 20 seconds. Asked for by the Build button and by
  // Build on a field photo of such an item (the photo then goes onto its stage when the diagram arrives). Never by itself (user, 12/23/26: "Makesure one is only created
  // manually if the inspector approves the build"): every request carries TAPPED, and the builder refuses one from a photo or stored facts without it (cloud.py).
  const TAPPED = ' Build approved by the inspector.', NOTAP = 'Not started: the inspector had not approved it.';
  let RQOK = false;      // the requests on the service have been read in this visit
  // Stop (user 12/23/26: "could i get an option to stop a ... construction item diagram build"; "Implement this design proposal"): on the building row of Item
  // status, on the photo's card in Daily Diary and in More > Diagram requests. The service marks the request STOPPED and the builder saves nothing for it. One still on
  // the phone is held here (held) with its photos. A stopped item is "Not built" again with its Build button; nothing is ever started by the app itself.
  const STOPPED = 'Stopped by the inspector.', isStop = x => x.status === 'cancelled' && (x.msg === STOPPED || x.msg === NOTAP), mineRq = () => R.rq.map(x => x.held ? {...x, status: 'cancelled', msg: STOPPED, upd: x.held} : {...x, status: 'phone'}), allRq = () => [...mineRq(), ...RQ];
  const canStop = x => ['phone', 'new', 'building', 'needs info'].includes(x.status), fastSid = id => id.slice(5).replace(/-\d+$/, '');
  const stops = () => { const l = allRq().filter(x => !x.id.startsWith('ss-')); return l.filter(x => isStop(x) && Date.now() - x.upd < 7 * 864e5 && !l.some(y => y.id !== x.id && (y.item === x.item || rqPhotos(x).some(p => rqPhotos(y).includes(p))) && (y.status !== 'cancelled' || isStop(y) && y.upd > x.upd))); };
  const stopFor = feature => { const w = words(feature); return (w.length && stops().find(x => w.every(k => words(x.item).includes(k)))) || null; };
  async function stopRq(id) {      // '' = stopped; else why not
    const p = R.rq.find(q => q.id === id);
    if (p) { p.held = Date.now(); await keep(); drawWork(); return ''; }
    try { await call(`/requests/${id}/cancel`, {method: 'POST', json: {stop: 1}}); const x = RQ.find(q => q.id === id); if (x) Object.assign(x, {status: 'cancelled', msg: STOPPED, upd: Date.now()}); await keep(); drawWork(); pullRq(); return ''; }
    catch (e) { if (e.status === 409) pullRq(); return e.status ? e.message : 'No signal. Try again.'; }
  }
  async function again(id) {      // Build on a stopped request: the same item, place and photos once more
    const p = R.rq.find(q => q.id === id);
    if (p) { delete p.held; await keep(); sync().then(pullRq); drawWork(); return id; }
    const x = RQ.find(q => q.id === id); if (!x) return null; const ph = rqPhotos(x), n = isFast(id) ? fastOf(fastSid(id)).length + 1 : 0;
    const rq = {id: n ? `fast-${fastSid(id)}-${n}` : uid('rq'), at: ph.length ? x.at : Date.now(), item: x.item, stations: x.stations || '', gps: x.gps || '', photos: ph, note: String(x.note || '').replace(AGAIN, '').replace(TAPPED, '') + TAPPED + AGAIN};
    (R.t0 = R.t0 || {})[rq.id] = Date.now(); R.rq.push(rq); await keep(); sync().then(pullRq); drawWork(); return rq.id;
  }
  const AGAIN = ' Asked for again after a stop.';
  function stopAsk(id, title) {      // one question before anything stops
    const x = allRq().find(q => q.id === id), D = document.createElement('dialog'), name = title || (x && !/^Field photo /.test(x.item) ? x.item : 'this diagram');
    D.className = 'stopd'; D.setAttribute('aria-labelledby', 'stop-t'); const wait = !x || isQ(x); D.innerHTML = `<b id="stop-t">${wait ? `Remove ${esc(name)} from the waiting builds?` : `Stop building ${esc(name)}?`}</b><span class="hint" aria-live="polite">${esc(!x ? 'Not started yet' : x.status === 'building' ? x.msg || 'Being built' : x.status === 'phone' ? 'Waiting for signal' : x.status === 'needs info' ? 'Needs your answer' : 'Waiting for the builder')}</span><div class="vtwo"><button type="button" class="btn alt" data-k="0">${wait ? 'Keep' : 'Keep building'}</button><button type="button" class="btn stp" data-k="1">${wait ? 'Remove' : 'Stop build'}</button></div>`;
    D.addEventListener('close', () => D.remove()); D.addEventListener('click', async e => { if (e.target === D) return D.close(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.k === '0') return D.close();
      b.disabled = true; const why = await stopRq(id);
      if (why) { D.querySelector('.hint').textContent = why; b.disabled = false; if (/^Too late/.test(why)) { b.remove(); D.querySelector('[data-k="0"]').textContent = 'Close'; } return; }
      D.close(); draw(); drawWork(); const l = $('rqlist'); if (l) l.innerHTML = rqList(); badge(); });
    document.body.appendChild(D); D.showModal();
  }
  // Builds that wait (user, 12/23/26: "Allow me to remove any queued diagrams on this application that are waiting to be built"): a request the builder has not
  // started (on the phone, or sent and waiting). "Remove all" takes every one of them out with one
  // question. A removed one is Not built again with its Build button, like a stopped one.
  const isQ = x => !x.id.startsWith('ss-') && ['phone', 'new'].includes(x.status), queued = () => allRq().filter(isQ);
  // "Make remove stop all running builds" (user, 12/23/26, the same day): Remove all also stops the builds that are running; and "I always want to see the running
  // build on the diary report section": the line and a row per running build stand at the top of Daily Diary, whatever day is open (runHTML). Item Stage PDFs (ss-) are not counted or stopped.
  const running = () => allRq().filter(x => !x.id.startsWith('ss-') && ['building', 'needs info'].includes(x.status));
  const qLine = () => { if (!on()) return ''; const n = queued().length, u = running().length; return n + u ? `<div class="isq"><span>${[u ? `${u} being built` : '', n ? `${n} waiting` : ''].filter(Boolean).join(' · ')}</span><button type="button" class="btn sm stp" data-clearq="1">Remove all</button></div>` : ''; };
  const runName = x => /^Field photo /.test(x.item) ? 'Diagram from a field photo' : x.item;
  // "show the building status always in the diagram and Daily Diary section" (user, 12/24/26): a row for every build from the tap on, waiting ones too, at the top of Daily Diary and of Item status
  const runHTML = () => { const l = on() ? [...running(), ...queued()] : []; return qLine() + (l.length ? `<div class="isg">${l.map(x => { const w = isQ(x), t = x.status === 'needs info' ? 'Needs your answer' : x.status === 'phone' ? 'Waiting for signal' : [w ? 'Waiting for the builder' : '', isWait({rq: {...x, fast: isFast(x.id), t0: (R.t0 || {})[x.id] || x.at}}), isStep(x.msg) ? '' : x.msg].filter(Boolean).join(' · ').slice(0, 160);
    return `<div class="swx" data-sw="run:${esc(x.id)}"><div class="isr">${isMark(w ? 'not' : 'building').replace(/<span class="sr">.*?<\/span>/, '')}<div class="isc"><div class="isw" tabindex="0" aria-keyshortcuts="Delete"><span class="t">${esc(runName(x))}</span>${x.stations ? `<span class="l">${esc(x.stations)}</span>` : ''}${(isStep(x.msg) || {}).stop && x.status !== 'needs info' ? '' : `<span class="l" data-run>${esc(w || x.status !== 'building' ? t : ['Building', t].filter(Boolean).join(' · '))}</span>`}${x.status === 'needs info' ? '' : isStepHTML(x.msg)}</div></div><span class="isa">${x.status === 'needs info' ? '<button type="button" class="btn alt sm" data-rqs="1">Answer</button>' : ''}</span>${w ? '' : isBar({...x, fast: isFast(x.id), t0: (R.t0 || {})[x.id] || x.at}, t)}</div><button type="button" class="swr" data-stop="${esc(x.id)}">Remove</button></div>`; }).join('')}</div>` : ''); };
  function clearAsk() {
    const u = running(), q = [...u, ...queued()], n = q.length; if (!n) return; const names = q.map(runName), D = document.createElement('dialog');
    D.className = 'stopd'; D.setAttribute('aria-labelledby', 'clr-t'); D.innerHTML = `<b id="clr-t">${u.length ? `Stop and remove ${n === 1 ? 'this build' : `all ${n} builds`}?` : `Remove ${n} waiting ${n === 1 ? 'diagram' : 'diagrams'}?`}</b><span class="hint" aria-live="polite">${esc(names.slice(0, 8).join(', ') + (n > 8 ? ` and ${n - 8} more` : ''))}</span><div class="vtwo"><button type="button" class="btn alt" data-k="0">Keep</button><button type="button" class="btn stp" data-k="1">Remove all</button></div>`;
    D.addEventListener('close', () => D.remove()); D.addEventListener('click', async e => { if (e.target === D) return D.close(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.k === '0') return D.close();
      b.disabled = true; let bad = 0, why = ''; for (const x of q) { const w = await stopRq(x.id); if (w) { bad++; why = w; } }
      draw(); drawWork(); const l = $('rqlist'); if (l) l.innerHTML = rqList(); badge();
      if (bad) { D.querySelector('.hint').textContent = `${bad} could not be removed: ${why}`; b.remove(); D.querySelector('[data-k="0"]').textContent = 'Close'; return; }
      D.close(); });
    document.body.appendChild(D); D.showModal();
  }
  const fastOf = id => allRq().filter(x => x.id === 'fast-' + id || x.id.startsWith('fast-' + id + '-'));
  async function fastBuild(s, shot) {
    const was = fastOf(s.id).find(x => x.held && !shot); if (was) return again(was.id);
    const n = fastOf(s.id), live = n.find(x => ['phone', 'new', 'building', 'needs info', 'waiting for Mac'].includes(x.status)); if (live) return live.id;
    const rq = {id: 'fast-' + s.id + (n.length ? '-' + (n.length + 1) : ''), at: (shot && shot.at) || Date.now(), item: s.t, stations: [s.sta, s.w].filter(Boolean).join(' · '), gps: (shot && shot.gps) || '', photos: [],
      note: `Build from stored facts: ${s.id} (tools/facts/status.py find). Build it with every RFI point stated on it.` + (shot ? ` Field photo taken ${shot.taken || ''}.` + limNote(shot) : '') + TAPPED};
    if (shot) { const id = uid('ph'); await put('blobs', id, await (await fetch(shot.url)).blob()); rq.photos = [id]; }
    R.rq.push(rq); await keep(); sync().then(pullRq); return rq.id;
  }
  function dropRequest(id) { if (R.rq.some(q => q.id === id)) { R.rq = R.rq.filter(q => q.id !== id); keep(); return; } (R.drop = R.drop || []).push(id); keep(); sync(); }      // also one that is being built (the photo got another item); without signal it is taken back later
  // ---- photos taken without signal (12/22/26): kept on the phone until the match service can name their item and stage (pendRun in index.html) ----
  let PEND = null;
  const pendAll = async () => PEND || (PEND = (await get('kv', 'pend').catch(() => null)) || []);
  const pendAdd = async p => { const l = await pendAll(); if (!l.some(x => x.id === p.id)) { l.push(p); await put('kv', 'pend', l); } return l.length; };
  const pendDel = async id => { const l = await pendAll(), i = l.findIndex(x => x.id === id); if (i >= 0) { l.splice(i, 1); await put('kv', 'pend', l); } return l.length; };
  // ---- stake checks in the shared record (12/22/26): item "_stake", field stake:<id>, value = the check; an empty value takes it back. They reach the
  // other devices with the record and Claude through the connector (get_field_checks, item _stake); the daily Field Checks PDF leaves them out. ----
  // ---- RFI log (12/23/26): item "_rfi", field rfi:<point>, value {s: open|sent|answered, no, d, a, t}; the newest entry of any day counts ----
  function rfiPut(k, v) { if (!on() || !ready) return; const e = add(iso(TODAY), RFI, 0, 'rfi:' + k, JSON.stringify({...v, t: Date.now()})); e.title = 'RFI log'; e.label = String(v.title || '').slice(0, 200); keep(); sync(); }
  function rfis() { const o = {}; for (const e of Object.values(R.cur)) if (e.item === RFI && e.v) { let v = null; try { v = JSON.parse(e.v); } catch (x) {} const k = e.f.slice(4); if (v && (!o[k] || v.t > o[k].t)) o[k] = v; } return o; }
  function stakePut(c) { if (!on() || !ready) return; const e = add(dayOf(c.t), STAKE, 0, 'stake:' + c.id, JSON.stringify(c), c.t); e.title = c.only ? 'Stake check' : 'Stake correction'; e.label = `${c.line} ${Math.floor(c.sta / 100)}+${String(Math.floor(c.sta % 100)).padStart(2, '0')}`; keep(); sync(); }
  function stakeDrop(c) { const k = `${dayOf(c.t)}|${STAKE}|0|stake:${c.id}`; if (!on() || !ready || !R.cur[k] || !R.cur[k].v) return; add(dayOf(c.t), STAKE, 0, 'stake:' + c.id, ''); keep(); sync(); }
  // ---- activities in the shared record (12/29/26; user: "I don't see this work activity updated on my Phone when opening this application"; "All changes made on this application should
  // automatically be updated to my phone"): field act:<id> under the day of the activity, value = the activity, an empty value takes it off. They stand under the item "_stake" because every copy
  // of tools/field_checks/file_checks.py since 12/22/26, the one the Mac's task runs too, leaves that item out of the daily Field Checks PDF. index.html (actsKeep, actsMerge) does the rest. ----
  function actPut(day, id, a) {      // a = null: taken off. true = it is in the record (it uploads when there is signal)
    if (!on() || !ready) return false; const f = 'act:' + id, d = iso(day), c = R.cur[`${d}|${STAKE}|0|${f}`]; let v = a ? JSON.stringify(a) : ''; if (v.length > 3900) v = JSON.stringify({...a, t: String(a.t || '').slice(0, 600), work: String(a.work || '').slice(0, 1200)}); if (c ? c.v === v : !v) return true;
    const e = add(d, STAKE, 0, f, v, Math.max(Date.now(), c ? c.at + 1 : 0)); e.title = 'Activity'; e.label = a ? String(a.t || '').slice(0, 200) : ''; keep(); return true;
  }
  // ---- a begin or end set in the field on Verify (12/29/26; user: "Give an inspector the option to change the per plan stationing if he would like based on his location"):
  // field flim:<id of the station list entry>, value {n: name, t, b: {s, d, l, src, acc}, e: {...}}; the newest entry of any day counts, one without b and e is "back to plan".
  // Under "_stake" like the activities, so the daily Field Checks PDF leaves it out. index.html (flimSet, flimMerge) does the rest. ----
  const flims = () => { const o = {}; for (const e of Object.values(R.cur)) if (e.item === STAKE && e.f.startsWith('flim:') && e.v) { let v = null; try { v = JSON.parse(e.v); } catch (x) {} const k = e.f.slice(5); if (v && (!o[k] || (v.t || 0) > (o[k].t || 0))) o[k] = v; } return o; };
  function flimPut(k, v) {      // true = it is in the record (it uploads when there is signal)
    if (!on() || !ready) return false; const s = JSON.stringify(v), c = flims()[k]; if (c && JSON.stringify(c) === s) return true;
    const e = add(iso(TODAY), STAKE, 0, 'flim:' + k, s); e.title = 'Field station'; e.label = String(v.n || '').slice(0, 200); keep(); return true;
  }
  // ---- spot check of the stations list (12/31/26; user: "how do you recommend i audit and monitor programs in features like these?"; "Proceed with building step 1 and the project setup section to
  // monitor"): field spot:<the row's key>, value r (right) | w (wrong), an empty value takes the answer back; the newest entry of any day counts. Under "_stake" like the activities. ----
  const spots = () => { const o = {}; for (const e of Object.values(R.cur)) if (e.item === STAKE && e.f.startsWith('spot:')) { const k = e.f.slice(5); if (!o[k] || e.at > o[k].at) o[k] = {v: e.v, at: e.at}; } return o; };
  function spotPut(k, v) { if (!on() || !ready) return false; const c = spots()[k], e = add(iso(TODAY), STAKE, 0, 'spot:' + k, v || '', Math.max(Date.now(), c ? c.at + 1 : 0)); e.title = 'Spot check'; e.label = `${k} ${v === 'r' ? 'right' : v === 'w' ? 'WRONG' : 'taken back'}`.slice(0, 200); keep(); sync(true); return true; }
  const acts = () => Object.values(R.cur).filter(e => e.item === STAKE && e.f.startsWith('act:')).map(e => { let a = null; try { a = e.v ? JSON.parse(e.v) : null; } catch (x) { return null; } return {day: us(e.day), id: e.f.slice(4), at: e.at, a}; }).filter(Boolean);
  // The two corrections that stayed on one device until 12/29/26 (user: "Proceed with your recommendation"): the matches the inspector changed (pfix:<time>, the newest 30) and the fixed
  // stake correction (sfix, the newest entry of any day counts, an empty one switches it off). Under "_stake" like the activities, so the daily Field Checks PDF leaves them out.
  const fixes = () => { const o = new Map(FIX.map(f => [f.at, f])); if (on() && ready) for (const e of Object.values(R.cur)) if (e.item === STAKE && e.f.startsWith('pfix:') && e.v) try { const f = JSON.parse(e.v); o.set(f.at, f); } catch (x) {} return [...o.values()].sort((a, b) => b.at - a.at).slice(0, 30); };
  function fixUp() { if (!on() || !ready) return; const c = new Set(Object.values(R.cur).filter(e => e.item === STAKE && e.f.startsWith('pfix:')).map(e => e.f)); let n = 0; for (const f of FIX) if (f.at && !c.has('pfix:' + f.at)) { const e = add(dayOf(f.at), STAKE, 0, 'pfix:' + f.at, JSON.stringify(f), f.at); e.title = 'Photo match corrected'; e.label = `${f.from} to ${f.to}`.slice(0, 200); n++; } if (n) keep(); }
  function sfix() { let b = null; for (const e of Object.values(R.cur)) if (e.item === STAKE && e.f === 'sfix' && (!b || e.at > b.at)) b = e; if (!b) return null; let v = null; try { v = b.v ? JSON.parse(b.v) : null; } catch (x) {} return {at: b.at, v}; }
  function sfixPut(v, at) { if (!on() || !ready) return; const e = add(iso(TODAY), STAKE, 0, 'sfix', v ? JSON.stringify(v) : '', at); e.title = 'Fixed stake correction'; e.label = v ? 'On' : 'Off'; keep(); sync(); }
  const stakes = () => Object.values(R.cur).filter(e => e.item === STAKE && e.f.startsWith('stake:')).map(e => { let c = null; try { c = e.v ? JSON.parse(e.v) : null; } catch (x) {} return {id: e.f.slice(6), gone: !c, c}; });
  const rqPhotos = x => { try { return Array.isArray(x.photos) ? x.photos : JSON.parse(x.photos || '[]'); } catch (e) { return []; } };
  const inRecord = id => Object.values(R.cur).some(e => e.f === 'photo:' + id);      // the photo has (or had) a card, on this device or another
  // ---- photos added while the diagram is being built (user 12/23/26: "Allow me to add field photos to a stage while a diagram is being built"): kept in the shared
  // record as item "_wait", field wait:<photo id>, value {id, k, at, where, taken}; k = the build they belong to (waitKey: the same after a stop and a new Build).
  // When the diagram is ready they go onto the stage of the build's first photo, each under the day it was taken (autoStage, attach). ----
  const waitKey = x => isFast(x.id) ? 'fast-' + fastSid(x.id) : rqPhotos(x)[0] || 'item:' + String(x.item || '').trim().toLowerCase();
  const waits = k => Object.values(R.cur).filter(e => e.item === WAITS && e.v).map(e => { try { return {...JSON.parse(e.v), day: e.day}; } catch (x) { return null; } }).filter(w => w && (!k || w.k === k)).sort((a, b) => a.at - b.at);
  const ownPhoto = x => rqPhotos(x).length && (isFast(x.id) || /^Field photo /.test(x.item) || /^Sent from (Verify|Daily Report)/.test(x.note || '')) ? [{id: rqPhotos(x)[0], at: x.at, where: x.stations || '', taken: '', own: true}] : [];
  const rqShots = x => { const k = waitKey(x), own = ownPhoto(x).filter(p => !waits().some(w => w.id === p.id && w.k !== k)); return [...own, ...waits(k).filter(w => !own.some(p => p.id === w.id))]; };      // a photo moved to another build is no longer this one's
  const unplaced = x => rqShots(x).filter(p => !inRecord(p.id));
  const placed = x => { for (const p of rqShots(x)) { const e = Object.values(R.cur).find(e => e.v && e.f === 'photo:' + p.id); if (e) return e; } return null; };
  const openRq = id => allRq().find(x => x.id === id && OPEN.includes(x.status));
  function putWait(x, p) { const e = add(dayOf(p.at), WAITS, 0, 'wait:' + p.id, JSON.stringify({id: p.id, k: waitKey(x), at: p.at, where: p.where || '', taken: p.taken || '', ...(p.more || {})})); e.title = 'Photo for a diagram being built'; e.label = String(x.item).slice(0, 200); keep(); sync(); }
  async function saveWait(rid, url, where, taken, at, more) { const x = allRq().find(q => q.id === rid); if (!x) throw new Error('The request is gone.'); const id = uid('ph'), t = at || Date.now(); await put('blobs', id, await (await fetch(url)).blob()); putWait(x, {id, at: t, where, taken, more}); drawWork(); return {id, day: dayOf(t)}; }
  async function saveWaits(rid, l) {      // the photos of a set for one build; back come the ones that were stored. The request is looked up once: it can leave the phone meanwhile
    const x = allRq().find(q => q.id === rid), ok = []; if (!l.length) return ok; if (!x) throw new Error('The request is gone.');
    for (const p of l) { const id = uid('ph'); try { await put('blobs', id, await (await fetch(p.url)).blob()); } catch (e) { continue; } putWait(x, {id, at: p.at || Date.now(), where: p.where, taken: p.taken, more: p.head}); ok.push(p); }
    drawWork(); return ok;
  }
  function dropWait(id) { const e = Object.values(R.cur).find(e => e.item === WAITS && e.v && e.f === 'wait:' + id); if (e) { add(e.day, WAITS, 0, e.f, ''); keep(); sync(); } }
  const joinTo = x => isStop(x) ? openRqs().find(y => y.id !== x.id && y.item === x.item && y.item && !/^Field photo /.test(y.item)) : null;      // the same item is being built from another photo
  function join(id) { const x = allRq().find(q => q.id === id), y = x && joinTo(x); if (!y) return; for (const p of unplaced(x)) putWait(y, p); drawWork(); }
  // The builds a new photo can go to instead of starting another one: the pinned item's, or with nothing pinned those asked for within 250 ft of the photo.
  function buildsFor(name, ll) {
    const l = openRqs(), w = words(name); if (name) return l.filter(x => w.length && w.every(k => words(x.item).includes(k))).slice(0, 1); if (!ll) return [];
    return l.map(x => { const m = String(x.gps || '').match(/(-?\d+\.\d{3,}), (-?\d+\.\d{3,})/); return m && [Math.hypot((m[1] - ll[0]) * 364000, (m[2] - ll[1]) * 364000 * Math.cos(ll[0] * Math.PI / 180)), x]; }).filter(d => d && d[0] <= 250).sort((a, b) => a[0] - b[0]).slice(0, 3).map(d => d[1]);
  }
  const rqName = x => /^Field photo /.test(x.item) ? `the diagram asked for at ${clock(x.at)}` : x.item;
  const photoRqs = () => allRq().filter((x, i, l) => !x.id.startsWith('ss-') && !(R.drop || []).includes(x.id) && (x.status !== 'cancelled' || isStop(x) && !l.some(y => y.id !== x.id && rqPhotos(y).some(p => rqPhotos(x).includes(p)) && (y.status !== 'cancelled' || isStop(y) && y.upd > x.upd))) && unplaced(x).length);
  function photoDays() {
    const d = new Set(); for (const e of Object.values(R.cur)) if (e.f.startsWith('photo:') && e.v) d.add(us(e.day)); for (const x of photoRqs()) d.add(mdy(new Date(unplaced(x)[0].at))); return [...d];
  }
  // One card per item and stage photographed on a day, with its checks and its Item Stage PDF; then the filed PDFs whose photos are not in the record; and the photos no diagram matched yet.
  function pdf(sid) {      // {open: it can be opened, label}
    const q = sheetReq(sid), has = !!SH[sid], st = q ? q.status : ''; if (st === 'needs info') return {open: has, label: ''};
    if (['new', 'phone', 'building', 'waiting for Mac'].includes(st)) return {open: has, label: has ? 'PDF updating' : st === 'phone' ? 'PDF waiting for signal' : st === 'building' ? 'PDF being made' : 'PDF queued'};
    return has || st === 'ready' ? {open: true, ok: true, label: 'PDF ready'} : {open: false, label: ''};
  }
  function stageCard(day, item, stage) {
    const ph = Object.values(R.cur).filter(e => e.v && e.day === day && e.item === item && e.stage === +stage && e.f.startsWith('photo:')).map(e => { try { return {...JSON.parse(e.v), id: e.f.slice(6), at: JSON.parse(e.v).at || e.at, title: e.title, sname: e.sname}; } catch (x) { return null; } }).filter(Boolean).sort((a, b) => a.at - b.at);
    const it = ITEMS.find(i => i.key === item), L = it ? (it.checks || [])[stage] || [] : [], all = L.filter(c => c[1]).length, n = Object.values(R.cur).filter(e => e.v && e.day === day && e.item === item && e.stage === +stage && /^c:\d+$/.test(e.f) && (!it || (L[+e.f.slice(2)] || [])[1])).length;      // a row without words is a requirement that was dropped: its place stays empty (12/29/26)
    return {kind: 'stage', at: ph.length ? ph[0].at : 0, day, item, stage: +stage, ph, it, all, n, done: all > 0 && n >= all, title: it ? it.title : (ph[0] || {}).title || item, sname: it ? it.stages[stage] || '' : (ph[0] || {}).sname || '', sid: sheetId(day, item, stage), pdf: pdf(sheetId(day, item, stage))};
  }
  // The checks of one stage on an earlier day, as the checklist takes them, and a change to one of them (the measured value waits until typing stops)
  function dayChecks(day, item, stage) { const o = {c: {}, m: {}, x: {}, note: ''}, pre = `${day}|${item}|${stage}|`; for (const [k, e] of Object.entries(R.cur)) if (k.startsWith(pre) && e.v) { const f = k.slice(pre.length), a = f.slice(f.indexOf(':') + 1); if (f.startsWith('c:')) o.c[a] = true; else if (f.startsWith('m:')) o.m[a] = e.v; else if (f.startsWith('xc:')) (o.x[a] = o.x[a] || {}).c = true; else if (f.startsWith('xm:')) (o.x[a] = o.x[a] || {}).m = e.v; } return o; }
  const PUTS = {}; function dayPut(day, item, stage, f, v) { const k = `${day}|${item}|${stage}|${f}`, go = () => { delete PUTS[k]; if (((R.cur[k] || {}).v || '') === String(v)) return; add(day, item, stage, f, v); keep(); sync(); }; clearTimeout(PUTS[k]); if (/^x?c:/.test(f)) go(); else PUTS[k] = setTimeout(go, 900); }
  function dayCards(d) {
    if (!on()) return []; const day = iso(d), seen = new Set(), out = [];
    for (const e of Object.values(R.cur)) if (e.day === day && e.v && e.f.startsWith('photo:') && !seen.has(e.item + '|' + e.stage)) { seen.add(e.item + '|' + e.stage); out.push(stageCard(day, e.item, e.stage)); }
    for (const x of photoRqs()) { const l = unplaced(x); if (mdy(new Date(l[0].at)) === d) out.push({kind: 'rq', at: l[0].at, x, l}); }
    return [...out.sort((a, b) => a.at - b.at), ...sheetsOf(d).filter(s => !seen.has(s.item + '|' + s.stage)).map(s => ({kind: 'pdf', s}))].filter(c => notGone(cardKey(c)));
  }
  // Swipe to remove (user, 12/23/26: "Allow me to swipe to remove existing item stages in the diary reports"; the swipe itself is in index.html): the card leaves the
  // day at once and the removal is written after 6 seconds, so Undo puts back exactly what was there. Written: an empty entry for each of its photos (a sheet with no
  // photos in the record gets one empty entry "photo:removed"), which every device reads as "off this stage" (allSheets, inRecord); a sheet request under way is
  // withdrawn. The checks stay in the record, and so does the PDF already in the day's diary folder on the Mac. A new photo of the stage brings the card back.
  let GONE = null;      // {key, t}: the card just removed, not written yet
  const cardKey = c => c.kind === 'rq' ? 'r|' + c.x.id : c.kind === 'pdf' ? ['s', iso(c.s.day), c.s.item, c.s.stage].join('|') : ['s', c.day, c.item, c.stage].join('|');
  const canRemove = c => c.kind !== 'rq' || c.x.status !== 'waiting for Mac';      // on a diagram being built, Remove asks to stop the build (cardClick)
  const notGone = key => !GONE || GONE.key !== key;
  function goneSave() {
    const g = GONE; if (!g) return; clearTimeout(g.t); GONE = null; const [k, a, item, stage] = g.key.split('|');
    if (k === 'r') { const x = allRq().find(q => q.id === a); if (x) for (const p of unplaced(x)) add(dayOf(p.at), WAITS, 0, 'photo:' + p.id, ''); }
    else { const ph = stagePhotos(a, item, stage); for (const id of ph.length ? ph : ['removed']) add(a, item, stage, 'photo:' + id, '');
      const q = sheetReq(sheetId(a, item, stage)); if (q && !['ready', 'cancelled'].includes(q.status)) dropRequest(q.id); }
    keep(); sync(); drawWork();
  }
  function remove(key) { goneSave(); GONE = {key, t: setTimeout(() => { goneSave(); goneBar(); }, 6000)}; drawWork(); goneBar(); }
  function unremove() { if (!GONE) return; clearTimeout(GONE.t); GONE = null; drawWork(); goneBar(); }
  const goneBar = () => { $('undobar').hidden = !GONE; if (GONE) $('undobar').firstElementChild.textContent = GONE.key[0] === 'r' ? 'Photo removed' : 'Work removed'; };
  const todo = () => dayCards(TODAY).filter(c => c.kind === 'stage' && c.it && c.all && !c.done).length;      // cards of today with checks left: the number on the Daily Diary tab
  const pic = id => `<img class="im" alt="Field photo" data-ph="${esc(id)}"${PU[id] ? ` src="${PU[id]}"` : ''}>`;
  // Item Work (user 12/24/26: "organizing the Item work section to so it is not just a dropdown list"; the same day: "Make the rows same design and size from other
  // sections ... The thumbnail of the stages should always be the SVG 3d design for the stage"): one row per item and stage, drawn by index.html in a block per location
  // (workHTML). A row is the Activities row (.acth: name, one line under it, › or the check) with a thumbnail in front: the stage's own 3D drawing, which index.html
  // puts in (s3Fill; the sheet icon until it is drawn). After the stage's name "n of m" once some lines are checked, then › or the check once every line is checked. The PDF's state is not on a
  // stage's row, a question about it neither (user, 12/24/26: "Remove answer needed on the stage diagrams on the daily diary section this is not needed"); it stays in the request list. A photo with no diagram has no stage to draw: it keeps the photo and its line of buttons under the row.
  const cardRow = c => { const h = cardHTML(c), k = esc(cardKey(c)); return canRemove(c) ? `<div class="swx" data-sw="${k}">${h}<button type="button" class="swr" data-rm="${k}">Remove</button></div>` : h; };
  function cardsHTML(d) { return dayCards(d).map(cardRow).join(''); }
  function cardHTML(c) {
      const GO = '<span class="ago" aria-hidden="true">›</span>', s3 = (item, stage) => `<span class="sth" data-s3="${esc(item)}|${+stage}">${SHEETICON}</span>`, stg = (n, name) => `Stage ${n + 1}${name ? ' · ' + esc(name) : ''}`;
      const row = (tag, attrs, th, title, sub, right, foot, cls = '') => `<div class="scard${cls}"><${tag}${tag === 'button' ? ' type="button"' : ''} class="acth scm"${attrs}>${th}<span class="m"><span class="w">${title}</span>${sub ? `<span class="s">${sub}</span>` : ''}</span>${right}</${tag}>${foot ? `<div class="scf">${foot}</div>` : ''}</div>`;
      if (c.kind === 'pdf') { const s = c.s; return row('button', s.ready ? ` data-sheet="${esc(s.id)}"` : ' disabled', s3(s.item, s.stage), esc(s.title), stg(s.stage, s.sname) + (s.ready ? '' : ' · ' + esc(s.label)), s.ready ? GO : '', ''); }
      if (c.kind === 'rq') { const x = c.x, it = x.status === 'ready' && x.item_key && ITEMS.find(i => i.key === x.item_key);
        const op = OPEN.includes(x.status), jo = joinTo(x);
        return row(op ? 'button' : 'div', op ? ` data-rqadd="${esc(x.id)}"` : '', pic(c.l[0].id), esc(it ? it.title : /^Field photo /.test(x.item) ? 'No diagram for this photo yet' : x.item), `${clock(c.at)} · ${esc(x.stations || (c.l[0].where || '').split(', ')[0] || 'no location in the photo')}`, '',
          (it ? (STG[x.id] === 1 ? '<span>Finding the stage</span>' : `<span></span><button type="button" class="btn sm" data-attach="${esc(x.id)}">Pick its stage</button>`) : x.status === 'needs info' ? `<button type="button" class="lnk sm" data-rqs="1">Answer needed</button><button type="button" class="btn alt sm" data-rqadd="${esc(x.id)}">Add photo</button>` :
            `<span>${c.l.length > 1 ? c.l.length + ' photos · ' : ''}${x.status === 'phone' ? 'Waiting for signal' : x.status === 'building' ? 'Diagram being built' + (x.msg ? ': ' + esc((isStep(x.msg) || {t: x.msg}).t) : '') : x.status === 'ready' ? 'Diagram ready' : isStop(x) ? 'Stopped' : 'Sent to the builder'}</span>` + (jo ? `<button type="button" class="btn sm" data-join="${esc(x.id)}">Add to the one being built</button>` : isStop(x) ? `<button type="button" class="btn sm" data-again="${esc(x.id)}">Build</button>` : '') + (op ? `<button type="button" class="btn alt sm" data-rqadd="${esc(x.id)}">Add photo</button>` : ''))); }
      return row('button', ` data-card="${esc([c.day, c.item, c.stage].join('|'))}"`, s3(c.item, c.stage), esc(c.title), stg(c.stage, c.sname) + (!c.it ? ' · ' + (CLD ? 'Diagram not on this phone yet' : 'Loading the diagram…') : c.n && !c.done ? ` · ${c.n} of ${c.all}` : ''),
        c.done ? '<span class="ack" role="img" aria-label="Verified, ' + c.n + ' of ' + c.all + ' checked">✓</span>' : GO, '', c.done ? ' ok' : '');
  }
  // ---- the stage sheet's field photos, above its section and checklist (index.html, enhance): thumbnails that the Photos switch on the title card shows or hides (user, 12/24/26:
  // "Create a filter on the stage item diagrams that I can put to show the collage of field photos above the diagram for verification"; "make the default always be toggled on for
  // field photos"). Only on the stage sheet, the view an Item Work card or field photo opens, with that card's photos, newest first; the full diagram never shows a field photo
  // (user, same day: "When Full Diagrams are opened never show field photos"), so index.html passes no card there and the box is taken out.
  // Every photo is the same square thumbnail, three across (user, same day: "The field photos need to be evenly sized and only show the thumbnail of the field photos"; big enough to
  // verify, not too big; "proceed with this design implementation"): the middle of the photo fills the square, nothing is written on it. Two rows at most: with more than six photos
  // the sixth tile says "+N" and a tap shows the rest. A tap on a thumbnail opens the whole photo with its station stamp (two fingers zoom; "Change stage" and "Delete photo", which
  // asks first). "Add photo" is always there, and nothing else is written on the card. Until this change the card had one large photo and two small ones, and a tap swapped them.
  let COL = {k: '', all: false};
  function photoCard(d, stage, item, card) {      // card = the Item Work card the stage sheet was opened from; null in the full diagram
    let box = d.getElementById('vc-photos'); const own = !!(card && card.item === item && card.stage === stage);
    if (!own || !on() || !PREF.get('photos', true)) { if (box) box.remove(); return; }
    const day = card.day, c = stageCard(day, item, stage), ph = c.ph.slice().reverse(), ck = [item, stage, day].join('|');
    if (COL.k !== ck) COL = {k: ck, all: false};
    if (!box) { const v = d.querySelector('.card.vw'); if (!v) return; box = d.createElement('div'); box.id = 'vc-photos'; box.className = 'card'; v.before(box); }
    const key = JSON.stringify([ck, ph.map(p => p.id), COL.all]); if (box.dataset.k === key) return; box.dataset.k = key;
    const more = !COL.all && ph.length > 6 ? ph.length - 5 : 0, list = more ? ph.slice(0, 6) : ph;
    const tile = (p, n) => `<button type="button" class="vpi" ${n ? 'data-all="1"' : `data-p="${esc(p.id)}"`} aria-label="${n ? `Show ${n} more field photos` : `Open field photo, ${clock(p.at)}`}"><img alt="" data-ph="${esc(p.id)}">${n ? `<em>+${n}</em>` : ''}</button>`;
    box.innerHTML = (ph.length ? `<div class="vcg">${list.map((p, i) => tile(p, i === 5 ? more : 0)).join('')}</div>` : '') +
      `<div class="vcf"><button type="button" class="vpl vca" data-a="add"><svg viewBox="0 0 24 24" aria-hidden="true">${CAM}</svg>Add photo</button></div>`;
    box.onclick = e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.all) { COL.all = true; return photoCard(d, stage, item, card); }
      if (b.dataset.p) return onePhoto(ph.find(p => p.id === b.dataset.p), c); if (b.dataset.a === 'add') addPage(c); };
    thumbs(box);
  }
  function onePhoto(p, c) { page(`Field photo · ${clock(p.at)}`, `<div class="zm" id="phzm"><img class="big" alt="Field photo" data-ph="${esc(p.id)}" draggable="false"></div>${p.where ? `<p class="hint">${esc(p.where)}</p>` : ''}<div class="row"><button type="button" class="btn alt" id="phmv">Change stage</button><button type="button" class="btn stp" id="phdel">Delete photo</button></div>`); $('phdel').onclick = () => photoAsk(c, p); $('phmv').onclick = () => movePage(c.day, c.item, c.stage); pinch($('phzm')); thumbs(); }
  // The opened photo: two fingers zoom it (to 6 times), one finger moves it while it is zoomed, two quick taps zoom in and back. Not zoomed, one finger scrolls the page as before.
  function pinch(box) {
    const P = new Map(); let z = 1, x = 0, y = 0, d0 = 0, z0 = 1, m0 = null, last = 0;
    const put = () => { const im = box.firstElementChild; if (!im || !im.style) return; const w = box.clientWidth * (z - 1) / 2, h = box.clientHeight * (z - 1) / 2; x = Math.max(-w, Math.min(w, x)); y = Math.max(-h, Math.min(h, y)); im.style.transform = z > 1 ? `translate(${x}px,${y}px) scale(${z})` : ''; box.style.touchAction = z > 1 ? 'none' : 'pan-y'; };
    const gap = () => { const [a, b] = [...P.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
    box.onpointerdown = e => { P.set(e.pointerId, {x: e.clientX, y: e.clientY}); try { box.setPointerCapture(e.pointerId); } catch (x) {}
      if (P.size === 2) { d0 = gap(); z0 = z; m0 = null; } else if (P.size === 1) { m0 = {x: e.clientX - x, y: e.clientY - y}; if (e.timeStamp - last < 320) { z = z > 1 ? 1 : 2.5; x = y = 0; put(); last = 0; } else last = e.timeStamp; } };
    box.onpointermove = e => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, {x: e.clientX, y: e.clientY}); if (P.size === 2) { z = Math.max(1, Math.min(6, z0 * gap() / d0)); put(); } else if (z > 1 && m0) { x = e.clientX - m0.x; y = e.clientY - m0.y; put(); } };
    box.onpointerup = box.onpointercancel = e => { P.delete(e.pointerId); if (P.size === 1) { const a = [...P.values()][0]; m0 = {x: a.x - x, y: a.y - y}; } if (z < 1.05) { z = 1; put(); } };
  }
  // Delete one field photo of an Item Stage (user, 12/23/26: "Give me the option to delete field photos in item stages on the diary report section"): the bin on the photo, or "Delete
  // photo" under the opened one, with one question. Written as an empty entry for the photo, so it leaves the card on every device; the Item Stage PDF is made again from the photos that stay
  // (settle). With the last photo the card leaves the day; the checks stay in the record. A photo still waiting on this phone is not uploaded any more.
  const TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10.2 10.5v5.5M13.8 10.5v5.5"/></svg>';
  function photoAsk(c, p) {
    if (!p) return; const D = document.createElement('dialog'), last = stagePhotos(c.day, c.item, c.stage).filter(id => id !== p.id).length === 0; D.className = 'stopd'; D.setAttribute('aria-labelledby', 'phd-t');
    D.innerHTML = `<b id="phd-t">Delete this field photo?</b><span class="hint">${clock(p.at)}${last ? ' · the only photo on this card, so the card is removed from the day' : ''}</span><div class="vtwo"><button type="button" class="btn alt" data-k="0">Keep</button><button type="button" class="btn stp" data-k="1">Delete</button></div>`;
    D.addEventListener('close', () => D.remove()); D.addEventListener('click', e => { if (e.target === D) return D.close(); const b = e.target.closest('button'); if (!b) return; D.close(); if (b.dataset.k === '1') photoDel(c, p.id); });
    document.body.appendChild(D); D.showModal();
  }
  function photoDel(c, id) {
    add(c.day, c.item, c.stage, 'photo:' + id, ''); del('blobs', id).catch(() => {}); settle(c.day, c.item, c.stage); drawWork(); if (!$('page').hidden) closePage(); else redraw();
  }
  const DOWN = '<path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/>', CAM = '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.7l1.3-2h7l1.3 2h1.7A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.8"/>';
  const icon = p => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  function waitPage(id) {      // the photos of a diagram that is being built, and "Add photo"
    const x = openRq(id); if (!x) return; const l = unplaced(x), t = /^Field photo /.test(x.item) ? 'Diagram being built' : x.item;
    addPage({wait: id, title: t, item: WAITS, stage: 0, day: '', sub: 'The photos go onto their stage when the diagram is ready.', top: l.length ? `<div class="phs">${l.map(p => `<span class="wph"><img alt="Field photo, ${clock(p.at)}" data-ph="${esc(p.id)}">${p.own ? '' : `<button type="button" class="lnk sm" data-wdrop="${esc(p.id)}">Remove</button>`}</span>`).join('')}</div>` : ''}); thumbs();
  }
  function addPage(c) {
    page('Add photo', `<b>${esc(c.title)}</b><p class="hint" style="margin:0 0 8px">${c.sub ? esc(c.sub) : `Stage ${c.stage + 1}${c.sname ? ' · ' + esc(c.sname) : ''}`}</p>${c.top || ''}<div id="apb" style="display:flex;flex-direction:column;gap:10px"><div class="row"><label class="btn camb" for="apcam">${icon(CAM)}Take a field photo</label><input class="sr" type="file" id="apcam" accept="image/*" capture="environment"></div>` +
      `<div class="row"><label class="btn alt camb" for="appick">${icon(DOWN)}Choose field photos</label><input class="sr" type="file" id="appick" accept="image/jpeg,image/*" multiple></div></div><div id="apm" role="status" aria-live="polite" style="display:flex;flex-direction:column;gap:10px"></div>`);
    if (c.wait) { const u = onClose; onClose = () => { if (u) u(); draw(); }; }
    for (const id of ['apcam', 'appick']) $(id).onchange = e => { const f = [...e.target.files]; if (f.length) addPhotos(f, id === 'apcam', c); };
    $('apcam').onclick = e => { if (camFor((b, head, g) => { if (!$('page').hidden && $('apb')) addPhotos([b], true, c, {head, g}); })) e.preventDefault(); };      // the camera with the live station over the picture
  }
  async function addPhotos(files, cam, c, shot) {      // each photo goes under the day it was taken; one far from the item's limits is asked about first
    const M = $('apm'), say = t => { M.innerHTML = `<span class="hint"><span class="spin" aria-hidden="true"></span>${t}</span>`; }, L = [], head = shot && shot.head || null; let bad = 0, had = 0, full = false; $('apb').style.display = 'none'; say(files.length > 1 ? `Reading ${files.length} photos…` : 'Reading the photo…');
    const wx = c.wait && allRq().find(x => x.id === c.wait), at0 = new Set(c.wait ? (wx ? rqShots(wx) : []).map(p => p.at) : Object.values(R.cur).filter(e => e.v && e.item === c.item && e.stage === c.stage && e.f.startsWith('photo:')).map(e => e.at));
    for (const f of files) {
      let url, g = null, when = new Date(); try { url = await shrink(f, 1568); } catch (e) { bad++; continue; }
      if (cam) { say('Getting your position…'); g = await (shot && shot.g || camRead());
        while (!g) { const again = await new Promise(res => { M.innerHTML = '<b>No position for this photo yet</b><div class="row"><button type="button" class="btn" id="apre">Try again</button><button type="button" class="btn alt" id="apgo">Add without the station</button></div>'; $('apre').onclick = () => res(true); $('apgo').onclick = () => res(false); }); if (!again) break; say('Getting your position…'); g = await camRead(); } } else try { const h = await f.slice(0, 262144).arrayBuffer(); try { g = exifGps(h); if (g) g.src = 'the photo'; } catch (e) {} when = exifDate(h) || (f.lastModified ? new Date(f.lastModified) : when); } catch (e) {}
      if (when > new Date()) when = new Date(); if (!cam && at0.has(when.getTime())) { had++; continue; } at0.add(when.getTime());
      const r = g && GPS ? g.r || GPS.station(g.lat, g.lon) : null; try { url = await stampPhoto(url, stampLines(g, when, head)); } catch (e) {} L.push({url, at: when.getTime(), more: head ? {heading: head.deg, hacc: head.acc} : undefined, where: readWhere(g, head), far: !!(r && c.it && offItem(c.it, r)),
        taken: when.toLocaleString([], {month: '2-digit', day: '2-digit', year: '2-digit', hour: 'numeric', minute: '2-digit'})}); }
    const save = async list => { say('Adding…'); const days = {}; for (const p of list) { try { const s = c.wait ? await saveWait(c.wait, p.url, p.where, p.taken, p.at, p.more) : await savePhoto(p.url, c.item, c.stage, null, p.where, p.taken, p.at, p.more); days[s.day] = (days[s.day] || 0) + 1; } catch (e) { full = true; } } drawWork(); finish(days); };
    const finish = days => { if ($('page').hidden || !$('apm')) return; const away = c.wait ? [] : Object.entries(days).filter(([d]) => d !== c.day), t = [...away.map(([d, n]) => `${n > 1 ? n + ' photos were' : '1 photo was'} taken on ${us(d)}, so ${n > 1 ? 'they are' : 'it is'} on that day's card.`), ...(had ? [`${had > 1 ? had + ' photos were' : '1 photo was'} already on this card.`] : []), ...(bad ? [`${bad > 1 ? bad + ' photos' : '1 photo'} could not be read.`] : []), ...(full ? ['Not every photo could be stored on this phone. Free some space and try again.'] : [])];
      if (!t.length) { closePage(); if (c.wait) autoStage(); return; } M.innerHTML = t.map(x => `<span>${x}</span>`).join('') + '<div class="row"><button type="button" class="btn" id="apok">Done</button></div>'; $('apok').onclick = closePage; };
    const far = L.filter(p => p.far); if (!far.length) return save(L);
    M.innerHTML = `<b>Is this the right item?</b><span>${far.length > 1 ? far.length + ' photos were' : 'This photo was'} taken outside the limits of ${esc(c.title)}: ${esc([...new Set(far.map(p => p.where || 'outside the stationed lines'))].join('; '))}.</span><div class="phs">${far.map(p => `<img alt="Field photo" src="${p.url}">`).join('')}</div>` +
      `<div class="row"><button type="button" class="btn" id="apyes">Add ${far.length > 1 ? 'them' : 'it'} anyway</button><button type="button" class="btn alt" id="apno">Leave ${far.length > 1 ? 'them' : 'it'} out</button></div>`;
    $('apyes').onclick = () => save(L); $('apno').onclick = () => { const l = L.filter(p => !p.far); l.length ? save(l) : closePage(); };
  }

  // ---- Daily Diary (12/22/26): stage sheets and location maps by day. The files are in storage as app-items/sheets/ss-<YYYYMMDD>-<item key>-s<N>.pdf and
  // app-items/maps/lm-<YYYYMMDD>.pdf, with a small picture of the sheet's first photo as app-items/thumbs/<sheet id>.jpg, so the name says the day, item and stage; sheets still being made come from the requests. ----
  const parseSheet = id0 => { const id = sheetOf(id0), m = id.match(/^ss-20(\d\d)(\d\d)(\d\d)-(.+)-s(\d+)$/); return m && {id, day: `${m[2]}/${m[3]}/${m[1]}`, item: m[4], stage: VRules.stage(itemOf(m[4]), RB(), '', +m[5] - 1, Date.parse(`20${m[1]}-${m[2]}-${m[3]}T23:59:59`))}; };
  async function pullSheets() {
    if (!on()) return;
    if (!Object.keys(SH).length) { try { SH = await get('kv', 'sheets') || {}; drawWork(); } catch (e) {} }
    try {
      const next = {}; for (const pre of ['app-items/sheets/', 'app-items/maps/', 'app-items/thumbs/']) { let c = ''; do { const r = await call(`/docs/${pre}${c ? '?cursor=' + encodeURIComponent(c) : ''}`); for (const o of r.objects) if (/\.(pdf|jpg)$/.test(o.key)) next[(o.key.endsWith('.jpg') ? 'th-' : '') + o.key.slice(pre.length, -4)] = Date.parse(o.uploaded); c = r.cursor; } while (c); }
      SH = next; await put('kv', 'sheets', SH); drawWork();
    } catch (e) {}
  }
  function allSheets() {
    const out = {}, seen = {}; for (const e of Object.values(R.cur)) if (e.f.startsWith('photo:')) { const id = sheetId(e.day, e.item, e.stage); seen[id] = seen[id] || !!e.v; }
    const put1 = (id, o) => { const p = parseSheet(id); if (p && seen[id] !== false && notGone(['s', iso(p.day), p.item, p.stage].join('|'))) out[id] = {...p, ...o}; };      // false = every photo was moved off this stage
    for (const sid of new Set([...RQ, ...R.rq].filter(x => x.id.startsWith('ss-')).map(x => sheetOf(x.id)))) { const x = sheetReq(sid); if (x.status !== 'cancelled') put1(sid, {ready: x.status === 'ready', label: x.status === 'building' ? 'Being made' : x.status === 'needs info' ? 'Not made yet' : x.status === 'phone' ? 'Waiting for signal' : 'Queued'}); }
    for (const id of Object.keys(SH)) if (id.startsWith('ss-')) put1(id, {ready: true, label: ''});
    return Object.values(out);
  }
  const sheetDays = () => on() ? [...new Set([...photoDays(), ...allSheets().map(s => s.day), ...Object.keys(SH).map(k => k.match(/^lm-20(\d\d)(\d\d)(\d\d)$/)).filter(Boolean).map(m => `${m[2]}/${m[3]}/${m[1]}`)])] : [];
  const sheetsOf = d => !on() ? [] : allSheets().filter(s => s.day === d).map(s => { const i = info(s.item, s.stage, 'photo:'); return {...s, title: i.title, sname: i.sname, move: stagePhotos(iso(d), s.item, s.stage).length ? [iso(d), s.item, s.stage].join('|') : ''}; }).sort((a, b) => a.title.localeCompare(b.title, undefined, {numeric: true}) || a.stage - b.stage);
  const mapOf = d => { const id = 'lm-' + iso(d).replace(/-/g, ''); return on() && SH[id] ? id : ''; };
  function openSheet(id) { const s = parseSheet(id), q = sheetReq(id); openDoc({t: 'doc', code: 'Work', no: `${info(s.item, s.stage, 'photo:').title} · Stage ${s.stage + 1}`, key: `app-items/sheets/${id}.pdf`, v: SH[id] || (q && q.upd) || 0}); }
  const TH = {};      // pictures already on screen: a redraw does not load them again
  async function sheetThumbs(root) {      // the sheet's own picture; before it exists, the field photo in the record; else the sheet icon stays
    for (const el of root.querySelectorAll('[data-th]')) { const id = el.dataset.th, v = SH['th-' + id], k = id + '|' + (v || 0), put = u => { const im = new Image(); im.className = 'im'; im.alt = ''; im.src = u; el.replaceWith(im); };
      if (TH[k]) { put(TH[k]); continue; }
      (async () => { try { let b; if (v) b = await (await docFetch(`app-items/thumbs/${id}.jpg`, v)).blob();
        else { const e = Object.values(R.cur).find(e => e.v && e.f.startsWith('photo:') && sheetId(e.day, e.item, e.stage) === id); if (!e) return; const ph = e.f.slice(6); b = await get('blobs', ph) || await (await docFetch(`field-photos/${ph}.jpg`, '1')).blob(); }
        TH[k] = URL.createObjectURL(b); const now = el.isConnected ? el : document.querySelector(`[data-th="${CSS.escape(id)}"]`); if (now) { const im = new Image(); im.className = 'im'; im.alt = ''; im.src = TH[k]; now.replaceWith(im); } } catch (e) {} })(); }
  }
  function openMap(id) { openDoc({t: 'doc', code: 'Location map', no: `${id.slice(7, 9)}/${id.slice(9, 11)}/${id.slice(5, 7)}`, key: `app-items/maps/${id}.pdf`, v: SH[id]}); }

  // ---- the stage of a photo a diagram was built from (user 12/22/26: "the stage should already be picked"): the builder's answer names it ("Your photo is Stage 3");
  // else the match service picks it from the new diagram's stages. "Change stage" stays on the card. Only when neither can tell does the card ask. ----
  const STG = {};      // request id: 1 = finding the stage, 2 = no stage could be told
  let synced = false, staging = false;
  const stagePhotos = (day, item, stage) => Object.values(R.cur).filter(e => e.v && e.day === day && e.item === item && e.stage === +stage && e.f.startsWith('photo:')).map(e => e.f.slice(6));
  function attach(q, key, stage, how) {      // how = why this stage, for the photo it was read from; the others were put with it by the inspector
    const l = unplaced(q); l.forEach((p, i) => { const day = dayOf(p.at), {id, k, at, own, day: d0, ...rest} = p;
      add(day, key, stage, 'photo:' + id, JSON.stringify({id, at, by: 'picked', confidence: '', evidence: '', ...rest, ...(i ? {} : how)}), at); sheetRq(day, key, stage, at); });
    if (l.length) { keep(); sync(); }
  }
  const toURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  const saidStage = msg => +(String(msg || '').match(/\byour photo (?:is|shows) Stage (\d+)\b/i) || [])[1] || 0;
  // ---- What the match is told about an item (12/27/26; user: "The point is an Inspector can easily verify the construction item with no friction"): the stage last
  // photographed (work does not go backward), what each stage looks like (engine/stage_looks.py, by item type and stage name), and the matches the inspector changed on
  // items of the same type (kept in the shared record since 12/29/26, the newest three are sent). The answer may name the checks the photo shows (seen), kept with the photo. ----
  /*LOOKS*/ const LOOKS = {"Access Road": {"Clear and grub": "Brush and topsoil stripped, bare rough ground, a loader or dozer. Not yet graded smooth.", "Compact the subgrade": "Smooth tight soil surface with roller marks, a roller or water truck. No rock base on it.", "Final check and tie-in": "Finished rock surface, edges tied into the existing ground, no equipment working.", "Grade the subgrade": "Native soil cut and shaped to a smooth road bed, a grader or dozer working. No rock base on it.", "Layout": "Stakes, lath or paint marks on undisturbed ground. No earthwork yet.", "Place 6″ Class 2 AB": "Gray or tan crushed rock base spread over the road bed, being spread or rolled.", "Protection and BMPs": "Fiber rolls, silt fence, cones or signs set out. Ground still undisturbed."}, "Concrete Barrier": {"Abrasive blast finish and final check": "Finished barrier with a uniform blasted surface, backfill complete, area cleaned up.", "Backfill and grade behind the barrier": "Soil being placed and compacted against the back of the finished barrier, graded toward it.", "Barrier reinforcement and forms": "Tall barrier bars tied above the footing, forms or a slipform machine set. Barrier concrete not placed.", "Compact the base under the footing": "Trench bottom smooth and compacted, a plate compactor or small roller. No bars in the trench.", "Excavate for the footing": "An open trench along the barrier line, spoil beside it, an excavator. Trench bottom is bare soil.", "Excavate for the footing and the transition": "An open trench along the barrier line, spoil beside it, an excavator. Trench bottom is bare soil.", "Finish, cure and joints": "Full height barrier, forms off, curing compound or cover on it, joints sawed or formed. Open trench still beside it.", "Footing reinforcement, stirrups and dowels": "Bar reinforcement tied in the footing trench with stirrups or dowels standing up. No concrete yet.", "Layout": "Paint marks, stakes or string line along the barrier line. No excavation yet.", "Place the barrier": "Barrier concrete being placed or freshly placed to full height, a slipform machine or forms and a concrete truck.", "Place the barrier and the transition": "Barrier concrete being placed or freshly placed to full height, a slipform machine or forms and a concrete truck.", "Place the footing and erosion tongue": "Fresh or hardened concrete footing at about ground level with bars standing out of it. No barrier wall yet.", "Traffic control, utilities and protection": "Cones, K-rail or signs, utility paint marks. No excavation yet."}, "JPCP": {"Asphalt treated permeable base (ATPB)": "Coarse open black asphalt base, rocky with visible voids, placed in the strip.", "Class 2 AB under the shoulder": "Crushed rock base spread and rolled in the shoulder strip. No dark asphalt base on it.", "Dowel bars and tie bars": "Dowel bar baskets or tie bars set on the black base ahead of paving. No new concrete there yet.", "Grind the existing concrete edge and prepare the isolation joint": "Grinding or a ground strip along the edge of the existing concrete, joint filler board being set at that edge.", "HMA (Type A) base": "Smooth black asphalt base paved in the excavation, a paver or roller. No dowel baskets or concrete on it.", "Isolation joint seal": "Sealant or a seal strip being placed in the joint between the new and the existing concrete.", "Layout": "Paint marks, stakes or string line on the existing pavement or shoulder. Nothing removed yet.", "Place the JPCP shoulder and saw its joints": "Concrete shoulder being placed beside the lane, or a new narrow concrete strip with sawed joints.", "Place, finish, texture and cure the JPCP": "Fresh gray concrete being placed, a paving machine or screed, finishers, texture or white curing compound on the surface.", "Roadway excavation to the grading plane": "Open excavation down to soil across the lane width, an excavator or grader, trucks hauling. No base placed.", "Saw the contraction joints": "Hardened new concrete with fresh saw cuts across it, a concrete saw, slurry on the slab.", "Sawcut and remove the existing asphalt shoulder": "A sawcut line and the old asphalt shoulder broken out or being loaded. Base or soil exposed.", "Strength, smoothness and final check": "Finished cured concrete pavement, joints done, a profiler or straightedge, no forms or pavers.", "Subgrade grading and compaction": "Smooth graded soil bed with roller marks at the bottom of the excavation. No asphalt or concrete on it."}, "MVP": {"Bench and prepare the foundation": "Steps or benches cut into the existing slope, stripped foundation ground. No embankment placed.", "Bench and prepare the foundation (fill only)": "Steps or benches cut into the existing slope, stripped foundation ground. No embankment placed.", "Class 2 aggregate base": "Gray or tan crushed rock base spread and rolled on the pad. No asphalt on it.", "Cut to the grading plane": "Excavation into the slope down to a flat pad, an excavator or loader, spoil hauled off. No rock base.", "Embankment lifts to the fill slope": "Soil placed in layers and rolled, a new slope taking shape, a water truck or roller.", "Embankment lifts to the fill slope (fill only)": "Soil placed in layers and rolled, a new slope taking shape, a water truck or roller.", "Final check": "Finished pad, fence and paving complete, area cleaned up.", "Finish slope and final check": "Finished paved pad, slopes dressed, erosion control in place, no equipment.", "Grading plane and slope check": "A flat smooth compacted soil pad with trimmed slopes, a string line or level. No rock base on it.", "Layout and staking": "Stakes, lath and paint marks beside the shoulder. Ground undisturbed.", "Protect, clear and grub": "Fiber rolls or fence set, brush removed, bare stripped ground. No cut or fill yet.", "Ribbon gutter": "Forms or a narrow concrete gutter strip along the edge of the pad.", "Sawcut, remove concrete and clear": "Sawcut lines, broken out concrete being removed, the area cleared.", "Tack coat and HMA Type A": "Black asphalt being paved or rolled on the rock base, a shiny tack coat ahead of it.", "Tack coat and RHMA-G surface": "A second, darker and coarser asphalt layer over the first, a paver or roller.", "Toll pad concrete": "Forms and fresh or new gray concrete slab for the toll pad.", "Toll pad fence and gate": "Chain link fabric and a gate hung on the posts around the pad.", "Toll pad fence posts": "Fence posts set in concrete footings around the pad. No fence fabric on them."}, "Midwest Guardrail System": {"Blocks and W-beam rail": "W-beam rail, two waves, bolted to blocks on the posts.", "Bolt the transition to the barrier": "The thrie beam bolted to the concrete barrier or bridge rail with a connector plate.", "Delineation and final check": "Complete rail with reflectors or delineators on it, ground restored, no equipment.", "Grade the rail line and hinge point": "Shoulder edge and hinge point graded smooth along the rail line. No posts in the ground.", "In-line terminal": "End terminal at the end of the rail: an impact head or a rail end running down to an anchor, with a cable.", "Layout": "Paint dots or stakes at post locations along the shoulder. No posts in the ground.", "Set the line posts": "Steel or wood posts standing in a line at even spacing, a post driver. No rail on them.", "Set the transition posts T1 to T8": "Closely spaced larger posts near a concrete barrier or bridge rail. No rail on them yet.", "Transition blocks and thrie beam": "Wider thrie beam rail, three waves, on the closely spaced posts next to the barrier."}, "Retaining Wall Toe Backfill and Grading": {"Bring backfill to grade and compact": "Backfill near final height at the wall, a compactor working, a tight surface.", "Clean out the toe area": "Loose soil and debris removed along the bottom of the wall, footing or toe exposed.", "Final check": "Finished graded toe, weepholes clear, area cleaned up, no equipment.", "Finish grade at the face of wall": "Smooth graded surface sloping from the face of the wall, a grade mark visible on the wall.", "Layout and FG stakes at the face of wall": "Stakes or marks along the face of the retaining wall. Toe area untouched.", "Place structure backfill over the toe in lifts": "Soil being placed in layers against the bottom of the wall, a small compactor.", "Protect the wall, weepholes and utilities": "Wall face, weepholes or utilities covered or flagged. No backfill placed."}, "Roadside Grading": {"Clear and grub": "Brush and topsoil stripped, bare rough ground. Not yet cut to shape.", "Cut to the graded surface": "An excavator, dozer or grader cutting the slope or flat area, rough graded soil.", "Erosion control": "Hydroseed (green or tan mat), straw, fiber rolls or blankets on the finished slope.", "Excavate the swale": "A shallow V or flat bottom channel cut in the soil along the grading.", "Finish grade and grade check": "Smooth trimmed soil surface at final shape, a grader or string line, no loose piles.", "Layout and slope stakes": "Slope stakes and lath with cut or fill marks on undisturbed ground.", "Protection and BMPs": "Fiber rolls, silt fence or cones set out. Ground still undisturbed."}, "Slope Paving": {"Backfill and grade the abutment slope to the grading plane": "Bare soil slope under the bridge graded and compacted smooth. No forms or bars.", "Cut the toe and set the edge forms": "A toe trench cut at the bottom of the slope and edge forms set. No bars on the slope.", "Final check": "Finished cured slope paving, forms stripped, edges backfilled.", "Finish, grooves and cure": "Concrete surface floated with grooves or score lines, curing compound or cover on it.", "Layout": "Paint marks or stakes on the abutment slope under the bridge. Existing paving untouched.", "Place the concrete": "Fresh concrete being placed and struck off on the slope, a pump or chute.", "Place the reinforcement": "A grid of bars or wire mesh on chairs over the slope. No concrete.", "Remove the existing rolled edge": "The old rolled concrete edge broken out or sawcut at the slope paving.", "Set the expanded polystyrene, joint filler and drain outlet": "White foam board, joint filler strips or a drain outlet pipe set at the abutment or edges."}, "Stamped Concrete": {"Broom finish and V-grooves": "Broom lines and V-grooves in the colored concrete, finishers working it.", "Clear, excavate and compact": "The area excavated and compacted to a smooth bed. No forms.", "Cure and protect": "Finished colored concrete covered or coated for curing, forms still on.", "Forms and subgrade check": "Edge forms set around a smooth compacted bed. No concrete.", "Layout": "Paint marks or stakes on the island or strip. Existing surface untouched.", "Place and float the colored concrete": "Fresh colored concrete, red or tan, being placed and floated inside the forms.", "Strip forms and final check": "Hardened colored concrete with the forms stripped, edges backfilled."}, "Vegetation Control": {"Block-outs at the posts": "Foam or plastic block-outs placed around the guardrail posts.", "Clear the strip": "Weeds and loose soil removed in a strip under and behind the guardrail.", "Excavate, grade and compact": "A shallow smooth compacted strip excavated under the guardrail. No forms.", "Forms and subgrade check": "Edge forms set along the strip under the guardrail. No concrete.", "Joints, finish and cure": "Concrete finished with joints cut or tooled across the strip, curing compound on it.", "Layout": "Paint marks or stakes along the guardrail. Ground untouched.", "Place and strike off the minor concrete": "Fresh gray concrete being placed and struck off in the strip under the guardrail.", "Strip forms and final check": "Hardened concrete strip under the guardrail, forms stripped, edges backfilled."}}; /*LOOKS END*/
  function lastShot(key) { let b = null; for (const e of Object.values(R.cur)) if (e.v && e.item === key && e.f.startsWith('photo:') && (!b || e.at > b.at)) b = e; return b ? {stage: +b.stage + 1, day: us(b.day)} : null; }
  let FIX = []; try { FIX = JSON.parse(localStorage.getItem('vc-fixes') || '[]'); } catch (e) {}
  function fixAdd(item, from, to, ev) { const it = ITEMS.find(i => i.key === item); if (!it || !it.stages[from] || !it.stages[to]) return; const nm = n => `Stage ${n + 1} · ${it.stages[n]}`;
    FIX = [{type: it.type || '', from: nm(from), to: nm(to), ev: String(ev || '').slice(0, 200), at: Date.now()}, ...FIX].slice(0, 30); try { localStorage.setItem('vc-fixes', JSON.stringify(FIX)); } catch (e) {} fixUp(); sync(); }
  const asked = (it, bare, pinned) => ({key: it.key, title: it.title, loc: it.loc.join(' · '), look: it.look || '', ...(pinned ? {pinned: 1} : {}), ...(lastShot(it.key) ? {last: lastShot(it.key)} : {}),
    ...(bare ? {} : {fixes: fixes().filter(f => f.type && f.type === it.type).slice(0, 3).map(({from, to, ev}) => ({from, to, ev}))}),
    stages: it.stages.map((n, k) => ({name: n, ...((LOOKS[it.type] || {})[n] ? {look: LOOKS[it.type][n]} : {}), checks: bare ? [] : ((it.checks || [])[k] || []).map(c => c[1] || '(no longer a check)')}))});
  const seenIn = (day, item, stage) => { const o = new Set(); for (const p of stageCard(day, item, stage).ph) for (const n of Array.isArray(p.seen) ? p.seen : []) o.add(n - 1); return o; };      // rows (0-based) of the stage's checks that a photo of this card shows
  async function stageOf(it, id, where) {      // the stage of one item a photo shows, from the match service: {n: 1.. or 0, confidence, evidence}; throws without signal
    const b = await get('blobs', id) || await (await docFetch(`field-photos/${id}.jpg`, '1')).blob(), url = await shrink(b, 1568).catch(() => toURL(b));
    const r = await call('/', {method: 'POST', json: {image: url.split(',')[1], where, candidates: [asked(it, false, true)]}});
    const m = r.match || {}, a = m.item_key === it.key && m.stage ? m : (m.alternatives || []).find(a => a.item_key === it.key && a.stage), n = a ? a.stage : 0;
    return {n: n >= 1 && n <= it.stages.length ? n : 0, confidence: a === m ? m.confidence || 'low' : 'low', evidence: m.evidence || ''};
  }
  async function autoStage() {
    if (staging || !synced || err || !ITEMS.length) return; staging = true; let moved = false;      // synced: a stage already chosen on another device is known
    try { for (const q of photoRqs()) {
      const it = q.status === 'ready' && q.item_key && ITEMS.find(i => i.key === q.item_key); if (!it) continue; const pl = placed(q); if (pl) { moved = true; attach(q, pl.item, pl.stage); continue; } if (STG[q.id]) continue;      // its first photo already has a stage: the ones added later go with it
      let n = saidStage(q.msg), how = {by: 'matched', confidence: 'high', evidence: 'Named by the diagram builder.'};
      if (!(n >= 1 && n <= it.stages.length)) { STG[q.id] = 1; moved = true; drawWork();
        try { const p = unplaced(q)[0], r = await stageOf(it, p.id, p.where || q.stations || ''); n = r.n; how = {by: 'matched', confidence: r.confidence, evidence: r.evidence}; STG[q.id] = 2; }
        catch (e) { if (e.status) STG[q.id] = 2; else delete STG[q.id]; break; } }      // no signal: tried again later
      if (n >= 1 && n <= it.stages.length) { moved = true; attach(q, it.key, n - 1, how); }
    } } finally { staging = false; if (moved) drawWork(); }
  }

  let PICK = null;      // what the open "pick the stage" page is for
  function movePage(day, item, stage) {      // several photos: all move unless one is unticked
    const it = ITEMS.find(i => i.key === item), ph = stagePhotos(day, item, stage); PICK = {move: {day, item, stage: +stage}}; setTimeout(() => thumbs());
    page('Change stage', (ph.length > 1 ? `<div class="phs">${ph.map((id, i) => `<label class="mvp"><img alt="Photo ${i + 1}" data-ph="${esc(id)}"><input type="checkbox" data-mv="${esc(id)}" aria-label="Move photo ${i + 1}" checked></label>`).join('')}</div>` : '') + `<div id="matchpick">${stageList(it ? [it] : [], {item_key: item, stage: +stage + 1})}</div>`, () => { PICK = null; });
  }
  const photosOf = () => { const {day, item, stage} = PICK.move, box = [...$('pbody').querySelectorAll('[data-mv]')]; return box.length ? box.filter(b => b.checked).map(b => b.dataset.mv) : stagePhotos(day, item, stage); };
  function cardClick(b) {
    if (b.dataset.rm) { const k = b.dataset.rm, x = k.startsWith('r|') && allRq().find(q => q.id === k.slice(2)); if (x && canStop(x)) { drawWork(); return stopAsk(x.id); } return remove(k); }
    if (b.dataset.clearq) return clearAsk(); if (b.dataset.stop) return stopAsk(b.dataset.stop); if (b.dataset.again) { b.disabled = true; return again(b.dataset.again); } if (b.dataset.rqadd) return waitPage(b.dataset.rqadd); if (b.dataset.join) return join(b.dataset.join);
    const x = b.dataset;
    if (x.card) { const [day, item, stage] = x.card.split('|'), c = stageCard(day, item, +stage); if (!c.it && !CLD) { WANT = [day, item, +stage]; return; } return c.it ? openCard(day, item, +stage) : c.pdf.open ? openSheet(c.sid) : undefined; }
    if (x.rqs) return request();
    if (x.sheet) return openSheet(x.sheet);
    if (x.attach) { const q = RQ.find(r => r.id === x.attach), it = q && ITEMS.find(i => i.key === q.item_key); if (!it) return; PICK = {attach: q};
      return page('Which stage does the photo show?', `<div id="matchpick">${stageList([it])}</div>`, () => { PICK = null; }); }
  }
  function picked(key, stage) {      // a stage button on the "pick the stage" page
    const p = PICK; PICK = null; if (!p) return;
    if (p.move) { const {day, item, stage: from} = p.move; PICK = p; const ids = photosOf(); PICK = null; if (!ids.length) { PICK = p; return; }
      if (item !== key || from !== stage) { for (const id of ids) movePhoto({id, day, item, stage: from}, key, stage); settle(day, item, from); } }
    else attach(p.attach, key, stage);
    closePage(); drawWork(); if (p.move && (p.move.item !== key || p.move.stage !== stage)) openCard(p.move.day, key, stage);      // the card follows its photo
  }
  async function picBlob(id) { const b = await get('blobs', id) || await (await docFetch(`field-photos/${id}.jpg`, '1')).blob(); if (/json|html|text/.test(b.type)) throw new Error('not a picture'); return b; }      // an answer that is no picture never shows as a broken one (12/29/26)
  async function thumbs(root) { for (const im of (root || $('pbody')).querySelectorAll('img[data-ph]:not([src])')) { const id = im.dataset.ph; try { im.src = PU[id] || (PU[id] = URL.createObjectURL(await picBlob(id))); } catch (e) { if (root) { im.removeAttribute('data-ph'); im.alt = 'Photo needs signal'; } else im.replaceWith(Object.assign(document.createElement('span'), {className: 'hint', textContent: 'photo needs signal'})); } } }

  // ---- full-screen page over the tabs ----
  let onClose = null;
  const after = f => { const c = onClose; onClose = () => { if (c) c(); f(); }; };      // what else happens when the page on screen closes
  function page(title, html, close) { onClose = close || null; $('pt').textContent = title; $('pbody').innerHTML = html; $('page').hidden = false; $('pbody').scrollTop = 0; }
  function closePage() { $('page').hidden = true; $('pbody').innerHTML = ''; if (onClose) onClose(); onClose = null; redraw(); }
  function redraw() { try { const w = $('frame').contentWindow; if (document.body.classList.contains('viewing') && w.CIDV) { w.document.getElementById('vc-note').dataset.s = ''; w.CIDV.go(w.CIDV.state().st); } } catch (e) {} }      // the open stage shows values changed elsewhere

  // ---- history ----
  function groups(evs) {      // {day: {item: {title, stages: {n: {name, rows: [{f, text, how, c, m}], note, photos}}}}} from the newest entry of each field, with earlier values
    const last = {}, old = {}; for (const e of [...evs].sort((a, b) => a.at - b.at)) { const k = K(e); if (last[k] && last[k].v !== e.v) (old[k] = old[k] || []).push(last[k]); last[k] = e; }
    const out = {};
    for (const [k, e] of Object.entries(last)) {
      const was = (old[k] || []).filter(x => x.v); if (!e.v && !was.length) continue;
      const it = ((out[e.day] = out[e.day] || {})[e.item] = out[e.day][e.item] || {title: e.title, stages: {}}), s = it.stages[e.stage] = it.stages[e.stage] || {name: e.sname, rows: {}, note: null, photos: []};
      if (e.f === 'note') { s.note = e; continue; } if (e.f.startsWith('photo:')) { try { s.photos.push(JSON.parse(e.v)); } catch (x) {} continue; }
      const m = /^x?m:/.test(e.f), id = e.f.replace(/^(x?)[cm]:/, '$1:'), r = s.rows[id] = s.rows[id] || {text: e.label, how: e.how}; r[m ? 'm' : 'c'] = e; if (m) r.was = was; if (!r.text) r.text = e.label;
    }
    return out;
  }
  function histHTML(g, one) {
    const days = Object.keys(g).sort().reverse(); if (!days.length) return '<p class="hint">Nothing recorded yet. Tick a check or type a measured value on a stage and it appears here.</p>';
    return days.map(d => `<h3 class="grp" style="margin-top:14px">${us(d)}</h3>` + Object.entries(g[d]).map(([key, it]) => `<div class="cardx">` + (one ? '' : `<button type="button" class="lnk" data-hist="${esc(key)}">${esc(it.title)}</button>`) +
      Object.entries(it.stages).sort((a, b) => a[0] - b[0]).map(([n, s]) => {
        const rows = Object.entries(s.rows).filter(([, r]) => (r.c && r.c.v) || (r.m && r.m.v) || (r.was || []).length);
        return `<div class="hs"><b>Stage ${+n + 1} · ${esc(s.name)}</b>` + rows.map(([id, r]) => { const f = id.replace(':', 'm:'), off = !(r.c && r.c.v) && !(r.m && r.m.v);
          return `<div class="hr${off ? ' off' : ''}"><span>${off ? 'Removed: ' : ''}${esc(r.text)}</span>` + (r.m && r.m.v ? `<b>${esc(r.m.v)}</b>` : '') + `<span class="hint">${clock((r.m && r.m.v ? r.m : r.c || r.m).at)}${(r.was || []).length ? ' · earlier value ' + esc(r.was.map(x => x.v).join(', ')) : ''}` +
            (one && r.how === 'measure' ? ` · <button type="button" class="lnk sm" data-fix="${esc([d, key, n, f].join('|'))}">Correct</button>` : '') + `</span></div>`; }).join('') +
          (s.note && s.note.v ? `<div class="hr"><span>Note: ${esc(s.note.v)}</span></div>` : '') +
          (s.photos.length ? `<div class="phs">${s.photos.map(p => `<img alt="Field photo, Stage ${+n + 1}" data-ph="${esc(p.id)}">`).join('')}</div>` : '') + `</div>`; }).join('') + `</div>`).join('')).join('');
  }
  async function history(key) {      // key = one item, or nothing for every item
    record(); const it = ITEMS.find(i => i.key === key), local = Object.values(R.cur).filter(e => e.item[0] !== '_' && (!key || e.item === key));
    const show = evs => { $('pbody').innerHTML = `<p class="hint" data-sync>${esc(status())}</p>` + histHTML(groups(evs), !!key); thumbs(); };
    page(key ? (it ? it.title : key) + ' · field checks' : 'Field checks', ''); show(local);
    if (key && on()) { try { let all = [], since = 0, more = true; while (more) { const r = await call(`/checks?item=${encodeURIComponent(key)}&since=${since}`); all = all.concat(r.events); more = r.more; since = r.events.length ? r.events[r.events.length - 1].n : since; }
      const ids = new Set(all.map(e => e.id)); if (!$('page').hidden && !$('pbody').querySelector('.fixing')) show(all.concat(R.q.filter(e => e.item === key && !ids.has(e.id)))); } catch (e) {} }
  }
  function fix(btn) {
    const [day, item, stage, f] = [...btn.dataset.fix.split('|').slice(0, 3), btn.dataset.fix.split('|').slice(3).join('|')], row = btn.closest('.hr'), cur = R.cur[`${day}|${item}|${stage}|${f}`] || {v: ''};
    const d = document.createElement('div'); d.className = 'row fixing'; d.innerHTML = `<input class="txt" aria-label="Corrected value" autocomplete="off"><button type="button" class="btn sm">Save</button><button type="button" class="btn alt sm">Cancel</button>`;
    row.appendChild(d); btn.hidden = true; const inp = d.querySelector('input'); inp.value = cur.v; inp.focus(); const [ok, no] = d.querySelectorAll('button');
    no.onclick = () => { d.remove(); btn.hidden = false; };
    ok.onclick = () => { const v = inp.value.trim(); if (v !== cur.v) { const old = {...cur}, e = add(day, item, stage, f, v); if (!e.label) { e.label = old.label || ''; e.how = 'measure'; } if (toScreen(e)) try { localStorage.setItem(STORE, JSON.stringify(MEM)); } catch (x) {} keep(); sync(); } d.remove(); history(item); };
  }

  // ---- sheets: governing plan sheets, Standard Plans (with the contract's Revised Standard Plans), spec pages ----
  const PRN = {ss: 4, sp: 3};      // printed page number = PDF page minus this
  let S = null, FILTER = 'all'; const DC = 'vc-docs-v1', url = (key, v) => `${base()}/docs/${key.split('/').map(encodeURIComponent).join('/')}?v=${v}`;
  const cache = () => 'caches' in self ? caches.open(DC) : Promise.resolve({match: async () => null, put: async () => {}, keys: async () => [], delete: async () => {}});
  async function docFetch(key, v) {      // saved copy first: v changes when the sheet does
    const u = url(key, v), c = await cache(), m = await c.match(u); if (m) return m;
    const r = await fetch(u, {headers: {'X-VC-Code': APPCODE}}); if (!r.ok) throw new Error(r.status === 404 ? 'This sheet is not in storage.' : `The service answered ${r.status}.`);
    await c.put(u, r.clone()).catch(() => {}); return r;
  }
  async function idx(name) { const c = await cache(), u = url(name, 'index'); try { const r = await fetch(u, {headers: {'X-VC-Code': APPCODE}, cache: 'no-store'}); if (r.ok) { await c.put(u, r.clone()).catch(() => {}); return r.json(); } } catch (e) {} const m = await c.match(u); if (!m) throw new Error('The sheet list needs signal the first time.'); return m.json(); }
  let loading = null;
  function sheets() { return S ? Promise.resolve(S) : loading || (loading = (async () => {
    const [p, s, r, x] = await Promise.all([idx('plans/index.json'), idx('std-plans/index.json'), idx('std-plans/rsp.json'), idx('spec-pages/index.json')]);
    const rsp = {}, sup = {}, D = []; for (const o of r.plans) { rsp[o.sheet] = o; if (o.supersedes) sup[o.supersedes] = o; }
    p.sheets.forEach(e => { const o = rsp[e.sheet]; D.push({t: 'plan', code: o ? o.plan : e.code || '', name: (o ? o.title + ' · ' : '') + e.group + (e.bridge && /structure|bridge|title/i.test(e.group) ? ' · Br. ' + e.bridge : ''), no: e.sheet, grp: e.group, key: e.key, v: e.sha256.slice(0, 10), rev: [e.addenda && 'Addendum ' + e.addenda.replace(' ', ', '), e.cco && 'CCO ' + e.cco].filter(Boolean).join(' · '), warn: e.warning || '', rsp: !!o}); });
    const book = 'b' + (s.source || '').length + s.pages.length; s.pages.forEach(e => { if (!e.plan) return; const o = sup[e.plan]; D.push({t: 'std', code: e.plan, name: e.title || 'Standard Plan', no: 'p. ' + (e.page - 23), key: e.key, v: book, warn: o ? `Superseded on this contract by ${o.plan} (sheet ${o.sheet}).` : '', by: o ? o.sheet : ''}); });
    for (const [b, sec, title, pg] of x.sections) D.push({t: 'spec', book: b, code: sec, name: title, no: `${b === 'sp' ? 'Special Provisions' : 'Std Specs'} p. ${pg - PRN[b]}`, pg, key: `spec-pages/${b}/${String(pg).padStart(4, '0')}.pdf`, v: x.books[b].sha256.slice(0, 10)});
    S = {D, books: x.books, plans: D.filter(d => d.t === 'plan'), by: {}}; for (const d of D) if (d.code) (S.by[d.t + d.code.toUpperCase()] = S.by[d.t + d.code.toUpperCase()] || []).push(d);
    cache().then(async c => { const cur = new Set([...D.map(d => url(d.key, d.v))]); for (const q of await c.keys()) if (/\/docs\/plans\//.test(q.url) && !q.url.endsWith('v=index') && !cur.has(q.url)) c.delete(q); }).catch(() => {});      // a replaced sheet leaves the phone
    return S; })().catch(e => { loading = null; throw e; })); }
  function find(text) {      // the stored sheets a reference names: "DP-62 / DQ-40", "Std Plan D72F Note 4", "RSP A62DA", "Std Spec 19-3.03B(1)", "SP 5-1.26"
    if (!S) return []; const out = [], add = l => (l || []).forEach(d => out.includes(d) || out.push(d)); let m;
    if ((m = text.match(/^(Std Spec|SP)s?\s+(?:Section\s+)?(\d+-\d+(?:\.\d+[A-Z]?(?:\([0-9a-z]+\))*)?)/i))) { let s = m[2].toUpperCase().replace(/\(([A-Z])\)/g, (_, c) => `(${c.toLowerCase()})`); const b = /^sp$/i.test(m[1]) ? 'sp' : 'ss'; for (;;) { const h = (S.by['spec' + s.toUpperCase()] || []).filter(d => d.book === b); if (h.length) { add(h.slice(0, 1)); break; } const n = s.replace(/(\([^()]*\)|[A-Z]|\.\d+)$/, ''); if (n === s) break; s = n; } return out; }
    for (const t of text.match(/\b(?:RSP\s+)?[A-Z]{1,4}\d{0,2}-?\d{1,3}[A-Za-z]{0,2}\d?[A-Z]?(?:-\d{1,3}[A-Z]?)?\b/g) || []) {
      const u = t.toUpperCase().replace(/\s+/g, ' '), pl = S.by['plan' + u], sd = S.by['std' + u];
      if (/std plan/i.test(text) && sd) { const r = sd[0].by && S.plans.find(d => d.no === sd[0].by); add(r ? [r] : sd); } else add(pl || (sd && !pl ? sd : null));
    } return out;
  }
  const row = d => `<button type="button" class="item" data-doc="${S.D.indexOf(d)}"><span class="t">${esc(d.code || 'Sheet ' + d.no)} <span class="pill">${esc(d.t === 'plan' ? 'sheet ' + d.no : d.no)}</span></span><span class="l">${esc(d.name)}${d.rev ? ' · ' + esc(d.rev) : ''}</span>${d.warn ? `<span class="hit">${esc(d.warn)}</span>` : ''}</button>`;
  function todays() { const day = DAYS.find(d => d.date === DAY) || DAYS[DAYS.length - 1]; if (!day || !S) return []; const out = []; for (const r of day.rows) for (const d of r.docs && r.docs.length ? r.docs.map(t => docOf(t.split(' | ')[0])).filter(Boolean) : find(r.sheets || '')) if (d.t !== 'spec' && !out.includes(d)) out.push(d); return out; }
  async function drawSheets() {
    FILTER = PREF.get('shf', FILTER);      // the document type last chosen
    if (!on()) { $('shlist').innerHTML = '<p class="hint">Plan sheets and specs open in the installed app.</p>'; $('shchips').innerHTML = ''; $('shq').hidden = true; return; }
    if (!S) { $('shlist').innerHTML = '<p class="hint"><span class="spin" aria-hidden="true"></span>Loading the sheet list…</p>'; try { await sheets(); } catch (e) { $('shlist').innerHTML = `<p class="hint">${esc(e.message)}</p>`; return; } }
    $('shchips').innerHTML = [['all', 'All'], ['plan', 'Plan sheets'], ['std', 'Std Plans'], ['spec', 'Specs']].map(([k, n]) => `<button type="button" class="chip" aria-pressed="${k === FILTER}" data-f="${k}">${n}</button>`).join('');
    const q = $('shq').value.trim().toLowerCase().replace(/^(std spec|std plan|sheet|section|sp) +/, '');
    if (!q) { const t = todays(); $('shlist').innerHTML = (t.length ? `<p class="grp">Sheets for ${esc(DAY || '')} work</p><div class="row"><button type="button" class="btn alt sm" id="shsave">Save these ${t.length} for no signal</button><span class="hint" id="shmsg" role="status"></span></div>` + t.map(row).join('') : '') + `<p class="hint">${S.plans.length} governing plan sheets, the 2022 Standard Plans with this contract's Revised Standard Plans, the Standard Specs and the Special Provisions. A sheet you open stays on this phone.</p>`; return; }
    const sc = d => { if (FILTER !== 'all' && d.t !== FILTER) return 0; const c = d.code.toLowerCase(), c2 = c.replace(/^rsp /, ''); if (c === q || c2 === q) return 100 + (d.rsp ? 5 : 0) + (d.t === 'plan' ? 2 : 0); if (d.t === 'plan' && d.no === q) return 95; if (c.startsWith(q) || c2.startsWith(q)) return 60 - c.length / 10; if (q.length > 2 && (d.name.toLowerCase().includes(q) || (d.t === 'plan' && c.includes(q)))) return d.by ? 20 : d.rsp ? 32 : 30; return 0; };
    const hits = S.D.map(d => [sc(d), d]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || a[1].code.localeCompare(b[1].code, undefined, {numeric: true}));
    $('shlist').innerHTML = hits.slice(0, 40).map(x => row(x[1])).join('') + (hits.length > 40 ? `<p class="hint">${hits.length - 40} more. Type more of the number or title.</p>` : hits.length ? '' : '<p class="hint">No sheet matches. Try the sheet code (L-31), sheet number, plan number (A20F) or spec section (73-1.03).</p>');
  }

  // ---- the viewer: one page drawn on a canvas; zoomed in, the part on screen is redrawn sharp ----
  let LIST = null, MAPG = null;      // the plan sheets of the activity the sheet was opened from (Previous and Next go through them) and its shapes, marked on the plan views
  let PJ = null, D = null, z = 1, fit = 1, pg = null, turn = 0, sharp = 0;
  const pdfjs = () => PJ || (PJ = import('./pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('pdfjs/pdf.worker.min.mjs', location.href).href; return m; }).catch(e => { PJ = null; throw e; }));
  // A sheet that an imported plan PDF replaces (app/docs.js, VDOC.rep, 12/26/26): the viewer opens that PDF at the sheet's page. d.old asks for the earlier sheet.
  const repOf = d => d && d.t === 'plan' && !d.old && typeof VDOC !== 'undefined' && VDOC.rep ? VDOC.rep(d) : null;
  const repData = async rp => (await VDOC.repBlob(rp.id)) || (rp.key ? docFetch(rp.key, 'i' + rp.at) : null);
  const pageOf = async d => { const rp = repOf(d); let r = null; if (rp) try { r = await repData(rp); } catch (e) {} const used = r ? rp : null; if (!r) r = await (d.blob ? d.blob() : docFetch(d.key, d.v));      // d.blob: a document kept on this phone (app/docs.js)
     const P = await pdfjs(), data = await r.arrayBuffer(), doc = (await P.getDocument({data, standardFontDataUrl: new URL('pdfjs/standard_fonts/', location.href).href, wasmUrl: new URL('pdfjs/wasm/', location.href).href, isEvalSupported: false}).promise); doc.vcPage = used ? used.p : 0; doc.vcMiss = !!rp && !used; return doc; };
  // Before | After (user, 12/29/26, on the drawn screen: "Proceed with this design implementation"): a sheet an RFI document supersedes has one switch; the earlier sheet and the
  // document's page open at the same zoom and place, both ringed where the document is marked, and Next goes from one marked change to the next. Opened from the document's own page
  // (d.rfz) it starts on the first change.
  let MI = 0, MNO = '', KEEP = null;
  const rfOf = d => d && d.t === 'plan' && typeof VDOC !== 'undefined' && VDOC.rep ? VDOC.rep({...d, old: 0}) : null;
  function toMark(i) { const rp = rfOf(D), m = rp && rp.marks && rp.marks[i]; if (!m || !pg) return; const B = $('dbox'), v = pg.getViewport({scale: 1}); z = Math.min(fit * 14, Math.max(fit * 4, z)); size(); const W = $('dwrap');
    B.scrollLeft = m[0] * v.width * z + parseFloat(W.style.marginLeft || 0) - B.clientWidth / 2; B.scrollTop = m[1] * v.height * z + parseFloat(W.style.marginTop || 0) - B.clientHeight / 2; const c = $('dchg'); if (c) c.textContent = `Change ${i + 1} of ${rp.marks.length}`; }
  function toBox(b) {      // one place of the sheet (page points): in the middle, large enough to read, with a ring around it (12/31/26, a station's row)
    const B = $('dbox'), v = pg.getViewport({scale: 1}), p = 8; z = Math.min(fit * 14, Math.max(fit, Math.min(B.clientWidth / (b[2] * 1.7 + 60), B.clientHeight / (b[3] * 4 + 120)))); size(); const W = $('dwrap');
    W.insertAdjacentHTML('beforeend', `<i class="rfm stb" aria-hidden="true" style="left:${(b[0] - p) / v.width * 100}%;top:${(b[1] - p) / v.height * 100}%;width:${(b[2] + 2 * p) / v.width * 100}%;height:${(b[3] + 2 * p) / v.height * 100}%"></i>`);
    B.scrollLeft = (b[0] + b[2] / 2) * z + parseFloat(W.style.marginLeft || 0) - B.clientWidth / 2; B.scrollTop = (b[1] + b[3] / 2) * z + parseFloat(W.style.marginTop || 0) - B.clientHeight / 2;
  }
  async function sheetCrop(code, b, cv) {      // draws the place b of a governing sheet on the canvas cv, with some of the sheet around it. Throws what the viewer would say
    const S_ = await sheets(), d = S_.plans.find(p => p.code === code); if (!d) throw new Error('This sheet is not in storage.');
    const doc = await pageOf(d), g = await doc.getPage(doc.vcPage || 1), mx = 46, my = 34, w = b[2] + 2 * mx, h = b[3] + 2 * my, k = Math.min(3.2, cv.clientWidth * Math.min(devicePixelRatio || 1, 3) / w); cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.style.aspectRatio = `${w} / ${h}`;
    const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); await g.render({canvasContext: c, canvas: cv, viewport: g.getViewport({scale: k, offsetX: -(b[0] - mx) * k, offsetY: -(b[1] - my) * k})}).promise;
    c.strokeStyle = '#d9661a'; c.lineWidth = 2 * k; c.strokeRect((mx - 7) * k, (my - 6) * k, (b[2] + 14) * k, (b[3] + 12) * k); doc.destroy && doc.destroy();
  }
  const openAt = async (code, b) => { const S_ = await sheets(), d = S_.plans.find(p => p.code === code); if (d) openDoc({...d, at: b}); };
  const spot = () => { const B = $('dbox'), W = $('dwrap'), w = parseFloat(W.style.width) || 1, h = parseFloat(W.style.height) || 1; return pg ? {k: z / fit, x: (B.scrollLeft + B.clientWidth / 2 - parseFloat(W.style.marginLeft || 0)) / w, y: (B.scrollTop + B.clientHeight / 2 - parseFloat(W.style.marginTop || 0)) / h} : null; };
  const mark = (d, miss) => { for (const x of $('dwrap').querySelectorAll('.smk, .wpin, .rfm')) x.remove(); const rp = miss ? null : rfOf(d);      // 12/29/26: the places an RFI document marks with its number on the sheet it supersedes, each ringed; the earlier sheet shows the same rings
    if (rp && rp.marks && rp.marks.length && pg) $('dwrap').insertAdjacentHTML('beforeend', rp.marks.map(([x, y]) => `<i class="rfm" aria-hidden="true" style="left:${x * 100}%;top:${y * 100}%"></i>`).join(''));
    if (!MAPG || !pg || !d || d.t !== 'plan') return; const v = pg.getViewport({scale: 1}); $('dwrap').insertAdjacentHTML('beforeend', sheetMark(d.code, d.v, MAPG, v.width, v.height)); };
  async function openDoc(d, l, g) {
    LIST = l || null; MAPG = g || null; for (const x of $('dwrap').querySelectorAll('.smk, .wpin, .rfm')) x.remove(); D = d; const my = ++turn, B = $('dbox'); $('doc').hidden = false; $('dt').textContent = `${d.code || 'Sheet ' + d.no} · ${d.t === 'plan' ? 'sheet ' + d.no : d.no}` + (d.what ? ` · ${d.what}` : ''); const rp = repOf(d), was = d.old && typeof VDOC !== 'undefined' && VDOC.rep ? VDOC.rep({...d, old: 0}) : null, when = t => { const x = new Date(t); return `${x.getMonth() + 1}/${x.getDate()}/${String(x.getFullYear()).slice(2)}`; };
    $('dwarn').hidden = !(d.warn || d.rev || rp || was); const by = x => x.rfi ? `Superseded by ${esc(x.rfi)}` : `Replaced by ${esc(x.name)}`, rf = (rp && rp.rfi ? rp : null) || (was && was.rfi ? was : null), nm = rf && rf.marks ? rf.marks.length : 0;
    if (MNO !== d.no) { MNO = d.no; MI = 0; }
    $('dwarn').innerHTML = rf ? `<span class="seg sbf" role="group" aria-label="Sheet"><button type="button" id="dold" aria-pressed="${!!was}">Before</button><button type="button" id="dnew" aria-pressed="${!was}">After · ${esc(rf.rfi)}</button></span>${nm ? `<span class="sbn"><span id="dchg">${nm} change${nm === 1 ? '' : 's'} marked</span><button type="button" class="lnk" id="dnx">${nm > 1 ? 'Next change' : 'Show it'}</button></span>` : ''}`
      : rp ? `${by(rp)}, imported ${when(rp.at)}. <button type="button" class="lnk" id="dold">Open the earlier sheet</button>` : was ? `Earlier sheet. ${by(was)}, imported ${when(was.at)}. <button type="button" class="lnk" id="dnew">Open the current sheet</button>` : esc(d.warn || 'Revised: ' + d.rev) + (d.by ? ` <button type="button" class="lnk" id="dgov">Open it</button>` : '');
    if (rf) { $('dold').onclick = () => { if (!was) { KEEP = spot(); openDoc({...d, old: 1, rfz: 0}, l, g); } }; $('dnew').onclick = () => { if (was) { KEEP = spot(); openDoc({...d, old: 0, rfz: 0}, l, g); } };
      if (nm) { let first = true; $('dnx').onclick = () => { if (!first || (z > fit * 3 && nm > 1)) MI = (MI + 1) % nm; first = false; toMark(MI); }; } }
    else { if (rp) $('dold').onclick = () => openDoc({...d, old: 1}, l, g); if (was) $('dnew').onclick = () => openDoc({...d, old: 0}, l, g); }
    if (d.by && !rp && !was) $('dgov').onclick = () => openDoc(S.plans.find(x => x.no === d.by));
    $('dmsg').hidden = false; $('dmsg').textContent = 'Opening…'; $('dcan').width = $('dhi').width = 0; pg = null; $('dprev').disabled = !near(-1); $('dnext').disabled = !near(1);
    try {
      const doc = await pageOf(d); if (my !== turn) return; pg = await doc.getPage(doc.vcPage || d.pn || 1); if (my !== turn) return; if (doc.vcMiss) $('dwarn').textContent = 'The imported sheet that replaces this one could not be opened here (no signal). This is the earlier sheet.';
      if (d.t === 'doc') { d.np = doc.numPages; $('dprev').disabled = !near(-1); $('dnext').disabled = !near(1); if (d.np > 1) $('dt').textContent = `${d.code} · ${d.no} · page ${d.pn || 1} of ${d.np}`; }
      const v = pg.getViewport({scale: 1}); fit = Math.min(B.clientWidth / v.width, d.t === 'spec' ? 9 : B.clientHeight / v.height); z = !LIST && B.clientWidth > B.clientHeight ? B.clientWidth / v.width : fit; B.scrollLeft = B.scrollTop = 0; size(); mark(d, doc.vcMiss);
      if (KEEP && rf) { const K = KEEP, W = $('dwrap'); z = Math.min(fit * 14, Math.max(fit, fit * K.k)); size(); B.scrollLeft = K.x * parseFloat(W.style.width) + parseFloat(W.style.marginLeft || 0) - B.clientWidth / 2; B.scrollTop = K.y * parseFloat(W.style.height) + parseFloat(W.style.marginTop || 0) - B.clientHeight / 2; if (nm && K.k > 3 && $('dchg')) $('dchg').textContent = `Change ${MI + 1} of ${nm}`; }      // Before | After: the same place at the same zoom
      else if (d.at) toBox(d.at);
      else if (d.rfz && nm && !doc.vcMiss) toMark(MI);
      KEEP = null;
      const k = Math.min(Math.max(B.clientWidth * 2.2, 2200) / v.width, Math.sqrt(12e6 / (v.width * v.height))), c = $('dcan'), vp = pg.getViewport({scale: k}); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      await pg.render({canvasContext: c.getContext('2d'), canvas: c, viewport: vp}).promise; if (my === turn) $('dmsg').hidden = true;
    } catch (e) { if (my === turn) $('dmsg').textContent = !navigator.onLine || /fetch|load failed|network/i.test(e.message) ? 'No signal, and this sheet is not saved on this phone.' : 'This sheet did not open. ' + e.message; }
  }
  function near(n) { if (LIST) return LIST[LIST.indexOf(D) + n] || null; if (D && D.t === 'doc') { const p = (D.pn || 1) + n; return p < 1 || p > (D.np || 1) ? null : {...D, pn: p}; } if (!D || !S) return null; if (D.t === 'plan') { const at = S.plans.findIndex(p => p.no === D.no); return at < 0 ? null : S.plans[at + n] || null; } if (D.t === 'spec') { const p = D.pg + n; return p < 1 || p > S.books[D.book].pages ? null : {...D, pg: p, code: S.books[D.book].title, name: '', no: `p. ${p - PRN[D.book]}`, key: `spec-pages/${D.book}/${String(p).padStart(4, '0')}.pdf`}; } const l = S.D.filter(d => d.t === 'std'); return l[l.indexOf(D) + n] || null; }
  function size() { const v = pg.getViewport({scale: z}), W = $('dwrap'), B = $('dbox'); W.style.width = v.width + 'px'; W.style.height = v.height + 'px'; W.classList.toggle('far', z > fit * 3); W.style.marginLeft = Math.max(0, (B.clientWidth - v.width) / 2) + 'px'; W.style.marginTop = Math.max(0, (B.clientHeight - v.height) / 2) + 'px'; $('dhi').width = 0; clearTimeout(sharp); sharp = setTimeout(detail, 260); }
  let task = null;
  async function detail() {
    if (!pg) return; const B = $('dbox'), dpr = Math.min(devicePixelRatio || 1, 3), v = pg.getViewport({scale: 1}); if (z * dpr <= $('dcan').width / v.width * 1.15) return;
    const W = Math.min(B.clientWidth, v.width * z), H = Math.min(B.clientHeight, v.height * z), x = B.scrollLeft, y = B.scrollTop, c = $('dhi'), my = turn, t = document.createElement('canvas'); t.width = W * dpr; t.height = H * dpr;
    try { if (task) task.cancel(); task = pg.render({canvasContext: t.getContext('2d'), canvas: t, viewport: pg.getViewport({scale: z * dpr, offsetX: -x * dpr, offsetY: -y * dpr})}); await task.promise; task = null; } catch (e) { return; }
    if (my !== turn || B.scrollLeft !== x || B.scrollTop !== y) return; c.width = t.width; c.height = t.height; c.style.cssText = `left:${x}px;top:${y}px;width:${W}px;height:${H}px`; c.getContext('2d').drawImage(t, 0, 0);
  }
  function zoom(nz, cx, cy) { if (!pg) return; const B = $('dbox'), r = B.getBoundingClientRect(); nz = Math.max(fit, Math.min(nz, fit * 14)); cx = (cx ?? r.left + r.width / 2) - r.left; cy = (cy ?? r.top + r.height / 2) - r.top;
    const W = $('dwrap'), ox = B.scrollLeft + cx - parseFloat(W.style.marginLeft || 0), oy = B.scrollTop + cy - parseFloat(W.style.marginTop || 0), k = nz / z; z = nz; size(); B.scrollLeft = ox * k - cx + parseFloat(W.style.marginLeft); B.scrollTop = oy * k - cy + parseFloat(W.style.marginTop); }
  function closeDoc() { turn++; $('doc').hidden = true; $('dcan').width = $('dhi').width = 0; pg = null; }

  // ---- the plan sheets of an activity (tools/work_locations, DOCS): "L-1" or, for a sheet without a code, "#1889" (sheet number) ----
  const docOf = ref => ref[0] === '#' ? S.plans.find(d => d.no === ref.slice(1)) : (S.by['plan' + ref.toUpperCase()] || [])[0];
  async function openDocs(r, i) { try { await sheets(); } catch (e) { return; } const L = r.docs.map(t => { const [c, n] = t.split(' | '), d = docOf(c); return d && {...d, what: n}; }); if (L[i]) openDoc(L[i], L.filter(Boolean), r.map); }

  // ---- open the full sheet from a stage's references ----
  // References of a stage: one simple list (user, 12/24/26: "separate the requirement references by plan views, section views, and requirement text to keep everything organized";
  // "Remove the full sheet titling in the reference section"; "I want the design always to be simpe and straightforward"; after the drawn screens, "Proceed with this design
  // implementation"). Three groups, each shown only when the stage cites something in it: "Plan views" = layouts, drainage plans, contour grading, delineation, planting and wall plan
  // sheets; "Section views" = typical sections, construction and drainage details, profiles, elevations and Standard Plans; "Requirement text" = Standard Specifications and Special
  // Provisions sections, and the quantity sheets (tables, not views). One row per sheet or spec section: its number, then what it is; a sheet cited twice has one row. One tap opens the
  // part the diagram cites (through the diagram page's own button), and that view gets one "Whole sheet" button when the stored documents have the sheet; a reference the diagram has
  // no part for opens the whole sheet or page. Last, "Bid item": number, name and unit on one row; a tap shows how it is measured and the plan quantity. The diagram page's own
  // reference and bid item lines are hidden (index.html, vc-gone). A reference is placed by its own words (plan, layout, contour; section, detail, profile, elevation), else by its letters.
  const refKind = (t, doc) => { t = String(t).trim();
    if (doc ? doc.t === 'spec' : /^(Std Specs?|Standard Spec|Spec|SP|SSP|Special Prov)\b/i.test(t)) return 't'; if (/^[A-Z]{0,2}Q-?\d|quantit/i.test(t)) return 't'; if (doc ? doc.t === 'std' : /^(Revised\s+)?(Std Plan|RSP|Standard Plan)\b/i.test(t)) return 's';
    const p = t.search(/\b(plan|layouts?|contour|grading|callouts?)\b/i), v = t.search(/\b(sections?|details?|profiles?|elevations?|typical)\b/i); if (p >= 0 || v >= 0) return v < 0 || (p >= 0 && p < v) ? 'p' : 's';
    return /^(L|D|G|PD|PP|EC|S|E|SC|R\d*|U|T)-?\d/.test(t) || (!/^[A-Z]{1,3}\d*-\d/.test(t) && /(^|[\s:(])(L|D|G|PD|PP|EC)-\d/.test(t)) ? 'p' : 's'; };
  const refCode = t => { t = String(t).trim().replace(/^Revised\s+Std Plan\s+(?=RSP\b)/i, ''); let m = /^Layouts?\s+([A-Z]{1,3}-\d+[a-z]?(?:\s*(?:,|and|\/)\s*[A-Z]{1,3}-\d+[a-z]?)*)\s*(.*)$/.exec(t); if (m) { const c = m[1].replace(/\s*(?:,|and|\/)\s*/g, '/'); return {code: c, key: 'plan:' + c.split('/')[0], what: ('Layout ' + m[2]).trim()}; } m = /^(Std Specs?|SP)\s+(\S+)\s*(.*)$/i.exec(t); if (m) return {code: (/^SP/i.test(m[1]) ? 'SP ' : 'Std Spec ') + m[2], key: 'spec:' + (/^SP/i.test(m[1]) ? 'sp' : 'ss') + m[2], what: m[3]};
    m = /^(Std Plan|RSP)\s+(\S+)\s*(.*)$/i.exec(t); if (m) return {code: (/^RSP/i.test(m[1]) ? 'RSP ' : 'Std Plan ') + m[2], key: 'std:' + m[2], what: m[3]};
    m = /^([A-Z]{1,3}\d*[a-z]?-\d+[a-z]?(?:\s*\/\s*[A-Z]{1,3}\d*[a-z]?-\d+[a-z]?)*)(?=$|[\s,])\s*(.*)$/.exec(t); return m ? {code: m[1].replace(/\s+/g, ''), key: 'plan:' + m[1].split('/')[0].trim(), what: m[2].replace(/^,\s*/, '')} : {code: '', key: 'x:' + t, what: t}; };
  // the bid items of a stage, one each: {n, name, unit, more} (more = how it is measured and the plan quantity), or {text} when a part does not read as number, name (UNIT)
  const bidRows = b => { b = String(b || '').trim(); return !b || /^none$/i.test(b) ? [] : b.split(/\s+·\s+(?=\d+[A-Z]?\s+[^·]*?\([A-Z]{1,5}\)(?:,\s*F)?(?:\s+·|$))/).map(p => { const m = /^(\d+[A-Z]?)\s+(.*?)\s*\(([A-Z]{1,5})\)(,\s*F)?\s*(?:·\s*([\s\S]*))?$/.exec(p); return m ? {n: m[1], name: m[2], unit: m[3] + (m[4] ? ' (F)' : ''), more: (m[5] || '').trim()} : {text: p}; }); };      // (F) = final pay item
  const docKey = x => x.t === 'spec' ? 'spec:' + (x.book === 'sp' ? 'sp' : 'ss') + x.code : x.t === 'std' ? 'std:' + x.code : 'plan:' + x.code;
  async function refButtons(d, refsEl, item, stage) {
    // A page made since 12/27/26 shows each requirement's source on its own row ("Show references"), so the list here is only the bid items, always shown; `rows` is still made,
    // for the taps on the row tags (refTap). A page made before keeps the three groups under the References fold.
    const only = !!(d.defaultView && d.defaultView.CIDV && d.defaultView.CIDV.refs);
    if (!refsEl) return; let box = d.getElementById('vc-sheets'); if (!box) { box = d.createElement('div'); box.id = 'vc-sheets'; box.className = only ? 'vc-bid' : 'vc-ref'; refsEl.after(box); }
    const bidEl = d.getElementById('bids'), bid = bidEl ? bidEl.textContent.trim() : '', sig = stage + '|' + refsEl.textContent + '|' + bid; if (box.dataset.sig === sig) { if (d._vcTags) d._vcTags(); return; } box.dataset.sig = sig;
    const rows = []; [...refsEl.children].forEach((el, i) => { const c = refCode(el.textContent); if (rows.some(r => r.key === c.key)) return; rows.push({...c, kind: refKind(el.textContent), at: el.tagName === 'BUTTON' ? i : -1, label: el.textContent}); });
    const whole = x => { const sh = d.getElementById('sheet'), at = sh && (sh.querySelector('.b') || sh.querySelector('.p')); if (!sh || !sh.classList.contains('open') || !at) return openDoc(x); const old = d.getElementById('vc-whole'); if (old) old.remove();
      const b = d.createElement('button'); b.type = 'button'; b.id = 'vc-whole'; b.className = 'vc-btn alt'; b.textContent = 'Whole sheet'; b.onclick = () => openDoc(x); at.prepend(b); };
    const tap = r => { const o = r.at >= 0 ? refsEl.children[r.at] : null; if (o && o.textContent === r.label) { o.click(); if (r.doc) whole(r.doc); } else if (r.doc) openDoc(r.doc); };
    d._vcFull = label => { const r = rows.find(r => r.key === refCode(label).key); if (r && r.doc) { openDoc(r.doc); return true; } return false; };      // the row sheet's one button (12/27/26): the stored sheet or page
    d._vcRef = label => { const k = refCode(label).key, r = rows.find(r => r.key === k); if (r) tap(r); return !!r; };      // a row tag: the same as a tap on that reference's row
    const tags = () => { for (const b of d.querySelectorAll('#checks .rt button')) { const r = rows.find(r => r.key === refCode(b.dataset.l || '').key); if (r && (r.at >= 0 || r.doc)) b.disabled = false; } }; d._vcTags = tags;      // a tag the page has no part for opens the whole sheet once the stored documents have it
    const draw = () => { box.textContent = '';
      for (const [k, name] of only ? [] : [['p', 'Plan views'], ['s', 'Section views'], ['t', 'Requirement text']]) { const l = rows.filter(r => r.kind === k); if (!l.length) continue;
        const h = d.createElement('div'); h.className = 'vc-shl'; h.textContent = name; box.appendChild(h);
        for (const r of l) { const go = r.at >= 0 || r.doc, e = d.createElement(go ? 'button' : 'div'); e.className = 'vc-rr'; if (go) { e.type = 'button'; e.onclick = () => tap(r); }
          if (r.code) { const c = d.createElement('b'); c.textContent = r.code; e.appendChild(c); } const w = d.createElement('span'); w.textContent = r.what; e.appendChild(w); if (go) { const a = d.createElement('i'); a.textContent = '›'; a.setAttribute('aria-hidden', 'true'); e.appendChild(a); } box.appendChild(e); } }
      const m = /^(\d+[A-Z]?)\s+(.*?)\s*\(([A-Z]{1,4})\)\s*(?:·\s*([\s\S]*))?$/.exec(bid);      // "295 Concrete (Ditch Lining) (CY) · measured: ... · 53.0 CY (b, see RFI)"
      const br = bidRows(bid); if (br.length) { const h = d.createElement('div'); h.className = only ? 'mh' : 'vc-shl'; h.textContent = 'Bid item' + (br.length > 1 ? 's' : ''); box.appendChild(h); }
      for (const q of br) { if (q.text) { const x = d.createElement('div'); x.className = 'vc-rd'; x.textContent = q.text; box.appendChild(x); continue; }
        const e = d.createElement(q.more ? 'button' : 'div'); e.className = 'vc-rr'; const c = d.createElement('b'); c.textContent = q.n; const w = d.createElement('span'); w.textContent = q.name + ' · ' + q.unit; e.append(c, w); box.appendChild(e);
        if (q.more) { e.type = 'button'; e.setAttribute('aria-expanded', 'false'); const a = d.createElement('i'); a.textContent = '›'; a.setAttribute('aria-hidden', 'true'); e.appendChild(a); const x = d.createElement('div'); x.className = 'vc-rd'; x.textContent = q.more; x.hidden = true; box.appendChild(x);
          e.onclick = () => { x.hidden = !x.hidden; e.setAttribute('aria-expanded', !x.hidden); a.textContent = x.hidden ? '›' : '⌄'; }; } } };
    draw(); tags(); if (!on()) return; try { await sheets(); } catch (e) { return; } if (box.dataset.sig !== sig) return;
    const seen = []; for (const r of (item.refs || [])[stage] || []) for (const x of find(r)) if (!seen.includes(x)) seen.push(x);
    for (const x of seen) { const k = docKey(x), r = rows.find(r => r.key === k); if (r) r.doc = r.doc || x; else rows.push({code: (x.t === 'spec' ? (x.book === 'sp' ? 'SP ' : 'Std Spec ') : x.t === 'std' ? 'Std Plan ' : '') + x.code, key: k, what: '', kind: refKind(x.code, x), at: -1, label: '', doc: x}); }
    if (seen.length) { draw(); tags(); }
  }
  const refFull = (d, label) => !!(d._vcFull && d._vcFull(label));
  const refTap = (d, label, src) => { if (d._vcRef && d._vcRef(label)) return; const w = d.defaultView; if (src && w && w.CIDV && w.CIDV.source) w.CIDV.source(src); };

  // ---- diagrams built in the cloud (12/22/26): app-items/<key>.json and its viewer, added to the diagrams of the installed bundle. ----
  // The newer of the two copies is shown. Diagrams are not reviewed by the user (12/23/26): a revision is asked for in chat.
  let CL = {}, CLD = false, CLOK = false, WANT = null;      // CLD = this visit has asked for the newest diagrams; WANT = a card tapped before its diagram was in
  function merge(d) {
    const out = (d ? d.items : []).map(i => { const c = CL[i.key]; return !c ? i : c.at > (d.at || 0) && c.vsha !== i.vsha ? c : i; }), have = new Set(out.map(i => i.key));
    const gone = k => !!(CL[k] || {}).retired;      // 12/25/26: a second diagram of the same item and range is retired (tools/cloud/cloud.py retire) and no longer listed
    return out.filter(i => !gone(i.key)).concat(Object.values(CL).filter(c => !have.has(c.key) && !c.retired)).map(i => VRules.rec(i, RB()));      // stage names and requirement wording from the one rule book (12/29/26)
  }
  const show = () => { if (!BUNDLE) return; ITEMS = merge(BUNDLE); refit(); $('built').textContent = `${ITEMS.length} diagrams · built ${BUNDLE.built} from engine ${BUNDLE.commit}`; draw(); drawWork(); autoStage(); if (WANT && ITEMS.some(i => i.key === WANT[1])) { const w = WANT; WANT = null; openCard(...w); } };
  // quiet (12/29/26; user: "I want the mobile application to automatically update when documents or changes are made from the desktop"): the look on coming back to the app and every 2 minutes, so a diagram
  // built or rebuilt since the app was opened comes in without a restart. The lists are drawn again only when a diagram changed, at the same place, and never under an open diagram or typed words.
  let clBusy = false; const clFree = () => !document.hidden && !document.body.classList.contains('viewing') && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
  async function cloud(quiet) {
    if (quiet) { if (!on() || !CLD || clBusy || document.hidden || !clFree() && !document.body.classList.contains('viewing')) return; } else { if (!on()) return show();
    if (!Object.keys(CL).length) { try { CL = await get('kv', 'cloud') || {}; } catch (e) {} } show(); }
    clBusy = true; try {
      // 12/28/26: the folder is read page by page. One call gives the first page only (746 of its 780 names that day), so the two diagrams whose names sort last
      // (Slope Paving Arrow Rt UC, Vegetation Control A 202+64) were never read from the store, and every rebuilt diagram's new page file pushed more of them off that page.
      const l = [], next = {}; let cur = ''; do { const r = await call(`/docs/app-items/${cur ? '?cursor=' + encodeURIComponent(cur) : ''}`); for (const o of r.objects) if (/^app-items\/[^/]+\.json$/.test(o.key)) l.push(o); cur = r.cursor || ''; } while (cur);
      for (const o of l) { const k = o.key.slice(10, -5), c = CL[k]; next[k] = c && c.up === o.uploaded ? c : {...await call('/docs/' + o.key + '?t=' + Date.parse(o.uploaded)), up: o.uploaded}; }
      if (quiet) { const ks = Object.keys(next); if (CLOK && ks.length === Object.keys(CL).length && ks.every(k => CL[k] && CL[k].up === next[k].up)) { clBusy = false; return; }
        if (!clFree()) { if (document.body.classList.contains('viewing')) { CL = next; await put('kv', 'cloud', CL); ITEMS = merge(BUNDLE); refit(); freshOpen(); } clBusy = false; return; } }      // a diagram is open (12/29/26): it draws itself again when its own data changed; the lists are drawn when it is closed
      const y = scrollY; CL = next; CLOK = true; await put('kv', 'cloud', CL); show(); if (quiet) scrollTo(0, y); if (typeof isTick === 'function') isTick();      // CLOK: the finished diagrams were really read, so what is missing may be built
      if (location.hash.startsWith('#item-')) route(); pendRun();      // a photo kept without a diagram is matched when its item has one now
    } catch (e) {} clBusy = false; if (quiet) return; CLD = true; WANT = null; drawWork();
  }
  // A diagram as data (prepare at import, Phase 0, 12/25/26): a record with `data` names the item's data file (vc-item-data/1: title, item file, where each picture is, which page
  // code). The page is made here from the one page code, the item's data and its pictures; it is the same page the builder writes today (tools/batch/item_data.py prove, tests/data_page_check.js).
  // The parts are in the store's folder item-data/ (not app-items/: that folder is listed in one page of 1,000 names, and 700 pictures in it would hide diagrams). A record without `data` opens its own page as before.
  /*composePage*/ const composePage = (sh, d, uris) => { const a = sh.indexOf('__TITLE__'), b = sh.indexOf('__ITEM__'), c = sh.indexOf('__IMAGES__'); if (!(a >= 0 && a < b && b < c)) throw new Error('page code'); return sh.slice(0, a) + d.title + sh.slice(a + 9, b) + d.item + sh.slice(b + 8, c) + '{' + Object.keys(uris).sort().map(k => JSON.stringify(k) + ': ' + JSON.stringify(uris[k])).join(', ') + '}' + sh.slice(c + 10); }; /*end composePage*/
  const dataURI = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok('data:image/jpeg;base64,' + String(f.result).split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });
  // The page code is the app's own, one for every diagram (12/29/26, today.json proj.page, with the rule book in it): a change to how diagrams look or what they say is on all of them with the app's
  // data, and no diagram is built or stored again. The page code a diagram was stored with is only used when the app has none.
  const pageV = () => typeof PROJ !== 'undefined' && PROJ && PROJ.page ? PROJ.page.v : '', shellNow = () => pageV() ? PROJ.page.html : '';
  /*reshell*/ const reshell = (page, sh) => { const t = page.match(/<title>(.*?) · Construction Item Diagram<\/title>/), a = page.indexOf('\nvar DOC='), b = page.indexOf(';var IMG=', a), c = page.indexOf(';\n', b); if (!sh || !t || a < 0 || b < 0 || c < 0) return page; const i = sh.indexOf('__IMAGES__'), j = sh.indexOf('__ITEM__'), k = sh.indexOf('__TITLE__'); return sh.slice(0, k) + t[1] + sh.slice(k + 9, j) + page.slice(a + 9, b) + sh.slice(j + 8, i) + page.slice(b + 9, c) + sh.slice(i + 10); }; /*end reshell*/      // a page stored whole, put on today's page code
  async function viewData(it) { const d = await (await docFetch(it.data, 'd')).json(), sh = shellNow() || await (await docFetch('item-data/' + d.shell, 'd')).text(), u = {}; await Promise.all(Object.entries(d.images).map(async ([p, n]) => { u[p] = await dataURI(await (await docFetch('item-data/' + n, 'd')).blob()); })); return composePage(sh, d, u); }
  async function view(it) { if (it.data) { try { return await viewData(it); } catch (e) {} } return reshell(await (await docFetch(it.file, it.vsha)).text(), shellNow()); }      // the page itself when its data cannot be read

  // ---- diagram requests ----
  let RQ = [], BS = null, shots = [];
  const ST = {new: 'Waiting for the builder', building: 'Being built', 'needs info': 'Needs an answer', 'waiting for Mac': 'Built, waiting for the Mac to file it', ready: 'Ready', cancelled: 'Withdrawn'};
  const words = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const OPEN = ['phone', 'new', 'building', 'needs info', 'waiting for Mac'], isFast = id => id.startsWith('fast-');
  const openRqs = () => allRq().filter(x => OPEN.includes(x.status) && !x.id.startsWith('ss-')).map(x => ({...x, fast: isFast(x.id), t0: (R.t0 || {})[x.id] || x.at}));
  function rqFor(feature) {      // an unfinished request for this work location's item ("DS 128" in "Drainage System DS 128")
    const w = words(feature); if (!w.length) return null; const x = openRqs().find(x => w.every(k => words(x.item).includes(k)));
    return x ? {id: x.id, at: x.at, t0: x.t0, msg: x.msg, fast: x.fast, status: x.status, label: x.status === 'phone' ? 'request waiting for signal' : x.status === 'new' ? 'requested' : x.status === 'building' ? 'being built' : x.status === 'needs info' ? 'needs your answer' : 'built, not filed yet'} : null;
  }
  // Build time shown on the Build button and counted down on the row (user 12/23/26: "how will the approximated build time be calculated?"): the middle one of the
  // five newest finished builds of the same kind, from the tap to the diagram being ready, rounded up to 5 minutes. fast = from stored facts. Left out: photos with
  // no item named, requests that waited for an answer, and anything over 3 hours. With no finished build yet: 10 minutes for a fast one, 35 for the others (DS 128 took 32).
  function est(fast) {
    const d = RQ.filter(x => x.status === 'ready' && !x.answer && !String(x.note || '').endsWith(AGAIN) && isFast(x.id) === !!fast && !/^(ss-)/.test(x.id) && !/^Field photo/.test(x.item)).map(x => [x.upd, (x.upd - x.at) / 60000]).filter(x => x[1] >= 1 && x[1] <= 180).sort((a, b) => b[0] - a[0]).slice(0, 5).map(x => x[1]).sort((a, b) => a - b);
    return Math.max(5, Math.ceil((d.length ? d[d.length >> 1] : fast ? 10 : 35) / 5) * 5);
  }
  // Build time by route, for AI use on the Documents tab (12/29/26; user: "It is important to know which componenets are automated and used by AI so we can limit friction"): the middle
  // time, from the tap to the diagram being ready, of the finished builds whose diagram carries the stamp of how its values were read (cloud.py publish, `values`: record =
  // from the stored values, read = AI read the plans). The same builds est() counts; a build with no stamp is not counted, and a route with none on record has no number.
  function buildTimes() {
    const of = how => { const d = RQ.filter(x => x.status === 'ready' && !x.answer && !String(x.note || '').endsWith(AGAIN) && !/^(ss-)/.test(x.id) && x.item_key && (CL[x.item_key] || {}).values === how).map(x => (x.upd - x.at) / 60000).filter(m => m >= 1 && m <= 180).sort((a, b) => a - b); return {n: d.length, min: d.length ? Math.round(d[d.length >> 1]) : null}; };
    return {record: of('record'), read: of('read')};
  }
  // New item on Verify (user, 12/24/26: "I want to generate any kind of construction item with inputed stationing on the verifrication screen when inputing an item";
  // "Implement this design poposal"): the item as typed and the inspector's own stationing, sent at once on his tap, no form. The same item at the same stations is not asked for twice.
  // Pictures that are no field photos (12/29/26): the pages of an imported RFI document (app/docs.js rdAsk). keepShots stores any number of them to be sent like field photos
  // (they belong to no stage) and gives their ids back; a request names up to 8 of them (the service keeps 8), and the rest are named in the shared record for the builder.
  async function keepShots(blobs) { const ids = []; for (const b of blobs || []) { const id = uid('ph'); try { await put('blobs', id, b); ids.push(id); } catch (e) { ids.push(''); } } sync(); return ids; }
  async function newBuild(item, stations, note, shots) {      // shots: ids from keepShots
    const same = openRqs().find(x => x.item === item && (x.stations || '') === stations); if (same) return same.id;
    const ph = (shots || []).filter(Boolean).slice(0, 8);
    const rq = {id: uid('rq'), at: Date.now(), item: item.slice(0, 120), stations: stations.slice(0, 300), gps: '', photos: ph, note: note + TAPPED};
    R.rq.push(rq); await keep(); sync().then(pullRq); return rq.id;
  }
  async function askBuild(item, stations) {      // Build on an item without stored facts: its request goes at once, no form
    const x = rqFor(item); if (x) return x.id; const was = stopFor(item); if (was) return again(was.id); const rq = {id: uid('rq'), at: Date.now(), item, stations: stations || '', gps: '', photos: [], note: 'Sent from Item status (Build).' + TAPPED};
    R.rq.push(rq); await keep(); sync().then(pullRq); return rq.id;
  }
  const addText = x => { const n = unplaced(x).length; return n > 1 ? `${n} photos` : 'Add photo'; }, waitText = id => { const x = openRq(id); return x ? addText(x) : ''; };
  const rqCard = x => (canStop(x) ? `<div class="swx" data-sw="rq:${esc(x.id)}">` : '') + `<div class="cardx"><b>${esc(x.item)}</b><span class="hint">${esc([x.stations, new Date(x.at).toLocaleDateString([], {month: '2-digit', day: '2-digit', year: '2-digit'})].filter(Boolean).join(' · '))}</span><span class="row"><span class="pill ${x.status === 'ready' ? 'done' : x.status === 'needs info' ? 'todo' : ''}">${x.status === 'phone' ? 'On this phone, waiting for signal' : isStop(x) ? 'Stopped' : ST[x.status] || esc(x.status)}</span></span>` +
      (x.msg && !isStop(x) ? (x.msg.length > 220 ? `<details class="rqm"><summary class="ev">${esc(x.msg.slice(0, (x.msg.slice(0, 180).lastIndexOf('. ') + 1) || 150))} <span class="lnk">more</span></summary><p class="ev">${esc(x.msg)}</p></details>` : `<p class="ev">${esc(x.msg)}</p>`) : '') + (x.status === 'needs info' ? `<textarea class="txt" rows="2" aria-label="Your answer" data-ans="${esc(x.id)}" placeholder="Your answer"></textarea><div class="row"><button type="button" class="btn sm" data-send="${esc(x.id)}">Send answer</button></div>` : '') +
      (x.status === 'ready' && x.item_key ? `<div class="row"><button type="button" class="btn sm" data-ready="${esc(x.item_key)}">Open diagram</button></div>` : '') + (OPEN.includes(x.status) && !x.id.startsWith('ss-') || canStop(x) ? `<div class="row">${x.id.startsWith('ss-') ? '' : `<button type="button" class="btn alt sm" data-rqadd="${esc(x.id)}">${addText(x)}</button>`}${canStop(x) ? `<button type="button" class="btn sm stp" data-stop="${esc(x.id)}">${isQ(x) ? 'Remove' : 'Stop'}</button>` : ''}</div>` : stops().some(y => y.id === x.id) ? `<div class="row"><button type="button" class="btn alt sm" data-again="${esc(x.id)}">Build</button></div>` : '') + `</div>` + (canStop(x) ? `<button type="button" class="swr" data-stop="${esc(x.id)}">Remove</button></div>` : '');      // a request that can still be stopped is also removed by a swipe (user, 12/24/26: swipe to delete everywhere)
  function rqList() {
    const all = allRq().filter(x => !x.id.startsWith('ss-') || x.status === 'needs info'); if (!all.length) return '<p class="hint">No requests yet.</p>';
    const old = all.filter(x => ['ready', 'cancelled'].includes(x.status) && Date.now() - (x.upd || x.at) > 7 * 864e5), cur = all.filter(x => !old.includes(x));
    return qLine() + cur.map(rqCard).join('') + (old.length ? `<details><summary class="hint" style="cursor:pointer;min-height:36px;display:flex;align-items:center">Earlier requests (${old.length})</summary><div style="display:flex;flex-direction:column;gap:8px">${old.map(rqCard).join('')}</div></details>` : '');
  }
  async function pullRq() { if (!on()) return; try { const r = await call('/requests'), n = RQ.filter(x => x.status === 'ready').length; RQ = r.requests; RQOK = true; BS = r.builder || BS; setTimeout(() => { if (typeof isTick === 'function') isTick(); }, 0); if (RQ.filter(x => x.status === 'ready').length !== n) { cloud(); pullSheets(); } } catch (e) {} if ($('rq-b')) $('rq-b').textContent = !BS ? '' : !BS.on ? ' The builder is not switched on yet: a request is kept and waits.' : BS.error ? ' ' + BS.error : ''; const l = $('rqlist'); if (l && !(l.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA')) l.innerHTML = rqList(); badge(); try { drawWork(); } catch (e) {} autoStage(); }
  function badge() { const n = RQ.filter(x => x.status === 'needs info').length, b = $('rqcard'); if (!b) return; $('rqnote').textContent = n ? `${n} ${n > 1 ? 'requests need' : 'request needs'} an answer.` : RQ.some(x => !x.id.startsWith('ss-') && ['new', 'building', 'waiting for Mac'].includes(x.status)) ? 'A request is in progress.' : 'Ask for a diagram of an item that has none yet.'; b.style.borderColor = n ? 'var(--accent)' : '';
    const seen = R.seen || (R.seen = {}), fresh = RQ.filter(x => x.status === 'ready' && !seen[x.id]); if (!$('page').hidden && $('rqlist') && fresh.length) { fresh.forEach(x => { seen[x.id] = 1; }); keep(); }
    const t = document.querySelector('#tabbar [data-tab="diagrams"]'); if (t)      // 12/24/26: More is gone; a request that waits on an answer is on Diagrams with its Answer button, so the dot is on that tab
      t.classList.toggle('dot', n > 0 || RQ.some(x => x.status === 'ready' && !seen[x.id])); }
  function request(pre = {}) {
    if (!on()) return; shots = pre.photo ? [pre.photo] : [];
    const F = `<div class="cardx"><b>New request</b><label class="hint" for="rq-i">Construction item</label><input class="txt" style="flex:none" id="rq-i" placeholder="DS 210, MVP 41, HMA dike…" autocomplete="off"><label class="hint" for="rq-s">Stations and side</label><input class="txt" style="flex:none" id="rq-s" placeholder="I-15 SB, A 302+10 to 302+40, Lt" autocomplete="off">
      <div class="row"><button type="button" class="btn alt sm" id="rq-g">Add my location</button><label class="btn alt sm" for="rq-p">Add photos</label><input class="sr" type="file" id="rq-p" accept="image/*" multiple></div><span class="hint" id="rq-gt"></span><div class="phs" id="rq-ph"></div>
      <label class="hint" for="rq-n">Note</label><textarea class="txt" style="flex:none" id="rq-n" rows="3" placeholder="What you see, or what you need from it"></textarea><div class="row"><button type="button" class="btn" id="rq-go">Send request</button><span class="hint" id="rq-m" role="status" aria-live="polite"></span></div>
      <p class="hint">Claude builds it from the governing sheets and specs. It starts when the request arrives and does not need your Mac. It opens here when ready; your I-15 Project folder gets its copy the next time the Mac is on.<span id="rq-b"></span></p></div>`, L = `<p class="grp">Your requests</p><div id="rqlist" style="display:flex;flex-direction:column;gap:8px">${rqList()}</div>`, first = pre.item || pre.photo || pre.form || !(R.rq.length + RQ.length);      // opened to look at requests: the list comes first
    page('Diagram requests', first ? F + L : L + F);
    let gps = pre.gps || ''; $('rq-i').value = pre.item || ''; $('rq-s').value = pre.stations || ''; $('rq-gt').textContent = gps;
    const ph = () => { $('rq-ph').innerHTML = shots.map((u, i) => `<img alt="Photo ${i + 1} to send" src="${u}">`).join(''); }; ph();
    $('rq-g').onclick = async () => { $('rq-gt').textContent = 'Getting your position…'; const g = await position(); if (!g) { $('rq-gt').textContent = 'No position. Allow location for this app, or type the stations.'; return; } const r = GPS && GPS.station(g.lat, g.lon); gps = `${g.lat.toFixed(6)}, ${g.lon.toFixed(6)}` + (r && r.primary ? ` · approx. ${GPS.fmtOne(r.primary)}` : ''); $('rq-gt').textContent = gps; };
    $('rq-p').onchange = async e => { for (const f of [...e.target.files].slice(0, 8 - shots.length)) { try { if (!gps) { const g = exifGps(await f.slice(0, 262144).arrayBuffer()); if (g) { const r = GPS && GPS.station(g.lat, g.lon); gps = `${g.lat.toFixed(6)}, ${g.lon.toFixed(6)} (photo)` + (r && r.primary ? ` · approx. ${GPS.fmtOne(r.primary)}` : ''); $('rq-gt').textContent = gps; } } } catch (x) {} try { shots.push(await shrink(f, 2000)); } catch (x) { $('rq-m').textContent = 'One photo could not be read.'; } } e.target.value = ''; ph(); };
    $('rq-go').onclick = async () => { const item = $('rq-i').value.trim(), stations = $('rq-s').value.trim(), note = $('rq-n').value.trim(); if (!item) { $('rq-m').textContent = 'Name the construction item.'; $('rq-i').focus(); return; } if (!stations && !gps && !shots.length) { $('rq-m').textContent = 'Add the stations, your location or a photo so it can be placed.'; return; }
      $('rq-go').disabled = true; const ids = []; try { for (const u of shots) { const id = uid('ph'); await put('blobs', id, await (await fetch(u)).blob()); ids.push(id); } } catch (e) { $('rq-m').textContent = 'The photos could not be stored on this phone. Free some space and try again.'; $('rq-go').disabled = false; return; }
      R.rq.push({id: uid('rq'), at: Date.now(), item, stations, note, gps, photos: ids}); await keep(); await sync(); await pullRq(); request(); $('rq-m').textContent = R.rq.some(x => !x.held) ? 'Saved on this phone. It sends when there is signal.' : 'Sent.'; };
    pullRq();
  }

  function wire() {
    $('pclose').onclick = closePage; $('dclose').onclick = closeDoc; $('dprev').onclick = () => { const n = near(-1); if (n) openDoc(n, LIST, MAPG); }; $('dnext').onclick = () => { const n = near(1); if (n) openDoc(n, LIST, MAPG); }; $('din').onclick = () => zoom(z * 1.6); $('dout').onclick = () => zoom(z / 1.6);
    $('pbody').addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
      if (PICK && x.open !== undefined) return picked(x.open, +x.stage); if (x.hist) history(x.hist); else if (x.fix) fix(b); else if (x.ready) { closePage(); await refresh(); openItem(x.ready, -1); }
      else if (x.send) { const t = $('pbody').querySelector(`[data-ans="${x.send}"]`).value.trim(); if (!t) return; b.disabled = true; try { await call(`/requests/${x.send}/answer`, {method: 'POST', json: {answer: t}}); document.activeElement.blur(); await pullRq(); } catch (er) { b.disabled = false; b.after(Object.assign(document.createElement('span'), {className: 'hint', textContent: er.status ? er.message : 'No signal. Try again.'})); } }
      else if (x.rqadd) waitPage(x.rqadd); else if (x.wdrop) { dropWait(x.wdrop); b.closest('.wph').remove(); drawWork(); draw(); }
      else if (x.clearq) clearAsk(); else if (x.stop) stopAsk(x.stop); else if (x.again) { b.disabled = true; await again(x.again); const l = $('rqlist'); if (l) l.innerHTML = rqList(); draw(); } });
    $('shq').addEventListener('input', drawSheets); $('shchips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) { FILTER = b.dataset.f; PREF.set('shf', FILTER); drawSheets(); } });
    $('shlist').addEventListener('click', async e => { const b = e.target.closest('[data-doc]'); if (b) return openDoc(S.D[+b.dataset.doc]); if (e.target.id === 'shsave') { const l = todays(); let bad = 0, n = 0; e.target.disabled = true; pdfjs().catch(() => {}); for (const d of l) { try { await docFetch(d.key, d.v); } catch (x) { bad++; } $('shmsg').textContent = `${++n} of ${l.length}`; } if ($('shmsg')) $('shmsg').textContent = bad ? `${bad} did not save. Try again with signal.` : 'Saved on this phone.'; } });
    const B = $('dbox'); let p0 = null, tap = 0; const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), mid = t => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
    B.addEventListener('touchstart', e => { if (e.touches.length === 2) { e.preventDefault(); p0 = {d: dist(e.touches), z}; } }, {passive: false});
    B.addEventListener('touchmove', e => { if (p0 && e.touches.length === 2) { e.preventDefault(); const [x, y] = mid(e.touches); zoom(p0.z * dist(e.touches) / p0.d, x, y); } }, {passive: false});
    B.addEventListener('touchend', e => { if (e.touches.length < 2) p0 = null; if (e.changedTouches.length === 1 && !e.touches.length) { const t = Date.now(), c = e.changedTouches[0]; if (t - tap < 300) { zoom(z > fit * 1.3 ? fit : fit * 4, c.clientX, c.clientY); tap = 0; } else tap = t; } });
    B.addEventListener('gesturestart', e => e.preventDefault()); B.addEventListener('scroll', () => { clearTimeout(sharp); sharp = setTimeout(detail, 260); }, {passive: true}); B.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoom(z * Math.exp(-e.deltaY / 200), e.clientX, e.clientY); } }, {passive: false});
    addEventListener('resize', () => { if (pg && !$('doc').hidden) { const v = pg.getViewport({scale: 1}); fit = Math.min(B.clientWidth / v.width, D.t === 'spec' ? 9 : B.clientHeight / v.height); if (z < fit) z = fit; size(); } });
    addEventListener('online', () => { sync(); pullRq(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(timer); goneSave(); goneBar(); record(); } else { if (mdy(new Date()) !== TODAY) { record(); location.reload(); return; } sync(); pullRq(); pullSheets(); setTimeout(() => cloud(true), 1500); } });
    setInterval(() => { if (document.hidden) return; if (RQ.some(x => ['new', 'building', 'waiting for Mac'].includes(x.status))) pullRq(); }, 60000);
    setInterval(() => { if (!document.hidden) sync(true); }, 30000);      // what another device entered shows here within half a minute, with no reload
    setInterval(() => cloud(true), 120000);      // and a diagram built or rebuilt meanwhile
  }
  async function init() {      // after the access code has opened the app
    if (!on()) return; $('fccard').style.display = $('rqcard').style.display = 'flex'; if ($('sync2')) $('sync2').remove(); $('rqbtn2').style.display = 'inline-flex';
    try { const s = await get('kv', 'rec'); if (s) R = {...R, ...s}; } catch (e) { err = 'This phone does not allow storage for the app, so entries upload only while it is open.'; }
    if (!R.dev) { R.dev = (/iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computer') + '-' + Math.random().toString(36).slice(2, 6); keep(); }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    ready = true; record(); try { actsMerge(); } catch (e) {} try { flimMerge(); } catch (e) {} sync(); pullRq(); pullSheets(); try { pendRun(); } catch (e) {}
  }
  async function forget() { S = null; loading = null; CL = {}; SH = {}; try { await del('kv', 'cloud'); await del('kv', 'sheets'); } catch (e) {} try { if ('caches' in self) await caches.delete(DC); } catch (e) {} }
  // What the phone knows for the Monitor tab (12/30/26, app/monitor.js): how much of the built diagrams is ticked in the field, on any day (a row whose requirement was dropped is not counted), and
  // when the builder last finished a diagram and a photo was last matched to its stage. Counted from the record and the requests, nothing kept.
  function verified() { const by = new Map(); for (const e of Object.values(R.cur)) if (e.v && /^c:\d+$/.test(e.f)) { const k = e.item + '|' + e.stage; if (!by.has(k)) by.set(k, new Set()); by.get(k).add(+e.f.slice(2)); }
    const o = {of: 0, n: 0, diagrams: 0, whole: 0, list: []}; for (const it of ITEMS) { let of = 0, n = 0, t = 0; (it.checks || []).forEach((L, s) => { const w = (L || []).map((c, i) => c && c[1] ? i : -1).filter(i => i >= 0); if (!w.length) return; const h = by.get(it.key + '|' + s), k = h ? w.filter(i => h.has(i)).length : 0; of++; t += k; if (k === w.length) n++; }); if (!of) continue; o.diagrams++; o.of += of; o.n += n; if (n === of) o.whole++; if (t) o.list.push({key: it.key, title: it.title, n, of}); } return o; }
  function lastWork() { let b = null, p = 0; for (const x of RQ) if (x.status === 'ready' && x.item_key && !/^ss-/.test(x.id) && (!b || x.upd > b.at)) b = {at: x.upd, item: x.item}; for (const e of Object.values(R.cur)) if (e.v && e.f.startsWith('photo:') && e.at > p) { try { if (JSON.parse(e.v).by === 'matched') p = e.at; } catch (x) {} } return {read: RQOK, build: b, error: (BS && BS.error) || '', photo: p}; }
  const designs = () => Object.values(CL).filter(c => c && c.key && !c.retired).map(c => ({key: c.key, title: c.title || c.key, type: c.type || '', design: c.design || null, sheets: c.sheets}));      // 12/28/26, Design updates (app/docs.js): every diagram of the store with the design versions it was made with
  return {dropPhoto: r => { add(r.day, r.item, r.stage, 'photo:' + r.id, ''); del('blobs', r.id).catch(() => {}); settle(r.day, r.item, r.stage); keep(); sync(); },      // a photo just added from the diary, taken back (Undo)
    refit, pageV, reshell, shellNow, after, designs, verified, lastWork, buildTimes, refFull, refTap, dayChecks, dayPut, pinch, pdfjs, unremove, saveWait, saveWaits, settle, noteOf: (d, item, s) => (R.cur[`${d}|${item}|${s}|note`] || {}).v || '', waitPage, waitText, buildsFor, rqName, stakePut, stakeDrop, stakes, sfix, sfixPut, fixes, fixAdd, actPut, acts, flimPut, flims, spots, spotPut, sheetCrop, openAt, syncNow: () => sync(), syncQuiet: () => sync(true), pendAll, pendAdd, pendDel, ready: () => ready, openDocs, docOf, sheetThumbs, cardRow, cardKey, sheetDays, sheetsOf, mapOf, openSheet, openMap, dropPhoto, dayCards, cardsHTML, photoCard, todo, cardClick, thumbs, movePhoto, autoRequest, dropRequest, rqFor, openRqs, allRqs: allRq, est, askBuild, newBuild, keepShots, docJson: async (key, v) => (await docFetch(key, v)).json(), rfiPut, rfis, cloudIn: () => CLOK, fastBuild, fastHas: id => fastOf(id).some(x => x.status !== 'cancelled'), stops, clearAsk, qLine, runHTML, isQ, stopFor, stopAsk, rqReady: () => RQOK, page, wire, on, init, changed, record, clearStage, savePhoto, asked, seenIn, lastShot, movePage, cardShots: (day, item, stage) => stagePhotos(day, item, stage).length, status, history, drawSheets, refButtons, request, closePage, openDoc, forget, find, sheets, state: () => R, sync, merge, cloud, view};
})();

// ---- VLimit: the same text as engine/limits.js, which is the source (tests/limits_check.js keeps the two equal; change it there, then copy) ----
/*VLIMIT-BEGIN*/
/* VLimit (12/25/26): the limit a Measure row states, whether a measured value meets it, and what the row can add to a quantity.
   One source: this file. The diagram page gets it from make_viewer.py; the app carries the same text in app/field.js (tests/limits_check.js
   keeps the two equal). No project data, no DOM.

   A Measure row is one numbered dimension of the drawing: its value as drawn ("4″ min", "1′-3″", "0.35′ max", "2.00′ ± 0.05′") and what
   it is. The limit is read from those words only. Nothing is invented: a dimension with no "min", "max" or "±" has no tolerance in the
   contract words on the row, so a measured value is only compared with the plan ("¼″ more than plan"), never judged. */
var VLimit = (function () {
  var FR = {'¼': '1/4', '½': '1/2', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8'};
  function plain(t) { return String(t == null ? '' : t).replace(/<[^>]+>/g, ' ').replace(/[¼½¾⅛⅜⅝⅞]/g, function (c) { return ' ' + FR[c]; }).replace(/[’']/g, '′').replace(/[”"]/g, '″'); }
  function num(t) {      // "4 1/4", "1/2", "4.25" -> number, else NaN
    var m = /^\s*(\d+(?:\.\d+)?)?\s*(?:(\d+)\s*\/\s*(\d+))?\s*$/.exec(t); if (!m || (m[1] === undefined && m[2] === undefined)) return NaN;
    return (m[1] ? +m[1] : 0) + (m[2] ? +m[2] / +m[3] : 0);
  }
  /* every length in a text, in feet: {n, u} with u = 'fi' (feet-inches), 'f' (feet), 'i' (inches); i = where it starts */
  function lens(t) {
    t = plain(t); var re = /(\d+(?:\.\d+)?)\s*′\s*-?\s*(\d+(?:\.\d+)?(?:\s+\d+\s*\/\s*\d+)?|\d+\s*\/\s*\d+)\s*″|(\d+(?:\.\d+)?)\s*′|(\d+(?:\.\d+)?(?:\s+\d+\s*\/\s*\d+)?|\d+\s*\/\s*\d+)\s*″/g, m, o = [];
    while ((m = re.exec(t))) o.push(m[1] !== undefined ? {n: +m[1] + num(m[2]) / 12, u: 'fi', i: m.index, e: m.index + m[0].length} : m[3] !== undefined ? {n: +m[3], u: 'f', i: m.index, e: m.index + m[0].length} : {n: num(m[4]) / 12, u: 'i', i: m.index, e: m.index + m[0].length});
    return o;
  }
  /* A limit word counts only right beside its length: "at least 6″", "6″ min", "not more than 12″", "12″ max", "within 0.05′". "8″ loose lift, compacted to at
     least 95%" states no limit on the 8″. Returns 'min', 'max' or '' for the length at T[a.i..a.e]. */
  var B_MIN = /(at least|not less than|no less than|minimum(?: of)?|min\.?|≥)\s*$/i, B_MAX = /(at most|not more than|no more than|not to exceed|shall not exceed|must not exceed|maximum(?: of)?|max\.?|within|up to|≤)\s*$/i,
      A_MIN = /^\s*,?\s*\(?(min\.?|minimum|or more|or greater)(?![a-z])/i, A_MAX = /^\s*,?\s*\(?(max\.?|maximum|or less)(?![a-z])/i;
  function beside(T, a) { var b = T.slice(Math.max(0, a.i - 26), a.i), f = T.slice(a.e, a.e + 16), mn = B_MIN.test(b) || A_MIN.test(f), mx = B_MAX.test(b) || A_MAX.test(f); return mn === mx ? '' : mn ? 'min' : 'max'; }
  /* The limit of a row. value = the dimension as drawn; words = the rest of the row.
     {kind: 'min' | 'max' | 'tol' | 'range' | 'plan', n (feet), u, tol, lo, hi} or null when the row gives no length. */
  function of(value, words) {
    var V = plain(value), L = lens(V), W = plain(words || ''), inW = false; if (!L.length) { L = lens(W); V = W; inW = true; if (!L.length) return null; }
    var a = L[0], o = {kind: 'plan', n: a.n, u: a.u}, k, i, WL;
    var pm = /±\s*([^,;()]*?[′″])/.exec(V) || (inW ? null : /^\s*±\s*([^,;()]*?[′″])/.exec(W)), tl = pm ? lens(pm[1])[0] : null;
    if (tl) { o.kind = 'tol'; o.tol = tl.n; return o; }
    if (L.length > 1 && L[1].n > a.n && /^\s*(to|–|-)\s*$/.test(V.slice(a.e, L[1].i))) { o.kind = 'range'; o.lo = a.n; o.hi = L[1].n; return o; }
    k = beside(V, a); if (k) { o.kind = k; return o; }
    if (inW) return o;
    if (A_MIN.test(W) !== A_MAX.test(W)) { o.kind = A_MIN.test(W) ? 'min' : 'max'; return o; }      // "<b>4″</b> min. cover": the word follows the value drawn
    for (WL = lens(W), i = 0; i < WL.length; i++) if (Math.abs(WL[i].n - a.n) < 0.0026) { k = beside(W, WL[i]); if (k) { o.kind = k; return o; } }      // the words repeat the length with its limit: "scarify at least 6″"
    return o;
  }
  /* What the inspector typed, in feet, read in the unit of the row: 4 1/4 on an inch row is 4¼″, 0.35 on a feet row is 0.35′,
     1-10 or 1 10 on a feet-inch row is 1′-10″. Units typed win (4.25", 1'-10", 22 in, 1.5 ft). null when it cannot be read as a length. */
  function read(text, lim) {
    var t = plain(text).replace(/\b(inches|inch|in)\b\.?/gi, '″').replace(/\b(feet|foot|ft)\b\.?/gi, '′').trim(); if (!t) return null;
    var L = lens(t); if (L.length) return L[0].n;
    var u = lim ? lim.u : 'f', m, x;
    if (u === 'fi' && (m = /^(\d+)\s*[- ]\s*(\d+(?:\.\d+)?(?:\s+\d+\s*\/\s*\d+)?)$/.exec(t))) return +m[1] + num(m[2]) / 12;
    x = num(t); if (isNaN(x)) return null;
    if (u === 'i') return x / 12; if (u === 'f') return x;
    var ref = lim ? (lim.kind === 'range' ? lim.lo : lim.n) : 0, near = function (v) { return ref > 0 && Math.abs(v - ref) <= ref * 0.5; };      // a bare number on a feet-inch row: feet or inches, whichever is near the plan
    return near(x) && !near(x / 12) ? x : near(x / 12) && !near(x) ? x / 12 : null;
  }
  function frac(x) {      // inches to the nearest 1/16, as 4¼ or 4 3/16
    var s = Math.round(x * 16), w = Math.floor(s / 16), r = s - w * 16, g = function (a, b) { return b ? g(b, a % b) : a; }, d = r ? g(r, 16) : 1, k = r / d + '/' + 16 / d, U = {'1/4': '¼', '1/2': '½', '3/4': '¾'};
    return r ? (w ? w : '') + (U[k] || (w ? ' ' : '') + k) : String(w);
  }
  /* a length in the row's own unit: 'i' 4¼″, 'f' 0.35′, 'fi' 1′-10″ */
  function fmt(ft, u) {
    if (u === 'f') return (Math.round(ft * 100) / 100).toFixed(2) + '′';
    var s = Math.round(ft * 12 * 16), f = Math.floor(s / 192), inch = (s - f * 192) / 16;
    if (u === 'i' || (u !== 'fi' && ft < 1)) return frac(s / 16) + '″';
    return f + '′-' + frac(inch) + '″';
  }
  function diff(ft, u) { return u === 'f' ? fmt(ft, 'f') : ft * 12 >= 12 && u === 'fi' ? fmt(ft, 'fi') : frac(ft * 12) + '″'; }
  /* {s, d}: s = 'meets' | 'under' | 'over' (a stated limit) or 'same' | 'more' | 'less' (compared with the plan only); d = the difference in feet */
  function judge(lim, ft) {
    if (!lim || ft == null || isNaN(ft)) return null; var e = lim.u === 'f' ? 0.0049 : 0.0026, d;
    if (lim.kind === 'min') return ft >= lim.n - e ? {s: 'meets', d: ft - lim.n} : {s: 'under', d: lim.n - ft};
    if (lim.kind === 'max') return ft <= lim.n + e ? {s: 'meets', d: lim.n - ft} : {s: 'over', d: ft - lim.n};
    if (lim.kind === 'range') return ft < lim.lo - e ? {s: 'under', d: lim.lo - ft} : ft > lim.hi + e ? {s: 'over', d: ft - lim.hi} : {s: 'meets', d: 0};
    if (lim.kind === 'tol') { d = ft - lim.n; return Math.abs(d) <= lim.tol + e ? {s: 'meets', d: Math.abs(d)} : d < 0 ? {s: 'under', d: -d - lim.tol} : {s: 'over', d: d - lim.tol}; }
    d = ft - lim.n; return Math.abs(d) <= e ? {s: 'same', d: 0} : d > 0 ? {s: 'more', d: d} : {s: 'less', d: -d};
  }
  /* The line under a measured value: {c: 'ok' | 'no' | 'pl', t}. Always says how the value was read, so a misread is seen. null = nothing to say. */
  function say(lim, text, soft) {
    if (!lim) return null; var ft = read(text, lim), j = judge(lim, ft); if (!j) return null; var as = fmt(ft, lim.u), by = diff(j.d, lim.u);
    if (soft) { var d = ft - lim.n, e = lim.u === 'f' ? 0.0049 : 0.0026; return {c: 'pl', t: as + (lim.n == null || isNaN(d) ? '' : ' · ' + (Math.abs(d) <= e ? 'as drawn' : diff(Math.abs(d), lim.u) + (d > 0 ? ' more' : ' less') + ' than drawn')) + ' · not settled, no pass or fail'}; }      /* soft (12/27/26): an open RFI question covers this value, so it is only compared with what is drawn */
    if (j.s === 'meets') return {c: 'ok', t: as + ' · Meets'};
    if (j.s === 'under') return {c: 'no', t: as + ' · Under by ' + by};
    if (j.s === 'over') return {c: 'no', t: as + ' · Over by ' + by};
    if (j.s === 'same') return {c: 'ok', t: as + ' · As drawn'};
    return {c: 'pl', t: as + ' · ' + by + (j.s === 'more' ? ' more' : ' less') + ' than plan'};
  }
  /* What a row measures, for a quantity: 'd' thickness, 'w' width, 'l' length, or null. Only when the words say so plainly. */
  function role(words) {
    var t = plain(words).toLowerCase();
    var d = /\bthick(ness)?\b/.test(t), w = /\b(wide|width)\b/.test(t), l = /\b(long|length)\b/.test(t);
    return d + w + l === 1 ? (d ? 'd' : w ? 'w' : 'l') : null;
  }
  /* Quantity from verified rows. rows = [{role, ft}] (ticked rows only: the measured value, else the plan value); len = the stage's
     length in feet from its Begin and End (0 when not set; a ticked length row is used then).
     {v, u, math} or null. Two ticked rows with the same role, or nothing but a length, give no quantity (it would be a guess). */
  function qty(rows, len) {
    var by = {}, i, r; for (i = 0; i < rows.length; i++) { r = rows[i]; if (!r.role || !(r.ft > 0)) continue; if (by[r.role] !== undefined) return null; by[r.role] = r.ft; }
    var L = len > 0 ? len : by.l; if (!(L > 0) || (by.w === undefined && by.d === undefined)) return null;
    var f = function (x, n) { return (Math.round(x * Math.pow(10, n)) / Math.pow(10, n)).toFixed(n); }, m = f(L, 0) + ' ft';
    if (by.w !== undefined && by.d !== undefined) return {v: L * by.w * by.d / 27, u: 'CY', math: m + ' × ' + f(by.w, 2) + ' ft × ' + f(by.d, 2) + ' ft ÷ 27'};
    if (by.w !== undefined) return {v: L * by.w / 9, u: 'SY', math: m + ' × ' + f(by.w, 2) + ' ft ÷ 9'};
    return null;      // a thickness alone has no area to go with
  }
  return {lens: lens, of: of, read: read, judge: judge, say: say, fmt: fmt, role: role, qty: qty};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = VLimit;
/*VLIMIT-END*/

// ---- VRules: the same text as engine/rules.js, which is the source (tests/rule_book_check.py keeps the two equal; change it there, then copy) ----
/*VRULES-BEGIN*/
/* VRules: joins the rule book (engine/rule_book.py) with an item's facts when a diagram is drawn (user, 12/29/26). Pure functions; the diagram page and the app carry this same
   text. item(DOC, R): the item file a page draws. rec(record, R): the app's record of a diagram (stage names and rows of its lists, diary text and photo match). stage(record, R,
   name, i, t): where the stage an entry was saved for is now (-1 = the diagram no longer has it). With no rule book, or nothing changed, everything stays as stored. */
var VRules = (function () {
  function full(h) { h = String(h || '').toLowerCase(); return h.length === 4 ? '#' + h.slice(1).split('').map(function (c) { return c + c; }).join('') : h; }
  function step(h, used) {      /* a color one step off that no other material has: a removed material is hatched by its color (ctx/palette.py _step) */
    var n = parseInt(h.slice(1), 16), b = n & 255, x = function (v) { return ('0' + v.toString(16)).slice(-2); };
    for (var k = 1; k < 40; k++) for (var q = 0; q < 2; q++) { var d = q ? -k : k; if (b + d >= 0 && b + d <= 255) { var c = h.slice(0, 5) + x(b + d); if (used.indexOf(c) < 0) return c; } } return h;
  }
  function paint(mats, C, main) {
    var ids = Object.keys(mats || {}), n = 0;
    ids.forEach(function (i) { var m = mats[i], c = m.c && C[m.c]; if (!c || !m.cf || full(m.cf) === full(c.f)) return; n++; m.cf = c.f; if (main && main[i]) { m.f = main[i].f; m.s = main[i].s; m.l = main[i].l; } else { m.f = c.f; m.s = c.s; m.l = c.l; } });
    if (n && !main) ids.forEach(function (i) { var m = mats[i]; if (String(m.n || '').toLowerCase().indexOf('removed') < 0 && m.grp !== 'Removed') return;
      ['f', 's'].forEach(function (k) { var c = full(m[k]); if (!c) return; var used = []; ids.forEach(function (o) { ['f', 's'].forEach(function (kk) { if (!(o === i && kk === k)) used.push(full(mats[o][kk])); }); }); if (used.indexOf(c) >= 0) m[k] = step(c, used); }); });
    return n;
  }
  function nameOf(R, t, i) { var b = t && t.by && t.by[i], T = b && R.names[t.file]; return T && T[b[0]] && T[b[0]][b[1]] || ''; }
  function row(R, id) { return Object.prototype.hasOwnProperty.call(R.reqs, id) ? R.reqs[id] : R.gone.indexOf(id) >= 0 ? null : undefined; }      /* undefined = not a shared requirement: the row stays as stored */
  function item(D, R) {
    if (!R || !D || !D.model) return D; var M = D.model, B = D.built;
    paint(M.materials, R.colors); (M.sections || []).forEach(function (s) { if (s.m && s.m.materials) paint(s.m.materials, R.colors, M.materials); });
    (M.stages || []).forEach(function (s, i) { var n = nameOf(R, M.names, i); if (!n) return; s.n = n; if (B && B.stages[i]) B.stages[i].name = n; });
    var H = {measure: 'Measure', observe: 'Observe', witness: 'Witness'}, put = function (a, b) { if (a !== b) (B.specs || []).forEach(function (x) { x.html = x.html.split(a).join(b); }); };      /* the spec pages quote the check too */
    if (B) B.stages.forEach(function (s) { s.checks.forEach(function (c, j) { if (!c.id || !c.text) return; var r = row(R, c.id); if (r === undefined) return; var q = s.ref_notes && s.ref_notes[j];
      if (r === null) { c.text = ''; c.how = ''; return; } put((H[c.how] || '') + ': ' + c.text.replace(/\.$/, '') + '<', H[r[0]] + ': ' + r[1].replace(/\.$/, '') + '<'); if (q) put(q.text.replace(/ \([^()]*\)$/, '<'), r[2].replace(/ \([^()]*\)$/, '<')); c.how = r[0]; c.text = r[1]; if (q) q.text = r[2]; }); });
    return D;
  }
  function rec(it, R) {
    if (!R || !it || !it.cid) return it; var o = {}; for (var k in it) o[k] = it[k];
    o.stages = it.stages.map(function (n, i) { return nameOf(R, it.rn, i) || n; });
    o.checks = it.checks.map(function (l, i) { return l.map(function (c, j) { var r = c[1] ? row(R, (it.cid[i] || [])[j]) : undefined; return r === undefined ? c : r === null ? ['', ''] : [r[0], r[1]]; }); });
    return o;
  }
  function stage(it, R, name, i, t) {
    if (!it || !it.sk || !it.sl) return i; var k = '', L = it.sl, at = function (l) { return l.n[i] === name && l.k[i]; };
    if (name) { for (var a = L.length - 1; a >= 0 && !k; a--) k = at(L[a]) || '';
      if (!k && it.stages[i] === name) k = it.sk[i];
      if (!k && R && it.rn && it.rn.file) { var T = R.names[it.rn.file] || {}, W = R.was[it.rn.file] || {}; for (var y in T) for (var z in T[y]) if (T[y][z] === name) k = z; for (var w in W) if (W[w].indexOf(name) >= 0) k = w; }
      for (var b = L.length - 1; b >= 0 && !k; b--) { var p = L[b].n.indexOf(name); if (p >= 0) k = L[b].k[p]; } }
    else { for (var c = L.length - 1; c >= 0; c--) if (L[c].t <= (t || 0) || !c) { k = L[c].k[i] || ''; break; } }
    return k ? it.sk.indexOf(k) : i;
  }
  function was(it, i, t) {      /* the number stage i had in the list of time t: a stage sheet is filed by it */
    if (!it || !it.sk || !it.sl) return i; for (var c = it.sl.length - 1; c >= 0; c--) if (it.sl[c].t <= (t || 0) || !c) { var p = it.sl[c].k.indexOf(it.sk[i]); return p >= 0 ? p : i; } return i;
  }
  return {item: item, rec: rec, stage: stage, was: was};
})();
if (typeof module !== 'undefined') module.exports = VRules;
/*VRULES-END*/
