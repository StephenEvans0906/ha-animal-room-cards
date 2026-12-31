// Tank Journal (Siphon Pro): a printable record of one tank, or of every tank, for a period (This Year, Last Year, All
// Time or custom dates): cover with the tank's photo, a summary, livestock history, water charts and the water change
// calendar, maintenance and treatments, money, a photo gallery and notes. Made on the phone as a real PDF (US Letter),
// with no server and no network: this file lays the pages out into a display list and writes the PDF itself (the core
// Helvetica fonts every PDF reader has, so nothing is embedded but the photos). The same display list is also written
// out as SVG for the popup's preview of page 1 and for tests. Decision and reasons: docs/playbook/DECISIONS.md (2026-12-23).
// window.ARC.journal is pure: the Fish card hands it a plain `data` object (the card's Tank Journal block, `_jn*`) and
// gets back pages. User text only ever becomes PDF string bytes (escaped) or SVG text (XML-escaped), never HTML.
// Facts, not verdicts: no "good", "healthy", "out of range" or other judgement words about the water (test410 checks).
(() => {
  const ARC = (window.ARC = window.ARC || {});
  if (ARC.journal) return;

  // ---- page and look: US Letter in points, a light print theme with the app's teal ----
  const PAGE = { w: 612, h: 792 };
  const ML = 54, CW = PAGE.w - 2 * ML, TOP = 70, BOTTOM = 728;
  const C = { ink: "#13262D", soft: "#55707A", faint: "#6C838B", line: "#D5E2E0", accent: "#0C8478", accent2: "#3B82AE", tint: "#E6F3F0", tint2: "#F3F8F7", band: "#D4EEE8", cell: "#EDF2F1", white: "#FFFFFF" };
  const PERIODS = [["year", "This Year"], ["last", "Last Year"], ["all", "All Time"], ["custom", "Custom Dates"]];
  const SECTIONS = [["cover", "Cover"], ["summary", "Summary"], ["livestock", "Livestock"], ["losses", "Losses"], ["water", "Water"], ["maint", "Maintenance"], ["money", "Money"], ["photos", "Photos"], ["notes", "Notes"]];
  const DEFAULT_SHOW = { cover: true, summary: true, livestock: true, losses: true, water: true, maint: true, money: true, photos: true, notes: true };

  // ---- small helpers ----
  const str = (x) => (x == null ? "" : String(x)).replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim();
  const num = (n) => (typeof n === "number" && isFinite(n) ? n : typeof n === "string" && n.trim() !== "" && isFinite(+n) ? +n : null);
  const realDate = (s) => typeof s === "string" && /^(19|20)\d{2}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z")) && s <= "2100-12-31";
  const dayN = (s) => Math.floor(Date.parse(s + "T00:00:00Z") / 86400000);
  const ymd = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MON = MONTHS.map((m) => m.slice(0, 3));
  const longDate = (s) => (realDate(s) ? `${MONTHS[+s.slice(5, 7) - 1]} ${+s.slice(8)}, ${s.slice(0, 4)}` : "");
  const shortDate = (s) => (realDate(s) ? `${MON[+s.slice(5, 7) - 1]} ${+s.slice(8)}, ${s.slice(0, 4)}` : "");
  const fmtN = (n) => Math.round(n).toLocaleString("en-US");
  const fmtV = (v) => { const r = Math.round(v * 100) / 100; return Math.abs(r) >= 1000 ? fmtN(r) : String(r); };
  const money = (n) => { const neg = n < 0, a = Math.abs(n), s = Number.isInteger(Math.round(a * 100) / 100) ? fmtN(a) : a.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return `${neg ? "−" : ""}$${s}`; };
  const plural = (n, one, many) => `${fmtN(n)} ${n === 1 ? one : many || one + "s"}`;
  const key = (s) => str(s).toLowerCase();
  const localYmd = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const f2c = (f) => Math.round(((+f - 32) * 5) / 9 * 10) / 10;

  // ---- text: WinAnsi (the code page of the core PDF fonts) and Helvetica's widths, so lines wrap exactly as drawn ----
  // widths in 1/1000 em for codes 32-255 (Adobe's AFM metrics); Oblique has Regular's widths
  const WR = "278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500".split(",").map(Number);
  const WB = "278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556".split(",").map(Number);
  // WinAnsi 128-159 (the rest of 160-255 is Latin-1)
  const W128 = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ";
  const TO_WIN = new Map([...W128].map((ch, i) => [ch.codePointAt(0), 128 + i]).filter(([cp]) => cp > 255));
  const SUBST = { "\u2212": "-", "\u2248": "~", "\u2264": "<=", "\u2265": ">=", "\u2192": "->", "\u2190": "<-", "\u2715": "x", "\u2716": "x", "\u00A0": " ", "\u2009": " ", "\u202F": " ", "\u2011": "-", "\u2010": "-", "\u2032": "'", "\u2033": '"', "\u2153": "1/3", "\u2154": "2/3" };
  // a string as WinAnsi characters (each char code < 256). Emoji and pictographs are left out; letters with no WinAnsi
  // form lose their accents ("ő" -> "o"); any other character (Chinese, Cyrillic...) becomes "?".
  const win = (s) => {
    let out = "";
    for (const ch of String(s == null ? "" : s)) {
      const cp = ch.codePointAt(0);
      if ((cp >= 32 && cp <= 126) || (cp >= 160 && cp <= 255)) { out += ch; continue; }
      if (cp === 9 || cp === 10 || cp === 13) { out += " "; continue; }
      if (TO_WIN.has(cp)) { out += String.fromCharCode(TO_WIN.get(cp)); continue; }
      if (SUBST[ch] != null) { out += SUBST[ch]; continue; }
      if ((cp >= 0x1F000 && cp <= 0x1FAFF) || (cp >= 0x2600 && cp <= 0x27BF) || (cp >= 0xFE00 && cp <= 0xFE0F) || cp === 0x200D || (cp >= 0x2B00 && cp <= 0x2BFF) || (cp >= 0xE0000 && cp <= 0xE007F) || cp < 32 || (cp >= 127 && cp < 160) || cp === 0x200B || cp === 0x200C || cp === 0xFEFF || cp === 0x200E || cp === 0x200F || (cp >= 0x202A && cp <= 0x202E) || (cp >= 0x2060 && cp <= 0x2069)) continue; // (zero-width, BOM and direction marks print as nothing, not "?": E10 #10)
      const base = ch.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
      if (base && [...base].every((c) => { const p = c.codePointAt(0); return p >= 32 && p <= 255; })) { out += base; continue; }
      out += "?";
    }
    return out.replace(/ {2,}/g, " ");
  };
  // back from WinAnsi to Unicode (the SVG preview shows exactly the characters the PDF has)
  const unwin = (s) => s.replace(/[\u0080-\u009F]/g, (c) => W128[c.charCodeAt(0) - 128]);
  const width = (s, size, bold) => { const T = bold ? WB : WR; let w = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); w += c >= 32 && c <= 255 ? T[c - 32] : 556; } return (w * size) / 1000; };
  const widthLs = (s, size, bold, ls) => width(s, size, bold) + (ls || 0) * Math.max(0, s.length - 1);
  // words onto lines no wider than w (a word longer than a line is broken)
  const wrap = (s, size, bold, w) => {
    const words = win(s).split(" ").filter(Boolean), lines = [];
    let cur = "";
    for (let word of words) {
      while (width(word, size, bold) > w) {
        let k = 0, acc = 0; const T0 = bold ? WB : WR;
        while (k < word.length) { const c = word.charCodeAt(k); const cw = ((c >= 32 && c <= 255 ? T0[c - 32] : 556) * size) / 1000; if (acc + cw > w && k > 0) break; acc += cw; k++; }
        k = Math.max(1, k);
        if (cur) { lines.push(cur); cur = ""; }
        lines.push(word.slice(0, k)); word = word.slice(k);
      }
      const next = cur ? `${cur} ${word}` : word;
      if (width(next, size, bold) <= w) cur = next; else { lines.push(cur); cur = word; }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [""];
  };
  // one line, cut with "…" when too wide
  const fit = (s, size, bold, w) => { let t = win(s); if (width(t, size, bold) <= w) return t; while (t.length > 1 && width(t + "\u0085", size, bold) > w) t = t.slice(0, -1); return t.replace(/\s+$/, "") + "\u0085"; };

  // ---- the period ----
  // {from, to, label, short}: This Year (Jan 1 to today), Last Year, All Time (from the earliest date known), or custom
  const range = (opts, today, first) => {
    const o = opts || {}, y = +today.slice(0, 4);
    let from, to, kind = PERIODS.some(([k]) => k === o.period) ? o.period : "year";
    if (kind === "custom" && !(realDate(o.from) && realDate(o.to))) kind = "year";
    if (kind === "year") { from = `${y}-01-01`; to = today; }
    else if (kind === "last") { from = `${y - 1}-01-01`; to = `${y - 1}-12-31`; }
    else if (kind === "all") { from = realDate(first) && first < today ? first : today; to = today; }
    else { from = o.from; to = o.to; if (from > to) [from, to] = [to, from]; }
    const sameYear = from.slice(0, 4) === to.slice(0, 4);
    const body = sameYear ? `${MONTHS[+from.slice(5, 7) - 1]} ${+from.slice(8)} – ${longDate(to)}` : `${longDate(from)} – ${longDate(to)}`;
    const label = kind === "year" ? `This Year · ${body}` : kind === "last" ? `Last Year · ${body}` : kind === "all" ? `All Time · ${body}` : body;
    const short = kind === "year" ? `${y} So Far` : kind === "last" ? `${y - 1}` : kind === "all" ? "All Time" : `${shortDate(from)} – ${shortDate(to)}`;
    return { kind, from, to, label, short, body };
  };

  // ---- what goes in, from the card's data (see the Fish card's _jnData) ----
  // data: { today, tu ("F" | "C"), keptBy, tanks: [{ id, name, group, style, size, volGal, started, livestock [{name, count,
  //   care: species guide entry or null}], params [{k, name, unit, lo, hi}], logs [plain log records], photos [{data, at}],
  //   rowPhotos [{name, data, at}] }], money: [{kind: "spend" | "sale", date, price, cat, tankId, what}] }
  const showOf = (s) => { const out = { ...DEFAULT_SHOW }; if (s && typeof s === "object") Object.keys(out).forEach((k) => { if (typeof s[k] === "boolean") out[k] = s[k]; }); return out; };
  const LIVE = (d) => ["added", "birth", "loss", "count", "sale"].includes(d.type);
  // a Loss's cause and a health case's outcome, as the Fish card says them (HL_CAUSES there)
  const CAUSE = { disease: "Disease", age: "Old Age", jumped: "Jumped", water: "Water Quality", aggression: "Aggression", new: "New Arrival", unknown: "Unknown", other: "Other" };
  const OUTCOME = { recovered: "Recovered", lost: "Lost" };
  const facts = (data, opts) => {
    const d0 = data || {}, today = realDate(d0.today) ? d0.today : localYmd(Date.now());
    const tanks = (Array.isArray(d0.tanks) ? d0.tanks : []).filter((t) => t && t.id != null);
    const firsts = [];
    tanks.forEach((t) => { if (realDate(t.started)) firsts.push(t.started); (t.logs || []).forEach((l) => { if (l && realDate(l.date)) firsts.push(l.date); }); });
    (Array.isArray(d0.money) ? d0.money : []).forEach((m) => { if (m && realDate(m.date)) firsts.push(m.date); });
    const R = range(opts, today, firsts.filter((x) => x <= today).sort()[0]);
    const tu = d0.tu === "C" ? "C" : "F";
    const inP = (date) => realDate(date) && date >= R.from && date <= R.to;
    const moneyAll = (Array.isArray(d0.money) ? d0.money : []).filter((m) => m && inP(m.date) && num(m.price) != null);
    const out = { R, today, tu, show: showOf(opts && opts.show), keptBy: str(d0.keptBy).slice(0, 60), scope: tanks.length > 1 || (opts && opts.scope === "all") ? "all" : "tank", tanks: [] };
    for (const t of tanks) {
      const logs = (Array.isArray(t.logs) ? t.logs : []).filter((l) => l && typeof l === "object" && inP(l.date)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (num(a.sortKey) || 0) - (num(b.sortKey) || 0)));
      const of = (ty) => logs.filter((l) => l.type === ty);
      const name = (l, dflt) => str(l.what) || dflt;
      const cnt = (l) => (num(l.count) > 0 ? num(l.count) : null);
      const volGal = num(t.volGal) > 0 ? num(t.volGal) : null;
      const wcs = of("wc"), tops = of("topoff"); // (a top off is its own count, never a water change: test1404)
      const gallons = volGal ? wcs.reduce((a, l) => a + (num(l.pct) > 0 ? (volGal * Math.min(100, num(l.pct))) / 100 : 0), 0) : null;
      const params = (Array.isArray(t.params) ? t.params : []).filter((p) => p && typeof p.k === "string" && p.k);
      const tests = of("test").filter((l) => Object.keys(l).some((k) => k.startsWith("p_") && num(l[k]) != null));
      // a seller is often a private person ("Jo from the club"): like a buyer, only the platform goes on the page (Duet D7 #4)
      const arrivals = of("added").map((l) => ({ date: l.date, what: name(l, "Livestock"), count: cnt(l), from: l.move === "in" ? `Moved From ${str(l.moveTankName) || "Another Tank"}` : str(l.platform), price: num(l.price) }));
      const births = of("birth").map((l) => ({ date: l.date, what: name(l, "Young"), count: cnt(l) }));
      // breeding seen (the app's Breeding view): Berried, Spawn (eggs laid), Fry Seen; none of them change a count
      const BREED = { berried: "Berried", spawn: "Spawn", fry: "Fry Seen" };
      const breeding = logs.filter((l) => BREED[l.type]).map((l) => ({ date: l.date, what: name(l, "Livestock"), kind: BREED[l.type], count: cnt(l) }));
      const losses = of("loss").filter((l) => l.move !== "out").map((l) => ({ date: l.date, what: name(l, "Livestock"), count: cnt(l), ...(CAUSE[l.cause] ? { cause: CAUSE[l.cause] } : {}) }));
      const sold = of("sale").map((l) => ({ date: l.date, what: name(l, "Sale"), count: cnt(l), to: l.move === "out" ? "" : str(l.platform), price: num(l.price) }))
        .concat(of("loss").filter((l) => l.move === "out").map((l) => ({ date: l.date, what: name(l, "Livestock"), count: cnt(l), to: `Moved To ${str(l.moveTankName) || "Another Tank"}`, price: null, move: true })))
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      const stock = (Array.isArray(t.livestock) ? t.livestock : []).filter((x) => x && str(x.name) && !(num(x.count) != null && num(x.count) <= 0))
        .map((x) => ({ name: str(x.name), count: num(x.count), care: x.care && typeof x.care === "object" ? x.care : null }))
        .sort((a, b) => (b.count || 0) - (a.count || 0) || a.name.localeCompare(b.name));
      const kinds = new Set(logs.filter(LIVE).filter((l) => l.type !== "sale" && str(l.what)).map((l) => key(l.what)));
      if (R.to >= today) stock.forEach((x) => kinds.add(key(x.name)));
      // water: every value with a reading in the period, in the tank's order (temperature shown in the phone's unit)
      const water = params.map((p) => {
        const conv = (v) => (p.k === "temp" && tu === "C" && v != null ? f2c(v) : v);
        const pts = tests.filter((l) => num(l["p_" + p.k]) != null).map((l) => ({ date: l.date, v: conv(num(l["p_" + p.k])), ...(typeof l.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(l.time) ? { time: l.time } : {}) }));
        const unit = p.unit != null ? str(p.unit) : p.k === "temp" && tu === "C" ? "°C" : "";
        return { k: p.k, name: str(p.name) || p.k, unit, lo: conv(num(p.lo)), hi: conv(num(p.hi)), pts };
      }).filter((p) => p.pts.length);
      // maintenance: equipment, plant trims and treatment courses, one row each; doses and feedings counted
      const maint = [];
      logs.forEach((l) => {
        if (l.type === "filter") maint.push({ date: l.date, kind: "Equipment", what: name(l, "Filter"), detail: str(l.act) || "Cleaned" });
        else if (l.type === "trim") maint.push({ date: l.date, kind: "Plants", what: str(l.what) && key(l.what) !== "plants" ? str(l.what) : "All Plants", detail: "Trimmed" });
        else if (l.type === "treat") maint.push({ date: l.date, kind: "Treatment", what: name(l, "Treatment"), detail: [num(l.days) ? `${num(l.days)}-Day Course` : "Course", num(l.amount) != null ? `${fmtV(num(l.amount))}${str(l.unit) ? " " + str(l.unit) : ""}` : ""].filter(Boolean).join(" · ") });
        else if (l.type === "note" && l.treatEnd) maint.push({ date: l.date, kind: "Treatment", what: str(l.note) || "Course Ended", detail: "" });
        else if (l.type === "health") { const sy = Array.isArray(l.symptoms) ? l.symptoms.filter((x) => typeof x === "string" && x) : []; maint.push({ date: l.date, kind: "Health", what: sy.length ? sy.join(", ") : str(l.note) || "Health Case", detail: [str(l.what), OUTCOME[l.outcome] ? `${OUTCOME[l.outcome]}${realDate(l.closed) ? ` ${shortDate(l.closed)}` : ""}` : "Ongoing"].filter(Boolean).join(" · ") }); }
      });
      const doseMap = new Map();
      of("dose").forEach((l) => { const k = key(l.what) || "dose"; const x = doseMap.get(k) || { what: name(l, "Dose"), n: 0, last: "" }; x.n++; x.last = l.date; doseMap.set(k, x); });
      const notes = of("note").filter((l) => !l.treatEnd && (str(l.note) || str(l.what))).map((l) => ({ date: l.date, text: str(l.note) || str(l.what) }));
      const spends = moneyAll.filter((m) => m.kind !== "sale" && String(m.tankId) === String(t.id)), sales = moneyAll.filter((m) => m.kind === "sale" && String(m.tankId) === String(t.id));
      const photos = (Array.isArray(t.photos) ? t.photos : []).filter((p) => p && p.data);
      const inPh = (p) => !(num(p.at) > 0) || inP(localYmd(num(p.at)));
      const cover = photos.filter(inPh)[0] || photos[0] || null;
      const started = realDate(t.started) ? t.started : "";
      // plants: the tank's plant list as it is today (names, title as saved)
      const plants = (Array.isArray(t.plants) ? t.plants : []).map((x) => (typeof x === "string" ? { name: str(x) } : x && typeof x === "object" ? { name: str(x.name), added: realDate(x.added) ? x.added : "" } : null)).filter((x) => x && x.name);
      out.tanks.push({
        id: t.id, name: win(str(t.name)).trim() ? str(t.name) : "My Tank", group: str(t.group), style: str(t.style), size: str(t.size), started, archived: !!t.archived, volGal,
        days: started && started <= R.to && started <= today ? dayN(R.to < today ? R.to : today) - dayN(started) : null,
        wcN: wcs.length, gallons, topN: tops.length, topGal: tops.reduce((a, l) => a + (num(l.gal) > 0 ? num(l.gal) : 0), 0), wcDates: wcs.map((l) => ({ date: l.date, pct: num(l.pct) })), testN: tests.length, kindsN: kinds.size,
        birthsN: births.reduce((a, b) => a + (b.count || 1), 0), spent: spends.reduce((a, m) => a + num(m.price), 0), salesN: sales.length, salesSum: sales.reduce((a, m) => a + num(m.price), 0),
        arrivals, births, breeding, losses, sold, stock, plants, water, maint, doses: [...doseMap.values()], feeds: of("feed").length, feedLast: (of("feed").slice(-1)[0] || {}).date || "", notes,
        byCat: byCat(spends), cover, gallery: photos.filter(inPh).map((p) => ({ data: p.data, at: num(p.at), caption: "" }))
          .concat((Array.isArray(t.rowPhotos) ? t.rowPhotos : []).filter((p) => p && p.data && inPh(p)).map((p) => ({ data: p.data, at: num(p.at), caption: str(p.name) }))).slice(0, 12), // (12 a tank at most: the file stays a size a phone can share)
      });
    }
    // the whole collection: money also counts purchases with no tank ("General")
    const ids = new Set(out.tanks.map((t) => String(t.id))), known = new Set((Array.isArray(d0.knownTankIds) ? d0.knownTankIds : []).map(String));
    const allSpend = moneyAll.filter((m) => m.kind !== "sale");
    out.all = {
      wcN: sum(out.tanks, "wcN"), gallons: out.tanks.some((t) => t.gallons != null) ? sum(out.tanks, "gallons") : null, topN: sum(out.tanks, "topN"), topGal: sum(out.tanks, "topGal"), testN: sum(out.tanks, "testN"),
      kindsN: new Set(out.tanks.flatMap((t) => t.arrivals.map((a) => key(a.what)).concat(t.births.map((a) => key(a.what)), R.to >= today ? t.stock.map((x) => key(x.name)) : []))).size,
      birthsN: sum(out.tanks, "birthsN"), spent: out.scope === "all" ? allSpend.reduce((a, m) => a + num(m.price), 0) : sum(out.tanks, "spent"),
      salesSum: out.scope === "all" ? moneyAll.filter((m) => m.kind === "sale").reduce((a, m) => a + num(m.price), 0) : sum(out.tanks, "salesSum"),
      byCat: out.scope === "all" ? byCat(allSpend) : out.tanks[0] ? out.tanks[0].byCat : [],
      byTank: out.tanks.map((t) => ({ name: t.name, spent: t.spent, sales: t.salesSum })).concat(out.scope === "all" ? [
        // entries of tanks not in the journal (archived) apart from General (no tank at all)
        { archivedRow: true, name: "Archived Tanks", spent: allSpend.filter((m) => !ids.has(String(m.tankId)) && known.has(String(m.tankId))).reduce((a, m) => a + num(m.price), 0), sales: moneyAll.filter((m) => m.kind === "sale" && !ids.has(String(m.tankId)) && known.has(String(m.tankId))).reduce((a, m) => a + num(m.price), 0) },
        { name: "General", spent: allSpend.filter((m) => !ids.has(String(m.tankId)) && !known.has(String(m.tankId))).reduce((a, m) => a + num(m.price), 0), sales: moneyAll.filter((m) => m.kind === "sale" && !ids.has(String(m.tankId)) && !known.has(String(m.tankId))).reduce((a, m) => a + num(m.price), 0), general: true }] : []).filter((x) => !x.archivedRow || x.spent || x.sales),
      oldest: out.tanks.map((t) => t.started).filter(Boolean).sort()[0] || "",
    };
    return out;
  };
  const sum = (list, k) => list.reduce((a, x) => a + (num(x[k]) || 0), 0);
  const byCat = (list) => { const m = new Map(); list.forEach((x) => { const c = str(x.cat) || "Other"; m.set(c, (m.get(c) || 0) + num(x.price)); }); return [...m.entries()].map(([cat, v]) => ({ cat, v })).sort((a, b) => b.v - a.v || a.cat.localeCompare(b.cat)); };

  // ---- images: JPEG photos go into the PDF as they are (DCTDecode); their size comes from the file itself ----
  const b64bin = (b64) => (typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("latin1"));
  const binb64 = (bin) => { if (typeof btoa !== "function") return Buffer.from(bin, "latin1").toString("base64"); let o = ""; for (let i = 0; i < bin.length; i += 32766) o += btoa(bin.slice(i, i + 32766)); return o; }; // (chunks a multiple of 3 bytes: no padding mid-stream)
  const jpegInfo = (bin) => {
    if (bin.charCodeAt(0) !== 0xFF || bin.charCodeAt(1) !== 0xD8) return null;
    let i = 2;
    while (i + 9 < bin.length) {
      if (bin.charCodeAt(i) !== 0xFF) { i++; continue; }
      const m = bin.charCodeAt(i + 1);
      if (m === 0xFF) { i++; continue; }
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      const len = (bin.charCodeAt(i + 2) << 8) | bin.charCodeAt(i + 3);
      if ((m >= 0xC0 && m <= 0xCF) && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        const h = (bin.charCodeAt(i + 5) << 8) | bin.charCodeAt(i + 6), w = (bin.charCodeAt(i + 7) << 8) | bin.charCodeAt(i + 8), comps = bin.charCodeAt(i + 9);
        return w > 0 && h > 0 && [1, 3, 4].includes(comps) ? { w, h, comps, adobe: bin.indexOf("Adobe") > 0 && bin.indexOf("Adobe") < i } : null;
      }
      i += 2 + len;
    }
    return null;
  };
  // a photo's data: URL as an image the PDF can hold, or null (the card turns PNG / WebP photos into JPEG first)
  const imageOf = (dataUrl) => {
    const m = /^data:image\/jpe?g;base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(dataUrl || ""));
    if (!m) return null;
    try { const bin = b64bin(m[1]), info = jpegInfo(bin); return info ? { ...info, bin, url: dataUrl } : null; } catch (e) { return null; }
  };

  // ---- the layout: pages of display operations (top-left origin, points) ----
  // ops: rect {x,y,w,h,fill,stroke,lw,r}, line {x1,y1,x2,y2,stroke,lw,dash}, poly {pts,stroke,lw,fill,close}, circle {x,y,r,fill},
  // text {x,y (baseline),s (WinAnsi),size,bold,color,align,ls}, img {id,x,y,w,h,sx,sy,sw,sh} (the source rect is always the whole image)
  const build = (data, opts) => {
    const F = facts(data, opts), S = F.show, doc = { pages: [], images: {}, F, title: "", file: "" };
    const imgs = new Map();
    const img = (url) => { if (imgs.has(url)) return imgs.get(url); const im = imageOf(url); const v = im ? { id: `Im${imgs.size + 1}`, ...im } : null; imgs.set(url, v); if (v) doc.images[v.id] = v; return v; };
    let page = null, y = TOP, hdr = null;
    const add = (op) => { page.ops.push(op); return op; };
    const newPage = (h = hdr) => { page = { ops: [], hdr: h }; doc.pages.push(page); y = h ? TOP : 54; };
    // a section heading waits ("pend") until the first thing under it is placed, and goes on the same page as that thing:
    // a heading is never left alone at the foot of a page, whatever follows it
    let pend = null;
    const need = (h) => {
      const gapH = pend && y > TOP + 2 ? 26 : 0, headH = pend ? 40 : 0;
      if (y + gapH + headH + h > BOTTOM) newPage();
      if (pend) {
        if (y > TOP + 2) y += 26;
        add({ t: "rect", x: ML, y, w: 26, h: 2.6, fill: C.accent });
        T(ML, y + 24, pend, 18, { bold: true });
        y += 40; pend = null;
      }
    };
    const T = (x, yy, s, size, o = {}) => add({ t: "text", x, y: yy, s: typeof s === "string" && o.raw ? s : win(s), size, bold: !!o.bold, color: o.color || C.ink, align: o.align || "left", ls: o.ls || 0 });
    const caps = (s) => win(String(s == null ? "" : s).toUpperCase());
    // a heading kept with what follows it (after = the height of the first thing under it)
    const sect = (title) => { if (pend) need(0); pend = title; };
    const sub = (title, after = 30, right = "") => {
      y += y > TOP + 2 && !pend ? 14 : 0;
      need(20 + after);
      T(ML, y + 10, caps(title), 8.2, { bold: true, color: C.accent, ls: 0.9, raw: true });
      if (right) T(ML + CW, y + 10, right, 8.2, { color: C.soft, align: "right" });
      y += 19;
    };
    const muted = (s) => { need(16); T(ML, y + 10, s, 9.5, { color: C.soft }); y += 18; };
    const para = (s, o = {}) => {
      const size = o.size || 10, lh = size * 1.45, x = o.x || ML, w = o.w || CW, lines = wrap(s, size, o.bold, w);
      need(Math.min(2, lines.length) * lh);
      lines.forEach((ln, i) => { if (i && y + lh > BOTTOM) newPage(); T(x, y + size * 0.95, ln, size, { color: o.color || C.ink, bold: o.bold, raw: true }); y += lh; });
    };
    // a table: header row (again at the top of each page it runs onto), rows never split, light stripes
    const table = (cols, rows, o = {}) => { // eslint-disable-line prefer-const
      // a column with nothing in it but "–" (no care info linked, no sellers) is left out; its room goes to the others
      const keep = cols.map((c, i) => !c.drop || rows.some((r) => { const v = r[i]; const t = v && typeof v === "object" ? v.s : v; return t != null && t !== "" && t !== "–"; }));
      cols = cols.filter((_, i) => keep[i]); rows = rows.map((r) => r.filter((_, i) => keep[i]));
      const tw = CW, fixed = cols.reduce((a, c) => a + (c.w || 0), 0), flex = cols.filter((c) => !c.w).length;
      const ws = cols.map((c) => c.w || (tw - fixed) / Math.max(1, flex)), xs = ws.map((_, i) => ML + ws.slice(0, i).reduce((a, b) => a + b, 0));
      const size = 9.2, lh = 12.2, pad = 5;
      const cellLines = (cell, i) => { const c = typeof cell === "object" && cell ? cell : { s: cell }; const capL = (a) => (a.length > 18 ? a.slice(0, 17).concat([a[17] + "\u0085"]) : a); return { main: capL(wrap(c.s == null ? "" : c.s, size, !!(c.bold || cols[i].bold), ws[i] - 8)), sub: c.sub ? wrap(c.sub, 7.8, false, ws[i] - 8) : [], color: c.color }; };
      const prepared = rows.map((r) => r.map(cellLines));
      const rowH = (r) => Math.max(...r.map((c) => c.main.length * lh + c.sub.length * 10)) + pad * 2 - 2;
      const head = () => {
        cols.forEach((c, i) => T(c.align === "right" ? xs[i] + ws[i] - 4 : xs[i] + 4, y + 9, caps(c.label), 7.4, { bold: true, color: C.soft, ls: 0.5, align: c.align === "right" ? "right" : "left", raw: true }));
        add({ t: "line", x1: ML, y1: y + 14.5, x2: ML + tw, y2: y + 14.5, stroke: C.line, lw: 0.8 });
        y += 17;
      };
      // a table of up to 10 rows stays whole when it fits on a page; a longer one starts with at least 3 rows, and never
      // leaves fewer than 3 for the next page; there its title comes again, "(Continued)"
      const hs = prepared.map(rowH), all = hs.reduce((a, b) => a + b, 0);
      const first = prepared.length <= 10 && all + 17 <= BOTTOM - TOP - 40 ? all : hs.slice(0, 3).reduce((a, b) => a + b, 0);
      if (o.title) sub(o.title, 17 + first, o.right || "");
      else need(17 + first);
      head();
      prepared.forEach((r, ri) => {
        const h = hs[ri], left = hs.slice(ri).reduce((a, b) => a + b, 0);
        const breakNow = y + h > BOTTOM || (ri > 0 && prepared.length - ri <= 2 && y + left > BOTTOM && ri >= 3);
        if (breakNow) { newPage(); if (o.title) { T(ML, y + 10, caps(`${o.title} (Continued)`), 8.2, { bold: true, color: C.accent, ls: 0.9, raw: true }); y += 19; } head(); }
        if (ri % 2 === 1) add({ t: "rect", x: ML, y, w: tw, h, fill: C.tint2 });
        r.forEach((c, i) => {
          const right = cols[i].align === "right", tx = right ? xs[i] + ws[i] - 4 : xs[i] + 4;
          let yy = y + pad + size * 0.86;
          c.main.forEach((ln) => { T(tx, yy, ln, size, { bold: !!cols[i].bold, color: c.color || cols[i].color || C.ink, align: right ? "right" : "left", raw: true }); yy += lh; });
          c.sub.forEach((ln) => { T(tx, yy - 1.5, ln, 7.8, { color: C.soft, align: right ? "right" : "left", raw: true }); yy += 10; });
        });
        y += h;
      });
      add({ t: "line", x1: ML, y1: y, x2: ML + tw, y2: y, stroke: C.line, lw: 0.5 });
      y += 4;
    };
    // stat tiles, three to a row; a tile with nothing to count (0 born, no tests) is left out, and the rows share the
    // tiles out evenly (5 = 3 + 2, 4 = 2 + 2), each row filling the page width
    const tiles = (list0) => {
      const list = list0.filter((x) => x && !x.hide), gap = 12, h = 60;
      const rows = Math.ceil(list.length / 3), per = [];
      for (let r = 0, left = list.length; r < rows; r++) { const k = Math.ceil(left / (rows - r)); per.push(k); left -= k; }
      for (let r = 0, i = 0; r < rows; i += per[r], r++) {
        const w = (CW - (per[r] - 1) * gap) / per[r];
        need(h + gap);
        list.slice(i, i + per[r]).forEach((x, j) => {
          const tx = ML + j * (w + gap);
          add({ t: "rect", x: tx, y, w, h, fill: C.tint2, stroke: C.line, lw: 0.6, r: 7 });
          T(tx + 13, y + 27, fit(x.v, 21, true, w - 26), 21, { bold: true, raw: true });
          T(tx + 13, y + 41, caps(x.l), 7.4, { bold: true, color: C.accent, ls: 0.6, raw: true });
          if (x.sub) T(tx + 13, y + 51.5, fit(x.sub, 8, false, w - 26), 8, { color: C.soft, raw: true });
        });
        y += h + gap;
      }
    };
    // a photo drawn whole at its own shape inside a box (never cropped), with a thin frame
    const photo = (im, x, yy, bw, bh, o = {}) => {
      const k = Math.min(bw / im.w, bh / im.h, o.grow === false ? 1 : Infinity), w = im.w * k, h = im.h * k, px = x + (bw - w) / 2, py = o.top ? yy : yy + (bh - h) / 2;
      // (a photo narrower than its box sits on a soft mat the box's width, so its edges line up with what's under it)
      if (o.mat && bw - w > 2) add({ t: "rect", x, y: py, w: bw, h, fill: C.tint2, r: 4 });
      else add({ t: "rect", x: px + 1.5, y: py + 2, w, h, fill: C.cell });
      add({ t: "img", id: im.id, x: px, y: py, w, h, sx: 0, sy: 0, sw: im.w, sh: im.h });
      add({ t: "rect", x: px, y: py, w, h, stroke: C.line, lw: 0.6 });
      return { w, h, x: px, y: py };
    };
    const waves = (x, yy, w, h) => {
      add({ t: "rect", x, y: yy, w, h, fill: C.tint, r: 10 });
      for (let i = 0; i < 4; i++) {
        const pts = []; for (let k = 0; k <= 48; k++) { const px = x + 14 + ((w - 28) * k) / 48; pts.push([px, yy + h * (0.42 + i * 0.12) + Math.sin(k / 4 + i * 1.3) * (5 + i)]); }
        add({ t: "poly", pts, stroke: i % 2 ? C.band : "#BFE3DB", lw: 1.4 });
      }
    };
    const styleLine = (t) => [t.size, t.style, t.started ? `Started ${longDate(t.started)}` : ""].filter(Boolean).join("  ·  ");

    // -- the cover: kicker, name, size / style / started, the period, the photo whole, Kept By; the summary under it --
    const cover = (t) => {
      newPage(null);
      y = 66;
      T(ML, y, caps("Tank Journal"), 9, { bold: true, color: C.accent, ls: 2.2, raw: true });
      T(ML + CW, y, caps(F.R.short), 9, { bold: true, color: C.soft, ls: 1.2, align: "right", raw: true });
      y += 16;
      let size = 32, lines = wrap(t.name, size, true, CW);
      while (lines.length > 2 && size > 20) { size -= 2; lines = wrap(t.name, size, true, CW); }
      lines.slice(0, 2).forEach((ln, i) => { T(ML, y + size * 0.95, i === 1 && lines.length > 2 ? fit(lines.slice(1).join(" "), size, true, CW) : ln, size, { bold: true, raw: true }); y += size * 1.12; });
      y += 4;
      const sl = styleLine(t); if (sl) { wrap(sl, 11, false, CW).forEach((ln) => { T(ML, y + 11, ln, 11, { color: C.soft, raw: true }); y += 15; }); }
      T(ML, y + 12, F.R.label, 10, { color: C.ink }); y += 17;
      if (F.keptBy) { T(ML, y + 12, `Kept By ${F.keptBy}`, 10, { bold: true }); y += 17; }
      y += 12;
      const im = t.cover && img(t.cover.data);
      const room = BOTTOM - y - (S.summary ? 2 * 72 + 24 : 0) - 4;
      if (im) { const r = photo(im, ML, y, CW, Math.max(160, Math.min(room, 440)), { top: true, mat: true }); y = r.y + r.h + 24; }
      else { waves(ML, y, CW, 140); y += 164; }
      if (S.summary) summaryTiles(t);
      if (S.livestock) livingHere(t);
    };
    // the cover's last part, in whatever room the photo and tiles left: who lives here and what grows, as flowing lines
    // ("11 Ember Tetras · 8 Pygmy Corydoras"), cut with "+N More" when it doesn't fit; nothing when there's no room
    const livingHere = (t) => {
      const parts = [];
      if (t.stock.length) parts.push({ title: "Living Here", items: t.stock.map((x) => (x.count != null ? `${fmtN(x.count)} ${x.name}` : x.name)) });
      if (t.plants.length) parts.push({ title: "Growing Here", items: t.plants.map((x) => x.name) });
      const size = 10.5, lh = size * 1.5;
      for (const part of parts) {
        let room = BOTTOM - y - 8 - 22; // the label above
        const maxL = Math.floor(room / lh); if (maxL < 1) return;
        let items = part.items.slice(), lines = wrap(items.join("  ·  "), size, false, CW), cut = 0;
        while (lines.length > maxL && items.length > 1) { items.pop(); cut++; lines = wrap(`${items.join("  ·  ")}  ·  +${fmtN(cut)} More`, size, false, CW); }
        if (lines.length > maxL) return;
        y += 8; T(ML, y + 10, caps(part.title), 8.2, { bold: true, color: C.accent, ls: 0.9, raw: true }); y += 20;
        lines.forEach((ln) => { T(ML, y + size * 0.95, ln, size, { raw: true }); y += lh; });
        y += 6;
      }
    };
    const summaryTiles = (t) => {
      const list = [];
      list.push({ v: t.days != null ? fmtN(t.days) : "–", l: "Days Running", sub: t.started ? `Since ${shortDate(t.started)}` : "", hide: t.days == null });
      list.push({ v: fmtN(t.wcN), l: t.wcN === 1 ? "Water Change" : "Water Changes", sub: t.gallons ? `${fmtN(t.gallons)} Gallons In All` : "", hide: !t.wcN });
      list.push({ v: fmtN(t.topN), l: t.topN === 1 ? "Top Off" : "Top Offs", sub: t.topGal ? `${fmtN(t.topGal)} Gallons Added` : "", hide: !t.topN });
      list.push({ v: fmtN(t.testN), l: t.testN === 1 ? "Test Logged" : "Tests Logged", hide: !t.testN });
      list.push({ v: fmtN(t.kindsN), l: "Species Kept", hide: !t.kindsN });
      list.push({ v: fmtN(t.birthsN), l: "Born Here", hide: !t.birthsN });
      list.push({ v: money(t.spent), l: "Purchases", sub: t.salesSum ? `${money(t.salesSum)} In Sales` : "", hide: !t.spent && !t.salesSum });
      tiles(list);
    };

    // does a tank have anything for its sections (with the Include toggles)? an empty section is left out, so a tank
    // with nothing at all gets one quiet line instead of a blank page
    const feedsN = (t) => (t.feeds >= 3 ? t.feeds : 0); // (a feeding or two logged is filler, not a record: left out)
    const galleryN = (t) => t.gallery.filter((p) => !(S.cover && t.cover && p.data === t.cover.data)).length;
    const hasBody = (t) => (S.livestock && (t.arrivals.length || t.births.length || (t.breeding || []).length || t.stock.length || t.plants.length || t.sold.length || (S.losses && t.losses.length)))
      || (S.water && (t.water.length || t.wcDates.length)) || (S.maint && (t.maint.length || t.doses.length || feedsN(t)))
      || (S.money && F.scope === "tank" && (t.byCat.length || t.salesSum)) || (S.photos && galleryN(t)) || (S.notes && t.notes.length);
    const nothing = () => { y += 6; muted("Nothing Logged In This Period Yet"); };
    // -- one tank's sections --
    const tankBody = (t) => {
      if (!hasBody(t)) return nothing();
      const P = (x) => S[x];
      if (P("livestock")) {
        const any = t.arrivals.length || t.births.length || (t.breeding || []).length || t.stock.length || t.plants.length || t.sold.length || (P("losses") && t.losses.length);
        if (any) sect("Livestock", 60); // (nothing at all: the section is left out)
        if (t.stock.length) table([{ label: "Animal", bold: true }, { label: "Count", w: 52, align: "right" }, { label: "Care", w: 236, drop: true }],
          t.stock.map((x) => [{ s: x.name, sub: x.care && x.care.sci ? x.care.sci : "" }, x.count != null ? fmtN(x.count) : "–", careText(x.care, F.tu)]), { title: "Current Stock", right: `As Of ${shortDate(F.today)}` });
        if (t.plants.length) table([{ label: "Plant", bold: true }, { label: "Added", w: 110, align: "right", drop: true }],
          t.plants.map((x) => [x.name, x.added ? shortDate(x.added) : "–"]), { title: "Plants", right: plural(t.plants.length, "Plant") });
        if (t.arrivals.length) table([{ label: "Date", w: 78 }, { label: "Animal", bold: true }, { label: "Count", w: 48, align: "right" }, { label: "From", w: 132, drop: true }, { label: "Price", w: 62, align: "right", drop: true }],
          t.arrivals.map((a) => [shortDate(a.date), a.what, a.count != null ? fmtN(a.count) : "–", a.from || "–", a.price != null ? money(a.price) : "–"]), { title: "Arrivals", right: plural(t.arrivals.length, "Entry", "Entries") });
        if (t.births.length) table([{ label: "Date", w: 78 }, { label: "Animal", bold: true }, { label: "Born", w: 60, align: "right" }],
          t.births.map((a) => [shortDate(a.date), a.what, a.count != null ? fmtN(a.count) : "–"]), { title: "Births", right: `${fmtN(t.birthsN)} Born Here` });
        if ((t.breeding || []).length) table([{ label: "Date", w: 78 }, { label: "Animal", bold: true }, { label: "Seen", w: 90 }, { label: "Count", w: 60, align: "right" }],
          t.breeding.map((a) => [shortDate(a.date), a.what, a.kind, a.count != null ? fmtN(a.count) : "–"]), { title: "Breeding", right: plural(t.breeding.length, "Entry", "Entries") });
        if (t.sold.length) table([{ label: "Date", w: 78 }, { label: "Animal", bold: true }, { label: "Count", w: 48, align: "right" }, { label: "To", w: 132, drop: true }, { label: "Price", w: 62, align: "right", drop: true }],
          t.sold.map((a) => [shortDate(a.date), a.what, a.count != null ? fmtN(a.count) : "–", a.to || "–", a.price != null ? money(a.price) : "–"]), { title: "Sold And Moved On" });
        // losses, said quietly: a soft list, no colours, and they can be left out
        const why = t.losses.some((a) => a.cause); // (a Cause column only when one was said)
        if (P("losses") && t.losses.length) table([{ label: "Date", w: 78 }, { label: "Animal", bold: true }, ...(why ? [{ label: "Cause", w: 96 }] : []), { label: "Count", w: 60, align: "right" }],
          t.losses.map((a) => [shortDate(a.date), a.what, ...(why ? [a.cause || "–"] : []), a.count != null ? fmtN(a.count) : "1"]), { title: "In Memory" });
      }
      // photos next: they're the part people look at first
      if (P("photos") && galleryN(t)) gallery(t);
      if (P("water") && (t.water.length || t.wcDates.length)) { // (no tests and no water changes: the section is left out)
        // a value read the same at every test (ammonia 0 all year) is a line in the table, not a flat chart
        const steady = (p) => p.pts.length >= 2 && p.pts.every((q) => q.v === p.pts[0].v);
        const charts = t.water.filter((p) => p.pts.length >= 2 && !steady(p)), single = t.water.filter((p) => p.pts.length === 1 || steady(p));
        const gw = (CW - 18) / 2, gh = 124;
        sect("Water", t.water.length ? (charts.length ? gh + 30 : 60) : 20);
        if (!t.water.length) muted("No Water Tests Logged In This Period");
        if (charts.length) {
          need(20 + gh + 14);
          // the key, once: what the shading and the dotted lines are
          add({ t: "rect", x: ML, y: y + 2, w: 14, h: 7, fill: C.band }); T(ML + 19, y + 8.6, "Target", 8, { color: C.soft });
          const kx = ML + 19 + width("Target", 8) + 16;
          const wcKey = charts.some((p) => WC_ON.has(p.k)) && t.wcDates.length;
          if (wcKey) { add({ t: "line", x1: kx, y1: y + 1, x2: kx, y2: y + 10, stroke: "#9DBFD3", lw: 0.8, dash: [1.5, 2] }); T(kx + 6, y + 8.6, "Water Change", 8, { color: C.soft }); }
          const dx = wcKey ? kx + 6 + width("Water Change", 8) + 16 : kx;
          add({ t: "circle", x: dx + 3, y: y + 5.5, r: 2, fill: C.accent }); T(dx + 10, y + 8.6, "Test Reading", 8, { color: C.soft });
          y += 20;
        }
        for (let i = 0; i < charts.length; i += 2) {
          need(gh + 14);
          charts.slice(i, i + 2).forEach((p, j) => chart(add, T, p, WC_ON.has(p.k) ? t.wcDates.map((w) => w.date) : [], F.R, ML + j * (gw + 18), y, gw, gh));
          y += gh + 14;
        }
        if (single.length) {
          const many = single.some((p) => p.pts.length > 1);
          table([{ label: "Value", bold: true }, { label: "Reading", w: 100, align: "right" }, ...(many ? [{ label: "Tests", w: 50, align: "right" }] : []), { label: many ? "Last Test" : "Date", w: single.some((p) => p.pts[p.pts.length - 1].time) ? 140 : 96 }, { label: "Target", w: 104 }],
            single.map((p) => [p.name, { s: valTxt(p, p.pts[0].v), sub: p.pts.length > 1 ? "Same Every Test" : "" }, ...(many ? [fmtN(p.pts.length)] : []), shortDate(p.pts[p.pts.length - 1].date) + clock(p.pts[p.pts.length - 1].time), rangeTxt(p) || "–"]),
            { title: !many ? "Single Readings" : charts.length ? "Other Readings" : "Readings" });
        }
        heatmap(t);
      }
      if (P("maint") && (t.maint.length || t.doses.length || feedsN(t))) {
        const extra = t.doses.length || feedsN(t) ? [1] : [];
        const dz = [...t.doses.map((d) => [d.what, `${plural(d.n, "Dose")}`, shortDate(d.last)]), ...(feedsN(t) ? [["Feeding", plural(t.feeds, "Time"), shortDate(t.feedLast)]] : [])];
        const dcols = [{ label: "What", bold: true }, { label: "Logged", w: 90, align: "right" }, { label: "Last", w: 110, align: "right", drop: true }];
        if (t.maint.length || extra.length) sect(t.maint.length ? "Maintenance And Treatments" : "Doses And Feeding", t.maint.length ? 50 : 46); // (nothing: left out)
        if (t.maint.length) table([{ label: "Date", w: 78 }, { label: "Kind", w: 82 }, { label: "What", bold: true }, { label: "Detail", w: 150 }], t.maint.map((m) => [shortDate(m.date), m.kind, m.what, m.detail || "–"]));
        if (dz.length) table(dcols, dz, t.maint.length ? { title: "Doses And Feeding" } : {});
      }
      if (P("money") && F.scope === "tank" && (t.byCat.length || t.salesSum)) moneySect(t.byCat, t.spent, t.salesSum, null);
      if (P("notes") && t.notes.length) {
        sect("Notes", 40);
        t.notes.forEach((n) => { y += 2; need(30); T(ML, y + 9, caps(shortDate(n.date)), 7.6, { bold: true, color: C.accent, ls: 0.6, raw: true }); y += 14; para(n.text, { size: 10 }); y += 4; });
      }
    };
    const heatmap = (t) => {
      if (!t.wcDates.length && F.R.kind === "all") return;
      if (t.wcDates.length < 3) {
        const parts = t.wcDates.map((w) => `${shortDate(w.date)}${w.pct ? ` (${w.pct}%${t.volGal ? `, ${fmtN((t.volGal * Math.min(100, w.pct)) / 100)} Gallons` : ""})` : ""}`);
        sub("Water Changes", 16, plural(t.wcDates.length, "Water Change"));
        para(parts.length ? parts.join("  ·  ") : "No Water Changes Logged In This Period", { size: 9.5, color: parts.length ? C.ink : C.soft });
        return;
      }
      const pct = new Map(); t.wcDates.forEach((w) => pct.set(w.date, Math.max(pct.get(w.date) || 0, w.pct || 1)));
      // (rows start at the month of the first water change, or the period's start if later: no half page of empty months)
      const firstM = [...pct.keys()].sort()[0].slice(0, 8) + "01", from0 = firstM > F.R.from ? firstM : F.R.from;
      const y0 = +from0.slice(0, 4), y1 = +F.R.to.slice(0, 4);
      const lab = 32, cw = (CW - lab) / 31, cs = cw - 2.2;
      const shade = (p) => (p > 50 ? C.accent : p > 25 ? "#4FB3A6" : "#A6D9CF");
      for (let yr = y1; yr >= y0; yr--) {
        const months = []; for (let m = 0; m < 12; m++) { const first = `${yr}-${String(m + 1).padStart(2, "0")}-01`, lastD = ymd(dayN(m === 11 ? `${yr + 1}-01-01` : `${yr}-${String(m + 2).padStart(2, "0")}-01`) - 1); if (lastD >= from0 && first <= F.R.to) months.push(m); }
        const n = [...pct.keys()].filter((d) => d.startsWith(String(yr))).length;
        if (!months.length || (!n && y0 !== y1)) continue;
        sub(y0 === y1 ? "Water Change Calendar" : `Water Change Calendar · ${yr}`, 12 + months.length * cw + 22, plural(n, "Water Change"));
        for (let d = 1; d <= 31; d += d === 1 ? 4 : 5) T(ML + lab + (d - 1) * cw + cs / 2, y + 7, String(d), 7.2, { color: C.faint, align: "center" });
        y += 11;
        months.forEach((m) => {
          T(ML, y + cs * 0.74, MON[m], 7.6, { color: C.soft, bold: true });
          const len = dayN(m === 11 ? `${yr + 1}-01-01` : `${yr}-${String(m + 2).padStart(2, "0")}-01`) - dayN(`${yr}-${String(m + 1).padStart(2, "0")}-01`);
          for (let d = 1; d <= len; d++) {
            const ds = `${yr}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, inside = ds >= F.R.from && ds <= F.R.to, p = pct.get(ds);
            add({ t: "rect", x: ML + lab + (d - 1) * cw, y, w: cs, h: cs, r: 1.6, fill: p ? shade(p) : inside ? C.cell : C.white, stroke: inside || p ? null : C.cell, lw: 0.6 });
          }
          y += cw;
        });
        // legend
        y += 4;
        let lx = ML + lab;
        [["None", C.cell], ["Up To 25%", "#A6D9CF"], ["26–50%", "#4FB3A6"], ["Over 50%", C.accent]].forEach(([l, c]) => { add({ t: "rect", x: lx, y, w: 7.5, h: 7.5, r: 1.4, fill: c }); T(lx + 11, y + 6.6, l, 7.4, { color: C.soft }); lx += 22 + width(win(l), 7.4); });
        y += 16;
      }
    };
    const moneySect = (cats, spent, sales, byTank) => {
      sect("Money", cats.length || sales ? 70 : 20);
      if (!cats.length && !sales && !(byTank && byTank.some((x) => x.spent || x.sales))) { muted("No Money Logged In This Period"); return; }
      if (cats.length) {
        sub("Spent By Category", 18, `${money(spent)} Spent${sales ? ` · ${money(sales)} In Sales` : ""}`);
        const max = Math.max(...cats.map((c) => c.v), 1), lw = 128, aw = 74, bw = CW - lw - aw - 10;
        cats.forEach((c) => {
          need(19);
          T(ML, y + 10, fit(c.cat === "Inverts" ? "Invertebrates" : c.cat, 9.4, false, lw - 8), 9.4, { raw: true }); // stored "Inverts" reads in full
          add({ t: "rect", x: ML + lw, y: y + 2.5, w: bw, h: 9, r: 2, fill: C.cell });
          add({ t: "rect", x: ML + lw, y: y + 2.5, w: Math.max(2, (bw * c.v) / max), h: 9, r: 2, fill: C.accent });
          T(ML + CW, y + 10, money(c.v), 9.4, { bold: true, align: "right" });
          y += 18;
        });
      }
      if (sales && !cats.length) { y += 4; need(18); T(ML, y + 10, "Sales", 9.4, { color: C.soft }); T(ML + CW, y + 10, money(sales), 9.4, { bold: true, align: "right" }); y += 18; }
      if (byTank && byTank.filter((x) => x.spent || x.sales).length > 1) table([{ label: "Tank", bold: true }, { label: "Spent", w: 90, align: "right" }, { label: "Sales", w: 90, align: "right" }],
        byTank.filter((x) => x.spent || x.sales).map((x) => [x.name, money(x.spent), x.sales ? money(x.sales) : "–"]).concat([[{ s: "Total", bold: true }, { s: money(spent), bold: true }, { s: sales ? money(sales) : "–", bold: true }]]), { title: "By Tank" });
    };
    const gallery = (t) => {
      // (the photo already big on the cover or the chapter page isn't shown again here)
      const list = t.gallery.filter((p) => !(S.cover && t.cover && p.data === t.cover.data)).map((p) => ({ ...p, im: img(p.data) })).filter((p) => p.im);
      if (!list.length) return;
      // rows of two at one height, each as wide as its shape asks (so the row fills the page width); a last photo alone
      // is centred; nothing is cropped
      const gap = 12, maxH = 300;
      const rowOf = (pair) => { const ar = pair.map((p) => p.im.w / p.im.h), h = Math.min(pair.length === 1 ? 230 : maxH, (CW - gap * (pair.length - 1)) / ar.reduce((a, b) => a + b, 0)); return { h, ws: ar.map((a) => a * h) }; };
      // (three photos or fewer: the first one gets a row of its own, bigger, so a short gallery isn't a strip on an empty page)
      const groups = []; let k0 = 0;
      if (list.length <= 3) { groups.push([list[0]]); k0 = 1; }
      for (let i = k0; i < list.length; i += 2) groups.push(list.slice(i, i + 2));
      sect("Photos", rowOf(groups[0]).h + 22);
      for (const pair0 of groups) {
        const pair = pair0, R0 = rowOf(pair);
        // (a row that would go to a new page by itself is drawn smaller to stay on this one, down to 140 pt high:
        // a page holding only a photo or two is mostly blank; still whole, never cropped)
        const room = BOTTOM - y - 22 - (pend ? (y > TOP + 2 ? 26 : 0) + 40 : 0);
        if (R0.h > room && room >= 140) { const k = room / R0.h; R0.h = room; R0.ws = R0.ws.map((w) => w * k); }
        const total = R0.ws.reduce((a, b) => a + b, 0) + gap * (pair.length - 1);
        need(R0.h + 22);
        let x = ML + (CW - total) / 2;
        pair.forEach((p, j) => {
          const r = photo(p.im, x, y, R0.ws[j], R0.h, { top: true });
          const cap = [p.caption, p.at ? shortDate(localYmd(p.at)) : ""].filter(Boolean).join(" · ");
          if (cap) T(r.x, r.y + r.h + 12, fit(cap, 8, false, R0.ws[j]), 8, { color: C.soft, raw: true });
          x += R0.ws[j] + gap;
        });
        y += R0.h + 24;
      }
    };

    // -- the document: one tank, or a collection (a cover of every tank, then each tank, then money across them) --
    const one = F.scope === "tank" && F.tanks[0];
    doc.title = one ? `Tank Journal: ${one.name}` : "Tank Journal: All Tanks";
    if (one) {
      hdr = { left: `${one.name} · Tank Journal`, right: F.R.short };
      // (no cover: a title block and the summary, then the sections on the same page)
      if (S.cover) { cover(one); if (hasBody(one)) newPage(); } else { newPage(); titleBlock(one.name, styleLine(one)); if (S.summary) summaryTiles(one); }
      tankBody(one);
    } else {
      hdr = { left: "All Tanks · Tank Journal", right: F.R.short };
      if (S.cover) collectionCover(); else { newPage(); titleBlock("All Tanks", plural(F.tanks.length, "Tank")); }
      if (S.summary) {
        sect("Summary", 80);
        tiles([{ v: fmtN(F.tanks.length), l: F.tanks.length === 1 ? "Tank" : "Tanks", sub: F.all.oldest ? `Oldest Started ${shortDate(F.all.oldest)}` : "" },
          { v: fmtN(F.all.wcN), l: F.all.wcN === 1 ? "Water Change" : "Water Changes", sub: F.all.gallons ? `${fmtN(F.all.gallons)} Gallons In All` : "", hide: !F.all.wcN }, { v: fmtN(F.all.topN), l: F.all.topN === 1 ? "Top Off" : "Top Offs", sub: F.all.topGal ? `${fmtN(F.all.topGal)} Gallons Added` : "", hide: !F.all.topN }, { v: fmtN(F.all.testN), l: F.all.testN === 1 ? "Test Logged" : "Tests Logged", hide: !F.all.testN },
          { v: fmtN(F.all.kindsN), l: "Species Kept", hide: !F.all.kindsN }, { v: fmtN(F.all.birthsN), l: "Born Here", hide: !F.all.birthsN }, { v: money(F.all.spent), l: "Purchases", sub: F.all.salesSum ? `${money(F.all.salesSum)} In Sales` : "", hide: !F.all.spent && !F.all.salesSum }]);
      }
      F.tanks.forEach((t) => {
        hdr = { left: `${t.name} · Tank Journal`, right: F.R.short };
        newPage();
        chapter(t);
        tankBody(t, false);
      });
      if (S.money) { hdr = { left: "All Tanks · Tank Journal", right: F.R.short }; newPage(); moneySect(F.all.byCat, F.all.spent, F.all.salesSum, F.all.byTank); }
    }
    function titleBlock(name, line) {
      T(ML, y + 9, caps("Tank Journal"), 9, { bold: true, color: C.accent, ls: 2.2, raw: true }); y += 14;
      wrap(name, 24, true, CW).slice(0, 2).forEach((ln) => { T(ML, y + 23, ln, 24, { bold: true, raw: true }); y += 28; });
      if (line) { T(ML, y + 11, fit(line, 10.5, false, CW), 10.5, { color: C.soft, raw: true }); y += 15; }
      T(ML, y + 11, F.R.label, 10, {}); y += 18;
      if (F.keptBy) { T(ML, y + 11, `Kept By ${F.keptBy}`, 10, { bold: true }); y += 18; }
      y += 6;
    }
    // a tank's first page in a collection: name, its line, its photo smaller
    function chapter(t) {
      T(ML, y + 9, caps("Tank"), 8, { bold: true, color: C.accent, ls: 2, raw: true }); y += 13;
      wrap(t.name, 24, true, CW).slice(0, 2).forEach((ln) => { T(ML, y + 23, ln, 24, { bold: true, raw: true }); y += 28; });
      const sl = styleLine(t); if (sl) { T(ML, y + 11, fit(sl, 10.5, false, CW), 10.5, { color: C.soft, raw: true }); y += 18; }
      const im = t.cover && S.cover && img(t.cover.data);
      if (im) { const r = photo(im, ML, y + 6, CW, 260, { top: true, mat: true }); y = r.y + r.h + 20; }
      if (S.summary) summaryTiles(t);
    }
    function collectionCover() {
      newPage(null);
      y = 66;
      T(ML, y, caps("Tank Journal"), 9, { bold: true, color: C.accent, ls: 2.2, raw: true });
      T(ML + CW, y, caps(F.R.short), 9, { bold: true, color: C.soft, ls: 1.2, align: "right", raw: true });
      y += 16;
      { let sz = 32; const title = F.keptBy ? `${F.keptBy}'s Tanks` : "All Tanks"; while (sz > 20 && width(win(title), sz, true) > CW) sz -= 2; T(ML, y + 30, fit(title, sz, true, CW), sz, { bold: true, raw: true }); }
      y += 42;
      T(ML, y + 11, `${plural(F.tanks.length, "Tank")}  ·  ${F.R.label}`, 11, { color: C.soft }); y += 26;
      // every tank: its photo whole on a soft mat in a cell of one size, its name and line under it on one baseline
      const n = F.tanks.length, cols = n <= 2 ? Math.max(1, n) : n <= 6 ? 3 : 4, gap = 14, cw = (CW - gap * (cols - 1)) / cols;
      const ph = cols === 1 ? 300 : cols === 2 ? 170 : cols === 3 ? 104 : 80, cellH = ph + 40;
      const room = BOTTOM - y - (S.summary ? 200 : 0), fitRows = Math.max(1, Math.floor((room + 10) / (cellH + 10)));
      const shown = n > fitRows * cols ? fitRows * cols - 1 : n; // (no room for all: the last cell says how many more)
      F.tanks.slice(0, shown).forEach((t, i) => {
        const cx = ML + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (cellH + 10);
        const im = t.cover && img(t.cover.data);
        add({ t: "rect", x: cx, y: cy, w: cw, h: ph, fill: C.tint2, r: 4 });
        if (im) photo(im, cx + 4, cy + 4, cw - 8, ph - 8); else waves(cx, cy, cw, ph);
        T(cx, cy + ph + 15, fit(t.name, 10.5, true, cw), 10.5, { bold: true, raw: true });
        T(cx, cy + ph + 27, fit([t.size, t.style].filter(Boolean).join(" · "), 8.4, false, cw), 8.4, { color: C.soft, raw: true });
      });
      if (shown < n) {
        const i = shown, cx = ML + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (cellH + 10);
        add({ t: "rect", x: cx, y: cy, w: cw, h: ph, fill: C.tint, r: 4 });
        T(cx + cw / 2, cy + ph / 2 + 6, `+${fmtN(n - shown)} More ${n - shown === 1 ? "Tank" : "Tanks"}`, 13, { bold: true, color: C.accent, align: "center" });
      }
      y += Math.ceil(Math.min(n, shown + (shown < n ? 1 : 0)) / cols) * (cellH + 10);
    }

    pend = null; // (a section with nothing under it at the very end: no heading)
    // header and footer on every page, now that the count is known: "Made With Siphon" and "Page N Of M"
    const N = doc.pages.length;
    doc.pages.forEach((p, i) => {
      page = p;
      if (p.hdr) {
        T(ML, 42, fit(p.hdr.left, 8, true, CW * 0.62), 8, { bold: true, color: C.soft, raw: true });
        T(ML + CW, 42, p.hdr.right, 8, { color: C.soft, align: "right" });
        add({ t: "line", x1: ML, y1: 49, x2: ML + CW, y2: 49, stroke: C.line, lw: 0.6 });
      }
      add({ t: "line", x1: ML, y1: 748, x2: ML + CW, y2: 748, stroke: C.line, lw: 0.6 });
      T(ML, 762, "Made With", 7.6, { color: C.faint });
      T(ML + width("Made With ", 7.6), 762, "Siphon", 7.6, { bold: true, color: C.accent });
      T(ML + CW, 762, `Page ${i + 1} Of ${N}`, 7.6, { color: C.faint, align: "right" });
    });
    const slug = (s) => win(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "tank";
    doc.file = `siphon-journal-${one ? slug(one.name) : "all-tanks"}-${slug(F.R.short)}.pdf`;
    return doc;
  };

  const careText = (c, tu) => {
    if (!c) return "–";
    const r = (a) => (Array.isArray(a) && a.length === 2 && a.every((x) => num(x) != null) ? a : null);
    const t = r(c.t), ph = r(c.ph);
    const tt = t ? (tu === "C" ? `${f2c(t[0])}–${f2c(t[1])}°C` : `${t[0]}–${t[1]}°F`) : "";
    return [tt, ph ? `pH ${ph[0]}–${ph[1]}` : "", num(c.sz) ? `${c.sz} in Adult` : "", c.temp ? str(c.temp).replace(/^./, (x) => x.toUpperCase()) : "", num(c.school) > 1 ? `Groups Of ${c.school}+` : "", c.diet ? str(c.diet) : ""].filter(Boolean).join(" · ") || "–";
  };
  const valTxt = (p, v) => `${fmtV(v)}${p.unit ? (/^°/.test(p.unit) ? p.unit : ` ${p.unit}`) : ""}`;
  const rangeTxt = (p) => { const u = (v) => valTxt(p, v); return p.lo == null && p.hi == null ? "" : p.lo == null ? `Up To ${u(p.hi)}` : p.hi == null ? `${u(p.lo)} Or More` : p.lo === p.hi ? u(p.lo) : `${fmtV(p.lo)}–${u(p.hi)}`; };
  // nice axis steps
  const niceStep = (span, n) => { const raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
  // One value over the period, as the card's own water graph draws it (testChartHtml): the target band shaded, water
  // changes as dashed lines, the readings as a line with dots. Month ticks along the bottom. Facts only: no verdicts.
  // water changes are drawn only where they move the line (nitrate, phosphate, TDS); elsewhere they were clutter
  const WC_ON = new Set(["no3", "po4", "tds"]);
  // a water test's time of day (test2003), after its date: " · 7:30 AM" (none on older entries)
  const clock = (hm) => { if (!hm) return ""; const [h, m] = hm.split(":").map(Number); return ` · ${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  const chart = (add, T, p, wcDates, R, x, y, w, h) => {
    const pts = p.pts, title = 18, foot = 14, gx = x + 30, gy = y + title, gw = w - 34, gh = h - title - foot;
    const vals = pts.map((q) => q.v), lo = Math.min(...vals), hi = Math.max(...vals);
    T(x, y + 10, p.name + (p.unit ? ` (${p.unit})` : ""), 10, { bold: true });
    T(x + w, y + 10, [plural(pts.length, "Test"), lo === hi ? valTxt(p, lo) : `${fmtV(lo)}–${valTxt(p, hi)}`, rangeTxt(p) ? `Target ${rangeTxt(p)}` : ""].filter(Boolean).join(" · "), 7.4, { color: C.soft, align: "right" });
    // (from the month of the first reading, so a tank tested only lately isn't squeezed into a corner)
    const first = pts[0].date.slice(0, 8) + "01", from = first > R.from ? first : R.from;
    R = { ...R, from };
    const t0 = dayN(R.from), t1 = Math.max(dayN(R.to), t0 + 1), span = t1 - t0;
    const ys = vals.concat([p.lo, p.hi].filter((v) => v != null));
    let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = (y1 - y0) * 0.12 || Math.max(Math.abs(y1) * 0.1, 0.5); y0 -= pad; y1 += pad;
    const px = (d) => gx + ((dayN(d) - t0) / span) * gw, py = (v) => gy + gh - ((v - y0) / (y1 - y0)) * gh;
    add({ t: "rect", x: gx, y: gy, w: gw, h: gh, fill: C.white, stroke: C.line, lw: 0.6 });
    if (p.lo != null || p.hi != null) {
      const top = py(p.hi != null ? p.hi : y1), bot = py(p.lo != null ? p.lo : y0);
      if (bot - top < 1.5) add({ t: "line", x1: gx, y1: top, x2: gx + gw, y2: top, stroke: "#9FD6CB", lw: 1.6 });
      else add({ t: "rect", x: gx, y: Math.max(gy, top), w: gw, h: Math.min(gy + gh, bot) - Math.max(gy, top), fill: C.band });
    }
    // horizontal grid with values
    const step = niceStep(y1 - y0, 3);
    for (let v = Math.ceil(y0 / step) * step; v <= y1 + 1e-9; v += step) {
      const yy = py(v); if (yy < gy + 3 || yy > gy + gh - 3) continue;
      add({ t: "line", x1: gx, y1: yy, x2: gx + gw, y2: yy, stroke: "#E7EEED", lw: 0.5 });
      T(gx - 4, yy + 2.4, fmtV(Math.round(v * 1000) / 1000), 6.6, { color: C.faint, align: "right" });
    }
    // month ticks (every month on a year or less, else every quarter / year)
    const months = []; let m = new Date(R.from + "T00:00:00Z"); m.setUTCDate(1);
    while (m.toISOString().slice(0, 10) <= R.to) { months.push(m.toISOString().slice(0, 10)); m.setUTCMonth(m.getUTCMonth() + 1); }
    const every = months.length <= 13 ? 1 : months.length <= 39 ? 3 : 12;
    months.forEach((ds, i) => {
      const mm = +ds.slice(5, 7) - 1;
      if (every === 12 ? mm !== 0 : mm % every !== 0 && !(i === 0 && every === 1)) return;
      const xx = px(ds < R.from ? R.from : ds);
      if (xx > gx + 0.5) add({ t: "line", x1: xx, y1: gy + gh, x2: xx, y2: gy + gh + 3, stroke: C.line, lw: 0.6 });
      const lab = every === 12 || (mm === 0 && months.length > 13) ? ds.slice(0, 4) : MON[mm];
      const cx = Math.min(gx + gw - 6, Math.max(gx + 6, xx + (every === 1 ? (gw / months.length) / 2 : 0)));
      T(cx, gy + gh + 11, lab, 6.6, { color: C.faint, align: "center" });
    });
    wcDates.filter((d) => d >= R.from && d <= R.to).forEach((d) => add({ t: "line", x1: px(d), y1: gy + 1, x2: px(d), y2: gy + gh - 1, stroke: "#C9DCE8", lw: 0.5, dash: [1.5, 2.5] }));
    add({ t: "poly", pts: pts.map((q) => [px(q.date), py(q.v)]), stroke: C.accent, lw: 1.4 });
    pts.forEach((q) => add({ t: "circle", x: px(q.date), y: py(q.v), r: 1.9, fill: C.accent }));
  };

  // ---- PDF: the display list written as PDF 1.4 (core fonts, JPEG photos, one content stream per page) ----
  const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || "") || [0, "000000"]; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => +(v / 255).toFixed(3)).join(" "); };
  const f = (n) => +(+n).toFixed(2);
  const pstr = (s) => "(" + s.replace(/[\\()]/g, "\\$&").replace(/[^\x20-\x7E]/g, (c) => "\\" + c.charCodeAt(0).toString(8).padStart(3, "0")) + ")";
  const rrect = (x, y, w, h, r) => {
    if (!r) return `${f(x)} ${f(y)} ${f(w)} ${f(h)} re`;
    r = Math.min(r, w / 2, h / 2); const k = r * 0.5523, X = x + w, Y = y + h;
    return `${f(x + r)} ${f(y)} m ${f(X - r)} ${f(y)} l ${f(X - r + k)} ${f(y)} ${f(X)} ${f(y + r - k)} ${f(X)} ${f(y + r)} c ${f(X)} ${f(Y - r)} l ${f(X)} ${f(Y - r + k)} ${f(X - r + k)} ${f(Y)} ${f(X - r)} ${f(Y)} c ${f(x + r)} ${f(Y)} l ${f(x + r - k)} ${f(Y)} ${f(x)} ${f(Y - r + k)} ${f(x)} ${f(Y - r)} c ${f(x)} ${f(y + r)} l ${f(x)} ${f(y + r - k)} ${f(x + r - k)} ${f(y)} ${f(x + r)} ${f(y)} c h`;
  };
  const content = (pg) => {
    const H = PAGE.h, out = [];
    for (const o of pg.ops) {
      if (o.t === "rect") {
        const path = rrect(o.x, H - o.y - o.h, o.w, o.h, o.r);
        const paint = o.fill && o.stroke ? "B" : o.fill ? "f" : "S";
        out.push(`${o.fill ? hex(o.fill) + " rg " : ""}${o.stroke ? hex(o.stroke) + " RG " + f(o.lw || 1) + " w " : ""}${path} ${paint}`);
      } else if (o.t === "line") out.push(`${hex(o.stroke)} RG ${f(o.lw || 1)} w ${o.dash ? `[${o.dash.join(" ")}] 0 d ` : ""}${f(o.x1)} ${f(H - o.y1)} m ${f(o.x2)} ${f(H - o.y2)} l S${o.dash ? " [] 0 d" : ""}`);
      else if (o.t === "poly") { if (o.pts.length) out.push(`${hex(o.stroke)} RG ${f(o.lw || 1)} w 1 j 1 J ${o.pts.map((q, i) => `${f(q[0])} ${f(H - q[1])} ${i ? "l" : "m"}`).join(" ")} S 0 j 0 J`); }
      else if (o.t === "circle") { const k = o.r * 0.5523, x = o.x, y = H - o.y, r = o.r; out.push(`${hex(o.fill)} rg ${f(x + r)} ${f(y)} m ${f(x + r)} ${f(y + k)} ${f(x + k)} ${f(y + r)} ${f(x)} ${f(y + r)} c ${f(x - k)} ${f(y + r)} ${f(x - r)} ${f(y + k)} ${f(x - r)} ${f(y)} c ${f(x - r)} ${f(y - k)} ${f(x - k)} ${f(y - r)} ${f(x)} ${f(y - r)} c ${f(x + k)} ${f(y - r)} ${f(x + r)} ${f(y - k)} ${f(x + r)} ${f(y)} c f`); }
      else if (o.t === "text") {
        const w = widthLs(o.s, o.size, o.bold, o.ls), x = o.align === "right" ? o.x - w : o.align === "center" ? o.x - w / 2 : o.x;
        out.push(`BT /${o.bold ? "F2" : "F1"} ${f(o.size)} Tf ${f(o.ls || 0)} Tc ${hex(o.color)} rg 1 0 0 1 ${f(x)} ${f(H - o.y)} Tm ${pstr(o.s)} Tj ET`);
      } else if (o.t === "img") out.push(`q ${f(o.w)} 0 0 ${f(o.h)} ${f(o.x)} ${f(H - o.y - o.h)} cm /${o.id} Do Q`);
    }
    return out.join("\n");
  };
  // the whole file as a binary string (one char per byte)
  const pdf = (doc) => {
    const objs = [];
    const obj = (body) => { objs.push(body); return objs.length; };
    const catalog = obj(null), pages = obj(null);
    const f1 = obj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2 = obj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const imRef = {};
    Object.values(doc.images).forEach((im) => {
      const cs = im.comps === 1 ? "/DeviceGray" : im.comps === 4 ? "/DeviceCMYK" : "/DeviceRGB";
      imRef[im.id] = obj(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace ${cs} /BitsPerComponent 8 /Filter /DCTDecode${im.comps === 4 && im.adobe ? " /Decode [1 0 1 0 1 0 1 0]" : ""} /Length ${im.bin.length} >>\nstream\n${im.bin}\nendstream`);
    });
    const kids = doc.pages.map((pg) => {
      const s = content(pg), used = [...new Set(pg.ops.filter((o) => o.t === "img").map((o) => o.id))];
      const c = obj(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
      return obj(`<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${used.length ? ` /XObject << ${used.map((id) => `/${id} ${imRef[id]} 0 R`).join(" ")} >>` : ""} >> /Contents ${c} 0 R >>`);
    });
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pages} 0 R /ViewerPreferences << /DisplayDocTitle true >> >>`;
    objs[pages - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
    const d = new Date(), z = (n) => String(n).padStart(2, "0");
    const u16 = (t) => "<FEFF" + [...String(t)].map((ch) => { const c = ch.codePointAt(0); const h = (n) => n.toString(16).toUpperCase().padStart(4, "0"); if (c < 0x10000) return h(c); const v = c - 0x10000; return h(0xD800 + (v >> 10)) + h(0xDC00 + (v & 0x3FF)); }).join("") + ">";
    const info = obj(`<< /Title ${u16(doc.title || "Tank Journal")} /Creator ${pstr(win(doc.creator || "Siphon"))} /Producer ${pstr(win(doc.producer || "Siphon Tank Journal"))} /CreationDate (D:${d.getUTCFullYear()}${z(d.getUTCMonth() + 1)}${z(d.getUTCDate())}${z(d.getUTCHours())}${z(d.getUTCMinutes())}${z(d.getUTCSeconds())}Z) >>`);
    let out = "%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n";
    const offs = [];
    objs.forEach((body, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return out;
  };

  // ---- SVG: one page, for the popup's preview and tests (the same fonts' metric twins: Helvetica, Arial, Liberation Sans) ----
  const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const svg = (doc, i = 0, o = {}) => {
    const pg = doc.pages[i]; if (!pg) return "";
    const body = pg.ops.map((op) => {
      if (op.t === "rect") return `<rect x="${f(op.x)}" y="${f(op.y)}" width="${f(op.w)}" height="${f(op.h)}"${op.r ? ` rx="${f(op.r)}"` : ""} fill="${op.fill || "none"}"${op.stroke ? ` stroke="${op.stroke}" stroke-width="${f(op.lw || 1)}"` : ""}/>`;
      if (op.t === "line") return `<line x1="${f(op.x1)}" y1="${f(op.y1)}" x2="${f(op.x2)}" y2="${f(op.y2)}" stroke="${op.stroke}" stroke-width="${f(op.lw || 1)}"${op.dash ? ` stroke-dasharray="${op.dash.join(" ")}"` : ""}/>`;
      if (op.t === "poly") return `<polyline points="${op.pts.map((q) => `${f(q[0])},${f(q[1])}`).join(" ")}" fill="none" stroke="${op.stroke}" stroke-width="${f(op.lw || 1)}" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (op.t === "circle") return `<circle cx="${f(op.x)}" cy="${f(op.y)}" r="${f(op.r)}" fill="${op.fill}"/>`;
      if (op.t === "text") return `<text x="${f(op.x)}" y="${f(op.y)}" font-size="${f(op.size)}"${op.bold ? ` font-weight="700"` : ""} fill="${op.color}"${op.align === "right" ? ` text-anchor="end"` : op.align === "center" ? ` text-anchor="middle"` : ""}${op.ls ? ` letter-spacing="${f(op.ls)}"` : ""}>${xml(unwin(op.s))}</text>`;
      if (op.t === "img") { const im = doc.images[op.id]; return im ? `<image x="${f(op.x)}" y="${f(op.y)}" width="${f(op.w)}" height="${f(op.h)}" preserveAspectRatio="none" href="${xml(im.url)}"/>` : ""; }
      return "";
    }).join("");
    const wpx = o.width || PAGE.w;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE.w} ${PAGE.h}" width="${wpx}" height="${Math.round((wpx * PAGE.h) / PAGE.w)}" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif"${o.label ? ` role="img" aria-label="${xml(o.label)}"` : ""}><rect width="${PAGE.w}" height="${PAGE.h}" fill="#FFFFFF"/>${body}</svg>`;
  };
  // everything at once: {doc, pdf (binary string), base64, name, pages}
  const make = (data, opts) => { const doc = build(data, opts), bin = pdf(doc); return { doc, bin, base64: binb64(bin), name: doc.file, pages: doc.pages.length, title: doc.title }; };

  // a name that prints as nothing (only emoji, or only marks) gets the alternative, so a label or a sheet never has a blank name (E10 #10)
  const printable = (s, alt) => (win(s).trim() ? String(s) : alt);
  ARC.journal = { b64: binb64, PAGE, PERIODS, SECTIONS, DEFAULT_SHOW, COLORS: C, range, facts, build, pdf, svg, make, win, unwin, printable, width, wrap, jpegInfo, imageOf, careText };
})();
