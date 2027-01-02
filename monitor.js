// Monitor, the fifth tab (user, 12/30/26: "I wan't a way to track and monitor this"; "Make a seperate section on the application just for this monitoring to keep everything organized"). Three sections since 1/1/27, built on
// the design he drew up with the chat screen by screen ("Proceed with this full design implementation. Also don't make this how it works feature open automatically always make the default a foldable"):
//   Features    what the app does, step by step. An open step has three rows, each folded at first: How it works (its drawings), Data flow (Input, Process, Output, always together: "The input and output is not
//               following the IPO model"), Relationships (the steps before it and after it)
//   Database    every kind of data the app keeps: What it holds (one real record), Relationships (made by, used by)
//   Services    what the app runs on: what it is for, what happens when it stops, what to watch
// Each fact stands once ("I wan't to limit all duplication"): no Status and no Checks here; every count is on Documents, Progress, Each step (app/steps.js), and a step links there only while it waits.
// On top: the last update of the app and whether it passed. Under the sections one search, with the filter in it as its symbol alone ("don't list the filter name simply just put the filter symbol").
// Everything shown is data: tools/monitor/app_system.json, concepts.json, process.json, checked against the code and written to projects/<id>/monitor.json by tools/monitor/monitor.py. A new step, kind of data or
// service is one entry there; nothing is drawn for it here.
const VMON = (() => {
  const M = () => (typeof PROJ !== 'undefined' && PROJ && PROJ.monitor && PROJ.monitor.features && PROJ.monitor.data ? PROJ.monitor : null), GO = '<span class="ago" aria-hidden="true">›</span>', DAYMS = 864e5, {line, lbl, acts, when, usDay} = VSTP;
  const SEC = [['feat', 'Features', 'Search features'], ['data', 'Database', 'Search the database'], ['serv', 'Services', 'Search services']], V = () => (SEC.find(x => x[0] === PREF.get('mon', 'feat')) || SEC[0])[0];
  const LN = {phone: 'On this phone'};      // a place that is no service
  const ONE = {feat: '', data: '', serv: ''}, GR = {feat: '', data: '', serv: ''}, FO = new Set();      // what is open in each section, its group, and the rows unfolded in what is open: all folded again when another one is opened
  let Q = '', FP = false, PN = 0, WAY = [], COPY = 0, ASKED = 0, ST = null, STAT = 0;      // the search, the filter open, the drawing that shows, the way back, when the project folder was last copied online (0 = the service does not say), the state of the app's last update

  // ---- the three lists as one kind of row: {v section, id, g group, n name, no its number, r what stands right, t what the search reads} ----
  const nameOf = (m, i) => { const d = m.data.find(x => x.id === i); return d ? d.n : m.docs[i] || i; }, stepOf = (m, k) => { for (const f of m.features) for (const [i, s] of f.steps.entries()) if (s.k === k) return {f, s, i}; return null; };
  function rows(m, v) {
    if (v === 'feat') return m.features.flatMap(f => f.steps.map((s, i) => ({v, id: s.k, g: f.name, n: s.n, no: i + 1, ai: !!s.ai, t: [s.n, s.pu, s.q, s.code, s.ai, s.you, ...s.i.concat(s.o).map(x => nameOf(m, x))]})));
    if (v === 'data') return m.data.map(d => ({v, id: d.id, g: d.g, n: d.n, t: [d.n, d.d, d.q, ...d.rec[1].map(x => x[0])]}));
    return m.services.map(s => ({v, id: s.id, g: s.g, n: s.n, r: s.r || '', t: [s.n, s.d, s.watch]}));
  }
  const groups = l => [...new Set(l.map(x => x.g))], find = (l, q) => q.trim().toLowerCase() === 'ai' ? l.filter(x => x.ai) : l.filter(x => { const t = x.t.filter(Boolean).join(' ').toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => t.includes(w)); });      // AI lists the steps that use AI

  // ---- what an open row shows ----
  const lnk = (t, s) => Object.entries(s || {}).reduce((h, [c, b]) => h.replace(new RegExp(`(^|[^\\w-])${c}(?![\\w-])`), (q, a) => `${a}<button type="button" class="wds" data-sh="${esc(c)}|${b ? b.join(',') : ''}" aria-label="Open sheet ${esc(c)}">${esc(c)}</button>`), esc(t));
  const sheet = d => { const [c, b] = d.split('|'); return VF.openAt(c, b ? b.split(',').map(Number) : null); };
  const fold = (k, n, r, h) => { const o = FO.has(k); return `<div class="mrb mnfd"><button type="button" class="rub" data-ro="${k}" aria-expanded="${o}"><b>${n}</b><span>${r}</span><i aria-hidden="true"></i></button>${o ? `<div class="pqo">${h()}</div>` : ''}</div>`; };
  const chip = (c, n, go) => go ? `<button type="button" class="mnch ${c}" data-go="${esc(go)}">${esc(n)}</button>` : `<span class="mnch">${esc(n)}</span>`, chips = l => l.length ? `<div class="mncs">${l.join('')}</div>` : '', dchip = (m, i) => m.data.some(d => d.id === i) ? chip('mcd', nameOf(m, i), 'data:' + i) : chip('', nameOf(m, i)), schip = (m, k) => chip('mcs', stepOf(m, k).s.n, 'feat:' + k), vchip = (m, i) => { const s = m.services.find(x => x.id === i); return s ? chip('mcv', s.n, 'serv:' + i) : chip('', LN[i] || i); };
  const DOWN = '<p class="mnar" aria-hidden="true">↓</p>', part = (t, h) => `<div class="mnpt"><p class="mnpl">${t}</p>${h}</div>`, asks = q => q ? `<p class="mnqq"><b>Answers</b> ${esc(q)}</p>` : '';
  function flowOf(m, s) {      // Data flow: what comes in, what is done with it and by whom, what goes out; always the three together
    const who = [s.code && ['Code', s.code, 'mbc'], s.ai && [`AI, ${s.when}`, s.ai, 'mba'], s.you && ['You', s.you, 'mby']].filter(Boolean), ex = t => t ? `<p class="mnex">${lnk(t, s.s)}</p>` : '';
    return `<div class="mnflow">${part('Input', chips(s.i.map(i => dchip(m, i))) + ex(s.in))}${DOWN}${part('Process', who.map(([w, t, c]) => `<div class="mnbx ${c}"><b>${w}</b><span>${esc(t)}</span></div>`).join('') + `<p class="mnex"><b>Check</b> ${esc(s.c)}</p>`)}${DOWN}${part('Output', chips(s.o.map(i => dchip(m, i))) + ex(s.out))}</div>`;
  }
  function tiesOf(m, k) {      // Relationships of a step: [the links that lead to it, the links that leave it]
    return [m.links.filter(l => l[1] === k), m.links.filter(l => l[0] === k)];
  }
  const tie = (m, l, k, none) => l.length ? l.map(x => `<div class="mnti">${schip(m, x[k])}<p><b>${esc(x[2])}</b>${x[5] ? `<span>${esc(x[5])}</span>` : ''}</p><p>${esc(x[3])}</p><p>Without it: ${esc(x[4][0].toLowerCase() + x[4].slice(1))}</p></div>`).join('') : `<p class="mnex">${none}</p>`;
  const pbx = (t, d = 'n') => { const [a, b, c] = t.split('|'); return `<span class="pqb pqb-${c || d}"><b>${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ''}</span>`; }, PTO = '<i class="pqa" aria-hidden="true">→</i>';
  function pict([k, ...a], n, say) {      // one picture; n = the number of its step
    if (k === 'sheet') return `<div class="pqp pqp-sheet">${a[0].hit.map(t => `<b>${esc(t)}</b>`).join('')}${(a[0].other || []).map(t => `<span>${esc(t)}</span>`).join('')}</div>`;
    if (k === 'pass') return `<div class="pqp pqp-row">${pbx(a[0])}${PTO}${pbx(a[1], 'go')}</div>`;
    if (k === 'chain') return `<div class="pqp pqp-row">${a.map(t => pbx(t)).join(PTO)}</div>`;
    if (k === 'compare') return `<div class="pqp pqp-row">${pbx(a[0])}<i class="pqa" aria-hidden="true">↔</i>${pbx(a[1])}</div>`;
    if (k === 'either' || k === 'ways') return `<div class="pqp pqp-fork" style="--n:${a.length - 1}">${pbx(a[0])}${a.slice(1).map((t, i) => PTO + pbx(t, k === 'either' ? i ? 'wa' : 'go' : 'n')).join('')}</div>`;
    if (k === 'gather') return `<div class="pqp pqp-gather"><span class="pqn">${Array.from({length: n - 1}, (_, i) => `<i>${i + 1}</i>`).join('')}</span><i class="pqa" aria-hidden="true">↓</i>${pbx(a[0], 'go')}</div>`;
    return `<svg class="pqp" viewBox="0 0 300 112" role="img" aria-label="${esc(say)}">${LINES[a[0].m](a[0])}</svg>`;
  }
  const pln = (x1, y1, x2, y2, c) => `<path class="${c || 'q'}" d="M${x1} ${y1}L${x2} ${y2}"/>`, ptx = (x, y, t, c = '', an = 'middle') => `<text x="${x}" y="${y}" class="${c}" text-anchor="${an}">${esc(t)}</text>`, pdt = (x, y) => `<circle cx="${x}" cy="${y}" r="6"/>`, phd = (x, y, dx, dy) => `<path class="h" d="M${x} ${y}L${x - 11 * dx + 5 * dy} ${y - 11 * dy - 5 * dx}L${x - 11 * dx - 5 * dy} ${y - 11 * dy + 5 * dx}Z"/>`, ft = t => +t.replace('+', '');
  const LINES = {      // what stands on a line of the plans: the crossing of two, its bearing (drawn in its true direction), its stations, one point with its leader line
    cross: d => pln(12, 60, 288, 60) + pln(120, 8, 120, 106, 'g') + pdt(120, 60) + ptx(12, 50, `${d.a.match(/"[^"]+"/)[0]} line`, '', 'start') + ptx(132, 24, d.b, 'b', 'start') + ptx(132, 82, d.a, '', 'start'),
    bearing: d => { const q = /([NS])(\d+)°(\d+)′.*([EW])/.exec(d.label), t = (+q[2] + q[3] / 60) * Math.PI / 180, dx = Math.sin(t) * (q[4] === 'E' ? 1 : -1), dy = Math.cos(t) * (q[1] === 'S' ? 1 : -1), h = Math.min(90 / Math.abs(dx || .01), 44 / Math.abs(dy || .01)), R = v => Math.round(v * 10) / 10, X = R(150 + dx * h), Y = R(58 + dy * h), down = dx * dy > 0; return pln(R(150 - dx * h), R(58 - dy * h), X, Y, 'g') + pdt(R(150 - dx * h), R(58 - dy * h)) + phd(X, Y, dx, dy) + ptx(down ? 292 : 8, 22, d.label, 'b', down ? 'end' : 'start'); },
    run: d => { const [A, B] = d.label.split(' to '), a = ft(A), b = ft(B), X = v => Math.round(16 + (v - a) / (b - a) * 268), st = Math.max(1, Math.ceil((b - a) / 600)) * 100, T = []; for (let v = Math.ceil(a / 100) * 100; v <= b; v += st) T.push(v); return pln(16, 58, 284, 58, 'g') + T.map(v => pln(X(v), 50, X(v), 66) + ptx(X(v), 84, String(v / 100))).join('') + ptx(8, 36, A, 'b', 'start') + ptx(292, 36, B, 'b', 'end'); },
    point: d => { const v = ft(d.at), h = Math.floor(v / 100), x = Math.round(34 + (v - h * 100) * .76); return pln(10, 76, 290, 76) + [0, 1, 2, 3].map(i => pln(34 + i * 76, 69, 34 + i * 76, 83) + ptx(34 + i * 76, 102, String(h + i))).join('') + '<rect x="96" y="8" width="124" height="30" rx="5"/>' + ptx(158, 28, d.label, 'b') + `<path class="l" d="M96 23H${x + 30}L${x + 3} 68"/>` + pdt(x, 76); }};
  const pone = (q, n, i) => `<div class="pqc"><p class="pqh"><i>${n}.${i + 1}</i><b>${esc(q.t)}</b></p>${pict(q.d, n, q.s)}<p class="pqs">${esc(q.s)}</p>${q.r ? `<p class="pqr"><b>Rule</b> ${esc(q.r)}</p>` : ''}${q.sh ? `<button type="button" class="mrgo" data-sh="${esc(q.sh[0])}|${q.sh[1] ? q.sh[1].join(',') : ''}">Open ${esc(q.sh[0])}${GO}</button>` : ''}</div>`;
  const draws = (s, no) => { const l = s.pr, i = Math.min(PN, l.length - 1);      // one drawing at a time; the others lie unseen under it, so the row is as tall as its tallest drawing and Next never moves under the finger
    return `<div class="pqk">${pone(l[i], no, i)}${l.map((q, n) => n === i ? '' : `<div class="pqz" aria-hidden="true" inert>${pone(q, no, n).replace(/ data-sh="[^"]*"/, '')}</div>`).join('')}</div>` + (l.length > 1 ? `<div class="pqv"><button type="button" data-q1="${i - 1}"${i ? '' : ' disabled'}>Back</button><span role="img" aria-label="Drawing ${i + 1} of ${l.length}">${l.map((_, n) => `<i${n === i ? ' class="on"' : ''}></i>`).join('')}</span><button type="button" data-q1="${i + 1}"${i < l.length - 1 ? '' : ' disabled'}>Next</button></div>` : '') + `<button type="button" class="mrgo pqall" data-q2="1">See all on one page${GO}</button>`; };
  const news = () => { const u = PROJ && PROJ.updates; return u && u.l && u.l.length ? u : null; };
  const FOLDS = {      // the rows of what is open: [key, name, what stands right, its content]
    feat: (m, k) => { const {f, s, i} = stepOf(m, k), [A, B] = tiesOf(m, k), u = k === 'support.publish' && news(); return [['how', 'How it works', plural(s.pr.length, 'drawing'), () => draws(s, i + 1)], ['flow', 'Data flow', 'Input to output', () => flowOf(m, s)],
      ['rel', 'Relationships', `${A.length} before, ${B.length} after`, () => `<div class="mnflow">${part('Predecessors', tie(m, A, 0, 'None. It starts here.'))}${part('Successors', tie(m, B, 1, 'None.'))}</div>`], ...(u ? [['news', 'Latest updates', String(u.l.length), () => u.l.map(x => `<div class="mnup"><span>${when(x[0])}</span><p>${esc(x[1])}</p></div>`).join('')]] : [])]; },
    data: (m, id) => { const d = m.data.find(x => x.id === id), us = d.us.map(k => stepOf(m, k).s.n), sc = d.sc.filter(x => !us.includes(x)); return [['rec', 'What it holds', d.rec[0], () => `<dl class="mnrc">${d.rec[1].map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><div class="mnflow">${part('Stored in', chips(d.at.map(i => vchip(m, i))))}</div>`],
      ['rel', 'Relationships', `Made by ${d.mk.length + (d.by ? 1 : 0)}, used by ${us.length + sc.length}`, () => `<div class="mnflow">${part('Made by', chips([...d.mk.map(k => schip(m, k)), ...(d.by ? [chip('', d.by)] : [])]))}${DOWN}<p class="mnme2">${esc(d.n)}</p>${DOWN}${part('Used by', chips([...d.us.map(k => schip(m, k)), ...sc.map(x => chip('', x))]))}</div>`]]; },
    serv: () => []};
  function open(m, v, id) {
    const F = FOLDS[v](m, id).map(x => fold(...x)).join('');
    if (v === 'feat') { const {s} = stepOf(m, id), w = VSTP.waiting(id) ? VSTP.now(id) : null; return `<p class="mnpu">${esc(s.pu)}</p>${asks(s.q)}${F}` + (w ? `<button type="button" class="mrgo mnpg" data-prog="${esc(id)}"><span>See progress on Documents</span><em>${esc(w.w)}</em>${GO}</button>` : ''); }
    if (v === 'data') { const d = m.data.find(x => x.id === id); return `<p class="mnpu">${esc(d.d)}</p>${asks(d.q)}${F}`; }
    const s = m.services.find(x => x.id === id), keep = m.data.filter(d => d.at.includes(id)); return `<p class="mnpu">${esc(s.d)}</p><div class="mrb mnfd"><div class="mnflow">${part('If it stops', `<p class="mnex">${esc(s.stop)}</p>`)}${part('Watch', `<p class="mnex">${esc(s.watch)}</p>`)}${keep.length ? part('Keeps', chips(keep.map(d => dchip(m, d.id)))) : ''}${s.us.length + s.sc.length ? part('Used by', chips([...s.us.map(k => schip(m, k)), ...s.sc.map(x => chip('', x))])) : ''}</div></div>`;
  }

  // ---- the page ----
  const item = (m, x) => { const o = ONE[x.v] === x.id && x.v === V(); return `<div class="mnit${o ? ' op' : ''}" id="mi-${x.v}-${esc(x.id.replace('.', '-'))}"><button type="button" class="mnrw" data-one="${esc(x.id)}" aria-expanded="${o}">${x.no ? `<span class="mnno">${x.no}</span>` : ''}<b>${esc(x.n)}</b>${x.r ? `<span>${esc(x.r)}</span>` : ''}<i aria-hidden="true"></i></button>${o ? `<div class="mnop">${WAY.length ? `<button type="button" class="mnbk" data-bk="1"><span aria-hidden="true">‹</span> Back to ${esc(WAY[WAY.length - 1].n)}</button>` : ''}${open(m, x.v, x.id)}</div>` : ''}</div>`; };
  const block = (m, l) => `<div class="mnls">${l.map(x => item(m, x)).join('')}</div>`, by = (m, l) => groups(l).map(g => lbl(g) + block(m, l.filter(x => x.g === g))).join('');
  const far = (m, l) => l.length ? lbl('In other Monitor sections') + acts(l.map(x => line(`data-go="${esc(x.v + ':' + x.id)}"`, x.n, SEC.find(s => s[0] === x.v)[1])).join('')) : '';
  function listHTML(m, v) {
    const all = rows(m, v), g = GR[v], q = Q.trim(), head = g ? `<div class="mngh"><b>${esc(g)}</b><button type="button" data-g="">Show all</button></div>` : '';
    if (!q) return g ? head + block(m, all.filter(x => x.g === g)) : by(m, all);
    const hit = find(all, q), mine = g ? hit.filter(x => x.g === g) : hit, rest = g ? hit.filter(x => x.g !== g) : [], o = SEC.filter(s => s[0] !== v).flatMap(s => find(rows(m, s[0]), q));
    return !hit.length && !o.length ? `<p class="hint">Nothing found for "${esc(q)}".</p>` : (g ? head + (mine.length ? block(m, mine) : '<p class="hint">Nothing found in this group.</p>') + (rest.length ? lbl('In the other groups') + block(m, rest) : '') : hit.length ? by(m, hit) : '<p class="hint">Nothing found in this section.</p>') + far(m, o);
  }
  function filterHTML(m, v) { const all = rows(m, v), g = GR[v], one = (k, n, c) => `<button type="button" class="mnfo" data-g="${esc(k)}" aria-pressed="${g === k}"><b>${esc(n)}</b><span>${c}</span></button>`; return one('', 'All', all.length) + groups(all).map(x => one(x, x, all.filter(y => y.g === x).length)).join(''); }
  function topHTML(m) {      // the last update, and above it what stops the app itself, only while it is so
    const l = [], u = news(), t = usDay(m.ends), d = t ? Math.ceil((t - Date.now()) / DAYMS) : 99, w = VF.lastWork(), s = u && ST ? !ST.ok && ST.bad ? ['Put back', 'ai'] : ST.v === u.v ? ['Passed', 'ok'] : Date.now() - (u.at || 0) < 3 * 36e5 ? ['Being checked', 'you'] : null : null;
    if (COPY && Date.now() - COPY > DAYMS) l.push(['serv:onedrive', 'Project folder copy', when(COPY), 'Turn the Mac on and open the Claude app.']);
    if (d <= 30) l.push(['serv:github', 'App updates', `Key ends ${m.ends}`, 'After that day a change no longer reaches your phone.']);
    if (w.error) l.push(['serv:builder', 'Cloud builder', 'Stopped', `It says: ${w.error}`]);
    return (l.length ? acts(l.map(x => line(`data-go="${x[0]}"`, x[1], '', x[2], x[3])).join('')) : '') + (u ? `<button type="button" class="mnlu" data-news="1"><span>Last update</span><b>${when(u.l[0][0])}</b>${s ? `<em class="mnwho mnw-${s[1]}">${s[0]}</em>` : ''}${GO}</button>` : '');
  }
  const put = (id, h) => { const e = $(id); if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } };      // drawn again only when something changed
  function draw() {
    const m = M(), v = V(); for (const b of $('mnsw').children) b.setAttribute('aria-pressed', String(b.dataset.mnv === v)); $('mnsr').hidden = !m; $('mnfl').hidden = !m || !FP;
    if (!m) { put('mntop', ''); return put('mnlist', '<p class="hint">Opens with the project\'s data.</p>'); }
    const q = $('mnq'), f = $('mnfb'), n = SEC.find(x => x[0] === v)[2]; if (q.placeholder !== n) { q.placeholder = n; q.setAttribute('aria-label', n); } if (q.value !== Q) q.value = Q;
    f.classList.toggle('on', !!GR[v]); f.classList.toggle('op', FP); f.setAttribute('aria-expanded', String(FP)); f.setAttribute('aria-label', GR[v] ? `Filter: ${GR[v]}` : 'Filter'); put('mntop', topHTML(m)); if (FP) put('mnfl', filterHTML(m, v)); put('mnlist', listHTML(m, v)); askCopy(); askState();
  }
  const again = () => { if (document.body.dataset.tab === 'monitor' && $('page').hidden) draw(); };
  const show = () => { const e = $('mnlist').querySelector('.mnit.op'); if (!e) return; const r = e.getBoundingClientRect(); scrollBy(0, r.top - 64); const b = e.querySelector('.mnrw'); b && b.focus({preventScroll: true}); };
  function go(to, keep) {      // a chip or a line leads to another row: the way back is kept
    const m = M(), i = to.indexOf(':'), v = to.slice(0, i), id = to.slice(i + 1), o = V(); if (!m || !rows(m, v).some(x => x.id === id)) return;
    if (!keep) { const w = ONE[o] && rows(m, o).find(x => x.id === ONE[o]); w ? WAY.push({v: o, id: ONE[o], n: w.n, fo: [...FO], g: GR[o], q: Q, pn: PN, y: scrollY}) : (WAY = []); }
    PREF.set('mon', v); ONE[v] = id; GR[v] = ''; Q = ''; FP = false; FO.clear(); PN = 0; draw(); show();
  }
  function back() { const w = WAY.pop(); if (!w) return; PREF.set('mon', w.v); ONE[w.v] = w.id; GR[w.v] = w.g; Q = w.q; FP = false; FO.clear(); w.fo.forEach(x => FO.add(x)); PN = w.pn; draw(); scrollTo(0, w.y); }

  // ---- what only the phone knows ----
  async function askCopy() {      // the service says when the Mac last copied the project folder; an older service does not know the question, and then no row is shown
    if (Date.now() - ASKED < 60000 || typeof MATCH_URL !== 'string' || !MATCH_URL || typeof APPCODE === 'undefined' || !APPCODE || navigator.onLine === false) return; ASKED = Date.now();
    try { const r = await fetch(MATCH_URL.replace(/\/+$/, '') + '/status', {headers: {'X-VC-Code': APPCODE}, cache: 'no-store'}); if (!r.ok) return; const j = await r.json(), t = Date.parse(j.copied || ''); if (t && t !== COPY) { COPY = t; again(); } } catch (e) {}
  }
  async function askState() {      // what the full checks said of the newest version: state.json beside the app (app/site_state.py), {v: the version, ok: 1 passed or 0 put back, bad: the one taken back, at}
    if (Date.now() - STAT < 60000 || typeof MATCH_URL !== 'string' || !MATCH_URL || navigator.onLine === false) return; STAT = Date.now();
    try { const r = await fetch('state.json', {cache: 'no-store'}); if (!r.ok) return; const j = await r.json(); if (j && j.v && JSON.stringify(j) !== JSON.stringify(ST)) { ST = j; again(); } } catch (e) {}
  }

  // ---- every drawing on one page ----
  const tab = () => { if (document.body.dataset.tab === 'monitor') draw(); };
  function seeAll(k, whole) {      // the drawings of the step, or of the whole feature, step by step
    const {f, s, i} = stepOf(M(), k), grid = (x, n) => `<div class="pqg">${x.pr.map((q, j) => pone(q, n + 1, j)).join('')}</div>`, name = w => w ? f.name : `${i + 1} ${s.n}`;
    const body = w => `<div class="seg pg2 mnsv" role="group" aria-label="Which drawings">${[['', 'This step'], ['1', 'Whole feature']].map(([v, t]) => `<button type="button" data-q3="${v}" aria-pressed="${!!v === !!w}">${t}</button>`).join('')}</div>` + (w ? f.steps.map((x, n) => lbl(`${n + 1} ${x.n}`) + grid(x, n)).join('') : grid(s, i));
    VF.page(name(whole), body(whole), () => setTimeout(tab, 0)); $('pbody').oninput = null; $('pbody').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.sh) return sheet(d.sh); if (d.q3 !== undefined) { $('pt').textContent = name(d.q3); $('pbody').innerHTML = body(d.q3); $('pbody').scrollTop = 0; } };
  }
  function still(b, q, f) { const y = b.getBoundingClientRect().top; f(); const c = $('mnlist').querySelector(q); if (c) { scrollBy(0, c.getBoundingClientRect().top - y); c.focus({preventScroll: true}); } }      // draws again and keeps the tapped button under the finger

  function init() {
    $('mnsw').addEventListener('click', e => { const b = e.target.closest('[data-mnv]'); if (!b) return; PREF.set('mon', b.dataset.mnv); Q = ''; FP = false; WAY = []; FO.clear(); PN = 0; draw(); scrollTo(0, 0); });
    $('mnq').addEventListener('input', () => { Q = $('mnq').value; draw(); }); $('mnfb').addEventListener('click', () => { FP = !FP; draw(); });
    $('mnfl').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; GR[V()] = b.dataset.g; FP = false; draw(); $('mnfb').focus({preventScroll: true}); });
    $('mntop').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) return go(b.dataset.go); WAY = []; go('feat:support.publish', 1); FO.add('news'); draw(); show(); });
    $('mnlist').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const D = b.dataset, v = V(), m = M(); if (!m) return;
      if (D.one) return still(b, `[data-one="${D.one}"]`, () => { ONE[v] = ONE[v] === D.one ? '' : D.one; WAY = []; FO.clear(); PN = 0; draw(); });
      if (D.ro) { FO.has(D.ro) ? FO.delete(D.ro) : FO.add(D.ro); return still(b, `[data-ro="${D.ro}"]`, draw); } if (D.bk) return back(); if (D.go) return go(D.go); if (D.sh) return sheet(D.sh); if (D.g !== undefined) { GR[v] = ''; return draw(); }
      if (D.q1) { const n = /Next/.test(b.textContent); PN = +D.q1; return still(b, `.pqv button:${n ? 'last' : 'first'}-of-type`, draw); } if (D.q2) return seeAll(ONE.feat, ''); if (D.prog) return VSTP.step(D.prog, () => setTimeout(tab, 0));
    });
    setInterval(() => { if (!document.hidden) again(); }, 30000); if (document.body.dataset.tab === 'monitor') draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
  return {draw, again, go, rows: v => rows(M(), v), open: (k, ...r) => { if (!$('page').hidden) { VF.page('', '', null); VF.closePage(); } if (document.body.dataset.tab !== 'monitor') location.hash = 'monitor'; WAY = []; const f = () => { go(k.includes(':') ? k : 'feat:' + k, 1); r.forEach(x => FO.add(x)); if (r.length) { draw(); show(); } }; f(); setTimeout(() => { if (ONE[V()] && $('mnlist').querySelector('.mnit.op')) show(); }, 60); }, state: () => ({COPY, ST, WAY, FO: [...FO], ONE}), setCopy: t => { COPY = t; again(); }, setState: s => { ST = s; STAT = Date.now(); again(); }};
})();
