// Monitor, the fifth tab (user, 12/30/26: "I wan't a way to track and monitor this"; "I want to monitor all data like this on the application"; on the drawn screens, "Proceed with this design
// implementation"; "Make a seperate section on the application just for this monitoring to keep everything organized"; "Put "App System" instead of app map"). Two pages behind one switch, kept as left:
//   Data         is the information right today? What needs a look comes first. Each row opens to what is right, what is not, what fixes it and who does it
//   App System   how the app works, in three views (user, 12/31/26: "Is there a way i can see the a diagram of the workflow for the app system and data"; "could it show which component feeds
//                another component i want to see more detail in this diagram"; on the drawn screens, "Proceed with this design implementatin"):
//                Map      every part in its step; a tap lights up what feeds it above and what uses it below
//                List     the five steps, each opened to its parts
//                Follow   one real item from its plan sheets to the phone, with its own stored values, and where it stops when something is missing
//                A part says what comes in, what happens inside and what goes out, each link with the words of what passes (tools/monitor/app_system.json words, inside)
// The two are linked: a source on Data opens its part, a part whose data is not shared yet opens Data. What a program can know from the repository comes in today.json (proj.monitor, made by
// tools/monitor/monitor.py); what only the phone knows (checks ticked, the builder's last run, the copy of the project folder) is counted here when the page is drawn.
// A number that is not known is not shown (user, 12/26/26: "I don't want false information on the application like this").
const VMON = (() => {
  const GO = '<span class="ago" aria-hidden="true">›</span>', DAYMS = 864e5;
  const M = () => (typeof PROJ !== 'undefined' && PROJ && PROJ.monitor && PROJ.monitor.parts ? PROJ.monitor : null);
  const line = (attr, w, r, wait, sub) => `<div class="act"><button type="button" class="acth" ${attr}><span class="m"><span class="dl"><span class="w">${esc(w)}</span><span class="r">${esc(r || '')}${r && wait ? ' · ' : ''}${wait ? `<b>${esc(wait)}</b>` : ''}</span></span>${sub ? `<span class="f">${esc(sub)}</span>` : ''}</span>${GO}</button></div>`;
  const flat = (w, r, sub, hot) => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">${esc(w)}</span><span class="r">${hot ? `<b>${esc(r)}</b>` : esc(r || '')}</span></span>${sub ? `<span class="f">${esc(sub)}</span>` : ''}</span></div></div>`;
  const lbl = t => `<p class="plbl">${esc(t)}</p>`, box = h => `<div class="acts pgv">${h}</div>`, acts = h => `<div class="acts">${h}</div>`, say = t => `<p class="mnnt">${esc(t)}</p>`;
  const when = t => new Date(t).toLocaleString('en-US', {month: '2-digit', day: '2-digit', year: '2-digit', hour: 'numeric', minute: '2-digit'}).replace(',', ''), usDay = s => { const m = /^(\d\d)\/(\d\d)\/(\d\d)$/.exec(s || ''); return m ? new Date(2000 + +m[3], +m[1] - 1, +m[2]).getTime() : 0; };
  let COPY = 0, ASKED = 0;      // when the project folder was last copied online, from the service; 0 = the service does not say

  // ---- what is counted ----
  const joins = m => m.shared.reduce((n, s) => n + (s.copy || (s.no || []).length ? 1 : 0), 0);
  function places() {      // the items with no location yet, by item type: the count of the Location step on Documents, Diagrams, and nothing of its own
    const g = PROJ && PROJ.progress, k = g && g.steps ? g.steps.indexOf('Located') : -1; if (k < 0) return null; const by = g.types.filter(t => t.listed && t.n[k] !== null).map(t => ({t: t.type, of: t.total, n: t.total - t.n[k]})).sort((a, b) => b.n - a.n);
    return by.length ? {k, n: by.reduce((x, t) => x + t.n, 0), of: by.reduce((x, t) => x + t.of, 0), by} : null;
  }
  const keyEnds = m => { const p = m.parts.publishing, t = p && usDay(p.ends); return t ? {day: p.ends, left: Math.ceil((t - Date.now()) / DAYMS)} : null; };
  async function askCopy() {      // the service says when the Mac last copied the project folder; an older service does not know the question, and then no row is shown
    if (Date.now() - ASKED < 60000 || typeof MATCH_URL !== 'string' || !MATCH_URL || typeof APPCODE === 'undefined' || !APPCODE || navigator.onLine === false) return; ASKED = Date.now();
    try { const r = await fetch(MATCH_URL.replace(/\/+$/, '') + '/status', {headers: {'X-VC-Code': APPCODE}, cache: 'no-store'}); if (!r.ok) return; const j = await r.json(), t = Date.parse(j.copied || ''); if (t && t !== COPY) { COPY = t; again(); } } catch (e) {}
  }

  // ---- Data ----
  function dataHTML(m) {
    const chk = [], ok = [], put = (bad, h) => (bad ? chk : ok).push(h), j = joins(m), o = places(), k = keyEnds(m), w = VF.lastWork(), v = VF.on() && VF.ready() ? VF.verified() : null;
    put(j, line('data-mn="shared"', 'Shared data', j ? '' : 'All shared', j ? `${j} to join` : '', 'Does every feature read the same value?'));
    if (o) put(o.n, line('data-mn="off"', 'Locations to read', o.n ? '' : 'All read', o.n ? `${o.n} of ${o.of}` : '', 'Items missing a begin, end or offset'));
    if (COPY) { const old = Date.now() - COPY > DAYMS; put(old, line('data-mn="copy"', 'Project folder copy', old ? '' : when(COPY), old ? when(COPY) : '', 'Last copied from your Mac')); }
    if (v && v.of) put(0, line('data-mn="ver"', 'Field verified', `${v.n} of ${v.of} stages`, '', 'Every check of the stage ticked in the field'));
    const bad = w.error || (k && k.left <= 30); put(bad, line('data-mn="con"', 'Connections', bad ? '' : 'Open', bad ? (w.error ? 'Builder' : `Key ends ${k.day}`) : '', 'App updates, diagram builder, photo matching'));
    return (chk.length ? lbl('To check') + acts(chk.join('')) : say('Nothing needs a look.')) + (ok.length ? lbl('Everything else') + acts(ok.join('')) : '');
  }
  const back = (f, ...a) => () => setTimeout(() => f(...a), 0), tab = () => { if (document.body.dataset.tab === 'monitor') draw(); };
  function show(title, h, bk, tap) { VF.page(title, h, bk || tab); $('pbody').oninput = null; $('pbody').onclick = e => { const b = e.target.closest('button'); if (b && tap) tap(b.dataset, b); }; }
  function shared(bk) {
    const m = M(); if (!m) return; const st = s => s.copy ? 'Copy' : (s.no || []).length ? 'Partly' : '', used = i => m.parts[i].u.map(x => m.parts[x].n).slice(0, 4).join(', ') + (m.parts[i].u.length > 4 ? ` and ${m.parts[i].u.length - 4} more` : '');
    const jo = m.shared.filter(st), one = m.shared.filter(s => !st(s)).map(s => s.p).concat(m.one);
    show('Shared data', (jo.length ? lbl('To join') + acts(jo.map(s => line(`data-src="${esc(s.p)}"`, m.parts[s.p].n, '', st(s), 'Used by ' + used(s.p))).join('')) : '') + lbl('Shared') + acts(one.map(i => line(`data-src="${esc(i)}"`, m.parts[i].n, 'Shared', '', 'Used by ' + used(i))).join('')), bk, d => { if (d.src) source(d.src, back(shared, bk)); });
  }
  function source(id, bk) {      // one source: what is right, what is not, what fixes it, who; then its part of the App System
    const m = M(), p = m && m.parts[id], s = m && m.shared.find(x => x.p === id); if (!p) return; let h = say(p.d);
    if (s && s.no) h += box(flat('Shared', `${s.yes.length} of ${s.yes.length + s.no.length} item types`, s.yes.join(', ')) + (s.no.length ? flat('Values read apart', plural(s.no.length, 'item type'), s.no.join(', '), 1) : ''));
    if (s && s.copy) h += box(flat(s.copy, s.of ? `${s.n} of ${s.of} ${s.word}` : `${s.n} ${s.word}`, 'A second copy of this data', 1) + ((s.behind || []).length ? flat('Not the same', String(s.behind.length), s.behind.join('; '), 1) : flat('What it holds', 'The same today')) + ((s.extra || []).length ? flat('Not in the shared list', '', s.extra.join(', ')) : ''));
    if (s && (s.copy || (s.no || []).length)) h += box(flat('What fixes it', '', s.fix) + flat('Who', s.who)); else if (!s) h += box(flat('Stored', 'In one place'));
    show(p.n, h + lbl('Used by') + box(p.u.map(x => flat(m.parts[x].n, m.parts[x].tab || '')).join('') || flat('Nothing yet', '')) + lbl('') + acts(line(`data-part="${esc(id)}"`, 'See on App System', '')), bk, d => { if (d.part) part(d.part, back(source, id, bk)); });
  }
  function offs(bk) {
    const o = places(); if (!o) return; const l = o.by.filter(g => g.n), ok = o.by.filter(g => !g.n);
    show('Locations to read', say(`${o.n} of ${o.of} items are missing a begin, end or offset from the plans. Plan Walk cannot show these at their true spot.`) + (l.length ? acts(l.map(g => line(`data-off="${esc(g.t)}"`, g.t, '', `${g.n} of ${g.of}`)).join('')) : '') + (ok.length ? lbl('All read') + box(ok.map(g => flat(g.t, String(g.of))).join('')) : '') + (o.n ? lbl('') + box(flat('What fixes it', '', 'Reading each item\'s layout, detail or drainage sheet.') + flat('Who', 'The diagram builder')) : ''), bk, d => { if (d.off) VDOC.openStep(d.off, o.k, back(offs, bk)); });
  }
  function copy(bk) { const old = Date.now() - COPY > DAYMS; show('Project folder copy', say('Your Mac copies the I-15 Project folder online every hour while it is on. The app and the builder read that copy.') + box(flat('Last copied', when(COPY), '', old) + (old ? flat('What fixes it', '', 'Turn the Mac on and open the Claude app.') + flat('Who', 'You') : '')), bk); }
  function ver(bk) { const v = VF.verified(); show('Field verified', say('A stage counts when every one of its checks is ticked in the field, on any day.') + box(flat('Stages verified', `${v.n} of ${v.of}`) + flat('Diagrams with every stage verified', `${v.whole} of ${v.diagrams}`)) + (v.list.length ? lbl('Started') + acts(v.list.sort((a, b) => b.n / b.of - a.n / a.of).map(x => line(`data-dia="${esc(x.key)}"`, x.title, `${x.n} of ${x.of}`)).join('')) : ''), bk, d => { if (d.dia) { VF.closePage && VF.closePage(); location.hash = 'item-' + d.dia; } }); }
  function con(bk) {
    const m = M(), w = VF.lastWork(), k = keyEnds(m), b = typeof BUNDLE !== 'undefined' && BUNDLE;
    show('Connections', lbl('App updates') + box((b && b.stamp && b.stamp.at ? flat('Last update', when(b.stamp.at)) : '') + (k ? flat('Its key ends', k.day, k.left <= 30 ? 'A new key is needed on GitHub, entered by you.' : '', k.left <= 30) : '')) + lbl('Diagram builder') + box(w.error ? flat('Stopped', '', w.error, 1) : w.build ? flat('Last diagram', when(w.build.at), w.build.item) : flat('Last diagram', w.read ? 'None on record' : 'Needs signal')) + lbl('Photo matching') + box(flat('Last photo matched', w.photo ? when(w.photo) : 'None on record')), bk);
  }

  // ---- App System ----
  const SV = [['map', 'Map'], ['list', 'List'], ['follow', 'Follow']], view = () => { const v = PREF.get('sysv', 'map'); return SV.some(x => x[0] === v) ? v : 'map'; };
  const sysHTML = m => { const v = view(); return `<div class="seg pg2 pg3 mnsv" role="group" aria-label="View">${SV.map(([k, w]) => `<button type="button" data-sysv="${k}" aria-pressed="${k === v}">${w}</button>`).join('')}</div>` + (v === 'map' ? mapHTML(m) : v === 'follow' ? followHTML(m) : listHTML(m)); };
  const listHTML = m => m.steps.map((s, k) => (k ? '<p class="mnar" aria-hidden="true">↓</p>' : '') + acts(line(`data-step="${esc(s.id)}"`, `${k + 1} · ${s.name}`, plural(s.parts.length, 'part'), '', s.does))).join('');
  const hot = (m, i) => { const s = m.shared.find(x => x.p === i); return s ? (s.copy ? 'Copy' : s.no.length ? 'Partly shared' : '') : ''; };
  function step(id, bk) { const m = M(), k = m.steps.findIndex(s => s.id === id), s = m.steps[k]; if (!s) return; show(`${k + 1} · ${s.name}`, say(s.does) + acts(s.parts.map(i => line(`data-part="${esc(i)}"`, m.parts[i].n, m.parts[i].tab || m.parts[i].by || '', hot(m, i), m.parts[i].d)).join('')), bk, d => { if (d.part) part(d.part, back(step, id, bk)); }); }
  const OPENS = {design: ['Diagram Design', 'data-bm'], planwalk: ['Plan Walk progress', 'data-pw'], setup: ['Project setup', 'data-pj']};
  function part(id, bk) {      // one part, the same three groups for all: what comes in, what happens inside, what goes out; then its check and who does it
    const m = M(), p = m && m.parts[id]; if (!p) return; const src = p.s === 'shared', h = hot(m, id), o = OPENS[p.opens], W = m.words || {};
    const inn = (src ? p.m : p.r) || [], out = [...new Set([...(p.k || []), ...p.u])], ln = (l, say) => acts(l.map(i => line(`data-part="${esc(i)}"`, m.parts[i].n, '', '', say(i))).join(''));
    show(p.n, say(p.d) + (inn.length ? lbl('What comes in') + ln(inn, i => W[i + '>' + id] || '') : '') + ((p.i || []).length ? lbl(src ? 'What it holds' : 'What happens inside') + `<div class="acts pgv mnin">${p.i.map((t, k) => `<div class="act"><div class="acth rdy"><span class="m"><span class="w">${src ? '' : `<i>${k + 1}</i>`}${esc(t)}</span></span></div></div>`).join('')}</div>` : '') + (out.length ? lbl('What goes out') + ln(out, i => W[id + '>' + i] || '') : '')
      + (p.c || p.by || p.tab ? lbl('') + box((p.tab ? flat('Where', p.tab) : '') + (p.c ? flat('Check', '', p.c) : '') + (p.by ? flat('Done by', p.by) : '')) : '') + lbl('') + acts((src ? line(`data-src="${esc(id)}"`, 'See on Data', h ? '' : 'Shared', h) : '') + (o ? line(`data-open="${p.opens}"`, o[0], '') : '') + line(`data-map="${esc(id)}"`, 'Show on the map', '')), bk,
      d => { if (d.part) part(d.part, back(part, id, bk)); else if (d.src) source(d.src, back(part, id, bk)); else if (d.open) VDOC.openPage(d.open, back(part, id, bk)); else if (d.map) { PICK = d.map; PREF.set('mon', 'sys'); PREF.set('sysv', 'map'); VF.closePage && VF.closePage(); if (document.body.dataset.tab !== 'monitor') location.hash = 'monitor'; draw(); scrollTo(0, 0); } });
  }

  // ---- Map ----
  let PICK = 'locations';      // the part that is lit; none = every part plain
  const LK = m => { if (LK.m !== m) { const st = i => m.steps.findIndex(x => x.id === m.parts[i].s); LK.m = m; LK.l = Object.keys(m.words || {}).map(k => k.split('>')).filter(([a, b]) => m.parts[a] && m.parts[b] && st(a) < st(b)); } return LK.l; };      // the links that run down the page; the few that run back up are on the part's own page
  const walk = (m, i, a, b, got = new Set()) => { LK(m).forEach(l => { if (l[a] === i && !got.has(l[b])) { got.add(l[b]); walk(m, l[b], a, b, got); } }); return got; };
  function mapHTML(m) {
    const p = PICK && m.parts[PICK], up = p ? walk(m, PICK, 1, 0) : new Set(), dn = p ? walk(m, PICK, 0, 1) : new Set(), look = new Set(m.shared.filter(s => s.copy || (s.no || []).length).map(s => s.p)), o = places(); if (o && o.n) look.add('locations');
    return `<div class="acts mnpk">${p ? `<div class="act"><button type="button" class="acth" data-part="${esc(PICK)}"><span class="m"><span class="w">${esc(p.n)}</span><span class="f">${esc([up.size ? `Fed by ${up.size}` : '', dn.size ? `used by ${dn.size}` : ''].filter(Boolean).join(' · ') || p.d).replace(/^used/, 'Used')}</span></span><span class="pjw">Open</span>${GO}</button></div>` : '<div class="act"><div class="acth rdy"><span class="m"><span class="f">Tap a part to see what feeds it and what uses it.</span></span></div></div>'}</div>`
      + `<div class="mnmap" id="mnmap"><svg aria-hidden="true"></svg>${m.steps.map((s, k) => `<p class="mnt">${k + 1} · ${esc(s.name)}</p><div class="mnc">${s.parts.map(i => `<button type="button" data-pick="${esc(i)}" aria-pressed="${i === PICK}" class="${!p ? '' : i === PICK ? 'me' : up.has(i) || dn.has(i) ? 'on' : 'off'}">${esc(m.parts[i].n)}${look.has(i) ? '<i class="mndot" role="img" aria-label="Needs a look"></i>' : ''}</button>`).join('')}</div>`).join('')}</div><p class="mnkey"><i class="mndot" aria-hidden="true"></i>Needs a look on Data</p>`;
  }
  function mapLines() {      // the lit links, behind the parts
    const w = $('mnmap'), m = M(); if (!w || !m) return; const sv = w.querySelector('svg'), R = w.getBoundingClientRect(); if (!R.width) return; if (!PICK || !m.parts[PICK]) { sv.innerHTML = ''; return; }
    const U = walk(m, PICK, 1, 0).add(PICK), D = walk(m, PICK, 0, 1).add(PICK), at = i => w.querySelector(`[data-pick="${i}"]`).getBoundingClientRect();
    sv.innerHTML = LK(m).filter(([a, b]) => (U.has(a) && U.has(b)) || (D.has(a) && D.has(b))).map(([a, b]) => { const p = at(a), q = at(b), n = v => v.toFixed(1), x = p.left + p.width / 2 - R.left, y = p.bottom - R.top, u = q.left + q.width / 2 - R.left, v = q.top - R.top, c = (y + v) / 2; return `<path d="M${n(x)} ${n(y)}C${n(x)} ${n(c)} ${n(u)} ${n(c)} ${n(u)} ${n(v)}"/>`; }).join('');
  }

  // ---- Follow ----
  const every = () => { const g = PROJ && PROJ.progress; if (!g) return []; if (every.g !== g) { every.g = g; every.l = g.types.flatMap(t => (t.items || []).filter(x => x.l).map(x => ({t: t.type, x}))); } return every.l; };
  const walks = k => { const p = PROJ && PROJ.planwalk; for (const s of (p && p.stretches) || []) { if ((s.on || []).includes(k)) return {on: 1, name: s.name}; if (s.off && s.off[k]) return {on: 0, name: s.name, why: s.off[k]}; } return null; };
  function followed() { const l = every(), k = PREF.get('flw', ''); return l.find(e => e.x.l === k) || l.find(e => e.x.s[5] === 1 && e.t === 'MVP' && (walks(e.x.l) || {}).on) || l.find(e => e.x.s[5] === 1) || l[0] || null; }      // his last one, else a built one that is on Plan Walk
  function followHTML(m) {
    const e = followed(); if (!e) return '<p class="hint">Opens with the project\'s data.</p>'; const x = e.x, W = m.words || {}, g = PROJ.progress, n = i => m.parts[i].n, rows = k => (x.d || []).filter(r => r[0] === k), how = s => (/ · (looked at|read by the reader)$/.exec(s) || [])[1] || '', bare = s => s.replace(/ · (looked at|read by the reader)$/, '');
    const all = [...rows(2), ...rows(3)], seen = all.filter(r => how(r[3]) === 'looked at').length, read = all.filter(r => how(r[3]) === 'read by the reader').length;
    const sh = [...new Set([...(x.sh || []), ...all.flatMap(r => bare(r[3]).match(/\b[A-Z]{1,3}\d{0,2}-\d+[A-Za-z]?\b/g) || [])])], ar = t => `<p class="mnar" aria-hidden="true">↓</p>${t ? `<p class="mnpass">${esc(t)}</p>` : ''}`, val = r => flat(r[1], r[2], bare(r[3])), stop = (w, t) => `<div class="act mnstop"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">Stops here</span><span class="r">${esc(w)}</span></span><span class="f">${esc(t)}</span></span></div></div>`, head = (i, sub) => line(`data-part="${i}"`, n(i), '', '', sub);
    const loc = x.s[2] === 1, vals = rows(3), pw = walks(x.l), built = x.s[5] === 1, why = k => x.r[k] || '';
    const val0 = vals.length ? vals.map(val).join('') + (x.s[3] === 0 && why(3) ? stop('', why(3)) : '') : stop('', x.s[3] === 0 && why(3) ? why(3) : 'No values stored yet. AI reads them from the sheets when the diagram is built.');
    return `<div class="acts mnpk">${line('data-flw="1"', x.t, 'Change', '', [x.sta, e.t].filter(Boolean).join(' · '))}</div>`
      + lbl('Its plan sheets') + (sh.length ? `<div class="mnc mnsh">${sh.map(c => `<button type="button" data-sheetno="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : box(stop('', 'No sheet is named for this item yet.')))
      + ar(W['plans>value_engine']) + acts(head('value_engine', [read ? `${plural(read, 'value')} read by the reader` : '', seen ? `${plural(seen, 'value')} looked at on the sheet` : ''].filter(Boolean).join(' · ') || 'Found on the plans'))
      + ar(W['value_engine>locations']) + `<div class="acts pgv">${head('locations', loc ? 'Stored once, for the diagram and Plan Walk' : '')}${rows(2).map(val).join('')}${loc ? '' : stop('', why(2) || 'Not located on the plans yet')}</div>`
      + ar(W['value_engine>records']) + `<div class="acts pgv">${head('records', vals.length ? 'Stored once, each with its sheet' : '')}${val0}</div>`
      + ar(W['locations>diagram_engine']) + `<div class="acts pgv">${head('diagram_engine', '')}${built ? ((x.k || []).length ? line(`data-dia="${esc(x.k[0])}"`, 'Diagram', 'Built') : flat('Diagram', 'Built')) : stop('Not built', why(5) || why(4) || 'Waits for its turn')}</div>`
      + ar(W['locations>planwalk_layout']) + `<div class="acts pgv">${head('planwalk_layout', '')}${pw && pw.on ? flat('Plan Walk', 'In its place', pw.name) : pw ? stop('Not drawn', `${pw.name} · missing: ${pw.why}`) : flat('Plan Walk', loc ? 'As a row' : 'Not placed', loc ? 'Its stretch is not laid out yet' : 'It needs a location first')}</div>`;
  }
  function picker(bk) {      // every listed item, found by its name, station or type
    const l = every(), hit = q => { const w = q.toLowerCase().split(/\s+/).filter(Boolean), t = l.filter(e => { const s = `${e.x.t} ${e.x.sta} ${e.t} ${e.t === 'MVP' ? 'mvp no. ' + e.x.t.replace(/\D/g, '') : ''}`.toLowerCase(); return w.every(k => s.includes(k)); }); return (t.length ? acts(t.slice(0, 40).map(e => line(`data-it="${esc(e.x.l)}"`, e.x.t, '', '', e.x.sta)).join('')) : say('Nothing by that name.')) + (t.length > 40 ? say(`${t.length - 40} more. Type more to find one.`) : ''); };
    show('Follow an item', '<label class="sr" for="mnq">Search an item</label><input class="txt pgq" id="mnq" type="search" placeholder="Search an item" autocomplete="off" autocapitalize="off"><div id="mnhit" class="mnhit">' + hit('') + '</div>', bk, d => { if (d.it) { PREF.set('flw', d.it); VF.closePage && VF.closePage(); draw(); scrollTo(0, 0); } });
    $('pbody').oninput = e => { if (e.target.id === 'mnq') $('mnhit').innerHTML = hit(e.target.value.trim()); };
  }

  function draw() {
    const m = M(), v = PREF.get('mon', 'data') === 'sys' ? 'sys' : 'data'; for (const b of $('mnsw').children) b.setAttribute('aria-pressed', String(b.dataset.mnv === v));
    const h = !m ? '<p class="hint">Opens with the project\'s data.</p>' : v === 'sys' ? sysHTML(m) : dataHTML(m); if ($('mnlist').dataset.h !== h) { $('mnlist').innerHTML = h; $('mnlist').dataset.h = h; if (v === 'sys') mapLines(); }      // drawn again only when something changed
    if (m) askCopy();
  }
  const again = () => { if (document.body.dataset.tab === 'monitor' && $('page').hidden) draw(); };
  function init() {
    $('mnsw').addEventListener('click', e => { const b = e.target.closest('[data-mnv]'); if (!b) return; PREF.set('mon', b.dataset.mnv); draw(); scrollTo(0, 0); });
    $('mnlist').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset; if (D.step) return step(D.step); if (D.sysv) { PREF.set('sysv', D.sysv); draw(); return scrollTo(0, 0); } if (D.pick) { PICK = PICK === D.pick ? '' : D.pick; return draw(); } if (D.part) return part(D.part); if (D.flw) return picker(); if (D.dia) { location.hash = 'item-' + D.dia; return; } if (D.sheetno) return VDOC.openSheetNo(D.sheetno); const f = {shared, off: offs, copy, ver, con}[b.dataset.mn]; if (f) f(); });
    addEventListener('resize', mapLines); if (document.fonts && document.fonts.ready) document.fonts.ready.then(mapLines);
    setInterval(() => { if (!document.hidden) again(); }, 30000); if (document.body.dataset.tab === 'monitor') draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
  return {draw, again, part, source, step, places, state: () => ({COPY}), setCopy: t => { COPY = t; again(); }};
})();
