// Monitor, the fifth tab (user, 12/30/26: "I wan't a way to track and monitor this"; "I want to monitor all data like this on the application"; on the drawn screens, "Proceed with this design
// implementation"; "Make a seperate section on the application just for this monitoring to keep everything organized"; "Put "App System" instead of app map"). Two pages behind one switch, kept as left:
//   Data         is the information right today? What needs a look comes first. Each row opens to what is right, what is not, what fixes it and who does it
//   App System   how the app works: the five steps the information flows through, each opened to its parts; a part says what it reads, what uses it, its check and who does it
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
  const sysHTML = m => m.steps.map((s, k) => (k ? '<p class="mnar" aria-hidden="true">↓</p>' : '') + acts(line(`data-step="${esc(s.id)}"`, `${k + 1} · ${s.name}`, plural(s.parts.length, 'part'), '', s.does))).join('');
  const hot = (m, i) => { const s = m.shared.find(x => x.p === i); return s ? (s.copy ? 'Copy' : s.no.length ? 'Partly shared' : '') : ''; };
  function step(id, bk) { const m = M(), k = m.steps.findIndex(s => s.id === id), s = m.steps[k]; if (!s) return; show(`${k + 1} · ${s.name}`, say(s.does) + acts(s.parts.map(i => line(`data-part="${esc(i)}"`, m.parts[i].n, m.parts[i].tab || m.parts[i].by || '', hot(m, i), m.parts[i].d)).join('')), bk, d => { if (d.part) part(d.part, back(step, id, bk)); }); }
  const OPENS = {design: ['Diagram Design', 'data-bm'], planwalk: ['Plan Walk progress', 'data-pw'], setup: ['Project setup', 'data-pj']};
  function part(id, bk) {      // one part, the same lines for all: Reads (Made by for stored data), Feeds (a reader), Used by, Check, Done by
    const m = M(), p = m && m.parts[id]; if (!p) return; const ln = l => l.map(i => line(`data-part="${esc(i)}"`, m.parts[i].n, m.steps.find(s => s.id === m.parts[i].s).name)).join(''), src = m.parts[id].s === 'shared';
    const o = OPENS[p.opens], h = hot(m, id), from = src ? p.m : p.r;
    show(p.n, say(p.d) + (from.length ? lbl(src ? 'Made by' : 'Reads') + acts(ln(from)) : '') + ((p.k || []).length ? lbl('Feeds') + acts(ln(p.k)) : '') + (p.u.length ? lbl('Used by') + acts(ln(p.u)) : '') + (p.c || p.by ? lbl('') + box((p.c ? flat('Check', '', p.c) : '') + (p.by ? flat('Done by', p.by) : '')) : '') + (o || src ? lbl('') + acts((src ? line(`data-src="${esc(id)}"`, 'See on Data', h ? '' : 'Shared', h) : '') + (o ? line(`data-open="${p.opens}"`, o[0], '') : '')) : ''), bk,
      d => { if (d.part) part(d.part, back(part, id, bk)); else if (d.src) source(d.src, back(part, id, bk)); else if (d.open) VDOC.openPage(d.open, back(part, id, bk)); });
  }

  function draw() {
    const m = M(), v = PREF.get('mon', 'data') === 'sys' ? 'sys' : 'data'; for (const b of $('mnsw').children) b.setAttribute('aria-pressed', String(b.dataset.mnv === v));
    const h = !m ? '<p class="hint">Opens with the project\'s data.</p>' : v === 'sys' ? sysHTML(m) : dataHTML(m); if ($('mnlist').dataset.h !== h) { $('mnlist').innerHTML = h; $('mnlist').dataset.h = h; }      // drawn again only when something changed
    if (m) askCopy();
  }
  const again = () => { if (document.body.dataset.tab === 'monitor' && $('page').hidden) draw(); };
  function init() {
    $('mnsw').addEventListener('click', e => { const b = e.target.closest('[data-mnv]'); if (!b) return; PREF.set('mon', b.dataset.mnv); draw(); scrollTo(0, 0); });
    $('mnlist').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.step) return step(b.dataset.step); const f = {shared, off: offs, copy, ver, con}[b.dataset.mn]; if (f) f(); });
    setInterval(() => { if (!document.hidden) again(); }, 30000); if (document.body.dataset.tab === 'monitor') draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
  return {draw, again, part, source, step, places, state: () => ({COPY}), setCopy: t => { COPY = t; again(); }};
})();
