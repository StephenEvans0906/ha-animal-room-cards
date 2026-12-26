// An independent QR reader for checking ARC.ISOLABEL.qr (byte mode, level M, versions 1-10): it rebuilds the function
// patterns from the QR spec, checks finders / timing / alignment / format / version info, unmasks, reads the codewords,
// de-interleaves the blocks, checks every block's Reed-Solomon codewords and returns the text. Written for D6 from the
// spec (ISO/IEC 18004), sharing nothing with isolabel.js.
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
const ECC_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLK_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z & 0xff; };
const divisor = (deg) => { const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1; for (let i = 0; i < deg; i++) { for (let j = 0; j < r.length; j++) { r[j] = mul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; };
const remainder = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };
const rawModules = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
const formatBits = (ecl, mask) => { const d = (ecl << 3) | mask; let rem = d; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537); return ((d << 10) | rem) ^ 0x5412; };
const versionBits = (v) => { let rem = v; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25); return (v << 12) | rem; };
const MASKS = [(i, j) => (i + j) % 2 === 0, (i) => i % 2 === 0, (i, j) => j % 3 === 0, (i, j) => (i + j) % 3 === 0, (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
  (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0, (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0, (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0];

// m(r, c) → true for dark. Returns {ok, text, errors[]}
function read(m, size) {
  const errs = [], v = (size - 17) / 4;
  if (!Number.isInteger(v) || v < 1 || v > 10) return { ok: false, errors: [`size ${size} is no version 1-10`] };
  const fn = Array.from({ length: size }, () => new Array(size).fill(false)), want = Array.from({ length: size }, () => new Array(size).fill(null));
  const set = (r, c, dark) => { if (r < 0 || c < 0 || r >= size || c >= size) return; fn[r][c] = true; if (dark != null) want[r][c] = dark; };
  // finders + separators
  for (const [R, C] of [[0, 0], [0, size - 7], [size - 7, 0]]) for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
    const r = R + dr, c = C + dc, inF = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6, ring = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
    set(r, c, inF ? ring !== 2 && ring !== 4 : false);
  }
  for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const al = ALIGN[v];
  for (const ar of al) for (const ac of al) {
    if ((ar === 6 && ac === 6) || (ar === 6 && ac === al[al.length - 1]) || (ar === al[al.length - 1] && ac === 6)) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
  }
  // format info areas (values checked below), the dark module
  const fpos1 = [], fpos2 = [];
  for (let i = 0; i <= 5; i++) fpos1.push([i, 8]); fpos1.push([7, 8], [8, 8], [8, 7]); for (let i = 9; i <= 14; i++) fpos1.push([8, 14 - i]);
  for (let i = 0; i <= 7; i++) fpos2.push([8, size - 1 - i]); for (let i = 8; i <= 14; i++) fpos2.push([size - 15 + i, 8]);
  [...fpos1, ...fpos2].forEach(([r, c]) => set(r, c, null));
  set(size - 8, 8, true);
  const vpos = [];
  if (v >= 7) for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3); vpos.push([b, a], [a, b]); set(b, a, null); set(a, b, null); }
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (want[r][c] != null && !!m(r, c) !== want[r][c]) errs.push(`function module (${r},${c}) should be ${want[r][c] ? "dark" : "light"}`);
  // format: level M (00) and the mask
  const fread = (pos) => pos.reduce((acc, [r, c], i) => acc | ((m(r, c) ? 1 : 0) << i), 0);
  const f1 = fread(fpos1), f2 = fread(fpos2);
  let mask = -1; for (let k = 0; k < 8; k++) if (formatBits(0, k) === f1) mask = k;
  if (mask < 0) errs.push(`format info copy 1 ${f1.toString(2)} is no level-M format`);
  if (f1 !== f2) errs.push("the two format info copies differ");
  if (v >= 7) {
    const vb = versionBits(v);
    for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3), bit = !!((vb >>> i) & 1); if (!!m(b, a) !== bit || !!m(a, b) !== bit) { errs.push(`version info bit ${i} wrong`); break; } }
  }
  if (mask < 0) return { ok: false, errors: errs };
  // read the data bits (zigzag, upward first, from the right; column 6 skipped)
  const bits = [];
  let up = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < size; k++) {
      const r = up ? size - 1 - k : k;
      for (const c of [right, right - 1]) if (!fn[r][c]) bits.push((m(r, c) ? 1 : 0) ^ (MASKS[mask](r, c) ? 1 : 0));
    }
    up = !up;
  }
  const total = Math.floor(rawModules(v) / 8), cw = [];
  for (let i = 0; i < total; i++) { let b = 0; for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k]; cw.push(b); }
  const nb = BLK_M[v], ecc = ECC_M[v], shortLen = Math.floor(total / nb), nShort = nb - (total % nb);
  const blocks = Array.from({ length: nb }, (x, i) => ({ dlen: shortLen - ecc + (i < nShort ? 0 : 1), data: [], ecc: [] }));
  let p = 0;
  for (let i = 0; i < shortLen - ecc + 1; i++) for (const b of blocks) if (i < b.dlen) b.data.push(cw[p++]);
  for (let i = 0; i < ecc; i++) for (const b of blocks) b.ecc.push(cw[p++]);
  const div = divisor(ecc);
  blocks.forEach((b, i) => { const r = remainder(b.data, div); if (r.some((x, k) => x !== b.ecc[k])) errs.push(`block ${i}: Reed-Solomon codewords don't match its data`); });
  const data = blocks.flatMap((b) => b.data), db = []; data.forEach((x) => { for (let k = 7; k >= 0; k--) db.push((x >>> k) & 1); });
  let q = 0; const take = (n) => { let x = 0; for (let k = 0; k < n; k++) x = (x << 1) | db[q++]; return x; };
  const mode = take(4); if (mode !== 4) errs.push(`mode ${mode} (not byte mode)`);
  const len = take(v <= 9 ? 8 : 16), bytes = []; for (let i = 0; i < len; i++) bytes.push(take(8));
  const text = Buffer.from(bytes).toString("utf8");
  return { ok: !errs.length, text, version: v, mask, errors: errs };
}
module.exports = { read };
