// Corkbark: Share Animal (a showcase image of one animal to post in groups and stories) and Growth (the animal page's
// charts: weight, length, sheds, feedings a month, and a gentle "longer than usual" note). Pure functions: rapp.js hands
// in the model's animal and gets back plain data, a display list (rects, text, the photo) or SVG strings. The display
// list is drawn to a canvas for the PNG and written as SVG for the preview and the tests. Text on the image is only
// canvas / SVG text (XML-escaped), never HTML. No care verdicts on the image: it's a brag, not a report.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReptileShare = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const RMOD = () => (typeof window !== "undefined" && window.ReptileModel) || require("./rmodel.js");
  const DAY = 86400000;
  const FONT = `Inter, Roboto, "Segoe UI", "Helvetica Neue", Arial, "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  const LAYOUTS = {
    square: { w: 1080, h: 1080, name: "Square", hint: "Instagram · Facebook" },
    story: { w: 1080, h: 1920, name: "Story", hint: "Stories · Reels" },
  };
  // Corkbark's own palette (styles.css): deep forest green with amber, and a light sand one
  const THEMES = {
    forest: { name: "Forest", bg: "#06140a", bg2: "#123020", panel: "#0d2013", text: "#f6eadb", muted: "#a9c2ae", accent: "#f0a344", accent2: "#93b46c", tile: "#163a22" },
    sand: { name: "Sand", bg: "#f7efe2", bg2: "#e8d6b8", panel: "#fffaf2", text: "#1d2a1f", muted: "#5f6d5f", accent: "#b8620e", accent2: "#4e7a32", tile: "#efe2cc" },
  };
  // what can be hidden (each a switch in the Share sheet)
  const TOGGLES = [["photo", "Photo"], ["age", "Age"], ["weight", "Weight"], ["sex", "Sex"], ["enclosure", "Enclosure"], ["stats", "Fun Stats"]];
  const DEFAULT_SHOW = { photo: true, age: true, weight: true, sex: true, enclosure: true, stats: true };

  const str = (x) => (x == null ? "" : String(x)).replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim();
  // one reader per value (D9): the model's, so a value never reads in one screen and not in another
  const num = (v) => RMOD().num(v);
  // one reader per value (D9): the model's, so a value never reads in one screen and not in another
  const realDate = (v) => RMOD().realDate(v);
  const dnum = (s) => Date.parse(s + "T00:00:00Z");
  const days = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
  const fmtN = (n) => Math.round(n).toLocaleString("en-US");
  const fmtG = (g) => String(+(+g).toFixed(1)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const g2oz = (g) => (+g / 28.3495).toFixed(+g >= 283 ? 1 : 2).replace(/\.?0+$/, "");
  const fmtWeight = (g) => `${fmtG(g)} g (${g2oz(g)} oz)`;
  const fmtIn = (v) => `${String(+(+v).toFixed(1))} in`;
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MON = MONTHS.map((m) => m.slice(0, 3));
  const prettyD = (s) => { const [y, m, d] = s.split("-").map(Number); return `${MON[m - 1]} ${d}, ${y}`; };
  const plural = (n, one, many) => `${fmtN(n)} ${n === 1 ? one : many || one + "s"}`;
  const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---- age: calendar years and months from a date to today ----
  // {y, m, d, total (days), text: "2 Years 3 Months" | "5 Months" | "3 Weeks" | "4 Days" | "Today"} or null
  function age(from, today) {
    if (!realDate(from) || !realDate(today) || from > today) return null;
    const [fy, fm, fd] = from.split("-").map(Number), [ty, tm, td] = today.split("-").map(Number);
    let y = ty - fy, m = tm - fm;
    // the month is full on the same day of the month, or on the month's last day when it is shorter (Jan 31 → Feb 28 is a
    // month; a Feb 29 hatchling is a year older on Feb 28: test1340). The photo timeline counts the same way (Stephen,
    // Jan 1 2027: Feb 28 everywhere; test7002)
    const lastOfTm = new Date(Date.UTC(ty, tm, 0)).getUTCDate();
    if (td < Math.min(fd, lastOfTm)) m--;
    if (m < 0) { y--; m += 12; }
    const total = days(from, today);
    let text;
    if (y > 0) text = `${plural(y, "Year")}${m ? ` ${plural(m, "Month")}` : ""}`;
    else if (m > 0) text = plural(m, "Month");
    else if (total >= 14) text = plural(Math.floor(total / 7), "Week");
    else text = total === 0 ? "Today" : plural(total, "Day");
    return { y, m, total, text };
  }

  // ---- what goes on the image, from the model's animal ----
  // a: the model's animal (name, species, morph, sex, enclosure, hatched, acquired, weights, lastW, logs, sheds, trackWeight)
  // opts: { today, show, sci (the care guide's scientific name), photo (data: URL) }
  function facts(a, opts = {}) {
    const S = { ...DEFAULT_SHOW, ...(opts.show || {}) };
    const today = realDate(opts.today) ? opts.today : new Date().toISOString().slice(0, 10);
    const out = { name: str(a.name) || "My Animal", species: str(a.species), sci: str(opts.sci), morph: str(a.morph), tiles: [], stats: [], photo: S.photo && opts.photo ? opts.photo : "", show: S };
    if (out.sci && out.species && out.sci.toLowerCase() === out.species.toLowerCase()) out.sci = "";
    const hatched = realDate(a.hatched) && a.hatched <= today ? a.hatched : "";
    const acq = realDate(a.acquired) && a.acquired <= today ? a.acquired : "";
    if (S.age) {
      const ag = hatched ? age(hatched, today) : null;
      if (ag) out.tiles.push({ k: "age", label: "Age", value: ag.text === "Today" ? "Hatched Today" : ag.text });
      else if (acq) { const [y, m] = acq.split("-").map(Number); out.tiles.push({ k: "age", label: "Owned Since", value: `${MONTHS[m - 1]} ${y}` }); }
    }
    if (S.sex && /^(male|female)$/i.test(str(a.sex))) out.tiles.push({ k: "sex", label: "Sex", value: /^m/i.test(a.sex) ? "♂ Male" : "♀ Female" });
    if (S.weight && a.trackWeight !== false && a.lastW && num(a.lastW.g) > 0) out.tiles.push({ k: "weight", label: "Weight", value: fmtWeight(a.lastW.g) });
    if (S.enclosure && str(a.enclosure)) out.tiles.push({ k: "enclosure", label: "Enclosure", value: str(a.enclosure).slice(0, 40) });
    if (S.stats) {
      const logs = Array.isArray(a.logs) ? a.logs : [];
      const fed = logs.filter((l) => l.d && l.d.type === "feed").length;
      const sheds = logs.filter((l) => l.d && l.d.type === "shed").length;
      const together = acq ? days(acq, today) : 0;
      if (fed) out.stats.push(fed === 1 ? "🍽️ Fed Once" : `🍽️ Fed ${fmtN(fed)} Times`);
      if (sheds) out.stats.push(`🐍 ${plural(sheds, "Shed")}`);
      if (together >= 30) out.stats.push(`📅 ${plural(together, "Day")} Together`);
    }
    return out;
  }

  // ---- Share Enclosure: the animals that share one enclosure (the same Enclosure text), together ----
  const ENC_TOGGLES = [["photo", "Photos"], ["names", "Names"], ["species", "Species"], ["stats", "Fun Stats"]];
  const ENC_DEFAULT = { photo: true, names: true, species: true, stats: true };
  const encKey = (s) => str(s).toLowerCase();
  // the enclosure's other active animals (with this one), oldest first; [] when it isn't shared
  function mates(all, a) {
    const k = encKey(a && a.enclosure); if (!k) return [];
    const m = (all || []).filter((x) => x && !x.archived && encKey(x.enclosure) === k);
    return m.length >= 2 ? m : [];
  }
  const andList = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} & ${xs[xs.length - 1]}`);
  // animals: those sharing it; opts: { today, show, photos: {id: data URL} }
  function encFacts(animals, opts = {}) {
    const S = { ...ENC_DEFAULT, ...(opts.show || {}) };
    const today = realDate(opts.today) ? opts.today : new Date().toISOString().slice(0, 10);
    const list = (animals || []).filter(Boolean);
    const enc = str(list[0] && list[0].enclosure) || "Our Enclosure";
    const out = { kind: "enc", name: enc, species: "", sci: "", morph: "", tiles: [], stats: [], photo: "", photos: [], show: S };
    // species with counts, the most first: "Azureus Dart Frog ×3 · Leucomelas"
    const bySp = new Map(); list.forEach((a) => { const sp = str(a.species) || "Unnamed Species"; bySp.set(sp, (bySp.get(sp) || 0) + 1); });
    const sp = [...bySp.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    if (S.species) out.species = sp.map(([n, c]) => (c > 1 ? `${n} ×${c}` : n)).join(" · ");
    if (S.names) out.morph = andList(list.map((a) => str(a.name)).filter(Boolean));
    out.tiles.push({ k: "count", label: "Animals", value: String(list.length) });
    if (sp.length > 1 || !S.species) out.tiles.push({ k: "species", label: "Species", value: String(sp.length) });
    const setup = [/bioactive/i.test(enc) && "Bioactive", /\bplant(ed|s)?\b|vivarium|\bviv\b|paludarium/i.test(enc) && "Planted"].filter(Boolean);
    if (setup.length) out.tiles.push({ k: "setup", label: "Setup", value: setup.join(" · ") });
    const acqs = list.map((a) => a.acquired).filter((d) => realDate(d) && d <= today).sort();
    if (acqs.length) { const [y, m] = acqs[0].split("-").map(Number); out.tiles.push({ k: "since", label: "Together Since", value: `${MONTHS[m - 1]} ${y}` }); }
    if (S.stats) {
      let fed = 0, sheds = 0;
      list.forEach((a) => (a.logs || []).forEach((l) => { if (l.d && l.d.type === "feed") fed++; if (l.d && l.d.type === "shed") sheds++; }));
      if (fed) out.stats.push(fed === 1 ? "🍽️ Fed Once" : `🍽️ ${fmtN(fed)} Feedings`);
      if (sheds) out.stats.push(`🐍 ${plural(sheds, "Shed")}`);
      if (acqs.length && days(acqs[0], today) >= 30) out.stats.push(`📅 ${plural(days(acqs[0], today), "Day")} Running`);
    }
    if (S.photo) out.photos = list.map((a) => (opts.photos || {})[a.id]).filter(Boolean).slice(0, 6);
    return out;
  }
  // collage cells for n photos in a box: 1 whole, 2 side by side, 3 (two over one), 4 (2×2), 5–6 (3×2)
  function cells(n, box, gap = 8) {
    const out = [], { x, y, w, h } = box;
    const row = (cy, ch, k) => { const cw = (w - gap * (k - 1)) / k; for (let i = 0; i < k; i++) out.push({ x: x + i * (cw + gap), y: cy, w: cw, h: ch }); };
    if (n <= 1) out.push({ x, y, w, h });
    else if (n === 2) row(y, h, 2);
    else { const rh = (h - gap) / 2, top = n === 3 ? 2 : n === 4 ? 2 : 3; row(y, rh, top); row(y + rh + gap, rh, n - top); }
    return out;
  }

  // ---- layout: a display list for one image ----
  // text fits its box: the size steps down to `min`, then the end is cut with "…"
  const roughW = (t, size, weight) => Array.from(t).reduce((w, c) => w + (/[\u2E80-\uFFFF]|\p{Extended_Pictographic}/u.test(c) ? 1.1 : /[mwMW@]/.test(c) ? 0.85 : /[iljtf.,:;'|!]/.test(c) ? 0.3 : /[A-Z]/.test(c) ? 0.66 : 0.54), 0) * size * (weight >= 700 ? 1.06 : 1);
  function fit(text, size, min, maxW, weight, measure) {
    const mw = measure || ((t, s) => roughW(t, s, weight));
    let s = size;
    while (s > min && mw(text, s, weight) > maxW) s -= 2;
    let t = text;
    if (mw(t, s, weight) > maxW) { const ch = Array.from(t); while (ch.length > 1 && mw(ch.join("") + "…", s, weight) > maxW) ch.pop(); t = ch.join("").trimEnd() + "…"; }
    return { t, s };
  }
  // opts: { layout: "square" | "story", theme: "forest" | "sand", measure (canvas text width, optional), photoSize {w, h} }
  function build(f, opts = {}, measure) {
    const L = LAYOUTS[opts.layout] || LAYOUTS.square, T = THEMES[opts.theme] || THEMES.forest, story = L === LAYOUTS.story;
    const W = L.w, H = L.h, pad = 64, list = [];
    const text = (x, y, t, size, color, o = {}) => { const r = fit(t, size, o.min || Math.round(size * 0.6), o.maxW || W - pad * 2, o.weight || 400, measure); list.push({ op: "text", x, y, t: r.t, size: r.s, color, weight: o.weight || 400, italic: !!o.italic, align: o.align || "left" }); return r.s; };
    list.push({ op: "grad", x: 0, y: 0, w: W, h: H, c1: T.bg2, c2: T.bg });
    // the photo: whole, never cropped; a blurred, darkened copy fills the space around it
    // sizes: [photo height, name, species, sci, morph, tile height, tile label, tile value, stats] and the line steps
    const Z = story ? { ph: 1040, name: 104, nameStep: 70, sp: 46, spStep: 54, sci: 38, sciStep: 50, mo: 40, moStep: 54, th: 120, tl: 26, tlY: 44, tv: 44, tvY: 96, st: 36, gap: 20, top: 120, maxRows: 4 }
      : { ph: 520, name: 76, nameStep: 50, sp: 36, spStep: 42, sci: 30, sciStep: 38, mo: 32, moStep: 40, th: 92, tl: 20, tlY: 34, tv: 34, tvY: 74, st: 30, gap: 16, top: 88, maxRows: 2 };
    const ph = { x: 0, y: 0, w: W, h: Z.ph };
    if (f.photos && f.photos.length) { list.push({ op: "rect", ...ph, fill: T.bg }); cells(f.photos.length, ph).forEach((c, i) => list.push({ op: "photo", ...c, src: f.photos[i], bg: T.bg })); }
    else if (f.photo) list.push({ op: "photo", ...ph, src: f.photo, bg: T.bg });
    else { list.push({ op: "rect", ...ph, fill: T.panel }); list.push({ op: "text", x: W / 2, y: ph.y + ph.h / 2 + 80, t: opts.emoji || "🦎", size: 220, color: T.text, weight: 400, align: "center" }); }
    // the brand chip on the photo
    list.push({ op: "rrect", x: pad - 16, y: 40, w: 250, h: 64, r: 32, fill: "rgba(6,20,10,0.72)" });
    list.push({ op: "icon", x: pad - 6, y: 50, s: 44 });
    list.push({ op: "text", x: pad + 50, y: 84, t: "Corkbark", size: 32, color: "#f6eadb", weight: 700, align: "left" });
    let y = ph.y + ph.h + Z.top;
    text(pad, y, f.name, Z.name, T.text, { weight: 800, min: 44 });
    y += Z.nameStep;
    const mw = measure || ((t, sz, wt) => roughW(t, sz, wt));
    if (!story && f.species && f.sci && mw(f.species, Z.sp, 600) + mw(f.sci, Z.sci, 400) + 40 < W - pad * 2) {
      // the square: common and scientific name on one line when both fit
      const s1 = text(pad, y, f.species, Z.sp, T.text, { weight: 600, min: 24 });
      text(pad + mw(f.species, s1, 600) + 20, y, f.sci, Z.sci, T.muted, { italic: true, min: 20, maxW: W - pad * 2 - mw(f.species, s1, 600) - 20 });
      y += Z.spStep;
    } else {
      if (f.species) { text(pad, y, f.species, Z.sp, T.text, { weight: 600, min: 24 }); y += Z.spStep; }
      if (f.sci) { text(pad, y, f.sci, Z.sci, T.muted, { italic: true, min: 20 }); y += Z.sciStep; }
    }
    if (f.morph) { text(pad, y, f.morph, Z.mo, T.accent, { weight: 700, min: 20 }); y += Z.moStep; }
    // tiles: two a row (one a row when a value is long), each a label and a value
    const tiles = f.tiles.slice(0, 4);
    if (tiles.length) {
      y += story ? 10 : -14;
      const gap = Z.gap, tw = (W - pad * 2 - gap) / 2;
      const long = (t) => roughW(t.value, Z.tv, 700) > tw - 48;
      const rows = []; let row = [];
      tiles.forEach((t) => { if (long(t)) { if (row.length) rows.push(row); rows.push([t]); row = []; } else { row.push(t); if (row.length === 2) { rows.push(row); row = []; } } });
      if (row.length) rows.push(row);
      rows.slice(0, Z.maxRows).forEach((r) => {
        r.forEach((t, i) => {
          const w = r.length === 1 && long(t) ? W - pad * 2 : tw, x = pad + i * (tw + gap);
          list.push({ op: "rrect", x, y, w, h: Z.th, r: 22, fill: T.tile });
          text(x + 24, y + Z.tlY, t.label.toUpperCase(), Z.tl, T.muted, { weight: 700, maxW: w - 48, min: 14 });
          text(x + 24, y + Z.tvY, t.value, Z.tv, T.text, { weight: 700, maxW: w - 48, min: 20 });
        });
        y += Z.th + gap;
      });
    }
    // fun stats on one line, then the footer
    const footY = H - (story ? 90 : 56);
    const statY = y + (story ? 50 : 26);
    if (f.stats.length && statY <= footY - 50) text(pad, statY, f.stats.join("  ·  "), Z.st, T.accent2, { weight: 700, min: 18 });
    list.push({ op: "rect", x: pad, y: footY - 34, w: W - pad * 2, h: 2, fill: T.muted, alpha: 0.35 });
    list.push({ op: "icon", x: pad, y: footY - 14, s: 36 });
    list.push({ op: "text", x: pad + 48, y: footY + 12, t: "Made With Corkbark", size: 28, color: T.muted, weight: 600, align: "left" });
    return { w: W, h: H, list, layout: opts.layout === "story" ? "story" : "square", theme: T === THEMES.sand ? "sand" : "forest" };
  }

  // ---- the Corkbark mark: the app icon (img/corkbark.png), in a rounded square ----
  const ICON = "img/corkbark.png";

  // ---- SVG (preview and tests) ----
  function svg(b) {
    const parts = [`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${b.w} ${b.h}" width="${b.w}" height="${b.h}" font-family='${FONT.replace(/'/g, "")}'>`];
    let gi = 0;
    b.list.forEach((o) => {
      if (o.op === "grad") { const id = "g" + gi++; parts.push(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.c1}"/><stop offset="1" stop-color="${o.c2}"/></linearGradient></defs><rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="url(#${id})"/>`); }
      else if (o.op === "rect") parts.push(`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="${o.fill}"${o.alpha != null ? ` opacity="${o.alpha}"` : ""}/>`);
      else if (o.op === "rrect") parts.push(`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="${o.r}" fill="${o.fill}"/>`);
      else if (o.op === "photo") { const id = "b" + gi++; parts.push(`<defs><filter id="${id}"><feGaussianBlur stdDeviation="40"/></filter><clipPath id="c${id}"><rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}"/></clipPath></defs><g clip-path="url(#c${id})"><rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="${o.bg}"/><image class="fill" href="${xml(o.src)}" x="${o.x - 60}" y="${o.y - 60}" width="${o.w + 120}" height="${o.h + 120}" preserveAspectRatio="xMidYMid slice" filter="url(#${id})" opacity="0.55"/><image class="whole" href="${xml(o.src)}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" preserveAspectRatio="xMidYMid meet"/></g>`); }
      else if (o.op === "icon") { const id = "i" + gi++; parts.push(`<defs><clipPath id="${id}"><rect x="${o.x}" y="${o.y}" width="${o.s}" height="${o.s}" rx="${o.s * 0.22}"/></clipPath></defs><image class="icon" href="${ICON}" x="${o.x}" y="${o.y}" width="${o.s}" height="${o.s}" clip-path="url(#${id})"/>`); }
      else if (o.op === "text") parts.push(`<text x="${o.x}" y="${o.y}" font-size="${o.size}" font-weight="${o.weight}"${o.italic ? ` font-style="italic"` : ""} fill="${o.color}" text-anchor="${o.align === "center" ? "middle" : o.align === "right" ? "end" : "start"}">${xml(o.t)}</text>`);
    });
    parts.push("</svg>");
    return parts.join("");
  }

  // ---- canvas (the PNG) ----
  function draw(ctx, b, imgs = {}) {
    b.list.forEach((o) => {
      ctx.save();
      if (o.op === "grad") { const g = ctx.createLinearGradient(0, o.y, 0, o.y + o.h); g.addColorStop(0, o.c1); g.addColorStop(1, o.c2); ctx.fillStyle = g; ctx.fillRect(o.x, o.y, o.w, o.h); }
      else if (o.op === "rect") { ctx.globalAlpha = o.alpha != null ? o.alpha : 1; ctx.fillStyle = o.fill; ctx.fillRect(o.x, o.y, o.w, o.h); }
      else if (o.op === "rrect") { ctx.fillStyle = o.fill; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(o.x, o.y, o.w, o.h, o.r); else ctx.rect(o.x, o.y, o.w, o.h); ctx.fill(); }
      else if (o.op === "photo") {
        const im = imgs[o.src];
        ctx.beginPath(); ctx.rect(o.x, o.y, o.w, o.h); ctx.clip();
        ctx.fillStyle = o.bg; ctx.fillRect(o.x, o.y, o.w, o.h);
        if (im && im.width && im.height) {
          // the fill: covers the box, blurred and dimmed
          const kc = Math.max(o.w / im.width, o.h / im.height) * 1.1, cw = im.width * kc, ch = im.height * kc;
          ctx.globalAlpha = 0.55; if ("filter" in ctx) ctx.filter = "blur(40px)";
          ctx.drawImage(im, o.x + (o.w - cw) / 2, o.y + (o.h - ch) / 2, cw, ch);
          ctx.filter = "none"; ctx.globalAlpha = 1;
          // the photo itself: whole (contain), never cropped
          const k = Math.min(o.w / im.width, o.h / im.height), w = im.width * k, h = im.height * k;
          ctx.drawImage(im, o.x + (o.w - w) / 2, o.y + (o.h - h) / 2, w, h);
        }
      } else if (o.op === "icon") {
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(o.x, o.y, o.s, o.s, o.s * 0.22); else ctx.rect(o.x, o.y, o.s, o.s); ctx.clip();
        if (imgs[ICON]) ctx.drawImage(imgs[ICON], o.x, o.y, o.s, o.s); else { ctx.fillStyle = "#f0a344"; ctx.fillRect(o.x, o.y, o.s, o.s); }
      } else if (o.op === "text") {
        ctx.fillStyle = o.color; ctx.textAlign = o.align; ctx.textBaseline = "alphabetic";
        ctx.font = `${o.italic ? "italic " : ""}${o.weight} ${o.size}px ${FONT}`;
        ctx.fillText(o.t, o.x, o.y);
      }
      ctx.restore();
    });
  }
  const loadImg = (src) => new Promise((res) => { if (!src || typeof Image === "undefined") return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  // the PNG as a data: URL (null where there is no canvas)
  async function png(f, opts, doc) {
    const d = doc || (typeof document !== "undefined" ? document : null);
    const c = d && d.createElement("canvas"); let ctx = null;
    try { ctx = c && c.getContext && c.getContext("2d"); } catch (e) { ctx = null; }
    if (!ctx || !ctx.fillText) return null;
    const measure = (t, s, w) => { ctx.font = `${w} ${s}px ${FONT}`; return ctx.measureText(t).width; };
    const b = build(f, opts, measure);
    c.width = b.w; c.height = b.h;
    const imgs = { [ICON]: await loadImg(ICON) }; if (f.photo) imgs[f.photo] = await loadImg(f.photo);
    for (const p of f.photos || []) if (!imgs[p]) imgs[p] = await loadImg(p);
    draw(ctx, b, imgs);
    return c.toDataURL("image/png");
  }

  // ---- Growth: what the animal page's charts show ----
  // a: the model's animal (logs, weights, sheds, feedMode, archived). Pure: same input, same output.
  function growth(a, today) {
    const logs = Array.isArray(a.logs) ? a.logs : [];
    const weights = (a.weights || []).filter((w) => realDate(w.date) && num(w.g) > 0).map((w) => ({ date: w.date, v: +w.g }));
    const lengths = logs.filter((l) => l.d && realDate(l.d.date) && num(l.d.lengthIn) > 0).map((l) => ({ date: l.d.date, v: +l.d.lengthIn }));
    // sheds: the dates in order, the days between each, the average of the last five gaps (as the overview has it)
    const sheds = logs.filter((l) => l.d && l.d.type === "shed" && realDate(l.d.date)).map((l) => ({ date: l.d.date, quality: str(l.d.quality) }));
    sheds.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
    sheds.forEach((x, i) => { x.gap = i ? days(sheds[i - 1].date, x.date) : null; });
    const sg = sheds.map((x) => x.gap).filter((g) => g > 0).slice(-5);
    const shedAvg = sg.length ? Math.round(sg.reduce((t, g) => t + g, 0) / sg.length) : null;
    const lastShed = sheds.length ? sheds[sheds.length - 1].date : "";
    // feedings a month: the last 12 months to today (every month shown, 0 for none)
    const feeds = logs.filter((l) => l.d && l.d.type === "feed" && realDate(l.d.date)).map((l) => l.d.date).sort();
    const byMonth = Object.create(null); feeds.forEach((d) => { const k = d.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + 1; });
    const months = [];
    if (realDate(today) && feeds.length) {
      let [y, m] = today.split("-").map(Number);
      for (let i = 0; i < 12; i++) { const k = `${y}-${String(m).padStart(2, "0")}`; months.unshift({ ym: k, label: MON[m - 1], year: y, n: byMonth[k] || 0 }); m--; if (m === 0) { m = 12; y--; } }
    }
    // the gentle note: only with 4+ feedings, from the animal's own usual gap (the median of its last 10 gaps);
    // only when the wait is at least twice that and a week longer
    let longGap = null;
    const uniq = [...new Set(feeds)];
    if (uniq.length >= 4 && realDate(today) && a.feedMode !== "none" && !a.archived) {
      const gaps = []; for (let i = 1; i < uniq.length; i++) gaps.push(days(uniq[i - 1], uniq[i]));
      const lastGaps = gaps.slice(-10).sort((x, y) => x - y), mid = lastGaps.length >> 1;
      const usual = lastGaps.length % 2 ? lastGaps[mid] : Math.round((lastGaps[mid - 1] + lastGaps[mid]) / 2);
      const since = days(uniq[uniq.length - 1], today);
      if (usual >= 1 && since >= usual * 2 && since - usual >= 7) longGap = { since, usual, last: uniq[uniq.length - 1] };
    }
    return { weights, lengths, sheds, shedAvg, lastShed, shedCount: sheds.length, feedCount: feeds.length, months, longGap };
  }

  // ---- chart SVG (the animal page). Colors come from the page's theme (CSS classes), never fixed here. ----
  // pts: [{date, v}] in date order; sel: the selected index or -1; fmt: a value → text
  const CW = 320, CH = 150, PL = 8, PR = 8, PT = 26, PB = 22;
  function lineChart(pts, opts = {}) {
    const n = pts.length; if (!n) return "";
    const fmt = opts.fmt || ((v) => String(v)), sel = opts.sel != null && opts.sel >= 0 && opts.sel < n ? opts.sel : -1;
    const vs = pts.map((p) => p.v); let lo = Math.min(...vs), hi = Math.max(...vs);
    if (hi === lo) { lo = lo * 0.9; hi = hi * 1.1 || 1; }
    const span = hi - lo;
    const t0 = dnum(pts[0].date), t1 = dnum(pts[n - 1].date), ts = t1 - t0 || 1;
    const GL = 48; // a left gutter for the value labels, so they never sit on the line
    const X = (p) => (n === 1 ? CW / 2 : GL + ((dnum(p.date) - t0) / ts) * (CW - GL - PR)), Y = (v) => PT + (1 - (v - lo) / span) * (CH - PT - PB);
    const xy = pts.map((p) => [X(p), Y(p.v)]);
    // long histories: the line keeps every point; dots only when they fit (the selected one always)
    const dots = n <= 60 ? xy.map((p, i) => `<circle class="gdot${i === sel ? " sel" : ""}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === sel ? 6 : 3.5}"/>`).join("") : sel >= 0 ? `<circle class="gdot sel" cx="${xy[sel][0].toFixed(1)}" cy="${xy[sel][1].toFixed(1)}" r="6"/>` : "";
    const sheds = (opts.marks || []).filter((d) => n > 1 && d >= pts[0].date && d <= pts[n - 1].date).map((d) => { const x = GL + ((dnum(d) - t0) / ts) * (CW - GL - PR); return `<line class="gshed" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${PT - 4}" y2="${CH - PB}"/>`; }).join("");
    const guide = sel >= 0 ? `<line class="gsel" x1="${xy[sel][0].toFixed(1)}" x2="${xy[sel][0].toFixed(1)}" y1="${PT - 4}" y2="${CH - PB}"/>` : "";
    const xs = JSON.stringify(xy.map((p) => +(p[0] / CW).toFixed(4)));
    return `<svg class="gsvg" viewBox="0 0 ${CW} ${CH}" role="img" aria-label="${xml(opts.label || "")}" data-xs='${xs}'><line class="gaxis" x1="${GL}" x2="${CW - PR}" y1="${CH - PB}" y2="${CH - PB}"/>${sheds}${guide}<polyline class="gline" fill="none" points="${xy.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}"/>${dots}<text class="gtxt" x="${GL - 4}" y="${PT + 4}" text-anchor="end">${xml(fmt(hi))}</text><text class="gtxt" x="${GL - 4}" y="${CH - PB}" text-anchor="end">${xml(fmt(lo))}</text><text class="gtxt" x="${GL}" y="${CH - 4}">${xml(prettyD(pts[0].date))}</text><text class="gtxt" x="${CW - PR}" y="${CH - 4}" text-anchor="end">${xml(prettyD(pts[n - 1].date))}</text></svg>`;
  }
  // temperature / humidity (free; corktrust #17): day and night lines over the target bands. lines: [{k: "day"|"night",
  // pts: [{date, v}]}], bands: [{k, lo, hi}]; one y scale for both, so the night line sits where it really is
  function rangeChart(lines, bands, opts = {}) {
    const all = lines.flatMap((l) => l.pts); if (all.length < 2) return "";
    const fmt = opts.fmt || ((v) => String(v));
    const vs = all.map((p) => p.v).concat(bands.flatMap((b) => [b.lo, b.hi])); let lo = Math.min(...vs), hi = Math.max(...vs);
    const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    // (humidity never labels past 100 % or under 0 %: Duet E4 #19)
    if (opts.max != null && hi > opts.max) hi = Math.max(opts.max, Math.max(...vs)); if (opts.min != null && lo < opts.min) lo = Math.min(opts.min, Math.min(...vs));
    // (a point may carry x, its time as a chart position, for readings a few hours apart: rgovee.js histSeries)
    const at = (p) => (p.x != null ? p.x : dnum(p.date)), xs = all.map(at);
    // (a right gutter for the band's low / high when there is a band: Stephen, Jan 1 2027, "pretty subtle")
    const ds = all.map((p) => p.date).sort(), t0 = Math.min(...xs), t1 = Math.max(...xs), ts = t1 - t0 || 1, GL = 48, GR = bands.length ? BGR : PR;
    const X = (p) => GL + ((at(p) - t0) / ts) * (CW - GL - GR), Y = (v) => PT + (1 - (v - lo) / (hi - lo)) * (CH - PT - PB);
    const band = bandSvg(bands.map((b) => ({ k: b.k, x0: GL, x1: CW - GR, lo: b.lo, hi: b.hi })), Y, fmt, CW - GR);
    const line = lines.filter((l) => l.pts.length).map((l) => { const xy = l.pts.map((p) => [X(p), Y(p.v)]); return `<polyline class="gline ${l.k}" fill="none" points="${xy.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}"/>${xy.length <= 60 ? xy.map((p) => `<circle class="gdot ${l.k}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3"/>`).join("") : ""}`; }).join("");
    return `<svg class="gsvg" viewBox="0 0 ${CW} ${CH}" role="img" aria-label="${xml(opts.label || "")}">${band}<line class="gaxis" x1="${GL}" x2="${CW - GR}" y1="${CH - PB}" y2="${CH - PB}"/>${line}<text class="gtxt" x="${GL - 4}" y="${PT + 4}" text-anchor="end">${xml(fmt(hi))}</text><text class="gtxt" x="${GL - 4}" y="${CH - PB}" text-anchor="end">${xml(fmt(lo))}</text><text class="gtxt" x="${GL}" y="${CH - 4}">${xml(prettyD(ds[0]))}</text><text class="gtxt" x="${CW - GR}" y="${CH - 4}" text-anchor="end">${xml(prettyD(ds[ds.length - 1]))}</text></svg>`;
  }
  // the target band, easy to see on the dark theme: a fill with a thin dashed edge at its low and its high, and the low
  // and high written in the right gutter (at gx) when they don't crowd each other. steps: [{ k (day|night|ramp), x0, x1,
  // lo, hi }] in chart units
  const BGR = 34;
  function bandSvg(steps, Y, fmt, gx) {
    const num = (v) => `${Math.round(v * 10) / 10}${/%/.test(String(fmt(v))) ? "%" : "°"}`, put = [];
    const rect = steps.map((b) => { const y1 = Y(b.hi), y0 = Y(b.lo), w = Math.max(0.5, b.x1 - b.x0); return `<rect class="gband ${b.k}" x="${b.x0.toFixed(1)}" width="${w.toFixed(1)}" y="${y1.toFixed(1)}" height="${Math.max(1, y0 - y1).toFixed(1)}"/><line class="gbedge ${b.k}" x1="${b.x0.toFixed(1)}" x2="${(b.x0 + w).toFixed(1)}" y1="${y1.toFixed(1)}" y2="${y1.toFixed(1)}"/><line class="gbedge ${b.k}" x1="${b.x0.toFixed(1)}" x2="${(b.x0 + w).toFixed(1)}" y1="${y0.toFixed(1)}" y2="${y0.toFixed(1)}"/>`; }).join("");
    // (the newest step's values first, so the band now always gets its labels)
    const lab = steps.slice().reverse().flatMap((b) => [[b.hi, b.k], [b.lo, b.k]]).map(([v, k]) => { const y = Y(v); if (put.some((q) => Math.abs(q - y) < 10)) return ""; put.push(y); return `<text class="gtxt gblab ${k}" x="${(gx + 3).toFixed(1)}" y="${(y + 4).toFixed(1)}">${xml(num(v))}</text>`; }).join("");
    return rect + lab;
  }
  // the hour-by-hour Temperature or Humidity line (Stephen, Jan 1 2027: the dashboard's history chart, cards/shared.js
  // histChartHtml): pts [[ms, v], …] oldest first, drawn from opts.from to opts.to (ms); the line breaks where readings
  // are more than opts.gap apart (2 hours), never a straight line across a gap; steps: the target band as it steps
  // between day and night ([{ x0, x1, lo, hi, phase }], ms: rclimate.js bandSteps); opts.sel: the picked point;
  // opts.when(ms): a time as text for the axis
  function hourChart(pts, steps, opts = {}) {
    const n = pts.length; if (!n) return "";
    const fmt = opts.fmt || ((v) => String(v)), when = opts.when || ((ms) => new Date(ms).toISOString()), gap = opts.gap || 2 * 3600000;
    const t0 = opts.from != null ? opts.from : pts[0][0], t1 = opts.to != null ? opts.to : pts[n - 1][0], ts = t1 - t0 || 1;
    const sel = opts.sel != null && opts.sel >= 0 && opts.sel < n ? opts.sel : -1, GL = 48, GR = steps.length ? BGR : PR;
    const vs = pts.map((p) => p[1]).concat(steps.flatMap((b) => [b.lo, b.hi])); let lo = Math.min(...vs), hi = Math.max(...vs);
    const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    if (opts.max != null && hi > opts.max) hi = Math.max(opts.max, Math.max(...vs)); if (opts.min != null && lo < opts.min) lo = Math.min(opts.min, Math.min(...vs));
    const X = (ms) => GL + ((Math.max(t0, Math.min(t1, ms)) - t0) / ts) * (CW - GL - GR), Y = (v) => PT + (1 - (v - lo) / (hi - lo)) * (CH - PT - PB);
    const band = bandSvg(steps.map((b) => ({ k: b.phase || "day", x0: X(b.x0), x1: X(b.x1), lo: b.lo, hi: b.hi })), Y, fmt, CW - GR);
    const runs = []; pts.forEach((p, i) => { if (!i || p[0] - pts[i - 1][0] > gap) runs.push([]); runs[runs.length - 1].push([X(p[0]), Y(p[1])]); });
    const f = (v) => v.toFixed(1);
    const line = runs.map((r) => (r.length > 1 ? `<polyline class="gline hr" fill="none" points="${r.map((p) => `${f(p[0])},${f(p[1])}`).join(" ")}"/>` : `<circle class="gdot hr" cx="${f(r[0][0])}" cy="${f(r[0][1])}" r="2.5"/>`)).join("");
    const sx = sel >= 0 ? X(pts[sel][0]) : 0, sy = sel >= 0 ? Y(pts[sel][1]) : 0;
    const guide = sel >= 0 ? `<line class="gsel" x1="${f(sx)}" x2="${f(sx)}" y1="${PT - 4}" y2="${CH - PB}"/><circle class="gdot sel" cx="${f(sx)}" cy="${f(sy)}" r="5"/>` : "";
    const xs = JSON.stringify(pts.map((p) => +(X(p[0]) / CW).toFixed(4)));
    return `<svg class="gsvg ghour" viewBox="0 0 ${CW} ${CH}" role="img" aria-label="${xml(opts.label || "")}" data-xs='${xs}' data-runs="${runs.length}">${band}<line class="gaxis" x1="${GL}" x2="${CW - GR}" y1="${CH - PB}" y2="${CH - PB}"/>${line}${guide}<text class="gtxt" x="${GL - 4}" y="${PT + 4}" text-anchor="end">${xml(fmt(hi))}</text><text class="gtxt" x="${GL - 4}" y="${CH - PB}" text-anchor="end">${xml(fmt(lo))}</text><text class="gtxt" x="${GL}" y="${CH - 4}">${xml(when(t0))}</text><text class="gtxt" x="${CW - GR}" y="${CH - 4}" text-anchor="end">${xml(when(t1))}</text></svg>`;
  }
  // bars: [{label, n}], one a month
  function barChart(bars, opts = {}) {
    if (!bars.length) return "";
    const sel = opts.sel != null && opts.sel >= 0 && opts.sel < bars.length ? opts.sel : -1;
    const max = Math.max(1, ...bars.map((b) => b.n)), bw = (CW - PL - PR) / bars.length;
    const xs = JSON.stringify(bars.map((b, i) => +((PL + bw * (i + 0.5)) / CW).toFixed(4)));
    return `<svg class="gsvg" viewBox="0 0 ${CW} ${CH}" role="img" aria-label="${xml(opts.label || "")}" data-xs='${xs}'><line class="gaxis" x1="${PL}" x2="${CW - PR}" y1="${CH - PB}" y2="${CH - PB}"/>${bars.map((b, i) => { const h = (b.n / max) * (CH - PT - PB), x = PL + bw * i + bw * 0.18; return `<rect class="gbar${i === sel ? " sel" : ""}" x="${x.toFixed(1)}" y="${(CH - PB - h).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${Math.max(h, b.n ? 2 : 0).toFixed(1)}" rx="2"/>${b.n ? `<text class="gtxt" x="${(x + bw * 0.32).toFixed(1)}" y="${(CH - PB - h - 4).toFixed(1)}" text-anchor="middle">${b.n}</text>` : ""}<text class="gtxt" x="${(x + bw * 0.32).toFixed(1)}" y="${CH - 6}" text-anchor="middle">${xml(b.label.slice(0, 1))}</text>`; }).join("")}</svg>`;
  }
  // the shed timeline: a dot per shed on a time line (retained sheds marked)
  function shedLine(sheds, bad = []) {
    if (!sheds.length) return "";
    const t0 = dnum(sheds[0].date), t1 = dnum(sheds[sheds.length - 1].date), ts = t1 - t0 || 1, H = 54;
    const xs = sheds.map((s) => (sheds.length === 1 ? CW / 2 : PL + 6 + ((dnum(s.date) - t0) / ts) * (CW - PL - PR - 12)));
    return `<svg class="gsvg" viewBox="0 0 ${CW} ${H}" role="img" aria-label="${sheds.length} ${sheds.length === 1 ? "shed" : "sheds"} from ${xml(prettyD(sheds[0].date))} to ${xml(prettyD(sheds[sheds.length - 1].date))}"><line class="gaxis" x1="${PL}" x2="${CW - PR}" y1="20" y2="20"/>${sheds.map((s, i) => `<circle class="gshd${bad.includes(s.quality) ? " bad" : ""}" cx="${xs[i].toFixed(1)}" cy="20" r="${sheds.length > 60 ? 2.5 : 5}"/>`).join("")}<text class="gtxt" x="${PL}" y="${H - 4}">${xml(prettyD(sheds[0].date))}</text><text class="gtxt" x="${CW - PR}" y="${H - 4}" text-anchor="end">${xml(prettyD(sheds[sheds.length - 1].date))}</text></svg>`;
  }
  // the point nearest a tap: frac = the tap's x across the chart (0–1), xs = each point's x the same way
  const nearest = (xs, frac) => { let bi = 0, bd = Infinity; xs.forEach((x, i) => { const d = Math.abs(x - frac); if (d < bd) { bd = d; bi = i; } }); return bi; };

  return { ENC_TOGGLES, ENC_DEFAULT, mates, encFacts, cells, ICON, FONT, LAYOUTS, THEMES, TOGGLES, DEFAULT_SHOW, age, facts, build, fit, svg, draw, png, loadImg, growth, lineChart, rangeChart, hourChart, barChart, shedLine, nearest, fmtWeight, fmtIn, prettyD };
});
