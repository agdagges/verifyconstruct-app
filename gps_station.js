// GPS -> station and offset on a project's stationed lines. GpsStation.init(alignment) takes projects/<project>/alignment.json.
// Same method and numbers as tools/gps_station/GPS_to_Station_script.py (GPS -> CCS83 Zone 5 -> projected onto the chained lines).
// tests/gps_station_check.js compares the two. Used by the app in the browser and by node.
(function (root) {
 function init(AL) {   // AL = projects/i15/alignment.json (vc-alignment/1): the lines are project data, not code
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const az = (q1, d, m, s, q2) => { const a = d + m / 60 + s / 3600; return q1 === 'N' ? (q2 === 'E' ? a : 360 - a) : (q2 === 'E' ? 180 - a : 180 + a); };
  const EQ = AL.main.equation, EQ_BK = EQ.back, EQ_AHD = EQ.ahead, MAIN = AL.main.name;
  const sOf = sta => sta < EQ.back_stations_from ? sta : EQ_AHD + (sta - EQ_BK);
  const aLine = () => { const segs = []; let s = sOf(AL.main.start), cur = null;
    for (const el of AL.main.elements) { const end = el[1] === EQ_BK ? EQ_AHD : sOf(el[1]);
      if (el[0] === 'T') { cur = az(...el[2]); segs.push(['T', s, end, cur]); } else { segs.push(['C', s, end, cur, el[2], el[3]]); cur = cur + deg(el[3] * (end - s) / el[2]); }
      s = end; }
    return segs; };
  class Align {
    constructor(segs, N0, E0, rot) {
      this.segs = segs; this.rot = rot; this.pts = []; let N = N0, E = E0;
      for (const g of segs) { this.pts.push([g[1], N, E]); [N, E] = this.adv(g, N, E, g[2]); }
    }
    adv(g, N, E, s) {
      const L = s - g[1], a = rad(g[3] + this.rot);
      if (g[0] === 'T') return [N + L * Math.cos(a), E + L * Math.sin(a), g[3]];
      const R = g[4], dr = g[5], dth = dr * L / R;
      const cN = N + dr * R * Math.cos(a + Math.PI / 2), cE = E + dr * R * Math.sin(a + Math.PI / 2);
      const vN = N - cN, vE = E - cE, r = Math.hypot(vN, vE), aa = Math.atan2(vE, vN) + dth;
      return [cN + r * Math.cos(aa), cE + r * Math.sin(aa), g[3] + deg(dth)];
    }
    point(s, off = 0) {
      for (let i = 0; i < this.segs.length; i++) {
        const g = this.segs[i];
        if (s <= g[2] || i === this.segs.length - 1) {
          const [, N, E] = this.pts[i]; const [n, e, a0] = this.adv(g, N, E, s); const a = rad(a0 + this.rot);
          return [n + off * Math.cos(a + Math.PI / 2), e + off * Math.sin(a + Math.PI / 2)];
        }
      }
    }
    project(N, E, step = 50) {
      const s0 = this.segs[0][1], s1 = this.segs[this.segs.length - 1][2]; let best = null;
      for (let s = s0; s <= s1; s += step) { const [n, e] = this.point(s), d = (n - N) ** 2 + (e - E) ** 2; if (!best || d < best[0]) best = [d, s]; }
      let lo = Math.max(s0, best[1] - step * 1.2), hi = Math.min(s1, best[1] + step * 1.2);
      const d2 = s => { const [n, e] = this.point(s); return (n - N) ** 2 + (e - E) ** 2; };
      for (let i = 0; i < 60; i++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (d2(m1) < d2(m2)) hi = m2; else lo = m1; }
      const s = (lo + hi) / 2; let [n, e] = this.point(s), n2, e2;
      if (s + 1 > s1) { [n2, e2] = [n, e]; [n, e] = this.point(s - 1); } else [n2, e2] = this.point(s + 1);
      let tn = n2 - n, te = e2 - e; const L = Math.hypot(tn, te); tn /= L; te /= L;
      [n, e] = this.point(s);
      return [s, (N - n) * (-te) + (E - e) * tn];
    }
  }
  // state plane grid (Lambert conformal conic), US survey feet
  const a = 6378137.0, f = 1 / 298.257222101, e2 = 2 * f - f * f, ec = Math.sqrt(e2), G = AL.grid;
  const p1 = rad(G.lat1[0] + G.lat1[1] / 60), p2 = rad(G.lat2[0] + G.lat2[1] / 60), p0 = rad(G.lat0), l0 = rad(G.lon0), E0 = G.E0_m, N0 = G.N0_m, FT = 1200 / 3937;
  const mm = p => Math.cos(p) / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  const tt = p => Math.tan(Math.PI / 4 - p / 2) / ((1 - ec * Math.sin(p)) / (1 + ec * Math.sin(p))) ** (ec / 2);
  const nn = (Math.log(mm(p1)) - Math.log(mm(p2))) / (Math.log(tt(p1)) - Math.log(tt(p2))), F = mm(p1) / (nn * tt(p1) ** nn), r0 = a * F * tt(p0) ** nn;
  const ll2ne = (lat, lon) => { const r = a * F * tt(rad(lat)) ** nn, th = nn * (rad(lon) - l0); return [(N0 + r0 - r * Math.cos(th)) / FT, (E0 + r * Math.sin(th)) / FT]; };
  const ne2ll = (N, E) => { const x = E * FT - E0, y = r0 - (N * FT - N0), r = Math.sign(nn) * Math.hypot(x, y), t = (r / (a * F)) ** (1 / nn); let p = Math.PI / 2 - 2 * Math.atan(t);
    for (let i = 0; i < 10; i++) p = Math.PI / 2 - 2 * Math.atan(t * ((1 - ec * Math.sin(p)) / (1 + ec * Math.sin(p))) ** (ec / 2)); return [deg(p), deg(Math.atan2(x, y) / nn + l0)]; };
  const FIT = AL.fit;
  const A = new Align(aLine(), FIT.dN, FIT.dE, FIT.rot);
  const build = (start, elems) => {
    const segs = []; let s = start, cur = null;
    for (const el of elems) {
      if (el[0] === 'T') { cur = az(...el[2]); segs.push(['T', s, el[1], cur]); }
      else { const R = el[2], dr = el[3]; segs.push(['C', s, el[1], cur, R, dr]); cur = cur + deg(dr * (el[1] - s) / R); }
      s = el[1];
    }
    return segs;
  };
  const TIE_ONLY = new Set(AL.lines.filter(l => l.tie_only).map(l => l.name));   // cross street lines that only place other lines: never offered as a station
  const LINES = {}, pt = o => (o.line === MAIN ? A : LINES[o.line]).point(o.line === MAIN ? sOf(o.sta) : o.sta, o.off || 0);
  for (const l of AL.lines) {   // each line starts at a point on an earlier line; "back" = that far behind the tie along the first tangent
    const segs = build(l.start, l.elements); let [N, E] = pt(l.origin);
    if (l.origin.back) { const ar = rad(segs[0][3] + FIT.rot); N -= l.origin.back * Math.cos(ar); E -= l.origin.back * Math.sin(ar); }
    LINES[l.name] = new Align(segs, N, E, FIT.rot);
  }
  const planSta = s => { if (s < EQ_AHD) s = EQ_BK - (EQ_AHD - s); s = Math.round(s); return '"' + MAIN + '" ' + Math.floor(s / 100) + '+' + String(s % 100).padStart(2, '0'); };
  const label = (line, s) => { if (line === MAIN) return planSta(s); s = Math.round(s); return '"' + line + '" ' + Math.floor(s / 100) + '+' + String(s % 100).padStart(2, '0'); };
  const fmtOne = x => label(x[0], x[1]) + ', ' + Math.abs(x[2]).toFixed(0) + ' ft ' + (x[2] > 0 ? 'Rt' : 'Lt');
  const station = (lat, lon, rampBand = 60) => stationNE(...ll2ne(lat, lon), rampBand);
  function stationNE(N, E, rampBand = 60) {      // the same reading from grid coordinates (the live station steadies and corrects the position first)
    const c = [];
    for (const [k, L] of [[MAIN, A], ...Object.entries(LINES).filter(e => !TIE_ONLY.has(e[0]))]) {
      const [s, o] = L.project(N, E), s0 = L.segs[0][1], s1 = L.segs[L.segs.length - 1][2];
      if (s0 + 0.5 < s && s < s1 - 0.5 && Math.abs(o) <= 300) c.push([k, s, o]);
    }
    const onA = c.filter(x => x[0] === MAIN), r = c.filter(x => x[0] !== MAIN && Math.abs(x[2]) <= rampBand).sort((p, q) => Math.abs(p[2]) - Math.abs(q[2]));
    const primary = r[0] || onA[0] || c.slice().sort((p, q) => Math.abs(p[2]) - Math.abs(q[2]))[0] || null;
    return { primary, A: onA[0] || null, all: c };
  }
  // where a reading is: direction side, cross streets and layout sheet, from the main-line reading (AL.places; null when the project has none)
  const PL = AL.places || null, XS = PL ? PL.crossings.map(c => [sOf(c[1]), c[0]]).sort((p, q) => p[0] - q[0]) : [], SH = PL ? PL.sheets.map(h => [h[0], sOf(h[1]), sOf(h[2]), h[3] || null]) : [];
  function where(r) {
    const m = r && r.A; if (!PL || !m) return null;
    const s = m[1], side = m[2] > 0 ? 'Rt' : 'Lt', dir = m[2] > 0 ? PL.right : PL.left;
    let near = null, lo = null, hi = null;
    for (const x of XS) { if (Math.abs(x[0] - s) <= PL.at && (!near || Math.abs(x[0] - s) < Math.abs(near[0] - s))) near = x; if (x[0] <= s) lo = x; else if (!hi) hi = x; }
    const streets = near ? 'at ' + near[1] : lo && hi ? 'between ' + lo[1] + ' and ' + hi[1] : lo ? 'north of ' + lo[1] : hi ? 'south of ' + hi[1] : '';
    const sh = SH.find(h => s >= h[1] && s < h[2] && (!h[3] || h[3] === side));
    return { route: PL.route, dir, streets, sheet: sh ? sh[0] : '' };
  }
  // for lists along the freeway: a plan station's place in order (south to north), the cross streets it lies between, the middle of a layout sheet
  const order = sta => sOf(sta), sheetAt = n => { const h = SH.find(h => h[0] === n); return h ? (h[1] + h[2]) / 2 : null; };
  function areaOf(s) { let lo = null, hi = null; for (const x of XS) if (x[0] <= s) lo = x; else if (!hi) hi = x; return lo && hi ? lo[1] + ' to ' + hi[1] : lo ? 'North of ' + lo[1] : hi ? 'South of ' + hi[1] : 'Along the freeway'; }
  const offOne = x => Math.abs(x[2]).toFixed(0) + "' " + (x[2] > 0 ? 'Rt' : 'Lt'), one = x => label(x[0], x[1]) + ', ' + offOne(x);
  function written(r) {      // approx. "A" 198+84, 95' Rt, I-15 NB between 4th St and 6th St (L-24)
    if (!r || !r.primary) return ''; const w = where(r);
    return 'approx. ' + one(r.primary) + (r.A && r.A !== r.primary ? ' (' + one(r.A) + ')' : '') + (w ? ', ' + w.route + ' ' + w.dir + (w.streets ? ' ' + w.streets : '') + (w.sheet ? ' (' + w.sheet + ')' : '') : '');
  }
  // grid coordinates of a plan station and offset (Rt +) on a line; null when the line or station is not in the project
  function point(line, sta, off = 0) {
    const L = line === MAIN ? A : LINES[line]; if (!L) return null;
    const s = line === MAIN ? sOf(sta) : sta; if (!(s >= L.segs[0][1] && s <= L.segs[L.segs.length - 1][2])) return null;
    return L.point(s, off);
  }
  const onMain = (N, E) => A.project(N, E)[0];      // the main-line reading beside a point, however far from the line
  // latitude and longitude along a line from one station to another (b null: that one spot) at an offset (Rt +): the map shape of an activity placed on the phone
  // (12/29/26). Stations as a reading gives them (the main line runs through its equation: order()); null outside the line.
  function path(line, a, b, off = 0, step = 300) {
    const L = line === MAIN ? A : LINES[line]; if (!L) return null; const lo = L.segs[0][1], hi = L.segs[L.segs.length - 1][2], ok = s => s >= lo && s <= hi;
    if (!ok(a) || (b != null && !ok(b))) return null; if (b == null) return [ne2ll(...L.point(a, off))];
    const n = Math.max(1, Math.floor(Math.abs(b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => ne2ll(...L.point(a + (b - a) * i / n, off)));
  }
  // ---- stake checks into one correction for the whole project (user, 12/26/26: "At what point would you make this correction constant across the project
  // aligment for stationing after how many checks", then "Proceed with this design implementation"). A check is what the app keeps when the inspector stands at
  // a stake and types its station: {N, E: the phone's steadied position before any correction (grid ft), dN, dE: the stake minus that position, line, sta, off,
  // typedOff, acc: the phone's ± ft, t: time (ms), id}. Every check measures how far the phone was off there, a "Check only" as much as a correction.
  // The rule (STAKE_RULE): 12 checks taken on a reading of ± 15 ft or better, on 3 different days, 3 in each third of the project (the layout sheets' range
  // along the main line), and an average that moves less than 1 ft when the last 3 checks are added. The shift is the least-squares N, E shift: every check
  // gives its miss along the line; a check whose offset was typed also gives its miss across it. A check without a typed offset says nothing across the line,
  // so where the checks do not fix one direction (fewer than 3 checks' worth: no typed offsets, stations on stretches that all run the same way), the shift
  // is given in the direction they do fix and left at zero in the other (partial: true): stations are corrected, left and right not yet.
  const STAKE_RULE = { n: 12, acc: 15, days: 3, each: 3, stable: 1, last: 3 };
  function stakeFit(list, o = {}) {
    const R = Object.assign({}, STAKE_RULE, o.rule || {}), dayOf = o.day || (t => new Date(t).toDateString());
    const lim = SH.length ? [Math.min(...SH.map(h => h[1])), Math.max(...SH.map(h => h[2]))] : [A.segs[0][1], A.segs[A.segs.length - 1][2]];
    const dir = (L, s) => { const s1 = L.segs[L.segs.length - 1][2], a = L.point(s + 1 > s1 ? s - 1 : s), b = L.point(s + 1 > s1 ? s : s + 1), h = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / h, (b[1] - a[1]) / h]; };
    const rows = [];
    for (const c of list || []) {
      if (!c || ![c.N, c.E, c.dN, c.dE].every(v => typeof v === 'number' && isFinite(v))) continue;
      const L = c.line === MAIN ? A : LINES[c.line]; if (!L) continue;
      const pN = c.N + c.dN, pE = c.E + c.dE, [tn, te] = dir(L, L.project(pN, pE)[0]), al = c.dN * tn + c.dE * te, ac = c.dE * tn - c.dN * te, sA = A.project(pN, pE)[0];
      rows.push({ id: c.id, t: c.t, line: c.line, sta: c.sta, off: c.off, typed: !!c.typedOff, only: !!c.only, acc: c.acc, dN: c.dN, dE: c.dE, tn, te, al, ac,
        ds: -al, dx: c.typedOff ? -ac : null,      // the phone read ds ft ahead of the stake (behind when negative) and dx ft right of it (left when negative)
        sA, third: Math.max(0, Math.min(2, Math.floor(3 * (sA - lim[0]) / (lim[1] - lim[0])))), day: dayOf(c.t), soft: !!c.soft, good: typeof c.acc === 'number' && c.acc <= R.acc && !c.soft });      // soft (12/29/26): a check at a plan point that may be built off its station measures the reading and is left out of the fit
    }
    const solve = g => { let a = 0, b = 0, d = 0, vN = 0, vE = 0;
      for (const r of g) { a += r.tn * r.tn; b += r.tn * r.te; d += r.te * r.te; vN += r.tn * r.al; vE += r.te * r.al; if (r.typed) { a += r.te * r.te; b -= r.te * r.tn; d += r.tn * r.tn; vN -= r.te * r.ac; vE += r.tn * r.ac; } }
      const h = Math.hypot(a - d, 2 * b), l1 = (a + d + h) / 2, l2 = (a + d - h) / 2; if (l1 < 3) return null;      // too few checks
      if (l2 >= 3) { const det = a * d - b * b; return { dN: (d * vN - b * vE) / det, dE: (a * vE - b * vN) / det, partial: false, need: 0 }; }
      let eN = b, eE = l1 - a; if (Math.hypot(eN, eE) < 1e-9) { eN = l1 - d; eE = b; } if (Math.hypot(eN, eE) < 1e-9) { eN = 1; eE = 0; } const n = Math.hypot(eN, eE); eN /= n; eE /= n;      // the direction the checks fix
      const k = (eN * vN + eE * vE) / l1; return { dN: k * eN, dE: k * eE, partial: true, need: Math.ceil(3 - l2) }; };      // need: checks with a typed offset that would fix the other direction
    const G = rows.filter(r => r.good).sort((p, q) => p.t - q.t), shift = solve(G), prev = G.length > R.last ? solve(G.slice(0, -R.last)) : null;
    const move = shift && prev ? Math.hypot(shift.dN - prev.dN, shift.dE - prev.dE) : null, days = new Set(G.map(r => r.day)).size, thirds = [0, 1, 2].map(i => G.filter(r => r.third === i).length);
    const mean = v => v.length ? v.reduce((x, y) => x + y, 0) / v.length : null, typed = G.filter(r => r.typed), ref = shift || (G.length ? { dN: mean(G.map(r => r.al * r.tn)), dE: mean(G.map(r => r.al * r.te)) } : null);
    for (const r of rows) r.same = !ref ? true : r.typed ? r.dN * ref.dN + r.dE * ref.dE > 0 : r.al * (r.tn * ref.dN + r.te * ref.dE) > 0;      // leans the way the average does
    const missing = [], more = (n, w) => `${n} more ${w}${n === 1 ? '' : 's'}`;
    if (G.length < R.n) missing.push(more(R.n - G.length, 'check'));
    if (days < R.days) missing.push(more(R.days - days, 'day'));
    ['South', 'Middle', 'North'].forEach((nm, i) => { if (thirds[i] < R.each) missing.push(`${nm}: ${R.each - thirds[i]} more`); });
    if (G.length >= R.n && !shift) missing.push('the offset typed on more checks');
    else if (G.length >= R.n && (move === null || move >= R.stable)) missing.push(move === null ? 'a steadier average' : `a steadier average (it moved ${move.toFixed(1)} ft with the last ${R.last})`);
    let since = null; if (o.since && shift) { const g = G.filter(r => r.t > o.since), was = solve(G.filter(r => r.t <= o.since)) || shift; if (g.length) since = { n: g.length, ds: -mean(g.map(r => r.al - (r.tn * was.dN + r.te * was.dE))) }; }      // the checks made after the correction was applied, against what the checks before it said: still ds ft ahead (behind when negative), along the line
    const by = rows.slice().sort((p, q) => p.sA - q.sA);
    return { rule: R, rows, n: rows.length, good: G.length, days, thirds, shift, move, same: G.filter(r => r.same).length, avg: { ds: mean(G.map(r => r.ds)), dx: mean(typed.map(r => r.dx)), nx: typed.length },
      missing, ok: !missing.length, span: by.length ? [by[0], by[by.length - 1]] : null, since };
  }
  return { station, stationNE, point, label, fmtOne, offOne, where, written, order, sheetAt, areaOf, ll2ne, ne2ll, onMain, path, stakeFit, lines: [MAIN, ...Object.keys(LINES)] };
 }
 // Steadies a stream of position fixes (12/22/26). Each fix: grid N, E (ft), the phone's accuracy (ft), the time (ms), and the phone's speed (ft/s)
 // and course (degrees from north) when it gives them. The position is carried forward with the speed and course, then pulled toward the new fix by
 // how good the fix is. It is carried forward two seconds at most, so after a gap the new fix decides. A fix worse than maxAcc is not used (null);
 // a fix far outside what the last ones allow is left out, up to three in a row.
 function tracker(o = {}) {
  const maxAcc = o.maxAcc || 165, num = v => typeof v === 'number' && isFinite(v); let N = 0, E = 0, vN = 0, vE = 0, P = -1, t = 0, skip = 0;
  return { add(n, e, acc, ms, speed, course) {
    acc = Math.max(acc || 0, 3); if (acc > maxAcc) return null;
    if (P < 0 || ms < t || ms - t > 15000) { N = n; E = e; vN = vE = 0; P = acc * acc; t = ms; skip = 0; return { N, E, sd: acc, used: true }; }
    const dt = (ms - t) / 1000, known = num(speed), told = known && speed > 1.5 && num(course), still = known && speed <= 1.5;
    if (told) { const h = course * Math.PI / 180; vN = speed * Math.cos(h); vE = speed * Math.sin(h); } else if (still || dt > 3) vN = vE = 0;      // otherwise a speed worked out from the fixes themselves (below), which fades so that the reading settles within a few seconds of stopping
    const dp = Math.min(dt, 2), pN = N + vN * dp, pE = E + vE * dp, q = still ? 0.8 : told ? 2.5 : 3, Pp = P + q * q * dt, rN = n - pN, rE = e - pE;      // how far it may have moved unseen
    if (Math.hypot(rN, rE) > 3 * Math.sqrt(Pp + acc * acc) + 15) {
      if (skip < 3) { skip++; t = ms; N = pN; E = pE; P = Pp; return { N, E, sd: Math.sqrt(P), used: false }; }
      N = n; E = e; vN = vE = 0; P = acc * acc; t = ms; skip = 0; return { N, E, sd: acc, used: true };      // it really moved: start again from the fix
    }
    const K = Pp / (Pp + acc * acc); N = pN + K * rN; E = pE + K * rE; P = (1 - K) * Pp; t = ms; skip = 0;
    if (!told && !still && dt > 0) { const b = (o.beta || 0.05) / dt, d = Math.pow(o.decay || 0.85, dt); vN = (vN + b * rN) * d; vE = (vE + b * rE) * d; const v = Math.hypot(vN, vE); if (v > 15) { vN *= 15 / v; vE *= 15 / v; } }
    return { N, E, sd: Math.sqrt(P), used: true };
  } };
 }
 const api = { init, tracker };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GpsStation = api;
})(typeof self !== 'undefined' ? self : this);
