// How far each step of the app is: Documents, Progress, Each step (user, 1/1/27, on the drawn design of Monitor: "Proceed with this full design implementation"; before it, "I wan't to limit all duplication").
// A count has one home, this page. Monitor (app/monitor.js) says how a step works, where its data goes and what it needs, and links here only while the step waits; each step here links back.
//   Each step    every step that has a count or waits on something, by feature
//   one step     how far it is, why it waits, what clears it with the builder's own Start, what it waits on and holds up, what moved, what its program counted, every job by item type
//   Spot check   saved stations beside the sheet they were read from (Stations on every sheet)
// The words come with the step (projects/<id>/monitor.json); what only the phone knows (the imports, what runs now) is counted here when the page is drawn.
// A number that is not known is not shown (user, 12/26/26: "I don't want false information on the application like this").
const VSTP = (() => {
  const GO = '<span class="ago" aria-hidden="true">›</span>', DAYMS = 864e5;
  const M = () => (typeof PROJ !== 'undefined' && PROJ && PROJ.monitor && PROJ.monitor.links ? PROJ.monitor : null), num = n => n.toLocaleString('en-US'), signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
  const line = (attr, w, r, wait, sub, bar, tag) => `<div class="act"><button type="button" class="acth" ${attr}><span class="m"><span class="dl"><span class="w">${esc(w)}${tag || ''}</span><span class="r">${esc(r || '')}${r && wait ? ' · ' : ''}${wait ? `<b>${esc(wait)}</b>` : ''}</span></span>${sub ? `<span class="f">${esc(sub)}</span>` : ''}${bar || ''}</span>${GO}</button></div>`;
  const flat = (w, r, sub, hot, bar) => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">${esc(w)}</span><span class="r">${hot ? `<b>${esc(r)}</b>` : esc(r || '')}</span></span>${sub ? `<span class="f">${esc(sub)}</span>` : ''}${bar || ''}</span></div></div>`;
  const lbl = t => `<p class="plbl">${esc(t)}</p>`, box = h => `<div class="acts pgv">${h}</div>`, acts = h => `<div class="acts">${h}</div>`, say = t => `<p class="mnnt">${esc(t)}</p>`;
  const when = t => new Date(t).toLocaleString('en-US', {month: '2-digit', day: '2-digit', year: '2-digit', hour: 'numeric', minute: '2-digit'}).replace(',', ''), usDay = s => { const m = /^(\d\d)\/(\d\d)\/(\d\d)$/.exec(s || ''); return m ? new Date(2000 + +m[3], +m[1] - 1, +m[2]).getTime() : 0; };

  // ---- what is counted ----
  function atStep(name, w) {      // the items of the listed types that have not reached one step of Progress, by item type: the count of that step on Documents, Diagrams, and nothing of its own
    const g = PROJ && PROJ.progress, k = g && g.steps ? g.steps.indexOf(name) : -1; if (k < 0) return null; const l = g.types.filter(t => t.listed && t.n[k] !== null), of = l.reduce((n, t) => n + t.total, 0), done = l.reduce((n, t) => n + t.n[k], 0);
    return of ? {done, of, k, w, by: l.map(t => ({t: t.type, of: t.total, n: t.total - t.n[k]})).filter(t => t.n).sort((a, b) => b.n - a.n)} : null;
  }
  function meas(st) {      // how far one shared source is: {done, of, w: the word, short: what is left, in two or three words, by: the item types that wait}
    const m = M(), L = PROJ && PROJ.lines, g = PROJ && PROJ.progress; let q = null;
    if (st === 'checks') { q = atStep('Requirements ready', 'items have their checks'); if (q) q.short = `${q.of - q.done} with no checks`; }
    if (st === 'places') { q = atStep('Located', 'items located'); if (q) q.short = `${q.of - q.done} to locate`; }
    if (st === 'values') { const r = m.records; if (r) q = {done: r.yes.length, of: r.yes.length + r.no.length, k: g ? g.steps.indexOf('Values read') : -1, w: 'item types stored', short: `${plural(r.no.length, 'item type')} left`, by: r.no.map(t => ({t, n: 0, of: ((g ? g.types : []).find(x => x.type === t) || {}).total || 0})).sort((a, b) => b.of - a.of)}; }
    if (st === 'recipes') { q = atStep('Recipe covers it', 'items have a recipe'); if (q) q.short = `${q.of - q.done} with no recipe`; }
    if (st === 'items') q = atStep('Listed', 'items listed'); if (st === 'built') q = atStep('Built', 'items have their diagram');
    if (st === 'sizes') { const s = PROJ && PROJ.sizes && PROJ.sizes.items, l = s && Object.values(s); if (l && l.length) { const n = l.filter(x => x.state === 'none').length; q = {done: l.length - n, of: l.length, k: -1, w: 'items have a size', short: `${n} not read`, by: []}; } }
    if (st === 'drawn') { const d = PROJ && PROJ.planwalk && PROJ.planwalk.drawn; if (d && d.located) q = {done: d.drawn, of: d.located, k: -1, w: 'located items drawn', short: `${d.located - d.drawn} not drawn`, by: []}; }
    if (st === 'lines' && L && L.of) q = {done: L.n, of: L.of, k: -1, w: 'lines stationed', short: `${L.of - L.n} to station`, by: []};
    return q;
  }
  const barOf = q => `<span class="pgb" aria-hidden="true"><i style="width:${Math.floor(q.done / q.of * 100)}%"></i></span>`;

  // ---- one step ----
  const ALL = m => m.features.flatMap(f => f.steps.map((s, i) => ({f, s, n: i + 1}))), at = (m, k) => ALL(m).find(x => x.s.k === k);
  const came = () => VDOC.suImports().some(x => x.g !== 'rfi'), held = () => VDOC.suHeld(), fresh = () => VDOC.suNew();
  function fnow(f, s, n) {      // how one step stands: {s: its word (ST), w: what is said, q: its count, r: the count in words}. Counted where it has its home: meas, the trial run, the lists of Project setup, Plan Walk's own steps
    const q = meas(s.st === 'live' ? 'lines' : s.st), P = PROJ && PROJ.planwalk, su = f.id === 'setup' ? VDOC.suStatus()[0] : '', at = /^Step (\d+)/.exec(su);
    if (at && +at[1] === n) return {s: 'run', w: 'The program is here now'};
    if (s.st === 'files' && fresh().length) return {s: 'you', w: `${plural(fresh().length, 'page')} not in your plan set`};
    if (s.st === 'govern' && held().length) return {s: 'you', w: `${plural(held().length, 'sheet')} not applied`};
    if (s.st === 'callouts') { const n = wrongs(), c = s.ct; return n ? {s: 'wait', w: `${plural(n, 'row')} marked wrong on the spot check`} : c[0] < c[1] ? {s: 'wait', w: `${num(c[1] - c[0])} not settled`, q: {done: c[0], of: c[1]}, r: `${num(c[0])} of ${num(c[1])} callouts saved`} : {s: 'ok', w: s.l, q: {done: c[0], of: c[1]}}; }      // from every sheet that locates items
    if (s.st === 'changed') { const a = VDOC.affAll().n; return a ? {s: 'wait', w: `${plural(a, 'diagram')} to make again`} : came() ? {s: 'ok', w: s.l} : {s: 'no', w: s.no}; }
    if (s.st === 'hand') return !came() ? {s: 'no', w: s.no} : su === 'Up to date' ? {s: 'ok', w: s.l} : {s: 'wait', w: su};
    if (s.st === 'walk') { const w = P && (P.steps || []).find(y => y[1] === 'now'); return w ? {s: 'you', w: w[0]} : {s: 'ok', w: s.l}; }
    if (!q) return s.tr ? {s: s.tr[0] === s.tr[1] ? 'ok' : 'wait', w: s.tr[0] === s.tr[1] ? s.l : `${num(s.tr[1] - s.tr[0])} differ`, q: {done: s.tr[0], of: s.tr[1]}} : {s: 'ok', w: s.l};
    const left = q.done < q.of; return {s: left ? 'wait' : 'ok', w: s.z ? `${plural(s.z, 'item')} stop${s.z === 1 ? 's' : ''} here` : left ? q.short : s.l, q, r: s.st === 'values' ? `${q.done} of ${q.of} item types` : ''};
  }
  function moved(v) {      // what moved since the day it is compared with; a count that went down says which item types and why, so it does not look like lost work
    if (!v) return ''; const by = (v.by || []).slice(0, 4).map(([t, n]) => `${t} ${signed(n)}`).join(', ') + ((v.by || []).length > 4 ? ` and ${v.by.length - 4} more` : ''), was = v.was && v.was !== v.is ? `Counted for ${v.was} items then, ${v.is} now.` : '';
    return flat(`Since ${v.since}`, v.n ? signed(v.n) : 'No change', [v.t || '', by, was].filter(Boolean).join(' · ').replace(/\. · /g, '. '), v.n < 0);
  }
  const jobBox = st => { const q = meas(st), b = q && q.k >= 0 && q.done < q.of ? VDOC.bestJob(q.k) : null; return b ? `<div class="acts mnjb" data-ty="${esc(b.type)}">${b.row}</div>` : ''; };      // the job that moves the most items at this step, with the builder's own Start
  const wrongs = () => (spotL() || []).reduce((n, g) => n + g.r.filter(x => x.v === 'w').length, 0), PRC = x => { const u = x.f.id === 'setup' && PROJ && PROJ.setup; return (u && u.proc && u.proc[x.s.k.split('.')[1]]) || null; };      // what the program of a step counted (projects/<id>/setup.json)
  const holds = (m, st) => {      // what a count of Plan Walk holds beside the items that get a diagram, so two true counts do not look like a difference
    const c = m.counted, x = c && c.names.map(w => w.toLowerCase()).join(', '); if (!c || !c.other) return '';
    return st === 'sizes' ? flat('What it counts', num(c.place + c.other), `${num(c.place)} of the ${num(c.list)} items that get a diagram, and ${c.other} that get none: ${x}.${c.no ? ` ${c.no} more have no station on the plans yet.` : ''}`) : st === 'drawn' ? flat('What it counts', num(c.loc + c.oloc), `${num(c.loc)} located items that get a diagram, and ${c.oloc} that get none: ${x}.`) : ''; };
  const now = x => fnow(x.f, x.s, x.n), waiting = x => !!x.s.st && ['wait', 'you', 'run'].includes(now(x).s);
  const said = (x, w) => w.r ? w.r.replace(/ (callouts saved|item types|located)$/, '') : w.q ? `${num(w.q.done)} of ${num(w.q.of)}` : w.s === 'ok' ? 'Done' : w.s === 'no' ? 'Not run' : '', two = (w, r) => flat(w, r);
  function counts(x, w) {      // what a step counts, each with its bar: its own, and the sizes beside the values
    const q = w.q, l = q ? [flat('Now', `${num(q.done)} of ${num(q.of)}`, q.w || (q.done < q.of && w.r ? w.r.replace(/^.* of \S+ /, '') : x.s.l), 0, barOf(q))] : []; for (const y of x.s.more || []) { const z = meas(y.st); if (z) l.push(flat(y.name, `${num(z.done)} of ${num(z.of)}`, z.done < z.of ? '' : y.l, 0, barOf(z))); } return l.join('');
  }
  function ties(m, x) {      // the steps before it that wait, and when it waits itself the steps after it: [waits on, holds up]
    const k = x.s.k, one = l => l.map(i => at(m, i)).filter(Boolean), before = one(m.links.filter(l => l[1] === k).map(l => l[0])).filter(waiting), after = waiting(x) ? one(m.links.filter(l => l[0] === k).map(l => l[1])) : []; return [before, after];
  }
  function step(k, bk) {
    const m = M(), x = m && at(m, k); if (!x) return; const s = x.s, w = now(x), me = back(step, k, bk), h = s.st === 'govern' ? held() : s.st === 'files' ? fresh() : [], imp = id => (m.improve || []).find(y => y.part === id), q = meas(s.st), y = s.imp && q && q.done < q.of ? imp(s.imp) : null, job = x.f.id === 'builder' && s.z ? jobBox(s.st) : '', c = PRC(x), [A, B] = ties(m, x), hot = w.s === 'wait' || w.s === 'you';
    const why = h.length ? acts(h.slice(0, 5).map(z => line(`data-hl="${esc(z.id)}"`, z.x.code || (z.x.no || z.no ? 'Sheet ' + (z.x.no || z.no) : 'Page ' + z.x.page), '', '', z.x.why)).join('')) : (hot || s.wl) && s.w ? box(s.w.map(z => two(z[0], num(z[1]))).join('') + (s.wf ? flat(s.wf, '') : '')) : hot ? box(flat(w.w, '', y ? y.why : '')) : w.s === 'no' ? box(flat(s.no, '')) : '';
    const more = (s.more || []).map(z => { const t = meas(z.st), i = z.imp && imp(z.imp); return t && t.done < t.of ? lbl(`${z.name}: why it waits`) + box((z.w || []).map(v => two(v[0], num(v[1]))).join('') + (i ? flat('What clears it', '', i.fix) : '')) : ''; }).join('');
    const clr = w.s === 'no' ? box(flat('Import one real document', '', 'You')) : w.s === 'ok' ? '' : job + ((y && !job) || s.clr ? (job ? lbl('') : '') + box((y && !job ? flat(y.fix, '', 'Builder') : '') + (s.clr || []).map(z => flat(z[0], '', z[1])).join('')) : '');
    const L = s.st === 'callouts' ? spotL() : null, N = L ? [L.reduce((a, g) => a + g.r.filter(z => z.v).length, 0), L.reduce((a, g) => a + g.r.length, 0), wrongs()] : null, hd = s.st === 'drawn' ? holds(m, s.st) : '', tie = (t, l) => l.length ? lbl(t) + acts(l.map(z => line(`data-sp="${esc(z.s.k)}"`, z.s.n, '', waiting(z) ? now(z).w : '')).join('')) : '', by = job || x.f.id === 'builder' ? (q && q.by || []).filter(z => z.n || z.of) : [];
    show(s.n, (counts(x, w) ? box(counts(x, w)) : hot ? '' : say(w.w)) + (why ? lbl(s.wl && w.s === 'ok' ? s.wl : w.s === 'no' ? 'Not run yet' : 'Why it waits') + why : '') + (clr ? lbl('What clears it') + clr : '') + more + tie('It waits on', A) + tie('It holds up', B)
      + (by.length && q.k >= 0 ? lbl('Every job, by item type') + by.map(t => `<p class="mnnt spty">${esc(t.n ? `${t.t} · ${num(t.n)} of ${num(t.of)}` : `${t.t} · ${plural(t.of, 'item')}`)}</p><div class="acts mnjb" data-ty="${esc(t.t)}">${VDOC.jobRows(t.t, q.k)}${line(`data-off="${esc(t.t)}"`, 'See the items', '')}</div>`).join('') : '')
      + (s.un ? lbl('') + acts(line('data-open="noitem"', 'Begin or End with no item', '', num(s.un[0][1]), s.un[0][0])) : '') + (s.mv || s.x || hd ? lbl(hd ? 'In the count' : 'What moved') + box(hd.replace('What it counts', 'Located items') + moved(s.mv) + (s.x ? s.x[1].map(z => flat(z[0], num(z[1]), s.x[0])).join('') : '')) : '')
      + (c && c.n ? lbl('What the program counted') + box(c.n.map(z => two(z[0], z[1])).join('')) : '') + (c && c.sum ? lbl('Counts add up') + box([['Stations found', 0], ['In the saved rows', 1], ['In callouts not settled', 2], ['Not a callout', 3]].map(([t, i]) => two(t, c.sum[i])).join('')) : '') + (s.tr ? lbl('Last trial run') + acts(line('data-ftr="1"', `${num(s.tr[0])} of ${num(s.tr[1])} ${s.tr[2]}`, x.f.at)) : '')
      + (N ? lbl('') + acts(line('data-spot="1"', 'Spot check', N[2] ? '' : `${N[0]} of ${N[1]}`, N[2] ? `${N[2]} wrong` : '', 'Compare saved rows with their sheets') + line('data-open="stations"', 'See the stations', '')) : '') + lbl('') + acts(line('data-mon="1"', 'See its operation in Monitor', '')), bk || home,
      (d, b) => { const ty = b.closest('[data-ty]'); if (d.hl) return VDOC.plPage(d.hl, me); if (d.sp) return step(d.sp, me); if (d.off) return VDOC.openStep(d.off, q.k, me); if (d.open) return VDOC.openPage(d.open, me); if (d.ftr) return VDOC.openTrial(me); if (d.spot) return spot(me); if (d.mon) return VMON.open(k); if (ty) VDOC.jobTap(ty.dataset.ty, b, me); });
  }

  // ---- Each step: the list ----
  const left = () => { const m = M(); return m ? ALL(m).filter(waiting).length : 0; }, row = () => { const n = left(); return M() ? line('data-stp="1"', 'Each step', n ? '' : 'Nothing waiting', n ? `${n} waiting` : '') : ''; };      // the row on Documents, Progress
  function list(bk) {
    const m = M(); if (!m) return; const q = bk || home;
    show('Each step', m.features.map(f => [f, f.steps.map((s, i) => ({f, s, n: i + 1})).filter(x => x.s.st)]).filter(x => x[1].length).map(([f, l]) => lbl(f.name) + acts(l.map(x => { const w = now(x), hot = waiting(x), r = said(x, w); return line(`data-sp="${esc(x.s.k)}"`, x.s.n, hot ? r === 'Done' ? '' : r : r, hot && !r ? 'Waiting' : '', hot ? w.w : '', w.q ? barOf(w.q) : ''); }).join(''))).join(''), q, d => { if (d.sp) step(d.sp, back(list, bk)); });
  }

  // ---- a page over the tab ----
  const back = (f, ...a) => () => setTimeout(() => f(...a), 0), home = () => { const t = document.body.dataset.tab; if (t === 'docs') VDOC.draw(); if (t === 'monitor') VMON.draw(); };
  function show(title, h, bk, tap) { VF.page(title, h, bk); $('pbody').oninput = null; $('pbody').onclick = e => { const b = e.target.closest('button'); if (b && tap) tap(b.dataset, b); }; }

  // The spot check: 30 rows of each sheet group, picked by tools/stations/printed.py (spots), each beside the place on its sheet it was read from. Right or Wrong goes into the shared record
  // (app/field.js, spotPut). The program never grades itself: a wrong one is said on its step until the program is put right and the row reads differently, which gives it another key.
  function spotL() {
    const d = VDOC.sta.data(); if (!d || !d.p) return null; const o = VF.on() && VF.ready() ? VF.spots() : {};
    return Object.entries(d.p).map(([g, l]) => ({g, r: l.map(([c, i]) => { const r = d.s[c][1][i], k = VDOC.sta.key(c, r); return {c, r, k, v: (o[k] || {}).v || ''}; })}));
  }
  function spot(bk) {
    const L = spotL(), n = L.reduce((q, g) => q + g.r.filter(x => x.v).length, 0), of = L.reduce((q, g) => q + g.r.length, 0);
    show('Spot check', say('Compare a saved row with what its sheet prints. The rows most likely to be wrong come first.') + box(flat('Checked', `${n} of ${of}`, '', 0, barOf({done: n, of}))) + lbl('By sheet group') + acts(L.map((g, i) => { const v = g.r.filter(x => x.v).length, w = g.r.filter(x => x.v === 'w').length; return line(`data-sg="${i}"`, g.g, w ? '' : v === g.r.length ? 'Done' : `${v} of ${g.r.length}`, w ? `${w} wrong` : ''); }).join('')), bk,
      d => { if (d.sg) spotG(+d.sg, back(spot, bk)); });
  }
  function spotG(i, bk) {      // one group: the next row that has no answer, else all of them with their answers
    const g = spotL()[i], k = g.r.findIndex(x => !x.v); if (k >= 0) return spotOne(i, k, bk);
    show(g.g, say(`${g.r.filter(x => x.v === 'r').length} right, ${g.r.filter(x => x.v === 'w').length} wrong. Tap one to look again.`) + acts(g.r.map((x, n) => line(`data-so="${n}"`, VDOC.sta.line(x.r), x.v === 'r' ? 'Right' : '', x.v === 'w' ? 'Wrong' : '', `${x.c}${x.r[5] ? ' · ' + x.r[5] : ''}`)).join('')), bk, d => { if (d.so) spotOne(i, +d.so, back(spotG, i, bk)); });
  }
  function spotOne(i, k, bk) {
    const g = spotL()[i], x = g.r[k], r = x.r, S = VDOC.sta, live = VF.on() && VF.ready();
    show(`${g.g} · ${k + 1} of ${g.r.length}`, lbl(`What ${x.c} prints`) + `<div class="spbx"><canvas id="spcv" class="spcv" role="img" aria-label="The place on sheet ${esc(x.c)}"></canvas><p class="spms" id="spms">${live ? 'Opening the sheet…' : 'The sheet opens in the installed app.'}</p></div>` + lbl('What was saved')
      + box(flat('Station', S.line(r)) + (r[0] === 'R' ? '' : flat('Offset', S.off(r[4]))) + (r[11] ? flat('Same point on', S.tie(r).slice(2)) : '') + flat('Kind', S.kind[r[0]]) + (r[5] ? flat('Words', '', r[5]) : ''))
      + `<div class="spbt"><button type="button" class="btn${x.v === 'r' ? ' on' : ''}" data-sv="r"${live ? '' : ' disabled'}>Right</button><button type="button" class="btn alt${x.v === 'w' ? ' on' : ''}" data-sv="w"${live ? '' : ' disabled'}>Wrong</button></div>` + acts(line('data-ss="1"', 'Open the whole sheet', '')), bk,
      d => { if (d.ss) return VF.openAt(x.c, r.slice(6, 10)); if (!d.sv) return; if (VF.spotPut(x.k, d.sv)) { const n = spotL()[i].r.findIndex((y, j) => j > k && !y.v); if (n >= 0) spotOne(i, n, bk); else spotG(i, bk); } });
    const cv = $('spcv'), ms = $('spms'); if (live && cv) VF.sheetCrop(x.c, r.slice(6, 10), cv).then(() => { if (ms.isConnected) ms.hidden = true; }).catch(e => { if (ms.isConnected) ms.textContent = navigator.onLine === false ? 'No signal, and this sheet is not saved on this phone.' : 'The sheet did not open. ' + (e.message || ''); });
  }

  return {meas, fnow, now: k => { const m = M(), x = m && at(m, k); return x && x.s.st ? now(x) : null; }, waiting: k => { const m = M(), x = m && at(m, k); return !!x && waiting(x); }, step, list, row, left, spot, spotL, line, flat, lbl, box, acts, when, usDay, show};
})();
