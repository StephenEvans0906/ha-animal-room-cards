// Siphon: Import From Spreadsheet Or App. Pure logic (no page, no storage), so node tests can run it:
//   readFile    a CSV / TSV / semicolon file (BOM, quotes, Excel CSV, Windows-1252) or an .xlsx workbook → sheets of rows
//   analyze     finds the heading row and guesses what each column is (synonym table), the layout (one row per test,
//               "long": date · tank · parameter · value, or one sheet per tank) and asks only what can't be read
//   plan        reads every row into entries (units and dates converted, duplicates of an earlier import found), in chunks
//   build       turns a plan into one batch of list changes through FishLogic (the same rules the tank buttons use)
//   undoOps     takes a batch back out again (deletion markers left, as every delete does)
//   template    the CSV "Download A Template" gives
// Stored data follows AGENTS.md: US units (°F, dKH / dGH, SG), entries carry source "import" and an importKey (a hash of the
// row's content and its tank) so the same file imported again skips what is already in.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SiphonImport = api;
})(typeof self !== "undefined" ? self : this, function () {
  const str = (x) => (x == null ? "" : String(x));
  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const parseJ = (s) => { try { const v = JSON.parse(s); return isObj(v) ? v : null; } catch (e) { return null; } };
  const pad = (n) => String(n).padStart(2, "0");
  const fmtN = (n) => Number(n).toLocaleString("en-US");
  const plural = (n, one, many) => `${fmtN(n)} ${n === 1 ? one : many || one + "s"}`;
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // ---------- the values the card knows (cards/animal-room-cards.js WP), in their stored units ----------
  const WP = {
    temp: { n: "Temp", u: "°F" }, ph: { n: "pH", u: "" }, nh3: { n: "Ammonia", u: "ppm" }, no2: { n: "Nitrite", u: "ppm" },
    no3: { n: "Nitrate", u: "ppm" }, gh: { n: "GH", u: "dGH" }, kh: { n: "KH", u: "dKH" }, tds: { n: "TDS", u: "ppm" },
    po4: { n: "Phosphate", u: "ppm" }, sg: { n: "Salinity", u: "SG" }, alk: { n: "Alkalinity", u: "dKH" },
    ca: { n: "Calcium", u: "ppm" }, mg: { n: "Magnesium", u: "ppm" },
  };
  const WP_DEFAULT = ["temp", "ph", "nh3", "no2", "no3", "gh", "kh"];
  // what a test kit can give (the card's WP_RANGE, plus the reef values); outside it a value is left out and said
  const RANGE = { ph: [0, 14], temp: [32, 120], gh: [0, 50], kh: [0, 50], alk: [0, 50], nh3: [0, 20], no2: [0, 20], no3: [0, 500], po4: [0, 500], tds: [0, 5000], sg: [0.99, 1.05], ca: [0, 2000], mg: [0, 3000] };
  const PPM_PER_DEG = 17.86; // ppm (mg/L CaCO3) in one degree of KH / GH
  const MEQ_TO_DKH = 2.8;
  const round = (x, d) => { const f = Math.pow(10, d); return Math.round(x * f) / f; };
  // a custom water value's key, exactly as the card makes it (customKey)
  const customKey = (name) => {
    const slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    if (slug) return `c_${slug}`;
    let h = 2166136261; for (const ch of String(name)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
    return `c_x${h.toString(36)}`;
  };
  const EXP_CATS = ["Shrimp", "Fish", "Snails", "Inverts", "Plants", "Equipment", "Food", "Supplies", "Meds / Water", "Other"];
  const titleName = (x) => str(x).trim().replace(/\s+/g, " ").replace(/(^|[\s(])(['"\u2018\u201C]?)(\p{Ll})/gu, (m, a, q, c) => a + q + c.toUpperCase());

  // ---------- what each column can be (the mapping screen's choices, in this order) ----------
  const TARGETS = [
    ["skip", "Skip"], ["note", "Keep As Note"], ["date", "Date"], ["time", "Time"], ["tank", "Tank"], ["size", "Tank Size"],
    ...Object.keys(WP).map((k) => [`wp:${k}`, WP[k].n]),
    ["custom", "Other Number (Named After Heading)"],
    ["wc", "Water Change (%)"], ["wcgal", "Water Change (Gallons)"], ["topoff", "Top Off (Gallons)"], ["topoffin", "Top Off (Inches)"], ["fed", "Fed / Feeding"],
    ["live", "Livestock Name"], ["count", "Livestock / Item Count"],
    ["item", "Purchase: Item"], ["price", "Purchase: Price"], ["cat", "Purchase: Category"], ["seller", "Purchase: From"],
    ["param", "Parameter Name (One Per Row)"], ["value", "Value (One Per Row)"], ["unit", "Unit (One Per Row)"],
  ];
  const TARGET_LABEL = Object.fromEntries(TARGETS);

  // heading synonyms → target. Headings are compared lowercased, with units in brackets and punctuation taken off
  const SYN = [
    ["date", ["date", "day", "test date", "date tested", "tested", "tested on", "when", "datetime", "date time", "timestamp", "logged", "measured", "date measured", "reading date", "sample date", "created", "created at", "recorded", "recorded at"]],
    ["time", ["time", "time of day", "hour", "test time"]],
    ["tank", ["tank", "aquarium", "tank name", "aquarium name", "system", "display", "tank aquarium", "tank id", "tub", "tub name", "tub id", "bin", "bin name"]],
    ["wp:temp", ["temp", "tmp", "temperature", "water temp", "water temperature", "f", "c", "deg f", "deg c", "degrees", "tmp"]],
    ["wp:ph", ["ph", "p h", "ph level", "ph value"]],
    ["wp:nh3", ["ammonia", "nh3", "nh4", "nh3 nh4", "nh4 nh3", "nh4+", "total ammonia", "ammonium", "free ammonia", "ammonia nh3"]],
    ["wp:no2", ["nitrite", "nitrites", "no2", "no2-", "nitrite no2"]],
    ["wp:no3", ["nitrate", "nitrates", "no3", "no3-", "nitrate no3", "no3x4"]],
    ["wp:po4", ["phosphate", "phosphates", "po4", "po4 3-", "phosphate po4", "po4x4"]],
    ["wp:kh", ["kh", "dkh", "carbonate hardness", "kh dkh", "carbonate"]],
    ["wp:alk", ["alkalinity", "alk", "alkalinity dkh", "alk dkh", "total alkalinity", "alkx4", "alk x4"]],
    ["wp:gh", ["gh", "dgh", "general hardness", "hardness", "total hardness", "gh dgh"]],
    ["wp:tds", ["tds", "total dissolved solids", "tds ppm"]],
    ["wp:sg", ["salinity", "sg", "specific gravity", "salt", "ppt", "spg"]],
    ["wp:ca", ["calcium", "ca", "ca2+", "cax4"]],
    ["wp:mg", ["magnesium", "mg", "mg2+", "mgx4"]],
    ["wc", ["water change", "wc", "changed", "percent changed", "wc %", "water change %", "water changed", "pwc", "wc percent", "water change percent", "water change pct", "pct changed", "% changed", "% water change", "change"]],
    // a top off is its own kind (never a water change): its gallons, or a tick (test1405)
    ["topoff", ["top off", "topoff", "top offs", "topoffs", "top-off", "top-offs", "topped off", "top up", "top-up", "topup", "top off gal", "top off gallons", "gallons topped off", "top off amount", "ato refill"]],
    // Top Off by the inch (test3113): kept as typed beside the gallons, nothing worked out here
    ["topoffin", ["inches", "top off inches", "top off in", "top off inch", "inches topped off", "inches added", "top off (in)"]],
    ["wcgal", ["gallons changed", "gal changed", "water change gal", "wc gal", "water change gallons", "gallons", "gal"]],
    ["fed", ["fed", "feeding", "food", "fed today", "fed?", "feed", "fed food"]],
    ["note", ["notes", "note", "comments", "comment", "remarks", "observations", "journal", "details", "memo", "log", "what i did", "maintenance", "action", "actions", "description"]],
    // the tank's size (D9 finding 30): it fills a new tank's size, or one with none, as typed ("75g", "40g Breeder")
    ["size", ["tank size", "size", "volume", "tank volume", "capacity", "gallons total", "tank gallons", "aquarium size"]],
    ["live", ["livestock", "species", "fish", "animal", "animals", "inhabitant", "inhabitants", "stock", "common name", "fish name", "species name", "critter", "strain", "shrimp", "morph"]],
    ["count", ["count", "qty", "quantity", "how many", "number", "no", "#", "amount of", "pcs", "units bought"]],
    ["item", ["item", "product", "purchase", "purchased", "bought", "what", "what i bought", "item bought", "what bought", "purchased item", "item name", "product name", "thing"]],
    ["price", ["price", "cost", "paid", "total", "$", "spent", "amount", "amount paid", "price paid", "total cost", "usd", "dollars"]],
    ["cat", ["category", "cat", "kind", "expense type", "purchase type"]],
    ["seller", ["store", "shop", "seller", "vendor", "from", "where bought", "where", "bought at", "retailer", "bought from", "source", "supplier", "lfs"]],
    ["param", ["parameter", "param", "test", "measurement", "metric", "reading type", "analyte", "element", "test type", "parameter name", "type", "probe", "probe name", "sensor", "sensor name", "input", "input name", "element name"]],
    ["value", ["value", "result", "reading", "level", "measured value", "test result", "results", "concentration", "conc", "your value", "your result", "result value", "sample value"]],
    ["unit", ["unit", "units", "uom", "unit of measure"]],
  ];
  // custom water values with a known name (other numbers keep their heading as their name)
  const CUSTOM_NAMES = [
    [["iron", "fe"], "Iron"], [["potassium", "k"], "Potassium"], [["co2", "carbon dioxide"], "CO2"], [["copper", "cu"], "Copper"],
    [["iodine", "iodide", "i"], "Iodine"], [["strontium", "sr"], "Strontium"], [["silicate", "silica", "sio2", "si"], "Silicate"],
    [["oxygen", "o2", "dissolved oxygen", "do"], "Oxygen"], [["conductivity", "ec", "us cm", "µs cm", "μs cm", "us", "µs"], "Conductivity"],
    [["orp", "redox", "redox potential"], "ORP"], [["phosphorus"], "Phosphorus"], [["cond"], "Conductivity"], [["boron", "b"], "Boron"], [["chlorine", "cl"], "Chlorine"], [["chloramine"], "Chloramine"],
  ];
  const synMap = new Map();
  for (const [t, words] of SYN) for (const w of words) if (!synMap.has(w)) synMap.set(w, t);
  const customMap = new Map();
  for (const [words, name] of CUSTOM_NAMES) for (const w of words) customMap.set(w, name);
  // ICP lab results (ATI, Triton, Oceamo and the like): each element by symbol or name, and the unit its values are kept in
  // (the majors in mg/L, the traces in µg/L, as the labs report them). Calcium and Magnesium are the card's own values.
  const ELEMS = [["na", "Sodium", "mg/L"], ["mg", "Magnesium", "mg/L", "mg"], ["ca", "Calcium", "mg/L", "ca"], ["k", "Potassium", "mg/L"], ["sr", "Strontium", "mg/L"], ["b", "Boron", "mg/L"], ["br", "Bromine", "mg/L", null, ["bromide"]],
    ["s", "Sulfur", "mg/L", null, ["sulphur", "sulfate", "sulphate"]], ["cl", "Chloride", "mg/L"], ["f", "Fluoride", "mg/L", null, ["fluorine"]], ["li", "Lithium", "µg/L"], ["si", "Silicon", "µg/L"], ["i", "Iodine", "µg/L", null, ["iodide"]],
    ["ba", "Barium", "µg/L"], ["mo", "Molybdenum", "µg/L"], ["ni", "Nickel", "µg/L"], ["mn", "Manganese", "µg/L"], ["as", "Arsenic", "µg/L"], ["be", "Beryllium", "µg/L"], ["cr", "Chromium", "µg/L"], ["co", "Cobalt", "µg/L"],
    ["fe", "Iron", "µg/L"], ["cu", "Copper", "µg/L"], ["se", "Selenium", "µg/L"], ["ag", "Silver", "µg/L"], ["v", "Vanadium", "µg/L"], ["zn", "Zinc", "µg/L"], ["sn", "Tin", "µg/L"], ["al", "Aluminum", "µg/L", null, ["aluminium"]],
    ["sb", "Antimony", "µg/L"], ["bi", "Bismuth", "µg/L"], ["cd", "Cadmium", "µg/L"], ["la", "Lanthanum", "µg/L"], ["pb", "Lead", "µg/L"], ["ti", "Titanium", "µg/L"], ["w", "Tungsten", "µg/L"], ["hg", "Mercury", "µg/L"],
    ["zr", "Zirconium", "µg/L"], ["p", "Phosphorus", "µg/L"], ["rb", "Rubidium", "µg/L"], ["ge", "Germanium", "µg/L"], ["sc", "Scandium", "µg/L"], ["y", "Yttrium", "µg/L"], ["tl", "Thallium", "µg/L"], ["ce", "Cerium", "µg/L"], ["u", "Uranium", "µg/L"]];
  const elemSym = new Map(), elemName = new Map();
  for (const [sym, name, unit, wp, alias] of ELEMS) { const e = { sym, name, unit, wp: wp || null }; elemSym.set(sym, e); elemName.set(name.toLowerCase(), e); for (const a of alias || []) elemName.set(a, e); }
  // an element from a heading or a parameter cell: "Sr", "Strontium", "Strontium (Sr)", "Sr - Strontium", "Iodine (µg/L)"
  function elemOf(text) {
    const raw = str(text).trim(); if (!raw || raw.length > 40) return null;
    const n = normHead(raw);
    if (elemName.has(n)) return elemName.get(n);
    if (/^[a-z]{1,2}$/.test(n) && elemSym.has(n)) return elemSym.get(n);
    const toks = n.split(/[\s\-–:]+/).filter(Boolean);
    for (const t of toks) if (t.length >= 3 && elemName.has(t) && toks.length <= 3) return elemName.get(t);
    const sym = /^([A-Z][a-z]?)\b/.exec(raw); // "Sr - Strontium", "Sr 88"
    if (sym && toks.length <= 3 && elemSym.has(sym[1].toLowerCase()) && !synMap.has(toks[0])) return elemSym.get(sym[1].toLowerCase());
    return null;
  }
  // the elements a hobby test kit reads (a kit log can name 8 of them: "Ca, Mg, K, I, Sr, Fe, B, Cu"); only a lab reads the rest
  const KIT_ELEMS = new Set(["ca", "mg", "k", "i", "sr", "fe", "b", "cu", "si", "mn", "f", "p"]);
  // ICP: 8 or more elements in the parameter column ("long") or the headings ("wide"), 2 or more of them ones no kit reads (Sodium, Bromine…)
  const icpSet = (seen) => seen.size >= 8 && [...seen].filter((x) => !KIT_ELEMS.has(x)).length >= 2;
  function icpOf(cols) {
    const pc = cols.find((x) => x.guess === "param");
    if (pc) { const seen = new Set(); for (const v of pc.vals) { const e = elemOf(v); if (e) seen.add(e.sym); } if (icpSet(seen)) return "long"; }
    const hs = new Set(cols.map((x) => elemOf(x.heading)).filter(Boolean).map((e) => e.sym));
    return icpSet(hs) ? "wide" : "";
  }
  // a value in the unit its element is kept in (mg/L ↔ µg/L)
  const toIcp = (v, u, canon) => (canon === "µg/L" && u === "ppm" ? round(v * 1000, 4) : canon === "mg/L" && u === "ppb" ? round(v / 1000, 4) : v);
  // columns that hold no reading: a monitor's light (Seneye), a controller's power use (Apex amps / watts), a lab report's
  // reference columns (Min, Max, Target, Ideal Range), the meter or lab that measured it. Skipped, and said in the summary
  const SKIP_WORDS = new Set(["lux", "par", "pur", "kelvin", "light par", "amp", "amps", "ampere", "watts", "watt", "volt", "volts", "voltage", "power", "energy", "kwh", "min", "max", "minimum", "maximum", "ideal", "ideal range",
    "target", "target range", "reference", "reference range", "range", "deviation", "rating", "limit", "lower limit", "upper limit", "recommended", "natural seawater", "nsw", "seawater", "meter", "device", "instrument",
    "checker", "serial", "serial number", "slide", "slide expiry", "symbol", "lod", "loq", "detection limit", "outlet", "sw", "lab", "laboratory", "sample id", "sample number", "sample no"]);
  const SKIP_FIRST = new Set(["amp", "amps", "watts", "watt", "volt", "volts", "lux", "par", "kelvin", "outlet", "sw"]);
  const SKIP_LAST = new Set(["min", "max", "minimum", "maximum", "target", "range", "limit", "ideal", "reference", "deviation"]);
  // the unit a heading or a unit cell names (lowercased hints)
  function unitHint(text) {
    const s = str(text).toLowerCase().replace(/\s+/g, "");
    if (/°c|\(c\)|celsius|degc|ºc|℃/.test(s) || /(^|[^a-z])c$/.test(s)) return "C";
    if (/°f|\(f\)|fahrenheit|degf|ºf|℉/.test(s) || /(^|[^a-z])f$/.test(s)) return "F";
    if (/meq/.test(s)) return "meq";
    if (/dkh|dgh|°dh|dh\b|°kh|°gh|degrees?$|deg$/.test(s) || /(^|[^a-z])dh($|[^a-z])/.test(s)) return "deg";
    if (/ppt|psu|‰/.test(s)) return "ppt";
    if (/(^|[^a-z])sg($|[^a-z])|specificgravity/.test(s)) return "sg";
    if (/ppb|µg|μg|ug\/l/.test(s)) return "ppb";
    if (/ppm|mg\/l|mgl|mg\/litre/.test(s)) return "ppm";
    if (/gal/.test(s)) return "gal";
    if (/\(l\)|liters?|litres?|(^|[^a-z])l$/.test(s)) return "L";
    if (/%|percent|pct/.test(s)) return "%";
    return "";
  }
  const normHead = (h) => str(h).toLowerCase().replace(/[\u00A0\s]+/g, " ").replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/[°º:]/g, " ").replace(/\b(ppm|mg\/l|dkh|dgh)\b(?=.)/g, (m) => m).replace(/[_/\\|.,;?!*]+/g, " ").replace(/\s+/g, " ").trim();
  // a heading's guess: {to, name?, unit?}
  function matchHeading(h) {
    const raw = str(h).trim();
    if (!raw) return { to: "" };
    const unit = unitHint(raw);
    const n = normHead(raw);
    const tries = [n, n.replace(/\s*(ppm|mg l|mgl|dkh|dgh|ppt|sg|f|c|%|percent|level|test|reading|value|results?)$/g, "").trim(), n.replace(/^(water|tank|test|total)\s+/, "").trim(), n.replace(/[^a-z0-9#$%?+ -]/g, "").trim()];
    for (const t of tries) if (t && synMap.has(t)) { const to = synMap.get(t); return { to: to === "wc" && (unit === "gal" || unit === "L") ? "wcgal" : to === "topoff" && /\(\s*(in|inch|inches|")\s*\)/i.test(raw) ? "topoffin" : to, unit }; }
    // no reading in it (light, power, a lab's Min / Max / Target): skipped
    { const w = n.split(" "); if (tries.some((t) => SKIP_WORDS.has(t)) || SKIP_FIRST.has(w[0]) || (w.length > 1 && SKIP_LAST.has(w[w.length - 1]))) return { to: "skip", unit, why: "noreading" }; }
    // "°F" alone, "Temp °C"
    if (/^\s*[°º]?\s*[fc]\s*$/i.test(raw)) return { to: "wp:temp", unit };
    // "Purchase Date", "Date Added", "Test Date (MM/DD)": a date
    if (/(^| )date( |$)/.test(n) && !/(^| )(size|count|qty)( |$)/.test(n)) return { to: "date", unit };
    for (const t of tries) if (t && customMap.has(t)) return { to: "custom", name: customMap.get(t), unit };
    // a heading that starts with a known word: "Nitrate (API)", "pH Probe", "Water Change Gallons"
    const first = n.split(" ");
    for (let k = Math.min(3, first.length); k >= 1; k--) {
      const t = first.slice(0, k).join(" ");
      if (synMap.has(t) && !(t === "tank" && first.length > 1) && !["no", "c", "f", "day", "when", "from", "what", "total", "change", "test", "type", "log", "number", "amount", "gal", "gallons", "source", "kind"].includes(t)) {
        const to = synMap.get(t);
        if (to === "wc" && (unit === "gal" || unit === "L")) return { to: "wcgal", unit };
        return { to, unit };
      }
      if (t.length >= 3 && customMap.has(t)) return { to: "custom", name: customMap.get(t), unit }; // "Redox 1", "Conductivity 2"
    }
    return { to: "", unit };
  }

  // ---------- reading files ----------
  const BOM = /^\uFEFF/;
  // delimiter: the one that splits the first lines into the same number of fields most often (outside quotes)
  function sniffDelim(text0) {
    const text = str(text0).slice(0, 65536); // the first lines are enough (a 30 MB cell isn't read through four times)
    const lines = []; let cur = "", q = false;
    for (let i = 0; i < text.length && lines.length < 12; i++) {
      const c = text[i];
      if (c === '"') q = !q;
      if (!q && (c === "\n" || c === "\r")) { if (cur.trim()) lines.push(cur); cur = ""; continue; }
      cur += c;
    }
    if (cur.trim() && lines.length < 12) lines.push(cur);
    let best = ",", bestScore = -1;
    for (const d of [",", "\t", ";", "|"]) {
      const counts = lines.map((l) => { let n = 0, qq = false; for (const c of l) { if (c === '"') qq = !qq; else if (!qq && c === d) n++; } return n; });
      const nz = counts.filter((n) => n > 0);
      if (!nz.length) continue;
      const mode = nz.sort((a, b) => nz.filter((x) => x === b).length - nz.filter((x) => x === a).length)[0];
      const score = counts.filter((n) => n === mode).length * 100 + mode;
      if (score > bestScore) { bestScore = score; best = d; }
    }
    return best;
  }
  // RFC 4180 with the usual Excel habits: quoted fields with commas, quotes ("") and new lines; CRLF, LF or CR
  function parseDelimited(text, delim) {
    const t = str(text).replace(BOM, "");
    const d = delim || sniffDelim(t);
    const rows = []; let row = [], f = "", q = false, i = 0, started = false;
    // (the apps' own CSV exports put ' before a cell that starts = + - @ so a spreadsheet doesn't run it as a formula; that
    // guard comes off again here, so an export imports back as it was: E10 #2)
    const endField = () => { if (f.charCodeAt(0) === 39 && /^'[=+\-@\t\r]/.test(f)) f = f.slice(1); row.push(f.length > MAX_CELL ? f.slice(0, MAX_CELL) : f); f = ""; };
    const endRow = () => { endField(); rows.push(row); row = []; started = false; };
    // plain text up to the next quote, delimiter or line end is taken in one piece (a huge cell stays quick)
    const run = new RegExp(`[^"\\r\\n${d.replace(/[\\^\]\-]/g, "\\$&")}]+`, "y");
    while (i < t.length) {
      const c = t[i];
      if (q) {
        const j = t.indexOf('"', i);
        if (j < 0) { f += t.slice(i); i = t.length; break; }
        f += t.slice(i, j);
        if (t[j + 1] === '"') { f += '"'; i = j + 2; continue; }
        q = false; i = j + 1; continue;
      }
      if (c === '"' && f.trim() === "") { f = ""; q = true; started = true; i++; continue; }
      if (c === d) { endField(); started = true; i++; continue; }
      if (c === "\r" || c === "\n") { endRow(); if (c === "\r" && t[i + 1] === "\n") i++; i++; continue; }
      if (c === '"') { f += c; started = true; i++; continue; }
      run.lastIndex = i; const m = run.exec(t);
      f += m[0]; started = true; i += m[0].length;
    }
    if (started || f !== "" || row.length) endRow();
    return { rows, delim: d };
  }
  // text from bytes: UTF-8, or Windows-1252 (Excel "CSV" on Windows saves °F as one byte) when UTF-8 doesn't fit
  function decodeText(bytes) {
    if (typeof TextDecoder === "undefined") return String.fromCharCode.apply(null, Array.from(bytes));
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
    try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
    catch (e) { try { return new TextDecoder("windows-1252").decode(bytes); } catch (e2) { return new TextDecoder("utf-8").decode(bytes); } }
  }
  const SAVE_AS_CSV = "Save It As CSV First: In Excel, File → Save As → CSV (Comma Delimited). In Google Sheets, File → Download → Comma Separated Values (.csv). In Numbers, File → Export To → CSV. Then choose that file here.";

  // .xlsx: a zip of XML files. Read with the browser's own DecompressionStream (no library)
  // a sheet's XML is read up to this size (a real 200,000-row workbook is far under it); a zip bomb stops here
  const MAX_XML = 150 * 1024 * 1024;
  async function inflateRaw(data) {
    if (typeof DecompressionStream === "undefined") throw new Error("no-inflate");
    const ds = new DecompressionStream("deflate-raw");
    const reader = new Blob([data]).stream().pipeThrough(ds).getReader();
    const parts = []; let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > MAX_XML) { try { await reader.cancel(); } catch (e) { /* stopped */ } throw new Error("too-big"); }
      parts.push(value);
    }
    const out = new Uint8Array(n); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
  async function unzip(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("bad-zip");
    const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
    const files = {};
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("bad-zip");
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nlen));
      files[name] = { method, csize, off };
      p += 46 + nlen + xlen + clen;
    }
    const get = async (name) => {
      const f = files[name]; if (!f) return null;
      const lh = f.off, start = lh + 30 + dv.getUint16(lh + 26, true) + dv.getUint16(lh + 28, true);
      const raw = bytes.subarray(start, start + f.csize);
      if (f.method === 0 && raw.length > MAX_XML) throw new Error("too-big");
      const out = f.method === 0 ? raw : f.method === 8 ? await inflateRaw(raw) : null;
      if (!out) throw new Error("bad-zip");
      return new TextDecoder().decode(out);
    };
    return { names: Object.keys(files), get };
  }
  const xmlText = (s) => str(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&");
  const colIndex = (ref) => { let n = 0; for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  // Excel's own limits: a cell past them is a damaged or made-up file
  const XL_ROWS = 1048576, XL_COLS = 16384, MAX_CELL = 20000;
  // each <name …>body</name> or <name …/> in xml, in order: fn(attrs, body | null). Linear (indexOf, no lazy regex), and
  // an element that's never closed is a damaged file
  function eachTag(xml, name, fn) {
    const open = `<${name}`, close = `</${name}>`;
    let i = 0;
    for (;;) {
      i = xml.indexOf(open, i); if (i < 0) return;
      const nx = xml.charCodeAt(i + open.length);
      if (!(nx === 62 || nx === 47 || nx === 32 || nx === 9 || nx === 10 || nx === 13)) { i += open.length; continue; } // "<cols" isn't "<c"
      const gt = xml.indexOf(">", i); if (gt < 0) throw new Error("bad-xml");
      const attrs = xml.slice(i + open.length, gt);
      if (xml.charCodeAt(gt - 1) === 47) { fn(attrs.slice(0, -1), null); i = gt + 1; continue; }
      const end = xml.indexOf(close, gt + 1); if (end < 0) throw new Error("bad-xml");
      fn(attrs, xml.slice(gt + 1, end)); i = end + close.length;
    }
  }
  const tText = (body) => { const t = []; eachTag(str(body).replace(/<rPh\b[\s\S]*?<\/rPh>/g, ""), "t", (a, b) => { if (b != null) t.push(b); }); return t.join(""); };
  const DATE_FMTS = new Set([14, 15, 16, 17, 22]), TIME_FMTS = new Set([18, 19, 20, 21, 45, 46, 47]);
  async function readXlsx(bytes) {
    const z = await unzip(bytes);
    const wb = await z.get("xl/workbook.xml");
    if (!wb) throw new Error("bad-zip");
    const d1904 = /date1904="(1|true)"/.test(wb); // Mac Excel's 1904 day numbers
    const rels = (await z.get("xl/_rels/workbook.xml.rels")) || "";
    const relMap = {}; for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) { const id = /Id="([^"]+)"/.exec(m[0]), tg = /Target="([^"]+)"/.exec(m[0]); if (id && tg) relMap[id[1]] = tg[1]; }
    const shared = [];
    const ss = await z.get("xl/sharedStrings.xml");
    if (ss) eachTag(ss, "si", (a, body) => { shared.push(xmlText(tText(body)).slice(0, MAX_CELL)); });
    // which cell styles are dates
    const dateStyle = new Set(), pctStyle = new Set();
    const st = await z.get("xl/styles.xml");
    if (st) {
      const custom = {}; for (const m of st.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)) custom[+m[1]] = xmlText(m[2]);
      const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(st);
      if (xfs) [...xfs[1].matchAll(/<xf\b[^>]*>/g)].forEach((m, i) => { const id = +((/numFmtId="(\d+)"/.exec(m[0]) || [])[1] || 0); const code = (custom[id] || "").replace(/"[^"]*"|\[[^\]]*\]/g, ""); if (DATE_FMTS.has(id) || TIME_FMTS.has(id) || (code && /[dyhs]/i.test(code))) dateStyle.add(i); else if (id === 9 || id === 10 || /%/.test(code)) pctStyle.add(i); });
    }
    const sheets = [];
    for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
      const name = xmlText((/name="([^"]*)"/.exec(m[0]) || [])[1] || `Sheet ${sheets.length + 1}`);
      const rid = (/r:id="([^"]+)"/.exec(m[0]) || /\bid="([^"]+)"/.exec(m[0]) || [])[1];
      let target = relMap[rid] || `worksheets/sheet${sheets.length + 1}.xml`;
      target = target.replace(/^\/?xl\//, "").replace(/^\//, "");
      const xml = await z.get(`xl/${target}`);
      if (!xml) continue;
      const rows = [];
      let rowN = 0; // the sheet's own row number of the last row read (rows.length can be less: long gaps are one row)
      eachTag(xml, "row", (rAttrs, rBody) => {
        let rn = +((/\br="(\d+)"/.exec(rAttrs) || [])[1] || rowN + 1);
        if (!(rn >= 1 && rn <= XL_ROWS)) throw new Error("bad-xml");
        if (rn <= rowN) rn = rowN + 1;
        const cells = [];
        if (rBody) eachTag(rBody, "c", (at, body0) => {
          const body = body0 || "";
          const ref = (/\br="([A-Z]+\d+)"/.exec(at) || [])[1];
          const t = (/\bt="([^"]+)"/.exec(at) || [])[1] || "";
          const s = +((/\bs="(\d+)"/.exec(at) || [])[1] || 0);
          const v = (/<v>([\s\S]*?)<\/v>/.exec(body) || [])[1];
          let val = "";
          if (t === "s") val = shared[+v] || "";
          else if (t === "inlineStr") val = xmlText(tText(body));
          else if (t === "b") val = v === "1" ? "TRUE" : "FALSE";
          else if (v != null) { val = xmlText(v); if (t !== "str" && t !== "e" && isFinite(+val)) { if (dateStyle.has(s)) val = serialToText(+val >= 1 && d1904 ? +val + 1462 : +val); else if (pctStyle.has(s)) val = `${round(+val * 100, 4)}%`; } }
          const ci = ref ? colIndex(ref) : cells.length;
          if (!(ci >= 0 && ci < XL_COLS)) throw new Error("bad-xml");
          cells[ci] = val.length > MAX_CELL ? val.slice(0, MAX_CELL) : val;
        });
        for (let k = 0; k < cells.length; k++) if (cells[k] == null) cells[k] = "";
        // empty rows between: kept (row numbers stay right), but a long gap (a stray cell far down) is one empty row
        const gap = rn - 1 - rowN;
        if (gap > 0) { if (gap > 1000) rows.push([]); else for (let k = 0; k < gap; k++) rows.push([]); }
        rows.push(cells); rowN = rn;
      });
      sheets.push({ name, rows });
    }
    return sheets;
  }
  // Excel's day number (1900 system) → "YYYY-MM-DD" or "YYYY-MM-DD HH:MM"
  function serialToText(n) {
    if (n >= 0 && n < 1) { const mins = Math.round(n * 1440) % 1440; return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`; } // a time-only cell
    if (!(n > 0 && n < 2958466)) return String(n);
    const ms = Math.round((n - 25569) * 86400000);
    const t = new Date(ms);
    const d = `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
    const mins = Math.round((n % 1) * 1440);
    return mins && mins < 1440 ? `${d} ${pad(Math.floor(mins / 60))}:${pad(mins % 60)}` : d;
  }
  // a sheet with the dates across the top and a value per row ("pH | 7.0 | 7.2") is turned around (dates down a column)
  function turnAround(sheet) {
    const rows = sheet.rows || [];
    const h = headerRow(rows), head = rows[h] || [];
    const top = head.slice(1).map((c) => str(c).trim()).filter(Boolean);
    if (top.length < 2 || top.filter((c) => dateParts(c) && !/^\d+(\.\d+)?$/.test(c)).length < top.length * 0.8) return sheet;
    const first = rows.slice(h + 1).map((r) => str(r[0]).trim()).filter(Boolean);
    if (!first.length || first.filter((c) => matchHeading(c).to).length < first.length * 0.5) return sheet;
    const width = Math.max(...rows.slice(h).map((r) => r.length));
    const out = [];
    for (let i = 0; i < width; i++) out.push(rows.slice(h).map((r) => str(r[i])));
    if (matchHeading(out[0][0]).to !== "date") out[0][0] = "Date";
    return { ...sheet, rows: out, transposed: true };
  }
  // {name, text} or {name, bytes} → {ok, sheets: [{name, rows}], kind} or {ok: false, error}
  async function readFile(f) {
    const name = str(f && f.name);
    let bytes = f && f.bytes ? (f.bytes instanceof Uint8Array ? f.bytes : new Uint8Array(f.bytes)) : null;
    if (bytes && bytes[0] === 0x50 && bytes[1] === 0x4b) {
      try {
        const sheets = (await readXlsx(bytes)).filter((s) => s.rows.some((r) => r.some((c) => str(c).trim()))).map(turnAround);
        if (!sheets.length) return { ok: false, error: "That Workbook Has No Filled-In Sheets" };
        return { ok: true, sheets, kind: "xlsx" };
      } catch (e) {
        if (String(e && e.message) === "no-inflate") return { ok: false, error: `This phone can't open Excel files. ${SAVE_AS_CSV}` };
        if (String(e && e.message) === "too-big") return { ok: false, error: `That Excel file is too big to read here. ${SAVE_AS_CSV}` };
        return { ok: false, error: /\.(numbers|ods)$/i.test(name) ? `Siphon can't read that kind of file. ${SAVE_AS_CSV}` : `That Excel file couldn't be read. ${SAVE_AS_CSV}` };
      }
    }
    if (bytes && bytes[0] === 0xd0 && bytes[1] === 0xcf) return { ok: false, error: `That's an old Excel file (.xls). ${SAVE_AS_CSV}` };
    if (/\.(numbers|ods|pdf|xls)$/i.test(name)) return { ok: false, error: `Siphon can't read that kind of file. ${SAVE_AS_CSV}` };
    const text = bytes ? decodeText(bytes) : str(f && f.text);
    if (!text.trim()) return { ok: false, error: "That File Is Empty" };
    if (/^\s*[{[]/.test(text) && /"format"\s*:\s*"fish-room-backup"/.test(text.slice(0, 400))) return { ok: false, error: "That's A Siphon Backup: Use Restore A Backup Above" };
    if (/[\u0000-\u0008]/.test(text.slice(0, 2000))) return { ok: false, error: `That doesn't look like a spreadsheet. ${SAVE_AS_CSV}` };
    const { rows, delim } = parseDelimited(text);
    const sheet = turnAround({ name: name.replace(/\.[a-z0-9]+$/i, ""), rows, delim });
    if (!rows.some((r) => r.filter((c) => str(c).trim()).length >= 2)) return { ok: false, error: "That File Has Only One Column: Save It As CSV With A Column For Each Value" };
    return { ok: true, sheets: [sheet], kind: "csv", delim };
  }

  // ---------- values, dates, times ----------
  const TRUE_WORDS = /^(y|yes|x|✓|✔|✅|true|done|1|fed|ok|☑|checked|wc|changed)$/i;
  const FALSE_WORDS = /^(n|no|false|0|none|-|—|–|skip|skipped|n\/a|na|not fed|☐)$/i;
  // a number from a cell: "7.2", "7,2" (with decimalComma), "1,500", "<0.25" (below the kit's lowest: its value), "0-5"
  // (a range: the middle), "~20", "20 ppm". Returns {v} | {none: true} (blank) | {err}
  function readValue(cell, decimalComma, noSg) {
    let s = str(cell).trim().replace(/\u00A0/g, " ");
    if (!s || /^(-|—|–|n\/?a|nt|not tested|none|\?|\.|n\.?d\.?|b\.?d\.?l\.?|not detected|below detection)$/i.test(s)) return { none: true };
    s = s.replace(/^[~≈]|^ca\.?\s*/i, "").replace(/^(<=?|≤|>=?|≥)\s*/, (m) => (/^</.test(m) || m === "≤" ? "<" : ">"));
    const lt = s[0] === "<", gt = s[0] === ">";
    if (lt || gt) s = s.slice(1).trim();
    if (decimalComma && /\d,\d/.test(s)) s = s.replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2").replace(/(\d),(\d)/g, "$1.$2"); // "1.234,5" / "7,2"
    // a decimal-comma file's thousands dot: "10.780" is 10780, "1.350" is 1350 (a specific gravity "1.025" stays 1.025
    // unless noSg: Corkbark has no specific gravity)
    else if (decimalComma && /^-?\d{1,3}(\.\d{3})+(?![\d.])/.test(s) && (noSg || !/^1\.0[0-4]\d(?![\d.])/.test(s))) s = s.replace(/(?<=\d)\.(?=\d{3}(?!\d))/g, "");
    else s = s.replace(/(\d),(\d{3})(?!\d)/g, "$1$2");
    const range = /^(-?\d*\.?\d+)\s*(?:-|–|to)\s*(\d*\.?\d+)/i.exec(s);
    if (range) return { v: round((+range[1] + +range[2]) / 2, 4), range: true };
    // (an exponent, "1e3", isn't read: every form refuses it, R8)
    if (/^-?\d*\.?\d+\s*e[-+]?\d/i.test(s)) return { err: true };
    const m = /^-?\d*\.?\d+/.exec(s);
    if (!m) return { err: true };
    const rest = s.slice(m[0].length).trim();
    const rest2 = rest.replace(/\([^)]*\)|\[[^\]]*\]/g, "").trim(); // "0 ppm (yellow)"
    if (rest2 && !/^[a-zµμ°º%/‰\s.²³⁺+\-]*$/i.test(rest2)) return { err: true };
    const v = +m[0]; // "<0.25" is kept as the kit's lowest step, as read
    return { v, unit: unitHint(rest2), lt, gt };
  }
  const validYmd = (y, m, d) => { if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1)) return false; const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCDate() === d; };
  const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const yy = (y) => (y < 100 ? (y < 70 ? 2000 + y : 1900 + y) : y);
  // time of day in ms from "3:45 PM", "15:45", "15:45:10", "3pm"
  function readTime(s) {
    const t0 = str(s).trim();
    const m = /(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|a|p)?\b/i.exec(t0) ? /(\d{1,2})(?::(\d{2}))(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|a|p)?\b/i.exec(t0) : /(\d{1,2})()()\s*(am|pm|a\.m\.|p\.m\.)\b/i.exec(t0);
    if (!m || (!m[2] && !m[4])) return null;
    let h = +m[1]; const mi = +(m[2] || 0), se = +(m[3] || 0), ap = (m[4] || "").toLowerCase()[0];
    if (ap === "p" && h < 12) h += 12; if (ap === "a" && h === 12) h = 0;
    if (h > 23 || mi > 59 || se > 59) return null;
    return ((h * 60 + mi) * 60 + se) * 1000;
  }
  // the parts of a date cell, before the order is known: {kind: "ymd"|"ab"(a/b/y)|"named"|"serial", ...}
  // a time with a zone ("03:30:00Z", "04:30+01:00", "03:30 UTC", "T03:30:00.000Z"): the date and time on this phone's
  // clock. Without a zone the time is kept as written. → {y, m, d, time} or null (no zone)
  const ZONE = /^(.*?\d)(?:\.\d+)?\s*(?:(z|utc|gmt)|(?:utc|gmt)?\s*([+-])(\d{2}):?(\d{2})?)$/i;
  function zoned(y, m, d, t) {
    const z = ZONE.exec(str(t).trim()); if (!z) return null;
    const tm = readTime(z[1]); if (tm == null) return null;
    const off = z[2] ? 0 : (z[3] === "-" ? -1 : 1) * (+z[4] * 60 + +(z[5] || 0)) * 60000;
    if (Math.abs(off) > 14 * 3600000) return null;
    const at = new Date(Date.UTC(y, m - 1, d) + tm - off);
    return { y: at.getFullYear(), m: at.getMonth() + 1, d: at.getDate(), time: ((at.getHours() * 60 + at.getMinutes()) * 60 + at.getSeconds()) * 1000 };
  }
  // a Unix time (seconds or milliseconds since 1970, 2000-2100) → the date and time on this phone's clock
  function unixParts(s) {
    if (!/^\d{10}(\d{3})?(\.\d+)?$/.test(s)) return null;
    const ms = Math.round(s.length >= 13 && !/^\d{10}\./.test(s) ? +s : +s * 1000);
    if (!(ms >= 946684800000 && ms < 4102444800000)) return null;
    const at = new Date(ms);
    return { kind: "ymd", y: at.getFullYear(), m: at.getMonth() + 1, d: at.getDate(), time: ((at.getHours() * 60 + at.getMinutes()) * 60 + at.getSeconds()) * 1000, unix: true };
  }
  function dateParts(cell) {
    const s = str(cell).trim().replace(/\u00A0/g, " ").replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+(?=\d)/i, "");
    if (!s) return null;
    let m;
    if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ]+(.*))?$/.exec(s))) { const z = m[4] && validYmd(+m[1], +m[2], +m[3]) ? zoned(+m[1], +m[2], +m[3], m[4]) : null; if (z) return { kind: "ymd", ...z }; return { kind: "ymd", y: +m[1], m: +m[2], d: +m[3], time: m[4] ? readTime(m[4]) : null }; }
    if ((m = /^(\d{1,2})([-/.])(\d{1,2})\2(\d{2}|\d{4})(?:,?\s+(.*))?$/.exec(s))) return { kind: "ab", a: +m[1], b: +m[3], y: yy(+m[4]), dot: m[2] === ".", time: m[5] ? readTime(m[5]) : null };
    // 3-Dec-2026, 3 Dec 2026, Dec 3 2026, December 3, 2026, Thu Dec 3 2026, 2026-Dec-03
    const t = s.replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/i, "");
    const mon = (w) => MONTHS.indexOf(w.slice(0, 3).toLowerCase()) + 1;
    if ((m = /^(\d{1,2})(?:st|nd|rd|th)?[-\s./]+([a-z]{3,9})\.?[-\s./,]+(\d{2,4})(?:,?\s+(.*))?$/i.exec(t)) && mon(m[2]) > 0) return { kind: "named", y: yy(+m[3]), m: mon(m[2]), d: +m[1], time: m[4] ? readTime(m[4]) : null };
    if ((m = /^([a-z]{3,9})\.?[-\s./]+(\d{1,2})(?:st|nd|rd|th)?,?[-\s./]+(\d{2,4})(?:,?\s+(.*))?$/i.exec(t)) && mon(m[1]) > 0) return { kind: "named", y: yy(+m[3]), m: mon(m[1]), d: +m[2], time: m[4] ? readTime(m[4]) : null };
    if ((m = /^(\d{4})[-\s./]+([a-z]{3,9})\.?[-\s./]+(\d{1,2})$/i.exec(t)) && mon(m[2]) > 0) return { kind: "named", y: +m[1], m: mon(m[2]), d: +m[3], time: null };
    if ((m = /^(\d{4,5})(\.\d+)?$/.exec(s)) && +s > 20000 && +s < 80000) { const tx = serialToText(+s); return dateParts(tx); }
    if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return { kind: "ymd", y: +m[1], m: +m[2], d: +m[3], time: null };
    { const u = unixParts(s); if (u) return u; }
    // no year: "1/5", "Jan 5", "5 January", "January 5th" (the year is asked)
    if ((m = /^(\d{1,2})([-/.])(\d{1,2})$/.exec(s)) && +m[1] <= 31 && +m[3] <= 31) return { kind: "ab", a: +m[1], b: +m[3], y: null, dot: m[2] === ".", time: null };
    if ((m = /^([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?$/i.exec(t)) && mon(m[1]) > 0) return { kind: "named", y: null, m: mon(m[1]), d: +m[2], time: null };
    if ((m = /^(\d{1,2})(?:st|nd|rd|th)?[-\s]+([a-z]{3,9})\.?$/i.exec(t)) && mon(m[2]) > 0) return { kind: "named", y: null, m: mon(m[2]), d: +m[1], time: null };
    return null;
  }
  // order "mdy" (US) or "dmy"; returns {date, time} or null
  function readDate(cell, order, year) {
    const p = dateParts(cell);
    if (!p) return null;
    let y, mo, d;
    if (p.kind === "ab") { if (order === "dmy") { d = p.a; mo = p.b; } else { mo = p.a; d = p.b; } y = p.y; }
    else { y = p.y; mo = p.m; d = p.d; }
    if (y == null) y = year != null ? +year : null;
    if (!validYmd(y, mo, d)) return null;
    return { date: ymd(y, mo, d), time: p.time };
  }
  // M/D vs D/M for a whole column: a first number over 12 says D/M, a second over 12 says M/D, neither: ask (US first)
  function dateOrder(cells) {
    let mdy = 0, dmy = 0, ab = 0, dots = 0;
    for (const c of cells) {
      const p = dateParts(c);
      if (!p || p.kind !== "ab") continue;
      ab++; if (p.dot) dots++;
      if (p.a > 12 && p.b <= 12) dmy++;
      if (p.b > 12 && p.a <= 12) mdy++;
    }
    if (!ab) return { order: "mdy", ask: false };
    if (dmy && !mdy) return { order: "dmy", ask: false };
    if (mdy && !dmy) return { order: "mdy", ask: false };
    if (mdy && dmy) return { order: "mdy", ask: true, mixed: true };
    return { order: dots > ab / 2 ? "dmy" : "mdy", ask: true }; // all days ≤ 12: 3.4.2026 is D.M in most of Europe
  }

  // ---------- the layout ----------
  const filled = (r) => r.filter((c) => str(c).trim()).length;
  const NUMERIC = (c) => { const r = readValue(c); return r.v != null; };
  // the heading row: among the first 15 rows, the one with the most cells that are known headings (ties: the first)
  function headerRow(rows) {
    let best = -1, bestScore = 0;
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const r = rows[i] || [];
      if (filled(r) < 2) continue;
      const known = r.filter((c) => str(c).trim() && matchHeading(c).to).length;
      const texts = r.filter((c) => str(c).trim() && !NUMERIC(c) && !dateParts(c)).length;
      const score = known * 10 + texts;
      if (score > bestScore) { bestScore = score; best = i; }
      if (known >= 2 && texts === filled(r)) break;
    }
    if (best < 0) best = rows.findIndex((r) => filled(r) >= 2);
    return Math.max(0, best);
  }
  // analyze one sheet → {header, cols: [{i, heading, samples, guess, unitHint}], mapping: [target], layout, dataRows}
  function analyze(sheet) {
    const rows = sheet.rows || [];
    const h0 = headerRow(rows);
    let h = h0, h2 = null;
    let head = (rows[h0] || []).slice();
    // a second heading row under the first ("Water" over "pH | Ammonia | Nitrate"): the two are read as one
    const sub = (rows[h0 + 1] || []).map((c) => str(c).trim());
    const subF = sub.filter(Boolean);
    if (subF.length >= 2 && subF.every((c) => !NUMERIC(c) && !dateParts(c)) && sub.some((c, i) => c && matchHeading(c).to && (!str(head[i]).trim() || !matchHeading(head[i]).to)) && rows.slice(h0 + 2, h0 + 6).some((r) => r.some((c) => NUMERIC(c) || dateParts(c)))) {
      head = sub.map((c, i) => (c && (matchHeading(c).to || !str(head[i]).trim()) ? c : str(head[i]).trim() || c));
      for (let i = sub.length; i < (rows[h0] || []).length; i++) head[i] = str(rows[h0][i]).trim();
      h2 = h0 + 1; h = h0 + 1;
    }
    // a sheet wider than MAX_COLS (no real log is): the first MAX_COLS columns are read, and the rest said (colsCut)
    const width0 = Math.max(head.length, ...rows.slice(h + 1, h + 200).map((r) => r.length)), width = Math.min(width0, MAX_COLS);
    const data = rows.slice(h + 1);
    const cols = [];
    for (let i = 0; i < width; i++) {
      const heading = str(head[i]).trim();
      const vals = []; for (const r of data) { const v = str(r[i]).trim(); if (v) { vals.push(v); if (vals.length >= 400) break; } }
      if (!heading && !vals.length) continue;
      const g = matchHeading(heading);
      cols.push({ i, heading: heading || `Column ${colName(i)}`, samples: [...new Set(vals)].slice(0, 3), vals, guess: g.to, name: g.name || "", unit: g.unit || "" });
    }
    // decimal commas all through the file ("7,2", "25,5"): a European spreadsheet
    const allV = cols.flatMap((c) => c.vals.slice(0, 100));
    const dcN = allV.filter((v) => /^-?\d+,\d{1,2}(\s*[a-z%°]*)?$/i.test(v)).length, dotN = allV.filter((v) => /^-?\d+\.\d{1,2}(\s*[a-z%°]*)?$/i.test(v)).length;
    const dc = sheet.delim === ";" ? dotN <= dcN : dcN >= 3 && dotN === 0;
    const isNum = (v) => readValue(v, dc).v != null;
    // columns with no known heading: dates, numbers or text
    for (const c of cols) {
      if (c.guess) continue;
      const nums = c.vals.filter(isNum).length, dates = c.vals.filter((v) => dateParts(v) && !/^\d+(\.\d+)?$/.test(v)).length;
      if (c.vals.length && dates >= c.vals.length * 0.8 && !cols.some((x) => x.guess === "date")) c.guess = "date";
      else if (c.vals.length && nums >= c.vals.length * 0.8) { c.guess = "custom"; c.name = c.name || cleanCustomName(c.heading); }
      else c.guess = c.vals.length ? "note" : "skip";
    }
    // only one of each (the first): a second Date is kept as a note, a second Nitrate (API and Salifert) as its own number
    const seen = new Set();
    for (const c of cols) {
      if (["date", "tank", "time", "size", "live", "item", "price", "param", "value", "unit", "cat", "seller", "wc", "wcgal", "topoff", "topoffin", "fed", "count"].includes(c.guess) || /^wp:/.test(c.guess)) {
        if (seen.has(c.guess)) { c.guess = /^wp:/.test(c.guess) ? "custom" : "note"; if (c.guess === "custom") c.name = cleanCustomName(c.heading); }
        else seen.add(c.guess);
      }
    }
    // a "value" / "type" heading without the other half isn't the long layout
    const has = (t) => cols.some((c) => c.guess === t);
    if (has("param") !== has("value")) for (const c of cols) if (c.guess === "param" || c.guess === "value") { const nums = c.vals.filter(isNum).length; c.guess = nums >= c.vals.length * 0.8 && c.vals.length ? "custom" : "note"; if (c.guess === "custom") c.name = cleanCustomName(c.heading); }
    // purchases or livestock: names and counts are for purchases when a price column is there
    if (has("price")) for (const c of cols) { if (c.guess === "live") c.guess = has("item") ? "note" : "item"; }
    else if (has("item") && !has("live") && has("count")) for (const c of cols) if (c.guess === "item") c.guess = "live";
    // the price heading "Amount" in a file of water tests (no item) is not money
    if (has("price") && !has("item")) for (const c of cols) if (c.guess === "price" && !c.vals.some((v) => /\$/.test(v))) { c.guess = "custom"; c.name = cleanCustomName(c.heading); }
    // a Seneye monitor's export (light readings beside the water): its NH3 is free ammonia, not the total a kit reads
    // (also without the light columns: readings to 3 or more decimals, 0.004, are a monitor's; a kit reads 0, 0.25, 0.5)
    const fine = (c) => { const v = c.vals.filter((x) => /\d/.test(x)); return v.length > 0 && v.filter((x) => /^\s*\d*[.,]\d{3,}/.test(x)).length >= v.length * 0.5; };
    const seneye = cols.some((c) => ["lux", "par", "kelvin"].includes(normHead(c.heading)));
    for (const c of cols) if (c.guess === "wp:nh3" && /^(nh3|free ammonia|nh3 free)$/.test(normHead(c.heading)) && (seneye || normHead(c.heading) !== "nh3" || fine(c))) { c.guess = "custom"; c.name = "Free Ammonia"; }
    // ICP lab results: many elements, in the headings (one row per sample) or in the parameter column (one per row)
    const icp = icpOf(cols);
    if (icp === "wide") for (const c of cols) { const e = c.guess === "date" || c.guess === "tank" ? null : elemOf(c.heading); if (!e) continue; if (e.wp) c.guess = `wp:${e.wp}`; else { c.guess = "custom"; c.name = e.name; c.icpUnit = e.unit; } }
    const mapping = cols.map((c) => c.guess);
    return { icp, colsCut: Math.max(0, width0 - width), header: h, firstHeader: h0, header2: h2, dc, cols, mapping, layout: layoutOf(cols, mapping), name: sheet.name, transposed: !!sheet.transposed, rowsTotal: data.filter((r) => filled(r)).length, siphonLog: siphonLogOf(cols) };
  }
  // Siphon's own Export → Full Log (its first headings, as the card writes them): only its water tests come back with their
  // readings, every other type (Added, Loss, Health, Dose...) comes in as a note, so the preview says so (D1 #9, test2505);
  // its Type column is read (E1 #1, test6400): see siphonRow in plan
  const SIPHON_LOG_HEAD = ["date", "tank", "type", "what", "count", "percent", "price", "fee", "buyer", "platform", "from", "category", "amount", "unit"];
  const SIPHON_LOG_KIND = { test: "test", "water change": "wc", "top off": "topoff", fed: "feed", purchase: "expense" };
  const siphonLogOf = (cols) => cols.length >= SIPHON_LOG_HEAD.length && SIPHON_LOG_HEAD.every((h, i) => str(cols[i].heading).trim().toLowerCase() === h);
  const MAX_COLS = 300;
  const colName = (i) => { let s = ""; i++; while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
  const cleanCustomName = (h) => (/[A-Z]/.test(str(h)) ? (x) => x : titleName)(str(h).replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/\b(ppm|mg\/l|ppb|dkh|dgh)\b/gi, " ").replace(/\s+/g, " ").trim() || str(h).trim()).slice(0, 40);
  function layoutOf(cols, mapping) {
    const m = new Set(mapping);
    if (m.has("param") && m.has("value")) return "long";
    if (m.has("item") && m.has("price") && ![...m].some((t) => /^wp:/.test(t) || t === "custom" || t === "wc")) return "purchases";
    if (m.has("live") && ![...m].some((t) => /^wp:/.test(t) || t === "custom" || t === "wc")) return "livestock";
    return "wide";
  }
  const LAYOUT_LABEL = { wide: "One Row Per Test", long: "One Value Per Row", purchases: "Purchases", livestock: "Livestock" };

  // ---------- questions: only what the file can't say ----------
  // a column's unit: from its heading, its cells, or its values' range; {unit, ask, options}
  function unitOf(key, heading, vals, cellUnits, dc) {
    const h = unitHint(heading);
    const cu = cellUnits.filter(Boolean);
    const from = (u) => ({ unit: u, ask: false });
    const nums = vals.map((v) => readValue(v, dc).v).filter((v) => v != null);
    const max = nums.length ? Math.max(...nums) : null, min = nums.length ? Math.min(...nums) : null;
    if (key === "temp") {
      if (h === "C" || h === "F") return from(h);
      if (cu.length && cu.every((u) => u === cu[0]) && (cu[0] === "C" || cu[0] === "F")) return from(cu[0]);
      if (max == null) return from("F");
      if (max <= 35) return from("C"); // 35 °F is ice; 35 °C is a hot tank
      if (min >= 50) return from("F");
      return { unit: max > 40 ? "F" : "C", ask: true };
    }
    if (key === "kh" || key === "gh" || key === "alk") {
      if (h === "deg") return from("deg"); if (h === "ppm") return from("ppm"); if (h === "meq" && key === "alk") return from("meq");
      if (cu.length && cu.every((u) => u === cu[0]) && ["deg", "ppm", "meq"].includes(cu[0])) return from(cu[0]);
      if (max == null) return from("deg");
      if (key === "alk" && max <= 5 && min >= 1) return { unit: "meq", ask: true }; // reef alkalinity 2–4 meq/L, or 7–11 dKH
      if (max <= 30) return from("deg");
      if (min >= 30) return from("ppm");
      return { unit: nums.filter((v) => v > 30).length * 2 > nums.length ? "ppm" : "deg", ask: true }; // mixed: asked, the most common as the default
    }
    if (key === "sg") {
      if (h === "ppt") return from("ppt"); if (h === "sg") return from("sg");
      if (max == null) return from("sg");
      if (max < 1.1) return from("sg");
      if (min > 2) return from("ppt");
      return { unit: "sg", ask: true };
    }
    return from("");
  }
  const UNIT_OPTS = {
    temp: [["F", "°F"], ["C", "°C"]],
    kh: [["deg", "dKH"], ["ppm", "ppm (mg/L)"]], gh: [["deg", "dGH"], ["ppm", "ppm (mg/L)"]],
    alk: [["deg", "dKH"], ["ppm", "ppm (mg/L)"], ["meq", "meq/L"]],
    sg: [["sg", "Specific Gravity (1.025)"], ["ppt", "ppt (35)"]],
  };
  // the questions for a mapping (kept answers stay): [{id, label, options, value, hint}]
  function questions(an, mapping, answers = {}, opts = {}) {
    const qs = [];
    const sheetRows = (opts.rows || []).slice(an.header + 1);
    const colOf = (t) => an.cols.findIndex((c, k) => mapping[k] === t);
    const dc = colOf("date");
    if (dc >= 0) {
      const o = dateOrder(an.cols[dc].vals);
      const vals = an.cols[dc].vals;
      if (vals.some((v) => { const p = dateParts(v); return p && p.y == null; })) {
        const now = opts.now || Date.now(), y0 = new Date(now).getFullYear(), def = yearlessDefault(vals, answers.dates || o.order, now);
        const years = [...new Set([y0, y0 - 1, y0 - 2, y0 - 3, def])].sort((a, b) => b - a);
        qs.push({ id: "year", label: "These Dates Have No Year: The First One Is In", options: years.map((y) => [String(y), String(y)]), value: answers.year != null ? String(answers.year) : String(def) });
      }
      if (o.ask) qs.push({ id: "dates", label: o.mixed ? "These Dates Mix Both Orders: Read Them As" : `Dates Like ${an.cols[dc].vals.find((v) => dateParts(v) && dateParts(v).kind === "ab") || "03/04/2026"} Are`, options: [["mdy", "Month/Day/Year (US)"], ["dmy", "Day/Month/Year"]], value: answers.dates || o.order });
    }
    const unitQ = (key, heading, vals, units, id) => {
      const u = unitOf(key, heading, vals, units, an.dc);
      if (u.ask && UNIT_OPTS[key]) qs.push({ id, label: `${WP[key].n}${heading && normHead(heading) !== WP[key].n.toLowerCase() ? ` ("${heading}")` : ""} Is In`, options: UNIT_OPTS[key], value: answers[id] || u.unit });
    };
    an.cols.forEach((c, k) => { const t = mapping[k]; if (/^wp:(temp|kh|gh|alk|sg)$/.test(t)) unitQ(t.slice(3), c.heading, c.vals, [], unitId(c)); });
    // long layout: per parameter, from its rows' values and unit cells
    const pc = colOf("param"), vc = colOf("value"), uc = colOf("unit");
    if (pc >= 0 && vc >= 0) {
      const by = {};
      for (const r of sheetRows) { const p = matchHeading(r[an.cols[pc].i]); const key = /^wp:/.test(p.to) ? p.to.slice(3) : null; if (!key || !UNIT_OPTS[key]) continue; (by[key] = by[key] || { vals: [], units: [] }).vals.push(str(r[an.cols[vc].i])); by[key].units.push(uc >= 0 ? unitHint(r[an.cols[uc].i]) : unitHint(r[an.cols[vc].i]) || p.unit); }
      for (const key of Object.keys(by)) unitQ(key, "", by[key].vals.slice(0, 400), by[key].units.slice(0, 400), `unit:${key}`);
    }
    if (colOf("date") < 0 && an.icp) qs.push({ id: "sampledate", kind: "date", label: "Sample Date", value: answers.sampledate || sampleDate(opts.rows || [], an.header) || todayStr(opts.now || Date.now()) });
    if (colOf("tank") < 0 && !opts.sheetTanks) qs.push({ id: "tank", kind: "tank", label: "Which tank is this file for?", value: answers.tank != null ? answers.tank : defaultTank(opts.fileName || an.name, opts.tanks || []) });
    return qs;
  }
  // a lab report's date from its title rows ("Sample Date: 01.12.2026", "Analysis 2026-12-01"): YYYY-MM-DD or ""
  function sampleDate(rows, header) {
    for (let i = 0; i < Math.min(header, 15); i++) for (const cell of rows[i] || []) {
      const m = /(\d{4}-\d{2}-\d{2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|[A-Za-z]{3,9}\.? \d{1,2},? \d{4}|\d{1,2} [A-Za-z]{3,9}\.? \d{4})/.exec(str(cell));
      if (!m) continue;
      const rd = readDate(m[1], /^\d{1,2}\.\d/.test(m[1]) ? "dmy" : "mdy") || readDate(m[1], "dmy");
      if (rd && rd.date) return rd.date;
    }
    return "";
  }
  // a tank name from the file name: "29g-water-log.csv" → "29g Water Log"; one of the phone's tanks when it names one
  function defaultTank(fileName, tanks) {
    const base = str(fileName).replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[_]+/g, " ").replace(/\s*-\s*/g, " ").replace(/\b(export|log|logs|water ?tests?|tests?|params|parameters|data|sheet\d*|copy|final|\(\d+\))\b/gi, " ").replace(/\s+/g, " ").trim();
    const hit = tanks.find((t) => str(t.name).toLowerCase() === base.toLowerCase());
    if (hit) return hit.name;
    if (tanks.length === 1 && !base) return tanks[0].name;
    return titleName(base) || (tanks[0] ? tanks[0].name : "My Tank");
  }

  // ---------- the plan: every row read into entries ----------
  // cyrb53: a short, stable hash of a row's content (the import key)
  function hash(s) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  const rowKey = (cells, tankLabel) => hash(`${str(tankLabel).trim().toLowerCase()}\u241f${cells.map((c) => str(c).trim().replace(/\s+/g, " ")).join("\u241f").replace(/(\u241f)+$/, "")}`);
  // convert a value to its stored unit; null when it can't be a real reading
  function toStored(key, v, unit) {
    let x = v;
    if (key === "temp" && unit === "C") x = round(v * 9 / 5 + 32, 1);
    else if ((key === "kh" || key === "gh" || key === "alk") && unit === "ppm") x = round(v / PPM_PER_DEG, 1);
    else if (key === "alk" && unit === "meq") x = round(v * MEQ_TO_DKH, 1);
    else if (key === "sg" && unit === "ppt") x = round(1 + v * 0.000753, 4); // 35 ppt ≈ 1.0264 at 25 °C
    else if (unit === "ppb") x = round(v / 1000, 4);
    const r = RANGE[key];
    if (r && (x < r[0] || x > r[1])) return null;
    return x;
  }
  const fmtVal = (key, v) => { const p = WP[key]; const u = p ? p.u : ""; return `${p ? p.n : key} ${v}${u ? (u === "°F" ? "°F" : ` ${u}`) : ""}`; };
  const fmtDate = (d) => { const [y, m, dd] = d.split("-").map(Number); return `${MON[m - 1]} ${dd}, ${y}`; };
  const todayStr = (now) => { const t = new Date(now); return ymd(t.getFullYear(), t.getMonth() + 1, t.getDate()); };
  const addDays = (d, n) => { const [y, m, dd] = d.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, dd + n)); return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  // sheets: [{sheet, an, mapping}] (one per sheet imported); answers: the questions' values; ctx: {tanks: [{id, name, volume,
  // volumeUnit}], keys: Set of import keys already on the phone, now, onProgress(done, total), chunk}
  async function plan(parts, answers = {}, ctx = {}) {
    const now = ctx.now || Date.now(), today = todayStr(now), tomorrow = addDays(today, 1);
    const keys = ctx.keys instanceof Set ? ctx.keys : new Set(ctx.keys || []);
    const seen = new Map(); // a key's count in this file: the 2nd identical row is "#2", so repeats in one file all come in
    const out = { entries: [], skipped: [], problems: [], dupes: 0, empty: 0, tanks: new Map(), counts: { test: 0, wc: 0, topoff: 0, feed: 0, note: 0, added: 0, expense: 0 }, rows: 0, datedToday: 0, readings: 0, skippedCols: 0, icp: "" };
    const total = parts.reduce((n, p) => n + Math.max(0, p.sheet.rows.length - p.an.header - 1), 0);
    let done = 0, sinceTick = 0;
    const chunk = ctx.chunk || 500;
    // a custom value's key on this tank: the one its custom value of that name already has (a renamed value keeps its key,
    // so "Copper" may be c_copper_2 there), else the name's own key, made unique when another value holds it (R9)
    const ckey = (label, nm) => {
      const wp = (tankRec(label).tankObj || {}).wp || [], by = wp.find((x) => x.name.trim().toLowerCase() === str(nm).trim().toLowerCase());
      if (by) return by.k;
      let k = customKey(nm); for (let n = 2; wp.some((x) => x.k === k) && n < 100; n++) k = `${customKey(nm)}_${n}`;
      return k;
    };
    const tankRec = (label) => {
      const k = str(label).trim().toLowerCase();
      if (!out.tanks.has(k)) {
        const ex = (ctx.tanks || []).find((t) => str(t.name).trim().toLowerCase() === k) || null;
        // the labels this tank's earlier imports were keyed by (importTank: its name then, or the file's Tank cell), so a
        // tank renamed since still finds them as duplicates
        const al = ex && ctx.labels && ctx.labels.get(ex.id);
        out.tanks.set(k, { label: str(label).trim(), existing: ex ? ex.id : null, entries: 0, params: new Map(), firstDate: "", tankObj: ex, aliases: al ? [...al].filter((x) => x !== k) : [] });
      }
      return out.tanks.get(k);
    };
    // an entry's import key: what it says (tank, day, time, kind and its values), not how the file wrote it, so an updated
    // copy of the file (a value changed, rows added, ISO dates instead of M/D/Y) brings in only what's new
    const keyBase = (lbl, date, time, kind, content) => `imp-${hash(`${lbl}\u241f${date}\u241f${time == null ? "" : time}\u241f${kind}\u241f${content}`)}`;
    const dupKeys = new Set(); // keys found on the phone under one of the tank's earlier labels
    const keyOf = (tankLabel, date, time, kind, content) => {
      const lbl = str(tankLabel).trim().toLowerCase(), base = keyBase(lbl, date, time, kind, content);
      const n = (seen.get(base) || 0) + 1; seen.set(base, n);
      const sfx = n === 1 ? "" : `~${n}`, key = base + sfx;
      const tr = lbl ? out.tanks.get(lbl) : null;
      if (tr && tr.aliases.length && !keys.has(key) && tr.aliases.some((a) => keys.has(keyBase(a, date, time, kind, content) + sfx))) dupKeys.add(key);
      return key;
    };
    const isDup = (key) => keys.has(key) || dupKeys.has(key);
    // every water test the file has (already imported ones too), for One Per Hour / One Per Day below
    const cands = [];
    const valsKey = (vals) => Object.keys(vals).sort().map((k) => `${k}=${vals[k]}`).join(",");
    const prefix = parts.length > 1 ? (p) => `${p.sheet.name} ` : () => "";
    for (const part of parts) {
      const { sheet, an, mapping } = part;
      const col = (t) => { const k = mapping.findIndex((x) => x === t); return k >= 0 ? an.cols[k].i : -1; };
      const cols = an.cols.map((c, k) => ({ ...c, to: mapping[k] }));
      // Siphon's own Full Log: its readings are the columns after Unit (never Count, Percent, Price, Fee or Amount)
      const siphonReadCols = an.siphonLog ? cols.filter((c, k) => k >= SIPHON_LOG_HEAD.length && !["time", "top off gallons", "inches", "note"].includes(c.heading.trim().toLowerCase()) && (/^wp:/.test(c.to) || c.to === "custom")) : [];
      // decimal commas, per column: the file's (a semicolon file, or "7,2" all through it), or a column whose commas all
      // read as decimals ("0,25") with no "7.2" and no thousands ("1,200") in it. readValue only reads a comma as a
      // decimal point when the cell has one ("1.025" stays 1.025)
      const dcCol = {};
      // (a money sign in front, "€12,50", is left out of the check: a Price column follows the same rule, R8)
      const noCur = (v) => String(v).replace(/^\s*[$£€]\s*/, "");
      // (a whole-number column, Qty or Count, has no comma of its own: it follows the file's, so "1.000" beside a "12,50" Price
      // is 1,000, never 1 without a word, R9)
      const countDc = () => { const cc = col("count"); return cc >= 0 && (dcCol[cc] || cols.some((c) => dcCol[c.i] && c.to !== "count")); };
      for (const c of cols) { const vals = c.vals.map(noCur), withC = vals.filter((v) => /\d,\d/.test(v)); dcCol[c.i] = !!an.dc || (withC.length > 0 && withC.every((v) => /^[<>~]?\s*\d+,\d{1,2}(\s*[a-z%°]*)?$/i.test(v)) && !vals.some((v) => /^\d+\.\d+/.test(v))); }
      const dIdx = col("date"), tIdx = col("time"), tankIdx = col("tank");
      const dVals = dIdx >= 0 ? an.cols[mapping.indexOf("date")].vals : [];
      const order = answers.dates || (dIdx >= 0 ? dateOrder(dVals).order : "mdy");
      const yearBase = answers.year != null ? +answers.year : yearlessDefault(dVals, order, now);
      const unitFor = {};
      cols.forEach((c) => { if (/^wp:/.test(c.to)) { const key = c.to.slice(3); unitFor[c.i] = answers[unitId(c)] || unitOf(key, c.heading, c.vals, [], an.dc).unit; } });
      const fixedTank = tankIdx < 0 ? str(part.tank != null ? part.tank : answers.tank).trim() : "";
      // columns with something in them that were skipped (said in the summary), and an ICP lab file (Siphon Pro)
      out.skippedCols = Math.max(out.skippedCols, cols.filter((c) => c.to === "skip" && c.vals.length).length);
      if (an.icp) out.icp = an.icp;
      const sDate = dIdx < 0 && /^\d{4}-\d{2}-\d{2}$/.test(str(answers.sampledate)) ? answers.sampledate : null; // a lab report's one date
      const layout = layoutOf(an.cols, mapping);
      const rows = sheet.rows;
      const headKey = (r) => (r || []).map((c) => str(c).trim().toLowerCase()).join("\u241f").replace(/(\u241f)+$/, "");
      const headerKeys = new Set([headKey(rows[an.header])].concat(an.header2 != null ? [headKey(rows[an.header2])] : []));
      const isHeader = (r) => headerKeys.has(headKey(r));
      const single = (r) => { const f = (r || []).map((c) => str(c).trim()).filter(Boolean); return f.length === 1 && !dateParts(f[0]) && !/^[-\d\s.,%$<>~]+$/.test(f[0]) && f[0].length <= 60 ? f[0] : null; };
      // a file of tank blocks (a tank's name on its own row, its headings again, its rows): each block is that tank
      const blocks = tankIdx < 0 && rows.slice(an.header + 1).some(isHeader);
      let sectionTank = blocks && an.header > 0 && single(rows[an.firstHeader - 1]) ? single(rows[an.firstHeader - 1]) : "";
      let lastTank = "", lastDate = null, yState = { last: null, add: 0 };
      const groups = new Map(); // long layout: (tank, date, time) → test entry
      const slotOf = new Map(); // long layout: (tank, date, time, parameter) → the next test it goes in (no rescans)
      // a file of tank blocks: the next filled row after each row (worked out once, so a long file stays linear)
      let nextFilled = null;
      if (blocks) { nextFilled = new Int32Array(rows.length + 1).fill(-1); for (let k = rows.length - 1; k >= 0; k--) nextFilled[k] = filled(rows[k + 1] || []) ? k + 1 : nextFilled[k + 1]; }
      for (let r = an.header + 1; r < rows.length; r++) {
        done++; sinceTick++;
        if (sinceTick >= chunk) { sinceTick = 0; if (ctx.onProgress) ctx.onProgress(done, total); await tick(); }
        const cells = rows[r] || [];
        if (!filled(cells)) continue;
        if (isHeader(cells)) continue; // the headings again (a printed sheet, a new block)
        if (blocks) { const nm = single(cells); const nf = nm ? nextFilled[r] : -1; if (nf >= 0 && isHeader(rows[nf])) { sectionTank = nm; lastTank = ""; lastDate = null; continue; } }
        const rowNo = `${prefix(part)}${r + 1}`;
        out.rows++;
        const skip = (reason) => out.skipped.push({ row: rowNo, reason });
        const problem = (c, v, why, left) => out.problems.push({ row: rowNo, reason: `${c} "${str(v).slice(0, 20)}" ${why} (${left || "Left Out"})` });
        // tank (a blank cell repeats the one above: sheets often leave repeats blank)
        let tankLabel = sectionTank || fixedTank;
        if (tankIdx >= 0) { const v = str(cells[tankIdx]).trim(); if (v) lastTank = v; tankLabel = v || lastTank; }
        // date and time (a blank date repeats the one above, as merged cells do)
        let date = null, time = null;
        if (dIdx >= 0) {
          const raw = str(cells[dIdx]).trim();
          if (raw) {
            const p0 = dateParts(raw);
            let y = null;
            if (p0 && p0.y == null) { // no year: from the answer, a year on when the months go round (Dec → Jan)
              const mo = p0.kind === "ab" ? (order === "dmy" ? p0.b : p0.a) : p0.m, dd = p0.kind === "ab" ? (order === "dmy" ? p0.a : p0.b) : p0.d;
              const md = mo * 100 + dd;
              if (yState.last != null && md < yState.last - 300) yState.add++;
              yState.last = md; y = yearBase + yState.add;
            }
            const rd = readDate(raw, order, y);
            if (!rd) { skip(`Can't Read The Date "${raw.slice(0, 30)}"`); continue; }
            date = rd.date; time = rd.time;
          } else if (lastDate) { date = lastDate.date; time = lastDate.time; }
        }
        if (sDate) date = sDate;
        // (a Time cell that can't be read is listed, never dropped without a word: R8)
        let badTime = null;
        if (tIdx >= 0 && str(cells[tIdx]).trim()) { const tm = readTime(cells[tIdx]); if (tm != null) time = tm; else badTime = cells[tIdx]; }
        if (dIdx >= 0 && str(cells[dIdx]).trim()) lastDate = { date, time };
        const valuesFilled = cols.some((c) => c.i !== dIdx && c.i !== tIdx && c.i !== tankIdx && c.to !== "skip" && str(cells[c.i]).trim());
        if (!valuesFilled) { out.empty++; continue; } // a date with nothing else: a template row not filled in yet
        if (date && date > tomorrow) { skip(`Date Is In The Future (${fmtDate(date)})`); continue; }
        if (date && date < "1990-01-01") { skip(`Date Is Before 1990 (${fmtDate(date)})`); continue; }
        if (badTime != null) problem("Time", badTime, "Isn't A Time", "Saved Without A Time");
        const notes = [];
        const noteCols = cols.filter((x) => x.to === "note");
        noteCols.forEach((c) => { const v = str(cells[c.i]).trim(); if (v) notes.push(/^(notes?|comments?|remarks|memo|journal|observations|details|description)$/i.test(normHead(c.heading)) || noteCols.length === 1 ? v : `${c.heading}: ${v}`); });
        const note = notes.join(" · ").slice(0, 1000);
        const made = [];
        const push = (e) => { made.push(e); };
        // Siphon's own Full Log (E1 #1): its Type column says what each row is. Tests, water changes, top offs, feeds and
        // purchases come back as themselves; every other kind (Added, Sale, Loss, Dose...) as a note that says all its columns,
        // so a phone that already has the tanks never counts livestock or money twice, and Percent / Fee are never readings
        if (an.siphonLog) {
          if (!date) { skip("No Date"); continue; }
          siphonRow();
          if (!made.length) { skip("Nothing To Import In This Row"); continue; }
          finishRow(); continue;
        }
        // purchases (a row with an item and a price)
        const ic = col("item"), pc = col("price");
        if (pc >= 0 && str(cells[pc]).trim() && (ic < 0 || !str(cells[ic]).trim()) && layout !== "purchases") problem("Price", cells[pc], ic < 0 ? "Has No Item Column" : "Has No Item");
        if (layout === "purchases" || (ic >= 0 && pc >= 0 && str(cells[pc]).trim() && str(cells[ic]).trim())) {
          // the Price column follows its decimal comma, as the other number columns ("12,50", "1.234,50"; R8); more than 2
          // decimals ("$5.999") isn't a price, as in the forms (never rounded without a word)
          const item = str(cells[ic]).trim(), prTxt = str(cells[pc]).replace(/[$£€]/g, "").trim(), pr = readValue(prTxt, dcCol[pc]);
          const cents = pr.v != null && !pr.range && !/[.,]\d{3,}\s*$/.test(dcCol[pc] ? prTxt.replace(/\.(?=\d{3}(?!\d))/g, "") : prTxt.replace(/,(?=\d{3}(?!\d))/g, ""));
          if (!item) { skip("No Item Name"); continue; }
          if (pr.v == null || pr.v < 0 || pr.v > 1e6 || !cents) { const why = pr.v != null && !cents ? "Has More Than 2 Decimals" : "Isn't A Price"; if (layout === "purchases") { skip(`Can't Read The Price "${str(cells[pc]).slice(0, 20)}"`); continue; } problem("Price", cells[pc], why, "Purchase Left Out"); }
          else if (!date) { skip("No Date"); continue; }
          else {
            const qn = col("count") >= 0 ? readValue(cells[col("count")], countDc(), true) : { none: true };
            // a Qty that can't be a count is listed, never dropped without a word (R6; the purchase is kept without it)
            if (!qn.none && !(qn.v > 0 && Number.isInteger(qn.v) && qn.v <= 100000)) problem("Qty", cells[col("count")], "Isn't A Whole Number From 1 To 100,000");
            const catRaw = col("cat") >= 0 ? str(cells[col("cat")]).trim() : "";
            const cat = EXP_CATS.find((c) => c.toLowerCase() === catRaw.toLowerCase() || c.toLowerCase().replace(/s$/, "") === catRaw.toLowerCase().replace(/s$/, "")) || (catRaw ? "Other" : "Supplies");
            const seller = col("seller") >= 0 ? str(cells[col("seller")]).trim() : "";
            const args = { type: "expense", what: item.slice(0, 200), price: round(pr.v, 2), cat, ...(qn.v > 0 && Number.isInteger(qn.v) && qn.v <= 100000 ? { count: qn.v } : {}) };
            push({ kind: "expense", args, content: `${item.toLowerCase()}|${args.price}|${args.count || ""}`, extra: { ...(seller ? { seller: seller.slice(0, 200) } : {}), ...(catRaw && cat === "Other" && catRaw.toLowerCase() !== "other" ? { note: `Category: ${catRaw}` } : {}) } });
          }
          if (layout === "purchases") { if (note && made.length) made[0].note = note; finishRow(); continue; }
        }
        // livestock (a name and a count); no date: dated today, said in the preview
        if (layout === "livestock" || (col("live") >= 0 && str(cells[col("live")]).trim())) {
          const name = str(cells[col("live")]).trim();
          const qn = col("count") >= 0 ? readValue(cells[col("count")], countDc(), true) : { none: true };
          if (!name) { skip("No Livestock Name"); continue; }
          if (qn.v == null || qn.v < 0 || !Number.isInteger(qn.v) || qn.v > 100000) { if (layout === "livestock") { skip(qn.none ? `No Count For ${name.slice(0, 30)}` : `Can't Read The Count "${str(cells[col("count")]).slice(0, 20)}"`); continue; } problem("Count", cells[col("count")], "Isn't A Whole Number"); }
          else if (qn.v > 0) push({ kind: "added", args: { type: "added", what: titleName(name).slice(0, 200), count: qn.v }, content: `${titleName(name).toLowerCase()}|${qn.v}`, liveRow: true });
          if (layout === "livestock") {
            if (!tankLabel) { skip("No Tank"); continue; }
            if (!date) { date = today; out.datedToday++; }
            if (note && made.length) made[0].note = note;
            finishRow(); continue;
          }
        }
        if (layout === "long") {
          const pcol = col("param"), vc = col("value"), uc = col("unit");
          const pname = str(cells[pcol]).trim(), rawV = str(cells[vc]).trim();
          if (!pname) { skip("No Parameter Name"); continue; }
          const m = matchHeading(pname);
          if (["wc", "wcgal", "topoff", "fed", "note"].includes(m.to)) {
            // "Water Change | 25" in a one-value-per-row file
            if (!date) { skip("No Date"); continue; }
            if (!tankLabel) { skip("No Tank"); continue; }
            rowEntries(m.to, rawV, (uc >= 0 ? unitHint(cells[uc]) : "") || m.unit || unitHint(rawV), pname, dcCol[vc]);
            if (note && made.length) made[0].note = note;
            finishRow(); continue;
          }
          const el = an.icp === "long" ? elemOf(pname) : null; // ICP: the element by symbol or name, first
          const key = el ? el.wp : /^wp:/.test(m.to) ? m.to.slice(3) : null;
          const rv = readValue(rawV, dcCol[vc]);
          if (rv.none) { out.empty++; continue; }
          if (rv.v == null) { skip(`${pname.slice(0, 30)} "${rawV.slice(0, 20)}" Isn't A Number`); continue; }
          if (!date) { skip("No Date"); continue; }
          if (!tankLabel) { skip("No Tank"); continue; }
          if (an.icp && rv.lt) { problem(pname, rawV, "Is Under What The Lab Can Measure"); continue; }
          const unit = (uc >= 0 ? unitHint(cells[uc]) : "") || rv.unit || m.unit || "";
          let k, v;
          if (key) { const u = !UNIT_OPTS[key] ? unit : answers[`unit:${key}`] && !unit ? answers[`unit:${key}`] : unit ? normUnit(key, unit) : unitOf(key, "", [rawV], [unit], an.dc).unit; v = toStored(key, rv.v, u); k = key; if (v == null) { skip(`${WP[key].n} ${rawV} Is Not Possible`); continue; } }
          else if (el) { k = ckey(tankLabel, el.name); v = toIcp(rv.v, unit, el.unit); tankRec(tankLabel).params.set(k, { k, name: el.name, unit: el.unit }); }
          else { const nm = m.name || cleanCustomName(pname); k = ckey(tankLabel, nm); v = rv.v; tankRec(tankLabel).params.set(k, { k, name: nm, unit: (uc >= 0 ? str(cells[uc]).trim() : "").slice(0, 12) }); }
          // one test per tank, day and time; the same value twice that day (no time to tell them apart) is a second test
          const gk0 = `${tankLabel.toLowerCase()}\u241f${date}\u241f${time == null ? "" : time}`;
          const sk = `${gk0}\u241f${k}`, n = slotOf.get(sk) || 0;
          slotOf.set(sk, n + 1);
          let g = groups.get(`${gk0}\u241f${n}`);
          if (!g) { g = { tankLabel, date, time, vals: Object.create(null), rowNos: [], notes: "" }; groups.set(`${gk0}\u241f${n}`, g); }
          g.vals[k] = v; g.rowNos.push(rowNo); if (key) tankRec(tankLabel).params.set(k, { k });
          if (note) g.notes = (g.notes ? `${g.notes} · ` : "") + note;
          continue;
        }
        // one row per test: each value column, then water change, fed
        if (!date) { if (made.length && made.every((e) => e.kind === "expense")) { skip("No Date"); continue; } skip(dIdx >= 0 ? "No Date" : "No Date Column: Pick Which Column Is The Date"); continue; }
        if (!tankLabel) { if (made.length && made.every((e) => e.kind === "expense")) { if (note) made[0].note = note; finishRow(); continue; } skip("No Tank"); continue; }
        const vals = {};
        // a Tank Size must say a size (a number above 0: "75", "40g Breeder", "24x12x16"); "abc", "🐟", "-5 gal" are listed (R6)
        // a decimal comma ("1,5 gal") is saved with a point, so the card reads it (R8); a size the card's one size reader
        // (ARC.rawTankGal, in the app) can't read is listed
        for (const c of cols) if (c.to === "size") {
          let raw = str(cells[c.i]).trim().slice(0, 100); if (!raw) continue;
          if (dcCol[c.i] || !/\d,\d{3}(?!\d)/.test(raw)) raw = raw.replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2");
          const rg = typeof self !== "undefined" && self.ARC && self.ARC.rawTankGal;
          if (!okSize(raw) || (rg && !(rg({ size: raw }) > 0))) { problem("Tank Size", raw, "Isn't A Size"); continue; }
          if (!tankRec(tankLabel).size) tankRec(tankLabel).size = raw;
        }
        readInto(vals, cols);
        function readInto(vals, list) { for (const c of list) {
          const raw = str(cells[c.i]).trim();
          if (!raw) continue;
          if (/^wp:/.test(c.to)) {
            const key = c.to.slice(3), rv = readValue(raw, dcCol[c.i]);
            if (rv.none) continue;
            if (rv.v == null) { problem(WP[key].n, raw, "Isn't A Number"); continue; }
            const v = toStored(key, rv.v, rv.unit && UNIT_OPTS[key] ? normUnit(key, rv.unit) : UNIT_OPTS[key] ? unitFor[c.i] : rv.unit || unitHint(c.heading));
            if (v == null) { problem(WP[key].n, raw, "Is Not Possible"); continue; }
            vals[key] = v; tankRec(tankLabel).params.set(key, { k: key });
          } else if (c.to === "custom") {
            const rv = readValue(raw, dcCol[c.i]);
            if (rv.none) continue;
            if (rv.v == null) { problem(c.name || c.heading, raw, "Isn't A Number"); continue; }
            const nm = c.name || cleanCustomName(c.heading), k = ckey(tankLabel, nm);
            if (c.icpUnit) {
              if (rv.lt) { problem(nm, raw, "Is Under What The Lab Can Measure"); continue; }
              vals[k] = toIcp(rv.v, rv.unit || unitHint(c.heading), c.icpUnit); tankRec(tankLabel).params.set(k, { k, name: nm, unit: c.icpUnit }); continue;
            }
            vals[k] = rv.unit === "ppb" ? round(rv.v / 1000, 4) : rv.v;
            tankRec(tankLabel).params.set(k, { k, name: nm, unit: unitWord(c.heading) });
          }
        } }
        if (Object.keys(vals).length) push({ kind: "test", args: { type: "test" }, vals, content: valsKey(vals) });
        for (const c of cols) if (["wc", "wcgal", "topoff", "fed"].includes(c.to) && str(cells[c.i]).trim()) rowEntries(c.to, str(cells[c.i]).trim(), c.to === "wcgal" || c.to === "topoff" ? (unitHint(c.heading) === "L" ? "L" : "gal") : unitHint(c.heading), c.heading, dcCol[c.i]);
        // a Top Off's inches (test3113): beside the row's Top Off gallons, or a top off of their own (its gallons worked out when read)
        for (const c of cols) if (c.to === "topoffin" && str(cells[c.i]).trim()) {
          const rv = readValue(str(cells[c.i]).trim(), dcCol[c.i]); // (the column's decimal comma, as the test columns: R7)
          if (rv.err && /\d,\d/.test(str(cells[c.i]))) { problem(c.heading, cells[c.i], "Use A Period For Decimals (3.5)"); continue; }
          // the same limits as Log Something (R6): more than 0, up to 100 in (the tank's own height is checked below)
          if (rv.none || FALSE_WORDS.test(str(cells[c.i]).trim())) continue;
          if (rv.v == null) { problem(c.heading, cells[c.i], "Isn't A Number"); continue; }
          if (rv.v === 0) continue;
          if (!(rv.v > 0 && rv.v <= 100)) { problem(c.heading, cells[c.i], rv.v < 0 ? "Can't Be Negative" : "Is More Than 100 In"); continue; }
          const inch = round(rv.v, 2), e = made.find((x) => x.kind === "topoff");
          // (gallons and inches both filled in: both kept as typed, as Siphon's own Log CSV writes them, test3113. A "1" there is
          // a tick to the gallons column alone, but beside inches it is 1 gallon, never dropped without a word, R9; gallons the
          // tank's size says are far from those inches are listed below)
          const gc = cols.find((x) => x.to === "topoff"), graw = gc ? str(cells[gc.i]).trim() : "", gv = graw && /^\d/.test(graw) ? readValue(graw, dcCol[gc.i]) : { v: null };
          if (e && !(e.extra && e.extra.gal > 0) && gv.v > 0 && !gv.range) { const L = unitHint(gc.heading) === "L", g = round(L ? gv.v / 3.785 : gv.v, 2); if (g <= 100000) e.extra = { ...(e.extra || {}), gal: g }; }
          if (e) { e.extra = { ...(e.extra || {}), in: inch }; e.content = `${e.content || ""}|${inch}in`; }
          else push({ kind: "topoff", args: { type: "topoff" }, extra: { in: inch }, content: `${inch}in` });
        }
        // Water Change (%) and Water Change (Gallons) both filled in: one water change, the percent's; the gallons are checked
        // against the tank below and listed when they disagree (R9: never two water changes from one row)
        { const wp = made.find((x) => x.kind === "wc" && x.args && x.args.pct > 0), wg = made.find((x) => x.kind === "wc" && x.gal > 0);
          if (wp && wg) { made.splice(made.indexOf(wg), 1); const gc = cols.find((x) => x.to === "wcgal"); wp.galAlso = { gal: wg.gal, raw: wg.ownNote || `${wg.gal} gal`, heading: gc ? gc.heading : "Water Change (Gallons)" }; } }
        if (!made.length && note) push({ kind: "note", args: { type: "note" }, content: note.toLowerCase() });
        if (!made.length) { skip(out.problems.length && out.problems[out.problems.length - 1].row === rowNo ? "Nothing Readable In This Row" : "Nothing To Import In This Row"); continue; }
        if (note) made[0].note = note;
        finishRow();

        function siphonRow() {
          const cell = (h) => { const c = cols.find((x) => x.heading.trim().toLowerCase() === h); return c ? str(cells[c.i]).trim() : ""; };
          const type = cell("type"), kind = SIPHON_LOG_KIND[type.toLowerCase()] || "";
          // the Note, and any other cell past the first columns that this row's kind doesn't read (a reading column on a
          // note row, a column added by hand): kept in the note as "Heading: text", never dropped without a word
          const stray = cols.filter((c, k) => k >= SIPHON_LOG_HEAD.length && !["note", "time", "top off gallons", "inches"].includes(c.heading.trim().toLowerCase()) && !(kind === "test" && siphonReadCols.includes(c)) && str(cells[c.i]).trim()).map((c) => `${c.heading}: ${str(cells[c.i]).trim()}`);
          const own = [cell("note"), ...stray].filter(Boolean).join(" · ").slice(0, 1000);
          const what = cell("what"), num = (h) => { const v = cell(h); if (!v) return null; const rv = readValue(v.replace(/[$£€]/g, ""), false); return rv.v != null && !rv.range ? rv.v : null; };
          const noteOf = () => {
            const b = [type || "Entry", what, cell("count")];
            if (cell("percent")) b.push(`${cell("percent")}%`);
            if (cell("price")) b.push(`$${cell("price")}`);
            if (cell("fee")) b.push(`Fee $${cell("fee")}`);
            if (cell("buyer")) b.push(`Buyer: ${cell("buyer")}`);
            b.push(cell("platform"));
            if (cell("from")) b.push(`From: ${cell("from")}`);
            b.push(cell("category"));
            if (cell("amount")) b.push(`${cell("amount")}${cell("unit") ? ` ${cell("unit")}` : ""}`);
            b.push(own);
            return b.filter(Boolean).join(" · ").slice(0, 1000);
          };
          const asNote = () => { const n = noteOf(); push({ kind: "note", args: { type: "note" }, ownNote: n, content: n.toLowerCase() }); };
          if (kind === "test") {
            const vals = {}; readInto(vals, siphonReadCols);
            if (Object.keys(vals).length) { push({ kind: "test", args: { type: "test" }, vals, content: valsKey(vals), note: own }); return; }
          } else if (kind === "wc") {
            const pct = num("percent");
            push({ kind: "wc", args: { type: "wc", ...(pct >= 1 && pct <= 100 ? { pct: Math.round(pct) } : {}) }, content: pct >= 1 && pct <= 100 ? `${Math.round(pct)}` : "", note: own });
            return;
          } else if (kind === "topoff") {
            const g = num("top off gallons"), inch = num("inches"), extra = { ...(g > 0 && g <= 100000 ? { gal: round(g, 2) } : {}), ...(inch > 0 && inch <= 100 ? { in: round(inch, 2) } : {}) };
            push({ kind: "topoff", args: { type: "topoff" }, extra, content: `${extra.gal || ""}gal|${extra.in || ""}in`, note: own });
            return;
          } else if (kind === "feed") {
            push({ kind: "feed", args: { type: "feed", ...(what ? { what: what.slice(0, 200) } : {}) }, content: what.toLowerCase(), note: own });
            return;
          } else if (type.toLowerCase() === "note" && (what || own)) {
            push({ kind: "note", args: { type: "note", ...(what ? { what: what.slice(0, 200) } : {}) }, content: `${what}|${own}`.toLowerCase(), note: own });
            return;
          } else if (kind === "expense") {
            const pr = num("price"), qn = num("count"), catRaw = cell("category"), from = cell("from");
            if (what && pr != null && pr >= 0 && pr <= 1e6) {
              const cat = EXP_CATS.find((c) => c.toLowerCase() === catRaw.toLowerCase()) || (catRaw ? "Other" : "Supplies");
              const args = { type: "expense", what: what.slice(0, 200), price: round(pr, 2), cat, ...(qn > 0 && Number.isInteger(qn) && qn <= 100000 ? { count: qn } : {}) };
              push({ kind: "expense", args, content: `${what.toLowerCase()}|${args.price}|${args.count || ""}`, extra: { ...(from ? { seller: from.slice(0, 200) } : {}) }, note: own });
              return;
            }
          }
          asNote();
        }
        function rowEntries(to, raw, unit, heading, dc) {
          if (to === "note") { if (raw) push({ kind: "note", args: { type: "note" }, ownNote: `${heading}: ${raw}`, content: `${heading}: ${raw}`.toLowerCase() }); return; }
          if (to === "fed") {
            if (FALSE_WORDS.test(raw)) return;
            const food = TRUE_WORDS.test(raw) ? "" : raw;
            push({ kind: "feed", args: { type: "feed", ...(food ? { what: food.slice(0, 200) } : {}) }, content: food.toLowerCase() });
            return;
          }
          if (FALSE_WORDS.test(raw)) return;
          // gallons, inches and percents follow the column's decimal comma, as the test columns do; any other comma ("5,5" in a
          // file that uses periods) is listed, never kept silently as a note (R7, the comma rule)
          const rv = readValue(raw, dc);
          if (rv.err && /\d,\d/.test(raw)) { problem(heading, raw, "Use A Period For Decimals (3.5)"); return; }
          if (to === "topoff") {
            // gallons (or liters, made gallons) added; a tick is a top off with no amount; words are its note
            if (TRUE_WORDS.test(raw) || /^top(ped)?[ -]?off$/i.test(raw)) { push({ kind: "topoff", args: { type: "topoff" }, content: "" }); return; }
            if (rv.v != null) {
              const L = rv.unit === "L" || (rv.unit !== "gal" && unit === "L"), gal = round(L ? rv.v / 3.785 : rv.v, 2);
              // fish_log's own limits, listed here instead of stopping the whole import at the save (R6)
              if (gal < 0) { problem(heading, raw, "Can't Be Negative"); return; }
              if (gal > 100000) { problem(heading, raw, "Is More Than 100,000 Gal"); return; }
              if (gal > 0) push({ kind: "topoff", args: { type: "topoff" }, extra: { gal }, ...(L ? { ownNote: `${rv.v} L` } : {}), content: `${gal}gal` });
              return;
            }
            push({ kind: "topoff", args: { type: "topoff" }, ownNote: raw.slice(0, 200), content: raw.toLowerCase() });
            return;
          }
          const vol = to === "wcgal" || rv.unit === "gal" || unit === "gal" || unit === "L" || rv.unit === "L";
          if (rv.v != null && !TRUE_WORDS.test(raw)) {
            if (vol) {
              // gallons (or liters) changed: the percent comes from the tank it goes into (worked out when saving)
              const L = rv.unit === "L" || (rv.unit !== "gal" && unit === "L");
              const gal = round(L ? rv.v / 3.785 : rv.v, 2);
              if (gal < 0) { problem(heading, raw, "Can't Be Negative"); return; }
              if (gal > 100000) { problem(heading, raw, "Is More Than 100,000 Gal"); return; }
              if (gal > 0) push({ kind: "wc", args: { type: "wc" }, gal, ownNote: `${rv.v} ${L ? "L" : "gal"}`, content: `${gal}gal` });
              return;
            }
            const pct = Math.round(rv.v <= 1 && rv.v > 0 && /\./.test(raw) && !/%/.test(raw) ? rv.v * 100 : rv.v);
            if (pct === 0) return;
            if (pct < 1 || pct > 100) { problem(heading, raw, "Isn't A Percent"); return; }
            push({ kind: "wc", args: { type: "wc", pct }, content: `${pct}` });
            return;
          }
          if (TRUE_WORDS.test(raw)) { push({ kind: "wc", args: { type: "wc" }, content: "" }); return; }
          push({ kind: "wc", args: { type: "wc" }, ownNote: raw.slice(0, 200), content: raw.toLowerCase() }); // "Weekly, gravel vac" in a water change column
        }
        function finishRow() {
          const tr = tankLabel ? tankRec(tankLabel) : null;
          for (const e of made) {
            const key = keyOf(tankLabel, date || today, e.kind === "added" || e.kind === "expense" ? null : time, e.kind, e.content || "");
            const cand = e.kind === "test" ? { tank: tr ? tr.label.toLowerCase() : "", date: date || today, time, n: cands.length, en: null } : null;
            if (cand) cands.push(cand);
            if (isDup(key)) { out.dupes++; continue; }
            const en = { kind: e.kind, tankLabel: tr ? tr.label : "", date: date || today, time, args: e.args, vals: e.vals, gal: e.gal, extra: e.extra || {}, note: [e.ownNote, e.note].filter(Boolean).join(" · "), key, row: rowNo, liveRow: !!e.liveRow, ...(e.galAlso ? { galAlso: e.galAlso } : {}) };
            out.entries.push(en); out.counts[e.kind]++; if (cand) cand.en = en;
            if (tr) { tr.entries++; if (!tr.firstDate || en.date < tr.firstDate) tr.firstDate = en.date; }
          }
        }
      }
      // long layout: one test per tank, date and time; a value already imported before is left out of it (an updated file
      // brings in only its new values)
      for (const g of groups.values()) {
        const parts2 = Object.keys(g.vals).sort().map((k) => keyOf(g.tankLabel, g.date, g.time, `v:${k}`, String(g.vals[k])));
        const fresh = {}, freshKeys = [];
        Object.keys(g.vals).sort().forEach((k, j) => { if (isDup(parts2[j])) out.dupes++; else { fresh[k] = g.vals[k]; freshKeys.push(parts2[j]); } });
        const cand = { tank: str(g.tankLabel).trim().toLowerCase(), date: g.date, time: g.time, n: cands.length, en: null }; cands.push(cand);
        if (!freshKeys.length) continue;
        const tr = tankRec(g.tankLabel);
        out.entries.push({ kind: "test", tankLabel: tr.label, date: g.date, time: g.time, args: { type: "test" }, vals: fresh, extra: { importParts: freshKeys }, note: g.notes || "", key: freshKeys[0], row: g.rowNos[0], rowCount: g.rowNos.length });
        cand.en = out.entries[out.entries.length - 1];
        out.counts.test++; tr.entries++; if (!tr.firstDate || g.date < tr.firstDate) tr.firstDate = g.date;
      }
    }
    if (ctx.onProgress) ctx.onProgress(total, total);
    // never more than the tank holds or is tall (Log Something's topCap, R6): a Top Off over it loses that amount and a
    // Water Change's gallons over it give no percent, each listed under problems; the tank: one on the phone, or the file's Tank Size
    for (const e of out.entries) {
      const tr = e.tankLabel ? out.tanks.get(e.tankLabel.toLowerCase()) : null; if (!tr) continue;
      const cap = capOf(tr.tankObj, tr.size), say = (what, v, why) => out.problems.push({ row: e.row, reason: `${what} "${v}" ${why} (Left Out)` });
      if (e.kind === "topoff" && e.extra && cap.gal && e.extra.gal > cap.gal) { say("Top Off", `${e.extra.gal} gal`, `Is More Than ${tr.label} Holds (${cap.gal} Gal)`); delete e.extra.gal; }
      if (e.kind === "topoff" && e.extra && cap.h && e.extra.in > cap.h) { say("Top Off", `${e.extra.in} in`, `Is More Than ${tr.label} Is Tall (${cap.h} In)`); delete e.extra.in; }
      // (a top off with both: the inches say about cap.gal / cap.h gal an inch; gallons far from that are listed, kept as typed)
      if (e.kind === "topoff" && e.extra && e.extra.gal > 0 && e.extra.in > 0 && cap.gal && cap.h) {
        const want = Math.round((cap.gal / cap.h) * e.extra.in * 10) / 10;
        if (Math.abs(want - e.extra.gal) > Math.max(0.5, want * 0.25)) out.problems.push({ row: e.row, reason: `Top Off "${e.extra.gal} gal" Isn't ${e.extra.in} In Of ${tr.label} (≈${want} Gal) (Kept Both As Typed)` });
      }
      if (e.galAlso) {
        const g = e.galAlso, pct = cap.gal ? Math.round((g.gal / cap.gal) * 100) : 0;
        if (!cap.gal) out.problems.push({ row: e.row, reason: `${g.heading} "${g.raw}" And The Percent Are Both Filled In (Used ${e.args.pct}%)` });
        else if (Math.abs(pct - e.args.pct) > 1) out.problems.push({ row: e.row, reason: `${g.heading} "${g.raw}" Is ${pct}% Of ${tr.label}, Not ${e.args.pct}% (Used ${e.args.pct}%)` });
        delete e.galAlso;
      }
      if (e.kind === "wc" && e.gal && cap.gal && e.gal > cap.gal) { say("Water Change", `${e.gal} gal`, `Is More Than ${tr.label} Holds (${cap.gal} Gal)`); delete e.gal; }
    }
    // a controller or monitor (Apex, GHL, Seneye...) logs every 10-30 minutes: with more than 2 tests a day per tank the
    // import keeps One Per Hour by default (answers.thin: "all" | "hour" | "day"). Each hour (or day) keeps its reading
    // nearest the start (the earliest; a real reading, not an average). Already imported readings count, so an updated
    // file picks the same ones and duplicates stay duplicates. A test with no time is kept under One Per Hour.
    const tdays = new Set(cands.map((c) => `${c.tank}\u241f${c.date}`));
    out.dense = cands.length > 2 * tdays.size;
    out.thin = out.dense ? (["all", "hour", "day"].includes(answers.thin) ? answers.thin : "hour") : "all";
    out.thinned = 0;
    if (out.thin !== "all") {
      const best = new Map(), at = (c) => (c.time == null ? -1 : c.time);
      const bucket = (c) => (out.thin === "hour" ? (c.time == null ? null : `${c.tank}\u241f${c.date}\u241f${Math.floor(c.time / 3600000)}`) : `${c.tank}\u241f${c.date}`);
      for (const c of cands) { const b = bucket(c); if (b == null) continue; const o = best.get(b); if (!o || at(c) < at(o) || (at(c) === at(o) && c.n < o.n)) best.set(b, c); }
      const drop = new Set();
      for (const c of cands) { const b = bucket(c); if (b != null && c.en && best.get(b) !== c) drop.add(c.en); }
      if (drop.size) {
        out.entries = out.entries.filter((e) => !drop.has(e));
        out.thinned = drop.size; out.counts.test -= drop.size;
        for (const t of out.tanks.values()) { t.entries = 0; t.firstDate = ""; }
        for (const e of out.entries) { const t = e.tankLabel ? out.tanks.get(e.tankLabel.toLowerCase()) : null; if (t) { t.entries++; if (!t.firstDate || e.date < t.firstDate) t.firstDate = e.date; } }
      }
    }
    // entries in date order (then time, then file order) so same-day entries keep the order they were written
    out.entries.forEach((e, i) => { e.n = i; });
    out.entries.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) || (a.time == null ? -1 : a.time) - (b.time == null ? -1 : b.time) || a.n - b.n);
    out.tankList = [...out.tanks.values()].filter((t) => t.entries > 0);
    // readings (each value): counted for a controller or monitor (several tests a day, or columns it skipped) and an ICP file
    const days = new Set();
    for (const e of out.entries) if (e.kind === "test" && e.vals) { out.readings += Object.keys(e.vals).length; days.add(`${e.tankLabel}\u241f${e.date}`); }
    out.readingsWord = !!(out.icp || out.skippedCols || out.counts.test > days.size);
    // the names of other numbers, for the preview ("ORP 360", not "Orp 360")
    const names = {}; for (const t of out.tanks.values()) for (const x of t.params.values()) if (x.name) names[x.k] = x.name;
    for (const e of out.entries) if (e.kind === "test" && e.vals && Object.keys(e.vals).some((k) => names[k])) e.customNames = names;
    return out;
  }
  // a unit question's id: the column's heading (so "All Sheets" with columns in another order still match)
  const unitId = (c) => `unit:h:${str(c.heading).trim().toLowerCase()}`;
  // no-year dates ("Jan 5", "1/5"): the year they start in, so the last one isn't in the future (the months going round,
  // Dec → Jan, move on a year)
  function yearlessDefault(vals, order, now) {
    const thisYear = new Date(now).getFullYear();
    let last = null, add = 0, any = false, lastMd = 0;
    for (const v of vals) {
      const p = dateParts(v); if (!p || p.y != null) continue;
      any = true;
      const mo = p.kind === "ab" ? (order === "dmy" ? p.b : p.a) : p.m, dd = p.kind === "ab" ? (order === "dmy" ? p.a : p.b) : p.d;
      const md = mo * 100 + dd;
      if (last != null && md < last - 300) add++;
      last = md; lastMd = md;
    }
    if (!any) return thisYear;
    let base = thisYear - add;
    const t = new Date(now), todayMd = (t.getMonth() + 1) * 100 + t.getDate();
    if (lastMd > todayMd + 1) base--;
    return base;
  }
  const normUnit = (key, u) => (key === "temp" ? (u === "C" || u === "F" ? u : "F") : key === "sg" ? (u === "ppt" ? "ppt" : "sg") : u === "ppm" || u === "meq" ? u : "deg");
  const unitWord = (heading) => { const m = /\(([^)]{1,12})\)|\[([^\]]{1,12})\]/.exec(str(heading)); return m ? (m[1] || m[2]).trim() : ""; };

  // the summary line: "4 Tanks (2 New) · 312 Water Tests · 88 Water Changes · 3 Rows Skipped"
  function summaryLine(p, newCount) {
    const c = p.counts, bits = [];
    const nt = p.tankList.length;
    if (nt) bits.push(`${plural(nt, "Tank")}${newCount ? ` (${fmtN(newCount)} New)` : ""}`);
    if (c.test) bits.push(p.readingsWord ? `${plural(p.readings, "Reading")} In ${plural(c.test, "Water Test")}` : plural(c.test, "Water Test"));
    if (c.wc) bits.push(plural(c.wc, "Water Change"));
    if (c.topoff) bits.push(plural(c.topoff, "Top Off"));
    if (c.feed) bits.push(plural(c.feed, "Feeding"));
    if (c.added) bits.push(plural(c.added, "Livestock Row"));
    if (c.expense) bits.push(plural(c.expense, "Purchase"));
    if (c.note) bits.push(plural(c.note, "Note"));
    if (p.skippedCols) bits.push(`${plural(p.skippedCols, "Column")} Skipped`);
    if (p.thinned) bits.push(`${plural(p.thinned, "Test")} Left Out: ${THIN_LABEL[p.thin]}`);
    if (p.skipped.length) bits.push(`${plural(p.skipped.length, "Row")} Skipped`);
    return bits.join(" · ");
  }
  // how one entry will look in the tank's log
  function entryLine(e, tankName) {
    const kind = { test: "Test", wc: "Water Change", topoff: "Top Off", feed: "Fed", note: "Note", added: "Added", expense: "Purchase" }[e.kind];
    const bits = [fmtDate(e.date), tankName || "General", kind];
    if (e.kind === "test") bits.push(Object.keys(e.vals).map((k) => (WP[k] ? fmtVal(k, e.vals[k]) : `${e.customNames && e.customNames[k] ? e.customNames[k] : k.replace(/^c_x?/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} ${e.vals[k]}`)).join(", "));
    if (e.kind === "wc" && e.args.pct) bits.push(`${e.args.pct}%`);
    if (e.kind === "topoff" && e.extra && e.extra.in) bits.push(`${e.extra.in} in${e.extra.gal ? ` (≈${e.extra.gal} gal)` : ""}`);
    else if (e.kind === "topoff" && e.extra && e.extra.gal) bits.push(`${e.extra.gal} gal`);
    if ((e.kind === "feed" || e.kind === "added" || e.kind === "expense") && e.args.what) bits.push(e.args.what);
    if (e.kind === "added") bits.push(String(e.args.count));
    if (e.kind === "expense") bits.push(`$${Number(e.args.price).toFixed(2).replace(/\.00$/, "")}`);
    if (e.note) bits.push(`📝 ${e.note.length > 60 ? `${e.note.slice(0, 59)}…` : e.note}`);
    return bits.join(" · ");
  }

  // a tank's gallons from a size typed as text ("75g", "40g Breeder", "29 gallon"), for a tank with no volume number; 0 if none
  const sizeGal = (x) => { const m = /^\D{0,10}?(\d+(?:\.\d+)?)\s*(g|gal|gals|gallons?)\b/i.exec(str(x).trim()); return m && +m[1] > 0 ? +m[1] : 0; };
  // a Tank Size cell that says a size: a number above 0, with no minus in front of it
  const okSize = (x) => { const t = str(x).trim(); return /\d/.test(t) && !/(^|[^\w.])-\s*\.?\d/.test(t) && /[1-9]/.test(t); };
  // what a tank holds (gal) and how tall it is (in), as far as known: a tank on the phone (siTanks: volume, h), else the file's size
  const capOf = (tank, size) => {
    const gal = tank && +tank.volume > 0 ? (tank.volumeUnit === "L" ? +tank.volume / 3.785 : +tank.volume) : sizeGal(size);
    const h = tank && +tank.h > 0 ? +tank.h : 0;
    return { gal: gal > 0 ? Math.round(gal * 10) / 10 : 0, h: h > 0 ? Math.round(h * 10) / 10 : 0 };
  };
  // ---------- building the changes (FishLogic's own rules) ----------
  // lists: the phone's lists ({tanks, log, ...} of todo items); p: a plan; map: tank label (lowercase) → {id} (an existing
  // tank) or {name, archive?} (a new one); FL: FishLogic. Returns {ok, ops, undo, made} or {ok: false, error}
  async function build(lists, p, map, FL, opts = {}) {
    const now = opts.now || Date.now();
    // a saved tank's gallons: the app passes the card's one size reader (ARC.rawTankGal); node tests fall back to sizeGal
    const galOf = (r) => { const g = typeof opts.galOf === "function" ? opts.galOf(r) : null; return g > 0 ? g : +r.volume > 0 ? (r.volumeUnit === "L" ? +r.volume / 3.785 : +r.volume) : sizeGal(r.size); };
    const orig = {}; const w = {};
    for (const n of ["tanks", "log", "supplies", "deleted"]) { orig[n] = new Map((lists[n] || []).map((it) => [it.uid, it])); w[n] = (lists[n] || []).slice(); }
    let seq = 0;
    const apply = (ops) => {
      for (const op of ops) {
        const arr = w[op.list];
        if (op.op === "add") arr.push({ uid: `imp-new-${++seq}`, summary: op.summary, status: op.status === "completed" ? "completed" : "needs_action", description: str(op.description) });
        else if (op.op === "update") { const i = arr.findIndex((x) => x.uid === op.uid); if (i < 0) throw new Error("Lost a tank while importing"); arr[i] = { ...arr[i], ...(op.description != null ? { description: str(op.description) } : {}), ...(op.rename != null ? { summary: str(op.rename) } : {}) }; }
        else throw new Error(`Unexpected change ${op.op}`);
      }
    };
    const recOf = (it) => parseJ(it.description) || {};
    const tankById = (id) => w.tanks.find((it) => recOf(it).id === id);
    const madeTanks = [], tankIdOf = Object.create(null), tankNameOf = Object.create(null); // a tank called "__proto__" is a name like any other
    const WPD = WP_DEFAULT.map((k) => ({ k }));
    for (const t of p.tankList) {
      const key = t.label.toLowerCase(), m = (Object.prototype.hasOwnProperty.call(map, key) && map[key]) || (t.existing ? { id: t.existing } : { name: t.label });
      const params = [...t.params.values()];
      if (m.id) {
        const it = tankById(m.id); if (!it) return { ok: false, error: `${t.label} Isn't On This Phone Any More` };
        const r = recOf(it);
        const had = Array.isArray(r.waterParams) && r.waterParams.length ? r.waterParams : WPD;
        const add = params.filter((x) => !had.some((h) => h.k === x.k));
        // the file's Tank Size fills a tank that has no size yet (one already set is never replaced)
        const size = t.size && !str(r.size).trim() && !(galOf(r) > 0) ? { size: t.size } : {};
        if (add.length || size.size) {
          const res = FL.fishTankUpdate(w, { tank: r.id, changes: { ...(add.length ? { waterParams: had.concat(add.map(cleanParam)) } : {}), ...size } }, { now });
          if (!res.result.ok) return { ok: false, error: res.result.error };
          apply(res.ops);
        }
        tankIdOf[key] = r.id; tankNameOf[key] = it.summary;
      } else {
        const name = titleName(m.name || t.label).slice(0, 200);
        const wps = WPD.concat(params.filter((x) => !WP_DEFAULT.includes(x.k)).map(cleanParam));
        const ch = { group: "Fish", wcDays: 0, livestock: [], equipmentList: [], waterParams: wps, added: todayStr(now), importedFrom: "import", ...(t.size ? { size: t.size } : {}), ...(m.archive ? { archived: true, archivedWhy: "limit" } : {}) };
        const res = FL.fishTankUpdate(w, { add: true, tank: name, changes: ch }, { now });
        if (!res.result.ok) return { ok: false, error: res.result.error };
        apply(res.ops);
        tankIdOf[key] = res.result.id; tankNameOf[key] = name; madeTanks.push(res.result.id);
      }
    }
    const logIds = new Set(w.log.map((it) => recOf(it).id)), tsTaken = new Set(w.log.map((it) => Number(recOf(it).ts)).filter((x) => x > 0));
    let stampAt = now - p.entries.length - 5; // one ms each (ids app-<ms>, ts): unique and in file order, all before "now"
    const nextStamp = () => { do stampAt++; while (logIds.has(`app-${stampAt}`) || tsTaken.has(stampAt)); logIds.add(`app-${stampAt}`); return stampAt; };
    const madeLog = [], tankLog = new Map();
    let liveSince = 0;
    const chunk = opts.chunk || 400;
    for (let i = 0; i < p.entries.length; i++) {
      // livestock entries replay their row's history, so they yield to the page more often
      if (i && (i % chunk === 0 || (p.entries[i].liveRow && ++liveSince % 40 === 0))) { if (opts.onProgress) opts.onProgress(i, p.entries.length); await tick(); }
      const e = p.entries[i];
      const key = e.tankLabel.toLowerCase(), tid = e.tankLabel ? tankIdOf[key] : null;
      // importTank: the tank label the key was made with (plan's ctx.labels: a renamed tank still finds its imports)
      const extra = { ...e.extra, importKey: e.key, ...(e.tankLabel ? { importTank: e.tankLabel.trim().toLowerCase().slice(0, 200) } : {}) };
      if (e.vals) for (const [k, v] of Object.entries(e.vals)) extra[`p_${k}`] = v;
      // a test's time of day from the file, kept on the test as "HH:MM" (shown and edited like one typed in Siphon)
      if (e.kind === "test" && e.time != null && e.time >= 0 && e.time < 86400000) { const mins = Math.floor(e.time / 60000); extra.time = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`; }
      const args = { ...e.args, date: e.date, ...(tid ? { tank: tid } : {}), ...(e.note ? { note: e.note } : {}), extra };
      // (the tank it goes into: never more than it holds, as plan checked; Import Into may name another tank)
      if (e.kind === "topoff" && tid) { const r = recOf(tankById(tid)), vol = galOf(r), h = +r.dimH > 0 ? (r.dimUnit === "cm" ? +r.dimH / 2.54 : +r.dimH) : 0; if (vol && extra.gal > vol + 0.05) delete extra.gal; if (h && extra.in > h + 0.05) delete extra.in; }
      if (e.kind === "topoff" && extra.in > 0) args.detail = ` · ${extra.in} in${extra.gal > 0 ? ` (≈${extra.gal} gal)` : ""}`;
      else if (e.kind === "topoff" && extra.gal > 0) args.detail = ` · ${extra.gal} gal`;
      // gallons changed: the percent of the tank it goes into (as Import Into says), when its volume is known
      if (e.gal && tid) { const r = recOf(tankById(tid)), vol = galOf(r); const pct = vol ? Math.round((e.gal / vol) * 100) : 0; if (pct >= 1 && pct <= 100) args.pct = pct; }
      const ms = nextStamp();
      let res;
      if (e.liveRow) {
        // a livestock row: the tank's real rows count, matched exactly (ignoring case and plurals: never "Neon" into
        // "Black Neon Tetra"); FishLogic gets only this tank and its own entries, so a long list stays quick
        const it = tankById(tid);
        if (!tankLog.has(tid)) tankLog.set(tid, w.log.filter((x) => { const d = recOf(x); return d.tankId === tid || (d.fx && d.fx.tank === tid); }));
        const own = { tanks: [it], log: tankLog.get(tid) };
        res = FL.fishLog(own, { ...args, as_new: false }, { now: ms, source: "import", exactRow: true });
        if (res.result.ok) for (const op of res.ops) if (op.op === "add" && op.list === "log") own.log.push({ uid: "pending", summary: op.summary, description: op.description });
      }
      else {
        // the rest change no tank: FishLogic only needs the tank (a much smaller list, so 10,000 rows stay quick)
        const it = tid ? tankById(tid) : null;
        res = FL.fishLog({ tanks: it ? [it] : [], log: [] }, args, { now: ms, source: "import" });
      }
      if (!res.result.ok) return { ok: false, error: `Row ${e.row}: ${res.result.error}` };
      // the time of day from the file orders the day's entries (sortKey); without one, the order in the file does
      // (and `time` "HH:MM", the reading's time of day as the file gave it)
      if (e.time != null) for (const op of res.ops) if (op.op === "add" && op.list === "log") { const d = parseJ(op.description); d.sortKey = localMidnight(e.date) + e.time; op.description = JSON.stringify(d); }
      apply(res.ops);
      madeLog.push(res.result.id);
    }
    // the changes, as one batch: new records added, changed ones updated
    const ops = [], before = {}, after = {};
    for (const n of ["tanks", "log"]) for (const it of w[n]) {
      const o = orig[n].get(it.uid);
      if (!o) ops.push({ op: "add", list: n, summary: it.summary, status: it.status, description: it.description });
      else if (o !== it && (o.description !== it.description || o.summary !== it.summary)) { ops.push({ op: "update", list: n, uid: it.uid, description: it.description }); before[it.uid] = o.description; after[it.uid] = it.description; }
    }
    if (opts.onProgress) opts.onProgress(p.entries.length, p.entries.length);
    const madeDesc = {}; for (const it of w.tanks) { const id = recOf(it).id; if (madeTanks.includes(id)) madeDesc[id] = it.description; }
    return { ok: true, ops, undo: { at: now, log: madeLog, tanks: madeTanks, before, after, madeDesc }, tankNames: tankNameOf, made: { log: madeLog.length, tanks: madeTanks.length } };
  }
  // the choice a file with many tests a day gets (plan's answers.thin)
  const THIN_LABEL = { all: "Every Reading", hour: "One Per Hour", day: "One Per Day" };
  const hhmm = (ms) => `${pad(Math.floor(ms / 3600000) % 24)}:${pad(Math.floor((ms % 3600000) / 60000))}`;
  const localMidnight = (d) => { const [y, m, dd] = d.split("-").map(Number); return new Date(y, m - 1, dd).getTime(); };
  const cleanParam = (x) => (x.name ? { k: x.k, name: str(x.name).slice(0, 40), ...(x.unit ? { unit: str(x.unit).slice(0, 12) } : {}) } : { k: x.k });

  // Undo of one import: its entries and new tanks removed (with deletion markers), the tanks it changed put back. Refused
  // (nothing changed) when anything it touched was changed since. Returns {ok, ops, removed} or {ok: false, error}
  function undoOps(lists, u, now = Date.now()) {
    const recOf = (it) => parseJ(it.description) || {};
    const ops = [];
    const logIds = new Set(u.log), tankIds = new Set(u.tanks);
    let removed = 0;
    for (const it of lists.log || []) {
      const d = recOf(it);
      if (logIds.has(d.id)) { ops.push({ op: "remove", list: "log", uid: it.uid }, { op: "add", list: "deleted", summary: String(d.id), description: JSON.stringify({ id: String(d.id), list: "log", deleted: now, summary: it.summary, v: 1 }) }); removed++; }
      else if (tankIds.has(d.tankId)) return { ok: false, error: "⚠️ Not Undone: Something Was Logged On An Imported Tank Since" };
    }
    for (const it of lists.tanks || []) {
      const d = recOf(it);
      if (tankIds.has(d.id)) {
        if (u.madeDesc && u.madeDesc[d.id] != null && it.description !== u.madeDesc[d.id]) return { ok: false, error: `⚠️ Not Undone: ${it.summary} Was Changed Since The Import` };
        ops.push({ op: "remove", list: "tanks", uid: it.uid }, { op: "add", list: "deleted", summary: String(d.id), description: JSON.stringify({ id: String(d.id), list: "tanks", deleted: now, summary: it.summary, v: 1 }) });
      } else if (u.before && Object.prototype.hasOwnProperty.call(u.before, it.uid)) {
        if (it.description !== u.after[it.uid]) return { ok: false, error: `⚠️ Not Undone: ${it.summary} Was Changed Since The Import` };
        const old = parseJ(u.before[it.uid]) || {};
        // the tank goes back exactly as it was, its stamps (fat) too (D2 S2, test2504): not synced yet, nothing changed then,
        // so a dashboard edit made meanwhile still wins; synced already, the sync sees the stamp (or, with none, the value)
        // differ from the import's and takes the undo, timed by `updated`
        ops.push({ op: "update", list: "tanks", uid: it.uid, description: JSON.stringify({ ...old, updated: now }) });
      }
    }
    return { ok: true, ops, removed };
  }

  // ---------- the template ----------
  const TEMPLATE_HEAD = ["Date", "Tank", "Temp (°F)", "pH", "Ammonia (ppm)", "Nitrite (ppm)", "Nitrate (ppm)", "GH (dGH)", "KH (dKH)", "Water Change (%)", "Fed", "Notes"];
  function template(now = Date.now()) {
    const t = todayStr(now), a = addDays(t, -14), b = addDays(t, -7);
    const us = (d) => { const [y, m, dd] = d.split("-"); return `${m}/${dd}/${y}`; };
    const rows = [TEMPLATE_HEAD, [us(a), "Living Room 29", "78", "7.2", "0", "0", "10", "8", "4", "25", "Yes", "Trimmed the stem plants"], [us(b), "Living Room 29", "77.5", "7.0", "0", "0", "20", "8", "4", "30", "Yes", ""]];
    return "\uFEFF" + rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\r\n") + "\r\n";
  }

  // App presets: none yet. A preset is only added for an app whose export headings are confirmed from its own docs or a real
  // sample (docs/playbook/import-research.md); every other file goes through the heading matcher above.
  const PRESETS = [];

  return { TARGETS, TARGET_LABEL, WP, WP_DEFAULT, PRESETS, LAYOUT_LABEL, SAVE_AS_CSV, readFile, parseDelimited, sniffDelim, readXlsx, decodeText, matchHeading, unitHint, readValue, readDate, readTime, dateParts, dateOrder, serialToText, headerRow, analyze, layoutOf, questions, unitOf, defaultTank, plan, summaryLine, entryLine, build, undoOps, template, customKey, rowKey, hash, toStored, fmtDate, elemOf, sampleDate, THIN_LABEL };
});
