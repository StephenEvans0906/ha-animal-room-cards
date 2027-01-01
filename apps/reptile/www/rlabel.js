// Corkbark Enclosure QR Labels (window.CorkbarkLabel; pure, so node tests can run it). A label has the animal's name,
// species, morph, sex and hatch date and a QR code. The code holds corkbark://a/<animal id>: the phone's camera offers
// to open Corkbark, which opens that animal (no internet needed; rapp.js openLink). The labels are a US Letter PDF laid
// out for 4 × 2 in sticker sheets (Avery 5163: 2 across, 5 down) that also prints fine on plain paper; the page is drawn
// with the Vet Sheet's PDF writer (cards/journal.js, ARC.journal.pdf / svg).
//   qr(text)          → {size, dark: [[bool]]}: QR Model 2, byte mode, error correction M, versions 1-10, the best mask
//   link(id), idOf(url)  the label's link and back; isLink(url) any corkbark:// link
//   facts(a, today)   → {name, lines} for one label
//   doc(animals, o)   → journal doc {pages, images, title, file}; o: {today, appName, copies}
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CorkbarkLabel = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const RMOD = () => (typeof window !== "undefined" && window.ReptileModel) || require("./rmodel.js");
  // ---------- QR code ----------
  // GF(256) with the QR polynomial x^8 + x^4 + x^3 + x^2 + 1
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z & 255; };
  function rsDivisor(deg) {
    const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1;
    for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = mul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; } root = mul(root, 2); }
    return r;
  }
  function rsRemainder(data, div) {
    const r = div.map(() => 0);
    for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); }
    return r;
  }
  // error correction M: codewords per block and blocks, versions 1-10
  const ECC_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  const BLOCKS_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const rawModules = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const dataCodewords = (v) => Math.floor(rawModules(v) / 8) - ECC_M[v] * BLOCKS_M[v];
  const alignPos = (v) => {
    if (v === 1) return [];
    const n = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, out = [6];
    for (let i = n - 2, p = v * 4 + 10; i >= 0; i--, p -= step) out.splice(1, 0, p);
    return out;
  };
  const utf8 = (s) => { const out = []; for (const ch of String(s)) { let c = ch.codePointAt(0); if (c < 0x80) out.push(c); else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); } return out; };
  const MASKS = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];
  function qr(text) {
    const bytes = utf8(text);
    let ver = 1;
    while (ver <= 10 && 4 + (ver < 10 ? 8 : 16) + bytes.length * 8 > dataCodewords(ver) * 8) ver++;
    if (ver > 10) return null;
    // the data bits: byte mode, the count, the bytes, a terminator, then the pad bytes
    const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
    put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
    const cap = dataCodewords(ver) * 8;
    put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
    for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) put(p, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    // blocks with their error correction, interleaved
    const nb = BLOCKS_M[ver], ecl = ECC_M[ver], raw = Math.floor(rawModules(ver) / 8), nShort = nb - (raw % nb), shortLen = Math.floor(raw / nb);
    const div = rsDivisor(ecl), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) {
      const dat = data.slice(k, k + shortLen - ecl + (i < nShort ? 0 : 1)); k += dat.length;
      const ec = rsRemainder(dat, div); if (i < nShort) dat.push(0); blocks.push(dat.concat(ec));
    }
    const all = [];
    for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - ecl || j >= nShort) all.push(b[i]); });
    // the grid: function patterns first
    const size = ver * 4 + 17, m = [], fn = [];
    for (let y = 0; y < size; y++) { m.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    const set = (x, y, d) => { m[y][x] = d; fn[y][x] = true; };
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4); } };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    const ap = alignPos(ver), na = ap.length;
    for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ap[i] + dx, ap[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    const format = (mask) => {
      const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412, bit = (i) => ((b >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
      set(8, size - 8, true);
    };
    format(0);
    if (ver >= 7) {
      let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
      const b = (ver << 12) | r;
      for (let i = 0; i < 18; i++) { const d = ((b >>> i) & 1) === 1, a = size - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, d); set(c, a, d); }
    }
    // the codewords, two columns at a time, zigzag up and down
    let i = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
        if (!fn[y][x] && i < all.length * 8) { m[y][x] = ((all[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
      }
    }
    // try every mask, keep the one with the lowest penalty
    const applyMask = (k) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MASKS[k](x, y)) m[y][x] = !m[y][x]; };
    let best = 0, bestScore = Infinity;
    for (let k = 0; k < 8; k++) { applyMask(k); format(k); const s = penalty(m); if (s < bestScore) { bestScore = s; best = k; } applyMask(k); }
    applyMask(best); format(best);
    return { size, dark: m, version: ver, mask: best };
  }
  // the standard's four penalty rules (runs of five or more, 2 × 2 blocks, finder-like patterns, dark / light balance)
  function penalty(m) {
    const n = m.length; let s = 0, dark = 0;
    const lines = [];
    for (let y = 0; y < n; y++) lines.push(m[y].map((d) => (d ? "1" : "0")).join(""));
    for (let x = 0; x < n; x++) { let c = ""; for (let y = 0; y < n; y++) c += m[y][x] ? "1" : "0"; lines.push(c); }
    for (const l of lines) {
      let run = 1;
      for (let i = 1; i <= l.length; i++) { if (i < l.length && l[i] === l[i - 1]) run++; else { if (run >= 5) s += 3 + run - 5; run = 1; } }
      const pad = "0000" + l + "0000";
      for (let i = pad.indexOf("1011101"); i >= 0; i = pad.indexOf("1011101", i + 1)) { if (pad.slice(i - 4, i) === "0000" || pad.slice(i + 7, i + 11) === "0000") s += 40; }
    }
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) s += 3; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) dark++;
    const total = n * n, k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    return s + Math.max(0, k) * 10;
  }

  // ---------- the link the code holds ----------
  const SCHEME = "corkbark";
  const link = (id) => `${SCHEME}://a/${encodeURIComponent(String(id))}`;
  // the animal id from a label's link (corkbark://a/<id>), else null
  // any corkbark:// link, even one whose id is missing or damaged (rapp.js openLink then says so)
  const isLink = (url) => /^corkbark:\/\//i.test(String(url || "").trim());
  const idOf = (url) => { const m = /^corkbark:\/\/(?:a|animal)\/([^?#]+)/i.exec(String(url || "").trim()); if (!m) return null; try { return decodeURIComponent(m[1]) || null; } catch (e) { return null; } };

  // ---------- what a label says ----------
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const str = (x) => (x == null ? "" : String(x).trim());
  // one reader per value (D9): the model's, so a value never reads in one screen and not in another
  const realDate = (v) => RMOD().realDate(v);
  const monYr = (d) => `${MON[+d.slice(5, 7) - 1]} ${d.slice(8, 10).replace(/^0/, "")}, ${d.slice(0, 4)}`;
  function facts(a) {
    const sex = /^m/i.test(str(a.sex)) ? "Male" : /^f/i.test(str(a.sex)) ? "Female" : "";
    const born = realDate(a.hatched) ? `Hatched ${monYr(a.hatched)}` : realDate(a.acquired) ? `Since ${monYr(a.acquired)}` : "";
    const lines = [str(a.species), str(a.morph), [sex, born].filter(Boolean).join(" · ")].filter(Boolean);
    if (str(a.enclosure)) lines.push(`Enclosure: ${str(a.enclosure)}`);
    return { id: a.id, name: str(a.name) || "Animal", lines: lines.slice(0, 4), link: link(a.id) };
  }

  // ---------- the page: US Letter in points, Avery 5163 (4 × 2 in, 2 across, 5 down) ----------
  const PAGE = { w: 612, h: 792 };
  const LAB = { w: 288, h: 144, left: 11.25, top: 36, gapX: 13.5, cols: 2, rows: 5 };
  const PER_PAGE = LAB.cols * LAB.rows;
  // o: {J (ARC.journal), appName, copies (labels each), today}
  function doc(animals, o = {}) {
    const J = o.J, app = o.appName || "Corkbark";
    const win = (t) => (J && J.win ? J.win(t) : String(t).replace(/[^\x20-\x7e]/g, ""));
    const width = (t, size, bold) => (J && J.width ? J.width(win(t), size, bold) : String(t).length * size * 0.55);
    const fitText = (t, size, min, maxW, bold) => { let s = size; while (s > min && width(t, s, bold) > maxW) s -= 0.5; let x = t; while (x.length > 1 && width(x + "…", s, bold) > maxW && width(x, s, bold) > maxW) x = x.slice(0, -1); return { t: x === t ? t : x.trimEnd() + "…", s }; };
    const list = [];
    (animals || []).forEach((a) => { const f = facts(a); for (let c = 0; c < Math.max(1, Math.min(10, +o.copies || 1)); c++) list.push(f); });
    const pages = [];
    list.forEach((f, n) => {
      if (n % PER_PAGE === 0) pages.push({ ops: [] });
      const ops = pages[pages.length - 1].ops, k = n % PER_PAGE, col = k % LAB.cols, row = Math.floor(k / LAB.cols);
      const x = LAB.left + col * (LAB.w + LAB.gapX), y = LAB.top + row * LAB.h;
      ops.push({ t: "rect", x: x + 2, y: y + 2, w: LAB.w - 4, h: LAB.h - 4, r: 10, stroke: "#D5D9D3", lw: 0.6 });
      // the code with its quiet zone (4 modules), as big as the label's height allows
      // (a link too long for a version-10 code: that label gets its words without a code, never an error for every label: Duet E10 #4)
      const q = qr(f.link), qz = 4, box = LAB.h - 20, mod = q ? box / (q.size + qz * 2) : 0, qx = x + 10, qy = y + 10;
      if (q) ops.push({ t: "rect", x: qx, y: qy, w: box, h: box, fill: "#FFFFFF" });
      for (let r = 0; q && r < q.size; r++) {
        // one rect per run of dark modules in a row keeps the PDF small
        for (let c = 0; c < q.size; c++) {
          if (!q.dark[r][c]) continue;
          let e = c; while (e + 1 < q.size && q.dark[r][e + 1]) e++;
          ops.push({ t: "rect", x: qx + (qz + c) * mod, y: qy + (qz + r) * mod, w: (e - c + 1) * mod + 0.05, h: mod + 0.05, fill: "#111111" });
          c = e;
        }
      }
      const tx = q ? qx + box + 8 : x + 14, tw = x + LAB.w - 12 - tx;
      let ty = y + 32;
      const nm = fitText(win(f.name).trim() ? f.name : "Animal (Emoji Name)", 18, 10, tw, true); // (a name that prints as nothing, only emoji: E10 #10)
      ops.push({ t: "text", x: tx, y: ty, s: win(nm.t), size: nm.s, bold: true, color: "#111111" });
      ty += 16;
      f.lines.forEach((l, i) => {
        const r = fitText(l, i === 1 ? 10.5 : 10, 7, tw, i === 1);
        ops.push({ t: "text", x: tx, y: ty, s: win(r.t), size: r.s, bold: i === 1 && !!f.lines[1], color: i === 1 ? "#7A4A12" : "#333333" });
        ty += 14;
      });
      const foot = fitText(`Scan With Your Phone Camera To Open In ${app}`, 6.5, 5, tw, false);
      ops.push({ t: "text", x: tx, y: y + LAB.h - 14, s: win(foot.t), size: foot.s, color: "#777777" });
    });
    if (!pages.length) pages.push({ ops: [] });
    const one = (animals || []).length === 1 ? animals[0] : null;
    const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "animal";
    return { pages, images: {}, title: one ? `${str(one.name)} Label` : `${app} Enclosure Labels`, file: `${slug(app)}-label${one ? "-" + slug(one.name) : "s"}${o.today ? "-" + o.today : ""}.pdf`, count: list.length, creator: app, producer: `${app} Labels` };
  }
  return { qr, penalty, link, idOf, isLink, facts, doc, PAGE, LAB, PER_PAGE, utf8 };
});
