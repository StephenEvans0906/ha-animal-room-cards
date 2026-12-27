// Corkbark Vet Sheet (free, one animal; test1446-1448): a clean printable record to hand a vet, made on the phone as a
// real PDF (US Letter) with no server and no network. It reuses Siphon's Tank Journal writer (cards/journal.js, copied
// into www/ by scripts/configure.js and loaded with this file the first time a Vet Sheet opens): its WinAnsi text,
// Helvetica widths and line wrapping, JPEG handling, PDF and SVG writers. This file only picks the facts and lays them out.
// Pure: rapp.js hands over the model's animal (`facts`) and gets back pages (`build`), the PDF (`make`) or an SVG page.
// Facts, not verdicts: dates, numbers and what the keeper logged. No "healthy", "underweight", diagnoses or advice.
// Photos are drawn whole at their own shape (never cropped). User text only becomes PDF string bytes or SVG text.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CorkbarkVet = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const RMOD = () => (typeof window !== "undefined" && window.ReptileModel) || require("./rmodel.js");
  const J = () => { const j = typeof window !== "undefined" && window.ARC && window.ARC.journal; if (!j) throw new Error("journal.js isn't loaded"); return j; };
  const PAGE = { w: 612, h: 792 }, ML = 54, CW = PAGE.w - 2 * ML, TOP = 54, BOTTOM = 736;
  const C = { ink: "#2A1A10", soft: "#6E5A48", faint: "#8C7A69", line: "#E4D6C6", accent: "#A8561A", tint: "#F7EFE6", stripe: "#FBF6F0", white: "#FFFFFF" };
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  // one reader per value (D9): the model's, so a value never reads in one screen and not in another
  const realDate = (v) => RMOD().realDate(v);
  const dn = (s) => Date.parse(s + "T00:00:00Z") / 86400000;
  const days = (a, b) => Math.round(dn(b) - dn(a));
  const dstr = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
  const date = (s) => (realDate(s) ? `${MONTHS[+s.slice(5, 7) - 1].slice(0, 3)} ${+s.slice(8)}, ${s.slice(0, 4)}` : "");
  const longDate = (s) => (realDate(s) ? `${MONTHS[+s.slice(5, 7) - 1]} ${+s.slice(8)}, ${s.slice(0, 4)}` : "");
  const str = (x) => (x == null ? "" : String(x)).replace(/\s+/g, " ").trim();
  // one reader per value (D9): the model's, so a value never reads in one screen and not in another
  const num = (v) => RMOD().num(v);
  const g1 = (g) => String(+(+g).toFixed(1));
  const oz = (g) => (+g / 28.3495).toFixed(+g >= 283 ? 1 : 2).replace(/\.?0+$/, "");
  const wt = (g) => `${g1(g)} g (${oz(g)} oz)`; // as the app shows weights everywhere
  const signed = (n, f) => `${n < 0 ? "−" : n > 0 ? "+" : "±"}${f(Math.abs(n))}`;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
  // "2 Years 3 Months", "5 Months", "3 Weeks"
  const span = (from, to) => {
    if (!realDate(from) || !realDate(to) || from > to) return "";
    const [y1, m1, d1] = from.split("-").map(Number), [y2, m2, d2] = to.split("-").map(Number);
    let mo = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0); const y = Math.floor(mo / 12); mo -= y * 12;
    if (y) return `${plural(y, "Year")}${mo ? ` ${plural(mo, "Month")}` : ""}`;
    if (mo) return plural(mo, "Month");
    const d = days(from, to); return d >= 7 ? plural(Math.floor(d / 7), "Week") : d ? plural(d, "Day") : "";
  };
  const QUALITY = { clean: "Complete (One Piece)", pieces: "In Pieces", stuck: "Stuck Shed", eyecaps: "Eye Caps Retained", retained: "Retained" };
  const BADSHED = ["stuck", "eyecaps", "retained"];
  const STAGE = { baby: "Hatchling", juv: "Juvenile", adult: "Adult" };
  const TYPE = { snake: "Snake", lizard: "Lizard", amphibian: "Amphibian", turtle: "Turtle / Tortoise", other: "Other" };

  // ---- the facts: what goes on the sheet, from the model's animal ----
  // ctx: { today, months (6 | 12), photos: [data URLs] (the first is the main one), feederName(id), appName, keeper }
  function facts(a, ctx = {}) {
    const today = ctx.today, months = ctx.months === 6 ? 6 : 12;
    const from = dstr(dn(today) - Math.round(months * 30.44));
    const logs = (a.logs || []).filter((l) => l && l.d && realDate(l.d.date) && l.d.date <= today);
    const inP = (l) => l.d.date >= from;
    const id = [["Species", a.species], ["Morph", a.morph], ["Hets", a.hets], ["Sex", a.sex], ["Type", TYPE[a.group] || ""], ["Life Stage", STAGE[a.stage] || ""]];
    if (realDate(a.hatched)) id.push(["Hatched", `${date(a.hatched)} (Age ${span(a.hatched, today) || "Under A Day"})`]);
    // (an Acquired date later than the animal's own log, e.g. set to today on an animal with months of history: the
    // earliest log date, so the sheet never says "Owned Since … (Today)" above that history; R5 finding 13)
    const firstLog = (a.logs || []).map((l) => l && l.d && l.d.date).filter((d) => realDate(d) && d <= today).sort()[0] || "";
    const owned = realDate(a.acquired) && firstLog && firstLog < a.acquired ? firstLog : a.acquired;
    if (realDate(owned)) id.push(["Owned Since", `${date(owned)} (${span(owned, today) || "Today"})`]);
    else if (str(a.acquired)) id.push(["Owned Since", str(a.acquired)]);
    id.push(["Breeder / Source", a.source]);
    const ws = (a.weights || []).filter((w) => realDate(w.date) && w.date <= today);
    const lastW = ws.length ? ws[ws.length - 1] : null;
    if (a.trackWeight !== false || lastW) id.push(["Current Weight", lastW ? `${wt(lastW.g)}, ${date(lastW.date)}` : "Not Weighed Yet"]);
    id.push(["Feeding", a.feedMode === "none" ? "Not Tracked" : a.feedMode === "log" ? "Logged, No Schedule" : `Every ${a.feedDays || 7} Days`]);
    if (a.brum) id.push(["Now", `Brumating Since ${date(a.brum.start)}`]);
    if (a.quarantine) id.push(["Quarantine", `Since ${date(a.quarantine.start)}${a.quarantine.done ? ", Days Done" : ` (Day ${a.quarantine.day} Of ${a.quarantine.days})`}`]);
    // weights in the period (with the one before it, for the first change)
    const pw = ws.filter((w) => w.date >= from), prev = ws.filter((w) => w.date < from).pop();
    const wrows = pw.map((w, i) => { const b = i ? pw[i - 1] : prev; return { date: w.date, g: w.g, ch: b ? w.g - b.g : null }; });
    const wfirst = pw[0], wlast = pw[pw.length - 1];
    const wsum = pw.length >= 2 ? `${signed(wlast.g - wfirst.g, g1)} g (${signed(wlast.g - wfirst.g, oz)} oz) From ${date(wfirst.date)} To ${date(wlast.date)}` : "";
    // feeding: counts, refusals, prey and sizes
    const fl = logs.filter((l) => inP(l) && (l.d.type === "feed" || l.d.type === "refuse"));
    const feeds = fl.filter((l) => l.d.type === "feed"), refusals = fl.filter((l) => l.d.type === "refuse");
    let run = 0, longest = 0, longestEnd = ""; fl.forEach((l) => { if (l.d.type === "refuse") { run++; if (run > longest) { longest = run; longestEnd = l.d.date; } } else run = 0; });
    const preyMap = new Map();
    fl.forEach((l) => {
      const name = str(l.d.prey) || (l.d.freezerItem && ctx.feederName ? str(ctx.feederName(l.d.freezerItem)) : "") || "Not Noted";
      const g = num(l.d.preyG) > 0 ? +l.d.preyG : null, k = name.toLowerCase() + "|" + (g || "");
      const r = preyMap.get(k) || { prey: name, g, fed: 0, refused: 0, last: "" };
      if (l.d.type === "feed") r.fed += num(l.d.count) > 0 ? +l.d.count : 1; else r.refused++;
      if (l.d.date > r.last) r.last = l.d.date; preyMap.set(k, r);
    });
    const lastFeed = logs.filter((l) => l.d.type === "feed").pop(), lastRefuse = logs.filter((l) => l.d.type === "refuse").pop();
    const feeding = a.feedMode === "none" && !fl.length ? null : {
      feeds: feeds.length, refusals: refusals.length, lastFed: lastFeed ? lastFeed.d.date : "", lastRefused: lastRefuse ? lastRefuse.d.date : "",
      longest, longestEnd, prey: [...preyMap.values()].sort((x, y) => (y.last > x.last ? 1 : -1)),
      gaps: (() => { const ds = feeds.map((l) => l.d.date); const g = ds.slice(1).map((d, i) => days(ds[i], d)).filter((n) => n > 0); return g.length ? Math.round(g.reduce((s, n) => s + n, 0) / g.length) : null; })(),
    };
    // sheds
    const sl = (a.sheds || []).filter((s) => realDate(s.date) && s.date <= today);
    const shedRows = sl.filter((s) => s.date >= from).map((s) => ({ date: s.date, q: QUALITY[s.quality] || "Not Noted", bad: BADSHED.includes(s.quality), gap: s.gap }));
    const sheds = sl.length || ["snake", "lizard"].includes(a.group) ? { last: sl.length ? sl[sl.length - 1].date : "", avg: a.shedAvg || null, rows: shedRows, problems: shedRows.filter((r) => r.bad).length } : null;
    // the newest Waste entry (poop / urate) and its note
    const waste = logs.filter((l) => l.d.type === "waste").pop();
    // enclosure
    const targets = (a.targets || []).map((t) => [t.label, `${g1(t.min)}–${g1(t.max)}${t.unit}`]);
    const r = a.lastReading;
    const reading = r ? [r.tempF != null ? `${g1(r.tempF)}°F` : "", r.rh != null ? `${g1(r.rh)}% Humidity` : ""].filter(Boolean).join(" · ") + `${r.night ? " (Night)" : ""}, ${date(r.date)}` : "";
    const bulbs = (a.bulbList || []).map((b) => ({ label: b.label, kind: b.kind, since: b.since, age: b.since ? span(b.since, today) || "Under A Day" : "", replaceBy: b.replaceBy || "", months: b.months }));
    const brum = { now: a.brum ? { start: a.brum.start, day: a.brum.day, delta: a.brum.delta, base: a.brum.base, last: a.brum.last } : null, past: (a.brumPast || []).slice(0, 4).map((p) => ({ start: p.start, end: p.end, days: p.days, delta: p.delta })) };
    // health: medication courses and doses, vet visits (in the period)
    const meds = logs.filter((l) => inP(l) && l.d.type === "med").map((l) => {
      const f = str(l.d.what).toLowerCase(), doses = logs.filter((x) => x.d.type === "dose" && str(x.d.what).toLowerCase() === f && x.d.date >= l.d.date).length + 1;
      return { date: l.d.date, what: str(l.d.what) || "Medication", ml: num(l.d.doseMl), days: num(l.d.days), doses, note: str(l.d.note) };
    }).reverse();
    // fecal tests (test2133): on the visit's line, and the newest one (any date) with the details at the top
    const FECAL = { neg: "Negative", pos: "Positive", pending: "Pending" };
    const fecal = (d) => (FECAL[d.fecal] ? `Fecal: ${FECAL[d.fecal]}${d.fecal === "pos" && str(d.parasite) ? ` (${str(d.parasite)})` : ""}` : "");
    const vets = logs.filter((l) => inP(l) && l.d.type === "vet").map((l) => ({ date: l.d.date, note: [fecal(l.d), str(l.d.what || l.d.note)].filter(Boolean).join(" · ") })).reverse();
    const lastFecal = logs.filter((l) => l.d.type === "vet" && FECAL[l.d.fecal]).pop();
    if (lastFecal) id.push(["Last Fecal Test", `${fecal(lastFecal.d).slice(7)}, ${date(lastFecal.d.date)}`]);
    const vet = ctx.vet && (str(ctx.vet.name) || str(ctx.vet.phone)) ? [str(ctx.vet.name), str(ctx.vet.phone)].filter(Boolean).join(" · ") : "";
    if (vet) id.push(["Vet", vet]);
    const notes = logs.filter((l) => inP(l) && l.d.type === "note" && str(l.d.note)).slice(-8).reverse().map((l) => ({ date: l.d.date, note: str(l.d.note) }));
    return {
      name: str(a.name) || "Animal", sub: [a.species, a.morph].map(str).filter(Boolean).join(" · "), today, from, months, appName: ctx.appName || "Corkbark", keeper: str(ctx.keeper),
      id: id.map(([k, v]) => [k, str(v)]).filter((x) => x[1]), weights: wrows, wsum, trackWeight: a.trackWeight !== false || ws.length > 0, feeding, sheds,
      waste: waste ? { date: waste.d.date, note: str(waste.d.what || waste.d.note) } : null,
      enclosure: str(a.enclosure), targets, reading, bulbs, brum, meds, vets, notes, aNotes: str(a.notes),
      photos: (ctx.photos || []).filter(Boolean),
    };
  }

  // ---- the layout: pages of display operations, as journal.js draws them ----
  function build(F) {
    const { win, wrap, width, imageOf } = J();
    const doc = { pages: [], images: {}, F, title: `${F.name} Vet Sheet`, file: "" };
    let page = null, y = TOP;
    const add = (op) => { page.ops.push(op); return op; };
    const T = (x, yy, s, size, o = {}) => add({ t: "text", x, y: yy, s: o.raw ? s : win(s), size, bold: !!o.bold, color: o.color || C.ink, align: o.align || "left", ls: o.ls || 0 });
    const newPage = () => { page = { ops: [] }; doc.pages.push(page); y = TOP; if (doc.pages.length > 1) { T(ML, y + 10, `${F.name} · Vet Sheet (Continued)`, 9, { color: C.soft }); y += 26; } };
    const need = (h) => { if (y + h > BOTTOM) newPage(); };
    // a heading is kept with the first thing under it
    const head = (title, after = 40) => { y += y > TOP + 30 ? 16 : 0; need(26 + after); add({ t: "rect", x: ML, y, w: 22, h: 2.4, fill: C.accent }); T(ML, y + 19, title, 13, { bold: true }); y += 30; };
    const para = (s, o = {}) => { const size = o.size || 9.6, lh = size * 1.42, x = o.x || ML, w = o.w || CW; wrap(s, size, o.bold, w).forEach((ln) => { need(lh); T(x, y + size * 0.95, ln, size, { color: o.color || C.ink, bold: o.bold, raw: true }); y += lh; }); };
    // label / value rows, two columns of text (the value wraps under itself)
    const kv = (rows, x = ML, w = CW, lw = 112) => rows.forEach(([k, v]) => {
      const lines = wrap(v, 9.6, false, w - lw); need(lines.length * 13.6 + 2);
      T(x, y + 9.4, k, 8.6, { bold: true, color: C.soft });
      lines.forEach((ln, i) => T(x + lw, y + 9.4 + i * 13.6, ln, 9.6, { raw: true }));
      y += lines.length * 13.6 + 3;
    });
    // a table: header row (again on a new page), rows never split, light stripes
    const table = (cols, rows) => {
      const fixed = cols.reduce((s, c) => s + (c.w || 0), 0), flex = cols.filter((c) => !c.w).length, cw = cols.map((c) => c.w || (CW - fixed) / Math.max(1, flex));
      const hdr = () => { need(18); add({ t: "rect", x: ML, y, w: CW, h: 17, fill: C.tint }); let x = ML; cols.forEach((c, i) => { T(c.right ? x + cw[i] - 6 : x + 6, y + 11.6, c.h, 8, { bold: true, color: C.soft, align: c.right ? "right" : "left" }); x += cw[i]; }); y += 17; };
      hdr();
      rows.forEach((r, ri) => {
        const cells = r.map((v, i) => wrap(str(v) || "–", 9, false, cw[i] - 12).slice(0, 4)), h = Math.max(...cells.map((c) => c.length)) * 12 + 6;
        if (y + h > BOTTOM) { newPage(); hdr(); }
        if (ri % 2) add({ t: "rect", x: ML, y, w: CW, h, fill: C.stripe });
        let x = ML; cells.forEach((lines, i) => { lines.forEach((ln, k) => T(cols[i].right ? x + cw[i] - 6 : x + 6, y + 11 + k * 12, ln, 9, { raw: true, align: cols[i].right ? "right" : "left", color: r.warn && i === r.warn ? C.accent : C.ink })); x += cw[i]; });
        y += h;
      });
      add({ t: "line", x1: ML, y1: y, x2: ML + CW, y2: y, stroke: C.line, lw: 0.6 });
      y += 6;
    };
    const muted = (s) => para(s, { color: C.soft, size: 9.2 });
    const img = (url) => { const im = imageOf(url); if (!im) return null; const idn = `Im${Object.keys(doc.images).length + 1}`; doc.images[idn] = { id: idn, ...im }; return doc.images[idn]; };
    // a photo whole, at its own shape, as large as fits the box (never cropped: the source is the whole image)
    const photo = (im, x, yy, bw, bh) => { const k = Math.min(bw / im.w, bh / im.h), w = im.w * k, h = im.h * k; add({ t: "rect", x, y: yy, w: bw, h: h, fill: C.tint, r: 4 }); add({ t: "img", id: im.id, x: x + (bw - w) / 2, y: yy, w, h, sx: 0, sy: 0, sw: im.w, sh: im.h }); return h; };

    newPage();
    // header: small app name and the date made, the animal's name, species and morph
    T(ML, y + 9, "VET SHEET", 8.2, { bold: true, color: C.accent, ls: 1 });
    T(ML + CW, y + 9, `Made ${longDate(F.today)}`, 8.2, { color: C.soft, align: "right" });
    y += 16;
    const main = F.photos.length ? img(F.photos[0]) : null, ptop = y;
    const leftW = main ? CW - 196 : CW;
    wrap(F.name, 24, true, leftW).slice(0, 2).forEach((ln) => { T(ML, y + 24, ln, 24, { bold: true, raw: true }); y += 28; });
    if (F.sub) { wrap(F.sub, 11.5, false, leftW).slice(0, 2).forEach((ln) => { T(ML, y + 12, ln, 11.5, { color: C.soft, raw: true }); y += 15; }); }
    y += 8;
    const top = y;
    kv(F.id, ML, leftW, 112);
    if (main) { const ph = photo(main, ML + CW - 182, ptop + 4, 182, 210); y = Math.max(y, ptop + 4 + ph + 6); }
    add({ t: "line", x1: ML, y1: y + 4, x2: ML + CW, y2: y + 4, stroke: C.line, lw: 0.8 }); y += 8;

    const per = `Last ${F.months} Months (Since ${date(F.from)})`;
    if (F.trackWeight) {
      head("Weight", 50);
      muted(per + (F.wsum ? ` · ${F.wsum}` : ""));
      if (F.weights.length) {
        const rows = F.weights.slice(-24).map((w) => [date(w.date), `${g1(w.g)} g`, `${oz(w.g)} oz`, w.ch == null ? "" : `${signed(w.ch, g1)} g`]);
        if (F.weights.length > 24) muted(`Showing the newest 24 of ${F.weights.length} weighings.`);
        table([{ h: "Date", w: 130 }, { h: "Weight (g)", right: true }, { h: "Weight (oz)", right: true }, { h: "Change Since Last", right: true }], rows);
      } else muted("No weights logged in this time.");
    }
    if (F.feeding) {
      const f = F.feeding;
      head("Feeding", 50);
      kv([["Period", per], ["Feeds Logged", String(f.feeds)], ["Refusals", `${f.refusals}${f.longest >= 2 ? ` (Longest Run: ${f.longest} In A Row, To ${date(f.longestEnd)})` : ""}`], ["Average Gap", f.gaps ? `${f.gaps} Days Between Feeds` : ""], ["Last Fed", date(f.lastFed) || "Not Logged"], ["Last Refused", date(f.lastRefused)]].filter((r) => r[1]));
      if (f.prey.length) { y += 4; table([{ h: "Prey" }, { h: "Prey Weight", w: 96, right: true }, { h: "Fed", w: 56, right: true }, { h: "Refused", w: 64, right: true }, { h: "Last", w: 96 }], f.prey.slice(0, 16).map((p) => [p.prey, p.g ? wt(p.g) : "", String(p.fed), String(p.refused), date(p.last)])); }
    }
    if (F.sheds) {
      const s = F.sheds;
      head("Sheds", 40);
      kv([["Last Shed", date(s.last) || "Not Logged"], ["Average Gap", s.avg ? `About ${s.avg} Days` : ""], ["Problem Sheds", s.rows.length ? `${s.problems} Of ${s.rows.length} In The Last ${F.months} Months` : ""]].filter((r) => r[1]));
      if (s.rows.length) { y += 4; const rows = s.rows.slice(-16).reverse().map((r) => { const row = [date(r.date), r.q, r.gap ? `${r.gap} Days` : ""]; if (r.bad) row.warn = 1; return row; }); table([{ h: "Date", w: 130 }, { h: "Shed" }, { h: "Days Since Last", w: 110, right: true }], rows); }
    }
    if (F.waste) { head("Waste", 20); kv([["Last Poop / Urate", `${date(F.waste.date)}${F.waste.note ? ` · ${F.waste.note}` : ""}`]]); }
    const enc = [["Enclosure", F.enclosure], ...F.targets, ["Last Reading", F.reading]].filter((r) => r[1]);
    if (enc.length || F.bulbs.length || F.brum.now || F.brum.past.length) {
      head("Enclosure", 30);
      kv(enc);
      F.bulbs.forEach((b) => kv([[b.kind === "heat" ? "Heat Bulb" : "UVB Bulb", b.kind === "heat" ? `${b.label}${b.since ? ` · Last Changed ${date(b.since)} (${b.age} Ago)` : ""}` : `${b.label}${b.since ? ` · In Since ${date(b.since)} (${b.age} Old) · Replace By ${date(b.replaceBy)}` : " · Date It Went In Not Logged"}`]]));
      if (F.brum.now) kv([["Brumation", `Since ${date(F.brum.now.start)} (Day ${F.brum.now.day})${F.brum.now.delta != null ? ` · Weight ${signed(F.brum.now.delta, g1)} g Since ${date(F.brum.now.base.date)}` : ""}`]]);
      F.brum.past.forEach((p, i) => kv([[i ? "" : "Past Brumations", `${date(p.start)} To ${date(p.end)} (${plural(p.days, "Day")})${p.delta != null ? ` · ${signed(p.delta, g1)} g` : ""}`]]));
    }
    if (F.meds.length || F.vets.length) {
      head("Health", 40);
      if (F.meds.length) table([{ h: "Started", w: 96 }, { h: "Medication" }, { h: "Dose", w: 64, right: true }, { h: "Course", w: 70, right: true }, { h: "Doses Logged", w: 84, right: true }], F.meds.slice(0, 12).map((m) => [date(m.date), m.what + (m.note ? ` (${m.note})` : ""), m.ml ? `${g1(m.ml)} mL` : "", m.days ? plural(m.days, "Day") : "", String(m.doses)]));
      if (F.vets.length) { y += 2; table([{ h: "Vet Visit", w: 96 }, { h: "Note" }], F.vets.slice(0, 10).map((v) => [date(v.date), v.note])); }
    }
    if (F.aNotes || F.notes.length) {
      head("Notes", 30);
      if (F.aNotes) para(F.aNotes);
      F.notes.forEach((n) => { y += 3; para(`${date(n.date)}: ${n.note}`); });
    }
    if (F.photos.length > 1) {
      head("Photos", 160);
      const ims = F.photos.slice(1, 7).map(img).filter(Boolean);
      for (let i = 0; i < ims.length; i += 2) {
        const pair = ims.slice(i, i + 2), gap = 10, ar = pair.map((p) => p.w / p.h), h = Math.min(220, (CW - gap * (pair.length - 1)) / ar.reduce((s, n) => s + n, 0));
        need(h + 8); let x = ML; pair.forEach((p, k) => { const w = h * ar[k]; add({ t: "img", id: p.id, x, y, w, h, sx: 0, sy: 0, sw: p.w, sh: p.h }); x += w + gap; }); y += h + 8;
      }
    }
    // the keeper's own questions, written by hand on the printout
    // (as many ruled lines as the page has room for, at least 5, so the box rarely needs a page of its own)
    head("Questions For The Vet", 5 * 23 + 10);
    const lines = Math.max(5, Math.min(26, Math.floor((BOTTOM - y - 10) / 23))), bh = lines * 23 + 10;
    add({ t: "rect", x: ML, y, w: CW, h: bh, fill: C.white, stroke: C.line, lw: 0.8, r: 4 });
    for (let i = 1; i <= lines; i++) add({ t: "line", x1: ML + 12, y1: y + i * 23, x2: ML + CW - 12, y2: y + i * 23, stroke: C.line, lw: 0.6 });
    y += bh + 6;

    // footer on every page: small branding, the keeper (if given), page N of M
    const N = doc.pages.length;
    doc.pages.forEach((pg, i) => {
      page = pg;
      add({ t: "line", x1: ML, y1: 752, x2: ML + CW, y2: 752, stroke: C.line, lw: 0.6 });
      T(ML, 765, "Made With", 7.4, { color: C.faint });
      T(ML + width("Made With ", 7.4), 765, F.appName, 7.4, { bold: true, color: C.accent });
      if (F.keeper) T(ML + CW / 2, 765, `Kept By ${F.keeper}`, 7.4, { color: C.faint, align: "center" });
      T(ML + CW, 765, `Page ${i + 1} Of ${N}`, 7.4, { color: C.faint, align: "right" });
    });
    const slug = win(F.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "animal";
    doc.file = `${win(F.appName).toLowerCase().replace(/[^a-z0-9]+/g, "-") || "corkbark"}-vet-sheet-${slug}-${F.today}.pdf`;
    return doc;
  }

  // the PDF, with its own Creator / Producer: journal.js writes doc.creator / doc.producer when given (else Siphon's)
  function pdf(doc, appName = "Corkbark") {
    const n = J().win(appName).replace(/[\\()]/g, "") || "Corkbark";
    return J().pdf({ ...doc, creator: n, producer: `${n} Vet Sheet` });
  }
  function make(a, ctx) { const F = facts(a, ctx), doc = build(F), bin = pdf(doc, F.appName); return { doc, bin, base64: J().b64(bin), name: doc.file, pages: doc.pages.length, title: doc.title }; }
  const svg = (doc, i, o) => J().svg(doc, i, o);
  return { facts, build, pdf, make, svg, span, PAGE, COLORS: C };
});
