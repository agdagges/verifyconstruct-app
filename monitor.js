// Monitor, the fifth tab (user, 12/30/26: "I wan't a way to track and monitor this"; "I want to monitor all data like this on the application"; on the drawn screens, "Proceed with this design
// implementation"; "Make a seperate section on the application just for this monitoring to keep everything organized"; "Put "App System" instead of app map"). Two pages behind one switch, kept as left:
//   Data         is the information right today? What needs a look comes first. Each row opens to what is right, what is not, what fixes it and who does it
//   App System   how the app works, in two views (user, 12/31/26: "It is kind of hard to follow this diagram with what component feeds each"; "What about seeing the relationship of components with
//                eachother in diagram format"; "the full picture of how components have a relationship with one another"; on the drawn screens, "Proceed with this design implementation. Make sure
//                all the steps iterated in this design are in chronological order"):
//                Full picture   six questions, each a short flow, numbered in the order the work happens, with what still waits; a tap on a component colors what feeds it (blue) and what uses
//                               it (green) in all six; a tap on a question opens its flow, step by step, with what passes between
//                Follow         one real item from its plan sheets to the phone, with its own stored values, and where it stops when something is missing
//                A component's page draws its relationships: what feeds it above, itself in the middle, what uses it below, each on its own line with the words of what passes
//                (tools/monitor/app_system.json flows, words, inside). Everything in a list stands in the order it runs.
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
  const SV = [['full', 'Full picture'], ['follow', 'Follow']], view = () => PREF.get('sysv', 'full') === 'follow' ? 'follow' : 'full';
  const sysHTML = m => { const v = view(); return `<div class="seg pg2 mnsv" role="group" aria-label="View">${SV.map(([k, w]) => `<button type="button" data-sysv="${k}" aria-pressed="${k === v}">${w}</button>`).join('')}</div>` + (v === 'follow' ? followHTML(m) : fullHTML(m)); };
  const hot = (m, i) => { const s = m.shared.find(x => x.p === i); return s ? (s.copy ? 'Copy' : s.no.length ? 'Partly shared' : '') : ''; };
  const OPENS = {design: ['Diagram Design', 'data-bm'], planwalk: ['Plan Walk progress', 'data-pw'], setup: ['Project setup', 'data-pj']};
  const nm = (m, i) => m.parts[i].short || m.parts[i].n, stp = (m, i) => m.steps.findIndex(x => x.id === m.parts[i].s), ORD = m => { if (ORD.m !== m) { ORD.m = m; ORD.l = m.steps.flatMap(x => x.parts); } return ORD.l; }, inOrder = (m, l) => { const o = ORD(m); return [...new Set(l)].sort((a, b) => o.indexOf(a) - o.indexOf(b)); };      // every list of parts in the order of the five steps
  const ai = p => /^AI/.test(p.by || '') ? `<em class="mnai">${esc(p.by)}</em>` : '';
  const feeds = (m, i) => inOrder(m, (m.parts[i].s === 'shared' ? m.parts[i].m : m.parts[i].r) || []), uses = (m, i) => inOrder(m, [...(m.parts[i].k || []), ...m.parts[i].u]);
  function part(id, bk) {      // one component: its relationships drawn, what happens inside in the order it runs, then its check and who does it
    const m = M(), p = m && m.parts[id]; if (!p) return; const src = p.s === 'shared', h = hot(m, id), o = OPENS[p.opens], W = m.words || {}, inn = feeds(m, id), out = uses(m, id), sn = m.steps[stp(m, id)].name;
    const rail = (l, c, say) => l.length ? `<div class="mnrel ${c}">${c === 'mno' ? '<p class="mnrh mnrb">Uses it</p>' : ''}${l.map(i => `<div class="mnrl"><button type="button" data-part="${esc(i)}"><b>${esc(nm(m, i))}</b><span>${esc(say(i))}</span></button></div>`).join('')}</div>` : '';
    show(p.n, say(p.d) + `<div class="mnrels">${inn.length ? '<p class="mnrh">Feeds it</p>' : ''}${rail(inn, 'mni', i => W[i + '>' + id] || '')}<div class="mnme"><b>${esc(p.n)}</b><span>${esc(sn)}</span>${ai(p)}</div>${rail(out, 'mno', i => W[id + '>' + i] || '')}</div>`
      + ((p.i || []).length ? lbl(src ? 'What it holds' : 'What happens inside') + `<div class="acts pgv mnin">${p.i.map((t, k) => `<div class="act"><div class="acth rdy"><span class="m"><span class="w">${src ? '' : `<i>${k + 1}</i>`}${esc(t)}</span></span></div></div>`).join('')}</div>` : '')
      + (p.c || p.by || p.tab ? lbl('') + box((p.tab ? flat('Where', p.tab) : '') + (p.c ? flat('Check', '', p.c) : '') + (p.by ? flat('Done by', p.by) : '')) : '') + (src || o ? lbl('') + acts((src ? line(`data-src="${esc(id)}"`, 'See on Data', h ? '' : 'Shared', h) : '') + (o ? line(`data-open="${p.opens}"`, o[0], '') : '')) : ''), bk,
      d => { if (d.part) part(d.part, back(part, id, bk)); else if (d.src) source(d.src, back(part, id, bk)); else if (d.open) VDOC.openPage(d.open, back(part, id, bk)); });
  }

  // ---- Full picture ----
  let PICK = null;      // the component that is lit: {i, f: the flow it was tapped in}
  const LK = m => { if (LK.m !== m) { LK.m = m; LK.l = Object.keys(m.words || {}).map(k => k.split('>')).filter(([a, b]) => m.parts[a] && m.parts[b] && stp(m, a) < stp(m, b)); } return LK.l; };      // the links that run on to a later step
  const ends = (m, i) => { const got = new Set(), go = x => LK(m).forEach(([a, b]) => { if (a === x && !got.has(b)) { got.add(b); go(b); } }); go(i); return inOrder(m, [...got].filter(x => m.parts[x].s === 'app')); };      // the features a component finally reaches
  function status(st) {      // [what the flow says, whether something waits]: counted from data that has its home elsewhere, nothing of its own
    const m = M(), g = PROJ && PROJ.progress, L = PROJ && PROJ.lines, k = g && g.steps ? g.steps.indexOf('Requirements ready') : -1;
    if (st === 'lines') return L && L.of ? (L.n < L.of ? [`${L.of - L.n} of ${L.of} lines to station`, 1] : [`All ${L.of} lines stationed`, 0]) : null;
    if (st === 'checks' && k >= 0) { const l = g.types.filter(t => t.listed && t.n[k] !== null), of = l.reduce((n, t) => n + t.total, 0), w = l.reduce((n, t) => n + t.total - t.n[k], 0); return w ? [`${w} of ${of} items have no checks yet`, 1] : ['Every item has its checks', 0]; }
    if (st === 'places') { const o = places(); return o ? (o.n ? [`${o.n} of ${o.of} items to locate`, 1] : [`All ${o.of} items located`, 0]) : null; }
    if (st === 'values') { const r = m.shared.find(s => s.p === 'records'); return r ? [`${r.yes.length} of ${r.yes.length + r.no.length} item types stored`, r.no.length ? 1 : 0] : null; }
    if (st === 'rfis') { const n = VDOC.revs().length, w = VDOC.rdWait(); if (w) return [w, 1]; return [n ? `${plural(n, 'document')} imported` : 'None imported yet', 0]; }
    if (st === 'saved') return VF.on() ? ['Saved on every device', 0] : ['On this phone only', 1];
    return null;
  }
  const stat = st => { const s = status(st); return s ? `<span class="mnst2${s[1] ? ' mnw' : ''}">${esc(s[0])}</span>` : ''; };
  const say3 = (l, f) => l.slice(0, 3).map(f).join('') + (l.length > 3 ? `<p>and ${l.length - 3} more</p>` : '');
  function lit(m, i) {      // under the flow he tapped in: what it gets, what it gives, where it ends up
    const W = m.words || {}, inn = feeds(m, i), out = uses(m, i), e = ends(m, i);
    return `<div class="mnbox"><b>${esc(m.parts[i].n)}</b>${inn.length ? `<p class="mnbh mni">Gets</p>${say3(inn, x => `<p>${esc(W[x + '>' + i])} <span>from ${esc(nm(m, x))}</span></p>`)}` : ''}${out.length ? `<p class="mnbh mno">Gives</p>${say3(out, x => `<p>${esc(W[i + '>' + x])} <span>to ${esc(nm(m, x))}</span></p>`)}` : ''}${e.length ? `<p class="mnbh">Ends up in</p><p>${esc(e.slice(0, 5).map(x => m.parts[x].n).join(', '))}${e.length > 5 ? ` and ${e.length - 5} more` : ''}</p>` : ''}<button type="button" class="mnall" data-part="${esc(i)}">See every connection${GO}</button></div>`;
  }
  const rest = m => { const f = new Set(m.flows.flatMap(x => x.p)); return ORD(m).filter(i => !f.has(i)); };
  function fullHTML(m) {
    const c = PICK && m.parts[PICK.i] ? PICK.i : '', I = new Set(c ? feeds(m, c) : []), O = new Set(c ? uses(m, c) : []), cl = i => !c ? '' : i === c ? 'me' : O.has(i) ? 'out' : I.has(i) ? 'in' : 'off';
    return `<p class="mnkey2">${c ? '<span><i class="mni"></i>Feeds it</span><span><i class="mnn"></i>Selected</span><span><i class="mno"></i>Uses it</span>' : 'Tap a component to see its relationships.'}</p>`
      + m.flows.map((f, k) => `<div class="mnfl"><button type="button" class="mnq" data-flow="${k}"><b>${k + 1} · ${esc(f.q)}</b>${stat(f.st)}${GO}</button><div class="mnch">${f.p.map((i, n) => `${n ? '<span class="mnto" aria-hidden="true">→</span>' : ''}<button type="button" data-pick="${esc(i)}" data-in="${k}" aria-pressed="${i === c}" class="${cl(i)}">${esc(nm(m, i))}${ai(m.parts[i])}</button>`).join('')}</div>${c && PICK.f === k ? lit(m, c) : ''}</div>`).join('')
      + acts(line('data-rest="1"', 'Supporting components', String(rest(m).length)));
  }
  function flow(k, bk) {      // one question, step by step, with what passes between
    const m = M(), f = m && m.flows[k]; if (!f) return; const W = m.words || {}, at = {lines: 'lines', checks: 'requirements', places: 'locations', values: 'records', rfis: 'rfi_data', saved: 'field_records'}[f.st];
    show(f.q, `<div class="mnway">${f.p.map((i, n) => `${n ? `<p class="mnps">${esc(W[f.p[n - 1] + '>' + i] || '')}</p>` : ''}<button type="button" data-part="${esc(i)}"><span class="mnno">${n + 1}</span><span class="mnwt"><span class="mnws">${esc(m.parts[i].s === 'app' ? 'What you see' : m.steps[stp(m, i)].name)}</span><b>${esc(nm(m, i))}</b>${ai(m.parts[i])}${i === at ? stat(f.st) : ''}</span>${GO}</button>`).join('')}</div>`, bk, d => { if (d.part) part(d.part, back(flow, k, bk)); });
  }
  function others(bk) {      // the components that stand in no question, under their step, in the order of the steps
    const m = M(), l = rest(m); show('Supporting components', m.steps.map(s => { const x = s.parts.filter(i => l.includes(i)); return x.length ? lbl(s.name) + acts(x.map(i => line(`data-part="${esc(i)}"`, m.parts[i].n, '', '', m.parts[i].d)).join('')) : ''; }).join(''), bk, d => { if (d.part) part(d.part, back(others, bk)); });
  }

  // ---- Follow ----
  const every = () => { const g = PROJ && PROJ.progress; if (!g) return []; if (every.g !== g) { every.g = g; every.l = g.types.flatMap(t => (t.items || []).filter(x => x.l).map(x => ({t: t.type, x}))); } return every.l; };
  const walks = k => { const p = PROJ && PROJ.planwalk; for (const s of (p && p.stretches) || []) { if ((s.on || []).includes(k)) return {on: 1, name: s.name}; if (s.off && s.off[k]) return {on: 0, name: s.name, why: s.off[k]}; } return null; };
  function followed() { const l = every(), k = PREF.get('flw', ''); return l.find(e => e.x.l === k) || l.find(e => e.x.s[5] === 1 && e.t === 'MVP' && (walks(e.x.l) || {}).on) || l.find(e => e.x.s[5] === 1) || l[0] || null; }      // his last one, else a built one that is on Plan Walk
  function followHTML(m) {
    const e = followed(); if (!e) return '<p class="hint">Opens with the project\'s data.</p>'; const x = e.x, W = m.words || {}, g = PROJ.progress, n = i => m.parts[i].n, rows = k => (x.d || []).filter(r => r[0] === k), how = s => (/ · (looked at|read by the reader)$/.exec(s) || [])[1] || '', bare = s => s.replace(/ · (looked at|read by the reader)$/, '');
    const all = [...rows(2), ...rows(3)], seen = all.filter(r => how(r[3]) === 'looked at').length, read = all.filter(r => how(r[3]) === 'read by the reader').length;
    const sh = [...new Set([...(x.sh || []), ...all.flatMap(r => bare(r[3]).match(/\b[A-Z]{1,3}\d{0,2}-\d+[A-Za-z]?\b/g) || [])])], ar = t => `<p class="mnar" aria-hidden="true">↓</p>${t ? `<p class="mnpass">${esc(t)}</p>` : ''}`, val = r => flat(r[1], r[2], bare(r[3])), stop = (w, t) => `<div class="act mnstop"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">Stops here</span><span class="r">${esc(w)}</span></span><span class="f">${esc(t)}</span></span></div></div>`, head = (k, i, sub) => line(`data-part="${i}"`, `${k} · ${nm(m, i)}`, '', '', sub);
    const loc = x.s[2] === 1, vals = rows(3), pw = walks(x.l), built = x.s[5] === 1, why = k => x.r[k] || '';
    const val0 = vals.length ? vals.map(val).join('') + (x.s[3] === 0 && why(3) ? stop('', why(3)) : '') : stop('', x.s[3] === 0 && why(3) ? why(3) : 'No values stored yet. AI reads them from the sheets when the diagram is built.');
    return `<div class="acts mnpk">${line('data-flw="1"', x.t, 'Change', '', [x.sta, e.t].filter(Boolean).join(' · '))}</div>`
      + lbl('1 · Its plan sheets') + (sh.length ? `<div class="mnc mnsh">${sh.map(c => `<button type="button" data-sheetno="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : box(stop('', 'No sheet is named for this item yet.')))
      + ar(W['plans>value_engine']) + acts(head(2, 'value_engine', [read ? `${plural(read, 'value')} read by the reader` : '', seen ? `${plural(seen, 'value')} looked at on the sheet` : ''].filter(Boolean).join(' · ') || 'Found on the plans'))
      + ar(W['value_engine>locations']) + `<div class="acts pgv">${head(3, 'locations', loc ? 'Stored once, for the diagram and Plan Walk' : '')}${rows(2).map(val).join('')}${loc ? '' : stop('', why(2) || 'Not located on the plans yet')}</div>`
      + ar(W['value_engine>records']) + `<div class="acts pgv">${head(4, 'records', vals.length ? 'Stored once, each with its sheet' : '')}${val0}</div>`
      + ar(W['locations>diagram_engine']) + `<div class="acts pgv">${head(5, 'diagram_engine', '')}${built ? ((x.k || []).length ? line(`data-dia="${esc(x.k[0])}"`, 'Diagram', 'Built') : flat('Diagram', 'Built')) : stop('Not built', why(5) || why(4) || 'Waits for its turn')}</div>`
      + ar(W['locations>planwalk_layout']) + `<div class="acts pgv">${head(6, 'planwalk_layout', '')}${pw && pw.on ? flat('Plan Walk', 'In its place', pw.name) : pw ? stop('Not drawn', `${pw.name} · missing: ${pw.why}`) : flat('Plan Walk', loc ? 'As a row' : 'Not placed', loc ? 'Its stretch is not laid out yet' : 'It needs a location first')}</div>`;
  }
  function picker(bk) {      // every listed item, found by its name, station or type
    const l = every(), hit = q => { const w = q.toLowerCase().split(/\s+/).filter(Boolean), t = l.filter(e => { const s = `${e.x.t} ${e.x.sta} ${e.t} ${e.t === 'MVP' ? 'mvp no. ' + e.x.t.replace(/\D/g, '') : ''}`.toLowerCase(); return w.every(k => s.includes(k)); }); return (t.length ? acts(t.slice(0, 40).map(e => line(`data-it="${esc(e.x.l)}"`, e.x.t, '', '', e.x.sta)).join('')) : say('Nothing by that name.')) + (t.length > 40 ? say(`${t.length - 40} more. Type more to find one.`) : ''); };
    show('Follow an item', '<label class="sr" for="mnq">Search an item</label><input class="txt pgq" id="mnq" type="search" placeholder="Search an item" autocomplete="off" autocapitalize="off"><div id="mnhit" class="mnhit">' + hit('') + '</div>', bk, d => { if (d.it) { PREF.set('flw', d.it); VF.closePage && VF.closePage(); draw(); scrollTo(0, 0); } });
    $('pbody').oninput = e => { if (e.target.id === 'mnq') $('mnhit').innerHTML = hit(e.target.value.trim()); };
  }

  function draw() {
    const m = M(), v = PREF.get('mon', 'data') === 'sys' ? 'sys' : 'data'; for (const b of $('mnsw').children) b.setAttribute('aria-pressed', String(b.dataset.mnv === v));
    const h = !m ? '<p class="hint">Opens with the project\'s data.</p>' : v === 'sys' ? sysHTML(m) : dataHTML(m); if ($('mnlist').dataset.h !== h) { $('mnlist').innerHTML = h; $('mnlist').dataset.h = h; }      // drawn again only when something changed
    if (m) askCopy();
  }
  const again = () => { if (document.body.dataset.tab === 'monitor' && $('page').hidden) draw(); };
  function init() {
    $('mnsw').addEventListener('click', e => { const b = e.target.closest('[data-mnv]'); if (!b) return; PREF.set('mon', b.dataset.mnv); draw(); scrollTo(0, 0); });
    $('mnlist').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset; if (D.sysv) { PREF.set('sysv', D.sysv); draw(); return scrollTo(0, 0); } if (D.pick) { PICK = PICK && PICK.i === D.pick && PICK.f === +D.in ? null : {i: D.pick, f: +D.in}; return draw(); } if (D.flow) return flow(+D.flow); if (D.rest) return others(); if (D.part) return part(D.part); if (D.flw) return picker(); if (D.dia) { location.hash = 'item-' + D.dia; return; } if (D.sheetno) return VDOC.openSheetNo(D.sheetno); const f = {shared, off: offs, copy, ver, con}[b.dataset.mn]; if (f) f(); });
    setInterval(() => { if (!document.hidden) again(); }, 30000); if (document.body.dataset.tab === 'monitor') draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
  return {draw, again, part, source, flow, places, state: () => ({COPY}), setCopy: t => { COPY = t; again(); }};
})();
