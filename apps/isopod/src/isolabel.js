// Leaflitter Bin Labels (free; app only, the dashboard card never loads this file). A label per colony with its name, its
// species, the day it was added and a QR code that opens that colony in the app (scanned with the phone's own camera).
// - From a colony page: 🏷️ Label in its footer (beside Edit, Photo and Sitter Sheet), and from the Add Several Bins toast:
//   Print Labels (every bin that was just made). The sheet shows a preview and shares a PDF (US Letter, 10 labels of
//   4 × 2 in a page, Avery 5163 size), printed from the phone's share sheet.
// - The QR holds leaflitter://colony/<bin id>, which the app takes (Android intent filter: apps/isopod/scripts/android.js;
//   iPhone URL type: apps/isopod/scripts/ios.js) and opens on that colony (isoapp.js openLink), offline too. Labels printed
//   before Dec 26 2026 hold https://…/leaflitter/c/#<bin id> (site/leaflitter/c/, which opens the same link): still read.
// - `qr(text)` is a small QR Code encoder (byte mode, error correction M, versions 1 to 10, the mask with the lowest
//   penalty), written for this file: no library. Labels carry no buyer or price, only what's on the bin anyway.
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.ISOLABEL) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const str = (s) => String(s == null ? "" : s).trim();
  const SCHEME = "leaflitter";

  // ---------- QR Code (ISO/IEC 18004), byte mode, ECC level M ----------
  const ECC_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26]; // error correction codewords per block, versions 1-10
  const BLOCKS_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const rawModules = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const dataCodewords = (v) => Math.floor(rawModules(v) / 8) - ECC_M[v] * BLOCKS_M[v];
  const gmul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z & 0xff; };
  function rsDivisor(deg) { const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1; for (let i = 0; i < deg; i++) { for (let j = 0; j < r.length; j++) { r[j] = gmul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = gmul(root, 2); } return r; }
  function rsRemainder(data, div) { const r = new Array(div.length).fill(0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= gmul(c, f); }); } return r; }
  const utf8 = (s) => { const out = []; for (const ch of String(s)) { let c = ch.codePointAt(0); if (c < 0x80) out.push(c); else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); } return out; };
  function alignPos(v) { if (v === 1) return []; const n = Math.floor(v / 7) + 2, size = v * 4 + 17, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, r = [6]; for (let p = size - 7; r.length < n; p -= step) r.splice(1, 0, p); return r; }
  const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];
  // → {size, version, mods: rows of booleans (true = dark)}; throws when the text is too long for version 10
  function qr(text) {
    const bytes = utf8(text);
    const cbits = (n) => (n <= 9 ? 8 : 16);
    let v = 1; while (v <= 10 && 4 + cbits(v) + bytes.length * 8 > dataCodewords(v) * 8) v++;
    if (v > 10) throw new Error("Too Long For A QR Code");
    const cap = dataCodewords(v), bits = [];
    const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, cbits(v)); bytes.forEach((b) => put(b, 8));
    put(0, Math.min(4, cap * 8 - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    for (let p = 0xec; data.length < cap; p ^= 0xec ^ 0x11) data.push(p);
    // error correction, split in blocks and interleaved
    const nb = BLOCKS_M[v], el = ECC_M[v], raw = Math.floor(rawModules(v) / 8), nShort = nb - (raw % nb), shortLen = Math.floor(raw / nb), div = rsDivisor(el), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k + shortLen - el + (i < nShort ? 0 : 1)); k += d.length; const e = rsRemainder(d, div); if (i < nShort) d.push(0); blocks.push(d.concat(e)); }
    const cw = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - el || j >= nShort) cw.push(b[i]); });
    // the fixed patterns
    const size = v * 4 + 17, M = [...Array(size)].map(() => new Array(size).fill(false)), F = [...Array(size)].map(() => new Array(size).fill(false));
    const fn = (x, y, dark) => { M[y][x] = !!dark; F[y][x] = true; };
    for (let i = 0; i < size; i++) { fn(6, i, i % 2 === 0); fn(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < size && y >= 0 && y < size) fn(x, y, d !== 2 && d !== 4); } };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    const al = alignPos(v), na = al.length;
    for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) { if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) fn(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
    const format = (mask) => {
      const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412, bit = (i) => ((b >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) fn(8, i, bit(i));
      fn(8, 7, bit(6)); fn(8, 8, bit(7)); fn(7, 8, bit(8));
      for (let i = 9; i < 15; i++) fn(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) fn(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) fn(8, size - 15 + i, bit(i));
      fn(8, size - 8, true);
    };
    format(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const bit = ((b >>> i) & 1) === 1, a = size - 11 + (i % 3), c = Math.floor(i / 3); fn(a, c, bit); fn(c, a, bit); } }
    // the data, in the zigzag
    let i = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
        if (!F[y][x] && i < cw.length * 8) { M[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
      }
    }
    // the mask with the lowest penalty
    const apply = (m) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!F[y][x] && MASKS[m](x, y)) M[y][x] = !M[y][x]; };
    const penalty = () => {
      let p = 0, dark = 0;
      for (let a = 0; a < size; a++) for (const row of [true, false]) { let run = 1; for (let b = 1; b <= size; b++) { const cur = b < size ? (row ? M[a][b] : M[b][a]) : null, prev = row ? M[a][b - 1] : M[b - 1][a]; if (cur === prev) run++; else { if (run >= 5) p += run - 2; run = 1; } } }
      for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) p += 3; }
      const pat = [true, false, true, true, true, false, true];
      for (let a = 0; a < size; a++) for (let b = 0; b + 6 < size; b++) for (const row of [true, false]) {
        if (!pat.every((d, k) => (row ? M[a][b + k] : M[b + k][a]) === d)) continue;
        const light = (k) => k < 0 || k >= size || !(row ? M[a][k] : M[k][a]);
        if ([1, 2, 3, 4].every((k) => light(b - k)) || [1, 2, 3, 4].every((k) => light(b + 6 + k))) p += 40;
      }
      M.forEach((r) => r.forEach((c) => { if (c) dark++; }));
      return p + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
    };
    let best = 0, bestP = Infinity;
    for (let m = 0; m < 8; m++) { apply(m); format(m); const p = penalty(); if (p < bestP) { bestP = p; best = m; } apply(m); }
    apply(best); format(best);
    return { size, version: v, mask: best, mods: M };
  }

  // ---------- links ----------
  const binId = (b) => str((b && b._d && b._d.id) || "");
  // the QR opens the app itself (leaflitter://colony/<id>, as Corkbark's labels do): no internet and no web page needed
  // (Duet D7 #6). Labels printed before this hold the https page's address, which idFromUrl still reads.
  const linkOf = (b) => `${SCHEME}://colony/${encodeURIComponent(binId(b))}`;
  // a link the app was opened with → the bin id in it, or "" (leaflitter://colony/<id>, or the https page's own address)
  function idFromUrl(u) {
    const s = str(u); let m;
    if ((m = /^leaflitter:\/\/colony\/([^?#\s]+)/i.exec(s))) return safeId(m[1]);
    if ((m = /\/leaflitter\/c\/?(?:index\.html)?(?:\?[^#]*)?#(?:b=)?([^&\s]+)/i.exec(s))) return safeId(m[1]);
    return "";
  }
  // a bin label's link, even one whose id is missing or damaged (isoapp.js openLink then says so)
  const isLink = (u) => { const s = str(u); return /^leaflitter:\/\/colony\b/i.test(s) || /\/leaflitter\/c\/?(?:index\.html)?(?:[?#]|$)/i.test(s); };
  const safeId = (x) => { let t = ""; try { t = decodeURIComponent(x); } catch (e) { t = x; } return /^[\w.:-]{1,80}$/.test(t) ? t : ""; };

  // ---------- the labels ----------
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dayTxt = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso || "") ? `${MON[+iso.slice(5, 7) - 1]} ${+iso.slice(8, 10)}, ${iso.slice(0, 4)}` : "");
  // one colony's label facts (nothing about buyers or money)
  function facts(card, b) {
    const d = b._d || {}, L = W.IsopodLogic || {}, added = L.careIso ? L.careIso(d.added) : "";
    const G = ARC.ISOGUIDE, e = G && G.ready && d.guide && G.byId ? G.byId(d.guide) : null;
    const species = str((d.care && d.care.name) || (e && (e.sci || e.n)) || "");
    return { name: str(b.summary), species: species.toLowerCase() === str(b.summary).toLowerCase() ? "" : species, added: dayTxt(added) || str(d.added), springtail: d.kind === "springtail", url: binId(b) ? linkOf(b) : "" };
  }
  const J = () => ARC.journal || null;
  // fit text into a width (in PDF points), shortening it with "…"
  const fitTxt = (s, size, bold, w) => { const Jn = J(), t = Jn && Jn.win ? Jn.win(s) : s, wd = (x) => (Jn && Jn.width ? Jn.width(x, size, bold) : x.length * size * 0.55); if (wd(t) <= w) return t; let out = t; while (out.length > 1 && wd(`${out}...`) > w) out = out.slice(0, -1); return `${out.trim()}...`; };
  const wOf = (x, size, bold) => { const Jn = J(); return Jn && Jn.width ? Jn.width(Jn.win ? Jn.win(x) : x, size, bold) : x.length * size * 0.55; };
  function nameLines(name, w) {
    for (let size = 18; size >= 12; size--) if (wOf(name, size, true) <= w) return { size, lines: [J() && J().win ? J().win(name) : name] };
    const words = String(name).split(" ");
    for (let size = 15; size >= 11; size--) {
      for (let k = words.length - 1; k >= 1; k--) { const a = words.slice(0, k).join(" "), b = words.slice(k).join(" "); if (wOf(a, size, true) <= w && wOf(b, size, true) <= w) return { size, lines: [a, b].map((x) => (J() && J().win ? J().win(x) : x)) }; }
    }
    return { size: 11, lines: [fitTxt(name, 11, true, w)] };
  }
  // the label sheet: US Letter, 2 across and 5 down, 4 × 2 in each (288 × 144 pt), as cards/journal.js draws pages
  const LBL = { w: 288, h: 144, cols: 2, rows: 5, left: 18, top: 36 };
  function doc(list, opts = {}) {
    const pages = [], per = LBL.cols * LBL.rows, start = Math.max(0, Math.min(per - 1, +opts.skip || 0));
    const all = [...Array(start).fill(null), ...list];
    for (let p = 0; p * per < all.length; p++) {
      const ops = [];
      all.slice(p * per, p * per + per).forEach((F, k) => {
        if (!F) return;
        const x = LBL.left + (k % LBL.cols) * LBL.w, y = LBL.top + Math.floor(k / LBL.cols) * LBL.h;
        ops.push({ t: "rect", x: x + 4, y: y + 4, w: LBL.w - 8, h: LBL.h - 8, r: 8, stroke: "#C8C2B8", lw: 0.6 });
        let tx = x + 18;
        // (Rule 0 with Corkbark, Duet E10 #4: a link too long for a code prints the label's words without one)
        const q = F.url ? qrOrNull(F.url) : null;
        if (q) {
          const side = 112, mod = side / (q.size + 4), qx = x + 14, qy = y + (LBL.h - side) / 2;
          for (let r = 0; r < q.size; r++) { let c = 0; while (c < q.size) { if (!q.mods[r][c]) { c++; continue; } let e = c; while (e < q.size && q.mods[r][e]) e++; ops.push({ t: "rect", x: qx + (c + 2) * mod, y: qy + (r + 2) * mod, w: (e - c) * mod + 0.05, h: mod + 0.05, fill: "#000000" }); c = e; } }
          tx = qx + side + 10;
        }
        const tw = x + LBL.w - 14 - tx;
        let ty = y + 40;
        // the name whole (its "#3" is what tells bins apart): smaller, then on two lines, before anything is cut
        const nl = nameLines(F.name, tw);
        nl.lines.forEach((ln, i) => { if (i) ty += nl.size + 2; ops.push({ t: "text", x: tx, y: ty, s: ln, size: nl.size, bold: true, color: "#1E1A16" }); });
        if (F.species) { let sz = 10.5; while (sz > 8.5 && wOf(F.species, sz, false) > tw) sz -= 0.5; ty += 18; ops.push({ t: "text", x: tx, y: ty, s: fitTxt(F.species, sz, false, tw), size: sz, color: "#4A4038" }); }
        if (F.added) { ty += 16; ops.push({ t: "text", x: tx, y: ty, s: fitTxt(`Added ${F.added}`, 10, false, tw), size: 10, color: "#4A4038" }); }
        if (F.url) ops.push({ t: "text", x: tx, y: y + LBL.h - 22, s: fitTxt("Scan To Open In Leaflitter", 8.5, false, tw), size: 8.5, color: "#6B6157" });
      });
      pages.push({ ops });
    }
    const one = list.length === 1 ? list[0].name : "";
    const slug = (one || "bins").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "bins";
    return { pages, images: {}, title: one ? `Label: ${one}` : `Bin Labels (${list.length})`, file: `leaflitter-labels-${slug}.pdf`, creator: "Leaflitter", producer: "Leaflitter Bin Labels" };
  }
  // a QR drawn as SVG, for the preview on the phone
  function qrOrNull(text) { try { return qr(text); } catch (e) { return null; } }
  function qrSvg(text, px = 120) {
    const q = qrOrNull(text); if (!q) return "";
    const n = q.size + 4; let d = "";
    q.mods.forEach((row, r) => row.forEach((on, c) => { if (on) d += `M${c + 2} ${r + 2}h1v1h-1z`; }));
    return `<svg class="isolbl-qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${px}" height="${px}" role="img" aria-label="QR Code" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }

  // ---------- the sheet ----------
  const st = (card) => card._state;
  const liveBins = (card) => card._model().bins.filter((b) => !b._d.archived);
  const picked = (card) => { const s = st(card), ids = (s.isoLbl && s.isoLbl.names) || []; return ids.map((n) => card._model().bins.find((b) => b.summary === n)).filter(Boolean); };
  function sheetHtml(card) {
    const s = st(card), L = s.isoLbl || {}, list = picked(card);
    const head = `<div class="mhead"><div class="mtitle" id="isolblt" tabindex="-1" role="heading" aria-level="2">${list.length === 1 ? "Bin Label" : "Bin Labels"}</div><button class="x" id="isolblx" aria-label="Close">✕</button></div>`;
    if (!list.length) return `<div class="overlay iso-sheet" id="isolblov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="isolblt">${head}<div class="note">⚠️ Those Bins Aren't Here Any More</div></div></div>`;
    const show = list.slice(0, 4).map((b) => { const F = facts(card, b); return `<div class="isolbl-card">${F.url ? qrSvg(F.url, 96) : ""}<div class="isolbl-txt"><b>${esc(F.name)}</b>${F.species ? `<span>${esc(F.species)}</span>` : ""}${F.added ? `<span>Added ${esc(F.added)}</span>` : ""}${F.url ? `<small>Scan To Open In Leaflitter</small>` : `<small>No QR Code Yet: Edit Bin And Save To Give It One</small>`}</div></div>`; }).join("");
    const more = list.length > 4 ? `<div class="muted small">And ${list.length - 4} More</div>` : "";
    const per = LBL.cols * LBL.rows, pages = Math.ceil((list.length + (+L.skip || 0)) / per);
    return `<div class="overlay iso-sheet" id="isolblov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="isolblt">${head}
      <div class="muted" style="margin:0 0 8px">${list.length === 1 ? "A 4 × 2 in label with a QR code: scan it with the phone's camera to open this colony." : `${list.length} labels, 4 × 2 in each, with a QR code that opens each colony.`}</div>
      ${show}${more}
      <label>Start At Label<select id="isolblskip">${[...Array(per)].map((_, i) => `<option value="${i}" ${+L.skip === i ? "selected" : ""}>${i + 1}${i ? "" : " (Top Left)"}</option>`).join("")}</select></label>
      <div class="muted small" style="margin:2px 0 10px">US Letter, 10 labels a page (Avery 5163 size)${pages > 1 ? ` · ${pages} Pages` : ""}. Pick a later start to use a part-used sheet.</div>
      <div class="iso-btns"><button class="iso-btn gold" id="isolblgo" ${L.busy ? "disabled" : ""}>${L.busy ? "⏳ Making The PDF…" : "🖨️ Share PDF To Print"}</button></div>
    </div></div>`;
  }
  const css = `
.isolbl-card { display: flex; gap: 12px; align-items: center; border: 1px dashed var(--iso-line); border-radius: 12px; padding: 10px; margin: 0 0 8px; background: #fbf7ef; color: #1e1a16; }
.isolbl-qr { flex: 0 0 auto; border-radius: 4px; }
.isolbl-txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
.isolbl-txt b { font-size: 1.05em; } .isolbl-txt span { font-size: .9em; color: #4a4038; } .isolbl-txt small { font-size: .8em; color: #6b6157; }
`;
  function open(card, names) {
    const s = st(card);
    Object.assign(s, { isoLbl: { names: names.slice(0, 200), skip: 0, from: s.open || null }, open: null, modal: null, editing: null, editLog: null, isoTool: null, isoSheet: false, confirmDel: null });
    card._render();
    setTimeout(() => { const el = card.shadowRoot.getElementById("isolblt"); if (el) el.focus(); }, 30);
    // an older bin with no id gets one now, so its label has a QR code (Duet D6 #9)
    const need = picked(card).filter((b) => !binId(b));
    if (need.length && card._ensureBinId) Promise.all(need.map((b) => card._ensureBinId(b))).then((ids) => { if (ids.some(Boolean) && st(card).isoLbl) card._render(); }, () => {});
  }
  // closing goes back to the colony page it was opened from
  function close(card) { const s = st(card), from = s.isoLbl && s.isoLbl.from; s.isoLbl = null; if (from && card._model().bins.some((b) => b.summary === from)) s.open = from; card._render(); }
  async function share(card) {
    const s = st(card), L = s.isoLbl; if (!L || L.busy) return;
    const list = picked(card).map((b) => facts(card, b)), Jn = J();
    if (!Jn || !Jn.pdf) { card._toast("⚠️ Labels Can't Be Made In This Build"); return; }
    const A = W.IsoApp;
    L.busy = true; card._render();
    let msg;
    try {
      const d = doc(list, { skip: L.skip }), bin = Jn.pdf(d), b64 = Jn.b64(bin);
      if (!A || !A.shareB64) throw new Error("This Build Can't Share Files");
      msg = await A.shareB64(d.file, b64, "application/pdf");
      msg = /^(Not |⚠️)/.test(msg || "") ? msg : `✅ ${list.length === 1 ? "Label" : `${list.length} Labels`}: ${msg} (Print It From There)`;
    } catch (e) { msg = `⚠️ Couldn't Make The Labels: ${(e && e.message) || e}`; }
    L.busy = false;
    if (s.isoLbl === L) card._render();
    card._toast(msg);
  }
  function bind(card) {
    const r = card.shadowRoot, s = st(card);
    // the colony page footer: 🏷️ Label (before Archive)
    const foot = s.open && !s.modal && !s.editing ? r.querySelector("#ov .foot") : null;
    if (foot && !r.getElementById("binlabel")) {
      const bin = (card._model().bins || []).find((x) => x.summary === s.open);
      if (bin && !(bin._d && bin._d.archived)) {
        const btn = W.document.createElement("button"); btn.className = "link"; btn.id = "binlabel"; btn.type = "button"; btn.textContent = "🏷️ Label";
        btn.setAttribute("aria-label", `Bin Label: ${bin.summary}`);
        foot.insertBefore(btn, foot.querySelector("#archbtn"));
        btn.addEventListener("click", () => open(card, [bin.summary]));
      }
    }
    if (!s.isoLbl) return;
    r.getElementById("isolblx")?.addEventListener("click", () => close(card));
    r.getElementById("isolblov")?.addEventListener("click", (e) => { if (e.target.id === "isolblov") close(card); });
    r.getElementById("isolblskip")?.addEventListener("change", (e) => { s.isoLbl.skip = +e.target.value || 0; card._render(); });
    r.getElementById("isolblgo")?.addEventListener("click", () => share(card));
  }
  // Add Several Bins: its toast gets Print Labels for the bins it just made (isobreed.js sets card.__isoLblMade)
  function wire(card) {
    if (!card || card.__isoLblWired) return;
    card.__isoLblWired = true;
    const de = card.dispatchEvent;
    card.dispatchEvent = function (ev) {
      const made = this.__isoLblMade, m = ev && ev.type === "hass-notification" && ev.detail ? String(ev.detail.message || "") : "";
      if (made && made.length && /^✅ Added/.test(m) && !ev.detail.action2) ev.detail.action2 = { text: "Print Labels", action: () => open(this, made) };
      return de.call(this, ev);
    };
  }
  const isOpen = (card) => !!(card && card._state && card._state.isoLbl);

  ARC.ISOLABEL = { qr, qrSvg, idFromUrl, isLink, linkOf, facts, doc, sheetHtml, bind, open, close, share, wire, isOpen, css, SCHEME, LBL };
})();
