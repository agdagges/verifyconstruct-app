// Monitor, the fifth tab (user, 12/30/26: "I wan't a way to track and monitor this"; "I want to monitor all data like this on the application"; "Make a seperate section on the application just for this monitoring to
// keep everything organized"). Two tabs since 12/31/26, kept as left (user: "Remove the "data" and "to improve" tab on this monitor section and simply just put the feature tab as the first tab before app system.
// Proceed with this design implementation"):
//   Features     Project setup, Diagram builder and Plan Walk, each with the same three pages: Workflow (how it works), Status (where it stands, what clears it, Start), Checks (can the result be trusted).
//                What To improve said stands on the step it belongs to, on Status; its page of every job by item type opens from there (imp). What stops the app itself (its update key, the builder, an old copy of
//                the project folder) stands on top, only while it is so.
//   Field Answers   can the app answer him in the field, and where does the answer stop (user, 12/31/26: "Alright call it "Field Answers" instead"; App System before that). Two views:
//                Questions      the six questions of the field, each with a plain answer (Answers, Partly), its count and the component where it stops. A tap opens the question on the same three pages as a
//                               feature: Workflow, Status, Checks (user, 12/31/26: "propose a recommended design for this that follows similar design as the features design"; "proceed with this design
//                               implementation"). What waits is cleared in Features: Status leads to the step there, so a job has one Start and one count
//                Components     the seven steps in the order the work happens, and what always runs behind them; a step opens to what comes in, what happens (2.1, 2.2), what is saved, what is next. The chips on
//                               top list the components one of four does: Program, Both, AI, You
//                A component's page has the same three pages as a step: Workflow (what it does, its rules, its relationships), Status, Checks
//                (tools/monitor/app_system.json flows, proof, words, inside). Everything in a list stands in the order it runs.
// Both are linked, and one count is worked out once (meas) for both. What a program can know from the repository comes in today.json (proj.monitor, made by
// tools/monitor/monitor.py); what only the phone knows (the imports, the builder's last run, the copy of the project folder) is counted here when the page is drawn.
// A number that is not known is not shown (user, 12/26/26: "I don't want false information on the application like this").
const VMON = (() => {
  const GO = '<span class="ago" aria-hidden="true">›</span>', DAYMS = 864e5;
  const M = () => (typeof PROJ !== 'undefined' && PROJ && PROJ.monitor && PROJ.monitor.parts ? PROJ.monitor : null);
  const line = (attr, w, r, wait, sub, bar, tag) => `<div class="act"><button type="button" class="acth" ${attr}><span class="m"><span class="dl"><span class="w">${esc(w)}${tag || ''}</span><span class="r">${esc(r || '')}${r && wait ? ' · ' : ''}${wait ? `<b>${esc(wait)}</b>` : ''}</span></span>${sub ? `<span class="f">${esc(sub)}</span>` : ''}${bar || ''}</span>${GO}</button></div>`;
  const flat = (w, r, sub, hot, bar) => `<div class="act"><div class="acth rdy"><span class="m"><span class="dl"><span class="w">${esc(w)}</span><span class="r">${hot ? `<b>${esc(r)}</b>` : esc(r || '')}</span></span>${sub ? `<span class="f">${esc(sub)}</span>` : ''}${bar || ''}</span></div></div>`;
  const lbl = t => `<p class="plbl">${esc(t)}</p>`, box = h => `<div class="acts pgv">${h}</div>`, acts = h => `<div class="acts">${h}</div>`, say = t => `<p class="mnnt">${esc(t)}</p>`;
  const when = t => new Date(t).toLocaleString('en-US', {month: '2-digit', day: '2-digit', year: '2-digit', hour: 'numeric', minute: '2-digit'}).replace(',', ''), usDay = s => { const m = /^(\d\d)\/(\d\d)\/(\d\d)$/.exec(s || ''); return m ? new Date(2000 + +m[3], +m[1] - 1, +m[2]).getTime() : 0; };
  let COPY = 0, ASKED = 0;      // when the project folder was last copied online, from the service; 0 = the service does not say

  // ---- what is counted ----
  function atStep(name, w) {      // the items of the listed types that have not reached one step of Progress, by item type: the count of that step on Documents, Diagrams, and nothing of its own
    const g = PROJ && PROJ.progress, k = g && g.steps ? g.steps.indexOf(name) : -1; if (k < 0) return null; const l = g.types.filter(t => t.listed && t.n[k] !== null), of = l.reduce((n, t) => n + t.total, 0), done = l.reduce((n, t) => n + t.n[k], 0);
    return of ? {done, of, k, w, by: l.map(t => ({t: t.type, of: t.total, n: t.total - t.n[k]})).filter(t => t.n).sort((a, b) => b.n - a.n)} : null;
  }
  function meas(st) {      // how far one shared source is: {done, of, w: the word, short: what is left, in two or three words, by: the item types that wait}
    const m = M(), L = PROJ && PROJ.lines, g = PROJ && PROJ.progress; let q = null;
    if (st === 'checks') { q = atStep('Requirements ready', 'items have their checks'); if (q) q.short = `${q.of - q.done} with no checks`; }
    if (st === 'places') { q = atStep('Located', 'items located'); if (q) q.short = `${q.of - q.done} to locate`; }
    if (st === 'values') { const r = m.shared.find(s => s.p === 'records'); if (r) q = {done: r.yes.length, of: r.yes.length + r.no.length, k: g ? g.steps.indexOf('Values read') : -1, w: 'item types stored', short: `${plural(r.no.length, 'item type')} left`, by: r.no.map(t => ({t, n: 0, of: ((g ? g.types : []).find(x => x.type === t) || {}).total || 0})).sort((a, b) => b.of - a.of)}; }
    if (st === 'recipes') { q = atStep('Recipe covers it', 'items have a recipe'); if (q) q.short = `${q.of - q.done} with no recipe`; }
    if (st === 'items') q = atStep('Listed', 'items listed'); if (st === 'built') q = atStep('Built', 'items have their diagram');
    if (st === 'sizes') { const s = PROJ && PROJ.sizes && PROJ.sizes.items, l = s && Object.values(s); if (l && l.length) { const n = l.filter(x => x.state === 'none').length; q = {done: l.length - n, of: l.length, k: -1, w: 'items have a size', short: `${n} not read`, by: []}; } }
    if (st === 'drawn') { const d = PROJ && PROJ.planwalk && PROJ.planwalk.drawn; if (d && d.located) q = {done: d.drawn, of: d.located, k: -1, w: 'located items drawn', short: `${d.located - d.drawn} not drawn`, by: []}; }
    if (st === 'lines' && L && L.of) q = {done: L.n, of: L.of, k: -1, w: 'lines stationed', short: `${L.of - L.n} to station`, by: []};
    return q;
  }
  const barOf = q => `<span class="pgb" aria-hidden="true"><i style="width:${Math.floor(q.done / q.of * 100)}%"></i></span>`;
  const keyEnds = m => { const p = m.parts.publishing, t = p && usDay(p.ends); return t ? {day: p.ends, left: Math.ceil((t - Date.now()) / DAYMS)} : null; };
  async function askCopy() {      // the service says when the Mac last copied the project folder; an older service does not know the question, and then no row is shown
    if (Date.now() - ASKED < 60000 || typeof MATCH_URL !== 'string' || !MATCH_URL || typeof APPCODE === 'undefined' || !APPCODE || navigator.onLine === false) return; ASKED = Date.now();
    try { const r = await fetch(MATCH_URL.replace(/\/+$/, '') + '/status', {headers: {'X-VC-Code': APPCODE}, cache: 'no-store'}); if (!r.ok) return; const j = await r.json(), t = Date.parse(j.copied || ''); if (t && t !== COPY) { COPY = t; again(); } } catch (e) {}
  }

  // ---- what is not finished ----
  const snum = (m, i) => { const k = m.steps.findIndex(s => s.parts.includes(i)); return m.steps[k].id === 'always' ? m.steps[k].name : `${k + 1} · ${m.steps[k].name}`; };      // "2 · Read"
  function imps(m) {      // what is not finished, in the order of the steps (Status shows it on its step; a stop of the app itself stands on top of Features): {id, w: its name, s: its step, r: what is left, q, you, why, fix, who}
    const l = [], k = keyEnds(m), w = VF.lastWork();
    if (COPY && Date.now() - COPY > DAYMS) l.push({id: 'copy', w: 'Project folder copy', you: 1, s: 'Always running', r: when(COPY), why: 'The app and the builder read the copy of your I-15 Project folder. New files since then are not in it.', now: ['Last copied', when(COPY)], fix: 'Turn the Mac on and open the Claude app.', who: 'You'});
    if (k && k.left <= 30) l.push({id: 'key', w: 'App updates', you: 1, s: 'Always running', r: `Key ends ${k.day}`, part: 'publishing', why: 'After that day a change no longer reaches your phone.', now: ['Its key ends', k.day], fix: 'A new key on GitHub, entered by you.', who: 'You'});
    if (w.error) l.push({id: 'builder', part: 'cloud_builder', w: m.parts.cloud_builder.n, s: snum(m, 'cloud_builder'), r: 'Stopped', why: 'No diagram is built until it runs again.', now: ['It says', w.error], fix: 'Tell a chat. It reads the message and puts it right.', who: 'Claude, in a chat'});
    for (const x of m.improve || []) { const q = meas(x.st); if (q && q.done < q.of) l.push({id: x.part, part: x.part, w: x.name || m.parts[x.part].n, s: snum(m, x.part), r: q.short, q, why: x.why, fix: x.fix}); }
    const o = ORD(m); return l.sort((a, b) => (b.you || 0) - (a.you || 0) || o.indexOf(a.part) - o.indexOf(b.part));
  }
  const waits = (m, i) => imps(m).find(x => x.id === i || x.part === i), toImp = x => line(`data-imp="${esc(x.id)}"`, 'What is left', '', x.r);
  function imp(id, bk) {      // one of them: why, how far it is, what fixes it, then the work that is left for each item type, each with its Start (the builder's own jobs, the same rows as on Documents)
    const m = M(), x = m && waits(m, id); if (!x) return; const q = x.q, e = x.part ? ends(m, x.part) : [], fly = q ? q.by : [];
    show(x.w, say(x.why) + box((q ? flat('Now', `${q.done} of ${q.of}`, q.w, 0, barOf(q)) : flat(x.now[0], x.id === 'builder' ? '' : x.now[1], x.id === 'builder' ? x.now[1] : '', 1)) + flat('What fixes it', '', x.fix) + (x.who ? flat('Who', x.who) : ''))
      + fly.map(t => lbl(t.n ? `${t.t} · ${t.n} of ${t.of}` : t.of ? `${t.t} · ${plural(t.of, 'item')}` : t.t) + `<div class="acts mnjb" data-ty="${esc(t.t)}">${VDOC.jobRows(t.t, q.k)}${line(`data-off="${esc(t.t)}"`, 'See the items', '')}</div>`).join('')
      + (e.length ? lbl('') + box(flat('Helps', '', e.map(i => m.parts[i].n).join(', '))) : '') + (x.part ? lbl('') + acts(line(`data-part="${esc(x.part)}"`, 'See in Components', '')) : ''), bk,
      (d, b) => { const me = back(imp, id, bk), ty = b.closest('[data-ty]'); if (d.part) return part(d.part, me); if (d.off) return VDOC.openStep(d.off, q.k, me); if (ty) VDOC.jobTap(ty.dataset.ty, b, () => { back(waits(M(), id) ? imp : tab, id, bk)(); }); });
  }

  // ---- a page over the tab ----
  const back = (f, ...a) => () => setTimeout(() => f(...a), 0), tab = () => { if (document.body.dataset.tab === 'monitor') draw(); };
  function show(title, h, bk, tap) { VF.page(title, h, bk || tab); $('pbody').onclick = e => { const b = e.target.closest('button'); if (b && tap) tap(b.dataset, b); }; }
  function source(id, bk) {      // one source: how it stands and who reads it; what is left is on To improve, how it works on its component page
    const m = M(), p = m && m.parts[id], s = m && m.shared.find(x => x.p === id), x = p && waits(m, id), g = p && (m.improve || []).find(y => y.part === id), q = g && meas(g.st); if (!p) return;
    show(p.n, say(p.d) + box(s ? flat('Shared', plural(s.yes.length, 'item type'), s.yes.join(', ')) + (s.no.length ? flat('Values read apart', plural(s.no.length, 'item type'), s.no.join(', '), 1) : '') : flat('Stored', 'In one place') + (q ? flat('How far', `${q.done} of ${q.of}`, q.w, 0, barOf(q)) : ''))
      + lbl('Used by') + box(p.u.map(y => flat(m.parts[y].n, m.parts[y].tab || '')).join('') || flat('Nothing yet', '')) + lbl('') + acts((x ? toImp(x) : '') + line(`data-part="${esc(id)}"`, 'See in Components', '')), bk, d => { const me = back(source, id, bk); if (d.part) part(d.part, me); else if (d.imp) imp(d.imp, me); });
  }

  // ---- Field Answers ----
  const SV = [['full', 'Questions'], ['list', 'Components']], view = () => (SV.find(x => x[0] === PREF.get('sysv', 'full')) || SV[0])[0];
  const sysHTML = m => { const v = view(); return `<div class="seg pg2 mnsv" role="group" aria-label="View">${SV.map(([k, w]) => `<button type="button" data-sysv="${k}" aria-pressed="${k === v}">${w}</button>`).join('')}</div>` + (v === 'full' ? asksHTML(m) : compsHTML(m)); };
  const OPENS = {design: ['Diagram Design', 'data-bm'], planwalk: ['Plan Walk progress', 'data-pw'], setup: ['Project setup', 'data-pj']};
  const nm = (m, i) => m.parts[i].short || m.parts[i].n, stp = (m, i) => m.kinds.findIndex(x => x.id === m.parts[i].s), ORD = m => { if (ORD.m !== m) { ORD.m = m; ORD.l = m.steps.flatMap(x => x.parts); } return ORD.l; }, inOrder = (m, l) => { const o = ORD(m); return [...new Set(l)].sort((a, b) => o.indexOf(a) - o.indexOf(b)); };      // every list of parts in the order of the seven steps; stp = its kind (documents, readers, shared data, builders, app)
  // Who does a component (user, 12/31/26: "I want to see whether each component is used by AI, program, or both. With a description of what each application does"; "Proceed with this design implementation"):
  // one tag of four, the same everywhere on Field Answers. Its words, and what each side does, come with the component (tools/monitor/app_system.json: who, by, pg, ai, next, you).
  const WI = {program: '<circle cx="12" cy="12" r="3.4"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.3 5.3l2.8 2.8M15.9 15.9l2.8 2.8M5.3 18.7l2.8-2.8M15.9 8.1l2.8-2.8"/>', both: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>', ai: '<path d="M12 3l2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z"/>', you: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6"/>'};
  const who = (m, k) => (m.who || []).find(w => w.id === k), wby = (m, k) => { const w = who(m, k); return w ? `<em class="mnwho mnw-${w.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${WI[w.id] || ''}</svg>${esc(w.name)}</em>` : ''; }, wtag = (m, i) => wby(m, m.parts[i].by);
  const does = p => [['What the program does', p.pg], ['What AI does', p.ai], ['What you do', p.you]].filter(x => x[1]), pline = (m, i, attr, w, r, wait, sub) => line(attr, w, r, wait, sub, '', wtag(m, i));
  const feeds = (m, i) => inOrder(m, (m.parts[i].s === 'shared' ? m.parts[i].m : m.parts[i].r) || []), uses = (m, i) => inOrder(m, [...(m.parts[i].k || []), ...m.parts[i].u]);
  function part(id, bk, on) {      // one component, on the same three pages as a step of a feature (on = its relationship that is open)
    const m = M(), p = m && m.parts[id]; if (!p) return; const me = () => back(part, id, bk, on), key = 'c:' + id; if (RU === key) RU = '';
    const body = () => {
      const v = vw(), src = p.s === 'shared', o = OPENS[p.opens], x = waits(m, id), top = `<div class="mnme"><b>${esc(p.n)}</b><span>${esc(snum(m, id))}</span>${wtag(m, id)}</div>`, now = cnow(m, id);
      const h = v === 'flow' ? `<div class="fwc">${wdo(p.w)}${rul(p.i, key)}${id === 'monitor' ? '' : relsOf(m, id, on).join('')}</div>` + (does(p).length ? lbl('Who does it') + box(does(p).map(([w, t]) => flat(w, '', t)).join('') + (p.next ? flat('Could it be a program?', '', p.next) : '')) : '') + (p.tab || o ? lbl('Where you see it') + (o ? acts(line(`data-open="${p.opens}"`, o[0], p.tab || '')) : box(flat(p.tab, ''))) : '')
        : v === 'stat' ? how(m, id, now) + (src || x ? `<div class="fwm">${acts((x ? line(`data-imp="${esc(x.id)}"`, 'Every job, by item type', '') : '') + (src ? line(`data-src="${esc(id)}"`, 'Who uses it', plural(uses(m, id).length, 'component')) : ''))}</div>` : '')
        : pan(proved(m, id));
      return pages(v) + (v === 'flow' ? `<p class="mnnt">${esc(p.w.pu)}</p>` : '') + top + h;
    };
    const paint = () => { $('pbody').innerHTML = body(); };
    show(p.n, body(), bk, d => {
      if (d.fv) { PREF.set('monv', d.fv); on = RU = ''; paint(); return scrollTo(0, 0); } if (d.ru) { RU = RU === d.ru ? '' : d.ru; return paint(); } if (d.sh) return sheet(d.sh);
      if (d.rl) return hold($('pbody'), d.rl, () => { on = on === d.rl ? '' : d.rl; paint(); }); if (d.part) part(d.part, me()); else if (d.imp) imp(d.imp, me()); else if (d.src) source(d.src, me()); else if (d.open) VDOC.openPage(d.open, me()); else if (d.clr) toStep(d.clr);
    });
  }
  const proved = (m, i) => { const y = (m.proof || {})[i] || {}, p = m.parts[i]; return y.p ? part2('What is compared', 'mno', two(y.p)) + part2('When it stops', 'mnwa', two(y.e)) : part2('How it is checked', 'mno', two(p.c || p.you || 'No check of its own. Every screen is tested on each update.')); };      // Checks of a component
  const cnow = (m, i) => { const now = qnow(m, i), x = waits(m, i); return now.s === 'on' && x ? {s: 'wait', w: x.r, q: x.q} : now; };
  const fixOf = (m, i) => { const f = m.flows.find(f => f.fix && f.fix[i]); return f ? f.fix[i] : null; };
  const toStep = clr => { const [e, n] = clr.split('.'); PREF.set('mon', 'feat'); PREF.set('monf', e); PREF.set('monv', 'stat'); FK = n; ONLY = RU = ''; $('page').hidden || $('pclose').click(); tab(); const o = $('fway') && $('fway').querySelector('.me'); return o && o.scrollIntoView({block: 'center'}); };      // from a component to the step of Features where what waits is cleared
  function how(m, i, now, go) {      // Status of a component: how it stands, why it waits, what clears it, what it waits on and what it holds up; go = where a tapped row leads
    const x = fixOf(m, i), F = x && m.features.find(y => y.id === x[0]), s = F && F.steps[x[1] - 1], q = now.q, w = waits(m, i), ty = q && (q.by || []).filter(y => y.n), h = holds(m, AT[i]), rest = ty ? ty.slice(4).reduce((n, y) => n + y.n, 0) : 0, hot = now.s === 'wait', R = relsOf(m, i, '', null, go, 1);
    const why = !hot ? two(now.s === 'on' ? 'Nothing is waiting here.' : now.w) : ty && ty.length ? ty.slice(0, 4).map(y => two(y.t, num(y.n), 1)).join('') + (rest ? two('Other item types', num(rest), 1) : '') : s && s.w ? s.w.map(y => two(y[0], num(y[1]), 1)).join('') : two(now.w);
    return pan((q && !go ? `<div><p class="fwi fwn fw1"><b>${esc(q.done === q.of ? `All ${q.w}` : q.w[0].toUpperCase() + q.w.slice(1))}</b><span>${num(q.done)} of ${num(q.of)}</span></p>${barOf(q).replace('class="pgb"', `class="pgb${hot ? ' fwo' : ''}"`)}</div>` : '') + part2(hot ? 'Why it waits' : 'How it stands', 'mnwa', why) + (hot && w ? part2('What clears it', 'mno', two(w.fix)) : '') + tied(R))
      + (h || hot && s ? `<div class="fwm">${h ? box(h) : ''}${hot && s ? acts(line(`data-clr="${x[0]}.${x[1]}"`, `Go to ${F.name}, step ${x[1]}`, '', '', `${s.n}, in Features`)) : ''}</div>` : '');
  }

  // ---- Components: the seven steps ----
  const STEPS = m => m.steps.filter(s => s.id !== 'always'), works = (m, s) => s.parts.filter(i => m.parts[i].s !== 'documents' && m.parts[i].s !== 'shared');
  function listHTML(m) {
    const z = m.steps.find(s => s.id === 'always'), row = (s, k, w, sub) => line(`data-step="${esc(s.id)}"`, w, '', '', sub);      // how the app works: how it stands is on Status (user, 12/31/26)
    return acts(STEPS(m).map((s, k) => row(s, k, `${k + 1} · ${s.name}`, s.does)).join('')) + (z ? lbl(z.does) + acts(row(z, 0, z.name, z.parts.map(i => m.parts[i].n).join(', '))) : '');
  }
  function step(id, bk) {      // one step: what comes in (from the steps before it, and the RFI answers that come back from Update), what happens in order (2.1, 2.2), what it saves, what is next
    const m = M(), s = m && m.steps.find(x => x.id === id); if (!s) return; const A = STEPS(m), k = A.indexOf(s), P = m.parts, me = i => s.parts.includes(i), row = (i, w, sub) => pline(m, i, `data-part="${esc(i)}"`, w, P[i].s === 'shared' ? 'Shared' : '', '', sub);
    const doc = s.parts.filter(i => P[i].s === 'documents'), own = works(m, s), kept = s.parts.filter(i => P[i].s === 'shared'), inn = inOrder(m, own.flatMap(i => P[i].r).filter(i => !me(i))), from = A.map((x, j) => [x, j, inn.filter(i => x.parts.includes(i) && P[i].s !== 'documents')]).filter(x => x[2].length && (k < 0 || x[1] < k || x[0].id === 'update')), bks = inn.filter(i => P[i].s === 'documents'), nx = k < 0 ? null : A[k + 1] || A[1];
    show(k < 0 ? s.name : `${k + 1} · ${s.name}`, say(s.does)
      + (k >= 0 && doc.length + inn.length ? lbl('Comes in') + (doc.length ? acts(doc.map(i => pline(m, i, `data-part="${esc(i)}"`, P[i].n, '')).join('')) : box((bks.length ? flat('Your documents', '', bks.map(i => P[i].n).join(', ')) : '') + from.map(([x, j, l]) => flat(`From ${j + 1} · ${x.name}`, '', l.map(i => P[i].n).join(', '))).join(''))) : '')
      + lbl(k < 0 ? 'What runs' : 'What happens, in order') + acts(own.map((i, j) => row(i, k < 0 ? P[i].n : `${k + 1}.${j + 1} · ${P[i].n}`, P[i].d)).join(''))
      + (kept.length ? lbl('Saved as shared data') + acts(kept.map(i => row(i, P[i].n, P[i].d)).join('')) : '')
      + (nx ? lbl(A[k + 1] ? 'Next' : 'Back to') + acts(line(`data-step="${esc(nx.id)}"`, `${A.indexOf(nx) + 1} · ${nx.name}`, '', '', nx.does)) : ''), bk, d => { if (d.part) part(d.part, back(step, id, bk)); else if (d.step) step(d.step, bk); });
  }

  let WHO = '';      // the components of one kind alone: program, both, ai, you
  function compsHTML(m) {
    const w = who(m, WHO), P = m.parts, of = k => ORD(m).filter(i => P[i].by === k);
    return (m.who ? `<div class="chips mnwf" role="group" aria-label="Who does it">${[{id: '', name: 'All'}, ...m.who].map(x => `<button type="button" class="chip" data-who="${x.id}" aria-pressed="${x.id === WHO}">${esc(x.name)}${x.id ? ` ${of(x.id).length}` : ''}</button>`).join('')}</div>` : '')
      + `<p class="mnkey2">${w ? esc(w.does) : 'Tap a step to see its components.'}</p>`
      + (w ? m.steps.map(s => { const l = s.parts.filter(i => P[i].by === WHO); return l.length ? lbl(snum(m, l[0])) + acts(l.map(i => pline(m, i, `data-part="${esc(i)}"`, P[i].n, '', '', P[i].d)).join('')) : ''; }).join('') : listHTML(m));
  }
  const LK = m => { if (LK.m !== m) { LK.m = m; LK.l = Object.keys(m.words || {}).map(k => k.split('>')).filter(([a, b]) => m.parts[a] && m.parts[b] && stp(m, a) < stp(m, b)); } return LK.l; };      // the links that run on to a later step
  const ends = (m, i) => { const got = new Set(), go = x => LK(m).forEach(([a, b]) => { if (a === x && !got.has(b)) { got.add(b); go(b); } }); go(i); return inOrder(m, [...got].filter(x => m.parts[x].s === 'app')); };      // the features a component finally reaches

  // ---- Questions ----
  const AT = {lines: 'lines', requirements: 'checks', locations: 'places', sizes: 'sizes', planwalk_layout: 'drawn'};      // the components with a count, and the count (meas): the one their step of Features shows
  function qnow(m, i) {      // how one component of a question stands: {s: its word (ST), w: what is said, q: its count}
    const p = m.parts[i], q = AT[i] && meas(AT[i]);
    if (i === 'rfis') { const n = VDOC.revs().length; return {s: 'you', w: n ? `${plural(n, 'document')} imported` : 'None imported yet'}; }
    if (i === 'rfi_reader') { const t = VDOC.rdWait(); return t ? {s: 'wait', w: t} : {s: 'on', w: 'Nothing is waiting'}; }
    if (i === 'field_records') return VF.on() ? {s: 'ok', w: 'Saved on every device'} : {s: 'wait', w: 'On this phone only'};
    if (p.s === 'documents') return {s: 'you', w: 'You import it'};
    return q ? {s: q.done < q.of ? 'wait' : 'ok', w: q.done < q.of ? q.short : `All ${q.w}`, q} : {s: 'on', w: 'Nothing is waiting'};
  }
  function answer(m, f) {      // {at: where it stops (-1 = nowhere), t: Answers, Partly or Not yet, w: how far, q: its count}: counted where it has its home, nothing of its own
    const l = f.p.map(i => qnow(m, i)), at = l.findIndex(x => x.s === 'wait'), q = meas(f.st), none = f.st === 'rfis' && !VDOC.revs().length;
    return {at, l, q, t: none ? ['None yet', 'you'] : at < 0 ? ['Answers', 'ok'] : q && !q.done ? ['Not yet', 'ai'] : ['Partly', 'ai'], w: q ? q.done === q.of ? `All ${num(q.of)} ${q.w}` : `${num(q.done)} of ${num(q.of)} ${q.w}` : at < 0 ? l[0].w : l[at].w};
  }
  const asksHTML = m => `<p class="mnkey2">Tap a question to see where its answer comes from.</p><div class="qas">${m.flows.map((f, k) => { const a = answer(m, f); return `<button type="button" class="fwr" data-flow="${k}"><span class="mnno">${k + 1}</span><span class="fwb"><span class="fwh"><b>${esc(f.q)}</b>${tag(a.t)}</span><span>${esc(a.w)}</span>${a.q ? barOf(a.q).replace('class="pgb"', `class="pgb${a.at < 0 ? '' : ' fwo'}"`) : ''}<span class="qch">${f.p.map((i, n) => `${n ? ' → ' : ''}${n === a.at ? `<em><span class="sr">Stops at </span>${esc(nm(m, i))}</em>` : `<i>${esc(nm(m, i))}</i>`}`).join('')}</span></span></button>`; }).join('')}</div>`;
  const holds = (m, st) => {      // what a count of Plan Walk holds beside the items that get a diagram, so two true counts do not look like a difference
    const c = m.counted, x = c && c.names.map(w => w.toLowerCase()).join(', '); if (!c || !c.other) return '';
    return st === 'sizes' ? flat('What it counts', num(c.place + c.other), `${num(c.place)} of the ${num(c.list)} items that get a diagram, and ${c.other} that get none: ${x}.${c.no ? ` ${c.no} more have no station on the plans yet.` : ''}`) : st === 'from' || st === 'drawn' ? flat('What it counts', num(c.loc + c.oloc), `${num(c.loc)} located items that get a diagram, and ${c.oloc} that get none: ${x}.`) : ''; };
  let QK = '', QR = '';      // the component of the question that is open, by its place, the same on the three pages; its relationship that is open
  function flow(k, bk) {      // one question, on the three pages of a feature
    const m = M(), f = m && m.flows[k]; if (!f) return; const a = answer(m, f); QK = String((a.at < 0 ? 0 : a.at) + 1); QR = RU = '';
    const paint = keep => { const y = $('pbody').scrollTop; $('pbody').innerHTML = askHTML(m, f); if (keep) $('pbody').scrollTop = y; rails($('qway')); };
    show(f.q, askHTML(m, f), bk, d => {
      const me = () => setTimeout(() => { const q = QK, r = QR; flow(k, bk); QK = q; QR = r; paint(); const o = $('qway').querySelector('.me'); if (o) o.scrollIntoView({block: 'center'}); }, 0);      // back from a component: the same step is still open
      if (d.fv) { PREF.set('monv', d.fv); QR = RU = ''; return paint(); } if (d.fk) { QK = QK === d.fk ? '' : d.fk; QR = RU = ''; return paint(1); } if (d.ru) { RU = RU === d.ru ? '' : d.ru; return paint(1); } if (d.sh) return sheet(d.sh);
      if (d.rl) return hold($('pbody'), d.rl, () => { QR = QR === d.rl ? '' : d.rl; paint(1); }); if (d.rk) { QK = d.rk; QR = RU = ''; paint(1); const o = $('qway').querySelector('.me'); o.scrollIntoView({block: 'center'}); return o.focus({preventScroll: true}); }
      if (d.clr) return toStep(d.clr);
      if (d.part) return part(d.part, me);
    }); rails($('qway'));
  }
  function askHTML(m, f) {
    const v = vw(), A = answer(m, f), k = QK ? +QK - 1 : -1, id = f.p[k], I = id ? feeds(m, id) : [], O = id ? uses(m, id) : [], last = m.parts[f.p[f.p.length - 1]], arr = '<p class="fwa" aria-hidden="true">↓</p>', by = i => (m.proof || {})[i] || {}, near = l => [...l.filter(i => f.p.includes(i)), ...l.filter(i => !f.p.includes(i))];
    const go = j => f.p.includes(j) ? `data-rk="${f.p.indexOf(j) + 1}"` : '', key = 'q:' + id;
    const open = (i, now) => {
      if (v === 'flow') return pan(wdo(m.parts[i].w) + rul(m.parts[i].i, key) + relsOf(m, i, QR, near, go).join(''), 'fwq') + `<div class="fwm">${acts(line(`data-part="${esc(i)}"`, 'About this component', ''))}</div>`;
      return v === 'chk' ? pan(proved(m, i)) : how(m, i, now, go);
    };
    const top = v === 'flow' ? ['Where you see the answer', last.tab ? `${last.n}, on ${last.tab}` : last.n] : v === 'stat' ? [A.w, A.at < 0 ? 'Nothing is waiting' : `Stops at ${nm(m, f.p[A.at])}`] : ['Every step the app does is checked', 'An update that fails one is stopped or taken back'];
    return pages(v) + `<p class="mnkey2">${id && v === 'flow' ? '<span><i class="mni"></i>Predecessor</span><span><i class="mnn"></i>Selected</span><span><i class="mno"></i>Successor</span>' : VW.find(x => x[0] === v)[2]}</p>`
      + `<div class="fw${v === 'flow' ? ' fwl' : ''}" id="qway"><div class="fwe"><b>${esc(top[0])}</b><span>${esc(top[1])}</span></div>${f.p.map((i, n) => { const p = m.parts[i], now = A.l[n], q = now.q, c = n === k ? ' me' : v !== 'flow' ? '' : QR && QR !== i ? '' : O.includes(i) ? ' out' : I.includes(i) ? ' in' : '', y = by(i), t = v === 'flow' ? wtag(m, i) : tag(v === 'stat' ? ST[now.s] : y.p ? y.t ? ['Each update', 'run'] : ['Each run', 'run'] : ['You', 'you']);
        return `${arr}<button type="button" class="fwr${c}" data-fk="${n + 1}" aria-expanded="${n === k}"><span class="mnno">${n + 1}</span><span class="fwb"><span class="fwh"><b>${esc(nm(m, i))}</b>${t}</span><span${v === 'stat' && n === A.at ? ' class="fwst"' : ''}>${esc(v === 'flow' ? p.w.pu : v === 'chk' ? p.c || 'You import it. Nothing changes what it says.' : n === A.at ? `The answer stops here: ${now.w}` : now.w)}</span>${v === 'stat' && q ? `<span class="fws">${num(q.done)} of ${num(q.of)}</span>${barOf(q).replace('class="pgb"', `class="pgb${now.s === 'ok' ? '' : ' fwo'}"`)}` : ''}</span></button>${n === k ? open(i, now) : ''}`; }).join('')}</div>`;
  }

  // ---- Relationships ----
  // The same list everywhere (user, 12/31/26: "I want to see the full relationship first like how it is shown with a list format and then when i click it shows me this breakdown for any relationship i choose to
  // select"; "knowing whether each predecessor or sucessor is a program, AI, or AI use"; "Proceed with this design implementation"): Predecessors, then Successors, each with who does it and what passes. How much
  // waits stands on Status alone, under It waits on and It holds up (tied; user, 12/31/26: "The workflow is simply for seeing how the system operates"); a tapped one opens under itself: who gives what to whom, what it does, without it, how AI is used, and a way to the other end. One open at a time. The words and the real value come
  // from tools/monitor/relations.json, one entry for each relationship, so it reads the same from both sides.
  // x = {k: its key, n: its name, by, p: what passes, wt: what waits, from, to, d, w: without it, v: the real value, ai, an: where AI is used, go: [attribute, name]}
  const relList = (m, l, on) => l.map(x => `<div class="mr${x.k === on ? ' op' : ''}"><button type="button" class="mrt" data-rl="${esc(x.k)}" aria-expanded="${x.k === on}"><span class="mrn"><b>${esc(x.n)}</b>${wby(m, x.by)}</span><span class="mrp"><span>${esc(x.p)}</span></span></button>${x.k === on ? relOne(x) : ''}</div>`).join('');
  function rels(m, c, l, on, no) {      // no = what is said when there is none
    const cnt = (m.who || []).map(w => [l.filter(x => x.by === w.id).length, w.name]).filter(x => x[0]).map(x => x.join(' ')).join(', ');
    return l.length ? `<div class="mrg ${c}"><p class="mrh"><b>${c === 'mni' ? 'Predecessors' : 'Successors'}</b><span>${cnt}</span></p><div class="mrb">${relList(m, l, on)}</div></div>` : `<div class="mrg ${c}"><p class="mrh"><b>${c === 'mni' ? 'Predecessors' : 'Successors'}</b><span>${no}</span></p></div>`;
  }
  const relOne = x => `<div class="mrx"><div class="mrv" role="img" aria-label="${esc(`${x.from} gives ${x.to}: ${x.v || x.p}`)}"><span>${esc(x.from)}</span><i>→</i><span class="mrm">${esc(x.v || x.p)}</span><i>→</i><span>${esc(x.to)}</span></div><p class="mrq">What it gives</p><p>${esc(x.d)}</p><p class="mrq mnwa">Without it</p><p>${esc(x.w)}</p>${x.ai ? `<p class="mrq mrai">How AI is used${x.an ? ` in ${esc(x.an)}` : ''}</p><p>${esc(x.ai)}</p>` : ''}${x.go ? `<button type="button" class="mrgo" ${x.go[0]}>Open ${esc(x.go[1])}${GO}</button>` : ''}</div>`;
  function hold(box, k, f) {      // draws again and keeps the tapped one where the finger is: the one above it may have closed
    const at = () => [...box.querySelectorAll('[data-rl]')].find(b => b.dataset.rl === k), a = at(), y = a && a.getBoundingClientRect().top; f(); const b = at(), sc = box.id === 'pbody' ? box : window;
    if (b && a) { sc.scrollBy(0, b.getBoundingClientRect().top - y); b.focus({preventScroll: true}); }
  }
  const lacks = st => { const q = meas(st); return q && q.done < q.of ? q.short || `${num(q.of - q.done)} with no diagram` : ''; };
  function relsOf(m, id, on, set, go, raw) {      // a component: [what comes before it, what comes after it], drawn, or raw as two lists. set = the order they stand in (a question puts its own components first), go = where Open leads
    const W = m.words || {}, E = m.rel || {}, P = m.parts, wt = (a, b) => { const x = waits(m, a) || P[b].s === 'shared' && waits(m, b); return x && !x.you && x.q ? x.r : ''; }, q = set || (l => l);
    const one = (i, a, b) => { const k = `${a}>${b}`, e = E[k] || {}; return {k: i, n: nm(m, i), by: P[i].by, p: W[k] || '', wt: wt(a, b), from: nm(m, a), to: nm(m, b), d: e.d, w: e.w, v: e.v, ai: P[i].ai, an: nm(m, i), go: [go && go(i) || `data-part="${esc(i)}"`, nm(m, i)]}; };
    if (raw) return id === 'monitor' ? [[], []] : [feeds(m, id).map(i => one(i, i, id)), uses(m, id).map(i => one(i, id, i))];
    return id === 'monitor' ? ['', ''] : [rels(m, 'mni', q(feeds(m, id)).map(i => one(i, i, id)), on, 'None. It starts here.'), rels(m, 'mno', q(uses(m, id)).map(i => one(i, id, i)), on, 'None. You see it here.')];      // Monitor looks at every component, so a list of its own would say nothing
  }
  const tied = ([A, B]) => { const l = (t, c, x) => { const y = x.filter(q => q.wt); return y.length ? part2(t, c, y.map(q => `<button type="button" class="fwi fwn fwh2" ${q.go ? q.go[0] : 'disabled'}><b>${esc(q.to2 || q.n)}</b><span>${esc(q.wt)}</span></button>`).join('')) : ''; }; return l('It waits on', 'mni', A) + l('It holds up', 'mno', B); };      // Status: the relationships something waits on, each with how much
  // What it does, in one real example, and the rules it follows, folded each time a step is opened (user, 12/31/26: "Make the rules to follow list foldable but the what it does feature and predecessors and
  // sucessors automatically visible when a component is clicked on"). Words and values: tools/monitor/concepts.json, concepts.py. A sheet that is named opens at its callout.
  let RU = '';      // the step or component whose rules are unfolded
  const lnk = (t, s) => Object.entries(s || {}).reduce((h, [c, b]) => h.replace(new RegExp(`(^|[^\\w-])${c}(?![\\w-])`), (q, a) => `${a}<button type="button" class="wds" data-sh="${esc(c)}|${b ? b.join(',') : ''}" aria-label="Open sheet ${esc(c)}">${esc(c)}</button>`), esc(t));
  const wdo = x => `<div class="wd"><p class="mrh"><b>What it does</b></p><div class="mrb">${[['In', lnk(x.in, x.s)], ['Does', esc(x.does)], ['Out', lnk(x.out, x.s)]].map(([k, h]) => `<div class="wdr${k === 'Out' ? ' wdo' : ''}"><span>${k}</span><p>${h}</p></div>`).join('')}</div></div>`;
  const rul = (l, k) => l && l.length ? `<div class="mrg"><div class="mrb"><button type="button" class="rub" data-ru="${esc(k)}" aria-expanded="${RU === k}"><b>Rules it follows</b><span>${l.length}</span><i aria-hidden="true"></i></button>${RU === k ? `<ol class="rul">${l.map(w => `<li>${esc(w)}</li>`).join('')}</ol>` : ''}</div></div>` : '';
  // ---- Process: how a step works, drawn ----
  // The page of a step (user, 1/1/27: "Seeing these drawings of how each componenet works would be extrmely helpfull to monitoring components"; "Always make the Process dropdown after the input and output and then
  // put the predecessors and sucessors following in that order"; "implement this recommended design proposal you gave me"): four rows, Input and Output (open at first), Process, Predecessors, Successors. A row stays
  // as he leaves it, on every step. A rule stands under the drawing where it holds, a test on Checks, so nothing is said twice. Project setup has it; the other features and Field Answers follow after his look at it,
  // and keep What it does and Rules it follows until then. The drawings are data, never typed here: tools/monitor/process.json, filled in and checked by concepts.py (steps, undrawn). pict() draws the eight kinds.
  const RO = () => PREF.get('monr', 'io').split(' '), turn = k => { const o = RO(); PREF.set('monr', (o.includes(k) ? o.filter(x => x !== k) : [...o, k]).join(' ')); };
  const fold = (k, n, c, h, cl = '') => { const o = RO().includes(k); return `<div class="mrg ${cl}"><div class="mrb"><button type="button" class="rub" data-ro="${k}" aria-expanded="${o}"><b>${n}</b><span>${c}</span><i aria-hidden="true"></i></button>${o ? `<div class="pqo">${h()}</div>` : ''}</div></div>`; };
  const folds = (m, [A, B], no) => [['pre', 'Predecessors', A, 'mni', 'None. It starts here.'], ['suc', 'Successors', B, 'mno', no]].map(([k, n, l, c, t]) => fold(k, n, l.length || 'None', () => l.length ? relList(m, l, ONLY) : `<p class="pqs">${t}</p>`, c)).join('');
  const inout = s => fold('io', 'Input and Output', '', () => [['Input', s.in], ['Output', s.out]].map(([k, t]) => `<div class="wdr pqw${k === 'Output' ? ' wdo' : ''}"><span>${k}</span><p>${lnk(t, s.s)}</p></div>`).join(''));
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
  let PN = {k: '', i: 0};      // the drawing that is open, and of which step
  function process(f, k) {      // the row Process: one drawing at a time, and the way to all of them; the others lie unseen under it, so the row is as tall as its tallest drawing and Next never moves under the finger
    const l = f.steps[+k - 1].pr, i = PN.k === `${f.id}:${k}` ? Math.min(PN.i, l.length - 1) : 0;
    return fold('pro', 'Process', plural(l.length, 'drawing'), () => `<div class="pqk">${pone(l[i], k, i)}${l.map((q, n) => n === i ? '' : `<div class="pqz" aria-hidden="true" inert>${pone(q, k, n).replace(/ data-sh="[^"]*"/, '')}</div>`).join('')}</div>` + (l.length > 1 ? `<div class="pqv"><button type="button" data-q1="${i - 1}"${i ? '' : ' disabled'}>Back</button><span role="img" aria-label="Drawing ${i + 1} of ${l.length}">${l.map((_, n) => `<i${n === i ? ' class="on"' : ''}></i>`).join('')}</span><button type="button" data-q1="${i + 1}"${i < l.length - 1 ? '' : ' disabled'}>Next</button></div>` : '') + `<button type="button" class="mrgo pqall" data-q2="1">See all on one page${GO}</button>`);
  }
  function seeAll(fid, k, whole) {      // every drawing of the step on one page, or of the whole feature, step by step
    const f = M().features.find(x => x.id === fid), grid = n => `<div class="pqg">${f.steps[n - 1].pr.map((q, i) => pone(q, n, i)).join('')}</div>`, name = w => w ? f.name : `${k} ${f.steps[+k - 1].n}`;
    const body = w => `<div class="seg pg2 mnsv" role="group" aria-label="Which drawings">${[['', 'This step'], ['1', 'Whole feature']].map(([v, t]) => `<button type="button" data-q3="${v}" aria-pressed="${!!v === !!w}">${t}</button>`).join('')}</div>` + (w ? f.steps.map((s, n) => lbl(`${n + 1} ${s.n}`) + grid(n + 1)).join('') : grid(+k));
    show(name(whole), body(whole), () => setTimeout(tab, 0), d => { if (d.sh) return sheet(d.sh); if (d.q3 !== undefined) { $('pt').textContent = name(d.q3); $('pbody').innerHTML = body(d.q3); $('pbody').scrollTop = 0; } });
  }
  function keep(b, q, f) {      // draws again and keeps the button under the finger: one drawing is taller than the next
    const y = b.getBoundingClientRect().top, next = /Next/.test(b.textContent); f(); const l = [...$('mnlist').querySelectorAll(q)], c = l[next ? 1 : 0]; if (!c) return; scrollBy(0, c.getBoundingClientRect().top - y); (c.disabled ? l[next ? 0 : 1] : c).focus({preventScroll: true});
  }
  const sheet = d => { const [c, b] = d.split('|'); return VF.openAt(c, b ? b.split(',').map(Number) : null); };
  const pages = v => `<div class="seg pg2 pg3 mnsv" role="group" aria-label="Page">${VW.map(x => `<button type="button" data-fv="${x[0]}" aria-pressed="${x[0] === v}">${x[1]}</button>`).join('')}</div>`;

  // ---- Features (the first tab) ----
  // Every feature has the same three pages, one step under the other in the order they run (user, 12/31/26: "I want the design of every feature created in this application like the 3 ones we just reffered to do have
  // this kind of design"; "Change the name to "Workflow" and "Status" for monitoring these features"; "simply just put the feature tab as the first tab before app system"; "Proceed with this design implementation"):
  //   Workflow   how it works, and nothing of how it stands (user, 12/31/26: "statusing of relationships and components should strictly be in the status section not in the workflow section"): a tapped step shows
  //              Input and Output, Process (drawn), then its Predecessors and Successors, each a row that folds (Project setup since 1/1/27; the others still What it does, Rules it follows and the two lists); a tapped one opens its breakdown
  //   Status     where it stands: a tapped step shows why it waits and what clears it, with the builder's own Start, what it waits on, what it holds up and what its program counted
  //   Checks     whether the result can be trusted: a tapped step shows what is compared and when it stops
  // A new feature is one entry under features in tools/monitor/app_system.json; nothing is drawn for it here.
  const VW = [['flow', 'Workflow', 'Tap a step to see how it works.'], ['stat', 'Status', 'Tap a step to see why it waits and what clears it.'], ['chk', 'Checks', 'Tap a step to see what is compared and when it stops.']], vw = () => (VW.find(x => x[0] === PREF.get('monv', 'flow')) || VW[0])[0];
  const FE = m => m.features.find(f => f.id === PREF.get('monf', '')) || m.features[0], signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n), num = n => n.toLocaleString('en-US');
  let FK = '', ONLY = '';      // the step that is open, the same on the three pages; the one connection that is lit alone
  const ST = {ok: ['Done', 'ok'], wait: ['Waiting', 'ai'], you: ['You', 'you'], no: ['Not run', 'you'], run: ['Working', 'run'], on: ['Ready', 'ok']}, tag = ([w, c]) => `<em class="mnwho mnw-${c}">${esc(w)}</em>`;
  const came = () => VDOC.suImports().some(x => x.g !== 'rfi'), held = () => VDOC.suHeld(), fresh = () => VDOC.suNew();
  function fnow(f, s, n) {      // how one step stands: {s: its word (ST), w: what is said, q: its count, r: the count in words}. Counted where it has its home: meas, the trial run, the lists of Project setup, Plan Walk's own steps
    const q = meas(s.st === 'live' ? 'lines' : s.st), P = PROJ && PROJ.planwalk, su = f.id === 'setup' ? VDOC.suStatus()[0] : '', at = /^Step (\d+)/.exec(su);
    if (at && +at[1] === n) return {s: 'run', w: 'The program is here now'};
    if (s.st === 'files' && fresh().length) return {s: 'you', w: `${plural(fresh().length, 'page')} not in your plan set`};
    if (s.st === 'govern' && held().length) return {s: 'you', w: `${plural(held().length, 'sheet')} not applied`};
    if (s.st === 'callouts') { const n = wrongs(), c = s.ct; return n ? {s: 'wait', w: `${plural(n, 'row')} marked wrong on the spot check`} : c[0] < c[1] ? {s: 'wait', w: `${num(c[1] - c[0])} not settled`, q: {done: c[0], of: c[1]}, r: `${num(c[0])} of ${num(c[1])} callouts saved`} : {s: 'ok', w: s.l, q: {done: c[0], of: c[1]}}; }      // from every sheet that locates items
    if (s.st === 'changed') { const a = VDOC.affAll().n; return a ? {s: 'wait', w: `${plural(a, 'diagram')} to make again`} : came() ? {s: 'ok', w: s.l} : {s: 'no', w: s.no}; }
    if (s.st === 'hand') return !came() ? {s: 'no', w: s.no} : su === 'Up to date' ? {s: 'ok', w: s.l} : {s: 'wait', w: su};
    if (s.st === 'from') { const d = meas('drawn'); return {s: 'ok', w: s.l, r: d ? `${num(d.of)} located` : ''}; }
    if (s.st === 'walk') { const w = P && (P.steps || []).find(y => y[1] === 'now'); return w ? {s: 'you', w: w[0]} : {s: 'ok', w: s.l}; }
    if (!q) return s.tr ? {s: s.tr[0] === s.tr[1] ? 'ok' : 'wait', w: s.tr[0] === s.tr[1] ? s.l : `${num(s.tr[1] - s.tr[0])} differ`, q: {done: s.tr[0], of: s.tr[1]}} : {s: 'ok', w: s.l};
    const left = q.done < q.of; return {s: left ? 'wait' : 'ok', w: s.z ? `${plural(s.z, 'item')} stop${s.z === 1 ? 's' : ''} here` : left ? q.short : s.l, q, r: s.st === 'values' ? `${q.done} of ${q.of} item types` : ''};
  }
  function moved(v) {      // what moved since the day it is compared with; a count that went down says which item types and why, so it does not look like lost work
    if (!v) return ''; const by = (v.by || []).slice(0, 4).map(([t, n]) => `${t} ${signed(n)}`).join(', ') + ((v.by || []).length > 4 ? ` and ${v.by.length - 4} more` : ''), was = v.was && v.was !== v.is ? `Counted for ${v.was} items then, ${v.is} now.` : '';
    return flat(`Since ${v.since}`, v.n ? signed(v.n) : 'No change', [v.t || '', by, was].filter(Boolean).join(' · ').replace(/\. · /g, '. '), v.n < 0);
  }
  const jobBox = st => { const q = meas(st), b = q && q.k >= 0 && q.done < q.of ? VDOC.bestJob(q.k) : null; return b ? `<div class="acts mnjb" data-ty="${esc(b.type)}">${b.row}</div>` : ''; };      // the job that moves the most items at this step, with the builder's own Start
  // The rules of a step of Project setup, and what its program counted: projects/<id>/setup.json, proc (tools/setup/setup.py, PROC, CNT and process), whose steps stand in the same order as here. The steps of the
  // other features have theirs in tools/monitor/concepts.json.
  const PRC = (f, n) => { const u = f.id === 'setup' && PROJ && PROJ.setup, x = u && u.proc && u.steps[n - 1]; return x ? u.proc[x.k] : null; }, wrongs = () => (spotL() || []).reduce((n, g) => n + g.r.filter(x => x.v === 'w').length, 0);
  // The spot check: 30 rows of each sheet group, picked by tools/stations/printed.py (spots), each beside the place on its sheet it was read from. Right or Wrong goes into the shared record
  // (app/field.js, spotPut). The program never grades itself: a wrong one is said on Status and Checks until the program is put right and the row reads differently, which gives it another key.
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

  const ender = (f, i) => i[0] === 'e' ? f.ends[+i[1]] : i[0] === 'a' ? f.also[+i[1]] : null, fname = (f, k) => k === 'in' || k === 'out' ? f[k][0] : ender(f, k) ? ender(f, k).name : `${k} ${f.steps[+k - 1].n}`;
  const pan = (h, c) => `<div class="fwp${c ? ' ' + c : ''}">${h}</div>`, part2 = (t, c, h) => `<div><p class="fwt ${c}">${t}</p>${h}</div>`, two = (t, s, n) => `<p class="fwi${n ? ' fwn' : ''}"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</p>`;
  function tiesOf(f, k) {      // what comes before a box of a feature and what comes after it: two lists
    const m = M(), S = (f, i) => f.steps[+i - 1], F = id => m.features.find(x => x.id === id), end = i => ender(f, i), short = i => i > 0 ? S(f, i).n : end(i) ? end(i).name : f[i][0];
    const wt = (a, e) => { if (e.wn !== undefined) return e.wn ? `${num(e.wn)} not settled` : ''; if (e.wt) return lacks(e.wt); const g = a > 0 ? [f, a] : a === 'in' && e.at ? [F(e.at[0]), e.at[1]] : null; if (!g) return ''; const s = S(...g), w = fnow(g[0], s, +g[1]); return w.s !== 'wait' && w.s !== 'you' ? '' : s.z ? `${num(s.z)} waiting` : w.w; };
    const one = (i, r) => {      // i = the other end, r = [from, to, what passes, its words]
      const e = r[3] || {}, far = e.at && (i === 'in' || i === 'out'), x = far ? S(F(e.at[0]), e.at[1]) : i > 0 ? S(f, i) : end(i) || {by: (f.who || {})[i]}, n = x.n || x.name || short(i), side = j => j === i && e.at && !end(i) ? n : short(j);
      return {k: i, n: fname(f, i), to2: far ? `${n}, ${F(e.at[0]).name}` : '', by: x.by, p: r[2], wt: wt(r[0], e), from: side(r[0]), to: side(r[1]), d: e.d, w: e.w, v: e.v, ai: x.ai, an: i[0] === 'e' ? '' : n, go: far ? [`data-rg="${e.at.join(':')}"`, `${n} in ${F(e.at[0]).name}`] : x.part ? [`data-part="${esc(x.part)}"`, `${m.parts[x.part].n} in Field Answers`] : i === 'in' || i === 'out' ? null : [`data-rg="${f.id}:${i}"`, n]};
    };
    return [f.r.filter(x => x[1] === k).map(x => one(x[0], x)), f.r.filter(x => x[0] === k).map(x => one(x[1], x))];
  }
  function links(f, k) {      // Workflow: what the open step does, its rules, then the full list of what comes before it and what comes after it; the tapped one opens under itself, and its line stays alone
    const m = M(), e = ender(f, k), s = k > 0 && f.steps[+k - 1], [A, B] = tiesOf(f, k), c = s && PRC(f, +k);
    if (f.steps.every(x => x.pr)) return pan((e ? `<p class="fwsay">${esc(e.d)}</p>` : '') + (s ? inout(s) + process(f, k) : '') + folds(m, [A, B], 'None in this feature.'), 'fwq');
    return pan((e ? `<p class="fwsay">${esc(e.d)}</p>` : '') + (s ? wdo(s) + rul(c ? c.p : s.rules, `${f.id}:${k}`) : '') + rels(m, 'mni', A, ONLY, 'None. It starts here.') + rels(m, 'mno', B, ONLY, 'None in this feature.'), 'fwq');
  }
  function stand(m, f, s, now) {      // Status: why the open step waits and what clears it
    const h = s.st === 'govern' ? held() : [], x = s.imp && waits(m, s.imp), none = now.s === 'no', job = f.id === 'builder' && s.z ? jobBox(s.st) : '';
    const W = s.st === 'files' ? fresh() : [];
    const why = W.length ? W.slice(0, 5).map(q => `<button type="button" class="fwi" data-hl="${esc(q.id)}"><b>${esc(q.x.code || (q.x.no ? 'Sheet ' + q.x.no : 'Page ' + q.x.page))}</b><span>${esc(q.x.why)}</span></button>`).join('') : h.length ? h.slice(0, 5).map(q => `<button type="button" class="fwi" data-hl="${esc(q.id)}"><b>${esc(q.x.code || 'Sheet ' + q.no)}</b><span>${esc(q.x.why)}</span></button>`).join('') : (now.s === 'wait' || now.s === 'you' || s.wl) && s.w ? s.w.map(y => two(y[0], num(y[1]), 1)).join('') + (s.wf ? two(s.wf) : '') : none ? two(s.no) : now.s === 'you' ? two(now.w) : now.s === 'wait' ? two(now.w) : two('Nothing is waiting.');
    const clr = none ? two('Import one real document', 'You') : now.s === 'ok' ? '' : job + (x ? two(x.fix, job ? '' : 'Builder') : '') + (s.clr || []).map(y => two(y[0], y[1])).join('');
    const n = f.steps.indexOf(s) + 1, c = PRC(f, n), T = tied(tiesOf(f, String(n)));
    return pan(part2(now.s === 'ok' && s.wl ? s.wl : 'Why it waits', 'mnwa', why) + (clr ? part2('What clears it', 'mno', clr) : '') + T + (c && c.n ? part2('What the program counted', 'mnpg', c.n.map(y => two(y[0], y[1], 1)).join('')) : '')) + (s.mv || s.x || x || f.id === 'planwalk' && holds(m, s.st) ? `<div class="fwm">${s.mv || s.x || f.id === 'planwalk' && holds(m, s.st) ? box((f.id === 'planwalk' ? holds(m, s.st) : '') + moved(s.mv) + (s.x ? s.x[1].filter(y => y[1]).map(y => flat(y[0], num(y[1]), s.x[0])).join('') : '')) : ''}${x ? acts(line(`data-imp="${esc(x.id)}"`, 'Every job, by item type', '') + (s.un ? line('data-open="noitem"', 'Begin or End with no item', s.un[0][1] ? '' : num(s.un.reduce((n, y) => n + y[1], 0)), s.un[0][1] ? num(s.un[0][1]) : '', s.un[0][1] ? 'Callouts that may be an item that is not listed' : 'Each names an edge, a removal or nothing') : '')) : ''}</div>` : '');
  }
  function proof(f, s, n) {      // Checks: what is compared and when it stops; on Stations on every sheet also that the counts add up, and the spot check
    const p = PRC(f, n), L = s.st === 'callouts' && spotL(), c = g => L.reduce((q, y) => q + y.r.filter(g).length, 0), bad = L ? wrongs() : 0;
    return pan(part2('What is compared', 'mno', two(s.p)) + (p && p.sum ? part2('Counts add up', 'mno', [['Stations found', p.sum[0]], ['In the saved rows', p.sum[1]], ['In callouts not settled', p.sum[2]], ['Not a callout', p.sum[3]]].map(x => two(x[0], x[1], 1)).join('')) : '') + part2('When it stops', 'mnwa', two(s.e)))
      + (L ? `<div class="fwm">${acts(line('data-spot="1"', 'Spot check', bad ? '' : `${c(z => z.v)} of ${c(() => 1)}`, bad ? `${bad} wrong` : '', 'Compare saved rows with their sheets') + line('data-open="stations"', 'See the stations', ''))}</div>` : '');
  }
  function ftop(m, f, v) {      // the box above the steps: [what it says, one line under it]
    if (v === 'flow') return f.in;
    if (v === 'chk') { const t = f.steps.filter(s => s.tr), d = t.filter(s => s.tr[0] !== s.tr[1]).length; return t.length ? [d ? `${plural(d, 'check')} found a difference` : 'Every check passed on the last trial run', `${f.at} · your stored documents read again and compared`] : ['Checked each time it runs', 'No trial run of its own yet']; }
    if (f.id === 'setup') { const [t] = VDOC.suStatus(), x = VDOC.suImports().find(y => y.g !== 'rfi'); return !came() && t === 'Up to date' ? ['Ready for its first import', `Stored documents read again on ${f.at}`] : [held().length ? `${plural(held().length, 'sheet')} not applied` : t, x ? `Last import: ${x.name || 'document'}` : '']; }
    if (f.id === 'builder') { const q = meas('built'), z = f.steps.filter(s => s.z).sort((a, b) => b.z - a.z)[0]; return f.left ? [`${num(f.left)}${q ? ` of ${num(q.of)}` : ''} items have no diagram yet`, z ? `Most stop at ${z.n}: ${plural(z.z, 'item')}` : ''] : ['Every item has its diagram', '']; }
    const q = meas('drawn'), P = PROJ && PROJ.planwalk; if (f.id === 'planwalk') return [q ? `${num(q.done)} of ${num(q.of)} located items are drawn` : 'No count yet', P && P.stretches.length ? `Ready to walk: ${P.stretches.map(x => x.name).join(', ')}` : ''];
    const n = f.steps.filter((s, k) => !['ok', 'no'].includes(fnow(f, s, k + 1).s)).length; return [n ? `${plural(n, 'step')} waiting` : 'Nothing is waiting', ''];
  }
  function fend(m, f, v) {      // the box under the steps: where it goes; the best next step; the trial run
    const end = (t, s) => `<div class="fwe"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
    if (v === 'flow') return ''; if (v === 'chk') return f.steps.some(s => s.tr) ? acts(line('data-ftr="1"', 'Trial run', '', '', 'Each count, side by side')) : '';
    const z = f.steps.filter(s => s.z).sort((a, b) => b.z - a.z)[0], job = z ? jobBox(z.st) : '', y = f.steps.map((s, k) => [s, fnow(f, s, k + 1)]), no = y.find(x => x[1].s === 'no'), you = y.find(x => x[1].s === 'you'), wait = y.find(x => x[1].s === 'wait'), x = wait && wait[0].imp && waits(m, wait[0].imp);
    return lbl('Best next step') + (job || (you ? end(`${you[0].n}: ${you[1].w}`, 'You') : no ? end('Import one real document', 'You · Documents, Import documents') : x ? end(`${wait[0].n}: ${x.fix}`, 'Builder') : end('Nothing to do', ''))) + lbl('') + acts(line(`data-open="${esc(f.opens)}"`, `Open ${OPENS[f.opens][0]}`, ''));
  }
  function featsHTML(m) {
    const f = FE(m), v = vw(), hint = VW.find(x => x[0] === v)[2], k = FK && (FK > 0 ? f.steps[+FK - 1] : v === 'flow' && (FK === 'in' || FK === 'out' || (FK[0] === 'e' ? f.ends : f.also || [])[+FK[1]])) ? FK : '', T = ftop(m, f, v), A = new Set(), B = new Set(), arr = '<p class="fwa" aria-hidden="true">↓</p>';
    if (k && v === 'flow') f.r.forEach(x => { if (x[1] === k && (!ONLY || ONLY === x[0])) A.add(x[0]); if (x[0] === k && (!ONLY || ONLY === x[1])) B.add(x[1]); });
    const cl = i => `${i === k ? ' me' : ''}${A.has(i) ? ' in' : ''}${B.has(i) ? ' out' : ''}`, end = (i, t, s) => v === 'flow' ? `<button type="button" class="fwe${cl(i)}" data-fk="${i}" aria-expanded="${i === k}"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</button>${i === k ? links(f, i) : ''}` : `<div class="fwe"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
    const row = (s, n) => {
      const i = String(n + 1), w = v === 'stat' ? fnow(f, s, n + 1) : null, q = w && w.q, r = v === 'chk' ? (s.st === 'callouts' && wrongs() ? [`${wrongs()} wrong`, 'ai'] : s.tr ? s.tr[0] === s.tr[1] ? ['Passed', 'ok'] : ['Differs', 'ai'] : s.no ? ['Not run', 'you'] : s.by === 'you' ? ['You', 'you'] : ['Each run', 'run']) : null;
      return `<button type="button" class="fwr${cl(i)}" data-fk="${i}" aria-expanded="${i === k}"><span class="mnno">${i}</span><span class="fwb"><span class="fwh"><b>${esc(s.n)}</b>${v === 'flow' ? wby(m, s.by) : tag(w ? ST[w.s] : r)}</span><span>${esc(v === 'flow' ? s.pu : w ? w.w : s.c)}</span>`
        + (v === 'flow' ? '' : w ? (w.r || q ? `<span class="fws">${esc(w.r || `${num(q.done)} of ${num(q.of)}`)}</span>` : '') + (q ? barOf(q).replace('class="pgb"', `class="pgb${w.s === 'ok' ? '' : ' fwo'}"`) : '') : s.tr ? `<span class="fws">${num(s.tr[0])} of ${num(s.tr[1])} ${esc(s.tr[2])}</span>` : '') + '</span></button>'
        + (i !== k ? '' : v === 'flow' ? links(f, i) : w ? stand(m, f, s, w) : proof(f, s, n + 1));
    };
    const you = imps(m).filter(x => ['copy', 'key', 'builder'].includes(x.id)), bar = (l, on, at, say) => l.length > 3 ? `<div class="chips mnwf" role="group" aria-label="${say}">${l.map(x => `<button type="button" class="chip" data-${at}="${x[0]}" aria-pressed="${x[0] === on}">${esc(x[1])}</button>`).join('')}</div>` : `<div class="seg pg2 pg3 mnsv" role="group" aria-label="${say}">${l.map(x => `<button type="button" data-${at}="${x[0]}" aria-pressed="${x[0] === on}">${esc(x[1])}</button>`).join('')}</div>`;
    return (you.length ? acts(you.map(x => line(`data-imp="${esc(x.id)}"`, x.w, '', x.r)).join('')) + lbl('') : '') + bar(m.features.map(x => [x.id, x.name]), f.id, 'fe', 'Feature') + bar(VW, v, 'fv', 'Page')
      + `<p class="mnkey2">${k && v === 'flow' ? '<span><i class="mni"></i>Predecessor</span><span><i class="mnn"></i>Selected</span><span><i class="mno"></i>Successor</span>' : hint}</p>`
      + `<div class="fw${v === 'flow' ? ' fwl' : ''}" id="fway">${end('in', T[0], T[1])}${v === 'flow' ? (f.also || []).map((x, n) => `<div class="fwg"></div>${end('a' + n, x.name, x.d)}`).join('') : ''}${f.steps.map((s, n) => arr + row(s, n)).join('')}`
      + (v === 'flow' ? (f.ends ? arr + `<div class="fwx" data-row="1">${f.ends.map((x, n) => `<button type="button" class="fwe${cl('e' + n)}" data-fk="e${n}" aria-expanded="${k === 'e' + n}"><b>${esc(x.name)}</b></button>`).join('')}</div>${k[0] === 'e' ? links(f, k) : ''}` : '') + arr + end('out', f.out[0], f.out[1]) : '') + '</div>' + fend(m, f, v);
  }
  function rails(W = $('fway')) {      // Workflow: a line from every predecessor down to the open step on the left, and from it to every successor on the right (dashed). Worked out from where the boxes stand
    if (!W) return; const old = W.querySelector('svg.fwsv'); if (old) old.remove(); const me = W.querySelector('.fwl .me, .me'); if (!W.classList.contains('fwl') || !me || !W.offsetWidth) return;
    const b = W.getBoundingClientRect(), y = e => { const r = (e.closest('[data-row]') || e).getBoundingClientRect(); return Math.round(r.top - b.top + r.height / 2); }, y0 = y(me), w = W.offsetWidth, ys = c => [...new Set([...W.querySelectorAll('[data-fk].' + c)].map(y))], a = ys('in'), o = ys('out'), X = w - 16;
    W.insertAdjacentHTML('beforeend', `<svg class="fwsv" width="${w}" height="${W.offsetHeight}" aria-hidden="true">${a.length ? `<g class="mni">${a.map(t => `<path d="M16 ${t}H5V${y0}"/>`).join('')}<path d="M5 ${y0}H12"/><path class="h" d="M16 ${y0}l-7 -4.5v9z"/></g>` : ''}${o.length ? `<g class="mno">${`<path d="M${X} ${y0}H${w - 5}"/>`}${o.map(t => `<path d="M${w - 5} ${y0}V${t}H${X + 5}"/><path class="h" d="M${X} ${t}l7 -4.5v9z"/>`).join('')}</g>` : ''}</svg>`);
  }

  // ---- the two tabs ----
  const TB = () => PREF.get('mon', 'feat') === 'sys' ? 'sys' : 'feat';
  function draw() {
    const m = M(), v = TB(); for (const b of $('mnsw').children) b.setAttribute('aria-pressed', String(b.dataset.mnv === v));
    const h = !m || !m.features ? '<p class="hint">Opens with the project\'s data.</p>' : v === 'sys' ? sysHTML(m) : featsHTML(m); if ($('mnlist').dataset.h !== h) { $('mnlist').innerHTML = h; $('mnlist').dataset.h = h; }      // drawn again only when something changed
    if (v === 'feat') rails();
    if (m) askCopy();
  }
  const again = () => { if (document.body.dataset.tab === 'monitor' && $('page').hidden) draw(); };
  function init() {
    $('mnsw').addEventListener('click', e => { const b = e.target.closest('[data-mnv]'); if (!b) return; PREF.set('mon', b.dataset.mnv); draw(); scrollTo(0, 0); });
    $('mnlist').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const D = b.dataset, ty = b.closest('[data-ty]');
      if (D.sysv) { PREF.set('sysv', D.sysv); draw(); return scrollTo(0, 0); } if (D.who !== undefined) { WHO = WHO === D.who ? '' : D.who; return draw(); }
      if (D.fe) { PREF.set('monf', D.fe); FK = ONLY = RU = ''; return draw(); } if (D.fv) { PREF.set('monv', D.fv); ONLY = RU = ''; return draw(); } if (D.fk) { FK = FK === D.fk ? '' : D.fk; ONLY = RU = ''; return draw(); } if (D.ru) { RU = RU === D.ru ? '' : D.ru; return draw(); } if (D.ro) { turn(D.ro); if (D.ro === 'pre' || D.ro === 'suc') ONLY = ''; return draw(); } if (D.q1) { PN = {k: `${FE(M()).id}:${FK}`, i: +D.q1}; return keep(b, '[data-q1]', draw); } if (D.q2) return seeAll(FE(M()).id, FK, ''); if (D.sh) return sheet(D.sh); if (D.rl) return hold($('mnlist'), D.rl, () => { ONLY = ONLY === D.rl ? '' : D.rl; draw(); });
      if (D.rg) { const [f, k] = D.rg.split(':'); PREF.set('monf', f); FK = k; ONLY = RU = ''; draw(); const y = $('mnlist').querySelector('.fw .me'); if (y) { y.scrollIntoView({block: 'center'}); y.focus({preventScroll: true}); } return; }
      if (D.hl) return VDOC.plPage(D.hl, () => setTimeout(tab, 0)); if (D.ftr) return VDOC.openTrial(tab); if (D.spot) return spot(tab); if (D.open) return VDOC.openPage(D.open, tab); if (ty) return VDOC.jobTap(ty.dataset.ty, b, () => setTimeout(tab, 0));
      if (D.flow) return flow(+D.flow); if (D.part) return part(D.part); if (D.step) return step(D.step); if (D.imp) return imp(D.imp);
    });
    addEventListener('resize', () => { if (document.body.dataset.tab !== 'monitor') return; if (TB() === 'feat') rails(); rails($('qway')); });
    setInterval(() => { if (!document.hidden) again(); }, 30000); if (document.body.dataset.tab === 'monitor') draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
  return {draw, again, part, source, flow, step, imp, meas, fnow, spot, spotL, answer: k => answer(M(), M().flows[k]), open: (f, v, k) => { PREF.set('mon', 'feat'); PREF.set('monf', f); PREF.set('monv', v || 'flow'); FK = k ? String(k) : ''; ONLY = RU = ''; draw(); }, state: () => ({COPY}), setCopy: t => { COPY = t; again(); }};
})();
