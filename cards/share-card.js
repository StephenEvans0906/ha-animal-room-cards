// Share Tank: a showcase image of one tank (photo, name, size, age, stock, plants, a few fun stats) to post in
// Facebook groups, Reddit and Instagram. No water values, no health verdicts: it's a brag, not a report.
// window.ARC.shareCard is pure drawing: the Fish card hands it a plain `data` object (built in the card's own Share block)
// and gets back a display list (rects, gradients, text, paths, the photo) that is drawn to a canvas (the PNG) or written
// out as SVG (tests). Text is only ever canvas / SVG text (XML-escaped), never HTML.
(() => {
  const ARC = (window.ARC = window.ARC || {});
  if (ARC.shareCard) return;

  const FONT = `Inter, Roboto, "Segoe UI", "Helvetica Neue", Arial, "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  const LAYOUTS = {
    square: { w: 1080, h: 1080, name: "Square", hint: "Instagram · Facebook" },
    story: { w: 1080, h: 1920, name: "Story", hint: "Stories · Reels" },
    wide: { w: 1200, h: 630, name: "Landscape", hint: "Reddit · Links" },
  };
  // the app's palette: deep teal with mint accents, plus a light one, a planted green and a reef blue
  const THEMES = {
    deep: { name: "Deep Teal", bg: "#0F1E26", bg2: "#163842", text: "#EAF6F4", muted: "#9DBCB8", accent: "#6FD3C5", accent2: "#4FA3C7", dark: true },
    light: { name: "Light", bg: "#F3F8F7", bg2: "#D5EBE6", text: "#0F222A", muted: "#56707A", accent: "#0C8478", accent2: "#3B82AE", dark: false },
    planted: { name: "Planted Green", bg: "#0D1E13", bg2: "#1C4126", text: "#EEF7E7", muted: "#A6C29C", accent: "#A6DC70", accent2: "#5DBE86", dark: true },
    reef: { name: "Reef Blue", bg: "#061638", bg2: "#103B7A", text: "#EAF2FF", muted: "#9CB3DA", accent: "#5CC8FF", accent2: "#FF8B7B", dark: true },
  };
  // what can be shown (each a toggle in the Share popup); the Siphon mark is separate (Pro may turn it off)
  const SECTIONS = [["photo", "Photo"], ["size", "Size"], ["age", "Age"], ["style", "Style"], ["stock", "Livestock"], ["plants", "Plants"], ["gear", "Equipment"]];
  const STATS = [["days", "Days Running"], ["species", "Species Count"], ["born", "Born Here"], ["wcs", "Water Changes"]];
  const DEFAULT_SHOW = { photo: true, size: true, age: true, style: true, stock: true, plants: true, gear: false, days: true, species: true, born: true, wcs: true };

  // ---- small helpers ----
  const str = (x) => (x == null ? "" : String(x)).replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim();
  const num = (n) => (typeof n === "number" && isFinite(n) ? n : typeof n === "string" && n.trim() !== "" && isFinite(+n) ? +n : null);
  const fmtN = (n) => Math.round(n).toLocaleString("en-US");
  const oneDec = (v) => String(+(+v).toFixed(1)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const realDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
  const dayN = (s) => Math.floor(Date.parse(s + "T00:00:00Z") / 86400000);
  const seg = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("en", { granularity: "grapheme" }) : null;
  const chars = (s) => (seg ? Array.from(seg.segment(s), (x) => x.segment) : Array.from(s));
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // "Neon Tetra" x 12 -> "Neon Tetras" (on the image only; the data keeps its names). Only plain English endings change:
  // anything ending in s, an invariant (Fish, Shrimp, Koi...), capitals, digits, accents or ")" stays as typed.
  const INVARIANT = /(fish|shrimp|sheep|deer|koi|moss|cherry shrimp|corydoras|otocinclus|pygmaeus|sterbai|julii|panda|series)$/i;
  const plural = (name, n) => {
    const s = str(name);
    if (!(n > 1) || !/[a-z]$/.test(s) || INVARIANT.test(s) || /(s|x|z)$/.test(s)) return s;
    const last = s.split(" ").pop();
    if (!/^[A-Za-z][a-z]+$/.test(last) && !/^[a-z]+$/.test(last)) return s;
    if (/(i|ae|um|us|is)$/.test(last) && s.includes(" ") && !/^(koi)$/i.test(last)) return s; // Latin: Apistogramma Agassizii
    if (/(ch|sh)$/.test(s)) return s + "es";
    if (/[^aeiou]y$/.test(s)) return s.slice(0, -1) + "ies";
    return s + "s";
  };
  const INVERT = /shrimp|snail|nerite|crab|crayfish|cray|lobster|prawn|clam|mussel|isopod|scud|starfish|urchin|anemone|coral|amano|neocaridina|caridina|ramshorn|mystery|apple snail|assassin|bladder|mts|trumpet/i;
  // animals in a shrimp tank that are not shrimp: the same list as the Fish card's NOT_SHRIMP (the estimate leaves them out)
  const NOT_SHRIMP = /snail|nerite|ramshorn|limpet|fish|pleco|otocinclus|cory|tetra|guppy|rasbora|betta/i;
  const AMPH = /axolotl|frog|newt|salamander|toad|caecilian/i;

  // ---- what goes on the image, from the card's data (see the Fish card's _shareData) ----
  // data: { name, group, line, volume, volumeUnit, calcVol, dims, started, today, livestock [{name,count}], est, plants [names],
  //         gear [{name, kind}], births, wcs, photo (data: URL) }
  const facts = (d, show) => {
    const S = { ...DEFAULT_SHOW, ...(show || {}) };
    const out = { name: str(d.name) || "My Tank", kicker: [], sub: [], stats: [], stock: null, plants: [], gear: [] };
    const today = realDate(d.today) ? d.today : new Date().toISOString().slice(0, 10);
    const rows = (Array.isArray(d.livestock) ? d.livestock : []).filter((x) => x && str(x.name) && !(num(x.count) === 0 || num(x.count) < 0))
      .map((x) => ({ name: str(x.name), n: num(x.count), raw: x.count }));
    rows.sort((a, b) => (b.n || 0) - (a.n || 0) || a.name.localeCompare(b.name));
    const group = str(d.group) || "Other", plants = (Array.isArray(d.plants) ? d.plants : []).map(str).filter(Boolean);
    // style words: the group as people say it, plus Planted for a tank with plants listed
    if (S.style) {
      // the water: the card passes "salt" / "brackish" (from the preset, a salinity target or the species); older callers a preset
      const water = { salt: "Saltwater", brackish: "Brackish" }[str(d.water)] || { marine: "Saltwater", brackish: "Brackish" }[str(d.waterPreset)] || "Freshwater";
      const g = { Fish: water, Shrimp: "Shrimp Tank", Invert: "Invertebrates", Amphibian: "Amphibian", Other: "" }[group];
      const words = [];
      if (plants.length >= 3 || (plants.length && group !== "Shrimp")) words.push("Planted");
      if (g != null) { if (g) words.push(g); } else words.push(group);
      if (d.rack) words.push("Shrimp Rack");
      out.kicker = [...new Set(words)].slice(0, 3);
    }
    if (S.size) {
      const v = num(d.volume), c = num(d.calcVol), unit = d.volumeUnit === "L" ? "L" : "gal";
      const val = v != null && v > 0 ? v : c != null && c > 0 ? c : null;
      if (val != null) {
        const shown = val >= 10 ? fmtN(val) : oneDec(val), one = shown === "1";
        out.sub.push(`${v == null ? "≈" : ""}${shown} ${unit === "L" ? (one ? "Liter" : "Liters") : one ? "Gallon" : "Gallons"}`);
      }
      if (str(d.dims)) out.sub.push(str(d.dims));
    }
    const days = realDate(d.started) && d.started <= today ? dayN(today) - dayN(d.started) : null;
    if (S.age && realDate(d.started) && d.started <= today) {
      const [y, m] = d.started.split("-");
      out.sub.push(days > 0 ? `Since ${MONTHS[+m - 1]} ${y}` : "Started Today");
    }
    // the stock: biggest first, a shrimp colony as its estimate ("~340 Blue Dream Shrimp")
    let colony = null, listed = rows;
    if (group === "Shrimp") {
      const shrimp = rows.filter((x) => !NOT_SHRIMP.test(x.name));
      const est = num(d.est), counted = shrimp.reduce((a, x) => a + (x.n > 0 ? x.n : 0), 0);
      const n = est != null && est > 0 ? est : counted;
      if (n > 0 && shrimp.length) {
        const base = str(d.line) || (shrimp.length === 1 ? shrimp[0].name : "Shrimp");
        colony = { v: `${est != null && est > 0 ? "~" : ""}${fmtN(n)}`, l: /shrimp/i.test(base) ? base : `${base} Shrimp`, n, counted, row: shrimp.length === 1 ? shrimp[0] : null };
        if (shrimp.length === 1) listed = rows.filter((x) => x !== shrimp[0]);
      }
    }
    // a shrimp kind counted by its estimate counts that way in the total too
    const total = rows.reduce((t, x) => t + (colony && colony.row === x ? colony.n : x.n > 0 ? x.n : 0), 0) + (colony && !colony.row ? colony.n - colony.counted : 0);
    const species = rows.length;
    if (S.stock && rows.length) {
      const allFish = rows.every((x) => !INVERT.test(x.name) && !AMPH.test(x.name)) && group !== "Shrimp" && group !== "Invert" && group !== "Amphibian";
      const onlyShrimp = rows.every((x) => /shrimp|neocaridina|caridina/i.test(x.name) || (group === "Shrimp" && !NOT_SHRIMP.test(x.name) && !AMPH.test(x.name)));
      const word = allFish ? "Fish" : onlyShrimp ? "Shrimp" : total === 1 ? "Animal" : "Animals";
      const tot = total > 0 ? `${fmtN(total)} ${word}` : "";
      out.stock = {
        items: listed.map((x) => ({ count: x.n != null ? fmtN(x.n) : str(x.raw), name: plural(x.name, x.n) })),
        total: tot,
      };
      if (colony) out.stats.push({ k: "colony", v: colony.v, l: colony.l });
    }
    if (S.days && days > 0) out.stats.push({ k: "days", v: fmtN(days), l: days === 1 ? "Day Running" : "Days Running" });
    if (S.species && species > 1) out.stats.push({ k: "species", v: fmtN(species), l: "Species" });
    const born = num(d.births);
    if (S.born && born > 0) out.stats.push({ k: "born", v: fmtN(born), l: "Born Here" });
    const wcs = num(d.wcs);
    if (S.wcs && wcs > 0) out.stats.push({ k: "wcs", v: fmtN(wcs), l: wcs === 1 ? "Water Change" : "Water Changes" });
    if (S.plants) out.plants = [...new Set(plants)];
    if (S.gear) out.gear = (Array.isArray(d.gear) ? d.gear : []).filter((g) => g && str(g.name)).map((g) => { const label = gearLabel(g.kind, g.name); return { name: str(g.name), label: label && !str(g.name).toLowerCase().includes(label.toLowerCase()) ? label : "" }; }); // (no "CO2 Pressurized CO2")
    out.icon = iconFor(group, plants.length, rows);
    out.photo = S.photo && typeof d.photo === "string" && /^data:image\//.test(d.photo) ? d.photo : null;
    // the photo's own shape (width / height): it is always shown whole, never cropped (unknown: 4:3)
    const pw = num(d.photoW), ph = num(d.photoH);
    out.photoAspect = pw > 0 && ph > 0 ? Math.min(5, Math.max(0.3, pw / ph)) : 4 / 3;
    return out;
  };
  const gearLabel = (kind, name) => {
    const k = String(kind || "").toLowerCase();
    if (k === "light" || /\blight|led\b/i.test(name)) return "Light";
    if (["canister", "hob", "sponge"].includes(k) || /filter/i.test(name)) return "Filter";
    if (k === "co2" || /co2/i.test(name)) return "CO2";
    return { heater: "Heater", wavemaker: "Flow", chiller: "Chiller", airpump: "Air" }[k] || "";
  };
  const iconFor = (group, nPlants, rows) => group === "Shrimp" ? "shrimp" : group === "Amphibian" || rows.some((x) => AMPH.test(x.name)) ? "frog"
    : group === "Invert" ? "snail" : group === "Fish" ? "fish" : nPlants ? "leaf" : "fish";

  // ---- measuring text: the browser's canvas when there is one, else a close estimate (tests in node) ----
  let mctx = null;
  const browserMeasure = () => {
    try { if (typeof document === "undefined") return null; const c = document.createElement("canvas"); const x = c.getContext && c.getContext("2d"); return x && typeof x.measureText === "function" ? x : null; } catch (e) { return null; }
  };
  const approx = (s, size, weight) => {
    let w = 0;
    for (const ch of chars(s)) {
      const cp = ch.codePointAt(0);
      w += cp > 0x2500 && ch.length > 1 || cp >= 0x1F000 ? 1.15 : cp > 0x2E80 ? 1 : /[il.,:;'!|Ij]/.test(ch) ? 0.28 : /[ \u00B7]/.test(ch) ? 0.3 : /[mwMW]/.test(ch) ? 0.86 : /[A-Z]/.test(ch) ? 0.68 : /[0-9]/.test(ch) ? 0.6 : 0.55;
    }
    return w * size * (weight >= 700 ? 1.06 : weight >= 600 ? 1.03 : 1);
  };
  const makeMeasure = (custom) => {
    if (custom) return custom;
    if (mctx === null) mctx = browserMeasure() || false;
    const cache = new Map();
    return (s, size, weight = 400, ls = 0) => {
      const k = `${weight}|${size}|${ls}|${s}`; if (cache.has(k)) return cache.get(k);
      let w;
      if (mctx) { mctx.font = `${weight} ${size}px ${FONT}`; w = mctx.measureText(s).width; } else w = approx(s, size, weight);
      w += ls * Math.max(0, chars(s).length - 1);
      cache.set(k, w); return w;
    };
  };

  // ---- text fitting ----
  const ELL = "…";
  const ellipsize = (M, s, maxW, size, weight, ls) => {
    if (M(s, size, weight, ls) <= maxW + 0.5) return s; // (+0.5: a width that fits exactly is not cut by rounding)
    const cs = chars(s);
    let lo = 0, hi = cs.length;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (M(cs.slice(0, mid).join("").trimEnd() + ELL, size, weight, ls) <= maxW + 0.5) lo = mid; else hi = mid - 1; }
    return lo ? cs.slice(0, lo).join("").trimEnd() + ELL : ELL;
  };
  // words into lines no wider than maxW; null when it needs more than maxLines (or a word is wider than a line)
  const wrap = (M, s, maxW, size, weight, maxLines, ls = 0) => {
    const words = s.split(" "), lines = [];
    let cur = "";
    for (const w of words) {
      if (M(w, size, weight, ls) > maxW) return null;
      const t = cur ? `${cur} ${w}` : w;
      if (M(t, size, weight, ls) <= maxW) cur = t; else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines.length <= maxLines ? lines : null;
  };
  // the biggest size (max..min) at which s fits in maxLines; at min, the last line is cut with "…"
  const fitLines = (M, s, maxW, max, min, weight, maxLines, ls = 0) => {
    for (let z = max; z >= min; z -= 2) { const l = wrap(M, s, maxW, z, weight, maxLines, ls); if (l) return { size: z, lines: l }; }
    // too long even at min: fill the lines word by word (a word wider than a line is cut), the last line ends with "…"
    const words = s.split(" ").map((w0) => ellipsize(M, w0, maxW, min, weight, ls)), lines = [];
    let cur = "", i = 0;
    for (; i < words.length; i++) {
      const t = cur ? `${cur} ${words[i]}` : words[i];
      if (M(t, min, weight, ls) <= maxW) { cur = t; continue; }
      lines.push(cur); cur = words[i];
      if (lines.length === maxLines) break;
    }
    if (lines.length < maxLines) { lines.push(cur); i = words.length; }
    // more words than lines: the last line ends at a word, then "…" (never in the middle of a word when a word can go)
    if (i < words.length) {
      const ws = lines[lines.length - 1].split(" ");
      while (ws.length > 1 && M(ws.join(" ") + ELL, min, weight, ls) > maxW + 0.5) ws.pop();
      const t = ws.join(" ").replace(/[\s,.;:·&-]+$/, "");
      lines[lines.length - 1] = M(t + ELL, min, weight, ls) <= maxW + 0.5 ? t + ELL : ellipsize(M, t, maxW, min, weight, ls);
    }
    return { size: min, lines };
  };

  // items laid out left to right in lines; when they don't all fit in maxLines, the last ones become "+N More"
  // widthOf(item, size) -> px; returns { size, lines: [[{item, x, w}]], more } (more = how many left out)
  const flow = (items, maxW, maxLines, gap, widthOf, moreW, sizes) => {
    const place = (list, size, withMore) => {
      const lines = [[]]; let x = 0;
      const put = (item, w) => {
        if (x > 0 && x + gap + w > maxW) { if (lines.length === maxLines) return false; lines.push([]); x = 0; }
        const at = x > 0 ? x + gap : 0; lines[lines.length - 1].push({ item, x: at, w: Math.min(w, maxW) }); x = at + Math.min(w, maxW); return true;
      };
      for (const it of list) if (!put(it, widthOf(it, size))) return null;
      if (withMore && !put({ more: withMore }, moreW(withMore, size))) return null;
      return lines;
    };
    for (const size of sizes) { const l = place(items, size, 0); if (l) return { size, lines: l, more: 0 }; }
    const size = sizes[sizes.length - 1];
    for (let k = items.length - 1; k >= 0; k--) { const l = place(items.slice(0, k), size, items.length - k); if (l) return { size, lines: l, more: items.length - k }; }
    return { size, lines: [[]], more: items.length };
  };

  // ---- the drawn icons (flat, like the app icon) for a tank with no photo, and the small Siphon fish ----
  // each returns ops in a 100 x 100 box placed at (x, y) and `box` px wide
  const FISH_BODY = "M8 52 Q40 16 74 50 Q40 88 8 52 Z", FISH_TAIL = "M70 51 L95 30 Q87 51 95 73 Z";
  const bez = (p, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); };
  const ICON = {
    fish: (P, E, C) => {
      P("M34 33 Q48 18 66 24 Q55 30 53 41 Z", C.fin); P(FISH_TAIL, C.main); P(FISH_BODY, C.main);
      P("M42 41 Q48 52 42 63", null, C.fin, 3.5); E(24, 49, 5, 5, 0, C.eye); E(25.6, 47.4, 1.6, 1.6, 0, "#FFFFFF");
    },
    shrimp: (P, E, C) => {
      const spine = [[30, 44], [72, 22], [98, 66], [60, 84]];
      P("M22 40 Q40 8 92 10", null, C.main, 1.6); P("M22 43 Q30 22 74 4", null, C.main, 1.6); P("M20 40 L4 35", null, C.main, 2.4);
      [[30, 52, 27, 63], [36, 54, 35, 65], [42, 54, 43, 65], [48, 53, 51, 63]].forEach(([a, b, c, d]) => P(`M${a} ${b} L${c} ${d}`, null, C.main, 2.4));
      const segs = [[0.3, 12.5], [0.43, 12], [0.55, 11], [0.66, 10], [0.76, 8.5], [0.85, 7]];
      segs.slice().reverse().forEach(([t, r]) => { const [cx, cy] = bez(spine, t), [nx, ny] = bez(spine, t + 0.01); E(cx, cy, r * 1.05, r, Math.atan2(ny - cy, nx - cx), C.main, C.line); });
      const [tx, ty] = bez(spine, 0.93), [ux, uy] = bez(spine, 0.94), ang = Math.atan2(uy - ty, ux - tx);
      [-0.55, 0, 0.55].forEach((d) => E(tx + Math.cos(ang + d) * 7, ty + Math.sin(ang + d) * 7, 8, 3.6, ang + d, C.fin));
      E(33, 43, 17, 11.5, -0.35, C.main, C.line); E(22, 39, 2.8, 2.8, 0, C.eye);
    },
    leaf: (P, E, C) => {
      P("M50 95 C16 72 14 34 50 5 C86 34 84 72 50 95 Z", C.main); P("M50 92 L50 20", null, C.line, 3);
      [[70, 33, 56], [70, 67, 56], [52, 36, 40], [52, 64, 40], [34, 41, 26], [34, 59, 26]].forEach(([y0, x1, y1]) => P(`M50 ${y0} Q${(50 + x1) / 2} ${(y0 + y1) / 2 + 3} ${x1} ${y1}`, null, C.line, 2.2));
    },
    snail: (P, E, C) => {
      P("M8 80 Q10 66 26 64 L86 70 Q94 76 86 80 Z", C.fin); P("M20 66 L12 46", null, C.fin, 3); P("M25 65 L24 44", null, C.fin, 3);
      E(12, 45, 3, 3, 0, C.fin); E(24, 43, 3, 3, 0, C.fin); E(60, 46, 28, 28, 0, C.main);
      P("M60 46 m0 -4 a4 4 0 1 1 -4 4 a8 8 0 1 1 8 8 a12 12 0 1 1 -12 -12 a16 16 0 1 1 16 16 a20 20 0 1 1 -20 -20", null, C.line, 3);
    },
    mark: (P, E, C) => { P(FISH_TAIL, C.main); P(FISH_BODY, C.main); E(24, 49, 5, 5, 0, C.eye); },
    frog: (P, E, C) => {
      E(50, 64, 36, 24, 0, C.main); E(32, 42, 12, 12, 0, C.main); E(68, 42, 12, 12, 0, C.main);
      E(32, 42, 5.5, 5.5, 0, C.eye); E(68, 42, 5.5, 5.5, 0, C.eye); P("M36 68 Q50 78 64 68", null, C.line, 3);
    },
  };
  const iconOps = (name, x, y, box, T, alpha = 1) => {
    const out = [], sc = box / 100;
    const C = { main: T.accent, fin: T.accent2, line: T.bg, eye: T.bg };
    const P = (d, fill, stroke, lw) => out.push({ k: "path", d, tx: x, ty: y, sc, fill: fill || null, stroke: stroke || null, lw: lw ? lw * sc : 0, alpha, cap: "round" });
    const E = (cx, cy, rx, ry, rot, fill, stroke) => out.push({ k: "ellipse", cx: x + cx * sc, cy: y + cy * sc, rx: rx * sc, ry: ry * sc, rot, fill, stroke: stroke || null, lw: stroke ? 1.6 * sc : 0, alpha });
    (ICON[name] || ICON.fish)(P, E, C);
    return out;
  };

  // ---- building the display list ----
  // ops: {k:"rect", x,y,w,h,r, fill, alpha, stroke, lw} {k:"text", x,y,s,size,weight,color,align,ls,alpha,shadow}
  // {k:"image", x,y,w,h, src} {k:"circle", cx,cy,r, fill|stroke, lw, alpha} {k:"path", d, tx,ty,sc, stroke|fill, lw, alpha}
  // fill may be a gradient: {lin:[x0,y0,x1,y1] | rad:[cx,cy,r], stops:[[at, color, alpha]]}
  const build = (data, opts = {}, measure) => {
    const L = LAYOUTS[opts.layout] || LAYOUTS.square, T = THEMES[opts.theme] || THEMES.deep;
    const F = facts(data, opts.show), M = makeMeasure(measure), W = L.w, H = L.h, key = opts.layout in LAYOUTS ? opts.layout : "square";
    const mark = opts.mark !== false;
    // levels of detail, tried from the richest until everything fits
    const P = key === "wide" ? 56 : 72;
    const base = {
      square: { photoH: 560, photoKeep: 480, photoMin: 360, titleMax: 92, titleMin: 50, titleLines: 2, statV: 66, statL: 21, stockMax: 34, stockMin: 26, stockLines: 3, chipMax: 27, chipMin: 22, plantRows: 2, gearRows: 1, gap: 42 },
      story: { photoH: 940, photoKeep: 760, photoMin: 600, titleMax: 112, titleMin: 60, titleLines: 3, statV: 84, statL: 24, stockMax: 42, stockMin: 32, stockLines: 8, chipMax: 32, chipMin: 26, plantRows: 3, gearRows: 2, gap: 56 },
      wide: { photoH: 0, photoKeep: 0, photoMin: 0, titleMax: 64, titleMin: 38, titleLines: 2, statV: 44, statL: 15, stockMax: 25, stockMin: 19, stockLines: 3, chipMax: 19, chipMin: 16, plantRows: 2, gearRows: 1, gap: 24 },
    }[key];
    const steps = [
      (l) => l.photoH - 40 >= l.photoKeep && ((l.photoH -= 40), true),
      (l) => l.gearRows > 1 && (l.gearRows--, true),
      (l) => l.plantRows > 1 && (l.plantRows--, true),
      (l) => l.stockLines > (key === "story" ? 5 : 2) && (l.stockLines--, true),
      (l) => l.photoH - 40 >= l.photoMin && ((l.photoH -= 40), true),
      (l) => l.gearRows > 0 && (l.gearRows--, true),
      (l) => l.titleLines > 2 && (l.titleLines--, true),
      (l) => l.titleMax - 8 >= l.titleMin && ((l.titleMax -= 8), true),
      (l) => l.stockLines > 1 && (l.stockLines--, true),
      (l) => l.plantRows > 0 && (l.plantRows--, true),
      (l) => l.titleLines > 1 && (l.titleLines--, true),
      (l) => !l.noStats && (l.noStats = true),
      (l) => l.stockLines > 0 && ((l.stockLines = 0), true),
    ];
    // a tall photo keeps its height (it's narrow already); the text gives way first
    if (F.photo && F.photoAspect < 1.2 && key !== "wide") Object.assign(base, key === "story" ? { photoKeep: 1000, photoMin: 880 } : { photoKeep: 560, photoMin: 500 });
    const lod = { ...base }, run = () => layout(F, lod, { L, T, M, W, H, P, key, mark });
    let res = run();
    for (const step of steps) { while (!res.fits && step(lod)) res = run(); if (res.fits) break; }
    // room left over: a taller photo (square, story) or the content centred beside it (landscape)
    if (res.fits && key !== "wide" && res.slack > 0) {
      let grow = Math.min(res.slack, (key === "story" ? 1480 : 860) - res.hero);
      if (F.photo && res.hero < Math.round(W / F.photoAspect) && grow > Math.round(W / F.photoAspect) - res.hero && grow <= 120) grow = Math.round(W / F.photoAspect) - res.hero; // up to its natural size, no thin bands
      // (a photo's hero only grows by a real amount: thin blurred bands around a photo look like a mistake)
      const nat = F.photo ? Math.round(W / F.photoAspect) : 0;
      if (grow > (F.photo && res.hero >= nat ? 120 : 0)) res = layout(F, { ...lod, photoH: res.hero + grow, grown: true }, { L, T, M, W, H, P, key, mark });
    }
    return { w: W, h: H, layout: key, theme: opts.theme in THEMES ? opts.theme : "deep", facts: F, lod, ops: res.ops, fits: res.fits };
  };

  const layout = (F, lod, ctx) => {
    const { T, M, W, H, P, key, mark } = ctx;
    const ops = [];
    const bgOps = [], contentOps = [];
    // background: the theme colour with a soft glow
    bgOps.push({ k: "rect", x: 0, y: 0, w: W, h: H, fill: T.bg });
    // the hero: the photo, or a drawn scene in the theme's colours with the group's icon
    const wide = key === "wide";
    let hw = wide ? Math.round(W * 0.46) : W, hh = wide ? H : lod.photoH;
    if (F.photo) {
      // the user's photo is never cropped: the whole photo at its own shape, the space around it filled with a soft blurred,
      // darkened copy of itself. Square / Story: across the full width (a tall photo: as tall as the hero allows, centred);
      // Landscape: full height on the left (a very wide photo: as wide as the left side allows, centred)
      const a = F.photoAspect;
      let px, py, pw, ph;
      if (wide) {
        hw = Math.min(Math.round(H * a), Math.round(W * 0.5)); hh = H;
        if (Math.round(H * a) <= hw) { pw = hw; ph = H; } else { pw = hw; ph = Math.round(hw / a); }
        px = 0; py = Math.round((H - ph) / 2);
      } else {
        const nat = Math.round(W / a);
        hh = lod.grown ? lod.photoH : Math.min(lod.photoH, nat);
        if (nat <= hh) { pw = W; ph = nat; } else { ph = hh; pw = Math.round(hh * a); }
        px = Math.round((W - pw) / 2); py = Math.round((hh - ph) / 2);
      }
      if (pw < hw - 1 || ph < hh - 1) {
        bgOps.push({ k: "image", x: 0, y: 0, w: hw, h: hh, src: "photo", fit: "cover", blur: 40, dim: T.dark ? 0.5 : 0.8 });
        // the blurred band under the photo melts into the page
        if (!wide && py + ph < hh) bgOps.push({ k: "rect", x: 0, y: py + ph, w: W, h: hh - py - ph + 1, fill: { lin: [0, py + ph, 0, hh], stops: [[0, T.bg, 0.15], [1, T.bg, 1]] } });
      }
      bgOps.push({ k: "image", x: px, y: py, w: pw, h: ph, src: "photo", fit: "whole" });
    } else scene(bgOps, F, T, 0, 0, hw, hh, key);
    // the scrim that melts the drawn scene into the page (a photo gets none: nothing is drawn over it)
    if (F.photo) { /* none */ } else if (wide) bgOps.push({ k: "rect", x: hw - 220, y: 0, w: 221, h: H, fill: { lin: [hw - 220, 0, hw, 0], stops: [[0, T.bg, 0], [1, T.bg, 1]] } });
    else {
      const sh = Math.round(hh * (F.photo ? (T.dark ? 0.5 : 0.24) : 0.42));
      bgOps.push({ k: "rect", x: 0, y: hh - sh, w: W, h: sh + 1, fill: { lin: [0, hh - sh, 0, hh], stops: [[0, T.bg, 0], [0.55, T.bg, 0.72], [1, T.bg, 1]] } });
      if (F.photo) bgOps.push({ k: "rect", x: 0, y: 0, w: W, h: 160, fill: { lin: [0, 0, 0, 160], stops: [[0, "#000000", 0.28], [1, "#000000", 0]] } });
    }
    // a soft glow over the page (and the foot of the hero), so the hero and the page are one surface
    bgOps.push({ k: "rect", x: 0, y: 0, w: W, h: H, fill: { rad: [W * 0.85, H * 1.05, Math.max(W, H) * 0.75], stops: [[0, T.bg2, 0.75], [1, T.bg2, 0]] } });
    // the content column
    const x = wide ? hw + (F.photo ? 48 : 20) : P, w = wide ? W - x - P : W - 2 * P;
    const footH = mark ? (key === "story" ? 120 : key === "wide" ? 62 : 84) : (key === "story" ? 70 : 44);
    // the text starts under a photo (never over it); over a drawn scene it starts on the scene's fade
    let y = wide ? P - 4 : F.photo ? hh + Math.round(lod.gap * 0.5) : hh - Math.round((key === "story" ? 0.13 : 0.16) * hh);
    const shadow = null;
    // kicker: style words, small capitals spaced out, in the accent colour
    if (F.kicker.length) {
      const ks = key === "story" ? 26 : key === "wide" ? 15 : 22, ls = ks * 0.22;
      const s = ellipsize(M, F.kicker.join("  ·  ").toUpperCase(), w, ks, 700, ls);
      y += ks;
      contentOps.push({ k: "text", x, y, s, size: ks, weight: 700, color: T.accent, ls, shadow });
      y += Math.round(ks * 0.75);
    }
    // the name, big
    const tl = fitLines(M, F.name, w, lod.titleMax, lod.titleMin, 800, lod.titleLines, -0.01 * lod.titleMax);
    const lh = Math.round(tl.size * 1.06);
    tl.lines.forEach((ln, i) => { contentOps.push({ k: "text", x, y: y + Math.round(tl.size * 0.92) + i * lh, s: ln, size: tl.size, weight: 800, color: T.text, ls: -0.01 * tl.size, shadow }); });
    y += Math.round(tl.size * 0.92) + (tl.lines.length - 1) * lh;
    // size · dimensions · since
    if (F.sub.length) {
      const ss = key === "story" ? 36 : key === "wide" ? 21 : 30;
      const fit = fitLines(M, F.sub.join("  ·  "), w, ss, Math.round(ss * 0.8), 500, 1);
      y += Math.round(fit.size * 1.55) + Math.round(tl.size * 0.12);
      contentOps.push({ k: "text", x, y, s: fit.lines[0], size: fit.size, weight: 500, color: T.muted, shadow });
    }
    const gap = lod.gap;
    // the stats: big numbers in a row (4 at most; Story 2 rows of up to 3 when there are more)
    const stats = lod.noStats ? [] : F.stats.slice(0, key === "story" ? 6 : key === "wide" && F.photo ? 3 : 4);
    if (stats.length) {
      y += gap + 6;
      const perRow = key === "story" && stats.length > 4 ? 3 : stats.length;
      const rowsN = Math.ceil(stats.length / perRow);
      for (let r = 0; r < rowsN; r++) {
        const row = stats.slice(r * perRow, r * perRow + perRow), cw = w / perRow;
        let vs = lod.statV;
        const pad = Math.round(lod.statV * 0.38);
        for (const st of row) while (vs > lod.statV * 0.55 && M(st.v, vs, 800, -0.01 * vs) > cw - 2 * pad) vs -= 2;
        const ls = lod.statL;
        let maxLab = 1;
        const cells = row.map((st, i) => {
          const lab = st.l.toUpperCase();
          let lines = null;
          for (let z = ls; z >= Math.round(ls * 0.86) && !lines; z--) if (M(lab, z, 700, z * 0.1) <= cw - 2 * pad) lines = { size: z, lines: [lab] };
          if (!lines) lines = fitLines(M, lab, cw - 2 * pad, ls, Math.max(13, Math.round(ls * 0.8)), 700, 2, ls * 0.1);
          maxLab = Math.max(maxLab, lines.lines.length);
          return { st, i, lines };
        });
        const top = y;
        cells.forEach(({ st, i, lines }) => {
          const cx = x + i * cw + (i ? pad : 0);
          if (i) contentOps.push({ k: "rect", x: x + i * cw, y: top + 4, w: 2, h: Math.round(vs * 1.06 + ls * (1.35 + 1.25 * (maxLab - 1))), fill: T.accent, alpha: 0.22 });
          contentOps.push({ k: "text", x: cx, y: top + Math.round(vs * 0.86), s: st.v, size: vs, weight: 800, color: T.accent, ls: -0.01 * vs });
          lines.lines.forEach((ln, j) => contentOps.push({ k: "text", x: cx, y: top + Math.round(vs * 1.06) + Math.round(lines.size * 1.1) + j * Math.round(lines.size * 1.25), s: ln, size: lines.size, weight: 700, color: T.muted, ls: lines.size * 0.1 }));
        });
        y = top + Math.round(vs * 1.06) + Math.round(ls * 1.1) + (maxLab - 1) * Math.round(ls * 1.25) + (r < rowsN - 1 ? gap : 0);
      }
    }
    // section heading: small capitals with a total on the right
    const head = (label, right) => {
      const hs = key === "story" ? 24 : key === "wide" ? 14 : 20, ls = hs * 0.22;
      y += gap + hs;
      contentOps.push({ k: "text", x, y, s: label.toUpperCase(), size: hs, weight: 800, color: T.accent, ls });
      if (right) { const lw = M(label.toUpperCase() + "  ·  ", hs, 800, ls); contentOps.push({ k: "text", x: x + lw, y, s: ellipsize(M, right.toUpperCase(), w - lw, hs, 800, ls), size: hs, weight: 800, color: T.muted, ls }); contentOps.push({ k: "text", x: x + M(label.toUpperCase(), hs, 800, ls), y, s: "  ·  ", size: hs, weight: 800, color: T.muted, ls }); }
      y += Math.round(hs * 0.7);
    };
    // the stock
    if (F.stock && F.stock.items.length && lod.stockLines > 0) {
      head("Livestock", F.stock.total);
      if (key === "story") {
        // one row each: the count in a column, then the name
        const items = F.stock.items, n = items.length <= lod.stockLines ? items.length : lod.stockLines - 1;
        const fs = lod.stockMax, cs = Math.round(fs * 1.05), rh = Math.round(fs * 1.62);
        const cw = Math.max(...items.slice(0, n).map((it) => M(it.count, cs, 800))) + 26;
        for (let i = 0; i < n; i++) {
          const it = items[i], by = y + Math.round(rh * 0.78) + i * rh;
          contentOps.push({ k: "text", x: x + cw - 26, y: by, s: it.count, size: cs, weight: 800, color: T.accent, align: "right" });
          contentOps.push({ k: "text", x: x + cw, y: by, s: ellipsize(M, it.name, w - cw, fs, 500, 0), size: fs, weight: 500, color: T.text });
          if (i < n - 1 || n < items.length) contentOps.push({ k: "rect", x, y: y + (i + 1) * rh, w, h: 1.5, fill: T.text, alpha: 0.1 });
        }
        y += n * rh;
        if (n < items.length) {
          const ms = Math.round(fs * 0.78), label = `+${items.length - n} More`, pw = M(label, ms, 700) + ms * 1.7, ph = Math.round(ms * 1.95);
          y += 14;
          contentOps.push({ k: "rect", x, y, w: pw, h: ph, r: ph / 2, fill: T.accent, alpha: 0.22 });
          contentOps.push({ k: "text", x: x + pw / 2, y: y + Math.round(ph / 2 + ms * 0.36), s: label, size: ms, weight: 700, color: T.text, align: "center" });
          y += ph;
        }
      } else {
        // flowing: "12 Neon Tetras · 8 Harlequin Rasboras · …", counts in the accent colour
        const sizes = []; for (let z = lod.stockMax; z >= lod.stockMin; z -= 2) sizes.push(z);
        const sep = (z) => M("  ·  ", z, 500);
        const parts = (it, z) => ({ cw: M(it.count, z, 800), sp: M(" ", z, 500), nw: M(it.name, z, 500) });
        const fl = flow(F.stock.items, w, lod.stockLines, 0, (it, z) => { const p = parts(it, z); return p.cw + p.sp + p.nw + sep(z); }, (n, z) => M(`+${n} More`, z, 700), sizes);
        const z = fl.size, lh2 = Math.round(z * 1.45);
        fl.lines.forEach((line, li) => {
          const by = y + Math.round(z * 1.05) + li * lh2;
          line.forEach((p, pi) => {
            if (p.item.more) { contentOps.push({ k: "text", x: x + p.x, y: by, s: `+${p.item.more} More`, size: z, weight: 700, color: T.muted }); return; }
            const pp = parts(p.item, z), last = pi === line.length - 1 && !(li === fl.lines.length - 1 && fl.more);
            const room = p.w - pp.cw - pp.sp - (last ? 0 : sep(z));
            contentOps.push({ k: "text", x: x + p.x, y: by, s: p.item.count, size: z, weight: 800, color: T.accent });
            contentOps.push({ k: "text", x: x + p.x + pp.cw + pp.sp, y: by, s: ellipsize(M, p.item.name, Math.max(room, M(ELL, z, 500)), z, 500, 0), size: z, weight: 500, color: T.text });
            if (!last) contentOps.push({ k: "text", x: x + p.x + p.w - sep(z), y: by, s: "  ·  ", size: z, weight: 500, color: T.muted });
          });
        });
        y += Math.round(z * 1.05) + (fl.lines.length - 1) * lh2 + Math.round(z * 0.3);
      }
    }
    // chips: plants, then the gear picked
    const chips = (label, items, rows, labelOf) => {
      if (!items.length || rows <= 0) return;
      head(label, "");
      y += 6;
      const sizes = []; for (let z = lod.chipMax; z >= lod.chipMin; z -= 1) sizes.push(z);
      const padX = (z) => Math.round(z * 0.85), g = Math.round(lod.chipMax * 0.45);
      const pre = (it, z) => (labelOf(it) ? M(labelOf(it).toUpperCase(), Math.max(13, Math.round(z * 0.72)), 800, z * 0.1) + Math.round(z * 0.5) : 0);
      const fl = flow(items, w, rows, g, (it, z) => 2 * padX(z) + pre(it, z) + M(it.name || it, z, 500), (n, z) => 2 * padX(z) + M(`+${n} More`, z, 700), sizes);
      const z = fl.size, ch = Math.round(z * 1.95), rg = Math.round(g * 0.9);
      fl.lines.forEach((line, li) => {
        const cy = y + li * (ch + rg);
        line.forEach((p) => {
          const more = !!p.item.more;
          contentOps.push({ k: "rect", x: x + p.x, y: cy, w: p.w, h: ch, r: ch / 2, fill: T.accent, alpha: more ? 0.22 : 0.1, stroke: T.accent, salpha: more ? 0 : 0.42, lw: 2 });
          const by = cy + Math.round(ch / 2 + z * 0.36);
          if (more) { contentOps.push({ k: "text", x: x + p.x + p.w / 2, y: by, s: `+${p.item.more} More`, size: z, weight: 700, color: T.text, align: "center" }); return; }
          let tx = x + p.x + padX(z);
          const lab = labelOf(p.item);
          if (lab) { const ls = Math.max(13, Math.round(z * 0.72)); contentOps.push({ k: "text", x: tx, y: by - 1, s: lab.toUpperCase(), size: ls, weight: 800, color: T.accent, ls: z * 0.1 }); tx += pre(p.item, z); }
          contentOps.push({ k: "text", x: tx, y: by, s: ellipsize(M, p.item.name || p.item, x + p.x + p.w - padX(z) - tx, z, 500, 0), size: z, weight: 500, color: T.text });
        });
      });
      y += fl.lines.length * ch + (fl.lines.length - 1) * rg;
    };
    chips("Plants", F.plants.map((n) => ({ name: n })), lod.plantRows, () => "");
    chips("Equipment", F.gear, lod.gearRows, (g) => g.label);
    // the Siphon mark: a small drop and "Made With Siphon", bottom right (bottom centre on a Story)
    if (mark) {
      const ms = key === "story" ? 26 : key === "wide" ? 16 : 21, dz = Math.round(ms * 1.25), txt = "Made With Siphon";
      const tw = M(txt, ms, 700, ms * 0.04), total = dz + Math.round(ms * 0.5) + tw;
      const mx = W - P - total, my = H - (key === "story" ? 64 : key === "wide" ? 34 : 48);
      contentOps.push(...iconOps("mark", mx, my - dz * 0.78, dz, T, 0.9).map((o) => ({ ...o, mark: true })));
      contentOps.push({ k: "text", x: mx + dz + Math.round(ms * 0.5), y: my, s: txt, size: ms, weight: 700, color: T.text, alpha: 0.72, ls: ms * 0.04, mark: true });
    }
    const limit = H - footH;
    ops.push(...bgOps, ...contentOps);
    // landscape: the content centred in the space beside the photo
    if (wide && y < limit) {
      const shift = Math.round((limit - y - (P - 4)) / 2 * 0.9);
      if (shift > 0) contentOps.forEach((o) => { if (!o.mark && o.y != null) o.y += shift; });
    }
    return { ops, fits: y <= limit, slack: limit - y, bottom: y, hero: hh };
  };

  // the drawn hero for a tank with no photo: deep water, light rays, bubbles, a sandy floor and the group's icon
  const scene = (out, F, T, x, y, w, h, key) => {
    const R = rng(hash(F.name));
    out.push({ k: "rect", x, y, w, h, fill: { lin: [x, y, x, y + h], stops: [[0, T.bg2, 1], [1, T.bg, 1]] } });
    out.push({ k: "rect", x, y, w, h, fill: { rad: [x + w * 0.5, y + h * 0.05, Math.max(w, h) * 0.8], stops: [[0, T.accent, 0.3], [0.6, T.accent, 0.05], [1, T.accent, 0]] } });
    // rays from the top
    for (let i = 0; i < 6; i++) {
      const cx = x + w * (0.1 + 0.16 * i + (R() - 0.5) * 0.08), top = Math.max(18, w * 0.035 * (0.6 + R())), bot = top * (3 + R() * 2.5);
      out.push({ k: "poly", pts: [[cx - top, y], [cx + top, y], [cx + bot + w * 0.12, y + h * 0.95], [cx - bot + w * 0.12, y + h * 0.95]], fill: { lin: [0, y, 0, y + h * 0.95], stops: [[0, T.dark ? T.text : "#FFFFFF", T.dark ? 0.12 : 0.5], [1, T.dark ? T.text : "#FFFFFF", 0]] } });
    }
    // the floor: two soft dunes
    out.push({ k: "path", d: `M0 ${h * 0.86} C${w * 0.25} ${h * 0.8} ${w * 0.5} ${h * 0.92} ${w} ${h * 0.84} L${w} ${h} L0 ${h} Z`, tx: x, ty: y, sc: 1, fill: T.accent, alpha: 0.1 });
    out.push({ k: "path", d: `M0 ${h * 0.92} C${w * 0.3} ${h * 0.88} ${w * 0.7} ${h * 0.97} ${w} ${h * 0.9} L${w} ${h} L0 ${h} Z`, tx: x, ty: y, sc: 1, fill: T.accent, alpha: 0.12 });
    // bubbles
    const nB = key === "story" ? 22 : 14;
    for (let i = 0; i < nB; i++) {
      const r = 4 + R() * (key === "story" ? 16 : 12);
      out.push({ k: "circle", cx: x + w * (0.05 + R() * 0.9), cy: y + h * (0.06 + R() * 0.7), r, stroke: T.text, lw: 2, alpha: 0.12 + R() * 0.2 });
    }
    // the icon, big, as line art with a soft glow
    const box = Math.min(w, h) * (key === "wide" ? 0.5 : 0.46), ix = x + (w - box) / 2, iy = y + (h - box) / 2 - h * (key === "wide" ? 0.02 : 0.1);
    out.push({ k: "circle", cx: ix + box / 2, cy: iy + box / 2, r: box * 0.62, fill: { rad: [ix + box / 2, iy + box / 2, box * 0.62], stops: [[0, T.accent, 0.22], [1, T.accent, 0]] } });
    out.push(...iconOps(F.icon, ix, iy, box, T, 0.96));
  };

  // ---- SVG (tests, and a picture anywhere a canvas can't be had) ----
  const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const svg = (list, imgs = {}) => {
    const defs = [], body = [];
    let n = 0;
    const paint = (f) => {
      if (!f || typeof f === "string") return [f || "none", ""];
      const id = `g${n++}`, st = f.stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("");
      defs.push(f.lin ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f.lin[0]}" y1="${f.lin[1]}" x2="${f.lin[2]}" y2="${f.lin[3]}">${st}</linearGradient>`
        : `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${f.rad[0]}" cy="${f.rad[1]}" r="${f.rad[2]}">${st}</radialGradient>`);
      return [`url(#${id})`, ""];
    };
    const al = (o) => (o.alpha != null && o.alpha !== 1 ? ` opacity="${o.alpha}"` : "");
    for (const o of list.ops) {
      if (o.k === "rect") {
        const [f] = paint(o.fill);
        body.push(`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}"${o.r ? ` rx="${o.r}"` : ""} fill="${f}"${o.alpha != null ? ` fill-opacity="${o.alpha}"` : ""}${o.stroke && o.salpha ? ` stroke="${o.stroke}" stroke-opacity="${o.salpha}" stroke-width="${o.lw || 1}"` : ""}/>`);
      } else if (o.k === "image") {
        const src = imgs[o.src] || list.facts.photo || "";
        if (o.fit === "cover") { const id = `f${n++}`; defs.push(`<filter id="${id}"><feGaussianBlur stdDeviation="${o.blur || 0}"/></filter>`); body.push(`<image data-fit="cover" href="${xml(src)}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" preserveAspectRatio="xMidYMid slice" filter="url(#${id})" opacity="${o.dim == null ? 1 : o.dim}"/>`); }
        else body.push(`<image data-fit="whole" href="${xml(src)}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" preserveAspectRatio="xMidYMid meet"/>`);
      } else if (o.k === "circle") {
        const [f] = paint(o.fill);
        body.push(`<circle cx="${o.cx}" cy="${o.cy}" r="${o.r}" fill="${o.fill ? f : "none"}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.lw || 1}"` : ""}${al(o)}/>`);
      } else if (o.k === "ellipse") {
        const [f] = paint(o.fill);
        body.push(`<ellipse cx="${o.cx}" cy="${o.cy}" rx="${o.rx}" ry="${o.ry}" transform="rotate(${+(o.rot * 180 / Math.PI).toFixed(2)} ${o.cx} ${o.cy})" fill="${f}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.lw}"` : ""}${al(o)}/>`);
      } else if (o.k === "poly") {
        const [f] = paint(o.fill);
        body.push(`<polygon points="${o.pts.map((p) => p.join(",")).join(" ")}" fill="${f}"${al(o)}/>`);
      } else if (o.k === "path") {
        const [f] = paint(o.fill);
        body.push(`<path d="${xml(o.d)}" transform="translate(${o.tx} ${o.ty}) scale(${o.sc})" fill="${o.fill ? f : "none"}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${(o.lw || 1) / o.sc}" stroke-linecap="round" stroke-linejoin="round"` : ""}${al(o)}/>`);
      } else if (o.k === "text") {
        body.push(`<text x="${o.x}" y="${o.y}" font-family="${xml(FONT)}" font-size="${o.size}" font-weight="${o.weight || 400}" fill="${o.color}"${o.align === "right" ? ` text-anchor="end"` : o.align === "center" ? ` text-anchor="middle"` : ""}${o.ls ? ` letter-spacing="${+o.ls.toFixed(2)}"` : ""}${al(o)}>${xml(o.s)}</text>`);
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${list.w}" height="${list.h}" viewBox="0 0 ${list.w} ${list.h}"><defs>${defs.join("")}</defs>${body.join("")}</svg>`;
  };

  // ---- canvas ----
  const grad = (c, f) => {
    if (!f || typeof f === "string") return f;
    const g = f.lin ? c.createLinearGradient(...f.lin) : c.createRadialGradient(f.rad[0], f.rad[1], 0, f.rad[0], f.rad[1], f.rad[2]);
    f.stops.forEach(([o, col, a]) => g.addColorStop(o, rgba(col, a)));
    return g;
  };
  const rgba = (hex, a) => { const h = hex.replace("#", ""); const v = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16); return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a == null ? 1 : a})`; };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); if (!r) { c.rect(x, y, w, h); return; } r = Math.min(r, w / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const draw = (c, list, imgs = {}) => {
    for (const o of list.ops) {
      c.save();
      if (o.k === "rect") {
        c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.fillStyle = grad(c, o.fill); rr(c, o.x, o.y, o.w, o.h, o.r); c.fill();
        if (o.stroke && o.salpha) { c.globalAlpha = o.salpha; c.strokeStyle = o.stroke; c.lineWidth = o.lw || 1; rr(c, o.x + 1, o.y + 1, o.w - 2, o.h - 2, o.r ? o.r - 1 : 0); c.stroke(); }
      } else if (o.k === "image") {
        const im = imgs[o.src];
        if (im && im.width) {
          c.beginPath(); c.rect(o.x, o.y, o.w, o.h); c.clip();
          if (o.fit === "cover") {
            // the blurred fill behind the photo (cropped to fill: it is only the backdrop), drawn a little larger so the blur
            // has no soft edges
            const g = (o.blur || 0) * 2, bw = o.w + 2 * g, bh = o.h + 2 * g, s = Math.max(bw / im.width, bh / im.height), sw = bw / s, sh = bh / s;
            if ("filter" in c) c.filter = `blur(${o.blur || 0}px) brightness(${o.dim == null ? 1 : o.dim})`; else c.globalAlpha = o.dim == null ? 1 : o.dim;
            c.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, o.x - g, o.y - g, bw, bh);
          } else c.drawImage(im, 0, 0, im.width, im.height, o.x, o.y, o.w, o.h); // the whole photo, never cropped
        }
      } else if (o.k === "circle") {
        c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.beginPath(); c.arc(o.cx, o.cy, o.r, 0, Math.PI * 2);
        if (o.fill) { c.fillStyle = grad(c, o.fill); c.fill(); }
        if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = o.lw || 1; c.stroke(); }
      } else if (o.k === "ellipse") {
        c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.beginPath(); c.ellipse(o.cx, o.cy, o.rx, o.ry, o.rot || 0, 0, Math.PI * 2);
        c.fillStyle = grad(c, o.fill); c.fill();
        if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = o.lw || 1; c.stroke(); }
      } else if (o.k === "poly") {
        c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.beginPath(); o.pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.fillStyle = grad(c, o.fill); c.fill();
      } else if (o.k === "path") {
        c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.translate(o.tx, o.ty); c.scale(o.sc, o.sc);
        const p = new Path2D(o.d);
        if (o.fill) { c.fillStyle = grad(c, o.fill); c.fill(p); }
        if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = (o.lw || 1) / o.sc; c.lineCap = "round"; c.lineJoin = "round"; c.stroke(p); }
      } else if (o.k === "text") {
        c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.font = `${o.weight || 400} ${o.size}px ${FONT}`; c.fillStyle = o.color;
        c.textAlign = o.align || "left"; c.textBaseline = "alphabetic";
        if ("letterSpacing" in c) c.letterSpacing = `${o.ls || 0}px`;
        if (o.shadow) { c.shadowColor = rgba(o.shadow.color, o.shadow.alpha); c.shadowBlur = o.shadow.blur; c.shadowOffsetY = 2; }
        c.fillText(o.s, o.x, o.y);
      }
      c.restore();
    }
  };

  // ---- in the browser: load the photo, lay out with real text widths, draw ----
  const imgCache = new Map();
  const loadImg = (src) => {
    if (!src) return Promise.resolve(null);
    if (imgCache.has(src)) return imgCache.get(src);
    const p = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    imgCache.set(src, p);
    if (imgCache.size > 8) imgCache.delete(imgCache.keys().next().value);
    return p;
  };
  // draws onto `canvas` (its own size: the preview is a scaled copy); resolves with the display list
  const paint = async (canvas, data, opts) => {
    const F = facts(data, opts.show), im = F.photo ? await loadImg(F.photo) : null;
    const list = build(im ? { ...data, photoW: im.naturalWidth || im.width, photoH: im.naturalHeight || im.height } : { ...data, photo: null }, opts);
    const c = canvas.getContext("2d");
    c.setTransform(canvas.width / list.w, 0, 0, canvas.height / list.h, 0, 0);
    c.clearRect(0, 0, list.w, list.h);
    draw(c, list, { photo: im });
    c.setTransform(1, 0, 0, 1, 0, 0);
    return list;
  };
  // the full-size PNG: { dataUrl, base64, blob?, name, list }
  const png = async (data, opts) => {
    const L = LAYOUTS[opts.layout] || LAYOUTS.square;
    const canvas = document.createElement("canvas"); canvas.width = L.w; canvas.height = L.h;
    if (!canvas.getContext || !canvas.getContext("2d")) throw new Error("This Device Can't Draw Images");
    const list = await paint(canvas, data, opts);
    const dataUrl = canvas.toDataURL("image/png");
    if (!/^data:image\/png;base64,/.test(dataUrl)) throw new Error("The Image Couldn't Be Made");
    const slug = str(data.name).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "tank";
    return { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(",") + 1), name: `siphon-${slug}-${list.layout}.png`, list };
  };

  ARC.shareCard = { FONT, LAYOUTS, THEMES, SECTIONS, STATS, DEFAULT_SHOW, ICON, facts, build, svg, draw, paint, png, plural, approx, loadImg };
})();
