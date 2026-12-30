// VerifyConstruct: the Diary section of the Daily Diary tab (12/23/26; the tab was named Daily Report until that day). User: "I want to start creating daily diary reports on this application";
// "Proceed with this implementation" (crew, equipment and extra work on the Diary section, the Word diary made from his own form);
// "there should be option for adding instructions to the diary template or removing any also an option to copy same template format as previous diary".
// The inspector's Daily Report (DDR) for a day is put together on the phone and written into his own blank Word form (today.json `ddr`, app/ddr_template.py).
// Nothing here calls a service: names, hours and tickets stay on the phone until he sends the Word file himself. Rules: rules/DDR_Rules.md (ids in brackets).
// Shares index.html's globals: $, esc, ITEMS, DAYS, TODAY, DAY, MEM, st, save, drawWork, VF, copyFrom, shrink. The first part (to "the screens") has no page in it
// and is what tests/diary_check.js runs.
const VD = (() => {
  // ---------------------------------------------------------------- zip (the Word file is a zip): read, write, no library
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b);
  function unzip(u8) {      // [{name, method, crc, csize, usize, data: the bytes as stored}]
    const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let e = u8.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('This is not a Word file.');
    const n = v.getUint16(e + 10, true), out = []; let p = v.getUint32(e + 16, true);
    for (let i = 0; i < n; i++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('The Word file could not be read.');
      const method = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), csize = v.getUint32(p + 20, true), usize = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const name = dec(u8.subarray(p + 46, p + 46 + nl)), d = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
      out.push({name, method, crc, csize, usize, data: u8.subarray(d, d + csize)}); p += 46 + nl + xl + cl;
    }
    return out;
  }
  const pipe = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
  async function inflate(e) { if (!e.method) return e.data; if (typeof DecompressionStream === 'undefined') throw new Error('This phone cannot open the diary form. Update iOS.'); return pipe(e.data, new DecompressionStream('deflate-raw')); }
  async function entry(name, bytes) {      // a new file for the zip, made smaller when the phone can
    const e = {name, method: 0, crc: crc32(bytes), csize: bytes.length, usize: bytes.length, data: bytes};
    if (typeof CompressionStream !== 'undefined' && !/\.jpe?g$/.test(name)) { const d = await pipe(bytes, new CompressionStream('deflate-raw')); if (d.length < bytes.length) { e.method = 8; e.data = d; e.csize = d.length; } }
    return e;
  }
  function zip(list) {
    const parts = [], dir = []; let off = 0;
    for (const e of list) {
      const n = enc(e.name), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, e.method, true); h.setUint16(10, 0, true); h.setUint16(12, 0x5C21, true);
      h.setUint32(14, e.crc, true); h.setUint32(18, e.csize, true); h.setUint32(22, e.usize, true); h.setUint16(26, n.length, true); h.setUint16(28, 0, true);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, e.method, true); c.setUint16(12, 0, true); c.setUint16(14, 0x5C21, true);
      c.setUint32(16, e.crc, true); c.setUint32(20, e.csize, true); c.setUint32(24, e.usize, true); c.setUint16(28, n.length, true); c.setUint32(42, off, true);
      parts.push(new Uint8Array(h.buffer), n, e.data); dir.push(new Uint8Array(c.buffer), n); off += 30 + n.length + e.data.length;
    }
    const dl = dir.reduce((s, b) => s + b.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, list.length, true); end.setUint16(10, list.length, true); end.setUint32(12, dl, true); end.setUint32(16, off, true);
    const out = new Uint8Array(off + dl + 22); let p = 0; for (const b of [...parts, ...dir, new Uint8Array(end.buffer)]) { out.set(b, p); p += b.length; } return out;
  }
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

  // ---------------------------------------------------------------- the Word diary
  const xml = s => String(s == null ? '' : s).replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fill = (s, m) => s.replace(/\{\{(\w+)\}\}/g, (a, k) => xml(m[k]));
  const dParts = d => { const [m, dd, y] = d.split('/').map(Number); return {m, d: dd, y: 2000 + y, dt: new Date(2000 + y, m - 1, dd)}; };
  const fileName = d => { const p = dParts(d); return `DDR_${p.m}.${p.d}.${String(p.y).slice(2)}_AD.docx`; };      // DDR_12.1.26_AD.docx [T-3]
  // W = {day, no, start, stop, weather, heads: [7], rows: [{tr, men, n, h: [7], e}], desc: [{t, b} | null], insp, reg, ot, dt, photos: [{jpeg, cap}]}
  async function docx(tpl, W) {
    const src = unzip(typeof tpl === 'string' ? unb64(tpl) : tpl), get = async n => { const e = src.find(x => x.name === n); if (!e) throw new Error('The diary form lacks ' + n); return dec(await inflate(e)); };
    const P = JSON.parse(await get('vc/proto.json')), p = dParts(W.day), wd = (p.dt.getDay() + 6) % 7, m = {};
    m.NO = W.no; m.DATE = `${p.m}/${p.d}/${p.y}`; m.DATEISO = `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; m.SIGNED = `${p.m}-${p.d}-${String(p.y).slice(2)}`;
    for (let i = 0; i < 7; i++) { m['X' + (i + 1)] = i === wd ? 'X' : ''; m['H' + (i + 1)] = (W.heads || [])[i] || ''; }
    m.START = W.start; m.STOP = W.stop; m.WEATHER = W.weather; m.INSPECTOR = W.insp; m.REG = W.reg; m.OT = W.ot; m.DT = W.dt;
    (W.rows || []).forEach((r, i) => { const n = i + 1; m['T' + n] = r.tr; m['M' + n] = r.men; m['N' + n] = r.n; m['E' + n] = r.e; (r.h || []).forEach((h, j) => { m[`A${n}_${j + 1}`] = h; }); });
    const desc = [P.blank, ...(W.desc || []).map(l => l && l.t ? fill(l.b ? P.b : P.p, {T: l.t}) : P.blank)].join('');
    const ph = W.photos || [], hex = () => [...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase(), used = new Set();
    const id8 = () => { let h; do h = hex(); while (used.has(h) || h > '7FFFFFFF'); used.add(h); return h; };      // every picture its own ids and file name [P-1]
    const pic = i => ph[i] ? fill(P.pic, {AID: id8(), EID: id8(), DOCPR: 30001 + i, N: i + 1, PICID: 30101 + i, FILE: `photo${String(i + 1).padStart(2, '0')}.jpeg`, RID: 'rIdVC' + (i + 1)}) : '';
    let rows = ''; const pairs = Math.max(3, Math.ceil(ph.length / 2));
    for (let k = 0; k < pairs; k++) rows += P.photo.replace('[[PIC1]]', pic(2 * k)).replace('[[PIC2]]', pic(2 * k + 1)) + fill(k === pairs - 1 ? P.last : P.cap, {CAP1: (ph[2 * k] || {}).cap, CAP2: (ph[2 * k + 1] || {}).cap});
    const doc = fill(await get('word/document.xml'), m).replace('[[DESC]]', desc).replace('[[PHOTOS]]', rows);
    let rels = await get('word/_rels/document.xml.rels'), types = await get('[Content_Types].xml');
    rels = rels.replace('</Relationships>', ph.map((x, i) => `<Relationship Id="rIdVC${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/photo${String(i + 1).padStart(2, '0')}.jpeg"/>`).join('') + '</Relationships>');
    if (ph.length && !/Extension="jpeg"/.test(types)) types = types.replace(/(<Types[^>]*>)/, '$1<Default Extension="jpeg" ContentType="image/jpeg"/>');
    const mine = {'word/document.xml': doc, 'word/_rels/document.xml.rels': rels, '[Content_Types].xml': types}, out = [];
    for (const e of src) { if (e.name.startsWith('vc/')) continue; out.push(e.name in mine ? await entry(e.name, enc(mine[e.name])) : e); }
    for (let i = 0; i < ph.length; i++) out.push(await entry(`word/media/photo${String(i + 1).padStart(2, '0')}.jpeg`, ph[i].jpeg));
    return zip(out);
  }
  // What a finished Word diary holds, for "Same as previous diary": {start, stop, weather, heads, crews: [{p: [{n, tr}], e: [text]}], items: [{title, text, refs}]}
  async function readDocx(u8) {
    const e = unzip(u8).find(x => x.name === 'word/document.xml'); if (!e) throw new Error('This is not a Word diary.');
    const x = dec(await inflate(e)), un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
    const text = s => un((s.replace(/<mc:Fallback>.*?<\/mc:Fallback>/gs, '').match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join(''));
    const cut = (a, b) => { const i = x.indexOf(a), j = x.indexOf(b, i + 1); return i < 0 ? '' : x.slice(i, j < 0 ? undefined : j); };
    const rowsOf = s => s.split(/<w:tr[ >]/).slice(1), cellsOf = r => r.split(/<w:tc>/).slice(1);
    const head = cut('Report No.', 'Hour '), lab = cut('Equipment and/or Labor', 'DESCRIPTION OF WORK'), des = cut('DESCRIPTION OF WORK', 'Inspector Hours');
    if (!lab || !des) throw new Error('This file is not the Inspector Daily Report form.');
    const o = {start: '', stop: '', weather: '', heads: [], crews: [], items: []}, sh = text(head).match(/Start:\s*(.*?)\s*Stop:\s*(\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?)/i); if (sh) { o.start = sh[1]; o.stop = sh[2]; }
    const hr = x.slice(x.lastIndexOf('<w:tr', x.indexOf('Equipment and/or Labor')), x.indexOf('Equipment and/or Labor') + lab.indexOf('</w:tr>')), hc = cellsOf(hr);
    if (hc.length === 9) { o.heads = hc.slice(1, 8).map(text).map(s => s.trim()).filter(Boolean); o.weather = text(hc[8]).trim(); }
    let cur = null; const hours = [];
    for (const r of rowsOf(lab).slice(1)) { const c = cellsOf(r); if (c.length !== 11) continue; const tr = text(c[0]).trim(), n = text(c[2]).trim(), eq = text(c[10]).trim(), h = c.slice(3, 10).map(text).map(s => s.trim());
      if (!tr && !n && !eq) { cur = null; continue; } if (!cur) o.crews.push(cur = {p: [], e: [], h: []});
      if (n) { cur.p.push({n, tr}); cur.h.push(h); } if (eq) cur.e.push(eq); }
    const ps = (des.match(/<w:p[ >].*?<\/w:p>/gs) || []).map(p => ({t: text(p).trim(), b: /<w:b\/>/.test(p.replace(/<w:pPr>.*?<\/w:pPr>/s, ''))})); let it = null, refs = false;
    const cl = ps.map(p => p.t).find(t => /^Contractors?\(?s?\)?:/i.test(t)); if (cl) o.contractor = (cl.match(/^Contractors?\(?s?\)?:\s*([^.]+)\./i) || [])[1] || '';
    for (const p of ps.slice(1)) {
      if (/^References:?$/i.test(p.t)) { refs = true; it = null; continue; }
      if (refs) { const k = o.items.find(i => p.t.startsWith(i.title + ':')); if (k) k.refs = p.t.slice(k.title.length + 1).trim(); continue; }
      if (p.b && /:$/.test(p.t)) { o.items.push(it = {title: p.t.slice(0, -1), text: '', refs: ''}); continue; }
      if (it && p.t) it.text += (it.text ? '\n' : '') + p.t;
    }
    if (o.heads.length === o.items.length) o.items.forEach((i, k) => { i.hdr = o.heads[k]; });
    const tac = o.heads.map((h, k) => /\(TA\)\s*$/.test(h) ? k : -1).filter(k => k >= 0); for (const c of o.crews) { c.ta = c.h.some(h => tac.some(k => h[k])) ? 1 : 0; delete c.h; }
    return o;
  }

  // ---------------------------------------------------------------- the diary of a day (pure: what it says and how it lands on the form)
  const uid = () => Math.random().toString(36).slice(2, 9);
  const TRADES = ['Foreman', 'Operator', 'Laborer'];
  const plain = s => String(s || '').replace(/[′’]/g, "'").replace(/[″”“]/g, '"').replace(/\s+/g, ' ').trim();
  const staNum = t => { const m = String(t).match(/(\d+)\+(\d+(?:\.\d+)?)/); return m ? +m[1] * 100 + +m[2] : null; }, staTxt = s => `${Math.floor(s / 100)}+${String(Math.floor(s % 100)).padStart(2, '0')}`;
  // An item's name without where it is: the line and stations at its end and the direction are taken off [I-4]
  const bare = t => String(t || '').replace(/\s*\b[A-Z][A-Z0-9_]*\s+\d+\+\d\d(?:\.\d+)?\s+to\s+\d+\+\d\d(?:\.\d+)?\s*$/, '').replace(/\s+\b(?:NB|SB|EB|WB)\b/g, '').trim();
  const bidOf = s => { const m = String(s || '').match(/^(\d+)\s+(?:F\s+)?(.+?)\s+\((?:[A-Z]{2,5})\)/); return m ? {no: m[1], t: m[2]} : null; };      // "295 Concrete (Ditch Lining) (CY) · measured…"
  const sysOf = name => (String(name).match(/^(?:DS|MVP|RW|SW|CB)\s?\d+[A-Za-z]?/) || [''])[0];
  function titleOf(it, stage) {      // bid item of the stage, a dash, its title, the system in brackets [I-2, I-3]; no bid item: the item's own name
    const name = bare(it.title), b = bidOf((it.bids || [])[stage]), sys = sysOf(name);
    return b ? `${b.no} – ${b.t}${sys ? ` (${sys})` : ''}` : name;
  }
  // Column header: the upright cell of the form holds two lines of about 16 letters [I-5]
  const SHORT = [[/Jointed Plain Concrete Pavement/i, 'JPCP'], [/Reinforced Concrete Pipe/i, 'RCP'], [/Concrete Flared End Section/i, 'FES'], [/Flared End Section/i, 'FES'], [/Class 2 Aggregate Base/i, 'Cl 2 AB'], [/Aggregate Base/i, 'AB'], [/Hot Mix Asphalt/i, 'HMA'],
    [/\s*\((?:CY|LF|EA|TON|SQFT|SQYD|LS)\)/, ''], [/Retaining Wall/i, 'RW'], [/Structur(?:e|al)\b/i, 'Str'], [/Concrete/i, 'Conc'], [/Excavation/i, 'Exc'], [/Roadway/i, 'Rdwy'], [/Pavement/i, 'Pvmt'], [/Alternative/i, 'Alt'], [/Drainage/i, 'Drain'], [/\band\b/i, '&'], [/\bRoad\b/i, 'Rd']],
    SHORTER = [[/Backfilling/i, 'Backfill'], [/Grading/i, 'Grade'], [/Compaction/i, 'Comp'], [/Subgrade/i, 'Subgr'], [/Barrier/i, 'Barr'], [/Minor/i, 'Min']];
  // how wide a line sets in the form's font (Calibri, in ems); the cell takes about 6.9 em a line, two lines
  const CW = {a: .479, b: .525, c: .423, d: .525, e: .498, f: .305, g: .471, h: .525, i: .229, j: .239, k: .455, l: .229, m: .799, n: .525, o: .527, p: .525, q: .525, r: .349, s: .391, t: .335, u: .525, v: .452, w: .715, x: .433, y: .453, z: .395,
    A: .579, B: .544, C: .533, D: .615, E: .488, F: .459, G: .631, H: .623, I: .252, J: .319, K: .52, L: .42, M: .855, N: .646, O: .662, P: .517, Q: .673, R: .543, S: .459, T: .487, U: .642, V: .567, W: .89, X: .519, Y: .487, Z: .468,
    ' ': .226, '–': .498, '-': .306, '(': .303, ')': .303, '.': .252, ',': .25, '&': .682, '"': .401, "'": .221, '/': .386, ':': .267};
  const HCAP = 6.9, wOf = t => [...t].reduce((n, c) => n + (CW[c] || .507), 0);
  const linesOf = h => { const out = ['']; for (const w of plain(h).split(' ')) { const l = out[out.length - 1]; if (!l) out[out.length - 1] = w; else if (wOf(l + ' ' + w) <= HCAP) out[out.length - 1] = l + ' ' + w; else out.push(w); } return out; };
  const fits = h => { const l = linesOf(h); return l.length <= 2 && l.every(x => wOf(x) <= HCAP); };
  function headOf(title) {      // shortened only as far as it must be; what still does not fit is left for the inspector (lint: fit)
    const tidy = h => h.replace(/\s*\(([^()]+)\)(?= \(([^()]+)\))/, (m, a, b) => b.startsWith(a) ? '' : m);      // "(RW) (RW 1)" says it twice
    let h = plain(title); if (fits(h)) return h;
    for (const [re, to] of SHORT) { h = tidy(h.replace(re, to)); if (fits(h)) return h; }
    const mid = /\s*\(([^()]+)\)(?= \()/;      // "(Ditch Lining) (DS 1)": the words without their brackets
    if (mid.test(h)) { const u = h.replace(mid, ' $1'); if (fits(u)) return u; }
    for (const [re, to] of SHORTER) { const t = h.replace(re, to); if (fits(t)) return t; }
    return h;
  }
  // Where the work was, as the diary writes it: station range, offset, freeway and place, all from the item's plan callout [D-6, D-7]
  function planOf(it) {
    const l0 = plain((it.loc || [])[0]).split(' · '), l1 = plain((it.loc || [])[1]).split(' · '), sta = l0.find(s => /\d+\+\d\d/.test(s)) || '', side = l0.find((s, i) => i && /\b(?:Lt|Rt|median)\b/i.test(s) && !/\d+\+\d\d/.test(s)) || '';
    const m = sta.match(/"([^"]+)"\s*([\d+.]+)\s+to\s+([\d+.]+)/); let place = l1[0] || ''; if (/^[A-Z][a-z]/.test(place)) place = place[0].toLowerCase() + place.slice(1);
    return {sta, line: m ? m[1] : '', a: m ? staNum(m[2]) : null, b: m ? staNum(m[3]) : null, off: side.includes(',') ? side.slice(side.indexOf(',') + 1).trim() : side, fwy: l0[0] && !/\d+\+\d\d/.test(l0[0]) ? l0[0] : '', place};
  }
  function ranges(it, photos, note) {      // {set, photos, plan}: the station text of each choice, '' when there is none
    const p = planOf(it), o = {set: '', photos: '', plan: p.sta, flag: ''};
    const lim = String(note || '').match(/^(?:Limits|Station): (.+)$/m);
    if (lim) { const parts = lim[1].split(' to ').map(s => s.replace(/\s*\([^)]*\)/g, '').trim()), n = parts.map(staNum), ln = s => (s.match(/"([^"]+)"/) || [])[1];
      if (parts.length === 2 && n[0] !== null && n[1] !== null && Math.abs(n[0] - n[1]) >= 1) { const [x, y] = n[0] <= n[1] ? parts : [parts[1], parts[0]]; o.set = ln(x) === ln(y) ? `${x} to ${y.replace(/^"[^"]*"\s*/, '')}` : `${x} to ${y}`; }
      else if (parts.length === 2) o.flag = 'Begin and end are the same station';
      else if (n[0] !== null) o.set = parts[0]; }
    const st = (photos || []).map(x => { const m = String(x.where || '').match(/approx\. "([^"]+)" (\d+\+\d\d)/); return m && (!p.line || m[1] === p.line) ? staNum(m[2]) : null; }).filter(v => v !== null);
    if (st.length && p.a !== null) { const lo = Math.min(p.a, p.b), hi = Math.max(p.a, p.b), cl = v => Math.max(lo, Math.min(hi, v)), a = cl(Math.min(...st)), b = cl(Math.max(...st));
      o.photos = b - a >= 10 ? `"${p.line}" ${staTxt(a)} to ${staTxt(b)}` : `"${p.line}" ${staTxt(a)}`; o.out = st.filter(v => v < lo - 50 || v > hi + 50).length; }
    if (o.set && o.set === o.plan) o.set = '';
    return o;
  }
  const whereOf = (it, sta) => { const p = planOf(it); return [sta, p.off, [p.fwy, p.place].filter(Boolean).join(', ')].filter(Boolean).join(', '); };
  // A stage's requirement as the diary states it: plain words, no pointers to other documents [D-3, D-5]
  function reqPlain(how, text, measured) {
    let t = plain(text).replace(/\.$/, '').replace(/\s*\((?:[^()]*\b(?:RFI|approx|Note \d|no cross sections|see)\b[^()]*)\)/gi, '').replace(/[;,:]?\s*see the RFI[^;.]*/gi, '').replace(/\s*\(see RFI\)/gi, '').trim();
    const i = t.indexOf(': '); if (i > 0 && i < 48) { const label = t.slice(0, i), rest = t.slice(i + 2), said = label.toLowerCase().split(/[^a-z]+/).some(w => w.length >= 5 && rest.toLowerCase().includes(w.slice(0, 5)));
      t = said ? rest : `${/^[A-Z]{2,}\b/.test(label) ? label : label[0].toLowerCase() + label.slice(1)} ${rest}`; }
    if (measured) t += ` (measured ${plain(measured)})`;
    return t;
  }
  const listOf = l => l.length < 2 ? l.join('') : l.some(s => /[,;]/.test(s)) ? l.slice(0, -1).join('; ') + '; and ' + l[l.length - 1] : l.length === 2 ? l.join(' and ') : l.slice(0, -1).join(', ') + ', and ' + l[l.length - 1];
  const sent = s => { s = plain(s); return s ? s[0].toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.') : ''; };
  // The text of one work item: who did what and where, then what was verified; extra work is said once, at the start [X-4, X-9]
  function draft(o) {      // {who, did, where, checks: [plain], ta, signed, why}
    const out = [];
    if (o.ta) out.push(sent(`${o.signed ? 'Extra work' : 'The contractor is requesting this operation as extra work'}${o.why ? (o.signed ? ': ' : '; ') + plain(o.why).replace(/\.$/, '') : ''}`));
    if (o.did || o.where) out.push(sent(`${o.who || 'The contractor'} ${plain(o.did) || 'worked on this item'}${o.where ? ', ' + o.where : ''}`));
    if (o.checks && o.checks.length) out.push(sent('Verified ' + listOf(o.checks)));
    return out.join(' ');
  }
  function refsOf(list) {      // by kind: plan sheets and details, Standard Plans, Std Specs, SP [R-1]
    const k = s => /^(?:RSP|Std Plans?)\b/.test(s) ? 1 : /^Std Specs?\b/.test(s) ? 2 : /^SP\b/.test(s) ? 3 : 0, l = [...new Set((list || []).map(plain).filter(s => s && s !== 'None'))].sort((a, b) => k(a) - k(b));
    const sp = l.filter(s => k(s) === 2).map(s => s.replace(/^Std Specs?\s*/, '')), rest = l.filter(s => k(s) !== 2), at = rest.findIndex(s => k(s) === 3);
    if (sp.length) rest.splice(at < 0 ? rest.length : at, 0, (sp.length > 1 ? 'Std Specs ' : 'Std Spec ') + listOf(sp).replace(/;/g, ','));
    return rest.join('; ');
  }
  const capOf = (sname, name) => { const w = plain(sname).split(' '); return w.length >= 3 ? w.slice(0, 8).join(' ') : plain(`${sysOf(name) || name} ${sname.toLowerCase()}`).split(' ').slice(0, 8).join(' '); };      // 3 to 8 words, never the place [P-2]

  // Columns: extra work first, then the rest in the day's order; the form has seven [I-6, X-3]
  const colsOf = D => [...D.items.filter(i => i.ta), ...D.items.filter(i => !i.ta)];
  const taTitle = i => i.ta && !/\(TA\)\s*$/.test(i.title) ? `${i.title} (TA)` : i.title, taHead = i => i.ta && !/\(TA\)\s*$/.test(i.hdr) ? `${i.hdr} (TA)` : i.hdr;
  // Rows: the ticket's crew first, then the others, an empty row between crews; equipment by time from the crew's first row [L-3, L-8, X-6]
  function tableRows(D) {
    const cols = colsOf(D).slice(0, 7).map(i => i.id), order = [...D.crews.filter(c => c.ta && cols.includes(c.ta)), ...D.crews.filter(c => !(c.ta && cols.includes(c.ta)))].filter(c => c.p.some(p => plain(p.n)) || c.e.some(e => plain(e.x))), rows = [];
    order.forEach((c, k) => {
      if (k) rows.push({tr: '', men: '', n: '', h: Array(7).fill(''), e: ''});
      const ps = c.p.filter(p => plain(p.n)), eq = c.e.filter(e => plain(e.x)).sort((a, b) => (a.at || 9e15) - (b.at || 9e15)), n = Math.max(ps.length, eq.length);
      for (let i = 0; i < n; i++) { const p = ps[i]; rows.push({tr: p ? p.tr || '' : '', men: p ? '1' : '', n: p ? p.n || '' : '', h: cols.map(id => p && p.h ? p.h[id] || '' : '').concat(Array(7).fill('')).slice(0, 7), e: eq[i] ? eq[i].x || '' : ''}); }
    });
    return rows;
  }
  let PRIME = 'The contractor';      // the prime contractor and the inspector come with the encrypted project data (ddr), never in this public file
  const contractors = D => D.contractor || [...new Set(D.crews.map(c => plain(c.name)).filter(Boolean))].join(', ') || PRIME;
  const withNote = i => [String(i.text || '').trim(), String(i.note || '').trim()].filter(Boolean).join(' ');      // the inspector's note follows the item's text, as he typed it (user, 12/24/26)
  function descOf(D, S) {      // the Description of Work as paragraphs: {t, b} or null for an empty line [D-1, D-2, R-1 to R-4]
    const c = contractors(D), out = [{t: `Contractor${c.includes(',') ? 's' : ''}: ${c}.${D.weather ? ` Weather was ${plain(D.weather).toLowerCase()}.` : ''}`}], items = colsOf(D);
    for (const i of items) { out.push(null, {t: taTitle(i) + ':', b: 1, i: i.id}); for (const l of withNote(i).split(/\n+/).map(s => s.trim()).filter(Boolean)) out.push({t: l, i: i.id}); }
    const refs = items.filter(i => plain(i.refs));
    if (refs.length && !((S && S.off) || {}).reflist) { out.push(null, {t: 'References:'}); for (const i of refs) out.push(null, {t: `${taTitle(i)}: ${plain(i.refs)}`}); }
    return out;
  }
  const textOf = (D, S) => descOf(D, S).map(l => l ? l.t : '').join('\n');
  // ---- the instructions the diary follows (user, 12/23/26: an option to add one or remove any). Built in: the standing diary rules the app can see.
  const RULES = [
    ['loc', 'No location in titles or column headers', 'I-4'], ['elev', 'No elevations in the Description of Work', 'D-5'], ['comp', 'No compaction percentage, just "compacted"', 'D-5'],
    ['refs', 'No references in the Description of Work', 'D-5'], ['stage', 'No stage numbers, sequence or upcoming steps', 'D-5'], ['ltrt', 'No Lt or Rt offsets in the verified dimensions', 'D-5'],
    ['insp', 'No inspector summary', 'D-5'], ['hours', 'Hours only from an extra work ticket', 'L-1'], ['cap', 'Captions 3 to 8 words, never the location', 'P-2'], ['fit', 'Column headers short enough to fit', 'I-5'], ['reflist', 'End with a References list', 'R-1']];
  const LOC = /\d+\+\d\d|\b(?:NB|SB|EB|WB|Lt|Rt)\b/;
  function lint(D, S) {      // [{id, at: item id or '', what}]: what does not follow the instructions that are on, and what the form cannot hold
    const off = (S && S.off) || {}, on = k => !off[k], out = [], add = (id, at, what) => out.push({id, at, what}), cols = colsOf(D);
    for (const i of cols) {
      const name = plain(i.title) ? taTitle(i) : i.ta ? 'Extra work ticket' : 'Work item'; if (!plain(i.title).replace(/^CCO \d*\s*–?\s*/, '')) add('', i.id, `No title: ${name}`);
      if (on('loc') && (LOC.test(i.title) || LOC.test(i.hdr))) add('loc', i.id, `Location in the title: ${name}`);
      if (on('fit') && !fits(taHead(i))) add('fit', i.id, `Column header too long for its cell: ${taHead(i)}`);
      const t = withNote(i); if (!plain(t)) { add('', i.id, `No description: ${name}`); continue; }
      let m;
      if (on('elev') && (m = t.match(/\b(?:elev(?:ation)?s?\.?|EL\.?)\s*(?:of\s*)?\d[\d,.]*|(?<![+\d.])\b\d{3,4}\.\d{2}\b(?!\s*(?:'|′|ft|feet|"|″|CY|LF|SF|%))/i))) add('elev', i.id, `Elevation in the text: "${m[0]}" (${name})`);
      if (on('comp') && (m = t.match(/\d+\s*%\s*(?:relative\s+)?compaction|compact\w*\s+to\s+(?:at least\s+)?\d+\s*%|\d+\s*%\s+RC\b/i))) add('comp', i.id, `Compaction percentage: "${m[0]}" (${name})`);
      if (on('refs') && (m = t.match(/\bStd\.? (?:Specs?|Plans?)\b[^,.;]*|\bSP \d[\d-.]*|\bSection \d[\d-.]*|\bRSP [A-Z]\w*|\b(?!(?:I|SR|US|CCO|CO|RFI|EB|WB|NB|SB|TA|DS|RW|SW|MVP)-)[A-Z]{1,3}\d?-\d+[a-z]?\b(?! ?\+)/))) add('refs', i.id, `Reference in the text: "${m[0]}" (${name})`);
      if (on('stage') && (m = t.match(/\bStage \d+\b(?! ?[A-Z]\b)|\bnext (?:step|stage)\b|\bupcoming\b/i))) add('stage', i.id, `Stage or sequence in the text: "${m[0]}" (${name})`);
      const v = t.slice(t.search(/\bVerified\b/) < 0 ? t.length : t.search(/\bVerified\b/));
      if (on('ltrt') && (m = v.match(/\d[\d.]*\s*(?:'|ft)\s*(?:Lt|Rt)\b/))) add('ltrt', i.id, `Lt / Rt offset in the verified dimensions: "${m[0]}" (${name})`);
      if (on('insp') && (m = t.match(/\bInspector (?:observed|noted|witnessed|verified that)\b/i))) add('insp', i.id, `Inspector summary: "${m[0]}" (${name})`);
      for (const c of (S && S.custom) || []) if (c.on !== 0) for (const q of (/\b(?:never|no|don't|do not|avoid|without)\b/i.test(c.t) ? c.t.match(/"[^"]{2,}"/g) || [] : [])) if (t.toLowerCase().includes(q.slice(1, -1).toLowerCase())) add('own', i.id, `Your instruction "${c.t}": ${q} is in the text (${name})`);
      if (on('cap')) for (const p of (i.ph || []).filter(p => p.on)) { const w = plain(p.cap).split(' ').filter(Boolean).length; if (w < 3 || w > 8 || LOC.test(p.cap)) { add('cap', i.id, `Caption ${!p.cap ? 'missing' : LOC.test(p.cap) ? 'names the location' : 'not 3 to 8 words'}: ${plain(p.cap) || name}`); break; } }
    }
    if (on('hours')) for (const c of D.crews) for (const p of c.p) for (const [id, h] of Object.entries(p.h || {})) { const it = D.items.find(i => i.id === id); if (h && it && !(it.ta && c.ta === id)) { add('hours', '', `Hours with no ticket: ${p.n || 'a name'} under ${taHead(it) || taTitle(it)}`); break; } }
    if (cols.length > 7) add('', '', `${cols.length} work items: the form has 7 columns, so ${cols.slice(7).map(taTitle).join(', ')} ${cols.length > 8 ? 'have' : 'has'} no column`);
    const n = tableRows(D).length; if (n > 32) add('', '', `${n} rows of names and equipment: the form has 32`);
    if (!plain(D.no)) add('', '', 'No report number');
    return out;
  }
  function sheetOf(D, photos, S) {      // the diary as the Word form takes it (docx above)
    const cols = colsOf(D).slice(0, 7);
    return {day: D.day, no: D.no, start: D.start, stop: D.stop, weather: D.weather, heads: cols.map(taHead), rows: tableRows(D).slice(0, 32), desc: descOf(D, S), insp: D.insp, reg: D.reg, ot: D.ot, dt: D.dt, photos: photos || [], ids: cols.map(i => i.id)};
  }
  // ---------------------------------------------------------------- the PDF diary (user, 12/24/26: "A user should always have an option to export diary into a pdf, or word document file")
  // The sheet the Word file is filled from (sheetOf), drawn in the form's arrangement: page 1 the report line and the table, then the Description of Work
  // with the signature block, then the pictures. Written by hand like the zip: Helvetica (a standard font, nothing embedded), the photos as the JPEGs they are.
  // F = the form's own parts from the blank (ddr.form): {stamp: [lines], logo: {w, h, data: RGB bytes, deflated}}.
  const PWID = ['11611616322c22c37929b0bf14d14d18524811614d11611622c22c22c22c22c22c22c22c22c22c11611624824824822c3f729b29b2d22d229b26330a2d21161f429b22c3412d230a29b30a2d229b2632d229b3b029b29b2631161161161d522c14d22c22c1f422c22c11622c22c0de0de1f40de34122c22c22c22c14d1f411622c1f42d21f41f41f414e10414e24815e22c15e0de22c14d3e822c22c14d3e829b14d3e815e26315e15e0de0de14d14d15e22c3e814d3e81f414d3b015e1f429b11614d22c22c22c22c10422c14d2e117222c24814d2e114d19024814d14d14d22c21911614d14d16d22c34234234226329b29b29b29b29b29b3e82d229b29b29b29b1161161161162d22d230a30a30a30a30a24830a2d22d22d22d229b29b26322c22c22c22c22c22c3791f422c22c22c22c11611611611622c22c22c22c22c22c22c24826322c22c22c22c1f422c1f4', '11614d1da22c22c3792d20ee14d14d18524811614d11611622c22c22c22c22c22c22c22c22c22c14d14d2482482482633cf2d22d22d22d229b26330a2d211622c2d22633412d230a29b30a2d229b2632d229b3b029b29b26314d11614d24822c14d22c26322c26322c14d26326311611622c11637926326326326318522c14d26322c30a22c22c1f418511818524815e22c15e11622c1f43e822c22c14d3e829b14d3e815e26315e15e1161161f41f415e22c3e814d3e822c14d3b015e1f429b11614d22c22c22c22c11822c14d2e117222c24814d2e114d19024814d14d14d26322c11614d14d16d22c3423423422632d22d22d22d22d22d23e82d229b29b29b29b1161161161162d22d230a30a30a30a30a24830a2d22d22d22d229b29b26322c22c22c22c22c22c37922c22c22c22c22c11611611611626326326326326326326324826326326326326322c26322c'].map(t => t.match(/.{3}/g).map(h => parseInt(h, 16)));      // widths of the codes 32 to 255, regular and bold
  const WAN = {'€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135, '‰': 137, 'Š': 138, '‹': 139, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, 'š': 154, '›': 155, 'œ': 156, 'ž': 158, 'Ÿ': 159};
  const PSUB = {'′': "'", '″': '"', '≈': '~', '≤': '<=', '≥': '>=', '→': '->', '−': '-', '‑': '-', '‐': '-', '\t': ' ', '\n': ' ', '\u00a0': ' ', '\u2009': ' ', '\u202f': ' '};
  const codes = t => { const o = []; for (const ch of String(t == null ? '' : t)) for (const c of (PSUB[ch] !== undefined ? PSUB[ch] : ch)) { const n = c.charCodeAt(0); o.push(WAN[c] || ((n >= 32 && n <= 126) || (n >= 160 && n <= 255) ? n : 63)); } return o; };
  const tw = (t, size, bold) => codes(t).reduce((a, c) => a + PWID[bold ? 1 : 0][c - 32], 0) * size / 1000;
  const wrapP = (t, size, bold, w) => {      // lines no wider than w; a word longer than the line is cut
    const out = []; let line = '';
    for (let wd of String(t == null ? '' : t).split(/\s+/).filter(Boolean)) {
      const tt = line ? line + ' ' + wd : wd; if (tw(tt, size, bold) <= w) { line = tt; continue; }
      if (line) out.push(line);
      while (tw(wd, size, bold) > w && wd.length > 1) { let k = wd.length - 1; while (k > 1 && tw(wd.slice(0, k), size, bold) > w) k--; out.push(wd.slice(0, k)); wd = wd.slice(k); }
      line = wd;
    }
    if (line) out.push(line); return out.length ? out : [''];
  };
  const jpegInfo = u => {      // {w, h, n: colour components} from the frame header
    let q = 2; while (q + 9 < u.length) { if (u[q] !== 0xFF) { q++; continue; } const m = u[q + 1]; if (m === 0xFF) { q++; continue; }
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return {h: (u[q + 5] << 8) | u[q + 6], w: (u[q + 7] << 8) | u[q + 8], n: u[q + 9]};
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { q += 2; continue; } q += 2 + ((u[q + 2] << 8) | u[q + 3]); }
    return null;
  };
  // The form's pages are drawn once, by sheetDraw, for the PDF and for the template on Diary Report (user, 12/24/26: "The Diary Report should match the exact
  // template selected"). B is the pen: line, box, text, up, logo, photo, next, and two that only the template on the screen has: zone (the place a tap opens,
  // which also lights up when it was just filled) and cue (what an empty part says to add). The PDF's pen leaves those two out, so the file is as before.
  const fitT = (t, x, size, o) => { o = o || {}; t = plain(t); if (!t) return null; let sz = size; if (o.w) while (sz > 4.5 && tw(t, sz, o.b) > o.w) sz -= 0.25; const wd = tw(t, sz, o.b); return {t, sz, wd, x: o.a === 'c' ? x - wd / 2 : o.a === 'r' ? x - wd : x}; };
  function sheetDraw(W, F, B) {
    const L = 36, R = 576, {line, box, text, up, zone, cue} = B, head = t => { box(L, 36, 540, 16); text(t, 306, 47.5, 9, {a: 'c', b: 1}); };
    const p = dParts(W.day), wd = (p.dt.getDay() + 6) % 7, st = (F && F.stamp) || [], ids = W.ids || [], filled = k => (W.rows || []).some(r => plain(r[k]));
    // page 1: logo, job stamp, report line, the table
    if (F && F.logo) B.logo(F.logo, L + 6, 44, 118, 74);
    box(196, 36, 180, 92); text('Job Stamp:', 286, 47, 7, {a: 'c'}); st.slice(0, 5).forEach((t, i) => text(t, 286, 62 + i * 13.5, 8, {a: 'c', b: 1, w: 172}));
    text('Report No.:', 392, 50, 8); text(W.no, 440, 50, 9, {b: 1, w: 130}); if (!plain(W.no)) cue('Add report no.', 440, 50, 8.5); line(438, 53, R, 53, 0.5);
    text('Date:', 392, 68, 8); text(`${p.m}/${p.d}/${p.y}`, 440, 68, 9); line(438, 71, R, 71, 0.5);
    text('Day:', 392, 91, 8); ['M', 'T', 'W', 'Th', 'F', 'S', 'S'].forEach((d, i) => { const x = 422 + i * 22; box(x, 78, 22, 12, 0.5); box(x, 90, 22, 12, 0.5); text(d, x + 11, 87, 7.5, {a: 'c', b: 1}); if (i === wd) text('X', x + 11, 99.3, 8.5, {a: 'c', b: 1}); });
    text('Shift Hours', 392, 121, 8); text('Start:', 440, 121, 8); text(W.start, 463, 121, 8.5, {b: 1, w: 44}); text('Stop:', 511, 121, 8); text(W.stop, 532, 121, 8.5, {b: 1, w: 44});
    zone('head', 386, 38, 190, 90, {l: 'Report number, date and shift hours'});
    text('Inspectors Daily Report', 306, 151, 14, {a: 'c', b: 1});
    const y0 = 162, cw = 31, hh = 96, sh = 22, rh = 13.4, N = 32, yr = y0 + hh + sh, yb = yr + N * rh;
    box(228, y0, 217, 16, 0.75, 0.85); text('Hour – Item No.', 336.5, y0 + 11.5, 9, {a: 'c'});
    box(L, y0, 540, yb - y0, 1.2); line(L, y0 + hh, R, y0 + hh, 0.75); line(L, yr, R, yr, 1.2); line(228, y0, 228, yb, 1.2); line(445, y0, 445, yb, 1.2);
    for (let i = 1; i < 7; i++) line(228 + i * cw, y0 + 16, 228 + i * cw, yb, 0.5);
    line(102, y0 + hh, 102, yb, 0.5); line(128, y0 + hh, 128, yb, 0.5);
    text('Weather:', 450, y0 + 13, 9, {b: 1}); wrapP(plain(W.weather), 9, 0, 120).slice(0, 5).forEach((l, i) => text(l, 450, y0 + 28 + i * 11, 9));
    text('Equipment and/or Labor:', 40, y0 + hh - 5, 9, {b: 1});
    (W.heads || []).slice(0, 7).forEach((h, i) => { h = plain(h); if (!h) return; let sz = 8, ls; do { sz -= 0.5; ls = wrapP(h, sz, 0, hh - 16 - 8); } while (ls.length > 3 && sz > 5); ls = ls.slice(0, 3); const lh = sz + 1.5, x = 228 + i * cw + cw / 2 - ls.length * lh / 2 + 0.8 * sz; ls.forEach((l, k) => up(l, x + k * lh, y0 + hh - 4, sz)); });
    const sub = (a, b, cx) => { text(a, cx, yr - 13, 6.5, {a: 'c'}); text(b, cx, yr - 5, 6.5, {a: 'c'}); };
    sub('Description', '(Labor Trade)', 69); sub('No.', 'Men', 115); sub('Description', '(Of Equip Or Labor Name)', 178); sub('Description', '(Equipment Used)', 510.5);
    for (let i = 0; i < N; i++) { const y = yr + i * rh, r = (W.rows || [])[i], b = y + rh - 3.8; if (i) line(L, y, R, y, 0.5); if (!r) continue;
      text(r.tr, 39, b, 8, {w: 60}); text(r.men, 115, b, 8, {a: 'c'}); text(r.n, 131, b, 8, {w: 94}); (r.h || []).slice(0, 7).forEach((h, k) => text(h, 228 + k * cw + cw / 2, b, 8, {a: 'c', w: cw - 4})); text(r.e, 448, b, 8, {w: 125}); }
    if (!filled('n')) cue('Add crew', 131, yr + rh - 3.8, 8); if (!filled('e')) cue('Add equipment', 448, yr + rh - 3.8, 8);
    zone('crew', L, yr, 409, N * rh, {l: 'Crew'}); zone('equip', 445, yr, 131, N * rh, {l: 'Equipment'}); zone('head', 445, y0, 131, hh + sh, {l: 'Weather'});
    ids.slice(0, 7).forEach((id, i) => zone('i:' + id, 228 + i * cw, y0 + 16, cw, hh + sh - 16, {a: 'word', id, l: 'Column header: ' + plain((W.heads || [])[i])}));
    B.next();
    // the Description of Work, as many pages as it takes, then the signature block on its last page
    const ls = []; for (const l of W.desc || []) { if (!l || !plain(l.t)) { ls.push(null); continue; } for (const t of wrapP(l.t, 10, l.b, 518)) ls.push({t, b: l.b, i: l.i}); }
    while (ls.length && !ls[ls.length - 1]) ls.pop(); const DB = 640; let k = 0;
    do {
      head('DESCRIPTION OF WORK'); box(L, 36, 540, DB - 36, 1.2); let y = 68; while (k < ls.length && !ls[k]) k++; const zs = new Map();
      while (k < ls.length) { const l = ls[k]; if (!l) { y += 7; k++; continue; } if (y > DB - 10 || (l.b && y + 13 > DB - 10 && y > 68)) break; text(l.t, 47, y, 10, {b: l.b}); if (l.i) { if (!zs.has(l.i)) zs.set(l.i, [y - 10, y + 3]); zs.get(l.i)[1] = y + 3; } else if (zs.size) { const q = [...zs.values()].pop(); if (!q[2]) q[2] = y - 10; } y += 13; k++; }
      [...zs].forEach(([id, q], n, a) => { const to = n + 1 < a.length ? a[n + 1][1][0] : q[2] || q[1] + 7; zone('i:' + id, 40, q[0], 532, Math.max(q[1], to) - q[0], {a: 'word', id, l: 'Wording'}); });
      if (k >= ls.length) {
        if (!ids.length) { cue('Add work', 47, y + 7, 10); zone('additem', 40, y - 6, 532, 20, {l: 'Add work'}); }
        line(60, 686, R, 686, 0.75); text('Name:', 64, 698, 8.5); text(W.insp, 96, 698, 9, {w: 140}); text('Signature', 250, 698, 8.5); text('Date', 470, 698, 8.5); text(`${p.m}-${p.d}-${String(p.y).slice(2)}`, 495, 698, 9);
        text('Inspector Hours:', 64, 722, 8.5); text('Reg:', 240, 722, 8.5); text(W.reg, 263, 722, 9, {w: 56}); line(260, 725, 322, 725, 0.5); text('OT:', 350, 722, 8.5); text(W.ot, 371, 722, 9, {w: 52}); line(368, 725, 426, 725, 0.5); text('DT:', 455, 722, 8.5); text(W.dt, 476, 722, 9, {w: 52}); line(473, 725, 531, 725, 0.5);
        zone('head', 60, 688, 516, 40, {l: 'Inspector and hours'});
      }
      B.next();
    } while (k < ls.length);
    // the pictures: two across, three rows a page, upright 3:4 at the Word form's size, the caption under each
    const ph = W.photos || [], pairs = Math.max(3, Math.ceil(ph.length / 2)), PHH = 182, CH = 32;
    for (let pg = 0; pg * 3 < pairs; pg++) {
      const rows = Math.min(3, pairs - pg * 3); head('DAILY SITE PICTURES'); box(L, 36, 540, 16 + rows * (PHH + CH), 1.2); line(306, 52, 306, 52 + rows * (PHH + CH), 0.75);
      for (let r = 0; r < rows; r++) { const y = 52 + r * (PHH + CH); if (r) line(L, y, R, y, 1.2); line(L, y + PHH, R, y + PHH, 0.5);
        for (let q = 0; q < 2; q++) { const x = ph[(pg * 3 + r) * 2 + q]; if (!x) continue; const cx = q ? 441 : 171; B.photo(x, cx - 63, y + 7, 126, 168);
          wrapP(plain(x.cap), 9, 0, 250).slice(0, 2).forEach((l, i, a) => text(l, cx, y + PHH + (a.length > 1 ? 13.5 : 19) + i * 11, 9, {a: 'c'})); } }
      zone('pics', L, 36, 540, 16 + rows * (PHH + CH), {l: 'Daily Site Pictures'});
      B.next();
    }
  }
  function pdf(W, F) {
    const PH = 792, pages = [], imgs = [], n = v => String(Math.round(v * 100) / 100), Y = y => n(PH - y), p = dParts(W.day); let c = [];      // top-left coordinates, y is a baseline for text
    const hex = t => '<' + codes(t).map(x => x.toString(16).padStart(2, '0')).join('') + '>';
    const image = (id, x, y, w, h) => c.push(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${Y(y + h)} cm /Im${id} Do Q`);
    const B = {
      line: (x1, y1, x2, y2, w) => c.push(`${n(w || 0.75)} w ${n(x1)} ${Y(y1)} m ${n(x2)} ${Y(y2)} l S`),
      box: (x, y, w, h, lw, gray) => c.push(`${n(lw || 0.75)} w ` + (gray != null ? `${gray} g ${n(x)} ${Y(y + h)} ${n(w)} ${n(h)} re B 0 g` : `${n(x)} ${Y(y + h)} ${n(w)} ${n(h)} re S`)),
      text: (t, x, y, size, o) => { const f = fitT(t, x, size, o); if (f) c.push(`BT /F${o && o.b ? 2 : 1} ${n(f.sz)} Tf ${n(f.x)} ${Y(y)} Td ${hex(f.t)} Tj ET`); },
      up: (t, x, y, size) => c.push(`q 0 1 -1 0 ${n(x)} ${Y(y)} cm BT /F1 ${n(size)} Tf 0 0 Td ${hex(t)} Tj ET Q`),      // read from the bottom up, starting at (x, y)
      logo: (g, x, y, mw, mh) => { if (!g.data) return; imgs.push({w: g.w, h: g.h, cs: 'DeviceRGB', f: 'FlateDecode', data: g.data}); const k = Math.min(mw / g.w, mh / g.h); image(imgs.length, x, y, g.w * k, g.h * k); },
      photo: (x, bx, by, bw, bh) => { const im = x.jpeg && jpegInfo(x.jpeg); if (!im || !im.w || !im.h) return; imgs.push({w: im.w, h: im.h, cs: im.n === 1 ? 'DeviceGray' : im.n === 4 ? 'DeviceCMYK' : 'DeviceRGB', f: 'DCTDecode', data: x.jpeg}); const z = Math.min(bw / im.w, bh / im.h); image(imgs.length, bx + (bw - im.w * z) / 2, by + (bh - im.h * z) / 2, im.w * z, im.h * z); },
      next: () => { pages.push(c); c = []; }, zone: () => {}, cue: () => {}};
    sheetDraw(W, F, B);
    pages.forEach((pg, i) => { c = pg; B.text(`Page ${i + 1} of ${pages.length}`, 576, 772, 8, {a: 'r'}); });
    // the file: catalog, pages, two fonts, the images, then a page and its content each
    const parts = [], offs = []; let len = 0; const put = v => { const u = typeof v === 'string' ? enc(v) : v; parts.push(u); len += u.length; };
    const obj = (id, body, stream) => { offs[id] = len; put(`${id} 0 obj\n${body}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
    const ni = imgs.length, pid = i => 5 + ni + i * 2, total = 4 + ni + pages.length * 2 + 1, info = total;
    put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => pid(i) + ' 0 R').join(' ')}] >>`);
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    imgs.forEach((im, i) => obj(5 + i, `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /${im.cs} /BitsPerComponent 8 /Filter /${im.f} /Length ${im.data.length} >>`, im.data));
    const xo = ni ? ` /XObject << ${imgs.map((_, i) => `/Im${i + 1} ${5 + i} 0 R`).join(' ')} >>` : '';
    pages.forEach((pg, i) => { const b = enc(pg.join('\n')); obj(pid(i), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xo} >> /Contents ${pid(i) + 1} 0 R >>`); obj(pid(i) + 1, `<< /Length ${b.length} >>`, b); });
    obj(info, `<< /Title ${hex(`Inspectors Daily Report ${W.no ? 'No. ' + W.no + ', ' : ''}${p.m}/${p.d}/${p.y}`)} /Producer ${hex('VerifyConstruct')} >>`);
    const xref = len; put(`xref\n0 ${total + 1}\n0000000000 65535 f \n` + Array.from({length: total}, (_, i) => String(offs[i + 1]).padStart(10, '0') + ' 00000 n \n').join(''));
    put(`trailer\n<< /Size ${total + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(len); let o = 0; for (const u of parts) { out.set(u, o); o += u.length; } return out;
  }
  // The same pages for the screen (Diary Report, Template): each page an SVG of the sheet with the photos laid over it. Text is set to the width the PDF
  // gives it (textLength), so a phone with another typeface still shows every word inside its cell. fl = the parts that light up; W.photos = [{id, b, cap}].
  function sheetSvg(W, F, fl) {
    fl = fl || {}; const out = [], n = v => String(Math.round(v * 100) / 100), pc = (v, of) => n(v / of * 100) + '%'; let c = [], im = [], z = [];
    const len = (t, sz, b) => t.length > 1 ? ` textLength="${n(tw(t, sz, b))}" lengthAdjust="spacingAndGlyphs"` : '';
    const B = {
      line: (x1, y1, x2, y2, w) => c.push(`<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke-width="${n(w || 0.75)}"/>`),
      box: (x, y, w, h, lw, gray) => c.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" stroke-width="${n(lw || 0.75)}"${gray != null ? ' style="fill:#d9d9d9"' : ''}/>`),
      text: (t, x, y, size, o) => { const f = fitT(t, x, size, o); if (f) c.push(`<text x="${n(f.x)}" y="${n(y)}" font-size="${n(f.sz)}"${o && o.b ? ' font-weight="700"' : ''}${len(f.t, f.sz, o && o.b)}>${xml(f.t)}</text>`); },
      up: (t, x, y, size) => { t = plain(t); if (t) c.push(`<text transform="translate(${n(x)} ${n(y)}) rotate(-90)" font-size="${n(size)}"${len(t, size, 0)}>${xml(t)}</text>`); },
      logo: (g, x, y, mw, mh) => { if (!g.png) return; const k = Math.min(mw / g.w, mh / g.h); c.push(`<image href="data:image/png;base64,${g.png}" x="${n(x)}" y="${n(y)}" width="${n(g.w * k)}" height="${n(g.h * k)}"/>`); },
      photo: (x, bx, by, bw, bh) => { if (x.id) im.push(`<img data-${x.b ? 'b' : 'ph'}="${xml(x.id)}" alt="" style="left:${pc(bx, 612)};top:${pc(by, 792)};width:${pc(bw, 612)};height:${pc(bh, 792)}">`); },
      next: () => { out.push({c, im, z}); c = []; im = []; z = []; },
      zone: (k, x, y, w, h, o) => { o = o || {}; z.push(`<rect class="z${fl[k] ? ' fl' : ''}" data-a="${o.a || k}"${o.id ? ` data-id="${xml(o.id)}"` : ''} x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${o.l ? ` role="button" aria-label="${xml(o.l)}"` : ''}/>`); },
      cue: (t, x, y, size) => c.push(`<text class="q" x="${n(x)}" y="${n(y)}" font-size="${n(size)}">${xml(t)}</text>`)};
    sheetDraw(W, F, B);
    return out.map((p, i) => `<div class="dvpp"><svg class="dvsv" viewBox="0 0 612 792" xmlns="http://www.w3.org/2000/svg" font-family="Helvetica,Arial,sans-serif">${p.c.join('')}<text x="576" y="772" font-size="8" text-anchor="end">Page ${i + 1} of ${out.length}</text>${p.z.join('')}</svg>${p.im.join('')}</div>`);
  }
  // Start a day from another diary (user, 12/23/26: "copy same template format as previous diary"): shift, weather, crews and equipment, and the work
  // items' titles, column headers and references. Hours, tickets, photos and what was verified are that day's own and are never copied.
  function carry(D, from, pick) {
    const want = k => !pick || pick[k] !== 0;
    if (want('head')) { D.start = from.start || D.start; D.stop = from.stop || D.stop; D.weather = from.weather || D.weather; if (from.contractor && from.contractor !== PRIME) D.contractor = from.contractor; }
    const have = new Set(D.crews.flatMap(c => c.p.map(p => plain(p.n).toLowerCase()))), haveE = new Set(D.crews.flatMap(c => c.e.map(e => plain(e.x).toLowerCase())));
    for (const c of from.crews || []) { if (c.ta) continue; const p = want('crew') ? (c.p || []).filter(x => plain(x.n) && !have.has(plain(x.n).toLowerCase())).map(x => ({id: uid(), n: plain(x.n), tr: x.tr || '', h: {}})) : [], e = want('equip') ? (c.e || []).map(x => typeof x === 'string' ? x : x.x).filter(x => plain(x) && !haveE.has(plain(x).toLowerCase())).map(x => ({id: uid(), x: plain(x), at: 0})) : [];
      const into = c.id && D.crews.find(x => !x.ta && x.from === c.id);      // crew, then equipment, copied from the same crew of that diary: one crew here
      if (into) { into.p.push(...p); into.e.push(...e); } else if (p.length || e.length) D.crews.push({id: uid(), name: c.name || '', ta: '', p, e, ...(c.id ? {from: c.id} : {})}); }
    if (want('items')) (from.items || []).forEach((f, k) => { if (f.ta || /\(TA\)\s*$/.test(f.title || '')) return; const t = plain(f.title); if (!t) return;
      const mine = D.items.find(i => plain(i.title) === t || (f.src && i.src === f.src)), hdr = f.hdr || '';
      if (mine) { if (f.hdr || hdr) { mine.hdr = f.hdr || hdr; mine.own.hdr = 1; } if (f.src && mine.src === f.src && f.title) { mine.title = f.title; mine.own.title = 1; } if (!mine.prev && f.text) mine.prev = f.text; return; }
      D.items.push({id: uid(), src: '', title: t, hdr: hdr || headOf(t), own: {title: 1, hdr: 1}, ta: 0, cco: '', signed: 1, why: '', tk: [], rng: 'own', sta: '', did: '', text: '', prev: f.text || '', use: {}, refs: f.refs || '', ph: [], carried: 1}); });
    return D;
  }

  // ---------------------------------------------------------------- what an imported document holds (user, 12/23/26: "take a photo for each input or import a document")
  // Every reader gives rows of cells {t: text, x: place across}; foundIn picks out names, equipment, the ticket and the shift. Nothing goes into the diary until the
  // inspector ticks it, and none of this leaves the phone.
  const row = l => l.map((t, x) => ({t: plain(t), x})).filter(c => c.t), unx = s => s.replace(/&#(x?)([0-9a-f]+);/gi, (m, h, n) => String.fromCodePoint(parseInt(n, h ? 16 : 10))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  function rowsCsv(s) {
    s = String(s).replace(/^\uFEFF/, ''); const h = s.split('\n')[0] || '', d = h.includes('\t') ? '\t' : (h.match(/;/g) || []).length > (h.match(/,/g) || []).length ? ';' : ',', out = []; let r = [], c = '', q = false;
    for (let i = 0; i < s.length; i++) { const k = s[i]; if (q) { if (k === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += k; } else if (k === '"' && !c) q = true; else if (k === d) { r.push(c); c = ''; } else if (k === '\n') { r.push(c); out.push(row(r)); r = []; c = ''; } else if (k !== '\r') c += k; }
    r.push(c); out.push(row(r)); return out;
  }
  const rowsText = s => String(s).replace(/^\uFEFF/, '').split(/\r?\n/).map(l => row(l.split(/\t| {3,}/)));
  async function part(list, name) { const e = list.find(x => x.name === name); return e ? dec(await inflate(e)) : ''; }
  async function rowsXlsx(u8) {
    const z = unzip(u8), ss = ((await part(z, 'xl/sharedStrings.xml')).match(/<si>.*?<\/si>|<si\/>/gs) || []).map(x => unx((x.replace(/<rPh.*?<\/rPh>/gs, '').match(/<t(?: [^>]*)?>[^<]*<\/t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join(''))), out = [];
    const sh = z.map(e => e.name).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]); if (!sh.length) throw new Error('This is not an Excel file.');
    for (const n of sh) for (const r of (await part(z, n)).match(/<row[ >].*?<\/row>/gs) || []) { const l = [];
      for (const m of r.matchAll(/<c ([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) { const at = (m[1].match(/r="([A-Z]+)\d+"/) || [])[1], ty = (m[1].match(/\bt="(\w+)"/) || [])[1], b = m[2] || '', v = (b.match(/<v>([^<]*)<\/v>/) || [])[1];
        const t = ty === 's' ? ss[+v] || '' : ty === 'inlineStr' ? unx((b.match(/<t(?: [^>]*)?>[^<]*<\/t>/g) || []).map(q => q.replace(/<[^>]+>/g, '')).join('')) : v === undefined ? '' : unx(v); if (plain(t)) l.push({t: plain(t), x: at ? [...at].reduce((k, c) => k * 26 + c.charCodeAt(0) - 64, 0) : l.length}); }
      out.push(l); if (out.length > 1500) return out; }
    return out;
  }
  async function rowsDocx(u8) {
    const x = (await part(unzip(u8), 'word/document.xml')).replace(/<mc:Fallback>.*?<\/mc:Fallback>/gs, ''); if (!x) throw new Error('This is not a Word file.');
    const text = s => unx((s.replace(/<w:(?:tab|br)\/>/g, '<w:t> </w:t>').match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join('')), out = [];
    for (const m of x.matchAll(/<w:tbl>.*?<\/w:tbl>|<w:p[ >].*?<\/w:p>/gs)) if (m[0].startsWith('<w:tbl>')) for (const r of m[0].split(/<w:tr[ >]/).slice(1)) out.push(row(r.split(/<w:tc>/).slice(1).map(c => c.split('</w:p>').map(text).join(' ')))); else out.push(row([text(m[0])]));
    return out;
  }
  function rowsPdf(items) {      // the text pieces of one page (PDF.js): the same line within 3 points; a gap wider than a letter starts a new cell
    const l = items.filter(i => plain(i.str)).map(i => ({t: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0, h: Math.abs(i.transform[3]) || i.height || 9})).sort((a, b) => b.y - a.y || a.x - b.x), lines = [];
    for (const i of l) { const k = lines.find(q => Math.abs(q.y - i.y) < 3); if (k) k.l.push(i); else lines.push({y: i.y, l: [i]}); }
    return lines.map(k => { const o = []; for (const i of k.l.sort((a, b) => a.x - b.x)) { const p = o[o.length - 1], gap = p ? i.x - p.e : 99; if (p && gap < i.h * .9) { p.t += (gap > i.h * .12 && !/\s$/.test(p.t) ? ' ' : '') + i.t; p.e = i.x + i.w; } else o.push({t: i.t, x: i.x, e: i.x + i.w}); } return o.map(c => ({t: plain(c.t), x: c.x})).filter(c => c.t); });
  }
  const KNOWN = [[/^(for|fmn?|frmn?|foreman|forman|foreperson)\b/i, 'Foreman'], [/^(op|opr|oper|oe|operator|operating engineer|equipment operator)\b/i, 'Operator'], [/^(lab|lbr|labr|laborer|labourer)\b/i, 'Laborer'], [/^(superintendent|carpenter|cement mason|mason|finisher|iron ?worker|teamster|truck driver|driver|surveyor|electrician|pile ?driver|oiler|welder|painter)\b/i, '']];
  const tradeOf = t => { t = plain(t).replace(/^\d+\s*/, '').replace(/\./g, ''); if (!t || t.length > 40) return ''; for (const [re, n] of KNOWN) { const m = t.match(re); if (m && (m[0].length > 4 || m[0].length === t.length || /^\W/.test(t.slice(m[0].length).trim()))) return n || m[0][0].toUpperCase() + m[0].slice(1).toLowerCase(); } return ''; };
  const NOTNAME = /^(the|and|of|for|to|at|on|in|daily|report|force|account|work|worked|date|project|contract|contractor|subcontractor|inspector|description|total|subtotal|hours?|hrs|equipment|labor|labour|signature|signed|approved|bid|items?|quantity|unit|rate|regular|overtime|days?|shift|start|stop|street|st|ave|avenue|blvd|pkwy|road|rd|freeway|county|concrete|grading|steel|pipe|job|no|names?|employee|title|class|classification|trade|notes?|remarks|superintendent|foreman|operator|laborer|change|order|extra|agreement|tentative|truck|loader|excavator|backhoe|roller|dozer|grader|crane|paver|water|dump|inc|llc|corp|company|construction|page|number|materials?|weather|sunny|cloudy|location|station|north|south|east|west|monday|tuesday|wednesday|thursday|friday|saturday|sunday|drainage|system|wall|barrier|excavation|backfill|cat|deere|john|express|lanes?|corridor)$/i;
  const EQUIP = /\b(excavator|mini ?ex|loader|backhoe|dozer|bulldozer|grader|blade|roller|compactor|scraper|truck|water (?:buffalo|wagon|pull)|fork ?lift|telehandler|reach ?lift|crane|paver|sweeper|skid ?steer|trencher|drill rig|light (?:tower|plant)|generator|compressor|message board|concrete saw|concrete pump|(?:man|scissor|boom) ?lift|gradall)\b/i;
  const casing = t => t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s'’.-])\p{L}/gu, m => m.toUpperCase()) : t;
  const turned = t => { const m = t.match(/^([^,]+),\s*([^,]+)$/); return m && !/^(jr|sr|ii|iii)\.?$/i.test(m[2]) ? `${m[2]} ${m[1]}` : t; };
  const nameOf = t => { t = turned(plain(t).replace(/^\d+[.)]?\s+/, '')); const w = t.split(' '); return t.length > 40 || w.length < 2 || w.length > 4 || !w.every(x => /^\p{Lu}[\p{L}'’.-]*$/u.test(x)) || w.filter(x => x.length > 2).length < 2 || w.filter(x => NOTNAME.test(x)).length > (/^john /i.test(t) ? 1 : 0) ? '' : casing(t); };
  const loose = t => { t = turned(plain(t).replace(/^\d+[.)]?\s+/, '')); return t && t.length <= 40 && /^\p{L}/u.test(t) && !/\d/.test(t) && !/^(total|subtotal|remarks|name|employee|n\/a|none)\b/i.test(t) ? casing(t) : ''; };
  function foundIn(rows) {      // {head: {start, stop, weather, contractor}, crew: [{n, tr, h}], equip: [text], ticket: {cco, why}, lines: [text], dates: [m/d/yy]}
    const o = {head: {}, crew: [], equip: [], ticket: {}, lines: [], dates: []}, all = rows.map(r => r.map(c => c.t).join(' ')), names = new Set(), eqs = new Set(); let H = null, blank = 0;
    const addN = (n, tr, h) => { const k = n.toLowerCase(); if (!n || names.has(k)) return; names.add(k); o.crew.push({n, tr: tr || '', h: h || ''}); }, addE = t => { t = plain(t); const k = t.toLowerCase(); if (!t || eqs.has(k)) return; eqs.add(k); o.equip.push(t); };
    const kind = t => t.length > 34 ? '' : /\b(name|employee|worker|personnel)s?\b/i.test(t) && !/equip|project|contractor|inspector/i.test(t) ? 'n' : /\b(class|classification|trade|craft|occupation|position)\b/i.test(t) ? 'tr' : /\b(unit|equip(?:ment)?|eq)\.? ?(no|id|number|#)|^#$|^unit$|^id$/i.test(t) ? 'u' : /\b(make|model|size)\b/i.test(t) && !/equip/i.test(t) ? 'mk' : /\bequipment\b/i.test(t) ? 'e' : /\btotal\b/i.test(t) ? 'ht' : /\b(hours?|hrs|reg|regular|ot|overtime|dt|st)\b/i.test(t) ? 'h' : /^description$/i.test(t) ? 'd' : '-';
    rows.forEach((r, i) => {
      const t = all[i]; if (!r.length) { if (H && ++blank > 2) H = null; return; }
      const ks = r.map(c => kind(c.t)), isN = ks.includes('n') && (ks.includes('tr') || ks.includes('h') || ks.includes('ht')), isE = (ks.includes('e') || ks.includes('d')) && (ks.includes('u') || ks.includes('mk'));
      if (r.length > 1 && (isN || isE)) { H = {c: r.map((c, k) => ({x: c.x, k: ks[k] === 'd' ? (isE && !ks.includes('e') ? 'e' : '-') : ks[k]})), n: isN, e: isE}; blank = 0; return; }
      if (H && /^(total|subtotal|remarks|signature|materials?|description of work|work performed)\b/i.test(t)) H = null;
      let used = false;
      if (H) { const g = {}; let hN = 0, hT = 0;      // hours of a name: its total column, else its regular and overtime hours together
         const near = c => H.c.reduce((a, b) => Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a); for (const c of r) { const q = near(c); if (q.k === 'h' || q.k === 'ht') { const left = H.c.filter(b => b.x < q.x && 'neu'.includes(b.k)).pop(); if (left && left.k === 'n' && /^\d{1,2}(\.\d+)?$/.test(c.t) && +c.t > 0 && +c.t <= 24) { if (q.k === 'ht') hT = +c.t; else hN += +c.t; } } else if (q.k !== '-') g[q.k] = (g[q.k] ? g[q.k] + ' ' : '') + c.t; }
        if (H.n && g.n && loose(g.n) && (H.c.some(c => c.k === 'tr') ? g.tr || nameOf(g.n) : true)) { addN(loose(g.n), tradeOf(g.tr) || plain(g.tr), String(hT || hN || '')); used = true; }
        if (H.e && g.e && !/^(total|none|n\/a)\b/i.test(g.e)) { addE([g.mk, g.e].filter(Boolean).join(' ') + (g.u ? ` #${plain(g.u).replace(/^#/, '')}` : '')); used = true; } }
      if (used) return;
      const ti = r.findIndex(c => tradeOf(c.t)), ni = r.findIndex((c, k) => k !== ti && nameOf(c.t));
      if (ti >= 0 && ni >= 0) return addN(nameOf(r[ni].t), tradeOf(r[ti].t), (r.slice(Math.max(ti, ni) + 1).map(c => c.t).find(x => /^\d{1,2}(\.\d+)?$/.test(x) && +x > 0 && +x <= 24)) || '');
      const tail = t.match(/^(.{4,40}?)\s*[-–,:(]\s*([A-Za-z ]{2,24})\)?$/); if (tail && tradeOf(tail[2]) && nameOf(tail[1])) return addN(nameOf(tail[1]), tradeOf(tail[2]));
      if (t.length <= 70 && EQUIP.test(t) && !/[.:]$/.test(t) && !/\b(was|were|with|using|placed|graded|compacted|backfilled|excavated|the)\b/i.test(t)) return addE(t);
      if (r.length === 1 && nameOf(t)) return addN(nameOf(t), '');
      if (/[A-Za-z]{3}/.test(t) && t.length >= 6) o.lines.push(t);
    });
    const T = all.join('\n'), tm = '(\\d{1,2}(?::\\d{2})?\\s*[ap]\\.?\\s?m\\.?)', get = re => (T.match(re) || [])[1] || '', tidy = v => v.toLowerCase().replace(/[\s.]/g, '');
    o.head.start = tidy(get(new RegExp(`\\bstart(?:ed)?(?: time)?\\W{0,4}${tm}`, 'i'))); o.head.stop = tidy(get(new RegExp(`\\b(?:stop|end|finish)(?:ed)?(?: time)?\\W{0,4}${tm}`, 'i')));
    if (!o.head.start) { const m = T.match(new RegExp(`${tm}\\s*(?:to|-|–)\\s*${tm}`, 'i')); if (m) { o.head.start = tidy(m[1]); o.head.stop = tidy(m[2]); } }
    const w = get(/\bweather\W{0,4}([A-Za-z]+(?: [a-z]+)?)/i) || get(/^(sunny|clear|cloudy|windy|rain|overcast)$/im); if (w && /sun|clear|cloud|wind|rain|overcast|fog|hot|warm|cold/i.test(w)) o.head.weather = w[0].toUpperCase() + w.slice(1).toLowerCase();
    for (const r of rows) for (const [k, c] of r.entries()) { const m = c.t.match(/^(?:sub)?contractors?(?:\(s\))?\s*:\s*(.*)$/i); if (m && !o.head.contractor) o.head.contractor = plain((m[1] || (r[k + 1] || {t: ''}).t).split(/\. |\.$/)[0]).slice(0, 50); }
    o.ticket.cco = get(/\b(?:CCO|C\.C\.O\.|CO|change order)\s*(?:no\.?|number|#)?\s*[:#]?\s*(\d{1,4})\b/i);
    const di = all.findIndex(t => /\b(description of (?:the )?(?:extra )?work|work (?:performed|description)|description)\b\s*:?/i.test(t) && t.length < 400 && !/unit|equip|hours/i.test(t));
    if (di >= 0) { const l = [all[di].replace(/^.*?\b(description of (?:the )?(?:extra )?work|work (?:performed|description)|description)\b\s*:?\s*/i, '')]; for (const t of all.slice(di + 1, di + 8)) { if (!t || /^(labor|equipment|materials?|name|total|signature|contractor|inspector|date|cco|co)\b/i.test(t)) { if (l.join('').trim()) break; continue; } l.push(t); } o.ticket.why = plain(l.join(' ')).slice(0, 600); }
    o.dates = [...new Set([...all.slice(0, 40).join('\n').matchAll(/\b(\d{1,2})[/-](\d{1,2})[/-](?:20)?(\d{2})\b/g)].filter(m => +m[1] <= 12 && +m[2] <= 31).map(m => `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`))]; o.lines = o.lines.slice(0, 60);
    return o;
  }
  const mergeFound = l => l.reduce((a, b) => ({head: {...a.head, ...Object.fromEntries(Object.entries(b.head || {}).filter(e => e[1]))}, crew: [...a.crew, ...(b.crew || []).filter(x => !a.crew.some(y => y.n.toLowerCase() === x.n.toLowerCase()))], equip: [...a.equip, ...(b.equip || []).filter(x => !a.equip.includes(x))], ticket: {...a.ticket, ...Object.fromEntries(Object.entries(b.ticket || {}).filter(e => e[1]))}, lines: [...a.lines, ...(b.lines || [])], dates: [...a.dates, ...(b.dates || [])]}), {head: {}, crew: [], equip: [], ticket: {}, lines: [], dates: []});
  const fromDiary = d => ({head: {start: d.start, stop: d.stop, weather: d.weather, contractor: d.contractor || ''}, crew: d.crews.flatMap(c => c.p.map(p => ({n: p.n, tr: p.tr, h: ''}))), equip: d.crews.flatMap(c => c.e), ticket: {}, lines: d.items.flatMap(i => i.text ? i.text.split('\n') : []), dates: []});
  // ---- Diary Input as one short list (user, 12/24/26: "It looks to cluttered and hard to navigate right now"; then "proceed with this design implementation")
  // shortOf: the name of a work item on the list ("DS 147" for "295 – Concrete (Ditch Lining) (DS 147)"); the Word diary keeps the full title. Two items with the same system keep their titles.
  const noBid = t => plain(t).replace(/\s*\(TA\)\s*$/, '').replace(/^CCO \S* – /, '').replace(/^\d+[A-Z]?\s*–\s*/, '');      // a title without its CCO or bid item number: extra work is not paid under the bid item
  const shortBase = i => { const t = plain(i.title).replace(/\s*\(TA\)\s*$/, ''); if (!t) return ''; const sys = (t.match(/\(([^()]+)\)$/) || [])[1]; return sys && sysOf(sys) ? sys : t.replace(/^\d+[A-Z]?\s*–\s*/, ''); };
  const shortOf = (i, all) => { const par = i.of && (all || []).find(o => o.id === i.of && !o.of); if (par) return 'Extra work · ' + shortOf(par, all); const b = shortBase(i); if (!b) return i.ta ? 'Extra work ticket' : 'Work item'; return (all || []).some(o => o !== i && !o.of && shortBase(o) === b) ? plain(i.title).replace(/\s*\(TA\)\s*$/, '').replace(/^\d+[A-Z]?\s*–\s*/, '') : b; };
  // needOf: the one thing a work item can lack, a title (user, 12/24/26: nothing to confirm on a work item). Its check mark is the inspector's: Next on its screen, or a tap on the circle
  const flagOf = i => i.flag && !(i.own || {}).rng ? i.flag : '';      // limits set on one station: said until the inspector picks or types the range himself
  const needOf = i => !plain(i.title).replace(/^CCO \d*\s*–?\s*/, '') ? 'Add a title' : '';
  // rowsOf: the rows in their order: the work items as the form's columns, then the day's three parts. nextOf: where "Next" leads from one of them:
  // the next work item; after the last one, the next row that is not checked; {done: 1} when every row is checked; null when only this row is open
  // Extra work beside its item (user, 12/24/26: "inputing extra work alongside item work on this diary input section while preserving a simple and straightforward design";
  // "Proceed with this design implementation"): an extra work item made from a work item carries `of`, that item's id. On the list it sits right under its item (ordOf),
  // named "Extra work" with its CCO number and signature; in the form it keeps its own column among the extra work, which comes first (colsOf).
  const kidOf = (D, i) => !!(i.of && D.items.some(p => p.id === i.of && !p.of));
  // Contract Work and Extra Work are two groups on the list (user, 12/24/26: "how we can divide Contract Work and Extra work in the daily diary section", then
  // "Proceed with this design implementation"): the contract work first, in the day's order, then every extra work item. The extra work of an item is a row of its
  // own in the second group, named as its item, with its item's stationing and what the ticket has so far (tkLine). The form's columns are unchanged (colsOf).
  const parOf = (D, i) => (i.of && D.items.find(p => p.id === i.of && !p.of)) || null, tkHas = (D, i) => !!((i.tk || []).length || (D.att || []).some(q => q.to === i.id));
  const tkLine = (D, i) => [plain(i.cco) ? 'CCO ' + plain(i.cco) : '', tkHas(D, i) ? (i.signed ? 'signed' : 'not signed') : 'Ticket not attached'].filter(Boolean).join(' · ');
  const ordOf = D => { const c = colsOf(D); return [...c.filter(i => !i.ta), ...c.filter(i => i.ta)]; };
  const rowsOf = D => [...ordOf(D).map(i => { const need = needOf(i), par = parOf(D, i), full = shortOf(i, D.items); return {k: 'item', id: i.id, name: par ? shortOf(par, D.items) : full, ...(par ? {full} : {}), need, ok: !need && !!i.done, ta: i.ta ? 1 : 0, sta: plain((par || i).sta), ...(i.ta ? {tk: tkLine(D, i)} : {}), note: plain(i.note) ? 1 : 0}; }),
    ...[{k: 'head', name: 'Shift and weather', need: plain(D.no) ? '' : 'Add the report number'}, {k: 'crew', name: 'Crew', need: D.crews.some(c => c.p.some(p => plain(p.n))) ? '' : 'Add names'}, {k: 'equip', name: 'Equipment', need: D.crews.some(c => c.e.some(e => plain(e.x))) ? '' : 'Add equipment'}].map(r => ({...r, ok: !r.need}))];
  function nextOf(D, s) {
    const q = rowsOf(D), i = q.findIndex(r => r.k === s.k && (r.k !== 'item' || r.id === s.id)); if (i < 0) return null;
    if (s.k === 'item' && q[i + 1] && q[i + 1].k === 'item') return q[i + 1];
    return [...q.slice(i + 1), ...q.slice(0, i)].find(r => !r.ok) || (q[i].ok ? {done: 1} : null);
  }
  // ---- the diary on two devices (12/29/26): what both changed since they last agreed is put together, part by part. b = the copy both had, m = this device's, t = the other's, mn = this
  // device changed the day last. A part only one side changed is taken from that side; lists go by the id of their rows (or by the value where a row has none), so a name added on the phone and
  // a photo added on the Mac are both kept; only where both changed the same field the later one counts. ----
  const canon = o => JSON.stringify(o, (k, v) => k === 'rec' || k === 'rs' || k === 'wait' ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(q => [q, v[q]])) : v);
  const isO = v => !!v && typeof v === 'object' && !Array.isArray(v);
  function merge3(b, m, t, mn) {
    const J = canon, M = J(m), T = J(t), B = J(b); if (M === T || T === B) return m; if (M === B) return t;
    if (isO(m) && isO(t)) { const o = {}, q = isO(b) ? b : {}; for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) { const v = k === 't' && typeof m.t === 'number' && typeof t.t === 'number' ? Math.max(m.t, t.t) : merge3(q[k], m[k], t[k], mn); if (v !== undefined) o[k] = v; } return o; }
    if (Array.isArray(m) && Array.isArray(t)) {
      const q = Array.isArray(b) ? b : [], ids = [m, t, q].every(l => l.every(x => isO(x) && x.id)), key = x => ids ? x.id : J(x), at = l => new Map(l.map(x => [key(x), x])), Q = at(q), A = at(mn ? m : t), Z = at(mn ? t : m), o = [];
      for (const [k, x] of A) { if (Z.has(k)) o.push(ids ? mn ? merge3(Q.get(k), x, Z.get(k), true) : merge3(Q.get(k), Z.get(k), x, false) : x); else if (!Q.has(k) || J(Q.get(k)) !== J(x)) o.push(x); }      // missing on the other side: new here or changed here stays, removed there goes
      for (const [k, x] of Z) if (!A.has(k) && (!Q.has(k) || (ids && J(Q.get(k)) !== J(x)))) o.push(x);
      return o;
    }
    return mn ? m : t;
  }
  // The same card of the day (a stage, a waiting request) becomes a work item on each device by itself, with an id of its own: this device's item takes the other's id, wherever it is named.
  function sameIds(m, t) {
    const T = new Set((t.items || []).map(i => i.id)), M = new Set((m.items || []).map(i => i.id)), by = i => i.src ? 's' + i.src : i.rq ? 'r' + i.rq : '', to = {};
    for (const i of m.items || []) { const k = by(i), o = k && !T.has(i.id) && (t.items || []).find(q => by(q) === k && !M.has(q.id)); if (o) to[i.id] = o.id; }
    if (!Object.keys(to).length) return {d: m, to}; return {d: JSON.parse(canon(m), (k, v) => typeof v === 'string' && to[v] ? to[v] : v), to};
  }
  function into(o, n) {      // the new state into the objects that an open screen already holds
    for (const k of Object.keys(o)) if (!(k in n) && k !== 'wait' && k !== 'rec' && k !== 'rs') delete o[k];
    for (const [k, v] of Object.entries(n)) {
      if (isO(v) && isO(o[k])) into(o[k], v); else if (Array.isArray(v) && Array.isArray(o[k]) && v.every(x => isO(x) && x.id)) { const by = new Map(o[k].map(x => [x && x.id, x])); o[k].splice(0, o[k].length, ...v.map(x => by.has(x.id) ? into(by.get(x.id), x) : x)); } else o[k] = v; }
    return o;
  }
  const core = {merge3, sameIds, into, canon, withNote, shortOf, needOf, flagOf, rowsOf, ordOf, tkLine, nextOf, rowsCsv, rowsText, rowsXlsx, rowsDocx, rowsPdf, foundIn, mergeFound, fromDiary, entry, prime: p => { PRIME = p; }, fits, linesOf, crc32, unzip, zip, inflate, docx, readDocx, fileName, pdf, sheetSvg, tw, wrapP, bare, bidOf, titleOf, headOf, planOf, ranges, whereOf, reqPlain, draft, refsOf, capOf, colsOf, tableRows, descOf, textOf, lint, sheetOf, carry, RULES, taTitle, taHead, contractors};
  if (typeof document === 'undefined') return core;

  // ================================================================ the screens
  const KEY = 'vc-diary-v1'; let ALL = null, DDR = null, SAVED = '';
  const load = () => { if (ALL) return ALL; try { ALL = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} if (!ALL || !ALL.days) ALL = {days: {}, set: {off: {}, custom: []}}; ALL.set = ALL.set || {}; ALL.set.off = ALL.set.off || {}; ALL.set.custom = ALL.set.custom || []; return ALL; };
  const keep = () => { try { const ks = Object.keys(ALL.days).filter(k => touched(ALL.days[k])); const t = JSON.stringify({days: Object.fromEntries(ks.map(k => [k, ALL.days[k]])), set: ALL.set}, (k, v) => k === 'rec' || k === 'rs' || k === 'wait' ? undefined : v); try { localStorage.setItem(KEY, t); } catch (e) {} bput('all', t).then(() => { SAVED = ''; }, () => { SAVED = 'This phone could not save the diary. Free some space.'; MSG = SAVED; MSGD = DAY; }); } catch (e) {} CL.soon(); };      // every day is kept (user, 12/23/26: app data stays indefinitely); two copies on the phone
  const touched = D => D && (D.t || D.crews.length || D.items.some(i => !i.src || Object.keys(i.own || {}).length));
  // the day's blobs (ticket and equipment photos, the finished Word file) stay on this phone
  let dbp = null; const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('vc-diary', 1); r.onupgradeneeded = () => r.result.createObjectStore('b'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('b', mode), q = fn(t.objectStore('b')); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error); }); };
  const bget = async k => { const v = await tx('readonly', o => o.get(k)); return v === undefined && CL.file(k) ? CL.fetch(k) : v; }, bput = (k, v) => tx('readwrite', o => o.put(v, k)), bdel = k => { CL.gone(k); return tx('readwrite', o => o.delete(k)); }, URLS = {};      // a photo another device added comes from the stored diary (CL)
  const burl = async k => URLS[k] || (URLS[k] = URL.createObjectURL(await bget(k)));
  const iso = d => { const [m, dd, y] = d.split('/'); return `20${y}-${m}-${dd}`; }, cur = () => (VF.on() ? VF.state().cur : {}), clock = t => new Date(t).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
  const srcOf = i => { const [key, s] = String(i.src).split('|'); return {key, s: +s, it: ITEMS.find(x => x.key === key)}; };
  const noteOf = (day, key, s) => day === TODAY && typeof st === 'function' && st(key, s) ? st(key, s).note || '' : VF.on() ? VF.noteOf(iso(day), key, s) : '';
  const ticked = (day, key, s, k) => day === TODAY && typeof st === 'function' && st(key, s) ? !!st(key, s).c[k] : !!((cur()[`${iso(day)}|${key}|${s}|c:${k}`] || {}).v);
  const measured = (day, key, s, k) => day === TODAY && typeof st === 'function' && st(key, s) ? (st(key, s).m || {})[k] || '' : (cur()[`${iso(day)}|${key}|${s}|m:${k}`] || {}).v || '';
  const known = day => day === TODAY ? typeof st === 'function' : VF.on() && VF.ready();      // the day's checks can be read
  const putCheck = (day, key, s, k, c, m) => {      // a tick or a measured value into the day's checks, where the Item Work card reads them
    if (day === TODAY && typeof st === 'function' && typeof save === 'function') { const S = st(key, s, true); if (c !== undefined) S.c[k] = !!c; if (m !== undefined) (S.m || (S.m = {}))[k] = m; save(); }
    else if (VF.on()) { if (c !== undefined) VF.dayPut(iso(day), key, s, 'c:' + k, c ? '1' : ''); if (m !== undefined) VF.dayPut(iso(day), key, s, 'm:' + k, String(m).trim()); } };
  const lead = (D, i) => { if (i.rk || !i.src) return; const q = srcOf(i); for (const [k] of ((q.it && (q.it.checks || [])[q.s]) || []).entries()) if (i.use[k] === 1 && !ticked(D.day, q.key, q.s, k)) putCheck(D.day, q.key, q.s, k, true); i.rk = 1; };      // an item from before 12/24/26: what its diary said as verified goes onto the card once; from then on the card's ticks lead
  function fresh(day) {
    const S = load().set, d = dParts(day), wk = d.dt.getDay(), no = DDR && DDR.days ? DDR.days[day] : '';
    return {day, v: 1, t: 0, no: no ? String(no) : '', start: (S.last || {}).start || '6:30am', stop: (S.last || {}).stop || '2:30pm', weather: (S.last || {}).weather || 'Sunny', contractor: '', insp: S.insp || (DDR && DDR.insp) || '', reg: '8 hours', ot: '', dt: '', items: [], crews: [], gone: {}, off: {}, wk};
  }
  const dupOf = ph => { const seen = new Set(), out = new Set(); for (const p of ph) { const k = `${p.at}|${String(p.where || '').split(' · ').pop().split(',')[0]}`; if (p.at && seen.has(k)) out.add(p.id); seen.add(k); } return out; };      // the same time and place twice: the second stays out
  function redraft(D, i) {      // what the app writes for a work item, wherever the inspector has not written his own
    const o = i.own || (i.own = {}), s = i.src ? srcOf(i) : null, it = s && s.it, cco = plain(i.cco);
    const par = i.of ? D.items.find(x => x.id === i.of && !x.of) : null; if (i.of && !par) { delete i.of; o.title = 1; }      // its item left the diary: the extra work stays, by itself
    if (par) {
      const ps = par.src ? srcOf(par) : null, pit = ps && ps.it;
      if (!o.title) i.title = (cco ? `CCO ${cco} – ` : '') + (noBid(par.title) || 'Extra work'); if (!o.hdr) i.hdr = headOf(taTitle(i)); i.rng = 'own'; i.sta = par.sta;
      if (!o.text) i.text = draft({who: contractors(D).split(',')[0], did: par.did || (pit ? `worked on ${plain(pit.stages[ps.s]).toLowerCase()}${sysOf(bare(pit.title)) ? ' at ' + sysOf(bare(pit.title)) : ''}` : par.sname ? `worked on ${plain(par.sname).toLowerCase()}` : ''), where: pit ? whereOf(pit, par.sta) : plain(par.sta), checks: [], ta: 1, signed: i.signed, why: i.why});
      return i;
    }
    if (it) {
      if (!o.title) { i.title = titleOf(it, s.s); if (i.ta && cco) i.title = `CCO ${cco} – ${noBid(i.title)}`; } if (!o.hdr) i.hdr = headOf(taTitle(i));
      const r = ranges(it, i.ph.map(p => p.rec || (p.b && p.where ? p : null)).filter(Boolean), noteOf(D.day, s.key, s.s)); i.rs = r; i.flag = r.flag || '';
      if (!['set', 'photos', 'plan', 'own'].includes(i.rng) || (i.rng !== 'own' && !r[i.rng])) i.rng = r.set ? 'set' : r.photos && / to /.test(r.photos) ? 'photos' : 'plan';
      if (i.rng !== 'own') i.sta = r[i.rng];
      if (!o.refs) i.refs = refsOf((it.refs || [])[s.s]);
      for (const [k] of ((it.checks || [])[s.s] || []).entries()) { const on = ticked(D.day, s.key, s.s, k); if (i.rk && known(D.day)) i.use[k] = on ? 1 : 0; else if (!(k in i.use) && on) i.use[k] = 1; }
    }
    if (s && !it) { if (!o.title) i.title = i.name || 'Work item'; if (!o.hdr) i.hdr = headOf(taTitle(i)); }
    if (!o.text) {
      const checks = it ? ((it.checks || [])[s.s] || []).map(([how, t], k) => t && i.use[k] === 1 ? reqPlain(how, t, measured(D.day, s.key, s.s, k)) : '').filter(Boolean) : [];
      i.text = draft({who: contractors(D).split(',')[0], did: i.did || (it ? `worked on ${plain(it.stages[s.s]).toLowerCase()}${sysOf(bare(it.title)) ? ' at ' + sysOf(bare(it.title)) : ''}` : i.sname ? `worked on ${plain(i.sname).toLowerCase()}` : ''), where: it ? whereOf(it, i.sta) : plain(i.sta), checks, ta: i.ta, signed: i.signed, why: i.why});
    }
    for (const k of D.items) if (k.of === i.id && k !== i) redraft(D, k);      // its extra work follows its stationing and wording
    return i;
  }
  function sync(D) {      // the day's Item Stage cards become its work items; their photos follow the cards
    if (VF.on() && !VF.ready()) { for (const i of D.items) redraft(D, i); D.wait = D.wait || []; return D; }      // the record is still being read: the day stays as it is
    const cards = VF.on() ? VF.dayCards(D.day) : [], seen = new Set(); D.wait = [];
    for (const c of cards) {
      if (c.kind === 'rq') { D.wait.push({id: c.x.id, name: bare(c.x.item || ''), ph: c.l}); continue; } if (c.kind !== 'stage') continue;
      const src = `${c.item}|${c.stage}`; seen.add(src); if (D.gone[src]) continue;
      let i = D.items.find(x => x.src === src); if (!i) D.items.push(i = {id: uid(), src, name: bare(c.title), sname: c.sname || '', title: '', hdr: '', own: {}, ta: 0, cco: '', signed: 1, why: '', tk: [], rng: '', sta: '', did: '', text: '', use: {}, rk: 1, refs: '', ph: []});
      const dup = dupOf(c.ph), old = Object.fromEntries(i.ph.map(p => [p.id, p])), own = i.ph.filter(p => p.b);
      i.ph = c.ph.map(p => ({id: p.id, at: p.at, on: old[p.id] ? old[p.id].on : dup.has(p.id) ? 0 : 1, cap: old[p.id] && old[p.id].own ? old[p.id].cap : capOf(c.sname, bare(c.title)), own: old[p.id] ? old[p.id].own : 0, dup: dup.has(p.id) ? 1 : 0, rec: p})); if (own.length) i.ph = [...i.ph, ...own].sort((a, b) => a.at - b.at);
    }
    for (const w of D.wait) { const i = D.items.find(x => x.rq === w.id); if (i) { const old = Object.fromEntries(i.ph.map(p => [p.id, p])), own = i.ph.filter(p => p.b); i.ph = [...w.ph.map(p => ({id: p.id, at: p.at, on: old[p.id] ? old[p.id].on : 1, cap: old[p.id] ? old[p.id].cap : '', own: old[p.id] ? old[p.id].own : 0, rec: p})), ...own]; } }
    D.wait = D.wait.filter(w => !D.items.some(x => x.rq === w.id) && !D.gone['rq|' + w.id]);
    D.items = D.items.filter(i => !i.src || seen.has(i.src) || Object.keys(i.own || {}).length || i.ta || i.ph.some(p => p.b));
    for (const i of D.items) { if (i.src && !seen.has(i.src)) i.ph = i.ph.filter(p => p.b); redraft(D, i); }
    return D;
  }
  const dayOf = day => { const A = load(), D = A.days[day] || (A.days[day] = fresh(day)); if (!D.no && DDR && DDR.days && DDR.days[day]) D.no = String(DDR.days[day]); if (!D.insp && DDR && DDR.insp) D.insp = DDR.insp; D.gone = D.gone || {}; return sync(D); };
  const put = D => { D.t = Date.now(); load().days[D.day] = D; const S = ALL.set; S.last = {start: D.start, stop: D.stop, weather: D.weather}; S.insp = D.insp; keep(); };
  const strip = D => { const c = JSON.parse(JSON.stringify(D)); for (const i of c.items) for (const p of i.ph) delete p.rec; return c; };
  // a stage was added, moved or taken away on a diagram (12/29/26, field.js refit): the work items of every day keep their stage
  function restage(key, to) { let n = 0; for (const D of Object.values(load().days)) for (const i of D.items || []) { const [k, s] = String(i.src).split('|'), j = to[+s]; if (k !== key || j === undefined || j === +s) continue; i.src = `${k}|${j < 0 ? 900 + +s : j}`; n++; } if (n) keep(); }
  const prevDay = day => Object.keys(load().days).filter(d => ymd(d) < ymd(day) && touched(ALL.days[d])).sort((a, b) => ymd(b).localeCompare(ymd(a)))[0] || '';
  const roster = D => { const p = new Map(), e = new Map(), has = new Set(D.crews.flatMap(c => c.p.map(x => plain(x.n).toLowerCase()))), hasE = new Set(D.crews.flatMap(c => c.e.map(x => plain(x.x).toLowerCase())));
    for (const d of Object.keys(load().days).sort((a, b) => ymd(b).localeCompare(ymd(a)))) for (const c of ALL.days[d].crews || []) { for (const x of c.p) { const k = plain(x.n).toLowerCase(); if (k && !has.has(k) && !p.has(k)) p.set(k, {n: plain(x.n), tr: x.tr}); } for (const x of c.e) { const k = plain(x.x).toLowerCase(); if (k && !hasE.has(k) && !e.has(k)) e.set(k, plain(x.x)); } }
    return {p: [...p.values()].slice(0, 12), e: [...e.values()].slice(0, 10)}; };

  // ---- drawing
  const CSS = `#dsec{display:flex;flex-direction:column;gap:10px}.dvr{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:11px 12px;font:inherit;color:inherit;cursor:pointer;min-height:52px}
.dvr .m{flex:1;min-width:0;display:flex;flex-direction:column}.dvr b{font-weight:600}.dvr small,.dvs{font-size:13.5px;color:var(--muted);line-height:1.35}.dvr .go{color:var(--accent);font-weight:600;font-size:14.5px;flex:none}.dvr .flag,.dvflag{color:var(--accent);font-weight:600}
.dvl{background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden}.dvl>*+*{border-top:1px solid var(--line)}.dvl .dvr{border:0;border-radius:0}.dvt{width:52px;height:44px;border-radius:7px;object-fit:cover;background:var(--paper);flex:none;border:1px solid var(--line);box-sizing:border-box}
#dv{position:fixed;inset:0;z-index:20;background:var(--paper);display:flex;flex-direction:column}#dv[hidden]{display:none}#dvtop{background:var(--navy);color:#fff;display:flex;align-items:center;gap:10px;padding:calc(8px + env(safe-area-inset-top)) 10px 8px}
#dvtop button{background:transparent;border:1px solid #6f87a0;color:#fff;border-radius:8px;padding:8px 12px;min-height:40px;cursor:pointer;flex:none;font:inherit}#dvtop span{font:600 20px/1.1 var(--display);letter-spacing:.02em;min-width:0;overflow-wrap:anywhere}
#dvb{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:14px 16px calc(28px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;max-width:720px;width:100%;margin:0 auto;box-sizing:border-box}#dvb>*{flex-shrink:0}
.dvh{font:600 18px/1.15 var(--display);letter-spacing:.02em;margin:6px 0 0;display:flex;justify-content:space-between;align-items:baseline;gap:8px}.dvh button,.dvk{background:none;border:0;padding:6px 0;font:inherit;font-size:14.5px;font-weight:600;color:var(--accent);cursor:pointer;min-height:36px}
.dvi{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:8px;padding:10px 12px;background:var(--card);min-height:44px;font:inherit;font-size:16px;color:var(--ink)}textarea.dvi{min-height:150px;line-height:1.45;resize:vertical}
.dvf{display:flex;flex-direction:column;gap:4px;font-size:13.5px;color:var(--muted);min-width:0}.dvg{display:grid;grid-template-columns:1fr 1fr;gap:8px}.dvg3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.dvc{display:flex;gap:6px;flex-wrap:wrap}.dvc button{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:7px 12px;font:inherit;font-size:14.5px;color:inherit;cursor:pointer;min-height:38px}.dvc button[aria-pressed="true"]{background:var(--btn);color:#fff;border-color:var(--btn)}
.dvrp .dvfx{flex:none;background:none;border:0;font:inherit;font-size:14.5px;font-weight:600;color:var(--accent);padding:6px 0 6px 4px;min-height:36px;cursor:pointer}
.dvsv .z.fl{animation:dvfl 2.4s ease-out}@keyframes dvfl{0%,30%{fill:rgba(245,170,80,.38)}100%{fill:rgba(245,170,80,0)}}
.dvpk .m{flex:1;min-width:0;display:flex;flex-direction:column}.dvpk small{font-weight:400;font-size:13.5px;color:var(--muted)}.dvaddw .btn svg{flex:none;margin-right:8px}

.dvo{display:grid;gap:8px}.dvo button{border:1px solid var(--line);background:var(--card);border-radius:8px;padding:8px 10px;font:inherit;color:inherit;cursor:pointer;text-align:center;min-height:52px;line-height:1.3;font-variant-numeric:tabular-nums}.dvo button b{display:block;font-weight:600}.dvo button[aria-pressed="true"]{background:var(--btn);color:#fff;border-color:var(--btn)}
.dvx{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;font-size:15px;line-height:1.4;cursor:pointer}.dvx input{width:24px;height:24px;margin:0;flex:none;accent-color:var(--btn)}.dvx.no span{color:var(--muted)}
.dvp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.dvp figure{margin:0;position:relative}.dvp img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:8px;background:var(--line);display:block}.dvp .off img{opacity:.35}
.dvp button{position:absolute;top:5px;right:5px;width:30px;height:30px;border-radius:50%;border:2px solid #fff;background:var(--btn);color:#fff;font-size:16px;line-height:1;cursor:pointer;padding:0}.dvp .off button{background:#5d6b7a}.dvp figcaption{font-size:12px;color:var(--muted);padding-top:2px}
.dvw{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 12px}.dvw .dvi{min-height:40px;padding:7px 10px}.dvw select{flex:none;width:auto;font-size:16px}.dvw .x{flex:none;width:40px;height:40px;border:0;background:none;color:var(--muted);font-size:20px;cursor:pointer}.dvw small{flex:none;color:var(--muted);font-size:13px;font-variant-numeric:tabular-nums}
.dvhr{display:grid;grid-template-columns:1fr 76px;gap:8px;align-items:center;padding:4px 12px 8px;font-size:14px}.dvhr input{min-height:38px;padding:6px 8px;text-align:center}
.dvlint{display:flex;gap:9px;align-items:flex-start;padding:10px 12px;font-size:14.5px;line-height:1.35;width:100%;box-sizing:border-box;background:none;border:0;font:inherit;color:inherit;text-align:left;cursor:pointer}.dvlint i{flex:none;font-style:normal;font-weight:700;color:var(--accent)}.dvlint.ok i{color:var(--ok)}
.dvbig{position:fixed;inset:0;z-index:30;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding-bottom:env(safe-area-inset-bottom)}.dvbig img{max-width:100%;max-height:82%;min-height:0}.dvbig .btn{background:#fff;color:#111;justify-content:center;min-width:240px}.dt b.dd{background:none;border:1.5px solid var(--navy);border-radius:2px;box-sizing:border-box}.dt b.dm{background:var(--navy);border-radius:2px}.cd[aria-pressed="true"] .dt b.dd{border-color:#fff;box-shadow:none}
.dvrw{display:flex;align-items:stretch;background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden}.dvrw .dvr{flex:1;min-width:0;border:0;border-radius:0}.dvl>.dvrw{border-left:0;border-right:0;border-bottom:0;border-radius:0}.dvl>.dvrw:first-child{border-top:0}
.dvq{flex:none;width:46px;min-height:52px;border:0;background:none;color:var(--accent);display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}.dvq:last-child{width:50px;padding-right:4px}.dvtw{justify-content:center;gap:8px;min-height:54px;padding-left:8px;padding-right:8px;text-align:center;line-height:1.15}.dvtw svg{flex:none}
.dvat{display:flex;flex-direction:column;gap:8px}.dvat>span{display:flex;align-items:center;gap:4px;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:6px}.dvat img{flex:1;min-width:0;width:100%;max-height:34vh;object-fit:contain;border-radius:6px}.dvat a{flex:1;min-width:0;padding:8px;color:inherit;overflow-wrap:anywhere}.dvat .x{flex:none;width:40px;height:40px;border:0;background:none;color:var(--muted);font-size:20px;cursor:pointer}#camv.add{z-index:25}
.dvck{flex:none;width:22px;height:22px;border-radius:50%;border:1.5px solid var(--muted);box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:13px;line-height:1;color:#fff}.dvck.y{background:var(--btn);border-color:var(--btn)}
.dvtag{font-size:12px;font-weight:600;color:var(--accent);border:1px solid var(--accent);border-radius:4px;padding:0 5px;margin-left:6px;vertical-align:1px}.dvgo{flex:none;color:var(--muted);font-size:22px;line-height:1}.dvlb{font-size:13.5px;color:var(--muted);margin:2px 2px -4px}

.dvbn{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;text-align:left;border:1px solid var(--accent);background:var(--card);border-radius:10px;padding:10px 12px;font:inherit;color:inherit;cursor:pointer;min-height:48px}.dvbn span{flex:1}.dvbn b{color:var(--accent);font-weight:600}
.dvaddw{position:sticky;bottom:var(--dvtab,58px);background:var(--paper);padding:8px 0 10px;z-index:3}.dvaddw .btn{justify-content:center;width:100%}#dvfoot{background:var(--paper);border-top:1px solid var(--line);padding:8px 16px calc(10px + env(safe-area-inset-bottom));max-width:720px;width:100%;margin:0 auto;box-sizing:border-box}#dvfoot:empty{display:none}#dvfoot .btn{justify-content:center;width:100%}
.dvkd{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}.dvkd.need{border-color:var(--accent)}.dvkd>span:first-child{font-size:13.5px;color:var(--muted)}
.dvfo{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:inherit;color:inherit;cursor:pointer;min-height:52px}.dvfo .m{flex:1;min-width:0;display:flex;flex-direction:column}.dvfo small{font-size:13.5px;color:var(--muted);line-height:1.35}.dvfo b{font-weight:600}.dvfo .dvgo{transition:transform .15s}.dvfo[aria-expanded="true"] .dvgo{transform:rotate(90deg)}
#dvplus{position:fixed;inset:0;z-index:24;background:rgba(10,20,32,.5);display:flex;align-items:flex-end}#dvplus[hidden]{display:none}#dvplus .pn{background:var(--paper);width:100%;max-width:720px;margin:0 auto;border-radius:16px 16px 0 0;padding:14px 16px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;box-sizing:border-box}
#dvplus .hd{display:flex;justify-content:space-between;align-items:center;font:600 20px/1.1 var(--display);letter-spacing:.02em}#dvplus .hd button{border:0;background:none;font-family:var(--body);font-size:32px;font-weight:400;line-height:1;color:var(--muted);width:44px;height:44px;cursor:pointer}
.dvsg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--card)}.dvsg button{border:0;background:none;font:inherit;font-size:14.5px;color:inherit;padding:10px 2px;min-height:44px;cursor:pointer}.dvsg button[aria-pressed="true"]{background:var(--btn);color:#fff}
.dvpk{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px;font:inherit;font-weight:600;color:inherit;cursor:pointer;min-height:54px}.dvpk svg{color:var(--accent);flex:none}
#dvtoast{position:fixed;left:12px;right:12px;z-index:41;max-width:34rem;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 6px 6px 16px;border-radius:12px;background:#16202c;color:#fff;font-weight:600;min-height:48px;box-sizing:border-box}#dvtoast button{border:0;background:none;color:#f6b48a;font:inherit;font-weight:700;padding:10px 12px;cursor:pointer;min-height:44px;flex:none}
#dvtitle{flex:1}#dvtools{display:flex;flex:none}#dvtop .dvq{border:0;color:#fff;width:44px;min-height:44px;padding:0}
.dvl>.swx{border-radius:0}.swx>.dvrw,.swx>.dvw,.swx>.dvkd{position:relative;z-index:1;transition:transform .18s ease-out;background:var(--card)}.swx>.dvrw{border:0;border-radius:0}.swx.drag>.dvrw,.swx.drag>.dvw,.swx.drag>.dvkd{transition:none}
.dvtk{flex:none;display:flex;align-items:center;justify-content:flex-start;width:44px;box-sizing:border-box;background:var(--card);border:0;padding:0 0 0 12px;cursor:pointer;color:inherit}.dvrw .dvtk+.dvr{padding-left:0}.dvni{display:inline-block;vertical-align:-2px;margin-left:6px;color:var(--btn)}
.dvsta{font-size:17px;font-weight:600;font-variant-numeric:tabular-nums}.dvsr{display:flex;align-items:center;gap:8px}.dvpl{font-size:13.5px;font-weight:600;padding:3px 8px;border-radius:6px;color:var(--accent);border:1px solid var(--accent)}.dvpl.y{color:var(--ok);border-color:var(--ok)}
.dvcg{margin-left:auto;border:1px solid var(--line);background:var(--card);border-radius:8px;padding:6px 14px;font:inherit;font-size:15px;color:inherit;cursor:pointer;min-height:40px}.dvcg[aria-expanded="true"]{border-color:var(--btn)}
.dvo1{display:flex;flex-direction:column;gap:8px}.dvo1 button{display:flex;flex-direction:column;align-items:flex-start;gap:1px;border:1px solid var(--line);background:var(--card);border-radius:8px;padding:8px 10px;font:inherit;color:inherit;cursor:pointer;text-align:left;min-height:48px;line-height:1.3}.dvo1 button b{font-weight:600}.dvo1 button small{font-size:13.5px;color:var(--muted);font-variant-numeric:tabular-nums}.dvo1 button[aria-pressed="true"]{border-color:var(--btn);box-shadow:inset 0 0 0 1px var(--btn)}
.dvcx{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;font-size:15px;line-height:1.4}.dvcx>input{width:24px;height:24px;margin:0;flex:none;accent-color:var(--btn)}.dvcx>span{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}.dvcx label{cursor:pointer}.dvcx .dvi{min-height:38px;padding:6px 10px;font-size:16px}
.dvsg.dvsd{grid-template-columns:repeat(2,minmax(0,1fr))}.dvsd button{font-weight:500}.dvsr.dvro{min-height:40px}b.dvsta.dvro{display:flex;align-items:center;min-height:45px}.dvxw{display:flex;flex-direction:column;gap:10px}
.dvadd{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;background:none;border:1px dashed var(--muted);border-radius:10px;padding:10px 12px;font:inherit;color:var(--muted);cursor:pointer;min-height:48px;text-align:left}
.dvnh{display:flex;align-items:center;justify-content:space-between}.dvnh .x{margin:-6px -6px -6px 0}#dvnote{min-height:72px}
.dvth{display:flex;flex-wrap:wrap;gap:6px}.dvth img,.dvth button{width:48px;height:48px;border-radius:7px;object-fit:cover;background:var(--line);border:1px solid var(--line);box-sizing:border-box;cursor:pointer;display:block}.dvth button{background:none;border:1px dashed var(--muted);font:inherit;font-size:22px;line-height:1;color:var(--muted);padding:0}


.dvpp img{position:absolute;object-fit:contain;pointer-events:none}
.dvsv{display:block;width:100%;height:auto}.dvsv rect,.dvsv path{fill:none;stroke:#111}.dvsv text{fill:#111;stroke:none}.dvsv text.q{fill:#a84a10;font-weight:700}.dvsv .z{stroke:none;fill:rgba(245,170,80,0);cursor:pointer}
.dvcl{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:36px;padding:0 2px;margin:0;background:none;border:0;font:inherit;font-size:13.5px;color:var(--muted);text-align:left;cursor:pointer}.dvcl b{color:var(--accent);font-weight:600;flex:none}
.dvchg{display:flex;align-items:center;gap:7px;margin:0 0 7px;font-size:13.5px;font-weight:600;color:var(--accent)}.dvchg i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--accent)}

.dvrd{flex:none;width:20px;height:20px;border-radius:50%;border:1.5px solid var(--muted);box-sizing:border-box}.dvrd.on{border:6px solid var(--btn)}#dvplus .pn{max-height:calc(100vh - 28px);overflow-y:auto}#dvplus .dvl .dvr{min-height:50px;padding:8px 12px}#dvplus .dvl .dvrw{border:0;border-radius:0}#dvplus .dvl>*+.dvr,#dvplus .dvl>*+.dvrw{border-top:1px solid var(--line)}
.dvcal{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px}.dvcal .hd{display:flex;align-items:center;justify-content:space-between;font:600 18px/1.1 var(--display);letter-spacing:.02em}.dvcal .hd button{border:0;background:none;color:inherit;font:inherit;width:44px;height:40px;cursor:pointer}
.dvcal .gr{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center;margin:6px 0}.dvcal .gr span{font-size:13.5px;color:var(--muted);padding:9px 0}.dvcal .gr button{border:1px solid var(--line);background:var(--card);border-radius:8px;font:inherit;font-weight:700;color:var(--ink);min-height:40px;cursor:pointer;padding:0}.dvcal .gr button[aria-pressed="true"]{background:var(--btn);color:#fff;border-color:var(--btn)}.dvcal small{font-size:13px;color:var(--muted)}
.dvone{display:flex;align-items:center;gap:8px;min-height:40px}.dvtn{flex:1;min-width:0;display:flex;align-items:center;gap:8px;background:none;border:0;padding:4px 0;font:inherit;color:inherit;text-align:left;cursor:pointer;min-height:40px}.dvtn svg{flex:none;color:var(--accent)}.dvtn b{font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dvtn span{flex:none;color:var(--muted)}
.dvdo{flex:none;background:none;border:0;padding:6px 0;font:inherit;font-size:14.5px;color:inherit;cursor:pointer;min-height:36px}
.dvrr{background:var(--line);border-radius:8px;padding:8px;touch-action:pan-x pan-y}.dvpgs{width:100%}.dvpp{position:relative;box-sizing:border-box;background:#fff;border:1px solid #cfd6de;margin-bottom:1.6%;overflow:hidden}.dvpp:last-child{margin-bottom:0}
.dvrr.on{position:fixed;inset:0;z-index:12;border-radius:0;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:calc(58px + env(safe-area-inset-top)) 8px calc(20px + env(safe-area-inset-bottom))}
.dvrb{position:fixed;top:0;left:0;right:0;z-index:13;display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 12px 8px;pointer-events:none}.dvrb[hidden]{display:none}.dvrb button{pointer-events:auto;border:0;border-radius:999px;background:rgba(22,32,44,.86);color:#fff;font:inherit;font-weight:600;padding:8px 18px;min-height:40px;cursor:pointer}.dvrb button[hidden]{display:none}.dvrb span{flex:1;text-align:center}
.dvpl2{display:inline-block;border-radius:999px;background:rgba(22,32,44,.86);color:#fff;font-size:13.5px;font-weight:600;padding:4px 12px;opacity:0;transition:opacity .25s}.dvpl2.s{opacity:1}#dvpn{position:fixed;right:12px;bottom:calc(var(--dvtab,58px) + 84px);z-index:13;pointer-events:none}#dvpn.r{bottom:calc(16px + env(safe-area-inset-bottom))}
@media (prefers-reduced-motion:reduce){.dvpl2{transition:none}.dvfo .dvgo{transition:none}.dvsv .z.fl{animation:none;fill:rgba(245,170,80,.38)}}
@media (prefers-color-scheme:dark){.dt b.dd{border-color:#9fc0e6}.dt b.dm{background:#9fc0e6}}`;
  let ST = [], BUSY = '', MSG = '', MSGD = '', OUT = null, SH = null, PREP = null; const SIG = {}, FL = {}, TPL = {}, RV = {on: 0, z: 1, day: '', cx: 0.5, cy: 0};      // RV = the reader of Diary Report: zoomed over the screen or not, how far, and the point of the form at the middle of the screen; TPL = the templates added on this phone, once read; ST = the screens open over the app, the last one showing; OUT = the files made for Export {day, t, pdf, docx, tk}; SH = the sheet over Diary Report (export or menu); SIG, FL = what the template showed last, and what lights up
  const top = () => ST[ST.length - 1] || null, D0 = () => dayOf(top() ? top().day : DAY);
  const btn = (a, label, cls, more) => `<button type="button" class="btn ${cls || ''}" data-a="${a}"${more || ''}>${label}</button>`;
  const fld = (label, f, v, more) => `<label class="dvf">${label}<input class="dvi" data-f="${f}" value="${esc(v == null ? '' : v)}"${more || ''}></label>`;
  const pat = p => `data-${p.b ? 'b' : 'ph'}="${esc(p.id)}"`, thumb = p => `<img class="dvt" ${pat(p)} alt="">`;
  // Take a photo and Import a document, on every part of Diary Input: two icons on its row, two buttons on top of its screen
  const FILE = '<path d="M13.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z"/><path d="M13.5 3v5.5H19"/>';
  const IC = {pdf: FILE + '<text x="12" y="17.6" text-anchor="middle" font-size="6.2" font-weight="700" font-family="system-ui,sans-serif" fill="currentColor" stroke="none">PDF</text>', doc: FILE + '<path d="m8.6 12.5 1.3 5 2.1-4 2.1 4 1.3-5"/>', cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.5 1.5A3.75 3.75 0 0 1 17.5 18"/><path d="M12 12v8"/><path d="m9 14.5 3-3 3 3"/>', share: '<path d="M12 3v12"/><path d="m8 6.5 4-4 4 4"/><path d="M7 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>', exp: '<path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>', rule: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>', dots: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>', type: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>', same: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>', shot: '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.7l1.3-2h7l1.3 2h1.7A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.8"/>', imp: '<path d="M13.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z"/><path d="M13.5 3v5.5H19"/><path d="M12 11.5v6"/><path d="m9.3 15 2.7 2.7 2.7-2.7"/>'};
  const svg = k => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
  const two = (to, what, st) => `<button type="button" class="dvq" data-a="shot" data-to="${esc(st || to)}" aria-label="Take a photo: ${esc(what)}">${svg('shot')}</button><button type="button" class="dvq" data-a="imp" data-to="${esc(to)}" aria-label="Import a document: ${esc(what)}">${svg('imp')}</button>`;
  const nm = i => plain(i.title) ? taTitle(i) : i.ta ? 'Extra work ticket' : 'Work item';
  const NOTE = '<svg class="dvni" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Has a note"><path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5"/></svg>';
  const rowHTML = (r, sub, a) => { const ck = `<span class="dvck${r.ok ? ' y' : ''}" aria-hidden="true">${r.ok ? '✓' : ''}</span>`, work = r.k === 'item' && !a,
    main = `<button type="button" class="dvr" data-a="${a || r.k}"${r.id ? ` data-id="${r.id}"` : ''}>${work ? '' : ck}<span class="m"><b>${esc(r.name)}${r.ta ? '<span class="dvtag">TA</span>' : ''}${r.note ? NOTE : ''}</b>${r.need && r.k === 'item' ? `<small class="flag">${esc(r.need)}</small>` : sub ? `<small>${esc(sub)}</small>` : ''}${r.tk && !(r.need && r.k === 'item') ? `<small>${esc(r.tk)}</small>` : ''}</span>${work ? '' : `<span class="sr">${r.ok ? 'Done' : 'Not done'}</span>`}<span class="dvgo" aria-hidden="true">›</span></button>`;
    return work ? `<div class="swx" data-sw="dv:${r.id}"><div class="dvrw"><button type="button" class="dvtk" data-a="tick" data-id="${r.id}" aria-pressed="${!!r.ok}" aria-label="${esc(r.full || r.name)}: done">${ck}</button>${main}</div><button type="button" class="swr" data-a="rowdrop" data-id="${r.id}">Remove</button></div>` : main; };      // a work row's circle is his to tap
  const pair = (to, a, b) => `<div class="dvg">${['shot', 'imp'].map((k, n) => `<button type="button" class="btn${n ? ' alt' : ''} dvtw" data-a="${k}" data-to="${esc(to)}">${svg(k)}${n ? b || 'Import a document' : a || 'Take a photo'}</button>`).join('')}</div>`;
  const kept = (D, to) => { const l = (D.att || []).filter(x => x.to === to); return l.length ? `<div class="dvat">${l.map(x => `<span>${x.img ? `<img data-b="${esc(x.id)}" data-a="big" alt="${esc(x.n || 'Photo')}">` : `<a data-bf="${esc(x.id)}" target="_blank" rel="noopener">${esc(x.n)}</a>`}<button type="button" class="x" data-a="atx" data-v="${esc(x.id)}" aria-label="Remove ${esc(x.n || 'the photo')}">×</button></span>`).join('')}</div>` : ''; };
  // Diary Input on the Daily Diary tab (index.html drawWork): one row per part of the diary, nothing explained
  function html(day) {
    const D = dayOf(day), rows = rowsOf(D), ok = rows.filter(r => r.ok).length, names = D.crews.reduce((n, c) => n + c.p.filter(p => plain(p.n)).length, 0); if (!SIG[day]) SIG[day] = sigOf(D); const eq = D.crews.reduce((n, c) => n + c.e.filter(e => plain(e.x)).length, 0), nw = D.wait.reduce((n, w) => n + w.ph.length, 0);
    const sub = r => r.k === 'item' ? r.sta : r.k === 'head' ? `${D.no ? 'No. ' + D.no + ' · ' : ''}${D.start} to ${D.stop} · ${D.weather}` : r.k === 'crew' ? (names ? plural(names, 'name') : '') : eq ? `${eq} listed` : '';
    let h = CL.line();      // no progress bar above the list (user, 12/25/26: "remove the progress bar on the daily diary section this is not needed"); every row has its own check mark
    if (nw) h += `<button type="button" class="dvbn" data-a="takeall"><span>${plural(nw, 'photo')} not in the diary</span><b>Add</b></button>`;
    for (const [t, l] of [['Contract Work', rows.filter(r => r.k === 'item' && !r.ta)], ['Extra Work', rows.filter(r => r.k === 'item' && r.ta)]]) if (l.length) h += `<span class="dvlb">${t}</span><div class="dvl">${l.map(r => rowHTML(r, sub(r))).join('')}</div>`;
    h += `<span class="dvlb">Day</span><div class="dvl">${rows.filter(r => r.k !== 'item').map(r => rowHTML(r, sub(r))).join('')}</div>`;
    return h + `<div class="dvaddw"><button type="button" class="btn" data-a="plus">+ Add</button></div>`;
  }
  // The section beside it, Diary Report (user, 12/23/26: "Put the diary template, diary report generation, and instructions on a seperate section").
  // Kept to three things (user, 12/24/26: "makesure it stays simple", then "Proceed with this implementation"): the progress line of Diary Input with what is
  // left to fix, the template as it fills ("Keep the idea of me seeing the template being filled out this is good"), and Export over the tabs.
  // One line above the form (user, 12/24/26, "limit all friction and preserve simplicity"): the form's name, which opens the Template sheet, and "N of M done · N to fix".
  // The Template line names the form in use and opens one sheet: the form, what to copy from (nothing, the last diary, a chosen date) and the instructions
  // (user, 12/24/26: "The Diary Report should match the exact template selected. Also when I select a template I should have the option to to copy from last diary or select a date for the copy").
  const sigOf = D => { const rows = tableRows(D), o = {head: [D.no, D.start, D.stop, D.weather, D.insp, D.reg, D.ot, D.dt].join('|'), crew: JSON.stringify(rows.map(r => [r.tr, r.n, r.h])), equip: JSON.stringify(rows.map(r => r.e).filter(Boolean)), pics: JSON.stringify(D.items.map(i => i.ph.filter(p => p.on).map(p => [p.id, p.cap])))}; for (const i of D.items) o['i:' + i.id] = [taTitle(i), taHead(i), withNote(i), i.refs].join('|'); return o; };
  function flash(D) {      // the parts of the template that changed since it was last drawn light up for a moment
    const now = sigOf(D), was = SIG[D.day], t = Date.now(), F = FL[D.day] || (FL[D.day] = {}); SIG[D.day] = now;
    if (was) for (const k of Object.keys(now)) if (now[k] !== was[k]) F[k] = t + 2600;
    return Object.fromEntries(Object.entries(F).filter(e => e[1] > t).map(e => [e[0], 1]));
  }
  function report(day) {
    const D = dayOf(day), rows = rowsOf(D), ok = rows.filter(r => r.ok).length, L = lint(D, load().set), stale = !!D.exp && (D.t || 0) > D.exp.at;      // exported, then changed: said on the report itself, not only in the Export sheet
    return (SAVED ? `<p class="dvs dvflag" role="status" style="margin:0">${esc(SAVED)}</p>` : '') +
      `<div class="dvone"><button type="button" class="dvtn" data-a="menu" aria-label="Template: ${esc(tplOf(D).name)}. Change the form, copy from a diary, instructions">${svg('doc')}<b>${esc(tplOf(D).name)}</b><span aria-hidden="true">▾</span></button>` +
      `<button type="button" class="dvdo" data-a="nextopen" aria-label="${ok} of ${rows.length} done${ok < rows.length ? ', open the next one' : ''}">${ok} of ${rows.length} done</button>${L.length ? `<button type="button" class="dvfx" data-a="fix"><span aria-hidden="true">· </span>${L.length} to fix<span aria-hidden="true"> ›</span></button>` : ''}</div>` + formHTML(D, flash(D)) +
      `<div class="dvaddw">${stale ? `<p class="dvchg" role="status"><i aria-hidden="true"></i>Changed since export · ${esc(when(D.exp.at))}</p>` : ''}<button type="button" class="btn" data-a="export">${svg('exp')}${stale ? 'Export again' : 'Export'}</button></div>`;
  }
  const dot = day => { const D = load().days[day]; return !D || !touched(D) ? '' : `<b class="${D.made && D.made >= D.t ? 'dm' : 'dd'}"></b>`; };      // on the calendar: a diary started or changed since its export (outline), or exported (filled)
  const mark = day => { const D = load().days[day]; return !D || !touched(D) ? '' : D.made && D.made >= D.t ? 'diary exported' : 'diary started'; };
  const seg = (f, cur, list) => `<div class="dvc" role="group">${list.map(([v, t]) => `<button type="button" data-a="set" data-f="${f}" data-v="${esc(v)}" aria-pressed="${cur === v}">${esc(t)}</button>`).join('')}</div>`;
  function screen(s, D) {
    const it = s.id && D.items.find(i => i.id === s.id);
    if (s.k === 'found') return [s.name ? 'Found in the document' : 'Found in the photo', foundHTML(s, D)];
    if (s.k === 'head') return ['Shift and weather', kept(D, 'head') + `<div class="dvg">${fld('Report No.', 'D.no', D.no, ' inputmode="numeric"')}${fld('Inspector', 'D.insp', D.insp)}</div><div class="dvg">${fld('Shift start', 'D.start', D.start)}${fld('Shift stop', 'D.stop', D.stop)}</div>
      <div class="dvh">Weather</div>${seg('D.weather', D.weather, ['Sunny', 'Clear', 'Cloudy', 'Windy', 'Rain'].map(w => [w, w]))}${fld('', 'D.weather', D.weather, ' aria-label="Weather"')}
      <div class="dvh">Inspector hours</div><div class="dvg3">${fld('Reg', 'D.reg', D.reg)}${fld('OT', 'D.ot', D.ot)}${fld('DT', 'D.dt', D.dt)}</div>${fld('Contractor(s)', 'D.contractor', D.contractor, ` placeholder="${esc(contractors({...D, contractor: ''}))}"`)}`, nextHTML(D, s)];
    if (s.k === 'item' && it) return [shortOf(parOf(D, it) || it, D.items), itemHTML(D, it), nextHTML(D, s)];
    if (s.k === 'word' && it) return ['Wording', wordHTML(D, it)];
    if (s.k === 'pics') return ['Photos', picsHTML(D)];
    if (s.k === 'crew') return ['Crew', crewHTML(D), s.ta ? '' : nextHTML(D, s)];
    if (s.k === 'equip') return ['Equipment', equipHTML(D), nextHTML(D, s)];
    if (s.k === 'add') return ['Add work', addHTML(D)];
    if (s.k === 'same') return ['Copy from a date', sameHTML(D)];
    if (s.k === 'rules') return ['Instructions', rulesHTML()];
    if (s.k === 'fix') return ['To fix', checkHTML(D)];
    return ['Diary', ''];
  }
  const nextLabel = (D, s) => { const n = nextOf(D, s); return !n ? 'Done' : n.done ? 'Done · Export' : `Next: ${n.full || n.name}`; };
  const nextHTML = (D, s) => `<button type="button" class="btn" id="dvnext" data-a="next">${esc(nextLabel(D, s))}</button>`;
  const fold = (s, k, title, sub, body, openFirst) => { const o = s.open || (s.open = {}), on = k in o ? o[k] : (o[k] = typeof PREF === 'undefined' ? (openFirst ? 1 : 0) : PREF.get('dv:' + k, openFirst ? 1 : 0)); return `<button type="button" class="dvfo" data-a="fold" data-v="${k}" aria-expanded="${!!on}"><span class="m"><b>${title}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="dvgo" aria-hidden="true">›</span></button>${on ? body : ''}`; };
  // A work item's screen (user, 12/24/26): the stationing of its Item Work stage, said as per plan or not, with Change; under it the stage's checklist
  // as Measurements and Observations (a tick here is the tick on the Item Work card); then a note and photos he can add. Nothing on it has to be filled in.
  const kindOf = how => how === 'measure' || !how ? 'm' : 'o', perOf = (sta, plan) => plain(sta) === plain(plan);
  // Extra work (user, 12/24/26): five rows and nothing else: the ticket (photo or import), CCO no., Signed by you, What was extra, and Crew and hours behind a fold,
  // where a name of today's crew is moved onto the ticket with one tap (it then has its hours only under this column, and is listed once).
  function xwRows(D, i, S) {
    const crew = D.crews.filter(c => c.ta === i.id), names = crew.flatMap(c => c.p.filter(p => plain(p.n))), day = D.crews.filter(c => !c.ta).flatMap(c => c.p.filter(p => plain(p.n)).map(p => [c, p])), par = i.of && D.items.find(x => x.id === i.of), all = par || i.src || i.xall;
    return `<div class="dvxw"><div class="dvkd"><span>Ticket</span>${i.tk.length ? `<div class="dvat">${i.tk.map(k => `<span><img data-b="${esc(k)}" alt="Extra work ticket" data-a="big"><button type="button" class="x" data-a="tkx" data-v="${esc(k)}" aria-label="Remove the ticket photo">×</button></span>`).join('')}</div>` : ''}${kept(D, i.id)}${pair(i.id, 'Photo', 'Import')}</div>` +
      `<div class="dvg">${fld('CCO no.', 'i.cco', i.cco, ' inputmode="numeric"')}<label class="dvf">Signed by you${seg('i.signed', i.signed ? '1' : '0', [['1', 'Yes'], ['0', 'No']])}</label></div><label class="dvf">What was extra<textarea class="dvi" data-f="i.why" style="min-height:56px" placeholder="One line, as on the ticket">${esc(i.why)}</textarea></label>` +
      fold(S, 'tk', 'Crew and hours', names.map(p => `${plain(p.n)} ${p.h[i.id] || ''}`.trim()).join(' · '), `<div class="dvl">${crew.map(c => c.p.map(p => person(c, p, D, i.id)).join('')).join('')}<button type="button" class="dvr" data-a="tpadd"><span class="go">+ Name</span></button></div>` +
        (day.length ? `<span class="dvs">Today's crew</span><div class="dvc">${day.map(([c, p]) => `<button type="button" data-a="tpick" data-c="${c.id}" data-v="${p.id}">${esc(plain(p.n))}</button>`).join('')}</div>` : '') + `<button type="button" class="dvcg" data-a="tcrew" style="margin-left:0;align-self:flex-start">Equipment on the ticket</button>`, 0) +
      (all ? `<label class="dvx" style="padding:4px 0"><input type="checkbox" data-a="xwall"${par ? '' : ' checked'}><span>All of ${esc(par ? shortOf(par, D.items) : shortOf(i, D.items))}'s work today was extra</span></label>` : '') + `</div>`;
  }
  // Contract Work | Extra Work (user, 12/24/26, "Proceed with this design implementation"): a switch right under the stationing of a work item. The Contract Work side
  // is the checklist, the note and the photos; the Extra Work side is the ticket, CCO no., signature, what was extra, and crew and hours. An item that was partly
  // extra is two items (its extra work carries `of`): the switch moves between them (action `side`). An item whose work was all extra holds both sides and keeps
  // the side it was left on (PREF). Extra work that belongs to no item has no switch. sideOf: 'c', 'x', or '' for no switch.
  const sideOf = (D, i, S) => kidOf(D, i) ? 'x' : !i.ta ? (S.side === 'x' && !D.items.some(x => x.of === i.id) ? 'x' : 'c') : i.src || i.xall ? (S.side || (S.side = typeof PREF === 'undefined' ? 'x' : PREF.get('dv:side:' + i.id, 'x'))) : '';
  const sideBar = side => `<div class="dvsg dvsd" role="group" aria-label="Contract work or extra work">${[['c', 'Contract Work'], ['x', 'Extra Work']].map(([v, t]) => `<button type="button" data-a="side" data-v="${v}" aria-pressed="${side === v}">${t}</button>`).join('')}</div>`;
  // The stationing of its item, as on the Contract Work side but only to read, and of the same height, so the switch does not move under the finger
  const staOf = p => { const q = p.src ? srcOf(p) : null, r = p.rs || {}, per = q && q.it && r.plan ? perOf(p.sta, r.plan) : null, t = esc(plain(p.sta) || 'Not set');
    return `<div class="dvkd"><span>Stationing</span>` + (q && q.it ? `<b class="dvsta">${t}</b><div class="dvsr dvro"><span class="dvpl${per ? ' y' : ''}"${per === null ? ' hidden' : ''}>${per ? '✓ Per plan' : 'Not per plan'}</span></div>${per === false ? `<small class="dvs">Plan: ${esc(r.plan)}</small>` : ''}` : `<b class="dvsta dvro">${t}</b>`) + `</div>`; };
  function itemHTML(D, i) {
    const s = i.src ? srcOf(i) : null, it = s && s.it, r = i.rs || {}, S = top(), o = S.open || (S.open = {}), need = needOf(i), side = sideOf(D, i, S);
    const photos = () => i.ph.length ? `<div class="dvkd"><span>Photos</span><div class="dvth">${i.ph.map(p => `<img ${pat(p)} alt="Field photo, ${clock(p.at)}" data-a="bigp" data-v="${esc(p.id)}">`).join('')}<button type="button" data-a="addph" aria-label="Add photo">+</button></div></div>` : `<button type="button" class="dvadd" data-a="addph">+ Add photo</button>`;
    if (kidOf(D, i)) return staOf(parOf(D, i)) + sideBar('x') + xwRows(D, i, S) + (S.note || plain(i.note) ? `<div class="swx" data-sw="note:${i.id}"><div class="dvkd"><span class="dvnh">Note<button type="button" class="x" data-a="notex" aria-label="Remove the note">×</button></span><textarea class="dvi" data-f="i.note" id="dvnote" aria-label="Note">${esc(i.note || '')}</textarea></div><button type="button" class="swr" data-a="notex">Remove</button></div>` : '') + photos();      // its stationing and checklist are its item's, on the Contract Work side
    if (need === 'Add a title') S.newt = 1;      // stays on top while this screen is open, so it does not move away under the finger
    let h = S.newt ? `<div class="dvkd${need ? ' need' : ''}"><span>Title</span><input class="dvi" data-f="i.title" value="${esc(i.title)}" aria-label="Title" autocapitalize="words"></div>` : '';
    const opts = it ? [['plan', 'Per plan', r.plan], ['photos', 'From the photos', r.photos], ['set', 'Limits set in the camera', r.set]].filter(q => q[2]) : [], per = it && r.plan ? perOf(i.sta, r.plan) : null;
    const type = `<input class="dvi" data-f="i.sta" value="${esc(!it || i.rng === 'own' ? i.sta : '')}" aria-label="Station range" placeholder='"A" 198+84 to 201+10'>`;
    h += `<div class="dvkd"><span>Stationing</span>` + (it ? `<b class="dvsta">${esc(plain(i.sta) || 'Not set')}</b><div class="dvsr"><span class="dvpl${per ? ' y' : ''}"${per === null ? ' hidden' : ''} data-plan="${esc(r.plan || '')}">${per ? '✓ Per plan' : 'Not per plan'}</span><button type="button" class="dvcg" data-a="fold" data-v="chg" aria-expanded="${!!o.chg}">Change</button></div>` +
      (per === false ? `<small class="dvs">Plan: ${esc(r.plan)}</small>` : '') + (o.chg ? `<div class="dvo1">${opts.map(([k, t, v]) => `<button type="button" data-a="rng" data-v="${k}" aria-pressed="${i.rng === k}"><b>${t}</b><small>${esc(v)}</small></button>`).join('')}<label class="dvf">Type${type}</label></div>` : '') : type) + `</div>`;
    if (side) h += sideBar(side);
    if (side === 'x' && !i.ta) return h + `<button type="button" class="dvadd" data-a="xwadd">+ Add extra work</button>`;      // no extra work on this item yet
    if (side !== 'x') {
      const ck = it ? (it.checks || [])[s.s] || [] : [], live = ck.filter(c => c[1]).length;      // live: without the empty places of requirements that were dropped (12/29/26)
      if (ck.length) h += `<span class="dvlb">Checklist</span>` + [['m', 'Measurements'], ['o', 'Observations']].map(([g, t]) => { const l = ck.map((c, k) => [c, k]).filter(([c]) => c[1] && kindOf(c[0]) === g);
        return l.length ? fold(S, 'ck' + g, t, `${l.filter(([, k]) => i.use[k] === 1).length} of ${l.length} checked`, `<div class="dvl">${l.map(([c, k]) => `<div class="dvcx"><input type="checkbox" id="dvc${k}" data-a="use" data-v="${k}"${i.use[k] === 1 ? ' checked' : ''}><span><label for="dvc${k}">${esc(sent(c[1]))}</label>${g === 'm' ? `<input class="dvi" data-f="mv" data-v="${k}" value="${esc(measured(D.day, s.key, s.s, k))}" placeholder="measured value" aria-label="Measured value" autocomplete="off">` : ''}</span></div>`).join('')}</div>`) : ''; }).join('');
      if (live) { const n = ck.filter((c, k) => c[1] && i.use[k] === 1).length; h += `<p class="dvs${n < live ? ' dvflag' : ''}" style="margin:0">${n} of ${live} checked. ${n === live ? 'All are written as verified.' : n ? 'Only checked ones are written as verified.' : 'Nothing is written as verified yet.'}</p>`; }      // what the Description of Work will say [A-3]
    }
    if (i.ta && side !== 'c') h += xwRows(D, i, S);
    if (!i.ta) h += kept(D, i.id);
    if (side !== 'x') h += S.note || plain(i.note) ? `<div class="swx" data-sw="note:${i.id}"><div class="dvkd"><span class="dvnh">Note<button type="button" class="x" data-a="notex" aria-label="Remove the note">×</button></span><textarea class="dvi" data-f="i.note" id="dvnote" aria-label="Note">${esc(i.note || '')}</textarea></div><button type="button" class="swr" data-a="notex">Remove</button></div>` : `<button type="button" class="dvadd" data-a="noteon">+ Add note</button>`;
    return h + photos();
  }
  // Diary Report, a tap on an item's paragraph: its wording (title, column header, text, references), where the app's draft can be replaced
  const wordHTML = (D, i) => fld('Title', 'i.title', i.title) + fld('Column header', 'i.hdr', i.hdr, ` maxlength="46"`) +
      `<label class="dvx" style="padding:4px 0"><input type="checkbox" data-a="ta"${i.ta ? ' checked' : ''}><span><b style="font-weight:600">Extra work ticket (TA)</b></span></label>` +
      `<div class="dvh">Description of Work<button type="button" data-a="again"${i.own.text ? '' : ' hidden'}>Draft again</button></div><textarea class="dvi" data-f="i.text" id="dvtext">${esc(i.text)}</textarea>` + (plain(i.note) ? `<p class="dvs" style="margin:0">Your note follows this text: ${esc(i.note)}</p>` : '') +
      (i.prev ? `<details><summary class="dvk">Previous diary's text</summary><div class="dvs" style="padding:4px 0 6px">${esc(i.prev)}</div>${btn('useprev', 'Use this text', 'alt sm')}</details>` : '') +
      `<label class="dvf">References<textarea class="dvi" data-f="i.refs" style="min-height:70px">${esc(i.refs)}</textarea></label><div class="row" style="margin-top:8px">${btn('up', 'Move up', 'alt sm')}${btn('drop', 'Remove from the diary', 'alt sm')}</div>`;
  function picsHTML(D) {      // Diary Report, Photos: which photos go on the Daily Site Pictures pages, and their captions
    const l = D.items.filter(i => i.ph.length);
    return l.length ? l.map(i => `<div class="dvh">${esc(shortOf(i, D.items))}<span class="dvs">${i.ph.filter(p => p.on).length} of ${i.ph.length} in the diary</span></div><div class="dvp">${i.ph.map(p => `<figure class="${p.on ? '' : 'off'}"><img ${pat(p)} alt="Field photo" data-a="bigp" data-it="${i.id}" data-v="${esc(p.id)}"><button type="button" data-a="pon" data-it="${i.id}" data-v="${esc(p.id)}" aria-pressed="${!!p.on}" aria-label="${p.on ? 'In the diary' : 'Left out'}">${p.on ? '✓' : '–'}</button><figcaption>${clock(p.at)}${p.dup && !p.on ? ' · same as the one before' : ''}</figcaption></figure>`).join('')}</div>
      ${i.ph.filter(p => p.on).map(p => `<div class="dvw" style="padding:0"><span data-wrap>${thumb(p)}</span><input class="dvi" data-f="cap" data-it="${i.id}" data-v="${esc(p.id)}" value="${esc(p.cap)}" aria-label="Caption" placeholder="Caption, 3 to 8 words"></div>`).join('')}`).join('') : '<p class="dvs">No photos yet. Add them on a work item in Diary Input.</p>';
  }
  const person = (c, p, D, tacol) => `<div class="swx" data-sw="p:${p.id}"><div class="dvw"><input class="dvi" data-f="p.n" data-c="${c.id}" data-v="${p.id}" value="${esc(p.n)}" placeholder="Name" aria-label="Name" autocapitalize="words"><select class="dvi" data-f="p.tr" data-c="${c.id}" data-v="${p.id}" aria-label="Trade">${['', ...TRADES, ...(p.tr && !TRADES.includes(p.tr) ? [p.tr] : [])].map(t => `<option${t === p.tr ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${tacol ? `<input class="dvi" style="width:64px;flex:none;text-align:center" data-f="p.h" data-c="${c.id}" data-v="${p.id}" data-i="${tacol}" value="${esc(p.h[tacol] || '')}" inputmode="decimal" placeholder="h" aria-label="Hours">` : `<button type="button" class="x" data-a="ph" data-c="${c.id}" data-v="${p.id}" aria-label="Hours" style="font-size:15px">h</button>`}<button type="button" class="x" data-a="px" data-c="${c.id}" data-v="${p.id}" aria-label="Remove">×</button></div><button type="button" class="swr" data-a="px" data-c="${c.id}" data-v="${p.id}">Remove</button></div>` +
    (top() && top().hr === p.id ? colsOf(D).slice(0, 7).map(i => `<div class="dvhr"><span>${esc(taHead(i) || taTitle(i))}</span><input class="dvi" data-f="p.h" data-c="${c.id}" data-v="${p.id}" data-i="${i.id}" value="${esc(p.h[i.id] || '')}" inputmode="decimal" aria-label="Hours"></div>`).join('') : '');
  function crewHTML(D) {
    const s = top(), only = s.ta, R = roster(D), list = D.crews.filter(c => only ? c.ta === only : true);
    let h = kept(D, only || 'crew') + (only ? '' : `<div class="dvg">${btn('samecrew', 'Same as last diary', 'alt', ' style="justify-content:center"')}${btn('crewadd', '+ Crew', 'alt', ' style="justify-content:center"')}</div>`);
    for (const c of list) { const t = c.ta && D.items.find(i => i.id === c.ta);
      h += `${t ? `<div class="dvh">${esc(taTitle(t) || 'Extra work')}</div>` : ''}<div class="dvl"><div class="swx" data-sw="c:${c.id}"><div class="dvw"><input class="dvi" data-f="c.name" data-c="${c.id}" value="${esc(c.name)}" placeholder="Contractor or crew" aria-label="Contractor or crew" style="font-weight:600"><button type="button" class="x" data-a="cx" data-c="${c.id}" aria-label="Remove the crew">×</button></div><button type="button" class="swr" data-a="cx" data-c="${c.id}">Remove</button></div>${c.p.map(p => person(c, p, D, c.ta)).join('')}<button type="button" class="dvr" data-a="padd" data-c="${c.id}"><span class="go">+ Name</span></button></div>`;
      if (c.ta) h += `<div class="dvl">${c.e.map(e => `<div class="swx" data-sw="e:${e.id}"><div class="dvw"><input class="dvi" data-f="e.x" data-c="${c.id}" data-v="${e.id}" value="${esc(e.x)}" placeholder="Type, make, unit no." aria-label="Equipment on the ticket"><button type="button" class="x" data-a="ex" data-c="${c.id}" data-v="${e.id}" aria-label="Remove">×</button></div><button type="button" class="swr" data-a="ex" data-c="${c.id}" data-v="${e.id}">Remove</button></div>`).join('')}<button type="button" class="dvr" data-a="eadd" data-c="${c.id}"><span class="go">+ Equipment on the ticket</span></button></div>`; }
    if (R.p.length && list.length) h += `<span class="dvs">From past diaries</span><div class="dvc">${R.p.map(p => `<button type="button" data-a="pick" data-v="${esc(p.n)}" data-t="${esc(p.tr || '')}">${esc(p.n)}</button>`).join('')}</div>`;
    return h;
  }
  function equipHTML(D) {
    const R = roster(D), all = D.items.flatMap(i => i.ph).sort((a, b) => a.at - b.at), seen = new Set(), ph = all.filter(p => !seen.has(p.id) && seen.add(p.id));
    let h = kept(D, 'equip');
    if (ph.length) h += `<div class="dvh">${D.day === TODAY ? "Today's" : 'The day\'s'} photos</div><div class="dvp" style="grid-template-columns:repeat(4,minmax(0,1fr))">${ph.map(p => `<figure><img ${pat(p)} alt="Field photo" data-a="bige" data-v="${esc(p.id)}"><figcaption>${clock(p.at)}</figcaption></figure>`).join('')}</div>`;
    if (!D.crews.length) D.crews.push({id: uid(), name: '', ta: '', p: [], e: []});
    for (const c of D.crews) { const eq = [...c.e].sort((a, b) => (a.at || 9e15) - (b.at || 9e15));
      h += `<div class="dvh">${esc(c.name || (D.crews.length > 1 ? 'Crew' : 'Equipment used'))}</div><div class="dvl">${eq.map(e => `<div class="swx" data-sw="e:${e.id}"><div class="dvw">${e.ph ? `<img class="dvt" data-b="${esc(e.ph)}" data-a="big" alt="Equipment photo">` : ''}<input class="dvi" data-f="e.x" data-c="${c.id}" data-v="${e.id}" value="${esc(e.x)}" placeholder="Type, make, unit no." aria-label="Equipment"><small>${e.at ? clock(e.at) : ''}</small><button type="button" class="x" data-a="ex" data-c="${c.id}" data-v="${e.id}" aria-label="Remove">×</button></div><button type="button" class="swr" data-a="ex" data-c="${c.id}" data-v="${e.id}">Remove</button></div>`).join('')}<button type="button" class="dvr" data-a="eadd" data-c="${c.id}"><span class="go">+ Add</span></button></div>`; }
    if (R.e.length) h += `<span class="dvs">From past diaries</span><div class="dvc">${R.e.map(x => `<button type="button" data-a="epick" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
    return h;
  }
  function addHTML(D) {
    const rows = ((DAYS.find(x => x.date === D.day) || {}).rows || []).filter(r => !D.items.some(i => plain(i.title) === plain(r.feature || r.work))), q = top().q || '';
    return fld('Bid item number or your own title', 'q', q, ' id="dvq" autocapitalize="words"') + `<div id="dvsug" style="display:flex;flex-direction:column">${sug(q)}</div>` + btn('new', 'Add', '', ' style="justify-content:center"') +
      (rows.length ? `<div class="dvh">The day's activities</div><div class="dvl">${rows.map((r, k) => `<button type="button" class="dvr" data-a="newact" data-v="${k}"><span class="m"><b>${esc(r.feature || r.work)}</b><small>${esc((r.sta || []).join(' · '))}</small></span></button>`).join('')}</div>` : '');
  }
  const sug = q => { q = String(q).trim(); const bid = /^\d+$/.test(q) && DDR && DDR.bids && DDR.bids[q]; return bid ? btn('newbid', `${q} – ${esc(bid[0])}`, 'alt', ` data-v="${esc(q)}" style="justify-content:center"`) : ''; };      // a bid item number typed: its title offered [I-2]
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function sameHTML(D) {      // Copy from a date (user, 12/24/26: "copy from last diary or select a date for the copy"): the month, with the days that have a diary on this phone; what to copy; a Word diary for any other day
    const st = top(), c = st.c || (st.c = {head: 1, crew: 1, equip: 1, items: 1}), have = Object.keys(load().days).filter(d => d !== D.day && touched(ALL.days[d])), set = new Set(have);
    if (st.pick === undefined) st.pick = prevDay(D.day) || have.sort((a, b) => ymd(b).localeCompare(ymd(a)))[0] || '';
    if (st.mo === undefined) { const q = dParts(st.pick || D.day); st.mo = q.y * 12 + q.m - 1; }
    const y = Math.floor(st.mo / 12), m = st.mo % 12, first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), key = d => `${String(m + 1).padStart(2, '0')}/${String(d).padStart(2, '0')}/${String(y).slice(2)}`;
    return `<div class="dvcal"><div class="hd"><button type="button" data-a="camo" data-v="-1" aria-label="Month before">◀</button><span>${MONTHS[m]} ${y}</span><button type="button" data-a="camo" data-v="1" aria-label="Month after">▶</button></div>
      <div class="gr">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => `<span aria-hidden="true">${d}</span>`).join('')}${[...Array(first).fill(0), ...Array.from({length: n}, (_, i) => i + 1)].map(d => !d ? '<span></span>' : set.has(key(d)) ? `<button type="button" data-a="caday" data-v="${key(d)}" aria-pressed="${st.pick === key(d)}" aria-label="${key(d)}, has a diary">${d}</button>` : `<span>${d}</span>`).join('')}</div>
      <small>${have.length ? 'A day in a box has a diary on this phone.' : 'No other diary is on this phone yet.'}</small></div>
      <span class="dvlb">What to copy</span><div class="dvl">${[['head', 'Shift hours and weather'], ['crew', 'Crew'], ['equip', 'Equipment'], ['items', 'Work items: titles, column headers, references']].map(([k, t]) => `<label class="dvx"><input type="checkbox" data-a="cpick" data-v="${k}"${c[k] ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <p class="dvs" style="margin:0">Never copied: hours, tickets, photos, what was verified.</p>` +
      (st.pick ? btn('carry', `Copy from the diary of ${st.pick}`, '', ` data-v="${st.pick}" style="justify-content:center"`) : '') + btn('word', 'Copy from a Word diary', st.pick ? 'alt' : '', ' style="justify-content:center"');
  }
  function rulesHTML() {
    const S = load().set;
    return `<div class="dvl">${RULES.map(([id, t]) => `<label class="dvx${S.off[id] ? ' no' : ''}"><input type="checkbox" data-a="rule" data-v="${id}"${S.off[id] ? '' : ' checked'}><span>${esc(t)}</span></label>`).join('')}</div>
      <div class="dvh">Your instructions</div><div class="dvl">${S.custom.map(c => `<div class="swx" data-sw="r:${c.id}"><div class="dvw"><input type="checkbox" data-a="crule" data-v="${c.id}"${c.on === 0 ? '' : ' checked'} aria-label="In use" style="width:24px;height:24px;flex:none;accent-color:var(--btn)"><input class="dvi" data-f="rule" data-v="${c.id}" value="${esc(c.t)}" aria-label="Instruction"><button type="button" class="x" data-a="rulex" data-v="${c.id}" aria-label="Remove">×</button></div><button type="button" class="swr" data-a="rulex" data-v="${c.id}">Remove</button></div>`).join('')}<button type="button" class="dvr" data-a="ruleadd"><span class="go">+ Add instruction</span></button></div>`;
  }
  // The form is read like a PDF in Acrobat (user, 12/24/26: "making the zoom feature feel like an adobe acrobat zoom experience"): the pages run top to bottom at
  // the width of the screen; two fingers zoom from that width to five times it, around the fingers; a double tap zooms to its spot and back; one finger moves
  // the page. A zoomed page takes the whole screen (Done, the percent while the fingers move, Fit); the pages are drawn (SVG), so they stay sharp. A tap on a part
  // still opens where it is filled in, an empty part says what to add. The reader's own code is in init() (rdSet, rdEnter, rdExit).
  function formHTML(D, fl) {
    const ph = []; for (const i of colsOf(D)) for (const p of i.ph.filter(p => p.on)) ph.push({id: p.id, b: p.b, cap: plain(p.cap)});
    return `<div class="dvrr" id="dvrr" data-day="${D.day}"><div class="dvpgs" id="dvpgs">${sheetSvg(sheetOf(D, ph, load().set), tplOf(D).form, fl).join('')}</div></div>
      <div class="dvrb" id="dvrb" hidden><button type="button" data-a="rdone">Done</button><span><b class="dvpl2" id="dvzp" role="status"></b></span><button type="button" data-a="rfit" id="dvfit" hidden>Fit</button></div><b class="dvpl2" id="dvpn" aria-hidden="true"></b>`;
  }
  function checkHTML(D) {      // what does not follow the instructions that are on; a tap opens the place
    const S = load().set, L = lint(D, S), own = S.custom.filter(c => c.on !== 0 && plain(c.t));
    return `<div class="dvl">${L.length ? L.map(l => `<button type="button" class="dvlint" data-a="${l.id === 'cap' ? 'pics' : l.at ? 'word' : l.id === 'hours' ? 'crew' : 'head'}" data-id="${l.at}"><i>!</i><span>${esc(l.what)}</span></button>`).join('') : '<div class="dvlint ok"><i>✓</i><span>Follows your instructions</span></div>'}${own.map(c => `<div class="dvlint"><i style="color:var(--muted)">·</i><span>${esc(c.t)}</span></div>`).join('')}</div>`;
  }
  async function pics(root) { if (!root) return; if (VF.on()) VF.thumbs(root); for (const im of root.querySelectorAll('img[data-b]:not([src])')) try { im.src = await burl(im.dataset.b); } catch (e) {} for (const a of root.querySelectorAll('a[data-bf]:not([href])')) try { a.href = await burl(a.dataset.bf); } catch (e) {} }
  function paint(keepY) {
    const el = $('dv'), s = top(); if (!s) { el.hidden = true; if (typeof drawWork === 'function') drawWork(); landed(); return; }
    const D = D0(), [t, body, foot] = screen(s, D), b = $('dvb'), y = b.scrollTop; $('dvfoot').innerHTML = foot || ''; const to = s.k === 'item' && D.items.some(i => i.id === s.id) ? s.id : s.k === 'crew' ? (s.ta ? 'crew:' + s.ta : 'crew') : s.k === 'head' || s.k === 'equip' ? s.k : ''; $('dvtitle').textContent = t; $('dvtools').innerHTML = to ? two(to, t, s.k === 'item' && s.side === 'c' && (D.items.find(i => i.id === s.id) || {}).ta ? 'field:' + s.id : '') : ''; b.innerHTML = body; el.hidden = false; b.scrollTop = keepY ? y : 0; pics(b);
  }
  // What is filled in on Diary Input is on the Diary Report at once (user, 12/24/26: "this information will automatically be generated in the diary report right?").
  // Back on the list one line says so ("Crew is on the diary report"), and View opens the report on the page of that part, lit up. LEFT = the day as it was
  // when the list was left; VIEW = the part the report opens on.
  let LEFT = null, VIEW = null;
  const partSig = D => ({...sigOf(D), crew: JSON.stringify(D.crews.map(c => c.p.filter(p => plain(p.n)).map(p => [p.n, p.tr, p.h]))), equip: JSON.stringify(D.crews.map(c => c.e.filter(e => plain(e.x)).map(e => e.x)))});
  const onList = () => typeof PART !== 'undefined' && PART === 'diary';
  const open = (k, a) => { if (!top() && onList()) { const D = dayOf(DAY); LEFT = {day: D.day, sig: partSig(D)}; } ST.push({k, day: top() ? top().day : DAY, ...(a || {})}); MSG = ''; paint(); };
  function landed() {
    const L = LEFT; LEFT = null; if (!L || !onList() || (UNDO && UNDO.snap)) return; const D = load().days[L.day]; if (!D) return; const now = partSig(D), on = [];
    for (const k of Object.keys(now)) { if (now[k] === L.sig[k]) continue; const it = k.startsWith('i:') && D.items.find(i => i.id === k.slice(2));
      if (k === 'head') on.push([k, 'Shift and weather']); else if (k === 'crew') { if (D.crews.some(c => c.p.some(p => plain(p.n)))) on.push([k, 'Crew']); } else if (k === 'equip') { if (D.crews.some(c => c.e.some(e => plain(e.x)))) on.push([k, 'Equipment']); } else if (it) on.push([k, shortOf(it, D.items)]); }
    if (!on.length && now.pics !== L.sig.pics && D.items.some(i => i.ph.some(p => p.on))) on.push(['pics', 'Photos']);
    if (!on.length) return; const names = on.map(q => q[1]);
    toast(names.length === 1 ? `${names[0]} ${['Shift and weather', 'Photos'].includes(names[0]) ? 'are' : 'is'} on the diary report` : names.length === 2 ? `${names[0]} and ${names[1]} are on the diary report` : `${names.length} parts are on the diary report`, D, null, null, null,
      () => { const F = FL[L.day] || (FL[L.day] = {}); for (const [k] of on) F[k] = Date.now() + 4000; VIEW = {day: L.day, k: on[0][0]}; PART = 'report'; drawWork(); });
  }

  const back = () => { ST.pop(); MSG = ''; paint(); };
  // The Add sheet: what is being added (work, crew, equipment, an extra work ticket), then how (a photo, a document, typed, or as in the last diary)
  let PLUS = null; const KINDS = [['work', 'Work'], ['crew', 'Crew'], ['equip', 'Equipment'], ['ticket', 'Extra work']];
  function drawPlus() {
    const e = $('dvplus'); e.hidden = !PLUS && !SH; if (SH) return drawSheet(e); if (!PLUS) return; const prev = prevDay(PLUS.day);
    e.innerHTML = `<div class="pn" role="dialog" aria-modal="true" aria-label="Add to the diary"><div class="hd"><span>Add to the diary</span><button type="button" data-a="plusx" aria-label="Close">×</button></div><div class="dvsg" role="group" aria-label="What to add">${KINDS.map(([k, t]) => `<button type="button" data-a="pluskind" data-v="${k}" aria-pressed="${PLUS.kind === k}">${t}</button>`).join('')}</div>` +
      [['shot', PLUS.kind === 'ticket' ? 'Photo of the ticket' : 'Take a photo'], ['imp', PLUS.kind === 'ticket' ? 'Import the ticket' : 'Import a document'], ['type', 'Type it in'], ...(PLUS.kind !== 'ticket' && prev ? [['same', 'Same as last diary']] : [])].map(([k, t]) => `<button type="button" class="dvpk" data-a="plusgo" data-v="${k}">${svg(k)}${t}</button>`).join('') + '</div>';
  }
  // Export (user, 12/24/26: "A user should always have an option to export diary into a pdf, or word document file. Also exporting it to onedrive or a cloud
  // source would help too"): one sheet over Diary Report. Both files are made when it opens (prep), so a tap on a row hands them to the phone at once:
  // the share sheet where the device has one (Files, OneDrive, Mail, Word), a download elsewhere. Nothing is sent by the app itself: no service call.
  const when = t => { const d = new Date(t), now = new Date(); return (d.toDateString() === now.toDateString() ? '' : `${d.getMonth() + 1}/${d.getDate()} `) + clock(t); };
  function expLine(D) {      // the one line at the foot of the Export sheet: what is being made, what went wrong, or the last export ("Changed since export")
    if (BUSY) return esc(BUSY); if (MSG && MSGD === D.day) return esc(MSG); const x = D.exp, miss = ready(D) && OUT.miss ? `${plural(OUT.miss, 'photo')} left out` : '';
    if (x && (D.t || 0) <= x.at) return `<span style="color:var(--ok);font-weight:600">✓ ${esc(x.f)} exported · ${esc(when(x.at))}</span>` + (miss ? `<span class="dvflag"> · ${miss}</span>` : '');
    return miss ? `<span class="dvflag">${miss}: not on this phone, or no signal</span>` : x ? `<span class="dvflag">Changed since export · ${esc(when(x.at))}</span>` : '';
  }
  function drawSheet(e) {
    const D = dayOf(SH.day), p = dParts(D.day), yy = String(p.y).slice(2), x = '<button type="button" data-a="shx" aria-label="Close">×</button>';
    const row = (a, k, t, sub) => `<button type="button" class="dvpk" data-a="${a}">${svg(k)}<span class="m">${t}${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="dvgo" aria-hidden="true">›</span></button>`;
    if (SH.k === 'menu') {      // the form in use, what to copy from, the instructions
      const cur = tplId(D), prev = prevDay(D.day), from = SH.from || 'none', rd = on => `<span class="dvrd${on ? ' on' : ''}" aria-hidden="true"></span>`, pickRow = (a, v, on, t, sub, end) => `<button type="button" class="dvr" role="radio" aria-checked="${!!on}" data-a="${a}" data-v="${esc(v)}">${rd(on)}<span class="m">${on ? `<b>${esc(t)}</b>` : esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${end || ''}</button>`;
      e.innerHTML = `<div class="pn" role="dialog" aria-modal="true" aria-label="Template"><div class="hd"><span>Template</span>${x}</div>
        <span class="dvlb">Form</span><div class="dvl" role="radiogroup" aria-label="Form">${tplList().map(t => t.id ? `<div class="dvrw">${pickRow('tplpick', t.id, t.id === cur, t.name, t.sub)}<button type="button" class="dvq" data-a="tplx" data-v="${esc(t.id)}" aria-label="Remove ${esc(t.name)}" style="color:var(--muted);font-size:22px">×</button></div>` : pickRow('tplpick', '', !cur, t.name, t.sub)).join('')}<button type="button" class="dvr" data-a="tpladd"><span class="go">+ Add a template (Word file)</span></button></div>
        <span class="dvlb">Copy from${D.from ? ` · copied from ${esc(D.from.day || D.from.file)}` : ''}</span><div class="dvl" role="radiogroup" aria-label="Copy from">${pickRow('frompick', 'none', from === 'none', 'Nothing (blank form)')}${prev ? pickRow('frompick', 'last', from === 'last', 'Last diary', '', `<small style="flex:none">${esc(prev)}</small>`) : ''}<button type="button" class="dvr" data-a="same">${rd(false)}<span class="m">Choose a date</span><span class="dvgo" aria-hidden="true">›</span></button></div>
        ${row('rules', 'rule', 'Instructions')}${btn('tpluse', 'Use this template', '', ' style="justify-content:center"')}<p class="dvs" id="dvmsg" role="status" aria-live="polite" style="margin:0;min-height:1.3em">${esc(BUSY || (MSGD === D.day ? MSG : ''))}</p></div>`; return; }
    e.innerHTML =
      `<div class="pn" role="dialog" aria-modal="true" aria-label="Export the diary"><div class="hd"><span>Export diary ${esc(D.day)}</span>${x}</div>` + row('xpdf', 'pdf', 'PDF') + row('xword', 'doc', 'Word document') +
      row('xod', 'cloud', 'Save to OneDrive', `Daily Diaries / ${String(p.m).padStart(2, '0')}-${yy} / ${p.m}-${p.d}-${yy}`) + row('xshare', 'share', 'Share') + row('copy', 'same', 'Copy the text') +
      `<p class="dvs" id="dvmsg" role="status" aria-live="polite" style="margin:0;min-height:1.4em">${expLine(D)}</p><textarea id="dvcopy" class="sr" readonly aria-hidden="true" tabindex="-1"></textarea></div>`;
  }
  // "5 names added to Crew · Undo": after every photo or import, for 6 seconds. Undo puts the day back as it was before it (snap) and takes the photos off their stage again (recs).
  let UNDO = null; const snapOf = D => JSON.stringify(strip(D));
  const blobsOf = d => [...(d.att || []).map(q => q.id), ...d.items.flatMap(i => [...i.tk, ...i.ph.filter(p => p.b).map(p => p.id)]), ...d.crews.flatMap(c => c.e.map(e => e.ph).filter(Boolean))];
  function toast(msg, D, snap, recs, gone, go) {      // go: a View button in place of Undo (what was filled in is on the diary report)      // gone: files of what was removed, deleted only once Undo has passed
    let e = $('dvtoast'); if (UNDO) { clearTimeout(UNDO.t); for (const id of UNDO.gone || []) bdel(id).catch(() => {}); } UNDO = null; if (!msg) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('div'); e.id = 'dvtoast'; e.setAttribute('role', 'status'); document.body.appendChild(e); e.addEventListener('click', ev => { if (!ev.target.closest('button')) return; const u = UNDO; if (u && u.go) { toast(''); u.go(); } else undo(); }); }
    e.style.bottom = top() ? 'calc(74px + env(safe-area-inset-bottom))' : 'calc(142px + var(--tabpad))'; e.innerHTML = `<span>${esc(msg)}</span>` + (snap ? '<button type="button">Undo</button>' : go ? '<button type="button">View</button>' : '');
    UNDO = {day: D.day, snap, recs: recs || [], gone: gone || [], go, t: setTimeout(() => toast(''), 6000)};
  }
  const removed = (D, snap, what) => { const now = new Set(blobsOf(D)); put(D); paint(true); toast(`${what} removed`, D, snap, [], blobsOf(JSON.parse(snap)).filter(id => !now.has(id))); };      // after a removal: the screen again, and Undo for 6 seconds
  function undo() {
    const u = UNDO; if (u) u.gone = []; toast(''); if (!u || !u.snap) return; const before = JSON.parse(u.snap), was = new Set(blobsOf(before));
    for (const id of blobsOf(load().days[u.day] || before)) if (!was.has(id)) bdel(id).catch(() => {});
    for (const r of u.recs) try { VF.dropPhoto(r); } catch (e) {}
    put(before); ST = ST.filter(s => s.k !== 'found' && (!s.id || before.items.some(i => i.id === s.id)) && (!s.ta || before.items.some(i => i.id === s.ta))); paint(true);
  }
  const section = () => { const e = document.getElementById('dsec'), tb = $('tabbar'); if (tb && tb.offsetHeight) document.documentElement.style.setProperty('--dvtab', tb.offsetHeight + 'px'); if (e) pics(e); if (UNDO && UNDO.go && !onList()) toast('');      // the line that offers View goes once the report itself is showing
    const g = document.getElementById('dvpgs'), v = VIEW; VIEW = null; if (!g || !g.firstElementChild) { RV.on = 0; RV.z = 1; return; }
    if (v && v.day === $('dvrr').dataset.day) { const item = v.k.startsWith('i:'), sel = item ? `.z[data-a="word"][data-id="${v.k.slice(2)}"]` : `.z[data-a="${v.k}"]`, pgs = [...g.children]; let k = pgs.findIndex((p, n) => (!item || n > 0) && p.querySelector(sel)); if (k < 0) k = pgs.findIndex(p => p.querySelector(sel));
      if (k >= 0) return READER.to(pgs[k].querySelector(sel)); }      // View: the report opens zoomed on that part, so it reads without a pinch
    READER.back(); };      // a part was filled in from the zoomed page: back on the same spot
  const READER = {to() {}, back() {}, exit() {}, fit() {}};      // filled in by init(), where the page is

  // ---- photos: upright 3:4, 900 x 1200; a tall photo is trimmed at the bottom only, so the station at its top left stays; a wide one goes in whole [P-1, P-6]
  async function fit34(blob) {
    const im = await new Promise((res, rej) => { const i = new Image(), u = URL.createObjectURL(blob); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('A photo could not be read.')); }; i.src = u; });
    const W = 900, H = 1200, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    const w = im.naturalWidth, h = im.naturalHeight; if (h / w >= H / W) x.drawImage(im, 0, 0, w, w * H / W, 0, 0, W, H); else { const hh = W * h / w; x.drawImage(im, 0, 0, w, h, 0, (H - hh) / 2, W, hh); }
    const out = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.85)); return new Uint8Array(await out.arrayBuffer());
  }
  async function photoBytes(id) { const tmp = document.createElement('div'); tmp.innerHTML = `<img data-ph="${esc(id)}">`; await VF.thumbs(tmp); const im = tmp.firstChild; if (!im.src) throw new Error('A photo needs signal to load. Try again with signal.'); return fit34(await (await fetch(im.src)).blob()); }
  // Templates (user, 12/24/26): the project's blank form comes with the app's data (ddr). Another blank of the same form can be added from a Word file; it is kept on
  // this phone only (the list in the settings, the marked file and its job stamp and logo under 'tpl:<id>'). A day keeps the template it was made with (D.tpl).
  let FORM; const formOf = () => { if (FORM === undefined) { const f = DDR && DDR.form; FORM = f ? {stamp: f.stamp || [], logo: f.logo ? {w: f.logo.w, h: f.logo.h, data: unb64(f.logo.rgb), png: f.logo.png || ''} : null} : null; } return FORM; };
  const builtin = () => ({id: '', name: (DDR && DDR.name) || 'Inspector Daily Report', sub: 'Your blank Word form', tpl: DDR && DDR.tpl, form: formOf()});
  const tplList = () => [builtin(), ...(load().set.tpls || [])];
  const tplId = D => { const S = load().set, id = D.tpl != null ? D.tpl : S.tpl || ''; return id && (S.tpls || []).some(t => t.id === id) ? id : ''; };
  const tplOf = D => TPL[tplId(D)] || builtin();      // an added form that is not read from the phone yet shows as the project's form until tplLoad has it
  let TLOAD = null; const tplLoad = () => TLOAD || (TLOAD = (async () => { let n = 0; for (const t of load().set.tpls || []) if (!TPL[t.id]) try { const o = await bget('tpl:' + t.id); if (o) { TPL[t.id] = {...o, id: t.id, name: t.name, sub: t.sub}; n++; } } catch (e) {} TLOAD = null; return n; })());
  // A blank added from a Word file gets the same marks app/ddr_template.py puts in the project's blank, made on the phone. Only this form can be filled, so a
  // file that lacks one of its six parts is refused and nothing is kept. P0 = the paragraphs and the picture frame the project's blank is written with.
  const WNS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', b64u = u => { let t = ''; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(t); };
  async function tplMark(u8, P0) {
    const no = () => new Error('This Word file is not the Inspector Daily Report form, so the app cannot fill it.'), need = ok => { if (!ok) throw no(); };
    let src; try { src = unzip(u8); } catch (e) { throw no(); } const de = src.find(x => x.name === 'word/document.xml'); need(de);
    const raw = dec(await inflate(de)), doc = new DOMParser().parseFromString(raw, 'application/xml'); need(!doc.getElementsByTagName('parsererror').length);
    const body = doc.getElementsByTagNameNS(WNS, 'body')[0]; need(body);
    const kids = (n, name) => [...n.childNodes].filter(c => c.nodeName === name), text = n => [...n.getElementsByTagName('w:t')].map(t => t.textContent).join(''), ser = n => new XMLSerializer().serializeToString(n), el = name => doc.createElementNS(WNS, name);
    const rpr = p => { let q = null; for (const r of p.getElementsByTagName('w:r')) if (kids(r, 'w:rPr').length && r.getElementsByTagName('w:t').length) { q = kids(r, 'w:rPr')[0]; break; } if (!q) { const pp = kids(p, 'w:pPr'); q = pp.length && kids(pp[0], 'w:rPr').length ? kids(pp[0], 'w:rPr')[0] : null; } if (!q) return null; const c = q.cloneNode(true); for (const h of [...kids(c, 'w:highlight'), ...kids(c, 'w:noProof')]) c.removeChild(h); return c; };
    const run = (rp, t, keep) => { const r = el('w:r'); if (rp) r.appendChild(rp); const q = el('w:t'); if (keep) q.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve'); q.textContent = t; r.appendChild(q); return r; };
    const mark = (tc, t) => { let ps = kids(tc, 'w:p'); const sdt = kids(tc, 'w:sdt'); if (!ps.length && sdt.length) ps = [...sdt[0].getElementsByTagName('w:p')]; const p = ps[0]; need(p); const rp = rpr(p); for (const q of kids(tc, 'w:p').slice(1)) tc.removeChild(q); for (const c of [...p.childNodes]) if (c.nodeName !== 'w:pPr') p.removeChild(c); p.appendChild(run(rp, t, 1)); };
    const tbl = {}; for (const t of kids(body, 'w:tbl')) { const tt = text(t); for (const [k, w] of [['head', 'Report No.'], ['labor', 'Equipment and/or Labor'], ['desc', 'DESCRIPTION OF WORK'], ['sign', 'Signature'], ['hours', 'Inspector Hours'], ['pics', 'DAILY SITE PICTURES']]) if (tt.includes(w) && !(k in tbl)) tbl[k] = t; }
    need(Object.keys(tbl).length === 6); const rows = k => kids(tbl[k], 'w:tr'), cells = r => kids(r, 'w:tc');
    const H = rows('head'); need(H.length === 7 && cells(H[5]).length === 8 && cells(H[6]).length === 4);      // report number, date, the X under the weekday, shift hours
    mark(cells(H[0])[1], '          {{NO}}'); const dc = cells(H[2])[1]; mark(dc, '{{DATE}}'); const dt = dc.getElementsByTagName('w:date'); need(dt.length); dt[0].setAttributeNS(WNS, 'w:fullDate', '{{DATEISO}}T00:00:00Z');
    cells(H[5]).slice(1).forEach((c, i) => mark(c, `{{X${i + 1}}}`)); mark(cells(H[6])[1], '{{START}}'); mark(cells(H[6])[3], '{{STOP}}');
    const L = rows('labor'), N = (DDR && DDR.rows) || 32; need(L.length === 3 + N && cells(L[1]).length === 9 && L.slice(3).every(r => cells(r).length === 11));      // seven item columns, the weather, then the rows
    cells(L[1]).slice(1, 8).forEach((c, i) => mark(c, `{{H${i + 1}}}`)); mark(cells(L[1])[8], '{{WEATHER}}');
    L.slice(3).forEach((r, k) => { const c = cells(r), n = k + 1; mark(c[0], `{{T${n}}}`); mark(c[1], `{{M${n}}}`); mark(c[2], `{{N${n}}}`); mark(c[10], `{{E${n}}}`); for (let j = 0; j < 7; j++) mark(c[3 + j], `{{A${n}_${j + 1}}}`); });
    const Dr = rows('desc'); need(Dr.length === 2); mark(cells(Dr[1])[0], '[[DESC]]');
    const sc = cells(rows('sign')[0]); need(sc.length === 3); const sp = kids(sc[0], 'w:p'); need(sp.length >= 2); sp[1].appendChild(run(rpr(sp[1]), '{{INSPECTOR}}', 0));      // name, date (a text box on the form), inspector hours
    const boxes = [...sc[2].getElementsByTagName('w:txbxContent')]; need(boxes.length); for (const bx of boxes) { for (const p of kids(bx, 'w:p')) bx.removeChild(p); const p = el('w:p'); p.appendChild(run(null, '{{SIGNED}}', 0)); bx.appendChild(p); }
    const hc = cells(rows('hours')[0]); need(hc.length === 7); mark(hc[2], '{{REG}}'); mark(hc[4], '{{OT}}'); mark(hc[6], '{{DT}}');
    const Pr = rows('pics'); need(Pr.length === 7 && cells(Pr[1]).length === 2);      // pictures: a picture row, a caption row and the last caption row become the rows the app repeats
    cells(Pr[1]).forEach((c, i) => mark(c, `[[PIC${i + 1}]]`)); cells(Pr[2]).forEach((c, i) => mark(c, `{{CAP${i + 1}}}`)); cells(Pr[6]).forEach((c, i) => mark(c, `{{CAP${i + 1}}}`));
    const clean = t => t.replace(/ w:rsid\w*="[^"]*"/g, '').replace(/ w14:(?:paraId|textId)="[^"]*"/g, ''), unrun = (t, i) => t.replace(new RegExp(`<w:r>(?:(?!<w:r>)[\\s\\S])*?\\[\\[PIC${i}\\]\\]</w:t></w:r>`), `[[PIC${i}]]`);
    const proto = {...P0, photo: unrun(unrun(clean(ser(Pr[1])), 1), 2), cap: clean(ser(Pr[2])), last: clean(ser(Pr[6]))}; need(proto.photo.includes('[[PIC1]]') && proto.photo.includes('[[PIC2]]') && !/\[\[PIC\d\]\]<\/w:t>/.test(proto.photo));
    for (const r of Pr.slice(2)) tbl.pics.removeChild(r); mark(cells(Pr[1])[0], '[[PHOTOS]]');
    let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + ser(doc.documentElement), k = 0;
    x = x.replace(/<w:p\b(?:(?!<w:p\b)[\s\S])*?\[\[DESC\]\]<\/w:t><\/w:r><\/w:p>/, () => { k++; return '[[DESC]]'; }); need(k === 1); k = 0;
    x = x.replace(/<w:tr\b(?:(?!<w:tr\b)[\s\S])*?\[\[PHOTOS\]\][\s\S]*?<\/w:tr>/, () => { k++; return '[[PHOTOS]]'; }); need(k === 1);
    const out = []; for (const e of src) out.push(e.name === 'word/document.xml' ? await entry(e.name, enc(x)) : e); out.push(await entry('vc/proto.json', enc(JSON.stringify(proto))));
    // what the drawn form shows of it: the job stamp's lines and the logo, read from the file itself
    const un = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
    const ps = (raw.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || []).map(p => un((p.match(/<w:t[^>]*>[^<]*<\/w:t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join('')).trim()).filter(Boolean), stamp = [], at = ps.indexOf('Job Stamp:');
    if (at >= 0) for (const t of ps.slice(at + 1)) { if (t === 'Job Stamp:' || t === 'Report No.:' || stamp.length === 8) break; stamp.push(t); }
    let logo = null; const pe = src.filter(e => /^word\/media\/[^/]+\.png$/.test(e.name)).sort((a, b) => a.name < b.name ? -1 : 1)[0];
    if (pe) try { const png = await inflate(pe), bm = await createImageBitmap(new Blob([png], {type: 'image/png'})), cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bm, 0, 0);
      const px = g.getImageData(0, 0, cv.width, cv.height).data, rgb = new Uint8Array(cv.width * cv.height * 3); for (let i = 0, j = 0; i < px.length; i += 4) { rgb[j++] = px[i]; rgb[j++] = px[i + 1]; rgb[j++] = px[i + 2]; }
      logo = {w: cv.width, h: cv.height, data: await pipe(rgb, new CompressionStream('deflate')), png: b64u(png)}; } catch (e) {}
    return {tpl: zip(out), form: {stamp, logo}};
  }
  async function tplAdd(f) {      // the picked Word file becomes a form on this phone
    if (!DDR || !DDR.tpl) throw new Error('The diary form is not on this phone yet. Open the app once with signal.');
    const base = unzip(unb64(DDR.tpl)).find(x => x.name === 'vc/proto.json'), o = await tplMark(new Uint8Array(await f.arrayBuffer()), JSON.parse(dec(await inflate(base))));
    const S = load().set, id = uid(), t = {id, name: f.name.replace(/\.docx$/i, '').slice(0, 60) || 'Word form', sub: o.form.stamp[0] || 'Added from a Word file'}; await bput('tpl:' + id, o); TPL[id] = {...o, ...t}; (S.tpls || (S.tpls = [])).push(t); keep(); return id;
  }
  const ready = D => !!OUT && !BUSY && OUT.day === D.day && OUT.t === (D.t || 0);
  const taName = (D, i, k, ext) => { const p = dParts(D.day); return `TA - ${i.cco ? 'CO ' + i.cco + ' - ' : ''}${plain(i.title).replace(/^CCO \d+ – /, '').replace(/\s*\(TA\)$/, '').replace(/[\\/:*?"<>|]/g, '')} - ${p.m}-${p.d}-${String(p.y).slice(2)}${k ? ' ' + (k + 1) : ''}${ext}`; };
  async function tickets(D) {      // the extra work tickets (photos and imported files) that go along with Share
    const tk = [];
    for (const i of D.items.filter(i => i.ta)) for (const [k, id] of i.tk.entries()) try { tk.push(new File([await bget(id)], taName(D, i, k, '.jpg'), {type: 'image/jpeg'})); } catch (e) {}
    for (const [k, q] of (D.att || []).filter(q => !q.pv && !q.img && D.items.some(i => i.ta && i.id === q.to)).entries()) try { const b = await bget(q.id); tk.push(new File([b], taName(D, D.items.find(i => i.id === q.to), k, (q.n.match(/\.\w+$/) || [''])[0]), {type: b.type || 'application/octet-stream'})); } catch (e) {}
    return tk;
  }
  async function prep1(D) {      // the Word file and the PDF from the same sheet (sheetOf): the form's cells and the drawn form say the same
    const t = D.t || 0, say = m => { BUSY = m; const e = $('dvmsg'); if (e) e.textContent = m; }; MSG = ''; MSGD = D.day; say('Getting the files ready');
    try {
      await tplLoad(); const T = tplOf(D); if (!T.tpl) throw new Error('The diary form is not on this phone yet. Open the app once with signal.');
      const list = []; for (const i of colsOf(D)) for (const p of i.ph.filter(p => p.on)) list.push({id: p.id, b: p.b, cap: plain(p.cap)});
      const photos = []; let miss = 0;      // a photo that cannot be read (not on this phone any more, or no signal for one kept in the record) is left out and said so: Export always works
      for (const [k, p] of list.entries()) { say(`Getting the files ready · photo ${k + 1} of ${list.length}`); try { const b = p.b ? await bget(p.id) : null; if (p.b && !b) throw new Error('gone'); photos.push({jpeg: p.b ? await fit34(b) : await photoBytes(p.id), cap: p.cap}); } catch (e) { miss++; } }
      const W = sheetOf(D, photos, load().set), name = fileName(D.day);
      OUT = {day: D.day, t, miss, docx: new File([await docx(T.tpl, W)], name, {type: MIME}), pdf: new File([pdf(W, T.form)], name.replace(/\.docx$/, '.pdf'), {type: 'application/pdf'}), tk: await tickets(D)};
    } catch (e) { MSG = e.message || 'The files could not be made.'; }
    BUSY = ''; if (SH && SH.k === 'export') drawPlus();
  }
  const prep = D => ready(D) ? Promise.resolve() : PREP || (PREP = prep1(D).finally(() => { PREP = null; }));
  const saveFile = f => { const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.style.display = 'none'; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 60000); };
  function exported(D, what) {      // the calendar's square fills, and the sheet says what went out and when; a later change says "Changed since export"
    D.made = Date.now(); if (!D.t) { D.t = D.made; if (OUT && OUT.day === D.day) OUT.t = D.t; } D.exp = {at: D.made, f: what}; load().days[D.day] = D; keep(); MSG = ''; drawPlus(); if (!top() && typeof drawWork === 'function') drawWork();
  }
  const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  function pickFile(accept, capture, many) { return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (capture) i.capture = 'environment'; if (many) i.multiple = true; i.style.display = 'none'; document.body.appendChild(i); i.onchange = () => { res([...i.files]); i.remove(); }; i.addEventListener('cancel', () => { res([]); i.remove(); }); i.click(); }); }
  async function snap() { const [f] = await pickFile('image/*', true); if (!f) return null; const url = typeof shrink === 'function' ? await shrink(f, 2000) : URL.createObjectURL(f), id = 'dv-' + uid() + Date.now().toString(36); await bput(id, await (await fetch(url)).blob()); return {id, at: f.lastModified && Date.now() - f.lastModified < 6e5 ? f.lastModified : Date.now()}; }
  const crewFor = (D, id) => D.crews.find(c => c.id === id), mainCrew = D => D.crews.find(c => !c.ta) || (D.crews.push({id: uid(), name: '', ta: '', p: [], e: []}), D.crews[D.crews.length - 1]);
  function big(src, label, fn) {      // a photo large; with a label, one button under it (equipment read off a field photo takes the photo's time)
    const d = document.createElement('div'); d.className = 'dvbig'; d.innerHTML = `<img alt="Photo" src="${src}">` + (label ? `<button type="button" class="btn">${esc(label)}</button>` : ''); d.onclick = e => { d.remove(); if (fn && e.target.tagName === 'BUTTON') fn(); }; document.body.appendChild(d); }

  // ---- a photo or a document for one part of the diary. to = head, crew, crew:<ticket>, equip, ticket, work (new work), field:<item>, or a work item's id
  const GROUPS = {head: 'Report', ticket: 'Extra work ticket', crew: 'Crew', equip: 'Equipment', lines: 'Text'};
  const itemOf = (D, to) => D.items.find(i => i.id === String(to).replace(/^(crew|field):/, '')) || null;
  const mainOf = (D, to) => /^crew/.test(to) ? 'crew' : ['head', 'equip', 'work', 'ticket'].includes(to) ? to : (itemOf(D, to) || {}).ta ? 'ticket' : 'text';
  function choices(D, to, F) {      // what was found as rows to tick: the part it was brought in for is ticked, the rest is offered
    const m = mainOf(D, to), it = itemOf(D, to), out = [], has = new Set(D.crews.flatMap(c => c.p.map(p => plain(p.n).toLowerCase()))), hasE = new Set(D.crews.flatMap(c => c.e.map(e => plain(e.x).toLowerCase()))), push = (g, t, v, on) => out.push({g, t, v, on: on ? 1 : 0});
    if (m === 'head') { for (const [k, n] of [['start', 'Shift start'], ['stop', 'Shift stop'], ['weather', 'Weather'], ['contractor', 'Contractor(s)']]) if (F.head[k] && F.head[k] !== D[k] && F.head[k] !== PRIME) push('head', `${n}: ${F.head[k]}`, {k, v: F.head[k]}, 1); }
    if (m === 'ticket') { if (F.ticket.cco && !(it && it.cco)) push('ticket', `CCO no. ${F.ticket.cco}`, {k: 'cco', v: F.ticket.cco}, 1); if (F.ticket.why && !(it && it.why)) push('ticket', F.ticket.why, {k: 'why', v: F.ticket.why}, 1); }
    if (m !== 'work' && m !== 'text' && m !== 'head') {
      for (const c of F.crew) if (m === 'ticket' || /^crew:/.test(to) || !has.has(c.n.toLowerCase())) push('crew', [c.n, c.tr, (m === 'ticket' || /^crew:/.test(to)) && c.h ? c.h + ' h' : ''].filter(Boolean).join(' · '), c, m !== 'equip' && (c.tr || F.crew.length < 25));
      for (const e of F.equip) if (m === 'ticket' || !hasE.has(e.toLowerCase())) push('equip', e, e, m !== 'crew'); }
    if (m === 'text' || m === 'work') for (const t of F.lines) push('lines', t, t, 0);
    if ((m === 'crew' && !out.some(o => o.g === 'crew')) || (m === 'equip' && !out.some(o => o.g === 'equip'))) for (const t of F.lines) if (t.length <= 60) push('lines', t, t, 0);
    return out;
  }
  function foundHTML(s, D) {
    const gs = Object.keys(GROUPS).filter(g => s.l.some(o => o.g === g)), n = s.l.filter(o => o.on).length, off = s.dates && s.dates.length && !s.dates.includes(D.day);
    return (s.name ? `<span class="dvs">${esc(s.name)}</span>` : '') + (off ? `<span class="dvflag">Dated ${esc(s.dates[0])}, this diary is ${esc(D.day)}</span>` : '') + gs.map(g => `<div class="dvh">${s.to === 'work' && g === 'lines' ? 'Work items' : GROUPS[g]}</div><div class="dvl">${s.l.map((o, k) => o.g === g ? `<label class="dvx"><input type="checkbox" data-a="fpick" data-v="${k}"${o.on ? ' checked' : ''}><span>${esc(o.t)}</span></label>` : '').join('')}</div>`).join('') +
      btn('fadd', n ? `Add ${n}` : 'Add', '', ` id="dvfadd" style="justify-content:center;position:sticky;bottom:0"${n ? '' : ' disabled'}`);
  }
  function take(D, to, l) {      // the ticked rows into the diary
    const m = mainOf(D, to), it = itemOf(D, to), ta = it && it.ta ? it.id : '', P = l.filter(o => o.g === 'crew').map(o => o.v), E = l.filter(o => o.g === 'equip').map(o => o.v), T = l.filter(o => o.g === 'lines').map(o => o.v);
    if (m === 'crew') P.push(...T.map(n => ({n, tr: ''}))); if (m === 'equip') E.push(...T);
    for (const o of l) if (o.g === 'head') D[o.v.k] = o.v.v; else if (o.g === 'ticket' && it) { it[o.v.k] = o.v.v; if (o.v.k === 'cco') ccoTitle(it); }
    if (P.length || E.length) { let c = ta ? D.crews.find(c => c.ta === ta) : P.length ? D.crews.find(c => !c.ta && !c.p.some(p => plain(p.n))) : mainCrew(D);
      if (!c) { c = {id: uid(), name: '', ta, p: [], e: []}; if (ta) D.crews.unshift(c); else D.crews.push(c); } c.p = c.p.filter(p => plain(p.n));
      for (const p of P) if (!c.p.some(q => plain(q.n).toLowerCase() === plain(p.n).toLowerCase())) c.p.push({id: uid(), n: plain(p.n), tr: p.tr || '', h: ta && p.h ? {[ta]: p.h} : {}}); for (const x of E) if (!c.e.some(q => plain(q.x).toLowerCase() === plain(x).toLowerCase())) c.e.push({id: uid(), x: plain(x), at: 0}); }
    if (m === 'work') for (const t of T) D.items.push(blank(t.slice(0, 120)));
    if (m === 'text' && it && T.length) { it.text = [plain(it.text), ...T.map(sent)].filter(Boolean).join(' '); it.own.text = 1; }
    if (it) redraft(D, it);
  }
  const blank = (t, more) => ({id: uid(), src: '', title: t, hdr: t ? headOf(t) : '', own: {title: 1, ...(t ? {hdr: 1} : {})}, ta: 0, cco: '', signed: 1, why: '', tk: [], rng: 'own', sta: '', did: '', text: '', use: {}, refs: '', ph: [], ...(more || {})});
  const ccoTitle = it => { if (it.ta && String(it.cco).trim() && !/^CCO \S/.test(it.title.replace(/^CCO \d* – /, ''))) { it.title = `CCO ${String(it.cco).trim()} – ${it.title.replace(/^CCO \d* – /, '')}`; if (!it.own.hdr) it.hdr = headOf(taTitle(it)); } };
  const attach = async (D, to, blob, n, img) => { const id = 'dv-' + uid() + Date.now().toString(36); await bput(id, blob); (D.att = D.att || []).push({id, to, n: n || '', img: img ? 1 : 0, at: Date.now()}); return id; };
  // A field photo of a work item: taken with the live station over the picture. For today's Item Stage it goes onto that stage, like "Add photo" there; otherwise it stays in this diary on the phone.
  async function fieldPhoto(D, it, file, head, g, now) {
    let p; try { p = await prepShot(file, now ? {at: now, g: Promise.resolve(g || camRead())} : null, head, null, async () => null); } catch (e) { throw new Error('A photo could not be read.'); }
    const s = it.src ? srcOf(it) : null, own = p.day === D.day; if (!now && !own && !confirm(`This photo was taken on ${p.day}. Add it to the diary of ${D.day}?`)) return;
    if (s && s.it && p.ll && GPS && offItem(s.it, GPS.station(p.ll[0], p.ll[1])) && !confirm(`This photo was taken outside the limits of ${s.it.title}. Add it anyway?`)) return;
    if (s && own && VF.on() && VF.ready()) { const rec = await VF.savePhoto(p.url, s.key, s.s, null, p.where, p.taken, p.at, p.head || undefined); if (rec) return rec; }
    const id = 'dv-' + uid() + Date.now().toString(36); await bput(id, await (await fetch(p.url)).blob()); it.ph.push({id, b: 1, at: p.at, on: 1, cap: it.sname ? capOf(it.sname, it.name) : '', own: 0, where: p.where || ''}); it.ph.sort((a, b) => a.at - b.at); return true;
  }
  const live = () => new Promise(res => { let got = false; const ok = typeof camFor === 'function' && camFor((b, head, g) => { got = true; res({b, head, g}); }); if (!ok) return res(null);
    const t = setInterval(() => { if ($('camv').hidden) { clearInterval(t); setTimeout(() => { if (!got) res({}); }, 400); } }, 300); });      // closed without a photo
  // Reading a photo or a scan is the service's part (/read, services/stage_match). Until it is there the picture is kept beside the fields and the inspector types from it.
  let RD = null; const svc = () => MATCH_URL.replace(/\/+$/, '') + '/read';
  async function reader() { if (RD !== null) return RD; if (!VF.on() || navigator.onLine === false) return false; try { const r = await fetch(svc(), {headers: {'X-VC-Code': APPCODE}}), j = await r.json(); RD = !!(r.ok && j.read); } catch (e) { return false; } return RD; }
  const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  async function readPics(D, to, blobs) { if (!blobs.length || !await reader()) return null; wait('Reading the photo'); try { const r = await fetch(svc(), {method: 'POST', headers: {'Content-Type': 'application/json', 'X-VC-Code': APPCODE}, body: JSON.stringify({part: mainOf(D, to), day: D.day, images: await Promise.all(blobs.slice(0, 4).map(b64))})}), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The photo could not be read.'); return mergeFound([j.found || {}]); } finally { wait(''); } }
  function wait(t) { let e = $('dvwait'); if (!t) { if (e) e.remove(); return; } if (!e) { e = document.createElement('div'); e.id = 'dvwait'; e.setAttribute('role', 'status'); e.style.cssText = 'position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:40;background:var(--navy);color:#fff;border-radius:999px;padding:11px 18px;font-size:15px'; document.body.appendChild(e); } e.textContent = t; }
  async function pages(blob) {      // a PDF: its text, or the pages as pictures when it is a scan
    let P; try { P = await VF.pdfjs(); } catch (e) { throw new Error('PDF files open in the installed app only.'); } const doc = await P.getDocument({data: await blob.arrayBuffer(), isEvalSupported: false}).promise, rows = [], pics = [];
    for (let n = 1; n <= Math.min(doc.numPages, 12); n++) rows.push(...rowsPdf((await (await doc.getPage(n)).getTextContent()).items), []);
    if (rows.reduce((k, r) => k + r.length, 0) < 4) for (let n = 1; n <= Math.min(doc.numPages, 4); n++) { const pg = await doc.getPage(n), v0 = pg.getViewport({scale: 1}), v = pg.getViewport({scale: 1800 / Math.max(v0.width, v0.height)}), c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height); await pg.render({canvasContext: c.getContext('2d'), canvas: c, viewport: v}).promise; pics.push(await new Promise(r => c.toBlob(r, 'image/jpeg', .85))); }
    return {rows, pics};
  }
  const isPic = f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name), ACC = '.pdf,.docx,.xlsx,.xlsm,.csv,.txt,image/*,application/pdf,text/csv,text/plain,' + 'application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  async function readFile(f) {      // {F, pics}: what a document holds
    const n = f.name.toLowerCase(), u8 = async () => new Uint8Array(await f.arrayBuffer());
    if (/\.docx$/.test(n)) { const b = await u8(); try { const d = await readDocx(b); return {F: fromDiary(d), D: d, pics: []}; } catch (e) { return {F: foundIn(await rowsDocx(b)), pics: []}; } }
    if (/\.xls[xm]$/.test(n)) return {F: foundIn(await rowsXlsx(await u8())), pics: []}; if (/\.csv$/.test(n)) return {F: foundIn(rowsCsv(await f.text())), pics: []}; if (/\.txt$/.test(n)) return {F: foundIn(rowsText(await f.text())), pics: []};
    if (/\.pdf$/.test(n) || f.type === 'application/pdf') { const r = await pages(f); return {F: foundIn(r.rows), pics: r.pics}; }
    if (/\.(doc|xls)$/.test(n)) throw new Error(`Save ${f.name} as .docx or .xlsx, then import it.`); throw new Error(`${f.name} is not a file the diary can read.`);
  }
  // Where a photo or a document lands. Returns the part it now belongs to (new work and a new ticket get their item here).
  const place = (D, to) => { if (to === 'ticket') { const i = blank('', {ta: 1}); D.items.push(i); return i.id; } return to; };
  const goTo = (D, to) => { const s = top(), it = itemOf(D, to); if (/^crew:/.test(to) || ['head', 'crew', 'equip'].includes(to)) { const k = /^crew/.test(to) ? 'crew' : to; if (!(s && s.k === k)) ST.push({k, day: D.day, ...(/^crew:/.test(to) ? {ta: it.id} : {})}); } else if (it) { if (s && s.k === 'add') ST.pop(); if (!(top() && top().k === 'item' && top().id === it.id)) ST.push({k: 'item', id: it.id, day: D.day}); } };
  const partOf = (D, to) => { const m = mainOf(D, to), it = itemOf(D, to); return m === 'crew' ? 'Crew' : m === 'equip' ? 'Equipment' : m === 'head' ? 'Shift and weather' : it ? shortOf(it, D.items) : 'the diary'; };
  const show = (D, to, name, F, snap) => { goTo(D, to); let l = []; if (F) { l = choices(D, to, F); if (l.length) ST.push({k: 'found', day: D.day, to, name, l, dates: F.dates, snap}); } put(D); paint(); if (!l.length && snap) toast(`${name || 'Photo'} kept with ${partOf(D, to)}`, D, snap); };
  async function shot(D, to0) {
    const m = mainOf(D, to0), field = /^field:/.test(to0) || m === 'text' || to0 === 'work', snap = snapOf(D); let to = to0;
    if (field) { const r = await live(); if (r && !r.b) return; let f = r && r.b, now = Date.now(); if (!f) { [f] = await pickFile('image/*', true); if (!f) return; now = Date.now(); } wait('Adding the photo');
      let got; try { let it = itemOf(D, to); if (!it) D.items.push(it = blank('')); got = await fieldPhoto(D, it, f, r && r.head, r && await r.g, now); to = it.id; } finally { wait(''); } goTo(D, to); put(D); paint(top() && top().k === 'item' ? 1 : 0); if (got) toast(`Photo added to ${partOf(D, to)}`, D0(), snap, got.id ? [got] : []); return; }
    const p = await snap(); if (!p) return; to = place(D, to); const it = itemOf(D, to), blob = await bget(p.id);
    if (m === 'equip') { const id = uid(), e = {id, x: '', at: p.at, ph: p.id}; mainCrew(D).e.push(e); goTo(D, to); put(D); paint(); const F = await readPics(D, to, [blob]).catch(x => { alert(x.message); return null; }); if (F && F.equip.length) { e.x = F.equip[0]; put(D); } paint(true); toast('Photo added to Equipment', D, snap); const i = $('dvb').querySelector(`input[data-f="e.x"][data-v="${id}"]`); return i && !e.x && i.focus(); }
    if (m === 'ticket' && !/^crew:/.test(to)) it.tk.push(p.id); else (D.att = D.att || []).push({id: p.id, to: /^crew:/.test(to) ? it.id : to, n: '', img: 1, at: p.at});
    goTo(D, to); put(D); paint(); const F = await readPics(D, to, [blob]).catch(x => { alert(x.message); return null; }); if (F) return show(D, to, '', F, snap);
    if (m === 'crew' && !D.crews.some(c => /^crew:/.test(to) ? c.ta === it.id : !c.ta)) { const c = {id: uid(), name: '', ta: /^crew:/.test(to) ? it.id : '', p: [{id: uid(), n: '', tr: 'Foreman', h: {}}], e: []}; D.crews.push(c); put(D); paint(true); }      // a name to type beside the photo
    toast(`Photo kept with ${partOf(D, to)}`, D, snap);
  }
  async function imp(D, to0) {
    const field = /^field:/.test(to0), fs = await pickFile(field ? 'image/*' : ACC, false, true); if (!fs.length) return; const m = mainOf(D, to0), work = field || m === 'text' || to0 === 'work', bad = [], F = [], pics = [], snap = snapOf(D), recs = []; let to = to0, dd = null, np = 0; wait('Reading ' + (fs.length > 1 ? fs.length + ' files' : fs[0].name));
    try {
      if (to === 'ticket') to = place(D, to);
      for (const f of fs) try {
        if (isPic(f)) { if (work) { let it = itemOf(D, to); if (!it) { D.items.push(it = blank('')); to = it.id; } const got = await fieldPhoto(D, it, f, null, null, 0); if (got) { np++; if (got.id) recs.push(got); } continue; } const b = await (await fetch(await shrink(f, 2000))).blob(); pics.push(b);
          if (m === 'ticket' && !/^crew:/.test(to)) { const id = 'dv-' + uid() + Date.now().toString(36); await bput(id, b); itemOf(D, to).tk.push(id); } else await attach(D, (itemOf(D, to) || {}).id || to, b, f.name, 1); continue; }
        const r = await readFile(f); F.push(r.F); if (r.D) dd = r.D; const at = (itemOf(D, to) || {}).id || to; if (to !== 'work') { await attach(D, at, f, f.name, 0); for (const [k, b] of r.pics.entries()) { const id = await attach(D, at, b, `${f.name}, page ${k + 1}`, 1); D.att.find(x => x.id === id).pv = 1; } } pics.push(...r.pics); if (!r.pics.length && !r.F.crew.length && !r.F.equip.length && !r.F.lines.length) bad.push(`No text was found in ${f.name}.`);
      } catch (e) { bad.push(e.message || String(e)); }
    } finally { wait(''); }
    if (bad.length) alert(bad.join('\n'));
    if (dd && to === 'work') { carry(D, {items: dd.items}, {head: 0, crew: 0, equip: 0}); put(D); if (top() && top().k === 'add') ST.pop(); paint(); return toast(`Work items added from ${fs[0].name}`, D0(), snap); }      // a Word diary for new work: its work items, as in "Same as previous diary"
    if (dd && to === 'crew') F.forEach(x => { x.lines = []; });
    if (pics.length) { goTo(D, to); put(D); paint(); const R = await readPics(D, to, pics).catch(x => { alert(x.message); return null; }); if (R) F.push(R); }
    if (!F.length && !pics.length) { goTo(D, to); put(D); paint(top() && top().k === 'item' ? 1 : 0); return np ? toast(`${plural(np, 'photo')} added to ${partOf(D, to)}`, D0(), snap, recs) : undefined; }
    show(D, to, fs.length === 1 ? fs[0].name : `${fs.length} files`, F.length ? mergeFound(F) : null, snap);
  }

  const redraw = () => { if (top()) paint(true); else if (typeof drawWork === 'function') drawWork(); };
  function copied(D, what, snap, fn, file) {      // a day started from another diary: the template says where from, and Undo puts the day back
    fn(); D.from = file ? {file: what} : {day: what}; put(D); paint(); toast(file ? `Copied from ${what}` : `Copied from the diary of ${what}`, D, snap);
  }
  async function act(a, x, el) {
    const s = top(), D = D0(), it = D.items.find(i => i.id === ((s && s.id) || x.it)) || null, done = (y) => { put(D); paint(y !== 0); };
    if (SH && SH.k === 'menu' && (a === 'same' || a === 'rules')) { SH = null; drawPlus(); }
    if (a === 'back') return back();
    if (a === 'shx') { SH = null; MSG = ''; return drawPlus(); }
    if (a === 'menu') { SH = {k: 'menu', day: D.day, from: 'none'}; MSG = ''; return drawPlus(); }
    if (a === 'rdone') return READER.exit();
    if (a === 'rfit') return READER.fit();
    if (a === 'frompick') { SH.from = x.v; return drawPlus(); }
    if (a === 'tplpick') { if (tplId(D) !== x.v) { D.tpl = x.v; load().set.tpl = x.v; put(D); redraw(); } return drawPlus(); }      // the form changes at once, behind the sheet
    if (a === 'tpladd') { const [f] = await pickFile('.docx,' + MIME); if (!f) return; BUSY = 'Reading the form'; MSG = ''; drawPlus();
      try { const id = await tplAdd(f); D.tpl = id; load().set.tpl = id; put(D); } catch (e) { MSG = e.message || 'The file could not be read.'; MSGD = D.day; } BUSY = ''; redraw(); return drawPlus(); }
    if (a === 'tplx') { const S = load().set, t = (S.tpls || []).find(q => q.id === x.v); if (!t || !confirm(`Remove the form "${t.name}" from this phone? Diaries made with it use the project's form again.`)) return; S.tpls = S.tpls.filter(q => q !== t); if (S.tpl === t.id) S.tpl = ''; delete TPL[t.id]; bdel('tpl:' + t.id).catch(() => {}); keep(); redraw(); return drawPlus(); }
    if (a === 'tpluse') { const from = SH.from, p = prevDay(D.day); SH = null; MSG = ''; drawPlus(); if (from === 'last' && p) return copied(D, p, snapOf(D), () => carry(D, strip(load().days[p]), null)); return redraw(); }
    if (a === 'camo') { s.mo += +x.v; return paint(true); }
    if (a === 'caday') { s.pick = x.v; return paint(true); }
    if (a === 'export') { SH = {k: 'export', day: D.day}; MSG = ''; drawPlus(); prep(D); return; }
    if (a === 'fix') { const L = lint(D, load().set); if (L.length !== 1) return L.length ? open('fix') : undefined; const l = L[0]; return l.id === 'cap' ? open('pics') : l.at ? open('word', {id: l.at}) : open(l.id === 'hours' ? 'crew' : 'head'); }
    if (['xpdf', 'xword', 'xod', 'xshare'].includes(a)) {      // a row of the Export sheet: the files are ready (prep), so the share sheet opens on this tap
      if (!ready(D)) { if (!BUSY) prep(D); return; }
      const fs = a === 'xpdf' ? [OUT.pdf] : a === 'xword' ? [OUT.docx] : a === 'xod' ? [OUT.pdf, OUT.docx] : [OUT.pdf, OUT.docx, ...OUT.tk], what = a === 'xpdf' ? 'PDF' : a === 'xword' ? 'Word' : 'PDF and Word'; let sent = false;
      try { for (const l of [fs, fs.slice(0, 2)]) if (!sent && navigator.canShare && navigator.canShare({files: l})) { await navigator.share({files: l}); sent = true; } } catch (e) { if (e.name === 'AbortError') return; if (e.name === 'NotAllowedError') { MSG = 'Tap it once more.'; MSGD = D.day; return drawPlus(); } }
      if (!sent) for (const f of fs) saveFile(f);
      return exported(D, what); }
    if (['head', 'crew', 'equip', 'rules'].includes(a)) return open(a);
    if (a === 'item') return x.id ? open('item', {id: x.id}) : open('head');
    if (a === 'word') return open('word', {id: x.id});
    if (a === 'pics') return open('pics');
    if (a === 'rowdrop') { const q = D.items.find(i => i.id === x.id); if (!q) return; const snap = snapOf(D), name = shortOf(q, D.items);      // swiped off the list (user, 12/24/26)
      if (q.src) D.gone[q.src] = 1; if (q.rq) D.gone['rq|' + q.rq] = 1; D.crews = D.crews.filter(c => c.ta !== q.id); D.items = D.items.filter(i => i !== q); for (const k of D.items) if (k.of === q.id) { delete k.of; k.own.title = 1; }      // its extra work stays, as its own row
      D.att = (D.att || []).filter(t => t.to !== q.id); return removed(D, snap, name); }
    if (a === 'tick') { const q = D.items.find(i => i.id === x.id); if (q) { q.done = q.done ? 0 : 1; put(D); } return paint(); }
    if (a === 'noteon') { s.note = 1; paint(true); const n = $('dvnote'); return n && n.focus(); }
    if (a === 'notex') { const snap = snapOf(D), had = plain(it.note); it.note = ''; s.note = 0; put(D); paint(true); return had ? toast('Note removed', D, snap) : undefined; }
    if (a === 'addph') { try { return await shot(D, 'field:' + it.id); } catch (e) { alert(e.message || String(e)); return paint(true); } }
    if (a === 'shot' || a === 'imp') { try { return await (a === 'shot' ? shot : imp)(D, x.to); } catch (e) { alert(e.message || String(e)); return paint(true); } }
    if (a === 'fpick') { s.l[+x.v].on = el.checked ? 1 : 0; const n = s.l.filter(o => o.on).length, b = $('dvfadd'); b.disabled = !n; b.textContent = n ? `Add ${n}` : 'Add'; return; }
    if (a === 'fadd') { const l = s.l.filter(o => o.on), n = g => l.filter(o => o.g === g).length, m = mainOf(D, s.to), snap = s.snap || snapOf(D); take(D, s.to, l); put(D); ST.pop(); if (s.to === 'work' && top() && top().k === 'add') ST.pop(); paint();
      return toast(m === 'work' ? `${plural(l.length, 'work item')} added` : n('crew') === l.length || (m === 'crew' && !n('equip')) ? `${plural(l.length, 'name')} added to Crew` : n('equip') === l.length || (m === 'equip' && !n('crew')) ? `${l.length} added to Equipment` : m === 'text' ? `Text added to ${partOf(D, s.to)}` : `${l.length} added to ${partOf(D, s.to)}`, D0(), snap); }
    if (a === 'plus') { const last = typeof PREF === 'undefined' ? 'work' : PREF.get('dvkind', 'work'); PLUS = {day: D.day, kind: s && s.k === 'crew' ? 'crew' : s && s.k === 'equip' ? 'equip' : KINDS.some(q => q[0] === last) ? last : 'work'}; return drawPlus(); }      // from the list the sheet opens on the kind he added last (user 12/25/26, kept on the phone)
    if (a === 'plusx') { PLUS = null; return drawPlus(); }
    if (a === 'pluskind') { PLUS.kind = x.v; if (typeof PREF !== 'undefined') PREF.set('dvkind', x.v); return drawPlus(); }
    if (a === 'plusgo') { const k = PLUS.kind, how = x.v, snap = snapOf(D), prev = prevDay(D.day); PLUS = null; drawPlus();
      if (how === 'shot' || how === 'imp') return act(how, {to: k}, el);
      if (how === 'same') { const P = strip(load().days[prev]); carry(D, k === 'work' ? {items: P.items} : {crews: P.crews}, {head: 0, crew: k === 'crew' ? 1 : 0, equip: k === 'equip' ? 1 : 0, items: k === 'work' ? 1 : 0}); put(D); paint(true); return toast(`${KINDS.find(q => q[0] === k)[1]} copied from ${prev}`, D0(), snap); }
      if (k === 'work') return open('add'); if (k === 'ticket') return act('ticket', {}, el);
      if (!(top() && top().k === k)) open(k); const c = k === 'crew' ? [...D.crews].reverse().find(c => !c.ta) : mainCrew(D); return k === 'crew' && !c ? act('crewadd', {}, el) : act(k === 'crew' ? 'padd' : 'eadd', {c: c.id}, el); }
    if (a === 'fold') { s.open[x.v] = s.open[x.v] ? 0 : 1; if (typeof PREF !== 'undefined') PREF.set('dv:' + x.v, s.open[x.v]); return paint(true); }      // a fold stays as he left it (user, 12/24/26)
    if (a === 'nextopen') { const r = rowsOf(D).find(r => !r.ok); return r ? open(r.k, r.id ? {id: r.id} : {}) : undefined; }
    if (a === 'takeall') { const snap = snapOf(D), n = D.wait.reduce((k, w) => k + w.ph.length, 0); for (const w of D.wait) { const t = w.name || 'Work item'; D.items.push(blank(t, {rq: w.id})); } put(D); paint(); return toast(`${plural(n, 'photo')} added`, D0(), snap); }
    if (a === 'next') { if (s.k === 'item' && it && !needOf(it)) { it.done = 1; put(D); } const n = nextOf(D, s); ST = []; if (n && !n.done) return open(n.k, n.id ? {id: n.id} : {}); paint(); if (!n) return;
      PART = 'report'; drawWork(); return act('export', {}, el); }
    if (a === 'atx') { D.att = (D.att || []).filter(q => q.id !== x.v); bdel(x.v).catch(() => {}); return done(); }
    if (a === 'additem') return open('add');
    if (a === 'same') return open('same');
    if (a === 'set') { const [o, f] = x.f.split('.'); if (o === 'D') D[f] = x.v; else if (it) { it[f] = f === 'signed' ? +x.v : x.v; redraft(D, it); } return done(); }
    if (a === 'ticket') { const id = uid(); D.items.push({id, src: '', title: '', hdr: '', own: {title: 1}, ta: 1, cco: '', signed: 1, why: '', tk: [], rng: 'own', sta: '', did: '', text: '', use: {}, rk: 1, refs: '', ph: []}); put(D); return open('item', {id}); }
    if (a === 'take') { const w = D.wait.find(q => q.id === x.id); if (!w) return; const id = uid(), t = w.name || 'Work item'; D.items.push({id, src: '', rq: w.id, title: t, hdr: headOf(t), own: {title: 1, hdr: 1}, ta: 0, cco: '', signed: 1, why: '', tk: [], rng: 'own', sta: '', did: '', text: '', use: {}, rk: 1, refs: '', ph: []}); put(D); return open('item', {id}); }
    if (a === 'new' || a === 'newbid' || a === 'newact') { let t = (s.q || '').trim(), sta = '', refs = '';
      if (a === 'newbid') t = `${x.v} – ${DDR.bids[x.v][0]}`;
      if (a === 'newact') { const r = ((DAYS.find(d => d.date === D.day) || {}).rows || []).filter(r => !D.items.some(i => plain(i.title) === plain(r.feature || r.work)))[+x.v]; if (!r) return; t = bare(r.feature || r.work); sta = plain((r.sta || []).join('; ')); }
      if (!t) { const q = $('dvq'); return q && q.focus(); } const id = uid(); D.items.push({id, src: '', title: t, hdr: headOf(t), own: {title: 1, hdr: 1}, ta: 0, cco: '', signed: 1, why: '', tk: [], rng: 'own', sta, did: '', text: '', use: {}, refs, ph: []}); put(D); ST.pop(); return open('item', {id}); }
    if (a === 'cpick') { s.c[x.v] = el.checked ? 1 : 0; return; }
    if (a === 'carry') { if (!load().days[x.v]) return; ST.pop(); return copied(D, x.v, snapOf(D), () => carry(D, strip(load().days[x.v]), s.c)); }
    if (a === 'word') { const [f] = await pickFile('.docx,' + MIME); if (!f) return; try { const o = await readDocx(new Uint8Array(await f.arrayBuffer())); if (s.k === 'crew') carry(D, {crews: o.crews}, {head: 0, equip: 0, items: 0}); else { const snap = snapOf(D); if (s.k === 'same') ST.pop(); return copied(D, f.name, snap, () => carry(D, o, s.c), 1); } put(D); paint(); } catch (e) { MSG = e.message; alert(e.message); } return; }
    if (a === 'samecrew') { const p = prevDay(D.day); if (!p) return imp(D, 'crew'); carry(D, {crews: strip(load().days[p]).crews}, {head: 0, equip: 0, items: 0}); return done(); }
    if (a === 'crewadd') { D.crews.push({id: uid(), name: '', ta: '', p: [{id: uid(), n: '', tr: 'Foreman', h: {}}], e: []}); return done(); }
    if (a === 'xwadd') { if (!it || it.ta) return; const q = blank('', {ta: 1, of: it.id, own: {}, rk: 1}); D.items.push(q); redraft(D, q); put(D); s.id = q.id; s.side = 'x'; s.open = {}; return paint(true); }      // the Extra Work side of the same screen
    if (a === 'side') { if (!it) return; const par = parOf(D, it), kid = !it.ta && D.items.find(q => q.of === it.id);      // Contract Work | Extra Work
      if (par) { if (x.v === 'c') { s.id = par.id; s.side = 'c'; s.open = {}; } } else if (kid) { if (x.v === 'x') { s.id = kid.id; s.side = 'x'; s.open = {}; } } else { s.side = x.v; if (it.ta && typeof PREF !== 'undefined') PREF.set('dv:side:' + it.id, x.v); }
      return paint(true); }
    if (a === 'xwall') { if (!it) return; const par = it.of && D.items.find(q => q.id === it.of), mv = (from, to) => { for (const c of D.crews) { if (c.ta === from) c.ta = to; for (const q of c.p) if (q.h && from in q.h) { q.h[to] = q.h[from]; delete q.h[from]; } } };
      if (par) {      // all of the item's work was extra: one row, the item itself, with the ticket on it
        Object.assign(par, {ta: 1, cco: it.cco, signed: it.signed, why: it.why, tk: it.tk, xall: 1}); if (par.own.title && plain(it.cco) && !/^CCO /.test(par.title)) { par.t0 = par.title; par.title = `CCO ${plain(it.cco)} – ${noBid(par.title)}`; if (!par.own.hdr) par.hdr = headOf(taTitle(par)); } mv(it.id, par.id); for (const t of D.att || []) if (t.to === it.id) t.to = par.id; if (plain(it.note)) par.note = [String(par.note || '').trim(), String(it.note).trim()].filter(Boolean).join(' ');
        D.items = D.items.filter(q => q !== it); redraft(D, par); s.id = par.id; s.open = {}; return done(0); }
      const q = blank('', {ta: 1, of: it.id, own: {}, rk: 1, cco: it.cco, signed: it.signed, why: it.why, tk: it.tk}); D.items.push(q); mv(it.id, q.id);      // back to two rows: the item, and its extra work under it
      Object.assign(it, {ta: 0, cco: '', why: '', tk: [], signed: 1}); delete it.xall; if (it.t0 != null) { it.title = it.t0; delete it.t0; } if (!it.own.hdr) it.hdr = headOf(taTitle(it)); redraft(D, it); s.id = q.id; s.open = {}; return done(0); }
    if (a === 'tpadd') { let c = D.crews.find(c => c.ta === it.id); if (!c) D.crews.unshift(c = {id: uid(), name: '', ta: it.id, p: [], e: []}); c.p.push({id: uid(), n: '', tr: '', h: {}}); put(D); paint(true); const l = $('dvb').querySelectorAll(`input[data-f="p.n"][data-c="${c.id}"]`); return l.length && l[l.length - 1].focus(); }
    if (a === 'tpick') { const from = crewFor(D, x.c), q = from && from.p.find(k => k.id === x.v); if (!q || !it) return; const snap = snapOf(D); let c = D.crews.find(c => c.ta === it.id); if (!c) D.crews.unshift(c = {id: uid(), name: from.name || '', ta: it.id, p: [], e: []});
      from.p = from.p.filter(k => k !== q); c.p.push(q); put(D); paint(true); toast(`${plain(q.n)} is on the ticket`, D, snap); const h = $('dvb').querySelector(`input[data-f="p.h"][data-v="${q.id}"]`); return h && h.focus(); }
    if (a === 'tcrew') { if (!D.crews.some(c => c.ta === it.id)) { D.crews.unshift({id: uid(), name: '', ta: it.id, p: [{id: uid(), n: '', tr: '', h: {}}], e: []}); put(D); } return open('crew', {ta: it.id}); }
    if (a === 'cx') { const c = crewFor(D, x.c), snap = snapOf(D); if (!c) return; D.crews = D.crews.filter(q => q !== c); return c.p.some(p => plain(p.n)) || c.e.some(e => plain(e.x) || e.ph) || plain(c.name) ? removed(D, snap, plain(c.name) || 'Crew') : done(); }
    if (a === 'padd') { const c = crewFor(D, x.c); c.p.push({id: uid(), n: '', tr: c.p.length ? 'Operator' : 'Foreman', h: {}}); put(D); paint(true); const l = $('dvb').querySelectorAll(`input[data-f="p.n"][data-c="${x.c}"]`); return l.length && l[l.length - 1].focus(); }
    if (a === 'px') { const c = crewFor(D, x.c), p = c.p.find(q => q.id === x.v), snap = snapOf(D); if (!p) return; c.p = c.p.filter(q => q !== p); return plain(p.n) ? removed(D, snap, plain(p.n)) : done(); }
    if (a === 'ph') { s.hr = s.hr === x.v ? '' : x.v; return paint(true); }
    if (a === 'pick') { const c = [...D.crews].reverse().find(c => s.ta ? c.ta === s.ta : !c.ta) || mainCrew(D); c.p.push({id: uid(), n: x.v, tr: x.t || '', h: {}}); return done(); }
    if (a === 'eadd') { crewFor(D, x.c).e.push({id: uid(), x: '', at: 0}); put(D); paint(true); const l = $('dvb').querySelectorAll(`input[data-f="e.x"][data-c="${x.c}"]`); return l.length && l[l.length - 1].focus(); }
    if (a === 'ex') { const c = crewFor(D, x.c), e = c.e.find(q => q.id === x.v), snap = snapOf(D); if (!e) return; c.e = c.e.filter(q => q !== e); if (plain(e.x) || e.ph) return removed(D, snap, plain(e.x) || 'Equipment photo'); return done(); }
    if (a === 'epick') { mainCrew(D).e.push({id: uid(), x: x.v, at: 0}); return done(); }
    if (a === 'bige') { const p = D.items.flatMap(i => i.ph).find(q => q.id === x.v); if (!el.src) return; return big(el.src, p ? `Add equipment at ${clock(p.at)}` : '', () => { const id = uid(); mainCrew(D).e.push({id, x: '', at: p.at}); put(D); paint(true); const i = $('dvb').querySelector(`input[data-f="e.x"][data-v="${id}"]`); if (i) i.focus(); }); }
    if (a === 'big' || a === 'bigp') { const p = a === 'bigp' && it && it.ph.find(q => q.id === x.v && q.b); return el.src && big(el.src, p ? 'Delete this photo' : '', () => { it.ph = it.ph.filter(q => q !== p); bdel(p.id).catch(() => {}); done(); }); }
    if (a === 'cloud') return CL.go();
    if (a === 'rule') { const S = load().set; if (el.checked) delete S.off[x.v]; else S.off[x.v] = 1; keep(); return paint(true); }
    if (a === 'crule') { const c = load().set.custom.find(q => q.id === x.v); if (c) c.on = el.checked ? 1 : 0; keep(); return; }
    if (a === 'ruleadd') { const id = uid(); load().set.custom.push({id, t: '', on: 1}); keep(); paint(true); const i = $('dvb').querySelector(`input[data-f="rule"][data-v="${id}"]`); return i && i.focus(); }
    if (a === 'rulex') { const S = load().set; S.custom = S.custom.filter(c => c.id !== x.v); keep(); return paint(true); }
    if (a === 'copy') { const t = $('dvcopy'); t.value = textOf(D, load().set); return copyFrom(t, $('dvmsg')); }
    if (!it) return;
    if (a === 'ta') { it.ta = el.checked ? 1 : 0; if (!it.ta && it.of) { delete it.of; it.own.title = 1; } if (!it.ta) D.crews = D.crews.filter(c => c.ta !== it.id || c.p.some(p => p.n)); redraft(D, it); return done(); }
    if (a === 'tkx') { it.tk = it.tk.filter(k => k !== x.v); bdel(x.v).catch(() => {}); return done(); }
    if (a === 'rng') { it.rng = x.v; it.own.rng = 1; if (s.open) s.open.chg = 0; redraft(D, it); return done(); }
    if (a === 'again') { delete it.own.text; redraft(D, it); return done(); }
    if (a === 'useprev') { it.text = it.prev; it.own.text = 1; return done(); }
    if (a === 'use') { const k = +x.v, q = srcOf(it); lead(D, it); it.use[k] = el.checked ? 1 : 0; putCheck(D.day, q.key, q.s, k, el.checked); redraft(D, it); return done(); }      // a tick here is the tick on the Item Work card, both ways
    if (a === 'pon') { const p = it.ph.find(q => q.id === x.v); p.on = p.on ? 0 : 1; return done(); }
    if (a === 'up') { const k = D.items.indexOf(it); if (k > 0) { D.items.splice(k, 1); D.items.splice(k - 1, 0, it); } put(D); return back(); }
    if (a === 'drop') { if (it.src) D.gone[it.src] = 1; if (it.rq) D.gone['rq|' + it.rq] = 1; D.crews = D.crews.filter(c => c.ta !== it.id); D.items = D.items.filter(i => i !== it); for (const q of (D.att || []).filter(q => q.to === it.id)) bdel(q.id).catch(() => {}); D.att = (D.att || []).filter(q => q.to !== it.id); put(D); return back(); }
  }
  function typed(el) {      // a field changed: into the day, without drawing the screen again (the keyboard stays)
    const f = el.dataset.f, x = el.dataset, s = top(); if (!f || !s) return; const D = D0(), it = D.items.find(i => i.id === (s.id || x.it)) || null, v = el.value;
    if (f === 'q') { s.q = v; const g = $('dvsug'); if (g) g.innerHTML = sug(v); return; }
    if (f === 'rule') { const c = load().set.custom.find(q => q.id === x.v); if (c) c.t = v; return keep(); }
    if (f.startsWith('D.')) D[f.slice(2)] = v;
    else if (f.startsWith('c.')) crewFor(D, x.c)[f.slice(2)] = v;
    else if (f.startsWith('p.')) { const p = crewFor(D, x.c).p.find(q => q.id === x.v); if (f === 'p.h') { if (v.trim()) p.h[x.i] = v.trim(); else delete p.h[x.i]; } else p[f.slice(2)] = v; }
    else if (f === 'e.x') crewFor(D, x.c).e.find(q => q.id === x.v).x = v;
    else if (it && f === 'mv') { const q = srcOf(it), k = +x.v, on = it.use[k] === 1, tick = v.trim() && !on; lead(D, it); putCheck(D.day, q.key, q.s, k, tick ? true : undefined, v);      // a measured value ticks its line, as on the stage's own screen
      if (tick) { it.use[k] = 1; const c = $('dvc' + k); if (c) c.checked = true; } redraft(D, it); }
    else if (it && f === 'cap') { const p = it.ph.find(q => q.id === x.v); p.cap = v; p.own = 1; }
    else if (it && f.startsWith('i.')) { const k = f.slice(2); it[k] = v; if (['title', 'hdr', 'text', 'refs'].includes(k)) it.own[k] = 1; if (k === 'hdr' && !v.trim()) delete it.own.hdr; if (k === 'sta') { it.rng = 'own'; it.own.rng = 1; }
      if (k === 'title' && !it.own.hdr) { it.hdr = headOf(taTitle(it)); const h = $('dvb').querySelector('[data-f="i.hdr"]'); if (h) h.value = it.hdr; }
      if (['sta', 'did', 'why', 'cco'].includes(k)) { if (k === 'cco' && it.ta && v.trim() && !/^CCO /.test(it.title)) { it.title = `CCO ${v.trim()} – ${it.title.replace(/^CCO \d* – /, '')}`; if (!it.own.hdr) it.hdr = headOf(taTitle(it)); for (const n of ['title', 'hdr']) { const e = $('dvb').querySelector(`[data-f="i.${n}"]`); if (e) e.value = it[n]; } }
        redraft(D, it); const t = $('dvtext'); if (t && !it.own.text) t.value = it.text; } }
    if (it && f === 'i.sta') { const b = $('dvb').querySelector('.dvsta'), pl = $('dvb').querySelector('.dvpl'); if (b) b.textContent = plain(v) || 'Not set'; if (pl && pl.dataset.plan) { const per = perOf(v, pl.dataset.plan); pl.className = 'dvpl' + (per ? ' y' : ''); pl.textContent = per ? '✓ Per plan' : 'Not per plan'; } }
    const kd = el.closest('.dvkd'); if (kd && it && v.trim()) { kd.classList.remove('need'); const fl = kd.querySelector('.dvflag'); if (fl && f === 'i.sta') fl.remove(); }
    put(D); const nb = $('dvnext'); if (nb && !s.ta) nb.textContent = nextLabel(D, s);
  }
  async function restore() {      // the second copy brings back days the first one lost
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); const t = await bget('all'); if (!t) return; const o = JSON.parse(t), A = load(); let n = 0;
      for (const [k, d] of Object.entries(o.days || {})) if (!A.days[k] || !touched(A.days[k]) || (A.days[k].t || 0) < (d.t || 0)) { A.days[k] = d; n++; }
      if (!localStorage.getItem(KEY)) A.set = {...o.set, off: (o.set || {}).off || {}, custom: (o.set || {}).custom || []};
      if (n) { keep(); if (!top()) drawWork(); } } catch (e) {}
  }
  // ================================================================ the diary in Cloudflare, on every device he signed in on (12/29/26; user: "Do you recommend all data in the application gets
  // automatically stored to cloudflare?", then "Proceed with your recommendation"). services/stage_match/diary.js holds it: one row per day, one for the settings, the photos and files beside
  // them. This device opens it only after the owner allowed it on the owner page; the app's access code alone does not. Until then nothing of the diary leaves the device.
  // S = {rev: the last revision read, row: {day: {rev, v: the copy both sides had, d: 1 = still to send}}, up: {file: 1}, del: [files to delete]}, kept beside the diary under 'cloud'.
  const CL = (() => {
    const KY = 'vc-diary-key', TRY = 'vc-diary-try', ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} return ''; };
    let S = null, busy = false, again = false, err = '', big = '', skip = {}, at = 0, tm = 0, poll = 0, ASK = null;
    const base = () => typeof MATCH_URL === 'string' ? MATCH_URL.replace(/\/+$/, '') : '', code = () => typeof APPCODE === 'string' ? APPCODE : '', can = () => !!(base() && code()), on = () => can() && !!ls(KY);
    const call = async (p, o = {}, key = ls(KY)) => { const r = await fetch(base() + '/diary' + p, {...o, headers: {'X-VC-Code': code(), 'X-VC-Diary': key, ...(o.headers || {})}}); if (r.ok || r.status === 409) return r; const j = await r.json().catch(() => ({})), e = new Error(j.error || `The service answered ${r.status}.`); e.status = r.status; e.signin = j.signin; throw e; };
    const st = async () => S || (S = (await tx('readonly', o => o.get('cloud')).catch(() => null)) || {rev: 0, row: {}, up: {}, del: []}), save = () => tx('readwrite', o => o.put(S, 'cloud')).catch(() => {});
    const file = k => on() && /^(dv-|tpl:)/.test(k), fid = k => k.replace(':', '-');
    // a form added from a Word file is an object with byte arrays: sent as text, made the same again on the other device
    const pack = o => new Blob([JSON.stringify(o, (k, v) => v instanceof Uint8Array ? {$b: b64u(v)} : v)], {type: 'application/json'}), open_ = t => JSON.parse(t, (k, v) => v && v.$b !== undefined ? unb64(v.$b) : v);
    async function fetch_(k) { try { const r = await call('/files/' + fid(k)), v = k.startsWith('tpl:') ? open_(await r.text()) : await r.blob(); await tx('readwrite', o => o.put(v, k)); (await st()).up[k] = 1; save(); return v; } catch (e) { return undefined; } }
    async function send(k) { const s = await st(); if (s.up[k]) return; const v = await tx('readonly', o => o.get(k)); if (v === undefined) return; await call('/files/' + fid(k), {method: 'PUT', body: k.startsWith('tpl:') ? pack(v) : v, headers: {'Content-Type': k.startsWith('tpl:') ? 'application/json' : v.type || 'application/octet-stream'}}).catch(e => { if (e.status !== 413 && e.status !== 400) throw e; big = 'One file of the diary is too large to store. It stays on this device.'; }); s.up[k] = 1; await save(); }
    const files = k => k === 'set' ? (ALL.set.tpls || []).map(t => 'tpl:' + t.id) : blobsOf(ALL.days[k]).filter(Boolean), used = () => new Set([...files('set'), ...Object.keys(ALL.days).flatMap(files)]);
    const cur = k => k === 'set' ? ALL.set : ALL.days[k], has = k => k === 'set' || touched(ALL.days[k]), mark = v => `${v.t || 0}|${v.made || 0}`;
    const due = k => { const r = S.row[k], v = cur(k); if (!v || !has(k)) return false; const c = canon(v); return !r || (c !== r.v && (r.d || k === 'set' || mark(v) !== mark(JSON.parse(r.v)))); };
    function take(row) {      // a day of the other device: as it is, or put together with what was changed here meanwhile. true = this device's copy changed
      const k = row.k, r = S.row[k], t = JSON.parse(row.v), v = canon(t); S.rev = Math.max(S.rev, row.rev); if (r && r.rev >= row.rev) return false;
      let n = t, d = 0; const m0 = cur(k), was = m0 ? canon(m0) : '';
      if (m0 && has(k) && (k !== 'set' || r) && !(r && was === r.v)) { const q = k === 'set' ? {d: m0, to: {}} : sameIds(m0, t); for (const s of ST) if (s.day === k) for (const f of ['id', 'ta']) if (q.to[s[f]]) s[f] = q.to[s[f]]; n = merge3(r ? JSON.parse(r.v) : undefined, q.d, t, k === 'set' || (m0.t || 0) >= (t.t || 0)); d = canon(n) !== v ? 1 : 0; }
      else if (k === 'set' && !r) { n = merge3(undefined, m0, t, false); d = canon(n) !== v ? 1 : 0; }      // the first time on this device: the stored settings, with a form or instruction this device has besides
      n = JSON.parse(canon(n)); if (m0) into(m0, n); else ALL.days[k] = n; S.row[k] = {rev: row.rev, v, ...(d ? {d: 1} : {})}; return canon(n) !== was;
    }
    async function sync() {
      if (!on() || navigator.onLine === false) { if (on()) err = 'off'; return show(); } if (busy) { again = true; return; } busy = true; let came = false;
      try { load(); await st();
        for (let more = true; more;) { const j = await (await call('/rows?since=' + S.rev)).json(); for (const r of j.rows) if (take(r)) came = true; more = j.more && j.rows.length; } await local(came);
        for (let n = 0; n < 4; n++) { let clash = false;
          for (const k of ['set', ...Object.keys(ALL.days)]) { if (!due(k) || (skip[k] && skip[k] === canon(cur(k)))) continue; for (const f of files(k)) await send(f); const v = canon(cur(k)), r = await call('/rows', {method: 'POST', body: JSON.stringify({k, v, base: (S.row[k] || {}).rev || 0}), headers: {'Content-Type': 'application/json'}}).catch(e => { if (e.status !== 413) throw e; skip[k] = v; big = 'One day of the diary is too large to store. It stays on this device.'; return null; }); if (!r) continue; const j = await r.json();      // one day that is refused never stops the others
            if (r.status === 409) { clash = true; if (j.row) { if (S.row[k]) S.row[k].rev = Math.min(S.row[k].rev, j.row.rev - 1); const c = take(j.row); await local(c); came = came || c; } else delete S.row[k]; } else S.row[k] = {rev: j.rev, v}; await save(); }
          if (!clash) break; }
        const u = used(); while (S.del.length) { const k = S.del[0]; if (!u.has(k)) await call('/files/' + fid(k), {method: 'DELETE'}); S.del.shift(); delete S.up[k]; await save(); }
        err = ''; at = Date.now(); await save();
      } catch (e) { if (e.signin) { ls(KY, ''); err = 'out'; S = null; tx('readwrite', o => o.delete('cloud')).catch(() => {}); } else err = !e.status ? 'off' : e.message; }
      busy = false; if (came) redrawn(); show(); if (again) { again = false; soon(); } else if (!err) fill();
    }
    async function local(c) { if (!c) return; const ks = Object.keys(ALL.days).filter(k => touched(ALL.days[k])), t = JSON.stringify({days: Object.fromEntries(ks.map(k => [k, ALL.days[k]])), set: ALL.set}, (k, v) => k === 'rec' || k === 'rs' || k === 'wait' ? undefined : v); try { localStorage.setItem(KEY, t); } catch (e) {} await tx('readwrite', o => o.put(t, 'all')).catch(() => {}); await save(); }
    async function fill() {      // the photos and forms of the other devices, one after the other, so the diary opens without signal too
      const u = used(), l = await tx('readonly', o => o.getAllKeys()).catch(() => null); if (!l) return; const h = new Set(l); let n = 0; for (const k of u) if (!h.has(k) && on() && navigator.onLine !== false) { if (await fetch_(k) === undefined) break; n++; } if (n) { await tplLoad(); redrawn(); } }
    function redrawn() { const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('#dv,#dvplus')) return; if (SH || PLUS || BUSY) return; if (top()) { const s = top(); if (s.id && !(ALL.days[s.day] || {items: []}).items.some(i => i.id === s.id)) ST = []; paint(true); } else if (typeof drawWork === 'function' && typeof PART !== 'undefined' && (PART === 'diary' || PART === 'report') && document.body.dataset.tab === 'daily') drawWork(); }
    const soon = () => { if (!on()) return; clearTimeout(tm); tm = setTimeout(sync, 1500); show(); };
    const gone = k => { if (!file(k)) return; st().then(s => { if (!s.del.includes(k)) s.del.push(k); save(); soon(); }); };
    // ---- signing this device in: a random key, its SHA-256 in the address of the owner page, and the same six characters on both screens ----
    const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), kind = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android phone' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows computer' : 'A device'; };
    async function ask() { let k = ls(TRY); if (!/^[a-f0-9]{64}$/.test(k)) { k = hex(crypto.getRandomValues(new Uint8Array(32))); ls(TRY, k); } const d = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k))); ASK = {d, code: (d.slice(0, 3) + '-' + d.slice(3, 6)).toUpperCase(), url: `${base()}/owner/diary?d=${d}&n=${encodeURIComponent(kind())}`}; card(); }
    async function wait() {      // he is on the owner page: this device looks whether it was allowed
      clearTimeout(poll); const k = ls(TRY); if (!k || on() || !can() || !ASK || !ASK.go) return;
      if (!document.hidden) try { await call('', {}, k); ls(KY, k); ls(TRY, ''); ASK = null; S = {rev: 0, row: {}, up: {}, del: []}; await save(); err = ''; card(); show(); return sync(); } catch (e) {}
      if (Date.now() - ASK.go < 900000) poll = setTimeout(wait, 3000);
    }
    async function out(quiet) { const k = ls(KY); ls(KY, ''); ls(TRY, ''); ASK = null; S = null; err = ''; at = 0; tx('readwrite', o => o.delete('cloud')).catch(() => {}); if (k && can()) call('/device', {method: 'DELETE'}, k).catch(() => {}); if (!quiet) { card(); show(); } }
    const say = () => !can() ? '' : !on() ? err === 'out' ? 'Signed out · saved on this device only' : 'Saved on this device only' : err === 'off' ? 'No signal · saved on this device' : err || big ? err || big : busy || !at ? 'Saving to Cloudflare' : `Saved to Cloudflare · ${when(at)}`;
    const line = () => { const t = say(); return t ? `<button type="button" class="dvcl${on() && !err ? '' : ' w'}" id="dvcl" data-a="cloud"><span id="dvclt">${esc(t)}</span>${on() ? '' : '<b>Sign in</b>'}</button>` : ''; };
    function show() { const e = $('dvcl'), t = say(); if (e) { if (t && !!e.querySelector('b') === !on()) { const s = $('dvclt'); if (s.textContent !== t) s.textContent = t; e.classList.toggle('w', !(on() && !err)); } else e.outerHTML = line(); } const c = $('dyat'); if (c && on() && c.textContent !== t) c.textContent = t; }
    function card() {      // Settings, Diary on this device
      const c = $('dycard'); if (!c) return; c.style.display = can() ? 'flex' : 'none'; if (!can()) return;
      c.innerHTML = '<b>Diary on this device</b>' + (on() ? `<p class="hint">Signed in. Only devices you allow can open your diary.</p><p class="hint" id="dyat" role="status">${esc(say())}</p><div class="row"><button class="btn alt sm" id="dyout" type="button">Sign out</button></div>`
        : `<p class="hint">Sign in to keep your diary on every device you allow. Crew names, hours and photos are then stored in your Cloudflare account.</p>${ASK ? `<p class="hint">The page shows this code: <b style="font-family:ui-monospace,monospace">${ASK.code}</b></p>` : ''}<div class="row">${ASK ? `<a class="btn sm" id="dyin" href="${esc(ASK.url)}" target="_blank" rel="noopener">Sign in with Microsoft</a>` : ''}<span class="hint" role="status">${ASK && ASK.go ? 'Waiting for you to press Allow' : ''}</span></div>`);
      const a = $('dyin'); if (a) a.onclick = () => { ASK.go = Date.now(); setTimeout(() => { card(); wait(); }, 400); };
      const o = $('dyout'); if (o) o.onclick = () => { if (confirm('Sign this device out of the diary? It keeps the diary it has, and stops sharing it.')) out(); };
    }
    const settings = async () => { if (can() && !on() && !ASK) await ask(); else card(); };
    const go = async () => { await settings(); const s = $('setsheet'); if (s) { s.hidden = false; const c = $('dycard'); if (c) c.scrollIntoView({block: 'nearest'}); } };
    function start() {
      setInterval(() => { if (!document.hidden && on()) sync(); }, 30000); addEventListener('online', () => sync()); addEventListener('offline', () => show()); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (on()) sync(); else wait(); });
      const g = $('gear'); if (g) g.addEventListener('click', settings); let n = 0; const h = setInterval(() => { if (can()) { clearInterval(h); show(); if (on()) sync(); } else if (++n > 600) clearInterval(h); }, 1000);      // the access code is read a moment after the page opens
    }
    return {file, fetch: fetch_, gone, soon, line, go, start, sync, forget: () => out(true), on, state: () => ({S, err, at, busy, ASK})};
  })();

  function init() {
    restore().then(() => CL.start()); if ($('dv')) return; const sty = document.createElement('style'); sty.textContent = CSS; document.head.appendChild(sty);
    const d = document.createElement('div'); d.id = 'dv'; d.hidden = true; d.innerHTML = '<div id="dvtop"><button type="button" data-a="back">◀ Back</button><span id="dvtitle"></span><div id="dvtools"></div></div><div id="dvb"></div><div id="dvfoot"></div>'; document.body.appendChild(d); if (typeof swWire === 'function') swWire(d);
    const pl = document.createElement('div'); pl.id = 'dvplus'; pl.hidden = true; document.body.appendChild(pl); pl.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el) { if (e.target === pl) { PLUS = null; SH = null; MSG = ''; drawPlus(); } return; } act(el.dataset.a, el.dataset, el).catch(err => alert(err.message || String(err))); });
    const click = e => { const el = e.target.closest('[data-a]'); if (!el || (el.tagName === 'INPUT' && el.type === 'checkbox' && e.type !== 'change') || (e.type === 'change' && !(el.tagName === 'INPUT' && el.type === 'checkbox'))) return; if (el.tagName === 'A') return; e.preventDefault(); if (!top() && !el.closest('#dsec')) return; act(el.dataset.a, el.dataset, el).catch(err => { MSG = err.message || String(err); const m = $('dvmsg'); if (m) m.textContent = MSG; }); };
    d.addEventListener('click', click); d.addEventListener('change', e => { if (e.target.matches('input[type=checkbox][data-a]')) click(e); else if (e.target.matches('select[data-f]')) typed(e.target); });
    d.addEventListener('input', e => { if (e.target.matches('input[data-f],textarea[data-f]')) typed(e.target); });
    document.addEventListener('click', e => { const el = e.target.closest('#dsec [data-a]'); if (el) click(e); });
    // ---- the reader of Diary Report. z = 1 is the width of the screen; the pages' block (#dvpgs) is z times as wide as its frame (#dvrr), which scrolls both
    // ways once it is over the screen, so one finger moves the page by itself. (u, v) is a point of the block as a share of its width and height.
    const rd = () => $('dvrr'), rg = () => $('dvpgs'), zc = z => Math.max(1, Math.min(5, z)), at = (x, y) => { const q = rg().getBoundingClientRect(); return [(x - q.left) / q.width, (y - q.top) / q.height]; };
    let PT = null, ZT = 0, RAF = 0, P2 = null, TAP = null, WY = 0;
    const pill = (id, t, ms) => { const e = $(id); if (!e) return; e.textContent = t; e.classList.add('s'); clearTimeout(e._t); if (ms) e._t = setTimeout(() => e.classList.remove('s'), ms); };
    const pageNo = () => { const g = rg(); if (!g) return; const mid = innerHeight / 2, n = g.children.length; let k = 0; [...g.children].forEach((p, i) => { if (p.getBoundingClientRect().top <= mid) k = i; }); const e = $('dvpn'); if (e) e.classList.toggle('r', !!RV.on); pill('dvpn', `${k + 1} / ${n}`, 1300); };
    const keep = () => { if (RV.on && rg()) [RV.cx, RV.cy] = at(innerWidth / 2, innerHeight / 2); };
    const show = () => { const e = rd(); if (!e) return; e.classList.toggle('on', !!RV.on); const b = $('dvrb'), f = $('dvfit'); if (b) b.hidden = !RV.on; if (f) f.hidden = RV.z <= 1.01; };
    function rdSet(z, x, y, u, v, quiet) {      // zoom to z with the point (u, v) of the form under the screen point (x, y)
      const e = rd(), g = rg(); if (!e || !g) return; RV.z = zc(z); g.style.width = RV.z === 1 ? '' : RV.z * 100 + '%'; const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      e.scrollLeft = parseFloat(cs.paddingLeft) + u * g.offsetWidth - (x - r.left); e.scrollTop = parseFloat(cs.paddingTop) + v * g.offsetHeight - (y - r.top); show(); keep(); if (!quiet) pill('dvzp', Math.round(RV.z * 100) + '%', 900);
    }
    function rdEnter(z, x, y, u, v) { const e = rd(); if (!e) return; if (u == null) [u, v] = at(x, y); if (!RV.on) { RV.on = 1; RV.day = e.dataset.day; WY = window.scrollY; } show(); rdSet(z, x, y, u, v); }
    function rdExit() {      // Done: the normal screen again, on the same place of the form
      const g = rg(); if (!RV.on) return; const v = g ? at(0, innerHeight / 2)[1] : 0; if (g) g.style.width = ''; RV.on = 0; RV.z = 1; show(); const e = $('dvpn'); if (e) e.classList.remove('r', 's');
      if (g) { const q = g.getBoundingClientRect(); window.scrollTo(0, Math.max(0, window.scrollY + q.top + v * q.height - innerHeight / 2)); }
    }
    READER.exit = rdExit; READER.fit = () => { const [u, v] = at(innerWidth / 2, innerHeight / 2); rdSet(1, innerWidth / 2, innerHeight / 2, u, v); };
    READER.back = () => { const e = rd(); if (!RV.on) return; if (!e || e.dataset.day !== RV.day) { RV.on = 0; RV.z = 1; return; } const c = [RV.cx, RV.cy]; show(); rdSet(RV.z, innerWidth / 2, innerHeight / 2, c[0], c[1], 1); };
    READER.to = z => { const g = rg().getBoundingClientRect(), q = z.getBoundingClientRect(), w = q.width / g.width; rdEnter(Math.max(2.2, Math.min(3.2, 0.92 / w)), 14, Math.round(innerHeight * 0.22), (q.left - g.left) / g.width, (q.top - g.top) / g.height); };
    // two fingers: the zoom follows them, around the point between them. Past the width of the screen the page takes the screen; a pinch that ends where it began leaves it.
    document.addEventListener('touchstart', e => { if (e.touches.length !== 2 || !e.target.closest || !e.target.closest('#dvrr')) return; const [a, b] = e.touches, x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2, [u, v] = at(x, y);
      PT = {d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, z: RV.on ? RV.z : 1, u, v, new: !RV.on}; if (!RV.on) rdEnter(1, x, y, u, v); }, {passive: true});
    document.addEventListener('touchmove', e => { if (!PT || e.touches.length !== 2) return; e.preventDefault(); const [a, b] = e.touches; P2 = {z: PT.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / PT.d, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2};
      if (!RAF) RAF = requestAnimationFrame(() => { RAF = 0; if (PT && P2) rdSet(P2.z, P2.x, P2.y, PT.u, PT.v); }); }, {passive: false});
    const lift = e => { if (!PT || e.touches.length > 1) return; const fresh = PT.new; PT = null; P2 = null; ZT = Date.now(); if (fresh && RV.z <= 1.02) rdExit(); };
    document.addEventListener('touchend', lift, {passive: true}); document.addEventListener('touchcancel', lift, {passive: true});
    document.addEventListener('gesturestart', e => { if (e.target.closest && e.target.closest('#dvrr')) e.preventDefault(); });      // the phone's own page zoom stays out of it
    // one tap opens the part under it, a second tap within a moment zooms instead: to that spot, or back to the width of the screen
    document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('#dvrr')) return; e.stopPropagation(); e.preventDefault(); if (Date.now() - ZT < 350) return; const z = e.target.closest('.z'), x = e.clientX, y = e.clientY;
      if (TAP && Date.now() - TAP.t < 300 && Math.hypot(x - TAP.x, y - TAP.y) < 40) { clearTimeout(TAP.h); TAP = null; if (RV.on && RV.z > 1.01) { const [u, v] = at(x, y); return rdSet(1, x, y, u, v); } return rdEnter(2.5, x, y); }
      TAP = {t: Date.now(), x, y, h: setTimeout(() => { TAP = null; if (z) click({target: z, type: 'click', preventDefault() {}}); }, 280)}; }, true);
    document.addEventListener('scroll', e => { if (e.target && e.target.id === 'dvrr') { keep(); pageNo(); } }, true);
    window.addEventListener('scroll', () => { if (!RV.on && rg() && !top()) pageNo(); }, {passive: true});
    tplLoad().then(n => { if (n) redraw(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return {...core, html, report, dot, mark, days: () => Object.keys(load().days).filter(d => touched(ALL.days[d])), data: d => { DDR = d || null; FORM = undefined; if (d && d.prime) PRIME = d.prime; }, open: () => !!top(), close: () => { ST = []; PLUS = null; SH = null; drawPlus(); toast(''); paint(); }, section, restage, day: dayOf, put, cloud: CL, has: () => !!(DDR && DDR.tpl)};
})();
if (typeof module !== 'undefined') module.exports = VD;
