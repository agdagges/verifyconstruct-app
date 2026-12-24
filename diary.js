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
  function descOf(D, S) {      // the Description of Work as paragraphs: {t, b} or null for an empty line [D-1, D-2, R-1 to R-4]
    const c = contractors(D), out = [{t: `Contractor${c.includes(',') ? 's' : ''}: ${c}.${D.weather ? ` Weather was ${plain(D.weather).toLowerCase()}.` : ''}`}], items = colsOf(D);
    for (const i of items) { out.push(null, {t: taTitle(i) + ':', b: 1}); for (const l of String(i.text || '').split(/\n+/).map(s => s.trim()).filter(Boolean)) out.push({t: l}); }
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
      const name = taTitle(i) || 'Work item';
      if (on('loc') && (LOC.test(i.title) || LOC.test(i.hdr))) add('loc', i.id, `Location in the title: ${name}`);
      if (on('fit') && !fits(taHead(i))) add('fit', i.id, `Column header too long for its cell: ${taHead(i)}`);
      const t = String(i.text || ''); if (!plain(t)) { add('', i.id, `No description: ${name}`); continue; }
      if (!(i.own || {}).text && !plain(i.did)) add('', i.id, `What was done is not written: ${name}`);
      let m;
      if (on('elev') && (m = t.match(/\b(?:elev(?:ation)?s?\.?|EL\.?)\s*(?:of\s*)?\d[\d,.]*|(?<![+\d.])\b\d{3,4}\.\d{2}\b(?!\s*(?:'|′|ft|feet|"|″|CY|LF|SF|%))/i))) add('elev', i.id, `Elevation in the text: "${m[0]}" (${name})`);
      if (on('comp') && (m = t.match(/\d+\s*%\s*(?:relative\s+)?compaction|compact\w*\s+to\s+(?:at least\s+)?\d+\s*%|\d+\s*%\s+RC\b/i))) add('comp', i.id, `Compaction percentage: "${m[0]}" (${name})`);
      if (on('refs') && (m = t.match(/\bStd\.? (?:Specs?|Plans?)\b[^,.;]*|\bSP \d[\d-.]*|\bSection \d[\d-.]*|\bRSP [A-Z]\w*|\b(?!(?:I|SR|US|CCO|CO|RFI|EB|WB|NB|SB|TA|DS|RW|SW|MVP)-)[A-Z]{1,3}\d?-\d+[a-z]?\b(?! ?\+)/))) add('refs', i.id, `Reference in the text: "${m[0]}" (${name})`);
      if (on('stage') && (m = t.match(/\bStage \d+\b(?! ?[A-Z]\b)|\bnext (?:step|stage)\b|\bupcoming\b/i))) add('stage', i.id, `Stage or sequence in the text: "${m[0]}" (${name})`);
      const v = t.slice(t.search(/\bVerified\b/) < 0 ? t.length : t.search(/\bVerified\b/));
      if (on('ltrt') && (m = v.match(/\d[\d.]*\s*(?:'|ft)\s*(?:Lt|Rt)\b/))) add('ltrt', i.id, `Lt / Rt offset in the verified dimensions: "${m[0]}" (${name})`);
      if (on('insp') && (m = t.match(/\bInspector (?:observed|noted|witnessed|verified that)\b/i))) add('insp', i.id, `Inspector summary: "${m[0]}" (${name})`);
      if (i.flag) add('', i.id, `${i.flag}: ${name}`);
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
    return {day: D.day, no: D.no, start: D.start, stop: D.stop, weather: D.weather, heads: cols.map(taHead), rows: tableRows(D).slice(0, 32), desc: descOf(D, S), insp: D.insp, reg: D.reg, ot: D.ot, dt: D.dt, photos: photos || []};
  }
  // Start a day from another diary (user, 12/23/26: "copy same template format as previous diary"): shift, weather, crews and equipment, and the work
  // items' titles, column headers and references. Hours, tickets, photos and what was verified are that day's own and are never copied.
  function carry(D, from, pick) {
    const want = k => !pick || pick[k] !== 0;
    if (want('head')) { D.start = from.start || D.start; D.stop = from.stop || D.stop; D.weather = from.weather || D.weather; if (from.contractor && from.contractor !== PRIME) D.contractor = from.contractor; }
    const have = new Set(D.crews.flatMap(c => c.p.map(p => plain(p.n).toLowerCase()))), haveE = new Set(D.crews.flatMap(c => c.e.map(e => plain(e.x).toLowerCase())));
    for (const c of from.crews || []) { if (c.ta) continue; const p = want('crew') ? (c.p || []).filter(x => plain(x.n) && !have.has(plain(x.n).toLowerCase())).map(x => ({id: uid(), n: plain(x.n), tr: x.tr || '', h: {}})) : [], e = want('equip') ? (c.e || []).map(x => typeof x === 'string' ? x : x.x).filter(x => plain(x) && !haveE.has(plain(x).toLowerCase())).map(x => ({id: uid(), x: plain(x), at: 0})) : [];
      if (p.length || e.length) D.crews.push({id: uid(), name: c.name || '', ta: '', p, e}); }
    if (want('items')) (from.items || []).forEach((f, k) => { if (f.ta || /\(TA\)\s*$/.test(f.title || '')) return; const t = plain(f.title); if (!t) return;
      const mine = D.items.find(i => plain(i.title) === t || (f.src && i.src === f.src)), hdr = f.hdr || '';
      if (mine) { if (f.hdr || hdr) { mine.hdr = f.hdr || hdr; mine.own.hdr = 1; } if (f.src && mine.src === f.src && f.title) { mine.title = f.title; mine.own.title = 1; } if (!mine.prev && f.text) mine.prev = f.text; return; }
      D.items.push({id: uid(), src: '', title: t, hdr: hdr || headOf(t), own: {title: 1, hdr: 1}, ta: 0, cco: '', signed: 1, why: '', tk: [], rng: 'own', sta: '', did: '', text: '', prev: f.text || '', use: {}, refs: f.refs || '', ph: [], carried: 1}); });
    return D;
  }
  const core = {prime: p => { PRIME = p; }, fits, linesOf, crc32, unzip, zip, inflate, docx, readDocx, fileName, bare, bidOf, titleOf, headOf, planOf, ranges, whereOf, reqPlain, draft, refsOf, capOf, colsOf, tableRows, descOf, textOf, lint, sheetOf, carry, RULES, taTitle, taHead, contractors};
  if (typeof document === 'undefined') return core;

  // ================================================================ the screens
  const KEY = 'vc-diary-v1'; let ALL = null, DDR = null, SAVED = '';
  const load = () => { if (ALL) return ALL; try { ALL = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} if (!ALL || !ALL.days) ALL = {days: {}, set: {off: {}, custom: []}}; ALL.set = ALL.set || {}; ALL.set.off = ALL.set.off || {}; ALL.set.custom = ALL.set.custom || []; return ALL; };
  const keep = () => { try { const ks = Object.keys(ALL.days).filter(k => touched(ALL.days[k])); const t = JSON.stringify({days: Object.fromEntries(ks.map(k => [k, ALL.days[k]])), set: ALL.set}, (k, v) => k === 'rec' || k === 'rs' || k === 'wait' ? undefined : v); try { localStorage.setItem(KEY, t); } catch (e) {} bput('all', t).then(() => { SAVED = ''; }, () => { SAVED = 'This phone could not save the diary. Free some space.'; MSG = SAVED; MSGD = DAY; }); } catch (e) {} };      // every day is kept (user, 12/23/26: app data stays indefinitely); two copies on the phone
  const touched = D => D && (D.t || D.crews.length || D.items.some(i => !i.src || Object.keys(i.own || {}).length));
  // the day's blobs (ticket and equipment photos, the finished Word file) stay on this phone
  let dbp = null; const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('vc-diary', 1); r.onupgradeneeded = () => r.result.createObjectStore('b'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('b', mode), q = fn(t.objectStore('b')); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error); }); };
  const bget = k => tx('readonly', o => o.get(k)), bput = (k, v) => tx('readwrite', o => o.put(v, k)), bdel = k => tx('readwrite', o => o.delete(k)), URLS = {};
  const burl = async k => URLS[k] || (URLS[k] = URL.createObjectURL(await bget(k)));
  const iso = d => { const [m, dd, y] = d.split('/'); return `20${y}-${m}-${dd}`; }, cur = () => (VF.on() ? VF.state().cur : {}), clock = t => new Date(t).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
  const srcOf = i => { const [key, s] = String(i.src).split('|'); return {key, s: +s, it: ITEMS.find(x => x.key === key)}; };
  const noteOf = (day, key, s) => day === TODAY && typeof st === 'function' && st(key, s) ? st(key, s).note || '' : VF.on() ? VF.noteOf(iso(day), key, s) : '';
  const ticked = (day, key, s, k) => day === TODAY && typeof st === 'function' && st(key, s) ? !!st(key, s).c[k] : !!((cur()[`${iso(day)}|${key}|${s}|c:${k}`] || {}).v);
  const measured = (day, key, s, k) => day === TODAY && typeof st === 'function' && st(key, s) ? (st(key, s).m || {})[k] || '' : (cur()[`${iso(day)}|${key}|${s}|m:${k}`] || {}).v || '';
  function fresh(day) {
    const S = load().set, d = dParts(day), wk = d.dt.getDay(), no = DDR && DDR.days ? DDR.days[day] : '';
    return {day, v: 1, t: 0, no: no ? String(no) : '', start: (S.last || {}).start || '6:30am', stop: (S.last || {}).stop || '2:30pm', weather: (S.last || {}).weather || 'Sunny', contractor: '', insp: S.insp || (DDR && DDR.insp) || '', reg: '8 hours', ot: '', dt: '', items: [], crews: [], gone: {}, off: {}, wk};
  }
  const dupOf = ph => { const seen = new Set(), out = new Set(); for (const p of ph) { const k = `${p.at}|${String(p.where || '').split(' · ').pop().split(',')[0]}`; if (p.at && seen.has(k)) out.add(p.id); seen.add(k); } return out; };      // the same time and place twice: the second stays out
  function redraft(D, i) {      // what the app writes for a work item, wherever the inspector has not written his own
    const o = i.own || (i.own = {}), s = i.src ? srcOf(i) : null, it = s && s.it;
    if (it) {
      if (!o.title) i.title = titleOf(it, s.s); if (!o.hdr) i.hdr = headOf(taTitle(i));
      const r = ranges(it, i.ph.map(p => p.rec).filter(Boolean), noteOf(D.day, s.key, s.s)); i.rs = r; i.flag = r.flag || '';
      if (!['set', 'photos', 'plan', 'own'].includes(i.rng) || (i.rng !== 'own' && !r[i.rng])) i.rng = r.set ? 'set' : r.photos && / to /.test(r.photos) ? 'photos' : 'plan';
      if (i.rng !== 'own') i.sta = r[i.rng];
      if (!o.refs) i.refs = refsOf((it.refs || [])[s.s]);
      for (const [k] of ((it.checks || [])[s.s] || []).entries()) if (!(k in i.use) && ticked(D.day, s.key, s.s, k)) i.use[k] = 1;
    }
    if (s && !it) { if (!o.title) i.title = i.name || 'Work item'; if (!o.hdr) i.hdr = headOf(taTitle(i)); }
    if (!o.text) {
      const checks = it ? ((it.checks || [])[s.s] || []).map(([how, t], k) => i.use[k] === 1 ? reqPlain(how, t, measured(D.day, s.key, s.s, k)) : '').filter(Boolean) : [];
      i.text = draft({who: contractors(D).split(',')[0], did: i.did || (it ? `worked on ${plain(it.stages[s.s]).toLowerCase()}${sysOf(bare(it.title)) ? ' at ' + sysOf(bare(it.title)) : ''}` : i.sname ? `worked on ${plain(i.sname).toLowerCase()}` : ''), where: it ? whereOf(it, i.sta) : plain(i.sta), checks, ta: i.ta, signed: i.signed, why: i.why});
    }
    return i;
  }
  function sync(D) {      // the day's Item Stage cards become its work items; their photos follow the cards
    if (VF.on() && !VF.ready()) { for (const i of D.items) redraft(D, i); D.wait = D.wait || []; return D; }      // the record is still being read: the day stays as it is
    const cards = VF.on() ? VF.dayCards(D.day) : [], seen = new Set(); D.wait = [];
    for (const c of cards) {
      if (c.kind === 'rq') { D.wait.push({id: c.x.id, name: bare(c.x.item || ''), ph: c.l}); continue; } if (c.kind !== 'stage') continue;
      const src = `${c.item}|${c.stage}`; seen.add(src); if (D.gone[src]) continue;
      let i = D.items.find(x => x.src === src); if (!i) D.items.push(i = {id: uid(), src, name: bare(c.title), sname: c.sname || '', title: '', hdr: '', own: {}, ta: 0, cco: '', signed: 1, why: '', tk: [], rng: '', sta: '', did: '', text: '', use: {}, refs: '', ph: []});
      const dup = dupOf(c.ph), old = Object.fromEntries(i.ph.map(p => [p.id, p]));
      i.ph = c.ph.map(p => ({id: p.id, at: p.at, on: old[p.id] ? old[p.id].on : dup.has(p.id) ? 0 : 1, cap: old[p.id] && old[p.id].own ? old[p.id].cap : capOf(c.sname, bare(c.title)), own: old[p.id] ? old[p.id].own : 0, dup: dup.has(p.id) ? 1 : 0, rec: p}));
    }
    for (const w of D.wait) { const i = D.items.find(x => x.rq === w.id); if (i) { const old = Object.fromEntries(i.ph.map(p => [p.id, p])); i.ph = w.ph.map(p => ({id: p.id, at: p.at, on: old[p.id] ? old[p.id].on : 1, cap: old[p.id] ? old[p.id].cap : '', own: old[p.id] ? old[p.id].own : 0, rec: p})); } }
    D.wait = D.wait.filter(w => !D.items.some(x => x.rq === w.id) && !D.gone['rq|' + w.id]);
    D.items = D.items.filter(i => !i.src || seen.has(i.src) || Object.keys(i.own || {}).length || i.ta);
    for (const i of D.items) { if (i.src && !seen.has(i.src)) i.ph = []; redraft(D, i); }
    return D;
  }
  const dayOf = day => { const A = load(), D = A.days[day] || (A.days[day] = fresh(day)); if (!D.no && DDR && DDR.days && DDR.days[day]) D.no = String(DDR.days[day]); if (!D.insp && DDR && DDR.insp) D.insp = DDR.insp; D.gone = D.gone || {}; return sync(D); };
  const put = D => { D.t = Date.now(); load().days[D.day] = D; const S = ALL.set; S.last = {start: D.start, stop: D.stop, weather: D.weather}; S.insp = D.insp; keep(); };
  const strip = D => { const c = JSON.parse(JSON.stringify(D)); for (const i of c.items) for (const p of i.ph) delete p.rec; return c; };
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
#dvb{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 16px calc(28px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;max-width:720px;width:100%;margin:0 auto;box-sizing:border-box}#dvb>*{flex-shrink:0}
.dvh{font:600 18px/1.15 var(--display);letter-spacing:.02em;margin:6px 0 0;display:flex;justify-content:space-between;align-items:baseline;gap:8px}.dvh button,.dvk{background:none;border:0;padding:6px 0;font:inherit;font-size:14.5px;font-weight:600;color:var(--accent);cursor:pointer;min-height:36px}
.dvi{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:8px;padding:10px 12px;background:var(--card);min-height:44px;font:inherit;font-size:16px;color:var(--ink)}textarea.dvi{min-height:150px;line-height:1.45;resize:vertical}
.dvf{display:flex;flex-direction:column;gap:4px;font-size:13.5px;color:var(--muted);min-width:0}.dvg{display:grid;grid-template-columns:1fr 1fr;gap:8px}.dvg3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.dvc{display:flex;gap:6px;flex-wrap:wrap}.dvc button{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:7px 12px;font:inherit;font-size:14.5px;color:inherit;cursor:pointer;min-height:38px}.dvc button[aria-pressed="true"]{background:var(--btn);color:#fff;border-color:var(--btn)}
.dvst button,.dvst span{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:7px 12px;font-size:14px;min-height:38px;box-sizing:border-box;color:var(--muted)}.dvst .y{color:var(--ok);border-color:var(--ok);font-weight:600}
.dvo{display:grid;gap:8px}.dvo button{border:1px solid var(--line);background:var(--card);border-radius:8px;padding:8px 10px;font:inherit;color:inherit;cursor:pointer;text-align:center;min-height:52px;line-height:1.3;font-variant-numeric:tabular-nums}.dvo button b{display:block;font-weight:600}.dvo button[aria-pressed="true"]{background:var(--btn);color:#fff;border-color:var(--btn)}
.dvx{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;font-size:15px;line-height:1.4;cursor:pointer}.dvx input{width:24px;height:24px;margin:0;flex:none;accent-color:#1f7a4d}.dvx.no span{color:var(--muted)}
.dvp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.dvp figure{margin:0;position:relative}.dvp img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:8px;background:var(--line);display:block}.dvp .off img{opacity:.35}
.dvp button{position:absolute;top:5px;right:5px;width:30px;height:30px;border-radius:50%;border:2px solid #fff;background:#1f7a4d;color:#fff;font-size:16px;line-height:1;cursor:pointer;padding:0}.dvp .off button{background:#5d6b7a}.dvp figcaption{font-size:12px;color:var(--muted);padding-top:2px}
.dvw{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 12px}.dvw .dvi{min-height:40px;padding:7px 10px}.dvw select{flex:none;width:auto;font-size:14.5px}.dvw .x{flex:none;width:40px;height:40px;border:0;background:none;color:var(--muted);font-size:20px;cursor:pointer}.dvw small{flex:none;color:var(--muted);font-size:13px;font-variant-numeric:tabular-nums}
.dvhr{display:grid;grid-template-columns:1fr 76px;gap:8px;align-items:center;padding:4px 12px 8px;font-size:14px}.dvhr input{min-height:38px;padding:6px 8px;text-align:center}
.dvtb{border-collapse:collapse;width:100%;font-size:11.5px;table-layout:fixed;background:#fff;color:#111}.dvtb td{border:1px solid #333;height:17px;padding:0 3px;overflow:hidden;white-space:nowrap;text-overflow:clip;text-align:center}.dvtb td.l{text-align:left}.dvtb .v td{height:124px;vertical-align:bottom;padding:3px 0;white-space:normal}.dvtb .v span{display:inline-block;writing-mode:vertical-rl;transform:rotate(180deg);white-space:normal;height:118px;line-height:1.1;text-align:left;font-size:10.5px}.dvtb .ta{background:#fbe9dc}
.dvpg{background:#fff;color:#111;border:1px solid var(--line);border-radius:6px;padding:12px;font-size:13.5px;line-height:1.45;overflow-wrap:anywhere}.dvpg p{margin:0}.dvpg p.g{height:.8em}
.dvlint{display:flex;gap:9px;align-items:flex-start;padding:10px 12px;font-size:14.5px;line-height:1.35;width:100%;box-sizing:border-box;background:none;border:0;font:inherit;color:inherit;text-align:left;cursor:pointer}.dvlint i{flex:none;font-style:normal;font-weight:700;color:var(--accent)}.dvlint.ok i{color:var(--ok)}
.dvbig{position:fixed;inset:0;z-index:30;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding-bottom:env(safe-area-inset-bottom)}.dvbig img{max-width:100%;max-height:82%;min-height:0}.dvbig .btn{background:#fff;color:#111;justify-content:center;min-width:240px}.dt b.dd{background:none;border:1.5px solid var(--navy);border-radius:2px;box-sizing:border-box}.dt b.dm{background:var(--navy);border-radius:2px}.cd[aria-pressed="true"] .dt b.dd{border-color:#fff;box-shadow:none}
@media (prefers-color-scheme:dark){.dt b.dd{border-color:#9fc0e6}.dt b.dm{background:#9fc0e6}}`;
  let ST = [], BUSY = '', MSG = '', MSGD = '', OUT = null;      // ST = the screens open over the app, the last one showing; OUT = the Word file just made {day, file}
  const top = () => ST[ST.length - 1] || null, D0 = () => dayOf(top() ? top().day : DAY);
  const btn = (a, label, cls, more) => `<button type="button" class="btn ${cls || ''}" data-a="${a}"${more || ''}>${label}</button>`;
  const fld = (label, f, v, more) => `<label class="dvf">${label}<input class="dvi" data-f="${f}" value="${esc(v == null ? '' : v)}"${more || ''}></label>`;
  const thumb = id => `<img class="dvt" data-ph="${esc(id)}" alt="">`;
  // Diary Input on the Daily Diary tab (index.html drawWork): one row per part of the diary, nothing explained
  function html(day) {
    const D = dayOf(day), items = colsOf(D), names = D.crews.reduce((n, c) => n + c.p.length, 0), eq = D.crews.reduce((n, c) => n + c.e.length, 0), ta = items.filter(i => i.ta), wd = dParts(day).dt.toLocaleDateString('en-US', {weekday: 'short'});
    let h = `<button type="button" class="dvr" data-a="head"><span class="m"><b>${D.no ? 'Report No. ' + esc(D.no) : 'Report No.'} · ${wd}</b><small>${esc(D.start)} to ${esc(D.stop)} · ${esc(D.weather)}</small></span><span class="go">Edit</span></button>`;
    h += `<div class="dvl">${items.map(i => { const n = i.ph.filter(p => p.on).length, f = i.flag || (i.rs && i.rs.out ? 'Photo outside the plan limits' : ''); return `<button type="button" class="dvr" data-a="item" data-id="${i.id}">${i.ph[0] ? thumb(i.ph[0].id) : ''}<span class="m"><b>${esc(taTitle(i) || 'Work item')}</b>${f ? `<small class="flag">${esc(f)}</small>` : n ? `<small>${plural(n, 'photo')}</small>` : ''}</span></button>`; }).join('')}<button type="button" class="dvr" data-a="additem"><span class="go">+ Add work</span></button></div>`;
    for (const w of D.wait) h += `<button type="button" class="dvr" data-a="take" data-id="${esc(w.id)}">${w.ph[0] ? thumb(w.ph[0].id) : ''}<span class="m"><b>Photos not in the diary yet</b><small>${plural(w.ph.length, 'photo')} · ${clock(w.ph[0].at)}${w.ph.length > 1 ? ' to ' + clock(w.ph[w.ph.length - 1].at) : ''}${w.name ? ' · ' + esc(w.name) : ''}</small></span><span class="go">Add</span></button>`;
    h += `<button type="button" class="dvr" data-a="crew"><span class="m"><b>Crew</b>${names ? `<small>${plural(names, 'name')}</small>` : ''}</span><span class="go">${names ? 'Edit' : 'Add'}</span></button>`;
    h += `<button type="button" class="dvr" data-a="equip"><span class="m"><b>Equipment</b>${eq ? `<small>${eq} listed</small>` : ''}</span><span class="go">${eq ? 'Edit' : 'Add'}</span></button>`;
    h += `<button type="button" class="dvr" data-a="ticket"><span class="m"><b>Extra work</b>${ta.length ? `<small>${esc(ta.map(taTitle).join(' · '))}</small>` : ''}</span><span class="go">Add ticket</span></button>`;
    return h;
  }
  // The section beside it, Diary Report (user, 12/23/26: "Put the diary template, diary report generation, and instructions on a seperate section"): the form as it fills, what is filled in, the instructions, the Word file
  function report(day) {
    const D = dayOf(day), S = load().set, names = D.crews.some(c => c.p.some(p => plain(p.n))), eq = D.crews.some(c => c.e.some(e => plain(e.x)));
    const parts = [['head', 'Report', !!plain(D.no)], [D.items.length ? '' : 'additem', 'Work', D.items.length > 0 && D.items.every(i => plain(i.text) && (i.own.text || plain(i.did)))], ['crew', 'Crew', names], ['equip', 'Equipment', eq], ['', 'Photos', D.items.some(i => i.ph.some(p => p.on))]];
    return `<div class="dvh" style="margin-top:0">Template<button type="button" data-a="same">Same as previous diary</button></div>` +
      `<div class="dvc dvst">${parts.map(([a, t, ok]) => a ? `<button type="button" data-a="${a}" class="${ok ? 'y' : ''}">${ok ? '✓ ' : ''}${t}</button>` : `<span class="${ok ? 'y' : ''}">${ok ? '✓ ' : ''}${t}</span>`).join('')}</div>` + formHTML(D) +
      `<div class="dvh">Instructions<button type="button" data-a="rules">Add or remove</button></div>` + checkHTML(D) + `<div class="dvh">Diary report</div>` + makeHTML(D);
  }
  const dot = day => { const D = load().days[day]; return !D || !touched(D) ? '' : `<b class="${D.made && D.made >= D.t ? 'dm' : 'dd'}"></b>`; };      // on the calendar: a diary started (outline) or made (filled)
  const mark = day => { const D = load().days[day]; return !D || !touched(D) ? '' : D.made && D.made >= D.t ? 'diary made' : 'diary started'; };
  const seg = (f, cur, list) => `<div class="dvc" role="group">${list.map(([v, t]) => `<button type="button" data-a="set" data-f="${f}" data-v="${esc(v)}" aria-pressed="${cur === v}">${esc(t)}</button>`).join('')}</div>`;
  function screen(s, D) {
    const it = s.id && D.items.find(i => i.id === s.id);
    if (s.k === 'head') return ['Report', `<div class="dvg">${fld('Report No.', 'D.no', D.no, ' inputmode="numeric"')}${fld('Inspector', 'D.insp', D.insp)}</div><div class="dvg">${fld('Shift start', 'D.start', D.start)}${fld('Shift stop', 'D.stop', D.stop)}</div>
      <div class="dvh">Weather</div>${seg('D.weather', D.weather, ['Sunny', 'Clear', 'Cloudy', 'Windy', 'Rain'].map(w => [w, w]))}${fld('', 'D.weather', D.weather, ' aria-label="Weather"')}
      <div class="dvh">Inspector hours</div><div class="dvg3">${fld('Reg', 'D.reg', D.reg)}${fld('OT', 'D.ot', D.ot)}${fld('DT', 'D.dt', D.dt)}</div>${fld('Contractor(s)', 'D.contractor', D.contractor, ` placeholder="${esc(contractors({...D, contractor: ''}))}"`)}`];
    if (s.k === 'item' && it) return [it.ta ? 'Extra work' : 'Work item', itemHTML(D, it)];
    if (s.k === 'crew') return ['Crew', crewHTML(D)];
    if (s.k === 'equip') return ['Equipment', equipHTML(D)];
    if (s.k === 'add') return ['Add work', addHTML(D)];
    if (s.k === 'same') return ['Same as previous diary', sameHTML(D)];
    if (s.k === 'rules') return ['Instructions', rulesHTML()];
    return ['Diary', ''];
  }
  function itemHTML(D, i) {
    const s = i.src ? srcOf(i) : null, it = s && s.it, r = i.rs || {}, opts = it ? [['set', 'Limits set', r.set], ['photos', 'Photos', r.photos], ['plan', 'Plan', r.plan]].filter(o => o[2]) : [];
    let h = fld('Title', 'i.title', i.title) + fld('Column header', 'i.hdr', i.hdr, ` maxlength="46"`);
    h += `<label class="dvx" style="padding:4px 0"><input type="checkbox" data-a="ta"${i.ta ? ' checked' : ''}><span><b style="font-weight:600">Extra work ticket (TA)</b></span></label>`;
    if (i.ta) h += `<div class="dvg">${fld('CCO no.', 'i.cco', i.cco, ' inputmode="numeric"')}<label class="dvf">Inspector signature${seg('i.signed', i.signed ? '1' : '0', [['1', 'Signed'], ['0', 'Not signed']])}</label></div><label class="dvf">Why it was extra work (the ticket's description)<textarea class="dvi" data-f="i.why" style="min-height:90px">${esc(i.why)}</textarea></label>
      <div class="dvh">Ticket<button type="button" data-a="tk">Photograph</button></div><div class="dvp">${i.tk.map(k => `<figure><img data-b="${esc(k)}" alt="Extra work ticket" data-a="big"><button type="button" data-a="tkx" data-v="${esc(k)}" aria-label="Remove the ticket photo" style="background:#5d6b7a">×</button></figure>`).join('')}</div>
      <div class="dvh">Ticket crew and hours<button type="button" data-a="tcrew">${D.crews.some(c => c.ta === i.id) ? 'Edit' : 'Add'}</button></div>${D.crews.filter(c => c.ta === i.id).map(c => `<div class="dvs">${esc(c.p.map(p => `${p.n} ${p.h[i.id] || ''}`.trim()).join(' · '))}</div>`).join('')}`;
    h += `<div class="dvh">Station range</div>`;
    if (opts.length) h += `<div class="dvo" style="grid-template-columns:repeat(${opts.length},minmax(0,1fr))">${opts.map(([k, t, v]) => `<button type="button" data-a="rng" data-v="${k}" aria-pressed="${i.rng === k}"><b>${t}</b>${esc(v.replace(/^"[^"]*"\s*/, ''))}</button>`).join('')}</div>`;
    h += `<input class="dvi" data-f="i.sta" value="${esc(i.sta)}" aria-label="Station range" placeholder='"A" 198+84 to 201+10'>` + (i.flag ? `<span class="dvflag">${esc(i.flag)}</span>` : '');
    h += fld('What was done', 'i.did', i.did, ` placeholder="${it ? esc('placed … with …') : ''}"`);
    h += `<div class="dvh">Description of Work<button type="button" data-a="again"${i.own.text ? '' : ' hidden'}>Draft again</button></div><textarea class="dvi" data-f="i.text" id="dvtext">${esc(i.text)}</textarea>`;
    if (i.prev) h += `<details><summary class="dvk">Previous diary's text</summary><div class="dvs" style="padding:4px 0 6px">${esc(i.prev)}</div>${btn('useprev', 'Use this text', 'alt sm')}</details>`;
    if (it && ((it.checks || [])[s.s] || []).length) h += `<div class="dvh">Verified</div><div class="dvl">${it.checks[s.s].map(([how, t], k) => `<label class="dvx${i.use[k] === 1 ? '' : ' no'}"><input type="checkbox" data-a="use" data-v="${k}"${i.use[k] === 1 ? ' checked' : ''}><span>${esc(sent(reqPlain(how, t, measured(D.day, s.key, s.s, k))))}</span></label>`).join('')}</div>`;
    h += `<label class="dvf">References<textarea class="dvi" data-f="i.refs" style="min-height:70px">${esc(i.refs)}</textarea></label>`;
    if (i.ph.length) h += `<div class="dvh">Photos<span class="dvs">${i.ph.filter(p => p.on).length} of ${i.ph.length} in the diary</span></div><div class="dvp">${i.ph.map(p => `<figure class="${p.on ? '' : 'off'}"><img data-ph="${esc(p.id)}" alt="Field photo" data-a="bigp" data-v="${esc(p.id)}"><button type="button" data-a="pon" data-v="${esc(p.id)}" aria-pressed="${!!p.on}" aria-label="${p.on ? 'In the diary' : 'Left out'}">${p.on ? '✓' : '–'}</button><figcaption>${clock(p.at)}${p.dup && !p.on ? ' · same as the one before' : ''}</figcaption></figure>`).join('')}</div>
      ${i.ph.filter(p => p.on).map(p => `<div class="dvw" style="padding:0"><span data-wrap>${thumb(p.id)}</span><input class="dvi" data-f="cap" data-v="${esc(p.id)}" value="${esc(p.cap)}" aria-label="Caption" placeholder="Caption, 3 to 8 words"></div>`).join('')}`;
    return h + `<div class="row" style="margin-top:8px">${btn('up', 'Move up', 'alt sm')}${btn('drop', 'Remove from the diary', 'alt sm')}</div>`;
  }
  const person = (c, p, D, tacol) => `<div class="dvw"><input class="dvi" data-f="p.n" data-c="${c.id}" data-v="${p.id}" value="${esc(p.n)}" placeholder="Name" aria-label="Name" autocapitalize="words"><select class="dvi" data-f="p.tr" data-c="${c.id}" data-v="${p.id}" aria-label="Trade">${['', ...TRADES, ...(p.tr && !TRADES.includes(p.tr) ? [p.tr] : [])].map(t => `<option${t === p.tr ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${tacol ? `<input class="dvi" style="width:64px;flex:none;text-align:center" data-f="p.h" data-c="${c.id}" data-v="${p.id}" data-i="${tacol}" value="${esc(p.h[tacol] || '')}" inputmode="decimal" placeholder="h" aria-label="Hours">` : `<button type="button" class="x" data-a="ph" data-c="${c.id}" data-v="${p.id}" aria-label="Hours" style="font-size:15px">h</button>`}<button type="button" class="x" data-a="px" data-c="${c.id}" data-v="${p.id}" aria-label="Remove">×</button></div>` +
    (top() && top().hr === p.id ? colsOf(D).slice(0, 7).map(i => `<div class="dvhr"><span>${esc(taHead(i) || taTitle(i))}</span><input class="dvi" data-f="p.h" data-c="${c.id}" data-v="${p.id}" data-i="${i.id}" value="${esc(p.h[i.id] || '')}" inputmode="decimal" aria-label="Hours"></div>`).join('') : '');
  function crewHTML(D) {
    const s = top(), only = s.ta, R = roster(D), list = D.crews.filter(c => only ? c.ta === only : true);
    let h = only ? '' : `${btn('samecrew', 'Same as last diary', '', ' style="justify-content:center"')}<div class="dvg">${btn('word', 'From a Word diary', 'alt', ' style="justify-content:center"')}${btn('crewadd', '+ Crew', 'alt', ' style="justify-content:center"')}</div>`;
    for (const c of list) { const t = c.ta && D.items.find(i => i.id === c.ta);
      h += `${t ? `<div class="dvh">${esc(taTitle(t) || 'Extra work')}</div>` : ''}<div class="dvl"><div class="dvw"><input class="dvi" data-f="c.name" data-c="${c.id}" value="${esc(c.name)}" placeholder="Contractor or crew" aria-label="Contractor or crew" style="font-weight:600"><button type="button" class="x" data-a="cx" data-c="${c.id}" aria-label="Remove the crew">×</button></div>${c.p.map(p => person(c, p, D, c.ta)).join('')}<button type="button" class="dvr" data-a="padd" data-c="${c.id}"><span class="go">+ Name</span></button></div>`;
      if (c.ta) h += `<div class="dvl">${c.e.map(e => `<div class="dvw"><input class="dvi" data-f="e.x" data-c="${c.id}" data-v="${e.id}" value="${esc(e.x)}" placeholder="Type, make, unit no." aria-label="Equipment on the ticket"><button type="button" class="x" data-a="ex" data-c="${c.id}" data-v="${e.id}" aria-label="Remove">×</button></div>`).join('')}<button type="button" class="dvr" data-a="eadd" data-c="${c.id}"><span class="go">+ Equipment on the ticket</span></button></div>`; }
    if (R.p.length && list.length) h += `<span class="dvs">From past diaries</span><div class="dvc">${R.p.map(p => `<button type="button" data-a="pick" data-v="${esc(p.n)}" data-t="${esc(p.tr || '')}">${esc(p.n)}</button>`).join('')}</div>`;
    return h;
  }
  function equipHTML(D) {
    const R = roster(D), all = D.items.flatMap(i => i.ph).sort((a, b) => a.at - b.at), seen = new Set(), ph = all.filter(p => !seen.has(p.id) && seen.add(p.id));
    let h = btn('eshot', 'Equipment photo', '', ' style="justify-content:center"');
    if (ph.length) h += `<div class="dvh">${D.day === TODAY ? "Today's" : 'The day\'s'} photos</div><div class="dvp" style="grid-template-columns:repeat(4,minmax(0,1fr))">${ph.map(p => `<figure><img data-ph="${esc(p.id)}" alt="Field photo" data-a="bige" data-v="${esc(p.id)}"><figcaption>${clock(p.at)}</figcaption></figure>`).join('')}</div>`;
    if (!D.crews.length) D.crews.push({id: uid(), name: '', ta: '', p: [], e: []});
    for (const c of D.crews) { const eq = [...c.e].sort((a, b) => (a.at || 9e15) - (b.at || 9e15));
      h += `<div class="dvh">${esc(c.name || (D.crews.length > 1 ? 'Crew' : 'Equipment used'))}</div><div class="dvl">${eq.map(e => `<div class="dvw">${e.ph ? `<img class="dvt" data-b="${esc(e.ph)}" data-a="big" alt="Equipment photo">` : ''}<input class="dvi" data-f="e.x" data-c="${c.id}" data-v="${e.id}" value="${esc(e.x)}" placeholder="Type, make, unit no." aria-label="Equipment"><small>${e.at ? clock(e.at) : ''}</small><button type="button" class="x" data-a="ex" data-c="${c.id}" data-v="${e.id}" aria-label="Remove">×</button></div>`).join('')}<button type="button" class="dvr" data-a="eadd" data-c="${c.id}"><span class="go">+ Add</span></button></div>`; }
    if (R.e.length) h += `<span class="dvs">From past diaries</span><div class="dvc">${R.e.map(x => `<button type="button" data-a="epick" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
    return h;
  }
  function addHTML(D) {
    const rows = ((DAYS.find(x => x.date === D.day) || {}).rows || []).filter(r => !D.items.some(i => plain(i.title) === plain(r.feature || r.work))), q = top().q || '';
    return fld('Bid item number or your own title', 'q', q, ' id="dvq" autocapitalize="words"') + `<div id="dvsug" style="display:flex;flex-direction:column">${sug(q)}</div>` + btn('new', 'Add', '', ' style="justify-content:center"') +
      (rows.length ? `<div class="dvh">The day's activities</div><div class="dvl">${rows.map((r, k) => `<button type="button" class="dvr" data-a="newact" data-v="${k}"><span class="m"><b>${esc(r.feature || r.work)}</b><small>${esc((r.sta || []).join(' · '))}</small></span></button>`).join('')}</div>` : '');
  }
  const sug = q => { q = String(q).trim(); const bid = /^\d+$/.test(q) && DDR && DDR.bids && DDR.bids[q]; return bid ? btn('newbid', `${q} – ${esc(bid[0])}`, 'alt', ` data-v="${esc(q)}" style="justify-content:center"`) : ''; };      // a bid item number typed: its title offered [I-2]
  function sameHTML(D) {
    const p = prevDay(D.day);
    const c = top().c || (top().c = {head: 1, crew: 1, equip: 1, items: 1});
    return `<div class="dvl">${[['head', 'Shift hours and weather'], ['crew', 'Crew'], ['equip', 'Equipment'], ['items', 'Work items: titles, column headers, references']].map(([k, t]) => `<label class="dvx"><input type="checkbox" data-a="cpick" data-v="${k}"${c[k] ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>` +
      (p ? btn('carry', `Copy from the diary of ${p}`, '', ` data-v="${p}" style="justify-content:center"`) : '') + btn('word', 'Copy from a Word diary', p ? 'alt' : '', ' style="justify-content:center"');
  }
  function rulesHTML() {
    const S = load().set;
    return `<div class="dvl">${RULES.map(([id, t]) => `<label class="dvx${S.off[id] ? ' no' : ''}"><input type="checkbox" data-a="rule" data-v="${id}"${S.off[id] ? '' : ' checked'}><span>${esc(t)}</span></label>`).join('')}</div>
      <div class="dvh">Your instructions</div><div class="dvl">${S.custom.map(c => `<div class="dvw"><input type="checkbox" data-a="crule" data-v="${c.id}"${c.on === 0 ? '' : ' checked'} aria-label="In use" style="width:24px;height:24px;flex:none;accent-color:#1f7a4d"><input class="dvi" data-f="rule" data-v="${c.id}" value="${esc(c.t)}" aria-label="Instruction"><button type="button" class="x" data-a="rulex" data-v="${c.id}" aria-label="Remove">×</button></div>`).join('')}<button type="button" class="dvr" data-a="ruleadd"><span class="go">+ Add instruction</span></button></div>`;
  }
  function formHTML(D) {      // the form with what is filled in; a tap on a part opens where it is filled in
    const S = load().set, cols = colsOf(D).slice(0, 7), rows = tableRows(D), n = D.items.reduce((s, i) => s + i.ph.filter(p => p.on).length, 0);
    return `<div class="dvpg"><div data-a="head" style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;cursor:pointer"><b>Daily Report</b><span>No. ${esc(D.no)} · ${esc(D.day)}<br>${esc(D.start)} to ${esc(D.stop)}</span></div>
      <table class="dvtb" data-a="crew" style="cursor:pointer"><colgroup><col style="width:17%"><col style="width:24%">${cols.map(() => '<col style="width:7%">').join('')}<col></colgroup><tr class="v"><td class="l">Trade</td><td class="l">Name</td>${cols.map(i => `<td class="${i.ta ? 'ta' : ''}"><span>${esc(taHead(i))}</span></td>`).join('')}<td class="l">Equipment · ${esc(D.weather)}</td></tr>
      ${(rows.length ? rows : [{tr: '', n: '', h: [], e: ''}, {tr: '', n: '', h: [], e: ''}]).map(r => `<tr><td class="l">${esc(r.tr)}</td><td class="l">${esc(r.n)}</td>${cols.map((i, k) => `<td class="${i.ta ? 'ta' : ''}">${esc(r.h[k] || '')}</td>`).join('')}<td class="l">${esc(r.e)}</td></tr>`).join('')}</table>
      <div style="border-top:1px solid #333;margin-top:10px;padding-top:8px"><b>Description of Work</b></div>${descOf(D, S).map(l => l ? `<p${l.b ? ' style="font-weight:700"' : ''}>${esc(l.t)}</p>` : '<p class="g"></p>').join('')}
      <div style="border-top:1px solid #333;margin-top:10px;padding-top:8px">${esc(D.insp)} · Reg ${esc(D.reg)}${D.ot ? ' · OT ' + esc(D.ot) : ''}${D.dt ? ' · DT ' + esc(D.dt) : ''}<br>Daily Site Pictures · ${n}</div></div>`;
  }
  function checkHTML(D) {      // what does not follow the instructions that are on; a tap opens the place
    const S = load().set, L = lint(D, S), own = S.custom.filter(c => c.on !== 0 && plain(c.t));
    return `<div class="dvl">${L.length ? L.map(l => `<button type="button" class="dvlint" data-a="${l.at ? 'item' : l.id === 'hours' ? 'crew' : 'head'}" data-id="${l.at}"><i>!</i><span>${esc(l.what)}</span></button>`).join('') : '<div class="dvlint ok"><i>✓</i><span>Follows your instructions</span></div>'}${own.map(c => `<div class="dvlint"><i style="color:var(--muted)">·</i><span>${esc(c.t)}</span></div>`).join('')}</div>`;
  }
  function makeHTML(D) {
    const ready = OUT && OUT.day === D.day && OUT.at >= D.t, msg = MSGD === D.day ? MSG : '';
    return `<p class="dvs" id="dvmsg" role="status" aria-live="polite" style="margin:0">${esc(msg)}</p>` + (ready ? btn('send', 'Send or open in Word', '', ' style="justify-content:center"') + `<a class="btn alt" id="dvdl" style="justify-content:center" download="${esc(OUT.name)}" href="${OUT.url}">Save ${esc(OUT.name)}</a>` : btn('word1', BUSY || 'Make the Word diary', '', ` style="justify-content:center"${BUSY ? ' disabled' : ''}`)) +
      btn('copy', 'Copy the text', 'alt', ' style="justify-content:center"') + `<textarea id="dvcopy" class="sr" readonly aria-hidden="true" tabindex="-1"></textarea>`;
  }
  async function pics(root) { if (!root) return; if (VF.on()) VF.thumbs(root); for (const im of root.querySelectorAll('img[data-b]:not([src])')) try { im.src = await burl(im.dataset.b); } catch (e) {} }
  function paint(keepY) {
    const el = $('dv'), s = top(); if (!s) { el.hidden = true; if (typeof drawWork === 'function') drawWork(); return; }
    const D = D0(), [t, body] = screen(s, D), b = $('dvb'), y = b.scrollTop; $('dvtitle').textContent = t; b.innerHTML = body; el.hidden = false; b.scrollTop = keepY ? y : 0; pics(b);
  }
  const open = (k, a) => { ST.push({k, day: top() ? top().day : DAY, ...(a || {})}); MSG = ''; paint(); };
  const back = () => { ST.pop(); MSG = ''; paint(); };
  const section = () => { const e = document.getElementById('dsec'); if (e) pics(e); };

  // ---- photos: upright 3:4, 900 x 1200; a tall photo is trimmed at the bottom only, so the station at its top left stays; a wide one goes in whole [P-1, P-6]
  async function fit34(blob) {
    const im = await new Promise((res, rej) => { const i = new Image(), u = URL.createObjectURL(blob); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('A photo could not be read.')); }; i.src = u; });
    const W = 900, H = 1200, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    const w = im.naturalWidth, h = im.naturalHeight; if (h / w >= H / W) x.drawImage(im, 0, 0, w, w * H / W, 0, 0, W, H); else { const hh = W * h / w; x.drawImage(im, 0, 0, w, h, 0, (H - hh) / 2, W, hh); }
    const out = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.85)); return new Uint8Array(await out.arrayBuffer());
  }
  async function photoBytes(id) { const tmp = document.createElement('div'); tmp.innerHTML = `<img data-ph="${esc(id)}">`; await VF.thumbs(tmp); const im = tmp.firstChild; if (!im.src) throw new Error('A photo needs signal to load. Try again with signal.'); return fit34(await (await fetch(im.src)).blob()); }
  async function makeWord(D) {
    if (!DDR || !DDR.tpl) throw new Error('The diary form is not on this phone yet. Open the app once with signal.');
    const list = []; for (const i of colsOf(D)) for (const p of i.ph.filter(p => p.on)) list.push({id: p.id, cap: plain(p.cap)});
    const photos = []; for (const [k, p] of list.entries()) { BUSY = `Photo ${k + 1} of ${list.length}`; const b = document.querySelector('[data-a="word1"]'); if (b) b.textContent = BUSY; photos.push({jpeg: await photoBytes(p.id), cap: p.cap}); }
    return docx(DDR.tpl, sheetOf(D, photos, load().set));
  }
  const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  function pickFile(accept, capture, many) { return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (capture) i.capture = 'environment'; if (many) i.multiple = true; i.style.display = 'none'; document.body.appendChild(i); i.onchange = () => { res([...i.files]); i.remove(); }; i.addEventListener('cancel', () => { res([]); i.remove(); }); i.click(); }); }
  async function snap() { const [f] = await pickFile('image/*', true); if (!f) return null; const url = typeof shrink === 'function' ? await shrink(f, 2000) : URL.createObjectURL(f), id = 'dv-' + uid() + Date.now().toString(36); await bput(id, await (await fetch(url)).blob()); return {id, at: f.lastModified && Date.now() - f.lastModified < 6e5 ? f.lastModified : Date.now()}; }
  const crewFor = (D, id) => D.crews.find(c => c.id === id), mainCrew = D => D.crews.find(c => !c.ta) || (D.crews.push({id: uid(), name: '', ta: '', p: [], e: []}), D.crews[D.crews.length - 1]);
  function big(src, label, fn) {      // a photo large; with a label, one button under it (equipment read off a field photo takes the photo's time)
    const d = document.createElement('div'); d.className = 'dvbig'; d.innerHTML = `<img alt="Photo" src="${src}">` + (label ? `<button type="button" class="btn">${esc(label)}</button>` : ''); d.onclick = e => { d.remove(); if (fn && e.target.tagName === 'BUTTON') fn(); }; document.body.appendChild(d); }

  async function act(a, x, el) {
    const s = top(), D = D0(), it = s && s.id ? D.items.find(i => i.id === s.id) : null, done = (y) => { put(D); paint(y !== 0); };
    if (a === 'back') return back();
    if (['head', 'crew', 'equip', 'rules'].includes(a)) return open(a);
    if (a === 'item') return x.id ? open('item', {id: x.id}) : open('head');
    if (a === 'additem') return open('add');
    if (a === 'same') return open('same');
    if (a === 'set') { const [o, f] = x.f.split('.'); if (o === 'D') D[f] = x.v; else if (it) { it[f] = f === 'signed' ? +x.v : x.v; redraft(D, it); } return done(); }
    if (a === 'ticket') { const id = uid(); D.items.push({id, src: '', title: '', hdr: '', own: {title: 1}, ta: 1, cco: '', signed: 1, why: '', tk: [], rng: 'own', sta: '', did: '', text: '', use: {}, refs: '', ph: []}); put(D); return open('item', {id}); }
    if (a === 'take') { const w = D.wait.find(q => q.id === x.id); if (!w) return; const id = uid(), t = w.name || 'Work item'; D.items.push({id, src: '', rq: w.id, title: t, hdr: headOf(t), own: {title: 1, hdr: 1}, ta: 0, cco: '', signed: 1, why: '', tk: [], rng: 'own', sta: '', did: '', text: '', use: {}, refs: '', ph: []}); put(D); return open('item', {id}); }
    if (a === 'new' || a === 'newbid' || a === 'newact') { let t = (s.q || '').trim(), sta = '', refs = '';
      if (a === 'newbid') t = `${x.v} – ${DDR.bids[x.v][0]}`;
      if (a === 'newact') { const r = ((DAYS.find(d => d.date === D.day) || {}).rows || []).filter(r => !D.items.some(i => plain(i.title) === plain(r.feature || r.work)))[+x.v]; if (!r) return; t = bare(r.feature || r.work); sta = plain((r.sta || []).join('; ')); }
      if (!t) { const q = $('dvq'); return q && q.focus(); } const id = uid(); D.items.push({id, src: '', title: t, hdr: headOf(t), own: {title: 1, hdr: 1}, ta: 0, cco: '', signed: 1, why: '', tk: [], rng: 'own', sta, did: '', text: '', use: {}, refs, ph: []}); put(D); ST.pop(); return open('item', {id}); }
    if (a === 'cpick') { s.c[x.v] = el.checked ? 1 : 0; return; }
    if (a === 'carry') { carry(D, strip(load().days[x.v]), s.c); put(D); ST.pop(); return paint(); }
    if (a === 'word') { const [f] = await pickFile('.docx,' + MIME); if (!f) return; try { const o = await readDocx(new Uint8Array(await f.arrayBuffer())); if (s.k === 'crew') carry(D, {crews: o.crews}, {head: 0, equip: 0, items: 0}); else carry(D, o, s.c); put(D); if (s.k === 'same') ST.pop(); paint(); } catch (e) { MSG = e.message; alert(e.message); } return; }
    if (a === 'samecrew') { const p = prevDay(D.day); if (!p) return act('word', x, el); carry(D, {crews: strip(load().days[p]).crews}, {head: 0, equip: 0, items: 0}); return done(); }
    if (a === 'crewadd') { D.crews.push({id: uid(), name: '', ta: '', p: [{id: uid(), n: '', tr: 'Foreman', h: {}}], e: []}); return done(); }
    if (a === 'tcrew') { if (!D.crews.some(c => c.ta === it.id)) { D.crews.unshift({id: uid(), name: '', ta: it.id, p: [{id: uid(), n: '', tr: '', h: {}}], e: []}); put(D); } return open('crew', {ta: it.id}); }
    if (a === 'cx') { D.crews = D.crews.filter(c => c.id !== x.c); return done(); }
    if (a === 'padd') { const c = crewFor(D, x.c); c.p.push({id: uid(), n: '', tr: c.p.length ? 'Operator' : 'Foreman', h: {}}); put(D); paint(true); const l = $('dvb').querySelectorAll(`input[data-f="p.n"][data-c="${x.c}"]`); return l.length && l[l.length - 1].focus(); }
    if (a === 'px') { const c = crewFor(D, x.c); c.p = c.p.filter(p => p.id !== x.v); return done(); }
    if (a === 'ph') { s.hr = s.hr === x.v ? '' : x.v; return paint(true); }
    if (a === 'pick') { const c = [...D.crews].reverse().find(c => s.ta ? c.ta === s.ta : !c.ta) || mainCrew(D); c.p.push({id: uid(), n: x.v, tr: x.t || '', h: {}}); return done(); }
    if (a === 'eadd') { crewFor(D, x.c).e.push({id: uid(), x: '', at: 0}); put(D); paint(true); const l = $('dvb').querySelectorAll(`input[data-f="e.x"][data-c="${x.c}"]`); return l.length && l[l.length - 1].focus(); }
    if (a === 'ex') { const c = crewFor(D, x.c), e = c.e.find(q => q.id === x.v); if (e && e.ph) bdel(e.ph).catch(() => {}); c.e = c.e.filter(q => q.id !== x.v); return done(); }
    if (a === 'epick') { mainCrew(D).e.push({id: uid(), x: x.v, at: 0}); return done(); }
    if (a === 'eshot') { const p = await snap(); if (!p) return; const id = uid(); mainCrew(D).e.push({id, x: '', at: p.at, ph: p.id}); put(D); paint(true); const i = $('dvb').querySelector(`input[data-f="e.x"][data-v="${id}"]`); return i && i.focus(); }
    if (a === 'bige') { const p = D.items.flatMap(i => i.ph).find(q => q.id === x.v); if (!el.src) return; return big(el.src, p ? `Add equipment at ${clock(p.at)}` : '', () => { const id = uid(); mainCrew(D).e.push({id, x: '', at: p.at}); put(D); paint(true); const i = $('dvb').querySelector(`input[data-f="e.x"][data-v="${id}"]`); if (i) i.focus(); }); }
    if (a === 'big' || a === 'bigp') return el.src && big(el.src);
    if (a === 'rule') { const S = load().set; if (el.checked) delete S.off[x.v]; else S.off[x.v] = 1; keep(); return paint(true); }
    if (a === 'crule') { const c = load().set.custom.find(q => q.id === x.v); if (c) c.on = el.checked ? 1 : 0; keep(); return; }
    if (a === 'ruleadd') { const id = uid(); load().set.custom.push({id, t: '', on: 1}); keep(); paint(true); const i = $('dvb').querySelector(`input[data-f="rule"][data-v="${id}"]`); return i && i.focus(); }
    if (a === 'rulex') { const S = load().set; S.custom = S.custom.filter(c => c.id !== x.v); keep(); return paint(true); }
    if (a === 'copy') { const t = $('dvcopy'); t.value = textOf(D, load().set); return copyFrom(t, $('dvmsg')); }
    if (a === 'word1') { if (BUSY) return; BUSY = 'Making the Word diary'; MSG = ''; MSGD = D.day; paint(true);
      try { const u8 = await makeWord(D), name = fileName(D.day), blob = new Blob([u8], {type: MIME}); if (OUT) URL.revokeObjectURL(OUT.url); D.made = Date.now(); D.t = D.made; load().days[D.day] = D; keep(); OUT = {day: D.day, at: D.made, name, blob, url: URL.createObjectURL(blob)}; MSG = `${name} is ready.`; }
      catch (e) { MSG = e.message || 'The Word diary could not be made.'; } BUSY = ''; return paint(true); }
    if (a === 'send') { const f = new File([OUT.blob], OUT.name, {type: MIME}), tk = []; for (const i of D.items.filter(i => i.ta)) for (const [n, k] of i.tk.entries()) try { const p = dParts(D.day); tk.push(new File([await bget(k)], `TA - ${i.cco ? 'CO ' + i.cco + ' - ' : ''}${plain(i.title).replace(/^CCO \d+ – /, '').replace(/\s*\(TA\)$/, '').replace(/[\\/:*?"<>|]/g, '')} - ${p.m}-${p.d}-${String(p.y).slice(2)}${n ? ' ' + (n + 1) : ''}.jpg`, {type: 'image/jpeg'})); } catch (e) {}
      try { if (navigator.canShare && navigator.canShare({files: [f, ...tk]})) return await navigator.share({files: [f, ...tk]}); if (navigator.canShare && navigator.canShare({files: [f]})) return await navigator.share({files: [f]}); } catch (e) { if (e.name === 'AbortError') return; }
      return $('dvdl').click(); }
    if (!it) return;
    if (a === 'ta') { it.ta = el.checked ? 1 : 0; if (!it.ta) D.crews = D.crews.filter(c => c.ta !== it.id || c.p.some(p => p.n)); redraft(D, it); return done(); }
    if (a === 'tk') { const p = await snap(); if (!p) return; it.tk.push(p.id); return done(); }
    if (a === 'tkx') { it.tk = it.tk.filter(k => k !== x.v); bdel(x.v).catch(() => {}); return done(); }
    if (a === 'rng') { it.rng = x.v; redraft(D, it); return done(); }
    if (a === 'again') { delete it.own.text; redraft(D, it); return done(); }
    if (a === 'useprev') { it.text = it.prev; it.own.text = 1; return done(); }
    if (a === 'use') { const k = +x.v; it.use[k] = el.checked ? 1 : 0; const q = srcOf(it);      // said as verified in the diary = checked on the stage (today only; a tick taken off here stays on the stage)
      if (el.checked && D.day === TODAY && typeof st === 'function') { st(q.key, q.s, true).c[k] = true; save(); } redraft(D, it); return done(); }
    if (a === 'pon') { const p = it.ph.find(q => q.id === x.v); p.on = p.on ? 0 : 1; return done(); }
    if (a === 'up') { const k = D.items.indexOf(it); if (k > 0) { D.items.splice(k, 1); D.items.splice(k - 1, 0, it); } put(D); return back(); }
    if (a === 'drop') { if (it.src) D.gone[it.src] = 1; if (it.rq) D.gone['rq|' + it.rq] = 1; D.crews = D.crews.filter(c => c.ta !== it.id); D.items = D.items.filter(i => i !== it); put(D); return back(); }
  }
  function typed(el) {      // a field changed: into the day, without drawing the screen again (the keyboard stays)
    const f = el.dataset.f, x = el.dataset, s = top(); if (!f || !s) return; const D = D0(), it = s.id ? D.items.find(i => i.id === s.id) : null, v = el.value;
    if (f === 'q') { s.q = v; const g = $('dvsug'); if (g) g.innerHTML = sug(v); return; }
    if (f === 'rule') { const c = load().set.custom.find(q => q.id === x.v); if (c) c.t = v; return keep(); }
    if (f.startsWith('D.')) D[f.slice(2)] = v;
    else if (f.startsWith('c.')) crewFor(D, x.c)[f.slice(2)] = v;
    else if (f.startsWith('p.')) { const p = crewFor(D, x.c).p.find(q => q.id === x.v); if (f === 'p.h') { if (v.trim()) p.h[x.i] = v.trim(); else delete p.h[x.i]; } else p[f.slice(2)] = v; }
    else if (f === 'e.x') crewFor(D, x.c).e.find(q => q.id === x.v).x = v;
    else if (it && f === 'cap') { const p = it.ph.find(q => q.id === x.v); p.cap = v; p.own = 1; }
    else if (it && f.startsWith('i.')) { const k = f.slice(2); it[k] = v; if (['title', 'hdr', 'text', 'refs'].includes(k)) it.own[k] = 1; if (k === 'hdr' && !v.trim()) delete it.own.hdr; if (k === 'sta') it.rng = 'own';
      if (k === 'title' && !it.own.hdr) { it.hdr = headOf(taTitle(it)); const h = $('dvb').querySelector('[data-f="i.hdr"]'); if (h) h.value = it.hdr; }
      if (['sta', 'did', 'why', 'cco'].includes(k)) { if (k === 'cco' && it.ta && v.trim() && !/^CCO /.test(it.title)) { it.title = `CCO ${v.trim()} – ${it.title.replace(/^CCO \d* – /, '')}`; if (!it.own.hdr) it.hdr = headOf(taTitle(it)); for (const n of ['title', 'hdr']) { const e = $('dvb').querySelector(`[data-f="i.${n}"]`); if (e) e.value = it[n]; } }
        redraft(D, it); const t = $('dvtext'); if (t && !it.own.text) t.value = it.text; } }
    put(D);
  }
  async function restore() {      // the second copy brings back days the first one lost
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); const t = await bget('all'); if (!t) return; const o = JSON.parse(t), A = load(); let n = 0;
      for (const [k, d] of Object.entries(o.days || {})) if (!A.days[k] || !touched(A.days[k]) || (A.days[k].t || 0) < (d.t || 0)) { A.days[k] = d; n++; }
      if (!localStorage.getItem(KEY)) A.set = {...o.set, off: (o.set || {}).off || {}, custom: (o.set || {}).custom || []};
      if (n) { keep(); if (!top()) drawWork(); } } catch (e) {}
  }
  function init() {
    restore(); if ($('dv')) return; const sty = document.createElement('style'); sty.textContent = CSS; document.head.appendChild(sty);
    const d = document.createElement('div'); d.id = 'dv'; d.hidden = true; d.innerHTML = '<div id="dvtop"><button type="button" data-a="back">◀ Back</button><span id="dvtitle"></span></div><div id="dvb"></div>'; document.body.appendChild(d);
    const click = e => { const el = e.target.closest('[data-a]'); if (!el || (el.tagName === 'INPUT' && el.type === 'checkbox' && e.type !== 'change') || (e.type === 'change' && !(el.tagName === 'INPUT' && el.type === 'checkbox'))) return; if (el.tagName === 'A') return; e.preventDefault(); if (!top() && !el.closest('#dsec')) return; act(el.dataset.a, el.dataset, el).catch(err => { MSG = err.message || String(err); const m = $('dvmsg'); if (m) m.textContent = MSG; }); };
    d.addEventListener('click', click); d.addEventListener('change', e => { if (e.target.matches('input[type=checkbox][data-a]')) click(e); else if (e.target.matches('select[data-f]')) typed(e.target); });
    d.addEventListener('input', e => { if (e.target.matches('input[data-f],textarea[data-f]')) typed(e.target); });
    document.addEventListener('click', e => { const el = e.target.closest('#dsec [data-a]'); if (el) click(e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return {...core, html, report, dot, mark, data: d => { DDR = d || null; if (d && d.prime) PRIME = d.prime; }, open: () => !!top(), close: () => { ST = []; paint(); }, section, day: dayOf, has: () => !!(DDR && DDR.tpl)};
})();
if (typeof module !== 'undefined') module.exports = VD;
