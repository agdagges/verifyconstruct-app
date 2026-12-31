// Monitor, the fifth tab (user, 12/30/26: "I wan't a way to track and monitor this"; "I want to monitor all data like this on the application"; on the drawn screens, "Proceed with this design
// implementation"; "Make a seperate section on the application just for this monitoring to keep everything organized"; "Put "App System" instead of app map"). Three pages behind one switch, kept as left:
//   Data         how the information stands right now, nothing else. An orange count opens that same item on To improve
//   To improve   what is not finished, in the order of the steps: why it matters, what fixes it, who, and Start for each item type; what only he can do stands on top, marked You (user, 12/31/26: "show me
//                how this to improve feature would look"; "do you think we should make the to improve a seperate tab under this section?"; "I want teverything to be organized"; "proceed with this
//                design implementation"). Nothing is typed as an improvement: a source that is whole leaves the page by itself (tools/monitor/app_system.json, improve)
//   App System   how the app works, in three views:
//                List           the seven steps in the order the work happens, and what always runs behind them. A step opens to what comes in, what happens (2.1, 2.2), what is saved, what is next
//                               (user, 12/31/26: "i want all of these componenets to be chronological, clear, and concise for me to understand so we can keep improving the system")
//                Full picture   six questions, each a short flow, numbered in the order the work happens, with what still waits; a tap on a component colors what feeds it (blue) and what uses
//                               it (green) in all six; a tap on a question opens its flow, step by step, with what passes between; the chips on top light who does it: Program, Both, AI or You (user, 12/31/26: "It is kind of hard to follow this diagram with what
//                               component feeds each", of the Map before it; "Make sure all the steps iterated in this design are in chronological order")
//                Features       Project setup, Diagram builder and Plan Walk, each as a short flow of its own steps, with what one hands to the next. A feature opens to where it stands, the best next step
//                               with Start and where the items stop; a step to why items wait, what moved, how it is checked and what depends on it (user, 12/31/26: "Make a section for project setup,
//                               Diagram builder, and plan view. I want to see and monitor the full system regarding thse features similar to the full picture design"; "Do you think there can be more
//                               helpful information to add to these features?"; "show me all screens and the functionality of this design"; "proceed with this design implementation")
//                A component's page draws its relationships: what feeds it above, itself in the middle, what uses it below, each on its own line with the words of what passes
//                (tools/monitor/app_system.json flows, words, inside). Everything in a list stands in the order it runs. Follow was taken out (user, 12/31/26: "what is the purpose of this follow
//                feature I would recommend taking it out")
// The three are linked, and one count is worked out once (meas) for all of them. What a program can know from the repository comes in today.json (proj.monitor, made by
// tools/monitor/monitor.py); what only the phone knows (checks ticked, the builder's last run, the copy of the project folder) is counted here when the page is drawn.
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

  // ---- To improve ----
  const snum = (m, i) => { const k = m.steps.findIndex(s => s.parts.includes(i)); return m.steps[k].id === 'always' ? m.steps[k].name : `${k + 1} · ${m.steps[k].name}`; };      // "2 · Read"
  function imps(m) {      // what is not finished, in the order of the steps: {id, w: its name, s: its step, r: what is left, q, you, why, fix, who}
    const l = [], k = keyEnds(m), w = VF.lastWork();
    if (COPY && Date.now() - COPY > DAYMS) l.push({id: 'copy', w: 'Project folder copy', you: 1, s: 'Always running', r: when(COPY), why: 'The app and the builder read the copy of your I-15 Project folder. New files since then are not in it.', now: ['Last copied', when(COPY)], fix: 'Turn the Mac on and open the Claude app.', who: 'You'});
    if (k && k.left <= 30) l.push({id: 'key', w: 'App updates', you: 1, s: 'Always running', r: `Key ends ${k.day}`, part: 'publishing', why: 'After that day a change no longer reaches your phone.', now: ['Its key ends', k.day], fix: 'A new key on GitHub, entered by you.', who: 'You'});
    if (w.error) l.push({id: 'builder', part: 'cloud_builder', w: m.parts.cloud_builder.n, s: snum(m, 'cloud_builder'), r: 'Stopped', why: 'No diagram is built until it runs again.', now: ['It says', w.error], fix: 'Tell a chat. It reads the message and puts it right.', who: 'Claude, in a chat'});
    for (const x of m.improve || []) { const q = meas(x.st); if (q && q.done < q.of) l.push({id: x.part, part: x.part, w: x.name || m.parts[x.part].n, s: snum(m, x.part), r: q.short, q, why: x.why, fix: x.fix}); }
    const o = ORD(m); return l.sort((a, b) => (b.you || 0) - (a.you || 0) || o.indexOf(a.part) - o.indexOf(b.part));
  }
  const waits = (m, i) => imps(m).find(x => x.id === i || x.part === i), toImp = x => line(`data-imp="${esc(x.id)}"`, 'See on To improve', '', x.r);
  function impHTML(m) {
    const l = imps(m), you = l.filter(x => x.you), rest = l.filter(x => !x.you), row = x => line(`data-imp="${esc(x.id)}"`, x.w, '', x.r, x.s, x.q ? barOf(x.q) : '');
    return l.length ? (you.length ? lbl('You') + acts(you.map(row).join('')) : '') + (rest.length ? lbl('Next') + acts(row(rest[0])) : '') + (rest.length > 1 ? lbl('Then') + acts(rest.slice(1).map(row).join('')) : '') : say('Nothing to improve today.');
  }
  function imp(id, bk) {      // one of them: why, how far it is, what fixes it, then the work that is left for each item type, each with its Start (the builder's own jobs, the same rows as on Documents)
    const m = M(), x = m && waits(m, id); if (!x) return; const q = x.q, e = x.part ? ends(m, x.part) : [], fly = q ? q.by : [];
    show(x.w, say(x.why) + box((q ? flat('Now', `${q.done} of ${q.of}`, q.w, 0, barOf(q)) : flat(x.now[0], x.id === 'builder' ? '' : x.now[1], x.id === 'builder' ? x.now[1] : '', 1)) + flat('What fixes it', '', x.fix) + (x.who ? flat('Who', x.who) : ''))
      + fly.map(t => lbl(t.n ? `${t.t} · ${t.n} of ${t.of}` : t.of ? `${t.t} · ${plural(t.of, 'item')}` : t.t) + `<div class="acts mnjb" data-ty="${esc(t.t)}">${VDOC.jobRows(t.t, q.k)}${line(`data-off="${esc(t.t)}"`, 'See the items', '')}</div>`).join('')
      + (e.length ? lbl('') + box(flat('Helps', '', e.map(i => m.parts[i].n).join(', '))) : '') + (x.part ? lbl('') + acts(line(`data-part="${esc(x.part)}"`, 'See on App System', '')) : ''), bk,
      (d, b) => { const me = back(imp, id, bk), ty = b.closest('[data-ty]'); if (d.part) return part(d.part, me); if (d.off) return VDOC.openStep(d.off, q.k, me); if (ty) VDOC.jobTap(ty.dataset.ty, b, () => { back(waits(M(), id) ? imp : tab, id, bk)(); }); });
  }

  // ---- Data ----
  function dataHTML(m) {
    const l = imps(m), hot = i => l.find(x => x.id === i), v = VF.on() && VF.ready() ? VF.verified() : null, w = VF.lastWork(), o = ORD(m), sub = i => m.parts[i].d;
    const src = (m.improve || []).map(x => ({i: x.part, q: meas(x.st)})).filter(x => x.q).sort((a, b) => o.indexOf(a.i) - o.indexOf(b.i)).map(({i, q}) => { const h = hot(i); const x = m.improve.find(y => y.part === i); return line(h ? `data-imp="${i}"` : m.parts[i].s === 'shared' ? `data-src="${i}"` : `data-part="${i}"`, x.name || m.parts[i].n, h ? '' : `All ${q.of}`, h ? h.r : '', x.d || sub(i)); }).join('');
    const c = hot('copy'), bad = hot('key') || hot('builder');
    return lbl('Project data') + acts(src + line('data-mn="shared"', 'Shared data', plural(o.filter(i => m.parts[i].s === 'shared').length, 'source'), '', 'Which features read each one'))
      + (v && v.of ? lbl('Field') + acts(line('data-mn="ver"', 'Field verified', `${v.n} of ${v.of} stages`, '', 'Every check of the stage ticked in the field')) : '')
      + lbl('Behind it') + acts((COPY ? line(c ? 'data-imp="copy"' : 'data-mn="copy"', 'Project folder copy', c ? '' : when(COPY), c ? c.r : '', 'Last copied from your Mac') : '') + line('data-mn="con"', 'Connections', bad ? '' : 'Open', bad ? (w.error ? 'Builder stopped' : bad.r) : '', 'App updates, build requests, photo matching'));
  }
  const back = (f, ...a) => () => setTimeout(() => f(...a), 0), tab = () => { if (document.body.dataset.tab === 'monitor') draw(); };
  function show(title, h, bk, tap) { VF.page(title, h, bk || tab); $('pbody').onclick = e => { const b = e.target.closest('button'); if (b && tap) tap(b.dataset, b); }; }
  function shared(bk) {
    const m = M(); if (!m) return; const used = i => m.parts[i].u.map(x => m.parts[x].n).slice(0, 4).join(', ') + (m.parts[i].u.length > 4 ? ` and ${m.parts[i].u.length - 4} more` : '');
    show('Shared data', say('Each source is stored once, and every feature reads that one.') + acts(ORD(m).filter(i => m.parts[i].s === 'shared').map(i => line(`data-src="${esc(i)}"`, m.parts[i].n, hot(m, i) ? '' : 'Shared', hot(m, i), 'Used by ' + used(i))).join('')), bk, d => { if (d.src) source(d.src, back(shared, bk)); });
  }
  function source(id, bk) {      // one source: how it stands and who reads it; what is left is on To improve, how it works on App System
    const m = M(), p = m && m.parts[id], s = m && m.shared.find(x => x.p === id), x = p && waits(m, id), g = p && (m.improve || []).find(y => y.part === id), q = g && meas(g.st); if (!p) return;
    show(p.n, say(p.d) + box(s ? flat('Shared', plural(s.yes.length, 'item type'), s.yes.join(', ')) + (s.no.length ? flat('Values read apart', plural(s.no.length, 'item type'), s.no.join(', '), 1) : '') : flat('Stored', 'In one place') + (q ? flat('How far', `${q.done} of ${q.of}`, q.w, 0, barOf(q)) : ''))
      + lbl('Used by') + box(p.u.map(y => flat(m.parts[y].n, m.parts[y].tab || '')).join('') || flat('Nothing yet', '')) + lbl('') + acts((x ? toImp(x) : '') + line(`data-part="${esc(id)}"`, 'See on App System', '')), bk, d => { const me = back(source, id, bk); if (d.part) part(d.part, me); else if (d.imp) imp(d.imp, me); });
  }
  function copy(bk) { show('Project folder copy', say('Your Mac copies the I-15 Project folder online every hour while it is on. The app and the builder read that copy.') + box(flat('Last copied', when(COPY))), bk); }
  function ver(bk) { const v = VF.verified(); show('Field verified', say('A stage counts when every one of its checks is ticked in the field, on any day.') + box(flat('Stages verified', `${v.n} of ${v.of}`) + flat('Diagrams with every stage verified', `${v.whole} of ${v.diagrams}`)) + (v.list.length ? lbl('Started') + acts(v.list.sort((a, b) => b.n / b.of - a.n / a.of).map(x => line(`data-dia="${esc(x.key)}"`, x.title, `${x.n} of ${x.of}`)).join('')) : ''), bk, d => { if (d.dia) { VF.closePage && VF.closePage(); location.hash = 'item-' + d.dia; } }); }
  function con(bk) {
    const m = M(), w = VF.lastWork(), k = keyEnds(m), b = typeof BUNDLE !== 'undefined' && BUNDLE, x = imps(m).filter(y => y.id === 'key' || y.id === 'builder');
    show('Connections', lbl('App updates') + box((b && b.stamp && b.stamp.at ? flat('Last update', when(b.stamp.at)) : '') + (k ? flat('Its key ends', k.day, '', k.left <= 30) : '')) + lbl('Build request') + box(w.error ? flat('Stopped', '', w.error, 1) : w.build ? flat('Last diagram', when(w.build.at), w.build.item) : flat('Last diagram', w.read ? 'None on record' : 'Needs signal')) + lbl('Photo matching') + box(flat('Last photo matched', w.photo ? when(w.photo) : 'None on record')) + (x.length ? lbl('') + acts(x.map(toImp).join('')) : ''), bk, d => { if (d.imp) imp(d.imp, back(con, bk)); });
  }

  // ---- App System ----
  const SV = [['list', 'List'], ['full', 'Full picture'], ['feat', 'Features']], view = () => (SV.find(x => x[0] === PREF.get('sysv', 'list')) || SV[0])[0];
  const sysHTML = m => { const v = view(); return `<div class="seg pg2 pg3 mnsv" role="group" aria-label="View">${SV.map(([k, w]) => `<button type="button" data-sysv="${k}" aria-pressed="${k === v}">${w}</button>`).join('')}</div>` + (v === 'full' ? fullHTML(m) : v === 'feat' ? featsHTML(m) : listHTML(m)); };
  const hot = (m, i) => { const x = waits(m, i); return x ? (i === 'records' ? 'Partly shared' : x.r) : ''; };      // what is orange about a part, in two or three words: the same item as on To improve
  const OPENS = {design: ['Diagram Design', 'data-bm'], planwalk: ['Plan Walk progress', 'data-pw'], setup: ['Project setup', 'data-pj']};
  const nm = (m, i) => m.parts[i].short || m.parts[i].n, stp = (m, i) => m.kinds.findIndex(x => x.id === m.parts[i].s), ORD = m => { if (ORD.m !== m) { ORD.m = m; ORD.l = m.steps.flatMap(x => x.parts); } return ORD.l; }, inOrder = (m, l) => { const o = ORD(m); return [...new Set(l)].sort((a, b) => o.indexOf(a) - o.indexOf(b)); };      // every list of parts in the order of the seven steps; stp = its kind (documents, readers, shared data, builders, app)
  // Who does a component (user, 12/31/26: "I want to see whether each component is used by AI, program, or both. With a description of what each application does"; "Proceed with this design implementation"):
  // one tag of four, the same everywhere on App System. Its words, and what each side does, come with the component (tools/monitor/app_system.json: who, by, pg, ai, next, you).
  const WI = {program: '<circle cx="12" cy="12" r="3.4"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.3 5.3l2.8 2.8M15.9 15.9l2.8 2.8M5.3 18.7l2.8-2.8M15.9 8.1l2.8-2.8"/>', both: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>', ai: '<path d="M12 3l2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z"/>', you: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6"/>'};
  const who = (m, k) => (m.who || []).find(w => w.id === k), wby = (m, k) => { const w = who(m, k); return w ? `<em class="mnwho mnw-${w.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${WI[w.id] || ''}</svg>${esc(w.name)}</em>` : ''; }, wtag = (m, i) => wby(m, m.parts[i].by);
  const does = p => [['What the program does', p.pg], ['What AI does', p.ai], ['What you do', p.you]].filter(x => x[1]), pline = (m, i, attr, w, r, wait, sub) => line(attr, w, r, wait, sub, '', wtag(m, i));
  const feeds = (m, i) => inOrder(m, (m.parts[i].s === 'shared' ? m.parts[i].m : m.parts[i].r) || []), uses = (m, i) => inOrder(m, [...(m.parts[i].k || []), ...m.parts[i].u]);
  function part(id, bk) {      // one component: its relationships drawn, what happens inside in the order it runs, then its check and who does it
    const m = M(), p = m && m.parts[id]; if (!p) return; const src = p.s === 'shared', o = OPENS[p.opens], W = m.words || {}, inn = feeds(m, id), out = uses(m, id), sn = snum(m, id), x = waits(m, id);
    const rail = (l, c, say) => l.length ? `<div class="mnrel ${c}">${c === 'mno' ? '<p class="mnrh mnrb">Uses it</p>' : ''}${l.map(i => `<div class="mnrl"><button type="button" data-part="${esc(i)}"><b>${esc(nm(m, i))}</b><span>${esc(say(i))}</span></button></div>`).join('')}</div>` : '';
    show(p.n, say(p.d) + (does(p).length ? lbl('Who does it') + box(does(p).map(([w, t]) => flat(w, '', t)).join('') + (p.next ? flat('Could it be a program?', '', p.next) : '')) + lbl('Relationships') : '') + `<div class="mnrels">${inn.length ? '<p class="mnrh">Feeds it</p>' : ''}${rail(inn, 'mni', i => W[i + '>' + id] || '')}<div class="mnme"><b>${esc(p.n)}</b><span>${esc(sn)}</span>${wtag(m, id)}</div>${rail(out, 'mno', i => W[id + '>' + i] || '')}</div>`
      + ((p.i || []).length ? lbl(src ? 'What it holds' : 'What happens inside') + `<div class="acts pgv mnin">${p.i.map((t, k) => `<div class="act"><div class="acth rdy"><span class="m"><span class="w">${src ? '' : `<i>${k + 1}</i>`}${esc(t)}</span></span></div></div>`).join('')}</div>` : '')
      + (p.c || p.tab ? lbl('') + box((p.tab ? flat('Where', p.tab) : '') + (p.c ? flat('Check', '', p.c) : '')) : '') + (src || o || x ? lbl('') + acts((x ? toImp(x) : '') + (src ? line(`data-src="${esc(id)}"`, 'See on Data', x ? '' : 'Shared') : '') + (o ? line(`data-open="${p.opens}"`, o[0], '') : '')) : ''), bk,
      d => { if (d.part) part(d.part, back(part, id, bk)); else if (d.imp) imp(d.imp, back(part, id, bk)); else if (d.src) source(d.src, back(part, id, bk)); else if (d.open) VDOC.openPage(d.open, back(part, id, bk)); });
  }

  // ---- List: the seven steps ----
  const STEPS = m => m.steps.filter(s => s.id !== 'always'), works = (m, s) => s.parts.filter(i => m.parts[i].s !== 'documents' && m.parts[i].s !== 'shared');
  function listHTML(m) {
    const l = imps(m), n = s => l.filter(x => x.part && s.parts.includes(x.part)).length, z = m.steps.find(s => s.id === 'always'), row = (s, k, w, sub) => line(`data-step="${esc(s.id)}"`, w, '', n(s) ? `${n(s)} to improve` : '', sub);
    return acts(STEPS(m).map((s, k) => row(s, k, `${k + 1} · ${s.name}`, s.does)).join('')) + (z ? lbl(z.does) + acts(row(z, 0, z.name, z.parts.map(i => m.parts[i].n).join(', '))) : '');
  }
  function step(id, bk) {      // one step: what comes in (from the steps before it, and the RFI answers that come back from Update), what happens in order (2.1, 2.2), what it saves, what is next
    const m = M(), s = m && m.steps.find(x => x.id === id); if (!s) return; const A = STEPS(m), k = A.indexOf(s), P = m.parts, me = i => s.parts.includes(i), row = (i, w, sub) => pline(m, i, `data-part="${esc(i)}"`, w, P[i].s === 'shared' && !hot(m, i) ? 'Shared' : '', hot(m, i), sub);
    const doc = s.parts.filter(i => P[i].s === 'documents'), own = works(m, s), kept = s.parts.filter(i => P[i].s === 'shared'), inn = inOrder(m, own.flatMap(i => P[i].r).filter(i => !me(i))), from = A.map((x, j) => [x, j, inn.filter(i => x.parts.includes(i) && P[i].s !== 'documents')]).filter(x => x[2].length && (k < 0 || x[1] < k || x[0].id === 'update')), bks = inn.filter(i => P[i].s === 'documents'), nx = k < 0 ? null : A[k + 1] || A[1];
    show(k < 0 ? s.name : `${k + 1} · ${s.name}`, say(s.does)
      + (k >= 0 && doc.length + inn.length ? lbl('Comes in') + (doc.length ? acts(doc.map(i => pline(m, i, `data-part="${esc(i)}"`, P[i].n, '')).join('')) : box((bks.length ? flat('Your documents', '', bks.map(i => P[i].n).join(', ')) : '') + from.map(([x, j, l]) => flat(`From ${j + 1} · ${x.name}`, '', l.map(i => P[i].n).join(', '))).join(''))) : '')
      + lbl(k < 0 ? 'What runs' : 'What happens, in order') + acts(own.map((i, j) => row(i, k < 0 ? P[i].n : `${k + 1}.${j + 1} · ${P[i].n}`, P[i].d)).join(''))
      + (kept.length ? lbl('Saved as shared data') + acts(kept.map(i => row(i, P[i].n, P[i].d)).join('')) : '')
      + (nx ? lbl(A[k + 1] ? 'Next' : 'Back to') + acts(line(`data-step="${esc(nx.id)}"`, `${A.indexOf(nx) + 1} · ${nx.name}`, '', '', nx.does)) : ''), bk, d => { if (d.part) part(d.part, back(step, id, bk)); else if (d.step) step(d.step, bk); });
  }

  // ---- Full picture ----
  let PICK = null, WHO = '';      // the component that is lit: {i, f: the flow it was tapped in}; or the kind that is lit (program, both, ai, you). One of the two at a time
  const LK = m => { if (LK.m !== m) { LK.m = m; LK.l = Object.keys(m.words || {}).map(k => k.split('>')).filter(([a, b]) => m.parts[a] && m.parts[b] && stp(m, a) < stp(m, b)); } return LK.l; };      // the links that run on to a later step
  const ends = (m, i) => { const got = new Set(), go = x => LK(m).forEach(([a, b]) => { if (a === x && !got.has(b)) { got.add(b); go(b); } }); go(i); return inOrder(m, [...got].filter(x => m.parts[x].s === 'app')); };      // the features a component finally reaches
  function status(st) {      // [what the flow says, whether something waits]: counted from data that has its home elsewhere, nothing of its own
    const m = M(), q = meas(st), w = q && q.of - q.done;
    if (st === 'lines') return q ? (w ? [`${w} of ${q.of} lines to station`, 1] : [`All ${q.of} lines stationed`, 0]) : null;
    if (st === 'checks') return q ? (w ? [`${w} of ${q.of} items have no checks yet`, 1] : ['Every item has its checks', 0]) : null;
    if (st === 'places') return q ? (w ? [`${w} of ${q.of} items to locate`, 1] : [`All ${q.of} items located`, 0]) : null;
    if (st === 'values') return q ? [`${q.done} of ${q.of} item types stored`, w ? 1 : 0] : null;
    if (st === 'rfis') { const n = VDOC.revs().length, w = VDOC.rdWait(); if (w) return [w, 1]; return [n ? `${plural(n, 'document')} imported` : 'None imported yet', 0]; }
    if (st === 'saved') return VF.on() ? ['Saved on every device', 0] : ['On this phone only', 1];
    return null;
  }
  const stat = st => { const s = status(st); return s ? `<span class="mnst2${s[1] ? ' mnw' : ''}">${esc(s[0])}</span>` : ''; };
  const say3 = (l, f) => l.slice(0, 3).map(f).join('') + (l.length > 3 ? `<p>and ${l.length - 3} more</p>` : '');
  function lit(m, i) {      // under the flow he tapped in: what it does and who does which part, what it gets, what it gives, where it ends up
    const W = m.words || {}, inn = feeds(m, i), out = uses(m, i), e = ends(m, i);
    return `<div class="mnbox"><b>${esc(m.parts[i].n)}</b>${wtag(m, i)}<p>${esc(m.parts[i].d)}</p>${does(m.parts[i]).map(([w, t]) => `<p class="mnbh">${w}</p><p>${esc(t)}</p>`).join('')}${inn.length ? `<p class="mnbh mni">Gets</p>${say3(inn, x => `<p>${esc(W[x + '>' + i])} <span>from ${esc(nm(m, x))}</span></p>`)}` : ''}${out.length ? `<p class="mnbh mno">Gives</p>${say3(out, x => `<p>${esc(W[i + '>' + x])} <span>to ${esc(nm(m, x))}</span></p>`)}` : ''}${e.length ? `<p class="mnbh">Ends up in</p><p>${esc(e.slice(0, 5).map(x => m.parts[x].n).join(', '))}${e.length > 5 ? ` and ${e.length - 5} more` : ''}</p>` : ''}<button type="button" class="mnall" data-part="${esc(i)}">See every connection${GO}</button></div>`;
  }
  const rest = m => { const f = new Set(m.flows.flatMap(x => x.p)); return ORD(m).filter(i => !f.has(i)); };
  function fullHTML(m) {
    const c = PICK && m.parts[PICK.i] ? PICK.i : '', I = new Set(c ? feeds(m, c) : []), O = new Set(c ? uses(m, c) : []), cl = i => !c ? '' : i === c ? 'me' : O.has(i) ? 'out' : I.has(i) ? 'in' : 'off', cw = i => WHO ? (m.parts[i].by === WHO ? '' : 'off') : cl(i), A = ORD(m), w = who(m, WHO), R = rest(m), rw = R.filter(i => m.parts[i].by === WHO);
    return (m.who ? `<div class="chips mnwf" role="group" aria-label="Who does it">${[{id: '', name: 'All'}, ...m.who].map(x => `<button type="button" class="chip" data-who="${x.id}" aria-pressed="${x.id === WHO}">${esc(x.name)}${x.id ? ` ${A.filter(i => m.parts[i].by === x.id).length}` : ''}</button>`).join('')}</div>` : '')
      + `<p class="mnkey2">${w ? esc(w.does) : c ? '<span><i class="mni"></i>Feeds it</span><span><i class="mnn"></i>Selected</span><span><i class="mno"></i>Uses it</span>' : 'Tap a component to see what it does and its relationships.'}</p>`
      + m.flows.map((f, k) => `<div class="mnfl"><button type="button" class="mnq" data-flow="${k}"><b>${k + 1} · ${esc(f.q)}</b>${stat(f.st)}${GO}</button><div class="mnch">${f.p.map((i, n) => `${n ? '<span class="mnto" aria-hidden="true">→</span>' : ''}<button type="button" data-pick="${esc(i)}" data-in="${k}" aria-pressed="${i === c}" class="${cw(i)}">${esc(nm(m, i))}${wtag(m, i)}</button>`).join('')}</div>${c && PICK.f === k ? lit(m, c) : ''}</div>`).join('')
      + (WHO && rw.length ? lbl(`Supporting components · ${w.name}`) + acts(rw.map(i => pline(m, i, `data-part="${esc(i)}"`, m.parts[i].n, '', '', m.parts[i].d)).join('')) + lbl('') : '') + acts(line('data-rest="1"', WHO ? 'All supporting components' : 'Supporting components', String(R.length)));
  }
  function flow(k, bk) {      // one question, step by step, with what passes between
    const m = M(), f = m && m.flows[k]; if (!f) return; const W = m.words || {}, at = {lines: 'lines', checks: 'requirements', places: 'locations', values: 'records', rfis: 'rfi_data', saved: 'field_records'}[f.st];
    show(f.q, `<div class="mnway">${f.p.map((i, n) => `${n ? `<p class="mnps">${esc(W[f.p[n - 1] + '>' + i] || '')}</p>` : ''}<button type="button" data-part="${esc(i)}"><span class="mnno">${n + 1}</span><span class="mnwt"><span class="mnws">${esc(m.parts[i].s === 'app' ? 'What you see' : m.kinds[stp(m, i)].name)}</span><b>${esc(nm(m, i))}</b>${wtag(m, i)}<span class="mnwd">${esc(m.parts[i].d)}</span>${i === at ? stat(f.st) : ''}</span>${GO}</button>`).join('')}</div>`, bk, d => { if (d.part) part(d.part, back(flow, k, bk)); });
  }
  function others(bk) {      // the components that stand in no question, under their step (1 · Import), in the order of the steps
    const m = M(), l = rest(m); show('Supporting components', m.steps.map(s => { const x = s.parts.filter(i => l.includes(i)); return x.length ? lbl(snum(m, x[0])) + acts(x.map(i => pline(m, i, `data-part="${esc(i)}"`, m.parts[i].n, '', '', m.parts[i].d)).join('')) : ''; }).join(''), bk, d => { if (d.part) part(d.part, back(others, bk)); });
  }

  // ---- Features ----
  let FWHO = '';      // the kind that is lit in the three flows
  const FE = (m, i) => (m.features || []).find(f => f.id === i), signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
  function fnow(m, s) {      // how one step stands now: [the words, whether something waits, its count]. Counted where it has its home: meas for a count, the stored list for Project setup, Plan Walk's own steps for the walk
    const q = meas(s.st), x = s.imp && waits(m, s.imp), P = PROJ && PROJ.planwalk;
    if (q) return [`${q.done} of ${q.of}${s.st === 'values' ? ' item types' : ''}`, x ? 1 : 0, q];
    if (s.st === 'from') return ['From the builder', 0]; if (s.st === 'live') { const l = meas('lines'); return [l ? plural(l.done, 'line') : '', 0]; }
    if (s.st === 'walk') { const w = P && (P.steps || []).find(y => y[1] === 'now'); return [w ? 'In progress' : 'Nothing to walk now', 0, null, w ? w[0] : '']; }
    if (s.st === 'changed') { const n = VDOC.affAll().n; return n ? [plural(n, 'diagram') + ' to look at', 1] : ['Nothing waiting', 0]; }
    if (s.st === 'govern') { const n = VDOC.suHeld().length; if (n) return [plural(n, 'sheet') + ' not applied', 1]; }
    if (s.st === 'hand') { const [t, w] = VDOC.suStatus(); return [w || t !== 'Up to date' ? t : 'Done', w ? 1 : 0]; }
    return [s.v || '', 0];
  }
  function fstat(m, f) {      // the one line of a feature on the first screen
    if (f.id === 'setup') { const [t, w] = VDOC.suStatus(); return [t, w ? 1 : 0]; }
    if (f.id === 'planwalk') { const q = meas('drawn'), n = f.steps.filter(s => fnow(m, s)[1]).length; if (q && q.done < q.of) return [q.short, 1]; return n ? [`${plural(n, 'step')} waiting`, 1] : ['Every located item drawn', 0]; }
    const n = f.steps.filter(s => fnow(m, s)[1]).length; return n ? [`${plural(n, 'step')} waiting`, 1] : ['Nothing waiting', 0];
  }
  function featsHTML(m) {      // the first screen: the three features in the order they run
    const F = m.features || [], A = F.flatMap(f => f.steps), W = (m.who || []).filter(w => A.some(s => s.by === w.id));
    return `<div class="chips mnwf" role="group" aria-label="Who does it">${[{id: '', name: 'All'}, ...W].map(x => `<button type="button" class="chip" data-fwho="${x.id}" aria-pressed="${x.id === FWHO}">${esc(x.name)}${x.id ? ` ${A.filter(s => s.by === x.id).length}` : ''}</button>`).join('')}</div>`
      + `<p class="mnkey2">${esc(FWHO ? (who(m, FWHO) || {}).does : 'Tap a feature, or any step inside it.')}</p>`
      + F.map((f, k) => { const [t, w] = fstat(m, f); return `<div class="mnfl mnft"><button type="button" class="mnq" data-feat="${esc(f.id)}"><b>${k + 1} · ${esc(f.name)}</b><span class="mnst2${w ? ' mnw' : ''}">${esc(t)}</span>${GO}</button><div class="mnch">${f.steps.map((s, n) => `${n ? '<span class="mnto" aria-hidden="true">→</span>' : ''}<button type="button" data-fstep="${esc(f.id)}:${n}" class="${fnow(m, s)[1] ? 'mnhot' : ''}${FWHO && s.by !== FWHO ? ' off' : ''}">${esc(s.n)}${wby(m, s.by)}</button>`).join('')}</div>${f.hand ? `<p class="mnhand"><span aria-hidden="true">↓</span> Hands over ${esc(f.hand)}</p>` : ''}</div>`; }).join('');
  }
  const jobBox = (m, st, l) => { const q = meas(st), b = q && q.k >= 0 && q.done < q.of ? VDOC.bestJob(q.k) : null; return b ? lbl(l) + `<div class="acts mnjb" data-ty="${esc(b.type)}">${b.row}</div>` : ''; };      // the job that moves the most items at this step, with the builder's own Start
  function feat(id, bk) {      // one feature: where it stands, the best next step, every step in order, and what is its own
    const m = M(), f = m && FE(m, id); if (!f) return; const k = m.features.indexOf(f), all = f.steps.map(s => [s, fnow(m, s)]), z = f.steps.filter(s => s.z).sort((a, b) => b.z - a.z)[0], P = PROJ && PROJ.planwalk, im = f.steps.filter(s => s.imp && waits(m, s.imp)).length, [st, sw] = fstat(m, f);
    let short = flat(st, '', '', 0), own = '', job = '';
    if (id === 'setup') { short = flat(sw || st !== 'Up to date' ? st : 'Nothing is waiting', '', sw || st !== 'Up to date' ? '' : 'The builder and Plan Walk have what they need.'); const x = VDOC.suImports()[0]; own = lbl('Last import') + box(x ? flat(x.name || 'Document', '', [when(x.at).slice(0, 8), VDOC.suSay(x)].filter(Boolean).join(' · ')) : flat('None on record', '')); }
    if (id === 'builder') {
      short = f.left ? flat(`${plural(f.left, 'item')} ${f.left === 1 ? 'has' : 'have'} no diagram yet`, '', z ? `Most stop at ${z.n}.` : '') : flat('Every item has its diagram', ''); job = z ? jobBox(m, z.st, 'Best next step') : '';
      const t = VF.buildTimes(), r = [['From stored values', t.record], ['AI reads the sheets', t.read]].filter(x => x[1].min); own = r.length ? lbl('Time for one diagram') + box(r.map(([w, x]) => flat(w, `About ${x.min} min`, `From ${plural(x.n, 'build')}`)).join('')) : '';
    }
    if (id === 'planwalk') { const q = meas('drawn'), d = f.steps.find(s => s.st === 'drawn'); short = q ? flat(`${q.done} of ${q.of} located items drawn`, '', q.done < q.of && d && d.w ? `${q.of - q.done} are missing from the plan.` : '') : short; own = P && P.stretches.length ? lbl('Fully read for walking') + box(P.stretches.map(x => flat(x.name, `${x.offsets} of ${x.items}`, `"${x.line}" ${sta(x.beg)} to ${sta(x.end)}`)).join('')) : ''; }
    show(f.name, say(f.does) + lbl('In short') + box(short) + job + lbl('Comes in') + box(flat(f.in, '')) + lbl(f.left ? `Steps, and where the ${plural(f.left, 'item')} stop` : 'Steps, in order')
      + acts(all.map(([s, [t, w, q]], n) => line(`data-fstep="${esc(id)}:${n}"`, `${k + 1}.${n + 1} · ${s.n}`, w ? '' : t, w ? t : '', s.z ? `${s.z} stop here` : '', q ? barOf(q) : '', wby(m, s.by))).join('')) + own + lbl('Goes to') + box(flat(f.out, '')) + lbl('') + acts((im ? line('data-fimp="1"', 'See on To improve', '', String(im)) : '') + line(`data-open="${esc(f.opens)}"`, `Open ${OPENS[f.opens][0]}`, '')), bk,
      (d, b) => { const me = back(feat, id, bk), ty = b.closest('[data-ty]'); if (d.fstep) return fstep(d.fstep, me); if (d.fimp) return fimp(id, me); if (d.open) return VDOC.openPage(d.open, me); if (ty) VDOC.jobTap(ty.dataset.ty, b, me); });
  }
  const sta = v => `${Math.floor(v / 100)}+${String(Math.floor(v % 100)).padStart(2, '0')}`;
  function fimp(id, bk) { const m = M(), f = FE(m, id); show('To improve', say(`What is not finished in ${f.name}.`) + acts(imps(m).filter(x => f.steps.some(s => s.imp === x.id)).map(x => line(`data-imp="${esc(x.id)}"`, x.w, '', x.r, x.s, x.q ? barOf(x.q) : '')).join('')), bk, d => { if (d.imp) imp(d.imp, back(fimp, id, bk)); }); }
  function moved(v) {      // what moved since the day it is compared with; a count that went down says which item types and why, so it does not look like lost work
    if (!v) return ''; const by = (v.by || []).slice(0, 4).map(([t, n]) => `${t} ${signed(n)}`).join(', ') + ((v.by || []).length > 4 ? ` and ${v.by.length - 4} more` : ''), was = v.was && v.was !== v.is ? `Counted for ${v.was} items then, ${v.is} now.` : '';
    return flat(`Since ${v.since}`, v.n ? signed(v.n) : 'No change', [v.t || '', by, was].filter(Boolean).join(' · ').replace(/\. · /g, '. '), v.n < 0);
  }
  function fstep(at, bk) {      // one step: now, why items wait, the best next step, how it is checked, what depends on it
    const m = M(), [id, n] = at.split(':'), f = m && FE(m, id), s = f && f.steps[+n]; if (!s) return; const k = m.features.indexOf(f), [t, w, q, sub] = fnow(m, s), x = s.imp && waits(m, s.imp), P = PROJ && PROJ.planwalk, nx = s.st === 'walk' && P ? P.steps.slice(P.steps.findIndex(y => y[1] === 'now') + 1)[0] : null;
    show(`${k + 1}.${+n + 1} · ${s.n}`, `<p class="mnnt">${wby(m, s.by)}</p>` + lbl('Now') + box(flat(t, '', sub || (q ? q.w : ''), 0, q ? barOf(q) : '') + moved(s.mv)) + (s.w && s.w.length && (w || s.wl) ? lbl(s.wl || 'Why they wait') + box(s.w.map(y => flat(y[0], String(y[1]), '', w)).join('') + (s.wf ? flat(s.wf, '') : '')) : '')
      + (s.x ? lbl(s.x[0]) + box(s.x[1].filter(y => y[1]).map(y => flat(y[0], String(y[1]))).join('')) : '') + (f.id === 'builder' ? jobBox(m, s.st, 'Best next step') : '') + (nx ? lbl('After it') + box(flat(nx[0], '')) : '')
      + lbl('How it is checked') + box(flat(s.c, '', s.t || '')) + lbl('What depends on it') + box(flat(s.o, '')) + (x ? lbl('') + acts(toImp(x)) : ''), bk,
      (d, b) => { const me = back(fstep, at, bk), ty = b.closest('[data-ty]'); if (d.imp) return imp(d.imp, me); if (ty) VDOC.jobTap(ty.dataset.ty, b, me); });
  }

  function draw() {
    const m = M(), v = ['sys', 'imp'].find(k => k === PREF.get('mon', 'data')) || 'data'; for (const b of $('mnsw').children) b.setAttribute('aria-pressed', String(b.dataset.mnv === v));
    const h = !m ? '<p class="hint">Opens with the project\'s data.</p>' : v === 'sys' ? sysHTML(m) : v === 'imp' ? impHTML(m) : dataHTML(m); if ($('mnlist').dataset.h !== h) { $('mnlist').innerHTML = h; $('mnlist').dataset.h = h; }      // drawn again only when something changed
    if (m) askCopy();
  }
  const again = () => { if (document.body.dataset.tab === 'monitor' && $('page').hidden) draw(); };
  function init() {
    $('mnsw').addEventListener('click', e => { const b = e.target.closest('[data-mnv]'); if (!b) return; PREF.set('mon', b.dataset.mnv); draw(); scrollTo(0, 0); });
    $('mnlist').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset; if (D.sysv) { PREF.set('sysv', D.sysv); draw(); return scrollTo(0, 0); } if (D.who !== undefined) { WHO = WHO === D.who ? '' : D.who; PICK = null; return draw(); } if (D.fwho !== undefined) { FWHO = FWHO === D.fwho ? '' : D.fwho; return draw(); } if (D.feat) return feat(D.feat); if (D.fstep) return fstep(D.fstep); if (D.pick) { WHO = ''; PICK = PICK && PICK.i === D.pick && PICK.f === +D.in ? null : {i: D.pick, f: +D.in}; return draw(); } if (D.flow) return flow(+D.flow); if (D.rest) return others(); if (D.part) return part(D.part); if (D.step) return step(D.step); if (D.imp) return imp(D.imp); if (D.src) return source(D.src); const f = {shared, copy, ver, con}[b.dataset.mn]; if (f) f(); });
    setInterval(() => { if (!document.hidden) again(); }, 30000); if (document.body.dataset.tab === 'monitor') draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
  return {draw, again, part, source, flow, step, feat, fstep, imp, meas, state: () => ({COPY}), setCopy: t => { COPY = t; again(); }};
})();
