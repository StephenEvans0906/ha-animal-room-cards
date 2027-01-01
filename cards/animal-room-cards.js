// Fish Room card for Home Assistant (the Reptile Room card is in cards/reptile-room-card.js).
// Data lives in local_todo lists; each item's description is a JSON record.
(() => {
const { realDate, readNum, readDate, oldNum, oldDate } = window.ARC;
const { esc, parse, todayStr, dnum, DAY, addDays, daysBetween, nextSat, pretty, prettyShort, prettyIn, noteTxt, ago, fmtMoney, g2oz, fmtG, nameKey, nameMatch, readSensor, resolveTgt, loadHist, histChartHtml, RoomCardBase, STYLE } = window.ARC;

const SINCE = new Map(); // _appCardFacts' "Since Mon YYYY" by start date
const F_TANKS = "todo.fish_tanks", F_LOG = "todo.fish_log", F_SUP = "todo.fish_supplies", F_DEL = "todo.fish_deleted";
// the entry types a bulk log makes, whose Undo takes them all out in one save (_undoQuiet)
const BULK_UNDO = ["feed", "wc", "topoff", "dose", "note", "treat", "filter", "trim", "test"];
const F_LABEL = { wc: "Water Change", topoff: "Top Off", test: "Test", feed: "Fed", loss: "Loss", birth: "Birth", berried: "Berried", molt: "Molt", filter: "Filter Clean", dose: "Dose", treat: "Treatment", health: "Health", sale: "Sale", expense: "Purchase", count: "Count", added: "Added", note: "Note", trim: "Trim", spawn: "Spawn", fry: "Fry Seen" };
// kinds only the Siphon app offers (its Breeding view): the dashboard's Log Something and Edit Entry pickers leave them out
// (an entry of one synced from the app still shows by its name)
const F_APP_EV = ["spawn", "fry", "health"]; // (Health: cases are opened in the app; the dashboard shows them and closes them)
const F_FIELDS = {
  wc: ["pct"], topoff: ["gal", "what"], test: [], feed: ["what", "amount", "unit"], loss: ["what", "count"], birth: ["what", "count"], berried: ["count"], molt: ["what"], filter: ["what"], dose: ["what", "amount", "unit"], treat: ["what", "days", "amount", "unit"], health: ["what"],
  sale: ["what", "count", "price", "buyer", "cat"], expense: ["what", "count", "price", "cat"], count: ["what", "count"], added: ["what", "count", "price"], note: [], trim: ["what"], spawn: ["what", "count"], fry: ["what", "count"],
};
// a top off's water, offered in Log Something's Water box (anything typed is kept as typed)
const TOP_WATER = ["RO/DI", "Tap", "Dechlorinated Tap", "Distilled", "Rain"];
// the app's Berried names which animals too (the Breeding view counts it for that row); the dashboard keeps its one box
const fFields = (ev, app) => (app && ev === "berried" ? ["what", "count"] : F_FIELDS[ev] || []);
const F_NUM = ["count", "pct", "price", "amount", "days", "gal"];
const F_PH = { what: "What", count: "How many", pct: "Percent changed", gal: "Gallons added", price: "Price $ (total)", buyer: "Buyer / from", amount: "Amount", unit: "Unit", days: "Days" };
const F_PH_BY = { health: { what: "Blank = Whole Tank" }, molt: { what: "Who molted (e.g. Prawn, Pluto)" }, berried: { count: "Berried females seen" }, spawn: { count: "Eggs (if known)" }, fry: { count: "How many (if known)" }, count: { count: "How Many Now" }, expense: { what: "What (e.g. FX4 Impeller)", price: "Total $ Incl. Ship/Tax" }, filter: { what: "Which (Blank = All)" }, topoff: { gal: "Blank = Not Measured", what: "e.g. RO/DI, Tap" }, dose: { what: "Product (e.g. Prime)" }, treat: { what: "Medicine (e.g. Paraguard)", days: "Course Length (e.g. 7)" }, feed: { what: "Food (e.g. Pellets)" } };
// labels over the Log Something boxes (the box's placeholder is gone once something is typed)
const F_LBL = { what: "What", count: "How Many", pct: "Percent Changed", gal: "Gallons Added", price: "Total Price $", buyer: "Buyer", amount: "Amount", unit: "Unit", cat: "Category", days: "Days" };
const F_LBL_BY = { health: { what: "Which Animals (Optional)" }, molt: { what: "Who Molted" }, berried: { what: "Which Animals", count: "Berried Females Seen" }, spawn: { what: "Which Animals", count: "Eggs (If Known)" }, fry: { what: "Which Animals", count: "Fry Seen (If Known)" }, count: { count: "How Many Now" }, expense: { price: "Total $ (Incl. Ship / Tax)" }, filter: { what: "Which Filter (Blank = All)" }, topoff: { gal: "Gallons Added (Optional)", what: "Water (Optional)" }, dose: { what: "Product" }, treat: { what: "Medicine", days: "Course Length (Days)", amount: "Dose Amount (Optional)" }, feed: { what: "Food" }, trim: { what: "What Was Trimmed" } };
// the livestock line on a tile: a shrimp tank's estimate or total; otherwise the two biggest groups and how many more
// "today", "3d ago" as a label: "Today", "3d Ago"
const agoT = (s) => ago(s).replace(/(^|\s)([a-z])/g, (m, sp, c) => sp + c.toUpperCase());
// Due first (AGENTS.md): a scheduled row's big line is when it is due, colored by urgency (Overdue red, Due Today or within
// DUE_SOON days amber), and its small line under it is when it was last done and how often ("Cleaned 26d Ago · Every 60 Days")
const DUE_SOON = 3;
const dueSay = (left) => (left < 0 ? `Overdue ${-left}d` : left === 0 ? "Due Today" : `Due In ${left}d`);
const dueCls = (left) => (left == null ? "" : left < 0 ? "neg" : left <= DUE_SOON ? "warnc" : "");
// (on a Pet Sitter trip, sit = {left: days from today to the trip's last night away}: a job due now or later in the trip, up to
// that night, says "With The Sitter", not colored, as Leaflitter and Corkbark do; R8, R9)
const sitIn = (left, sit) => !!sit && left != null && left <= (sit && typeof sit === "object" && sit.left > 0 ? sit.left : 0);
const dueSayS = (left, sit) => (sitIn(left, sit) ? "With The Sitter" : dueSay(left));
const dueClsS = (left, sit) => (sitIn(left, sit) ? "" : dueCls(left));
const everyTxt = (n) => `Every ${n} Day${+n === 1 ? "" : "s"}`;
// On These Days (Regular Doses, 1.0.4): the shared CareJobs rules (app/www/carejobs.js, in every bundle), with a plain
// fallback reader when it isn't loaded
const WD_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const wdClean = (x) => (window.CareJobs && window.CareJobs.cleanDays ? window.CareJobs.cleanDays(x) : Array.isArray(x) ? [...new Set(x.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b) : []);
// a piece's clean stamp, fat["equipmentList:<name>"], found whatever the name's capitals (Edit Tank saves names
// capitalized, so "Sponge filter" becomes "Sponge Filter" on the next save; an older stamp still counts)
const gearStamp = (fat, name) => { if (!fat || typeof fat !== "object") return 0; const k = `equipmentList:${name}`; if (fat[k]) return +fat[k] || 0; const lk = k.toLowerCase(); let v = 0; for (const x of Object.keys(fat)) if (x.toLowerCase() === lk) v = Math.max(v, +fat[x] || 0); return v; };
// A livestock name as saved (as FishLogic.titleName): trimmed, single spaces, the first letter of each word (at the start,
// after a space or "(", or a quote opening a word: 'mini Butterfly' -> 'Mini Butterfly') a capital, the rest as typed. Matching stays case-blind.
const titleName = (x) => String(x == null ? "" : x).trim().replace(/\s+/g, " ").replace(/(^|[\s(])(['"\u2018\u201C]?)(\p{Ll})/gu, (m, a, q, c) => a + q + c.toUpperCase());
// equipment names: Title Case, with the hobby's acronyms in capitals ("sponge filter" → "Sponge Filter", "co2 diffuser" → "CO2 Diffuser")
const GEAR_ACR = { co2: "CO2", uv: "UV", hob: "HOB", led: "LED", ato: "ATO", ro: "RO", rodi: "RODI", diy: "DIY", pvc: "PVC", gfci: "GFCI", ph: "pH" };
const gearName = (x) => titleName(x).replace(/[\p{L}\p{N}]+/gu, (w) => GEAR_ACR[w.toLowerCase()] || w);
const F_NAME_TYPES = ["added", "count", "loss", "sale", "birth", "molt", "berried", "spawn", "fry"];
const F_LIVE_CATS = ["shrimp", "fish", "snails", "snail", "invert", "inverts", "invertebrates", "livestock", "amphibian", "amphibians"];
// (a row at 0, every one moved or sold, isn't listed)
const zeroRow = (x) => x && (x.count === 0 || x.count === "0");
// a count as shown: thousands separated (99,998), as money is; text ("lots") as typed
const fmtCount = (n) => (typeof n === "number" && isFinite(n) ? n.toLocaleString("en-US") : n == null ? "" : String(n));
const stockLine = (t) => {
  const ls = (t.livestock || []).filter((x) => x && x.name && !zeroRow(x));
  const topOf = (rows) => rows.slice().sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 2).map((x) => (x.count ? `${fmtCount(x.count)} ${x.name}` : x.name)).join(", ") + (rows.length > 2 ? ` +${rows.length - 2}` : "");
  if (t.group === "Shrimp") {
    // the shrimp number counts only shrimp rows (as the estimate does); snails and other animals are listed after it
    const shrimp = ls.filter((x) => !NOT_SHRIMP.test(x.name)), others = ls.filter((x) => NOT_SHRIMP.test(x.name));
    const total = shrimp.filter((x) => typeof x.count === "number" && x.count > 0).reduce((a, x) => a + x.count, 0);
    const head = t.est != null ? `≈${fmtCount(Math.max(t.est, 0))} Shrimp` : total ? `${fmtCount(total)} Shrimp` : shrimp.length ? "Not Counted Yet" : "";
    return [head, others.length ? topOf(others) : ""].filter(Boolean).join(" · ") || "No Livestock Listed";
  }
  if (!ls.length) return "No Livestock Listed";
  return topOf(ls);
};
const DOSE_UNITS = ["mL", "drops", "pumps", "capfuls", "tsp", "tablets"]; // (US units; mL is the one metric unit kept, for doses)
// common fertilisers, offered in the dose Product list after the tank's own doses
const FERTS = ["Easy Green", "Thrive", "Flourish", "Flourish Excel", "Root Tabs", "Iron", "Potassium"];
// values whose last three readings going up (with no water change between) show "📈 <Name> Rising"
const RISE_K = ["nh3", "no2", "no3", "po4"];
// falling trend warning (KH, pH, GH dropping test after test: a KH crash takes pH with it)
const FALL_K = ["kh", "ph", "gh"];
// a big move between two tests a week apart at most: pH 0.5, temperature 4 °F (stored in °F)
const SWING = { ph: 0.5, temp: 4 };
// a change in a value, in the units shown (a temperature difference in °C is 5/9 of one in °F; no 32 offset)
const fmtDelta = (p, d) => { const x = p.k === "temp" && TU === "C" ? (d * 5) / 9 : d, u = wpUnit(p); return `${x > 0 ? "+" : ""}${fmtNum(Math.round(x * 10) / 10)}${/^°[FC]$/.test(u) ? u : u ? ` ${u}` : ""}`; };
const FEED_UNITS = ["pinches", "pellets", "cubes", "wafers", "scoops", "g", "tsp", "tablets"];
const WDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const wday = (s) => new Date(dnum(s)).getUTCDay();
// ---- water tests ----
// Known values; a tank's waterParams list [{k, lo, hi}] picks which it tracks. Custom values carry their own name and unit.
const WP = {
  temp: { n: "Temp", u: "°F", al: ["temp", "temperature"] },
  ph: { n: "pH", u: "", al: ["ph"] },
  nh3: { n: "Ammonia", u: "ppm", al: ["ammonia", "nh3", "nh4"] },
  no2: { n: "Nitrite", u: "ppm", al: ["nitrite", "no2"] },
  no3: { n: "Nitrate", u: "ppm", al: ["nitrate", "no3"] },
  gh: { n: "GH", u: "dGH", al: ["gh"] },
  kh: { n: "KH", u: "dKH", al: ["kh"] },
  tds: { n: "TDS", u: "ppm", al: ["tds"] },
  po4: { n: "Phosphate", u: "ppm", al: ["phosphate", "po4"] },
  sg: { n: "Salinity", u: "SG", al: ["salinity", "sg", "specific gravity"] },
  alk: { n: "Alkalinity", u: "dKH", al: ["alkalinity", "alk"] },
  ca: { n: "Calcium", u: "ppm", al: ["calcium", "ca"] },
  mg: { n: "Magnesium", u: "ppm", al: ["magnesium", "mg"] },
};
const WP_DEFAULT = ["temp", "ph", "nh3", "no2", "no3", "gh", "kh"];
const N3 = { nh3: [0, 0], no2: [0, 0] };
// Common guideline ranges; every value is editable per tank.
const WPRESETS = [
  ["tropical", "Tropical Community", { temp: [75, 80], ph: [6.5, 7.5], ...N3, no3: [0, 20], gh: [4, 12], kh: [3, 8] }],
  ["planted", "Planted (CO2)", { temp: [72, 80], ph: [6.0, 7.2], ...N3, no3: [0, 20], gh: [3, 10], kh: [2, 6] }],
  ["neo", "Neocaridina Shrimp", { temp: [68, 78], ph: [6.5, 8.0], ...N3, no3: [0, 20], gh: [6, 12], kh: [2, 8], tds: [150, 300] }],
  ["caridina", "Caridina Shrimp", { temp: [68, 74], ph: [5.8, 6.8], ...N3, no3: [0, 20], gh: [4, 6], kh: [0, 1], tds: [100, 160] }],
  ["livebearer", "Livebearers", { temp: [72, 80], ph: [7.0, 8.2], ...N3, no3: [0, 20], gh: [10, 20], kh: [6, 12] }],
  ["rift", "African Cichlid (Rift Lake)", { temp: [76, 82], ph: [7.8, 8.6], ...N3, no3: [0, 20], gh: [10, 20], kh: [10, 18] }],
  ["soft", "Soft / Acidic (Discus, Tetras)", { temp: [80, 86], ph: [5.5, 7.0], ...N3, no3: [0, 20], gh: [1, 6], kh: [1, 4] }],
  ["coldwater", "Goldfish / Coldwater", { temp: [65, 72], ph: [7.0, 8.0], ...N3, no3: [0, 20], gh: [6, 18], kh: [4, 10] }],
  ["axolotl", "Axolotl", { temp: [60, 66], ph: [7.0, 8.0], ...N3, no3: [0, 20], gh: [7, 14], kh: [3, 8] }],
  ["brackish", "Brackish", { temp: [75, 80], ph: [7.5, 8.5], ...N3, no3: [0, 20], sg: [1.005, 1.015] }],
  ["marine", "Saltwater (Fish Only / Reef)", { temp: [76, 80], ph: [8.0, 8.4], ...N3, no3: [0, 10], alk: [7, 11], sg: [1.024, 1.026], ca: [400, 450], mg: [1250, 1400], po4: [0, 0.1] }],
  ["custom", "Custom", { temp: null, ph: null, ...N3, no3: [0, 20] }],
];
const presetParams = (key) => { const p = WPRESETS.find((x) => x[0] === key); return p ? Object.entries(p[2]).map(([k, r]) => (r ? { k, lo: r[0], hi: r[1] } : { k })) : []; };
const wpOf = (t) => { const a = Array.isArray(t && t.waterParams) ? t.waterParams.filter((p) => p && typeof p === "object" && typeof p.k === "string" && p.k) : []; return a.length ? a : WP_DEFAULT.map((k) => ({ k })); };
const wpName = (p) => p.name || (WP[p.k] && WP[p.k].n) || p.k;
// Temperature is ALWAYS stored in °F. TU ("F" | "C") is what this card shows and takes typed (set on every render from
// _tempUnit(): "C" only in the phone app with the per-phone pref). Convert at the edges only, rounded to 0.1.
let TU = "F";
const f2c = (f) => Math.round(((+f - 32) * 5 / 9) * 10) / 10;
const c2f = (c) => Math.round((+c * 9 / 5 + 32) * 10) / 10;
const dispV = (k, v) => (k === "temp" && TU === "C" && v != null && v !== "" && typeof v !== "object" && isFinite(+v) ? f2c(v) : v);
const wpUnit = (p) => (p.unit != null ? p.unit : p.k === "temp" && TU === "C" ? "°C" : WP[p.k] ? WP[p.k].u : "");
const wpNameByKey = (k) => (WP[k] ? WP[k].n : k.replace(/^c_/, "").replace(/_/g, " "));
// (an amount under 0.1 keeps a 4th decimal, as the forms save fractions: "1/16" tsp is 0.0625, never "0.063"; E3 #10)
const fmtNum = (v) => (v == null || v === "" || typeof v === "object" || !isFinite(+v) ? "" : String(+(+v).toFixed(Math.abs(+v) < 0.1 ? 4 : 3)));
// Top Off by the inch (Stephen, 26 Dec 2026; test3110-3114): a tank with its length and width tops off in inches, and the
// gallons kept beside them (`gal`, what everything sums) are L × W × inches ÷ 231, to 0.1. null: no length and width.
// A tank with no length and width but a standard US aquarium volume (Stephen, 27 Dec 2026; test3115-3116): that size's
// footprint is assumed for top offs only (never saved into dimL/dimW/dimH; typed dimensions always win). gal within 0.5,
// liters within 2%; "20 long" / "20L" and "40 long" / "40L" in the size or name pick that variant; never a bowl or odd shape.
const STD_TANKS = "5.5:16x8x10 10:20x10x12 15:24x12x12 20:24x12x16 29:30x12x18 30:36x12x16 37:30x12x22 40:36x18x16 45:36x12x24 50:36x18x19 55:48x13x21 65:36x18x24 75:48x18x21 90:48x18x24 110:48x18x30 120:48x24x24 125:72x18x21 150:72x18x28 180:72x24x25 210:72x24x29 220:72x24x30 300:72x27x34".split(" ").map((x) => { const [g, d] = x.split(":"), [l, w, h] = d.split("x").map(Number); return { std: g, gal: +g, l, w, h }; });
const stdFoot = (rec, words) => {
  if (!rec || (sizeNum(rec.dimL) != null && sizeNum(rec.dimW) != null)) return null;
  // no volume number: a size typed as text ("75g", "75 gal", "40g Breeder", "20L") counts as that many gallons (test3117),
  // read by the one shared reader (parseOldSize); one whose text gives its length and width needs no assumed footprint
  const o = sizeNum(rec.volume) == null ? parseOldSize(txt(rec.size)) : null;
  if (o && o.dimL > 0 && o.dimW > 0) return null;
  const sm = !!(o && o.volume > 0);
  const v = sm ? o.volume : sizeNum(rec.volume); if (v == null) return null;
  const L = !sm && rec.volumeUnit === "L", gal = L ? v / 3.785411784 : v, wd = `${txt(rec.size)} ${txt(words)}`;
  // the shape is read from the size only, so a tank just named "Murder Bowl" still gets its footprint
  if (/\b(bowl|cube|hex|hexagon|corner|bow ?front|cylinder|column|pentagon|round|vase|jar|kreisel|sphere|globe|tub|stock ?tank|pond|barrel|bucket)\b/i.test(txt(rec.size))) return null;
  const m = STD_TANKS.find((x) => Math.abs(x.gal - gal) <= (L ? x.gal * 0.02 : 0.5));
  if (m && (m.gal === 20 || m.gal === 40) && new RegExp(`\\b${m.gal}\\s*(?:g|gal|gallons?)?\\s*(l|long)\\b`, "i").test(wd)) return { std: `${m.gal} Long`, gal: m.gal, l: m.gal === 20 ? 30 : 48, w: 12, h: m.gal === 20 ? 12 : 16 };
  return m || null;
};
// the assumed footprint of a saved tank: from its volume number as saved, else from the model's reading of its text (t)
const stdOf = (raw, t, name) => stdFoot(raw && sizeNum(raw.volume) != null ? raw : t, name);
const topArea = (t) => { const l = sizeNum(t && t.dimL), w = sizeNum(t && t.dimW); if (l == null || w == null) return t && t._std ? t._std.l * t._std.w : null; const k = t.dimUnit === "cm" ? 1 / 2.54 : 1; return l * k * w * k; };
// how much one top off can be: the tank's height in inches and what it holds in gallons (null: not known)
const topCap = (t) => {
  const k = t && t.dimUnit === "cm" ? 1 / 2.54 : 1, h = sizeNum(t && t.dimH) != null ? +t.dimH * k : t && t._std ? t._std.h : null;
  const v = sizeNum(t && t.volume), calc = t ? calcVol(t.dimL, t.dimW, t.dimH, t.dimUnit === "cm" ? "cm" : "in", "gal") : null;
  const gal = v != null ? (t.volumeUnit === "L" ? v / 3.785411784 : v) : calc != null ? calc : t && t._std ? t._std.gal : null;
  return { h: h != null ? Math.round(h * 10) / 10 : null, gal: gal != null ? Math.round(gal * 10) / 10 : null };
};
// a top off's stored fields for these inches: gal, in, and std when the footprint was assumed
const topExtra = (t, inch) => ({ gal: inGal(t, inch), in: inch, ...(t && t._std && !(sizeNum(t.dimL) != null && sizeNum(t.dimW) != null) ? { std: t._std.std } : {}) });
const inGal = (t, inch) => { const a = topArea(t); return a && +inch > 0 ? Math.round((a * +inch) / 231 * 10) / 10 : null; };
const inTxt = (v) => { const n = +v, w = Math.floor(n); return Math.abs(n - w - 0.5) < 1e-9 ? `${w || ""}½` : fmtNum(n); };
// a top off's amount as shown: "1 In (≈2.8 Gal)" by the inch, "2 gal" by the gallon, "" with none; and its summary words
const topAmt = (d) => (+d.in > 0 ? `${inTxt(d.in)} In${+d.gal > 0 ? ` (≈${fmtNum(+d.gal)} Gal)` : ""}` : +d.gal > 0 ? `${fmtNum(+d.gal)} gal` : "");
const topDetail = (inch, gal) => ` · ${fmtNum(inch)} in${gal ? ` (≈${fmtNum(gal)} gal)` : ""}`;
// ---- tank size: an optional volume (gal or L, kept as typed) and optional dimensions L x W x H (in or cm) ----
const VOL_UNITS = ["gal"], DIM_UNITS = ["in"]; // (US units only: a tank saved in L / cm is read as gal / in, cleanTank)
const sizeNum = (v) => (v === "" || v == null || typeof v === "object" || typeof v === "boolean" || !isFinite(+v) || +v <= 0 ? null : +v);
// the volume three dimensions make, in volUnit (null unless all three are there)
const calcVol = (l, w, h, dimUnit, volUnit) => {
  if (sizeNum(l) == null || sizeNum(w) == null || sizeNum(h) == null) return null;
  const cubic = +l * +w * +h, liters = dimUnit === "cm" ? cubic / 1000 : cubic * 0.016387064;
  return volUnit === "L" ? liters : liters / 3.785411784;
};
const oneDec = (v) => String(+v.toFixed(1)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
// "20 gal · 24 × 12 × 16 in", or "≈19.9 gal · 24 × 12 × 16 in" when only the dimensions are given; "" when nothing is
const sizeText = (t) => {
  const vu = VOL_UNITS.includes(t.volumeUnit) ? t.volumeUnit : "gal", du = DIM_UNITS.includes(t.dimUnit) ? t.dimUnit : "in";
  const dims = [t.dimL, t.dimW, t.dimH].map(sizeNum), calc = calcVol(t.dimL, t.dimW, t.dimH, du, vu);
  const vol = sizeNum(t.volume) != null ? `${oneDec(+t.volume)} ${vu}` : calc != null ? `≈${oneDec(calc)} ${vu}` : "";
  const dim = dims.some((x) => x != null) ? `${dims.map((x) => (x == null ? "?" : oneDec(x))).join(" × ")} ${du}` : "";
  return [vol, dim].filter(Boolean).join(" · ");
};
// ---- one reader for older text (D9, Stephen 26 Dec 2026): text that plainly reads as a number or date is read as it;
// anything else reads as nothing here, and the record keeps it exactly as typed (Edit Tank never rewrites a box not changed).
// A comma followed by exactly three digits is a thousands separator ("1,250"); any other comma, hex and exponents: not read.
const OLD_NUM = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)";
const oldNumTxt = (x) => +String(x).replace(/,/g, "");
// a schedule in days: 7, "7", "7 days", "3d", "2 weeks", "every 10 days", "daily", "weekly", "monthly"; null otherwise
const OLD_EVERY = { daily: 1, "every day": 1, "every other day": 2, weekly: 7, "every week": 7, biweekly: 14, fortnightly: 14, "every other week": 14, "every two weeks": 14, monthly: 30, "every month": 30, quarterly: 90 };
const oldDays = (v) => {
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "");
  if (OLD_EVERY[s] != null) return OLD_EVERY[s];
  const m = new RegExp(`^(?:every )?${OLD_NUM} ?(d|days?|w|wks?|weeks?|mo|mos|months?)?$`).exec(s);
  if (!m) return null;
  const u = m[2] || "d", k = /^w/.test(u) ? 7 : /^m/.test(u) ? 30 : 1;
  return oldNumTxt(m[1]) * k;
};
// a number with a unit or sign around it: "20 ppm", "78°F", "$12", "30%"; a range "6.5-7.0" gives both ends; null otherwise
const oldVal = (v) => {
  if (typeof v === "number") return isFinite(v) ? { v } : null;
  if (typeof v !== "string") return null;
  const s = v.trim();
  let m = new RegExp(`^[~≈<>≤≥]?\\s*\\$?\\s*${OLD_NUM}\\s*(?:°\\s*[fc]?|%|[a-z/]{1,6})?\\.?$`, "i").exec(s);
  if (m) return { v: oldNumTxt(m[1]) };
  m = new RegExp(`^${OLD_NUM}\\s*(?:-|–|to)\\s*${OLD_NUM}\\s*(?:°\\s*[fc]?|%|[a-z/]{1,6})?$`, "i").exec(s);
  if (m && oldNumTxt(m[1]) <= oldNumTxt(m[2])) return { v: oldNumTxt(m[1]), lo: oldNumTxt(m[1]), hi: oldNumTxt(m[2]) };
  return null;
};
// a date: ARC.oldDate (cards/shared.js), the one date reader: "2026-12-5", "12/20/2026", "2026/12/20", "Dec 18, 2026"
// an older free-text size: the volume ("20g", "40g Breeder", "~20 gal", "10g (rack)", "about 31 gal cube") and dimensions
// anywhere in it ("75 gallon (48x18x21)", '36"x18"x16"', "20x18x20 in"); null when it has neither. US units only (Stephen,
// 27 Dec 2026): "20L" / "40L" are the 20 Long / 40 Long (gallons); liters only when it says liters or ltr. Read for the
// model only: Edit Tank keeps the text as typed unless the size boxes are changed (test3150-3156).
const parseOldSize = (text) => {
  const s = String(text || "").trim(); if (!s) return null;
  const N = "(?:^|[^\\w.,])" + OLD_NUM, out = {};
  const IN = `\\s*(?:"|''|in(?:ch(?:es)?)?\\b|cm\\b)?\\s*`;
  let m = new RegExp(`${N}${IN}[x×*]\\s*${OLD_NUM}${IN}[x×*]\\s*${OLD_NUM}\\s*("|''|in(?:ch(?:es)?)?\\b|cm\\b)?`, "i").exec(s);
  if (m) {
    const k = /cm/i.test(m[0]) ? 1 / 2.54 : 1, r = (x) => +(oldNumTxt(x) * k).toFixed(1);
    if ([m[1], m[2], m[3]].every((x) => oldNumTxt(x) > 0)) Object.assign(out, { dimL: r(m[1]), dimW: r(m[2]), dimH: r(m[3]), dimUnit: "in" });
  }
  if ((m = new RegExp(`${N}\\s*(?:g|gal|gals|gallons?)\\b\\.?`, "i").exec(s))) out.volume = oldNumTxt(m[1]);
  else if ((m = new RegExp(`${N}\\s*(?:ltrs?|liters?|litres?)\\b`, "i").exec(s))) out.volume = +(oldNumTxt(m[1]) / 3.785411784).toFixed(1);
  else if ((m = new RegExp(`${N}\\s*(?:l|long)\\b`, "i").exec(s)) && (/long/i.test(m[0]) || [20, 40].includes(oldNumTxt(m[1])))) out.volume = oldNumTxt(m[1]);
  if (!(out.volume > 0)) delete out.volume; else out.volumeUnit = "gal";
  return Object.keys(out).length ? out : null;
};
// "1 jar", "2 jars": a plural unit loses its s for exactly one
const unitTxt = (qty, unit) => { const u = String(unit || ""); return +qty === 1 ? (/(ch|x)es$/i.test(u) ? u.slice(0, -2) : /[^s]s$/i.test(u) && u.length > 3 ? u.slice(0, -1) : u) : u; };
// ---- records as the card needs them: odd shapes (hand edits, a bad import) are read as empty instead of breaking the page ----
const txt = (v) => (typeof v === "string" ? v : typeof v === "number" && isFinite(v) ? String(v) : "");
const numOrNull = (v) => (v == null || v === "" || typeof v === "object" || typeof v === "boolean" || !isFinite(+v) ? null : +v);
const MAX_DAYS = 3650;
const NOID = "~noid~"; // the stand-in id of a tank saved without one (never saved: _script swaps it first)
// a list row's place in the saved list (not saved, not copied by a spread): Edit Tank keeps a row left as drawn exactly as saved
const rowAt = (q, i) => Object.defineProperty(q, "_ri", { value: i, enumerable: false });
// rows the form can't show (no name, no key, no id) go back into the saved list at their own places (R7)
const keepHidden = (out, rawArr, hidden) => {
  const res = [...out]; // [row, its place in the saved list or null]
  (Array.isArray(rawArr) ? rawArr : []).forEach((x, i) => { if (!hidden(x)) return; let at = res.findIndex(([, ri]) => ri != null && ri > i); if (at < 0) at = res.length; res.splice(at, 0, [x, i]); });
  return res.map(([x]) => x);
};
// (a month: "2024-12", "12/2024", "Dec 2024", "December 2024", "Nov '24" count from its 1st; years only: the earliest one's
// Jan 1, "2024-2025" too; R8)
const START_MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const startApprox = (s) => {
  const x = s.trim(), m = /^((?:19|20)\d{2})-(0?[1-9]|1[0-2])$/.exec(x), m2 = /^(0?[1-9]|1[0-2])\/((?:19|20)\d{2})$/.exec(x);
  const m3 = /^([a-z]{3})[a-z]*\.?,?\s+(?:'|’)?(\d{1,2}|(?:19|20)\d{2})$/i.exec(x), mi = m3 ? START_MON.indexOf(m3[1].toLowerCase()) : -1;
  // (a month and a day with no year, "Dec 15" or "Mar 24", is that day in the latest year it has passed: Dec 15, 2026 on Dec 27,
  // 2026, never December 2015; a year is written with an apostrophe or 4 digits, "Nov '24", R9)
  const md = m3 && mi >= 0 && /^\d{1,2}$/.test(m3[2]) && !/['’]/.test(x) && +m3[2] >= 1 && +m3[2] <= 31 ? +m3[2] : 0;
  if (md) { const td = todayStr(), mk = (y) => `${y}-${String(mi + 1).padStart(2, "0")}-${String(md).padStart(2, "0")}`; let y = +td.slice(0, 4); if (mk(y) > td) y--; const d0 = realDate(mk(y)) ? mk(y) : realDate(mk(y - 1)) ? mk(y - 1) : ""; return d0 && d0 >= "1990-01-01" ? d0 : ""; }
  const ys = (x.match(/(?<!\d)(?:19|20)\d{2}(?!\d)/g) || []).sort();
  const ym = m ? [m[1], m[2]] : m2 ? [m2[2], m2[1]] : mi >= 0 && m3[2].length !== 1 ? [m3[2].length === 2 ? `20${m3[2]}` : m3[2], String(mi + 1)] : null;
  const d = ym ? `${ym[0]}-${ym[1].padStart(2, "0")}-01` : ys.length ? `${ys[0]}-01-01` : "";
  return d && realDate(d) && d >= "1990-01-01" && d <= todayStr() ? d : "";
};
const cleanTank = (raw, summary) => {
  const t = { ...raw };
  t.name = txt(summary);
  ["size", "group", "line", "started", "startedNote", "stock", "equipment", "lights", "plants", "notes", "food", "waterPreset", "plantLight"].forEach((k) => { if (t[k] != null && typeof t[k] !== "string") t[k] = txt(t[k]); });
  if (t.founders != null && typeof t.founders === "object") t.founders = "";
  // a Started / Added date in another shape ("12/26/2025", "Dec 26, 2025", "2025-12-5") is read by the one date reader
  // (ARC.oldDate, R6), so schedules, the popup, Share, Journal and cycling all see the same day; the record keeps the text
  ["started", "added"].forEach((k) => { if (typeof t[k] === "string" && t[k] && !realDate(t[k])) { const d = oldDate(t[k]); if (d) t[k] = d; } });
  // a Started that is only a month or a year, alone or in words ("2024-05", "2025", "Spring 2024"): schedules count from the
  // 1st of it (R7; never "In 7d" forever). The text stays as typed and is shown as typed.
  if (typeof t.started === "string" && t.started && !realDate(t.started)) { const y = startApprox(t.started); if (y) t._from = y; }
  // a number box saved as text ("75g" in Volume, "24 in", "about 75 gal", "75-80 gal" = 77.5): read by ARC.oldNum, the one
  // reader for old numbers (R6; the record keeps the text, test3152). oldVal is only for a water range's two ends.
  ["volume", "dimL", "dimW", "dimH"].forEach((k) => { if (t[k] != null && t[k] !== "") { const o = sizeNum(t[k]) == null && typeof t[k] === "string" ? oldNum(t[k]) : null; t[k] = sizeNum(t[k]) ?? (o > 0 ? o : ""); } });
  // an older text-only size that reads plainly as a number ("75g", "24x12x16 in") becomes the real fields, so every
  // feature gets a number (Stephen, 26 Dec 2026: typed text must never break features; test3117). The text stays as typed.
  // Words around it are fine ("40g Breeder", "75 gallon (48x18x21)"); only the boxes still empty are filled (test3150).
  { const o = parseOldSize(t.size), dimsSet = ["dimL", "dimW", "dimH"].some((k) => sizeNum(t[k]) != null);
    if (o && sizeNum(t.volume) == null && o.volume > 0) Object.assign(t, { volume: o.volume, volumeUnit: "gal" });
    if (o && !dimsSet && o.dimL > 0) Object.assign(t, { dimL: o.dimL, dimW: o.dimW, dimH: o.dimH, dimUnit: "in" }); }
  // US units only (Stephen, 24 Dec 2026): a size saved in liters / centimeters reads as gallons / inches, to 0.1
  if (t.volumeUnit === "L") { if (t.volume !== "" && t.volume != null) t.volume = +(+t.volume / 3.785411784).toFixed(1); t.volumeUnit = "gal"; }
  if (t.dimUnit === "cm") { ["dimL", "dimW", "dimH"].forEach((k) => { if (t[k] !== "" && t[k] != null) t[k] = +(+t[k] / 2.54).toFixed(1); }); t.dimUnit = "in"; }
  if (!VOL_UNITS.includes(t.volumeUnit)) t.volumeUnit = "gal";
  if (!DIM_UNITS.includes(t.dimUnit)) t.dimUnit = "in";
  // schedules: "7 days", "3d", "weekly", "monthly" read as days (oldDays); text that can't be read falls back as before
  const days = (v) => { const n = oldDays(v); return n != null && n > 0 ? Math.min(MAX_DAYS, Math.max(1, Math.round(n))) : null; };
  if (String(t.wcDays) !== "0" && t.wcDays != null && t.wcDays !== "") t.wcDays = days(t.wcDays) || 30;
  if (t.feedDays != null && t.feedDays !== "") t.feedDays = days(t.feedDays) || "";
  if (t.testDays != null && t.testDays !== "") t.testDays = days(t.testDays) || ""; // water tests: blank or 0 = no reminder
  if (t.topDays != null && t.topDays !== "") t.topDays = days(t.topDays) || ""; // top offs: blank or 0 = no reminder (test1402)
  t.livestock = (Array.isArray(t.livestock) ? t.livestock : []).filter((x) => x && typeof x === "object" && txt(x.name).trim()).map((x) => ({ ...x, name: txt(x.name), count: oldNum(x.count) })); // "12 adults" reads as 12
  if (t.equipmentList != null) t.equipmentList = (Array.isArray(t.equipmentList) ? t.equipmentList : []).filter((x) => x && typeof x === "object" && txt(x.name).trim()).map((x) => {
    const g = { ...x, name: txt(x.name) };
    if ("kind" in g) g.kind = txt(g.kind);
    if (g.every != null && g.every !== "") { const n = days(g.every); if (n) g.every = n; else if (numOrNull(g.every) === 0) g.every = 0; else delete g.every; }
    if (g.last != null) { const d = oldDate(g.last); if (d) g.last = d; else delete g.last; } // ("12/01/2026" reads as that day)
    if (g.added != null) { const d = oldDate(g.added); if (d) g.added = d; else delete g.added; } // (R7: the one date reader too)
    return g;
  });
  if (t.waterParams != null) t.waterParams = (Array.isArray(t.waterParams) ? t.waterParams : []).map((x, i) => [x, i]).filter(([x]) => x && typeof x === "object" && typeof x.k === "string" && x.k).map(([x, i]) => {
    const q = rowAt({ ...x }, i);
    ["name", "unit"].forEach((k) => { if (k in q) q[k] = txt(q[k]); });
    // "20 ppm" reads as 20; a range typed in one box ("6.5-7.0") gives both ends when the other box is empty
    const rd = {}; ["lo", "hi"].forEach((k) => { if (k in q) { const n = numOrNull(q[k]), o = n == null ? oldVal(q[k]) : null; rd[k] = n != null ? { v: n } : o; } });
    ["lo", "hi"].forEach((k) => { if (!(k in q)) return; const o = rd[k]; if (!o) delete q[k]; else q[k] = o.lo != null ? (k === "lo" ? o.lo : o.hi) : o.v; });
    for (const k of ["lo", "hi"]) { const o = rd[k], other = k === "lo" ? "hi" : "lo"; if (o && o.lo != null && q[other] == null) q[other] = other === "lo" ? o.lo : o.hi; }
    return q;
  });
  if (t.doses != null) t.doses = (Array.isArray(t.doses) ? t.doses : []).map((x, i) => [x, i]).filter(([x]) => x && typeof x === "object" && txt(x.what).trim()).map(([x, i]) => {
    const q = rowAt({ ...x, what: txt(x.what) }, i);
    if ("unit" in q) q.unit = txt(q.unit);
    if ("every" in q) { const n = days(q.every); if (n) q.every = n; else delete q.every; }
    // On These Days (1.0.4): weekdays 0 = Sun … 6 = Sat, any mix; none readable = every N days as before
    if ("weekdays" in q) { const w = wdClean(q.weekdays); if (w.length) q.weekdays = w; else delete q.weekdays; }
    if ("amount" in q) { const n = oldNum(q.amount); if (n == null) delete q.amount; else q.amount = n; } // ("2 mL" reads as 2, R7)
    if ("added" in q) { const d = oldDate(q.added); if (d) q.added = d; else delete q.added; } // (the day the row was added: E3 #7)
    return q;
  });
  if (t.qDays != null && t.qDays !== "") t.qDays = days(t.qDays) || ""; // ("14 days" reads as 14, R7; unreadable: the default 28)
  if (t.fastDays != null) t.fastDays = Array.isArray(t.fastDays) ? t.fastDays.filter((d) => typeof d === "string") : [];
  if (Array.isArray(t.plants2)) t.plants2 = cleanPlants(t.plants2); else delete t.plants2; // no list yet: the Plants note is offered for review
  return t;
};
// Time Of Day On Water Tests (test2000-2004): a test keeps the time it was taken as `time`, "HH:MM" (24-hour); older
// entries have none and show no time. It orders the day's entries (the sort key is that day's start plus the time).
const okTime = (x) => typeof x === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const clockTxt = (x) => { if (!okTime(x)) return ""; const [h, m] = x.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const devDates = () => typeof window !== "undefined" && !!window.ARC_DEVICE_DATES;
// the clock now, in the zone the page works in (the dashboard: Arizona, as todayStr)
const nowHm = () => { const t = devDates() ? new Date() : new Date(Date.now() - 7 * 3600000), p = (n) => String(n).padStart(2, "0"); return devDates() ? `${p(t.getHours())}:${p(t.getMinutes())}` : `${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`; };
const timeKey = (date, time) => { const [h, m] = time.split(":").map(Number); if (devDates()) { const [y, mo, d] = date.split("-").map(Number); return new Date(y, mo - 1, d, h, m).getTime(); } return dnum(date) + 7 * 3600000 + (h * 60 + m) * 60000; };
const cleanLog = (raw) => {
  const d = { ...raw };
  // a date an older version or the Home Assistant chat saved in another shape ("12/19/2026", "2026-12-5") is read as that
  // day (test3170); the record keeps what it had until the entry is edited
  d.date = oldDate(d.date);
  d.type = txt(d.type) || "note";
  const sk = numOrNull(d.sortKey); d.sortKey = sk != null ? sk : d.date ? dnum(d.date) : 0;
  if (d.type === "test" && "time" in d) { if (!okTime(d.time)) delete d.time; else if (d.date) d.sortKey = timeKey(d.date, d.time); }
  ["what", "buyer", "note", "cat", "unit"].forEach((k) => { if (d[k] != null && typeof d[k] !== "string") d[k] = txt(d[k]); });
  if (d.tankId != null && typeof d.tankId === "object") d.tankId = null;
  // numbers saved as text ("30%", "$12", "78°F", "7.2-7.4", "<5") read as the number they say; text that can't be read
  // is left out here (shown as no value), never written back
  // (within the ranges the Siphon sync keeps, R9: a "150%" water change, a "-$5" sale or "-3 fish" is no value, as 150 is)
  const LOG_RANGE = { count: [0, 1e6], pct: [0, 100], price: [0, 1e7], fee: [0, 1e7], days: [0, 3650] };
  Object.keys(d).forEach((k) => { if (["count", "pct", "price", "fee", "days", "amount", "gal", "in"].includes(k) || k.startsWith("p_")) { const n = oldNum(d[k], k === "p_temp" ? "temp" : ""), lim = LOG_RANGE[k]; if (n == null || (lim && !(n >= lim[0] && n <= lim[1]))) delete d[k]; else d[k] = n; } });
  return d;
};
// a tank that couldn't be worked out at all: still listed, so the rest of the page works
const brokenTank = (it) => { const d = parse(it && it.description); return { id: d.id, archived: !!d.archived, planned: !!d.planned, group: txt(d.group), name: txt(it && it.summary), uid: it && it.uid, broken: true, logs: [], status: "none", statusText: "⚠️ Can't Show This One", moltInfo: [], gear: [], gearDue: [], livestock: [], wp: [], tests: [], latest: {}, outRange: [], doses: [], fastDays: [], feedDays: 0, treats: [], treatRun: [], quar: [], rising: [] }; };
// which sale category an animal belongs to: by its name, then by its tank's section
const catFor = (t, what) => { const n = String(what || "").toLowerCase(); if (/snail|nerite|ramshorn/.test(n)) return "Snails"; if (/shrimp|caridina/.test(n)) return "Shrimp"; if (/crayfish|crawfish|lobster|crab|clam|mussel/.test(n)) return "Inverts"; if (/fish/.test(n)) return "Fish"; const g = t && t.group; return g === "Shrimp" ? "Shrimp" : g === "Fish" ? "Fish" : g === "Invert" ? "Inverts" : "Other"; };
// animals in a shrimp tank that are not shrimp (their counts stay out of the shrimp estimate)
const NOT_SHRIMP = /snail|nerite|ramshorn|limpet|fish|pleco|otocinclus|cory|tetra|guppy|rasbora|betta/i;
const fmtVal = (p, v) => { const u = wpUnit(p); return `${fmtNum(dispV(p.k, v))}${/^°[FC]$/.test(u) ? u : u ? ` ${u}` : ""}`; };
const hasRange = (p) => p.lo != null || p.hi != null;
const rangeTxt = (p) => { const n = (x) => fmtNum(dispV(p.k, x)); return !hasRange(p) ? "" : p.lo == null ? `≤${n(p.hi)}` : p.hi == null ? `≥${n(p.lo)}` : p.lo === p.hi ? n(p.lo) : `${n(p.lo)}–${n(p.hi)}`; };
const rangeU = (p) => { const u = wpUnit(p), r = rangeTxt(p); return !r ? "" : `${r}${/^°[FC]$/.test(u) ? u : u ? ` ${u}` : ""}`; }; // ("75–80°F", "≤160 ppm")
// compared in the unit shown: in °C a value on the shown edge (82 °F = 27.8 °C) is in range (0.05 °C slack)
const outOf = (p, v) => { const sl = p.k === "temp" && TU === "C" ? 0.05 : 0, c = (x) => (sl ? +dispV(p.k, x) : +x); return (p.lo != null && c(v) < c(p.lo) - sl) || (p.hi != null && c(v) > c(p.hi) + sl); };
// test results a kit can't give: refused when typed (values already saved are shown as they are)
const WP_RANGE = { ph: [0, 14], temp: [32, 120], gh: [0, 50], kh: [0, 50], nh3: [0, 20], no2: [0, 20], no3: [0, 500], po4: [0, 500], tds: [0, 5000] };
// a water value's limits as [lo, hi] (a kit value's real range; a custom value: 0 to 100,000)
const wpLim = (k) => (k === "temp" && TU === "C" ? [0, 49] : WP_RANGE[k] || [0, 100000]); // 0-49 °C is the same span as 32-120 °F
const wpRangeTxt = (k) => wpLim(k).map((x) => x.toLocaleString("en-US")).join(" To ");
const readWp = (text, k, label) => {
  // every refusal names the value's own range (R6: never "0 To 1,000,000" or "Can't Be Negative" for a pH)
  const s0 = String(text == null ? "" : text).trim();
  if (/^-\s*[\d.,]*\d/.test(s0)) return { err: `⚠️ ${label} ${s0} Is Not Possible (${wpRangeTxt(k)})` };
  const x = readNum(text, "big", label); if (x.err || x.v == null) return x;
  const inC = k === "temp" && TU === "C";
  const [lo, hi] = wpLim(k);
  if (x.v < lo || x.v > hi) return { err: `⚠️ ${label} ${fmtNum(x.v)} Is Not Possible (${wpRangeTxt(k)})` };
  return inC ? { ...x, v: c2f(x.v) } : x;
};
// a custom water value's key: from its name, or (a name with no a-z / 0-9, e.g. "硬度") from a short hash of it
const customKey = (name) => {
  const slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  if (slug) return `c_${slug}`;
  let h = 2166136261; for (const ch of String(name)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return `c_x${h.toString(36)}`;
};
// "$12.5" in a toast is shown as "$12.50" (whole amounts stay "$12")
// and "$123456.78" as "$123,456.78"
const moneyTxt = (m) => String(m).replace(/\$(\d[\d,]*)\.(\d)(?!\d)/g, (_, a, b) => `$${a}.${b}0`).replace(/\$(\d{4,})(?![\d,])/g, (_, a) => `$${a.replace(/\B(?=(\d{3})+$)/g, ",")}`);
// the name a supply is compared by: case and runs of spaces don't count
// a Room Equipment record (kind "gear") in the supplies list: not a supply (block "Room Equipment" at the end)
const isRoomGear = (it) => { const d = it && typeof it.description === "string" && it.description.indexOf('"gear"') >= 0 ? parse(it.description) : null; return !!(d && d.kind === "gear"); };
const supKey = (n) => String(n || "").toLowerCase().replace(/\s+/g, " ").trim();
// ---- supplies running out (pure; window.ARC.SUPRUN; tests 1410-1419) ----
// A liquid supply has a bottle size (`size` in mL or fl oz, `sizeU`); its mL Left is the mL it had at `mlAt` (`ml0`, set by
// a New Bottle or a correction) minus every Dose entry naming it logged after that, so Undo, Edit and Delete of a dose put it
// right by themselves. A count supply (tabs, caps…) works the same from its On Hand (`qty` as at `qAt`). A CO2 cylinder
// (`sizeU` "lb") forecasts its next refill from the gaps between its Refilled dates.
const SUPRUN = (() => {
  const ML = { ml: 1, milliliter: 1, millilitre: 1, tsp: 4.93, teaspoon: 4.93, tbsp: 14.79, tablespoon: 14.79, drop: 0.05, "fl oz": 29.5735, floz: 29.5735, l: 1000, liter: 1000, litre: 1000 };
  // one word per kind of thing counted: "Tablets" = "tab", "capsules" = "cap"
  const unitKey = (u) => { let k = String(u || "").toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim(); if (k.length > 3 && /[^s]s$/.test(k)) k = k.slice(0, -1); return { tablet: "tab", capsule: "cap", piece: "pc" }[k] || k; };
  const COUNTED = new Set(["tab", "cap", "pod", "stick", "ball", "spike", "pellet", "pc", "plug", "pack", "sachet"]);
  const toMl = (amount, unit) => { const a = Number(amount), f = ML[unitKey(unit)] || ML[String(unit || "").toLowerCase().trim()]; return Number.isFinite(a) && a > 0 && f ? a * f : null; };
  const sizeMl = (s) => (s && Number(s.size) > 0 && ["mL", "fl oz"].includes(s.sizeU) ? Number(s.size) * (s.sizeU === "fl oz" ? 29.5735 : 1) : null);
  const isCo2 = (s) => !!(s && Number(s.size) > 0 && s.sizeU === "lb");
  // how much of a count supply one dose used: its amount when the dose's unit is the supply's (or, with no unit, when the
  // supply counts single things: tabs, caps…), 1 with no amount; null when it isn't counted in that supply (mL of a bottle)
  const doseCount = (amount, unit, supUnit) => {
    const su = unitKey(supUnit), du = unitKey(unit), a = Number(amount), n = Number.isFinite(a) && a > 0 ? a : 1;
    if (!su || ML[su]) return null;
    if (!du) return COUNTED.has(su) ? n : null;
    return du === su ? n : null;
  };
  // the use rate from the newest 8 weeks of uses ([{date, amt}]): with 3 or more on 2 days or more, the amount used a day
  // (the last use's amount over the days from the first to the last; once it's been over twice the usual gap since the last,
  // the uses since the first over the days to today, so a pause slows the forecast down). null when there isn't enough.
  const rate = (uses, today, win = 56) => {
    const from = addDays(today, -(win - 1));
    const xs = (uses || []).filter((u) => u && realDate(u.date) && u.date >= from && u.date <= today && Number(u.amt) > 0).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (xs.length < 3) return null;
    const first = xs[0], last = xs[xs.length - 1], span = daysBetween(first.date, last.date);
    if (!(span >= 1)) return null;
    const sum = xs.reduce((n, u) => n + Number(u.amt), 0), gap = span / (xs.length - 1), since = daysBetween(last.date, today);
    const r = since > 2 * gap ? (sum - Number(first.amt)) / daysBetween(first.date, today) : (sum - Number(last.amt)) / span;
    return r > 0 ? { perDay: r, n: xs.length, from: first.date } : null;
  };
  // days left at that rate (whole days, rounded down) and the day it runs out
  const forecast = (left, uses, today, win) => {
    const r = rate(uses, today, win); if (!r || !(Number(left) >= 0)) return null;
    return forecastAt(left, r.perDay, today, r.n);
  };
  // the same at a rate already known (an Automatic Dose pump's mL a day: its own schedule, so an uneven week or a pump
  // that hasn't started yet still has a forecast)
  const forecastAt = (left, perDay, today, n = 0) => {
    if (!(Number(left) >= 0) || !(perDay > 0)) return null;
    const days = Math.max(0, Math.floor(Number(left) / perDay + 1e-9));
    return { days, date: addDays(today, days), perDay, n };
  };
  // CO2: the gaps between refills (a second one within 3 days is the same refill), the newest 6: their average is how long a
  // cylinder usually lasts; the next refill is that long after the last. Needs 2 refills.
  const refill = (dates, today) => {
    const ds = [...new Set((dates || []).filter((d) => realDate(d) && d <= today))].sort();
    const kept = []; for (const d of ds) if (!kept.length || daysBetween(kept[kept.length - 1], d) >= 3) kept.push(d); else kept[kept.length - 1] = d;
    if (kept.length < 2) return null;
    const gaps = kept.slice(1).map((d, i) => daysBetween(kept[i], d)).slice(-6), avg = Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length);
    const last = kept[kept.length - 1], next = addDays(last, avg);
    return { avg, n: gaps.length, last, next, days: daysBetween(today, next) };
  };
  const span = (d) => (d >= 365 ? `${Math.round(d / 365)} Year${Math.round(d / 365) === 1 ? "" : "s"}` : d >= 60 ? `${Math.round(d / 30)} Months` : d >= 14 ? `${Math.round(d / 7)} Weeks` : `${d} Day${d === 1 ? "" : "s"}`);
  const leftTxt = (f) => (!f ? "" : f.days <= 0 ? "Runs Out Today" : `About ${span(f.days)} Left`);
  const outTxt = (f) => (!f || f.days <= 0 ? "" : `Runs Out Around ${prettyShort(f.date)}`);
  const nextTxt = (c) => (!c ? "" : c.days === 0 ? "Refill Due Today" : c.days < 0 ? `Refill Was Due Around ${prettyShort(c.next)}` : `Next Refill Around ${prettyShort(c.next)}`);
  const lastsTxt = (c) => (!c ? "" : `${c.n > 1 ? "Usually Lasts" : "Last One Lasted"} ${span(c.avg)}`);
  const LOW_DAYS = 14;
  const lowDays = (s) => { const n = Number(s && s.lowDays); return Number.isFinite(n) && n >= 0 && n <= 365 ? n : LOW_DAYS; };
  return { ML, unitKey, toMl, sizeMl, isCo2, doseCount, rate, forecast, forecastAt, refill, span, leftTxt, outTxt, nextTxt, lastsTxt, LOW_DAYS, lowDays };
})();
window.ARC.SUPRUN = SUPRUN;
// ---- one reader for a tank's water (D9, Stephen 27 Dec 2026: a tank never has a size in one place and "no size yet" in
// another). Always read a MODEL tank (cleanTank has already turned old text like "90g" or "48x18x21" into volume / dims):
// its Volume, else what its three dimensions make; gallons, or null. Calculators, stocking, Share, Journal, sort by size,
// the importer and the planner all use this (test3176). A raw saved record goes through rawTankGal (cleanTank first).
const tankGal = (t) => {
  if (!t) return null;
  const v = sizeNum(t.volume);
  if (v != null) return t.volumeUnit === "L" ? v / 3.785411784 : v;
  return calcVol(t.dimL, t.dimW, t.dimH, t.dimUnit === "cm" ? "cm" : "in", "gal");
};
const rawTankGal = (rec, name) => { try { return tankGal(cleanTank(rec && typeof rec === "object" ? rec : {}, name != null ? name : rec && rec.name)); } catch (e) { return null; } };
window.ARC.tankGal = tankGal; window.ARC.rawTankGal = rawTankGal;
// the supply fields Edit Supply's run-out part writes (others, like `refills`, are kept as they are)
const SUP_RUN_KEYS = ["size", "sizeU", "ml0", "mlAt", "mlDay", "lowDays", "remind"];
const mlTxt = (v) => `${fmtNum(Math.round(Number(v) * 10) / 10)} mL`;
// ---- automatic doses and seasonal schedules (pure; window.ARC.AUTODOSE, window.ARC.SEASON; tests 2060-2079) ----
// Automatic Doses (Siphon Pro): a dosing pump's schedule on a tank (`autoDoses`), counted by Siphon itself so a bottle's
// mL Left and its run-out forecast stay right without a Dose entry every day. Each record is one version of a pump line
// (`sid`): {id, sid, what, ml (per dose), per (doses a day), wd (weekdays 0-6, null = every day), from, to?, paused?, gone?}.
// A change ends the old version yesterday and starts a new one today, so the past is never counted again.
const AUTODOSE = (() => {
  const clean = (x) => {
    if (!x || typeof x !== "object" || !realDate(x.from) || !String(x.what || "").trim()) return null;
    const ml = Number(x.ml), per = Math.round(Number(x.per) || 1);
    if (!(ml > 0) || ml > 10000 || per < 1 || per > 48) return null;
    const wd = Array.isArray(x.wd) ? [...new Set(x.wd.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : null;
    return { ...x, what: String(x.what).trim(), ml, per, wd: wd && wd.length && wd.length < 7 ? wd : null, to: realDate(x.to) ? x.to : null };
  };
  const list = (t) => (t && Array.isArray(t.autoDoses) ? t.autoDoses.map(clean).filter(Boolean) : []);
  // the newest version of each pump line, in the order they were set up
  const lines = (t) => {
    const by = new Map();
    for (const x of list(t)) { const k = String(x.sid || x.id); const o = by.get(k); if (!o || x.from > o.from || (x.from === o.from && !x.to)) by.set(k, x); }
    return [...by.values()].filter((x) => !x.gone);
  };
  const isOn = (x, today) => !x.to || x.to >= today;
  // every day a version doses, up to today (the pump runs on its own: today counts), at most 3 years back
  const days = (x, today) => {
    const end = x.to && x.to < today ? x.to : today, out = [];
    let d = x.from; const floor = addDays(today, -1095); if (d < floor) d = floor;
    for (let i = 0; d && d <= end && i < 1200; i++, d = addDays(d, 1)) if (!x.wd || x.wd.includes(new Date(dnum(d)).getUTCDay())) out.push(d);
    return out;
  };
  // the doses as entries the supplies count from: {what, date, amount (mL), unit} (no logged time: a bottle set today
  // counts them from tomorrow, as an older entry with no time)
  const uses = (t, today) => list(t).flatMap((x) => days(x, today).map((date) => ({ what: x.what, date, amount: +(x.ml * x.per).toFixed(3), unit: "mL" })));
  const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const daysTxt = (x) => (!x.wd ? "Every Day" : x.wd.map((d) => WD[d]).join(", "));
  const doseTxt = (x) => `${fmtNum(x.ml)} mL${x.per > 1 ? ` × ${x.per} A Day` : ""}`;
  const perDay = (x) => (x.ml * x.per * (x.wd ? x.wd.length : 7)) / 7;
  return { clean, list, lines, isOn, days, uses, daysTxt, doseTxt, perDay, WD };
})();
window.ARC.AUTODOSE = AUTODOSE;
// Seasonal Schedules (free): a tank's `seasons` {key: rule} (keys wc, feed, test, top, gear:<name key>, dose:<name key>).
// A rule {on: [months 1-12 it runs], alt: {m: [months], every: N days}}: outside `on` nothing is due; after a time done in
// an `alt` month the schedule's interval is N days (the month it was last done in decides, never today's month, so a due
// date doesn't jump overnight when the month changes and the reminders made earlier say the same as Today). The schedule
// itself is unchanged: `next` only moves its due date.
const SEASON = (() => {
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  // (a month or a count is a number, or digits as text: true, [4] and "" are no month, R9; fish_tank_update refuses them too)
  const numOk = (v) => typeof v === "number" || (typeof v === "string" && /^\s*\d+\s*$/.test(v));
  const ms = (a) => (Array.isArray(a) ? [...new Set(a.filter(numOk).map(Number).filter((m) => Number.isInteger(m) && m >= 1 && m <= 12))].sort((x, y) => x - y) : []);
  const clean = (r) => {
    if (!r || typeof r !== "object") return null;
    const on = ms(r.on), am = r.alt && typeof r.alt === "object" ? ms(r.alt.m) : [], ev = r.alt && numOk(r.alt.every) ? Math.round(Number(r.alt.every)) : 0;
    const alt = am.length && ev >= 1 && ev <= MAX_DAYS ? { m: am, every: ev } : null;
    const out = {}; if (on.length && on.length < 12) out.on = on; if (alt) out.alt = alt;
    return Object.keys(out).length ? out : null;
  };
  const of = (t, key) => clean(t && t.seasons && typeof t.seasons === "object" ? t.seasons[key] : null);
  const mon = (d) => +String(d).slice(5, 7);
  const runs = (r, d) => !r || !r.on || r.on.includes(mon(d));
  const every = (r, base, d) => (r && r.alt && r.alt.m.includes(mon(d)) ? r.alt.every : base);
  const first = (d) => `${String(d).slice(0, 8)}01`;
  const nextMonth = (d) => first(addDays(first(d), 32));
  // the first day on or after d that it runs
  const nextOn = (r, d) => { if (runs(r, d)) return d; let x = nextMonth(d); for (let i = 0; i < 12; i++, x = nextMonth(x)) if (runs(r, x)) return x; return d; };
  // the first day of the run of months d is in (null: it runs all year)
  const runStart = (r, d) => { if (!r || !r.on) return null; let x = first(d); for (let i = 0; i < 12; i++) { const p = addDays(x, -1); if (!runs(r, p)) return x; x = first(p); } return null; };
  // when a schedule every `base` days, last done on lastD (or counting from from0), is next due, as seen on today
  const next = (r, base, lastD, from0, today) => {
    const ref = lastD || from0; if (!r) return addDays(ref, base);
    let n = addDays(ref, every(r, base, ref)); if (!n) return null; // (the interval of the month it was last done in)
    if (!runs(r, today)) return nextOn(r, n > today ? n : today); // off now: due on its first day back
    const rs = runStart(r, today);
    if (rs && n < rs) n = rs; // it was off since then: due from the season's first day, not overdue all winter
    return runs(r, n) ? n : nextOn(r, n);
  };
  // month lists as words: [4..10] "Apr–Oct", [12, 1, 2] "Dec–Feb", [1, 3] "Jan, Mar"
  const monthsTxt = (a) => {
    const s = ms(a); if (!s.length) return ""; if (s.length === 12) return "All Year";
    const set = new Set(s), runsL = [];
    let startM = s.find((m) => !set.has(m === 1 ? 12 : m - 1)) || s[0];
    const seen = new Set();
    for (let k = 0; k < 12 && seen.size < s.length; k++) {
      const m = ((startM - 1 + k) % 12) + 1; if (!set.has(m) || seen.has(m)) continue;
      let e = m; seen.add(m); while (set.has((e % 12) + 1) && !seen.has((e % 12) + 1)) { e = (e % 12) + 1; seen.add(e); }
      runsL.push(m === e ? MON[m - 1] : `${MON[m - 1]}–${MON[e - 1]}`);
    }
    return runsL.join(", ");
  };
  const txt = (r) => (!r ? "" : [r.on ? `Runs ${monthsTxt(r.on)}` : "", r.alt ? `Every ${r.alt.every} Day${r.alt.every === 1 ? "" : "s"} In ${monthsTxt(r.alt.m)}` : ""].filter(Boolean).join(" · "));
  const offTxt = (r, today) => (runs(r, today) ? "" : `Off Season · Back In ${MONTHS[mon(nextOn(r, today)) - 1]}`);
  return { MON, MONTHS, clean, of, runs, every, nextOn, runStart, next, monthsTxt, txt, offTxt };
})();
window.ARC.SEASON = SEASON; window.ARC.oldDays = oldDays; // (the Siphon sync's cleaner reads schedules with it, R8)
// Maintenance Days (free; the Siphon app's More → Maintenance Days; tests 2900-2929): weekdays the keeper does tank work
// on ({days: ISO weekdays 1-7, Mon = 1; mode: earlier | closest | later}). Jobs keep their intervals; only where a due
// date lands moves onto one of those days. The due date is always worked out first from the day the job was really done
// (SEASON.next), then moved, so nothing drifts. No days or all 7: nothing moves. A job that comes round more often than
// the longest gap between the days (daily feeding, every 3 days with Mon only) stays exact, as does a tank with Keep
// Exact Date (maintExact). Never moved: treatments, quarantine, cycling, supply run-out, one-off dates.
// The app keeps the setting in the phone's data folder (maintdays.json, in every backup) and gives it to the card as
// window.ARC.maintDays; the dashboard has none, so nothing moves there.
const MAINT = (() => {
  const DN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], MODES = ["earlier", "closest", "later"];
  const MODE_TXT = { earlier: "Earlier", closest: "Closest", later: "Later" };
  const clean = (x) => {
    if (!x || typeof x !== "object") return { days: [], mode: "closest" };
    const days = Array.isArray(x.days) ? [...new Set(x.days.map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort((a, b) => a - b) : [];
    return { days, mode: MODES.includes(x.mode) ? x.mode : "closest" };
  };
  const on = (x) => { const c = clean(x); return c.days.length > 0 && c.days.length < 7; };
  const iso = (d) => new Date(dnum(d)).getUTCDay() || 7;
  // the longest gap in days between one maintenance day and the next, around the week (Mon only: 7; Mon + Fri: 4)
  const gap = (days) => (days.length < 2 ? 7 : Math.max(...days.map((d, i) => (i ? d - days[i - 1] : d + 7 - days[days.length - 1]))));
  // due ("YYYY-MM-DD", the schedule's real due date), set (the setting), ctx {today, lastDone, every (days), exact}
  // A missed maintenance day rolls the job forward to the first maintenance day on or after its real due date ("next"),
  // and it stays there day after day; it turns late only once that day has passed (a job that isn't late is never made
  // late, and the shown date never moves earlier). Odd inputs (tests 3050-3099, same in all three apps): every 0, missing
  // or not a number → no gap rule; a null ctx → {}; an impossible date → returned unchanged.
  const maintSnap = (due, set, ctx) => {
    const c = ctx && typeof ctx === "object" ? ctx : {};
    if (!realDate(due) || !on(set) || c.exact) return due;
    const s = clean(set), ev = (typeof c.every === "number" || typeof c.every === "string") && c.every !== "" ? Number(c.every) : NaN;
    if (ev > 0 && ev < gap(s.days)) return due;
    const has = (d) => s.days.includes(iso(d));
    let prev = due, next = due;
    for (let i = 0; i < 7 && !has(prev); i++) prev = addDays(prev, -1);
    for (let i = 0; i < 7 && !has(next); i++) next = addDays(next, 1);
    let out = s.mode === "earlier" ? prev : s.mode === "later" ? next : daysBetween(prev, due) <= daysBetween(due, next) ? prev : next;
    if (realDate(c.lastDone) && out <= c.lastDone) out = next; // never due on (or before) the day it was done
    if (realDate(c.today) && out < c.today) out = next; // a passed maintenance day rolls on to the one on or after the real date
    return out;
  };
  const txt = (x) => { const c = clean(x); return on(c) ? `${c.days.map((d) => DN[d - 1]).join(", ")} · ${MODE_TXT[c.mode]}` : "Off"; };
  return { DN, MODES, MODE_TXT, clean, on, iso, gap, maintSnap, snap: maintSnap, txt };
})();
const maintSnap = MAINT.maintSnap;
window.ARC.MAINT = MAINT; window.ARC.maintSnap = maintSnap;
// One value's history as a small SVG chart: target band shaded, water changes as dashed lines, out-of-range dots in red.
// A test with a time of day sits at that time in its day (two tests on one day side by side, in time order).
// Graph Overlays (Siphon Pro, test2010-2013): o.p2 / o.pts2 draw a second value on its own axis (right side: a dashed gold
// line with square dots), o.doses (dates) mark doses as small triangles along the bottom. Out of range stays a cross, so
// nothing relies on colour; the key under the chart names each mark.
const testChartHtml = (p, pts, wcDates, H = 90, o = {}) => { // (H: the app's Water tab draws it taller, the dots kept round)
  if (pts.length < 2) return `<div class="muted small">Log at least 2 tests with ${esc(wpName(p))} to see a graph.</div>`;
  const W = 300, today = todayStr(), p2 = o.p2 && (o.pts2 || []).length ? o.p2 : null, pts2 = p2 ? o.pts2 : [];
  const xm = (x) => dnum(x.date) + (okTime(x.time) ? (+x.time.slice(0, 2) * 60 + +x.time.slice(3)) * 60000 : 0);
  const all = pts.concat(pts2), t0 = Math.min(...all.map(xm)), t1 = Math.max(dnum(today), ...all.map(xm)), span = t1 - t0 || DAY;
  const yr = (list, q) => { const ys = list.map((x) => x.v).concat([q.lo, q.hi].filter((x) => x != null)); let a = Math.min(...ys), b = Math.max(...ys); const pad = (b - a) * 0.12 || Math.max(Math.abs(b) * 0.1, 0.5); return [a - pad, b + pad]; };
  const [y0, y1] = yr(pts, p), [z0, z1] = p2 ? yr(pts2, { lo: null, hi: null }) : [0, 1];
  // (a gutter on the left for the highest and lowest values, and 6 units in on the right, so no dot is cut by an edge;
  // with an overlay, a gutter on the right too for its axis)
  const R = p2 ? 40 : 6, dx = (ms) => 40 + ((ms - t0) / span) * (W - 40 - R);
  const px = (x) => dx(typeof x === "string" ? dnum(x) : xm(x)), py = (v) => H - ((v - y0) / (y1 - y0)) * H, pz = (v) => H - ((v - z0) / (z1 - z0)) * H;
  let band = "";
  if (hasRange(p)) {
    const top = py(p.hi != null ? p.hi : y1), bot = py(p.lo != null ? p.lo : y0);
    band = bot - top < 1.5 ? `<line x1="0" x2="${W}" y1="${top.toFixed(1)}" y2="${top.toFixed(1)}" stroke="var(--t-ok)" stroke-width="2" opacity=".5" vector-effect="non-scaling-stroke"/>`
      : `<rect x="0" y="${top.toFixed(1)}" width="${W}" height="${(bot - top).toFixed(1)}" fill="var(--t-ok)" opacity=".26"/>${[p.hi != null ? top : null, p.lo != null ? bot : null].filter((y) => y != null).map((y) => `<line x1="0" x2="${W}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" class="bedge" stroke="var(--t-ok)" stroke-width="1" style="stroke-dasharray:4 3" opacity=".9" vector-effect="non-scaling-stroke"/>`).join("")}`; // (the band clear on a dark theme, with a dashed edge at its low and high: Jan 1 2027)
  }
  const inT = (d) => dnum(d) >= dnum(dstrOf(t0)) && dnum(d) <= t1;
  const wcs = wcDates.filter(inT).map((d) => `<line x1="${px(d).toFixed(1)}" x2="${px(d).toFixed(1)}" y1="0" y2="${H}" stroke="var(--t-sky, #7cc4ff)" stroke-dasharray="3 3" opacity=".45" vector-effect="non-scaling-stroke"/>`).join("");
  const doses = [...new Set((o.doses || []).filter((d) => realDate(d) && inT(d)))];
  const doseHtml = doses.map((d) => { const cx = px(d); return `<path class="wdose" d="M${(cx - 3.5).toFixed(1)},${H} l3.5,-7 l3.5,7 z" fill="var(--t-soft)" opacity=".85"/>`; }).join("");
  const line = pts.map((x) => `${px(x).toFixed(1)},${py(x.v).toFixed(1)}`).join(" ");
  // out of range = a red cross (not just a red dot), so it doesn't rely on colour
  const dots = pts.map((x) => { const cx = px(x).toFixed(1), cy = py(x.v).toFixed(1); return outOf(p, x.v) ? `<path d="M${(cx - 3.2).toFixed(1)},${(cy - 3.2).toFixed(1)} l6.4,6.4 m0,-6.4 l-6.4,6.4" stroke="var(--t-late)" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/>` : `<circle cx="${cx}" cy="${cy}" r="2.6" fill="var(--t-accent)"/>`; }).join("");
  const line2 = p2 ? `<polyline class="wover" points="${pts2.map((x) => `${px(x).toFixed(1)},${pz(x.v).toFixed(1)}`).join(" ")}" fill="none" stroke="var(--t-warn)" stroke-width="1.6" stroke-dasharray="5 3" vector-effect="non-scaling-stroke"/>`
    + pts2.map((x) => { const cx = px(x), cy = pz(x.v); return `<rect x="${(cx - 2.4).toFixed(1)}" y="${(cy - 2.4).toFixed(1)}" width="4.8" height="4.8" fill="var(--t-warn)"/>`; }).join("") : "";
  const vals = pts.map((x) => x.v), inN = pts.filter((x) => !outOf(p, x.v)).length;
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const v2 = pts2.map((x) => x.v), lo2 = p2 ? Math.min(...v2) : 0, hi2 = p2 ? Math.max(...v2) : 0;
  const ax = (v, y, cls = "") => `<span class="wcax${cls}" style="top:${(y / H * 100).toFixed(1)}%" aria-hidden="true">${esc(v)}</span>`;
  const axes = ax(fmtVal(p, hi), py(hi)) + (hi !== lo ? ax(fmtVal(p, lo), py(lo)) : "") + (p2 ? ax(fmtVal(p2, hi2), pz(hi2), " r") + (hi2 !== lo2 ? ax(fmtVal(p2, lo2), pz(lo2), " r") : "") : "");
  const label = `${wpName(p)} Over Time, ${hasRange(p) ? `${inN} Of ${pts.length} Tests In Range` : `${pts.length} Tests`}${p2 ? `, With ${wpName(p2)} (${pts2.length} Tests, ${fmtVal(p2, lo2)} To ${fmtVal(p2, hi2)})` : ""}${doses.length ? `, ${doses.length} Dose${doses.length === 1 ? "" : "s"} Marked` : ""}`;
  // the key: a short line per mark, wrapping on a narrow phone
  const key = p2 || doses.length ? `<div class="wkey small" aria-hidden="true"><span><i class="wk1"></i>${esc(wpName(p))}</span>${p2 ? `<span><i class="wk2"></i>${esc(wpName(p2))} (Right)</span>` : ""}${wcs ? `<span><i class="wk3"></i>Water Change</span>` : ""}${doses.length ? `<span><i class="wk4">▲</i>Dose</span>` : ""}</div>` : "";
  const first = dstrOf(t0), last = pts.concat(pts2).map((x) => x.date).sort().pop();
  return `<div class="wcwrap"><svg class="hist wchart2" role="img" aria-label="${esc(label)}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${band}${wcs}${doseHtml}${line2}<polyline points="${line}" fill="none" stroke="var(--t-accent)" stroke-width="1.6" vector-effect="non-scaling-stroke"/>${dots}</svg>${axes}</div>${key}
    <div class="muted small">${esc(window.ARC.prettyRange(first, last))} · Low ${esc(fmtVal(p, lo))} · High ${esc(fmtVal(p, hi))}${hasRange(p) ? ` · ${inN} of ${pts.length} tests in the target band` : ""}${wcs && !key ? " · Dashed Lines: Water Changes" : ""}</div>`;
};
const dstrOf = (ms) => new Date(ms).toISOString().slice(0, 10);
// ---- export ----
const csvCell = (v) => {
  if (v == null) return "";
  if (typeof v === "number") return String(v);
  let s = String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const BOM = "\uFEFF"; // at the start of a CSV file so Excel reads accents; left out of a Copy
const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
// the kinds a Filter Clean (and Last Filter Clean) counts, as script.fish_log and the app's rules do
const FILTER_KINDS = ["canister", "sponge", "hob"];
const GEAR_KINDS = ["canister", "hob", "sponge", "co2", "chiller", "wavemaker", "airpump", "heater", "light", "other"];
const GEAR_DAYS = { canister: 60, hob: 30, sponge: 90, co2: 30, chiller: 90, wavemaker: 90, airpump: 180 };
const F_GROUPS = ["Fish", "Amphibian", "Invert", "Shrimp", "Other"];
const GEAR_LABEL = { canister: "Canister", hob: "HOB", sponge: "Sponge", co2: "CO2", chiller: "Chiller", wavemaker: "Wavemaker", airpump: "Air Pump", heater: "Heater", light: "Light", other: "Other" };
// what a piece's button says (and the word for it everywhere: "✓ Refilled", "Refilled 14d Ago", "Last Refilled"); stored on the
// piece as `act` (and `act2`, a second button) only when changed in Edit Tank, else from its name and kind (GEAR_ACT_DEFAULT)
const FILTER_GEAR = ["canister", "hob", "sponge"]; // (a filter: its status tile opens Filter Clean)
const GEAR_ACTS = ["Cleaned", "Refilled", "Replaced", "Changed", "Bulb Changed", "Checked", "Serviced", "Done"];
// the word in Due lines: "CO2 Check Due", "Drop Checker Refill Overdue"
const ACT_NOUN = { Cleaned: "Clean", Refilled: "Refill", Replaced: "Replacement", Changed: "Change", "Bulb Changed": "Bulb Change", Checked: "Check", Serviced: "Service", Done: "" };
// a piece's default buttons: its name first (a drop checker is refilled, root tabs and fertilizer replaced, a UV bulb changed),
// then its kind (filters, pumps, wavemakers, chillers and lights cleaned; a heater checked; CO2 checked or refilled; Other done)
const GEAR_ACT_DEFAULT = (g) => {
  const n = String((g && g.name) || ""), k = g && g.kind;
  if (/drop ?checker/i.test(n)) return ["Refilled", null];
  if (/root ?tab|fertili[sz]er/i.test(n)) return ["Replaced", null];
  if (/\buv\b/i.test(n)) return ["Bulb Changed", null];
  if (k === "co2") return ["Checked", "Refilled"];
  if (k === "heater") return ["Checked", null];
  if (["canister", "sponge", "hob", "wavemaker", "chiller", "airpump", "light"].includes(k)) return ["Cleaned", null];
  return ["Done", null];
};
// [first button, second button or null]: as saved in Edit Tank (act, act2: "" = none), else the defaults
const gearActs = (g) => {
  if (g && GEAR_ACTS.includes(g.act)) return [g.act, GEAR_ACTS.includes(g.act2) && g.act2 !== g.act ? g.act2 : null];
  return GEAR_ACT_DEFAULT(g);
};
// (a clean is what gear due means by default: "FX4 Overdue"; any other word is said: "Root tabs Replacement Overdue")
const actNoun = (g) => { const n = ACT_NOUN[gearActs(g)[0]] || ""; return n === "Clean" ? "" : n; };
// the tile's gear badge: the overdue pieces said Overdue and the ones due today said Due ("FX4 Overdue · CO2 Check Due"),
// two names at most (+N for the rest)
const gearBadge = (due) => {
  const nm = (g) => `${g.name}${actNoun(g) ? ` ${actNoun(g)}` : ""}`;
  const shown = due.filter((g) => g.late).concat(due.filter((g) => !g.late)).slice(0, 2), more = due.length - shown.length;
  const part = (list, word) => (list.length ? `${list.map(nm).join(", ")} ${word}` : "");
  const sl = shown.filter((g) => g.late), st = shown.filter((g) => !g.late);
  return [part(sl, "Overdue"), part(st, st.every((g) => g.never) ? "Never Logged" : "Due")].filter(Boolean).join(" · ") + (more > 0 ? ` +${more}` : "");
};
// species tips, most serious first (app/www/species.js warnings)
const SP_ORDER = ["water", "solo", "pred", "clash", "nip", "aggr", "size", "school", "range"];
// Tank editor list rows: each list is fields per row with + Add and ✕, no typed formats.
const rowX = `<button type="button" class="rx" data-rx="1" aria-label="Remove Row">✕</button>`;
// a temperature target shown in °C remembers its stored °F, so a save with the box untouched keeps it exactly
const tdf = (x, f) => (x.k === "temp" && TU === "C" && x[f] != null ? `data-f="${esc(x[f])}"` : "");
const numV = (v) => (v == null || v === "" ? "" : esc(fmtNum(v)));
// a box in an Edit Tank row with its own small label above it
const rf = (label, inner) => `<label class="rf"><span class="rfl">${label}</span>${inner}</label>`;
// a field with its unit after it, inside the field's label: "Every [ 90 ] days"
const sfx = (input, unit) => `<span class="rsfx">${input}<span class="rsfxu" aria-hidden="true">${unit}</span></span>`;
// Edit Tank's Button Says / Second Button for a piece (data-auto: still the defaults, so they follow a new name or kind)
const gearActSel = (x) => {
  const [a, a2] = gearActs(x), auto = !(x && GEAR_ACTS.includes(x.act));
  return `${rf("Button Says", `<select class="r-act" data-auto="${auto ? 1 : ""}" aria-label="Button Says">${GEAR_ACTS.map((w) => `<option value="${w}" ${w === a ? "selected" : ""}>${w}</option>`).join("")}</select>`)}${rf("Second Button", `<select class="r-act2" data-auto="${auto ? 1 : ""}" aria-label="Second Button"><option value="">None</option>${GEAR_ACTS.map((w) => `<option value="${w}" ${w === a2 ? "selected" : ""}>${w}</option>`).join("")}</select>`)}`;
};
// a Regular Dose's Repeat (1.0.4): Every N Days (the Every box) or On These Days (seven day boxes, any mix, Sun to Sat)
const doseWd = (x) => wdClean(x && x.weekdays);
const doseRepHtml = (x) => { const wd = doseWd(x).length > 0; return `${rf("Repeat", `<select class="r-rep" aria-label="Repeat"><option value="n" ${wd ? "" : "selected"}>Every N Days</option><option value="wd" ${wd ? "selected" : ""}>On These Days</option></select>`)}${rf("Every", sfx(`<input class="r-every" inputmode="numeric" placeholder="Off" value="${x.every && !wd ? esc(x.every) : ""}" aria-label="Every How Many Days">`, "days")).replace('class="rf"', `class="rf rf-every"${wd ? " hidden" : ""}`)}`; };
const doseDaysHtml = (x) => { const w = doseWd(x); return `<div class="days r-wd" role="group" aria-label="On These Days"${w.length ? "" : " hidden"}>${WDAYS.map((d, i) => `<label class="day"><input type="checkbox" class="r-wdd" value="${i}" ${w.includes(i) ? "checked" : ""} aria-label="${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][i]}"><span>${d}</span></label>`).join("")}</div>`; };
const ROWS = {
  ls: { add: "+ Add Livestock", head: ["Name", "Count"], html: (x = {}) => `<div class="erow" data-row="ls" data-orig="${esc(x.name || "")}" data-rid="${esc((x.base && typeof x.base === "object" && x.base.rid != null) ? x.base.rid : "")}" data-sp="${esc(typeof x.species === "string" ? x.species : "")}"><input class="r-name" maxlength="200" placeholder="e.g. Cherry shrimp" value="${esc(x.name || "")}" aria-label="Livestock Name"><input class="r-count" inputmode="numeric" placeholder="?" value="${x.count == null ? "" : esc(x.count)}" aria-label="Count (Blank If Unknown)">${rowX}<label class="rf rpaid"><span class="rfl">Paid $ For These (Optional)</span><input class="r-paid" inputmode="decimal" aria-label="Paid For These (Optional)"></label></div>` },
  gear: { add: "+ Add Equipment", head: ["Name", "Kind", "Every"], html: (x = {}) => { const kind = GEAR_KINDS.includes(x.kind) ? x.kind : "canister"; return `<div class="erow" data-row="gear" data-orig="${esc(x.name || "")}">${rf("Name", `<input class="r-name" maxlength="200" placeholder="e.g. FX6" value="${esc(x.name || "")}" aria-label="Equipment Name">`)}${rf("Kind", `<select class="r-kind" aria-label="Kind">${GEAR_KINDS.map((k) => `<option value="${k}" ${k === kind ? "selected" : ""}>${GEAR_LABEL[k]}</option>`).join("")}</select>`)}${rf("Every", sfx(`<input class="r-every" inputmode="numeric" placeholder="${GEAR_DAYS[kind] || "Off"}" value="${x.every != null && x.every !== "" ? esc(x.every) : ""}" aria-label="Every How Many Days">`, "days"))}${rowX}<div class="gacts">${gearActSel(x)}${rf(`Last ${gearActs(x)[0]}`, `<input class="r-last" type="date" max="${todayStr()}" value="${esc(realDate(x.last) ? x.last : "")}" aria-label="Last ${gearActs(x)[0]}">`).replace('class="rf"', 'class="rf rf-last"')}</div></div>`; } },
  wp: { add: "+ Add Water Value", head: ["Value", "Min", "Max"], html: (x = {}) => { const custom = !!x.k && !WP[x.k]; const k = custom ? "custom" : x.k || ""; return `<div class="erow" data-row="wp" data-ri="${x._ri ?? ""}">${rf("Value", `<select class="r-k" aria-label="Water Value"><option value="" ${!k ? "selected" : ""} disabled>Pick A Value</option>${Object.keys(WP).map((key) => `<option value="${key}" ${key === k ? "selected" : ""}>${esc(WP[key].n)}${WP[key].u ? ` (${esc(WP[key].u)})` : ""}</option>`).join("")}<option value="custom" ${custom ? "selected" : ""}>Custom…</option></select>`)}${rf("Min", `<input class="r-lo" inputmode="decimal" placeholder="No Limit" value="${numV(dispV(x.k, x.lo))}" ${tdf(x, "lo")} aria-label="Minimum">`)}${rf("Max", `<input class="r-hi" inputmode="decimal" placeholder="No Limit" value="${numV(dispV(x.k, x.hi))}" ${tdf(x, "hi")} aria-label="Maximum">`)}${rowX}<div class="cust" ${custom ? "" : "hidden"}><input class="r-cname" maxlength="200" placeholder="Name, e.g. Copper" value="${esc(custom ? x.name || "" : "")}" aria-label="Custom Value Name"><input class="r-cunit" placeholder="Unit, e.g. ppm" value="${esc(custom ? x.unit || "" : "")}" aria-label="Custom Value Unit"></div></div>`; } },
  dose: { add: "+ Add Dose", head: ["Product", "Amount", "Unit", "Every"], html: (x = {}) => `<div class="erow" data-row="dose" data-ri="${x._ri ?? ""}">${rf("Product", `<input class="r-name" maxlength="200" placeholder="e.g. Easy Green" value="${esc(x.what || "")}" aria-label="Product">`)}${rf("Amount", `<input class="r-amt" inputmode="decimal" placeholder="—" value="${numV(x.amount)}" aria-label="Amount">`)}${rf("Unit", `<select class="r-unit" aria-label="Unit"><option value="">—</option>${DOSE_UNITS.concat(x.unit && !DOSE_UNITS.includes(x.unit) ? [x.unit] : []).map((u) => `<option value="${esc(u)}" ${u === x.unit ? "selected" : ""}>${esc(u)}</option>`).join("")}</select>`)}${doseRepHtml(x)}${rowX}${doseDaysHtml(x)}</div>` },
};
const rowsBlock = (kind, title, items, hint = "") => `<div class="esec"><div class="elabel">${title}</div>${kind === "ls" ? `<div class="erow rhead" data-row="${kind}">${ROWS[kind].head.map((h) => `<span>${h}</span>`).join("")}</div>` : ""}<div class="erows" id="rows_${kind}">${items.map(ROWS[kind].html).join("")}</div>${hint ? `<div class="muted small">${hint}</div>` : ""}<button type="button" class="qb addrow" data-addrow="${kind}">${ROWS[kind].add}</button></div>`;
// ---- plants: plants2 on the tank record [{id, name, cells, tags, note?, added?, gone?}] (docs/PLANTS_SPEC.md) ----
// a 3×3 top-down grid, back row first (front at the bottom, as seen from above); a plant can be in several cells
const PL_ROWS = [["b", "Back"], ["m", "Middle"], ["f", "Front"]], PL_COLS = [["l", "Left"], ["c", "Center"], ["r", "Right"]];
const PL_CELLS = PL_ROWS.flatMap(([r]) => PL_COLS.map(([c]) => r + c));
const PL_CELL_NAME = Object.fromEntries(PL_ROWS.flatMap(([r, rn]) => PL_COLS.map(([c, cn]) => [r + c, `${rn} ${cn}`])));
const PL_TAGS = [["floating", "Floating"], ["wood", "On Wood"], ["rock", "On Rock"], ["emersed", "Emersed"]];
const PL_TAG_NAME = Object.fromEntries(PL_TAGS);
// photo keys already moved from a merged-away plant id to the kept one in this session ("from>to")
const PH_REKEYED = new Set();
const plantId = () => `pl-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
// plants as the card shows them: odd shapes are read as empty (other fields on a plant are kept)
const cleanPlants = (a) => (Array.isArray(a) ? a : []).filter((x) => x && typeof x === "object" && x.id != null && x.id !== "" && txt(x.name).trim()).map((x) => {
  const p = { ...x, id: String(x.id), name: txt(x.name) };
  p.cells = Array.isArray(x.cells) ? [...new Set(x.cells.filter((c) => PL_CELLS.includes(c)))] : [];
  p.tags = Array.isArray(x.tags) ? [...new Set(x.tags.filter((c) => typeof c === "string" && PL_TAG_NAME[c]))] : [];
  if ("note" in p) p.note = txt(p.note);
  if (p.added != null && !realDate(p.added)) delete p.added;
  return p;
});
const plTagsTxt = (p) => (p.tags || []).map((k) => PL_TAG_NAME[k]).filter(Boolean).join(" · ");
// the small 3×3 picture of where a plant grows
const plMini = (cells) => `<span class="plmini" aria-hidden="true">${PL_CELLS.map((c) => `<i${(cells || []).includes(c) ? ' class="on"' : ""}></i>`).join("")}</span>`;
const plWhere = (p) => [(p.cells || []).length === 9 ? "Everywhere" : (p.cells || []).map((c) => PL_CELL_NAME[c]).join(", "), plTagsTxt(p)].filter(Boolean).join(" · ");
// "the same plant": its name with case and spaces ignored
const plKey = (n) => txt(n).toLowerCase().replace(/\s+/g, "");
// a plant's content for "did it change" (its `upd` stamp, empty values and key order ignored)
const plCanon = (p) => JSON.stringify(Object.keys(p || {}).filter((k) => k !== "upd" && p[k] != null && p[k] !== "" && !(Array.isArray(p[k]) && !p[k].length)).sort().map((k) => [k, p[k]]));
// the plants a Trim's What names: the whole text first (an old name with a comma), else each comma-separated part
const plPick = (what, plants) => {
  const s = String(what || "").trim(), find = (w) => plants.find((p) => plKey(p.name) === plKey(w));
  if (!s) return { picked: [], rest: [] };
  const whole = find(s); if (whole) return { picked: [whole], rest: [] };
  const picked = [], rest = [];
  for (const w of s.split(",").map((x) => x.trim()).filter(Boolean)) { const p = find(w); if (p) { if (!picked.includes(p)) picked.push(p); } else rest.push(w); }
  return { picked, rest };
};
// Active plants with the same name (plKey) become one: the older one is kept (earliest `added`, then the smaller id),
// with the others' cells, tags and notes added, their names in `names` and their ids in `ids` (so their trims still count
// for it). → { list, merged: [[name, how many]] }. The same rule as sync.js mergePlants (a sync joining both sides' plants).
const mergePlants = (list) => {
  const o = (x) => x && typeof x === "object" && !Array.isArray(x), groups = new Map();
  for (const p of list) if (o(p) && !p.gone && plKey(p.name)) { const k = plKey(p.name); groups.set(k, [...(groups.get(k) || []), p]); }
  const drop = new Set(), repl = new Map(), merged = [];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    const ord = g.slice().sort((a, b) => cmp(String(a.added || "~"), String(b.added || "~")) || cmp(String(a.id), String(b.id)));
    const k0 = ord[0], uni = (f) => [...new Set(ord.flatMap(f))], arr = (v) => (Array.isArray(v) ? v : []);
    const m = { ...k0, cells: uni((p) => arr(p.cells)), tags: uni((p) => arr(p.tags)) };
    if (!m.plant) { const g = ord.find((p) => p.plant); if (g) m.plant = g.plant; } // (a Plant Guide link one of them has)
    const notes = uni((p) => (p.note ? [String(p.note)] : [])); if (notes.length) m.note = notes.join("; ");
    const names = uni((p) => [...arr(p.names).map(String), String(p.name)]).filter((n) => n !== String(k0.name)); if (names.length) m.names = names;
    const ids = uni((p) => [...arr(p.ids).map(String), ...(p === k0 ? [] : [String(p.id)])]); if (ids.length) m.ids = ids;
    const upd = Math.max(...ord.map((p) => (Number.isFinite(+p.upd) ? +p.upd : 0))); if (upd) m.upd = upd;
    repl.set(k0, m); for (const p of ord.slice(1)) drop.add(p);
    merged.push([String(k0.name), g.length]);
  }
  return { list: list.filter((p) => !drop.has(p)).map((p) => repl.get(p) || p), merged };
};
// the date in a remark such as "added Oct 31", "planted 10/31", "bought 31.10.2026" (a date with no year: the last one
// on or before today); null when there's none or it's in the future
const PL_MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const plNoteDate = (text) => {
  const x = String(text || "").toLowerCase(), MO = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
  let r, y = null, m, d;
  if ((r = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(x))) [y, m, d] = [+r[1], +r[2], +r[3]];
  else if ((r = /\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/.exec(x))) [d, m, y] = [+r[1], +r[2], +r[3]];
  else if ((r = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/.exec(x))) [m, d, y] = [+r[1], +r[2], r[3] ? (r[3].length === 2 ? 2000 + +r[3] : +r[3]) : null];
  else if ((r = new RegExp(`\\b${MO}\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`).exec(x))) [m, d, y] = [PL_MON.indexOf(r[1]) + 1, +r[2], r[3] ? +r[3] : null];
  else if ((r = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MO}(?:,?\\s+(\\d{4}))?`).exec(x))) [d, m, y] = [+r[1], PL_MON.indexOf(r[2]) + 1, r[3] ? +r[3] : null];
  else return null;
  const today = todayStr(), mk = (yy) => `${yy}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  if (y == null) { y = +today.slice(0, 4); if (mk(y) > today) y--; }
  const out = mk(y);
  return realDate(out) && out <= today ? out : null;
};
// The old free-text Plants note read as a plant list, for review before anything is saved. Split on commas, semicolons,
// periods and new lines (not inside parentheses, a decimal, after "sp." "spp." "var." "cf.", after a month such as
// "Oct." when a day number follows ("Oct. 31"), or after a single capital letter before a word ("R. rotundifolia"));
// a "(" with no ")" ends at the item's end; list numbers ("1." "2)") start an item and are dropped. Leading bullets and
// emoji are skipped. A section word sets the row for the plants after it: Back / Background, Mid / Middle, Front /
// Foreground / Carpet, Stems / Crypts (middle), also followed by "plants" or a side ("Background plants:", "Front left:",
// a side gives that one cell); "on the trunk" / "emersed" tag them On Wood + Emersed; "Floating" tags them Floating.
// A plant under a row gets all three cells of it; what's in parentheses (nested ones too, whole) and remarks such as
// "added Oct 31" go into its note (and a date there into `added`), and so does a count ("x3", "×3"). "A and B" and "A/B"
// are two plants. The same name twice is one plant.
const PL_ABBR = /(?:^|[^\p{L}])(?:sp|spp|ssp|subsp|var|cv|cf|aff)$/iu;
const PL_MON_ABBR = /(?:^|[^\p{L}])(?:jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)$/iu;
// the end of a "(" that started at i: its matching ")" (nesting counted) before the next new line, or -1
const plParenEnd = (s, i) => {
  let d = 0;
  for (let k = i; k < s.length && !/[\n\r]/.test(s[k]); k++) { if (s[k] === "(") d++; else if (s[k] === ")" && --d === 0) return k; }
  return -1;
};
// one item split into its plants: "Rotala and Ludwigia", "Rotala/Ludwigia" (outside parentheses, before a remark such as
// "added …", a slash only between letters). "and" in a sentence ("… which I got and which …") isn't a list: when a part
// split at "and" would be longer than 4 words, that item isn't split at "and".
const plSplitAnd = (seg, and = true) => {
  const rm = /\b(?:added|planted|bought)\b/i.exec(seg), stop = rm ? rm.index : seg.length, parts = [];
  let d = 0, last = 0;
  for (let i = 0; i < stop; i++) {
    const ch = seg[i];
    if (ch === "(") d++; else if (ch === ")") d = Math.max(0, d - 1);
    if (d) continue;
    if (ch === "/" && /\p{L}\s*$/u.test(seg.slice(last, i)) && /^\s*\p{L}/u.test(seg.slice(i + 1))) { parts.push(seg.slice(last, i)); last = i + 1; continue; }
    const am = and && /\s/.test(ch) && /^\s+and\s+/i.exec(seg.slice(i));
    if (am && seg.slice(last, i).trim() && i + am[0].length < stop) { parts.push(seg.slice(last, i)); last = i + am[0].length; i = last - 1; }
  }
  parts.push(seg.slice(last));
  const out = parts.map((x) => x.trim()).filter(Boolean);
  if (and && out.length > 1 && out.some((x) => x.slice(0, rm && x.includes(rm[0]) ? x.indexOf(rm[0]) : x.length).replace(/\([^)]*\)?/g, " ").trim().split(/\s+/).length > 4)) return plSplitAnd(seg, false);
  return out;
};
// a bit of a note that reads as a remark rather than a plant name (inside a "(" that was never closed)
const plRemarkish = (x) => x.trim().split(/\s+/).length > 3 || /\b(needs?|every|trim|trimming|weeks?|days?|keep|should|because|from|when|until|grows?|growing)\b/i.test(x);
// only the first PL_NOTE_MAX characters are read (up to the last break before it): a real note is far shorter, and a
// crafted megabyte one must not stall the page (the reader isn't linear on odd text such as many unclosed "(")
const PL_NOTE_MAX = 8000;
const parsePlantNote = (text) => {
  let s = String(text || ""); const segs = [];
  if (s.length > PL_NOTE_MAX) { s = s.slice(0, PL_NOTE_MAX); const cut = Math.max(s.lastIndexOf("\n"), s.lastIndexOf(","), s.lastIndexOf(";")); if (cut > 0) s = s.slice(0, cut); }
  let cur = "", depth = 0, num = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    // a list number: "1." / "1)" at an item's start (or after a section's colon), then 2, 3… anywhere
    if (!depth && /\d/.test(ch) && (i === 0 || /[\s,;:]/.test(s[i - 1]))) {
      const lm = /^(\d{1,2})[.)](?=\s|$)/.exec(s.slice(i, i + 4));
      if (lm && ((+lm[1] === 1 && (!cur.trim() || /:\s*$/.test(cur))) || (num && +lm[1] === num + 1))) {
        if (cur.trim() && !/:\s*$/.test(cur)) { segs.push(cur); cur = ""; }
        num = +lm[1]; i += lm[0].length - 1; cur += " "; continue;
      }
    }
    if (ch === "(") {
      // counts only when it's closed (nested ones counted) before the next new line; else it ends at the item's end
      if (depth || plParenEnd(s, i) >= 0) depth++;
      else {
        // never closed: the remark runs on past commas while the next bits read as a remark (long, or "needs / every / week…"),
        // up to a bit that reads as a plant name (no plant is made from inside the remark)
        const nl = s.slice(i).search(/[\r\n]/), eol = nl < 0 ? s.length : i + nl;
        let end = s.slice(i, eol).search(/[,;]/); end = end < 0 ? eol : i + end;
        while (end < eol) {
          const nx = s.slice(end + 1, eol).search(/[,;]/), stop = nx < 0 ? eol : end + 1 + nx;
          if (!plRemarkish(s.slice(end + 1, stop))) break;
          end = stop;
        }
        cur += s.slice(i, end); i = end - 1; continue;
      }
    } else if (ch === ")") depth = Math.max(0, depth - 1);
    const dec = ch === "." && /\d/.test(s[i - 1] || "") && /\d/.test(s[i + 1] || "");
    const nxt = s.slice(i + 1, i + 4);
    const abbr = ch === "." && (PL_ABBR.test(cur) || (PL_MON_ABBR.test(cur) && /^\s?\d/.test(nxt)) || (/(?:^|[^\p{L}])\p{Lu}$/u.test(cur) && /^ ?\p{L}/u.test(nxt)));
    if (!depth && (/[,;\n\r]/.test(ch) || (ch === "." && !dec && !abbr))) { segs.push(cur); cur = ""; } else cur += ch;
  }
  segs.push(cur);
  const out = [], byKey = new Map();
  let row = null, col = null, tags = [];
  const W = "back(?:\\s?ground)?|mid(?:dle|\\s?ground)?|front|fore\\s?ground|carpet|stems|crypts|on the trunk|emersed|floating";
  const SECT = new RegExp(`^(${W})\\b\\s*([:\\-–—])?\\s*(.*)$`, "i");
  const SECT2 = new RegExp(`^(${W})\\s+(?:plants?|(left|right|cent(?:er|re))|wall|side)\\s*([:\\-–—])\\s*(.*)$`, "i");
  for (const seg0 of segs) {
    let seg = seg0.replace(/\s+/g, " ").trim()
      .replace(/^(?:[•*·▪◦‣\-–—\s]|\p{Extended_Pictographic}|\uFE0F|\u200D)+/u, "").replace(/(?:\s|\p{Extended_Pictographic}|\uFE0F|\u200D)+$/u, "")
      .replace(/^plants?\s*[:\-–—]\s*/i, "");
    if (!seg) continue;
    const m2 = SECT2.exec(seg), m = m2 ? [m2[0], m2[1], m2[3], m2[4]] : SECT.exec(seg);
    if (m) {
      const w = m[1].toLowerCase().replace(/\s+/g, ""), isTag = w === "onthetrunk" || w === "emersed" || w === "floating";
      row = isTag ? null : /^back/.test(w) ? "b" : /^mid/.test(w) || w === "stems" || w === "crypts" ? "m" : "f";
      const side = m2 && m2[2] ? m2[2].toLowerCase() : "";
      col = side ? side[0] : null;
      tags = w === "floating" ? ["floating"] : w === "emersed" ? ["emersed"] : w === "onthetrunk" ? ["wood"] : [];
      // "Crypts wendtii": the word is part of the plant's name
      seg = !m2 && !m[2] && (w === "stems" || w === "crypts") && m[3] ? seg : m[3];
    }
    plSplitAnd(seg).forEach((one) => addOne(one));
  }
  function addOne(seg) {
    const notes = [];
    // what's in parentheses (a nested pair whole; an unclosed "(" runs to the end) goes into the note
    let name = "";
    for (let i = 0; i < seg.length; i++) {
      if (seg[i] !== "(") { name += seg[i]; continue; }
      const e = plParenEnd(seg, i), end = e < 0 ? seg.length : e, x = seg.slice(i + 1, end).trim();
      if (x) notes.push(x);
      name += " "; i = end;
    }
    name = name.replace(/\s*\b((?:added|planted|bought)\b.*)$/i, (_, x) => { notes.push(x.trim()); return ""; });
    name = name.replace(/(^|\s)([x×]\s?\d+)(?=\s|$)/gi, (_, sp, x) => { notes.push(x.replace(/\s+/g, "")); return " "; });
    const ptags = [...tags];
    // "on (the) wood / driftwood / branch / trunk" → On Wood, "on (the) rock(s) / stone(s)" → On Rock (taken out of the name); Emersed only from the word "emersed"
    const WOOD = /\bon\s+(?:the\s+)?(?:wood|driftwood|branch(?:es)?|trunk)\b/gi, ROCK = /\bon\s+(?:the\s+)?(?:rocks?|stones?)\b/gi, EMS = /\bemersed\b/gi;
    const has = (re) => [name, ...notes].some((x) => { re.lastIndex = 0; return re.test(x); });
    if (has(WOOD)) ptags.push("wood");
    if (has(ROCK)) ptags.push("rock");
    if (has(EMS)) ptags.push("emersed");
    const bare = name.replace(WOOD, " ").replace(ROCK, " ").replace(/\s+/g, " ").trim();
    name = (bare.replace(EMS, " ").replace(/\s+/g, " ").trim() || bare).replace(/^[:\-–—\s]+|[:\-–—\s]+$/g, "");
    if (!name) return;
    const cells = row ? (col ? [row + col] : PL_COLS.map(([c]) => row + c)) : [];
    let added = null;
    for (const n of notes) { const dm = /^(?:added|planted|bought)\b\s*(.*)$/i.exec(n); if (dm && (added = plNoteDate(dm[1]))) break; }
    const had = byKey.get(plKey(name));
    if (had) {
      had.cells = [...new Set([...had.cells, ...cells])]; had.tags = [...new Set([...had.tags, ...ptags])];
      if (notes.length) had.note = [had.note, ...notes].filter(Boolean).join("; ");
      if (added && !had.added) had.added = added;
      return;
    }
    const np = { id: plantId(), name, cells, tags: [...new Set(ptags)], ...(notes.length ? { note: notes.join("; ") } : {}), ...(added ? { added } : {}) };
    out.push(np); byKey.set(plKey(name), np);
  }
  return out;
};
const CATS = ["Shrimp", "Fish", "Snails", "Inverts", "Plants", "Equipment", "Other"];
// log types where "what" is one of the tank's animals: pick it from a list instead of typing it again
// a Move is a Loss + an Added marked move: "out" / "in"; shown as Moved Out / Moved In
// Cause Of Loss and the Health Log (tests 2020-2025): a Loss may carry `cause` (one of HL_CAUSES' keys; older entries
// have none and show as Not Set); a health case is a `health` entry (`symptoms`: the chips' words, `what`: which animals,
// `outcome`: absent while open (Ongoing), "recovered" or "lost", with `closed`: the date); a Treatment or Loss started from
// a case carries `health`: the case's id. Its photos are under entry:<case id>.
const HL_CAUSES = [["disease", "Disease"], ["age", "Old Age"], ["jumped", "Jumped"], ["water", "Water Quality"], ["aggression", "Aggression"], ["new", "New Arrival"], ["unknown", "Unknown"], ["other", "Other"]];
const HL_SYMPTOMS = ["White Spots", "Clamped Fins", "Gasping", "Not Eating", "Hiding", "Bloating", "Fin Rot", "Fuzz", "Losing Color"];
const hlCause = (k) => (HL_CAUSES.find((x) => x[0] === k) || [])[1] || "";
const hlOutcome = (d) => (d.outcome === "recovered" ? "Recovered" : d.outcome === "lost" ? "Lost" : "Ongoing");
const hlSyms = (d) => (Array.isArray(d.symptoms) ? d.symptoms.filter((x) => typeof x === "string" && x) : []);
const fLabel = (d) => (d && d.move === "out" ? "Moved Out" : d && d.move === "in" ? "Moved In" : F_LABEL[d && d.type] || (d && d.type));
const F_PICK = ["loss", "sale", "count", "added", "birth", "molt"];
const fPick = (ev, app) => F_PICK.includes(ev) || (app && ["berried", "spawn", "fry"].includes(ev)); // (the app: the Breeding kinds pick the animals too)
// Search: pure. Every word of the query must appear (any order, any case) in a tank name, livestock row name, plant name
// or log entry (summary, what, note). Groups come back in the order Tanks, Livestock, Plants, Log (newest first),
// capped at 50 results per group; `total` is how many matched.
const SEARCH_MAX = 50;
// accents and case are folded on both sides: "cafe" finds "Café", and a decomposed é matches a composed one
// (ß → ss, Ø → o and Ł → l have no accent to strip, so they're folded by hand)
const searchFold = (x) => String(x == null ? "" : x).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").replace(/ø/g, "o").replace(/ł/g, "l");
// simple plurals: a trailing "es" / "s" is dropped (on the typed word and on the text it is looked for in): "loaches" → "loach"
const searchStem = (w) => { const m = /^(.{3,}?)(?:es|s)$/.exec(w); return m ? m[1] : w; };
// words the app shows differently from how people type them
const SEARCH_ALIAS = { wc: "water change", topoff: "top off" };
// `fmt(log)` (optional) gives the line a log entry is drawn as, so what is on the screen can be searched too.
// The text to look in is folded once per model (cached with it, see searchIndex), so a keystroke only filters prepared
// strings: the model is rebuilt whenever a list changes, and `fmt` only reads the model, so the cache can't go stale.
const SEARCH_IDX = new WeakMap();
const searchPrep = (parts) => {
  const h = searchFold(parts.filter((x) => x != null).join(" "));
  return { h, hs: h.split(/\s+/).map(searchStem).join(" ") };
};
function searchIndex(model, fmt) {
  let per = SEARCH_IDX.get(model);
  if (!per) { per = {}; SEARCH_IDX.set(model, per); }
  const key = fmt ? "fmt" : "raw";
  if (per[key]) return per[key];
  const idx = { tanks: [], livestock: [], plants: [], log: [] };
  for (const t of (model.tanks || [])) {
    if (!t || t.broken) continue;
    const tname = String(t.name || "");
    const pls = Array.isArray(t.plants2) ? t.plants2.filter((x) => x && x.name) : [];
    const noteBits = [t.notes, t.lights, t.equipment, t.plants, ...pls.map((x) => x.note)].filter((x) => x != null && typeof x === "string" && x.trim());
    idx.tanks.push({ p: searchPrep([tname]), pn: noteBits.length ? searchPrep([tname, ...noteBits]) : null, item: { uid: t.uid, name: tname, archived: !!t.archived, planned: !!t.planned } });
    for (const x of (Array.isArray(t.livestock) ? t.livestock : [])) if (x && x.name) idx.livestock.push({ p: searchPrep([x.name, tname, ...(x.base && Array.isArray(x.base.names) ? x.base.names : [])]), item: { uid: t.uid, tank: tname, name: String(x.name), count: x.count, archived: !!t.archived, gone: !!x.gone, ...(x.base && x.base.rid ? { rid: x.base.rid } : {}) } });
    for (const x of pls) idx.plants.push({ p: searchPrep([x.name, tname]), item: { uid: t.uid, id: x.id, tank: tname, name: String(x.name), archived: !!t.archived, gone: !!x.gone } });
    // no plant list yet: the plants an old Plants note names are still found (marked as from the notes)
    if (!Array.isArray(t.plants2) && typeof t.plants === "string" && t.plants.trim()) for (const x of parsePlantNote(t.plants)) idx.plants.push({ p: searchPrep([x.name, tname]), item: { uid: t.uid, id: "", tank: tname, name: String(x.name), archived: !!t.archived, gone: false, fromNote: true } });
  }
  const byTank = model.tanksById || {};
  const logs = model.logs || [];
  for (let i = logs.length - 1; i >= 0; i--) {
    const l = logs[i], d = l._d || {};
    const t = Object.prototype.hasOwnProperty.call(byTank, d.tankId) ? byTank[d.tankId] : null;
    // the stored line, the line as drawn (today's tank name, the pretty date, the buyer), and the animal's current row name
    const row = t && d.rid && Array.isArray(t.livestock) ? t.livestock.find((x) => x && x.base && x.base.rid === d.rid) : null;
    let shown = ""; try { shown = fmt ? fmt(l) : ""; } catch (e) { shown = ""; }
    idx.log.push({ p: searchPrep([l.summary, shown, d.what, d.note, d.buyer, d.date ? pretty(d.date) : "", row ? row.name : ""]), item: { uid: l.uid, log: l, tankUid: t ? t.uid : null, archived: !!(t && t.archived) } });
  }
  per[key] = idx;
  return idx;
}
// a date in a query: "12/10", "12/10/26", "12/10/2026" (month first), "Dec 10", "December 10 2026" → {m, d, y?, at, n}
// (at: the word it starts at, n: how many words it takes)
const SEARCH_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const searchDate = (words) => {
  for (let i = 0; i < words.length; i++) {
    const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(words[i]);
    if (m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31) return { m: +m[1], d: +m[2], y: m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : null, at: i, n: 1, numeric: true };
    const mi = SEARCH_MONTHS.indexOf(words[i].replace(/[.,]$/, "").slice(0, 3));
    const dn = /^(\d{1,2})(?:st|nd|rd|th)?,?$/.exec(words[i + 1] || "");
    if (mi >= 0 && words[i].length >= 3 && dn && +dn[1] >= 1 && +dn[1] <= 31) {
      const yn = /^(\d{4})$/.exec(words[i + 2] || "");
      return { m: mi + 1, d: +dn[1], y: yn ? +yn[1] : null, at: i, n: yn ? 3 : 2, numeric: false };
    }
  }
  return null;
};
function searchModel(model, query, fmt) {
  const words = searchFold(query).split(/\s+/).filter(Boolean);
  const out = { words, groups: { tanks: [], livestock: [], plants: [], log: [] }, total: 0, shown: 0 };
  if (!words.length || !model) return out;
  // a date typed: entries on that day come first (and "12/10" finds them though no text has it); the other words still count
  const dq = searchDate(words), rest = dq ? words.filter((w, i) => i < dq.at || i >= dq.at + dq.n) : words;
  const onDay = (x) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String((x.log && x.log._d && x.log._d.date) || "")); return !!m && +m[2] === dq.m && +m[3] === dq.d && (dq.y == null || +m[1] === dq.y); };
  const stems = words.map(searchStem), rstems = rest.map(searchStem);
  const hitW = (ws, ss) => (p) => ws.every((w, i) => p.h.includes(w) || p.hs.includes(ss[i]) || (SEARCH_ALIAS[w] && p.h.includes(SEARCH_ALIAS[w])));
  // a numeric date is no text to look for: only the entries on that day (with the other words) match
  const hit = dq && dq.numeric ? (rest.length ? hitW(rest, rstems) : () => false) : hitW(words, stems), hitRest = hitW(rest, rstems);
  const idx = searchIndex(model, fmt);
  const all = { tanks: [], livestock: [], plants: [], log: [] };
  for (const x of idx.tanks) {
    if (hit(x.p)) all.tanks.push({ ...x.item });
    else if (x.pn && hit(x.pn)) all.tanks.push({ ...x.item, inNotes: true });
  }
  for (const k of ["livestock", "plants"]) for (const x of idx[k]) if (hit(x.p)) all[k].push({ ...x.item });
  if (dq) {
    const day = [], other = [];
    for (const x of idx.log) { if (onDay(x.item) && hitRest(x.p)) day.push({ ...x.item, onDay: true }); else if (!dq.numeric && hit(x.p)) other.push({ ...x.item }); }
    all.log = day.concat(other);
  } else for (const x of idx.log) if (hit(x.p)) all.log.push({ ...x.item });
  out.total = all.tanks.length + all.livestock.length + all.plants.length + all.log.length;
  // the cap is per group, so a common word in the livestock names can't hide the log
  for (const k of Object.keys(all)) { out.groups[k] = all[k].slice(0, SEARCH_MAX); out.shown += out.groups[k].length; }
  return out;
}
window.ARC.searchModel = searchModel;
// a new kind of entry in Log Something starts clean: every box but the date is drawn fresh (not refilled from the last kind)
const F_NEW_EV = /^(f_|fnote$|ftime$)/;
const F_LIVE = ["loss", "sale", "added", "birth", "count"]; // log types that change a livestock count
const F_PICK_NEW = ["added", "count"]; // these can start a new kind of animal in the tank
// money spent on animals logged with Added has no category of its own: use the tank's section
const spendCat = (d, t) => d.cat || (d.type === "added" ? ({ Shrimp: "Shrimp", Fish: "Fish" }[t && t.group] || "Livestock") : "Other");
const EXP_CATS = ["Shrimp", "Fish", "Snails", "Inverts", "Plants", "Equipment", "Food", "Supplies", "Meds / Water", "Other"];
const sinceTxt = (s) => { if (!s) return ""; s = String(s); if (realDate(s)) { const d = daysBetween(s, todayStr()), a = Math.abs(d), n = a >= 60 ? `${Math.round(a / 30.4)} mo` : `${a} Day${a === 1 ? "" : "s"}`; return `${new Date(dnum(s)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })} (${d === 0 ? "Today" : d < 0 ? `In ${n}` : n})`; } if (/^\d{4}-(0[1-9]|1[0-2])$/.test(s)) return new Date(dnum(s + "-01")).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }); return s; };

// the listeners added to elements of the app's page while it is drawn (FishRoomCard._appPut): element -> [[type, fn, opts]]
const LSN = new WeakMap(), LSN_ON = { n: 0, root: null, add: null };
let CV_OK = null; // (content-visibility: auto works here: _appCardHsSoon)
function lsnOn(root) {
  const proto = typeof EventTarget !== "undefined" && EventTarget.prototype; if (!proto || !root) return;
  LSN_ON.n = 1; LSN_ON.root = root; LSN_ON.add = proto.addEventListener;
  const add = LSN_ON.add;
  proto.addEventListener = function (type, fn, opts) {
    try { if (this && this.nodeType === 1 && this.getRootNode && this.getRootNode() === LSN_ON.root && this.closest && this.closest("ha-card.app")) { let l = LSN.get(this); if (!l) LSN.set(this, (l = [])); l.push([type, fn, opts]); } } catch (e) { /* not recorded */ }
    return add.call(this, type, fn, opts);
  };
}
function lsnOff() { if (!LSN_ON.add) { LSN_ON.n = 0; return; } EventTarget.prototype.addEventListener = LSN_ON.add; LSN_ON.n = 0; LSN_ON.root = null; LSN_ON.add = null; }
class FishRoomCard extends RoomCardBase {
  constructor() { super(); this.LISTS = [F_TANKS, F_LOG, "todo.fish_notes", F_SUP, F_DEL]; this.SYNC_LISTS = { [F_TANKS]: "tanks", [F_LOG]: "log", [F_SUP]: "supplies" }; this.DELETED_LIST = F_DEL; this.SETTINGS_LIST = "todo.fish_notes"; this.PAGE = "fish"; this.ACCENTS = { aqua: "#3fc8c0", coral: "#f08a6c", violet: "#9b8cf0", gold: "#e2b54a", lime: "#8fd14f" }; this.THEME = F_THEME + ONB_CSS + FIT_CSS; }
  // ---- one copy of the fish rules: on the dashboard the card runs app/www/fishlogic.js (bundled) and saves with plain todo
  // actions, as the phone does. The phone app (hass.local) already runs the same rules behind its stand-in. Config
  // `use_scripts: true` goes back to the Home Assistant scripts.
  _fishLocal(service) {
    const FL = typeof window !== "undefined" && window.FishLogic;
    return !!(FL && FL.SCRIPTS && FL.SCRIPTS[service] && this._hass && !this._hass.local && !(this._config && this._config.use_scripts));
  }
  _hasScript(name) { return this._fishLocal(name) || super._hasScript(name); }
  // ---- Siphon Pro (the app passes pro_gate: true; the dashboard never limits). Free: up to free_tanks active tanks (archived
  // don't count; planned do) and this year in Money. Nothing is ever hidden or locked: only adding or unarchiving a tank past the limit.
  _pro() { const c = this._config || {}; return !c.pro_gate || !!(window.SiphonPro && window.SiphonPro.active); }
  _proYears() { return this._pro(); }
  _freeTanks() { const n = +((this._config || {}).free_tanks); return Number.isInteger(n) && n > 0 ? n : 3; }
  // sample tanks never count while they are still the untouched samples; a renamed one, or one with a real entry, counts
  // like any tank. An unreadable record is not a tank: it can't be archived, so it must not use up a slot.
  _activeTankCount() { return this._tanksForLimit().length; }
  _tanksForLimit(withPaused = false) {
    const logs = this._items(F_LOG).map((l) => parse(l.description) || {});
    return this._items(F_TANKS).filter((it) => {
      const d = parse(it.description);
      if (!d || !d.id || d.archived) return false; // (no id: unreadable, and Archive can't find it)
      if (d.planned === true) return false; // (a Planned tank isn't set up yet: it doesn't count, and nothing is logged on it: _plannedRefusal)
      if (!withPaused && d.paused === true && !this._pro()) return false; // (paused: Siphon Pro ended, not one of the free tanks)
      if (d.sampleKit && /^Sample: /.test(String(it.summary || ""))) return false; // the sample tank (Explore With A Sample Tank) never counts, whatever is logged on it
      if (d.sample !== true) return true;
      return !/^Sample: /.test(String(it.summary || "")) || logs.some((x) => x.tankId === d.id && x.sample !== true);
    });
  }
  _atTankLimit() { return !this._pro() && this._activeTankCount() >= this._freeTanks(); }
  // ---- Siphon Pro ended (Stephen, 24 Dec 2026): with more than the free tanks, the person keeps 3 fully usable and the
  // rest are PAUSED (record field `paused: true`): still on Tanks with a "Pro Ended" tag, readable, shareable and exportable,
  // but nothing new is logged or edited on them, and Today, the widgets and reminders skip them. Siphon Pro back: all active.
  // Which tanks are active changes at most once in 30 days (`swapAt`: when a tank came in or went out in a change; the
  // newest is the last change). A clock set back before the last change is refused too. Lifetime never pauses. ----
  _isPaused(t) { return !!(t && t.paused === true && !this._pro()); }
  _swapLast() { let last = 0; for (const it of this._items(F_TANKS)) { const d = parse(it.description); const a = d && Number(d.swapAt); if (a > last) last = a; } return last; }
  // null when a change is allowed now, else { until (ms), clock (the phone's clock is before the last change) }
  _swapBlock(now = Date.now()) {
    const last = this._swapLast(); if (!last) return null;
    if (now < last - 5 * 60000) return { until: last + 30 * 864e5, clock: true };
    return now - last < 30 * 864e5 ? { until: last + 30 * 864e5, clock: false } : null;
  }
  // does the 30-day rule apply? on Free, once there are more tanks (archived and paused included) than the free slots
  _swapRuled() {
    if (this._pro()) return false;
    const all = this._items(F_TANKS).filter((it) => { const d = parse(it.description); return d && d.id && !(d.sampleKit && /^Sample: /.test(String(it.summary || ""))) && !(d.sample === true && /^Sample: /.test(String(it.summary || ""))); });
    return all.length > this._freeTanks();
  }
  _pausedHtml(t) {
    return `<div class="banner pausedban">⏸️ <span>Paused: Siphon Pro ended. You can look at ${esc(t.name)}, share it and export it, but nothing new is logged on it.</span></div><div class="quick pausedacts"><button class="primary" id="pausedpro">⭐ Get Siphon Pro</button><button class="primary alt" id="activesopen">Change Active Tanks</button></div>`;
  }
  // the tanks that take the free slots or wait paused (archived ones aren't offered here: Unarchive brings one back)
  _activesList() { const u = new Set(this._tanksForLimit(true).map((it) => it.uid)); return (this._model().tanks || []).filter((x) => u.has(x.uid) && !x.broken); }
  // the app: Siphon Pro just ended (or ended while the app was closed) with more tanks than the free slots: pick which stay
  _proEnded() {
    if (this._pro() || this._state.modal === "actives") return false;
    const live = this._activesList().filter((t) => t.paused !== true);
    if (live.length <= this._freeTanks()) return false;
    this._activesOpen("ended"); return true;
  }
  // the app: Siphon Pro is back (subscribed again, or Lifetime): every paused tank is active again, the 30 days are cleared,
  // and tanks a restore archived past the free limit (archivedWhy "limit") come back too, as the Pro sheet promises (Duet
  // E9 #2; a tank the keeper archived themselves stays archived)
  async _proBack() {
    let k = 0;
    for (const it of this._items(F_TANKS)) {
      const d = parse(it.description); if (!d || !d.id) continue;
      const lim = d.archived === true && d.archivedWhy === "limit";
      if (!(d.paused === true || d.swapAt || lim)) continue;
      const res = await this._script("fish_tank_update", { tank: d.id, changes: { paused: null, pausedWhy: null, swapAt: null, ...(lim ? { archived: false, archivedWhy: null } : {}) } });
      if (res && res.ok) k++;
    }
    if (this._state.modal === "actives" || this._state.modal === "pausedinfo") this._state.modal = null;
    if (k) { this._toast("⭐ Siphon Pro Is Back: Every Tank Is Active Again"); this._render(); }
    return k;
  }
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js)
  // "Siphon Pro Ended" (first pick, `ended`) or Change Active Tanks: pick up to the free number to keep fully usable
  _activesHtml() {
    const s = this._state, n = this._freeTanks(), list = this._activesList(), sel = new Set(s.actSel || []), ended = s.actMode === "ended";
    const b = !ended && this._swapRuled() ? this._swapBlock() : null;
    const head = `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${ended ? "Siphon Pro Ended" : "Change Active Tanks"}</div>${ended ? "" : `<button class="x" id="close" aria-label="Close">✕</button>`}</div>`;
    const lead = ended ? `<p>Everything stays on your phone. Pick the ${n} tanks you want to keep using; the rest are paused, read-only, until you subscribe again. You can change your ${n} once every 30 days.</p>`
      : `<p>Pick the ${n} tanks to keep using. The others stay paused, read-only.${b ? "" : " You can change them once every 30 days."}</p>`;
    const rows = list.map((t) => { const on = sel.has(t.uid); return `<button type="button" class="actrow${on ? " on" : ""}" role="checkbox" aria-checked="${on}" data-actsel="${esc(t.uid)}" ${!on && sel.size >= n ? "disabled" : ""}><span class="actbox" aria-hidden="true">${on ? "✓" : ""}</span><span class="actn">${esc(t.name)}</span>${t.paused === true && !on ? `<span class="muted small">Paused</span>` : ""}</button>`; }).join("");
    return `${head}${lead}<div class="actlist" role="group" aria-label="Active Tanks">${rows}</div><div class="muted small" role="status">${sel.size} Of ${n} Picked</div>${b ? `<div class="banner">⏳ <span>${esc(this._swapWhen(b))}</span></div>` : ""}<div class="lbtns2"><button class="primary" id="actsave" ${sel.size === 0 || (b && !ended) ? "disabled" : ""}>${ended ? `Keep These ${sel.size}` : "Save"}</button>${ended ? "" : `<button class="primary alt" id="actcancel">Cancel</button>`}</div></div></div>`;
  }
  _activesOpen(mode) {
    const s = this._state, list = this._activesList(), n = this._freeTanks();
    const keep = list.filter((t) => t.paused !== true).map((t) => t.uid);
    s.actSel = mode === "ended" ? this._mostUsed(list, n).map((t) => t.uid) : keep.slice(0, n);
    s.actMode = mode; s.open = null; s.modal = "actives"; this._render();
  }
  // the most used tanks first (log entries in the last 90 days, then the newest entry, then all entries), as the free limit picks
  _mostUsed(list, n) {
    const since = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10), use = new Map();
    for (const l of this._items(F_LOG)) { const d = parse(l.description) || {}; if (!d.tankId) continue; const u = use.get(d.tankId) || { n: 0, r: 0, last: "" }; u.n++; if ((d.date || "") >= since) u.r++; if ((d.date || "") > u.last) u.last = d.date || ""; use.set(d.tankId, u); }
    const z = { n: 0, r: 0, last: "" };
    return list.map((t, i) => ({ t, i, u: use.get(t.id) || z })).sort((a, b) => b.u.r - a.u.r || (a.u.last < b.u.last ? 1 : a.u.last > b.u.last ? -1 : 0) || b.u.n - a.u.n || a.i - b.i).slice(0, n).map((x) => x.t);
  }
  async _activesSave() {
    const s = this._state, ended = s.actMode === "ended", sel = new Set(s.actSel || []), now = Date.now();
    const list = this._activesList(), change = list.filter((t) => sel.has(t.uid) === (t.paused === true));
    const bringsBack = change.some((t) => t.paused === true);
    if (!ended && bringsBack && this._swapRuled()) { const b = this._swapBlock(now); if (b) { this._refuse(this._swapWhen(b)); return; } }
    s.busy = "actives"; this._render();
    let bad = "";
    // (one save for every tank: fish_batch on the phone)
    const res = change.length ? await this._scriptMany(change.map((t) => ({ service: "fish_tank_update", data: { tank: t.id, changes: t.paused === true ? { paused: null, pausedWhy: null, ...(ended ? {} : { swapAt: now }) } : { paused: true, pausedWhy: "pro", ...(ended ? {} : { swapAt: now }) } } }))) : [];
    const no = res.find((x) => !x.ok); if (no) bad = no.error || "unknown error";
    s.busy = null;
    if (bad) { this._toast(`⚠️ Not Saved: ${bad}`); this._render(); return; }
    const names = list.filter((t) => sel.has(t.uid)).map((t) => t.name);
    s.modal = null; s.actSel = null; s.actMode = null;
    this._toast(change.length ? `✅ Active Tanks: ${names.join(", ")}` : "✅ Nothing Changed");
    this._render();
  }
  // a log action on a paused tank: why it can't, and the two ways forward
  _pausedInfoHtml() {
    const s = this._state, t = (this._model().tanks || []).find((x) => x.uid === s.pausedFor), b = this._swapRuled() ? this._swapBlock() : null;
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">⏸️ ${esc(t ? t.name : "Tank")} Is Paused</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <p>This tank is paused because Siphon Pro ended. Re-subscribe, or change your active tanks (${b ? `next change available ${esc(this._usDay(b.until))}` : "you can change them now"}).</p>
      <div class="lbtns2"><button class="primary" id="pausedpro">⭐ Get Siphon Pro</button><button class="primary alt" id="activesopen">Change Active Tanks</button></div></div></div>`;
  }
  // @lazy end
  _pausedInfo(t) { const s = this._state; s.pausedFor = t.uid; s.modal = "pausedinfo"; this._render(); }
  _usDay(ms) { const d = new Date(ms), y = new Date().getFullYear(); return d.toLocaleDateString("en-US", { month: "long", day: "numeric", ...(d.getFullYear() !== y ? { year: "numeric" } : {}) }); }
  _swapWhen(b) { return b.clock ? `Your phone's clock is earlier than your last change. You can change your active tanks again on ${this._usDay(b.until)}.` : `You can change your active tanks again on ${this._usDay(b.until)}.`; }
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js)
  _proLimitHtml() {
    const n = this._freeTanks(), have = this._activeTankCount(), planned = (this._model().tanks || []).filter((t) => t && t.planned && !t.archived).length;
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">⭐ Siphon Pro</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div>Siphon Free covers ${n} active tanks; planned ones don't count. You have ${have} active${planned ? ` and ${planned} planned` : ""}. Siphon Pro unlocks unlimited tanks, past years in Money and a reminder for each task.</div>
      <div class="muted small" style="margin-top:8px">Or archive a tank you no longer use to free a slot: open the tank and ${this._app && this._app() ? "choose Archive Tank in its ⋮ menu" : "tap Archive at the bottom"}. Archived tanks keep all their history.</div>
      <button class="primary wide" id="getpro" style="margin-top:12px">⭐ Get Siphon Pro</button>
      <button class="link wide" id="gotanks" style="margin-top:6px">🗄️ Go To My Tanks</button>
      <button class="link wide" id="planadd" style="margin-top:6px">📝 Add A Planned Tank (Doesn't Count)</button></div></div>`;
  }
  // @lazy end
  // a livestock name in a save, capitalized (titleName) before it goes to the rules here or to Home Assistant's scripts
  _titleData(service, data) {
    if (!data || typeof data !== "object") return data;
    const liveCat = (c) => F_LIVE_CATS.includes(String(c || "").toLowerCase().trim());
    if (service === "fish_log" && data.what && String(data.what).trim()) {
      const ev = String(data.type || "").toLowerCase(), rec = (this._model().tanksById || {})[data.tank] || {}, cat = data.cat || (data.extra && data.extra.cat);
      const isRow = (rec.livestock || []).some((x) => x && nameKey(x.name) === nameKey(data.what));
      if ((F_NAME_TYPES.includes(ev) && (ev !== "sale" || isRow || liveCat(cat))) || (ev === "expense" && liveCat(cat))) return { ...data, what: titleName(data.what) };
    }
    if (service === "fish_move" && data.what) return { ...data, what: titleName(data.what) };
    return data;
  }
  // A Planned tank (not set up yet) doesn't count toward Siphon Free's active tanks (Stephen, 31 Dec 2026: Duet E3 #5), so
  // nothing is logged on it until ▶️ Start This Tank: tests, water changes, feeds, doses and the other care entries are
  // refused here, whatever path they come from (a tank page, + Log, the Log sheet, a reminder, an import of one entry).
  // A purchase or a note for the planned tank is fine.
  _plannedRefusal(service, data) {
    if (service !== "fish_log" || !data || data.type === "expense" || data.type === "note" || data.tank == null) return null;
    const k = String(data.tank), t = (this._model().tanks || []).find((x) => x && !x.archived && (String(x.id) === k || nameKey(x.name) === nameKey(k)));
    return t && t.planned ? { ok: false, refused: true, error: `${t.name} Is Planned: Tap ▶️ Start This Tank First` } : null;
  }
  _script(service, data) {
    { const no = this._plannedRefusal(service, data); if (no) return Promise.resolve(no); }
    // a tank saved without an id (its stand-in id is in data): it is given a real id first (fish_tank_update by its name),
    // then this runs with that id, so an entry lands on the tank instead of General (D9 finding 13, test3157)
    if (data && JSON.stringify(data).includes(NOID)) return this._noIdRun(service, data);
    data = this._titleData(service, data);
    if (!this._fishLocal(service)) return super._script(service, data);
    // one save at a time, each worked out from the lists as Home Assistant has them now
    const run = () => this._fishRun(service, data).catch((e) => ({ ok: false, error: (e && e.message) || String(e) }));
    // one queue for the page, so two fish cards on one dashboard don't save over each other
    const p = (window.__fishQ || Promise.resolve()).then(run, run);
    window.__fishQ = p.catch(() => {});
    return p;
  }
  // Several script calls saved as ONE change where the phone keeps the data (fish_batch: written once, journalled, so an app
  // closed part-way never leaves some saved and the rest not: s-fishroom lost 5 of 11 feeds that way); Home Assistant runs
  // them one at a time. → each call's own result, in order (a call that fails changes nothing; the others still go ahead).
  async _scriptMany(calls) {
    const err = (e) => ({ ok: false, error: (e && e.message) || String(e || "No response") });
    if (calls.length > 1 && this._hass && this._hass.local && this._hasScript("fish_batch") && !calls.some((c) => this._plannedRefusal(c.service, c.data))) {
      let r; try { r = await this._script("fish_batch", { calls: calls.map((c) => ({ service: c.service, data: this._titleData(c.service, c.data) })) }); } catch (e) { r = err(e); }
      if (r && Array.isArray(r.results) && r.results.length === calls.length) return r.results.map((x) => x || err());
      if (!(r && r.oneByOne)) return calls.map(() => (r && r.error ? { ok: false, error: r.error } : err()));
    }
    const out = [];
    for (const c of calls) { let r; try { r = await this._script(c.service, c.data); } catch (e) { r = err(e); } out.push(r || err()); }
    return out;
  }
  async _noIdRun(service, data) {
    let js = JSON.stringify(data);
    for (const uid of new Set((js.match(/~noid~[^"]*/g) || []).map((x) => x.slice(NOID.length)))) {
      const it = this._items(F_TANKS).find((x) => x.uid === uid); if (!it) continue;
      const res = await this._script("fish_tank_update", { tank: txt(it.summary), changes: {} });
      const now = this._items(F_TANKS).find((x) => x.uid === uid), id = (now && parse(now.description).id) || (res && res.id);
      js = js.split(NOID + uid).join(JSON.stringify(String(id != null && String(id).trim() !== "" ? id : txt(it.summary))).slice(1, -1));
    }
    return this._script(service, JSON.parse(js.replace(/~noid~[^"]*/g, ""))); // (a tank gone meanwhile: General)
  }
  async _fishRead(eid) {
    const res = await this._hass.connection.sendMessagePromise({ type: "call_service", domain: "todo", service: "get_items", target: { entity_id: eid }, service_data: { status: ["needs_action", "completed"] }, return_response: true });
    const items = res && res.response && res.response[eid] && res.response[eid].items;
    if (!Array.isArray(items)) throw new Error(`Couldn't read ${eid}`);
    return items.map((x) => ({ uid: x.uid, summary: x.summary, status: x.status, description: x.description == null ? "" : x.description }));
  }
  async _fishRun(service, data) {
    const FL = window.FishLogic, EID = { tanks: F_TANKS, log: F_LOG, supplies: F_SUP, deleted: F_DEL };
    const lists = {};
    try { await Promise.all(Object.keys(EID).map(async (n) => { lists[n] = await this._fishRead(EID[n]); })); }
    catch (e) { return { ok: false, error: `Couldn't read the fish lists: ${(e && e.message) || e}. Nothing changed.` }; }
    const { result, ops } = FL.SCRIPTS[service](lists, data || {}, { now: Date.now(), tz: window.ARC_DEVICE_DATES ? null : -420, source: "ha" });
    if (!result.ok || !ops.length) return result;
    const svc = (name, d) => this._hass.callService("todo", name, d);
    const was = (op) => lists[op.list].find((x) => x.uid === op.uid);
    const done = [];
    let cur = null;
    try {
      for (const op of ops) {
        cur = op;
        const entity_id = EID[op.list];
        if (op.op === "add") {
          await svc("add_item", { entity_id, item: op.summary, ...(op.description != null ? { description: String(op.description) } : {}) });
        } else if (op.op === "update") {
          const before = was(op);
          await svc("update_item", { entity_id, item: op.uid, ...(op.rename != null ? { rename: String(op.rename) } : {}), ...(op.description != null ? { description: String(op.description) } : {}), ...(op.status ? { status: op.status } : {}) });
          done.push({ op, before }); continue;
        } else if (op.op === "remove") {
          const before = was(op);
          await svc("remove_item", { entity_id, item: op.uid });
          done.push({ op, before }); continue;
        }
        done.push({ op });
      }
    } catch (e) {
      // put back what this save already wrote, newest first, so a save is all or nothing
      const why = (e && e.message) || String(e);
      let undone = true, unchecked = false;
      // the write that failed may still have been made (the reply was lost): look, and put it back too
      try {
        const now = await this._fishRead(EID[cur.list]);
        const it = cur.op === "add" ? now.find((x) => x.summary === cur.summary && x.description === String(cur.description ?? "")) : now.find((x) => x.uid === cur.uid);
        if (cur.op === "add" ? it : cur.op === "remove" ? !it : it && cur.description != null && it.description === String(cur.description)) done.push({ op: cur, before: was(cur) });
      } catch (e3) { undone = false; unchecked = true; }
      for (const { op, before } of done.reverse()) {
        try {
          const entity_id = EID[op.list];
          if (op.op === "add") {
            const it = (await this._fishRead(entity_id)).find((x) => x.summary === op.summary && x.description === String(op.description ?? ""));
            if (it) await svc("remove_item", { entity_id, item: it.uid });
          } else if (op.op === "update" && before) {
            // only if it is still as this save left it (a change made meanwhile by someone else is not written over)
            const it = (await this._fishRead(entity_id)).find((x) => x.uid === before.uid);
            if (!it || (op.description != null && it.description !== String(op.description))) { undone = false; continue; }
            await svc("update_item", { entity_id, item: before.uid, rename: before.summary, description: before.description, status: before.status });
          } else if (op.op === "remove" && before) {
            await svc("add_item", { entity_id, item: before.summary, description: before.description });
            if (before.status === "completed") {
              const it = (await this._fishRead(entity_id)).find((x) => x.summary === before.summary && x.description === before.description && x.status !== "completed");
              if (it) await svc("update_item", { entity_id, item: it.uid, status: "completed" });
            }
          }
        } catch (e2) { undone = false; }
      }
      if (unchecked && !done.length) return { ok: false, error: "⚠️ Connection Lost: It may not have saved. Check this tank and the log" }; // no write was confirmed and the check could not run
      return { ok: false, error: undone ? `${why}. Nothing changed.` : `${why}. Part of it was saved: check this tank and the log.` };
    }
    return result;
  }
  // How many days a task due on `next` is late on day `on` (default today; 0 when it isn't late). The one count of late
  // days for the Tanks list, a tank page, Today, the widget, phone reminders and Room Equipment (t: the tank, null for
  // Room Equipment), so the app's Away Dates (app/www/away.js) can leave trip days out of all of them at once.
  _lateDays(t, next, on = todayStr()) { return realDate(next) && realDate(on) && next < on ? daysBetween(next, on) : 0; }
  // a Pet Sitter trip on today for this tank (t null: a Whole Room trip, for Room Equipment); the app's Away Dates hook it, the
  // dashboard has none. A job due now on a trip day says "With The Sitter", not colored (AGENTS.md item 10; R8 13)
  _awaySitter(t) { return false; }
  // What's due on each of the coming days (for the app's phone reminders): same rules and wording as the header summary.
  // Overdue things keep counting; supplies low only on today's entry. Returns [{ date, text }], only days with something due.
  dueSchedule(days = 14) {
    const { supplies } = this._model(), MSon = !!this._maintSet();
    const today = todayStr(), liveOf = (m) => m.tanks.filter((t) => !t.archived && !t.planned && !isKitT(t) && !this._isPaused(t)), out = [], alertsOn = this._show("alerts"); // (no phone reminders for the sample tank)
    // Room Equipment: a piece due by that day (its gallons reached: from today on), like a tank's equipment
    const room = (() => { try { return this._rgList().map((x) => ({ x, st: this._rgState(x, today) })); } catch (e) { return []; } })();
    for (let i = 0; i < days; i++) {
      const d = addDays(today, i); if (!d) continue;
      const live = liveOf(this._modelOn(d)); // (Maintenance Days: each later day's dates as the app will show them that day)
      const on = (t, k) => SEASON.runs(SEASON.of(t, k), d); // (Seasonal Schedules: nothing is due on a day it's off)
      const wcT = live.filter((t) => t.nextWc && t.nextWc <= d && on(t, "wc"));
      const feedT = live.filter((t) => t.feedDays && (i === 0 ? ["due", "late"].includes(t.feedStatus) : on(t, "feed") && !t.fastDays.includes(WDAYS[wday(d)]) && (!t.lastFed || (t.nextFeed && t.nextFeed <= d))));
      const gearT = live.filter((t) => t.gear.some((g) => g.next && g.next <= d && on(t, `gear:${nameKey(g.name)}`)));
      // supplies (today only): low and expiring (or expired) counted apart, as the header says them
      const supL = i === 0 ? supplies.filter((x) => x.low) : [], expL = i === 0 ? supplies.filter((x) => x.expired || x.expSoon) : [];
      // Remind Me A Week Before It Runs Out: on that day (or today, once it's past and the supply hasn't run out yet)
      const outL = supplies.filter((x) => x.remindOn && (x.remindOn === d || (i === 0 && x.remindOn < d && x.runEnd >= d))), outN = outL.length;
      const testT = live.filter((t) => t.testInfo && t.testInfo.next && t.testInfo.next <= d && on(t, "test"));
      const topT = live.filter((t) => t.topInfo && t.topInfo.next && t.topInfo.next <= d && on(t, "top")), topN = topT.length; // (its own line: never a water change)
      const doseOf = (t) => t.doseAll.filter((x) => x.next && x.next <= d && on(t, `dose:${nameKey(x.what)}`)).length;
      const treatOf = (t) => (t.treats || []).filter((x) => !x.ended && x.start <= d && x.end > d && !x.dosedOn.has(d)).length;
      // a rising trend stays until a water change, or until its last reading is over 30 days old
      const riseT = alertsOn ? live.filter((t) => (t.rising || []).some((p) => !t.latest[p.k] || !realDate(t.latest[p.k].date) || daysBetween(t.latest[p.k].date, d) <= 30)) : [];
      const qT = live.filter((t) => (t.quar || []).some((x) => x.since && x.count !== 0 && x.clear === d));
      const doseN = live.reduce((n, t) => n + doseOf(t), 0), treatN = live.reduce((n, t) => n + treatOf(t), 0);
      // the keeper's own jobs (Add A Job), each named with its tanks: "Clean Glass Due: Reef, Nano"
      const jobBy = new Map(); if (window.CareJobs) for (const t of live) for (const j of t.jobList || []) if (window.CareJobs.dueBy(j, d)) { const k = nameKey(j.name); if (!jobBy.has(k)) jobBy.set(k, { name: titleName(j.name), tanks: [] }); jobBy.get(k).tanks.push(t.name); }
      const jobN = [...jobBy.values()].reduce((n, x) => n + x.tanks.length, 0);
      const roomL = room.filter(({ x, st }) => { if (!i || !MSon) return st.due || (i > 0 && !!st.next && st.next <= d); const s2 = this._rgState(x, d); return s2.due; }).map(({ x, st }) => this._rgTitle(x, st.act)), roomN = roomL.length;
      const wcN = wcT.length, feedN = feedT.length, gearN = gearT.length, supN = supL.length, expN = expL.length, testN = testT.length, riseN = riseT.length;
      const text = [wcN ? `${wcN} Water Change${wcN > 1 ? "s" : ""} Due` : "", topN ? `${topN} Top Off${topN > 1 ? "s" : ""} Due` : "", riseN ? `${riseN} Rising` : "", feedN ? `${feedN} Feeding${feedN > 1 ? "s" : ""} Due` : "", gearN ? `Gear Due On ${gearN} Tank${gearN > 1 ? "s" : ""}` : "", roomN ? `${roomN} Room Equipment Due` : "", supN ? `${supN} Suppl${supN > 1 ? "ies" : "y"} Low` : "", expN ? `${expN} Suppl${expN > 1 ? "ies" : "y"} Expiring` : "", outN ? `${outN} Suppl${outN > 1 ? "ies" : "y"} Running Out` : "", testN ? `${testN} Test${testN > 1 ? "s" : ""} Due` : "", doseN ? `${doseN} Dose${doseN > 1 ? "s" : ""} Due` : "", treatN ? `${treatN} Treatment${treatN > 1 ? "s" : ""} Due` : "", jobN ? `${jobN} Job${jobN > 1 ? "s" : ""} Due` : "", ...qT.map((t) => `Quarantine Done: ${t.name}`)].filter(Boolean).join(" · ");
      // the same, naming up to 3 tanks (or supplies) per kind, for the phone reminder
      const nm = (label, list) => (list.length ? `${label}: ${list.slice(0, 3).join(", ")}${list.length > 3 ? ` +${list.length - 3}` : ""}` : "");
      const names = (ts) => ts.map((t) => t.name);
      const named = [nm("Water Change Due", names(wcT)), nm("Top Off Due", names(topT)), nm("Rising", names(riseT)), nm("Feeding Due", names(feedT)), nm("Gear Due", names(gearT)), roomN === 1 ? `${roomL[0]} · Room Equipment` : nm("Room Equipment Due", roomL), nm(supN > 1 ? "Supplies Low" : "Supply Low", supL.map((x) => x.name)), nm(expN > 1 ? "Supplies Expiring" : "Supply Expiring", expL.map((x) => x.name)), nm("Running Out Soon", outL.map((x) => x.name)), nm("Test Due", names(testT)),
        nm(doseN > 1 ? "Doses Due" : "Dose Due", names(live.filter((t) => doseOf(t)))), nm("Treatment Due", names(live.filter((t) => treatOf(t)))), ...[...jobBy.values()].map((x) => nm(`${x.name} Due`, x.tanks)), nm("Quarantine Done", names(qT))].filter(Boolean);
      if (text) out.push({ date: d, text, named });
    }
    return out;
  }
  // The app's home screen widget (Siphon Pro): one row per thing due today on a live tank. A row with `log` can be ticked
  // off on the widget (tap twice); Siphon logs it when it next opens (widgetLog), the same entry the tank's button makes.
  // A row with `open` (a water test, which needs its values) opens that tank instead.
  // (worked out once per model, day, date asked, kit and Siphon Pro state: Today asks for 8 days on every draw and the
  // bottom bar for today's count; each caller gets its own copy of the rows, as before)
  widgetRows(on, opts) {
    const m = this._model(), today = todayStr(), kit = !!(opts && opts.kit), pro = this._pro();
    const key = `${today}|${on == null ? "" : on}|${kit}|${pro}`;
    let memo = this._wrMemo;
    if (!memo || memo.m !== m) memo = this._wrMemo = { m, by: new Map() };
    let rows = memo.by.get(key);
    if (!rows) { rows = this._widgetRowsCalc(on, opts); memo.by.set(key, rows); }
    return rows.map((r) => (r.log ? { ...r, log: r.log.extra ? { ...r.log, extra: { ...r.log.extra } } : { ...r.log } } : { ...r }));
  }
  // Today's 8 days (today and the next 7) worked out while the phone is idle after a change, so the next Today is quick
  _appTodayWarm() {
    if (typeof requestIdleCallback !== "function") return;
    const m = this._model(); if (!m.tanks.length || this._wrWarm === m) return;
    this._wrWarm = m;
    const today = todayStr(), days = [undefined]; for (let i = 1; i <= 7; i++) days.push(addDays(today, i));
    const step = (dl) => {
      if (this._model() !== m || todayStr() !== today) return;
      while (days.length && (dl.timeRemaining() > 3 || dl.didTimeout)) { try { this.widgetRows(days.shift(), { kit: true }); } catch (e) { return; } if (dl.didTimeout) break; }
      if (days.length) requestIdleCallback(step, { timeout: 3000 });
    };
    requestIdleCallback(step, { timeout: 3000 });
  }
  _widgetRowsCalc(on, opts) {
    // each row: key, tank (id), kind (wc/feed/gear/dose/test: the widget's icon), title (the task), sub (the tank),
    // late (days overdue, 0 when due today), text (one line, for older widgets and tests), and log or open.
    // on (a later date, for the phone reminders): what would be due that day if nothing is logged before, by the same
    // rules as dueSchedule; today (or no date) is exactly the widget's list.
    const today = todayStr(), out = [];
    const d = realDate(on) && on > today ? on : today, fut = d !== today;
    const { tanks } = fut ? this._modelOn(d) : this._model(); // (Maintenance Days: a later day's dates as the app will show them that day)
    const lateOf = (left) => (left != null && left < 0 ? -left : 0);
    const VERB = { Cleaned: "Clean", Refilled: "Refill", Replaced: "Replace", Changed: "Change", Checked: "Check", Serviced: "Service" };
    const add = (r) => { r.sub = titleName(r.sub); r.text = `${r.sub} · ${r.title}${r.late ? ` · Overdue ${r.late}d` : ""}`; out.push(r); };
    const kit = !!(opts && opts.kit); // (Today shows the sample tank's tasks too, so it agrees with its card; the widget and reminders don't)
    for (const t of tanks.filter((x) => !x.archived && !x.planned && x.id && (kit || !isKitT(x)) && !this._isPaused(x))) { // (the sample tank stays off the widget)
      const on = (k) => !fut || SEASON.runs(SEASON.of(t, k), d); // (Seasonal Schedules: a later day it's off has nothing due)
      if (t.nextWc && t.nextWc <= d && on("wc")) {
        const pct = t.lastWc && +t.lastWc._d.pct > 0 && +t.lastWc._d.pct <= 100 ? +t.lastWc._d.pct : 30;
        add({ key: `wc|${t.id}`, tank: t.id, kind: "wc", title: `${pct}% Water Change`, sub: t.name, late: this._lateDays(t, t.nextWc, d), log: { type: "wc", pct } });
      }
      const feedDue = fut ? t.feedDays && on("feed") && !t.fastDays.includes(WDAYS[wday(d)]) && (!t.lastFed || (t.nextFeed && t.nextFeed <= d)) : t.feedDays && ["due", "late"].includes(t.feedStatus);
      if (feedDue) add({ key: `feed|${t.id}`, tank: t.id, kind: "feed", title: t.food ? `Feed ${titleName(t.food)}` : "Feed", sub: t.name, late: 0, log: { type: "feed", ...(t.food ? { what: t.food } : {}) } });
      (fut ? (t.gear || []).filter((g) => g.next && g.next <= d && on(`gear:${nameKey(g.name)}`)) : t.gearDue || []).forEach((g) => {
        const act = (g.acts || []).filter(Boolean)[0] || "Cleaned";
        const gn = titleName(g.name), title = act === "Bulb Changed" ? `Change ${gn} Bulb` : VERB[act] ? `${VERB[act]} ${gn}` : gn;
        add({ key: `gear|${t.id}|${nameKey(g.name)}`, tank: t.id, kind: "gear", title, sub: t.name, late: fut ? this._lateDays(t, g.next, d) : lateOf(g.left), log: { type: "filter", what: g.name, extra: { act } } });
      });
      (fut ? (t.doseAll || []).filter((x) => x.next && x.next <= d && on(`dose:${nameKey(x.what)}`)) : t.doseDue || []).forEach((x) => {
        const dl = { type: "dose", what: x.what };
        if (x.amount != null) { dl.extra = { amount: x.amount, ...(x.unit ? { unit: x.unit } : {}) }; dl.detail = ` · ${fmtNum(x.amount)}${x.unit ? ` ${x.unit}` : ""}`; }
        add({ key: `dose|${t.id}|${nameKey(x.what)}`, tank: t.id, kind: "dose", title: `Dose ${titleName(x.what)}${x.amount != null ? ` · ${fmtNum(x.amount)}${x.unit ? ` ${x.unit}` : ""}` : ""}`, sub: t.name, late: fut ? this._lateDays(t, x.weekdays && window.CareJobs ? window.CareJobs.onDays(x.weekdays, x.lastD, x.from, d) : x.next, d) : lateOf(x.left), log: dl });
      });
      (t.treats || []).filter((x) => !x.ended && x.start <= d && x.end > d && !x.dosedOn.has(d)).forEach((x) => {
        add({ key: `treat|${t.id}|${nameKey(x.what)}`, tank: t.id, kind: "treat", title: `Treat: ${titleName(x.what)} · Day ${daysBetween(x.start, d) + 1}`, sub: t.name, late: 0, open: "tank" });
      });
      if ((t.quar || []).some((x) => x.since && x.count !== 0 && x.clear === d)) add({ key: `quar|${t.id}`, tank: t.id, kind: "quar", title: "Quarantine Done", sub: t.name, late: 0, open: "tank" });
      const testDue = fut ? t.testInfo && t.testInfo.next && t.testInfo.next <= d && on("test") : t.testInfo && (t.testInfo.due || t.testInfo.late);
      if (testDue) add({ key: `test|${t.id}`, tank: t.id, kind: "test", title: "Water Test", sub: t.name, late: fut ? this._lateDays(t, t.testInfo.next, d) : lateOf(t.testInfo.left), open: "test" });
      // a top off with its own schedule (Top Off Every N Days): the same gallons as the last one, if it said (test1402)
      const topDue = fut ? t.topInfo && t.topInfo.next && t.topInfo.next <= d && on("top") : t.topInfo && (t.topInfo.due || t.topInfo.late);
      if (topDue) {
        const ld = t.lastTop ? t.lastTop._d : {}, ti = +ld.in > 0 && topArea(t) ? +ld.in : null, g = ti ? inGal(t, ti) : +ld.gal > 0 ? +ld.gal : null, tl = { type: "topoff" };
        if (ti) { tl.extra = topExtra(t, ti); tl.detail = topDetail(ti, g); } else if (g) { tl.extra = { gal: g }; tl.detail = ` · ${fmtNum(g)} gal`; }
        add({ key: `topoff|${t.id}`, tank: t.id, kind: "topoff", title: `Top Off${g ? ` · ${topAmt({ gal: g, in: ti })}` : ""}`, sub: t.name, late: fut ? this._lateDays(t, t.topInfo.next, d) : lateOf(t.topInfo.left), log: tl });
      }
      // the keeper's own jobs (Add A Job): Done logs a Note naming the job, the same entry the tank page's Done makes
      if (window.CareJobs) for (const j of t.jobList || []) if (window.CareJobs.dueBy(j, d)) add({ key: `job|${t.id}|${j.id}`, tank: t.id, kind: "job", title: titleName(j.name), sub: t.name, late: this._lateDays(t, window.CareJobs.dueOn ? window.CareJobs.dueOn(j, d) : j.next, d), log: { type: "note", what: j.name, extra: { job: j.id } } });
    }
    // Room Equipment (no one tank's): a piece due that day, as a tank's equipment is, but no Log It (its tap opens its
    // sheet: `tank` "rg:<uid>" is what the widget's and a reminder's open note carry back to widgetOpen)
    try {
      for (const x of this._rgList()) {
        const st = this._rgState(x, today), sd = fut && this._maintSet() ? this._rgState(x, d) : null; // (Maintenance Days: that day's own state)
        if (!(sd ? sd.due : st.due || (fut && st.next && st.next <= d))) continue;
        add({ key: `room|${x.uid}`, tank: `rg:${x.uid}`, room: x.uid, kind: "gear", title: this._rgTitle(x, st.act), sub: "Room Equipment", late: sd ? sd.late : fut && st.next ? this._lateDays(null, st.next, d) : st.late, open: "room" });
      }
    } catch (e) { /* (a piece that can't be read is left off) */ }
    // v2 short forms (test152), so a small widget never cuts a word: name (the task without its amount), amt ("2 ml",
    // shown on the second line), kindLabel (one short word for a 1x1), tankShort (see _shortTank), lateText ("6d Late")
    const KL = { wc: "Water Change", feed: "Feed", topoff: "Top Off", gear: "Gear", dose: "Dose", test: "Test", treat: "Treat", quar: "QT Done", job: "Job" };
    const allNames = tanks.filter((x) => !x.archived && !x.planned).map((x) => titleName(x.name));
    for (const r of out) {
      const m = r.kind === "dose" || r.kind === "topoff" ? r.title.match(/^(.*) · ([\d½][^·]*)$/) : null;
      r.name = m ? m[1] : r.title; r.amt = m ? m[2] : "";
      r.kindLabel = KL[r.kind] || "Task";
      r.tankShort = this._shortTank(r.sub, allNames);
      r.lateText = r.late > 0 ? `${r.late}d Late` : "Due Today";
      // the task in a word or two, for the narrowest rows: "Water Change", "Easy Green", "Canister Filter"
      const what = r.kind === "gear" ? r.key.split("|").slice(2).join("|") : "";
      r.short = r.kind === "wc" ? "Water Change" : r.kind === "topoff" ? "Top Off" : r.kind === "test" ? "Water Test" : r.kind === "quar" ? "QT Done"
        : r.kind === "gear" ? titleName((tanks.find((x) => x.id === r.tank)?.gear || []).find((g) => nameKey(g.name) === what)?.name || r.name)
        : r.kind === "dose" ? r.name.replace(/^Dose /, "") : r.kind === "treat" ? r.name.replace(/^Treat: /, "").replace(/ · Day \d+$/, "") : r.name;
    }
    // most overdue first, then by tank
    return out.sort((a, b) => b.late - a.late || a.sub.localeCompare(b.sub));
  }
  // A tank's name for a 1x1 widget: the whole name up to 8 letters, else its first word (up to 8, when no other tank
  // starts with it), else its initials ("African River" -> "African", "Blue Dreams Nano" -> "Blue", two "Blue ..." -> "BD").
  _shortTank(name, allNames = []) {
    // (letters counted as whole characters, so an emoji is never split; a single long word is kept whole, never cut)
    const n = titleName(name), len = (x) => Array.from(x).length; if (len(n) <= 8) return n;
    const words = n.split(" ").filter(Boolean), first = words[0] || n;
    if (words.length === 1) return n;
    // (the names' first words are worked out once per list of names: the widget asks this for every row)
    let fw = this._stFirst; if (!fw || fw.a !== allNames) { const m = new Map(); for (const x of allNames) { const k = titleName(x).split(" ")[0]; if (m.has(k)) m.get(k).push(x); else m.set(k, [x]); } fw = this._stFirst = { a: allNames, m }; }
    const clash = (fw.m.get(first) || []).some((x) => x !== n);
    if (len(first) >= 3 && len(first) <= 8 && !clash) return first;
    const ini = words.map((w) => Array.from(w)[0]).slice(0, 3).join("").toUpperCase();
    return len(ini) >= 2 ? ini : first;
  }
  // The Tank and Water widgets (the app writes these into widget.json as `tanks`): one entry per live tank, in the card's
  // order. Dates, not day counts, so the widget stays right after midnight with the app closed. Test values are shown as
  // the app shows them (°C when picked); `out` is "hi" / "lo" when outside the target, "" inside it, null with no target.
  // Falling / Swing / Rising are free warnings; insights are Siphon Pro (Free gets only how many: insightN).
  widgetTanks() {
    const { tanks } = this._model(), pro = this._pro(), out = [];
    const unitOf = (p) => { const u = wpUnit(p); return /^°[FC]$/.test(u) ? u : u ? ` ${u}` : ""; };
    const num = (p, v) => fmtNum(dispV(p.k, v));
    for (const t of tanks.filter((x) => !x.archived && !x.planned && x.id && !x.broken && !isKitT(x) && !this._isPaused(x))) try { // (onboarding: never the sample tank)
      const tests = (t.wp || []).filter((p) => t.latest[p.k]).map((p) => {
        const L = t.latest[p.k], lo = p.lo != null && p.lo !== "" && isFinite(+p.lo) ? +p.lo : null, hi = p.hi != null && p.hi !== "" && isFinite(+p.hi) ? +p.hi : null;
        const range = lo != null && hi != null ? `${num(p, lo)}–${num(p, hi)}` : hi != null ? `≤ ${num(p, hi)}` : lo != null ? `≥ ${num(p, lo)}` : "";
        const bad = outOf(p, L.v), outv = lo == null && hi == null ? null : !bad ? "" : hi != null && +dispV(p.k, L.v) > +dispV(p.k, hi) ? "hi" : "lo";
        return { k: p.k, name: wpName(p), v: num(p, L.v), unit: unitOf(p).trim(), range: range ? `${range}${unitOf(p)}` : "", out: outv, date: realDate(L.date) ? L.date : null };
      });
      const warn = [
        ...(this._show("alerts") ? (t.rising || []).map((p) => ({ kind: "rising", k: p.k, text: `${wpName(p)} Rising` })) : []),
        ...(t.falling || []).map((p) => ({ kind: "falling", k: p.k, text: `${wpName(p)} Falling` })),
        ...(t.swings || []).map((x) => ({ kind: "swing", k: x.p.k, text: `${wpName(x.p)} Swung ${fmtDelta(x.p, x.d)}` })),
      ];
      const ins = t.insights || [];
      const insights = !pro ? [] : ins.map((x) => {
        const u = wpUnit(x.p), per = `${fmtNum(Math.round(x.rate * 10) / 10)}${u ? ` ${u}` : ""}`, top = fmtVal(x.p, x.hi);
        // short forms too (test152), for a small widget: "Nitrate +1.2 ppm A Day", "Water Change Every 9d" / "Change Water"
        return { k: x.p.k, title: `${wpName(x.p)} Up About ${per} A Day`, sub: x.every ? `${x.left > 0 ? `Reaches ${top} In About ${x.left}d` : `About At ${top} Now`} · Water Change Every ${x.every}d` : `Over ${top}: A Water Change Brings It Down`,
          titleShort: `${wpName(x.p)} +${per} A Day`, subShort: x.every ? `Water Change Every ${x.every}d` : `Over ${top}: Change Water` };
      });
      const lastTest = t.lastTest && realDate(t.lastTest._d.date) ? t.lastTest._d.date : null;
      // the next thing due after today (for the Tank widget when nothing is due): its kind, a short name and the date
      const today = todayStr(), ahead = [];
      if (t.nextWc && t.nextWc > today) ahead.push({ kind: "wc", what: "Water Change", date: t.nextWc });
      if (t.nextFeed && t.nextFeed > today) ahead.push({ kind: "feed", what: t.food ? `Feed ${titleName(t.food)}` : "Feeding", date: t.nextFeed });
      for (const g of t.gear || []) if (g.next && g.next > today) ahead.push({ kind: "gear", what: titleName(g.name), date: g.next });
      if (t.testInfo && t.testInfo.next && t.testInfo.next > today) ahead.push({ kind: "test", what: "Water Test", date: t.testInfo.next });
      if (t.topInfo && t.topInfo.next && t.topInfo.next > today) ahead.push({ kind: "topoff", what: "Top Off", date: t.topInfo.next });
      for (const x of t.doseAll || []) if (x.next && x.next > today) ahead.push({ kind: "dose", what: `Dose ${titleName(x.what)}`, date: x.next });
      ahead.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      // stock: the livestock rows still in the tank (rows at 0 are moved or sold out); count only when every row is counted
      const rowsIn = (t.livestock || []).filter((x) => x && x.name && x.count !== 0 && !x.gone);
      const counted = rowsIn.every((x) => typeof x.count === "number" && isFinite(x.count));
      const stock = { species: rowsIn.length, count: counted ? rowsIn.reduce((n, x) => n + x.count, 0) : null };
      out.push({ id: t.id, name: titleName(t.name), short: this._shortTank(t.name, tanks.filter((x) => !x.archived && !x.planned).map((x) => titleName(x.name))), next: ahead[0] || null, stock, group: t.group ? titleName(t.group) : "", size: t.size ? String(t.size) : "",
        lastWc: t.lastWc && realDate(t.lastWc._d.date) ? t.lastWc._d.date : null, nextWc: t.nextWc || null, wcDays: String(t.wcDays) === "0" ? 0 : (+t.wcDays || 30),
        lastTop: t.lastTop && realDate(t.lastTop._d.date) ? t.lastTop._d.date : null, nextTop: (t.topInfo && t.topInfo.next) || null,
        lastTest, tests, warn, insights, insightN: ins.length });
    } catch (e) { out.push({ id: t.id, name: titleName(t.name), short: titleName(t.name), next: null, stock: { species: 0, count: null }, group: "", size: "", lastWc: null, nextWc: t.nextWc || null, wcDays: 30, lastTest: null, tests: [], warn: [], insights: [], insightN: 0 }); } // one odd tank never blanks the others
    return out;
  }
  // A widget row that opens a tank (the app): that tank's popup, on the water test form for a test row.
  widgetOpen(tankId, form) {
    if (/^rg:/.test(String(tankId))) { const uid = String(tankId).slice(3); if (!this._rgList().some((x) => x.uid === uid)) return false; this._rgOpen(uid); return true; } // Room Equipment
    const t = this._model().tanks.find((x) => x.id === tankId && !x.archived); if (!t) return false;
    const s = this._state; s.modal = null; s.open = t.uid; s.sharing = null;
    if (form === "test") { s.ev = "test"; s.whatSel = null; this._skipIds = F_NEW_EV; if (this._app()) { s.ttab = "log"; s.ttabKeep = true; this._appEvSeen = "test"; } }
    this._render(); return true;
  }
  // Log one widget row (the app, after the widget queued it). date: the day it was ticked. Returns the script's result.
  async widgetLog(row, date, at) {
    const t = row && this._model().tanks.find((x) => x.id === row.tank && !x.archived);
    // refused: logging it again later can't work, so the app doesn't keep it on the widget
    if (!t) return { ok: false, refused: true, error: "That Tank Is Gone Or Archived" };
    if (!row.log || typeof row.log !== "object" || !(["wc", "topoff", "feed", "filter", "dose"].includes(row.log.type) || (row.log.type === "note" && row.log.extra && row.log.extra.job))) return { ok: false, refused: true, error: "Nothing To Log" }; // (a note only as a job's Done)
    // logged meanwhile (in Siphon, from the dashboard or another phone through the sync) before the queue was taken: it isn't
    // on today's list any more (a job still due from an earlier day is, as overdue), so nothing is logged twice (as
    // Corkbark and Leaflitter check; Duet E12 #3). A row with no key (an older widget's queue) is logged as before.
    if (row.key) {
      let has = true; try { has = (this.widgetRows() || []).some((r) => r && r.key === row.key); } catch (e) { has = true; }
      if (!has) return { ok: false, refused: true, nothing: true, error: "Isn't Due Now" };
    }
    // (at: when it was ticked, so the day's list keeps it in time order)
    return this._script("fish_log", { ...row.log, tank: t.id, ...(realDate(date) && date <= todayStr() ? { date, ...(Number(at) > 0 ? { at: Number(at) } : {}) } : {}) });
  }
  // A home screen shortcut, an iPhone quick action or Siri (tests 880-889; the app, through the widget's open note):
  // kind wc / feed / test opens that log form. The tank: the one named (a Siri tank), else the only one, else the one
  // with that task most overdue today, else the Log sheet asks (the kind's button in focus). Opening a form is free (the
  // save is the same as a tap in the app); logging without opening Siphon is the widget's Siphon Pro rule (Swift).
  // Returns {ok, tank?, how: "form" | "sheet"} or {ok: false, error}.
  shortcutOpen(kind, tankId) {
    const NAMES = { wc: "Water Change", feed: "Feeding", test: "Water Test" };
    if (!Object.prototype.hasOwnProperty.call(NAMES, kind)) { this._toast("⚠️ Siphon Doesn't Know That Shortcut"); return { ok: false, error: "Unknown Shortcut" }; }
    const s = this._state, tanks = this._model().tanks || [], app = this._app();
    const live = tanks.filter((x) => x && x.id && !x.archived && !x.planned && !x.broken);
    const ok = live.filter((x) => !this._isPaused(x));
    let t = null;
    const named = typeof tankId === "string" && tankId ? tankId.slice(0, 80) : "";
    if (named) {
      const pt = live.find((x) => x.id === named);
      if (pt && this._isPaused(pt)) { Object.assign(s, { modal: null, open: null, logSheet: false }); this._pausedInfo(pt); return { ok: false, error: "Paused" }; }
      t = pt || null;
      if (!t) this._toast("⚠️ That Tank Is Gone Or Archived · Pick A Tank");
    }
    if (!ok.length) { this._toast("⚠️ Add A Tank First, Then Log From Here"); return { ok: false, error: "No Tanks" }; }
    if (!t && ok.length === 1) t = ok[0];
    if (!t) {
      const rows = (() => { try { return this.widgetRows() || []; } catch (e) { return []; } })().filter((r) => r.kind === kind && ok.some((x) => x.id === r.tank));
      const top = rows.sort((a, b) => (b.late || 0) - (a.late || 0))[0];
      if (top) t = ok.find((x) => x.id === top.tank);
    }
    if (!t && app) { // several tanks, none due: the Log sheet, that kind's button ready
      Object.assign(s, { modal: null, open: null, editing: null, editLog: null, confirmDel: null, logSheet: true, logMulti: false, logMk: null, logQ: "" });
      this._render(); this._appFocus = `[data-logkind="${kind}"]`; this._appDoFocus();
      return { ok: true, how: "sheet" };
    }
    if (!t) t = ok[0];
    if (app) { s.modal = null; s.open = null; s.logTank = t.uid; this._appLogKind(kind); }
    else { Object.assign(s, { modal: null, open: t.uid, sharing: null, ev: kind, whatSel: null }); this._skipIds = F_NEW_EV; this._render(); }
    return { ok: true, tank: t.id, how: "form" };
  }
  // ---- Smart Reminders (tests 480-489): each tank's usual rhythm, learned from its log (the math and the wording are in
  // app/www/habits.js, window.SiphonHabits; without it nothing shows). Tasks: water changes, each gear piece (each of its
  // buttons' words), water tests, each dose (not a treatment course's), feedings. A task with a fixed schedule never nudges
  // (its schedule already reminds): it gets one combined line, and "Use My Usual N Days" when they differ. Never on an
  // archived, planned or sample tank. In-app lines and Use My Usual are free; the phone nudges come with Phone Reminders
  // (Siphon Pro, habitSchedule). ----
  _habOf(t) {
    const H = window.SiphonHabits; if (!H || !t || t.broken || t.archived || t.planned || isKitT(t) || !t.id) return [];
    const m = this._model(), c = this._habCache && this._habCache.m === m ? this._habCache : (this._habCache = { m, by: new Map(), keep: new Map(), old: (this._habCache && this._habCache.keep) || new Map() });
    if (c.by.has(t.uid)) return c.by.get(t.uid);
    // a model rebuilt after a save: a tank whose entries (the same parsed records, _buildModel) and settings didn't change
    // keeps its habits (a save touches one tank; working out all 60 again was most of a save's redraw)
    // (Away Dates, the app's away.js: the days away don't count in the rhythm; none on the dashboard)
    const away = this._awayRanges ? this._awayRanges(t) : null;
    const sig = JSON.stringify([todayStr(), t.id, t.wcDays, t.testDays, t.feedDays, t.gear, t.treats, t.doses]) + (away ? JSON.stringify(away) : ""), ds = (t.logs || []).map((l) => l._d);
    const was = c.old.get(t.uid);
    if (was && was.sig === sig && was.ds.length === ds.length && was.ds.every((d, i) => d === ds[i])) { c.by.set(t.uid, was.out); c.keep.set(t.uid, was); return was.out; }
    // (made-up sample entries never count, also on a sample tank the user renamed and kept)
    const today = todayStr(), out = [], dated = (t.logs || []).filter((l) => realDate(l._d.date) && l._d.date <= today && l._d.sample !== true);
    const datesOf = (f) => dated.filter((l) => f(l._d)).map((l) => l._d.date);
    const VERB = { Cleaned: "Clean", Refilled: "Refill", Replaced: "Replace", Changed: "Change", "Bulb Changed": "Change The Bulb In", Checked: "Check", Serviced: "Service", Done: "Look After" };
    // (a stale habit, last done long ago, is never offered as the schedule)
    const add = (task, dates) => { const h = H.learn(dates, today, away); if (!h) return null; const sched = +task.sched > 0 ? +task.sched : 0, x = { ...task, sched, h, icon: H.ICON[task.kind], late: !sched && h.state === "late", offer: !!(sched && task.canSet && h.state !== "quiet" && H.differs(h, sched)) }; out.push(x); return x; };
    add({ key: "wc", kind: "wc", sched: String(t.wcDays) === "0" ? 0 : +t.wcDays || 30, canSet: true }, datesOf((d) => d.type === "wc"));
    // gear: each piece's entries, by its buttons' words (an entry with no word is the first button's); entries naming no
    // piece (🧽 Filter, a spoken "filter") are the plain Filter's
    // (one entry may name several pieces: "FX6, CO2" counts for each)
    const partsOf = (w) => { const k = nameKey(w); return k ? [k, ...String(w).split(/\s*(?:,|&|\+|\band\b)\s*/i).map(nameKey).filter(Boolean)] : []; };
    const pieces = new Set();
    // each button's dates are its entries plus the date the Equipment line shows for it (`lastBy`: the piece's own Last
    // date, set in Edit Tank or by Home Assistant, counts for the first button), so a piece just done is never "late".
    // A scheduled piece counts from either button, so its usual is learned from both together (one line, one offer).
    (t.gear || []).forEach((g, gi) => {
      const k = nameKey(g.name); if (!k) return; pieces.add(k);
      const acts = (g.acts || []).filter(Boolean); if (!acts.length) acts.push("Cleaned");
      const lastBy = g.lastBy || {}, dup = (t.gear || []).some((y, j) => j !== gi && nameKey(y.name) === k); // two pieces with one key ("FX-6", "FX 6"): keys kept apart
      const of = (a) => [...datesOf((d) => d.type === "filter" && partsOf(d.what).includes(k) && (acts.includes(d.act) ? d.act : acts[0]) === a), ...(realDate(lastBy[a]) && lastBy[a] <= today ? [lastBy[a]] : [])];
      const groups = g.every > 0 ? [[acts[0], acts.flatMap(of)]] : acts.map((a) => [a, of(a)]);
      groups.forEach(([a, dates], i) => add({ key: `gear|${k}|${a}${dup ? `|${gi}` : ""}`, kind: "gear", what: titleName(g.name), verb: g.every > 0 && acts.length > 1 ? "Look After" : VERB[a] || "Clean", act: a, piece: g.name, sched: g.every || 0, canSet: i === 0 }, dates));
    });
    // the plain Filter (🧽 Filter, a spoken "filter"): said only while no filter piece has a newer date (they're often the same filter)
    const pf = add({ key: "gear|", kind: "gear", what: "Filter", verb: "Clean", sched: 0 }, datesOf((d) => d.type === "filter" && (!nameKey(d.what) || (!pieces.has(nameKey(d.what)) && /^(the )?filters?$/.test(nameKey(d.what))))));
    if (pf && (t.gear || []).some((g) => FILTER_KINDS.includes(g.kind) && realDate(g.eff) && g.eff > pf.h.last)) out.splice(out.indexOf(pf), 1);
    add({ key: "test", kind: "test", sched: +t.testDays > 0 ? +t.testDays : 0, canSet: true }, datesOf((d) => d.type === "test"));
    // doses: each product (a Regular Dose's name when it is one); a treatment course's medicine is a course, not a habit
    // (only the doses during a course of that medicine, or tied to one: an old course doesn't take a product's rhythm away)
    const inCourse = (d) => d.treat != null || (t.treats || []).some((x) => nameKey(x.what) === nameKey(d.what) && d.date >= x.start && d.date < (x.ended && x.endedOn ? x.endedOn : x.end));
    const doseKeys = new Map();
    for (const l of dated) if (l._d.type === "dose" && nameKey(l._d.what) && !inCourse(l._d)) doseKeys.set(nameKey(l._d.what), l._d.what);
    for (const [k, w] of doseKeys) {
      const reg = (t.doses || []).find((x) => nameKey(x.what) === k);
      add({ key: `dose|${k}`, kind: "dose", what: titleName(reg ? reg.what : w), dose: reg ? reg.what : null, sched: reg && +reg.every > 0 ? +reg.every : 0, canSet: !!reg }, datesOf((d) => d.type === "dose" && nameKey(d.what) === k && !inCourse(d)));
    }
    add({ key: "feed", kind: "feed", sched: +t.feedDays > 0 ? +t.feedDays : 0, canSet: true }, datesOf((d) => d.type === "feed"));
    // the late ones first (the longest past their usual first), then in the order above
    const rank = (x) => (x.late ? x.h.since / x.h.every : 0);
    out.sort((a, b) => rank(b) - rank(a));
    c.by.set(t.uid, out); c.keep.set(t.uid, { sig, ds, out });
    return out;
  }
  // the tile's one line: the task furthest past its usual (+N more), only when one is
  _habTileHtml(t) {
    const H = window.SiphonHabits, late = this._habOf(t).filter((x) => x.late); if (!H || !late.length) return "";
    // each half kept whole ("It's Been 9d" never splits across lines)
    const parts = `${H.tileText(late[0], late[0].h)}${late.length > 1 ? ` · +${late.length - 1}` : ""}`.split(" · ");
    return `<div class="badge hab">${parts.map((x) => `<span class="nw">${esc(x)}</span>`).join(" · ")}</div>`;
  }
  // the tank popup's "Your Usual Rhythm": nudges first, then a fixed schedule that differs from the usual (with Use My
  // Usual), then the steady ones with their next time. A schedule that matches the usual isn't repeated here.
  _habPopHtml(t, busy) {
    const H = window.SiphonHabits; if (!H) return "";
    const today = todayStr();
    const rows = this._habOf(t).map((x) => {
      const nm = esc(H.noun(x));
      if (x.late) return `<div class="habl late">${x.icon} ${esc(H.nudgeText(x, x.h))}</div>`;
      if (x.offer) return `<div class="habl sched"><span>${x.icon} ${nm}: ${esc(H.schedText(x.h, x.sched))}</span><button class="primary alt small habuse" data-habuse="${esc(x.key)}" ${busy ? "disabled" : ""}>${esc(H.useLabel(x.h))}</button></div>`;
      if (x.sched || x.h.state !== "ontrack") return "";
      const nx = x.h.next <= today ? "About Now" : `Next Around ${prettyShort(x.h.next)}`;
      return `<div class="habl">${x.icon} ${nm}: ${esc(H.everyText(x.h.every))} <span class="muted">· ${esc(nx)}</span></div>`;
    }).filter(Boolean);
    return rows.length ? `<div class="habs" role="group" aria-label="Your Usual Rhythm"><div class="habhd">🔁 Your Usual Rhythm</div>${rows.join("")}</div>` : "";
  }
  // Use My Usual: the task's schedule set to the usual, with Undo (_calcTankSave: refused once the tank changed again)
  async _habUse(t, key) {
    const H = window.SiphonHabits, x = H && this._habOf(t).find((y) => y.key === key);
    if (!x || !x.offer) { this._refuse("Nothing To Change: your usual already matches the schedule."); return; }
    const it = this._items(F_TANKS).find((y) => y.uid === t.uid); if (!it) { this._refuse("That Tank Is Gone"); return; }
    const raw = parse(it.description), n = x.h.every;
    let changes, before;
    if (x.kind === "wc") { changes = { wcDays: n }; before = { wcDays: raw.wcDays != null && raw.wcDays !== "" ? raw.wcDays : 30 }; }
    else if (x.kind === "test") { changes = { testDays: n }; before = { testDays: raw.testDays != null && raw.testDays !== "" ? raw.testDays : 0 }; }
    else if (x.kind === "feed") { changes = { feedDays: n }; before = { feedDays: raw.feedDays != null ? raw.feedDays : "" }; }
    else if (x.kind === "dose" || x.kind === "gear") {
      const f = x.kind === "dose" ? "doses" : "equipmentList", old = Array.isArray(raw[f]) ? raw[f] : [];
      const i = old.findIndex((y) => y && (x.kind === "dose" ? nameKey(y.what) === nameKey(x.dose) : y.name === x.piece));
      if (i < 0) { this._refuse(`Not Saved: ${x.what} is no longer on ${t.name}.`); return; }
      changes = { [f]: old.map((y, k) => (k === i ? { ...y, every: n } : y)) }; before = { [f]: old };
    } else return;
    return this._calcTankSave(t, changes, before, `✅ Using Your Usual: ${H.noun(x)} ${H.everySentence(n)} on ${t.name}`, `${H.noun(x)} Schedule`);
  }
  // The phone nudges (Siphon Pro, merged into the daily reminder by app.js remPlan): for each of the coming days, the
  // tasks with no fixed schedule that are past their usual on that day if nothing is logged before (H.nudgeDays: the
  // first late day, then every few days, three at most). [{date, items: [{kind, tank, key, text}]}], days with some only.
  habitSchedule(days = 14) {
    const H = window.SiphonHabits; if (!H) return [];
    const today = todayStr(), to = addDays(today, Math.max(1, days) - 1), by = new Map();
    for (const t of this._model().tanks) for (const x of this._habOf(t)) {
      if (x.sched) continue;
      for (const d of H.nudgeDays(x.h, today, to)) {
        if (!by.has(d)) by.set(d, []);
        by.get(d).push({ kind: x.kind, tank: t.id, key: `${t.id}|${x.key}`, text: H.phoneText(x, { ...x.h, since: H.sinceOn ? H.sinceOn(x.h, d) : daysBetween(x.h.last, d) }, titleName(t.name)) });
      }
    }
    return [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, items]) => ({ date, items }));
  }
  // ---- Siphon app layout (Redesign B; cards/applayout.js draws it): only with config layout: "app" (the app). The
  // dashboard never sets it, so none of this runs there (test510). The model facts the app screens need are worked out
  // here, where the card's own helpers are; the HTML is in applayout.js. ----
  _app() { return !!(this._config && this._config.layout === "app" && window.ARC && window.ARC.APP); }
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js; the app and tests load this file whole)
  // a tank's photo for its card on the Tanks list (never cropped; not a viewer: the card opens the tank)
  _phThumbFill(t) { return this._P() && this._P().available() && t.id ? `<span class="phthumb phfill phnoview" data-thumb="${esc(this._P().tankKey(t.id))}"></span>` : ""; }
  _appCardFacts(t) {
    // ("Since Mar 2025": the month name is worked out once per date, not per tank on every redraw)
    const sinceOf = (d) => SINCE.get(d) || (SINCE.set(d, `Since ${new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", year: "numeric" })}`), SINCE.get(d));
    const size = this._show("size") && t.size ? String(t.size) : "";
    // the status line by urgency: overdue (late, red), today or tomorrow (due, amber), anything else is quiet (muted):
    // the soonest scheduled water change or water test, else when the last water change was
    let level = "muted", status = t.planned ? "Planned" : t.archived ? "Archived" : this._isPaused(t) ? "Paused: Read-Only" : String(t.statusText || "");
    if (!t.planned && !t.archived && !t.broken && !this._isPaused(t)) {
      const today = todayStr(), next = [];
      if (t.nextWc && String(t.wcDays) !== "0") next.push({ d: t.nextWc, text: String(t.statusText || "") });
      if (t.testInfo && t.testInfo.next) next.push({ d: t.testInfo.next, label: "Water Test" });
      (t.jobList || []).forEach((j) => { if (!j.paused && !j.finished && j.next) next.push({ d: j.next, label: titleName(j.name) }); }); // (Add A Job)
      next.sort((a, b) => String(a.d).localeCompare(String(b.d)));
      const n = next[0];
      if (n) {
        const left0 = daysBetween(today, n.d), left = left0 < 0 ? -this._lateDays(t, n.d, today) : left0; // (Away Dates: trip days don't count)
        status = n.text || (left < 0 ? `${n.label} Overdue ${-left}d` : left === 0 ? `${n.label} Due Today` : `${n.label} In ${left}d`);
        level = left < 0 ? "late" : left <= 1 ? "due" : "muted";
      } else {
        const lw = t.lastWc && t.lastWc._d && t.lastWc._d.date, ago = lw ? daysBetween(lw, today) : null;
        status = lw ? (ago <= 0 ? "Last Water Change Today" : `Last Water Change ${ago}d Ago`) : "No Water Changes Logged";
      }
    }
    const tp = (t.wp || []).find((p) => p.k === "temp"), L = t.latest && t.latest.temp;
    const temp = tp && L && !t.planned ? fmtVal(tp, L.v) : "";
    const chips = [], warnOn = this._show("alerts"), paused = this._isPaused(t); // a paused tank (Siphon Pro ended): nothing is due, so no due or medicine chips
    if (!t.planned && !t.archived && !paused) {
      (t.treatRun || []).forEach((x) => chips.push({ icon: "pill", text: `${titleName(x.what)} Day ${x.day} Of ${x.days}`, warn: !x.dosedToday }));
      (t.quarDone || []).forEach((x) => chips.push({ icon: "health", text: `${x.name}: Quarantine Done`, warn: true }));
      if (t.quarNext) chips.push({ icon: "health", text: `${t.quarNext.name}: ${t.quarLeft} Day${t.quarLeft === 1 ? "" : "s"} Left` });
      if (warnOn && (t.gearDue || []).length) chips.push({ icon: "wrench", text: gearBadge(t.gearDue), warn: true });
      if (warnOn && (t.outRange || []).length) chips.push({ icon: "warn", text: t.outRange.slice(0, 2).map((x) => `${wpName(x.p)} ${fmtVal(x.p, x.v)}`).join(", ") + (t.outRange.length > 2 ? ` +${t.outRange.length - 2}` : ""), warn: true });
      if (warnOn) (t.rising || []).forEach((p) => chips.push({ icon: "trendUp", text: `${wpName(p)} Rising`, warn: true }));
      if (warnOn) (t.falling || []).forEach((p) => chips.push({ icon: "trendDown", text: `${wpName(p)} Falling`, warn: true }));
      if (warnOn) (t.swings || []).forEach((x) => chips.push({ icon: "bolt", text: `${wpName(x.p)} Swing`, warn: true }));
      if (["due", "late"].includes(t.feedStatus)) chips.push({ icon: "food", text: t.feedText, warn: true });
      if (t.testInfo && (t.testInfo.due || t.testInfo.late)) chips.push({ icon: "flask", text: "Test Due", warn: true });
      if (t.topInfo && (t.topInfo.due || t.topInfo.late)) chips.push({ icon: "topoff", text: "Top Off Due", warn: true });
      if ((t.doseDue || []).length) chips.push({ icon: "dropper", text: `${t.doseDue.length > 1 ? `${t.doseDue.length} ` : ""}Dose${t.doseDue.length > 1 ? "s" : ""} Due`, warn: true });
      if ((t.orders || []).length) chips.push({ icon: "box", text: this._ordersLine(t.orders) });
      if (warnOn && t.health && ["gone", "stalled"].includes(t.health.k)) chips.push({ icon: "warn", text: t.health.text, warn: true });
      else if (warnOn && t.health && t.health.k === "good") chips.push({ icon: "egg", text: "Breeding" });
      (t.moltInfo || []).filter((m) => m.soft).forEach((m) => chips.push({ icon: "shrimp", text: `${m.who} Molted ${agoT(m.last)}`, warn: true }));
    }
    const shown = chips.length > 4 ? chips.slice(0, 3).concat([{ icon: "plus", text: `${chips.length - 3} More` }]) : chips;
    const since = realDate(t.started) ? sinceOf(t.started) : "";
    // Smart Reminders: the tile's one line (a task past its usual), when the status line is shown
    const hab = !t.planned && !t.archived && !paused && this._show("status") && this._habTileHtml ? this._habTileHtml(t) : "";
    // a value out of range from the latest test: its own line on the Tanks list rows (test5931)
    const oor = warnOn && !t.planned && !t.archived && !paused && (t.outRange || []).length ? `Out Of Range: ${this._oorTxt(t.outRange)}` : "";
    return { size, level, status, temp, chips: shown, badge: this._onbBadge(t), since, hab, oor };
  }
  // the tank page's four "what's next" cards: water change, feeding, last test, the next gear
  _appStatusCards(t) {
    if (t.planned || t.archived || t.broken || this._isPaused(t)) return []; // (paused: read-only, nothing is due)
    const today = todayStr(), out = [];
    const leftOf = (next) => { const n = daysBetween(today, next); return n < 0 ? -this._lateDays(t, next, today) : n; }; // (Away Dates: trip days don't count)
    const inDays = (n) => (n < 0 ? `Overdue ${-n}d` : n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n}d`);
    const lastWc = t.lastWc ? `Last ${prettyShort(t.lastWc._d.date)}${t.lastWc._d.pct ? ` · ${t.lastWc._d.pct}%` : ""}` : "None Logged Yet";
    if (String(t.wcDays) === "0") out.push({ icon: "drop", label: "Water Change", value: "As Needed", sub: lastWc, tlog: "wc" });
    else if (t.nextWc) { const n = leftOf(t.nextWc); out.push({ icon: "drop", label: "Water Change", value: !t.lastWc && t.statusText === "Water Change Never Logged" ? "Never Logged" : inDays(n), sub: n > 0 && t.wcMaint ? `${WDAYS[wday(t.nextWc)]} (Maintenance Day) · ${lastWc}` : lastWc, level: n < 0 ? "late" : n === 0 ? "due" : "", tlog: "wc" }); }
    else out.push({ icon: "drop", label: "Water Change", value: "None Logged Yet", sub: "", tlog: "wc" });
    // Top Off: only on a tank that tops off (a schedule or one logged), its own dates, never the Water Change's (test1401)
    if (t.topInfo || t.lastTop) {
      const lt = t.lastTop ? `Last ${prettyShort(t.lastTop._d.date)}${+t.lastTop._d.gal > 0 ? ` · ${fmtNum(+t.lastTop._d.gal)} gal` : ""}` : "None Logged Yet";
      if (t.topInfo && t.topInfo.next) { const n = leftOf(t.topInfo.next); out.push({ icon: "topoff", label: "Top Off", value: inDays(n), sub: lt, level: n < 0 ? "late" : n === 0 ? "due" : "", tlog: "topoff" }); }
      else out.push({ icon: "topoff", label: "Top Off", value: t.lastTop ? agoT(t.lastTop._d.date) : "None Logged Yet", sub: t.lastTop ? lt : "", tlog: "topoff" });
    }
    if (t.feedDays || t.lastFed) {
      const fedToday = t.lastFed && t.lastFed._d.date === today;
      out.push({ icon: "food", label: "Feeding", value: fedToday ? "Fed Today" : t.feedText || "No Schedule", sub: t.nextFeed && t.feedStatus === "ok" && t.nextFeed > today ? `Next ${pretty(t.nextFeed)}${t.feedMaint ? " (Maintenance Day)" : ""}` : t.lastFed ? `Last ${prettyShort(t.lastFed._d.date)}` : "", level: t.feedStatus === "late" ? "late" : t.feedStatus === "due" ? "due" : "", tlog: "feed" });
    }
    const lt = t.lastTest && t.lastTest._d.date, bad = (t.outRange || [])[0];
    const val = bad ? `${wpName(bad.p)} ${fmtVal(bad.p, bad.v)}` : (() => { const p = (t.wp || []).find((x) => x.k === "no3" && t.latest[x.k]) || (t.wp || []).find((x) => t.latest[x.k]); return p ? `${wpName(p)} ${fmtVal(p, t.latest[p.k].v)}` : ""; })();
    out.push({ icon: "flask", label: "Last Test", value: lt ? agoT(lt) : "None Yet", sub: val, level: t.testInfo && t.testInfo.late ? "late" : t.testInfo && t.testInfo.due ? "due" : "", tlog: "test" });
    const g = (t.gear || []).filter((x) => x.next).sort((a, b) => (a.next < b.next ? -1 : a.next > b.next ? 1 : 0))[0];
    if (g) { const n = leftOf(g.next); out.push({ icon: "wrench", label: "Gear", value: inDays(n), sub: titleName(g.name), level: n < 0 ? "late" : n === 0 ? "due" : "", tlog: "gear", gear: g.name, filter: FILTER_GEAR.includes(g.kind) }); }
    return out;
  }
  // Today: exactly the widget's rows (widgetRows), what was logged today, and the next six days
  // Today's Out Of Range rows: each tank whose latest test has a value outside its target or guide range (test5931)
  appOutRange() {
    if (!this._show("alerts")) return [];
    return this._model().tanks.filter((x) => !x.archived && !x.planned && x.id && !x.broken && !isKitT(x) && !this._isPaused(x) && (x.outRange || []).length)
      .map((t) => ({ uid: t.uid, tank: t.name, text: this._oorTxt(t.outRange), why: t.outRange.map((x) => `${wpName(x.p)} ${x.p.guide ? "Guide Range" : "Target"} ${rangeU(x.p)}`).join(" · "), date: t.lastTest && t.lastTest._d.date }));
  }
  _appToday() {
    const today = todayStr(), { tanks } = this._model();
    const live = tanks.filter((x) => !x.archived && !x.planned && x.id && !x.broken && !isKitT(x) && !this._isPaused(x));
    const due = this.widgetRows(undefined, { kit: true });
    const done = [];
    done.push(...this._rgDoneToday()); // Room Equipment (due ones are in widgetRows)
    for (const t of live) for (const l of t.logs || []) {
      const d = l._d || {}; if (d.date !== today) continue;
      const title = d.type === "wc" ? `${+d.pct > 0 ? `${d.pct}% ` : ""}Water Change` : d.type === "topoff" ? `Top Off${topAmt(d) ? ` · ${topAmt(d)}` : ""}` : d.type === "feed" ? `Fed${d.what ? ` ${titleName(d.what)}` : ""}` : d.type === "filter" ? `${d.act || "Cleaned"} ${titleName(d.what || "Filter")}`
        : d.type === "dose" ? `Dosed ${titleName(d.what || "")}`.trim() : d.type === "test" ? "Water Test" : d.type === "treat" ? `Treated: ${titleName(d.what || "")}` : d.type === "note" && d.job && d.what ? titleName(d.what) : "";
      if (title) done.push({ kind: { filter: "gear", note: "job" }[d.type] || d.type, title, sub: t.name, tank: t.uid });
    }
    const seen = new Set(due.map((r) => r.key)), upcoming = [];
    for (let i = 1; i <= 7; i++) { // the next 7 days: a weekly water change logged today shows as next week's
      const d = addDays(today, i); if (!d) continue;
      const rows = this.widgetRows(d, { kit: true }).filter((r) => !seen.has(r.key)); rows.forEach((r) => seen.add(r.key));
      if (rows.length) upcoming.push({ date: d, label: i === 1 ? "Tomorrow" : pretty(d), rows });
    }
    const dateLong = new Date(`${today}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    // supplies running low (a quiet line at the end of Today): what each has left
    const runLow = this._model().supplies.filter((x) => x.runLow).map((x) => ({ uid: x.uid, name: x.name, when: x.co2 ? SUPRUN.nextTxt(x.cf) : SUPRUN.leftTxt(x.fc) }));
    return { due, done, upcoming, dateLong, runLow };
  }
  // the app shell's bottom bar: which tab, how many tasks due today, and whether a full-screen page covers the bar
  appTab(name) {
    const s = this._state;
    if (!["today", "tanks", "money"].includes(name)) return false;
    if ((s.open || (s.modal && s.modal !== "money") || s.editLog) && !this._backdropClose("x")) return false; // a typed form asks first
    Object.assign(s, { open: null, appReturnBr: false, editing: null, moving: null, sharing: null, editLog: null, confirmDel: null, appMenu: null, logSheet: false, sortSheet: false, todayArm: null, fromSearch: false });
    if (s.modal === "money" || name === "money") s.modal = null;
    s.appTab = name;
    if (name === "money") Object.assign(s, { modal: "money" }, this._moneyOpenState());
    this._tabSwitch = true;
    this._render();
    try { window.scrollTo(0, 0); } catch (e) { /* no window */ }
    return true;
  }
  // Tanks: Sort Tanks (⋮), its sheet, and Custom Order (arrows, or drag by the handle); the choice is kept on this phone
  _appSortBind() { window.ARC.APP.sortBind(this); }
  // chip rows and tabs that scroll sideways: where each was scrolled to, put back after a redraw
  _appScrollKeep() { return window.ARC.APP.scrollKeep(this); }
  _appScrollPut(list) { window.ARC.APP.scrollPut(this, list); }
  // the Log sheet's picked tank is always in sight in its chip row (centered when it was out of view)
  _appChipInView() { window.ARC.APP.chipInView(this); }
  // the main button shrinks to its icon while the page scrolls down, and says its word again scrolling up or at rest
  _appFabScroll() {
    const r = this.shadowRoot, ov = r.getElementById("ov");
    // (the page's own button shrinking is no change by hand: the page can still be kept, _appPut, which puts it back to full size as a fresh draw would)
    const set = (mini) => { this._appNoisy(); r.querySelectorAll(".xfab").forEach((b) => b.classList.toggle("mini", mini)); this._appQuiet(); };
    const watch = (el, top) => {
      let last = top(), rest = 0;
      return () => {
        const y = top(); if (Math.abs(y - last) < 4) return;
        set(y > last && y > 24); last = y;
        clearTimeout(rest); rest = setTimeout(() => set(false), 900);
      };
    };
    if (ov) { const box = ov; box.addEventListener("scroll", watch(box, () => box.scrollTop), { passive: true }); }
    if (!this._fabWin) { this._fabWin = watch(window, () => window.scrollY || 0); window.addEventListener("scroll", () => { if (this.isConnected && !this.shadowRoot.getElementById("ov")) this._fabWin(); }, { passive: true }); }
  }
  _appFLog() { return F_LOG; } _appIsKit(t) { return isKitT(t); } _appTitle(x) { return titleName(x); }
  _appTell() {
    const s = this._state, R = this.shadowRoot, ov = R && R.getElementById("ov");
    const cover = !!((ov && !ov.classList.contains("apptab")) || s.logSheet || s.sortSheet);
    let due = 0; try { due = this.widgetRows(undefined, { kit: true }).length; } catch (e) { /* model not ready */ }
    const tpage = !!(ov && ov.querySelector(":scope > .tpage")); // (a wide screen shows a tank page beside the list: app.js)
    const key = `${s.appTab || "tanks"}|${cover}|${tpage}|${due}`;
    if (key === this._appTold) return;
    this._appTold = key;
    this.dispatchEvent(new CustomEvent("siphon-apptab", { bubbles: true, composed: true, detail: { tab: s.appTab || "tanks", cover, tpage, due } }));
  }
  // Android Back inside the app layout. step 1 (before anything else): the overflow menu, then the Log sheet. step 2
  // (after the inline editors): a tank page on another tab goes to Overview first.
  _appBack(step) {
    if (!this._app()) return false;
    const s = this._state;
    if (step === 1) {
      if (this._phSrcClose()) return true;
      if (!s.appMenu && this._appLogStep()) return this._appLogBack(); // (a form the Log sheet opened: back to the Log sheet) // 📷 Add A Photo's Take Photo / Choose From Photos sheet sits over everything
      if (s.appMenu) { const m = s.appMenu; s.appMenu = null; this._render(); this._appFocus = m === "tank" ? "#tpmenu" : m === "money" ? "#moneyadd" : "#appmenu"; this._appDoFocus(); return true; }
      if (s.logSheet && s.logMk) { s.logMk = null; this._render(); this._appFocus = "#logsheett"; this._appDoFocus(); return true; } // (Back from the several-tanks form: back to the tanks)
      if (s.logSheet) { Object.assign(s, { logSheet: false, logMulti: false, logMk: null, logQ: "" }); this._render(); this._appFocus = s.open ? "#tpfab" : "#appfab, #todayfirst"; this._appDoFocus(); return true; }
      if (s.sortSheet) { s.sortSheet = false; this._render(); this._appFocus = "#appmenu"; this._appDoFocus(); return true; }
      return false;
    }
    if (s.open && !s.modal && !s.editing && !s.moving && !s.sharing && !s.editLog && s.ttab && s.ttab !== "overview") { s.ttab = "overview"; this._render(); this._appFocus = "#tt-overview"; this._appDoFocus(); return true; }
    return false;
  }
  // last: a tab other than Tanks goes back to Tanks (then Back leaves the app)
  _appBackTab() {
    if (!this._app()) return false;
    const s = this._state;
    if ((s.appTab || "tanks") !== "tanks" && !s.open && (!s.modal || (s.modal === "money" && s.appTab === "money"))) { this.appTab("tanks"); this._appDoFocus(); return true; }
    // the Tanks tab's Supplies chip shows a different list: Back goes to the tanks first (Duet E13 #12)
    if ((s.appTab || "tanks") === "tanks" && !s.open && !s.modal && s.appGroup === "supplies") { s.appGroup = "all"; this._render(); const b = this.shadowRoot && this.shadowRoot.querySelector('[data-appgroup="all"]'); if (b) b.focus(); return true; }
    return false;
  }
  // A tank page tab: every tab's panel is already drawn, so a tap only shows the other one (what a redraw would draw:
  // test1080). Not when the redraw would do more than that (a form or popup open, a menu, the tour, the page changed under
  // it, or the + Log button would have to come back on leaving the Log tab): false, then the caller redraws.
  _appTabQuick(k) {
    const s = this._state, r = this.shadowRoot, TABS = ["overview", "water", "livestock", "photos", "log"].filter((x) => x !== "photos" || (r && r.getElementById("tp-photos")));
    if (!this._app() || !r || !TABS.includes(k) || !s.open || s.modal || s.editing || s.moving || s.sharing || s.editLog || s.confirmDel || s.logSheet || s.sortSheet || s.appMenu || s.coach != null || s.recentFocus || s.busy) return false;
    if (s.open !== this._appOpenSeen || s.ev !== this._appEvSeen || this._pv) return false;
    const cur = TABS.includes(s.ttab) ? s.ttab : "overview";
    if (k === cur) return false;
    const ov = r.getElementById("ov"); if (!ov || !ov.querySelector(".tpage")) return false;
    const panels = TABS.map((x) => r.getElementById(`tp-${x}`)), btns = TABS.map((x) => r.getElementById(`tt-${x}`));
    if (panels.some((x) => !x || !ov.contains(x)) || btns.some((x) => !x)) return false;
    const fab = r.getElementById("tpfab"), t = this._model().tanks.find((x) => x.uid === s.open);
    if (!t || (cur === "log" && !(t.archived || this._isPaused(t)))) return false; // (the + Log button comes back: a redraw)
    s.ttab = k;
    TABS.forEach((x, i) => { const on = x === k; if (on) panels[i].removeAttribute("hidden"); else panels[i].setAttribute("hidden", ""); btns[i].setAttribute("aria-selected", String(on)); btns[i].setAttribute("tabindex", on ? "0" : "-1"); });
    if (k === "log" && fab) { fab.remove(); ov.querySelector(".tpage").removeAttribute("aria-owns"); } // (none on the Log tab, so the page owns nothing)
    this._appTabQuicks = (this._appTabQuicks || 0) + 1; // (tests)
    return true;
  }
  _appDoFocus() {
    const sel = this._appFocus; this._appFocus = null; if (!sel) return;
    const el = this.shadowRoot && this.shadowRoot.querySelector(sel);
    if (el) try { el.focus({ preventScroll: true }); } catch (e) { /* no focus */ }
  }
  // the Log sheet's "what you did": the tank's own form for it (Purchase and Sale: their forms with the tank picked)
  _appLogKind(k) {
    const s = this._state;
    if (s.logMulti) {
      if (!window.ARC.APP.MULTI_KINDS.includes(k) || !(s.logSel || []).length) return;
      if (k === "feed" || k === "trim") { this._appLogMulti(k, {}); return; }
      s.logMk = k; s.logMv = s.logMv || {}; this._render(); this._appFocus = "#lm_pct, #lm_gal, #lm_in, #lm_what, #lm_note"; this._appDoFocus(); return;
    }
    const t = this._model().tanks.find((x) => x.uid === s.logTank && !x.archived && !x.broken);
    if (!t) { this._toast("⚠️ Pick A Tank First"); return; }
    if ((s.open || (s.modal && s.modal !== "money") || s.editLog) && !this._backdropClose("x")) return; // a typed form asks first (tap again to discard)
    s.logSheet = false;
    s.appReturn = (k === "expense" || k === "sale") && s.open ? s.open : null;
    s.logFrom = k === "photo" ? null : { tank: t.uid, modal: k === "expense" ? "buy" : k === "sale" ? "sale" : null, open: s.open || null, ttab: s.ttab || "overview", n: this._items(F_LOG).length }; // (‹ Back to the Log sheet: _appLogStep)
    if (k === "expense") { Object.assign(s, { modal: "buy", bcat: null, bfor: String(t.id || ""), bwhatSel: null, bsup: false, bsupName: "", bsupTouched: false, open: null, editing: null, editLog: null, confirmDel: null }); this._render(); this._appFocus = "#mtitle"; this._appDoFocus(); return; }
    if (k === "sale") { Object.assign(s, { modal: "sale", saleType: "Sold", saleFor: String(t.id || ""), saleCat: null, saleWhat: null, open: null, editing: null, editLog: null, confirmDel: null }); this._render(); this._appFocus = "#mtitle"; this._appDoFocus(); return; }
    Object.assign(s, { modal: s.modal === "money" ? null : s.modal, open: t.uid, editing: null, sharing: null, moving: null, editLog: null, confirmDel: null, ttabKeep: true });
    if (s.modal) s.modal = null;
    if (k === "photo") { s.ttab = "overview"; this._render(); if (this._P() && this._P().available()) this._phPick(this._P().tankKey(t.id)); return; }
    s.ttab = "log"; s.ev = k; s.whatSel = null; s.trimSel = []; this._skipIds = F_NEW_EV; this._appEvSeen = k;
    this._render();
    this._appFocus = "#ev"; this._appDoFocus();
  }
  // ‹ Back on a second step (Stephen, Dec 30 2026: Log, then a kind by mistake, had no way back to the Log choices): the form
  // a Log sheet's kind opened (the tank's Log tab, or Purchase / Sale) has a ‹ Back at its top left, and the phone's Back
  // does the same, back to the Log sheet for that tank (nothing saved; typing asks first, as ✕ does)
  _appLogStep() {
    const s = this._state, f = s.logFrom;
    if (!this._app() || !f || s.logSheet || s.logMulti) return false;
    if (this._items(F_LOG).length !== f.n) return false; // (something was logged since: the step is done)
    if (f.modal) return s.modal === f.modal;
    return !s.modal && s.open === f.tank && s.ttab === "log" && !s.editing && !s.editLog && !s.moving && !s.sharing;
  }
  // what the step's form shows (the boxes, picks and kind), to tell typing from a form left as it opened
  _appLogSig() {
    const r = this.shadowRoot, ov = r && r.getElementById("ov"); if (!ov) return "";
    return JSON.stringify([...ov.querySelectorAll("input, textarea, select")].filter((el) => el.id !== "sq" && el.type !== "date" && el.type !== "time").map((el) => (el.type === "checkbox" || el.type === "radio" ? el.checked : el.value)).concat([...ov.querySelectorAll('[aria-pressed="true"], [aria-checked="true"]')].map((el) => el.id || el.textContent)));
  }
  _appLogBack() {
    const s = this._state; if (!this._appLogStep()) return false;
    const f = s.logFrom, typed = f.sig != null && this._appLogSig() !== f.sig;
    if (typed) {
      if (!(this._logBackAt && performance.now() - this._logBackAt < 5000)) { this._logBackAt = performance.now(); this._toast("⚠️ Not saved yet. Tap Back again to discard"); return true; }
    }
    this._logBackAt = 0;
    s.logFrom = null;
    Object.assign(s, { modal: null, appReturn: null, open: f.open, ttab: f.ttab, logSheet: true, logMulti: false, logMk: null, logQ: "", logTank: f.tank, ttabKeep: true });
    s.whatSel = null; s.trimSel = []; this._skipIds = F_NEW_EV; // (the form under the sheet starts over: what was typed is gone)
    this._render(); this._appFocus = "#logsheett"; this._appDoFocus();
    this._toast(typed ? "Discarded Changes" : "Nothing Saved");
    return true;
  }
  // a status tile on the app's tank page: Water Change, Top Off, Feeding and Last Test open the Log tab on that form (as the
  // Log sheet and the quick buttons do) with its first box ready; a filter's Gear tile opens Filter Clean for it, other gear
  // goes to its own ✓ buttons on the Overview (each saves with Undo). Nothing is logged until Log is tapped.
  _appTileLog(t, k, gname) {
    const s = this._state, r = this.shadowRoot;
    if (!t || t.archived || this._isPaused(t) || !["wc", "topoff", "feed", "test", "gear", "more"].includes(k)) return;
    if (k === "more") { Object.assign(s, { ttab: "log", editLog: null, confirmDel: null }); this._render(); const e = r.getElementById("ev"); if (e) { try { e.scrollIntoView({ block: "start" }); } catch (x) { /* no scroll */ } e.focus({ preventScroll: true }); } return; } // (the 6th quick tile: the Log tab, every option)
    const g = k === "gear" ? (t.gear || []).find((x) => x.name === gname) : null;
    if (k === "gear" && !(g && FILTER_GEAR.includes(g.kind))) {
      const b = [...r.querySelectorAll("[data-gear]")].find((x) => x.dataset.gear === gname);
      if (b) { try { (b.closest(".kv") || b).scrollIntoView({ block: "center" }); } catch (e) { /* no scroll */ } b.focus({ preventScroll: true }); }
      return;
    }
    const ev = k === "gear" ? "filter" : k;
    Object.assign(s, { ev, ttab: "log", whatSel: null, trimSel: [], editLog: null, confirmDel: null }); this._skipIds = F_NEW_EV; this._appEvSeen = ev;
    this._render();
    const f = r.querySelector({ wc: "#f_pct", topoff: "#f_gal", feed: "#f_what", test: "[id^=f_p_]", filter: "#f_what" }[ev]);
    if (f && ev === "filter" && g) { f.defaultValue = g.name; f.value = g.name; } // (its name, as its own ✓ button logs it)
    try { (r.getElementById("ev") || f).scrollIntoView({ block: "start" }); } catch (e) { /* no scroll */ }
    if (f) try { f.focus({ preventScroll: true }); } catch (e) { /* no focus */ }
  }
  // Breeding (app/www/breeding.js): a row's button opens Log Something on that kind and animal (the Log tab's own form:
  // date, note, Undo), and Move Fry opens Move Livestock on that animal, marked as fry
  _appLogFor(k, what) {
    const s = this._state, t = this._model().tanks.find((x) => x.uid === s.open);
    if (!t || t.archived || this._isPaused(t) || !F_LABEL[k]) return;
    Object.assign(s, { ttab: "log", ttabKeep: true, ev: k, whatSel: t.livestock.some((x) => x.name === what) ? what : null, trimSel: [], editLog: null, confirmDel: null });
    this._skipIds = F_NEW_EV; this._appEvSeen = k;
    this._render();
    this._appFocus = "#f_count"; this._appDoFocus();
  }
  _appMoveFry(what) {
    const s = this._state, t = this._model().tanks.find((x) => x.uid === s.open);
    if (!t || t.archived || this._isPaused(t)) return;
    if (!t.livestock.some((x) => x.name === what && !zeroRow(x))) { this._refuse(`No ${what} To Move`); return; }
    if (!this._model().tanks.some((x) => !x.archived && x.uid !== t.uid && isKitT(x) === isKitT(t))) { this._refuse("No Other Tank To Move To"); return; }
    Object.assign(s, { moving: t.uid, mvQ: null, mvFry: { tank: t.uid, row: what } });
    this._render();
    this._appFocus = "#mv_count"; this._appDoFocus();
  }
  // Today's check circle (free, as Corkbark's and Leaflitter's Today: Stephen, 31 Dec 2026): the widget's rule, tap twice. The first tap arms it for 5 seconds ("Tap Again To Log"),
  // the second logs it through the tank's own button path, with Undo.
  async _appCheck(key) {
    const s = this._state, row = this.widgetRows(undefined, { kit: true }).find((r) => r.key === key);
    if (s.busy === "today") return; // saving: a tap now neither arms nor logs again
    if (!row || !row.log) { s.todayArm = null; this._render(); return; }
    const a = s.todayArm, now = performance.now();
    if (a && a.key === key && now - a.at < 5000) {
      if (now - a.at < 350) return; // the rest of a double tap is not the confirm
      await this._logVia("fish_log", { ...row.log, tank: row.tank }, "today", F_LOG);
      s.todayArm = null; this._render();
      return;
    }
    s.todayArm = { key, at: now };
    this._render();
    this._toast(`Tap Again To Log: ${row.title} · ${row.sub}`);
    clearTimeout(this._todayArmT); this._todayArmT = setTimeout(() => { if (this._state.todayArm && this._state.todayArm.key === key) { this._state.todayArm = null; this._render(); } }, 5000);
  }
  // Log for several tanks: one entry per tank, one toast whose Undo takes all of them back
  _appLogMulti(k, v) { return window.ARC.APP.logMulti(this, k, v); }
  // Today: a group's circle, tapped twice, logs the task for every tank in it (as one row; free)
  _appCheckGroup(gkey) { return window.ARC.APP.checkGroup(this, gkey); }
  _appOpenRow(key, upcoming) {
    const s = this._state, d = this._appToday();
    const row = d.due.find((r) => r.key === key) || d.upcoming.flatMap((g) => g.rows).find((r) => r.key === key);
    if (!row) { this._render(); return; }
    if (row.room) { this._rgOpen(row.room); return; } // Room Equipment: its own sheet
    const t = this._model().tanks.find((x) => x.id === row.tank && !x.archived); if (!t) return;
    Object.assign(s, { modal: null, open: t.uid, sharing: null, editing: null, moving: null, ttabKeep: true });
    if (!upcoming && row.open === "test") { s.ev = "test"; s.whatSel = null; this._skipIds = F_NEW_EV; s.ttab = "log"; this._appEvSeen = "test"; }
    else s.ttab = "overview";
    this._render(); this._appFocus = "#mtitle"; this._appDoFocus();
  }
  _appBind() {
    const r = this.shadowRoot, s = this._state;
    if (!this._appRootBound) {
      this._appRootBound = true;
      // (capture: before the buttons' own handlers) a menu item closes the menu; ✕ on Money as a tab goes to Today
      r.addEventListener("click", (e) => {
        const it = e.target.closest && e.target.closest('.amenu [role="menuitem"]');
        if (it && !(it.id === "archbtn" && s.confirmArch !== s.open)) { s.appMenu = null; setTimeout(() => { if (!this._state.appMenu && this.shadowRoot.querySelector(".amenu")) this._render(); }, 0); }
        else if (it) this._appFocus = "#archbtn";
        // a quick button that picks a Log Something kind shows the Log tab (also when that kind was already picked)
        if (s.open && e.target.closest && e.target.closest('[data-test], [data-treat], [data-doseform], [data-trimform], [data-onbfix="added"]')) { s.ttab = "log"; this._appEvSeen = null; }
        const c = e.target.closest && e.target.closest("#close");
        if (c && s.modal === "money" && s.appTab === "money") s.appTab = "tanks";
      }, true);
      // parts a popup redraws by itself without a render (the Calculators' answers) get their icons too
      try {
        new MutationObserver((ms) => {
          for (const m of ms) {
            const el = m.target;
            if (!el || el.nodeType !== 1 || !el.closest || !el.closest("#ov") || el.querySelector("input, select, textarea")) continue;
            window.ARC.APP.iconize(el);
          }
        }).observe(r, { childList: true, subtree: true });
      } catch (e) { /* no MutationObserver */ }
      // Escape: the menu, then the Log sheet, before the page under them
      r.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || !(s.appMenu || s.logSheet || s.sortSheet)) return;
        e.preventDefault(); e.stopPropagation(); this._appBack(1);
      }, true);
    }
    r.querySelectorAll("[data-appgroup]").forEach((el) => el.addEventListener("click", () => { s.appGroup = el.dataset.appgroup; this._render(); }));
    // ⋮ on Tanks (#appmenu) and on a tank page (#tpmenu); a menu item that a page button already has clicks that button
    const mb = () => (s.open ? "#tpmenu" : "#appmenu");
    const menuBtn = (id, kind) => r.getElementById(id)?.addEventListener("click", () => { s.appMenu = s.appMenu ? null : kind; this._render(); this._appFocus = s.appMenu ? '.amenu [role="menuitem"]' : `#${id}`; this._appDoFocus(); });
    menuBtn("appmenu", "tanks"); menuBtn("tpmenu", "tank"); menuBtn("moneyadd", "money");
    this._appFabScroll();
    r.getElementById("menuclose")?.addEventListener("click", () => { s.appMenu = null; this._render(); this._appFocus = mb(); this._appDoFocus(); });
    r.querySelectorAll("[data-proxy]").forEach((el) => el.addEventListener("click", () => { const b = r.getElementById(el.dataset.proxy); if (b) { b.closest("[inert]")?.removeAttribute("inert"); b.click(); } })); // (the page under an open menu is inert)
    r.querySelector(".amenu")?.addEventListener("keydown", (e) => {
      const items = [...r.querySelectorAll('.amenu [role="menuitem"]')], i = items.indexOf(r.activeElement);
      if (e.key === "Escape" || e.key === "Tab") { if (e.key === "Tab") e.preventDefault(); const m = s.appMenu; s.appMenu = null; this._render(); this._appFocus = m === "money" ? "#moneyadd" : mb(); this._appDoFocus(); } // (Tab leaves a menu by closing it, the menu pattern)
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]; if (n) n.focus(); }
    });
    // tank page tabs (arrow keys move between them, as a tab list does)
    const tabs = [...r.querySelectorAll("[data-ttab]")];
    const tbar = r.querySelector(".ttabs"); // (big text wraps the tabs onto two rows: what's scrolled to stays clear of all of them)
    if (tbar && typeof ResizeObserver === "function") { const put = () => { const pg = tbar.closest(".tpage") || tbar.parentElement; if (pg) pg.style.setProperty("--tth", tbar.offsetHeight + "px"); }; put(); new ResizeObserver(put).observe(tbar); }
    // (big text wraps a long tank name onto two lines: the tabs stick under the whole bar, not under the top 64px of it)
    const pbar = r.querySelector(".tpage > .tpbar");
    if (pbar && typeof ResizeObserver === "function") { const put = () => { const pg = pbar.closest(".tpage"); if (pg && pbar.offsetHeight) pg.style.setProperty("--k-tbh", pbar.offsetHeight + "px"); }; put(); new ResizeObserver(put).observe(pbar); }
    const toTab = (k) => { if (!this._appTabQuick(k)) { s.ttab = k; this._render(); } this._appFocus = `#tt-${s.ttab}`; this._appDoFocus(); };
    tabs.forEach((el) => {
      el.addEventListener("click", () => toTab(el.dataset.ttab));
      el.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault(); const i = tabs.indexOf(el), n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
        toTab(n.dataset.ttab);
      });
    });
    const openSheet = () => { s.logSheet = true; if (s.open) s.logTank = s.open; this._render(); this._appFocus = "#logsheett"; this._appDoFocus(); };
    r.getElementById("tpfab")?.addEventListener("click", openSheet);
    r.getElementById("appfab")?.addEventListener("click", openSheet);
    if (!r.getElementById("appfab")) r.getElementById("todayfirst")?.addEventListener("click", openSheet); // (Today's Log Something, with no + Log there)
    const closeSheet = () => { Object.assign(s, { logSheet: false, logMulti: false, logMk: null, logQ: "" }); this._render(); this._appFocus = s.open ? "#tpfab" : "#appfab, #todayfirst"; this._appDoFocus(); };
    r.getElementById("sheetclose")?.addEventListener("click", closeSheet);
    const sov = r.getElementById("sheetov"); if (sov) sov.addEventListener("click", (e) => { if (e.target === sov) closeSheet(); });
    r.querySelectorAll("[data-logtank]").forEach((el) => el.addEventListener("click", () => { const pt = (this._model().tanks || []).find((x) => x.uid === el.dataset.logtank); if (pt && this._isPaused(pt)) { s.logSheet = false; this._pausedInfo(pt); return; } s.logTank = el.dataset.logtank; this._render(); this._appFocus = `[data-logtank="${String(s.logTank).replace(/["\\]/g, "\\$&")}"]`; this._appDoFocus(); }));
    const chips = [...r.querySelectorAll("[data-logtank]")];
    chips.forEach((el) => el.addEventListener("keydown", (e) => {
      if (!/^Arrow(Right|Left|Down|Up)$/.test(e.key)) return;
      e.preventDefault(); const i = chips.indexOf(el), n = chips[(i + (/Right|Down/.test(e.key) ? 1 : chips.length - 1)) % chips.length];
      s.logTank = n.dataset.logtank; this._render(); this._appFocus = `[data-logtank="${String(s.logTank).replace(/["\\]/g, "\\$&")}"]`; this._appDoFocus();
    }));
    r.querySelectorAll("[data-logkind]").forEach((el) => el.addEventListener("click", () => this._appLogKind(el.dataset.logkind)));
    if (s.logFrom && !s.logSheet && !this._appLogStep()) s.logFrom = null; // (left the form another way)
    if (this._appLogStep() && !r.getElementById("logback")) {
      const ev = r.getElementById("ev"), head = s.modal ? r.querySelector("#ov .mhead") : null;
      if (head || ev) {
        const b = document.createElement("button"); b.type = "button"; b.id = "logback"; b.className = "k-sback logback"; b.textContent = "‹ Back"; b.setAttribute("aria-label", "Back To Log");
        if (head) head.insertBefore(b, head.firstChild); else ev.parentNode.insertBefore(b, ev);
        b.addEventListener("click", () => this._appLogBack());
        if (s.logFrom.sig == null || s.logFrom.ev !== s.ev) { s.logFrom.sig = this._appLogSig(); s.logFrom.ev = s.ev; }
      }
    }
    r.getElementById("logbtn")?.addEventListener("click", () => { s.logFrom = null; }, true); // (a log saved: no ‹ Back)
    window.ARC.APP.multiBind(this, r, s); // (several tanks at once; Today's groups)
    r.querySelectorAll("[data-todaycheck]").forEach((el) => el.addEventListener("click", () => this._appCheck(el.dataset.todaycheck)));
    r.querySelectorAll("[data-todayopen]").forEach((el) => el.addEventListener("click", () => this._appOpenRow(el.dataset.todayopen, !!el.dataset.upcoming)));
    r.querySelectorAll("[data-todaydone]").forEach((el) => el.addEventListener("click", () => { if (el.dataset.todaydone.startsWith("rg:")) { this._rgOpen(el.dataset.todaydone.slice(3)); return; } Object.assign(s, { modal: null, open: el.dataset.todaydone, ttab: "log", ttabKeep: true }); this._render(); }));
    // Edit Tank's sections: which are open is kept while the form is
    r.querySelectorAll("details.esect").forEach((d) => d.addEventListener("toggle", () => { (s.edOpen = s.edOpen || {})[d.dataset.esec] = d.open; }));
    // what a full-screen page or the Log sheet covers can't be reached by TalkBack or Tab
    const ov = r.getElementById("ov"), hc = r.querySelector("ha-card.app");
    if (hc) { if (ov || s.logSheet || s.sortSheet) hc.setAttribute("inert", ""); else hc.removeAttribute("inert"); }
    this._appSortBind();
    if (s.logSheet) this._appChipInView();
    // a sheet keeps Tab inside it (the last control wraps to the first)
    const sheetEl = r.querySelector("#sheetov .modal, #sortov .modal");
    if (sheetEl) sheetEl.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const f = [...sheetEl.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((x) => x.getClientRects().length);
      if (!f.length) return;
      const a = r.activeElement, i = f.indexOf(a);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    });
    // Escape still closes a menu or sheet when focus fell out of the card (onto the page itself)
    if (!this._escDoc) { this._escDoc = true; document.addEventListener("keydown", (e) => { const st = this._state; if (e.key !== "Escape" || e.defaultPrevented || !this.isConnected || !this._app() || document.activeElement === this || !(st.appMenu || st.logSheet || st.sortSheet)) return; e.preventDefault(); this._appBack(1); }); }
    if (ov) { if (s.logSheet) ov.setAttribute("inert", ""); else ov.removeAttribute("inert"); }
    const tpf = r.getElementById("tpfab"); if (tpf) { if (s.logSheet || s.sortSheet || s.appMenu) tpf.setAttribute("inert", ""); else tpf.removeAttribute("inert"); }
    // the tank page's ⋮ menu is part of the page (aria-owns): while it is open the rest of the page can't be reached
    const tpg = ov && ov.querySelector(":scope > .tpage"); if (tpg) [...tpg.children].forEach((c) => { if (s.appMenu === "tank") c.setAttribute("inert", ""); else c.removeAttribute("inert"); });
    window.ARC.APP.headLevels(r);
    this._appBigText();
    this._appTell();
    this._appDoFocus();
  }
  // Big text (the phone's font size at 150% or more; the WebView scales every font size): the floating + Log is just its
  // icon, and the tank page has none (its quick tiles and Log tab do the same), so it doesn't sit over values (s-shrimp at
  // 200%; test5932). Read from this element's own size: the page's 16px, times the phone's text size.
  _appBigText() {
    if (window.ARC.APP && window.ARC.APP.bigText && window.ARC.APP.bigText(this)) return; // (the shared kit's, through applayout.js: data-k-bigtext, as Corkbark and Leaflitter)
    let big = false; try { big = parseFloat(getComputedStyle(this).fontSize) >= 24; } catch (e) { big = false; }
    if (this.hasAttribute("data-k-bigtext") !== big) this.toggleAttribute("data-k-bigtext", big);
  }
  // @lazy end
  // The model only depends on the three lists and today's date, so it is rebuilt only when one of those changes
  // (a list that changes is always replaced by a new array, never edited in place).
  _model() {
    // (an empty list is the same key whichever [] it is: a list not loaded yet is a new [] on every call, and would
    // otherwise build the model again on every call)
    const key = (e) => { const x = this._items(e); return Array.isArray(x) && !x.length ? "empty" : x; };
    const a = key(F_LOG), b = key(F_TANKS), c = key(F_SUP), today = todayStr(), tu = TU, k = this._modelKey; // TU (shown temperature unit) also changes the tests' in-range checks
    const md = JSON.stringify(this._maintSet()); // (Maintenance Days moves due dates)
    const sp = !!(window.SpeciesData && Array.isArray(window.SpeciesData.list) && window.SpeciesData.list.length); // (the guide's ranges, once it's loaded: _guideRanges)
    if (k && k.a === a && k.b === b && k.c === c && k.today === today && k.tu === tu && k.md === md && k.sp === sp) return this._modelVal;
    this._modelVal = this._buildModel(); this._modelKey = { a, b, c, today, tu, md, sp }; this._modelBuilds = (this._modelBuilds || 0) + 1;
    return this._modelVal;
  }
  // Maintenance Days (MAINT above): the app's setting when it has days on, else null (the dashboard: always null)
  _maintSet() { try { const m = window.ARC && window.ARC.maintDays; return MAINT.on(m) ? MAINT.clean(m) : null; } catch (e) { return null; } }
  // Maintenance Days: the model as the app will build it on a later day d if nothing is logged before (maintSnap's today is
  // d), so the phone reminders, the widget's days and Today's coming days agree with what the app shows on d (R5 blocker 5;
  // Corkbark builds each later day the same way). Off, today or no date: the model itself. Kept per model and day. When
  // the model is swapped for one with fewer tanks (away.js leaves a trip's tanks out), the day's model keeps only those.
  _modelOn(d) {
    const m = this._model(); if (!this._maintSet() || !realDate(d) || d <= todayStr()) return m;
    const k = this._modelKey; let c = this._dayModels;
    if (!c || c.k !== k) c = this._dayModels = { k, by: new Map() };
    let dm = c.by.get(d); if (!dm) { dm = this._buildModel(d); c.by.set(d, dm); }
    if (m === this._modelVal) return dm;
    const keep = new Set(m.tanks.map((t) => t.uid)); return { ...dm, tanks: dm.tanks.filter((t) => keep.has(t.uid)) };
  }
  _buildModel(maintDay) {
    const MS = this._maintSet();
    // (each entry's parsed record is kept by its description text: a save changes one entry of thousands, so the others
    // aren't parsed again; only this build's entries are kept. The records are read-only: test1932 freezes them.)
    const pc = this._logParsed || new Map(), pc2 = new Map();
    const rec = (desc) => { let d = pc.get(desc); if (d === undefined) d = cleanLog(parse(desc)); if (typeof desc === "string") pc2.set(desc, d); return d; };
    const logs = this._items(F_LOG).filter((l) => l && typeof l === "object").map((l) => ({ ...l, _d: rec(l.description) })).sort((a, b) => (a._d.sortKey || 0) - (b._d.sortKey || 0));
    this._logParsed = pc2;
    const today = todayStr();
    const byTank = new Map(); for (const l of logs) { const g = byTank.get(l._d.tankId); if (g) g.push(l); else byTank.set(l._d.tankId, [l]); }
    const build = (it) => {
      const raw = parse(it.description), t = cleanTank(raw, it.summary); t.uid = it.uid;
      // a tank saved without an id: a stand-in one, so every button and form works; the first save or entry gives it a
      // real id (_script, test3157)
      // (a record that can't be read at all, {}, stays without one: it is shown as unreadable)
      if ((t.id == null || String(t.id).trim() === "") && raw && typeof raw === "object" && Object.keys(raw).length) t.id = NOID + it.uid;
      { const sf = stdOf(raw, t, it.summary); if (sf) Object.defineProperty(t, "_std", { value: sf, enumerable: false }); } // (an assumed footprint: never written back)
      const mine = byTank.get(t.id) || [];
      // a top off with inches but no gallons (another source): its gallons from the tank's length and width (test3112)
      if (topArea(t)) for (const l of mine) if (l._d.type === "topoff" && +l._d.in > 0 && !(+l._d.gal > 0)) l._d = { ...l._d, gal: inGal(t, l._d.in) };
      // schedules and "last time" lines only use entries with a real date
      const dated = mine.filter((l) => l._d.date);
      const last = (ty) => { for (let i = dated.length - 1; i >= 0; i--) if (dated[i]._d.type === ty) return dated[i]; return null; };
      const lastWc = last("wc");
      // the newest plain Filter Clean (🧽 Filter: no piece named; voice "filter" when no piece has that name): an entry naming a
      // piece (or a piece since removed) is that piece's, and counts through its date (see filterLast)
      const eqk = new Set((Array.isArray(t.equipmentList) ? t.equipmentList : []).filter((g) => g && g.name).map((g) => nameKey(g.name)));
      const lastFilter = (() => { for (let i = dated.length - 1; i >= 0; i--) { const d = dated[i]._d; if (d.type === "filter" && (!nameKey(d.what) || (!eqk.has(nameKey(d.what)) && /^(the )?filters?$/.test(nameKey(d.what))))) return dated[i]; } return null; })();
      // where every schedule counts from when nothing has been logged yet: the later of Started and the day the tank was
      // added to Siphon (a tank moved in with its real Started date of last year isn't 600 days overdue on day one: Duet
      // E14 #1, as Corkbark and Leaflitter count), else (older tanks with neither) its first log entry, else today
      const st0 = realDate(t.started) && t.started <= today ? t.started : "", ad0 = realDate(t.added) && t.added <= today ? t.added : "";
      const from0 = st0 && ad0 ? (ad0 > st0 ? ad0 : st0) : st0 ? st0 : ad0 ? ad0 : t._from && t._from <= today ? t._from : (dated[0] && realDate(dated[0]._d.date) && dated[0]._d.date <= today ? dated[0]._d.date : today);
      const noWc = String(t.wcDays) === "0", wcDays = noWc ? 0 : (+t.wcDays || 30);
      // Seasonal Schedules: a schedule that runs only in some months, or every N days in some (SEASON; tests 2066-2069)
      // Maintenance Days: the real due date first, then moved onto a maintenance day (MAINT; `moved` says which were)
      const moved = new Set(), exact = t.maintExact === true;
      const seas = (k) => SEASON.of(t, k), sNext = (k, every, lastD, start) => {
        const due = SEASON.next(seas(k), every, lastD, start || from0, today); if (!MS || !due) return due;
        const sn = maintSnap(due, MS, { today: maintDay || today, lastDone: lastD || "", every: SEASON.every(seas(k), every, lastD || start || from0), exact });
        if (sn === due || !SEASON.runs(seas(k), sn)) return due; // (never moved into months it's off)
        moved.add(k); return sn;
      };
      const wcOff = !noWc && !t.planned && !SEASON.runs(seas("wc"), today);
      let status = "none", statusText = "No Water Change Logged", nextWc = null;
      if (t.planned) { status = "planned"; statusText = "Planned"; }
      else if (noWc) { status = "ok"; statusText = "Water Change As Needed"; }
      else if ((lastWc && addDays(lastWc._d.date, wcDays)) || (!lastWc && addDays(from0, wcDays))) {
        // no water change logged yet: count from the tank's start (see from0); one more than a whole interval late says
        // "Water Change Never Logged" (red, as Overdue: it needs its first one; s-parent read "Due (None Logged Yet)" as the
        // least urgent tank on the list; test5933)
        nextWc = sNext("wc", wcDays, lastWc ? lastWc._d.date : "");
        const left = daysBetween(today, nextWc);
        status = left < 0 ? "late" : left === 0 ? "due" : "ok";
        statusText = wcOff ? `Water Change ${SEASON.offTxt(seas("wc"), today)}` : left < 0 ? (!lastWc && -left > wcDays ? "Water Change Never Logged" : `Water Change Overdue ${-left}d`) : left === 0 ? "Water Change Due Today" : `Water Change In ${left}d`;
      }
      const molts = Object.create(null);
      dated.filter((l) => l._d.type === "molt").forEach((l) => { const w = l._d.what || "Molt"; (molts[w] = molts[w] || []).push(l._d.date); });
      const moltInfo = Object.entries(molts).map(([who, dates]) => {
        const lastD = dates[dates.length - 1], since = daysBetween(lastD, today);
        const gaps = dates.slice(1).map((d, i) => daysBetween(dates[i], d));
        const avg = gaps.length ? Math.round(gaps.reduce((s, x) => s + x, 0) / gaps.length) : null;
        return { who, last: lastD, since, avg, soft: since < 5, safeOn: addDays(lastD, 5), nextAbout: avg ? addDays(lastD, avg) : null };
      });
      let est = null, estFrom = "", berriedLast = null, base = null;
      // Shrimp estimate: each kind starts from its own last Count, then added / born / sold / lost of that kind.
      // A Count with no name is the whole tank. Kinds that are not shrimp (snails, fish) are left out of the total.
      const kindOf = (what) => { const k = nameKey(what); if (!k) return ""; const row = t.livestock.find((x) => nameKey(x.name) === k); return row ? nameKey(row.name) : k; };
      const kinds = Object.create(null);
      // in the order they were logged (ts), like the tank count: a Count logged later replaces the number whatever its date
      const byTs = (l) => Number(l._d.ts) || Number(l._d.sortKey) || 0;
      mine.filter((l) => ["count", "added", "birth", "sale", "loss"].includes(l._d.type)).sort((a, b) => byTs(a) - byTs(b)).forEach((l) => {
        const k = kindOf(l._d.what), n = +l._d.count || 0;
        if (l._d.type === "count") {
          if (l._d.count == null) return;
          if (!k) Object.keys(kinds).forEach((x) => delete kinds[x]); else if (!NOT_SHRIMP.test(k)) delete kinds[""];
          kinds[k] = { n, base: l };
        } else {
          // a kind with no Count of its own (and no whole-tank Count to be part of) counts from its own Added entries
          if (!kinds[k] && !NOT_SHRIMP.test(k) && !kinds[""]) kinds[k] = { n: 0, base: null };
          const x = kinds[k] || (NOT_SHRIMP.test(k) ? null : kinds[""]); if (!x) return;
          x.n += l._d.type === "added" || l._d.type === "birth" ? n : -n;
        }
      });
      const mineKinds = Object.entries(kinds).filter(([k]) => !k || !NOT_SHRIMP.test(k)).map(([, x]) => x);
      if (mineKinds.some((x) => x.base)) {
        est = mineKinds.reduce((a, x) => a + Math.max(x.n, 0), 0);
        base = mineKinds.map((x) => x.base).filter(Boolean).sort((a, b) => byTs(b) - byTs(a))[0];
        estFrom = `recount ${pretty(base._d.date)}`;
      }
      const br = dated.filter((l) => ["berried", "birth", "fry"].includes(l._d.type)); if (br.length) berriedLast = br[br.length - 1]._d.date; // (fry: Fry Seen, from the app's Breeding view)
      let health = null;
      if (t.group === "Shrimp" && !t.planned) {
        const age = realDate(t.started) ? daysBetween(t.started, today) : null;
        if (base && est != null && est < 5) health = { k: "gone", text: "Basically Gone (<5 at Last Count)" };
        else if (berriedLast && daysBetween(berriedLast, today) <= 60) health = { k: "good", text: `Breeding (Berried/Young ${agoT(berriedLast)})` };
        else if (berriedLast && (age == null || age > 60)) health = { k: "stalled", text: `Stalled? Last Berried ${agoT(berriedLast)}` };
        else health = { k: "unknown", text: "Log Berried when you see berried females, and a Count during the rack move, to get thriving / stalled / gone flags." };
      }
      const gear = (Array.isArray(t.equipmentList) ? t.equipmentList : []).map((g) => {
        const every = g.every != null && g.every !== "" && !isNaN(+g.every) && +g.every > 0 ? Math.min(+g.every, MAX_DAYS) : null;
        // one date for everything (the Equipment line, Due, Last Filter Clean): the piece's own Last date (✓ and the log rules
        // move it, Edit Tank corrects or clears it, Home Assistant sets it) and its entries; an entry logged before the piece's
        // date was last changed (its stamp, fat["equipmentList:<name>"]) is already in that date, so one dated after a
        // corrected date, or any once the date was cleared, no longer counts. With no stamp (older data) every entry counts.
        const L = realDate(g.last) ? g.last : null, stampAt = gearStamp(t.fat, g.name);
        // each button's latest date: from its entries (an entry with no word is the first button's), and the piece's own
        // Last date for the first button when no button's entry has it (set in Edit Tank or by Home Assistant)
        // (the piece's date from before its first entry, which that entry recorded in fx.gear, counts as the first button's too)
        const acts = gearActs(g), lastBy = {}, refills = [];
        let first = null;
        for (const l of dated) if (l._d.type === "filter" && nameKey(l._d.what) === nameKey(g.name)) {
          if (stampAt && !((Number(l._d.ts) || 0) > stampAt) && !(L && l._d.date <= L)) continue;
          const a = acts.includes(l._d.act) ? l._d.act : acts[0]; if (!lastBy[a] || l._d.date > lastBy[a]) lastBy[a] = l._d.date;
          if (a === "Refilled") refills.push(l._d.date);
          if (!first || l._d.date < first._d.date) first = l;
        }
        const before = first && first._d.fx && first._d.fx.gear && typeof first._d.fx.gear === "object" ? first._d.fx.gear[g.name] : "";
        for (const c of [L, before]) if (realDate(c) && (!L || c <= L) && c !== lastBy[acts[1]] && (!lastBy[acts[0]] || c > lastBy[acts[0]])) { lastBy[acts[0]] = c; break; }
        const eff = Object.values(lastBy).filter(Boolean).sort().pop() || null;
        // never done: due `every` days after the piece was added (`added`, stamped by Edit Tank), else (older pieces) the tank's start
        const gk = `gear:${nameKey(g.name)}`, gStart = realDate(g.added) && g.added <= today ? g.added : from0, next = every ? sNext(gk, every, eff, gStart) : null;
        // (Seasonal Schedules: the interval it counts with, the month it was last done in: "Every 10 Days" in a 10-day month)
        const everyNow = every ? SEASON.every(seas(gk), every, eff || gStart) : null;
        const left = next ? daysBetween(today, next) : null;
        const never = !eff;
        // a CO2 cylinder: its next refill from the gaps between its Refilled dates (SUPRUN.refill; 2 refills or more)
        if (lastBy.Refilled) refills.push(lastBy.Refilled);
        const co2f = g.kind === "co2" ? SUPRUN.refill(refills, today) : null;
        return { ...g, acts, lastBy, eff, next, left, everyNow, late: left != null && left < 0, due: left === 0, never, refills, co2f, ...(every && !SEASON.runs(seas(gk), today) ? { off: SEASON.offTxt(seas(gk), today) } : {}) };
      });
      const gearDue = gear.filter((g) => g.late || g.due);
      // Last Filter Clean: the newest of the filters' own dates (canister, sponge, HOB: the kinds a Filter Clean counts, not a
      // chiller, a light or a removed piece), the same dates the Equipment lines show, and the plain 🧽 Filter entries (no piece
      // named, or a spoken "filter" no piece is called), which have no piece to keep a date on
      const filterLast = (() => {
        const lf = lastFilter ? { date: lastFilter._d.date, what: "" } : null;
        const g = gear.filter((x) => FILTER_KINDS.includes(x.kind) && x.eff && x.eff <= today).sort((a, b) => String(b.eff).localeCompare(String(a.eff)))[0];
        const lg = g ? { date: g.eff, what: g.name } : null;
        return !lf ? lg : !lg ? lf : lg.date >= lf.date ? lg : lf;
      })();
      // water tests and regular doses with an "every" value: due like gear (never logged: `every` days after the tank's start)
      const dueOf = (every, lastD, key) => { const next = key ? sNext(key, every, lastD) : addDays(lastD || from0, every), left = next ? daysBetween(today, next) : null; return { next, left, everyNow: key ? SEASON.every(seas(key), every, lastD || from0) : every, late: left != null && left < 0, due: left === 0, never: !lastD, ...(key && !SEASON.runs(seas(key), today) ? { off: SEASON.offTxt(seas(key), today) } : {}) }; };
      const testEvery = +t.testDays > 0 ? Math.min(+t.testDays, MAX_DAYS) : 0;
      const testInfo = testEvery ? dueOf(testEvery, (last("test") || { _d: {} })._d.date, "test") : null;
      // top offs: their own last date and optional schedule (topDays); a top off is never a water change (test1401)
      const lastTop = last("topoff"), topEvery = +t.topDays > 0 ? Math.min(+t.topDays, MAX_DAYS) : 0;
      const topInfo = topEvery ? dueOf(topEvery, lastTop ? lastTop._d.date : "", "top") : null;
      const CJd = window.CareJobs;
      const doseAll = (Array.isArray(t.doses) ? t.doses : []).filter((x) => +x.every > 0 || (CJd && wdClean(x.weekdays).length)).map((x) => {
        const l = [...dated].reverse().find((e) => e._d.type === "dose" && nameKey(e._d.what) === nameKey(x.what)), lastD = l ? l._d.date : "";
        // On These Days: due on the days picked (never moved by Maintenance Days or a season's interval); overdue from the
        // latest picked day missed; `from` (the tank's start) for the reminders' later days (CareJobs.onDays)
        const wds = CJd ? wdClean(x.weekdays) : [];
        // never logged: a dose added since the tank started (`added`, stamped by Edit Tank) is due the day it was added (or
        // its first picked day from then), as a new job is; never "Overdue 36d" counted from the tank's start (E3 #7)
        const dStart = !lastD && realDate(x.added) && x.added <= today && (!from0 || x.added >= from0) ? x.added : "";
        if (wds.length) {
          const next = CJd.onDays(wds, lastD, dStart || from0, today), left = next ? daysBetween(today, next) : null, ev = CJd.daysEvery(wds);
          return { ...x, weekdays: wds, every: ev, lastD, from: from0, next, left, everyNow: ev, wdTxt: CJd.daysText(wds), late: left != null && left < 0, due: left === 0, never: !lastD, ...(!SEASON.runs(seas(`dose:${nameKey(x.what)}`), today) ? { off: SEASON.offTxt(seas(`dose:${nameKey(x.what)}`), today) } : {}) };
        }
        const every = Math.min(+x.every, MAX_DAYS);
        if (dStart) { const left = daysBetween(today, dStart); return { ...x, every, lastD, next: dStart, left, everyNow: every, late: left < 0, due: left === 0, never: true, ...(!SEASON.runs(seas(`dose:${nameKey(x.what)}`), today) ? { off: SEASON.offTxt(seas(`dose:${nameKey(x.what)}`), today) } : {}) }; }
        return { ...x, every, lastD, ...dueOf(every, lastD, `dose:${nameKey(x.what)}`) };
      });
      const doseDue = doseAll.filter((x) => x.late || x.due);
      // treatment courses: a Treatment entry runs from its date for its Days, until a note with treatEnd ends it early;
      // "Dosed Today" logs a Dose with extra {treat: id}
      const treatEnded = new Set(mine.filter((l) => l._d.treatEnd != null && l._d.treatEnd !== "").map((l) => String(l._d.treatEnd)));
      const treats = dated.filter((l) => l._d.type === "treat").map((l) => {
        const d = l._d, n = numOrNull(d.days), days = n != null && n >= 1 ? Math.min(MAX_DAYS, Math.round(n)) : 0;
        if (!days) return null;
        const id = String(d.id != null && d.id !== "" ? d.id : l.uid);
        // a dose counts on a course day when it carries the course id or is the same medicine (however it was logged)
        const endD = addDays(d.date, days), medKey = nameKey(d.what);
        const dosedOn = new Set(mine.filter((e) => e._d.type === "dose" && e._d.date && e._d.date >= d.date && e._d.date < endD && ((e._d.treat != null && String(e._d.treat) === id) || (medKey && nameKey(e._d.what) === medKey))).map((e) => e._d.date));
        if (d.dosed === true) dosedOn.add(d.date); // logged with "Dosed Today" ticked: that day's dose
        // the note that ended it (End Course): the course stops on that note's date
        const endNote = treatEnded.has(id) ? mine.find((e) => e._d.treatEnd != null && String(e._d.treatEnd) === id && realDate(e._d.date)) : null;
        return { id, what: d.what || "Treatment", start: d.date, days, end: addDays(d.date, days), ended: treatEnded.has(id), endedOn: endNote ? endNote._d.date : null, amount: d.amount, unit: d.unit, dosedOn, health: d.health };
      }).filter(Boolean);
      const treatRun = t.planned ? [] : treats.filter((x) => !x.ended && x.start <= today && x.end > today).map((x) => ({ ...x, day: daysBetween(x.start, today) + 1, dosedToday: x.dosedOn.has(today) }));
      // courses that ended in the last 7 days: "Finished X: N Of M Doses Given" (M = the days it ran)
      const treatDone = t.planned ? [] : treats.map((x) => {
        const stop = x.ended ? x.endedOn : x.end <= today ? x.end : null; // the first day it no longer ran
        if (!stop || daysBetween(stop, today) >= 7 || daysBetween(stop, today) < 0) return null;
        const ran = x.ended ? Math.min(x.days, Math.max(1, daysBetween(x.start, stop) + 1)) : x.days;
        const given = [...x.dosedOn].filter((dd) => dd < addDays(x.start, ran)).length;
        return { ...x, ran, given, early: x.ended && ran < x.days };
      }).filter(Boolean);
      // quarantine tank: each row is "in" since its latest Added / Move In entry, and clear qDays after that
      const qDays = +t.qDays > 0 ? Math.min(+t.qDays, MAX_DAYS) : 28;
      const rowHit = (d, row) => {
        if (d.rid && row.base && row.base.rid) return d.rid === row.base.rid;
        return d.row ? d.row === row.name || nameKey(d.row) === nameKey(row.name) : nameKey(d.what) === nameKey(row.name);
      };
      const quar = t.quarantine === true && !t.planned ? t.livestock.map((row) => {
        const adds = dated.filter((l) => l._d.type === "added" && rowHit(l._d, row));
        let since = adds.length ? adds[adds.length - 1]._d.date : null;
        if (realDate(row.qSince) && (!since || row.qSince > since)) since = row.qSince; // a row added by hand in Edit Tank starts the day it was added
        if (!since) return { name: row.name, count: row.count, since: null };
        const clear = addDays(since, qDays), left = daysBetween(today, clear);
        return { name: row.name, count: row.count, since, clear, left, done: left <= 0, day: Math.min(qDays, daysBetween(since, today) + 1) };
      }) : [];
      // the row with the soonest clear date names the tile's countdown; rows that clear today are a due item
      const quarNext = quar.filter((x) => x.since && !x.done && x.count !== 0).reduce((m, x) => (m == null || x.left < m.left ? x : m), null);
      const quarLeft = quarNext ? quarNext.left : null;
      const quarDone = quar.filter((x) => x.since && x.count !== 0 && x.left === 0);
      const livestock = t.livestock;
      // water tests: latest value of each tracked value, flagged when outside its target
      const wp = wpOf(t), tests = mine.filter((l) => l._d.type === "test");
      const lastTest = tests.length ? tests[tests.length - 1] : null;
      const latest = {};
      for (let i = tests.length - 1; i >= 0; i--) wp.forEach((p) => { const v = tests[i]._d[`p_${p.k}`]; if (latest[p.k] == null && v != null && v !== "" && !isNaN(+v)) latest[p.k] = { v: +v, date: tests[i]._d.date }; });
      // (a value with no target of its own is held to the species guide's range for the tank's livestock: s-shrimp, test5931)
      const gR = t.planned ? {} : this._guideRanges(t), wpS = wp.map((p) => (gR[p.k] && numOrNull(p.lo) == null && numOrNull(p.hi) == null ? { ...p, lo: gR[p.k][0], hi: gR[p.k][1], guide: true } : p));
      const outRange = t.planned ? [] : wpS.filter((p) => latest[p.k] && outOf(p, latest[p.k].v)).map((p) => ({ p, v: latest[p.k].v }));
      // rising trend: the last three readings each went up, no water change was logged since the first of them, and the last is 30 days old at most
      const wcKeys = mine.filter((l) => l._d.type === "wc").map((l) => l._d.sortKey || 0);
      const rising = t.planned ? [] : wp.filter((p) => RISE_K.includes(p.k)).filter((p) => {
        const r3 = tests.filter((l) => { const v = l._d[`p_${p.k}`]; return v != null && v !== "" && !isNaN(+v); }).slice(-3);
        if (r3.length < 3) return false;
        const v = r3.map((l) => +l._d[`p_${p.k}`]);
        if (!(v[0] < v[1] && v[1] < v[2])) return false;
        const a = r3[0]._d.sortKey || 0, b = r3[2]._d.sortKey || 0;
        if (wcKeys.some((k) => k > a)) return false; // a water change after the first of the three (so also after the last) clears it
        const lastDate = r3[2]._d.date;
        return !(realDate(lastDate) && daysBetween(lastDate, today) > 30); // a last reading older than 30 days is no trend
      });
      // the readings of one value, oldest first
      const series = (k) => tests.filter((l) => { const v = l._d[`p_${k}`]; return v != null && v !== "" && !isNaN(+v); }).map((l) => ({ v: +l._d[`p_${k}`], date: l._d.date, key: l._d.sortKey || 0 }));
      const fresh = (date, days) => !(realDate(date) && daysBetween(date, today) > days);
      // falling (a warning for everyone): the last three readings each went down, the last 30 days old at most
      const falling = t.planned ? [] : wp.filter((p) => FALL_K.includes(p.k)).filter((p) => {
        const s3 = series(p.k).slice(-3);
        return s3.length === 3 && s3[0].v > s3[1].v && s3[1].v > s3[2].v && fresh(s3[2].date, 30);
      });
      // swing (a warning for everyone): pH or temperature moved a lot between the last two tests (a week apart at most, the last 14 days old at most)
      const swings = t.planned ? [] : wp.filter((p) => SWING[p.k]).map((p) => {
        const s2 = series(p.k).slice(-2); if (s2.length < 2) return null;
        const d = s2[1].v - s2[0].v;
        if (Math.abs(d) < SWING[p.k] || !fresh(s2[1].date, 14)) return null;
        if (realDate(s2[0].date) && realDate(s2[1].date) && daysBetween(s2[0].date, s2[1].date) > 7) return null;
        return { p, d };
      }).filter(Boolean);
      // insights (Siphon Pro): for a value that builds up (nitrate, ammonia, nitrite, phosphate) with an upper target, from the readings
      // since the last water change (2+, at least 2 days apart): how fast it builds, when it reaches the target, and how often to change water
      const lastWcKey = wcKeys.length ? Math.max(...wcKeys) : 0;
      const insights = t.planned ? [] : wp.filter((p) => RISE_K.includes(p.k) && p.hi != null && +p.hi > 0).map((p) => {
        const sn = series(p.k).filter((x) => x.key > lastWcKey && realDate(x.date)); if (sn.length < 2) return null;
        const a = sn[0], b = sn[sn.length - 1], days = daysBetween(a.date, b.date);
        if (days < 2 || b.v <= a.v || !fresh(b.date, 30)) return null;
        const rate = (b.v - a.v) / days; if (Math.round(rate * 10) / 10 <= 0) return null;
        const hi = +p.hi, left = b.v >= hi ? 0 : Math.max(0, Math.ceil((hi - b.v) / rate) - daysBetween(b.date, today));
        const every = a.v >= hi || b.v >= hi ? 0 : Math.max(1, Math.floor((hi - a.v) / rate)); // 0: already over, a water change is the advice
        return { p, rate, left, every, hi };
      }).filter(Boolean);
      // (no insight because every recent test was taken just before a water change, the usual weekly routine: what to do to
      // get one, E3 #4: one more test between water changes)
      const insightWait = t.planned || insights.length || !wcKeys.length ? [] : wp.filter((p) => RISE_K.includes(p.k) && p.hi != null && +p.hi > 0).filter((p) => {
        const all = series(p.k).filter((x) => realDate(x.date) && fresh(x.date, 60)), sn = all.filter((x) => x.key > lastWcKey);
        return all.length >= 2 && sn.length < 2;
      });
      // feeding: optional "every N days" schedule that skips fasting days
      const feeds = dated.filter((l) => l._d.type === "feed"), lastFed = feeds.length ? feeds[feeds.length - 1] : null;
      const feedDays = +t.feedDays > 0 ? Math.min(+t.feedDays, MAX_DAYS) : 0, fastDays = Array.isArray(t.fastDays) ? t.fastDays.filter((d) => WDAYS.includes(d)) : [];
      let feedStatus = null, feedText = "", nextFeed = null;
      const feedOff = feedDays && !t.planned && !SEASON.runs(seas("feed"), today);
      if (feedOff) { feedStatus = "ok"; feedText = `Feeding ${SEASON.offTxt(seas("feed"), today)}`; nextFeed = SEASON.nextOn(seas("feed"), today); }
      else if (feedDays && !t.planned) {
        if (!lastFed || !addDays(lastFed._d.date, feedDays)) { const fast = fastDays.includes(WDAYS[wday(today)]); feedStatus = fast ? "ok" : "due"; feedText = fast ? "Fast Day" : "No Feeding Logged"; }
        else {
          nextFeed = sNext("feed", feedDays, lastFed._d.date);
          for (let i = 0; i < 7 && fastDays.includes(WDAYS[wday(nextFeed)]); i++) nextFeed = addDays(nextFeed, 1);
          const left = daysBetween(today, nextFeed);
          if (left <= 0 && fastDays.includes(WDAYS[wday(today)])) { feedStatus = "ok"; feedText = "Fast Day"; }
          else { feedStatus = left < 0 ? "late" : left === 0 ? "due" : "ok"; feedText = left < 0 ? `Feed Overdue ${-left}d` : left === 0 ? "Feed Due Today" : `Next Feed In ${left}d`; }
        }
      }
      const doses = Array.isArray(t.doses) ? t.doses : [];
      // Add A Job (app/www/carejobs.js): the keeper's own jobs, due like the others; Maintenance Days move a repeating one
      // (a Done is a Note naming the job, so Undo or Delete of that entry puts the job back as it was)
      const CJ = window.CareJobs, jobList = CJ && !t.planned ? CJ.list(t.jobs, dated.filter((l) => l._d.job || l._d.type === "note").map((l) => l._d), today, { from: from0, snap: MS ? (due, lastD, every) => maintSnap(due, MS, { today: maintDay || today, lastDone: lastD, every, exact }) : null }) : [];
      return { ...t, jobList, maintMoved: [...moved], wcMaint: moved.has("wc"), feedMaint: moved.has("feed"), falling, swings, insights, insightWait, logs: mine, lastWc, lastTop, topInfo, lastFilter, filterLast, status, statusText, nextWc, moltInfo, est, estFrom, berriedLast, health, gear, gearDue, testInfo, doseAll, doseDue, treats, treatRun, treatDone, qDays, quar, quarNext, quarLeft, quarDone, livestock, wp, tests, lastTest, latest, outRange, rising, lastFed, feedDays, fastDays, feedStatus, feedText, nextFeed, doses };
    };
    // one tank that can't be worked out is still listed (as "Can't Show This One") and the others are unaffected
    const tanks = this._items(F_TANKS).filter((it) => it && typeof it === "object").map((it) => { try { const x = build(it), sf = stdOf(parse(it.description), x, it.summary); if (sf) Object.defineProperty(x, "_std", { value: sf, enumerable: false }); return x; } catch (e) { return brokenTank(it); } }); // (an assumed standard footprint, test3115: never written back)
    // keyed by ids and names people type: no prototype, so a tank called "__proto__" or "constructor" is an ordinary key
    const tanksById = Object.create(null); tanks.forEach((t) => { tanksById[t.id] = t; });
    // online orders not arrived yet (a purchase with order "open"), oldest first, on their tank
    // (an order with an Added logged for it is arrived, whatever its record says: a sync can bring back an older "open")
    const arrivedIds = new Set(logs.filter((l) => l._d.type === "added" && l._d.orderId != null).map((l) => String(l._d.orderId)));
    const ordState = (d) => (d.order === "open" && d.id != null && arrivedIds.has(String(d.id)) ? "arrived" : d.order);
    // the sample tank's money and orders are made up: never in Money or On Order (onboarding)
    const kitIds = new Set(tanks.filter(isKitT).map((t) => t.id)), realL = (l) => !l._d.sampleKit && (!kitIds.size || !kitIds.has(l._d.tankId));
    const openOrders = logs.filter((l) => l._d.type === "expense" && ordState(l._d) === "open" && realL(l)).sort((a, b) => String(a._d.date || "").localeCompare(String(b._d.date || "")));
    tanks.forEach((t) => { t.orders = openOrders.filter((l) => l._d.tankId === t.id); });
    const sales = logs.filter((l) => l._d.type === "sale" && l._d.price != null && realL(l));
    const spend = logs.filter((l) => (l._d.type === "expense" || l._d.type === "added") && l._d.price != null && l._d.price !== "" && realL(l));
    const y = today.slice(0, 4);
    const sum = (arr) => arr.reduce((s, l) => s + (+l._d.price || 0), 0);
    const year = sales.filter((l) => (l._d.date || "").startsWith(y));
    const spendYear = spend.filter((l) => (l._d.date || "").startsWith(y));
    // money in and money out are kept apart: one label never mixes the two
    const byCat = Object.create(null), soldByCat = Object.create(null);
    year.forEach((l) => { const c = l._d.cat || "Other"; soldByCat[c] = (soldByCat[c] || 0) + (+l._d.price || 0); });
    spendYear.forEach((l) => { const c = spendCat(l._d, tanksById[l._d.tankId]); byCat[c] = (byCat[c] || 0) + (+l._d.price || 0); });
    const hasYearActivity = year.length > 0 || spendYear.length > 0;
    const moneySales = sales.map((l) => {
      const d = l._d, t = tanksById[d.tankId];
      const rawB = d.buyer || (d.note && /facebook|auction/i.test(d.note) ? d.note : "");
      const buyer = rawB ? rawB.replace(/\s*-\s*facebook/i, "").split(" (")[0].trim() : "";
      return { item: l, date: d.date || "", sortKey: d.sortKey || 0, price: +d.price || 0, qty: +d.count || 0, entity: t ? t.name : "No Tank", buyer, platform: String(d.platform || "").trim(), cat: d.cat || "Other", what: d.what || "", noTank: !t, ...(!d.tankId && F_LIVE_CATS.includes(String(d.cat || "").trim().toLowerCase()) ? { needsWhere: "Tank" } : {}) };
    });
    const moneySpends = spend.map((l) => {
      const d = l._d, t = tanksById[d.tankId];
      return { item: l, date: d.date || "", sortKey: d.sortKey || 0, price: +d.price || 0, qty: +d.count || 0, entity: t ? t.name : "No Tank", seller: String(d.seller || "").trim(), platform: String(d.platform || "").trim(), cat: spendCat(d, t), what: d.what || "", noTank: !t, ...(d.order ? { orderState: ordState(d) } : {}) };
    });
    // sales and purchases saved without a price: not in any total, only listed under Money's Need A Look
    const moneyUnpriced = logs.filter((l) => realL(l)).filter((l) => (l._d.type === "sale" && l._d.price == null) || (l._d.type === "expense" && (l._d.price == null || l._d.price === ""))).map((l) => {
      const d = l._d, t = tanksById[d.tankId], sale = d.type === "sale";
      return { item: l, sale, noPrice: true, ...(d.order ? { orderState: ordState(d) } : {}), noTank: !t, date: d.date || "", sortKey: d.sortKey || 0, price: 0, qty: +d.count || 0, entity: t ? t.name : "No Tank", buyer: sale ? String(d.buyer || "").trim() : "", seller: String(d.seller || "").trim(), platform: String(d.platform || "").trim(), cat: sale ? d.cat || "Other" : spendCat(d, t), what: d.what || "" };
    });
    // supplies running out: each Dose entry counts for the one supply its product names (the longest name that matches)
    // Automatic Doses (a pump's schedule on a tank) count as Dose entries, one a day it runs (AUTODOSE.uses)
    const autoL = tanks.filter((t) => !t.archived && !t.planned && !t.broken && !isKitT(t)).flatMap((t) => AUTODOSE.uses(t, today).map((u) => ({ _d: { type: "dose", what: u.what, date: u.date, amount: u.amount, unit: u.unit, tankId: t.id, auto: true } })));
    const supAll = this._supList(), usesOf = this._supUses(supAll, autoL.length ? logs.concat(autoL) : logs);
    const autoBy = this._adBySupply(supAll, tanks, today);
    // CO2 cylinders: the Refilled dates of the CO2 pieces it names (or the only CO2 piece there is), and its own
    const co2Gear = tanks.filter((t) => !t.archived).flatMap((t) => (t.gear || []).filter((g) => g.kind === "co2").map((g) => ({ g, t })));
    const supplies = supAll.map((d) => {
      const u = this._supRun(d, usesOf.get(d.uid) || [], co2Gear, today, autoBy.has(d.uid) ? autoBy.get(d.uid).perDay : 0);
      const it = { uid: d.uid, summary: d.name }, qty = u.qty;
      // low: at or under its low point, or none left at all (0 on hand is low even with no low point set)
      const low = qty != null && ((d.low != null && d.low !== "" && !isNaN(+d.low) && qty <= +d.low) || qty <= 0);
      const exp = realDate(d.expires) ? d.expires : null, expIn = exp ? daysBetween(today, exp) : null;
      return { ...d, ...u, uid: it.uid, name: it.summary, qty, low, exp, expired: expIn != null && expIn < 0, expSoon: expIn != null && expIn >= 0 && expIn <= 30, ...(autoBy.has(d.uid) ? { auto: autoBy.get(d.uid) } : {}) };
    }).sort((a, b) => a.name.localeCompare(b.name));
    return { tanks, tanksById, logs, sales, spend, supplies, openOrders, money: { year: sum(year), byCat, soldByCat, spentYear: sum(spendYear), hasYearActivity, moneySales, moneySpends, moneyUnpriced } };
  }
  // one action per tap burst: a second tap while a save is running does nothing
  async _logVia(service, data, busyKey, eid, toastSuffix, toastMsg, more) {
    if (busyKey && this._state.busy) { this._drawAfterLog = false; return false; }
    // a Dose of a tracked supply says what it has left
    if (service === "fish_log" && !toastMsg) { let n = ""; try { n = this._supDoseNote(data); } catch (e) { n = ""; } if (n) toastSuffix = `${toastSuffix || ""}${n}`; }
    const ok = await super._logVia(service, data, busyKey, eid, toastSuffix, toastMsg, more);
    if (ok && service === "fish_log") this._onbLogged(data); // (onboarding: the tour's next stop, the first-entry moment)
    return ok;
  }
  // the counts of one tank's livestock rows, as the card has them now (name -> number or null)
  _rowNums(tid) {
    const it = tid != null && tid !== "" && this._items(F_TANKS).find((x) => String(parse(x.description).id) === String(tid));
    const out = {}; if (!it) return { raw: "", map: out };
    const ls = parse(it.description).livestock;
    for (const x of Array.isArray(ls) ? ls : []) if (x && x.name) out[x.name] = x.count == null || x.count === "" || isNaN(+x.count) ? null : +x.count;
    return { raw: it.description, map: out };
  }
  // after a script ran: wait (a moment) for the card's copy of the tank to change, then say which numbers moved ("Neon Now 8").
  // opts.pushed(): true once Home Assistant's push for the written log list has arrived (then a short grace is enough);
  // opts.rows: the livestock names the entry is about: other rows that moved meanwhile are not named
  async _rowsNow(tid, before, opts = {}) {
    const local = !!(this._hass && this._hass.local);
    for (let i = 0, n = local ? 1 : 24; i < n && this._rowNums(tid).raw === before.raw; i++) {
      if (!local && opts.pushed && i >= 6 && opts.pushed()) break; // the push arrived and no number moved: ~300 ms is enough
      await new Promise((r) => setTimeout(r, i ? 50 : 0)); // the app updates the card at once; Home Assistant pushes a moment later
    }
    const now = this._rowNums(tid).map;
    // opts.gone (Edit Entry): a row the change took away (an Added made a Note) is said too: "Neon Row Removed"
    let names = Object.keys(now).filter((n) => now[n] != null && before.map[n] !== now[n]).concat(opts.gone ? Object.keys(before.map).filter((n) => !Object.prototype.hasOwnProperty.call(now, n)) : []);
    const mine = (opts.rows || []).map((x) => String(x || "").trim().toLowerCase()).filter(Boolean);
    const own = names.filter((n) => mine.includes(n.trim().toLowerCase()));
    if (mine.length && own.length) names = own;
    return names.map((n) => (Object.prototype.hasOwnProperty.call(now, n) ? `${n} Now ${now[n]}` : `${n} Row Removed`)).join(" · ");
  }
  // ---- online orders (a purchase "Not Arrived Yet"): order "open" → Arrived (an Added, a Loss for any dead) or Cancelled ----
  // the tile's line: "📦 On Order: 40 Fire Red +1 (16d)" (the age of the oldest when it is over 14 days)
  _ordersLine(list) {
    const one = (l) => `${l._d.count ? `${l._d.count} ` : ""}${l._d.what || "Livestock"}`;
    const age = list.length ? daysBetween(list[0]._d.date || todayStr(), todayStr()) : 0;
    return `📦 On Order: ${one(list[0])}${list.length > 1 ? ` +${list.length - 1}` : ""}${age > 14 ? ` (${age}d)` : ""}`;
  }
  // one open order with Arrived and Cancel Order (tap twice); the Arrived form when it is open
  _orderHtml(l) {
    const s = this._state, d = l._d, busy = !!s.busy;
    if (s.arrive === l.uid) return this._arriveHtml(l);
    const age = d.date ? daysBetween(d.date, todayStr()) : 0, conf = s.confirmCancel === l.uid;
    const one = `${d.count ? `${d.count} ` : ""}${d.what || "Livestock"}`;
    const sub = [`Ordered ${d.date ? prettyIn(d.date) : "—"}`, d.seller ? `From ${d.seller}` : "", d.platform || "", `${age} Day${age === 1 ? "" : "s"}`].filter(Boolean).join(" · ");
    return `<div class="morder"><div><b>📦 ${esc(`${d.count ? `${d.count} ` : ""}${d.what || "Livestock"}`)}</b><div class="muted small">${esc(sub)}</div></div>
      <div class="mentrybtns"><button class="primary small" data-oarrive="${esc(l.uid)}" aria-label="${esc(`Arrived: ${one}`)}" ${busy ? "disabled" : ""}>📦 Arrived</button><button class="primary alt small mentrydel${conf ? " on" : ""}" data-ocancel="${esc(l.uid)}" aria-label="${esc(`${conf ? "Tap Again To Cancel" : "Cancel Order"}: ${one}`)}" ${busy ? "disabled" : ""}>${conf ? "Tap Again To Cancel" : "Cancel Order"}</button></div></div>`;
  }
  // Arrived: the date, how many arrived alive, any dead on arrival (ordered − alive until typed by hand), a note
  _arriveHtml(l) {
    const d = l._d, n = d.count != null && d.count !== "" ? +d.count : "";
    return `<div class="marrive" role="group" aria-label="Arrived: ${esc(d.what || "")}"><div><b>📦 ${esc(d.what || "Livestock")} Arrived</b>${n !== "" ? ` <span class="muted small">(${n} Ordered)</span>` : ""}</div>
      <div class="row2"><label>Arrived On<input id="arrdate" type="date" value="${todayStr()}"></label><label>How Many Arrived Alive<input id="arralive" inputmode="numeric" value="${esc(n)}" data-ordered="${esc(n)}"></label></div>
      <label>Dead On Arrival<input id="arrdoa" inputmode="numeric" value="0"></label>
      <label>Note (Optional)<input id="arrnote" maxlength="200"></label>
      <div class="mentrybtns"><button class="primary alt" id="arrcancel">Cancel</button><button class="primary" id="arrsave" data-uid="${esc(l.uid)}" ${this._state.busy ? "disabled" : ""}>Save</button></div></div>`;
  }
  // Money's details for an order: Arrived / Cancel Order while open; what the arrival logged once it has arrived
  _moneyOrderHtml({ e }) {
    const l = e && e.item, d = (l && l._d) || {};
    if (!l || d.type !== "expense") return "";
    const st = d.order === "open" && this._orderArrival(d) ? "arrived" : d.order;
    if (st === "open") return this._orderHtml(l);
    if (st !== "arrived") return "";
    const linked = this._items(F_LOG).map((x) => ({ x, d: parse(x.description) || {} })).filter((y) => y.d.orderId != null && y.d.orderId === d.id);
    const txt = linked.map((y) => `${y.d.type === "loss" ? "Dead On Arrival" : "Added"} ${y.d.count || ""} (${y.d.date ? prettyIn(y.d.date) : ""})`).join(" · ");
    return `<div class="muted small" style="margin:6px 0">Arrival: ${esc(txt || "Not Found")}${txt ? `. Deleting this purchase leaves them in ${esc(e.entity)}'s log.` : ""}</div>`;
  }
  async _arrive(uid, forced) {
    const s = this._state, r = this.shadowRoot;
    const it = this._items(F_LOG).find((x) => x.uid === uid);
    if (!it) { this._toast("⚠️ That order is gone (deleted elsewhere?)"); s.arrive = null; this._render(); return; }
    const d = parse(it.description) || {};
    // never twice: an order already marked arrived, or with an Added logged for it (a sync can bring back an older "open")
    const done = this._orderArrival(d);
    if (done) { s.arrive = null; this._toast(`⚠️ Already Marked Arrived${done.date ? ` On ${prettyIn(done.date)}` : ""}`); this._render(); return; }
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const date = g("arrdate");
    // not before the order date, not in the future
    const ordDate = realDate(d.date) ? d.date : "";
    if (date && ordDate && date < ordDate) { this._refuse(`Arrived On Can't Be Before The Order Date (${prettyIn(ordDate)})`); return; }
    if (!this._okDate(date, { required: true, label: "Arrived On Date" })) return;
    if (date > todayStr()) { this._refuse("Arrived On Can't Be In The Future"); return; }
    const a = readNum(g("arralive") || "0", "count", "How Many Arrived Alive"), k = readNum(g("arrdoa") || "0", "count", "Dead On Arrival");
    if (a.err) { this._toast(a.err); return; } if (k.err) { this._toast(k.err); return; }
    const alive = a.v || 0, doa = k.v || 0;
    if (alive + doa < 1) { this._refuse("Enter How Many Arrived"); return; }
    // a short shipment is fine; more than was ordered is not
    const ordered = d.count != null && d.count !== "" && +d.count > 0 ? +d.count : 0;
    if (ordered && alive + doa > ordered) { this._refuse(`Alive + Dead On Arrival (${alive + doa}) Is More Than The ${ordered} Ordered`); return; }
    const t = (this._model().tanksById || {})[d.tankId];
    if (!t) { this._toast("⚠️ That Order's Tank Is Gone"); return; }
    // the tank's row by that name, as the Purchase form picks it: the same name, a near one asked about ("Did You Mean …?"),
    // else a new row
    let row = d.what, isNew = true;
    if (forced) { row = forced.name; isNew = !!forced.isNew; }
    else {
      const m = nameMatch(d.what || "", (t.livestock || []).map((x) => x.name));
      if (m.same != null) { row = m.same; isNew = false; }
      else if (m.near != null) { const b = r.getElementById("arrsave"); if (b) { this._askName(b.parentNode, d.what || "", m.near, (name, nw) => this._arrive(uid, { name, isNew: nw }), `No, "${d.what}" Is A New Kind`); return; } }
    }
    const note = g("arrnote"), base = { tank: t.id, what: row, ...(date !== todayStr() ? { date } : {}) };
    s.busy = "arrive"; this._render();
    const r1 = await this._script("fish_log", { ...base, type: "added", count: alive + doa, ...(note ? { note } : {}), ...(isNew ? { as_new: true } : {}), extra: { orderId: d.id } });
    if (!r1.ok) { s.busy = null; this._toast(this._failTxt(r1.error)); this._render(); return; } // the order stays open
    let warn = "";
    if (doa > 0) {
      const r2 = await this._script("fish_log", { ...base, type: "loss", count: doa, note: "Dead On Arrival", extra: { orderId: d.id, cause: "new" } });
      if (!r2.ok) warn += ` · ⚠️ Dead On Arrival Not Logged: ${r2.error || "unknown error"}`;
    }
    const it2 = this._items(F_LOG).find((x) => x.uid === uid) || it, old = parse(it2.description) || {};
    const d2 = { ...old, order: "arrived", arrived: date, alive, doa };
    try { const rr = await this._commitEdit(F_LOG, it2, old, d2, this._summaryFor(d2, it2.summary)); if (rr && rr.error) warn += ` · ⚠️ Order Not Marked Arrived: ${rr.error}`; }
    catch (x) { warn += ` · ⚠️ Order Not Marked Arrived: ${x.message || x}`; }
    s.busy = null; s.arrive = null;
    this._toast(`📦 Arrived: ${alive} ${d.what || "Livestock"} Added To ${row}${doa ? ` (${doa} DOA)` : ""}${warn}`);
    this._render();
  }
  // an order's arrival: {date} when it is marked arrived or an Added was logged for it; else null
  _orderArrival(d) {
    if (!d || d.id == null) return null;
    const linked = this._items(F_LOG).map((x) => parse(x.description) || {}).find((y) => y.type === "added" && y.orderId != null && String(y.orderId) === String(d.id));
    if (linked) return { date: d.arrived || linked.date || "" };
    return d.order === "arrived" ? { date: d.arrived || "" } : null;
  }
  async _cancelOrder(uid) {
    const s = this._state, it = this._items(F_LOG).find((x) => x.uid === uid);
    s.confirmCancel = null;
    if (!it) { this._toast("⚠️ That order is gone (deleted elsewhere?)"); this._render(); return; }
    const old = parse(it.description) || {}, d = { ...old, order: "cancelled" };
    try {
      const rr = await this._commitEdit(F_LOG, it, old, d, this._summaryFor(d, it.summary));
      this._toast(rr && rr.error ? rr.error : "Order cancelled. The payment is still logged — delete it if you were refunded.");
    } catch (x) { this._toast(`⚠️ Not Cancelled: ${x.message || x}`); }
    this._render();
  }
  // Undo of a bulk log (Log All, Log For Several Tanks, Rack Water Change): every entry out in ONE save on the phone
  // (fish_batch of fish_log_remove), so an app closed part-way never leaves some undone and the rest not. Only plain care
  // entries; anything with more to put back (a Loss, an arrival, a Move) goes one at a time as before.
  async _undoQuiet(eid, idOrIds) {
    const ids = (Array.isArray(idOrIds) ? idOrIds : [idOrIds]).filter(Boolean);
    if (eid === F_LOG && ids.length > 1 && this._hass && this._hass.local && this._hasScript("fish_batch") && this._hasScript("fish_log_remove")) {
      const items = this._items(F_LOG), recs = ids.map((id) => items.find((x) => (parse(x.description) || {}).id === id));
      const plain = (it) => { const d = it && parse(it.description); return !!d && BULK_UNDO.includes(d.type) && !d.move && (d.health == null || d.health === ""); };
      if (recs.every(plain)) {
        const res = await this._scriptMany(ids.map((id) => ({ service: "fish_log_remove", data: { id } })));
        const out = { undone: [], reverted: 0, kept: [], warned: false, pending: 0, error: "" };
        res.forEach((r, i) => { if (r && r.ok) { out.undone.push(this._saidSummary(recs[i], r.summary || recs[i].summary)); if (r.kept) out.kept.push(String(r.kept)); else if (r.reverted) out.reverted++; } else out.pending++; });
        if (!out.undone.length) { out.error = (res.find((r) => r && r.error) || {}).error || "Nothing Was Undone"; out.pending = 0; }
        return out;
      }
    }
    return super._undoQuiet(eid, idOrIds);
  }
  // deleting an arrival's Added reopens its order (and takes its Dead On Arrival entry too)
  async _removeItem(eid, it) {
    const d = parse(it.description) || {};
    const out = await this._removeItemCore(eid, it);
    // deleting the Loss that closed a Health case as Lost (and no other Loss on that case is left) opens the case again,
    // as the Loss's own Undo does (D2 S1, test2503)
    if (eid === F_LOG && d.type === "loss" && d.health != null && d.health !== "") {
      const cid = String(d.health), all = this._items(F_LOG).map((x) => parse(x.description) || {});
      const cs = all.find((y) => y.type === "health" && String(y.id) === cid);
      if (cs && cs.outcome === "lost" && !all.some((y) => y.type === "loss" && String(y.health) === cid && String(y.id) !== String(d.id))) {
        this._hlJustOpened = (await this._hlClose(cid, null, null, true)) ? cid : null;
        return { ...out, note: `${out.note || ""}${this._hlJustOpened ? " · Health Case Open Again" : " · ⚠️ Its Health Case Still Says Lost"}` };
      }
    }
    if (eid !== F_LOG || d.type !== "added" || d.orderId == null) return out;
    let note = "";
    const all = () => this._items(F_LOG).map((x) => ({ x, d: parse(x.description) || {} }));
    const loss = all().find((y) => y.d.type === "loss" && y.d.orderId === d.orderId);
    if (loss) { try { await this._removeItemCore(F_LOG, loss.x); note += " · Its Dead On Arrival Entry Too"; } catch (x) { note += ` · ⚠️ Its Dead On Arrival Entry Is Still Logged: ${x.message || x}`; } }
    const ord = all().find((y) => y.d.type === "expense" && y.d.id === d.orderId && y.d.order === "arrived");
    if (ord) {
      const old = ord.d, d2 = { ...old, order: "open" }; delete d2.arrived; delete d2.alive; delete d2.doa;
      try { const rr = await this._commitEdit(F_LOG, ord.x, old, d2, this._summaryFor(d2, ord.x.summary)); note += rr && rr.error ? ` · ⚠️ Order Not Reopened: ${rr.error}` : " · Order Reopened"; }
      catch (x) { note += ` · ⚠️ Order Not Reopened: ${x.message || x}`; }
    }
    return { ...out, note: `${out.note || ""}${note}` };
  }
  // undo / delete of a log entry goes through script.fish_log_remove, which also puts the tank back (older setups without it: plain remove + marker).
  // A livestock number is worked out again from the log; the toast says the new number.
  async _removeItemCore(eid, it) {
    const d = parse(it.description), id = d.id;
    if (eid !== F_LOG || id == null || id === "" || !this._hasScript("fish_log_remove")) return super._removeItem(eid, it);
    const tid = d.fx && typeof d.fx === "object" && d.fx.tank != null ? d.fx.tank : d.tankId;
    const before = F_LIVE.includes(d.type) ? this._rowNums(tid) : null;
    const logRaw = () => { const x = this._items(F_LOG).find((y) => y.uid === it.uid); return x ? x.description : null; };
    // a Move half: where the app's fish rules run it (phone, dashboard), its other half goes in the same save (never half a Move)
    const half = (d.move === "out" || d.move === "in") && (this._fishLocal("fish_log_remove") || !!(this._hass && this._hass.local));
    const res = await this._script("fish_log_remove", { id, ...(half ? { pair: true } : {}) });
    if (!res.ok) throw new Error(res.error || "unknown error");
    // a livestock row the script left alone (reverted false) changes no number: nothing to wait for
    let now = "";
    if (before && res.reverted !== false) now = await this._rowsNow(tid, before, { pushed: () => logRaw() === null, rows: [d.what] });
    let kept = res.kept ? String(res.kept) : "";
    if (!kept && before && res.reverted === false && !now && this._laterCount(d, tid)) { const rn = this._rowNameOf(d, tid); kept = `${rn ? `${rn} ` : ""}Count Kept: A Later Count Sets It`; }
    const out = { summary: this._saidSummary(it, res.summary || it.summary), reverted: !!res.reverted, kept, now };
    if (res.partner != null && res.partner !== "") {
      // both halves went in one save (an Undo of the Move finds the other id already gone: also)
      const src = this._tankNameOf(d.move === "out" ? d.tankId : d.moveTank);
      return { ...out, also: [res.partner], alsoSummary: res.partnerSummary || "", ...(this._pairDelete ? { head: `Deleted The Move: ${d.count != null && d.count !== "" ? `${d.count} ` : ""}${d.what || "Livestock"}${src ? ` Back In ${src}` : ""}`, kept: "", now: "", reverted: undefined } : {}) };
    }
    if (half && this._pairDelete) return { ...out, note: ` · Only This Half Deleted: Its Other Half Isn't In ${this._tankNameOf(d.moveTank) || "The Other Tank"}` };
    return this._pairDelete ? this._removePartner(eid, it, d, out) : out;
  }
  // the name the entry's row has now (it may have been renamed since the entry was written); "" when no row can be found
  _rowNameOf(d, tid) {
    const it = tid != null && tid !== "" && this._items(F_TANKS).find((x) => String(parse(x.description).id) === String(tid));
    const ls = ((it && parse(it.description).livestock) || []).filter((x) => x && x.name);
    const fx = d.fx && typeof d.fx === "object" ? d.fx : {};
    const key = (v) => String(v || "").trim().toLowerCase();
    const hit = (d.rid && ls.find((x) => x.base && x.base.rid === d.rid)) || ls.find((x) => x.name === (d.row || fx.row))
      || ls.find((x) => key(x.name) === key(d.what));
    return hit ? hit.name : "";
  }
  // is there a Count entry for this row after the entry d (it set the number outright, so removing d leaves it as it is)
  _laterCount(d, tid) {
    const w = String(d.what || "").trim().toLowerCase(), ts0 = Number(d.ts) || 0;
    return this._items(F_LOG).some((x) => {
      const o = parse(x.description);
      if (!o || o.type !== "count" || String(o.what || "").trim().toLowerCase() !== w || String(o.tankId) !== String(tid)) return false;
      return (String(o.date || "") > String(d.date || "")) || (String(o.date || "") === String(d.date || "") && (Number(o.ts) || 0) > ts0);
    });
  }
  _tankNameOf(tid) {
    const it = tid != null && tid !== "" && this._items(F_TANKS).find((x) => String(parse(x.description).id) === String(tid));
    return it ? it.summary : "";
  }
  // Deleting one half of a Move ("Moved to X" / "Moved from Y") deletes the other half too, so both tanks are put back
  async _removePartner(eid, it, d, out) {
    if (!(d.move === "out" || d.move === "in") || d.moveTank == null || d.moveTank === "") return out;
    const want = d.move === "out" ? "in" : "out", FL = typeof window !== "undefined" && window.FishLogic;
    // (the same pairing Edit Entry uses: FishLogic.movePartner; the copy below only for pages without it)
    const cand = FL && typeof FL.movePartner === "function" ? [FL.movePartner(this._items(F_LOG), d, it.uid)].filter(Boolean) : this._items(F_LOG).filter((x) => {
      if (x.uid === it.uid) return false;
      const o = parse(x.description);
      return o && o.move === want && String(o.moveTank) === String(d.tankId) && String(o.tankId) === String(d.moveTank)
        && nameKey(o.what) === nameKey(d.what) && String(o.count) === String(d.count) && String(o.date || "") === String(d.date || "");
    }).sort((x, y) => Math.abs((Number(parse(x.description).ts) || 0) - (Number(d.ts) || 0)) - Math.abs((Number(parse(y.description).ts) || 0) - (Number(d.ts) || 0)));
    const other = cand[0], otherTank = this._tankNameOf(d.moveTank) || "The Other Tank";
    if (!other) return { ...out, note: ` · Only This Half Deleted: Its Other Half Isn't In ${otherTank}` };
    const od = parse(other.description), srcId = d.move === "out" ? d.tankId : d.moveTank;
    const res2 = await this._script("fish_log_remove", { id: od.id }).catch((e) => ({ ok: false, error: (e && e.message) || String(e) }));
    if (!res2.ok) return { ...out, note: ` · ⚠️ Other Half Not Deleted (${this._failTxt(res2.error).replace(/^⚠️ /, "")}): Delete It From Recent, Then Check ${otherTank}` };
    const src = this._tankNameOf(srcId);
    return { ...out, head: `Deleted The Move: ${d.count != null && d.count !== "" ? `${d.count} ` : ""}${d.what || "Livestock"}${src ? ` Back In ${src}` : ""}`, kept: "", now: "", reverted: undefined };
  }
  async _removeLog(eid, uid, label) {
    this._pairDelete = true;
    const it = eid === F_LOG ? this._items(F_LOG).find((x) => x.uid === uid) : null;
    try { return await super._removeLog(eid, uid, it ? this._saidSummary(it, label) : label); } finally { this._pairDelete = false; }
  }
  // a quick log from the tank popup: its buttons are disabled where they are (no whole redraw before the save; the redraw after
  // it draws them from the state as always)
  _busyMark() {
    const ov = this.shadowRoot && this.shadowRoot.getElementById("ov");
    if (!ov || !this._state.open) return false;
    ov.querySelectorAll(".quick .qb, .k-qmenu .qb, [data-gear], #logbtn, [data-tdose], [data-tend], [data-start]").forEach((b) => { b.disabled = true; });
    return true;
  }
  // a Filter Clean entry's summary with its word instead ("… · Checked · Heater", as Recent says it), for the Deleted / Undone toasts
  _saidSummary(it, summary) {
    const d = parse(it.description) || {}, sm = String(summary == null ? it.summary : summary);
    const gw = d.type === "filter" && d.what ? this._gearWord(d, null) : "";
    return gw ? sm.replace(" · Filter Clean", ` · ${gw}`) : sm;
  }
  // the name an edited entry is saved with: a livestock one capitalized (titleName), anything else as typed
  _moneySavedName(eid, old, d) {
    if (eid !== F_LOG || !d.what) return d.what;
    const cat = String(d.cat || "").toLowerCase().trim(), animal = d.type === "sale" ? old.row != null || old.rid != null || (old.fx && old.fx.row != null) || F_LIVE_CATS.includes(cat) : d.type === "expense" ? F_LIVE_CATS.includes(cat) : F_NAME_TYPES.includes(d.type);
    return animal ? titleName(d.what) : d.what;
  }
  // Edit Entry on a livestock entry: the script recounts the tank (the entry's old row and its new one) from the log
  async _commitEdit(eid, it, old, d, summary) {
    // Edit Entry's Row choice is not part of the entry: it goes to fish_edit as `into`
    const into = d.into; delete d.into;
    // a water test's time (added, changed or moved to another day): the saved sort key follows it, so older apps order it too
    if (eid === F_LOG && d.type === "test" && okTime(d.time) && d.date && (d.time !== old.time || d.date !== old.date)) d.sortKey = timeKey(d.date, d.time);
    // a livestock name is saved capitalized (titleName; also a rename in Money)
    if (eid === F_LOG && d.what && String(d.what) !== String(old.what ?? "")) {
      const w = this._moneySavedName(eid, old, d); if (w !== d.what) { d.what = w; summary = this._summaryFor(d, it.summary); }
    }
    // a Trim's plants (plantIds) follow its What, type and tank when they're edited: the tank's plants named in What
    if (eid === F_LOG && (d.type === "trim" || old.plantIds) && ["type", "what", "tankId"].some((k) => String(old[k] ?? "") !== String(d[k] ?? ""))) {
      const tk = d.type === "trim" ? (this._model().tanksById || {})[d.tankId] : null, pl = tk && Array.isArray(tk.plants2) ? tk.plants2 : [];
      const a = plPick(d.what, pl.filter((p) => !p.gone)), g = plPick(a.rest.join(", "), pl.filter((p) => p.gone));
      const ids = [...a.picked, ...g.picked].map((p) => p.id);
      if (ids.length) d.plantIds = ids; else delete d.plantIds;
    }
    const live = F_LIVE.includes(old.type) || F_LIVE.includes(d.type);
    // a Filter Clean given another date, piece, tank or type: fish_edit moves the gear's Last date too (as Delete and ✓ do)
    const gearEd = !live && (old.type === "filter" || d.type === "filter");
    const touched = ["count", "date", "type", "what", "tankId"].some((k) => String(old[k] ?? "") !== String(d[k] ?? ""));
    if (eid !== F_LOG || !(live || gearEd) || !touched || old.id == null || !this._hasScript("fish_edit")) return super._commitEdit(eid, it, old, d, summary);
    const changes = {};
    for (const k of new Set([...Object.keys(old), ...Object.keys(d)])) {
      if (["id", "updated", "v", "fx", "row"].includes(k)) continue;
      if (JSON.stringify(old[k] ?? null) !== JSON.stringify(d[k] ?? null)) changes[k] = d[k] ?? null;
    }
    const fxTank = (e) => (e && e.fx && typeof e.fx === "object" && e.fx.tank != null && e.fx.tank !== "" ? e.fx.tank : e && e.tankId); // the tank the entry was recounted on
    // one half of a Move: a new count or date goes to the other half too, so its tank is recounted as well
    const tids = [...new Set([fxTank(old), d.tankId, old.move ? old.moveTank : null].filter((x) => x != null && x !== ""))];
    const before = tids.map((t) => [t, this._rowNums(t)]);
    const res = await this._script("fish_edit", { id: old.id, changes, summary, ...(into ? { into } : {}) });
    if (!res.ok) return { error: this._failTxt(res.error, { dated: Object.prototype.hasOwnProperty.call(changes, "date") }) };
    if (gearEd) return { note: "" };
    const notes = res.lone ? [`Other Half Not Found In ${this._tankNameOf(old.moveTank) || "The Other Tank"}: Only This Half Changed`] : [];
    // what happened to the rows, as fish_edit says it ("Renamed Row Delhezi → Endlicher's Bichir", "Moved 1 From A To B")
    if (res.did) {
      notes.push(res.did);
      if (/^Renamed Row /.test(res.did)) return { note: ` · ${notes.join(" · ")}` };
    }
    const myRaw = () => { const x = this._items(F_LOG).find((y) => y.uid === it.uid); return x ? x.description : null; };
    const pushed = () => myRaw() !== it.description;
    // (with both halves of a Move changed, each number says its tank: "Kuhli Loach Now 4 In Planted 29 · Kuhli Loach Now 1 In QT 10")
    const inTank = old.move && res.partner != null && tids.length > 1;
    for (const [t, b] of before) { const n = await this._rowsNow(t, b, { pushed, rows: [old.what, d.what, into], gone: true }); if (n) notes.push(inTank ? n.split(" · ").map((x) => `${x} In ${this._tankNameOf(t)}`).join(" · ") : n); }
    if (res.did) { const all = notes.join(" · ").split(" · "); return { note: ` · ${all.filter((x, k) => all.indexOf(x) === k).join(" · ")}` }; }
    return { note: notes.length ? ` · ${notes.join(" · ")}` : "" };
  }
  // a refusal from the log rules ("Only 0 Neon On 2026-12-08") reads with the date as shown on screen
  // opts.dated: the change moved the entry's date (else a refusal for a later entry is about the type, tank or count, not the date)
  _failTxt(err, opts = {}) {
    if (/^⚠️ /.test(String(err || ""))) return String(err);
    // (an edited Added a later Loss, Sale or Move Out needed: "... For The Later Moved Out Of 5")
    const m = /^Only (\d+) (.+?) On (\d{4}-\d{2}-\d{2})( For The Later (.+))?$/.exec(String(err || ""));
    if (m && m[5] && opts.dated === false) return `⚠️ Can't Change: The Later ${m[5]} Needs These ${m[2]}`;
    // (": Check The Date" only when the date was changed, or when it isn't known: a new entry)
    return m ? `⚠️ Only ${m[1]} ${m[2]} On ${pretty(m[3])}${m[4] || ""}${opts.dated === false ? "" : ": Check The Date"}` : `⚠️ Not Saved: ${err || "unknown error"}`;
  }
  // what deleting an entry from Recent does not do
  _delNote(eid, it) {
    if (eid !== F_LOG) return "";
    const d = parse(it.description);
    if (d.type === "expense" && this._supMatch(d.what)) return " · Supplies Not Changed";
    return "";
  }
  // Sale / Purchase toasts show the date like the screens ("Thu, Dec 17"); stored data and log summaries stay ISO
  // a Purchase is stored as type "expense" and its stored summary says Expense; the screen says Purchase
  _readable(text) { return String(text == null ? "" : text).replace(/ · Expense( · |$)/, " · Purchase$1").replace(/(?<![\w-])(\d{4}-\d{2}-\d{2})(?![\w.-])/, (x) => (realDate(x) ? prettyIn(x, true) : x)); } // (a date inside a file name stays; another year's date says the year)
  // "Moved to QT 10" / "Moved from QT 10" (stored that way) read in Title Case
  _noteShown(n) { return String(n == null ? "" : n).replace(/^Moved (to|from) /, (m, w) => `Moved ${w === "to" ? "To" : "From"} `); }
  _nice(message) { const m = moneyTxt(message); return this._readable(this._app && this._app() ? shortLogged(m, todayStr()) : m); }
  _toast(message) { super._toast(this._nice(message)); }
  async _niceLog(fn) { this._niceDate = true; try { return await fn(); } finally { this._niceDate = false; } }
  _toastUndo(message, eid, id, more) { const m = this._nice(message); this._lastUndo = { m, eid, id, more, at: performance.now() }; super._toastUndo(m, eid, id, more); }
  // after an Undo the next tap is a fresh save, not a repeat
  _undo(...a) { this._lastTap = null; this._lastUndo = null; return super._undo(...a); }
  // a quick button (or Log) tapped again within 1.5 s of its own save is a double tap: the toast already confirmed it.
  // sig (Log): what the form holds; a form filled in again after the save is a new entry, not a double tap.
  _once(key, fn, sig) {
    return async () => {
      const L = this._lastTap;
      // a third tap of the same quick burst (within 0.5 s of the "Already Saved" notice) is still the same tap
      if (this._tapTrusted && L && L.k === key && L.warned && performance.now() - L.warned < 500 && (!sig || L.sig === sig())) return;
      if (L && L.k === key && !L.warned && performance.now() - L.at < 1500 && (!sig || L.sig === sig())) {
        // keep the Undo of the save this tap repeated
        this._lastTap = { k: key, warned: performance.now(), sig: L.sig }; const U = this._lastUndo;
        if (U && U.at >= L.at - 5000) super._toastUndo(`Already Saved: ${U.m.replace(/^✅ /, "")}. Tap Again To Save Another`, U.eid, U.id, U.more, "Undo It"); // (one entry: its Undo says so, so it isn't read as taking back a second one; E3 #12)
        else this._toast("Just Saved That. Tap Again To Save Another");
        return;
      }
      if (await fn()) this._lastTap = { k: key, at: performance.now(), sig: sig ? sig() : null };
    };
  }
  // typed numbers and dates follow ARC.readNum / ARC.readDate in every form; a refusal always starts with ⚠️
  _rules() { return true; }
  _refuse(message) { this._toast(String(message).startsWith("⚠️") ? message : `⚠️ ${message}`); }
  // a Treatment's Days refuse 0 ("Must Be 1 To 3,650")
  // R6: a dose / feed / treatment amount and an Expense's How Many can't be 0; a top off's gallons / inches are read
  // whole here and checked against the tank (topCap), so every refusal names one range
  _numKind(k, type) { if (k === "amount" && ["dose", "feed", "treat"].includes(type)) return "pos"; if (k === "count" && type === "expense") return "count1"; if ((k === "gal" || k === "in") && type === "topoff") return "big"; return k === "days" && type === "treat" ? "days1" : { count: "count", pct: "pct", price: "money", fee: "money", amount: "amount", gal: "amount", in: "amount", days: "days" }[k] || "value"; }
  _numLabel(k, label) { return { count: "Count", pct: "Percent", price: "Price", fee: "Fees", amount: "Amount", gal: "Gallons", in: "Inches", days: "Days" }[k] || label; }
  // what a livestock entry did to the tank's count, for the toast (the script lowers a count to 0 at most, and leaves an uncounted row alone)
  _countNote(t, type, what, count) {
    if (!t || !["added", "loss", "sale", "birth"].includes(type) || !what) return "";
    const row = t.livestock.find((x) => x.name === what); if (!row) return "";
    const have = row.count == null || row.count === "" || isNaN(+row.count) ? null : +row.count, up = type === "added" || type === "birth";
    if (!count) return have == null && type === "added" ? "" : " · Count Not Changed";
    if (have == null) return type === "added" ? "" : " · Count Not Changed (Not Counted Yet)";
    return !up && count > have ? " · Count Now 0" : "";
  }
  // a Loss / Sale of more than a counted row holds is refused, as Move does (a row that isn't counted is fine)
  _overCount(t, what, count) {
    const row = t && what ? t.livestock.find((x) => x.name === what) : null;
    const have = row && row.count != null && row.count !== "" && !isNaN(+row.count) ? +row.count : null;
    return have != null && count != null && count > have ? `⚠️ Only ${have} ${what} In ${t.name}` : "";
  }
  // Edit Entry, Add / Edit Tank, Purchase, Sale, Add / Edit Supply, a typed tank note or Log form, a Move with a typed count and a Shrimp water change: a tap outside, ✕, Cancel or Android back doesn't
  // throw away what was typed; a second one within 5 seconds does
  _formKey() {
    const s = this._state, r = this.shadowRoot;
    if (s.editLog) return `le:${s.editLog}`;
    if (s.modal === "addtank") return "new";
    if (s.modal === "buy" || s.modal === "sale") return s.modal;
    if (s.modal === "supply") return `sup:${s.supEdit || ""}`;
    if (s.modal === "autodose" && s.adEdit) return `ad:${s.adEdit}`;
    if (s.modal === "job") return `job:${s.jobEdit}`;
    if (s.modal === "rackwc") return r.getElementById("rwc_pct") ? "rackwc" : null;
    if (s.modal) return null;
    if (s.moving && r.getElementById("mv_count")) return `mv:${s.moving}`;
    if (s.editing && r.getElementById("rows_ls")) return `ed:${s.editing}`;
    if (s.open && !s.moving && r.getElementById("fnote")) return `tank:${s.open}`;
    return null;
  }
  _edSig() {
    const r = this.shadowRoot, m = r.querySelector(".modal"); if (!m) return "";
    // the tank popup: the note and whatever is typed in the Log form (empty when nothing is)
    if (String(this._edKey || "").startsWith("tank:")) return [...m.querySelectorAll("input, textarea")].filter((el) => !["date", "time", "hidden", "checkbox", "radio", "button"].includes(el.type)).map((el) => el.value.trim()).filter(Boolean).join("\u0001");
    // (the Search box isn't an edit: typing a new search with an entry's editor open is nothing to lose)
    return JSON.stringify([...m.querySelectorAll("input, textarea, select")].filter((el) => el.id !== "sq" && !el.classList.contains("spq") && !el.classList.contains("pgq")).map((el) => (el.type === "checkbox" ? el.checked : el.value)));
  }
  // the saved record's `updated` when its editor opened: a save refuses if Undo or a delete changed it since
  _formBase() {
    const k = String(this._edKey || ""), [eid, uid] = k.startsWith("ed:") ? [F_TANKS, k.slice(3)] : k.startsWith("sup:") ? [F_SUP, k.slice(4)] : [];
    if (!uid) return null;
    const it = this._items(eid).find((x) => x.uid === uid);
    return String(parse(it && it.description).updated ?? "");
  }
  _backdropClose(how) {
    if (this._state.modal === "guide") { // (onboarding: a stray tap keeps the steps; ✕ on a half-done setup asks once)
      const g = this._state.gd;
      if (how === "outside") return false;
      if (!g || g.done || this._state.busy) return true;
      this._gdRead();
      if (!(g.step > 0 || String(g.name || "").trim())) return true;
      if (this._discardAt && performance.now() - this._discardAt < 5000) { this._discardAt = 0; this._toast("Setup Closed: Nothing Was Saved"); return true; }
      this._discardAt = performance.now(); this._toast("⚠️ Not saved yet. Tap ✕ again to close"); return false;
    }
    if (!this._edKey || this._edSig() === this._edClean) return true;
    if (this._tapTrusted && this._discardAt && performance.now() - this._discardAt < 500) return false; // the second half of a double tap
    if (this._discardAt && performance.now() - this._discardAt < 5000) { this._discardAt = 0; this._toast("Discarded Changes"); return true; }
    this._discardAt = performance.now();
    this._toast(how === "outside" ? "⚠️ Not saved yet. Tap outside again to discard" : "⚠️ Not saved yet. Tap again to discard");
    return false;
  }
  // a deliberate Cancel tap discards at once; Android back (app.js sets _viaBack) asks first like ✕
  _cancelOk() {
    if (this._viaBack) return this._backdropClose("x");
    if (this._edKey && this._edSig() !== this._edClean) this._toast("Discarded Changes");
    return true;
  }
  // how the money numbers show on the main page, kept on this device: auto | show | small
  _moneyPref() { try { const v = window.localStorage.getItem("fishroom/pref.moneyTile"); return ["auto", "show", "small"].includes(v) ? v : "auto"; } catch (e) { return "auto"; } }
  _setMoneyPref(v) {
    try { window.localStorage.setItem("fishroom/pref.moneyTile", v); } catch (e) { this._toast("⚠️ Couldn't Save That Choice On This Device"); return; }
    this._toast(`✅ Money On The Main Page: ${{ auto: "Auto", show: "Always Big", small: "Always Small" }[v]}`); this._render();
  }
  // ✕ on Edit Tank or Edit Entry goes back to the popup it was opened from (tank or Money) (a note typed there stays, and is still guarded)
  _closeTo() {
    const s = this._state;
    // Automatic Doses / Seasonal Schedules: a form goes back to the list, the list back to its tank; a Purchase from the
    // Shopping List back to the list
    if ((s.modal === "autodose" && s.adEdit) || (s.modal === "seasons" && s.seKey)) { s.adEdit = null; s.seKey = null; this._render(); return true; }
    if ((s.modal === "autodose" || s.modal === "seasons") && s.open) { s.modal = null; s.ttabKeep = true; this._render(); return true; }
    if (s.modal === "job" && s.open) { Object.assign(s, { modal: null, jobEdit: null, jobArm: null, ttabKeep: true }); this._render(); return true; } // (Add A Job: back to its tank)
    if (s.modal === "buy" && s.shopBack) { s.shopBack = false; s.modal = "shop"; this._render(); return true; }
    // (the app: Purchase or Sale picked in a tank page's Log sheet goes back to that tank)
    if (this._app() && s.appReturn && (s.modal === "buy" || s.modal === "sale")) { const u = s.appReturn; s.appReturn = null; s.modal = null; s.open = this._model().tanks.some((x) => x.uid === u) ? u : null; s.ttabKeep = true; this._render(); return true; }
    // (the app: a tank opened from Breeding goes back to Breeding)
    if (this._brOn() && s.appReturnBr && s.open && !s.modal && !s.editing && !s.moving && !s.sharing && !s.editLog) { s.appReturnBr = false; Object.assign(s, { open: null, modal: "breed" }); this._render(); return true; }
    // Tank Journal goes back to what opened it (its tank, or Money)
    if (s.modal === "journal" && s.jn && s.jn.back) {
      const b = s.jn.back; s.jn = null; this._jnBusy = false;
      if (b === "money") s.modal = "money"; else { s.modal = null; s.open = this._model().tanks.some((x) => x.uid === b) ? b : null; }
      this._render(); return true;
    }
    if (s.modal === "fit" && this._fitClose()) return true; // Will It Fit?: back to its tank
    if (s.modal === "spguide" && this._sgdOn() && window.ARC.GUIDE.back(this)) return true; // the guide: a page back, then its tank
    if (s.modal === "planner" && this._plnOn() && window.ARC.PLANNER.back(this)) return true; // Stocking Planner: the plan saves, then the list, then its tank
    // Calculators opened from a tank's popup go back to it
    if (s.modal === "calc" && s.calc && s.calc.from) {
      const back = s.calc.from, form = s.calc.back; s.calc.from = null; s.calc.back = null; s.modal = null; s.open = this._model().tanks.some((x) => x.uid === back) ? back : null;
      if (s.open && form && form.ev) { s.ev = form.ev; this._skipIds = F_NEW_EV; if (this._app()) { s.ttab = "log"; s.ttabKeep = true; this._appEvSeen = form.ev; } }
      this._render();
      if (s.open && form) for (const [id, v] of Object.entries(form.vals || {})) { const el = this.shadowRoot.getElementById(id); if (el) el.value = v; }
      return true;
    }
    if (s.editLog && ((s.open && !s.modal) || s.modal === "money" || s.modal === "search")) { s.editLog = null; this._render(); return true; }
    if (s.editing && !s.modal) { s.editing = null; this._render(); return true; }
    if (s.sharing && s.sharing === s.open && !s.modal) { s.sharing = null; this._render(); if (this._app()) { this._appFocus = "#sharebtn, #tpshare"; this._appDoFocus(); } return true; } // Share Tank: back to its tank (focus on Share)
    // a popup opened from a search result goes back to the search, the query kept
    if (s.fromSearch && (s.open || s.modal === "money")) { Object.assign(s, { open: null, modal: "search", fromSearch: false, editLog: null, confirmDel: null, plHist: null, recentFocus: null }); this._render(); return true; }
    return false;
  }
  _viewKey() { const s = this._state; return [s.open, s.modal, s.editing, s.moving, s.sharing].map((x) => x || "").join("|"); }
  // A water test typed and not logged yet is kept for its tank (on this screen, until the app closes): switching tabs, tapping
  // Test again or going back to the tank brings the values back; logging it (or clearing every box) drops it (test5936)
  _testDraftKeep(snap) {
    const k = snap.keep, D = this._testDrafts = this._testDrafts || {}, uid = this._formUid;
    if (this._testDraftDrop) { delete D[this._testDraftDrop]; this._testDraftDrop = null; return; }
    if (!uid || k.ev !== "test") return;
    const vals = {}; Object.keys(k).forEach((id) => { if (/^f_p_/.test(id) && String(k[id] || "").trim()) vals[id] = k[id]; });
    if (Object.keys(vals).length) { if (String(k.fnote || "").trim()) vals.fnote = k.fnote; D[uid] = vals; } else delete D[uid];
  }
  _testDraftPut() {
    const s = this._state, r = this.shadowRoot, ev = r.getElementById("ev");
    this._formUid = ev ? s.open : null;
    const D = this._testDrafts; if (!D || !s.open || !ev || ev.value !== "test" || !D[s.open]) return;
    Object.entries(D[s.open]).forEach(([id, v]) => { const el = r.getElementById(id); if (el && !el.value) el.value = v; });
  }
  _keepSelect(id) { return /^(mv_|f_unit$|f_cat$|f_topu$)/.test(id); }
  // Top Off by the inch or the gallon: the unit last logged on each tank, kept on this device (fishroom/pref.topUnit; test5930)
  _topUnit(t) { try { const v = (JSON.parse(window.localStorage.getItem("fishroom/pref.topUnit") || "{}") || {})[t && t.uid]; return v === "gal" ? "gal" : "in"; } catch (e) { return "in"; } }
  _topUnitSave(t, u) { try { const m = JSON.parse(window.localStorage.getItem("fishroom/pref.topUnit") || "{}") || {}; if (m[t.uid] === u) return; m[t.uid] = u; window.localStorage.setItem("fishroom/pref.topUnit", JSON.stringify(m)); } catch (e) { /* not kept: In next time */ } }
  // Edit Entry: values an entry can't lose
  _editRequired(d) { return ({ wc: ["pct"], sale: ["price"], expense: ["what", "price"], molt: ["what"], dose: ["what", "amount"], treat: ["what", "days"], note: ["note"] }[d.type] || []).concat(F_LIVE.includes(d.type) ? ["what", "count"] : []); }
  // refusals in Title Case. A value already missing in an older entry (a whole-tank Count) still lets its note be edited.
  _editLogHeader(l) { const d = l._d || parse(l.description); return this._readable(d && d.move ? String(l.summary).replace(/ · (Loss|Added) · /, ` · ${fLabel(d)} · `) : l.summary); }
  _editCheck(d, old) {
    // a top off by the inch: new inches work out its gallons again (the tank's length and width); new gallons alone drop the inches
    // the same limits as Log Something (topCap, test3162): only a value changed here is checked
    if (d.type === "topoff") {
      const tk = this._model().tanksById[d.tankId], cap = topCap(tk), chg = (k) => d[k] != null && d[k] !== "" && String(d[k]) !== String(old[k] ?? "");
      if (chg("in")) {
        if (!(+d.in > 0)) return "⚠️ Inches Added Must Be Above 0";
        if (cap.h != null && +d.in > cap.h) return `⚠️ Inches Added Can't Be More Than The Tank Is Tall (${fmtNum(cap.h)} In)`;
        if (+d.in > 100) return "⚠️ Inches Added Must Be 100 Or Less";
      } else if (chg("gal")) {
        if (!(+d.gal > 0)) return "⚠️ Gallons Added Must Be Above 0";
        if (cap.gal != null && +d.gal > cap.gal) return `⚠️ Gallons Added Can't Be More Than The Tank Holds (${fmtNum(cap.gal)} Gal)`;
        if (+d.gal > 100000) return "⚠️ Gallons Added Must Be 100,000 Or Less";
      }
    }
    if (old.type === "topoff" && d.type === "topoff" && +old.in > 0) {
      const tk = this._model().tanksById[d.tankId];
      if (+d.in > 0 && +d.in !== +old.in && inGal(tk, d.in)) d.gal = inGal(tk, d.in);
      else if (+d.gal !== +old.gal || !(+d.in > 0)) delete d.in;
    }
    // one half of a Move keeps its tank, kind and animal (its count and date go to both halves)
    if (old.move && (d.type !== old.type || String(d.tankId ?? "") !== String(old.tankId ?? "") || String(d.what || "").trim().toLowerCase() !== String(old.what || "").trim().toLowerCase())) return "⚠️ A Move's Tank, Type Or Animal Can't Be Changed: Delete The Move And Move Again";
    const has = (o, k) => o[k] != null && o[k] !== "", newType = d.type !== old.type;
    const L = { what: d.type === "molt" ? "Who Molted" : d.type === "dose" ? "Product" : d.type === "treat" ? "Medicine" : "What", count: "Count", pct: "Percent", price: "Price", note: "Note", amount: "Amount", days: "Days" };
    const lost = [...new Set(this._editRequired(d))].find((k) => !has(d, k) && (has(old, k) || (newType && k === "what")));
    if (lost) return `⚠️ ${L[lost] || lost} Can't Be Empty`;
    // fees more than the price on a sale: asked once; Save again keeps them
    const fee = +d.fee || 0, fk = `${d.price}|${d.fee}`;
    if (d.type === "sale" && fee > 0 && fee > (+d.price || 0) && String(d.fee) !== String(old.fee ?? "") && this._feeOkE !== fk) { this._feeOkE = fk; return "⚠️ Fees more than the price? Tap Save again to keep them"; }
    if (d.type === "treat" && !(+d.days >= 1)) return "⚠️ Course Length Must Be At Least 1 Day"; // also a Dose changed into a Treatment
    const anyP = (o) => Object.keys(o).some((k) => k.startsWith("p_") && has(o, k));
    if (d.type === "test" && !anyP(d) && (newType || anyP(old))) return "⚠️ Enter At Least One Test Result";
    if (d.time != null && d.time !== old.time && !okTime(d.time)) return "⚠️ Pick A Time Like 7:30 AM";
    if (["loss", "sale", "added", "birth"].includes(d.type) && d.count === 0 && (old.count !== 0 || newType)) return "⚠️ Count Must Be At Least 1";
    // a health case closed or opened again here: its closing date follows (closed today)
    if (d.type === "health") { if (d.outcome && d.outcome !== old.outcome) d.closed = todayStr(); if (!d.outcome) delete d.closed; }
    return "";
  }
  // a sale / expense saved without a category is shown (and kept) as Other
  _editShown(k, d) { return k === "into" ? "" : k === "cat" && (d.cat == null || d.cat === "") ? "Other" : super._editShown(k, d); }
  // °C only in the phone app (config units_pref) with the per-phone pref set; the dashboard is always °F
  _tempUnit() {
    return "F"; // US units only (Stephen, 24 Dec 2026): temperatures are °F everywhere (stored °F, as before)
    if (!(this._config && this._config.units_pref)) return "F";
    try { return window.localStorage.getItem("fishroom/pref.tempUnit") === "C" ? "C" : "F"; } catch (e) { return "F"; }
  }
  // Edit Entry shows a stored °F temperature in the chosen unit (text left alone is kept as saved)
  _editInput(k, d) { return k === "p_temp" && TU === "C" && d[k] != null && d[k] !== "" && isFinite(+d[k]) ? fmtNum(f2c(d[k])) : null; }
  _editNum(v, k, label) {
    if (k.startsWith("p_")) return readWp(v, k.slice(2), String(label).replace(/ \(.*\)$/, ""));
    // the kind's own rules, as Log Something (the type shown in What Happened)
    // (Days keeps its own kind: a Treatment's 0 days is refused by _editCheck as "Course Length", test88)
    const ty = k === "days" ? this._editType() : (this.shadowRoot && this.shadowRoot.getElementById("le_type") || {}).value || this._editType();
    if (ty === "topoff" && (k === "gal" || k === "in")) return readNum(v, "big", k === "in" ? "Inches Added" : "Gallons Added");
    return readNum(v, this._numKind(k, ty), this._numLabel(k, label));
  }
  // the type the open Edit Entry shows now (its What Happened box), or null
  _editType() { const lt = this._state.leType, el = this.shadowRoot && this.shadowRoot.getElementById("le_type"); return lt && el && lt.uid === this._state.editLog && el.value === lt.v && F_FIELDS[lt.v] ? lt.v : null; }
  // the tank editor's row lists and tick boxes are kept as typed across a redraw (they have no ids for _restore)
  _edKeep() {
    const r = this.shadowRoot;
    if (!this._edKey || !r.getElementById("rows_ls")) return null;
    return { key: this._edKey, rows: [...r.querySelectorAll(".erows")], fast: [...r.querySelectorAll("#ed_fast input")].map((c) => [c.value, c.checked]), planned: !!r.getElementById("ed_planned")?.checked, quarantine: !!r.getElementById("ed_quarantine")?.checked, maintExact: !!r.getElementById("ed_maintExact")?.checked };
  }
  _edPut(keep) {
    const r = this.shadowRoot;
    const was = this._edKey;
    this._edKey = this._formKey();
    // a freshly opened form: remember how it looked, to tell later whether anything was typed (a tank note starts empty)
    if (this._edKey !== was) { this._edClean = this._edKey ? (this._edKey.startsWith("tank:") ? "" : this._edSig()) : null; this._discardAt = 0; this._edBase = this._formBase(); }
    if (!keep || keep.key !== this._edKey) return;
    keep.rows.forEach((el) => r.getElementById(el.id)?.replaceWith(el));
    keep.fast.forEach(([v, on]) => { const c = [...r.querySelectorAll("#ed_fast input")].find((x) => x.value === v); if (c) c.checked = on; });
    const pl = r.getElementById("ed_planned"); if (pl) pl.checked = keep.planned;
    const qb = r.getElementById("ed_quarantine"); if (qb) qb.checked = keep.quarantine;
    const mx = r.getElementById("ed_maintExact"); if (mx) mx.checked = keep.maintExact;
  }
  _editFields(d) {
    const f = [["date", "Date"], ["tankId", "Tank", "select"], ["type", "What Happened", "select"]];
    // What Happened changed in the open editor (a Dose into a Treatment): the new kind's boxes (Days) are added
    const nt = this._editType(), keys = [...new Set([...fFields(d.type, this._app()), ...(nt && nt !== d.type ? fFields(nt, this._app()) : [])])];
    const ty = nt || d.type;
    keys.forEach((k) => f.push([k, (F_LBL_BY[ty] && F_LBL_BY[ty][k]) || (F_LBL_BY[d.type] && F_LBL_BY[d.type][k]) || (k === "cat" ? "Category" : F_LBL[k] || F_PH[k]), k === "cat" ? "select" : F_NUM.includes(k) ? "num" : ""]));
    // Money's optional fields (only in Edit Entry; the Sale and Purchase forms have them too)
    if (ty === "sale") f.push(["platform", "Platform"], ["fee", "Fees $", "num"]);
    if (ty === "loss" && !d.move) f.push(["cause", "Cause", "select"]);
    if (ty === "health") f.push(["outcome", "Outcome", "select"]);
    if (ty === "topoff" && +d.in > 0) f.push(["in", "Inches Added", "num"]); // (by the inch: changing it works out the gallons again, test3111)
    if (ty === "expense" || (ty === "added" && d.price != null && d.price !== "")) f.push(["seller", "From"], ["platform", "Platform"]);
    if (d.type === "test") {
      f.splice(1, 0, ["time", "Time", "time"]); // (right after Date; cleared: no time)
      const tk = this._tankRec(d.tankId).rec || {};
      const keys = [...new Set(wpOf(tk).map((p) => p.k).concat(Object.keys(d).filter((k) => k.startsWith("p_")).map((k) => k.slice(2))))];
      keys.forEach((k) => { const p = wpOf(tk).find((x) => x.k === k) || { k, name: wpNameByKey(k) }; const u = wpUnit(p); f.push([`p_${k}`, `${wpName(p)}${u ? ` (${u})` : ""}`, "num"]); });
    }
    // an Added / Count given another animal or tank: which row it counts on (shown once What or Tank changes: _syncInto)
    if ((ty === "added" || ty === "count") && F_LIVE.includes(d.type) && d.id != null && this._fl()) {
      const i = f.findIndex((x) => x[0] === "what");
      f.splice(i >= 0 ? i + 1 : f.length, 0, ["into", "Row", "select"]);
    }
    f.push(["note", "Note"]);
    return f;
  }
  _fl() { const FL = typeof window !== "undefined" && window.FishLogic; return FL && typeof FL.editRowInfo === "function" ? FL : null; }
  // the row choices for the open editor's What / Tank as typed now (FishLogic.editRowInfo, the rule fish_edit follows)
  _intoInfo(d) {
    const FL = this._fl(), r = this.shadowRoot; if (!FL || !d) return { show: false, opts: [] };
    const v = (k, dflt) => { const el = r && r.getElementById(`le_${k}`); return el ? el.value.trim() : dflt; };
    const ty = this._editType() || d.type;
    return FL.editRowInfo({ tanks: this._items(F_TANKS), log: this._items(F_LOG) }, { id: d.id, what: v("what", d.what || ""), tankId: v("tankId", d.tankId || ""), type: ty });
  }
  // shows the Row picker (default: rename the row this entry made, else a new row; an existing row only by its exact name)
  // when What or Tank has changed, and hides it otherwise; a choice still on offer stays picked
  _syncInto() {
    const r = this.shadowRoot, sel = r && r.getElementById("le_into"); if (!sel) return;
    const it = this._items(F_LOG).find((x) => x.uid === this._state.editLog), d = it ? parse(it.description) : null;
    const info = this._intoInfo(d), li = this._state.leInto, keep = li && li.uid === this._state.editLog ? li.v : null;
    sel.innerHTML = info.opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("");
    sel.value = keep && info.opts.some(([v]) => v === keep) ? keep : info.def || "";
    const lab = sel.closest("label"); if (lab) lab.hidden = !info.show;
  }
  // a tank's saved record (read-only) and its list item, by id: parsed once per tanks list, not once per log line
  // (Search and the Recent lists format thousands of lines; a parse of every tank for each was entries × tanks)
  _tankRec(id) {
    const items = this._items(F_TANKS);
    if (this._tankRecK !== items) {
      const m = new Map();
      for (const it of items) { const r = parse(it && it.description); if (!m.has(r.id)) m.set(r.id, { rec: r, item: it }); }
      this._tankRecK = items; this._tankRecM = m;
    }
    return this._tankRecM.get(id) || {};
  }
  _paramsTxt(d) {
    const tk = this._tankRec(d.tankId).rec || {};
    return Object.keys(d).filter((k) => k.startsWith("p_") && d[k] != null && d[k] !== "").map((k) => { const p = wpOf(tk).find((x) => x.k === k.slice(2)) || { k: k.slice(2), name: wpNameByKey(k.slice(2)) }; return `${wpName(p)} ${fmtVal(p, d[k])}`; });
  }
  // Edit Entry's What on a sale or purchase: the names already used in Money
  _editList(k, d) { if (k !== "what" || !["sale", "expense", "added"].includes(d.type)) return null; const m = this._model().money; return this._moneyNames(d.tankId, m.moneySales, m.moneySpends); }
  _editOptions(k, d) {
    // a value this version doesn't know (a newer backup) is offered as it is, so a save leaves it alone
    if (k === "type") return Object.keys(F_LABEL).filter((t) => this._app() || (d && t === d.type) || !F_APP_EV.includes(t)).map((t) => [t, d && d.move && t === d.type ? fLabel(d) : F_LABEL[t]]).concat(d && d.type && !F_LABEL[d.type] ? [[txt(d.type), txt(d.type)]] : []);
    if (k === "cause") return [["", "Not Set"], ...HL_CAUSES].concat(d && d.cause && !hlCause(d.cause) ? [[txt(d.cause), txt(d.cause)]] : []);
    if (k === "outcome") return [["", "Ongoing"], ["recovered", "Recovered"], ["lost", "Lost"]].concat(d && d.outcome && !["recovered", "lost"].includes(d.outcome) ? [[txt(d.outcome), txt(d.outcome)]] : []);
    if (k === "cat") return [...new Set(CATS.concat(EXP_CATS, d && d.cat ? [txt(d.cat)] : []))].filter(Boolean).map((c) => [c, window.ARC.showLabel(c)]);
    // an entry whose tank is gone (removed on the Home Assistant side) keeps its saved tank as an option, so a save leaves it (R7)
    if (k === "tankId") { const o = [["", "General (No Tank)"]].concat(this._items(F_TANKS).map((t) => [parse(t.description).id, t.summary]).sort((a, b) => a[1].localeCompare(b[1]))); const id = d && d.tankId; return id != null && id !== "" && typeof id !== "object" && !o.some(([v]) => String(v) === String(id)) ? o.concat([[txt(id), `Tank Not Found (${txt(id)})`]]) : o; }
    return [];
  }
  // the stored summary matches what the scripts write: no thousands commas
  _summaryFor(d) {
    const fmtMoney = (n) => `$${(+n || 0).toFixed(2).replace(/\.00$/, "")}`;
    const t = this._tankRec(d.tankId).item;
    if (!d.tankId) delete d.tankId;
    // (values kept in an older shape, "12/19/2026", "30%", "$12.50", "5 fish", are read with the card's readers, as the
    // page shows them, R9: never "30%%" or a sale with no price)
    const c = cleanLog(d);
    let out = `${c.date || d.date} · ${t ? t.summary : "General"} · ${fLabel(d) === "Purchase" ? "Expense" : fLabel(d)}`; // stored summaries keep the script's word
    if (d.what) out += ` · ${d.what}`;
    if (c.count || (d.type === "count" && c.count === 0)) out += ` · ${fmtNum(c.count)}`; // (a Count of 0 is a real count)
    if (c.pct) out += ` · ${fmtNum(c.pct)}%`;
    if (d.type === "topoff" && +d.in > 0) out += topDetail(+d.in, +d.gal > 0 ? +d.gal : 0);
    else if (d.type === "topoff" && +d.gal > 0) out += ` · ${fmtNum(+d.gal)} gal`;
    if (c.price != null && c.price !== "" && isFinite(+c.price)) out += ` · ${fmtMoney(c.price)}`;
    if (d.type === "treat" && c.days) out += ` · ${fmtNum(c.days)} Day${+c.days === 1 ? "" : "s"}`;
    if (d.type === "loss" && hlCause(d.cause)) out += ` · ${hlCause(d.cause)}`;
    if (d.type === "health") { if (hlSyms(d).length) out += ` · ${hlSyms(d).join(", ")}`; if (d.outcome) out += ` · ${hlOutcome(d)}`; }
    if (d.amount != null && d.amount !== "") out += ` · ${fmtNum(d.amount)}${d.unit ? ` ${d.unit}` : ""}`;
    this._paramsTxt(d).forEach((x) => { out += ` · ${x}`; });
    return out;
  }
  _formatLog(l, opts) {
    const d = l._d; const t = opts && opts.tanksById && opts.tanksById[d.tankId];
    const bits = [pretty(d.date).replace(/^\w+, /, "")];
    if (d.type === "test" && okTime(d.time)) bits.push(clockTxt(d.time)); // (a water test's time of day, when it has one)
    if (!opts || !opts.hideTank) bits.push(t ? t.name : "General");
    // a piece's entry says its word: "Refilled CO2" (an older entry without one: the piece's first button word)
    const gw = d.type === "filter" && d.what ? this._gearWord(d, t) : "";
    if (gw) bits.push(`${gw} ${d.what}`);
    else { bits.push(d.type === "topoff" && +d.in > 0 ? `Top Off: ${topAmt(d)}` : fLabel(d)); if (d.what) bits.push(d.what); } // ("Top Off: 1 In (≈2.8 Gal)", test3110)
    if (d.count || (d.type === "count" && d.count === 0)) bits.push(`${d.count}`);
    if (d.pct) bits.push(`${d.pct}%`);
    if (d.type === "topoff" && +d.gal > 0 && !(+d.in > 0)) bits.push(`${fmtNum(+d.gal)} gal`);
    if (d.price != null && d.price !== "") bits.push(fmtMoney(d.price));
    if (d.type === "treat" && d.days) bits.push(`${d.days} Day${+d.days === 1 ? "" : "s"}`);
    if (d.type === "loss" && hlCause(d.cause)) bits.push(hlCause(d.cause));
    if (d.type === "health") { if (hlSyms(d).length) bits.push(hlSyms(d).join(", ")); if (d.outcome) bits.push(hlOutcome(d)); }
    if (d.amount != null && d.amount !== "") bits.push(`${fmtNum(d.amount)}${d.unit ? ` ${d.unit}` : ""}`);
    bits.push(...this._paramsTxt(d));
    if (d.buyer) bits.push(`→ ${d.buyer}`);
    return bits.join(" · ");
  }
  // the word a Filter Clean entry is shown with: its own (act), else its piece's first button; "" = none (no such piece)
  _gearWord(d, t) {
    if (GEAR_ACTS.includes(d.act)) return d.act;
    const tk = t || (this._tankRec(d.tankId).rec || null), eq = tk && (Array.isArray(tk.gear) ? tk.gear : Array.isArray(tk.equipmentList) ? tk.equipmentList : []);
    const g = (eq || []).find((x) => x && nameKey(x.name) === nameKey(d.what));
    return g ? gearActs(g)[0] : "";
  }
  _soleFor() { const a = this._items(F_TANKS).map((x) => ({ ...(parse(x.description) || {}), summary: x.summary })).filter((x) => x && !x.archived && !isKitT(x)); return a.length === 1 && a[0].id ? String(a[0].id) : ""; }
  _purchaseCfg(activeTanks) {
    return {
      cats: EXP_CATS,
      forLabel: "Tank",
      forItems: activeTanks.slice().sort((a, b) => a.name.localeCompare(b.name)).map((x) => [x.id, x.name]),
      showQty: true,
      whatPh: "e.g. FX4 Impeller, Food",
      hint: "For animals, pick their tank: its livestock count updates.",
      // until picked by hand, the category follows the tank: its animals for a Shrimp or Fish tank, Other otherwise
      defaultCat: (id) => { const g = (activeTanks.find((x) => x.id === id) || {}).group; return g === "Shrimp" || g === "Fish" ? g : "Other"; },
      // a typed name: the category of the last purchase with that name
      catFor: (id, what) => this._lastCat(["expense", "added"], "", what),
      whatNames: (id) => { const m = this._model().money; return this._moneyNames(id, m.moneySales, m.moneySpends); },
      liveCats: ["Shrimp", "Fish", "Snails"],
      whatOptions: (id) => ((activeTanks.find((x) => x.id === id) || {}).livestock || []).map((x) => x.name),
      // how many of this row were Added on that day with no price (the Purchase then asks: E3 #8)
      addedOn: (id, what, date) => { const t = activeTanks.find((x) => x.id === id); return t ? (t.logs || []).filter((l) => l._d.type === "added" && l._d.date === date && nameKey(l._d.what) === nameKey(what) && (l._d.price == null || l._d.price === "") && !l._d.move).reduce((a, l) => a + (+l._d.count > 0 ? +l._d.count : 0), 0) : 0; },
      // not offered for an animal going into a tank (that updates the tank's livestock instead)
      extraHtml: this._items(F_SUP).length && !(["Shrimp", "Fish", "Snails"].includes(this._state.bcat || (((activeTanks.find((x) => x.id === this._state.bfor) || {}).group) === "Shrimp" ? "Shrimp" : ((activeTanks.find((x) => x.id === this._state.bfor) || {}).group) === "Fish" ? "Fish" : "Other")) && this._state.bfor) ? `<label class="chk"><input type="checkbox" id="bsup" ${this._state.bsup ? "checked" : ""}> Add To Supplies <span class="muted small" id="bsupname">${esc(this._state.bsupName || "")}</span></label>` : "",
      // From (optional): who or where it was bought from, offered from earlier purchases (saved as `seller`: `source` is
      // already the entry's origin, "app" or "ha")
      sellers: () => this._moneyWords("seller"),
      // Platform (optional): the site or event it was bought through (eBay, Whatnot…), one list with the sales' (`platform`)
      platforms: () => this._moneyPlatforms(),
      // livestock bought online: "Not Arrived Yet" logs the money now as an open order; Arrived adds it to the tank later
      orders: true,
      onSubmit: async ({ what, price, cat, forVal, qty, note, date, live, isNew, seller, platform, order }) => {
        // How Many may be left blank, but not 0 (as on a Sale)
        if (qty === 0) { this._refuse("How Many Must Be At Least 1"); return false; }
        if (live && order) {
          const o = { type: "expense", tank: forVal, what, count: qty, price, cat, extra: { order: "open", ...(seller ? { seller } : {}), ...(platform ? { platform } : {}) } };
          if (note) o.note = note;
          if (date && date !== todayStr()) o.date = date;
          return this._niceLog(() => this._logVia("fish_log", o, "buy", F_LOG, " · 📦 On Order: Mark It Arrived From The Tank To Add It"));
        }
        if (live) {
          // an animal bought for a tank is an Added entry with a price: the tank's count goes up and the money is counted
          const a = { type: "added", tank: forVal, what, count: qty, price, extra: { cat, ...(seller ? { seller } : {}), ...(platform ? { platform } : {}) } };
          if (isNew) a.as_new = true;
          if (note) a.note = note;
          if (date && date !== todayStr()) a.date = date;
          return this._niceLog(() => this._logVia("fish_log", a, "buy", F_LOG, isNew ? ` · ${what} Added To This Tank's Livestock` : ""));
        }
        const d = { type: "expense", what, price, cat };
        if (seller || platform) d.extra = { ...(seller ? { seller } : {}), ...(platform ? { platform } : {}) };
        if (forVal) d.tank = forVal;
        if (qty != null) d.count = qty;
        if (note) d.note = note;
        if (date && date !== todayStr()) d.date = date;
        // one save, one toast: the log entry, then the supply count; Undo takes both back
        const s = this._state;
        if (s.busy) return false;
        const wantSup = !!s.bsup, sup = wantSup ? this._supMatch(what) : null, n = qty != null ? qty : 1;
        s.busy = "buy"; this._render();
        const res = await this._script("fish_log", d);
        let supNote = "", more = null;
        if (res.ok && sup) {
          const w = await this._supWrite(sup.uid, { qty: +((this._supQty(sup.uid) || 0) + n).toFixed(3) });
          if (w.ok) {
            const at = w.d.qty;
            supNote = ` · Supplies +${fmtNum(n)} (${sup.name})`;
            // Undo lowers the supply again, unless its amount was changed in the meantime
            more = async () => {
              if (this._supQty(sup.uid) !== at) return " · Supplies Left As Is (Changed Since)";
              const w2 = await this._supWrite(sup.uid, { qty: Math.max(0, +(at - n).toFixed(3)) });
              return w2.ok ? ` · Supplies −${fmtNum(n)}` : ` · ⚠️ Supplies Not Lowered: ${w2.error}`;
            };
          } else supNote = ` · ⚠️ Supplies Not Changed: ${w.error}`;
        } else if (res.ok && wantSup) supNote = ` · ⚠️ Not added to Supplies: no supply matches "${what}"`;
        s.busy = null;
        this._niceDate = true;
        if (res.ok && res.id) this._toastUndo(`✅ Logged: ${res.summary}${res.note ? ` · ${noteTxt(res.note)}` : ""}${supNote}`, F_LOG, res.id, more);
        else if (res.ok) this._toast(`✅ Logged: ${res.summary}${res.note ? ` · ${noteTxt(res.note)}` : ""}${supNote}`);
        else this._toast(this._failTxt(res.error));
        this._niceDate = false;
        if (res.ok) { s.bsup = false; s.bsupName = ""; s.bsupTouched = false; }
        this._render();
        return !!res.ok;
      },
    };
  }
  // earlier values of a log field (platform / seller), newest first, for the form's suggestions
  _moneyWords(k) {
    const seen = new Set(), out = [];
    this._items(F_LOG).map((it) => parse(it.description) || {}).filter((d) => d[k]).sort((a, b) => (b.sortKey || 0) - (a.sortKey || 0))
      .forEach((d) => { const v = String(d[k]).trim(), key = v.toLowerCase(); if (v && !seen.has(key)) { seen.add(key); out.push(v); } });
    return out;
  }
  // platforms used before (sales and purchases), then the common names not used yet
  // the category of the newest entry of these types with that name (case and spacing ignored) or, without a name, for that tank
  _lastCat(types, tankId, what) {
    const key = window.ARC.MONEY.fold(String(what || "").trim().replace(/\s+/g, " "));
    if (!key && !tankId) return "";
    const hit = (this._model().logs || []).filter((l) => types.includes(l._d.type) && l._d.cat && (key ? window.ARC.MONEY.fold(String(l._d.what || "").trim().replace(/\s+/g, " ")) === key : l._d.tankId === tankId))
      .sort((a, b) => (b._d.sortKey || 0) - (a._d.sortKey || 0))[0];
    return hit ? hit._d.cat : "";
  }
  _moneyPlatforms() {
    const used = this._moneyWords("platform"), seen = new Set(used.map((x) => x.toLowerCase()));
    return used.concat(window.ARC.MONEY.PLATFORMS.filter((x) => !seen.has(x.toLowerCase())));
  }
  _saleCfg(activeTanks) {
    return {
      hasTrade: false,
      cats: CATS,
      forLabel: "Tank",
      forItems: activeTanks.slice().sort((a, b) => a.name.localeCompare(b.name)).map((x) => [x.id, x.name]),
      whatPh: "e.g. Blue Dreams, API kit",
      // the category of the last sale of that name, else of the tank's last sale, else from the name and the tank's group
      catFor: (id, what) => this._lastCat(["sale"], "", what) || this._lastCat(["sale"], id, "") || catFor(activeTanks.find((x) => x.id === id), what),
      fees: true,
      // What: the names already used in Money (the tank's own first)
      whatNames: (id) => { const m = this._model().money; return this._moneyNames(id, m.moneySales, m.moneySpends); },
      whatOptions: (id) => ((activeTanks.find((x) => x.id === id) || {}).livestock || []).map((x) => x.name),
      // Platform (optional): where it was sold, offered from earlier sales and the common names (saved as `platform`)
      platforms: () => this._moneyPlatforms(),
      onSubmit: async ({ what, isNew, qty, price, buyer, cat, forVal, note, date, platform, fee }) => {
        if (!what) { this._refuse("Say What You Sold"); return false; }
        if (qty === 0) { this._refuse("How Many Must Be At Least 1"); return false; }
        const over = isNew || (date && date !== todayStr()) ? "" : this._overCount(activeTanks.find((x) => x.id === forVal), what, qty); if (over) { this._toast(over); return false; }
        const d = { type: "sale", price, cat };
        if (isNew) d.as_new = true;
        if (forVal) d.tank = forVal;
        if (what) d.what = what;
        if (qty != null) d.count = qty;
        if (buyer) d.buyer = buyer;
        if (platform || fee) d.extra = { ...(platform ? { platform } : {}), ...(fee ? { fee } : {}) };
        if (note) d.note = note;
        if (date && date !== todayStr()) d.date = date;
        return this._niceLog(() => this._logVia("fish_log", d, "sale", F_LOG, isNew ? "" : this._countNote(activeTanks.find((x) => x.id === forVal), "sale", what, qty)));
      },
    };
  }
  // Volume and Dimensions, both optional. An older free-text size fills them in when it reads plainly; otherwise it is
  // shown (and kept) until they are filled in.
  _sizeHtml(t) {
    const has = ["volume", "dimL", "dimW", "dimH"].some((k) => sizeNum(t[k]) != null);
    const old = !has && t.size ? parseOldSize(t.size) : null;
    const z = { volumeUnit: "gal", dimUnit: "in", ...t, ...(old || {}) };
    const num = (k) => (sizeNum(z[k]) != null ? esc(fmtNum(z[k])) : "");
    const sel = (id, list, cur) => list.length === 1 ? `<span class="unitfix" id="ed_${id}u">${list[0]}</span>` : `<select id="ed_${id}" aria-label="${id === "volumeUnit" ? "Volume Unit" : "Dimension Unit"}">${list.map((u) => `<option value="${u}" ${u === cur ? "selected" : ""}>${u}</option>`).join("")}</select>`;
    const dim = (k, ph, name) => `<input id="ed_${k}" inputmode="decimal" placeholder="${ph}" aria-label="${name}" value="${num(k)}">`;
    return `<div class="esec"><div class="elabel">Size (Optional)</div><label>Volume<span class="inu"><input id="ed_volume" inputmode="decimal" value="${num("volume")}">${sel("volumeUnit", VOL_UNITS, z.volumeUnit)}</span></label>
      <label>Dimensions (L × W × H)</label><div class="dims">${dim("dimL", "L", "Length")}${dim("dimW", "W", "Width")}${dim("dimH", "H", "Height")}${sel("dimUnit", DIM_UNITS, z.dimUnit)}</div>
      <div class="muted small" id="ed_volcalc"></div>${!has && !old && t.size ? `<div class="muted small">Size Before: ${esc(t.size)} (kept until Volume or Dimensions are filled in)</div>` : ""}</div>`;
  }
  // the volume the typed dimensions make, in the volume unit picked; "Use" puts it in Volume (shown unless Volume already matches)
  _volHint() {
    const r = this.shadowRoot, box = r.getElementById("ed_volcalc"); if (!box) return;
    const v = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim().replace(/,/g, "") : "");
    // a standard size with no length and width typed: its footprint shown as the boxes' placeholders (used for top offs only)
    const sf = stdFoot({ volume: v("ed_volume"), volumeUnit: v("ed_volumeUnit") || "gal", dimL: v("ed_dimL"), dimW: v("ed_dimW"), size: ((this._model().tanks || []).find((x) => x.uid === this._state.editing) || {}).size }, v("ed_name")), sb0 = r.getElementById("ed_stdfoot");
    [["dimL", "L", "l"], ["dimW", "W", "w"], ["dimH", "H", "h"]].forEach(([k, ph, f]) => { const el = r.getElementById(`ed_${k}`); if (el) el.placeholder = sf ? String(sf[f]) : ph; });
    let sb = sb0; if (!sb && sf) { sb = document.createElement("div"); sb.className = "muted small"; sb.id = "ed_stdfoot"; box.after(sb); } // (only once a size is assumed)
    if (sb) sb.textContent = sf ? `Assumed Standard ${sf.gal} Gal${/Long/.test(sf.std) ? " Long" : ""}: ${sf.l} × ${sf.w} × ${sf.h} In. Type your own to change it.` : "";
    const vu = v("ed_volumeUnit") || "gal", calc = calcVol(v("ed_dimL"), v("ed_dimW"), v("ed_dimH"), v("ed_dimUnit") || "in", vu);
    // Use: whenever Volume is empty or differs from it (to one decimal)
    const same = calc != null && v("ed_volume") !== "" && Math.abs(+v("ed_volume") - +calc.toFixed(1)) < 0.05;
    // which one is saved when both are there (D9): a typed Volume always wins; with Volume empty the dimensions' volume is used
    const which = same ? "" : v("ed_volume") !== "" ? ` · Saved: Your Volume (${esc(oneDec(+v("ed_volume")))} ${esc(vu)})` : " · Used As The Volume";
    const html = calc == null ? "" : `≈ ${esc(oneDec(calc))} ${esc(vu)} From Dimensions${which}${same ? "" : ` <button class="link" id="ed_usevol">Use</button>`}`;
    // unchanged: leave the button in place (a "change" on leaving a box would otherwise swap it out from under the tap)
    if (box.dataset.html === html) return;
    box.dataset.html = html; box.innerHTML = html;
    r.getElementById("ed_usevol")?.addEventListener("click", () => { const el = r.getElementById("ed_volume"); if (el) el.value = String(+calc.toFixed(1)); this._volHint(); });
  }
  // Edit Tank's Plants section. The list being edited lives in the hidden #ed_plants2 (JSON, "null" = no list yet), so it is
  // kept across a redraw with the other editor rows (.erows); its state is on #rows_pl.
  _plantsEdHtml(t, isNew) {
    const raw = isNew ? {} : parse((this._items(F_TANKS).find((x) => x.uid === t.uid) || {}).description);
    const list = Array.isArray(raw.plants2) ? cleanPlants(raw.plants2) : null;
    const st = { tank: isNew ? "" : txt(raw.id || t.id), note: isNew ? "" : txt(raw.plants), saved: (list || []).map((p) => p.id), open: "", skip: "" };
    return `<div class="esec"><div class="elabel">Plants</div>${this._pgLightEdHtml(raw)}<div class="erows plrows" id="rows_pl" data-tank="${esc(st.tank)}" data-note="${esc(st.note)}" data-saved="${esc(JSON.stringify(st.saved))}" data-plcur="" data-skip=""><input type="hidden" id="ed_plants2" value="${esc(JSON.stringify(list))}"><div id="pl_body">${this._plBodyHtml(list, st)}</div></div></div>`;
  }
  _plState() {
    const r = this.shadowRoot, box = r.getElementById("rows_pl"), hid = r.getElementById("ed_plants2"); if (!box || !hid) return null;
    let list = null, saved = [];
    try { list = JSON.parse(hid.value); } catch (e) { list = null; }
    try { saved = JSON.parse(box.dataset.saved || "[]"); } catch (e) { saved = []; }
    return { box, list: Array.isArray(list) ? list : null, tank: box.dataset.tank || "", note: box.dataset.note || "", saved: Array.isArray(saved) ? saved : [], open: box.dataset.plcur || "", skip: box.dataset.skip || "" };
  }
  _plPut(st, list) {
    const hid = this.shadowRoot.getElementById("ed_plants2"); if (hid) hid.value = JSON.stringify(list);
    st.list = list;
    const body = this.shadowRoot.getElementById("pl_body"); if (body) body.innerHTML = this._plBodyHtml(list, st);
    this._phFill();
  }
  _plBodyHtml(list, st) {
    // first time: the old Plants note read as a list, shown for review (nothing is saved until Save)
    const found = !list && st.note && st.skip !== "1" ? parsePlantNote(st.note) : [];
    if (found.length) {
      const n = found.length;
      return `<div class="plreview" role="group" aria-labelledby="pl_rvt"><div class="elabel" id="pl_rvt">Found ${n} Plant${n === 1 ? "" : "s"} In Your Notes: Check Them</div><div class="muted small">Read from your Plants note (the note is kept). Tap Use These, then change any of them. Nothing is saved until you tap Save.</div>
        ${found.map((p) => `<div class="kv"><span>${esc(p.name)}${p.note ? `<br><span class="muted small">${esc(p.note)}</span>` : ""}${plWhere(p) ? `<br><span class="muted small">${esc(plWhere(p))}</span>` : ""}</span><span>${plMini(p.cells)}</span></div>`).join("")}
        <div class="row2"><button type="button" class="primary alt" id="pl_skip">Start Empty</button><button type="button" class="primary" id="pl_use">Use These ${n}</button></div></div>`;
    }
    const all = list || [], act = all.filter((p) => !p.gone), gone = all.filter((p) => p.gone);
    return `${act.length ? act.map((p) => this._plRowHtml(p, st)).join("") : `<div class="muted small">No plants listed yet.</div>`}
      <button type="button" class="qb addrow" id="pl_add">+ Add Plant</button>
      ${gone.length ? `<div class="muted small" style="margin-top:8px">Removed</div>${gone.map((p) => `<div class="kv"><span>${esc(p.name)}</span><span><button type="button" class="link" data-plundo="${esc(p.id)}">↩️ Restore</button></span></div>`).join("")}` : ""}`;
  }
  _plRowHtml(p, st) {
    const th = st.tank && (st.saved || []).includes(p.id) ? this._phThumb(this._P().plantKey(st.tank, p.id), "", p.name || "Plant") : "";
    return st.open === p.id ? this._plEditorHtml(p, st)
      : `<div class="plrw">${th}<button type="button" class="plrow" data-plopen="${esc(p.id)}" aria-label="Edit ${esc(p.name || "Plant")}"><span class="pln">${p.name ? esc(p.name) : `<span class="muted">No Name Yet</span>`}</span>${plMini(p.cells)}<span class="muted small plt">${esc(plTagsTxt(p))}</span></button></div>`;
  }
  // opening / closing a row redraws only the rows that change (a whole redraw is slow on a long list); else _plPut
  _plSwap(st, list, ids) {
    const r = this.shadowRoot, body = r.getElementById("pl_body"), at = r.getElementById("pl_add");
    if (!body || !at || !body.querySelector("[data-plopen], .pled")) { this._plPut(st, list); return; }
    r.getElementById("ed_plants2").value = JSON.stringify(list); st.list = list;
    const tpl = r.ownerDocument.createElement("template");
    for (const id of ids) {
      if (!id) continue;
      const p = list.find((x) => x.id === id && !x.gone);
      const el = [...body.querySelectorAll(".pled, [data-plopen]")].find((x) => (x.dataset.pl || x.dataset.plopen) === id);
      const box = el && (el.closest(".plrw") || el); // a row is its thumbnail + button
      if (!p) { if (box) box.remove(); continue; }
      tpl.innerHTML = this._plRowHtml(p, st); const nu = tpl.content.firstElementChild;
      if (box) box.replaceWith(nu); else at.before(nu);
    }
    if (this._phFill) this._phFill();
  }
  _plEditorHtml(p, st) {
    const cells = Array.isArray(p.cells) ? p.cells : [], tags = Array.isArray(p.tags) ? p.tags : [];
    return `<div class="pled" data-pl="${esc(p.id)}">
      <label>Name<input id="pl_name" maxlength="200" value="${esc(p.name || "")}" placeholder="e.g. Rotala 'Blood Red', or Unknown: red stem"></label>${this._pg() ? `<div class="pgline" id="pl_pg">${this._pgEdLineHtml(p)}</div>` : ""}
      <div class="elabel" style="margin-top:8px">Where It Grows</div>
      <div class="plgrid" role="group" aria-label="Where It Grows, Back Of The Tank At The Top">${PL_CELLS.map((c) => `<button type="button" class="plc${cells.includes(c) ? " on" : ""}" data-plcell="${c}" aria-pressed="${cells.includes(c)}" aria-label="${PL_CELL_NAME[c]}">${cells.includes(c) ? "✓" : ""}</button>`).join("")}</div>
      <div class="muted small">Seen from above, back of the tank at the top. Tap every spot it grows.</div>
      <div class="seg wrap" role="group" aria-label="Tags">${PL_TAGS.map(([k, n]) => `<button type="button" class="segb${tags.includes(k) ? " on" : ""}" data-pltag="${k}" aria-pressed="${tags.includes(k)}">${n}</button>`).join("")}</div>
      <label>Note<input id="pl_note" value="${esc(p.note || "")}" placeholder="e.g. from the club auction"></label>
      <div class="plbar">${st.tank && (st.saved || []).includes(p.id) ? `${this._phThumb(this._P().plantKey(st.tank, p.id), "", p.name || "Plant")}<button type="button" class="phbtn" data-photo="${esc(this._P().plantKey(st.tank, p.id))}" aria-label="Add Photo: ${esc(p.name || "This Plant")}">📷</button>` : `<span class="muted small">Save To Add Photos</span>`}<button type="button" class="link danger" id="pl_rm">Remove</button><button type="button" class="primary" id="pl_done">Done</button></div>
    </div>`;
  }
  // taps in the Plants section: they change the list being edited (saved with Edit Tank's Save)
  _plClick(e) {
    const el = e.target.closest("[data-plopen], [data-plcell], [data-pltag], [data-plundo], #pl_add, #pl_done, #pl_rm, #pl_use, #pl_skip");
    if (!el || !el.closest("#rows_pl")) return;
    const r = this.shadowRoot, st = this._plState(); if (!st) return;
    const list = (st.list || []).map((p) => ({ ...p, cells: Array.isArray(p.cells) ? [...p.cells] : [], tags: Array.isArray(p.tags) ? [...p.tags] : [] }));
    const cur = list.find((p) => p.id === st.open);
    const open = (id) => { st.box.dataset.plcur = id; st.open = id; };
    const named = () => { if (cur && !String(cur.name || "").trim()) { this._refuse("Give The Plant A Name"); r.getElementById("pl_name")?.focus(); return false; } return true; };
    if (el.id === "pl_use") { const found = parsePlantNote(st.note); this._plPut(st, found); this._toast(`${found.length} plant${found.length === 1 ? "" : "s"} listed. Check them, then save.`); return; }
    if (el.id === "pl_skip") { st.box.dataset.skip = "1"; st.skip = "1"; this._plPut(st, []); this._toast("Starting with an empty plant list. Your Plants note is kept."); return; }
    if (el.id === "pl_add") {
      if (!named()) return;
      const p = { id: plantId(), name: "", cells: [], tags: [], added: todayStr() };
      list.push(p); open(p.id); this._plSwap(st, list, [cur && cur.id, p.id]); r.getElementById("pl_name")?.focus(); return;
    }
    if (el.dataset.plopen) { if (!named()) return; open(el.dataset.plopen); this._plSwap(st, list, [cur && cur.id, el.dataset.plopen]); r.getElementById("pl_name")?.focus(); return; }
    if (el.id === "pl_done") { if (!named()) return; open(""); this._plSwap(st, list, [cur && cur.id]); if (cur) [...r.querySelectorAll("[data-plopen]")].find((b) => b.dataset.plopen === cur.id)?.focus(); return; }
    if (el.id === "pl_rm") {
      if (!cur) return;
      // a plant that was saved is kept, marked removed (its history stays); one added just now simply goes
      const next = st.saved.includes(cur.id) ? list.map((p) => (p === cur ? { ...p, gone: todayStr() } : p)) : list.filter((p) => p !== cur);
      open(""); this._plPut(st, next); this._toast(`Removed ${cur.name.trim() || "The Plant"} (Saved When You Tap Save)`); return;
    }
    if (el.dataset.plundo) {
      const p = list.find((x) => x.id === el.dataset.plundo); if (!p) return;
      delete p.gone; this._plPut(st, list); this._toast(`Restored ${p.name} (Saved When You Tap Save)`); return;
    }
    if (cur && (el.dataset.plcell || el.dataset.pltag)) {
      const [k, v] = el.dataset.plcell ? ["cells", el.dataset.plcell] : ["tags", el.dataset.pltag];
      cur[k] = cur[k].includes(v) ? cur[k].filter((x) => x !== v) : [...cur[k], v];
      if (k === "cells") cur.cells = PL_CELLS.filter((c) => cur.cells.includes(c));
      // only this button changes (redrawing every row is slow on a long list)
      r.getElementById("ed_plants2").value = JSON.stringify(list);
      const on = cur[k].includes(v); el.classList.toggle("on", on); el.setAttribute("aria-pressed", String(on));
      if (el.dataset.plcell) el.textContent = on ? "✓" : "";
    }
  }
  _plInput(e) {
    const el = e.target; if (!el || !["pl_name", "pl_note"].includes(el.id)) return;
    const st = this._plState(); if (!st || !st.list) return;
    const p = st.list.find((x) => x.id === st.open); if (!p) return;
    if (el.id === "pl_name") p.name = el.value; else p.note = el.value;
    this.shadowRoot.getElementById("ed_plants2").value = JSON.stringify(st.list);
  }
  // the tank popup's Tank Map: the 3×3 grid with the plants in each cell, a strip per tag, and the Removed list
  _tankMapHtml(t) {
    const s = this._state;
    if (!Array.isArray(t.plants2)) {
      if (!this._plNoteN || this._plNoteN[0] !== t.plants) this._plNoteN = [t.plants, t.plants && !t.archived ? parsePlantNote(t.plants).length : 0];
      const n = t.archived ? 0 : this._plNoteN[1];
      if (!n) return t.archived ? "" : `${this._sect("Plants")}${this._onbEmpty("No Plants Listed. Add them to see where each one grows.", `<button class="primary alt small" data-onbfix="plants">🌱 Add Plants</button>`)}`;
      return n ? `${this._sect("Tank Map")}<div class="muted small">Your Plants note lists ${n} plant${n === 1 ? "" : "s"}. Check them once to see them on a map of the tank.</div><button class="primary alt wide" id="plreview">🌱 Check ${n} Plant${n === 1 ? "" : "s"} From Your Notes</button>` : "";
    }
    const act = t.plants2.filter((p) => !p.gone), gone = t.plants2.filter((p) => p.gone);
    if (!act.length && !gone.length) return "";
    const nm = (p) => `<button type="button" class="plname${s.plHist === p.id ? " on" : ""}" data-plhist="${esc(p.id)}" aria-expanded="${s.plHist === p.id}">${esc(p.name)}</button>`;
    const grid = act.some((p) => p.cells.length) ? `<div class="plmap" role="group" aria-label="Tank Map, Seen From Above">${PL_CELLS.map((c) => `<div class="plcell"><span class="plcl">${PL_CELL_NAME[c]}</span>${act.filter((p) => p.cells.includes(c)).map(nm).join("")}</div>`).join("")}</div><div class="muted small">Seen from above, back of the tank at the top</div>` : "";
    const strip = (label, xs) => (xs.length ? `<div class="plstrip"><span class="plcl">${label}</span>${xs.map(nm).join("")}</div>` : "");
    const strips = PL_TAGS.map(([k, n]) => strip(n, act.filter((p) => p.tags.includes(k)))).join("") + strip("Not Placed Yet", act.filter((p) => !p.cells.length && !p.tags.length));
    const hp = s.plHist && t.plants2.find((p) => p.id === s.plHist);
    const goneHtml = gone.length ? `<div class="muted small" style="margin-top:8px">Removed</div>${gone.map((p) => `<div class="kv"><span>${nm(p)} <span class="muted small">${realDate(p.gone) ? `Removed ${esc(prettyShort(p.gone))}` : "Removed"}</span></span><span><button type="button" class="link" data-plrestore="${esc(p.id)}" ${s.busy ? "disabled" : ""}>↩️ Restore</button></span></div>`).join("")}` : "";
    return `${this._sect("Tank Map")}${grid}${strips}${act.length ? "" : t.archived ? `<div class="muted small">No Plants In The Tank Now</div>` : this._onbEmpty("No Plants In The Tank Now", `<button class="primary alt small" data-onbfix="plants">🌱 Add Plants</button>`)}${hp ? this._plHistHtml(t, hp) : ""}${goneHtml}${this._pgTipsHtml(t)}`;
  }
  // a plant's history: when it was added and its trims (linked by its id, or an id merged into it, so a rename keeps them;
  // older trims with no ids by its name or any name it had before, `names`)
  _plHistHtml(t, p) {
    const ids = new Set([p.id, ...(Array.isArray(p.ids) ? p.ids : [])].map(String));
    const keys = new Set([p.name, ...(Array.isArray(p.names) ? p.names : [])].map(plKey).filter(Boolean));
    const byName = (w) => keys.has(plKey(w)) || String(w || "").split(",").some((x) => keys.has(plKey(x)));
    const trims = t.logs.filter((l) => l._d.type === "trim" && (Array.isArray(l._d.plantIds) ? l._d.plantIds.some((id) => ids.has(String(id))) : byName(l._d.what))).slice().reverse();
    const pk = this._P().plantKey(t.id, p.id);
    return `<div class="plhist" role="region" aria-label="History Of ${esc(p.name)}"><div class="plhh"><span>${this._phThumb(pk, "", p.name)}<b>${esc(p.name)}</b></span><span>${p.gone ? "" : this._phBtn(pk, p.name)} <button type="button" class="link" id="plhistclose">Close</button></span></div>
      <div class="kv"><span>Where</span><span>${esc(plWhere(p)) || `<span class="muted">Not Placed Yet</span>`}</span></div>
      <div class="kv"><span>Added</span><span>${p.added ? esc(pretty(p.added)) : `<span class="muted">Not Recorded</span>`}</span></div>
      ${p.gone ? `<div class="kv"><span>Removed</span><span>${realDate(p.gone) ? esc(pretty(p.gone)) : "Yes"}</span></div>` : ""}
      ${p.note ? `<div class="kv"><span>Note</span><span>${esc(p.note)}</span></div>` : ""}
      <div class="kv"><span>Trims</span><span>${trims.length ? `${trims.length} · Last ${esc(trims[0]._d.date ? pretty(trims[0]._d.date) : "(No Date)")}` : "None Logged Yet"}</span></div>
      ${trims.slice(0, 20).map((l) => `<div class="kv small"><span>${esc(l._d.date ? pretty(l._d.date) : "No Date")}</span><span>${esc([l._d.what, l._d.note].filter(Boolean).join(" · "))}</span></div>`).join("")}${this._pgHistHtml(t, p)}</div>`;
  }
  // Restore in the tank popup's Removed list: saves at once
  async _plRestore(t, id) {
    const s = this._state; if (s.busy) return;
    const raw = parse((this._items(F_TANKS).find((x) => x.uid === t.uid) || {}).description);
    const arr = Array.isArray(raw.plants2) ? raw.plants2 : [];
    const p = arr.find((x) => x && typeof x === "object" && String(x.id) === String(id));
    if (!p || !p.gone) { this._refuse("That Plant Isn't In The Removed List Any More"); return; }
    if (arr.some((x) => x && typeof x === "object" && x !== p && !x.gone && plKey(x.name) === plKey(p.name))) { this._refuse(`${txt(p.name)} Is Already In The Plant List`); return; }
    const next = arr.map((x) => (x === p ? (({ gone, ...keep }) => ({ ...keep, upd: Date.now() }))(x) : x));
    s.busy = t.uid; this._render();
    const res = await this._script("fish_tank_update", { tank: t.id, changes: { plants2: next } });
    s.busy = null;
    this._toast(res.ok ? `✅ Restored ${txt(p.name)}` : `⚠️ Not Saved: ${res.error}`);
    this._render();
  }
  // Test Timer (test852): on the Water Test form, 1 / 3 / 5 minute countdowns for a liquid test kit's wait. Kept in
  // _state.testTimer {end, mins} (ms), so a redraw or the app coming back to the front shows the right time left; one
  // ticker for the card; Time's Up toasts (and buzzes where the phone can) even if the form was closed.
  _testTimerHtml() {
    const tt = this._state.testTimer, left = tt ? Math.max(0, Math.ceil((tt.end - Date.now()) / 1000)) : 0;
    if (tt && left > 0) return `<span class="ttleft" id="ttleft" role="timer" aria-live="off" style="font-weight:700;font-variant-numeric:tabular-nums;min-width:4.5em">⏱️ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}</span><button type="button" class="qb" id="ttstop">Stop Timer</button>`;
    return `<span class="muted small">Test Timer</span>${[1, 3, 5].map((m) => `<button type="button" class="qb" data-ttmin="${m}">${m} Min</button>`).join("")}`;
  }
  _testTimer(mins) {
    const s = this._state;
    if (!mins) { if (s.testTimer) { s.testTimer = null; this._toast("Timer Stopped"); } }
    else { s.testTimer = { end: Date.now() + mins * 60000, mins }; this._toast(`⏱️ Timer Started: ${mins} Min`); }
    this._testTimerTick();
  }
  _testTimerTick() {
    const box = () => this.shadowRoot && this.shadowRoot.getElementById("ttimer");
    const draw = () => { const b = box(); if (b) b.innerHTML = this._testTimerHtml(); };
    draw();
    if (!this._state.testTimer) { if (this._ttIv) { clearInterval(this._ttIv); this._ttIv = null; } return; }
    if (this._ttIv) return;
    this._ttIv = setInterval(() => {
      const tt = this._state.testTimer;
      if (!tt || !this.isConnected) { clearInterval(this._ttIv); this._ttIv = null; return; }
      if (Date.now() >= tt.end) {
        this._state.testTimer = null; clearInterval(this._ttIv); this._ttIv = null; draw();
        this._toast(`⏱️ Time's Up: Read Your Test (${tt.mins} Min)`);
        try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) { /* no buzz */ }
        return;
      }
      const l = this.shadowRoot && this.shadowRoot.getElementById("ttleft");
      if (l) { const left = Math.max(0, Math.ceil((tt.end - Date.now()) / 1000)); l.textContent = `⏱️ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; } else draw();
    }, 1000);
  }
  // Water Preset's "Same As Another Tank" group (test851): every other tank that tracks water values, so a custom value
  // (Copper, Silicate…) or hand-typed targets go to a second tank without typing them again
  _wpCopyOpts(t) {
    const others = this._model().tanks.filter((x) => x.uid !== (t && t.uid) && Array.isArray(x.waterParams) && x.waterParams.length);
    if (!others.length) return "";
    return `<optgroup label="Same As Another Tank">${others.map((x) => `<option value="tank:${esc(x.uid)}">${esc(titleName(x.name))} (${x.waterParams.length} Value${x.waterParams.length === 1 ? "" : "s"})</option>`).join("")}</optgroup>`;
  }
  _editTankHtml(t, isNew = false) {
    const v = (k) => esc(t[k] ?? "");
    // a schedule saved as text that can't be read ("10,5", "-7") is shown under its box, as an old size is (R6): the box
    // shows what the tank uses, and the saved text is kept until that box is changed
    const raw0 = isNew ? {} : parse((this._items(F_TANKS).find((x) => x.uid === t.uid) || {}).description) || {};
    if (typeof raw0.started === "string" && raw0.started !== t.started) t = { ...t, started: raw0.started }; // (the box shows the start as saved)
    const bef = (k) => { const x = raw0[k]; if (x == null || x === "" || String(x).trim() === "0" || (oldDays(x) != null && oldDays(x) > 0)) return ""; return `<div class="muted small">Saved Before: ${esc(typeof x === "object" ? JSON.stringify(x) : String(x))} (Can't Be Read; Kept Until You Change This Box)</div>`; };
    // a Started saved as text that isn't a day: what it is read as, under the box (R7)
    const startBef = () => { const x = raw0.started; if (typeof x !== "string" || !x.trim() || realDate(x) || oldDate(x)) return ""; const y = startApprox(x); return `<div class="muted small">Saved Before: ${esc(x)} (${y ? `Schedules Count From ${esc(window.ARC.prettyY(y))}` : "Can't Be Read As A Date; Schedules Count From The First Entry"}; Kept Until You Change This Box)</div>`; };
    const inp = (id, label, ph) => `<label>${label}<input id="ed_${id}" maxlength="200" value="${v(id)}" placeholder="${esc(ph || "")}"></label>`;
    const ta = (id, label, rows) => `<label>${label}<textarea id="ed_${id}" rows="${rows || 3}">${v(id)}</textarea></label>`;
    const oldPl = !isNew && Array.isArray(t.plants2) && String(t.plants || "").trim() !== ""; // the old free-text Plants note, once there is a plant list
    // (the app: the same boxes, grouped into sections that open and close; which are open is kept while the form is)
    if (this._app()) {
      const s = this._state, key = isNew ? "new" : t.uid;
      if (s.edOpenFor !== key) { s.edOpenFor = key; s.edOpen = isNew ? { basics: true, schedule: true, livestock: true } : { basics: true }; }
      const sec = (k, title, html) => `<details class="esect" data-esec="${k}" ${s.edOpen[k] ? "open" : ""}><summary>${title}</summary><div class="esbody">${html}</div></details>`;
      return `<div class="overlay" id="ov"><div class="modal${isNew ? " newtank" : ""}" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${isNew ? "Add A Tank" : `Edit ${esc(t.name)}`}</div><button class="primary small edtop" id="edsave2" ${this._state.busy === "tank" ? "disabled" : ""}>Save</button><button class="x" id="close" aria-label="Close">✕</button></div>
      ${sec("basics", "Basics", `
      ${inp("name", "Name")}
      <label>Group<select id="ed_group">${F_GROUPS.map((g) => `<option value="${g}" ${g === (t.group || "Other") ? "selected" : ""}>${window.ARC.showLabel ? window.ARC.showLabel(g) : g}</option>`).join("")}</select></label>
      <label class="chk"><input type="checkbox" id="ed_planned" ${t.planned || (isNew && this._state.newPlanned) ? "checked" : ""}> Planned (Not Set Up Yet)</label>
      ${isNew && this._cycAddHtml ? this._cycAddHtml() : ""}
      ${this._sizeHtml(t)}
      <div id="ed_lineWrap" ${t.group === "Shrimp" || String(t.line || "").trim() ? "" : "hidden"}>${inp("line", "Strain / Line")}</div><div class="row2">${!t.started || /^\d{4}-\d{2}-\d{2}$/.test(t.started) ? `<label>Started<input id="ed_started" type="date" value="${v("started")}"></label>` : inp("started", "Started")}${inp("startedNote", "Start Note")}</div>${startBef()}
      `)}
      ${sec("schedule", "Schedules", `
      ${window.ARC && window.ARC.APP && !window.ARC.LOOK ? `<div class="muted small" id="ed_remhint">${this._pro() ? "Due tasks show on Today. For phone notifications, turn on More → Phone Reminders." : "Due tasks show on Today. Phone Reminders in More send a daily summary."}</div>` : ""}
      ${isNew ? `<div class="esec" id="wcq"><div class="elabel">Water Change Reminders?</div><div class="quick"><button type="button" class="qb segb ${this._state.wcPick === 7 ? "on" : ""}" id="wcq7" aria-pressed="${this._state.wcPick === 7}">🔔 Remind Me Every 7 Days</button><button type="button" class="qb segb ${this._state.wcPick === 0 ? "on" : ""}" id="wcq0" aria-pressed="${this._state.wcPick === 0}">📋 Just Track</button></div></div>` : ""}
      <label>Water Change Every (Days)<input id="ed_wcDays" inputmode="numeric" placeholder="Off" value="${v("wcDays")}"></label>${bef("wcDays")}
      <label>Test Every (Days)<input id="ed_testDays" inputmode="numeric" placeholder="Off" value="${v("testDays")}"></label>${bef("testDays")}
      <label>Top Off Every (Days)<input id="ed_topDays" inputmode="numeric" placeholder="Off" value="${+t.topDays > 0 ? esc(t.topDays) : ""}"></label>${bef("topDays")}
      <div class="row2"><label>Feed Every (Days)<input id="ed_feedDays" inputmode="numeric" placeholder="Off" value="${+t.feedDays > 0 ? esc(t.feedDays) : ""}"></label>${inp("food", "Usual Food", "e.g. pellets")}</div>${bef("feedDays")}
      <div class="esec fastsec"><div class="elabel">Fasting Days</div><div class="days" id="ed_fast">${WDAYS.map((d) => `<label class="day"><input type="checkbox" value="${d}" ${(t.fastDays || []).includes(d) ? "checked" : ""}><span>${d}</span></label>`).join("")}</div></div>
      ${this._maintSet() ? `<label class="chk"><input type="checkbox" id="ed_maintExact" ${t.maintExact === true ? "checked" : ""}> Keep Exact Date</label><div class="muted small">On: this tank's jobs stay on their own dates, not moved to your Maintenance Days.</div>${this._mdLandsHtml(t)}` : ""}
      <label class="chk"><input type="checkbox" id="ed_quarantine" ${t.quarantine === true ? "checked" : ""}> Quarantine Tank</label>
      <label>Quarantine Days<input id="ed_qDays" inputmode="numeric" placeholder="28" value="${+t.qDays > 0 ? esc(t.qDays) : ""}"></label>
      `)}
      ${sec("livestock", "Livestock", `
      ${rowsBlock("ls", "Livestock", t.livestock)}
      `)}
      ${sec("gear", "Equipment", `
      ${rowsBlock("gear", "Equipment To Maintain", t.gear)}
      `)}
      ${sec("water", "Water Targets", `
      ${this._spEdHtml()}
      <label>Water Preset<select id="ed_waterPreset"><option value="">None (No Targets)</option>${WPRESETS.map(([k, n]) => `<option value="${k}" ${k === (t.waterPreset || "") ? "selected" : ""}>${esc(n)}</option>`).join("")}${this._wpCopyOpts(t)}</select></label>
      ${rowsBlock("wp", "Water Values To Track", Array.isArray(t.waterParams) ? t.waterParams : [])}
      `)}
      ${sec("doses", "Regular Doses", `
      ${rowsBlock("dose", "Regular Doses", t.doses || [])}
      `)}
      ${sec("plants", "Plants", `
      ${this._plantsEdHtml(t, isNew)}
      `)}
      <details class="morenotes" ${["stock", "equipment", "lights", "notes", ...(oldPl ? ["plants"] : [])].some((k) => String(t[k] || "").trim()) ? "open" : ""}><summary><span class="mnt"><span>Other Notes</span><span class="mnh">Stock, equipment, lights or anything else</span></span></summary>
      ${ta("stock", "Stock Notes", 2)}${ta("equipment", "Equipment Notes", 2)}${ta("lights", "Lights", 2)}${ta("notes", "Notes", 4)}${oldPl ? ta("plants", "Old Plants Note", 3) + `<div class="muted small">From before the plant list. Change it or clear it; the plant list above is what the tank uses.</div>` : ""}</details>
      <div class="row2 savebar"><button class="primary alt" id="edcancel">Cancel</button><button class="primary" id="edsave" ${this._state.busy === "tank" ? "disabled" : ""}>Save</button></div>
    </div></div>`;
    }
    return `<div class="overlay" id="ov"><div class="modal${isNew ? " newtank" : ""}" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${isNew ? "Add A Tank" : `Edit ${esc(t.name)}`}</div><button class="primary small edtop" id="edsave2" ${this._state.busy === "tank" ? "disabled" : ""}>Save</button><button class="x" id="close" aria-label="Close">✕</button></div>
      ${inp("name", "Name")}
      <label>Group<select id="ed_group">${F_GROUPS.map((g) => `<option value="${g}" ${g === (t.group || "Other") ? "selected" : ""}>${window.ARC.showLabel(g)}</option>`).join("")}</select></label>
      <label class="chk"><input type="checkbox" id="ed_planned" ${t.planned || (isNew && this._state.newPlanned) ? "checked" : ""}> Planned (Not Set Up Yet)</label>
      ${isNew ? `<div class="esec" id="wcq"><div class="elabel">Water Change Reminders?</div><div class="quick"><button type="button" class="qb segb ${this._state.wcPick === 7 ? "on" : ""}" id="wcq7" aria-pressed="${this._state.wcPick === 7}">🔔 Remind Me Every 7 Days</button><button type="button" class="qb segb ${this._state.wcPick === 0 ? "on" : ""}" id="wcq0" aria-pressed="${this._state.wcPick === 0}">📋 Just Track</button></div></div>` : ""}
      <label>Water Change Every (Days)<input id="ed_wcDays" inputmode="numeric" placeholder="Off" value="${v("wcDays")}"></label>${bef("wcDays")}
      <label>Test Every (Days)<input id="ed_testDays" inputmode="numeric" placeholder="Off" value="${v("testDays")}"></label>${bef("testDays")}
      <label>Top Off Every (Days)<input id="ed_topDays" inputmode="numeric" placeholder="Off" value="${+t.topDays > 0 ? esc(t.topDays) : ""}"></label>${bef("topDays")}
      <label class="chk"><input type="checkbox" id="ed_quarantine" ${t.quarantine === true ? "checked" : ""}> Quarantine Tank</label>
      <label>Quarantine Days<input id="ed_qDays" inputmode="numeric" placeholder="28" value="${+t.qDays > 0 ? esc(t.qDays) : ""}"></label>
      ${this._sizeHtml(t)}
      <div id="ed_lineWrap" ${t.group === "Shrimp" || String(t.line || "").trim() ? "" : "hidden"}>${inp("line", "Strain / Line")}</div><div class="row2">${!t.started || /^\d{4}-\d{2}-\d{2}$/.test(t.started) ? `<label>Started<input id="ed_started" type="date" value="${v("started")}"></label>` : inp("started", "Started")}${inp("startedNote", "Start Note")}</div>${startBef()}
      ${rowsBlock("ls", "Livestock", t.livestock)}
      ${rowsBlock("gear", "Equipment To Maintain", t.gear)}
      ${this._spEdHtml()}
      <label>Water Preset<select id="ed_waterPreset"><option value="">None (No Targets)</option>${WPRESETS.map(([k, n]) => `<option value="${k}" ${k === (t.waterPreset || "") ? "selected" : ""}>${esc(n)}</option>`).join("")}${this._wpCopyOpts(t)}</select></label>
      ${rowsBlock("wp", "Water Values To Track", Array.isArray(t.waterParams) ? t.waterParams : [])}
      <div class="row2"><label>Feed Every (Days)<input id="ed_feedDays" inputmode="numeric" placeholder="Off" value="${+t.feedDays > 0 ? esc(t.feedDays) : ""}"></label>${inp("food", "Usual Food", "e.g. pellets")}</div>${bef("feedDays")}
      <div class="esec fastsec"><div class="elabel">Fasting Days</div><div class="days" id="ed_fast">${WDAYS.map((d) => `<label class="day"><input type="checkbox" value="${d}" ${(t.fastDays || []).includes(d) ? "checked" : ""}><span>${d}</span></label>`).join("")}</div></div>
      ${rowsBlock("dose", "Regular Doses", t.doses || [])}
      ${this._plantsEdHtml(t, isNew)}
      <details class="morenotes" ${["stock", "equipment", "lights", "notes", ...(oldPl ? ["plants"] : [])].some((k) => String(t[k] || "").trim()) ? "open" : ""}><summary><span class="mnt"><span>Other Notes</span><span class="mnh">Stock, equipment, lights or anything else</span></span></summary>
      ${ta("stock", "Stock Notes", 2)}${ta("equipment", "Equipment Notes", 2)}${ta("lights", "Lights", 2)}${ta("notes", "Notes", 4)}${oldPl ? ta("plants", "Old Plants Note", 3) + `<div class="muted small">From before the plant list. Change it or clear it; the plant list above is what the tank uses.</div>` : ""}</details>
      <div class="row2 savebar"><button class="primary alt" id="edcancel">Cancel</button><button class="primary" id="edsave" ${this._state.busy === "tank" ? "disabled" : ""}>Save</button></div>
    </div></div>`;
  }
  async _saveTank(t) {
    const r = this.shadowRoot, s = this._state;
    if (s.busy) return; // a second tap while the first save is running
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const fields = {}; ["name", "group", "line", "started", "startedNote", "stock", "equipment", "lights", "notes"].forEach((k) => { fields[k] = g(`ed_${k}`); });
    if (r.getElementById("ed_plants")) fields.plants = g("ed_plants"); // the Old Plants Note (only drawn once the tank has a plant list)
    const rows = (kind) => [...r.querySelectorAll(`#rows_${kind} .erow`)];
    const rv = (row, cls) => { const el = row.querySelector(`.${cls}`); return el ? el.value.trim() : ""; };
    const bad = (x) => { if (x.err) this._toast(x.err); return !!x.err; };
    const rawT = t ? parse((this._items(F_TANKS).find((x) => x.uid === t.uid) || {}).description) : {};
    // a box left as the form drew it keeps what the record has, exactly as saved (Stephen, 26 Dec 2026: an Edit save never
    // deletes or replaces old text, "7 days", "75g", "6.5-7.0", unless the person changed that box; test3150-3158)
    const untouched = (el) => !el || (el.tagName === "SELECT" ? el.selectedIndex === Math.max(0, [...el.options].findIndex((o) => o.defaultSelected)) : el.type === "checkbox" ? el.checked === el.defaultChecked : el.value === el.defaultValue);
    const same = (id) => !!t && untouched(r.getElementById(id));
    const keepRaw = (k) => { if (rawT[k] === undefined) delete fields[k]; else fields[k] = rawT[k]; };
    const keepCount = new Set();
    // Undo or a delete changed this tank after the form opened: saving now would put the old values back
    if (t && String(rawT.updated ?? "") !== String(this._edBase ?? "")) { this._refuse("This tank changed while you were editing. Close it and open it again."); return; }
    const ls = [];
    const startAdds = [], order = [], savedRows = new Set(); // order: every row's name as the form lists them (kept on save)
    for (const row of rows("ls")) {
      let name = titleName(rv(row, "r-name")); const cnt = rv(row, "r-count"); // (saved capitalized: "BN pleco" → "BN Pleco")
      if (!name) { if (cnt) { this._refuse("A Livestock Row Has A Count But No Name"); return; } continue; }
      order.push(name);
      const isNew = !t || !row.dataset.orig; // a row added in this form (a new tank's rows are all new)
      // two rows saved that way before ("Otos" / "otos" from the chat), both left as drawn: kept, never a reason to refuse (R7)
      const asSaved = !isNew && untouched(row.querySelector(".r-name")) && row.dataset.orig === rv(row, "r-name");
      const twin = (x) => nameKey(x.name) === nameKey(name) || x.name.toLowerCase() === name.toLowerCase();
      if (asSaved && ls.some(twin) && ls.filter(twin).every((x) => savedRows.has(x))) name = row.dataset.orig; // (each keeps its exact saved name)
      if (ls.some((x) => twin(x) && !(asSaved && savedRows.has(x) && x.name !== name))) { this._refuse(`"${name}" is in the livestock list twice. Put them on one row.`); return; }
      const c = readNum(cnt, "count", `Count For ${name}`); if (bad(c)) return;
      if (isNew && rv(row, "r-paid") && !(c.v > 0)) { this._refuse(`Paid For ${name} Needs A Count`); return; }
      // a new row with a count (a new tank, or a row added in Edit Tank): logged as Added (with what was paid), the same as
      // a Purchase into the tank, so the price goes to Money. A number changed on a row the tank had stays a Count.
      if (isNew && c.v != null && c.v > 0) {
        const pd = readNum(rv(row, "r-paid"), "money", `Paid For ${name}`); if (bad(pd)) return;
        if (ls.some((x) => x.name === name) || startAdds.some((x) => nameKey(x.name) === nameKey(name))) { this._refuse(`"${name}" is in the livestock list twice. Put them on one row.`); return; }
        startAdds.push({ name, count: c.v, price: pd.v }); continue;
      }
      if (startAdds.some((x) => nameKey(x.name) === nameKey(name))) { this._refuse(`"${name}" is in the livestock list twice. Put them on one row.`); return; }
      // the row keeps its other saved fields (its baseline, `base`), found by the name it had when the form opened
      // a row added in this form (no data-orig) is a new row, even with the name of one removed or renamed here: it never
      // takes another row's fields or history (fresh)
      const was = row.dataset.orig || ""; // a row renamed here is the same row: the script keeps its log history under the new name
      // by the row's own id (data-rid) when it has one, else its exact name: never a near name ("Guppy" isn't the Guppies row)
      const rawLs = (Array.isArray(rawT.livestock) ? rawT.livestock : []).filter((x) => x && typeof x === "object"), rid = row.dataset.rid || "";
      const prev = t && was ? (rid && rawLs.find((x) => x.base && typeof x.base === "object" && String(x.base.rid ?? "") === rid)) || rawLs.find((x) => x.name === was) || rawLs.find((x) => String(x.name ?? "").trim() === was) || null : null;
      const cnt0 = prev && untouched(row.querySelector(".r-count")); // ("12 adults", "lots" stay as saved; no count stays none)
      if (cnt0) keepCount.add(name);
      ls.push(this._spRowOut(row, { ...(prev ? (({ renamedFrom, fresh, ...keep }) => keep)(prev) : {}), name, count: cnt0 ? prev.count : c.v, ...(was && was !== name && t ? { renamedFrom: was } : {}), ...(!was && t ? { fresh: true } : {}), ...(!was && t && r.getElementById("ed_quarantine")?.checked ? { qSince: todayStr() } : {}) })); // a blank count stays null: "not counted"
      if (asSaved) savedRows.add(ls[ls.length - 1]);
    }
    for (const x of ls) if (x.count === undefined) delete x.count; // (a row saved with no count, left as drawn, stays with none)
    // a saved row with no name (the form can't show it) is kept exactly as it was, never removed by a save (R6)
    if (t) for (const x of (Array.isArray(rawT.livestock) ? rawT.livestock : [])) if (x && typeof x === "object" && !txt(x.name).trim()) ls.push(x);
    fields.livestock = ls;
    const gear = [];
    for (const row of rows("gear")) {
      const name = gearName(rv(row, "r-name")), kind = GEAR_KINDS.includes(rv(row, "r-kind")) ? rv(row, "r-kind") : "other", days = rv(row, "r-every");
      if (!name) { if (days) { this._refuse("An Equipment Row Has Days But No Name"); return; } continue; }
      if (gear.some((x) => x.name.toLowerCase() === name.toLowerCase())) { this._refuse(`"${name}" is in the equipment list twice. Give each a different name.`); return; }
      const orig0 = row.dataset.orig || "", rawG = t && orig0 ? (Array.isArray(rawT.equipmentList) ? rawT.equipmentList : []).find((x) => x && typeof x === "object" && String(x.name ?? "").toLowerCase() === orig0.toLowerCase()) : null;
      const keepEv = !!rawG && untouched(row.querySelector(".r-every")), keepKind = !!rawG && untouched(row.querySelector(".r-kind")), keepLast = !!rawG && untouched(row.querySelector(".r-last"));
      const dx = keepEv ? { v: null } : readNum(days, "days", `Days For ${name}`); if (bad(dx)) return;
      // (names are saved capitalized, like livestock and plants: "fx4 canister" → "Fx4 Canister"; a capitals-only change is a
      // rename too, so its Filter Clean entries follow)
      // a renamed row is still the same piece of equipment: it keeps its last-cleaned date
      const orig = (row.dataset.orig || "").toLowerCase();
      const prev = t ? (orig && t.gear.find((x) => x.name.toLowerCase() === orig)) || t.gear.find((x) => x.name.toLowerCase() === name.toLowerCase()) : null;
      // blank = the kind's default, 0 = no schedule; a value that isn't there is left out (never saved as null)
      const every = dx.v != null ? dx.v : GEAR_DAYS[kind], gr = { name, kind };
      if (every != null) gr.every = every;
      // the day a piece was added (a new row: today), so one never cleaned is due `every` days after that, not after the tank's start
      // (one saved in another shape, "12/01/2026" or "abc", stays as saved: R7)
      if (rawG && rawG.added !== undefined) gr.added = rawG.added; else if (prev && realDate(prev.added)) gr.added = prev.added; else if (!prev) gr.added = todayStr();
      // renamed here: its Filter Clean entries take the new name in the same save (where the fish rules run here: app, dashboard)
      if (prev && prev.name !== name && this._hass && (this._hass.local || this._fishLocal("fish_tank_update"))) gr.renamedFrom = prev.name;
      // the button words: saved only when they differ from the defaults for this name and kind (act2 "" = no second button)
      const actBox = row.querySelector(".r-act");
      // both button boxes left as drawn: the words as saved ("Polished" isn't one of the list's words; R7)
      if (actBox && rawG && untouched(actBox) && untouched(row.querySelector(".r-act2"))) { if (rawG.act !== undefined) gr.act = rawG.act; if (rawG.act2 !== undefined) gr.act2 = rawG.act2; }
      else if (actBox && !actBox.dataset.auto) {
        const a = GEAR_ACTS.includes(actBox.value) ? actBox.value : GEAR_ACT_DEFAULT(gr)[0], a2v = (row.querySelector(".r-act2") || {}).value || "";
        const a2 = GEAR_ACTS.includes(a2v) && a2v !== a ? a2v : null, d0 = GEAR_ACT_DEFAULT(gr);
        if (a !== d0[0] || a2 !== d0[1]) { gr.act = a; gr.act2 = a2 || ""; }
      } else if (!actBox && prev) { if (prev.act != null) gr.act = prev.act; if (prev.act2 != null) gr.act2 = prev.act2; }
      // Last Cleaned: as typed (a date up to today), blank = none; a row from an older form without the box keeps its date
      const lastBox = row.querySelector(".r-last");
      if (lastBox && keepLast) { if (rawG.last !== undefined) gr.last = rawG.last; }
      else if (lastBox) {
        const lv = lastBox.value.trim();
        if (lv) { const dx2 = readDate(lv, { label: `Last ${gearActs(gr)[0]} For ${name}`, max: todayStr() }); if (dx2.err) { this._toast(dx2.err); return; } gr.last = dx2.v || lv; }
      } else if (prev && prev.last) gr.last = prev.last;
      // Kind and Every left as drawn: as saved (no kind stays no kind; Every null or "monthly" stays, test3154)
      if (keepKind) { if (rawG.kind !== undefined) gr.kind = rawG.kind; else delete gr.kind; }
      if (keepEv) { if (rawG.every !== undefined) gr.every = rawG.every; else delete gr.every; }
      gear.push(gr);
    }
    fields.equipmentList = gear;
    fields.waterPreset = g("ed_waterPreset");
    if (r.getElementById("ed_plantLight")) fields.plantLight = g("ed_plantLight"); // (Plant Guide: the tank's light for Plant Tips)
    const wps = [];
    for (const row of rows("wp")) {
      const k0 = rv(row, "r-k"), lo = rv(row, "r-lo"), hi = rv(row, "r-hi");
      if (!k0) { if (lo || hi) { this._refuse("Pick Which Water Value A Min/Max Row Is For"); return; } continue; }
      let p;
      if (k0 === "custom") {
        const name = rv(row, "r-cname"); if (!name) { this._refuse("Give The Custom Water Value A Name"); return; }
        // a custom value already saved under this name keeps its key (its past test results use it)
        // (or the row's own saved key, "ph2", while its name is unchanged: R7)
        const rawW = Array.isArray(rawT.waterParams) ? rawT.waterParams : [], own = row.dataset.ri !== "" ? rawW[+row.dataset.ri] : null;
        // (renamed here, R8: the row keeps its own key too, so its readings stay with it; a custom value already saved under the
        // new name on another row keeps that row's key, so two rows never share one)
        const byName = rawW.find((x) => x && x.name === name && /^c_/.test(String(x.k)));
        const had = (own && typeof own.k === "string" && own.k && !WP[own.k] && (txt(own.name) === name || !byName || byName === own) && !row.dataset.fresh ? own : null) || byName;
        // a new name whose key another row still holds (that value was renamed and kept its key, R9) gets a key of its own:
        // "c_copper_2", so the old name is free to use again and the two never share readings
        let k1 = had ? had.k : customKey(name);
        if (!had) { const taken = (k) => rawW.some((x) => x && x.k === k) || WP[k]; for (let n = 2; taken(k1) && n < 100; n++) k1 = `${customKey(name)}_${n}`; }
        p = { k: k1, name, unit: rv(row, "r-cunit") };
      } else p = { k: k0 };
      const nm = wpName(p);
      // the row's saved values (by its key, or a custom value's name), kept for each box left as drawn (test3155)
      const rawP = t && !row.dataset.fresh && untouched(row.querySelector(".r-k")) ? (Array.isArray(rawT.waterParams) ? rawT.waterParams : []).find((x) => x && x.k === p.k) : null;
      if (rawP && k0 === "custom" && untouched(row.querySelector(".r-cunit"))) { if (rawP.unit !== undefined) p.unit = rawP.unit; else delete p.unit; } // (the unit as saved, R8)
      for (const [txtV, w] of [[lo, "Min"], [hi, "Max"]]) {
        const kk = w === "Min" ? "lo" : "hi";
        if (rawP && untouched(row.querySelector(`.r-${kk}`))) { if (rawP[kk] !== undefined) p[kk] = rawP[kk]; continue; }
        if (!txtV) continue;
        const lim0 = WP_RANGE[p.k] ? wpLim(p.k) : null; // (refusals name the value's own range, R6)
        if (/^-/.test(txtV)) { this._refuse(lim0 ? `${w} For ${nm} Must Be ${lim0.map((x) => x.toLocaleString("en-US")).join(" To ")}` : `${w} For ${nm} Can't Be Below 0`); return; }
        const x = readNum(txtV, lim0 ? "big" : "value", `${w} For ${nm}`); if (bad(x)) return;
        if (k0 === "temp" && TU === "C") {
          const keep = (row.querySelector(w === "Min" ? ".r-lo" : ".r-hi") || {}).dataset;
          x.v = keep && keep.f != null && keep.f !== "" && txtV === fmtNum(f2c(keep.f)) ? +keep.f : c2f(x.v);
        }
        // a limit a test can't have (pH Max 34, Temp Min 1.5 °F) is refused, as the test itself would be (test3160)
        const lim = WP_RANGE[p.k];
        if (lim && (x.v < lim[0] || x.v > lim[1])) { const [a, b] = k0 === "temp" && TU === "C" ? [0, 49] : lim; this._refuse(`${w} For ${nm} Must Be ${a.toLocaleString("en-US")} To ${b.toLocaleString("en-US")}`); return; }
        p[kk] = x.v;
      }
      const ri = row.dataset.ri !== "" && !row.dataset.fresh ? +row.dataset.ri : null;
      if (rawP && [...row.querySelectorAll("input,select")].every(untouched)) { if (wps.some(([x]) => x.k === p.k)) { this._refuse(`${nm} Is Listed Twice`); return; } wps.push([rawP, ri]); continue; }
      if (typeof p.lo === "number" && typeof p.hi === "number" && p.lo > p.hi) { this._refuse(`${nm}: Min Is Higher Than Max`); return; }
      if (wps.some(([x]) => x.k === p.k)) { this._refuse(`${nm} Is Listed Twice`); return; }
      wps.push([p, ri]);
    }
    // a saved row with no key (the form can't show it) is kept where it was (R7)
    fields.waterParams = t ? keepHidden(wps, rawT.waterParams, (x) => !(x && typeof x === "object" && typeof x.k === "string" && x.k)) : wps.map(([x]) => x);
    if (same("ed_feedDays")) keepRaw("feedDays");
    else { const fd = readNum(g("ed_feedDays"), "days", "Feed Every (Days)"); if (bad(fd)) return; fields.feedDays = fd.v > 0 ? fd.v : ""; }
    fields.food = g("ed_food");
    fields.fastDays = [...r.querySelectorAll("#ed_fast input:checked")].map((x) => x.value).filter((d) => WDAYS.includes(d));
    const doses = [];
    for (const row of rows("dose")) {
      const what = rv(row, "r-name"), amt = rv(row, "r-amt");
      if (!what) { if (amt) { this._refuse("A Dose Row Has An Amount But No Product"); return; } continue; }
      // a typed amount must be more than 0 (R6); one left as drawn is read as before (an older 0 still saves)
      // the row as saved (R7): kept exactly when nothing in it changed ("2 mL", every "weekly"), else box by box
      const ri = t && row.dataset.ri !== "" ? +row.dataset.ri : null, rawD = ri != null && Array.isArray(rawT.doses) && rawT.doses[ri] && typeof rawT.doses[ri] === "object" ? rawT.doses[ri] : null;
      if (rawD && [...row.querySelectorAll("input,select")].every(untouched)) { doses.push([rawD, ri]); continue; }
      const amt0 = rawD && untouched(row.querySelector(".r-amt")), ev0 = rawD && untouched(row.querySelector(".r-every"));
      const a = amt0 ? { v: null } : readNum(amt, "pos", `Dose Amount For ${what}`); if (bad(a)) return;
      // On These Days: the days ticked (at least one); Every then stays about as often, so an older build doses every N days
      const repWd = rv(row, "r-rep") === "wd", wdTicked = [...row.querySelectorAll(".r-wdd")].filter((c) => c.checked).map((c) => +c.value);
      const wd0 = rawD && untouched(row.querySelector(".r-rep")) && [...row.querySelectorAll(".r-wdd")].every(untouched);
      if (repWd && !wd0 && !wdTicked.length) { this._refuse(`Pick At Least One Day For ${what}`); return; }
      const ev = ev0 || repWd ? { v: null } : readNum(rv(row, "r-every"), "days", `Every (Days) For ${what}`); if (bad(ev)) return;
      // a rate saved by Calculators stays (the row's own, also when it is renamed here; else one saved under this name)
      const was = (rawD && rawD.rate ? rawD : null) || (Array.isArray(rawT.doses) ? rawT.doses : []).find((x) => x && x.rate && nameKey(x.what) === nameKey(what));
      // renamed here (R8): its Dose entries and its Seasonal Schedules rule follow in the same save (where the fish rules run here)
      const renD = rawD && txt(rawD.what).trim() && nameKey(rawD.what) !== nameKey(what) && this._hass && (this._hass.local || this._fishLocal("fish_tank_update")) ? { renamedFrom: txt(rawD.what) } : {};
      doses.push([{ what, ...(amt0 ? (rawD.amount !== undefined ? { amount: rawD.amount } : {}) : a.v != null ? { amount: a.v } : {}), unit: rv(row, "r-unit"), ...(repWd ? (wd0 ? { ...(rawD.every !== undefined ? { every: rawD.every } : {}), weekdays: rawD.weekdays } : { every: Math.max(1, Math.round(7 / wdTicked.length)), weekdays: wdTicked }) : ev0 && !(rawD && wdClean(rawD.weekdays).length) ? (rawD.every !== undefined ? { every: rawD.every } : {}) : ev.v ? { every: ev.v } : {}), ...(was ? { rate: was.rate } : {}), ...renD, ...(rawD ? (realDate(rawD.added) ? { added: rawD.added } : {}) : t ? { added: todayStr() } : {}) }, ri]);
    }
    // two dose rows with one name (a rename onto another dose's name, R9) are refused, as water values are: their histories
    // would merge for good; rows saved twice before (both phones added it) still save
    { const nk = (a) => a.filter((x) => x && typeof x === "object").map((x) => nameKey(x.what)), now0 = nk(doses.map(([x]) => x)), was0 = nk(Array.isArray(rawT.doses) ? rawT.doses : []);
      const dup = now0.find((k, i) => k && now0.indexOf(k) !== i && now0.filter((y) => y === k).length > was0.filter((y) => y === k).length);
      if (dup) { this._refuse(`${doses.find(([x]) => nameKey(x.what) === dup)[0].what} Is Listed Twice`); return; } }
    // a saved dose row with no product (the form can't show it) is kept where it was (R7)
    fields.doses = t ? keepHidden(doses, rawT.doses, (x) => !(x && typeof x === "object" && txt(x.what).trim())) : doses.map(([x]) => x);
    // plants: the list as edited in the Plants section ("null": the tank has no list yet and none was made here)
    let pl = null; try { pl = JSON.parse(r.getElementById("ed_plants2")?.value || "null"); } catch (e) { pl = null; }
    // Save while the plant review is still showing keeps the reviewed list, the same as tapping Use These
    if (!Array.isArray(pl)) { const bx = r.getElementById("rows_pl"); if (bx && bx.dataset.skip !== "1" && bx.dataset.note) { const found = parsePlantNote(bx.dataset.note); if (found.length) pl = found; } }
    let plMerged = "";
    if (Array.isArray(pl)) {
      // each plant changed here gets `upd` (now), so a sync keeps the newer version of each plant; a renamed one keeps its
      // old name in `names` (older trims logged by name stay in its history)
      const was = new Map((Array.isArray(rawT.plants2) ? rawT.plants2 : []).filter((x) => x && typeof x === "object" && x.id != null).map((x) => [String(x.id), x]));
      // names already in the saved list twice (both devices added it before a sync): merged here, never a reason to refuse
      const twice = new Set(), seen = new Set();
      for (const x of was.values()) if (!x.gone && plKey(x.name)) { const k = plKey(x.name); if (seen.has(k)) twice.add(k); seen.add(k); }
      const keys = new Set(), list = [], now = Date.now();
      for (const p0 of pl) {
        if (!p0 || typeof p0 !== "object") continue;
        const name = titleName(p0.name); // saved capitalized, as livestock names are ("java fern" → "Java Fern")
        if (!name) { this._refuse("A Plant Has No Name"); return; }
        if (name.length > 200) { this._refuse("Plant Names Can Be Up To 200 Characters"); return; }
        const w0 = was.get(String(p0.id)), oldName = w0 ? txt(w0.name).trim() : "";
        // a Trim's What lists plants with commas between them
        if (name.includes(",") && plKey(name) !== plKey(oldName)) { this._refuse(`Plant Names Can't Have Commas: ${name}`); return; }
        const k = plKey(name);
        if (!p0.gone && keys.has(k) && !twice.has(k)) { this._refuse(`${name} Is In The Plant List Twice: Give Each A Different Name`); return; }
        if (!p0.gone) keys.add(k);
        const p = { ...p0, name }, note = String(p.note || "").trim();
        if (note) p.note = note; else delete p.note;
        if (oldName && plKey(oldName) !== k) {
          const nm = [...new Set([...(Array.isArray(p.names) ? p.names.map(String) : []), oldName])].filter((x) => plKey(x) !== k);
          if (nm.length) p.names = nm; else delete p.names;
        }
        // a plant nothing was changed on stays exactly as saved (no cells: [] added; R7)
        if (w0 && plCanon(p) === plCanon(cleanPlants([w0])[0])) { list.push(w0); continue; }
        if (!w0 || plCanon(p) !== plCanon(w0)) p.upd = now;
        list.push(p);
      }
      const mg = mergePlants(list);
      if (mg.merged.length) {
        list.splice(0, list.length, ...mg.list.map((p) => (mg.merged.some(([n]) => n === p.name) && Array.isArray(p.ids) ? { ...p, upd: now } : p)));
        plMerged = mg.merged.map(([n, c]) => `Merged ${c} ${n} Rows`).join(" · ");
      }
      // a saved plant the list can't show (no id or no name, or not a plant record) is kept where it was (R7)
      if (Array.isArray(rawT.plants2)) {
        const at = new Map(rawT.plants2.map((x, i) => [x && typeof x === "object" && x.id != null ? String(x.id) : null, i]));
        list.splice(0, list.length, ...keepHidden(list.map((x) => [x, at.has(String(x.id)) ? at.get(String(x.id)) : null]), rawT.plants2, (x) => !cleanPlants([x]).length));
      }
      // a tank that never had a plant list gets one only when something is in it, or the note's plants were skipped on purpose
      if (list.length || Array.isArray(rawT.plants2) || r.getElementById("rows_pl")?.dataset.skip === "1") fields.plants2 = list;
    }
    // don't write empty lists onto tanks that never had them
    ["waterParams", "fastDays", "doses"].forEach((k) => { if (!fields[k].length && !(Array.isArray(rawT[k]) && rawT[k].length)) delete fields[k]; });
    if (!fields.name) { this._refuse("Give It A Name"); return; }
    if (same("ed_wcDays")) keepRaw("wcDays");
    else { const wc = readNum(g("ed_wcDays"), "days", "Water Change Every (Days)"); if (bad(wc)) return; fields.wcDays = wc.v != null ? wc.v : 0; } // blank = no schedule (Stephen, 2026-12-16)
    if (same("ed_testDays")) keepRaw("testDays");
    else { const td = readNum(g("ed_testDays"), "days", "Test Every (Days)"); if (bad(td)) return; fields.testDays = td.v ? td.v : ""; } // blank or 0 = no water test reminders
    const tpd = same("ed_topDays") ? null : readNum(g("ed_topDays"), "days", "Top Off Every (Days)"); if (tpd && bad(tpd)) return;
    if (!tpd) keepRaw("topDays"); else if (tpd.v) fields.topDays = tpd.v; else if (rawT.topDays != null && rawT.topDays !== "") fields.topDays = ""; // blank or 0 = no top off reminders; never written onto a tank that never had one (test1402)
    // quarantine tank: stored only once it has been switched on (quarantine true, qDays, blank = 28)
    // Quarantine Days is only checked while the switch is on (1 to 3,650; blank = 28)
    // Keep Exact Date (Maintenance Days): stored only once switched on (shown only while Maintenance Days are on)
    const mxEl = r.getElementById("ed_maintExact");
    if (mxEl) { if (mxEl.checked) fields.maintExact = true; else if (rawT.maintExact != null) fields.maintExact = false; }
    const qOn = !!r.getElementById("ed_quarantine")?.checked;
    // the switch and its days left as drawn: both as saved ("abc", "14 days"; R7)
    const qSame = !!t && same("ed_quarantine") && same("ed_qDays");
    const qd = qOn ? readNum(g("ed_qDays"), "days1", "Quarantine Days") : (() => { const x = readNum(g("ed_qDays"), "days1", "Quarantine Days"); return x.err ? { v: null } : x; })();
    if (qOn && !qSame && bad(qd)) return;
    // typed (or changed) without the switch: say so instead of dropping it
    const qTyped = g("ed_qDays").trim();
    if (!qSame && !qOn && qTyped && qTyped !== (t && +t.qDays > 0 ? String(t.qDays) : "")) { this._refuse("Turn On Quarantine Tank To Use Quarantine Days"); return; }
    if (qSame) { keepRaw("quarantine"); keepRaw("qDays"); }
    else if (qOn) { fields.quarantine = true; fields.qDays = qd.v > 0 ? qd.v : 28; }
    else if (rawT.quarantine != null) { fields.quarantine = false; if (qd.v > 0) fields.qDays = qd.v; }
    // the switch turned on: rows with no Added / Move In entry on this tank are in quarantine from today
    if (qOn && t && rawT.quarantine !== true) {
      const adds = this._items(F_LOG).map((x) => parse(x.description)).filter((d) => d && d.type === "added" && d.tankId === rawT.id);
      const hit = (d, x) => (d.rid && x.base && x.base.rid ? d.rid === x.base.rid : d.row ? d.row === x.name || nameKey(d.row) === nameKey(x.name) : nameKey(d.what) === nameKey(x.name));
      fields.livestock = fields.livestock.map((x) => (realDate(x.qSince) || adds.some((d) => hit(d, x)) ? x : { ...x, qSince: todayStr() }));
    }
    // size: Volume and Dimensions (each optional); "size" keeps a readable copy for the tile, exports and older versions.
    // None of the size boxes changed: the size stays exactly as saved ("20g long", volume "75g"; test3151-3153)
    // (a size saved in L / cm is still saved in US units, as the boxes show it: Stephen, 24 Dec 2026, test58)
    const sizeSame = !(rawT.volumeUnit === "L" || rawT.dimUnit === "cm") && ["ed_volume", "ed_dimL", "ed_dimW", "ed_dimH", "ed_volumeUnit", "ed_dimUnit"].every(same);
    if (!sizeSame) for (const [k, label] of [["volume", "Volume"], ["dimL", "Length"], ["dimW", "Width"], ["dimH", "Height"]]) {
      const x = readNum(g(`ed_${k}`), "value", label); if (bad(x)) return;
      if (x.v === 0) { this._refuse(`${label} Must Be More Than 0`); return; }
      fields[k] = x.v != null ? x.v : "";
    }
    fields.volumeUnit = VOL_UNITS.includes(g("ed_volumeUnit")) ? g("ed_volumeUnit") : "gal";
    fields.dimUnit = DIM_UNITS.includes(g("ed_dimUnit")) ? g("ed_dimUnit") : "in";
    // a unit is only stored with a number that uses it (an untouched older tank saves as "No Changes")
    if (fields.volume === "") fields.volumeUnit = txt(rawT.volumeUnit);
    if (fields.dimL === "" && fields.dimW === "" && fields.dimH === "") fields.dimUnit = txt(rawT.dimUnit);
    const sized = ["volume", "dimL", "dimW", "dimH"].some((k) => fields[k] !== "");
    // all boxes emptied: the readable copy goes too (it is kept only when it never filled the boxes, such as "big bowl")
    const shown = ["volume", "dimL", "dimW", "dimH"].some((k) => sizeNum(rawT[k]) != null) || !!parseOldSize(rawT.size);
    fields.size = sized ? sizeText(fields) : shown ? "" : txt(rawT.size);
    // the typed numbers are the ones its text already says ("20g long" and Volume 20): the text stays as typed, so its
    // words and the long footprint are kept; a Height added to a long tank keeps "Long"
    if (sized && txt(rawT.size).trim()) {
      const o = parseOldSize(rawT.size) || {}, n = (x) => (x == null || x === "" ? null : +x), eq = (k) => n(o[k]) === n(fields[k]);
      const longOld = !!stdFoot({ volume: fields.volume, size: rawT.size }) && /Long/.test(stdFoot({ volume: fields.volume, size: rawT.size }).std);
      if (eq("volume") && ["dimL", "dimW", "dimH"].every(eq)) fields.size = txt(rawT.size);
      else if (eq("volume") && longOld && !(n(fields.dimL) && n(fields.dimW))) fields.size = fields.size.replace(/^([\d.,]+ gal)/, "$1 Long");
    }
    if (sizeSame) ["volume", "dimL", "dimW", "dimH", "volumeUnit", "dimUnit", "size"].forEach(keepRaw);
    const planned = !!r.getElementById("ed_planned")?.checked;
    // a start date follows the date rules (free text such as "2024-05" or "spring" is still fine); one left as saved is not re-checked,
    // unless Planned was just unticked and it is still ahead.
    // A tank can be from 1900 on; a planned one can start up to 2 years ahead.
    if (/^\d{4}-\d{2}-\d{2}$/.test(fields.started) && (fields.started !== String(rawT.started ?? "") || (!planned && rawT.planned && fields.started > addDays(todayStr(), 1))) && bad(readDate(fields.started, { label: "Start Date", min: "1900-01-01", ...(planned ? { max: addDays(todayStr(), 730) } : {}) }))) return;
    // the limit was reached while this form was open (a sync, another device): the typing is kept
    if (!t && !planned && this._atTankLimit()) { this._toast(`⚠️ Not Saved: Siphon Free covers ${this._freeTanks()} active tanks (planned ones don't count). Archive one, save it as Planned, or get Siphon Pro.`); return; }
    // a Planned tank set up from Edit Tank (Planned unticked) at the limit: the limit applies, as for a new tank
    if (t && t.planned && !planned && this._atTankLimit()) { this._toast(`⚠️ Not Saved: Siphon Free covers ${this._freeTanks()} active tanks (planned ones don't count). Archive one, or get Siphon Pro.`); return; }
    if (!t) {
      const ch = this._diff({}, fields);
      if (planned) ch.planned = true;
      s.newPlanned = false;
      ch.added = todayStr(); // schedules count from here (or a later Started date) until something is logged
      s.busy = "tank"; this._render();
      const res = await this._script("fish_tank_update", { tank: fields.name, changes: ch, add: true });
      if (!res.ok) { s.busy = null; this._toast(`⚠️ Not Saved: ${res.error}`); this._render(); return; }
      // then each starting animal as an Added entry, dated the start date (today if none or still ahead)
      const day = realDate(fields.started) && fields.started <= todayStr() ? fields.started : todayStr();
      // the new tank by its id (the name could be another tank's id, such as a renamed "QT"); a script that gives no id: the
      // tank saved with exactly this name
      const newId = res.id || (parse((this._items(F_TANKS).find((x) => (parse(x.description) || {}).name === fields.name) || {}).description) || {}).id || fields.name;
      const failed = [];
      // (all of them in one save: fish_batch on the phone)
      const r2s = startAdds.length ? await this._scriptMany(startAdds.map((a) => ({ service: "fish_log", data: { tank: newId, type: "added", what: a.name, count: a.count, ...(a.price != null ? { price: a.price } : {}), date: day, as_new: true } }))) : [];
      startAdds.forEach((a, i) => { if (!(r2s[i] && r2s[i].ok)) failed.push(a); });
      // an Added entry that failed: the animals still go on the tank (without a log entry), so nothing typed is lost
      let kept = !failed.length;
      if (!failed.length && startAdds.length) await this._lsOrder(newId, order);
      if (failed.length) {
        // the rows the logged entries made are kept (from the saved tank, or as typed if it isn't shown yet)
        const now = cleanTank(parse((this._items(F_TANKS).find((x) => parse(x.description).id === newId) || {}).description), fields.name).livestock || [];
        const ok = startAdds.filter((a) => !failed.includes(a));
        const keep = [...now]; for (const x of [...ls, ...ok]) if (!keep.some((y) => y.name === x.name)) keep.push({ name: x.name, count: x.count });
        // in the form's order (rows not in it keep their place after those)
        const pos = (x) => { const k = order.indexOf(x.name); return k < 0 ? order.length : k; };
        const all = [...keep, ...failed.map((a) => ({ name: a.name, count: a.count }))].map((x, k) => [x, k]).sort((p, q) => pos(p[0]) - pos(q[0]) || p[1] - q[1]).map(([x]) => x);
        const r3 = await this._script("fish_tank_update", { tank: newId, changes: { livestock: all } });
        kept = r3.ok;
      }
      s.busy = null; s.modal = null;
      const names = failed.map((a) => `${a.name} × ${a.count}`).join(", ");
      this._toast(failed.length ? (kept ? `⚠️ ${fields.name} Saved. Not logged (added to the tank only): ${names}` : `⚠️ ${fields.name} Saved Without: ${names}. Add them in Edit Tank.`) : `✅ ${res.summary}${startAdds.length ? ` · ${startAdds.length} Added ${startAdds.length === 1 ? "Entry" : "Entries"}` : ""}`);
      this._render();
      return;
    }
    const raw = parse((this._items(F_TANKS).find((x) => x.uid === t.uid) || {}).description);
    const ch = this._diff({ ...raw, name: t.name, livestock: t.livestock, equipmentList: t.equipmentList || [] }, fields);
    if (planned !== !!t.planned) ch.planned = planned;
    // a row list that differs only by empty values or field order is not a change
    const rowsKey = (a) => JSON.stringify((Array.isArray(a) ? a : []).map((x) => Object.entries(x || {}).filter(([, v]) => v != null).sort((p, q) => (p[0] < q[0] ? -1 : 1))));
    ["livestock", "equipmentList", "doses", "waterParams", "plants2"].forEach((k) => { if (ch[k] && rowsKey(ch[k]) === rowsKey(raw[k]) && (k !== "plants2" || Array.isArray(raw[k]))) delete ch[k]; }); // (an empty plant list made on purpose is a change)
    if (!Object.keys(ch).length && !startAdds.length) { this._toast("No Changes"); s.editing = null; this._render(); return; }
    s.busy = "tank"; this._render();
    // a count changed by hand is also logged as a Count entry, so the history explains every number (a renamed row is not a count change)
    const counted = [];
    if (ch.livestock) {
      const was = new Map((Array.isArray(raw.livestock) ? raw.livestock : []).filter((x) => x && x.name).map((x) => [String(x.name), x.count == null || x.count === "" ? null : +x.count]));
      for (const x of ls) {
        if (x.count == null || keepCount.has(x.name)) continue;
        // the row it was: its old name when renamed here, none when added here (fresh), else its own name
        const prior = x.renamedFrom ? String(x.renamedFrom) : x.fresh ? null : x.name;
        if (prior && was.has(prior)) { if (was.get(prior) !== x.count) counted.push({ name: x.name, count: x.count, from: was.get(prior) }); }
        else counted.push({ name: x.name, count: x.count, from: null });
      }
    }
    s.busy = "tank"; this._render();
    // a scheduled piece's Last date (Last Cleaned, Last Refilled…) moved later (or set where there was none) is logged as its
    // button would (a Filter Clean entry for just that piece, with its word: act), on that date. The tank is saved first with
    // those pieces' old dates, and only once that worked is each logged (which moves its date and records the one it replaced,
    // as the ✓ button does); a failed tank save logs nothing. Not for an earlier, cleared or same date (a correction), a new
    // piece (its first date is setup), a piece with no schedule, or when that piece already has an entry that day. One that
    // can't be logged still gets its date, and the toast says it wasn't logged.
    let extra = "";
    const cleans = this._editCleans(raw, fields, t);
    const oldEq = new Map((Array.isArray(raw.equipmentList) ? raw.equipmentList : []).filter((x) => x && x.name).map((x) => [String(x.name), x]));
    const cleanSet = new Set(cleans.map((c) => c.name));
    const ch1 = cleans.length && Array.isArray(ch.equipmentList)
      ? { ...ch, equipmentList: ch.equipmentList.map((g) => { if (!cleanSet.has(g.name)) return g; const o = oldEq.get(String(g.name)), x = { ...g }; if (o && o.last != null) x.last = o.last; else delete x.last; return x; }) }
      : ch;
    // a livestock row removed here: a Count of 0 is logged on it first (while it is still a row), so its history says where the
    // animals went; nothing for a row already at 0. A failed tank save takes those Counts back out.
    const zeroed = [];
    if (ch.livestock) {
      const kept = new Set(rows("ls").map((row) => row.dataset.orig || "").filter(Boolean));
      for (const x of (Array.isArray(raw.livestock) ? raw.livestock : []).filter((y) => y && typeof y === "object" && String(y.name ?? "").trim())) {
        if (kept.has(String(x.name)) || numOrNull(x.count) === 0) continue;
        const r0 = await this._script("fish_log", { tank: t.id, type: "count", what: String(x.name), count: 0, note: "Removed in Edit Tank", extra: { hand: true } });
        if (r0.ok && r0.id) zeroed.push({ id: r0.id, name: String(x.name) });
      }
    }
    const res = Object.keys(ch1).length ? await this._script("fish_tank_update", { tank: t.id, changes: ch1 }) : { ok: true };
    if (!res.ok) for (const z of zeroed) await this._script("fish_log_remove", { id: z.id }).catch(() => null);
    if (res.ok && zeroed.length) extra += ` · Logged 0: ${zeroed.map((z) => z.name).join(", ")}`;
    // the entries this save logs (cleans, counts, starting animals) go in one save after the tank's own (fish_batch on the phone)
    const after = !res.ok ? [] : await this._scriptMany([
      ...cleans.map((c) => ({ service: "fish_log", data: { tank: t.id, type: "filter", what: c.name, ...(c.date !== todayStr() ? { date: c.date } : {}), extra: { act: c.act } } })),
      ...counted.map((c) => ({ service: "fish_log", data: { tank: t.id, type: "count", what: c.name, count: c.count, note: c.from == null ? "Set in Edit Tank" : `Changed in Edit Tank (was ${c.from})`, extra: { hand: true } } })),
      ...startAdds.map((a) => ({ service: "fish_log", data: { tank: t.id, type: "added", what: a.name, count: a.count, ...(a.price != null ? { price: a.price } : {}), as_new: true } })),
    ]);
    const rClean = after.slice(0, cleans.length), rCount = after.slice(cleans.length, cleans.length + counted.length), rAdd = after.slice(cleans.length + counted.length);
    if (res.ok && cleans.length) {
      const ok = [], bad = [];
      cleans.forEach((c, i) => (rClean[i] && rClean[i].ok ? ok : bad).push(c));
      // (one that couldn't be logged still gets the date that was typed)
      if (bad.length) {
        const now = (this._tankRec(t.id).rec || {}).equipmentList || ch.equipmentList;
        await this._script("fish_tank_update", { tank: t.id, changes: { equipmentList: now.map((g) => { const c = g && bad.find((b) => b.name === g.name); return c ? { ...g, last: c.date } : g; }) } }).catch(() => null);
      }
      const lbl = (c) => `${c.name} ${c.act} (${prettyIn(c.date)})`;
      if (ok.length) extra += ` · Logged: ${ok.map(lbl).join(", ")}`;
      if (bad.length) extra += ` · ⚠️ Not Logged: ${bad.map(lbl).join(", ")}`;
    }
    if (res.ok && counted.length) {
      const bad = [];
      counted.forEach((c, i) => { if (!(rCount[i] && rCount[i].ok)) bad.push(c.name); });
      extra += bad.length ? ` · ⚠️ Count Not Logged: ${bad.join(", ")}` : ` · Count Logged`;
    }
    if (res.ok && startAdds.length) {
      const bad = [];
      startAdds.forEach((a, i) => { if (!(rAdd[i] && rAdd[i].ok)) bad.push(`${a.name} × ${a.count}`); });
      const ok = startAdds.length - bad.length;
      if (ok) extra += ` · ${ok} Added ${ok === 1 ? "Entry" : "Entries"}`;
      if (bad.length) extra += ` · ⚠️ Not Added: ${bad.join(", ")}. Add them again in Edit Tank.`;
      if (!bad.length) await this._lsOrder(t.id, order);
    }
    s.busy = null;
    if (res.ok) { this._toast(`✅ Saved ${fields.name}${extra}${plMerged ? ` · ${plMerged}` : ""}`); s.editing = null; } else this._toast(`⚠️ Not Saved: ${res.error}`);
    this._render();
  }
  // Edit Tank: the scheduled pieces whose Last date moved later (or was set where there was none), as { name, date, act }
  _editCleans(raw, fields, t) {
    const was = new Map((Array.isArray(raw.equipmentList) ? raw.equipmentList : []).filter((x) => x && x.name).map((x) => [String(x.name), x]));
    const logs = (this._model().logs || []).filter((l) => l._d.type === "filter" && (l._d.tankId === t.id || (l._d.fx && l._d.fx.tank === t.id)));
    return (Array.isArray(fields.equipmentList) ? fields.equipmentList : []).filter((g) => {
      if (!g || !g.name || !(+g.every > 0) || !realDate(g.last) || g.last > todayStr()) return false;
      const o = was.get(String(g.name)); if (!o) return false; // a new piece: its first date is setup, not a clean
      if (realDate(o.last) && g.last <= o.last) return false; // earlier or the same: a correction
      return !logs.some((l) => l._d.date === g.last && nameKey(l._d.what) === nameKey(g.name));
    }).map((g) => ({ name: g.name, date: g.last, act: gearActs(g)[0] }));
  }
  // the livestock rows in the order the form listed them (rows an Added entry made are put last by the log rules).
  // Only where the fish rules run here (the app, the dashboard): the Home Assistant script has no order.
  async _lsOrder(tank, order) {
    if (!(this._hass && (this._hass.local || this._fishLocal("fish_tank_update"))) || order.length < 2) return;
    await this._script("fish_tank_update", { tank, changes: {}, order }).catch(() => null); // only the order: the rows are saved either way
  }
  _moveHtml(t, tanks) {
    const dests = tanks.filter((x) => !x.archived && x.uid !== t.uid && isKitT(x) === isKitT(t)).sort((a, b) => a.name.localeCompare(b.name));
    const qAsk = String(this._state.mvQ || "").startsWith(`${t.uid}|`); // asked about an unfinished quarantine: the next Save moves anyway
    // (the app's Breeding view: Move Fry opens this on that row, and the move is marked as fry)
    const mf = this._state.mvFry && this._state.mvFry.tank === t.uid ? this._state.mvFry : null, fry = !!mf, pre = mf ? mf.row : "";
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Move Livestock</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div class="msub">From ${esc(t.name)}${fry ? " · Fry To A Grow-Out Tank" : ""}</div>
      <label>Destination Tank<select id="mv_dest">${dests.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}</select></label>
      <label>Livestock<select id="mv_what">${t.livestock.filter((x) => !zeroRow(x)).map((x) => `<option value="${esc(x.name)}" ${pre === x.name ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
      <label>Count<input id="mv_count" inputmode="numeric" placeholder="How many"></label>
      <label>Date<input id="mv_date" type="date" value="${todayStr()}"></label>
      <div class="banner" id="mvqwarn" ${qAsk ? "" : "hidden"}>${qAsk ? `🩺 ${esc(this._state.mvQMsg || "")}` : ""}</div>
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="mvcancel">Cancel</button><button class="primary" id="mvsave" ${this._state.busy === "move" ? "disabled" : ""}>${qAsk ? "Move Anyway" : "Save"}</button></div>
    </div></div>`;
  }
  async _saveMove(t, tanks) {
    const r = this.shadowRoot, s = this._state;
    const destId = r.getElementById("mv_dest")?.value || "";
    const what = r.getElementById("mv_what")?.value || "";
    const cntStr = (r.getElementById("mv_count")?.value || "").trim();
    const dest = tanks.find((x) => x.id === destId);
    if (!dest) { this._refuse("Choose A Destination Tank"); return; }
    if (!what) { this._refuse("Choose Livestock To Move"); return; }
    const cn = readNum(cntStr, "count", "Count"); if (cn.err) { this._toast(cn.err); return; }
    if (!cn.v) { this._refuse("Enter How Many To Move"); return; }
    const count = cn.v;
    const dx = readDate((r.getElementById("mv_date")?.value || "").trim(), { required: true }); if (dx.err) { this._toast(dx.err); return; }
    const date = dx.v !== todayStr() ? { date: dx.v } : {};
    if (s.busy) return; // a second tap while the first move is running
    const row = t.livestock.find((x) => x.name === what), have = row && row.count != null && row.count !== "" && !isNaN(+row.count) ? +row.count : null;
    if (have != null && count > have && !date.date) { this._toast(`⚠️ Only ${have} ${what} In ${t.name}`); return; } // a backdated move is checked by the script, at its date
    // out of a quarantine tank before the row's clear date: asked once, the second Save moves it
    const q = (t.quar || []).find((x) => x.name === what && x.since && !x.done);
    if (q && s.mvQ !== `${t.uid}|${what}`) {
      s.mvQ = `${t.uid}|${what}`;
      const msg = s.mvQMsg = `Quarantine isn't finished (${q.left} day${q.left === 1 ? "" : "s"} left). Move anyway?`;
      const box = r.getElementById("mvqwarn"); if (box) { box.textContent = `🩺 ${msg}`; box.hidden = false; }
      const b = r.getElementById("mvsave"); if (b) b.textContent = "Move Anyway";
      this._toast(`⚠️ ${msg}`);
      return;
    }
    s.busy = "move"; this._render();
    let ids = [], err = "", mvNote = "";
    if (this._hasScript("fish_move")) {
      // one save for both tanks
      const mf = s.mvFry && s.mvFry.tank === t.uid && s.mvFry.row === what ? { fry: true } : {};
      const res = await this._script("fish_move", { from: t.id, to: dest.id, what, count, ...date, ...mf });
      if (res.ok) { ids = (res.ids || []).filter(Boolean); mvNote = noteTxt(res.note || ""); } else err = /^Only \d+ .+ On \d{4}-\d{2}-\d{2}$/.test(String(res.error)) ? this._failTxt(res.error) : `⚠️ Nothing Moved: ${res.error || "unknown error"}`;
    } else {
      const r1 = await this._script("fish_log", { tank: t.id, type: "loss", what, count, note: `Moved to ${dest.name}`, extra: { move: "out", moveTank: dest.id }, ...date });
      if (!r1.ok) err = `⚠️ Nothing Moved: ${r1.error || "unknown error"}`;
      else {
        // only the row with this name (ignoring case and plurals, as fish_move does: "Guppy" joins Guppies) is added to, under
        // its own name; anything else starts a new row (never a similar name)
        const FLm = window.FishLogic, k = FLm && typeof FLm.moveIndex === "function" ? FLm.moveIndex(dest.livestock, what) : dest.livestock.findIndex((x) => String(x.name).trim().toLowerCase() === what.trim().toLowerCase());
        const hasRow = k >= 0, inWhat = hasRow ? String(dest.livestock[k].name) : what;
        const r2 = await this._script("fish_log", { tank: dest.id, type: "added", what: inWhat, count, note: `Moved from ${t.name}`, extra: { move: "in", moveTank: t.id }, ...date, ...(hasRow ? {} : { as_new: true }) });
        if (r2.ok) ids = [r1.id, r2.id].filter(Boolean);
        else {
          // take the first half back so nothing is half moved
          const e2 = r2.error || "unknown error", u = r1.id ? await this._undoQuiet(F_LOG, r1.id) : { undone: [] };
          err = u.reverted ? `⚠️ Nothing Moved: ${e2}`
            : u.undone.length ? `⚠️ Not Moved: ${e2}. ${t.name} Now Shows ${count} Fewer ${what}: Fix The Count In ✏️ Edit`
              : `⚠️ Move Half Done: ${e2}. Delete The Loss Entry From Recent To Put ${what} Back In ${t.name}`;
        }
      }
    }
    s.busy = null;
    if (err) { this._toast(err); this._render(); return; }
    s.moving = null; s.mvFry = null;
    const ph = await this._phFollowMove(t, row, dest, what, ids[ids.length - 1], have != null && count >= have && !date.date);
    const msg = `✅ Moved ${count} ${what} To ${dest.name}${mvNote ? ` · ${mvNote}` : ""}${ph}`;
    if (ids.length) this._toastUndo(msg, F_LOG, ids);
    else this._toast(msg);
    this._render();
  }
  _rackWcHtml(shrimpTanks) {
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Shrimp Water Change</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div class="msub">${shrimpTanks.length} Tank${shrimpTanks.length === 1 ? "" : "s"}: ${esc(shrimpTanks.map((x) => x.name).join(", "))}</div>
      <label>Percent Changed<input id="rwc_pct" inputmode="numeric" value="20"></label>
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="rwccancel">Cancel</button><button class="primary" id="rwcsave" ${this._state.busy === "rackwc" ? "disabled" : ""}>Log</button></div>
    </div></div>`;
  }
  async _saveRackWc(shrimpTanks) {
    const r = this.shadowRoot, s = this._state;
    const pctStr = (r.getElementById("rwc_pct")?.value || "").trim();
    const pn = readNum(pctStr, "pct", "Percent"); if (pn.err) { this._toast(pn.err); return; }
    if (pn.v == null) { this._refuse("Enter The Percent Changed"); return; }
    const pct = pn.v;
    if (s.busy) return; // a second tap while the first is running
    s.busy = "rackwc"; this._render();
    const ids = [];
    let okCount = 0, firstErr = "";
    // (one save for every tank: fish_batch on the phone)
    const held = this._holdPush; this._holdPush = true;
    let all; try { all = await this._scriptMany(shrimpTanks.map((st) => ({ service: "fish_log", data: { tank: st.id, type: "wc", pct } }))); } finally { this._holdPush = held; }
    for (const res of all) {
      if (res.ok) { okCount++; if (res.id) ids.push(res.id); }
      else if (!firstErr) firstErr = res.error || "unknown error";
    }
    s.busy = null; s.modal = null;
    this._render();
    // one toast (a second would replace the first): how many were logged and how many failed
    const fail = shrimpTanks.length - okCount;
    const msg = okCount ? `✅ Water Change Logged For ${okCount} Tank${okCount === 1 ? "" : "s"}${fail ? ` · ⚠️ ${fail} Failed: ${firstErr}` : ""}` : `⚠️ Not Saved: ${firstErr || "No Shrimp Tanks"}`;
    if (ids.length) this._toastUndo(msg, F_LOG, ids);
    else this._toast(msg);
  }
  // ---- supplies (todo.fish_supplies: summary = name, description = {id, qty, unit, low, expires, note}) ----
  _supList() {
    // (Shopping List items typed in are kept in the supplies list as `shop: true`: not supplies)
    return this._items(F_SUP).filter((it) => it && typeof it === "object" && !isRoomGear(it) && !/"shop":\s*true/.test(String(it.description || ""))).map((it) => {
      const d = parse(it.description);
      ["unit", "note", "expires"].forEach((k) => { if (d[k] != null && typeof d[k] !== "string") d[k] = txt(d[k]); });
      // older text is read by the shared readers (R6): On Hand "2 bottles" is 2 (ARC.oldNum, as a livestock "12 adults"),
      // an Expires "12/31/2027" is that day (ARC.oldDate; text such as "Jan 2027" is shown as saved); the record keeps it
      const num0 = (v) => { const n = numOrNull(v) ?? oldNum(v); return n != null && n >= 0 ? n : null; };
      if (d.low != null) { const n = num0(d.low); if (n == null) delete d.low; else d.low = n; }
      if (d.expires && !realDate(d.expires)) d.expires = oldDate(d.expires) || d.expires;
      return { ...d, uid: it.uid, name: txt(it.summary), qty: num0(d.qty), ...(d.qty != null && d.qty !== "" && num0(d.qty) == null ? { qtyWas: txt(d.qty) || JSON.stringify(d.qty) } : {}) };
    });
  }
  _supMatch(what) {
    const w = supKey(what);
    if (!w) return null;
    const hits = this._supList().filter((x) => { const n = supKey(x.name); return n && (w.includes(n) || (w.length >= 3 && n.includes(w))); });
    return hits.sort((a, b) => b.name.length - a.name.length)[0] || null;
  }
  // each supply's Dose entries (uid -> [{date, ts, amount, unit}]): an entry counts for the one supply its product names, the
  // longest name that matches (as _supMatch), so "Flourish Excel" isn't also "Flourish"
  _supUses(list, logs) {
    const out = new Map(), keys = list.map((x) => ({ x, n: supKey(x.name) })).filter((k) => k.n).sort((a, b) => b.n.length - a.n.length);
    if (!keys.length) return out;
    const memo = new Map();
    for (const l of logs) {
      const d = l._d; if (!d || d.type !== "dose" || !realDate(d.date)) continue;
      const w = supKey(d.what); if (!w) continue;
      let hit = memo.get(w);
      if (hit === undefined) { hit = (keys.find((k) => w.includes(k.n) || (w.length >= 3 && k.n.includes(w))) || {}).x || null; memo.set(w, hit); }
      if (!hit) continue;
      if (!out.has(hit.uid)) out.set(hit.uid, []);
      out.get(hit.uid).push({ date: d.date, ts: Number(d.ts) || 0, amount: numOrNull(d.amount), unit: typeof d.unit === "string" ? d.unit : "", ...(d.auto === true ? { auto: true } : {}) });
    }
    return out;
  }
  // what a supply has left and when it runs out (see SUPRUN): {qty, liquid?, bottleMl, mlLeft, co2?, lb, cf, fc, runLow, …}
  // A use counts against the amount set at `at` (ms) when it was logged after then and isn't dated before that day.
  // autoPerDay: the mL a day its Automatic Dose pumps use (on now), which the forecast takes as known, plus the rate of
  // the doses logged by hand
  _supRun(d, uses, co2Gear, today, autoPerDay = 0) {
    const R = SUPRUN, raw = numOrNull(d.qty), out = { qty: raw, runLow: false };
    // (an entry with no logged time, from an older script: counted from the day after)
    const since = (at, day) => (u) => at > 0 && (u.ts ? u.ts > at && (!realDate(day) || u.date >= day) : realDate(day) && u.date > day);
    const bottle = R.sizeMl(d);
    if (bottle) {
      const at = Number(d.mlAt) || 0, base = numOrNull(d.ml0) != null ? Math.max(0, numOrNull(d.ml0)) : bottle;
      const ml = uses.map((u) => ({ ...u, ml: R.toMl(u.amount, u.unit) })), counted = ml.filter((u) => u.ml);
      const used = counted.filter(since(at, d.mlDay)).reduce((n, u) => n + u.ml, 0);
      Object.assign(out, { liquid: true, bottleMl: bottle, mlLeft: Math.max(0, +(base - used).toFixed(2)) });
      const amts = (xs) => xs.map((u) => ({ date: u.date, amt: u.ml }));
      out.fc = autoPerDay > 0 ? R.forecastAt(out.mlLeft, autoPerDay + (((R.rate(amts(counted.filter((u) => !u.auto)), today)) || {}).perDay || 0), today, counted.length) : R.forecast(out.mlLeft, amts(counted), today);
    } else if (R.isCo2(d)) {
      // the CO2 pieces it is for: those whose name it has (or that have its name), else the only CO2 piece there is
      const w = supKey(d.name), named = co2Gear.filter(({ g }) => { const n = supKey(g.name); return n && w && (w.includes(n) || n.includes(w)); });
      const linked = named.length ? named : co2Gear.length === 1 ? co2Gear : [];
      const own = Array.isArray(d.refills) ? d.refills.filter((x) => realDate(x)) : [];
      Object.assign(out, { co2: true, lb: +d.size, co2Gear: linked.map(({ g, t }) => ({ name: g.name, tank: t.id, tankName: t.name })), ownRefills: own });
      out.cf = R.refill([...own, ...linked.flatMap(({ g }) => g.refills || [])], today);
    } else if (raw != null) {
      const cu = uses.map((u) => ({ ...u, n: R.doseCount(u.amount, u.unit, d.unit) })).filter((u) => u.n != null);
      if (cu.length) {
        const used = cu.filter(since(Number(d.qAt) || 0, d.qDay)).reduce((n, u) => n + u.n, 0);
        Object.assign(out, { counted: true, cUses: cu, qty: Math.max(0, +(raw - used).toFixed(3)) });
        out.fc = R.forecast(out.qty, cu.map((u) => ({ date: u.date, amt: u.n })), today);
      }
    }
    const lim = R.lowDays(d);
    out.runLow = out.fc ? out.fc.days <= lim : out.cf ? out.cf.days <= lim : false;
    // a reminder a week before (Remind Me A Week Before): the day it is for, and the day that is
    const end = out.fc ? out.fc.date : out.cf ? out.cf.next : null;
    if (d.remind === true && end) { out.remindOn = addDays(end, -7); out.runEnd = end; }
    return out;
  }
  // the amount on hand as last saved: the card's copy can lag a save that just went through. A count supply that doses use
  // (tabs…) has its doses since then taken off, as the Supplies list shows it.
  _supQty(uid) {
    const it = this._items(F_SUP).find((x) => x.uid === uid); if (!it) return null;
    const d = parse(it.description), p = (this._supPend || {})[uid], fresh = p && (+d.updated || 0) < p.updated;
    const q = fresh ? p.qty : d.qty, at = Number(fresh ? p.qAt : d.qAt) || 0, day = fresh ? p.qDay : d.qDay;
    if (q == null || q === "" || isNaN(+q)) return null;
    const x = this._model().supplies.find((y) => y.uid === uid);
    if (!x || !x.counted || !at) return +q;
    const used = x.cUses.filter((u) => (u.ts ? u.ts > at && (!realDate(day) || u.date >= day) : realDate(day) && u.date > day)).reduce((n, u) => n + u.n, 0);
    return Math.max(0, +(+q - used).toFixed(3));
  }
  // save changes to a supply, no toast: {ok, d, name} or {ok:false, error}
  async _supWrite(uid, changes) {
    const it = this._items(F_SUP).find((x) => x.uid === uid);
    if (!it) return { ok: false, error: "That supply is gone (deleted elsewhere?)" };
    // a new On Hand counts from now: doses logged before it are already in it
    const qAt = "qty" in changes && !("qAt" in changes) ? { qAt: Date.now(), qDay: todayStr() } : {};
    const d = this._stamp(F_SUP, { ...parse(it.description), ...changes, ...qAt });
    try {
      await this._hass.callService("todo", "update_item", { entity_id: F_SUP, item: it.uid, description: JSON.stringify(d) });
      (this._supPend = this._supPend || {})[uid] = { qty: d.qty, qAt: d.qAt, qDay: d.qDay, updated: d.updated };
      return { ok: true, d, name: it.summary };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  }
  async _supSave(sup, changes, label) {
    const w = await this._supWrite(sup.uid, changes);
    this._toast(w.ok ? `✅ ${label || w.name} ${fmtNum(w.d.qty || 0)}${w.d.unit ? ` ${unitTxt(w.d.qty, w.d.unit)}` : ""}` : `⚠️ ${w.error.startsWith("That supply") ? w.error : `Not Saved: ${w.error}`}`);
    return w.ok;
  }
  // + / − on a supply: taps are worked through one at a time, each from the amount the last one saved, so none is lost
  _supBump(uid, n) {
    this._supQ = (this._supQ || Promise.resolve()).then(async () => {
      const x = this._supList().find((y) => y.uid === uid); if (!x) return;
      const cur = this._supQty(uid);
      if (n < 0 && !(cur > 0)) { this._refuse(`${x.name} is already at 0`); return; }
      await this._supSave(x, { qty: Math.max(0, +((cur || 0) + n).toFixed(3)) }, `${x.name}:`);
    });
    return this._supQ;
  }
  // the supply Edit Supply opens: as saved, with On Hand as the list shows it (doses taken off) and its mL Left
  _supForm(uid) {
    const d = uid ? this._supList().find((x) => x.uid === uid) : null; if (!d) return null;
    const m = this._model().supplies.find((x) => x.uid === uid) || {};
    return { ...d, qty: m.qty !== undefined ? m.qty : d.qty, qty0: d.qtyWas, liquid: !!m.liquid, mlLeft: m.mlLeft, counted: !!m.counted };
  }
  // Edit Supply: bottle (or CO2 cylinder) size, mL Left, the Running Low point in days and the reminder
  _supRunFormHtml(sup) {
    const u = (sup && ["mL", "fl oz", "lb"].find((x) => x.toLowerCase() === String(sup.sizeU ?? "").trim().toLowerCase())) || "", liq = u === "mL" || u === "fl oz"; // ("ml" saved by hand is mL)
    const size = sup && Number(sup.size) > 0 ? esc(fmtNum(sup.size)) : "";
    const left = sup && sup.liquid ? esc(fmtNum(Math.round(sup.mlLeft * 10) / 10)) : "";
    return `<div class="row2"><label>Bottle Size<input id="sp_size" inputmode="decimal" value="${size}" placeholder="Optional"></label><label>Size Unit<select id="sp_sizeu"><option value="" ${u ? "" : "selected"}>—</option>${[["mL", "mL"], ["fl oz", "fl oz"], ["lb", "lb (CO2 Cylinder)"]].map(([k, t]) => `<option value="${k}" ${k === u ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>
      <label data-liq ${liq ? "" : "hidden"}>mL Left Now<input id="sp_ml" inputmode="decimal" value="${left}" placeholder="Blank = A Full Bottle"></label>
      <div class="muted small" data-liq ${liq ? "" : "hidden"}>Doses of it logged in mL, tsp or drops come off mL Left.</div>
      <div class="row2"><label>Running Low Under (Days)<input id="sp_lowd" inputmode="numeric" value="${sup && sup.lowDays != null && sup.lowDays !== "" ? esc(sup.lowDays) : ""}" placeholder="${SUPRUN.LOW_DAYS}"></label><span></span></div>
      <label class="chk"><input type="checkbox" id="sp_remind" ${sup && sup.remind === true ? "checked" : ""}> Remind Me A Week Before It Runs Out</label>`;
  }
  // the run-out fields from the form, checked: {fields} to save, or null (refused with a toast)
  _supRunRead(sup, old) {
    const r = this.shadowRoot, g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const zn = readNum(g("sp_size"), "amount", "Bottle Size"), u = g("sp_sizeu"), dn = readNum(g("sp_lowd"), "days", "Running Low Under"), mn = readNum(g("sp_ml"), "amount", "mL Left");
    for (const x of [zn, dn, mn]) if (x.err) { this._toast(x.err); return null; }
    if (zn.v != null && zn.v > 0 && !u) { this._refuse("Pick The Size Unit: mL, fl oz Or lb"); return null; }
    const out = {};
    if (zn.v != null && zn.v > 0 && u) { out.size = zn.v; out.sizeU = u; }
    if (dn.v != null) out.lowDays = Math.min(dn.v, 365);
    if (r.getElementById("sp_remind")?.checked) out.remind = true;
    const bottle = SUPRUN.sizeMl(out);
    if (bottle) {
      if (mn.v != null && mn.v > bottle + 1e-9) { this._refuse(`mL Left Can't Be More Than The Bottle (${mlTxt(bottle)})`); return null; }
      const was = SUPRUN.sizeMl(old), shown = sup && sup.liquid ? Math.round(sup.mlLeft * 10) / 10 : null;
      // untouched (same bottle, the mL Left the form showed): the saved starting point stays; else it counts from now
      if (was && mn.v != null && shown != null && Math.abs(mn.v - shown) < 0.05) { for (const k of ["ml0", "mlAt", "mlDay"]) if (old[k] != null) out[k] = old[k]; }
      else if (was && mn.v == null && old.mlAt != null) { for (const k of ["ml0", "mlAt", "mlDay"]) if (old[k] != null) out[k] = old[k]; }
      else Object.assign(out, { ml0: mn.v != null ? mn.v : bottle, mlAt: Date.now(), mlDay: todayStr() });
    }
    return out;
  }
  // 🔄 New Bottle: mL Left back to a full bottle from now on; Undo puts the old starting point back
  async _supNewBottle(uid) {
    const x = this._model().supplies.find((y) => y.uid === uid), it = this._items(F_SUP).find((y) => y.uid === uid);
    if (!x || !it || !x.liquid) { this._refuse("That supply is gone (deleted elsewhere?)"); return false; }
    const old = parse(it.description), before = Object.fromEntries(["ml0", "mlAt", "mlDay"].map((k) => [k, old[k] ?? null]));
    const w = await this._supWrite(uid, { ml0: x.bottleMl, mlAt: Date.now(), mlDay: todayStr() });
    if (!w.ok) { this._toast(`⚠️ Not Saved: ${w.error}`); return false; }
    const at = w.d.updated;
    this._spUndoToast(`✅ New Bottle: ${x.name} · ${mlTxt(x.bottleMl)} Left`, async () => {
      const now = parse((this._items(F_SUP).find((y) => y.uid === uid) || {}).description);
      if (String(now.updated) !== String(at) && String(now.mlAt) !== String(w.d.mlAt)) { this._toast(`⚠️ Couldn't Undo: ${x.name} Changed Since`); return; }
      const w2 = await this._supWrite(uid, before);
      this._toast(w2.ok ? `↩️ Undone: New Bottle · ${x.name} Back To ${mlTxt(x.mlLeft)}` : `⚠️ Couldn't Undo: ${w2.error}`); this._render();
    });
    this._render();
    return true;
  }
  // 🔄 Refilled (CO2 cylinder): a ✓ Refilled entry for the CO2 piece it is for (Undo removes it), else a date on the supply
  async _supRefilled(uid) {
    const x = this._model().supplies.find((y) => y.uid === uid), it = this._items(F_SUP).find((y) => y.uid === uid);
    if (!x || !it || !x.co2) { this._refuse("That supply is gone (deleted elsewhere?)"); return false; }
    if (x.co2Gear.length === 1) {
      const g = x.co2Gear[0];
      return this._logVia("fish_log", { tank: g.tank, type: "filter", what: g.name, extra: { act: "Refilled" } }, `suprefill`, F_LOG, "", `✓ Refilled ${g.name} · ${g.tankName}`);
    }
    const today = todayStr(), old = parse(it.description), was = Array.isArray(old.refills) ? old.refills.filter((d) => realDate(d)) : [];
    if (was.includes(today)) { this._refuse(`${x.name} Already Refilled Today`); return false; }
    const w = await this._supWrite(uid, { refills: [...was, today].sort().slice(-12) });
    if (!w.ok) { this._toast(`⚠️ Not Saved: ${w.error}`); return false; }
    this._spUndoToast(`✅ Refilled ${x.name}`, async () => {
      const now = parse((this._items(F_SUP).find((y) => y.uid === uid) || {}).description), list = Array.isArray(now.refills) ? now.refills : [];
      if (!list.includes(today)) { this._toast(`⚠️ Couldn't Undo: ${x.name} Changed Since`); return; }
      const w2 = await this._supWrite(uid, { refills: list.filter((d) => d !== today) });
      this._toast(w2.ok ? `↩️ Undone: Refilled ${x.name}` : `⚠️ Couldn't Undo: ${w2.error}`); this._render();
    });
    this._render();
    return true;
  }
  // a Dose's toast: what the supply it names has left after it ("· Easy Green: 478 mL Left"), "" when none tracks it
  _supDoseNote(data) {
    if (!data || data.type !== "dose" || !data.what) return "";
    const x = this._supMatch(data.what), m = x && this._model().supplies.find((y) => y.uid === x.uid); if (!m) return "";
    const ex = data.extra || {}, day = realDate(data.date) ? data.date : todayStr();
    // (backdated to before the bottle or the count was set: it doesn't come off)
    if (m.liquid ? realDate(m.mlDay) && day < m.mlDay : realDate(m.qDay) && day < m.qDay) return "";
    if (m.liquid) {
      const ml = SUPRUN.toMl(ex.amount, ex.unit);
      return ml ? ` · ${m.name}: ${mlTxt(Math.max(0, m.mlLeft - ml))} Left` : "";
    }
    if (m.qty != null && Number(m.qAt) > 0) {
      const n = SUPRUN.doseCount(ex.amount, ex.unit, m.unit); if (n == null) return "";
      const q = Math.max(0, +(m.qty - n).toFixed(3));
      return ` · ${m.name}: ${fmtNum(q)}${m.unit ? ` ${unitTxt(q, m.unit)}` : ""} Left`;
    }
    return "";
  }
  // the Supplies row's run-out facts: [line, second line, running low]
  _supRunTxt(x) {
    const R = SUPRUN;
    // (a bottle on an Automatic Dose says so: "Auto 4 mL A Day")
    if (x.liquid) return [[`${mlTxt(x.mlLeft)} Left`, R.leftTxt(x.fc)].filter(Boolean).join(" · "), [R.outTxt(x.fc), x.auto ? `⚙️ Auto ${fmtNum(Math.round(x.auto.perDay * 10) / 10)} mL A Day${x.auto.paused && !x.auto.perDay ? " (Paused)" : ""}` : ""].filter(Boolean).join(" · ")];
    if (x.co2) return [[`${fmtNum(x.lb)} lb`, R.nextTxt(x.cf)].filter(Boolean).join(" · "), R.lastsTxt(x.cf)];
    if (x.fc) return [R.leftTxt(x.fc), R.outTxt(x.fc)];
    return ["", ""];
  }
  // ---- Automatic Doses (Siphon Pro; AUTODOSE above; tests 2060-2065) ----
  // Each supply that a tank's pump line doses (the supply its product names, as a Dose entry would): mL a day and the lines
  _adBySupply(supAll, tanks, today) {
    const out = new Map(); if (!supAll.length) return out;
    for (const t of tanks) {
      if (t.archived || t.planned || t.broken || isKitT(t)) continue;
      for (const x of AUTODOSE.lines(t)) {
        const m = this._supMatch(x.what); if (!m) continue;
        const o = out.get(m.uid) || { perDay: 0, paused: false, lines: [] }, on = !x.to || x.to >= today;
        if (on) o.perDay += AUTODOSE.perDay(x); else o.paused = true;
        o.lines.push({ tank: t.name, what: x.what, on }); out.set(m.uid, o);
      }
    }
    return out;
  }
  _adSince(t, sid) { return AUTODOSE.list(t).filter((x) => String(x.sid || x.id) === sid).map((x) => x.from).sort()[0] || ""; }
  // the tank page's Automatic Doses: its pump lines and the button that sets them up (only where a pump could matter: the
  // tank has lines, Regular Doses, or a dose logged from a supply with a bottle size)
  // ---- Add A Job (app/www/carejobs.js, tests 4800-4809): a tank's own jobs, kept in its record as `jobs` (so they sync and
  // back up with it), on its page with Done, Today and the reminders through widgetRows / dueSchedule. Free. ----
  _jobsBlockHtml(t, busy) {
    const CJ = window.CareJobs; if (!CJ || !t || t.planned || t.broken) return "";
    const list = t.jobList || [], ro = !!(t.archived || this._isPaused(t));
    if (!list.length) return ro ? "" : `<style>${CJ.CSS}</style>${CJ.addHtml({ disabled: busy })}`;
    const rank = (j) => (j.finished ? 2 : j.paused ? 1 : 0), shown = list.slice().sort((a, b) => rank(a) - rank(b) || String(a.next).localeCompare(String(b.next)));
    return `<style>${CJ.CSS}</style>${this._sect("Jobs")}${CJ.rowsHtml(shown, { today: todayStr(), icon: window.ARC.APP && window.ARC.APP.ic ? window.ARC.APP.ic("clipboard", 22) : "" /* (the app layout's icons; none on the dashboard) */, busy, readOnly: ro })}${ro ? "" : CJ.addHtml({ disabled: busy })}`;
  }
  _jobRaw(t) { const raw = this._spRaw(t.uid); return Array.isArray(raw.jobs) ? raw.jobs : []; }
  _jobOpen(t, id) {
    if (!t || t.archived || this._isPaused(t)) return;
    if (id !== "new" && !window.CareJobs.clean(this._jobRaw(t)).some((j) => j.id === id)) { this._refuse("That Job Is Gone"); return; }
    Object.assign(this._state, { open: t.uid, modal: "job", jobEdit: id, jobArm: null }); this._render();
    this._appFocus = "#jb_name"; if (this._appDoFocus) this._appDoFocus();
  }
  _jobFormHtml(t) {
    const CJ = window.CareJobs, s = this._state, cur = s.jobEdit === "new" ? null : CJ.clean(this._jobRaw(t)).find((j) => j.id === s.jobEdit) || null, busy = !!s.busy;
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><style>${CJ.CSS}</style><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${cur ? `Edit Job: ${esc(cur.name)}` : "Add A Job"}</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div class="muted small">${esc(t.name)}${cur ? "" : " · Jobs of your own, beside water changes and feeding: they show on Today and in reminders when due."}</div>
      ${CJ.formHtml(cur, { p: "jb", today: todayStr() })}
      <div class="cj-acts"><button class="primary alt" id="jbcancel">Cancel</button><button class="primary" id="jbsave" ${busy ? "disabled" : ""}>${cur ? "Save" : "Add Job"}</button></div>
      ${CJ.moreHtml(cur, { armed: !!cur && s.jobArm === cur.id })}</div></div>`;
  }
  // save the tank's whole jobs list; Undo puts back the list it had (refused once the jobs changed again since)
  async _jobWrite(t, next, msg, undoMsg) {
    const s = this._state, before = this._jobRaw(t);
    s.busy = "jobs"; this._render();
    let res; try { res = await this._script("fish_tank_update", { tank: t.id, changes: { jobs: next } }); } catch (e) { res = { ok: false, error: e.message || String(e) }; }
    s.busy = null;
    if (!res || !res.ok) { this._toast(`⚠️ Not Saved: ${(res && res.error) || "Try Again"}`); this._render(); return false; }
    const saved = JSON.stringify(next);
    Object.assign(s, { modal: null, jobEdit: null, jobArm: null, ttabKeep: true });
    this._spUndoToast(msg, async () => {
      const t2 = this._model().tanks.find((x) => x.uid === t.uid);
      if (!t2 || JSON.stringify(this._jobRaw(t2)) !== saved) { this._toast(`⚠️ Couldn't Undo: ${t.name}'s Jobs Changed Since`); return; }
      const r2 = await this._script("fish_tank_update", { tank: t.id, changes: { jobs: before } }).catch((e) => ({ ok: false, error: e.message || String(e) }));
      this._toast(r2 && r2.ok ? `↩️ Undone: ${undoMsg}` : `⚠️ Couldn't Undo: ${(r2 && r2.error) || "Try Again"}`); this._render();
    });
    this._render();
    return true;
  }
  async _jobSave(t) {
    const CJ = window.CareJobs, s = this._state, r = this.shadowRoot; if (s.busy) return;
    const raw = this._jobRaw(t), jobs = CJ.clean(raw), old = s.jobEdit === "new" ? null : jobs.find((j) => j.id === s.jobEdit);
    if (s.jobEdit !== "new" && !old) { this._refuse("Not Saved: That Job Is Gone"); return; }
    const got = CJ.readForm(r, { p: "jb", old, others: jobs, today: todayStr() });
    if (got.err) { this._refuse(got.err); const f = r.getElementById(got.field); if (f) f.focus(); return; }
    if (old && JSON.stringify(CJ.store(old)) === JSON.stringify(CJ.store({ ...old, ...got.job }))) { this._toast("No Changes"); Object.assign(s, { modal: null, jobEdit: null, ttabKeep: true }); this._render(); return; }
    return this._jobWrite(t, CJ.put(raw, got.job.id, got.job), old ? `✅ Job Saved: ${got.job.name}` : `✅ Job Added: ${got.job.name} · ${CJ.everyText(CJ.clean([got.job])[0])}`, old ? `${old.name} Back As It Was` : `${got.job.name} Removed`);
  }
  async _jobPause(t, id) {
    const CJ = window.CareJobs, raw = this._jobRaw(t), j = CJ.clean(raw).find((x) => x.id === id); if (!j || this._state.busy) return;
    return this._jobWrite(t, CJ.put(raw, id, { ...j, paused: !j.paused }), j.paused ? `✅ Job Resumed: ${j.name}` : `✅ Job Paused: ${j.name} · It won't come due until you resume it.`, j.paused ? `${j.name} Paused Again` : `${j.name} Resumed`);
  }
  async _jobDelete(t, id) {
    const CJ = window.CareJobs, raw = this._jobRaw(t), j = CJ.clean(raw).find((x) => x.id === id); if (!j || this._state.busy) return;
    await this._jobWrite(t, CJ.put(raw, id, null), `🗑️ Job Deleted: ${j.name}`, `${j.name} Is Back`);
  }
  // Done: a Note naming the job (its Undo takes the entry back, so the job is due again as it was)
  async _jobDone(t, id) {
    const j = (t.jobList || []).find((x) => x.id === id); if (!j || this._state.busy) return;
    if (j.paused || j.finished) { this._refuse(j.paused ? "That Job Is Paused: Resume It First" : "That Job Is Already Done"); return; }
    return this._logVia("fish_log", { type: "note", tank: t.id, what: j.name, extra: { job: j.id } }, t.uid, F_LOG, "", `✅ Done: ${titleName(j.name)} · ${t.name}`);
  }
  _jobBindPage(t) {
    const r = this.shadowRoot, s = this._state; if (!t || !window.CareJobs) return;
    r.querySelectorAll("[data-jobadd]").forEach((el) => el.addEventListener("click", () => this._jobOpen(t, "new")));
    r.querySelectorAll("[data-jobedit]").forEach((el) => el.addEventListener("click", () => this._jobOpen(t, el.dataset.jobedit)));
    r.querySelectorAll("[data-jobdone]").forEach((el) => el.addEventListener("click", this._once(`jobdone|${el.dataset.jobdone}`, () => this._jobDone(t, el.dataset.jobdone))));
    if (s.modal !== "job") return;
    window.CareJobs.bindForm(r, "jb");
    r.getElementById("jbcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; Object.assign(s, { modal: null, jobEdit: null, jobArm: null, ttabKeep: true }); this._render(); });
    r.getElementById("jbsave")?.addEventListener("click", this._once(`jbsave|${t.uid}|${s.jobEdit}`, () => this._jobSave(t)));
    r.querySelectorAll("[data-jobpause]").forEach((el) => el.addEventListener("click", this._once(`jobpause|${el.dataset.jobpause}|${/Resume/.test(el.textContent) ? "on" : "off"}`, () => this._jobPause(t, el.dataset.jobpause))));
    r.querySelectorAll("[data-jobdel]").forEach((el) => el.addEventListener("click", () => {
      const id = el.dataset.jobdel;
      if (s.jobArm !== id) { s.jobArm = id; el.textContent = "Tap Again To Delete"; this._toast("Tap Again To Delete This Job"); this._armFor("jobdel", () => s.jobArm === id, () => { s.jobArm = null; const b = r.querySelector("[data-jobdel]"); if (b) b.textContent = "🗑️ Delete Job"; }); return; }
      if (this._armFresh("jobdel")) return;
      s.jobArm = null; this._jobDelete(t, id);
    }));
  }
  _adTankHtml(t) {
    if (!t || t.planned || t.archived || t.broken || this._isPaused(t)) return "";
    const ls = AUTODOSE.lines(t), today = todayStr();
    // (the dashboard is unchanged until a tank has a pump line: the button to set one up is the app's)
    // (with none, the app's link shows on a tank with Regular Doses or a logged dose from a bottle; else it's in ⋮)
    if (!ls.length && (!this._app() || (!(t.doses || []).length && !t.logs.slice(-60).some((l) => { const m = l._d && l._d.type === "dose" && this._supMatch(l._d.what); return m && SUPRUN.sizeMl(m); })))) return "";
    const rows = ls.map((x) => {
      const sid = String(x.sid || x.id), on = !x.to, since = this._adSince(t, sid);
      const st = !on ? `<span class="warnc small">⏸️ Paused</span>` : x.from > today ? `<span class="muted small">Starts ${esc(prettyShort(x.from))}</span>` : `<span class="muted small">Counting Since ${esc(prettyShort(since))}</span>`;
      return `<div class="kv"><span>⚙️ ${esc(titleName(x.what))}<br><span class="muted small">${esc(AUTODOSE.doseTxt(x))} · ${esc(AUTODOSE.daysTxt(x))}</span></span><span>${st}</span></div>`;
    }).join("");
    // (none yet: one quiet link, not a section)
    const pro = this._pro() ? "" : " · Siphon Pro";
    if (!ls.length) return `<button class="link small adopen" data-adopen="${esc(t.uid)}" style="min-height:48px;display:block">⚙️ Dosing Pump? Set Up Automatic Doses${pro}</button>`;
    return `${this._sect("Automatic Doses")}${rows}<button class="primary alt small adopen" data-adopen="${esc(t.uid)}" style="min-height:48px;margin-top:6px">⚙️ Change Automatic Doses${pro}</button>`;
  }
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js; the app and tests load this file whole)
  _adOpen(uid) {
    if (!this._pro()) { this._getPro("autodose"); return; }
    Object.assign(this._state, { open: uid, modal: "autodose", adEdit: null, adArm: null }); this._render();
  }
  _adHtml() {
    const s = this._state, t = this._model().tanks.find((x) => x.uid === s.open); if (!t) return "";
    const ls = AUTODOSE.lines(t), ed = s.adEdit, cur = ed && ed !== "new" ? ls.find((x) => String(x.sid || x.id) === ed) : null, today = todayStr(), busy = !!s.busy;
    const head = `<div class="overlay" id="ov"><div class="modal${ed ? " sxform" : ""}" role="dialog" aria-modal="true" aria-labelledby="mtitle"><style>${SUPX_CSS}</style><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${ed ? (cur ? `Change ${esc(titleName(cur.what))}` : "Add A Pump Line") : "Automatic Doses"}</div><button class="x" id="close" aria-label="Close">✕</button></div><div class="muted small">${esc(t.name)}</div>`;
    if (ed) {
      const x = cur || { what: "", ml: "", per: 1, wd: null, from: today };
      const names = [...new Set([...this._supList().filter((y) => SUPRUN.sizeMl(y)).map((y) => y.name), ...(t.doses || []).map((y) => y.what)])];
      const wd = x.wd || [0, 1, 2, 3, 4, 5, 6];
      return `${head}<label>Product<input id="ad_what" maxlength="200" list="adlist" value="${esc(x.what)}" placeholder="e.g. All-In-One Fertilizer"></label><datalist id="adlist">${names.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
        <div class="row2"><label>mL Per Dose<input id="ad_ml" inputmode="decimal" value="${x.ml !== "" ? esc(fmtNum(x.ml)) : ""}" placeholder="e.g. 2"></label><label>Doses A Day<input id="ad_per" inputmode="numeric" value="${esc(x.per)}" placeholder="1"></label></div>
        <div class="sxlab" id="ad_dayl">Days It Doses</div><div class="sxchips" role="group" aria-labelledby="ad_dayl">${AUTODOSE.WD.map((n, i) => `<button type="button" class="sxchip" data-adwd="${i}" aria-pressed="${wd.includes(i)}">${n}</button>`).join("")}</div>
        ${cur ? `<div class="muted small">Changes count from today. Doses before today stay as they were.</div>` : `<label>Start Date<input id="ad_from" type="date" value="${esc(x.from)}"></label><div class="muted small">Doses from the start date up to today are counted off the bottle (after its New Bottle or mL Left).</div>`}
        <div class="row2" style="margin-top:12px"><button class="primary alt" id="adcancel">Cancel</button><button class="primary" id="adsave" ${busy ? "disabled" : ""}>Save</button></div></div></div>`;
    }
    const rows = ls.map((x) => {
      const sid = String(x.sid || x.id), on = !x.to, arm = s.adArm === sid;
      return `<div class="sxrow"><div><b>${esc(titleName(x.what))}</b><br><span class="muted small">${esc(AUTODOSE.doseTxt(x))} · ${esc(AUTODOSE.daysTxt(x))}${on ? (x.from > today ? ` · Starts ${esc(prettyShort(x.from))}` : ` · Since ${esc(prettyShort(this._adSince(t, sid)))}`) : " · Paused"}</span></div>
        <div class="sxbtns"><button class="primary alt small" data-adedit="${esc(sid)}" ${busy ? "disabled" : ""}>✏️ Change</button><button class="primary alt small" data-adpause="${esc(sid)}" ${busy ? "disabled" : ""}>${on ? "⏸️ Pause" : "▶️ Resume"}</button><button class="primary alt small danger" data-adrm="${esc(sid)}" ${busy ? "disabled" : ""}>${arm ? "Tap Again To Remove" : "🗑️ Remove"}</button></div></div>`;
    }).join("");
    return `${head}<div class="muted small">Siphon counts each pump dose for you: the bottle's mL Left and its run-out forecast stay right without logging them. Doses you log by hand still count on top.</div>
      ${rows || `<div class="muted small" style="margin:10px 0">No Pump Lines Yet.</div>`}
      <button class="primary wide" id="adnew" style="margin-top:10px" ${busy ? "disabled" : ""}>➕ Add A Pump Line</button></div></div>`;
  }
  _adBind() {
    const r = this.shadowRoot, s = this._state, t = this._model().tanks.find((x) => x.uid === s.open); if (!t) return;
    r.querySelectorAll("[data-adwd]").forEach((el) => el.addEventListener("click", () => el.setAttribute("aria-pressed", String(el.getAttribute("aria-pressed") !== "true"))));
    r.getElementById("adnew")?.addEventListener("click", () => { s.adEdit = "new"; s.adArm = null; this._render(); });
    r.getElementById("adcancel")?.addEventListener("click", () => { s.adEdit = null; this._render(); });
    r.getElementById("adsave")?.addEventListener("click", () => this._adSave(t));
    r.querySelectorAll("[data-adedit]").forEach((el) => el.addEventListener("click", () => { s.adEdit = el.dataset.adedit; s.adArm = null; this._render(); }));
    r.querySelectorAll("[data-adpause]").forEach((el) => el.addEventListener("click", this._once(`adpause|${el.dataset.adpause}|${el.textContent}`, () => this._adPause(t, el.dataset.adpause))));
    r.querySelectorAll("[data-adrm]").forEach((el) => el.addEventListener("click", () => {
      const sid = el.dataset.adrm;
      if (s.adArm !== sid) { s.adArm = sid; el.textContent = "Tap Again To Remove"; this._armFor("adrm", () => s.adArm === sid, () => { s.adArm = null; const b = [...r.querySelectorAll("[data-adrm]")].find((y) => y.dataset.adrm === sid); if (b) b.textContent = "🗑️ Remove"; }); return; }
      if (this._armFresh("adrm")) return;
      s.adArm = null; this._adRemove(t, sid);
    }));
  }
  // save a tank's pump lines (the whole list), with Undo back to the list it had; resolves true when saved
  async _adWrite(t, arr, msg, back) {
    const s = this._state, raw = this._spRaw(t.uid), before = Array.isArray(raw.autoDoses) ? raw.autoDoses : [];
    s.busy = "autodose"; this._render();
    const res = await this._script("fish_tank_update", { tank: t.id, changes: { autoDoses: arr } });
    s.busy = null;
    if (!res || !res.ok) { this._toast(`⚠️ Not Saved: ${(res && res.error) || "Try Again"}`); this._render(); return false; }
    if (back) s.adEdit = null;
    const saved = JSON.stringify(arr);
    this._spUndoToast(msg, async () => {
      const now = this._spRaw(t.uid);
      if (JSON.stringify(Array.isArray(now.autoDoses) ? now.autoDoses : []) !== saved) { this._toast(`⚠️ Couldn't Undo: ${t.name}'s Automatic Doses Changed Since`); return; }
      const r2 = await this._script("fish_tank_update", { tank: t.id, changes: { autoDoses: before } });
      this._toast(r2 && r2.ok ? "↩️ Undone: Automatic Doses Back As They Were" : `⚠️ Couldn't Undo: ${(r2 && r2.error) || "Try Again"}`); this._render();
    });
    this._render();
    return true;
  }
  _adRaw(t) { const raw = this._spRaw(t.uid); return Array.isArray(raw.autoDoses) ? raw.autoDoses.filter((x) => x && typeof x === "object") : []; }
  async _adSave(t) {
    const r = this.shadowRoot, s = this._state; if (s.busy) return;
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const what = titleName(g("ad_what")), ml = readNum(g("ad_ml"), "amount", "mL Per Dose"), per = readNum(g("ad_per") || "1", "count", "Doses A Day");
    if (!what) { this._refuse("Name The Product The Pump Doses"); return; }
    for (const x of [ml, per]) if (x.err) { this._toast(x.err); return; }
    if (!(ml.v > 0)) { this._refuse("Enter The mL Per Dose"); return; }
    if (ml.v > 10000) { this._refuse("That's More Than 10,000 mL Per Dose"); return; }
    if (!(per.v >= 1 && per.v <= 48) || !Number.isInteger(per.v)) { this._refuse("Doses A Day Is A Whole Number From 1 To 48"); return; }
    const wd = [...r.querySelectorAll('[data-adwd][aria-pressed="true"]')].map((el) => +el.dataset.adwd);
    if (!wd.length) { this._refuse("Pick At Least One Day"); return; }
    const today = todayStr(), yest = addDays(today, -1), arr0 = this._adRaw(t), lines = AUTODOSE.lines(t);
    const cur = s.adEdit && s.adEdit !== "new" ? lines.find((x) => String(x.sid || x.id) === s.adEdit) : null;
    // the product box left as drawn keeps the name as saved ("easy green" from the chat is not a change; R7)
    const whatEl = r.getElementById("ad_what"), whatSame = !!cur && !!whatEl && whatEl.value === whatEl.defaultValue && titleName(txt(cur.what)) === what;
    const fields = { what: whatSame ? cur.what : what, ml: ml.v, per: per.v, wd: wd.length === 7 ? null : wd.sort() };
    let arr;
    if (!cur) {
      const from = g("ad_from") || today;
      if (!realDate(from)) { this._refuse("Pick A Start Date"); return; }
      if (from > addDays(today, 366)) { this._refuse("The Start Date Is More Than A Year Away"); return; }
      const id = `ad${Date.now().toString(36)}`;
      arr = [...arr0, { id, sid: id, ...fields, from }];
    } else {
      const sid = String(cur.sid || cur.id), same = cur.what === fields.what && cur.ml === fields.ml && cur.per === fields.per && JSON.stringify(cur.wd) === JSON.stringify(fields.wd);
      if (same && !cur.to) { this._toast("No Changes"); s.adEdit = null; this._render(); return; }
      // not counted yet (starts today or later): changed in place; else the old one ends yesterday and this one starts today
      if (cur.from >= today && !cur.to) arr = arr0.map((x) => (x.id === cur.id ? { ...x, ...fields } : x));
      else arr = [...arr0.map((x) => (x.id === cur.id ? { ...x, to: x.to || yest } : x)), { id: `ad${Date.now().toString(36)}`, sid, ...fields, from: today }];
    }
    await this._adWrite(t, arr, `✅ ${cur ? "Changed" : "Added"} Automatic Dose: ${what} · ${AUTODOSE.doseTxt(fields)} · ${AUTODOSE.daysTxt(fields)}`, true);
  }
  async _adPause(t, sid) {
    const today = todayStr(), yest = addDays(today, -1), arr0 = this._adRaw(t), cur = AUTODOSE.lines(t).find((x) => String(x.sid || x.id) === sid);
    if (!cur) { this._refuse("That Pump Line Is Gone (Changed Elsewhere?)"); return false; }
    if (cur.to) { // resume: a new version from today, the same settings
      const { id, to, paused, gone, from, ...keep } = cur;
      return this._adWrite(t, [...arr0, { ...keep, id: `ad${Date.now().toString(36)}`, sid, from: today }], `▶️ Resumed: ${cur.what} · Counting From Today`);
    }
    const end = cur.from > yest ? addDays(cur.from, -1) : yest; // (paused before it started: it never counts)
    return this._adWrite(t, arr0.map((x) => (x.id === cur.id ? { ...x, to: end, paused: true } : x)), `⏸️ Paused: ${cur.what} · Not Counted From Today`);
  }
  async _adRemove(t, sid) {
    const today = todayStr(), yest = addDays(today, -1), arr0 = this._adRaw(t), cur = AUTODOSE.lines(t).find((x) => String(x.sid || x.id) === sid);
    if (!cur) { this._refuse("That Pump Line Is Gone (Changed Elsewhere?)"); return false; }
    // doses it already counted stay counted (kept, marked gone); one that never counted is just taken out
    const counted = AUTODOSE.list(t).some((x) => String(x.sid || x.id) === sid && x.from <= yest && (!x.to || x.to >= x.from));
    const arr = counted ? arr0.map((x) => (x.id === cur.id ? { ...x, to: x.to || yest, gone: true } : x)) : arr0.filter((x) => String(x.sid || x.id) !== sid);
    return this._adWrite(t, arr, `🗑️ Removed: ${cur.what}${counted ? " · Doses Before Today Still Count" : ""}`);
  }
  // @lazy end

  // ---- Seasonal Schedules (free; SEASON above; tests 2066-2069): a schedule that runs only in some months, or every N
  // days in some months. Saved on the tank (`seasons`), so the schedules themselves are unchanged.
  _seKeys(t) {
    const out = [];
    if (String(t.wcDays) !== "0") out.push(["wc", "Water Changes", +t.wcDays || 30]);
    if (+t.feedDays > 0) out.push(["feed", "Feeding", +t.feedDays]);
    if (+t.testDays > 0) out.push(["test", "Water Tests", +t.testDays]);
    if (+t.topDays > 0) out.push(["top", "Top Offs", +t.topDays]);
    for (const g of t.gear || []) if (+g.every > 0) out.push([`gear:${nameKey(g.name)}`, titleName(g.name), +g.every]);
    for (const x of t.doses || []) if (+x.every > 0 && !wdClean(x.weekdays).length) out.push([`dose:${nameKey(x.what)}`, `${titleName(x.what)} Dose`, +x.every]); // (On These Days: no season interval)
    return out;
  }
  // a pond or outdoor tub (by name or the Goldfish / Coldwater preset): where Seasonal Schedules sits on the Overview
  _seLikely(t) { return this._app() && (/pond|tub|outdoor|patio|garden/i.test(t.name) || t.waterPreset === "coldwater"); }
  _seTankHtml(t) {
    if (!t || t.planned || t.archived || t.broken || this._isPaused(t)) return "";
    const ks = this._seKeys(t); if (!ks.length) return "";
    const set = ks.map(([k, label]) => [label, SEASON.of(t, k)]).filter(([, r]) => r);
    if (!set.length && !this._seLikely(t)) return ""; // (the dashboard is unchanged until a rule is set; the app shows the link on a pond, else in ⋮)
    return `${set.map(([label, r]) => `<div class="kv"><span>🍂 ${esc(label)}</span><span class="muted small">${esc(SEASON.txt(r))}</span></div>`).join("")}<button class="link small" data-seopen="${esc(t.uid)}" style="min-height:48px">🍂 Seasonal Schedules${set.length ? ` · ${set.length} Set` : ""}</button>`;
  }
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js; the app and tests load this file whole)
  // a schedule's note when Maintenance Days change its rhythm for good (finding 15): the muted "· Lands Every 7 Days On Your
  // Days" (_mdLandsTxt) after the tank page's line, else "" (off, Keep Exact Date, or a rhythm the days keep)
  // Finding 15 (Stephen, Dec 26: keep the simple rule, show it): the gaps a job of `every` days lands at on the maintenance
  // days, done each time on the day shown, from each of the days. Only when every one differs from its own interval (one
  // day a week and an interval that isn't a multiple of 7, say) is there a note: "Lands Every 7 Days On Your Days" (the
  // same words and rule as rmodel / IsopodLogic maintLandsTxt). Off, Keep Exact Date or every under the gap: "".
  _mdLandsTxt(every, set, exact) {
    const ev = Number(every); if (exact || !(ev > 0) || !MAINT.on(set)) return "";
    const s = MAINT.clean(set); if (ev < MAINT.gap(s.days)) return "";
    const gaps = new Set(s.days.map((wd) => { const d0 = addDays("2026-01-04", wd); return daysBetween(d0, maintSnap(addDays(d0, Math.round(ev)), s, { today: d0, lastDone: d0, every: ev })); })); // (Jan 4 2026 is a Sunday)
    return gaps.has(Math.round(ev)) ? "" : `Lands Every ${[...gaps].sort((a, b) => a - b).join(" Or ")} Days On Your Days`;
  }
  _mdLandsNoteHtml(t, every) { const l = t && t.maintExact !== true && every > 0 ? this._mdLandsTxt(every, this._maintSet()) : ""; return l ? ` <span class="muted small mdlands">· ${esc(l)}</span>` : ""; }
  // Edit Tank's lines for the schedules whose rhythm changes ("Water Change: Every 10 Days · Lands Every 7 Days On Your Days")
  _mdLandsHtml(t) {
    if (!this._maintSet() || !t || t.maintExact === true) return "";
    const rows = [["Water Change", String(t.wcDays) === "0" ? 0 : +t.wcDays || 30], ["Water Test", +t.testDays || 0], ["Top Off", +t.topDays || 0], ["Feeding", +t.feedDays || 0]]
      .map(([n, ev]) => { const l = ev > 0 ? this._mdLandsTxt(ev, this._maintSet()) : ""; return l ? `${n}: Every ${ev} Day${ev === 1 ? "" : "s"} · ${l}` : ""; }).filter(Boolean);
    return rows.length ? `<div class="muted small" id="ed_lands">${rows.map(esc).join("<br>")}</div>` : "";
  }
  _seHtml() {
    const s = this._state, t = this._model().tanks.find((x) => x.uid === s.open); if (!t) return "";
    const ks = this._seKeys(t), key = s.seKey && ks.find((k) => k[0] === s.seKey), busy = !!s.busy;
    const head = `<div class="overlay" id="ov"><div class="modal${key ? " sxform" : ""}" role="dialog" aria-modal="true" aria-labelledby="mtitle"><style>${SUPX_CSS}</style><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${key ? esc(key[1]) : "Seasonal Schedules"}</div><button class="x" id="close" aria-label="Close">✕</button></div><div class="muted small">${esc(t.name)}</div>`;
    const chips = (id, label, on) => `<div class="sxlab" id="${id}l">${label}</div><div class="sxchips" role="group" aria-labelledby="${id}l">${SEASON.MON.map((m, i) => `<button type="button" class="sxchip" data-${id}="${i + 1}" aria-pressed="${on.includes(i + 1)}" aria-label="${SEASON.MONTHS[i]}">${m}</button>`).join("")}</div>`;
    if (key) {
      const r = SEASON.of(t, key[0]) || {}, on = r.on || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], alt = r.alt || { m: [], every: "" };
      return `${head}<div class="muted small">Every ${key[2]} Day${key[2] === 1 ? "" : "s"} now. Outside the months it runs, nothing is due and it never goes Late.</div>
        ${chips("sem", "Runs In", on)}
        <div class="sxchips"><button type="button" class="primary alt small" data-sepre="4,5,6,7,8,9,10">Apr–Oct</button><button type="button" class="primary alt small" data-sepre="9,10,11">Sep–Nov</button><button type="button" class="primary alt small" data-sepre="12,1,2">Dec–Feb</button><button type="button" class="primary alt small" data-sepre="1,2,3,4,5,6,7,8,9,10,11,12">All Year</button></div>
        ${chips("sea", "A Different Interval In (Optional)", alt.m)}
        <label>Every (Days) In Those Months<input id="se_every" inputmode="numeric" value="${alt.every !== "" ? esc(alt.every) : ""}" placeholder="e.g. 3"></label>
        <div class="row2" style="margin-top:12px"><button class="primary alt" id="secancel">Cancel</button><button class="primary" id="sesave" ${busy ? "disabled" : ""}>Save</button></div></div></div>`;
    }
    const rows = ks.map(([k, label, every]) => { const r = SEASON.of(t, k); return `<div class="sxrow"><div><b>${esc(label)}</b><br><span class="muted small">Every ${every} Day${every === 1 ? "" : "s"}${r ? ` · ${esc(SEASON.txt(r))}` : " · All Year"}</span></div><div class="sxbtns"><button class="primary alt small" data-sekey="${esc(k)}">✏️ Change</button>${r ? `<button class="primary alt small" data-seclear="${esc(k)}" ${busy ? "disabled" : ""}>All Year</button>` : ""}</div></div>`; }).join("");
    return `${head}<div class="muted small">For ponds and outdoor tubs: run a schedule only in some months (no feeding in winter, a leaf net in fall), or more often in summer. Today, the reminders and Late follow it.</div>${rows || `<div class="muted small" style="margin:10px 0">No Schedules Yet. Set one in Edit Tank first.</div>`}</div></div>`;
  }
  _seBind() {
    const r = this.shadowRoot, s = this._state, t = this._model().tanks.find((x) => x.uid === s.open); if (!t) return;
    const flip = (el) => el.setAttribute("aria-pressed", String(el.getAttribute("aria-pressed") !== "true"));
    r.querySelectorAll("[data-sem],[data-sea]").forEach((el) => el.addEventListener("click", () => flip(el)));
    r.querySelectorAll("[data-sepre]").forEach((el) => el.addEventListener("click", () => { const on = el.dataset.sepre.split(",").map(Number); r.querySelectorAll("[data-sem]").forEach((b) => b.setAttribute("aria-pressed", String(on.includes(+b.dataset.sem)))); }));
    r.querySelectorAll("[data-sekey]").forEach((el) => el.addEventListener("click", () => { s.seKey = el.dataset.sekey; this._render(); }));
    r.querySelectorAll("[data-seclear]").forEach((el) => el.addEventListener("click", this._once(`seclear|${el.dataset.seclear}`, () => this._seSave(t, el.dataset.seclear, null))));
    r.getElementById("secancel")?.addEventListener("click", () => { s.seKey = null; this._render(); });
    r.getElementById("sesave")?.addEventListener("click", () => {
      const on = [...r.querySelectorAll('[data-sem][aria-pressed="true"]')].map((el) => +el.dataset.sem), am = [...r.querySelectorAll('[data-sea][aria-pressed="true"]')].map((el) => +el.dataset.sea);
      if (!on.length) { this._refuse("Pick At Least One Month It Runs"); return; }
      const ev = readNum(r.getElementById("se_every").value.trim(), "days", "Every (Days)"); if (ev.err) { this._toast(ev.err); return; }
      if (am.length && !(ev.v >= 1)) { this._refuse("Enter How Many Days Apart In Those Months"); return; }
      if (!am.length && ev.v != null) { this._refuse("Pick The Months For That Interval"); return; }
      this._seSave(t, s.seKey, SEASON.clean({ on, alt: am.length ? { m: am, every: Math.min(ev.v, MAX_DAYS) } : null }));
    });
  }
  async _seSave(t, key, rule) {
    const s = this._state; if (s.busy) return false;
    const raw = this._spRaw(t.uid), before = raw.seasons && typeof raw.seasons === "object" ? raw.seasons : null;
    const next = { ...(before || {}) }; if (rule) next[key] = rule; else delete next[key];
    const label = (this._seKeys(t).find((k) => k[0] === key) || [key, "Schedule"])[1];
    // (a rule saved in another shape, months as text or out of order, all 12 months, "10" days, that means the same: No Changes, R8)
    if (JSON.stringify(SEASON.clean(before && before[key])) === JSON.stringify(rule || null)) { this._toast("No Changes"); s.seKey = null; this._render(); return false; }
    s.busy = "seasons"; this._render();
    const res = await this._script("fish_tank_update", { tank: t.id, changes: { seasons: Object.keys(next).length ? next : null } });
    s.busy = null;
    if (!res || !res.ok) { this._toast(`⚠️ Not Saved: ${(res && res.error) || "Try Again"}`); this._render(); return false; }
    s.seKey = null;
    const saved = JSON.stringify(next);
    this._spUndoToast(`✅ ${label}: ${rule ? SEASON.txt(rule) : "All Year"}`, async () => {
      const now = this._spRaw(t.uid);
      if (JSON.stringify(now.seasons || {}) !== saved) { this._toast(`⚠️ Couldn't Undo: ${t.name}'s Seasons Changed Since`); return; }
      const r2 = await this._script("fish_tank_update", { tank: t.id, changes: { seasons: before } });
      this._toast(r2 && r2.ok ? `↩️ Undone: ${label} Back As It Was` : `⚠️ Couldn't Undo: ${(r2 && r2.error) || "Try Again"}`); this._render();
    });
    this._render();
    return true;
  }
  // @lazy end

  // ---- Maintenance Days (free; the app's More → Maintenance Days; MAINT above; tests 2900-2929): the weekdays tank work
  // is done on, and which way due dates move. The app saves it (window.ARC.maintSave) and hands it back as ARC.maintDays.
  _mdOpen() { Object.assign(this._state, { open: null, modal: "maintdays" }); this._render(); }
  _mdHtml() {
    const cur = MAINT.clean(window.ARC && window.ARC.maintDays), busy = this._state.busy === "maint";
    const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    return `<div class="overlay" id="ov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><style>${SUPX_CSS}</style><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Maintenance Days</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div class="sxlab" id="md_dl">Days You Do Tank Work</div><div class="sxchips" role="group" aria-labelledby="md_dl">${MAINT.DN.map((n, i) => `<button type="button" class="sxchip" data-mdday="${i + 1}" aria-pressed="${cur.days.includes(i + 1)}" aria-label="${DAYS[i]}">${n}</button>`).join("")}</div>
      <div class="sxlab" id="md_ml">Move Due Dates</div><div class="sxchips" role="group" aria-labelledby="md_ml">${MAINT.MODES.map((m) => `<button type="button" class="sxchip" data-mdmode="${m}" aria-pressed="${cur.mode === m}">${MAINT.MODE_TXT[m]}</button>`).join("")}</div>
      <div class="muted small">Jobs still follow their schedules; their due dates move to these days.</div>
      <div class="muted small" id="md_one">With one day a week, a job lands every 1 or 2 weeks; its schedule line says which.</div>
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="mdcancel">Cancel</button><button class="primary" id="mdsave" ${busy ? "disabled" : ""}>Save</button></div></div></div>`;
  }
  _mdBind() {
    const r = this.shadowRoot;
    r.querySelectorAll("[data-mdday]").forEach((el) => el.addEventListener("click", () => el.setAttribute("aria-pressed", String(el.getAttribute("aria-pressed") !== "true"))));
    r.querySelectorAll("[data-mdmode]").forEach((el) => el.addEventListener("click", () => r.querySelectorAll("[data-mdmode]").forEach((b) => b.setAttribute("aria-pressed", String(b === el)))));
    r.getElementById("mdcancel")?.addEventListener("click", () => { this._state.modal = null; this._render(); });
    r.getElementById("mdsave")?.addEventListener("click", this._once("mdsave", () => {
      const days = [...r.querySelectorAll('[data-mdday][aria-pressed="true"]')].map((el) => +el.dataset.mdday);
      const mode = (r.querySelector('[data-mdmode][aria-pressed="true"]') || {}).dataset?.mdmode || "closest";
      return this._mdSave({ days, mode });
    }));
  }
  async _mdSave(set) {
    const s = this._state, save = window.ARC && window.ARC.maintSave; if (s.busy) return false;
    if (typeof save !== "function") { this._toast("⚠️ Not Saved: Maintenance Days Are Set In The Siphon App"); return false; }
    const next = MAINT.clean(set), was = MAINT.clean(window.ARC.maintDays);
    if (JSON.stringify(next) === JSON.stringify(was)) { this._toast("No Changes"); s.modal = null; this._render(); return false; }
    s.busy = "maint"; this._render();
    let err = null; try { await save(next); } catch (e) { err = (e && e.message) || String(e); }
    s.busy = null;
    if (err) { this._toast(`⚠️ Not Saved: ${err}`); this._render(); return false; }
    s.modal = null;
    this._toast(MAINT.on(next) ? `✅ Maintenance Days: ${MAINT.txt(next)}` : "✅ Maintenance Days Off");
    this._render();
    return true;
  }

  // ---- Shopping List (free; tests 2070-2075): supplies that are low or running low (their own records, `shopGot` when
  // checked off) plus items typed in (records in the supplies list with `shop: true`, left out of Supplies). Checking an
  // item off has Undo; a checked supply comes back once its amount is set again and it is still low.
  _shopItems() {
    const { supplies } = this._model(), now = Date.now(), out = [];
    for (const x of supplies) {
      if (!x.low && !x.runLow) continue;
      const got = Number(x.shopGot) > 0 && Number(x.shopGot) > (Number(x.qAt) || 0) && Number(x.shopGot) > (Number(x.mlAt) || 0) && now - Number(x.shopGot) < 30 * 864e5;
      const why = x.low ? (x.qty != null && x.qty <= 0 ? "Out" : `Low${x.qty != null ? ` · ${fmtNum(x.qty)}${x.unit ? ` ${unitTxt(x.qty, x.unit)}` : ""} Left` : ""}`) : `Running Low${x.fc ? ` · ${SUPRUN.leftTxt(x.fc)}` : x.cf ? ` · ${SUPRUN.nextTxt(x.cf)}` : ""}`;
      out.push({ uid: x.uid, name: x.name, why, got, sup: true });
    }
    for (const it of this._items(F_SUP)) {
      const d = parse(it.description); if (!d || d.shop !== true) continue;
      out.push({ uid: it.uid, name: txt(it.summary), why: d.note ? txt(d.note) : "", got: Number(d.got) > 0, sup: false });
    }
    return out;
  }
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js; the app and tests load this file whole)
  _shopText() {
    const list = this._shopItems().filter((x) => !x.got);
    return ["Shopping List", ...list.map((x) => `☐ ${x.name}${x.why ? ` (${x.why})` : ""}`)].join("\n");
  }
  _shopHtml() {
    const s = this._state, items = this._shopItems(), want = items.filter((x) => !x.got), got = items.filter((x) => x.got), busy = !!s.busy;
    const row = (x) => `<div class="sxrow shoprow${x.got ? " got" : ""}"><button class="sxcheck" data-shopck="${esc(x.uid)}" role="checkbox" aria-checked="${x.got}" aria-label="${esc(x.name)}${x.got ? ": Got It" : ""}" ${busy ? "disabled" : ""}><span class="sxbox" aria-hidden="true">${x.got ? "✓" : ""}</span><span><b>${esc(x.name)}</b>${x.why ? `<br><span class="muted small">${esc(x.why)}</span>` : ""}</span></button>${x.got ? `<button class="primary alt small" data-shopbuy="${esc(x.uid)}">🧾 Log Purchase</button>` : ""}</div>`;
    return `<div class="overlay" id="ov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><style>${SUPX_CSS}</style><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">🛒 Shopping List</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div class="muted small">Supplies that are low or running low are added by themselves. Tap one when it's in the cart.</div>
      <div class="row2 shopadd"><label>Add An Item<input id="shop_new" maxlength="200" placeholder="e.g. Filter Floss"></label><button class="primary" id="shopaddb" ${busy ? "disabled" : ""}>➕ Add</button></div>
      ${want.length ? want.map(row).join("") : `<div class="muted small" style="margin:10px 0">Nothing to buy right now.</div>`}
      ${got.length ? `${this._sect("In The Cart")}${got.map(row).join("")}` : ""}
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="shopshare" ${want.length ? "" : "disabled"}>📤 Share List</button><button class="primary alt" id="shopcopy" ${want.length ? "" : "disabled"}>📋 Copy List</button></div>
      ${got.some((x) => !x.sup) ? `<div class="foot"><span></span><button class="link" id="shopclear" ${busy ? "disabled" : ""}>Clear Checked Items</button></div>` : ""}
    </div></div>`;
  }
  _shopBind() {
    const r = this.shadowRoot, s = this._state;
    const add = () => this._shopAdd(r.getElementById("shop_new").value);
    r.getElementById("shopaddb")?.addEventListener("click", add);
    r.getElementById("shop_new")?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); add(); } });
    r.querySelectorAll("[data-shopck]").forEach((el) => el.addEventListener("click", this._once(`shopck|${el.dataset.shopck}`, () => this._shopCheck(el.dataset.shopck))));
    r.querySelectorAll("[data-shopbuy]").forEach((el) => el.addEventListener("click", () => this._shopBuy(el.dataset.shopbuy)));
    r.getElementById("shopcopy")?.addEventListener("click", () => this._copy({ name: "Shopping List", text: this._shopText() }));
    r.getElementById("shopshare")?.addEventListener("click", () => this._shopShare());
    r.getElementById("shopclear")?.addEventListener("click", this._once("shopclear", () => this._shopClear()));
    void s;
  }
  async _shopShare() {
    const text = this._shopText(), sh = window.ARC && window.ARC.shareText;
    try {
      if (sh) { const m = await sh({ title: "Shopping List", text }); this._toast(m === "Not Shared" ? "Not Shared" : "✅ Shared Shopping List"); return; }
      if (navigator.share) { await navigator.share({ title: "Shopping List", text }); this._toast("✅ Shared Shopping List"); return; }
    } catch (e) { if (/abort|cancel/i.test(String((e && (e.name || e.message)) || e))) { this._toast("Not Shared"); return; } this._toast(`⚠️ Couldn't Share: ${e.message || e}. Try Copy.`); return; }
    return this._copy({ name: "Shopping List", text });
  }
  async _shopAdd(name0) {
    const s = this._state, name = titleName(String(name0 || "").trim()); if (s.busy) return false;
    if (!name) { this._refuse("Type What To Buy"); return false; }
    if (this._shopItems().some((x) => !x.got && supKey(x.name) === supKey(name))) { this._refuse(`${name} Is Already On The List`); return false; }
    const d = this._stamp(F_SUP, { id: `shop-${Date.now().toString(36)}`, shop: true });
    s.busy = "shop"; this._render();
    try { await this._hass.callService("todo", "add_item", { entity_id: F_SUP, item: name, description: JSON.stringify(d) }); }
    catch (e) { s.busy = null; this._toast(`⚠️ Not Saved: ${e.message || e}`); this._render(); return false; }
    s.busy = null;
    this._spUndoToast(`✅ Added To The Shopping List: ${name}`, async () => {
      const it = this._items(F_SUP).find((x) => parse(x.description).id === d.id);
      if (!it) { this._toast(`⚠️ Couldn't Undo: ${name} Is Gone`); return; }
      try { await this._hass.callService("todo", "remove_item", { entity_id: F_SUP, item: it.uid }); await this._tombstone(F_SUP, it); this._toast(`↩️ Undone: ${name} Off The List`); }
      catch (e) { this._toast(`⚠️ Couldn't Undo: ${e.message || e}`); }
      this._render();
    });
    this._render();
    const box = this.shadowRoot.getElementById("shop_new"); if (box) box.focus();
    return true;
  }
  async _shopCheck(uid) {
    const x = this._shopItems().find((y) => y.uid === uid), it = this._items(F_SUP).find((y) => y.uid === uid);
    if (!x || !it) { this._refuse("That Item Is Gone (Changed Elsewhere?)"); return false; }
    const key = x.sup ? "shopGot" : "got", old = parse(it.description)[key] ?? null, val = x.got ? null : Date.now();
    const w = await this._supWrite(uid, { [key]: val });
    if (!w.ok) { this._toast(`⚠️ Not Saved: ${w.error}`); return false; }
    this._spUndoToast(x.got ? `↩️ Back On The List: ${x.name}` : `✅ Got It: ${x.name}`, async () => {
      const now = parse((this._items(F_SUP).find((y) => y.uid === uid) || {}).description);
      if ((now[key] ?? null) !== val) { this._toast(`⚠️ Couldn't Undo: ${x.name} Changed Since`); return; }
      const w2 = await this._supWrite(uid, { [key]: old });
      this._toast(w2.ok ? `↩️ Undone: ${x.name}` : `⚠️ Couldn't Undo: ${w2.error}`); this._render();
    });
    this._render();
    return true;
  }
  // 🧾 Log Purchase: Money's Purchase form with the item's name in What (Add To Supplies ticks itself for a supply)
  _shopBuy(uid) {
    const x = this._shopItems().find((y) => y.uid === uid); if (!x) return;
    const s = this._state;
    Object.assign(s, { modal: "buy", bcat: null, bfor: "", bwhatSel: null, bsup: false, bsupName: "", bsupTouched: false, open: null, editing: null, editLog: null, confirmDel: null, shopBack: true });
    this._render();
    const el = this.shadowRoot.getElementById("bwhat"); if (el) { el.value = x.name; el.dispatchEvent(new Event("input")); }
  }
  async _shopClear() {
    const gone = this._items(F_SUP).filter((it) => { const d = parse(it.description); return d && d.shop === true && Number(d.got) > 0; });
    if (!gone.length) return false;
    const saved = gone.map((it) => ({ summary: it.summary, description: it.description }));
    try { for (const it of gone) { await this._hass.callService("todo", "remove_item", { entity_id: F_SUP, item: it.uid }); await this._tombstone(F_SUP, it); } }
    catch (e) { this._toast(`⚠️ Not All Cleared: ${e.message || e}`); this._render(); return false; }
    this._spUndoToast(`🗑️ Cleared ${gone.length} Checked Item${gone.length === 1 ? "" : "s"}`, async () => {
      // (back as new records: the old ones have deletion markers)
      try { for (const x of saved) { const d = { ...parse(x.description), id: `shop-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}` }; await this._hass.callService("todo", "add_item", { entity_id: F_SUP, item: x.summary, description: JSON.stringify(this._stamp(F_SUP, d)) }); } this._toast(`↩️ Undone: ${saved.length} Item${saved.length === 1 ? "" : "s"} Back`); }
      catch (e) { this._toast(`⚠️ Couldn't Undo: ${e.message || e}`); }
      this._render();
    });
    this._render();
    return true;
  }
  // @lazy end
  _supHtml(sup) {
    const s = this._state, v = (k) => esc(sup && sup[k] != null ? sup[k] : "");
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${sup ? `Edit ${esc(sup.name)}` : "Add A Supply"}</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <label>Name<input id="sp_name" maxlength="200" value="${v("name")}" placeholder="e.g. Prime, API Master Kit"></label>
      <div class="row2"><label>On Hand<input id="sp_qty" inputmode="decimal" value="${sup && sup.qty != null ? esc(fmtNum(sup.qty)) : ""}" placeholder="e.g. 2"></label><label>Unit<input id="sp_unit" list="spunits" value="${v("unit")}" placeholder="e.g. bottles"></label></div>${sup && sup.qty == null && sup.qty0 != null && String(sup.qty0).trim() !== "" ? `<div class="muted small">Saved Before: ${esc(typeof sup.qty0 === "object" ? JSON.stringify(sup.qty0) : String(sup.qty0))} (Can't Be Read; Kept Until You Change This Box)</div>` : ""}
      <datalist id="spunits">${["bottles", "boxes", "bags", "jars", "kits", "packs", "cartridges", "pads", "tubs", "tabs", "oz", "lb"].map((u) => `<option value="${u}">`).join("")}</datalist>
      <div class="row2"><label>Low When At Or Below<input id="sp_low" inputmode="decimal" value="${v("low")}" placeholder="Optional"></label><label>Expires<input id="sp_exp" ${sup && sup.expires && !realDate(sup.expires) ? 'placeholder="MM/DD/YYYY"' : 'type="date"'} value="${v("expires")}"></label></div>
      ${this._supRunFormHtml(sup)}
      <label>Note (Optional)<input id="sp_note" value="${v("note")}" placeholder="Note (Optional)"></label>
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="spcancel">Cancel</button><button class="primary" id="spsave" ${s.busy === "sup" ? "disabled" : ""}>Save</button></div>
      ${sup ? `<div class="foot"><span></span><button class="link danger" id="spdel">${s.confirmSupDel === sup.uid ? "Tap Again To Delete" : "🗑️ Delete"}</button></div>` : ""}
    </div></div>`;
  }
  async _supSubmit(sup) {
    const r = this.shadowRoot, s = this._state;
    if (s.busy) return; // a second tap while the first save is running
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const name = g("sp_name"), qty = g("sp_qty"), low = g("sp_low"), exp = g("sp_exp");
    if (!name) { this._refuse("Give The Supply A Name"); return; }
    const it = sup ? this._items(F_SUP).find((x) => x.uid === sup.uid) : null;
    if (sup && !it) { this._refuse("That supply is gone (deleted elsewhere?)"); return; }
    const old = it ? parse(it.description) : {};
    // a box left as drawn keeps what was saved, exactly (R6: "2 bottles", "Jan 2027", a Low of "one", a unit of 5 are
    // never rewritten or deleted by a save that didn't change them)
    const un = (id) => { if (!sup) return false; const el = r.getElementById(id); if (!el) return true; return el.tagName === "SELECT" ? el.selectedIndex === Math.max(0, [...el.options].findIndex((o) => o.defaultSelected)) : el.type === "checkbox" ? el.checked === el.defaultChecked : el.value === el.defaultValue; };
    const qn = un("sp_qty") ? { v: null, keep: true } : readNum(qty, "amount", "On Hand"), ln = un("sp_low") ? { v: null, keep: true } : readNum(low, "amount", "Low Point");
    for (const x of [qn, ln, un("sp_exp") || exp === String(old.expires ?? "") ? {} : readDate(exp, { future: true, label: "Expiry Date" })]) if (x.err) { this._toast(x.err); return; }
    const runKeep = ["sp_size", "sp_sizeu", "sp_lowd", "sp_ml", "sp_remind"].every(un);
    const run = runKeep ? Object.fromEntries(SUP_RUN_KEYS.filter((k) => old[k] !== undefined).map((k) => [k, old[k]])) : this._supRunRead(sup, old); if (!run) return;
    if (this._supList().some((x) => supKey(x.name) === supKey(name) && (!sup || x.uid !== sup.uid))) { this._refuse(`${name} is already in Supplies`); return; }
    // Undo or a delete changed this supply after the form opened: saving now would put the old amount back
    if (sup && String(old.updated ?? "") !== String(this._edBase ?? "")) { this._refuse("This supply changed while you were editing. Close it and open it again."); return; }
    // keep any fields this form doesn't edit
    const d = { ...old };
    ["qty", "unit", "low", "expires", "note", "qAt", "qDay", ...SUP_RUN_KEYS].forEach((k) => delete d[k]);
    const keep = (...ks) => ks.forEach((k) => { if (old[k] !== undefined) d[k] = old[k]; });
    // On Hand as the list shows it (doses taken off) and untouched: the saved amount and its time stay as they were
    if (qn.keep || (qn.v != null && sup && qn.v === sup.qty && old.qty != null)) keep("qty", "qAt", "qDay");
    else if (qn.v != null) { d.qty = qn.v; d.qAt = Date.now(); d.qDay = todayStr(); }
    Object.assign(d, run);
    if (un("sp_unit")) keep("unit"); else if (g("sp_unit")) d.unit = g("sp_unit");
    if (ln.keep) keep("low"); else if (ln.v != null) d.low = ln.v;
    if (un("sp_exp")) keep("expires"); else if (exp) d.expires = realDate(exp) ? exp : oldDate(exp) || exp;
    if (un("sp_note")) keep("note"); else if (g("sp_note")) d.note = g("sp_note");
    const same = (o) => JSON.stringify(Object.entries(o).filter(([k]) => k !== "updated" && k !== "v").sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    if (sup && name === it.summary && same(d) === same(old)) { this._toast("No Changes"); Object.assign(s, { modal: null, supEdit: null, confirmSupDel: null }); this._render(); return; }
    if (!d.id) d.id = `sup-${Date.now()}`; // (a supply saved without an id gets one with its first real change)
    this._stamp(F_SUP, d);
    s.busy = "sup"; this._render();
    try {
      if (sup) await this._hass.callService("todo", "update_item", { entity_id: F_SUP, item: sup.uid, rename: name, description: JSON.stringify(d) });
      else await this._hass.callService("todo", "add_item", { entity_id: F_SUP, item: name, description: JSON.stringify(d) });
      this._toast(`✅ ${sup ? "Saved" : "Added"} ${name}`);
      Object.assign(s, { modal: null, supEdit: null, confirmSupDel: null });
    } catch (e) { this._toast(`⚠️ Not Saved: ${e.message || e}`); }
    s.busy = null; this._render();
  }
  async _supDelete(sup) {
    const s = this._state;
    if (s.confirmSupDel !== sup.uid) {
      // "tap again" only stays armed for 5 seconds; only the button changes, both ways
      s.confirmSupDel = sup.uid; const db = this.shadowRoot.getElementById("spdel"); if (db) db.textContent = "Tap Again To Delete";
      this._armFor("supdel", () => s.confirmSupDel === sup.uid, () => { s.confirmSupDel = null; const b = this.shadowRoot.getElementById("spdel"); if (b) b.textContent = "🗑️ Delete"; });
      return;
    }
    if (this._armFresh("supdel")) return; // the second half of a double tap is not the confirm
    try {
      const it = this._items(F_SUP).find((x) => x.uid === sup.uid);
      await this._hass.callService("todo", "remove_item", { entity_id: F_SUP, item: sup.uid });
      await this._tombstone(F_SUP, it);
      this._toast(`🗑️ Deleted: ${sup.name}`);
      Object.assign(s, { modal: null, supEdit: null, confirmSupDel: null });
    } catch (e) { this._toast(`⚠️ Couldn't Delete: ${e.message || e}`); }
    this._render();
  }
  // ---- Share Tank: a showcase image of one tank to post (drawn by cards/share-card.js, window.ARC.shareCard; test350-353) ----
  // The popup (s.sharing = the tank's uid) has a live preview, Layout, Colors, what to Show and Fun Stats; choices are kept per
  // device (localStorage fishroom/pref.share). Share / Save To Photos go through the app (window.ARC.sharePng, app.js); a browser
  // downloads the PNG (and offers the phone's share sheet when it can share files). Hiding "Made With Siphon" is Siphon Pro.
  _shareOn() { return !!(window.ARC && (window.ARC.shareCard || this._lazyHas("share"))); }
  // Dashboard bundle: Share Tank, Tank Journal, Calculators and the guide data are fetched on first use (build/lazy.js).
  // In the Siphon app and the tests they are already loaded and ARC.chunk is not there. Resolves true when ready.
  _lazyHas(name) { const L = window.ARC && window.ARC.chunk; return !!(L && L.has(name)); }
  _need(name, label) {
    const L = window.ARC && window.ARC.chunk, p = L && L(name);
    if (!p) return Promise.resolve(true);
    return p.then(() => true, () => { this._toast(`Couldn't load ${label}. Check your connection and try again.`); return false; });
  }
  // the guide data, asked for by the card itself while drawing: one toast however many cards asked, then a redraw
  _lazyGuide() {
    const L = window.ARC && window.ARC.chunk; if (!L || this._guideWait) return;
    const p = L("guide", true); if (!p) return;
    this._guideWait = true;
    p.then(() => { this._guideWait = false; if (this.isConnected) this._render(); }, () => { this._guideWait = false; if (p.fresh && !L.toldGuide) { L.toldGuide = true; this._toast("Couldn't load the species and plant guide. Check your connection."); } });
  }
  _sharePref() { try { const v = JSON.parse(window.localStorage.getItem("fishroom/pref.share") || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } }
  // (a phone that can't store it keeps the choice in memory until the card is reloaded)
  _shareSetPref(patch) {
    const next = { ...this._sharePref(), ...(this._shPrefMem || {}), ...patch };
    try { window.localStorage.setItem("fishroom/pref.share", JSON.stringify(next)); this._shPrefMem = null; } catch (e) { this._shPrefMem = next; }
  }
  _shareOpts(t) {
    const SC = window.ARC.shareCard, p = { ...this._sharePref(), ...(this._shPrefMem || {}) };
    const show = { ...SC.DEFAULT_SHOW };
    if (p.show && typeof p.show === "object") Object.keys(show).forEach((k) => { if (typeof p.show[k] === "boolean") show[k] = p.show[k]; });
    return { layout: SC.LAYOUTS[p.layout] ? p.layout : "square", theme: SC.THEMES[p.theme] ? p.theme : "deep", show, mark: this._pro() ? p.mark !== false : true, gear: this._shareGear(t) };
  }
  // the equipment picked for the image: lights, filters and CO2 until the person picks (kept while the popup is open)
  _shareGear(t) {
    const s = this._state, all = (t.gear || []).filter((g) => g && g.name);
    if (s.shGear && s.shGear.uid === t.uid) return all.filter((g) => s.shGear.names.includes(g.name));
    return all.filter((g) => ["light", "canister", "hob", "sponge", "co2"].includes(g.kind)).slice(0, 4);
  }
  // what goes on the image: the brag, never water values or verdicts
  _shareData(t, gearPick) {
    // an older free-text size ("24x12x16 in", "20g") counts as Edit Tank would read it
    const old = !["volume", "dimL", "dimW", "dimH"].some((k) => sizeNum(t[k]) != null) && t.size ? parseOldSize(t.size) : null;
    const z = { ...t, ...(old || {}) };
    const vu = VOL_UNITS.includes(z.volumeUnit) ? z.volumeUnit : "gal", du = DIM_UNITS.includes(z.dimUnit) ? z.dimUnit : "in";
    const dims = [z.dimL, z.dimW, z.dimH].map(sizeNum);
    const logs = (t.logs || []).map((l) => l._d || {});
    return {
      name: t.name, group: t.group || "Other", line: t.line || "",
      water: this._shWater(t), // "salt" | "brackish" | "" (the style words: a reef tank isn't Freshwater)
      volume: sizeNum(z.volume), volumeUnit: vu,
      calcVol: calcVol(z.dimL, z.dimW, z.dimH, du, vu),
      dims: dims.every((x) => x != null) ? `${dims.map((x) => oneDec(x)).join(" × ")} ${du}` : "",
      started: realDate(t.started) ? t.started : "", today: todayStr(),
      livestock: (t.livestock || []).map((x) => ({ name: x.name, count: x.count })),
      est: t.group === "Shrimp" && t.est != null ? Math.max(0, t.est) : null,
      plants: (Array.isArray(t.plants2) ? t.plants2.filter((p) => p && !p.gone && p.name).map((p) => p.name) : []),
      gear: (gearPick || this._shareGear(t)).map((g) => ({ name: g.name, kind: g.kind })),
      births: logs.filter((d) => d.type === "birth").reduce((a, d) => a + (+d.count > 0 ? +d.count : 1), 0),
      wcs: logs.filter((d) => d.type === "wc" && realDate(d.date)).length,
      photo: this._shPhoto && this._shPhoto.uid === t.uid ? this._shPhoto.data : null,
    };
  }
  // the tank's water for Share Tank, as Will It Fit? reads it (_spWater: preset, salinity target, else its species); "" = freshwater or unknown
  _shWater(t) {
    let w = ""; try { w = this._spWater(t) || ""; } catch (e) { w = ""; }
    if (!w) w = { marine: "salt", brackish: "brackish" }[t && t.waterPreset] || "";
    return w === "salt" || w === "brackish" ? w : "";
  }
  _shareHtml(t) {
    const SC = window.ARC.shareCard, o = this._shareOpts(t), L = SC.LAYOUTS[o.layout], busy = !!this._shBusy;
    const hasPhoto = !!(this._shPhoto && this._shPhoto.uid === t.uid && this._shPhoto.data);
    const app = !!(window.ARC && window.ARC.sharePng);
    const pw = o.layout === "story" ? 540 : o.layout === "wide" ? 600 : 540, ph = Math.round((pw * L.h) / L.w);
    const chip = (attr, k, label, on, extra = "") => `<button type="button" class="segb shchip ${on ? "on" : ""}" ${attr}="${esc(k)}" aria-pressed="${on}" ${extra}>${esc(label)}</button>`;
    const P = this._P();
    const showChips = SC.SECTIONS.map(([k, label]) => k === "photo" && !hasPhoto
      ? (P && P.available() ? `<button type="button" class="segb shchip" id="shaddphoto" data-key="${esc(P.tankKey(t.id))}" aria-label="Add Photo: ${esc(t.name)}">📷 Add Photo</button>`
        : `<button type="button" class="segb shchip" disabled aria-disabled="true" aria-label="Photo: No Photo Yet">No Photo Yet</button>`)
      : chip("data-shshow", k, label, !!o.show[k])).join("");
    const gearAll = (t.gear || []).filter((g) => g && g.name), picked = new Set(o.gear.map((g) => g.name));
    const gearHtml = o.show.gear ? (gearAll.length ? `<div class="shchips shsub" role="group" aria-label="Equipment To Show">${gearAll.map((g) => chip("data-shgear", g.name, g.name, picked.has(g.name))).join("")}</div>` : `<div class="muted small">No Equipment Listed</div>`) : "";
    const markHtml = this._pro()
      ? chip("data-shmark", "1", "Made With Siphon", o.mark)
      : `${chip("data-shmark", "1", "Made With Siphon", true, 'disabled aria-disabled="true"')}<button type="button" class="link small" id="shpro">⭐ Hide It With Siphon Pro</button>`;
    const webShare = !app && this._shareWebOk();
    const btns = app
      ? `<button class="primary" id="shgo" data-how="share" ${busy ? "disabled" : ""}>📤 Share</button><button class="primary alt" id="shsave" data-how="save" ${busy ? "disabled" : ""}>🖼️ Save To Photos</button>`
      : `${webShare ? `<button class="primary" id="shgo" data-how="webshare" ${busy ? "disabled" : ""}>📤 Share</button>` : ""}<button class="primary${webShare ? " alt" : ""}" id="shdl" data-how="download" ${busy ? "disabled" : ""}>⬇️ Download PNG</button>`;
    return `<div class="overlay" id="ov"><div class="modal small shmodal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><style>${SHARE_CSS}</style>
      <div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Share Tank</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div class="msub">${esc(t.name)}</div>
      <div class="shprev"><canvas id="shcanvas" class="sh-${o.layout}" width="${pw}" height="${ph}" style="aspect-ratio: ${L.w} / ${L.h}" role="img" aria-label="Preview: ${esc(t.name)}, ${esc(L.name)} ${L.w} × ${L.h}"></canvas></div>
      <div class="row2 shacts">${btns}</div>
      <div class="shlab" id="shl_layout">Layout</div>
      <div class="seg shlayouts" role="group" aria-labelledby="shl_layout">${Object.entries(SC.LAYOUTS).map(([k, x]) => `<button type="button" class="segb ${k === o.layout ? "on" : ""}" data-shlayout="${k}" aria-pressed="${k === o.layout}" aria-label="${esc(x.name)}, ${x.w} × ${x.h}, ${esc(x.hint)}"><b>${esc(x.name)}</b><span class="small muted">${esc(x.hint)}</span></button>`).join("")}</div>
      <div class="shlab" id="shl_theme">Colors</div>
      <div class="shthemes" role="group" aria-labelledby="shl_theme">${Object.entries(SC.THEMES).map(([k, x]) => `<button type="button" class="shtheme ${k === o.theme ? "on" : ""}" data-shtheme="${k}" aria-pressed="${k === o.theme}"><span class="shsw" style="background:${x.bg};border-color:${x.accent}"><i style="background:${x.accent}"></i><i style="background:${x.accent2}"></i></span>${esc(x.name)}</button>`).join("")}</div>
      <div class="shlab" id="shl_show">Show</div>
      <div class="shchips" role="group" aria-labelledby="shl_show">${showChips}</div>${gearHtml}
      <div class="shlab" id="shl_stats">Fun Stats</div>
      <div class="shchips" role="group" aria-labelledby="shl_stats">${SC.STATS.map(([k, label]) => chip("data-shshow", k, label, !!o.show[k])).join("")}</div>
      <div class="shlab" id="shl_mark">Corner</div>
      <div class="shchips" role="group" aria-labelledby="shl_mark">${markHtml}</div>
    </div></div>`;
  }
  // can this browser hand a PNG to the phone's share sheet?
  _shareWebOk() {
    try { return !!(navigator.share && navigator.canShare && typeof File === "function" && navigator.canShare({ files: [new File([new Uint8Array(1)], "x.png", { type: "image/png" })] })); } catch (e) { return false; }
  }
  // the tank's newest photo (photos stay on this device), loaded once per opening, then the preview is drawn again
  _shareLoadPhoto(t) {
    // (none found yet: read again on the next draw, so a photo just added with 📷 Add Photo shows up)
    if (this._shPhoto && this._shPhoto.uid === t.uid && (this._shPhoto.data || this._shPhoto.reading)) return this._shPhotoP;
    this._shPhoto = { uid: t.uid, data: null, reading: true };
    const mine = this._shPhoto;
    this._shPhotoP = this._shareReadPhoto(t).finally(() => { mine.reading = false; });
    return this._shPhotoP;
  }
  async _shareReadPhoto(t) {
    const P = this._P();
    if (!P || !P.available()) return;
    try {
      const list = await P.list(P.tankKey(t.id)), cov = P.cover ? P.cover(list) : list && list[0]; // (the cover: Set As Cover's pick, else the newest)
      const data = cov && cov.data;
      if (!data || !this._shPhoto || this._shPhoto.uid !== t.uid) return;
      this._shPhoto.data = data;
      if (this._state.sharing === t.uid) this._render();
    } catch (e) { /* no photo: the drawn background is used */ }
  }
  async _sharePaint(t) {
    const cv = this.shadowRoot.getElementById("shcanvas");
    if (!cv || !cv.getContext) return;
    let ctx = null; try { ctx = cv.getContext("2d"); } catch (e) { ctx = null; }
    if (!ctx) return; // no canvas here (tests): the image is still made on Share
    const tok = (this._shPaintTok = (this._shPaintTok || 0) + 1), o = this._shareOpts(t);
    try { await window.ARC.shareCard.paint(cv, this._shareData(t, o.gear), o); }
    catch (e) { if (tok === this._shPaintTok) this._toast(`⚠️ Couldn't Draw The Preview: ${e.message || e}`); }
  }
  _shareBind(t) {
    const r = this.shadowRoot, s = this._state;
    this._shareLoadPhoto(t);
    const redo = () => this._render();
    r.querySelectorAll("[data-shlayout]").forEach((b) => b.addEventListener("click", () => { this._shareSetPref({ layout: b.dataset.shlayout }); redo(); }));
    r.querySelectorAll("[data-shtheme]").forEach((b) => b.addEventListener("click", () => { this._shareSetPref({ theme: b.dataset.shtheme }); redo(); }));
    r.querySelectorAll("[data-shshow]").forEach((b) => b.addEventListener("click", () => {
      const o = this._shareOpts(t), k = b.dataset.shshow;
      this._shareSetPref({ show: { ...o.show, [k]: !o.show[k] } }); redo();
    }));
    r.querySelectorAll("[data-shgear]").forEach((b) => b.addEventListener("click", () => {
      const names = this._shareGear(t).map((g) => g.name), n = b.dataset.shgear;
      s.shGear = { uid: t.uid, names: names.includes(n) ? names.filter((x) => x !== n) : names.concat(n) }; redo();
    }));
    r.querySelector("[data-shmark]:not([disabled])")?.addEventListener("click", () => { if (!this._pro()) return; this._shareSetPref({ mark: !this._shareOpts(t).mark }); redo(); });
    r.getElementById("shpro")?.addEventListener("click", () => this._getPro("share"));
    r.getElementById("shaddphoto")?.addEventListener("click", (e) => this._phPick(e.currentTarget.dataset.key));
    ["shgo", "shsave", "shdl"].forEach((id) => r.getElementById(id)?.addEventListener("click", (e) => this._shareGo(t, e.currentTarget.dataset.how)));
    this._sharePaint(t);
  }
  // from _bind: the tank popup's 📸 Share Tank, and the Share popup's own controls
  _shareWire(t) {
    const s = this._state;
    this.shadowRoot.getElementById("sharebtn")?.addEventListener("click", async () => { if (!window.ARC.shareCard && !(await this._need("share", "Share Tank"))) return; s.sharing = t.uid; s.shGear = null; this._shPhoto = null; this._render(); });
    if (s.sharing === t.uid && this.shadowRoot.getElementById("shcanvas")) this._shareBind(t);
  }
  // makes the full-size PNG and shares, saves or downloads it; every way ends in a toast
  async _shareGo(t, how) {
    const s = this._state;
    // its own busy flag (not the card's save lock: a share sheet left open mustn't block saving elsewhere)
    if (this._shBusy) { this._toast("Just A Moment, Still Making The Image"); return; }
    this._shBusy = true;
    this.shadowRoot.querySelectorAll(".shacts button").forEach((b) => { b.disabled = true; });
    const done = (msg) => { this._shBusy = false; this._toast(msg); if (s.sharing === t.uid) this._render(); };
    // a photo still being read: wait for it, so the image has it
    try { await this._shPhotoP; } catch (e) { /* drawn background */ }
    let img;
    try { const o = this._shareOpts(t); img = await window.ARC.shareCard.png(this._shareData(t, o.gear), o); }
    catch (e) { done(`⚠️ Couldn't Make The Image: ${e.message || e}`); return; }
    const verb = { share: "Share", webshare: "Share", save: "Save To Photos", download: "Download" }[how] || "Share";
    try {
      if (how === "share" || how === "save") {
        const msg = await window.ARC.sharePng({ name: img.name, base64: img.base64, title: t.name, mode: how });
        done(msg === "Not Shared" ? "Not Shared" : `✅ ${msg || (how === "save" ? "Saved To Photos" : `Shared ${t.name}`)}`);
      } else if (how === "webshare") {
        const blob = await (await fetch(img.dataUrl)).blob();
        try { await navigator.share({ files: [new File([blob], img.name, { type: "image/png" })], title: t.name }); done(`✅ Shared ${t.name}`); }
        catch (e) { if (e && e.name === "AbortError") done("Not Shared"); else throw e; }
      } else {
        const bin = atob(img.base64), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([u8], { type: "image/png" }));
        const a = document.createElement("a"); a.href = url; a.download = img.name; a.style.display = "none";
        this.shadowRoot.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        done(`✅ Downloaded ${img.name}`);
      }
    } catch (e) { done(`⚠️ Couldn't ${verb}: ${e.message || e}`); }
  }
  // ---- Tank Journal (Siphon Pro; test410-419): a printable PDF record of one tank or every tank for a period. The pages are
  // made by cards/journal.js (window.ARC.journal); this block hands it the data (_jnData), draws the popup (s.modal "journal",
  // s.jn = {scope: tank uid | "all", back: tank uid | "money" | null, pg}), keeps the choices per device (localStorage
  // fishroom/pref.journal) and shares / saves (app: window.ARC.sharePdf) or opens / downloads the PDF (a browser).
  // Siphon Free: the 📖 button opens the Pro sheet with a blurred preview of page 1 (siphon-pro event, detail.preview).
  _jnOn() { return !!(window.ARC && (window.ARC.journal || this._lazyHas("journal"))); }
  _jnPref() { try { const v = JSON.parse(window.localStorage.getItem("fishroom/pref.journal") || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? { ...v, ...(this._jnPrefMem || {}) } : { ...(this._jnPrefMem || {}) }; } catch (e) { return { ...(this._jnPrefMem || {}) }; } }
  _jnSetPref(patch) {
    const next = { ...this._jnPref(), ...patch };
    try { window.localStorage.setItem("fishroom/pref.journal", JSON.stringify(next)); this._jnPrefMem = null; } catch (e) { this._jnPrefMem = next; }
  }
  _jnOpts() {
    const J = window.ARC.journal, p = this._jnPref();
    const period = J.PERIODS.some(([k]) => k === p.period) ? p.period : "year";
    const show = { ...J.DEFAULT_SHOW }; if (p.show && typeof p.show === "object") Object.keys(show).forEach((k) => { if (typeof p.show[k] === "boolean") show[k] = p.show[k]; });
    const ok = (d) => realDate(d) && d >= "1900-01-01" && d <= "2100-12-31";
    return { period, from: ok(p.from) ? p.from : "", to: ok(p.to) ? p.to : "", show, keptBy: typeof p.keptBy === "string" ? p.keptBy.slice(0, 60) : "" };
  }
  // the tanks a journal covers: one, or every tank that isn't archived
  _jnTanks(scope) { return this._model().tanks.filter((t) => !t.broken && t.id != null && t.id !== "" && (scope === "all" ? !t.archived : t.uid === scope)); }
  _jnScopeName(scope) { const t = scope !== "all" && this._model().tanks.find((x) => x.uid === scope); return t ? t.name : "All Tanks"; }
  // what goes in: plain facts from the model (no water verdicts), photos read from this device (_jnLoad)
  _jnData(scope) {
    const m = this._model(), SC = window.ARC.shareCard, byId = m.tanksById || {}, ph = this._jnPh || {};
    const tanks = this._jnTanks(scope).map((t) => {
      const sd = this._shareData(t, []);
      const sf = SC ? SC.facts(sd, { size: true, style: true, age: false, stock: false, plants: false, gear: false }) : { sub: [], kicker: [] };
      const vol = sd.volume != null && sd.volume > 0 ? sd.volume : sd.calcVol != null && sd.calcVol > 0 ? sd.calcVol : null;
      const params = wpOf(t).map((p) => ({ k: p.k, name: wpName(p), unit: p.k === "temp" ? (TU === "C" ? "°C" : "°F") : wpUnit(p), lo: p.lo, hi: p.hi }));
      return {
        id: t.id, name: t.name, group: t.group || "", style: (sf.kicker || []).join(" "), size: (sf.sub || []).join(" · "), volGal: vol ? (sd.volumeUnit === "L" ? vol / 3.78541 : vol) : null,
        started: realDate(t.started) ? t.started : "", archived: !!t.archived,
        livestock: (t.livestock || []).map((x) => ({ name: x.name, count: x.count, care: x.species && this.speciesInfo ? this.speciesInfo(x.species) : null })),
        plants: Array.isArray(t.plants2) ? t.plants2.filter((x) => x && !x.gone && x.name).map((x) => ({ name: x.name, added: x.added || "" })) : [],
        params,
        logs: (t.logs || []).map((l) => { const d = l._d || {}; return d.moveTank != null && byId[d.moveTank] ? { ...d, moveTankName: byId[d.moveTank].name } : d; }),
        photos: (ph[t.uid] && ph[t.uid].photos) || [], rowPhotos: (ph[t.uid] && ph[t.uid].rows) || [],
      };
    });
    const mo = m.money || {};
    const money = [...(mo.moneySpends || []).map((e) => ({ kind: "spend", e })), ...(mo.moneySales || []).map((e) => ({ kind: "sale", e }))]
      .map(({ kind, e }) => ({ kind, date: e.date, price: e.price, cat: e.cat, what: e.what, tankId: e.item && e.item._d ? e.item._d.tankId : null }));
    const o = this._jnOpts();
    return { today: todayStr(), tu: TU, keptBy: o.keptBy, tanks, money, knownTankIds: m.tanks.map((t) => t.id).filter((x) => x != null && x !== "") };
  }
  // the photos of the journal's tanks (and their livestock rows), read once per opening; PNG / WebP made JPEG for the PDF
  // (coverOnly: just each tank's newest photo, for the Free preview of page 1)
  _jnLoad(scope, coverOnly) {
    const P = this._P();
    if (!P || !P.available()) return Promise.resolve();
    const key = coverOnly ? scope + "|cover" : scope;
    if (this._jnPhFor === key && this._jnPhP) return this._jnPhP;
    this._jnPhFor = key; this._jnPh = {};
    const mine = (this._jnPhP = (async () => {
      for (const t of this._jnTanks(scope)) {
        const got = { photos: [], rows: [] };
        try { for (const p of (await P.list(P.tankKey(t.id))).slice(0, coverOnly ? 1 : 12)) { const d = await this._jnJpeg(p.data); if (d) got.photos.push({ data: d, at: p.at }); } } catch (e) { /* none */ }
        for (const x of coverOnly ? [] : t.livestock || []) {
          try { for (const p of await P.list(P.rowKey(t.id, this._phRid(t, x)))) { const d = await this._jnJpeg(p.data); if (d) got.rows.push({ name: x.name, data: d, at: p.at }); } } catch (e) { /* none */ }
        }
        if (this._jnPhP !== mine) return;
        this._jnPh[t.uid] = got;
      }
      this._jnMemo = null;
      if (this._state.modal === "journal") this._render();
    })());
    return mine;
  }
  async _jnJpeg(data) {
    if (/^data:image\/jpe?g;base64,/.test(data || "")) return data;
    try {
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = data; });
      const cv = document.createElement("canvas"); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
      const x = cv.getContext && cv.getContext("2d"); if (!x || !cv.width) return null;
      x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0);
      const out = cv.toDataURL("image/jpeg", 0.9); return /^data:image\/jpeg;base64,/.test(out) ? out : null;
    } catch (e) { return null; }
  }
  // the pages for the popup's current choices (made again only when something changed)
  _jnDoc(scope) {
    const o = this._jnOpts(), k = JSON.stringify([scope, o, this._modelBuilds, TU, Object.keys(this._jnPh || {}).length, todayStr()]);
    if (this._jnMemo && this._jnMemo.k === k && this._jnMemo.model === this._model()) return this._jnMemo.doc;
    const doc = window.ARC.journal.build(this._jnData(scope), { ...o, scope: scope === "all" ? "all" : "tank" });
    this._jnMemo = { k, doc, model: this._model() };
    return doc;
  }
  // 📖 Tank Journal (tank popup, Money, the app's Phone Data): Pro opens the popup; Free sees the Pro sheet with page 1 blurred
  async _jnOpen(scope, back) {
    const s = this._state;
    if (!this._jnOn()) return;
    if (!window.ARC.journal && !(await this._need("journal", "Tank Journal"))) return;
    if (scope !== "all" && !this._model().tanks.some((t) => t.uid === scope)) scope = "all";
    if (!this._jnTanks(scope).length) { this._refuse("No Tanks To Put In A Journal"); return; }
    if ((s.editing || s.editLog) && !this._backdropClose("x")) return; // (an edit with unsaved typing asks first)
    if (!this._pro()) {
      let preview = "";
      try { this._jnPhFor = null; this._jnPhP = null; this._jnMemo = null; await this._jnLoad(scope, true); preview = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(window.ARC.journal.svg(this._jnDoc(scope), 0)); } catch (e) { preview = ""; }
      this.dispatchEvent(new CustomEvent("siphon-pro", { detail: { why: "journal", preview, title: `Tank Journal: ${this._jnScopeName(scope)}` }, bubbles: true, composed: true }));
      return;
    }
    Object.assign(s, { modal: "journal", jn: { scope, back: back || null, pg: 0 }, open: null, editing: null, editLog: null, confirmDel: null, sharing: null });
    this._jnMemo = null; this._jnPhFor = null; this._jnPhP = null;
    this._render();
    this._jnLoad(scope);
  }
  _jnHtml() {
    const s = this._state, J = window.ARC.journal, jn = s.jn, o = this._jnOpts(), busy = !!this._jnBusy;
    let doc = null, err = "";
    try { doc = this._jnDoc(jn.scope); } catch (e) { err = e.message || String(e); }
    const n = doc ? doc.pages.length : 0, pg = Math.max(0, Math.min(jn.pg || 0, n - 1));
    const app = !!(window.ARC && window.ARC.sharePdf);
    const chip = (attr, k, label, on) => `<button type="button" class="segb shchip ${on ? "on" : ""}" ${attr}="${esc(k)}" aria-pressed="${on}">${esc(label)}</button>`;
    const tanks = this._model().tanks.filter((t) => !t.broken && t.id != null && t.id !== "" && !t.archived);
    const cur = jn.scope !== "all" && !tanks.some((t) => t.uid === jn.scope) ? this._model().tanks.find((t) => t.uid === jn.scope) : null; // an archived tank opened from its popup
    const btns = app
      ? `<button class="primary" id="jngo" data-how="share" ${busy || !doc ? "disabled" : ""}>📤 Share PDF</button><button class="primary alt" id="jnsave" data-how="save" ${busy || !doc ? "disabled" : ""}>💾 Save PDF</button>`
      : `<button class="primary" id="jnprint" data-how="print" ${busy || !doc ? "disabled" : ""}>🖨️ Open Print View</button><button class="primary alt" id="jndl" data-how="download" ${busy || !doc ? "disabled" : ""}>⬇️ Download PDF</button>`;
    const prev = doc ? J.svg(doc, pg, { label: `Page ${pg + 1} Of ${n}: ${doc.title}` }) : `<div class="muted">⚠️ Couldn't Lay Out The Pages: ${esc(err)}</div>`;
    return `<div class="overlay" id="ov"><div class="modal small shmodal jnmodal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><style>${SHARE_CSS}${JN_CSS}</style>
      <div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Tank Journal</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div class="msub">${esc(this._jnScopeName(jn.scope))}${doc ? ` · ${n} ${n === 1 ? "Page" : "Pages"} · US Letter` : ""}</div>
      <div class="jnprev">${prev}</div>
      ${n > 1 ? `<div class="jnpgs"><button type="button" class="link" id="jnprev" ${pg <= 0 ? "disabled" : ""} aria-label="Previous Page">‹ Prev</button><span class="small muted" aria-live="polite">Page ${pg + 1} Of ${n}</span><button type="button" class="link" id="jnnext" ${pg >= n - 1 ? "disabled" : ""} aria-label="Next Page">Next ›</button></div>` : ""}
      <div class="row2 shacts">${btns}</div>
      <label class="shlab jnfield">Tank<select id="jntank"><option value="all" ${jn.scope === "all" ? "selected" : ""}>All Tanks</option>${(cur ? [cur] : []).concat(tanks).map((t) => `<option value="${esc(t.uid)}" ${t.uid === jn.scope ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>
      <div class="shlab" id="jnl_period">Period</div>
      <div class="shchips" role="group" aria-labelledby="jnl_period">${J.PERIODS.map(([k, l]) => chip("data-jnper", k, l, o.period === k)).join("")}</div>
      ${o.period === "custom" ? `<div class="jndates"><label>From<input type="date" id="jnfrom" value="${esc(o.from)}" max="${esc(todayStr())}"></label><label>To<input type="date" id="jnto" value="${esc(o.to)}"></label></div>${!(o.from && o.to) ? `<div class="small muted">Pick both dates (this year is shown until then)</div>` : ""}` : ""}
      <label class="shlab jnfield">Kept By (Optional)<input type="text" id="jnkept" maxlength="60" value="${esc(o.keptBy)}" placeholder="Your Name" autocomplete="name"></label>
      <div class="shlab" id="jnl_show">Include</div>
      <div class="shchips" role="group" aria-labelledby="jnl_show">${J.SECTIONS.map(([k, l]) => chip("data-jnshow", k, l, !!o.show[k])).join("")}</div>
      <div class="small muted jnnote">Made on this phone; nothing is uploaded.</div>
    </div></div>`;
  }
  _jnBind() {
    const r = this.shadowRoot, s = this._state;
    if (s.modal !== "journal" || !s.jn) return;
    const redo = () => { this._render(); };
    if (this._jnBusy) { r.querySelectorAll(".jnmodal button:not(#close), .jnmodal input, .jnmodal select").forEach((b) => { b.disabled = true; }); }
    r.querySelectorAll("[data-jnper]").forEach((b) => b.addEventListener("click", () => { this._jnSetPref({ period: b.dataset.jnper }); s.jn.pg = 0; redo(); }));
    r.querySelectorAll("[data-jnshow]").forEach((b) => b.addEventListener("click", () => { const o = this._jnOpts(), k = b.dataset.jnshow; this._jnSetPref({ show: { ...o.show, [k]: !o.show[k] } }); s.jn.pg = 0; redo(); }));
    r.getElementById("jntank")?.addEventListener("change", (e) => { s.jn.scope = e.target.value; s.jn.pg = 0; this._jnPhFor = null; this._jnPhP = null; this._jnMemo = null; redo(); this._jnLoad(s.jn.scope); });
    const dates = () => { const a = r.getElementById("jnfrom"), b = r.getElementById("jnto"); this._jnSetPref({ from: a && realDate(a.value) ? a.value : "", to: b && realDate(b.value) ? b.value : "" }); s.jn.pg = 0; redo(); };
    r.getElementById("jnfrom")?.addEventListener("change", dates);
    r.getElementById("jnto")?.addEventListener("change", dates);
    r.getElementById("jnkept")?.addEventListener("change", (e) => { this._jnSetPref({ keptBy: String(e.target.value || "").trim().slice(0, 60) }); redo(); });
    r.getElementById("jnprev")?.addEventListener("click", () => { s.jn.pg = Math.max(0, (s.jn.pg || 0) - 1); redo(); });
    r.getElementById("jnnext")?.addEventListener("click", () => { s.jn.pg = (s.jn.pg || 0) + 1; redo(); });
    ["jngo", "jnsave", "jnprint", "jndl"].forEach((id) => r.getElementById(id)?.addEventListener("click", (e) => this._jnGo(e.currentTarget.dataset.how)));
  }
  // the buttons that open it, wherever they are (tank popup, Money)
  _jnWire(t) {
    const r = this.shadowRoot;
    r.getElementById("jnbtn")?.addEventListener("click", () => { if (t) this._jnOpen(t.uid, t.uid); });
    r.getElementById("moneyjournal")?.addEventListener("click", () => this._jnOpen("all", "money"));
    this._jnBind();
  }
  // makes the PDF and shares, saves, opens or downloads it; every way ends in a toast
  async _jnGo(how) {
    const s = this._state;
    if (!this._pro()) { this._getPro("journal"); return; }
    if (this._jnBusy) { this._toast("Just A Moment, Still Making The PDF"); return; }
    this._jnBusy = true;
    this.shadowRoot.querySelectorAll(".jnmodal .shacts button").forEach((b) => { b.disabled = true; });
    const done = (msg) => { this._jnBusy = false; this._toast(msg); if (s.modal === "journal") this._render(); };
    const scope = s.jn ? s.jn.scope : "all";
    try { await this._jnLoad(scope); } catch (e) { /* made without photos */ }
    let out;
    try { const doc = this._jnDoc(scope), J = window.ARC.journal, bin = J.pdf(doc); out = { name: doc.file, title: doc.title, bin, pages: doc.pages.length }; }
    catch (e) { done(`⚠️ Couldn't Make The PDF: ${e.message || e}`); return; }
    const verb = { share: "Share", save: "Save", print: "Open", download: "Download" }[how] || "Share";
    try {
      if (how === "share" || how === "save") {
        const b64 = window.ARC.journal.b64(out.bin);
        const msg = await window.ARC.sharePdf({ name: out.name, base64: b64, title: out.title, mode: how });
        done(msg === "Not Shared" ? "Not Shared" : `✅ ${msg || (how === "save" ? "Saved" : `Shared ${out.title}`)}`);
        return;
      }
      const u8 = new Uint8Array(out.bin.length); for (let i = 0; i < out.bin.length; i++) u8[i] = out.bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([u8], { type: "application/pdf" }));
      setTimeout(() => URL.revokeObjectURL(url), 120000);
      if (how === "print") {
        // the browser's own PDF view, where Print is one tap; a blocked pop-up downloads it instead
        const w = window.open(url, "_blank");
        if (w) { done(`✅ Opened ${out.title} (${out.pages} ${out.pages === 1 ? "Page" : "Pages"}): Print From There`); return; }
      }
      const a = document.createElement("a"); a.href = url; a.download = out.name; a.style.display = "none";
      this.shadowRoot.appendChild(a); a.click(); a.remove();
      done(how === "print" ? `✅ Pop-Up Blocked, So It Downloaded: ${out.name}` : `✅ Downloaded ${out.name}`);
    } catch (e) { done(`⚠️ Couldn't ${verb} The PDF: ${e.message || e}`); }
  }
  // ---- photos (kept on this device, see ARC.photos in shared.js) ----
  // Any `.phbtn[data-photo="<key>"]` button opens the picker for that key; any `[data-thumb="<key>"]` element is
  // filled with the newest photo for that key (tap it to open the viewer).
  // a livestock row's stable id (base.rid); a row the app hasn't touched yet gets exactly the id fishlogic will give it on
  // its first touch (FishLogic.ridFor: the tank-and-name id, next free -2… when taken), so its photo key never drifts.
  // (FishLogic is in the dashboard bundle and the app; the name-based fallback is only for pages without it.)
  _phRid(t, x) {
    if (x.base && x.base.rid) return String(x.base.rid);
    if (x.rid) return String(x.rid);
    const FL = typeof window !== "undefined" && window.FishLogic;
    if (FL && typeof FL.ridFor === "function") return FL.ridFor({ id: t.id, gone: t.gone, livestock: t.livestock }, x.name, 0);
    return `r-${t.id}-${String(x.name || "").trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")}`;
  }
  // a Move that took every animal of a row (it is at 0 now): the row's photos go with them, to the row they're in now on
  // the other tank (its id from the Moved In entry, else the id that row has or will get). Returns the toast's note.
  async _phFollowMove(t, row, dest, what, inId, full) {
    const P = this._P();
    if (!row || !P.available() || typeof P.rekey !== "function") return "";
    try {
      const src = this._items(F_TANKS).map((x) => parse(x.description)).find((x) => x && x.id === t.id);
      const now = src && (src.livestock || []).find((x) => x && ((row.base && x.base && x.base.rid === row.base.rid) || x.name === row.name));
      if (!(now ? zeroRow(now) : full)) return "";
      const inn = inId ? this._items(F_LOG).map((x) => parse(x.description)).find((x) => x && String(x.id) === String(inId)) : null;
      const d2 = this._items(F_TANKS).map((x) => parse(x.description)).find((x) => x && x.id === dest.id) || dest;
      const drow = (d2.livestock || []).find((x) => x && ((inn && inn.rid && x.base && x.base.rid === inn.rid) || x.name === what));
      const rid = inn && inn.rid ? String(inn.rid) : this._phRid(d2, drow || { name: what });
      const n = await P.rekey(P.rowKey(t.id, this._phRid(t, row)), P.rowKey(dest.id, rid));
      if (n) { this._phNewest = Object.create(null); this._phFill && this._phFill(); }
      return n ? ` · ${n === 1 ? "Its Photo Moved" : "Its Photos Moved"} Too` : "";
    } catch (e) { return " · ⚠️ Photos Stayed On The Old Row"; }
  }
  _phBtn(key, label, text = "📷") { return this._P().available() ? `<button class="phbtn" data-photo="${esc(key)}" aria-label="Add Photo: ${esc(label)}">${text}</button>` : ""; }
  // label: what the photo is of (for "View Photos: <label>")
  _phThumb(key, cls = "", label = "") { return this._P().available() ? `<span class="phthumb ${cls}" data-thumb="${esc(key)}" data-label="${esc(label)}"></span>` : ""; }
  _phBind() {
    if (this._phBound) return;
    this._phBound = true;
    this.shadowRoot.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest(".phbtn[data-photo]");
      if (b) { e.preventDefault(); this._phPick(b.dataset.photo); return; }
      const th = e.target.closest && e.target.closest("[data-thumb]");
      if (th && th.querySelector("img") && !th.classList.contains("phnoview")) { e.preventDefault(); this._phOpen(th.dataset.thumb, th); }
    });
    this.shadowRoot.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const th = e.target.closest && e.target.closest("[data-thumb]");
      if (th && th.querySelector("img")) { e.preventDefault(); this._phOpen(th.dataset.thumb, th); }
    });
  }
  // fill the thumbnails in the page (called after each render)
  _phFill() {
    if (window.ARC.photoTL && this._app && this._app()) window.ARC.photoTL.fill(this); // (the app's Photos tab: cards/phototimeline.js)
    this._phSrcKeep();
    const P = this._P();
    if (!P.available()) return;
    if (this._phRev !== P.rev) { this._phNewest = Object.create(null); this._phRev = P.rev; if (this._phImgs) this._phImgs.clear(); } // a backup restore added photos
    this._phNewest = this._phNewest || Object.create(null);
    const els = [...this.shadowRoot.querySelectorAll("[data-thumb]")];
    // the img elements painted last time, by key and look: a redraw puts the same elements back (a photo's data is a few
    // hundred KB: no HTML to parse and no image to decode again on every redraw)
    const kept = this._phImgs = this._phImgs || new Map(), used = new Set();
    const paint = (el, d) => {
      if (!el.isConnected) return;
      const banner = el.classList.contains("phbanner");
      const ok = d && (P.ok ? P.ok(d) : P.validData(d.data));
      { const pc = el.closest(".k-pcard"); if (pc) pc.classList.toggle("k-pcard-noph", !ok); } // (the app's photo card: a short strip without one)
      // (the app's photo cards and tank page: the photo whole at its own shape on a blurred copy of itself, never cropped)
      const fill = el.classList.contains("phfill"), noview = el.classList.contains("phnoview");
      if (!ok) el.textContent = "";
      else {
        const alt = fill ? (noview ? "" : banner ? "Tank Photo" : "Photo") : banner ? "Tank Photo" : "Photo";
        // drawn from a smaller copy where the browser can make one (cards: 960 px, small thumbnails: 320 px); the first time,
        // the photo shows once that copy is made
        const side = fill || banner ? 960 : 320, sm = P.thumbNow ? P.thumbNow(d, side) : null;
        if (sm === undefined) {
          const k = el.dataset.thumb;
          P.thumb(d, side).then(() => { if (this._phNewest && this._phNewest[k] === d) { this._appNoisy(); this.shadowRoot.querySelectorAll("[data-thumb]").forEach((x) => { if (x.dataset.thumb === k) paint(x, d); }); this._appQuiet(); } });
          return;
        }
        const ck = `${el.dataset.thumb}|${fill ? 1 : 0}|${alt}`, was = kept.get(ck);
        let imgs = was && was.d === d && was.side === side ? was.imgs : null;
        if (imgs && imgs.some((x) => x.isConnected && x.parentNode !== el)) imgs = imgs.map((x) => x.cloneNode(false)); // the same photo twice on the page
        if (!imgs) {
          const src = sm || d.data;
          // (a page put back from aside (_appPut) still holds this photo's img elements: kept, nothing decoded again)
          const cur = el.children, same = (x, cls, a) => x && x.nodeName === "IMG" && x.className === cls && x.getAttribute("src") === src && x.getAttribute("alt") === a;
          if (el.childNodes.length === (fill ? 2 : 1) && (fill ? same(cur[0], "phbg", "") && same(cur[1], "phfg", alt) : same(cur[0], "", alt))) imgs = [...cur];
        }
        if (!imgs) {
          const src = sm || d.data;
          const mk = (cls, a) => { const i = document.createElement("img"); if (cls) i.className = cls; i.setAttribute("src", src); i.setAttribute("alt", a); i.decoding = "async"; return i; };
          if (fill) { const bg = mk("phbg", ""); bg.setAttribute("aria-hidden", "true"); imgs = [bg, mk("phfg", alt)]; }
          else { const i = mk("", alt); i.setAttribute("loading", "lazy"); imgs = [i]; }
        }
        kept.set(ck, { d, imgs, side }); used.add(ck);
        if (el.childNodes.length !== imgs.length || imgs.some((x, i) => el.childNodes[i] !== x)) el.replaceChildren(...imgs);
      }
      if (ok && !noview) { el.setAttribute("role", "button"); el.setAttribute("tabindex", "0"); el.setAttribute("aria-label", el.dataset.label ? `View Photos: ${el.dataset.label}` : "View Photos"); } else { el.removeAttribute("role"); el.removeAttribute("tabindex"); el.removeAttribute("aria-label"); }
      d = ok ? d : null;
      if (banner) el.hidden = !d;
    };
    const need = new Set();
    els.forEach((el) => { const k = el.dataset.thumb; if (k in this._phNewest) paint(el, this._phNewest[k]); else if (el.classList.contains("phbanner")) el.hidden = true; if (!(k in this._phNewest)) need.add(k); });
    for (const ck of [...kept.keys()]) if (!used.has(ck)) kept.delete(ck); // only what is on the page now is kept
    need.forEach((k) => {
      const L = this._phLoading = this._phLoading || new Set();
      if (L.has(k)) return;
      L.add(k);
      P.list(k).then((l) => { this._phNewest[k] = (P.cover ? P.cover(l) : l[0]) || null; }, () => { this._phNewest[k] = null; })
        .then(() => { this._phLoading.delete(k); this._appNoisy(); this.shadowRoot.querySelectorAll("[data-thumb]").forEach((el) => { if (el.dataset.thumb === k) paint(el, this._phNewest[k]); }); this._appQuiet(); });
    });
  }
  _phPick(key) {
    const P = this._P();
    if (!P.available()) { this._toast("⚠️ Couldn't Save The Photo: This Browser Can't Keep Photos"); return; }
    // the camera (capture: the phone's camera app) or the photo picker; both save through _phSave the same way
    const open = (cam) => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = "image/*"; inp.style.display = "none";
      if (cam) inp.setAttribute("capture", "environment");
      const done = () => inp.remove();
      inp.addEventListener("change", () => { const f = inp.files && inp.files[0]; done(); if (f) this._phSave(key, f); });
      inp.addEventListener("cancel", done);
      document.body.appendChild(inp);
      inp.click();
    };
    // the phone app asks first: 📷 Take Photo or 🖼️ Choose From Photos (test1320); the dashboard opens the picker as before
    if (this._app()) this._phSource(open); else open(false);
  }
  async _phSave(key, file) {
    const P = this._P();
    try {
      const data = await P.resize(file);
      try { await P.add(key, data); }
      catch (e) {
        if (!e || e.code !== "full") throw e;
        let ok = false; try { ok = window.confirm(`This has ${e.have || P.MAX_PER_KEY} photos already. Remove the oldest to make room?`); } catch (e2) { ok = false; }
        if (!ok) { this._toast("⚠️ Photo Not Saved: Nothing Was Removed"); return; }
        await P.add(key, data, { dropOldest: true });
      }
      this._toast("✅ Photo Saved");
      await this._phRefresh(key);
      // the app's Tanks: a tank's first photo moves it from the rows to the cards (and the photo cache knows it now)
      if (this._app && this._app() && this._P()) { try { const l = await this._P().list(key); this._phNewest[key] = l[0] || null; } catch (e) { /* drawn next time */ } this._render(); }
    } catch (e) { this._toast(`⚠️ Couldn't Save The Photo: ${(e && e.message) || e}`); }
  }
  // reload one key's newest photo and repaint (and the viewer, if it's showing this key)
  async _phRefresh(key) {
    this._phNewest = this._phNewest || Object.create(null);
    delete this._phNewest[key];
    if (this._pv && this._pv.key === key) { try { this._pv.list = await this._P().list(key); } catch (e) { this._pv.list = []; } this._pv.i = Math.min(this._pv.i, Math.max(0, this._pv.list.length - 1)); this._pv.del = false; this._phViewer(); }
    this._phFill();
  }
  async _phOpen(key, from) {
    try {
      const list = await this._P().list(key);
      if (!list.length) return;
      this._pv = { key, list, i: 0, del: false, focus: true, from: from || null };
      this._phViewer();
    } catch (e) { this._toast(`⚠️ Couldn't Open The Photos: ${(e && e.message) || e}`); }
  }
  // closes the viewer; focus goes back to the photo that opened it (or another thumbnail of that key, after a redraw)
  _phClose() {
    const v = this._pv;
    this._pv = null; if (this._pvEl) { this._pvEl.remove(); this._pvEl = null; }
    if (!v) return;
    const back = (v.from && v.from.isConnected && v.from.querySelector("img")) ? v.from
      : [...this.shadowRoot.querySelectorAll("[data-thumb]")].find((x) => x.dataset.thumb === v.key && x.querySelector("img"));
    try { if (back) back.focus(); } catch (e) { /* not focusable */ }
  }
  // the full-screen viewer: lives outside the page markup so a re-render doesn't lose it
  _phViewer() {
    const v = this._pv;
    if (!v) { if (this._pvEl) { this._pvEl.remove(); this._pvEl = null; } return; }
    if (!v.list.length) { this._phClose(); return; }
    let el = this._pvEl;
    if (!el) {
      el = this._pvEl = document.createElement("div");
      el.id = "phv"; el.className = "phv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Photo Viewer"); el.tabIndex = -1;
      let x0 = null;
      el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      el.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) this._phStep(dx < 0 ? 1 : -1); });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); this._phClose(); }
        else if (e.key === "ArrowRight") this._phStep(1);
        else if (e.key === "ArrowLeft") this._phStep(-1);
        else if (e.key === "Tab") { // focus stays in the viewer
          const bs = [...el.querySelectorAll("button:not([disabled])")]; if (!bs.length) return;
          const i = bs.indexOf(this.shadowRoot.activeElement);
          e.preventDefault(); bs[(i < 0 ? (e.shiftKey ? bs.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + bs.length) % bs.length)].focus();
        }
      });
      el.addEventListener("click", (e) => {
        const b = e.target.closest && e.target.closest("[data-pv]");
        e.stopPropagation();
        if (!b) return;
        const a = b.dataset.pv;
        if (a === "close") this._phClose();
        else if (a === "prev") this._phStep(-1);
        else if (a === "next") this._phStep(1);
        else if (a === "del") this._phDelete();
      });
    }
    const cur = v.list[v.i], n = v.list.length;
    // the button that had focus (redrawing replaces it): focus goes back to the same one, so Escape and the keys keep working
    const act = this.shadowRoot.activeElement, had = act && el.contains(act) ? (act.dataset && act.dataset.pv) || "box" : null;
    const d = new Date(+cur.at), when = isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    el.innerHTML = `<div class="pvbar"><span>${v.i + 1} / ${n}${when ? ` · ${esc(when)}` : ""}</span><button data-pv="close" aria-label="Close">✕</button></div>
      <div class="pvimg">${this._P().validData(cur.data) ? `<img src="${esc(cur.data)}" alt="Photo ${v.i + 1} Of ${n}">` : ""}</div>
      <div class="pvbar"><button data-pv="prev" aria-label="Previous Photo" ${n < 2 ? "disabled" : ""}>‹</button><button data-pv="del" class="${v.del ? "danger" : ""}">${v.del ? "Tap Again To Delete" : "🗑️ Delete"}</button><button data-pv="next" aria-label="Next Photo" ${n < 2 ? "disabled" : ""}>›</button></div>`;
    if (el.parentNode !== this.shadowRoot) this.shadowRoot.appendChild(el);
    if (v.focus) { v.focus = false; el.focus(); }
    else if (had) { const b = had === "box" ? null : el.querySelector(`[data-pv="${had}"]:not([disabled])`); (b || el).focus(); }
  }
  _phStep(d) { const v = this._pv; if (!v || v.list.length < 2) return; v.i = (v.i + d + v.list.length) % v.list.length; v.del = false; this._phViewer(); }
  async _phDelete() {
    const v = this._pv; if (!v) return;
    if (!v.del) { v.del = true; (this._armAt = this._armAt || {}).phdel = performance.now(); this._phViewer(); clearTimeout(this._phDelT); this._phDelT = setTimeout(() => { if (this._pv === v && v.del) { v.del = false; this._phViewer(); } }, 4000); return; }
    if (this._armFresh("phdel")) return; // the second half of a double tap is not the confirm (Duet E13 #3)
    if (v.busy) return; // a quick second tap while the first is deleting
    v.busy = true;
    const cur = v.list[v.i];
    try { await this._P().remove(cur.id); this._toast("✅ Photo Deleted"); }
    catch (e) { v.busy = false; v.del = false; this._phViewer(); this._toast(`⚠️ Couldn't Delete The Photo: ${(e && e.message) || e}`); return; }
    v.busy = false;
    v.list.splice(v.i, 1); v.i = Math.min(v.i, v.list.length - 1); v.del = false;
    await this._phRefresh(v.key);
    this._phViewer();
  }
  // the photo keys something on screen can show: every tank (archived too), its livestock rows and its plants (removed
  // plants too: they can be restored). Photos of removed rows, deleted tanks and never-saved plants are "not attached".
  _phAttached() {
    const P = this._P(), keys = new Set(), loose = new Set();
    (this._model().tanks || []).forEach((t) => {
      if (t.id == null || t.id === "") return;
      keys.add(P.tankKey(t.id));
      if (t.broken) { loose.add(String(t.id).replace(/:/g, "_")); return; } // can't be read now: keep all its photos
      (t.livestock || []).forEach((x) => { if (x && x.name != null) keys.add(P.rowKey(t.id, this._phRid(t, x))); });
      // a merged plant's photos may still be under an id merged into it (until they are moved): attached too
      (Array.isArray(t.plants2) ? t.plants2 : []).forEach((p) => { if (p && p.id != null) [p.id, ...(Array.isArray(p.ids) ? p.ids : [])].forEach((id) => keys.add(P.plantKey(t.id, id))); });
      this._hlCases(t).forEach((l) => keys.add(this._hlKey(l._d.id))); // a health case's photos (entry:<case id>)
    });
    return (k) => keys.has(k) || loose.has(String(k).split(":")[1]);
  }
  async _phOrphans() {
    const P = this._P();
    if (!P.available() || !(this._model().tanks || []).length) return []; // nothing loaded yet: say nothing
    const on = this._phAttached();
    return (await P.all()).filter((x) => !on(x.key));
  }
  // Export popup: "N Photos Not Attached To Anything" with Delete (asks first, toasts)
  async _phOrphanShow() {
    const box = this.shadowRoot.getElementById("phorph"); if (!box) return;
    let list = [];
    try { list = await this._phOrphans(); } catch (e) { list = []; }
    if (!box.isConnected) return;
    const n = list.length;
    box.innerHTML = n ? `<div class="kv small" style="margin-top:6px"><span class="muted">${n} Photo${n === 1 ? "" : "s"} Not Attached To Anything</span><span><button class="link small danger" id="phorphdel">🗑️ Delete</button></span></div>` : "";
    box.querySelector("#phorphdel")?.addEventListener("click", async () => {
      if (this._phOrphBusy) return; // a quick second tap: it runs once
      this._phOrphBusy = true;
      try { await doDel(); } finally { this._phOrphBusy = false; }
    });
    const doDel = async () => {
      let ok = false; try { ok = window.confirm(`Delete ${n} photo${n === 1 ? "" : "s"} that ${n === 1 ? "isn't" : "aren't"} attached to any tank, livestock or plant? This can't be undone.`); } catch (e) { ok = false; }
      if (!ok) { this._toast("Nothing Deleted"); return; }
      try { const k = await this._P().removeMany(list.map((x) => x.id)); this._toast(`✅ Deleted ${k} Photo${k === 1 ? "" : "s"}`); }
      catch (e) { this._toast(`⚠️ Couldn't Delete The Photos: ${(e && e.message) || e}`); }
      this._phNewest = Object.create(null);
      this._phOrphanShow();
    };
  }
  // a plant merged into another (its id in the kept plant's `ids`): its photos move to the kept plant's key, once per
  // id per session (rekey never deletes; a failed move is tried again on a later render; a restore, which can bring
  // back photos under the old id, lets it look again)
  _phRekeyMerged() {
    const P = this._P();
    if (!P.available() || typeof P.rekey !== "function") return;
    const done = PH_REKEYED;
    if (done.rev !== P.rev) { done.clear(); done.rev = P.rev; }
    (this._model().tanks || []).forEach((t) => {
      if (t.id == null || t.id === "" || t.broken) return;
      (Array.isArray(t.plants2) ? t.plants2 : []).forEach((p) => {
        if (!p || p.id == null || !Array.isArray(p.ids)) return;
        p.ids.forEach((id) => {
          const from = P.plantKey(t.id, id), to = P.plantKey(t.id, p.id), k = `${from}>${to}`;
          if (String(id) === String(p.id) || done.has(k)) return;
          done.add(k);
          P.rekey(from, to).then((n) => { if (n) { done.rev = P.rev; this._phNewest = Object.create(null); this._phFill(); } }, () => done.delete(k)); // (its own move isn't a restore)
        });
      });
    });
  }
  // Export popup (the app): how big each backup file is, with and without photos (photos are read without their data)
  async _exSizes() {
    const r = this.shadowRoot, a = r.getElementById("ex_json_sz"), b = r.getElementById("ex_jsonnp_sz");
    if (!a && !b) return;
    let base = 0, ph = { n: 0, size: 0 };
    try { base = this._exportData("json").text.length; } catch (e) { return; }
    try { const P = this._P(); if (P.available()) { const l = await (P.index ? P.index() : P.all()); ph = { n: l.length, size: l.reduce((n, x) => n + (x.size != null ? x.size : String(x.data || "").length) + 60, 0) }; } } catch (e) { ph = null; }
    const mb = (n) => (n < 1048576 ? "Under 1 MB" : `About ${Math.round(n / 1048576)} MB`);
    if (a && a.isConnected) a.textContent = ph ? ` · ${ph.n ? `${ph.n} Photo${ph.n === 1 ? "" : "s"} · ` : ""}${mb(base + ph.size)}` : "";
    if (b && b.isConnected) b.textContent = ` · ${mb(base)}`;
  }
  // Full Backup: the file plus this device's photos (base64). Over 50 MB: asks first.
  async _backupWithPhotos(file) {
    const P = window.ARC.photos; // (this device's own photos: Home Assistant's are in Home Assistant's backups)
    if (!P.available()) return file;
    let all;
    try { all = await P.all(); } catch (e) { this._toast(`⚠️ Couldn't Read The Photos, So The Backup Has None: ${(e && e.message) || e}`); return file; }
    if (!all.length) return file;
    const size = file.text.length + all.reduce((n, x) => n + x.data.length + 60, 0);
    if (size > 50 * 1024 * 1024) {
      let ok = false; try { ok = window.confirm(`Include Photos? With them this backup is about ${Math.round(size / 1048576)} MB.`); } catch (e) { ok = false; }
      if (!ok) { this._toast("Backup Made Without Photos"); return file; }
    }
    const doc = JSON.parse(file.text);
    doc.photos = all.map((x) => (P.out ? P.out(x) : { key: x.key, at: x.at, data: x.data }));
    return { ...file, text: JSON.stringify(doc, null, 2) };
  }
  // ---- export: CSV spreadsheets and a full JSON backup ----
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js)
  _exportYears(logs) {
    const ys = new Set([todayStr().slice(0, 4)]);
    logs.forEach((l) => { if (["sale", "expense", "added"].includes(l._d.type) && /^\d{4}/.test(l._d.date || "")) ys.add(l._d.date.slice(0, 4)); });
    return [...ys].sort().reverse();
  }
  _searchHtml() {
    const s = this._state;
    return `<div class="overlay" id="ov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Search</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <input type="search" id="sq" class="wide" style="width:100%;box-sizing:border-box" placeholder="Tanks, Livestock, Plants, Log" aria-label="Search" autocomplete="off" value="${esc(s.q || "")}">
      ${this._searchEditHtml()}<div id="sres">${this._searchResultsHtml(s.q || "")}</div></div></div>`;
  }
  // a General (no tank) entry opened from Search is edited right here, above the results
  // "Delete This Entry" under an entry opened from Search (tap ✕ twice; the delete toasts), however old it is
  _searchDelHtml(l) {
    const conf = this._state.confirmDel === l.uid;
    return `<div class="logline"><div class="muted small">Delete This Entry</div><span class="lbtns"><button class="del ${conf ? "on" : ""}" data-del="${esc(l.uid)}" data-eid="${F_LOG}" data-label="${esc(l.summary)}" data-said="${esc(this._editLogHeader(l))}" aria-label="${conf ? "Tap Again To Delete" : "Delete"} ${esc(this._editLogHeader(l))}">${conf ? "Tap Again To Delete" : "✕"}</button></span></div>`;
  }
  // @lazy end
  _editDelHtml(l) { return this._state.fromSearch && this._state.open && this._state.modal !== "search" ? this._searchDelHtml(l) : ""; }
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js)
  _searchEditHtml() {
    const s = this._state; if (!s.editLog) return "";
    const m = this._model(), l = (m.logs || []).find((x) => x.uid === s.editLog); if (!l) return "";
    const del = this._searchDelHtml(l);
    return `<div id="sedit" style="margin-top:10px">${this._logList(F_LOG, [l], { tanksById: m.tanksById, hideTank: true })}${del}</div>`;
  }
  _searchResultsHtml(q) {
    const m = this._model(), res = searchModel(m, q, (l) => this._formatLog(l, { tanksById: m.tanksById }));
    if (!res.words.length) return "";
    if (!res.total) return `<div class="muted" style="margin-top:12px">No Matches</div><div class="onbempty"><span>Try Fewer Words</span><button class="primary alt small" id="sqclear">✕ Clear Search</button></div>`;
    const g = res.groups, tag = (txt) => ` <span class="badge">${txt}</span>`;
    const row = (attrs, main, sub) => `<button class="offrow" ${attrs}><b>${main}</b> <span>${sub}</span></button>`;
    const parts = [];
    if (g.tanks.length) parts.push(this._sect("Tanks") + g.tanks.map((x) => row(`data-sopen="${esc(x.uid)}"`, esc(x.name), esc([x.archived ? "Archived" : x.planned ? "Planned" : "", x.inNotes ? "Matched In Notes" : ""].filter(Boolean).join(" · ")))).join(""));
    if (g.livestock.length) parts.push(this._sect("Livestock") + g.livestock.map((x) => row(`data-sopen="${esc(x.uid)}"${x.rid ? ` data-srow="${esc(x.rid)}"` : ` data-srowname="${esc(x.name)}"`}`, esc(x.name), esc([zeroRow(x) ? "(0)" : x.count != null && x.count !== "" ? `${x.count}` : "", x.tank, x.gone ? "Removed" : "", x.archived ? "Archived" : ""].filter(Boolean).join(" · ")))).join(""));
    if (g.plants.length) parts.push(this._sect("Plants") + g.plants.map((x) => row(`data-sopen="${esc(x.uid)}" data-splant="${esc(x.id || "")}"`, esc(x.name), esc([x.tank, x.fromNote ? "From Your Notes" : "", x.gone ? "Removed" : "", x.archived ? "Archived" : ""].filter(Boolean).join(" · ")))).join(""));
    if (g.log.length) parts.push(this._sect("Log") + g.log.map((x) => row(`data-sle="${esc(x.log.uid)}" data-sopen="${esc(x.tankUid || "")}" data-sgone="${x.log._d && x.log._d.tankId && !x.tankUid ? 1 : ""}" data-smoney="${!x.tankUid && ["sale", "expense"].includes(x.log._d && x.log._d.type) ? 1 : ""}"`, esc(this._formatLog(x.log, { tanksById: m.tanksById })), esc([x.log._d && x.log._d.note ? this._noteShown(x.log._d.note) : "", x.archived ? "Archived" : ""].filter(Boolean).join(" · ")))).join(""));
    return parts.join("") + (res.total > res.shown ? `<div class="muted small" style="margin-top:8px">Showing ${res.shown} Of ${res.total}</div>` : "");
  }
  _searchBindResults() {
    const r = this.shadowRoot, s = this._state;
    r.querySelectorAll("[data-sopen]").forEach((el) => el.addEventListener("click", () => {
      const reset = { modal: null, ev: "note", confirmDel: null, editing: null, moving: null, whatSel: null, confirmArch: null, editLog: null, wparam: null, wgraph: null, recentN: 12, recentFocus: null, plHist: null, fcatSet: false, fromSearch: true, hiLs: null, hiScroll: false };
      const uid = el.dataset.sopen, le = el.dataset.sle;
      if (le) {
        if (el.dataset.sgone) { this._toast("⚠️ That Entry's Tank Is Gone"); return; }
        const m = this._model(), t = uid ? (m.tanks || []).find((x) => x.uid === uid) : null;
        if (uid && !t) { this._toast("⚠️ That Entry's Tank Is Gone"); return; }
        if (t) {
          // only the entry's neighbourhood is drawn, not the whole history of the tank
          const pos = t.logs.length - 1 - t.logs.findIndex((x) => x.uid === le);
          Object.assign(s, reset, { open: uid, recentFocus: pos >= 12 ? le : null });
        } else if (el.dataset.smoney) { Object.assign(s, reset, { open: null, modal: "money" }); const it = (this._model().logs || []).find((x) => x.uid === le); this._moneyFocusOn(it && it._d, !!(it && it._d && it._d.type === "sale")); Object.assign(s, { moneySaleN: 9999, moneyBuyN: 9999 }); }
        else Object.assign(s, { editLog: le, editLogEid: F_LOG, confirmDel: null }, { modal: "search" }); // General entry: edited in the Search popup itself
        Object.assign(s, { editLog: le, editLogEid: F_LOG });
        this._skipLe = true;
      } else Object.assign(s, reset, { open: uid, plHist: el.dataset.splant || null }, el.dataset.srow || el.dataset.srowname ? { hiLs: { rid: el.dataset.srow || "", name: el.dataset.srowname || "" }, hiScroll: true } : {});
      this._render();
      // an entry opened from Search: scrolled into view in the tank popup, flashed and its first box focused (as Money does)
      if (le && s.open) setTimeout(() => {
        const ed = this.shadowRoot && this.shadowRoot.querySelector("#ov .logedit"); if (!ed) return;
        try { ed.scrollIntoView({ block: "center" }); } catch (e) { /* no layout */ }
        ed.classList.add("hiflash"); setTimeout(() => ed.classList.remove("hiflash"), 1600);
        const f = ed.querySelector("input, select"); if (f) { try { f.focus({ preventScroll: true }); } catch (e) { /* no focus */ } }
      }, 30);
    }));
  }
  _exportHtml(logs) {
    const s = this._state, years = this._exportYears(logs), yr = years.includes(s.exYear) ? s.exYear : years[0];
    const app = !!(window.ARC && window.ARC.saveFile);
    const row = (title, sub, id, extra = "") => `<div class="kv"><span>${title}<br><span class="muted small">${sub}</span>${extra}</span><span><button class="primary small" id="${id}">${app ? "Share" : "Download"}</button><br><button class="link small" id="${id}_c">Copy</button></span></div>`;
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Export</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div class="msub">Spreadsheet files (CSV) open in Excel, Google Sheets or Numbers.</div>
      ${row("Full Log", `Every Entry, One Row Each (${logs.length})`, "ex_log")}
      ${row("Sales &amp; Purchases", "One Year, For Taxes", "ex_money", `<select id="ex_year" aria-label="Year">${years.map((y) => `<option ${y === yr ? "selected" : ""}>${y}</option>`).join("")}</select>`)}
      ${row("Full Backup", this._hass && this._hass.local ? `Tanks, Log, Supplies And Photos (Backup File)${app ? `<span id="ex_json_sz"></span>` : ""}` : "Tanks, Log, Supplies And Page Settings (Backup File)", "ex_json")}${app && this._hass && this._hass.local && this._P().available() ? row("Backup Without Photos", `Tanks, Log And Supplies (Backup File)<span id="ex_jsonnp_sz"></span>`, "ex_jsonnp") : ""}
      ${this._P().available() ? `<div class="muted small" style="margin-top:10px">Photos stay on this device (included in exported backups)</div><div id="phorph" aria-live="polite"></div>` : ""}
      ${app ? "" : `<div class="muted small" style="margin-top:10px">If a download doesn't start in the Home Assistant app, tap Copy and paste it into a note or email.</div>`}
    </div></div>`;
  }
  // @lazy end
  _exportData(kind, year) {
    const today = todayStr();
    const { logs, tanks, tanksById, money } = this._model();
    const tname = (id) => (id && tanksById[id] ? tanksById[id].name : "General");
    if (kind === "log") {
      const keys = [...new Set(logs.flatMap((l) => Object.keys(l._d).filter((k) => k.startsWith("p_") && l._d[k] != null && l._d[k] !== "")))].map((k) => k.slice(2));
      const custom = {}; tanks.forEach((t) => t.wp.forEach((p) => { if (p.name) custom[p.k] = p; }));
      // the CSV is always in °F (as stored), so the Temp column is labelled "Temp (°F)" whatever unit the card shows
      const tu0 = TU; TU = "F";
      const head = keys.map((k) => { const p = custom[k] || { k }; const u = wpUnit(p); return `${p.name || wpNameByKey(k)}${u ? ` (${u})` : ""}`; });
      TU = tu0;
      const timed = logs.some((l) => l._d.type === "test" && l._d.time); // (a Time column once a test has its time of day)
      const inch = logs.some((l) => l._d.type === "topoff" && +l._d.in > 0); // (Top Off by the inch: its own columns, test3113)
      const rows = [["Date", "Tank", "Type", "What", "Count", "Percent", "Price", "Fee", "Buyer", "Platform", "From", "Category", "Amount", "Unit", ...head, ...(timed ? ["Time"] : []), ...(inch ? ["Top Off Gallons", "Inches"] : []), "Note"]];
      logs.filter((l) => !l._d.sampleKit && !isKitT(tanksById[l._d.tankId])).forEach((l) => { const d = l._d; rows.push([d.date || "", tname(d.tankId), d.move === "out" ? "Moved Out" : d.move === "in" ? "Moved In" : F_LABEL[d.type] || d.type || "", d.what || "", d.count ?? "", d.pct ?? "", d.price ?? "", d.fee ?? "", d.buyer || "", d.platform || "", d.seller || "", d.cat || "", d.amount ?? "", d.unit || "", ...keys.map((k) => d[`p_${k}`] ?? ""), ...(timed ? [d.type === "test" && d.time ? clockTxt(d.time) : ""] : []), ...(inch ? (d.type === "topoff" ? [+d.gal > 0 ? +d.gal : "", +d.in > 0 ? +d.in : ""] : ["", ""]) : []), d.note || ""]); });
      return { name: `siphon-log-${today}.csv`, text: BOM + toCsv(rows), mime: "text/csv" };
    }
    if (kind === "money") {
      // every sale and purchase of the period, as Money lists them: one saved without a price has a blank Amount; an online
      // order says its Status (On Order / Arrived / Cancelled: a cancelled one stays, its payment counts as Spent as in Money)
      const M = window.ARC.MONEY, ST = { open: "On Order", arrived: "Arrived", cancelled: "Cancelled" };
      const rows = [["Date", "Kind", "Tank", "What", "Qty", "Amount $", "Fee $", "Category", "Buyer", "Platform", "From", "Status", "Note"]];
      const all = money.moneySales.map((x) => ({ ...x, kind: "Sale" })).concat(money.moneySpends.map((x) => ({ ...x, kind: x.item._d.type === "added" ? "Livestock Added" : "Purchase" })))
        .concat((money.moneyUnpriced || []).map((x) => ({ ...x, kind: x.sale ? "Sale" : "Purchase" })))
        .filter((x) => x.date.startsWith(year)).sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.sortKey - b.sortKey);
      all.forEach((x) => { const d = x.item._d; rows.push([x.date, x.kind, x.entity, x.what, d.count ?? "", x.noPrice ? "" : x.price, d.fee ?? "", x.cat, M.personName(x.buyer || ""), M.platformName(d.platform), M.personName(d.seller || ""), x.kind === "Sale" ? "" : ST[M.orderOf(x)] || "", d.note || ""]); });
      return { name: `siphon-money-${year || "all-time"}.csv`, text: BOM + toCsv(rows), mime: "text/csv" };
    }
    const raw = (eid) => this._items(eid).map((x) => ({ summary: x.summary, status: x.status, description: x.description }));
    const ext = window.ARC && typeof window.ARC.fishBackupExtra === "function" ? window.ARC.fishBackupExtra() : null; // (the app's own extras, e.g. its Pet Sitter Sheet settings; the dashboard has none)
    const doc = { format: "fish-room-backup", version: 1, exported: new Date().toISOString(), ...(ext && typeof ext === "object" ? { ...(ext.sitter ? { sitter: ext.sitter } : {}), ...(ext.maint ? { maint: ext.maint } : {}), ...(Array.isArray(ext.ownSpecies) ? { ownSpecies: ext.ownSpecies } : {}), ...(ext.remind ? { remind: ext.remind } : {}) } : {}), lists: { tanks: raw(F_TANKS), log: raw(F_LOG), supplies: raw(F_SUP), notes: raw("todo.fish_notes"), deleted: raw(F_DEL) } };
    const plans = this._app() && window.ARC && window.ARC.PLANS ? window.ARC.PLANS.all() : []; if (plans.length) doc.plans = plans; // (Stocking Planner, app only)
    return { name: `siphon-backup-${today}.json`, text: JSON.stringify(doc, null, 2), mime: "application/json" };
  }
  async _download({ name, text, mime }) {
    // The phone app sets window.ARC.saveFile (a WebView can't download): it resolves with a message, or throws.
    const save = window.ARC && window.ARC.saveFile;
    if (save) {
      try { const msg = await save({ name, text, mime }); this._toast(`✅ ${msg || `Saved ${name}`}`); }
      catch (e) { this._toast(`⚠️ Couldn't Share ${name}: ${e.message || e}. Try Copy.`); }
      return;
    }
    try {
      const url = URL.createObjectURL(new Blob([text], { type: mime }));
      const a = document.createElement("a");
      a.href = url; a.download = name; a.style.display = "none";
      this.shadowRoot.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      this._toast(`✅ Downloaded ${name}`);
    } catch (e) { this._toast(`⚠️ Couldn't Download: ${e.message || e}. Try Copy.`); }
  }
  async _copy({ name, text }) {
    // the phone app sets window.ARC.copyText (Android's own clipboard); browsers use navigator.clipboard
    const copy = window.ARC && window.ARC.copyText;
    if (text.startsWith(BOM)) text = text.slice(1);
    try { await (copy ? copy(text) : navigator.clipboard.writeText(text)); this._toast(`✅ Copied ${name}`); }
    catch (e) { this._toast(`⚠️ Couldn't Copy: ${e.message || e}`); }
  }

  // ---- Calculators (free): cards/calculators.js (window.ARC.CALC) draws the popup and does the sums; this block gives it
  // the tanks, opens it (🧮 in the header, the links in a tank's popup) and saves what it works out. Tests: test320...329.
  _calcOn() { return !!(window.ARC && (window.ARC.CALC || this._lazyHas("calc"))); }
  // a tank's water: its Volume, else what its dimensions make (approx), in its volume unit
  _calcVolOf(t) {
    const unit = VOL_UNITS.includes(t.volumeUnit) ? t.volumeUnit : "gal", du = DIM_UNITS.includes(t.dimUnit) ? t.dimUnit : "in";
    const dims = [t.dimL, t.dimW, t.dimH].every((x) => sizeNum(x) != null) ? { l: +t.dimL, w: +t.dimW, h: +t.dimH, u: du } : null;
    const g = tankGal(t); // (the one reader; the unit is gallons, US units only)
    return { vol: g, unit, approx: g != null && sizeNum(t.volume) == null, dims };
  }
  _calcCtx() {
    const s = this._state, C = window.ARC.CALC, c = s.calc || (s.calc = { tab: "wc", tank: "", v: {} });
    const { tanks, logs } = this._model();
    const list = tanks.filter((t) => !t.broken && t.id).map((t) => ({ uid: t.uid, id: t.id, name: t.name, archived: !!t.archived, doses: Array.isArray(t.doses) ? t.doses : [], ...this._calcVolOf(t) }));
    if (c.tank && !list.some((x) => x.uid === c.tank)) c.tank = "";
    // saved product rates (a Regular Dose saved from here keeps its rate), the picked tank's first, once each by name
    const cur = list.find((x) => x.uid === c.tank), rates = [], seen = new Set();
    for (const t of (cur ? [cur] : []).concat(list.filter((x) => x !== cur))) for (const d of t.doses) {
      const r = d && d.rate, k = nameKey(d && d.what);
      if (!k || seen.has(k) || !r || !(+r.amt > 0) || !(+r.per > 0) || !VOL_UNITS.includes(r.perUnit)) continue;
      seen.add(k); rates.push({ what: txt(d.what), amt: +r.amt, unit: txt(r.unit), per: +r.per, perUnit: r.perUnit });
    }
    const names = [...new Set(list.flatMap((t) => t.doses.map((d) => txt(d.what))).concat(FERTS).filter(Boolean))];
    const medNames = [...new Set(logs.filter((l) => l._d.type === "treat" && l._d.what).map((l) => txt(l._d.what)))];
    const ctx = { tanks: list, v: c.v, tab: c.tab, tank: c.tank, convSide: c.side, rates, names, medNames, doseUnits: DOSE_UNITS, tu: TU };
    const redraw = () => { this._skipIds = /^c[xu]_/; this._render(); };
    ctx.hooks = {
      save: (v) => { c.v = v; },
      side: (x) => { c.side = x; },
      tab: (k) => { c.tab = k; redraw(); },
      tank: (uid) => { this._calcSetTank(uid); redraw(); },
      shape: (k) => { c.v.cx_shape = k; redraw(); },
      toDose: (amount, unit) => { Object.assign(c.v, { cx_dnew: String(amount), cx_dnewu: unit }); c.tab = "dose"; redraw(); },
      rate: (i) => { const r = rates[i]; if (!r) return; Object.assign(c.v, { cx_dprod: r.what, cx_damt: String(r.amt), cx_dunit: r.unit, cx_dper: String(r.per), cx_dperu: r.perUnit }); redraw(); },
      copy: (text) => this._copy({ name: text, text }),
      saveDose: (u) => this._calcSaveDose(ctx, u),
      saveVol: (u) => this._calcSaveVol(ctx, u),
      treat: (u) => this._calcTreat(ctx, u),
    };
    return ctx;
  }
  // a tank picked: its volume (and dimensions) go in the boxes; No Tank keeps what's typed
  _calcSetTank(uid) {
    const c = this._state.calc; c.tank = uid || "";
    const t = this._model().tanks.find((x) => x.uid === uid && !x.broken); if (!t) return;
    const z = this._calcVolOf(t), C = window.ARC.CALC;
    // amounts typed in another unit would be read in this tank's unit: they go (as do the last tank's measurements)
    for (const [b, u] of [["cx_wcamt", "cx_wcamtu"], ["cx_dnew", "cx_dnewu"]]) if (c.v[u] && c.v[u] !== z.unit) c.v[b] = "";
    c.autoVol = z.vol != null ? String(C.fixed(z.vol, 1)) : "";
    Object.assign(c.v, { cx_vol: c.autoVol, cx_volu: z.unit, cx_wcamtu: z.unit, cx_dnewu: z.unit, cx_vou: z.unit });
    if (z.dims) Object.assign(c.v, { cx_shape: "rect", cx_vl: String(z.dims.l), cx_vw: String(z.dims.w), cx_vh: String(z.dims.h), cx_vdu: z.dims.u });
    else for (const k of ["cx_vl", "cx_vw", "cx_vh", "cx_vd", "cx_vb"]) c.v[k] = "";
  }
  // open on a tab; from a tank's popup (tankUid) it is filled in from that tank and ✕ goes back to it
  _calcOpen(tab, tankUid, back) {
    if (!window.ARC.CALC) { this._need("calc", "Calculators").then((ok) => { if (ok && window.ARC.CALC) this._calcOpen(tab, tankUid, back); }); return; }
    const s = this._state, c = s.calc || (s.calc = { tab: "wc", tank: "", v: {} });
    if (tab) c.tab = tab;
    c.from = tankUid || null; c.back = tankUid && back ? back : null;
    if (tankUid) this._calcSetTank(tankUid);
    // the same tank again: its volume is read afresh unless it was typed over (Edit Tank may have changed it)
    else if (c.tank && c.v.cx_vol === c.autoVol) this._calcSetTank(c.tank);
    else if (!c.tank && !c.picked) { const live = this._model().tanks.filter((t) => !t.archived && !t.broken && t.id); if (live.length === 1) this._calcSetTank(live[0].uid); }
    c.picked = true;
    Object.assign(s, { open: null, modal: "calc", editing: null, moving: null, editLog: null, confirmDel: null });
    this._skipIds = /^c[xu]_/; this._render();
  }
  _calcBind() { if (this._state.modal === "calc" && this._calcCtxNow) window.ARC.CALC.bind(this.shadowRoot, this._calcCtxNow); }
  // a dose as it can be measured and saved (as the popup shows it)
  _calcRoundDose(v, unit) { return window.ARC.CALC.roundDose(v, unit); }
  _calcFirstErr(u, ids) { const k = Object.keys(u.errs).find((id) => !ids || ids.some((x) => id === x || id.startsWith(x))); return k ? u.errs[k] : ""; }
  // the picked tank as saved now (null with a refusal toast when none is picked or it can't be read)
  _calcTank(ctx, what) {
    const T = ctx.tanks.find((x) => x.uid === ctx.tank);
    if (!T) { this._refuse(`Pick A Tank To ${what}`); return null; }
    const it = this._items(F_TANKS).find((x) => x.uid === T.uid);
    if (!it) { this._refuse("That Tank Is Gone"); return null; }
    return { T, raw: parse(it.description) };
  }
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js; the Calculators saves, only with Calculators open)
  // a tank save with its own Undo (puts back exactly what this save changed, unless it was changed again since)
  async _calcTankSave(T, changes, before, okMsg, undoName) {
    const s = this._state; if (s.busy) { this._toast("⚠️ Still Saving. Try Again In A Moment"); return false; }
    s.busy = "calc";
    let res; try { res = await this._script("fish_tank_update", { tank: T.id, changes }); } catch (e) { res = { ok: false, error: e.message || String(e) }; } finally { s.busy = null; }
    if (!res.ok) { this._toast(`⚠️ Not Saved: ${res.error}`); this._render(); return false; }
    const gen = this._undoGen || 0;
    let undoing = false;
    const undo = async () => {
      if (undoing) return; undoing = true;
      if (gen !== (this._undoGen || 0)) { this._toast("⚠️ That Undo Is Out Of Date: The data was replaced. Nothing changed."); return; }
      const now = parse((this._items(F_TANKS).find((x) => parse(x.description).id === T.id) || {}).description);
      if (Object.keys(changes).some((k) => JSON.stringify(now[k] ?? "") !== JSON.stringify(changes[k] ?? ""))) { this._toast(`⚠️ Couldn't Undo: ${T.name} Changed Since`); return; }
      const r = await this._script("fish_tank_update", { tank: T.id, changes: before }).catch((e) => ({ ok: false, error: e.message || String(e) }));
      this._toast(r.ok ? `↩️ Undone: ${undoName} Put Back` : `⚠️ Couldn't Undo: ${r.error}`); this._render();
    };
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: this._nice(okMsg), duration: 20000, action: { text: "Undo", action: undo } }, bubbles: true, composed: true }));
    this._render();
    return true;
  }
  async _calcSaveDose(ctx, u) {
    const v = ctx.v || {}, what = String(v.cx_dprod || "").trim().replace(/\s+/g, " ");
    const got = this._calcTank(ctx, "Save This Dose To"); if (!got) return;
    const err = this._calcFirstErr(u, ["cx_vol", "cx_damt", "cx_dper"]); if (err) { this._refuse(err); return; }
    if (!what) { this._refuse("Type The Product"); return; }
    if (!u.rd.rate) { this._refuse("Enter The Dose And The Volume It's For"); return; }
    if (u.rd.tankDose == null) { this._refuse("Enter The Water Volume"); return; }
    const { T, raw } = got, rate = u.rd.rate, amount = this._calcRoundDose(u.rd.tankDose, rate.unit);
    if (!(amount > 0)) { this._refuse(`Less Than 1 ${rate.unit.replace(/s$/, "")} For ${T.name}`); return; }
    const old = Array.isArray(raw.doses) ? raw.doses : [];
    const i = old.findIndex((d) => d && nameKey(d.what) === nameKey(what));
    const row = { ...(i >= 0 ? old[i] : { what }), amount, unit: rate.unit, rate: { amt: rate.amt, unit: rate.unit, per: rate.per, perUnit: rate.perUnit } };
    const doses = i >= 0 ? old.map((d, k) => (k === i ? row : d)) : old.concat([row]);
    if (JSON.stringify(doses) === JSON.stringify(old)) { this._toast("No Changes"); return; }
    const C = window.ARC.CALC, amt = C.withUnit(C.fmtDose(amount, rate.unit), rate.unit);
    await this._calcTankSave(T, { doses }, { doses: old }, `✅ Saved To ${T.name}'s Doses: ${row.what} ${amt} (${C.withUnit(C.fmtQ(rate.amt), rate.unit)} Per ${C.fmtQ(rate.per)} ${rate.perUnit})${i >= 0 ? "" : " · New Regular Dose"}`, `${row.what} Dose`);
  }
  async _calcSaveVol(ctx, u) {
    const got = this._calcTank(ctx, "Save This To"); if (!got) return;
    const err = this._calcFirstErr(u, ["cx_vl", "cx_vw", "cx_vh", "cx_vd", "cx_vb"]); if (err) { this._refuse(err); return; }
    if (u.rd.calcVol == null) { this._refuse("Enter Every Measurement"); return; }
    const { T, raw } = got, C = window.ARC.CALC, vol = C.fixed(u.rd.calcVol, 1);
    if (!(vol > 0)) { this._refuse("That Volume Rounds To 0"); return; }
    const ch = { volume: vol, volumeUnit: u.rd.calcUnit };
    // a rectangle's measurements go with it; a cylinder or bowfront has no L × W × H, so any older ones are cleared
    if (u.rd.dims) Object.assign(ch, { dimL: u.rd.dims.l, dimW: u.rd.dims.w, dimH: u.rd.dims.h, dimUnit: u.rd.dims.u });
    else Object.assign(ch, { dimL: "", dimW: "", dimH: "" });
    ch.size = sizeText({ ...raw, ...ch });
    const changed = Object.keys(ch).filter((k) => String(raw[k] ?? "") !== String(ch[k]));
    if (!changed.length) { this._toast("No Changes"); return; }
    const changes = {}, before = {};
    for (const k of changed) { changes[k] = ch[k]; before[k] = raw[k] == null ? "" : raw[k]; }
    const ok = await this._calcTankSave(T, changes, before, `✅ Saved To ${T.name}: ${ch.size}`, "Size");
    if (ok) { Object.assign(this._state.calc.v, { cx_vol: String(vol), cx_volu: u.rd.calcUnit }); this._skipIds = /^c[xu]_/; this._render(); }
  }
  // @lazy end
  // Start Treatment: the tank's Log Something on Treatment, filled in from the calculator (nothing is logged until Log)
  _calcTreat(ctx, u) {
    const got = this._calcTank(ctx, "Start A Treatment On"); if (!got) return;
    const err = this._calcFirstErr(u, ["cx_vol", "cx_mamt", "cx_mper", "cx_mdays", "cx_mevery"]); if (err) { this._refuse(err); return; }
    const { T } = got, v = ctx.v || {}, s = this._state;
    if (T.archived) { this._refuse(`${T.name} Is Archived`); return; }
    const what = String(v.cx_mname || "").trim().replace(/\s+/g, " ");
    const amount = u.rd.perDose != null ? this._calcRoundDose(u.rd.perDose, u.rd.unit) : null;
    Object.assign(s, { modal: null, open: T.uid, ev: "treat", tDosed: null, whatSel: null, editing: null, moving: null, editLog: null, confirmDel: null });
    s.calc.from = null;
    this._skipIds = F_NEW_EV; this._render();
    const r = this.shadowRoot, put = (id, x) => { const el = r.getElementById(id); if (el && x != null && x !== "") el.value = String(x); return !!el; };
    put("f_what", what); put("f_days", u.rd.days); if (amount > 0) put("f_amount", amount);
    // the course's reminders are daily: a dose every few days is said in the note (and the toast) so it isn't dosed daily
    const every = u.rd.every > 1 ? u.rd.every : 0;
    if (every) put("fnote", `Dose every ${every} days (${u.rd.doses} doses)`);
    const us = r.getElementById("f_unit"); if (us && amount > 0 && [...us.options].some((o) => o.value === u.rd.unit)) us.value = u.rd.unit;
    r.getElementById("ev")?.scrollIntoView({ block: "center" });
    const C = window.ARC.CALC, small = u.rd.perDose > 0 && !(amount > 0);
    if (!what && !u.rd.days && !(amount > 0)) { this._toast("💊 Treatment form opened. Not logged yet"); return; }
    if (small) { this._toast(`⚠️ Filled In Without The Dose: Less than 1 ${String(u.rd.unit).replace(/s$/, "")} for ${T.name}. Not logged yet`); return; }
    this._toast(`💊 Filled In${what ? `: ${what}` : ""}${u.rd.days ? ` · ${u.rd.days} Day${u.rd.days === 1 ? "" : "s"}` : ""}${amount > 0 ? ` · ${C.withUnit(C.fmtDose(amount, u.rd.unit), u.rd.unit)}` : ""}${every ? ` · Every ${every} Days (In The Note)` : ""}. Not Logged Yet`);
  }
  // one tank that can't be drawn must not stop the page
  _tile(t) {
    const cant = () => `<button class="tile st-none" data-open="${esc(t && t.uid)}"><div class="tname">${esc(t && t.name)}</div><div class="badge warn">⚠️ Can't Show This One</div></button>`;
    if (!t || t.broken) return cant();
    try { return this._tileHtml(t); } catch (e) { t.broken = true; return cant(); }
  }
  _tileHtml(t) {
    const soft = t.moltInfo.filter((m) => m.soft);
    const warnTile = !t.planned && (t.gearDue.length || t.outRange.length || ((t.rising.length || (t.falling || []).length || (t.swings || []).length) && this._show("alerts")) || t.treatRun.some((x) => !x.dosedToday) || (t.testInfo && (t.testInfo.due || t.testInfo.late)) || t.doseDue.length || ["due", "late"].includes(t.feedStatus) || (t.quarDone || []).length);
    const oor = t.outRange.slice(0, 2).map((x) => `${wpName(x.p)} ${fmtVal(x.p, x.v)}`).join(", ") + (t.outRange.length > 2 ? ` +${t.outRange.length - 2}` : "");
    return `<button class="tile st-${(t.status === "ok" || t.status === "none") && warnTile ? "due" : t.status}" data-open="${esc(t.uid)}">
      <div class="tname">${esc(t.name)}</div>${this._onbBadge(t)}${this._show("size") && t.size ? `<div class="tsub">${esc(t.size)}</div>` : ""}
      ${this._show("status") && (t.planned || String(t.wcDays) !== "0") ? `<div class="tstat${t.status === "none" ? " quiet" : ""}">${esc(t.statusText)}</div>` : ""}
      ${this._show("status") ? this._habTileHtml(t) : ""}
      ${!this._show("status") && !t.planned && (t.status === "late" || t.status === "due") ? `<div class="badge warn">${t.status === "late" ? "Water Change Overdue" : "Water Change Due"}</div>` : ""}
      ${t.lastWc && !t.planned && this._show("lastwc") ? `<div class="tsub">Last Water Change ${esc(agoT(t.lastWc._d.date))}${t.lastWc._d.pct ? ` · ${esc(t.lastWc._d.pct)}%` : ""}</div>` : ""}${t.lastTop && !t.planned && this._show("lasttop") ? `<div class="tsub">Last Top Off ${esc(agoT(t.lastTop._d.date))}${topAmt(t.lastTop._d) ? ` · ${esc(topAmt(t.lastTop._d))}` : ""}</div>` : ""}
      ${!t.planned && this._show("count") ? `<div class="tsub">${esc(stockLine(t))}</div>` : ""}
      ${!t.planned && (t.orders || []).length ? `<div class="badge">${esc(this._ordersLine(t.orders))}</div>` : ""}
      ${t.treatRun.map((x) => `<div class="badge${x.dosedToday ? "" : " warn"}">💊 ${esc(x.what)} Day ${x.day} Of ${x.days}${x.dosedToday ? " ✅" : ""}</div>`).join("")}
      ${(t.quarDone || []).map((x) => `<div class="badge warn">🩺 ${esc(x.name)}: Quarantine Done</div>`).join("")}
      ${t.quarNext ? `<div class="badge">🩺 ${esc(t.quarNext.name)}: ${t.quarLeft} Day${t.quarLeft === 1 ? "" : "s"} Left</div>` : ""}
      ${!this._show("alerts") ? "" : `${t.gearDue.length && !t.planned ? `<div class="badge warn">🧽 ${esc(gearBadge(t.gearDue))}</div>` : ""}
      ${t.health && ["gone", "stalled"].includes(t.health.k) ? `<div class="badge warn">${esc(t.health.text)}</div>` : t.health && t.health.k === "good" ? `<div class="badge">🥚 Breeding</div>` : ""}
      ${soft.map((m) => `<div class="badge warn">🦐 ${esc(m.who)} Molted ${esc(agoT(m.last))}</div>`).join("")}
      ${t.outRange.length ? `<div class="badge warn">⚠️ ${esc(oor)}</div>` : ""}
      ${t.rising.map((p) => `<div class="badge warn">📈 ${esc(wpName(p))} Rising</div>`).join("")}${(t.falling || []).map((p) => `<div class="badge warn">📉 ${esc(wpName(p))} Falling</div>`).join("")}${(t.swings || []).map((x) => `<div class="badge warn">⚡ ${esc(wpName(x.p))} Swing</div>`).join("")}
      ${["due", "late"].includes(t.feedStatus) ? `<div class="badge warn">🍽️ ${esc(t.feedText)}</div>` : ""}
      ${!t.planned && t.testInfo && (t.testInfo.due || t.testInfo.late) ? `<div class="badge warn">📊 Test Due</div>` : ""}
      ${!t.planned && t.doseDue.length ? `<div class="badge warn">🧪 ${t.doseDue.length > 1 ? `${t.doseDue.length} ` : ""}Dose${t.doseDue.length > 1 ? "s" : ""} Due</div>` : ""}`}
    </button>`;
  }
  // The app's page (Tanks or Today, the <ha-card>) is kept as it is when a redraw would draw it exactly the same: only
  // what is on top (a tank page, the Log sheet, a popup) is drawn again; in a big room the page is most of what a tap
  // redraws. Only when nothing but a draw changed it since it was drawn (a MutationObserver: a <details> opened, a button's
  // words changed by hand... and it is drawn from scratch), and its elements get the same fresh listeners a new page would:
  // the ones the last draw added are taken off first (LSN, recorded while a draw binds). test1080.
  _appPut(css, out) {
    const r = this.shadowRoot, st = r.firstChild, hc = st && st.nextSibling;
    const end = out.startsWith('<ha-card class="app">') ? out.indexOf("</ha-card>") : -1;
    const page = end > 0 && out.lastIndexOf("<ha-card", end) === 0 ? out.slice(0, end + 10) : null;
    const was = this._appPage;
    // (changed since it was drawn: by a tap on it, a timer, anything but a draw: drawn again)
    const dirty = this._appDirty || !this._appMo || this._appMo.takeRecords().length > 0;
    const here = !dirty && was && was.rec && was.el === hc && hc && hc.isConnected && st.nodeName === "STYLE";
    const keep = page && here && was.page === page && was.css === css;
    // A tab's page left for another tab (Tanks, Today) is put aside, and put back when the tab comes back drawn exactly
    // the same and nothing changed it while away (its own MutationObserver); a page with a box to type in never is.
    const away = this._appAway = this._appAway || [];
    let back = null;
    if (!keep && page && !this._appDirty) {
      const i = away.findIndex((x) => x.page === page && x.css === css && !x.dirty && !x.mo.takeRecords().length);
      if (i >= 0) back = away.splice(i, 1)[0];
    }
    const unbind = (root) => { for (const el of [root, ...root.querySelectorAll("*")]) { const l = LSN.get(el); if (l) { LSN.delete(el); for (const [ty, fn, o] of l) el.removeEventListener(ty, fn, o); } } };
    let mo = this._appMo;
    if (keep) {
      unbind(hc);
      hc.querySelectorAll(".xfab.mini").forEach((b) => b.classList.remove("mini")); // (as a fresh draw has it)
      while (hc.nextSibling) hc.nextSibling.remove();
      hc.insertAdjacentHTML("afterend", out.slice(end + 10));
      this._appKept = (this._appKept || 0) + 1; // (tests)
    } else {
      // the page leaving: aside (two at most), else let go
      if (here && was.page !== page && !/<(input|textarea|select)\b/.test(was.page)) {
        was.mo = mo; away.unshift(was); mo = null;
        while (away.length > 2) away.pop().mo.disconnect();
      }
      if (mo) mo.disconnect();
      mo = null;
      const hs = this._appCardHs();
      // the styles (~120 KB) stay when they're the same: a new <style> is parsed again and restyles everything (~10 ms on a slow phone)
      const sameCss = st && st.nodeName === "STYLE" && st === this._appStyleEl && this._appStyleCss === css && st.textContent === css;
      const sty = sameCss ? st : Object.assign(document.createElement("style"), { textContent: css });
      // (the new page goes in after the old one, then the old one comes out: taking out the focused element makes the
      // browser bring the page up to date there and then, and this way that is the new page's one layout, not the old
      // page's and then the new one's. After it, not before: nothing above what is on screen moves, so the scroll
      // position stays where it was)
      const old = [...r.childNodes].filter((n) => n !== sty);
      if (!sameCss) r.appendChild(sty);
      if (back) {
        unbind(back.el);
        back.el.querySelectorAll(".xfab.mini").forEach((b) => b.classList.remove("mini"));
        r.appendChild(back.el);
        back.el.insertAdjacentHTML("afterend", out.slice(end + 10));
        mo = back.mo; back.mo = null;
        this._appBackN = (this._appBackN || 0) + 1; // (tests)
      } else {
        const last = sameCss ? r.lastElementChild || sty : sty;
        last.insertAdjacentHTML("afterend", out);
        const pg = last.nextElementSibling; if (pg && pg.nodeName === "HA-CARD") this._appCardHsPut(hs, pg); // (before the old page comes out: see above)
      }
      for (const n of old) n.remove();
      this._appStyleEl = sty; this._appStyleCss = css;
    }
    const el = page ? r.firstChild && r.firstChild.nextSibling : null;
    const ent = el && el.nodeName === "HA-CARD" ? back || { page, css, el, rec: LSN_ON.root === r, dirty: false } : null;
    if (ent && !keep) { ent.rec = LSN_ON.root === r; ent.dirty = false; }
    if (keep) was.rec = LSN_ON.root === r;
    this._appPage = keep ? was : ent;
    this._appDirty = false;
    if (!keep) {
      if (mo && !ent) { mo.disconnect(); mo = null; }
      if (ent && !mo && typeof MutationObserver === "function") {
        mo = new MutationObserver(() => { ent.dirty = true; if (this._appPage === ent) this._appDirty = true; });
        mo.observe(el, { attributes: true, childList: true, subtree: true, characterData: true });
      }
      this._appMo = mo;
    }
  }
  // Tank cards off screen aren't laid out (content-visibility: auto, applayout.js) and stand in at their last height. A page
  // drawn from scratch gets each tank's last height, so a page scrolled down to a tank still shows that tank, not one a few
  // cards away (a card's height depends on its photo, chips and words). The heights are read while the phone is idle
  // after a draw (reading them during a tap would lay out the page that is being replaced).
  _appCardHs() { return this._appHs; }
  _appCardHsSoon() {
    if (this._appHsT || typeof requestIdleCallback !== "function") return;
    if (CV_OK == null) CV_OK = !!(window.CSS && CSS.supports && CSS.supports("content-visibility", "auto"));
    if (!CV_OK) return;
    // (and after scrolling: a card first drawn on the way down has its real height only from then on)
    if (!this._appHsScroll) { this._appHsScroll = true; let t = 0; window.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(() => { if (this.isConnected) this._appCardHsSoon(); }, 250); }, { passive: true }); }
    this._appHsT = requestIdleCallback(() => {
      this._appHsT = 0;
      const m = this._appHs = this._appHs || new Map(), r = this.shadowRoot, hc = r && r.querySelector("ha-card.app");
      if (!hc) return;
      for (const b of hc.querySelectorAll(".tcw > [data-open], .trw > [data-open]")) { const h = b.parentNode.getBoundingClientRect().height; if (h > 0) m.set(b.parentNode.className.split(" ")[0] + b.dataset.open, Math.round(h)); }
    }, { timeout: 2000 });
  }
  _appCardHsPut(m, pg) {
    if (!m || !m.size) return;
    for (const b of pg.querySelectorAll(".tcw > [data-open], .trw > [data-open]")) { const h = m.get(b.parentNode.className.split(" ")[0] + b.dataset.open); if (h) b.parentNode.style.containIntrinsicSize = `auto ${h}px`; }
  }
  // what a draw (or its photos painted later) changes on the page isn't a change by hand: called after each
  _appQuiet() { if (this._appMo) this._appMo.takeRecords(); }
  _appNoisy() { if (this._appMo && this._appMo.takeRecords().length) this._appDirty = true; }
  // the kit fitting the page's words to their boxes (the app kit's fitParts in apps/shared/appkit.js, Siphon app only: in a draw, or a frame after the page changed width)
  // is part of the draw: it never marks the page changed by hand (test1080, test1240)
  _appFit(fn) { if (!this._appDrawing) this._appNoisy(); try { fn(); } finally { this._appQuiet(); } }
  _render() {
    // listeners added to the app's page while it is drawn and bound are recorded (see _appPut)
    if (!this._app || !this._app() || LSN_ON.n) { if (LSN_ON.n) LSN_ON.n++; try { return this._drawPage(); } finally { if (LSN_ON.n) LSN_ON.n--; } }
    lsnOn(this.shadowRoot);
    this._appDrawing = true;
    try { return this._drawPage(); } finally { this._appDrawing = false; lsnOff(); this._appQuiet(); }
  }
  _drawPage() {
    if (!this.shadowRoot) return;
    TU = this._tempUnit();
    const hadModal = !!this.shadowRoot.getElementById("ov");
    const snap = this._snapshot(), edKeep = this._edKeep();
    this._testDraftKeep(snap);
    const s = this._state;
    const APP = this._app() ? window.ARC.APP : null; // the Siphon app's layout (layout: "app"); never on the dashboard
    if (APP) {
      // a tank page opens on Overview (a Search jump on what it shows); a new Log Something kind shows the Log tab
      if (s.open !== this._appOpenSeen) { if (!s.ttabKeep) s.ttab = s.recentFocus ? "log" : s.hiLs ? "livestock" : "overview"; s.ttabKeep = false; if (!s.open) s.appMenu = s.appMenu === "tank" ? null : s.appMenu; this._appOpenSeen = s.open; this._appEvSeen = s.ev; }
      else if (s.ev !== this._appEvSeen) { if (s.open) s.ttab = "log"; this._appEvSeen = s.ev; }
      if (s.recentFocus && s.open) s.ttab = "log";
      // a tank just added (Add Tank saved and closed): shown on Tanks, where its card is
      if (this._appPrevModal === "addtank" && !s.modal && !s.open && this._model().tanks.length) s.appTab = "tanks";
      this._appPrevModal = s.modal;
      if (s.modal !== "buy" && s.modal !== "sale") s.appReturn = null;
      // Money is a tab: with nothing else open it is the page
      if ((s.appTab || "tanks") === "money" && !s.modal && !s.open) Object.assign(s, { modal: "money" }, s.moneyPer ? {} : this._moneyOpenState());
    }
    const { tanks, tanksById, logs, sales, money, supplies } = this._model();
    const active = tanks.filter((t) => !t.archived);
    const live = active.filter((t) => !t.planned), planned = active.filter((t) => t.planned), archived = tanks.filter((t) => t.archived);
    const liveN = live.filter((t) => t.id).length; // a record with no readable id (unreadable) isn't counted as a tank in the header, as for the free limit
    const wcN = live.filter((t) => t.status === "late" || t.status === "due").length;
    const gearN = live.filter((t) => t.gearDue.length).length;
    const oorN = live.filter((t) => t.outRange.length).length;
    const feedN = live.filter((t) => ["due", "late"].includes(t.feedStatus)).length;
    const supN = supplies.filter((x) => x.low).length, expN = supplies.filter((x) => x.expired || x.expSoon).length;
    const testN = live.filter((t) => t.testInfo && (t.testInfo.due || t.testInfo.late)).length;
    const topN = live.filter((t) => t.topInfo && (t.topInfo.due || t.topInfo.late)).length; // (its own count: never a water change)
    const doseN = live.reduce((n, t) => n + t.doseDue.length, 0);
    const treatN = live.reduce((n, t) => n + (t.treatRun || []).filter((x) => !x.dosedToday).length, 0);
    const riseN = this._show("alerts") ? live.filter((t) => (t.rising || []).length).length : 0;
    const trendN = this._show("alerts") ? live.filter((t) => (t.falling || []).length || (t.swings || []).length).length : 0; // 📉 Falling or ⚡ Swing
    const qDoneT = live.filter((t) => (t.quarDone || []).length);
    const jobN = live.reduce((n, t) => n + (t.jobList || []).filter((j) => j.isDue).length, 0); // (Add A Job)
    const ordN = (this._model().openOrders || []).length;
    const dueTxt = [ordN ? `📦 ${ordN} On Order` : "", wcN ? `${wcN} Water Change${wcN > 1 ? "s" : ""} Due` : "", topN ? `${topN} Top Off${topN > 1 ? "s" : ""} Due` : "", oorN ? `${oorN} Out Of Range` : "", riseN ? `${riseN} Rising` : "", trendN ? `${trendN} Water Warning${trendN > 1 ? "s" : ""}` : "", feedN ? `${feedN} Feeding${feedN > 1 ? "s" : ""} Due` : "", gearN ? `Gear Due On ${gearN} Tank${gearN > 1 ? "s" : ""}` : "", supN ? `${supN} Suppl${supN > 1 ? "ies" : "y"} Low` : "", expN ? `${expN} Suppl${expN > 1 ? "ies" : "y"} Expiring` : "", testN ? `${testN} Test${testN > 1 ? "s" : ""} Due` : "", doseN ? `${doseN} Dose${doseN > 1 ? "s" : ""} Due` : "", treatN ? `${treatN} Treatment${treatN > 1 ? "s" : ""} Due` : "", jobN ? `${jobN} Job${jobN > 1 ? "s" : ""} Due` : "", ...qDoneT.map((t) => `Quarantine Done: ${t.name}`)].filter(Boolean).join(" · ");
    const groups = F_GROUPS.concat([...new Set(live.map((t) => t.group).filter((g) => !F_GROUPS.includes(g)))]);
    const tankBodyOf = () => groups.map((g) => {
      const ts = live.filter((t) => (t.group || "Other") === g).sort((a, b) => (+a.order || 99) - (+b.order || 99));
      if (!ts.length) return "";
      const right = g === "Shrimp" ? `<button class="primary alt small" id="rackwc">${esc(this._lbl("rackwc", "💧 Change All Shrimp Tanks"))}</button>` : "";
      return `${this._sect(window.ARC.showLabel(g), { major: true, right })}<div class="grid">${ts.map((t) => this._tile(t)).join("")}</div>`;
    }).join("");
    // nothing saved at all: say what to do first
    // (the app draws its own tank cards: the dashboard's tile grid isn't made there)
    const body = !tanks.length ? this._welcomeHtml() : APP ? "" : tankBodyOf();
    // sample tanks (added by the app's Try Sample Tanks) get a slim banner with a way to clear them
    // open orders: a link to them in Money
    // (open orders: the header's "📦 N On Order" is the button to them in Money; no second link under the buttons)
    const sampleBanner = this._sampleKitBanner(tanks) + (tanks.some((t) => t.sample === true && !isKitT(t)) ? `<div class="banner" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><span>You're looking at sample tanks.</span><button class="primary alt small" id="clearsamples">Clear Samples</button></div>` : "");
    const plannedHtml = !APP && planned.length ? `${this._sect("Planned", { major: true })}<div class="grid">${planned.map((t) => this._tile(t)).join("")}</div>` : "";
    // the big money numbers: Auto = once anything has been sold; otherwise a slim Money line (the switch is in the Money popup)
    // (last year's totals as Money has them: Spent includes the sales' fees)
    const today = todayStr(), lastYr = String(+today.slice(0, 4) - 1), prevT = window.ARC.MONEY.totals(money.moneySales || [], money.moneySpends, { k: "year", a: lastYr });
    const prevIn = prevT.in, prevSpent = prevT.spent;
    const noteLine = this._pro() && today.slice(5, 7) === "01" && (prevIn || prevSpent) ? `Last Year (${lastYr}): ${sales.length ? `${fmtMoney(prevIn)} In · ` : ""}${fmtMoney(prevSpent)} Spent` : "";
    // Auto: big once something was sold this year (in January, last year too, so its totals show)
    const soldIn = (y) => sales.some((l) => String(l._d.date || "").startsWith(y));
    const mPref = this._moneyPref(), bigMoney = mPref === "show" || (mPref === "auto" && (soldIn(today.slice(0, 4)) || (today.slice(5, 7) === "01" && soldIn(lastYr))));
    const moneyHtml = this._moneyTileHtml({ sales: money.moneySales, spends: money.moneySpends, hasActivity: money.hasYearActivity, slim: !bigMoney, noteLine });

    const supRows = supplies.map((x) => {
      const flag = [x.low ? "Low" : "", x.expired ? `Expired ${prettyShort(x.exp)}` : x.exp ? `Expires ${prettyShort(x.exp)}` : ""].filter(Boolean).join(" · ");
      const bad = x.expired || x.low || x.expSoon;
      // run-out (liquids, counts doses use, CO2): mL Left and the forecast, a Running Low chip, New Bottle / Refilled
      const [r1, r2] = this._supRunTxt(x), runBtn = x.liquid ? `<button class="qb supnew" data-supnew="${esc(x.uid)}" aria-label="New Bottle: ${esc(x.name)}">🔄 New Bottle</button>` : x.co2 ? `<button class="qb supnew" data-suprefill="${esc(x.uid)}" aria-label="Refilled: ${esc(x.name)}">🔄 Refilled</button>` : "";
      const runHtml = r1 || r2 || x.runLow ? `<br><span class="small supfc">${x.runLow ? `<span class="supchip">Running Low</span> ` : ""}${esc([r1, r2].filter(Boolean).join(" · "))}</span>` : "";
      const qtyTxt = x.qty != null ? esc(`${fmtNum(x.qty)}${x.unit ? ` ${unitTxt(x.qty, x.unit)}` : ""}`) : x.liquid || x.co2 ? "" : "Amount Not Set";
      const line1 = [qtyTxt, flag ? esc(flag) : ""].filter(Boolean).join(" · ");
      return `<div class="suprow${runBtn ? " suprun" : ""}"><button class="supinfo" data-supopen="${esc(x.uid)}"><b>${esc(x.name)}</b>${line1 ? `<br><span class="small ${bad ? "warnc" : "muted"}">${line1}</span>` : ""}${runHtml}</button>
        <button class="qb" data-supdec="${esc(x.uid)}" aria-label="One Less: ${esc(x.name)}">−</button><button class="qb" data-supinc="${esc(x.uid)}" aria-label="One More: ${esc(x.name)}">+</button>${runBtn}</div>`;
    }).join("");
    const shopN = supplies.length || this._items(F_SUP).length ? this._shopItems().filter((x) => !x.got).length : 0;
    const suppliesHtml = `${this._sect("Supplies", { major: true, right: `${supplies.length || shopN ? `<button class="primary alt small" id="shopopen" aria-label="Shopping List${shopN ? `: ${shopN} To Buy` : ""}">🛒 List${shopN ? ` · ${shopN}` : ""}</button> ` : ""}<button class="primary alt small" id="supadd">➕ Supply</button>` })}${supplies.length ? `${supplies.some((x) => x.liquid || x.co2 || x.fc) ? `<style>${SUPRUN_CSS}</style>` : ""}<div class="suplist">${supRows}</div>` : this._onbEmpty("No Supplies Tracked Yet. Add food, test kits or medicine to see when they run low.", `<button class="primary alt small" data-onbfix="supply">➕ Add A Supply</button>`)}` + (this._rgHtml ? this._rgHtml() : "");
    const buyCfg = this._purchaseCfg(active);
    const saleCfg = this._saleCfg(active);

    let modal = "";
    const t = s.open && tanks.find((x) => x.uid === s.open);
    if (s.sharing && (s.sharing !== s.open || s.modal)) s.sharing = null; // Share Tank belongs to its open tank only
    if (s.shopBack && s.modal !== "buy") s.shopBack = false; // (a Purchase from the Shopping List goes back to it, see _closeTo)
    // a popup that can't be drawn says so instead of taking the page down
    try {
    if (s.modal === "money") {
      modal = this._moneyModalHtml({
        logEid: F_LOG,
        logOpts: { tanksById, hideTank: false, twoLine: (d) => [[d.what || F_LABEL[d.type] || "", d.count ? `× ${d.count}` : ""].filter(Boolean).join(" "), d.price != null && d.price !== "" ? fmtMoney(+d.price) : "", [d.date ? prettyIn(d.date) : "", d.tankId && tanksById[d.tankId] ? tanksById[d.tankId].name : "General", d.buyer ? `→ ${d.buyer}` : "", d.type === "added" ? "Livestock Added" : ""].filter(Boolean).join(" · ")] },
        entityLabel: "Tank",
        hasSource: true,
        richItems: true,
        sales: money.moneySales,
        spends: money.moneySpends,
        unpriced: money.moneyUnpriced,
        // nothing logged at all (onboarding): one line and the button that logs the first one
        // (the app: only that, with Log A Purchase and Log A Sale, in place of $0 totals, an empty chart and tabs: D8 #9)
        emptyHtml: APP ? this._onbEmpty("No Money Logged Yet. Purchases and sales you log add up here.", `<button class="primary alt small" id="moneyfirst">🧾 Log A Purchase</button> <button class="primary alt small" id="moneyfirstsale">💵 Log A Sale</button>`)
          : this._onbEmpty("Nothing logged yet. Purchases and sales you log add up here.", `<button class="primary alt small" id="moneyfirst">🧾 Log A Purchase</button>`),
        emptyOnly: !!APP,
        // Export: the period shown, as a spreadsheet (not when it has nothing, nor on the open orders, which span every period)
        // (and 📖 Tank Journal: every tank's record as a PDF; its own block, see _jnHtml)
        footHtml: (() => {
          const exp = s.moneyOrders || ![...money.moneySales, ...money.moneySpends, ...money.moneyUnpriced].some((e) => window.ARC.MONEY.inPer(e, this._moneyPerNow())) ? ""
            : `<button class="link small" id="moneyexport">⬇️ Export ${esc(window.ARC.MONEY.label(this._moneyPerNow()))}</button>`;
          const jn = !s.moneyOrders && this._jnOn() && tanks.some((x) => !x.broken && !x.archived) ? `<button class="link small" id="moneyjournal">📖 Tank Journal</button>` : "";
          return exp || jn ? `<div class="mfootbtns" style="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px 16px;margin-top:10px">${jn}${exp}</div>` : "";
        })(),
        // the main-page money setting lives in the app's settings (Backup & Phone Data); the dashboard has none, so it is behind ⚙ here
        settingsHtml: this._hass && this._hass.local ? "" : `<label class="yrpick">Money On The Main Page<select id="moneypref">${[["auto", "Auto (Big Once Something Is Sold)"], ["show", "Always Big"], ["small", "Always Small"]].map(([k, n]) => `<option value="${k}" ${k === this._moneyPref() ? "selected" : ""}>${n}</option>`).join("")}</select></label>`,
      });
    } else if (s.modal === "journal" && s.jn && this._jnOn()) {
      modal = this._jnHtml(); // Tank Journal (its own block, see _jnHtml)
    } else if (s.modal === "buy") {
      modal = this._purchaseModalHtml(buyCfg);
    } else if (s.modal === "sale") {
      modal = this._saleModalHtml(saleCfg);
    } else if (s.modal === "supply") {
      modal = this._supHtml(this._supForm(s.supEdit));
    } else if (s.modal === "shop") {
      modal = this._shopHtml(); // Shopping List
    } else if (s.modal === "job" && t && window.CareJobs) {
      modal = this._jobFormHtml(t); // Add A Job / Edit Job
    } else if (s.modal === "autodose" && t) {
      modal = this._adHtml(); // Automatic Doses (Siphon Pro)
    } else if (s.modal === "maintdays") {
      modal = this._mdHtml(); // Maintenance Days (the app)
    } else if (s.modal === "seasons" && t) {
      modal = this._seHtml(); // Seasonal Schedules
    } else if (s.modal === "roomgear" && this._rgFormHtml) {
      modal = this._rgFormHtml(s.rgEdit ? this._rgList().find((x) => x.uid === s.rgEdit) || null : null); // Room Equipment
    } else if (s.modal === "export") {
      modal = this._exportHtml(logs);
    } else if (s.modal === "search") {
      modal = this._searchHtml();
    } else if (s.modal === "prolimit") {
      modal = this._proLimitHtml();
    } else if (s.modal === "actives") {
      modal = this._activesHtml(); // Siphon Pro Ended / Change Active Tanks
    } else if (s.modal === "pausedinfo") {
      modal = this._pausedInfoHtml(); // a log action on a paused tank
    } else if (s.modal === "guide") {
      modal = this._guideHtml();
    } else if (s.modal === "addtank") {
      modal = this._editTankHtml({ name: "", group: "Fish", wcDays: "", livestock: [], gear: [] }, true);
    } else if (s.modal === "breed" && this._brOn()) {
      modal = window.ARC.BREED.html(this); // Breeding (app only: app/www/breeding.js)
    } else if (s.modal === "spguide" && this._sgdOn()) {
      modal = window.ARC.GUIDE.html(this); // Species & Plant Guide (app only: app/www/guide.js)
    } else if (s.modal === "planner" && this._plnOn()) {
      modal = window.ARC.PLANNER.html(this); // Stocking Planner (app only: app/www/planner.js)
    } else if (s.modal === "fit" && this._fitOn()) {
      modal = this._fitHtml(); // Will It Fit? (block "Check Before You Buy" at the end)
    } else if (s.modal === "calc" && this._calcOn()) {
      this._calcCtxNow = this._calcCtx(); modal = window.ARC.CALC.html(this._calcCtxNow); // Calculators (cards/calculators.js)
    } else if (s.modal === "rackwc") {
      modal = this._rackWcHtml(live.filter((x) => (x.group || "Other") === "Shrimp" && !x.planned));
    } else if (t && t.broken) {
      // a tank that can't be read can't be edited or logged to (a save would blank what can't be shown); it can still be archived
      modal = `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${esc(t.name)}</div><button class="x" id="close" aria-label="Close">✕</button></div><div class="banner">⚠️ Can't Show This One</div><div class="muted small">Something saved for this tank can't be read, so it can't be edited or logged to here. The rest of the page still works.</div><div class="foot"><span></span><button class="link danger" id="archbtn">${t.archived ? "♻️ Unarchive" : s.confirmArch === t.uid ? "Tap Again To Archive" : "🗄️ Archive"}</button></div></div></div>`;
    } else if (t && s.editing === t.uid) {
      modal = this._editTankHtml(t);
    } else if (t && s.sharing === t.uid && this._shareOn()) {
      modal = this._shareHtml(t);
    } else if (t && s.moving === t.uid) {
      modal = this._moveHtml(t, tanks);
    } else if (t) {
      const ev = s.ev || "note";
      const busy = s.busy === t.uid;
      const fields = fFields(ev, !!APP);
      const ph = (f) => (F_PH_BY[ev] && F_PH_BY[ev][f]) || F_PH[f];
      const usePick = fPick(ev, !!APP);
      const otherLbl = F_PICK_NEW.includes(ev) ? "➕ New Kind" : "Something Else";
      // the tank's animals, the ones still there first (a row at 0 last, marked "(0)"), and the first one still there picked:
      // picking the first row even when it was at 0 (an emptied "Shrimp") put a Count on the wrong row, so only the Estimate moved
      const lsLive = t.livestock.filter((x) => !zeroRow(x)).map((x) => x.name), lsGone = t.livestock.filter((x) => zeroRow(x)).map((x) => x.name);
      const lsNames = lsLive.concat(lsGone);
      const actPl = Array.isArray(t.plants2) ? t.plants2.filter((p) => !p.gone) : [];
      const trimSel = (s.trimSel || []).filter((id) => actPl.some((p) => p.id === id));
      // the category this animal was logged with last time (any tank), if any
      const catOfName = (n) => { let best = null; for (const l of this._items(F_LOG)) { const d = parse(l.description); if (d && d.cat && CATS.includes(d.cat) && nameKey(d.what) === nameKey(n) && (!best || (d.sortKey || 0) > (best.sortKey || 0))) best = d; } return best ? best.cat : ""; };
      const selVal = usePick ? (s.whatSel && (s.whatSel === "__other__" || lsNames.includes(s.whatSel)) ? s.whatSel : (lsNames[0] || "__other__")) : "";
      const catPick = usePick && selVal && selVal !== "__other__" ? catOfName(selVal) : "";
      const lbl = (f) => (F_LBL_BY[ev] && F_LBL_BY[ev][f]) || F_LBL[f] || f;
      // examples only as placeholders ("e.g. ..."); the label says what the box is
      const exPh = (f) => { const x = ph(f); const m = /\((e\.g\.[^)]*)\)/i.exec(x); return m ? m[1] : ""; };
      const ctl = (f) => {
        if (f === "unit") return `<select id="f_unit" aria-label="Unit"><option value="">Unit</option>${(ev === "dose" || ev === "treat" ? DOSE_UNITS : FEED_UNITS).map((u) => `<option>${esc(u)}</option>`).join("")}</select>`;
        if (f === "cat") { const def = ev === "expense" ? (t.group === "Shrimp" ? "Shrimp" : "Supplies") : catPick || catFor(t, selVal && selVal !== "__other__" ? selVal : ""); return `<select id="f_cat">${(ev === "expense" ? EXP_CATS : CATS).map((c) => `<option value="${c}" ${c === def ? "selected" : ""}>${window.ARC.showLabel(c)}</option>`).join("")}</select>`; }
        if (f === "what" && usePick) return `<select id="f_what_sel">${selVal === "" ? `<option value="" selected disabled>Choose…</option>` : ""}${lsNames.map((n) => `<option value="${esc(n)}" ${n === selVal ? "selected" : ""}>${esc(n)}${lsGone.includes(n) ? " (0)" : ""}</option>`).join("")}<option value="__other__" ${selVal === "__other__" ? "selected" : ""}>${otherLbl}</option></select>${selVal === "__other__" ? `<input id="f_what" maxlength="200" aria-label="${esc(lbl(f))} (New Name)" placeholder="${esc(ph(f))}">` : ""}`;
        return `<input id="f_${f}" ${F_NUM.includes(f) ? 'inputmode="decimal"' : ""} ${f === "what" ? 'list="whatlist"' : ""} placeholder="${esc(exPh(f))}">`;
      };
      // an animal picked from the tank: its category is known (the one used for it before, else a good guess), so it isn't asked;
      // "Change" opens the list
      const catAuto = ev !== "expense" && usePick && selVal && selVal !== "__other__" && !s.catOpen;
      // Trim: pick any of the tank's plants (several at once), or type something else
      const trimBox = () => `<div class="lf trimwhat"><span id="trimlbl">${esc(lbl("what"))}</span>${actPl.length ? `<div class="seg wrap" role="group" aria-labelledby="trimlbl">${actPl.map((p) => `<button type="button" class="segb${trimSel.includes(p.id) ? " on" : ""}" data-trimpl="${esc(p.id)}" aria-pressed="${trimSel.includes(p.id)}">${esc(p.name)}</button>`).join("")}</div>` : ""}<input id="f_what" maxlength="200" list="whatlist" aria-label="${actPl.length ? "Something Else (Optional)" : esc(lbl("what"))}" placeholder="${actPl.length ? "Something else (optional)" : "e.g. Rotala"}"></div>`;
      // Top Off on a tank with its length and width: the amount In (to start) or Gal (test3111)
      // (the unit last used on this tank comes back; a redraw keeps the one showing, _keepSelect: test5930)
      const topU = this._topUnit(t), topBox = () => `<div class="row2"><label class="lf">Amount Added (Optional)<input id="f_gal" inputmode="decimal" placeholder="e.g. 1"></label><label class="lf">Unit<select id="f_topu"><option value="in"${topU === "in" ? " selected" : ""}>In</option><option value="gal"${topU === "gal" ? " selected" : ""}>Gal</option></select></label></div>`;
      const box = (f) => f === "gal" && ev === "topoff" && topArea(t) ? topBox() : f === "what" && ev === "trim" ? trimBox() : f === "cat" && catAuto
        ? `<div class="muted small catline">Category: ${esc(window.ARC.showLabel(catPick || catFor(t, selVal)))} <button class="link" id="f_catchg">Change</button><input type="hidden" id="f_cat" value="${esc(catPick || catFor(t, selVal))}"></div>`
        : `<label class="lf">${esc(lbl(f))}${ctl(f)}</label>`;
      const pairs = [["count", "price"], ["amount", "unit"]];
      const done = new Set();
      const fieldHtml = fields.map((f) => {
        if (done.has(f)) return "";
        const pr = pairs.find(([a, b]) => a === f && fields.includes(b));
        if (pr) { done.add(pr[1]); return `<div class="row2">${box(pr[0])}${box(pr[1])}</div>`; }
        return box(f);
      }).join("")
        + (ev === "test" ? `<div class="inputs">${t.wp.map((p) => { const u = p.k === "temp" && p.unit == null ? `°${this._tempUnit()}` : wpUnit(p); return `<label class="tlab"><span class="tlname">${esc(wpName(p))}${u ? ` (${esc(u)})` : ""}</span><input id="f_p_${esc(p.k)}" inputmode="decimal" aria-label="${esc(wpName(p))}" placeholder="${esc(wpName(p))}${hasRange(p) ? ` (${esc(rangeTxt(p))})` : ""}"></label>`; }).join("")}</div><div class="ttimer" id="ttimer" role="group" aria-label="Test Timer" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0">${this._testTimerHtml()}</div>` : "")
        + `<datalist id="whatlist">${(ev === "filter" ? t.gear.map((g) => g.name) : ev === "trim" ? actPl.map((p) => p.name) : ev === "dose" ? [...new Set(t.doses.map((d) => d.what).concat(FERTS))] : ev === "treat" ? [...new Set(t.logs.filter((l) => l._d.type === "treat" && l._d.what).map((l) => l._d.what))] : ev === "feed" ? [t.food].filter(Boolean) : ev === "topoff" ? [...new Set(t.logs.filter((l) => l._d.type === "topoff" && l._d.what).map((l) => l._d.what).concat(TOP_WATER))] : lsNames).map((n) => `<option value="${esc(n)}">`).join("")}</datalist>`;
      const logFormHtml = `<select id="ev" aria-label="What To Log">${Object.keys(F_LABEL).filter((k) => APP || k === ev || !F_APP_EV.includes(k)).map((k) => `<option value="${k}" ${k === ev ? "selected" : ""}>${F_LABEL[k]}</option>`).join("")}</select>
        ${fieldHtml}${(ev === "added" || ev === "expense") && this._fitOn() ? `<div class="fitin" id="fitinline" role="status"></div>` : ""}${ev === "treat" ? `<label class="chk"><input type="checkbox" id="f_tdosed" ${s.tDosed === false ? "" : "checked"}> <span id="f_tdosedl">✅ Dosed Today</span></label>` : ""}${this._hlFormHtml(t, ev)}<label class="lf">${ev === "note" ? "Note" : ev === "health" ? "What You See (Optional)" : "Note (Optional)"}<input id="fnote"${ev === "trim" ? ' placeholder="e.g. 20 stems, 10 sold"' : ev === "loss" ? ' placeholder="e.g. what happened"' : ""}></label>${ev === "test" ? `<div class="row2"><label class="lf">Date<input id="fdate" type="date" value="${todayStr()}"></label><label class="lf">Time<input id="ftime" type="time" value="${nowHm()}"></label></div>` : `<label class="lf">Date<input id="fdate" type="date" value="${todayStr()}"></label>`}
        <button class="primary wide" id="logbtn" ${busy ? "disabled" : ""}>Log</button>${this._calcOn() && { wc: 1, dose: 1, treat: 1 }[ev] ? `<div style="text-align:center;margin-top:8px"><button class="link small" data-calc="${ev === "treat" ? "med" : ev}">🧮 ${ev === "wc" ? "Water Change" : ev === "dose" ? "Dose" : "Medication"} Calculator</button></div>` : ""}`;
      const presetName = (WPRESETS.find((x) => x[0] === t.waterPreset) || [])[1];
      const feedInfo = t.feedDays ? `Every ${t.feedDays} Day${t.feedDays === 1 ? "" : "s"}${t.food ? ` · ${t.food}` : ""}${t.fastDays.length ? ` · Fasting ${t.fastDays.join(", ")}` : ""}` : t.food ? `${t.food} (No Schedule)` : "";
      // (Maintenance Days that change a schedule's rhythm say so, muted, after it: finding 15)
      const landsOf = { Feeding: this._mdLandsNoteHtml(t, t.feedDays), "Water Changes": String(t.wcDays) === "0" ? "" : this._mdLandsNoteHtml(t, +t.wcDays || 30) };
      const info = [["Water Preset", presetName], ["Feeding", feedInfo], ["Regular Doses", t.doses.map((d) => `${d.what}${d.amount != null ? ` ${fmtNum(d.amount)}` : ""}${d.unit ? ` ${d.unit}` : ""}`).join(", ")], ["Stock Notes", t.stock], ["Equipment Notes", t.equipment], ["Lights", t.lights], [Array.isArray(t.plants2) ? "" : "Plants", Array.isArray(t.plants2) ? "" : t.plants], ["Line", t.line], ["Founders", t.founders], ["Water Changes", String(t.wcDays) === "0" ? "Only As Needed (No Schedule)" : `Every ${t.wcDays || 30} Days`]]
        .filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}${landsOf[k] || ""}</span></div>`).join("") + (t.notes ? `<div class="notes">${esc(t.notes)}</div>` : "");
      const recentN = Math.max(12, +s.recentN || 12), newest = t.logs.slice().reverse();
      // opened from a Search result far down the history: just that entry and its neighbours, with a way back to the newest
      const fAt = s.recentFocus ? newest.findIndex((x) => x.uid === s.recentFocus) : -1;
      const recent = fAt >= 0 ? newest.slice(Math.max(0, fAt - 5), fAt + 6) : newest.slice(0, recentN);
      const moreHtml = fAt >= 0 ? `<div class="muted small" style="margin-top:8px">Showing entries around the one you picked</div><button class="primary alt wide" id="recentnewest" style="min-height:44px;margin-top:6px">Show Newest</button>` : t.logs.length > recentN ? `<div class="muted small" style="margin-top:8px">Showing the newest ${recentN} of ${t.logs.length}</div><button class="primary alt wide" id="recentmore" style="min-height:44px;margin-top:6px">Show More</button>` : "";
      const molters = t.moltInfo.map((m) => m.who);
      const alerts = [];
      t.moltInfo.filter((m) => m.soft).forEach((m) => alerts.push(`${m.who} molted ${ago(m.last)} — don't net until ${pretty(m.safeOn)}`));
      // (on a Pet Sitter trip a job due now is "With The Sitter"; a name that already ends in the word isn't doubled: "Winter
      // Dose Overdue 3d", not "Winter Dose Dose …"; R8)
      const sitB = this._awaySitter(t), dueW = (x) => (x.late ? `Overdue ${-x.left}d` : x.never && !sitB ? "Never Logged" : sitB ? "With The Sitter" : "Due Today");
      const withNoun = (nm, noun) => (noun && !new RegExp(`\\b${noun}$`, "i").test(String(nm).trim()) ? `${nm} ${noun}` : nm);
      if (!t.planned) t.gearDue.forEach((g) => alerts.push(`${withNoun(g.name, actNoun(g))} ${dueW(g)}`));
      if (!t.planned && t.testInfo && (t.testInfo.due || t.testInfo.late)) alerts.push(`Water Test ${dueW(t.testInfo)}`);
      if (!t.planned) t.doseDue.forEach((x) => alerts.push(`${withNoun(x.what, "Dose")} ${dueW(x)}`));
      if (t.health && ["gone", "stalled"].includes(t.health.k)) alerts.push(t.health.text);
      t.outRange.forEach((x) => alerts.push(`${wpName(x.p)} ${fmtVal(x.p, x.v)} (${x.p.guide ? "Guide Range" : "Target"} ${rangeTxt(x.p)})`));
      if (t.feedStatus === "late") alerts.push(t.feedText);
      const moltHtml = t.moltInfo.map((m) => `<div class="kv"><span>🦐 ${esc(m.who)}</span><span>Molted ${pretty(m.last)} (${agoT(m.last)})${m.avg ? ` · ~${m.avg}-Day Cycle, Next ≈ ${pretty(m.nextAbout)}` : ""}${m.soft ? `<br><b>🚫 Don't net until ${pretty(m.safeOn)}</b>` : ""}</span></div>`).join("");
      const popHtml = t.group === "Shrimp" && !t.planned && t.est != null
        ? `<div class="kv"><span>Estimate</span><span>≈${fmtCount(Math.max(t.est, 0))} (from ${esc(t.estFrom)}, plus added/born, minus sold/lost)</span></div>`
        : "";
      const qLine = (x) => { const q = t.quar.find((y) => y.name === x.name); return !q || !q.since || zeroRow(x) || t.archived ? "" : `<br><span class="small ${q.done ? "muted" : "warnc"}">${q.done ? "✅ Quarantine Done" : `🩺 Clear On ${esc(pretty(q.clear))}`}</span><br><span class="muted small">In Since ${esc(pretty(q.since))}${q.done ? "" : ` · Day ${q.day} Of ${t.qDays}`}</span>`; };
      // a row at 0 (every one moved or sold) stays in the data, so a later Added / Count lands on it, but isn't in the list:
      // "▸ N Moved, Sold Or Lost" at the bottom shows them (while the popup is open; Edit Tank still lists them to remove)
      // Loss on each row: Log Something on Loss for that animal, How Many 1, so a death is Livestock › Loss › Log (s-parent
      // took 6 taps through More; test5934)
      const lossOn = !t.archived && !t.planned && !this._isPaused(t);
      const lossBtn = (x) => (lossOn && x.name ? `<button type="button" class="link small lsloss" data-lsloss="${esc(x.name)}" aria-label="Log A Loss: ${esc(x.name)}">Loss</button>` : "");
      const lsRow0 = (x) => { const pk = this._P().rowKey(t.id, this._phRid(t, x)); const hi = s.hiLs && ((x.base && x.base.rid && s.hiLs.rid === x.base.rid) || (!s.hiLs.rid && s.hiLs.name === x.name)); const nm = `<span class="lsname">${this._phThumb(pk, "", x.name)}<span class="lsn">${esc(x.name)}${this._spChip(t, x)}</span></span>`; return zeroRow(x) ? `<div class="kv lsrow muted${hi ? " hirow" : ""}">${nm}<span>0 · Moved, Sold Or Lost ${this._phBtn(pk, x.name)}</span></div>` : `<div class="kv lsrow${hi ? " hirow" : ""}"${hi ? ' aria-current="true"' : ""}>${nm}<span><span class="lscnt">${x.count == null ? `<span class="muted">Not Counted</span>` : esc(fmtCount(x.count))} ${this._phBtn(pk, x.name)}${lossBtn(x)}</span>${qLine(x)}</span></div>`; };
      const lsRow = (x) => lsRow0(x) + this._spFindHtml(t, x);
      const lsOn = t.livestock.filter((x) => !zeroRow(x)), lsOut = t.livestock.filter((x) => zeroRow(x));
      const hiOut = s.hiLs && lsOut.some((x) => (x.base && x.base.rid && s.hiLs.rid === x.base.rid) || (!s.hiLs.rid && s.hiLs.name === x.name));
      const outOpen = hiOut || s.lsGone === t.uid;
      const outHtml = lsOut.length ? `<button class="link small lsgone" id="lsgone" aria-expanded="${outOpen}" aria-controls="lsgonelist">${outOpen ? "▾" : "▸"} ${lsOut.length} Moved, Sold Or Lost</button>${outOpen ? `<div id="lsgonelist">${lsOut.map(lsRow).join("")}</div>` : ""}` : "";
      const lsHtml = (t.quarantine === true && !t.planned ? `<div class="muted small">🩺 Quarantine Tank: ${t.qDays} Days From Each Added / Move In.</div>` : "") + (t.livestock.length ? lsOn.map(lsRow).join("") + (lsOn.length ? "" : `<div class="muted small">None Here Now.</div>`) + outHtml : t.archived ? `<div class="muted small">No Livestock Yet.</div>` : this._onbEmpty("No Livestock Yet. Add the fish, shrimp or snails that live here.", `<button class="primary alt small" data-onbfix="added">➕ Add Livestock</button>`)) + this._spTipsHtml(t) + this._fitEntryHtml(t);
      // every piece has its ✓ buttons (one with no schedule too: it just has no Due line); the line says each button's last date
      // (or the piece's date), all from the same date as Due and Last Filter Clean (g.eff, see the model)
      // Due first: a scheduled piece says when it is due, then (small) which button's date that counts from and how often; the
      // schedule counts from the newest of its buttons' dates (g.eff), so that button is named first ("Checked 11d Ago · Every 30 Days")
      const sitNow = this._awaySitter(t);
      const gearHtml = t.gear.map((g) => { const ago = g.acts.filter((a) => a && g.lastBy[a]).map((a) => `${a} ${esc(agoT(g.lastBy[a]))}`).join(" · ");
        // (the button Today names, the first, leads when it has a date: "Checked 11d Ago · Every 30 Days · Refilled 40d Ago")
        const a0 = g.acts.filter(Boolean)[0], drv = a0 && g.lastBy[a0] ? a0 : g.acts.find((a) => a && g.eff && g.lastBy[a] === g.eff), rest = g.acts.filter((a) => a && a !== drv && g.lastBy[a]).map((a) => ` · ${a} ${esc(agoT(g.lastBy[a]))}`).join("");
        // (Seasonal Schedules: off this month says when it is back; the interval is this season's)
        const dueHtml = g.next ? `<span class="duebig ${g.off ? "" : dueClsS(g.left, sitNow)}">${g.off ? esc(g.off) : dueSayS(g.left, sitNow)}</span><br><span class="muted small">${drv ? `${drv} ${esc(agoT(g.lastBy[drv]))}` : "Never Logged"} · ${esc(everyTxt(g.everyNow || g.every))}${rest}</span>` : "";
        return `<div class="kv gear"><span>${esc(titleName(g.name))}<br><span class="muted small">${esc(GEAR_LABEL[g.kind] || g.kind || "")}</span></span><span>${dueHtml || `<span class="duebig">${ago || "Never Logged"}</span><br><span class="muted small">No Schedule</span>`}${g.co2f ? `<br><span class="${g.co2f.days < 0 ? "warnc" : "muted"} small">${esc(SUPRUN.nextTxt(g.co2f))} · ${esc(SUPRUN.lastsTxt(g.co2f))}</span>` : ""}
        <br><span class="gbtns">${g.acts.filter(Boolean).map((a) => `<button class="primary small" data-gear="${esc(g.name)}" data-gact="${esc(a)}" aria-label="${esc(a)} ${esc(g.name)}" ${busy ? "disabled" : ""}>✓ ${esc(a)}</button>`).join("")}</span></span></div>`; }).join("");
      // a course that ended in the last 7 days: how many of its doses were given
      const treatDoneHtml = (t.treatDone || []).map((x) => `<div class="kv"><span>💊 ${x.early ? `Ended ${esc(x.what)} Early` : `Finished ${esc(x.what)}`}</span><span>${x.given} Of ${x.ran} Dose${x.ran === 1 ? "" : "s"} Given</span></div>`).join("");
      // a treatment course running: Day N Of M, with Dosed Today and End Course
      const treatHtml = t.treatRun.length ? `<div class="treat">${this._sect("Treatment")}${t.treatRun.map((x) => `<div class="kv"><span>💊 ${esc(x.what)}${x.amount != null ? ` <span class="muted small">${esc(fmtNum(x.amount))}${x.unit ? ` ${esc(x.unit)}` : ""}</span>` : ""}</span><span>Day ${x.day} Of ${x.days}<br><span class="muted small">Ends ${esc(pretty(addDays(x.end, -1)))}</span></span></div>
        <div class="row2">${x.dosedToday ? `<div class="pos" style="align-self:center">✅ Dosed Today</div>` : `<button class="primary small" data-tdose="${esc(x.id)}" ${busy ? "disabled" : ""}>💊 Dosed Today</button>`}<button class="primary alt small" data-tend="${esc(x.id)}" ${busy ? "disabled" : ""}>End Course</button></div>`).join("")}${treatDoneHtml}</div>`
        : treatDoneHtml ? `<div class="treat">${this._sect("Treatment")}${treatDoneHtml}</div>` : "";
      // archived: says so, with Unarchive up top instead of the log buttons; planned: a Start button
      // (the quick buttons in the app: the everyday row first, Fed leading it, then Water Change, then Top Off: D8 #3)
      if (this._isPaused(t)) alerts.length = 0; // (a paused tank asks for nothing)
      const quickHtml = this._isPaused(t) ? this._pausedHtml(t) : t.archived ? `<div class="banner">🗄️ Archived. Its history is kept.</div>${t.archivedWhy === "limit" ? `<div class="muted small">Archived: Past the free limit of ${this._freeTanks()} tanks (Siphon Free)</div>` : ""}<button class="primary wide" id="archbtn" data-unarch="1">♻️ Unarchive</button>`
        : t.planned ? `<button class="primary wide" data-start="1" ${busy ? "disabled" : ""}>▶️ Start This Tank</button>`
        : (() => { const wcRow = `<div class="quick three">${[10, 30, 50].map((p) => `<button class="qb" data-wc="${p}" aria-label="${p}% Water Change" ${busy ? "disabled" : ""}><span class="qwc">💧 ${p}%</span> <span class="qwc">Water Change</span></button>`).join("")}</div>`, topRow = `${APP || t.topInfo || t.lastTop ? `
        <div class="quick">${topArea(t) ? `<button class="qb" data-top="0" aria-label="Top Off" ${busy ? "disabled" : ""}>🚰 Top Off</button>${[0.5, 1, 2].map((n) => `<button class="qb" data-topin="${n}" aria-label="Top Off ${inTxt(n)} In" ${busy ? "disabled" : ""}>🚰 +${inTxt(n)} In</button>`).join("")}` /* (by the inch on a tank with its length and width, test3110) */
          : [0, 1, 2, 5].map((g) => `<button class="qb" data-top="${g}" aria-label="${g ? `Top Off ${g} gal` : "Top Off"}" ${busy ? "disabled" : ""}>🚰 ${g ? `+${g} gal` : "Top Off"}</button>`).join("")}</div>` : ""}`, everyRow = `<div class="quick three"><button class="qb" data-feed="1" ${busy ? "disabled" : ""}>🍽️ Fed</button><button class="qb" data-test="1">📊 Test</button><button class="qb" data-ft="filter" ${busy ? "disabled" : ""}>🧽 Filter</button>${actPl.length ? `<button class="qb" data-trimform="1">✂️ Trim</button>` : `<button class="qb" data-ft="trim" ${busy ? "disabled" : ""}>✂️ Trim</button>`}<button class="qb" data-treat="1">💊 Treat</button>${t.doses.map((d, i) => `<button class="qb" data-dose="${i}" aria-label="Dosed ${esc(d.what)}" ${busy ? "disabled" : ""}><span class="qbt">🧪 ${esc(d.what)}</span></button>`).join("")}${t.doses.length ? "" : `<button class="qb" data-doseform="1">🧪 Dosed</button>`}${molters.map((w) => `<button class="qb" data-molt="${esc(w)}" aria-label="${esc(w)} Molted" ${busy ? "disabled" : ""}><span class="qbt">🦐 ${molters.length === 1 ? "Molted" : esc(w)}</span></button>`).join("")}</div>`;
          return APP ? everyRow + wcRow + topRow : `${wcRow}${topRow}
        ${everyRow}`; })() + `${treatHtml}`;
      const statusHtml = `<div class="kv"><span>Last Water Change</span><span>${t.lastWc ? `${pretty(t.lastWc._d.date)}${t.lastWc._d.pct ? ` · ${esc(t.lastWc._d.pct)}%` : ""}` : "—"}</span></div>
        ${t.topInfo || t.lastTop ? `<div class="kv"><span>Last Top Off</span><span>${t.lastTop ? `${pretty(t.lastTop._d.date)}${topAmt(t.lastTop._d) ? ` · ${esc(topAmt(t.lastTop._d))}` : ""}` : "—"}${t.topInfo && t.topInfo.next ? `<br><span class="small ${t.topInfo.late ? "neg" : t.topInfo.due ? "warnc" : "muted"}">${t.topInfo.late ? `Top Off Overdue ${-t.topInfo.left}d` : t.topInfo.due ? "Top Off Due Today" : `Next ${pretty(t.topInfo.next)}`}</span>` : ""}</span></div>` : ""}<div class="kv"><span>Last Filter Clean</span><span>${t.filterLast ? `${pretty(t.filterLast.date)}${t.filterLast.what ? ` · ${esc(t.filterLast.what)}` : ""}` : "—"}</span></div>
        <div class="kv"><span>Last Tested</span><span>${t.lastTest ? `${pretty(t.lastTest._d.date)}${t.lastTest._d.time ? ` · ${esc(clockTxt(t.lastTest._d.time))}` : ""} (${esc(agoT(t.lastTest._d.date))})` : "—"}</span></div>
        <div class="kv"><span>Last Fed</span><span>${t.lastFed ? `${pretty(t.lastFed._d.date)}${t.lastFed._d.what ? ` · ${esc(t.lastFed._d.what)}` : ""}` : t.feedStatus ? "" : "—"}${t.feedStatus ? `${t.lastFed ? "<br>" : ""}<span class="small ${t.feedStatus === "late" ? "neg" : t.feedStatus === "due" ? "warnc" : "muted"}">${esc(t.feedText)}${t.nextFeed && t.feedStatus === "ok" && t.feedText !== "Fast Day" ? ` · ${pretty(t.nextFeed)}` : ""}</span>` : ""}</span></div>
        <div class="kv"><span>Started</span><span>${t.started ? `${esc(sinceTxt(t.started))}${t.startedNote ? `<br><span class="muted small">${esc(t.startedNote)}</span>` : ""}` : APP && !t.archived ? `<button type="button" class="link small startadd" id="startadd" aria-label="Add The Date This Tank Started">＋ Add Date</button>` : `<span class="muted">Not Recorded</span>`}</span></div>
        ${popHtml}${moltHtml}${this._habPopHtml(t, busy)}`;
      const sel = t.wp.find((p) => p.k === s.wparam) || (t.outRange[0] && t.outRange[0].p) || t.wp.find((p) => t.latest[p.k]) || t.wp[0];
      const pv = (l, k) => { const x = l._d[`p_${k}`]; return x != null && x !== "" && !isNaN(+x) ? +x : null; };
      const ptsOf = (k) => t.tests.filter((l) => pv(l, k) != null).map((l) => ({ date: l._d.date, v: pv(l, k), ...(l._d.time ? { time: l._d.time } : {}) })).sort((a, b) => dnum(a.date) - dnum(b.date)).slice(-40);
      const pts = sel ? ptsOf(sel.k) : [];
      // Graph Overlays (Siphon Pro; the dashboard always): a second value with 2+ readings, and the doses, on the same chart
      const proG = this._pro(), ovOpts = sel ? t.wp.filter((p) => p.k !== sel.k && t.tests.filter((l) => pv(l, p.k) != null).length >= 2) : [];
      const ov = proG && sel ? ovOpts.find((p) => p.k === s.wover) || null : null;
      const doseDates = t.logs.filter((l) => l._d.type === "dose" || (l._d.type === "treat" && l._d.dosed)).map((l) => l._d.date);
      const ovHtml = !sel || pts.length < 2 || (!ovOpts.length && !doseDates.length) ? ""
        : proG ? `<div class="wovrow"><span class="muted small" id="wovl">Overlay</span><div class="seg wrap" role="group" aria-labelledby="wovl"><button type="button" class="segb ${ov ? "" : "on"}" data-wover="" aria-pressed="${ov ? "false" : "true"}">None</button>${ovOpts.map((p) => `<button type="button" class="segb ${ov && ov.k === p.k ? "on" : ""}" data-wover="${esc(p.k)}" aria-pressed="${ov && ov.k === p.k ? "true" : "false"}" aria-label="Overlay ${esc(wpName(p))}">${esc(wpName(p))}</button>`).join("")}${doseDates.length ? `<button type="button" class="segb ${s.wdose ? "on" : ""}" data-wdose="1" aria-pressed="${s.wdose ? "true" : "false"}" aria-label="Mark Doses">🧪 Doses</button>` : ""}</div></div>`
        : `<button type="button" class="link small" id="wovpro">⭐ Compare Two Values With Siphon Pro</button>`;
      const chartO = ov || (proG && s.wdose) ? { p2: ov, pts2: ov ? ptsOf(ov.k) : [], doses: proG && s.wdose ? doseDates : [] } : {};
      const lastTestDate = t.lastTest ? t.lastTest._d.date : "";
      const tested = t.wp.filter((p) => t.latest[p.k]), untested = t.wp.filter((p) => !t.latest[p.k]);
      const wrows = (lastTestDate ? `<div class="muted small">Last Tested ${esc(agoT(lastTestDate))}${t.lastTest._d.time ? ` · ${esc(clockTxt(t.lastTest._d.time))}` : ""}</div>` : "") + tested.map((p) => {
        const L = t.latest[p.k], bad = outOf(p, L.v), u = wpUnit(p);
        return `<div class="kv"><span>${esc(wpName(p))}${hasRange(p) ? ` <span class="muted small">(${esc(rangeTxt(p))}${/^°[FC]$/.test(u) ? u : u ? ` ${esc(u)}` : ""})</span>` : ""}</span><span><span class="${bad ? "neg" : ""}">${esc(fmtVal(p, L.v))}${bad ? " ⚠️" : ""}</span>${L.date !== lastTestDate ? ` <span class="muted small">${esc(agoT(L.date))}</span>` : ""}</span></div>`;
      }).join("") + (untested.length ? `<div class="muted small" style="margin-top:6px">Not Tested Yet: ${esc(untested.map((p) => wpName(p)).join(", "))}</div>` : "");
      const chartHtml = t.tests.length
        ? `<details class="graph" ${(s.wgraph ?? !!s.wparam) ? "open" : ""}><summary>📈 Graph</summary><div class="seg wrap">${t.wp.map((p) => `<button type="button" class="segb ${sel && p.k === sel.k ? "on" : ""}" data-wp="${esc(p.k)}" aria-pressed="${sel && p.k === sel.k ? "true" : "false"}">${esc(wpName(p))}</button>`).join("")}</div>${sel ? testChartHtml(sel, pts, t.logs.filter((l) => l._d.type === "wc").map((l) => l._d.date), APP ? 180 : 90, chartO) : ""}${ovHtml}</details>`
        : "";
      const riseHtml = t.rising.map((p) => `<div class="warnc rising">📈 ${esc(wpName(p))} Rising</div>`).join("")
        + (t.falling || []).map((p) => `<div class="warnc rising">📉 ${esc(wpName(p))} Falling</div>`).join("")
        + (t.swings || []).map((x) => `<div class="warnc rising">⚡ ${esc(wpName(x.p))} Swung ${esc(fmtDelta(x.p, x.d))} Since The Test Before</div>`).join("");
      // insights: Siphon Pro (the dashboard always shows them); Free sees how many there are
      const ins = t.insights || [];
      const insHtml = !ins.length ? "" : this._pro()
        ? `<div class="insights">${ins.map((x) => { const u = wpUnit(x.p), per = `${fmtNum(Math.round(x.rate * 10) / 10)}${u ? ` ${u}` : ""}`; const top = esc(fmtVal(x.p, x.hi)); return `<div class="insight">💡 ${esc(wpName(x.p))} is up about ${esc(per)} a day since the last water change. ${x.every ? `${x.left > 0 ? `It reaches ${top} in about ${x.left}d.` : `It's about at ${top} now.`} A water change every ${x.every}d keeps it below ${top}.` : `It's over ${top}: a water change brings it down.`}</div>`; }).join("")}</div>`
        : `<div class="muted small insights">💡 ${ins.length} Water Insight${ins.length > 1 ? "s" : ""} With Siphon Pro</div>`;
      const waitN = (t.insightWait || []).map((p) => wpName(p)), waitHtml = !ins.length && waitN.length && this._pro() ? `<div class="muted small insights" id="inswait">💡 Test ${esc(waitN.length > 1 ? `${waitN.slice(0, -1).join(", ")} and ${waitN[waitN.length - 1]}` : waitN[0])} once more between water changes (a day or two after one) to see how fast ${waitN.length > 1 ? "they build" : "it builds"} up.</div>` : "";
      // no test yet: one line and the button that logs one (onboarding), instead of every value listed as Not Tested Yet
      const noTests = !t.tests.length && !t.archived ? this._onbEmpty("No Water Tests Yet. Log one to start the graph.", `<button class="primary alt small" data-test="1">📊 Log A Test</button>`) : "";
      const waterHtml = t.planned ? "" : `${this._sect("Water Tests")}${riseHtml}${insHtml}${waitHtml}${noTests || wrows}${chartHtml}`;
      // (the app's Water tab: the warnings and insights, the graph open, then the last readings)
      const waterApp = !APP || t.planned ? "" : `${riseHtml}${insHtml}${waitHtml}${noTests || `${s.wgraph === false ? chartHtml : chartHtml.replace(/<details class="graph" (open )?/, '<details class="graph" open ')}${this._sect("Last Test")}<div class="lcard">${wrows}</div>`}`;
      // Regular Doses: when each was last dosed, and when it is due again (doses with an Every)
      const lastDose = (what) => { for (let i = t.logs.length - 1; i >= 0; i--) { const d = t.logs[i]._d; if (d.type === "dose" && d.date && nameKey(d.what) === nameKey(what)) return d.date; } return ""; };
      let doseHist = t.planned || t.archived || !t.doses.length ? "" : `${this._sect("Regular Doses")}${t.doses.map((x) => {
        const lastD = lastDose(x.what), due = t.doseAll.find((y) => y.what === x.what);
        // Due first: a dose with an Every says when it is due, then (small) when it was last dosed and how often
        const lastTxt = lastD ? `Dosed ${esc(agoT(lastD))}` : "Never Logged";
        // (no Every: the last date is the big line, like a piece of equipment with no schedule)
        return `<div class="kv"><span>🧪 ${esc(x.what)}</span><span>${due && due.left != null ? `<span class="duebig ${due.off ? "" : dueClsS(due.left, sitNow)}">${due.off ? esc(due.off) : dueSayS(due.left, sitNow)}</span><br><span class="muted small">${lastTxt} · ${esc(due.wdTxt || everyTxt(due.everyNow || due.every))}</span>` : `<span class="duebig">${lastTxt}</span><br><span class="muted small">No Schedule</span>`}</span></div>`;
      }).join("")}`;
      const doseHist0 = doseHist; doseHist = `${doseHist0}${this._adTankHtml(t)}${this._seTankHtml(t)}`;
      const ordHtml = this._hlBlockHtml(t, busy) + (!t.planned && (t.orders || []).length ? `${this._sect("On Order")}${t.orders.map((l) => this._orderHtml(l)).join("")}` : "");
      const lsBlock = `${this._sect(`Livestock <button class="infob" id="lsinfo" aria-expanded="${!!s.lsInfo}"${s.lsInfo || !APP ? ' aria-controls="lsinfotxt"' : ""} aria-label="How Counts Work">ⓘ</button>`, { rawTitle: true })}${s.lsInfo ? `<div class="muted small" id="lsinfotxt">Counts come from your log: Added, Birth, Loss, Sale and Count entries. ✏️ Edit sets one by hand.</div>` : ""}${lsHtml}${this._hlLossHtml(t)}`;
      const gearBlock = `${t.gear.length ? `${this._sect("Equipment")}${gearHtml}` : t.archived ? "" : `${this._sect("Equipment")}${this._onbEmpty("No Equipment Yet. Add a filter or heater to get cleaning reminders.", `<button class="primary alt small" data-onbfix="gear">🧽 Add Equipment</button>`)}`}` + this._jobsBlockHtml(t, busy);
      const mapHtml = this._tankMapHtml(t);
      const blocksHtml = `${ordHtml}${lsBlock}${mapHtml}${waterHtml}${doseHist}${gearBlock}`;
      const subtitle = t.archived ? "Archived" : `${t.statusText}${t.nextWc && t.nextWc > todayStr() ? ` · Next ${prettyIn(t.nextWc, true)}${t.wcMaint ? " (Maintenance Day)" : ""}` : ""}`;
      if (APP) modal = APP.tankPage(this, t, { alerts, subtitle, quickHtml, statusHtml, ordHtml, lsBlock, mapHtml, waterHtml: waterApp, doseHist, gearBlock, info,
        logFormHtml: t.archived ? `<div class="muted small">Archived: Unarchive To Log</div>` : this._isPaused(t) ? `<div class="muted small">Paused: Siphon Pro Ended</div>` : logFormHtml,
        recentHtml: this._logList(F_LOG, recent, { tanksById, hideTank: true }) + moreHtml });
      else modal = this._itemModalHtml({
        titleHtml: esc(t.name),
        subtitle: t.archived ? "Archived" : `${t.statusText}${t.nextWc && t.nextWc > todayStr() ? ` · Next ${prettyIn(t.nextWc, true)}${t.wcMaint ? " (Maintenance Day)" : ""}` : ""}`,
        alerts,
        quickHtml: (this._P().available() || this._shareOn() || this._jnOn() ? `<div class="phrow">${this._P().available() ? `${this._phThumb(this._P().tankKey(t.id), "phbanner", t.name)}${this._phBtn(this._P().tankKey(t.id), t.name, "📷 Add Photo")}` : ""}${this._shareOn() ? `<button class="phbtn shbtn" id="sharebtn">📸 Share Tank</button>` : ""}${this._jnOn() ? `<button class="phbtn shbtn" id="jnbtn">📖 Tank Journal</button>` : ""}</div>` : "") + quickHtml,
        statusHtml,
        blocksHtml,
        logFormHtml: t.archived ? `<div class="muted small">Archived: Unarchive To Log</div>` : this._isPaused(t) ? `<div class="muted small">Paused: Siphon Pro Ended</div>` : logFormHtml,
        recentHtml: this._logList(F_LOG, recent, { tanksById, hideTank: true }) + moreHtml,
        detailsTitle: "Tank Details",
        detailsHtml: info,
        // (an archived tank's one ♻️ Unarchive is the big one up top: the footer has none)
        footerHtml: this._itemFooterHtml({ archived: t.archived, confirmKey: t.uid, extraHtml: !t.archived ? `<button class="link" id="movebtn">↪️ Move</button>${this._calcOn() ? `<button class="link" data-calc="">🧮 Calculators</button>` : ""}` : "" }).replace(t.archived ? /<button class="link danger footarch" id="archbtn">[^<]*<\/button>/ : /^$/, ""),
      });
    }
    } catch (e) {
      modal = `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${esc(t ? t.name : "Siphon")}</div><button class="x" id="close" aria-label="Close">✕</button></div><div class="banner">⚠️ Can't Show This One</div><div class="muted small">Something saved here can't be read. The rest of the page still works.</div></div></div>`;
    }

    const generalSales = APP ? [] : logs.filter((l) => !l._d.tankId).slice().reverse().slice(0, 6); // (the app: on Money only)
    // onboarding: a brand-new app (nothing saved at all) shows only the welcome: no empty Purchase / Sale / Money / Supplies
    const fresh = this._onbFresh(tanks, logs, supplies);
    if (APP) {
      // the Siphon app: one tab's page (Today, Tanks, or Money's page under its own popup), the tank page, the Log sheet
      const tab = s.appTab || "tanks";
      const plannedApp = planned.length ? `${this._sect("Planned", { major: true })}<div class="tcards" style="padding:0">${planned.map((x) => (x.broken ? this._tile(x) : APP.tankCard(this, x))).join("")}</div>` : "";
      let page;
      if (!tanks.length) page = `${APP.appBar("Siphon")}<div class="apage" style="padding:0 16px">${sampleBanner}${body}</div>`;
      else if (tab === "tanks") page = APP.tanksHtml(this, { tanks, live, welcome: body, sampleBanner, plannedHtml: plannedApp, planned, suppliesHtml: supplies.length || shopN ? suppliesHtml : suppliesHtml.replace('<button class="primary alt small" id="supadd">➕ Supply</button>', ""), archivedHtml: this._archivedHtml(archived.map((x) => ({ key: x.uid, name: x.name }))), calc: this._calcOn(), orders: ordN, rack: live.some((x) => (x.group || "Other") === "Shrimp") });
      else if (tab === "money") page = APP.appBar("Money");
      else page = APP.todayHtml(this) + (sampleBanner ? `<div style="padding:0 16px">${sampleBanner}</div>` : "");
      // the main button: + Log on Tanks (a tank page has its own), + Add (Purchase / Sale) on Money; none on Today, which is
      // for checking off (its rows have their own buttons) and whose last row it would cover
      const fab = live.length && tab === "tanks" ? APP.xfab("appfab", "plus", "Log", "Log Something") : "";
      const moneyFab = tab === "money" && s.modal === "money" ? APP.xfab("moneyadd", "plus", "Add", "Add A Purchase Or Sale", "", `aria-haspopup="menu" aria-expanded="${s.appMenu === "money"}"`)
        + (s.appMenu === "money" ? APP.menu([{ proxy: "moneybuy", icon: "receipt", label: "Purchase" }, { proxy: "moneysale", icon: "dollar", label: "Sale" }]).replace('class="amenu"', 'class="amenu up"') : "") : "";
      // a small popup with nothing to type (the Siphon Pro limit, Can't Show This One) stays a dialog; every form is a page
      if (/^\s*<div class="overlay" id="ov"><div class="modal small"/.test(modal) && !/<(input|select|textarea|canvas)\b/.test(modal)) modal = modal.replace('<div class="overlay" id="ov">', '<div class="overlay adlg" id="ov">');
      if (tab === "money" && s.modal === "money") modal = modal.replace(/^\s*<div class="overlay" id="ov"><div class="modal mmodal" role="dialog" aria-modal="true"/, '<div class="overlay apptab" id="ov"><div class="modal mmodal" role="region"');
      const sheet = s.logSheet ? APP.logSheet(this, active.filter((x) => !x.planned && !x.broken)) : s.sortSheet && tab === "tanks" ? APP.sortSheet(this, live.filter((x) => !x.broken)) : "";
      const html = `<ha-card class="app">${page}${fab}</ha-card>${modal}${moneyFab}${sheet}${this._coachHtml(t)}`;
      const sideways = this._appScrollKeep(); // (a chip row redrawn on a tap keeps where it was scrolled to)
      this._appPut(`${STYLE}${this.THEME || ""}${APP.CSS}${(window.ARC.GUIDE && window.ARC.GUIDE.CSS) || ""}${(window.ARC.PLANNER && window.ARC.PLANNER.CSS) || ""}${(window.ARC.BREED && window.ARC.BREED.CSS) || ""}${this._styleExtra()}`, APP.deEmoji(html).replace(/(<span class="rfl">|aria-label=")Button Says/g, "$1Log It As").replace(/(<span class="rfl">|aria-label=")Second Button/g, "$1Also Offer"));
      this._appScrollPut(sideways);
    } else
    this.shadowRoot.innerHTML = `<style>${STYLE}${this.THEME || ""}${this._styleExtra()}</style><ha-card>
      ${fresh ? this._onbFreshHtml(body) : `${this._headHtml({
        titleHtml: `🐟 ${esc(this._lbl("title", (this._config && this._config.title) || "Fish Room"))}`,
        summary: dueTxt || (tanks.length ? "All Tanks Current" : "Welcome"),
        subDef: tanks.length ? `${liveN} Tank${liveN === 1 ? "" : "s"}${planned.length ? ` + ${planned.length} Planned` : ""}` : "No Tanks Yet",
        extraBtn: `${this._calcOn() ? `<span style="display:flex;gap:8px;min-width:0"><button class="primary alt" id="searchbtn" aria-label="Search" style="flex:1 1 0">🔍</button><button class="primary alt" id="calcopen" aria-label="Calculators" style="flex:1 1 0">🧮</button></span>` : `<button class="primary alt" id="searchbtn" aria-label="Search">🔍</button>`}<button class="primary alt" id="addtankbtn">${esc(this._lbl("addtank", "➕ Tank"))}</button>`,
      }).replace(`<div class="big">📦 ${ordN} On Order`, `<div class="big"><button class="link hdord" id="ordersopen" aria-label="${ordN} On Order: Show Them">📦 ${ordN} On Order</button>`)}
      ${sampleBanner}
      ${this._askHtml("Log or ask anything…")}
      ${this._sections([
        ["money", moneyHtml],
        ["groups", body],
        ["planned", plannedHtml],
        ["supplies", suppliesHtml],
        ["general", generalSales.length ? `${this._sect("General Purchases & Sales", { major: true })}${this._logList(F_LOG, generalSales, { tanksById, hideTank: true, noEdit: s.modal === "money" || s.modal === "search" })}` : ""],
        ["archived", this._archivedHtml(archived.map((x) => ({ key: x.uid, name: x.name })))],
      ])}
      <div style="text-align:right;margin-top:12px"><button class="link small" id="exportopen">⬇️ Export</button></div>`}
      ${this._undoHtml()}
    </ha-card>${modal}${this._coachHtml(t)}${this._onbCelebHtml()}`;
    this._restore(snap);
    this._testDraftPut();
    this._edPut(edKeep);
    this._bind(t, buyCfg, saleCfg, tanks, live);
    this._onbBind(t); // onboarding: welcome, guided setup, tour, sample tank, empty-state buttons
    if (APP) this._appBind();
    // Edit Entry: a new What Happened redraws the editor with that kind's boxes (a Treatment's Days)
    this.shadowRoot.getElementById("le_type")?.addEventListener("change", (e) => { this._state.leType = { uid: this._state.editLog, v: e.target.value }; this._render(); });
    // an inch Top Off's Gallons / Inches Added are one amount two ways: typing in one clears the other (ARC.EITHER, R6)
    if (window.ARC && window.ARC.oneOf) window.ARC.oneOf(["le_gal", "le_in"].map((id) => this.shadowRoot.getElementById(id)));
    // and a new What or Tank shows where the animals go (Row), without redrawing (a tap on Save right after typing still lands)
    if (this.shadowRoot.getElementById("le_into")) {
      const R = this.shadowRoot, sync = () => this._syncInto();
      R.getElementById("le_what")?.addEventListener("input", sync);
      R.getElementById("le_tankId")?.addEventListener("change", sync);
      R.getElementById("le_into").addEventListener("change", (e) => { this._state.leInto = { uid: this._state.editLog, v: e.target.value }; });
      this._syncInto();
    }
    this._spBind(); this._fitBind(); if (this._sgdOn()) window.ARC.GUIDE.bind(this); if (this._plnOn()) window.ARC.PLANNER.bind(this); if (this._brOn()) window.ARC.BREED.bind(this); this._pgBind(); this._phBind(); this._phRekeyMerged(); this._phFill(); this._phViewer();
    // a popup just closed: the rest of a double tap on its Save must not open what was underneath
    if (hadModal && !this.shadowRoot.getElementById("ov") && !this._tabSwitch) this._shieldUntil = performance.now() + 450; // (monotonic: a phone clock set back must not hold taps for minutes)
    this._tabSwitch = false; // (a bottom-bar tab that closed Money's page is not the end of a double tap)
    if (APP) { this._appWarmSoon(); this._appTodayWarm(); this._appCardHsSoon(); }
  }
  // The species and plant guides' matches for every tank's rows (their tips and "Is This …?" questions), worked out a
  // tank at a time while the phone is idle after the start: opening a tank the first time no longer waits for them (about
  // 0.1 s on a slow phone in a big room). The results are the same; only when they are worked out changes.
  _appWarmSoon() {
    if (this._appWarmed || typeof requestIdleCallback !== "function") return;
    const m = this._model(); if (!m.tanks.length) return;
    this._appWarmed = true;
    const list = m.tanks.filter((t) => !t.archived && !t.broken).map((t) => t.uid);
    const step = (dl) => {
      let n = 0;
      while (list.length && (dl.timeRemaining() > 4 || (dl.didTimeout && n < 1))) {
        n++; const uid = list.shift(), t = this._model().tanks.find((x) => x.uid === uid);
        if (t) { try { this._spSuggest(t); this._pgSuggest(t); } catch (e) { /* worked out when the tank opens */ } }
      }
      if (list.length) requestIdleCallback(step, { timeout: 4000 });
    };
    requestIdleCallback(step, { timeout: 4000 });
  }
  _bind(t, buyCfg, saleCfg, tanks, live) {
    const r = this.shadowRoot, s = this._state;
    this._bindCommon("fish_assistant");
    if (!this._gearTitled && window.ARC && window.ARC.APP && !window.ARC.LOOK && window.ARC.APP.gearTitleOnce) setTimeout(() => window.ARC.APP.gearTitleOnce(this), 0);
    this._bindPurchase(buyCfg);
    this._bindSale(saleCfg);
    r.getElementById("addtankbtn")?.addEventListener("click", () => { s.open = null; s.modal = this._atTankLimit() ? "prolimit" : "addtank"; s.wcPick = null; s.newPlanned = false; this._render(); });
    r.getElementById("getpro")?.addEventListener("click", () => this._getPro("tanks"));
    // Siphon Pro ended: paused tanks, the active tanks sheet
    r.getElementById("pausedpro")?.addEventListener("click", () => { if (s.modal === "pausedinfo") { s.modal = null; this._render(); } this._getPro("paused"); });
    r.getElementById("activesopen")?.addEventListener("click", () => this._activesOpen("change"));
    if (s.modal === "actives") {
      r.querySelectorAll("[data-actsel]").forEach((b) => b.addEventListener("click", () => {
        const sel = new Set(s.actSel || []), u = b.dataset.actsel;
        if (sel.has(u)) sel.delete(u); else if (sel.size < this._freeTanks()) sel.add(u);
        s.actSel = [...sel]; this._render(); const again = [...this.shadowRoot.querySelectorAll("[data-actsel]")].find((x) => x.dataset.actsel === u); if (again) again.focus();
      }));
      r.getElementById("actsave")?.addEventListener("click", this._once("actsave", () => this._activesSave()));
      r.getElementById("actcancel")?.addEventListener("click", () => { s.modal = null; s.actSel = null; this._render(); });
    }
    r.getElementById("searchbtn")?.addEventListener("click", () => { Object.assign(s, { open: null, modal: "search", q: "", editLog: null, confirmDel: null }); this._render(); });
    // Calculators: 🧮 in the header, and the links in a tank's popup (filled in from that tank)
    r.getElementById("calcopen")?.addEventListener("click", () => this._calcOpen(null, null));
    r.querySelectorAll("[data-calc]").forEach((el) => el.addEventListener("click", () => {
      // an open Edit Entry or Edit Tank asks first, as ✕ would; what's typed in Log Something comes back with the tank
      if (s.editLog || s.editing) { if (!this._backdropClose("x")) return; }
      const vals = {}; r.querySelectorAll("#ov input[id], #ov select[id]").forEach((x) => { if (/^(f_|fnote$|fdate$|ftime$)/.test(x.id) && x.type !== "checkbox") vals[x.id] = x.value; });
      this._calcOpen(el.dataset.calc, s.open, { ev: s.ev, vals });
    }));
    this._calcBind();
    if (s.modal === "search") {
      const q = r.getElementById("sq"), box = r.getElementById("sres");
      // the results follow the typing; once a search has taken long (a big log on a slow phone), they wait for a 120 ms pause
      // in the typing, so fast typing doesn't queue searches
      const show = () => {
        this._sqTimer = null; if (!box || !box.isConnected) return;
        const t0 = Date.now(); box.innerHTML = this._searchResultsHtml(s.q); this._searchBindResults(); this._sqSlow = Date.now() - t0 > 60;
      };
      q?.addEventListener("input", () => { s.q = q.value; clearTimeout(this._sqTimer); if (this._sqSlow) this._sqTimer = setTimeout(show, 120); else show(); });
      this._searchBindResults();
      // the text to search is made ready (once per change of the data) while the popup opens, not on the first keystroke
      if (!s.q) setTimeout(() => { if (this._state.modal === "search") { const m = this._model(); searchIndex(m, (l) => this._formatLog(l, { tanksById: m.tanksById })); } }, 30);
      if (q && r.activeElement !== q) { try { q.focus(); } catch (e) { /* no focus */ } }
    }
    r.getElementById("gotanks")?.addEventListener("click", () => { s.modal = null; s.open = null; this._render(); });
    // (at the limit: a tank still being planned can be added, Planned ticked; it counts once it's started)
    r.getElementById("planadd")?.addEventListener("click", () => { Object.assign(s, { modal: "addtank", open: null, wcPick: null, newPlanned: true }); this._render(); });
    r.getElementById("firsttank")?.addEventListener("click", () => { s.open = null; s.modal = "addtank"; s.wcPick = null; s.newPlanned = false; this._render(); });
    r.getElementById("restorebtn")?.addEventListener("click", () => this.dispatchEvent(new CustomEvent("siphon-restore", { bubbles: true, composed: true })));
    r.getElementById("trysamples")?.addEventListener("click", () => this.dispatchEvent(new CustomEvent("siphon-samples", { bubbles: true, composed: true })));
    // tap twice: the first arms it for 5 seconds
    r.getElementById("clearsamples")?.addEventListener("click", (ev) => {
      const b = ev.currentTarget;
      if (!s.clearArm) {
        s.clearArm = true; b.textContent = "Tap Again To Clear";
        this._armFor("clearsamples", () => s.clearArm, () => { s.clearArm = false; const x = this.shadowRoot.getElementById("clearsamples"); if (x) x.textContent = "Clear Samples"; });
        return;
      }
      if (this._armFresh("clearsamples")) return; // the second half of a double tap is not the confirm
      s.clearArm = false;
      this.dispatchEvent(new CustomEvent("siphon-samples-clear", { bubbles: true, composed: true }));
    });
    if (this._rgBind) this._rgBind(r); // Room Equipment (block at the end)
    // supplies
    r.getElementById("supadd")?.addEventListener("click", () => { Object.assign(s, { open: null, modal: "supply", supEdit: null, confirmSupDel: null }); this._render(); });
    r.querySelectorAll("[data-supopen]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { open: null, modal: "supply", supEdit: el.dataset.supopen, confirmSupDel: null }); this._render(); }));
    const bump = (uid, n) => this._supBump(uid, n);
    r.querySelectorAll("[data-supinc]").forEach((el) => el.addEventListener("click", () => bump(el.dataset.supinc, 1)));
    r.querySelectorAll("[data-supdec]").forEach((el) => el.addEventListener("click", () => bump(el.dataset.supdec, -1)));
    // a liquid's New Bottle and a CO2 cylinder's Refilled (each with Undo)
    r.querySelectorAll("[data-supnew]").forEach((el) => el.addEventListener("click", this._once(`supnew|${el.dataset.supnew}`, () => this._supNewBottle(el.dataset.supnew))));
    r.querySelectorAll("[data-suprefill]").forEach((el) => el.addEventListener("click", this._once(`suprefill|${el.dataset.suprefill}`, () => this._supRefilled(el.dataset.suprefill))));
    r.getElementById("shopopen")?.addEventListener("click", () => { Object.assign(s, { open: null, modal: "shop" }); this._render(); });
    r.querySelectorAll("[data-adopen]").forEach((el) => el.addEventListener("click", () => this._adOpen(el.dataset.adopen)));
    r.querySelectorAll("[data-seopen]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { open: el.dataset.seopen, modal: "seasons", seKey: null }); this._render(); }));
    if (s.modal === "shop") this._shopBind();
    if (s.modal === "autodose") this._adBind();
    if (t && !t.planned && (!s.modal || s.modal === "job")) this._jobBindPage(t); // Add A Job
    if (s.modal === "seasons") this._seBind();
    if (s.modal === "maintdays") this._mdBind();
    if (s.modal === "supply") {
      const sup = this._supForm(s.supEdit);
      // Bottle Size's unit: mL Left only for a bottle (mL / fl oz); the hint says what doses come off
      const su = r.getElementById("sp_sizeu");
      if (su) su.addEventListener("change", () => { const liq = su.value === "mL" || su.value === "fl oz"; r.querySelectorAll("[data-liq]").forEach((x) => { x.hidden = !liq; }); });
      r.getElementById("spcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; Object.assign(s, { modal: null, supEdit: null, confirmSupDel: null }); this._render(); });
      r.getElementById("spsave")?.addEventListener("click", () => this._supSubmit(sup));
      r.getElementById("spdel")?.addEventListener("click", () => sup && this._supDelete(sup));
    }
    // purchase: tick Add to Supplies when what you bought matches a supply
    if (s.modal === "buy") {
      const box = r.getElementById("bsup"), lab = r.getElementById("bsupname");
      r.getElementById("bwhat")?.addEventListener("input", (e) => {
        if (!box) return;
        const m = this._supMatch(e.target.value);
        s.bsupName = m ? `(${m.name})` : ""; if (lab) lab.textContent = s.bsupName;
        if (s.bsupTouched) return; // the user set the tick box by hand: leave it
        s.bsup = !!m; box.checked = s.bsup;
      });
      box?.addEventListener("change", () => { s.bsup = box.checked; s.bsupTouched = true; });
    }
    // export
    const openEx = () => { Object.assign(s, { open: null, modal: "export" }); this._render(); };
    r.getElementById("exportopen")?.addEventListener("click", openEx);
    // online orders: Arrived (the form), Save, Cancel; Cancel Order (tap twice); the main page's "📦 N On Order"
    r.getElementById("ordersopen")?.addEventListener("click", () => { Object.assign(s, { modal: "money", open: null, editing: null, editLog: null, confirmDel: null }, this._moneyOpenState(), { moneyTab: "txn", moneyFilter: "txn", moneyOrders: true }); this._render(); });
    r.querySelectorAll("[data-oarrive]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { arrive: el.dataset.oarrive, confirmCancel: null }); this._wantFocus = { sel: "#arralive", at: Date.now() }; this._render(); }));
    r.getElementById("arrcancel")?.addEventListener("click", () => { const u = s.arrive; s.arrive = null; this._wantFocus = { sel: `[data-oarrive="${String(u).replace(/["\\]/g, "\\$&")}"]`, at: Date.now() }; this._render(); });
    r.getElementById("arrsave")?.addEventListener("click", (e) => this._arrive(e.currentTarget.dataset.uid));
    r.getElementById("arralive")?.addEventListener("input", (e) => { const doa = r.getElementById("arrdoa"), o = +e.target.dataset.ordered, a = readNum(e.target.value, "count", "").v; if (doa && !doa.dataset.hand && o > 0 && a != null) doa.value = String(Math.max(0, o - a)); });
    r.getElementById("arrdoa")?.addEventListener("input", (e) => { e.target.dataset.hand = "1"; });
    r.querySelectorAll("[data-ocancel]").forEach((el) => el.addEventListener("click", () => {
      const uid = el.dataset.ocancel;
      if (s.confirmCancel === uid) { if (!this._armFresh("ocancel")) this._cancelOrder(uid); return; }
      s.confirmCancel = uid; el.textContent = "Tap Again To Cancel"; el.classList.add("on");
      this._armFor("ocancel", () => s.confirmCancel === uid, () => { s.confirmCancel = null; this.shadowRoot.querySelectorAll("[data-ocancel]").forEach((b) => { b.textContent = "Cancel Order"; b.classList.remove("on"); }); });
    }));
    // Money's Export: the period on screen (a month, a year or All Time), straight to a spreadsheet
    r.getElementById("moneyexport")?.addEventListener("click", async () => { const p = this._moneyPerNow(); this._download(this._exportData("money", p.k === "all" ? "" : p.a)); });
    if (s.modal === "export") {
      const yr = () => r.getElementById("ex_year")?.value || todayStr().slice(0, 4);
      r.getElementById("ex_year")?.addEventListener("change", (e) => { s.exYear = e.target.value; });
      [["ex_log", "log"], ["ex_money", "money"], ["ex_json", "json"], ["ex_jsonnp", "jsonnp"]].forEach(([id, kind]) => {
        const make = async () => { const f = this._exportData(kind === "jsonnp" ? "json" : kind, yr()); return kind === "json" ? this._backupWithPhotos(f) : f; };
        r.getElementById(id)?.addEventListener("click", async () => this._download(await make()));
        r.getElementById(`${id}_c`)?.addEventListener("click", async () => this._copy(await make()));
      });
      this._phOrphanShow();
      this._exSizes();
    }
    r.getElementById("rackwc")?.addEventListener("click", () => { s.open = null; s.modal = "rackwc"; this._render(); });
    r.getElementById("rwccancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; s.modal = null; this._render(); });
    r.getElementById("rwcsave")?.addEventListener("click", () => this._saveRackWc((live || []).filter((x) => (x.group || "Other") === "Shrimp" && !x.planned)));
    // Strain / Line is a shrimp breeder's box: shown for Shrimp tanks (or when it already has something in it)
    r.getElementById("ed_group")?.addEventListener("change", (e) => { const w = r.getElementById("ed_lineWrap"); if (w) w.hidden = !(e.target.value === "Shrimp" || (r.getElementById("ed_line")?.value || "").trim()); });
    [["wcq7", 7, "✅ Reminders Every 7 Days"], ["wcq0", 0, "✅ Just Tracking, No Reminders"]].forEach(([id, n, msg]) => r.getElementById(id)?.addEventListener("click", () => {
      s.wcPick = n; const box = r.getElementById("ed_wcDays"); if (box) box.value = n ? String(n) : "";
      [["wcq7", 7], ["wcq0", 0]].forEach(([i, m]) => { const b = r.getElementById(i); if (b) { b.setAttribute("aria-pressed", String(m === n)); b.classList.toggle("on", m === n); } });
      this._toast(msg);
    }));
    if (s.modal === "addtank") {
      r.getElementById("edcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; s.modal = null; this._render(); });
      r.getElementById("edsave")?.addEventListener("click", () => this._spSave(null));
      r.getElementById("edsave2")?.addEventListener("click", () => this._spSave(null));
    }
    r.querySelectorAll("[data-open]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { open: el.dataset.open, appReturnBr: false, modal: null, ev: "note", confirmDel: null, editing: null, moving: null, whatSel: null, confirmArch: null, editLog: null, wparam: null, wgraph: null, recentN: 12, recentFocus: null, fromSearch: false, fcatSet: false, plHist: null, trimSel: [], hiLs: null, hiScroll: false, lsGone: null }); this._render(); }));
    // the tank popup's "▸ N Moved, Sold Or Lost": shows or hides its rows at 0
    r.getElementById("lsinfo")?.addEventListener("click", () => { s.lsInfo = !s.lsInfo; this._render(); });
    // a livestock row's Loss: the Log tab's Loss form for that animal, How Many 1 (test5934)
    r.querySelectorAll("[data-lsloss]").forEach((el) => el.addEventListener("click", () => {
      const nm = el.dataset.lsloss;
      if (this._app()) this._appLogFor("loss", nm);
      else { Object.assign(s, { ev: "loss", whatSel: t.livestock.some((x) => x.name === nm) ? nm : null, trimSel: [], lossCause: null }); this._skipIds = F_NEW_EV; this._render(); this.shadowRoot.getElementById("ev")?.scrollIntoView?.({ block: "center" }); }
      const f = this.shadowRoot.getElementById("f_count"); if (f && !f.value) f.value = "1";
      if (f) try { f.focus({ preventScroll: true }); } catch (e) { /* no focus */ }
    }));
    r.getElementById("lsgone")?.addEventListener("click", () => { s.lsGone = s.lsGone === s.open ? null : s.open; if (s.lsGone === null) s.hiLs = null; this._render(); });
    r.getElementById("moneypref")?.addEventListener("change", (e) => this._setMoneyPref(e.target.value));
    // tank size: the volume the dimensions make, kept up to date while typing
    ["ed_volume", "ed_volumeUnit", "ed_dimL", "ed_dimW", "ed_dimH", "ed_dimUnit"].forEach((id) => { const el = r.getElementById(id); if (el) { el.addEventListener("input", () => this._volHint()); el.addEventListener("change", () => this._volHint()); } });
    this._volHint();
    // editor rows and presets: the same for a new tank (t is null) and an existing one
    r.getElementById("ed_waterPreset")?.addEventListener("change", (e) => {
      const box = r.getElementById("rows_wp"); if (!box) return;
      const from = e.target.value.startsWith("tank:") ? this._model().tanks.find((x) => `tank:${x.uid}` === e.target.value) : null;
      if (from) { // Same As Another Tank (test851): its values, targets and custom values; its preset when it has one
        const list = Array.isArray(from.waterParams) ? from.waterParams : [];
        box.innerHTML = list.map(ROWS.wp.html).join(""); box.querySelectorAll(".erow").forEach((x) => { x.dataset.fresh = "1"; }); // (filled in here: saved as shown)
        e.target.value = WPRESETS.some((x) => x[0] === from.waterPreset) ? from.waterPreset : "";
        this._toast(`✅ Copied ${list.length} Water Value${list.length === 1 ? "" : "s"} From ${titleName(from.name)}: Change Any Target, Then Save`);
        return;
      }
      if (e.target.value) { box.innerHTML = presetParams(e.target.value).map(ROWS.wp.html).join(""); box.querySelectorAll(".erow").forEach((x) => { x.dataset.fresh = "1"; }); this._toast(`Filled in ${presetParams(e.target.value).length} water values. Change any target, then save.`); }
      else this._toast("Preset Cleared, Rows Kept"); // the rows may hold targets typed by hand
    });
    r.querySelectorAll("[data-addrow]").forEach((b) => b.addEventListener("click", () => {
      const box = r.getElementById(`rows_${b.dataset.addrow}`); if (!box) return;
      box.insertAdjacentHTML("beforeend", ROWS[b.dataset.addrow].html());
      const first = box.lastElementChild.querySelector("input, select"); if (first) first.focus();
    }));
    const rowsHost = r.querySelector(".modal");
    if (rowsHost && r.getElementById("rows_ls")) {
      rowsHost.addEventListener("click", (e) => { const x = e.target.closest("[data-rx]"); if (x) x.closest(".erow").remove(); });
      rowsHost.addEventListener("change", (e) => {
        const el = e.target, row = el.closest(".erow"); if (!row) return;
        if (el.classList.contains("r-k")) { const c = row.querySelector(".cust"); if (c) { c.hidden = el.value !== "custom"; if (!c.hidden) c.querySelector("input").focus(); } }
        if (el.classList.contains("r-kind")) { const ev = row.querySelector(".r-every"); if (ev) ev.placeholder = GEAR_DAYS[el.value] || "Off"; }
        // a dose's Repeat: the Every box or the seven day boxes
        if (el.classList.contains("r-rep")) { const wd = el.value === "wd", ev = row.querySelector(".rf-every"), dy = row.querySelector(".r-wd"); if (ev) ev.hidden = wd; if (dy) dy.hidden = !wd; }
        // Button Says: still on the defaults, it follows a new name or kind; picked by hand, it stays. The date's label follows it.
        if (row.dataset.row === "gear") {
          const a = row.querySelector(".r-act"), a2 = row.querySelector(".r-act2");
          if (el === a || el === a2) { a.dataset.auto = ""; if (a2) a2.dataset.auto = ""; }
          else if ((el.classList.contains("r-kind") || el.classList.contains("r-name")) && a && a.dataset.auto) {
            const d = GEAR_ACT_DEFAULT({ name: (row.querySelector(".r-name") || {}).value, kind: (row.querySelector(".r-kind") || {}).value });
            a.value = d[0]; if (a2) a2.value = d[1] || "";
          }
          const lab = row.querySelector(".rf-last .rfl"), box = row.querySelector(".r-last");
          if (a && lab) { lab.textContent = `Last ${a.value}`; if (box) box.setAttribute("aria-label", `Last ${a.value}`); }
        }
      });
    }
    // the Plants section of Add / Edit Tank
    if (rowsHost && r.getElementById("rows_pl")) {
      rowsHost.addEventListener("click", (e) => this._plClick(e));
      rowsHost.addEventListener("input", (e) => this._plInput(e));
    }
    this._jnWire(t); // 📖 Tank Journal (its own block, see _jnHtml)
    if (!t) return;
    this._hlWire(t); // Cause Of Loss and the Health Log
    // Tank Map: a plant's history, Restore, and checking the plants read from the old note (in Edit Tank)
    if (s.hiScroll) { s.hiScroll = false; const hi = r.querySelector(".hirow"); if (hi && hi.scrollIntoView) hi.scrollIntoView({ block: "center" }); } // an animal opened from Search
    r.getElementById("plreview")?.addEventListener("click", () => { s.editing = t.uid; this._render(); this.shadowRoot.getElementById("rows_pl")?.scrollIntoView({ block: "start" }); });
    r.querySelectorAll("[data-plhist]").forEach((el) => el.addEventListener("click", () => { s.plHist = s.plHist === el.dataset.plhist ? null : el.dataset.plhist; this._render(); }));
    r.getElementById("plhistclose")?.addEventListener("click", () => { s.plHist = null; this._render(); });
    r.querySelectorAll("[data-plrestore]").forEach((el) => el.addEventListener("click", () => this._plRestore(t, el.dataset.plrestore)));
    // Trim: the plants picked (kept as tapped; the form isn't redrawn)
    r.querySelectorAll("[data-trimpl]").forEach((el) => el.addEventListener("click", () => {
      const id = el.dataset.trimpl, cur = s.trimSel || [];
      s.trimSel = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      const on = s.trimSel.includes(id); el.classList.toggle("on", on); el.setAttribute("aria-pressed", String(on));
    }));
    r.querySelector("[data-trimform]")?.addEventListener("click", () => { s.ev = "trim"; s.whatSel = null; s.trimSel = []; this._skipIds = F_NEW_EV; this._render(); this.shadowRoot.getElementById("ev")?.scrollIntoView({ block: "center" }); });
    r.getElementById("f_tdosed")?.addEventListener("change", (e) => { s.tDosed = !!e.target.checked; });
    r.getElementById("ev")?.addEventListener("change", (e) => { s.ev = e.target.value; s.tDosed = null; s.lossCause = null; s.hlSym = []; s.hlCase = null; s.whatSel = null; s.trimSel = []; s.fcatSet = false; s.catOpen = false; this._skipIds = F_NEW_EV; this._render(); });
    // the category follows the animal picked until it is set by hand
    r.getElementById("f_cat")?.addEventListener("change", () => { s.fcatSet = true; });
    r.getElementById("f_catchg")?.addEventListener("click", () => { s.catOpen = true; this._skipIds = /^f_cat$/; this._render(); });
    // a different animal: the category follows it again
    r.getElementById("f_what_sel")?.addEventListener("change", (e) => { s.whatSel = e.target.value; s.fcatSet = false; s.catOpen = false; this._skipIds = /^f_cat$/; this._render(); });
    r.getElementById("recentmore")?.addEventListener("click", () => { s.recentN = Math.max(12, +s.recentN || 12) + 12; this._render(); });
    r.getElementById("recentnewest")?.addEventListener("click", () => { s.recentFocus = null; this._render(); });
    r.getElementById("editbtn")?.addEventListener("click", () => { s.editing = t.uid; this._render(); });
    // archived: Unarchive up top does what the footer's Unarchive does; planned: Start takes it off Planned (today, if no start date)
    r.querySelector("[data-start]")?.addEventListener("click", async () => {
      if (s.busy) return;
      // at Siphon Free's limit, starting it would make one active tank too many: the limit's sheet (Pro, or archive one)
      if (this._atTankLimit()) { s.open = null; s.modal = "prolimit"; this._render(); return; }
      s.busy = "start"; this._render();
      const res = await this._script("fish_tank_update", { tank: t.id, changes: { planned: false, ...(realDate(t.started) && t.started > todayStr() || !t.started ? { started: todayStr() } : {}) } });
      s.busy = null; this._toast(res.ok ? `✅ Started ${t.name}` : `⚠️ Not Saved: ${res.error}`); this._render();
    });
    if (t) this._shareWire(t); // 📸 Share Tank (its own block, see _shareHtml)
    // (the app: Started not recorded → Edit Tank, at its Started box)
    r.getElementById("startadd")?.addEventListener("click", () => { s.editing = t.uid; this._render(); const b = this.shadowRoot.getElementById("ed_started"); if (b) { try { b.scrollIntoView({ block: "center" }); b.focus({ preventScroll: true }); } catch (e) { /* no layout */ } } });
    r.getElementById("tdadd")?.addEventListener("click", () => { s.editing = t.uid; this._render(); const R = this.shadowRoot, d = R.querySelector("#ov details.morenotes"); if (d) { d.open = true; const sec = d.closest("details.esect"); if (sec) sec.open = true; try { d.scrollIntoView({ block: "start" }); } catch (e) { /* no layout */ } } });
    { const acts = r.querySelector(".tpacts"); // (two equal buttons side by side; one under the other when their words don't fit: big text)
      if (acts && typeof ResizeObserver === "function") { const fit = () => { acts.classList.remove("stack"); if ([...acts.children].some((b) => b.scrollWidth > b.clientWidth + 1)) acts.classList.add("stack"); }; fit(); new ResizeObserver(fit).observe(acts); } }
    r.getElementById("movebtn")?.addEventListener("click", () => {
      if (!t.livestock.length) { this._refuse("No Livestock To Move"); return; }
      if (!tanks.some((x) => !x.archived && x.uid !== t.uid)) { this._refuse("No Other Tank To Move To"); return; }
      s.moving = t.uid; s.mvQ = null; s.mvFry = null; this._render();
    });
    // a different animal picked: its quarantine is asked about again
    r.getElementById("mv_what")?.addEventListener("change", () => {
      if (!s.mvQ) return;
      s.mvQ = null; const box = r.getElementById("mvqwarn"); if (box) box.hidden = true; const b = r.getElementById("mvsave"); if (b) b.textContent = "Save";
    });
    r.getElementById("mvcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; s.moving = null; this._render(); });
    r.getElementById("mvsave")?.addEventListener("click", () => this._saveMove(t, tanks));
    r.getElementById("edcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; s.editing = null; this._render(); });
    r.getElementById("edsave")?.addEventListener("click", () => this._spSave(t));
    r.getElementById("edsave2")?.addEventListener("click", () => this._spSave(t));
    r.getElementById("archbtn")?.addEventListener("click", async () => {
      // a record with no readable id can't be found to archive: say so plainly (not "No tank matches ")
      if (!t.id) { this._refuse(`Can't Archive ${t.name || "This Tank"}: Its saved record can't be read. Nothing changed.`); return; }
      if (!t.archived && s.confirmArch !== t.uid) {
        // "tap again" only stays armed for 5 seconds; only the button changes, both ways (typing and a Did You Mean are left alone)
        s.confirmArch = t.uid; const ab = this.shadowRoot.getElementById("archbtn"); if (ab) ab.textContent = "Tap Again To Archive";
        this._armFor("arch", () => s.confirmArch === t.uid, () => { s.confirmArch = null; const b = this.shadowRoot.getElementById("archbtn"); if (b) { if (this._app()) this._render(); else b.textContent = "🗄️ Archive"; } });
        return;
      }
      if (!t.archived && this._armFresh("arch")) return; // the second half of a double tap is not the confirm
      if (t.archived && this._atTankLimit()) { s.open = null; s.modal = "prolimit"; this._render(); return; }
      // bringing a tank back into a free slot changes the active tanks: once in 30 days on Free with extra tanks (Siphon Pro ended)
      const swap = t.archived && this._swapRuled(), blocked = swap && this._swapBlock();
      if (blocked) { this._refuse(this._swapWhen(blocked)); return; }
      s.confirmArch = null;
      const res = await this._script("fish_tank_update", { tank: t.id, changes: { archived: !t.archived, ...(t.archived && t.archivedWhy ? { archivedWhy: null } : {}), ...(swap ? { swapAt: Date.now() } : {}) } });
      if (res.ok) { this._toast(`✅ ${t.archived ? "Unarchived" : "Archived"} ${t.name}`); s.open = null; } else this._toast(`⚠️ Not Saved: ${res.error}`);
      this._render();
    });
    const key = t.uid, base = { tank: t.id };
    // each quick button ignores a second tap on itself within 1.5 s of its save (two different buttons both count)
    const quick = (attr, fn) => r.querySelectorAll(`[data-${attr}]`).forEach((el) => el.addEventListener("click", this._once(`${key}|${attr}|${el.dataset[attr]}`, () => fn(el))));
    quick("wc", (el) => this._logVia("fish_log", { ...base, type: "wc", pct: +el.dataset.wc }, key, F_LOG));
    quick("ft", (el) => this._logVia("fish_log", { ...base, type: el.dataset.ft }, key, F_LOG));
    // Top Off: by volume (or none measured), its own entry; it never counts as a water change (test1400, test1401)
    quick("top", (el) => { const g = +el.dataset.top; return this._logVia("fish_log", { ...base, type: "topoff", ...(g > 0 ? { extra: { gal: g }, detail: ` · ${g} gal` } : {}) }, key, F_LOG); });
    // by the inch: the gallons worked out from the tank's length and width, kept beside the inches (test3110)
    quick("topin", (el) => { const n = +el.dataset.topin, g = inGal(t, n); if (!g) return false; return this._logVia("fish_log", { ...base, type: "topoff", extra: topExtra(t, n), detail: topDetail(n, g) }, key, F_LOG, "", `✅ Top Off: ${topAmt({ in: n, gal: g })}`); });
    // a piece's ✓ button: a Filter Clean entry for just that piece, with its word ("✓ Refilled CO2"); each button its own tap
    r.querySelectorAll("[data-gear]").forEach((el) => el.addEventListener("click", this._once(`${key}|gear|${el.dataset.gear}|${el.dataset.gact || ""}`, () => {
      const act = GEAR_ACTS.includes(el.dataset.gact) ? el.dataset.gact : "Cleaned";
      return this._logVia("fish_log", { ...base, type: "filter", what: el.dataset.gear, extra: { act } }, key, F_LOG, "", `✓ ${act} ${el.dataset.gear}`);
    })));
    quick("molt", (el) => this._logVia("fish_log", { ...base, type: "molt", what: el.dataset.molt }, key, F_LOG));
    // the app's status tiles (cards/applayout.js tank page): each opens its job's form (_appTileLog); nothing is logged by the tap
    r.querySelectorAll("[data-tlog]").forEach((el) => el.addEventListener("click", () => this._appTileLog(t, el.dataset.tlog, el.dataset.tgear)));
    // Smart Reminders: a fixed schedule set to the usual, with Undo
    r.querySelectorAll("[data-habuse]").forEach((el) => el.addEventListener("click", this._once(`${key}|habuse|${el.dataset.habuse}`, () => this._habUse(t, el.dataset.habuse))));
    quick("feed", () => this._logVia("fish_log", { ...base, type: "feed", ...(t.food ? { what: t.food } : {}) }, key, F_LOG));
    quick("dose", async (el) => {
      const ds = t.doses[+el.dataset.dose]; if (!ds) return false;
      const d = { ...base, type: "dose", what: ds.what };
      if (ds.amount != null) { d.extra = { amount: ds.amount, ...(ds.unit ? { unit: ds.unit } : {}) }; d.detail = ` · ${fmtNum(ds.amount)}${ds.unit ? ` ${ds.unit}` : ""}`; }
      return this._logVia("fish_log", d, key, F_LOG);
    });
    // treatment course: the Treat button opens the Log form on Treatment; Dosed Today / End Course log against the course's id
    r.querySelectorAll("[data-treat]").forEach((el) => el.addEventListener("click", () => { s.ev = "treat"; s.tDosed = null; s.whatSel = null; this._skipIds = F_NEW_EV; this._render(); const f = this.shadowRoot.getElementById("f_what"); if (f) f.focus(); }));
    quick("tdose", (el) => {
      const x = t.treatRun.find((y) => y.id === el.dataset.tdose); if (!x) return false;
      const d = { ...base, type: "dose", what: x.what, extra: { treat: x.id } };
      if (x.amount != null) { d.extra.amount = x.amount; if (x.unit) d.extra.unit = x.unit; d.detail = ` · ${fmtNum(x.amount)}${x.unit ? ` ${x.unit}` : ""}`; }
      return this._logVia("fish_log", d, key, F_LOG);
    });
    quick("tend", (el) => {
      const x = t.treatRun.find((y) => y.id === el.dataset.tend); if (!x) return false;
      const last = x.day >= x.days; // on the last day it ran its course: not "early"
      return this._logVia("fish_log", { ...base, type: "note", note: last ? `Finished ${x.what}` : `Ended ${x.what} Early`, extra: { treatEnd: x.id } }, key, F_LOG, "", "✅ Course Ended");
    });
    // no regular dose set up: 🧪 Dosed opens the Log form on Dose (a product is needed)
    r.querySelectorAll("[data-doseform]").forEach((el) => el.addEventListener("click", () => { s.ev = "dose"; s.whatSel = null; this._skipIds = F_NEW_EV; this._render(); this.shadowRoot.getElementById("ev")?.scrollIntoView({ block: "center" }); const f = this.shadowRoot.getElementById("f_what"); if (f) f.focus(); }));
    r.querySelectorAll("[data-test]").forEach((el) => el.addEventListener("click", () => { s.ev = "test"; s.whatSel = null; this._skipIds = F_NEW_EV; this._render(); const f = this.shadowRoot.querySelector("[id^=f_p_]"); if (f) f.focus(); }));
    r.querySelectorAll("[data-wp]").forEach((el) => el.addEventListener("click", () => { s.wparam = el.dataset.wp; s.wgraph = true; this._render(); }));
    // Graph Overlays: the second value (None takes it off) and the dose marks; each says what the chart shows now
    r.querySelectorAll("[data-wover]").forEach((el) => el.addEventListener("click", () => { const k = el.dataset.wover || null; s.wover = k; s.wgraph = true; this._wantFocus = { sel: `[data-wover="${k || ""}"]`, at: Date.now() }; this._render(); this._toast(k ? `📈 Overlay On: ${el.textContent.trim()}` : "📈 Overlay Off"); }));
    r.querySelectorAll("[data-wdose]").forEach((el) => el.addEventListener("click", () => { s.wdose = !s.wdose; s.wgraph = true; this._wantFocus = { sel: "[data-wdose]", at: Date.now() }; this._render(); this._toast(s.wdose ? "🧪 Doses Marked On The Graph" : "🧪 Dose Marks Off"); }));
    r.getElementById("wovpro")?.addEventListener("click", () => this._getPro("overlay"));
    // a Graph closed by hand stays closed when the tank is drawn again (until a parameter is picked)
    r.querySelectorAll("details.graph").forEach((el) => el.addEventListener("toggle", () => { if (el.isConnected) s.wgraph = el.open; }));
    const submitLog = async (forced) => {
      const v = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
      const ev = s.ev || "note";
      const d = { ...base, type: ev };
      const usePick = fPick(ev, this._app());
      if (usePick && r.getElementById("f_what_sel") && !v("f_what_sel")) { this._toast("⚠️ Choose Which Animals"); r.getElementById("f_what_sel").focus(); return; }
      for (const f of fFields(ev, this._app())) {
        const val = f === "what" && usePick ? (v("f_what_sel") === "__other__" ? v("f_what") : v("f_what_sel")) : v(`f_${f}`);
        if (!val) continue;
        // (a Top Off typed in inches is named Inches Added in its refusals, test3161)
        const lbl = f === "gal" && ev === "topoff" && v("f_topu") === "in" && topArea(t) ? "Inches Added" : this._numLabel(f);
        if (F_NUM.includes(f)) { const x = readNum(val, this._numKind(f, ev), lbl); if (x.err) { this._toast(x.err); return; } d[f] = x.v; }
        else d[f] = val;
      }
      if (ev === "dose" && !d.what) { this._refuse("Type The Product"); return; }
      if (ev === "treat" && !d.what) { this._refuse("Type The Medicine"); return; }
      if (ev === "treat" && !(d.days >= 1)) { this._refuse("Enter The Course Length In Days"); return; }
      // the same medicine already running in this tank (case ignored): one course at a time
      const dup = ev === "treat" ? (t.treatRun || []).find((x) => nameKey(x.what) === nameKey(d.what)) : null;
      if (dup) { this._refuse(`${dup.what} Course Already Running · Day ${dup.day} Of ${dup.days}`); return; }
      // a unit with no amount would be dropped: refused instead
      if (d.unit && d.amount == null) { this._refuse("Enter An Amount Or Clear The Unit"); return; }
      // values the script stores as-is: test results, dose / feed amounts, a treatment's days
      const extra = {}; let detail = "";
      if (d.days != null) { extra.days = d.days; detail += ` · ${d.days} Day${d.days === 1 ? "" : "s"}`; }
      if (ev === "treat" && r.getElementById("f_tdosed")?.checked) { extra.dosed = true; detail += " · Dosed"; } // counts as that day's dose
      delete d.days;
      if (d.amount != null) { extra.amount = d.amount; detail += ` · ${fmtNum(d.amount)}`; if (d.unit) { extra.unit = d.unit; detail += ` ${d.unit}`; } }
      delete d.amount; delete d.unit;
      // a top off's gallons (optional: "Top Off" alone is fine; never a percent, test1400)
      const inU = ev === "topoff" && v("f_topu") === "in" && !!topArea(t), inMsg = { in: null, gal: null };
      let oorMsg = "";
      if (d.gal != null) {
        if (!(d.gal > 0)) { this._refuse(`${inU ? "Inches" : "Gallons"} Added Must Be Above 0`); return; }
        if (!inU && d.gal > 100000) { this._refuse("Gallons Added Must Be 100,000 Or Less"); return; }
        // never more than the tank is tall or holds (test3162)
        const cap = topCap(t);
        if (inU && cap.h != null && d.gal > cap.h) { this._refuse(`Inches Added Can't Be More Than The Tank Is Tall (${fmtNum(cap.h)} In)`); return; }
        if (!inU && cap.gal != null && d.gal > cap.gal) { this._refuse(`Gallons Added Can't Be More Than The Tank Holds (${fmtNum(cap.gal)} Gal)`); return; }
        if (inU) { if (d.gal > 100) { this._refuse("Inches Added Must Be 100 Or Less"); return; } const g = inGal(t, d.gal); Object.assign(extra, topExtra(t, d.gal)); detail += topDetail(d.gal, g); Object.assign(inMsg, { in: d.gal, gal: g }); }
        else { extra.gal = d.gal; detail += ` · ${fmtNum(d.gal)} gal`; }
      }
      delete d.gal;
      if (ev === "test") {
        for (const p of t.wp) {
          const val = v(`f_p_${p.k}`);
          if (!val) continue;
          const x = readWp(val, p.k, wpName(p)); if (x.err) { this._toast(x.err); return; }
          extra[`p_${p.k}`] = x.v; detail += ` · ${wpName(p)} ${fmtVal(p, x.v)}`;
        }
        if (!Object.keys(extra).length) { this._refuse("Enter At Least One Test Result"); return; }
        // a value outside the tank's targets (or its livestock's guide range) is said as it's logged, not only on Overview (test5931)
        const tv = {}; t.wp.forEach((p) => { if (extra[`p_${p.k}`] != null) tv[p.k] = extra[`p_${p.k}`]; });
        const oo = this._testOut(t, tv);
        if (oo.length) oorMsg = `⚠️ Logged, Out Of Range: ${oo.map((x) => `${wpName(x.p)} ${fmtVal(x.p, x.v)} (${x.p.guide ? "Guide Range" : "Target"} ${rangeU(x.p)})`).join(", ")} · ${t.name}`;
        // the time it was taken (a cleared box: no time, as older entries)
        const tm = v("ftime"); if (tm && !okTime(tm)) { this._refuse("Pick A Time Like 7:30 AM"); return; }
        if (tm) extra.time = tm; // (not in the summary: the lists show it from the entry)
      }
      if (ev === "trim") {
        // the plants picked, plus any typed name that is one of the tank's plants: linked by id (their history shows the trim)
        const act = Array.isArray(t.plants2) ? t.plants2.filter((p) => !p.gone) : [];
        const picked = (s.trimSel || []).map((id) => act.find((p) => p.id === id)).filter(Boolean);
        const typed = plPick(d.what, act);
        for (const p of typed.picked) if (!picked.includes(p)) picked.push(p);
        const names = [...picked.map((p) => p.name), ...typed.rest];
        if (!names.length && act.length) { this._refuse("Pick A Plant Or Type What You Trimmed"); return; }
        if (names.length) d.what = names.join(", "); else delete d.what;
        if (picked.length) extra.plantIds = picked.map((p) => p.id);
      }
      const note = v("fnote"); if (note) d.note = note;
      const hl = this._hlSubmit(t, ev, extra, note); if (hl.err) { this._refuse(hl.err); return; } detail += hl.detail;
      if (Object.keys(extra).length) { d.extra = extra; d.detail = detail; }
      if (ev === "note" && !note) { this._refuse("Type The Note First"); return; }
      if (ev === "wc" && d.pct == null) { this._refuse("Enter The Percent Changed"); return; }
      if ((ev === "sale" || ev === "expense") && d.price == null) { this._refuse("Enter The Price"); return; }
      if (ev === "expense" && !d.what) { this._refuse("Say What You Bought"); return; }
      if (ev === "count" && d.count == null) { this._refuse("Enter The Count"); return; }
      if (ev === "loss" && d.count == null) { this._refuse("Enter How Many"); return; }
      if (ev === "molt" && !d.what) { this._refuse("Say Who Molted"); return; }
      if (ev === "sale" && !d.what) { this._refuse("Say What You Sold"); return; }
      if (ev === "added" && !d.what) { this._refuse("Give The New Kind A Name"); return; }
      if (["loss", "sale", "added", "birth"].includes(ev) && d.count === 0) { this._refuse("How Many Must Be At Least 1"); return; }
      const dx = readDate(v("fdate")); if (dx.err) { this._toast(dx.err); return; }
      const dt = dx.v; if (dt && dt !== todayStr()) d.date = dt;
      // a name typed by hand: is it one of this tank's animals written differently?
      const names = t.livestock.map((x) => x.name);
      if (usePick && d.what && !names.includes(d.what)) {
        if (forced) { d.what = forced.name; if (forced.isNew) d.as_new = true; }
        else {
          const m = nameMatch(d.what, names);
          if (m.same != null) d.what = m.same;
          else if (m.near != null) {
            this._askName(r.getElementById("logbtn"), d.what, m.near, (name, isNew) => submitLog({ name, isNew }), F_PICK_NEW.includes(ev) ? `No, "${d.what}" Is A New Kind` : "No, It's Something Else");
            return;
          } else d.as_new = true;
        }
      }
      // no What on a tank with one kind of animal: the script counts it against that one (not on Added)
      const only = usePick && !d.what && ev !== "added" && names.length === 1 && d.count ? names[0] : null;
      const matched = usePick && ((d.what && names.includes(d.what)) || only);
      const over = matched && (ev === "loss" || ev === "sale") && (!d.date || d.date === todayStr()) ? this._overCount(t, d.what || only, d.count) : ""; if (over) { this._toast(over); return; }
      const makesRow = !matched && F_PICK_NEW.includes(ev) && d.what && d.count;
      const suffix = !usePick || ev === "molt" ? "" : matched ? this._countNote(t, ev, d.what || only, d.count) : makesRow ? ` · ${titleName(d.what)} Added To This Tank's Livestock` : " · No Livestock Count Changed";
      this._drawAfterLog = true; // (drawn once, below)
      // Undo of a Loss that closed a case as Lost opens the case again (if it is still Lost), in the same Undo
      const hlId = hl.close, reopen = hlId ? async () => {
        const it = this._items(F_LOG).find((x) => String((parse(x.description) || {}).id) === String(hlId));
        if (!it) return "";
        // (the Undo's delete of the Loss opened it already: _removeItem)
        if ((parse(it.description) || {}).outcome !== "lost") { const was = this._hlJustOpened === String(hlId); this._hlJustOpened = null; return was ? " · Health Case Open Again" : ""; }
        return (await this._hlClose(hlId, null, null, true)) ? " · Health Case Open Again" : "";
      } : undefined;
      const topMsg = inMsg.in ? `✅ Top Off: ${topAmt(inMsg)}${d.what ? ` · ${d.what}` : ""}${d.note ? ` · ${noteTxt(d.note)}` : ""}` : ""; // (by the inch, test3111)
      const topU1 = ev === "topoff" && topArea(t) && r.getElementById("f_topu") ? (inU ? "in" : "gal") : null;
      if (await this._logVia("fish_log", d, key, F_LOG, suffix + (hl.close ? " · Health Case Closed: Lost" : ""), topMsg || oorMsg, reopen)) {
        if (topU1) this._topUnitSave(t, topU1);
        if (ev === "test") this._testDraftDrop = t.uid;
        // clear the log form only (an entry being edited below, or the Ask box, keeps what was typed) and put its date back on today
        this._skipIds = /^(f_|fnote$|fdate$|ftime$)/; s.whatSel = null; s.fcatSet = false; s.catOpen = false; s.trimSel = []; s.tDosed = null; s.lossCause = null; s.hlSym = [];
        if (hl.close) await this._hlClose(hl.close, "lost", d.date || todayStr(), true); else s.hlCase = null;
        this._render();
        return true;
      }
      return false;
    };
    const logSig = () => JSON.stringify([...this.shadowRoot.querySelectorAll("#ev, [id^=f_], #fnote, #fdate, #ftime")].map((el) => [el.id, el.value]).concat([["trim", s.trimSel || []]]));
    r.getElementById("logbtn")?.addEventListener("click", this._once(`${key}|log`, () => submitLog(), logSig));
    r.getElementById("ttimer")?.addEventListener("click", (e) => { const b = e.target.closest("[data-ttmin], #ttstop"); if (b) this._testTimer(b.id === "ttstop" ? 0 : +b.dataset.ttmin); });
    // a Treatment back-dated: its tick box says "Dosed That Day" (the dose counts on the course's first day, not today)
    const tdLbl = () => { const l = r.getElementById("f_tdosedl"), dv = r.getElementById("fdate"); if (l && dv) l.textContent = !dv.value || dv.value === todayStr() ? "✅ Dosed Today" : "✅ Dosed That Day"; };
    ["change", "input"].forEach((evn) => r.getElementById("fdate")?.addEventListener(evn, tdLbl)); tdLbl();
  }
  // ---------- Cause Of Loss and the Health Log (tests 2020-2025; see HL_CAUSES) ----------
  // a tank's health cases, newest first; open ones have no outcome (shown as Ongoing)
  _hlCases(t) { return (t && t.logs ? t.logs : []).filter((l) => l._d && l._d.type === "health" && l._d.id != null).slice().reverse(); }
  _hlOpen(t) { return this._hlCases(t).filter((l) => !l._d.outcome); }
  _hlTitle(d) { const sy = hlSyms(d); return `${sy.length ? sy.join(", ") : "Health Case"}${d.what ? ` · ${titleName(d.what)}` : ""}`; }
  _hlKey(id) { return `entry:${String(id).replace(/:/g, "_")}`; }
  // Today: every open case in the tanks being kept [{uid, tank, title, day}]
  hlOpenAll() {
    const today = todayStr(), out = [];
    for (const t of this._model().tanks) {
      if (t.archived || t.broken || t.planned || isKitT(t) || this._isPaused(t)) continue;
      for (const l of this._hlOpen(t)) out.push({ uid: t.uid, tank: t.name, title: this._hlTitle(l._d), day: l._d.date ? Math.max(1, daysBetween(l._d.date, today) + 1) : 0 });
    }
    return out;
  }
  // Log Something: the Cause chips on a Loss, the Symptom chips on Health, and the case a Treatment or Loss is for
  _hlFormHtml(t, ev) {
    const s = this._state;
    const chips = (id, label, items, on, attr) => `<div class="lf hlchips"><span id="${id}">${label}</span><div class="seg wrap" role="group" aria-labelledby="${id}">${items.map(([k, n]) => `<button type="button" class="segb${on(k) ? " on" : ""}" ${attr}="${esc(k)}" aria-pressed="${on(k)}">${esc(n)}</button>`).join("")}</div></div>`;
    let h = "";
    if (ev === "loss") h = chips("lcausel", "Cause (Optional)", HL_CAUSES, (k) => s.lossCause === k, "data-lcause");
    if (ev === "health") h = chips("hlsyml", "Symptoms", HL_SYMPTOMS.map((x) => [x, x]), (k) => (s.hlSym || []).includes(k), "data-hlsym") + `<div class="muted small hlhelp">A health case stays on Today and on the tank's Overview until you mark it Recovered or Lost. Start a treatment and add a photo from there.</div>`;
    const c = (ev === "treat" || ev === "loss") && s.hlCase ? this._hlOpen(t).find((l) => l._d.id === s.hlCase) : null;
    if (c) h += `<div class="muted small hlfor">🩺 For Health Case: ${esc(this._hlTitle(c._d))} <button type="button" class="link small" id="hlforx" aria-label="Not For This Health Case">✕</button></div>`;
    return h;
  }
  // what the Log button adds: {detail, err, close}
  _hlSubmit(t, ev, extra, note) {
    const s = this._state, out = { detail: "", err: "", close: null };
    if (ev === "loss" && hlCause(s.lossCause)) { extra.cause = s.lossCause; out.detail = ` · ${hlCause(s.lossCause)}`; }
    if (ev === "health") {
      const sy = HL_SYMPTOMS.filter((x) => (s.hlSym || []).includes(x));
      if (!sy.length && !note) { out.err = "Pick A Symptom Or Say What You See"; return out; }
      if (sy.length) { extra.symptoms = sy; out.detail = ` · ${sy.join(", ")}`; }
    }
    const c = (ev === "treat" || ev === "loss") && s.hlCase ? this._hlOpen(t).find((l) => l._d.id === s.hlCase) : null;
    if (c) { extra.health = c._d.id; if (ev === "loss") out.close = c._d.id; }
    return out;
  }
  // closes a case (Recovered, Lost) or opens it again (outcome null); quiet: the caller's toast says it
  async _hlClose(id, outcome, date, quiet) {
    this._state.hlCase = null;
    const it = this._items(F_LOG).find((x) => String((parse(x.description) || {}).id) === String(id));
    if (!it) { this._toast("⚠️ That Health Case Is Gone"); return false; }
    const old = parse(it.description), d = { ...old };
    if (outcome) { d.outcome = outcome; d.closed = date || todayStr(); } else { delete d.outcome; delete d.closed; }
    const summary = this._summaryFor(d, it.summary);
    try { const r = await this._commitEdit(F_LOG, it, old, d, summary); if (r && r.error) { this._toast(r.error); return false; } }
    catch (e) { this._toast(`⚠️ Not Saved: ${e.message || e}`); return false; }
    if (!quiet) {
      const msg = outcome ? `✅ Health Case Closed: ${hlOutcome(d)} · ${this._hlTitle(d)}` : `↩️ Health Case Open Again: ${this._hlTitle(d)}`;
      if (outcome) this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: msg, duration: 20000, action: { text: "Undo", action: () => this._hlClose(id, null) } }, bubbles: true, composed: true }));
      else this._toast(msg);
    }
    this._render();
    return true;
  }
  // the tank page's Health section: open cases (photo, linked courses, Start Treatment, Recovered, Lost) and ones closed this week
  _hlBlockHtml(t, busy) {
    if (!t || t.planned || t.broken) return "";
    const today = todayStr(), all = this._hlCases(t);
    const open = all.filter((l) => !l._d.outcome), shut = all.filter((l) => l._d.outcome && l._d.closed && daysBetween(l._d.closed, today) < 7);
    if (!open.length && !shut.length) return "";
    const act = !t.archived && !this._isPaused(t), P = this._P(), ph = P && P.available();
    const row = (l) => {
      const d = l._d, title = this._hlTitle(d), key = this._hlKey(d.id), day = d.date ? Math.max(1, daysBetween(d.date, today) + 1) : 0;
      const courses = (t.treats || []).filter((x) => x.health != null && String(x.health) === String(d.id));
      const run = courses.filter((x) => !x.ended && x.start <= today && x.end > today);
      const cl = courses.map((x) => { const r = run.includes(x); return `💊 ${esc(titleName(x.what))}${r ? ` · Day ${daysBetween(x.start, today) + 1} Of ${x.days}` : x.ended ? " · Ended" : " · Finished"}`; }).join("<br>");
      if (d.outcome) return `<div class="kv hlcase muted"><span>🩺 ${esc(title)}</span><span>${esc(hlOutcome(d))} ${esc(pretty(d.closed))}</span></div>`;
      return `<div class="hlcase"><div class="kv"><span class="lsname">${ph ? this._phThumb(key, "", title) : ""}<span class="lsn">🩺 ${esc(title)}${d.note ? `<br><span class="muted small">${esc(this._noteShown ? this._noteShown(d.note) : d.note)}</span>` : ""}</span></span><span>Ongoing${day ? ` · Day ${day}` : ""}<br><span class="muted small">Since ${esc(pretty(d.date))}</span></span></div>${cl ? `<div class="small hlcourse">${cl}</div>` : ""}
        ${act ? `<div class="gbtns hlbtns">${run.length ? "" : `<button class="primary alt small" data-hltreat="${esc(d.id)}" ${busy ? "disabled" : ""}>💊 Start Treatment</button>`}<button class="primary small" data-hlrec="${esc(d.id)}" aria-label="Recovered: ${esc(title)}" ${busy ? "disabled" : ""}>✅ Recovered</button><button class="primary alt small" data-hllost="${esc(d.id)}" aria-label="Lost: ${esc(title)}" ${busy ? "disabled" : ""}>Lost</button>${ph ? this._phBtn(key, title, "📷 Photo") : ""}</div>` : ""}</div>`;
    };
    return `<div class="hlblock">${this._sect("Health")}${open.map(row).join("")}${shut.map(row).join("")}</div>`;
  }
  // losses in the last 12 months (this month and the 11 before): how many, by cause and by month; the loss rate is the
  // animals lost against those lost plus those living now. A Move Out is not a loss.
  _hlLossStats(tanks) {
    const today = todayStr(), months = [];
    for (let i = 11; i >= 0; i--) { const x = new Date(`${today.slice(0, 7)}-15T12:00:00`); x.setMonth(x.getMonth() - i); months.push({ k: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`, label: x.toLocaleDateString("en-US", { month: "short" }), n: 0 }); }
    const from = `${months[0].k}-01`, by = new Map(); let total = 0, alive = 0;
    for (const t of tanks) {
      for (const l of t.logs || []) {
        const d = l._d; if (!d || d.type !== "loss" || d.move === "out" || !d.date || d.date < from || d.date > today) continue;
        const n = Math.max(1, Math.round(+d.count) || 1), c = hlCause(d.cause) ? d.cause : "";
        total += n; by.set(c, (by.get(c) || 0) + n);
        const m = months.find((x) => x.k === d.date.slice(0, 7)); if (m) m.n += n;
      }
      for (const x of t.livestock || []) if (typeof x.count === "number" && x.count > 0) alive += x.count;
    }
    return { total, alive, rate: total ? Math.round((100 * total) / (total + alive)) : 0, months, causes: [...by].sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k, label: hlCause(k) || "Not Set", n })) };
  }
  _hlChart(st) {
    const max = Math.max(1, ...st.months.map((m) => m.n)), W = 300, H = 96, bw = W / 12;
    const bars = st.months.map((m, i) => { const h = Math.round(((H - 24) * m.n) / max); return `<rect x="${(i * bw + 3).toFixed(1)}" y="${H - 16 - h}" width="${(bw - 6).toFixed(1)}" height="${h}" rx="2" fill="var(--t-accent, #4fd1c5)"></rect>${m.n ? `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 19 - h}" text-anchor="middle" font-size="9" fill="currentColor">${m.n}</text>` : ""}<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9" fill="currentColor" opacity=".7">${esc(m.label.slice(0, 1))}</text>`; }).join("");
    return `<svg class="hlchart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Losses By Month: ${esc(st.months.map((m) => `${m.label} ${m.n}`).join(", "))}">${bars}</svg>`;
  }
  // the Livestock section's Losses: this tank or all tanks; the counts by cause are free, the rate and chart Siphon Pro
  _hlLossHtml(t) {
    if (!t || t.planned || t.broken) return "";
    const s = this._state, live = this._model().tanks.filter((x) => !x.archived && !x.broken && !x.planned && !isKitT(x));
    const room = this._hlLossStats(live.length ? live : [t]), many = live.length > 1, all = many && s.hlScope === "all";
    const st = all ? room : this._hlLossStats([t]);
    if (!room.total && !st.total) return "";
    const seg = many ? `<div class="seg" role="group" aria-label="Losses For">${[["tank", "This Tank"], ["all", "All Tanks"]].map(([k, n]) => `<button type="button" class="segb${(all ? "all" : "tank") === k ? " on" : ""}" data-hlscope="${k}" aria-pressed="${(all ? "all" : "tank") === k}">${n}</button>`).join("")}</div>` : "";
    const body = !st.total ? `<div class="muted small">No Losses In The Last 12 Months</div>`
      : `<div class="kv"><span>Lost In The Last 12 Months</span><span>${esc(fmtCount(st.total))}</span></div>${st.causes.map((c) => `<div class="kv hlcause"><span>${esc(c.label)}</span><span>${esc(fmtCount(c.n))}</span></div>`).join("")}`
        + (this._pro() ? `<div class="kv"><span>Loss Rate</span><span>${st.rate}%<br><span class="muted small">Of Those Lost Plus Those Living Now</span></span></div>${this._hlChart(st)}`
          : `<button class="link small hlpro" id="hlpro">⭐ Loss Rate And Chart With Siphon Pro</button>`);
    return `<div class="hlloss">${this._sect("Losses")}${seg}${body}</div>`;
  }
  _hlWire(t) {
    const r = this.shadowRoot, s = this._state;
    // the chips toggle in place (the form isn't redrawn, so what's typed stays): one cause, any symptoms
    r.querySelectorAll("[data-lcause]").forEach((el) => el.addEventListener("click", () => {
      s.lossCause = s.lossCause === el.dataset.lcause ? null : el.dataset.lcause;
      r.querySelectorAll("[data-lcause]").forEach((b) => { const on = b.dataset.lcause === s.lossCause; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    }));
    r.querySelectorAll("[data-hlsym]").forEach((el) => el.addEventListener("click", () => {
      const k = el.dataset.hlsym, cur = s.hlSym || [];
      s.hlSym = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
      const on = s.hlSym.includes(k); el.classList.toggle("on", on); el.setAttribute("aria-pressed", String(on));
    }));
    r.getElementById("hlforx")?.addEventListener("click", () => { s.hlCase = null; this._render(); });
    r.querySelectorAll("[data-hlscope]").forEach((el) => el.addEventListener("click", () => { s.hlScope = el.dataset.hlscope; this._render(); }));
    r.getElementById("hlpro")?.addEventListener("click", () => this._getPro("losses"));
    r.querySelectorAll("[data-hlrec]").forEach((el) => el.addEventListener("click", this._once(`hlrec|${el.dataset.hlrec}`, () => this._hlClose(el.dataset.hlrec, "recovered"))));
    // Start Treatment / Lost: Log Something on that kind, tied to the case (a Loss starts on Disease and closes the case)
    const form = (k, id) => {
      const c = this._hlOpen(t).find((l) => String(l._d.id) === String(id)); if (!c) return;
      const what = c._d.what && t.livestock.find((x) => nameKey(x.name) === nameKey(c._d.what));
      Object.assign(s, { hlCase: c._d.id, lossCause: k === "loss" ? "disease" : null, hlSym: [], tDosed: null });
      if (this._app()) { this._appLogFor(k, what ? what.name : null); return; }
      Object.assign(s, { ev: k, whatSel: what ? what.name : null, trimSel: [] }); this._skipIds = F_NEW_EV; this._render();
      this.shadowRoot.getElementById("ev")?.scrollIntoView({ block: "center" });
    };
    r.querySelectorAll("[data-hltreat]").forEach((el) => el.addEventListener("click", () => form("treat", el.dataset.hltreat)));
    r.querySelectorAll("[data-hllost]").forEach((el) => el.addEventListener("click", () => form("loss", el.dataset.hllost)));
  }
  // ---------- Plant guide (app/www/plants.js + app/www/plant-data.js; tests 450-456) ----------
  // A plant row (plants2) can carry `plant` (an id from the guide), set only when the user accepts a match or picks one;
  // its name is never changed. Linking stamps the row's `upd`, so a sync keeps the newer version of each plant.
  // Plant Tips, hidden tips and "Not This" answers are kept on this device only, like Species Tips.
  _pg() { const P = typeof window !== "undefined" && window.PlantData; return P && typeof P.search === "function" && P.list.length ? P : (this._lazyGuide(), null); }
  // for onboarding and others: [{id, n, sci, type, score, via}] best first
  plantSearch(q, limit = 20) { const P = this._pg(); return P ? P.search(q, limit) : []; }
  plantInfo(id) { const P = this._pg(); return P ? P.byId(id) : null; }
  _pgTipsOn() { return this._spPrefGet("fishroom/pref.plantTips", true) !== false; }
  _pgSet(key) { const a = this._spPrefGet(key, []); return new Set(Array.isArray(a) ? a.map(String) : []); }
  // the tank's light for plants as set in Edit Tank ("" not set)
  _pgLight(t) { const v = t && t.plantLight; return ["low", "medium", "high"].includes(v) ? v : ""; }
  // CO2 on this tank: true when a piece of equipment is CO2 (or the old Equipment note says so), false when equipment
  // is listed and none is, null when nothing is listed (then no CO2 tip: we can't tell)
  _pgCo2(t) {
    const gear = (Array.isArray(t.equipmentList) ? t.equipmentList : []).filter((g) => g && typeof g === "object");
    const co2 = (s) => /\bco2\b|co₂|carbon dioxide/i.test(String(s || ""));
    if (gear.some((g) => g.kind === "co2" || co2(g.name)) || co2(t.equipment)) return true;
    return gear.length ? false : null;
  }
  _pgRows(t) { return Array.isArray(t.plants2) ? t.plants2.filter((p) => p && !p.gone && p.name) : []; }
  // plant rows the guide may know, not linked yet, not answered "Not This": [{x, m}]
  _pgSuggest(t) {
    const P = this._pg(); if (!P) return [];
    const no = this._pgSet("fishroom/plants.no");
    return this._pgRows(t).filter((x) => !x.plant).map((x) => ({ x, m: P.match(x.name) })).filter((o) => o.m && !no.has(`${t.id}|${o.x.id}|${o.m.id}`));
  }
  _pgN(v) { return String(v == null ? "" : v).toLowerCase().replace(/[^a-z0-9]+/g, ""); }
  _pgL(k) { return { low: "Low", medium: "Medium", high: "High" }[k] || ""; }
  // "A", "A And B", "A, B And 2 More"
  _pgNames(xs) { const n = [...new Set(xs.map((x) => String(x)))]; if (n.length <= 1) return n.join(""); if (n.length <= 3) return `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`; return `${n.slice(0, 2).join(", ")} and ${n.length - 2} more`; }
  _pgTipTxt(w) {
    const nm = this._pgNames(w.rows.map((r) => r.name)), many = new Set(w.rows.map((r) => r.name)).size > 1;
    switch (w.kind) {
      // (tip lines are sentences: sentence case, plant names as typed; AGENTS.md rule 4)
      case "co2": return `${nm} usually ${many ? "need" : "needs"} CO2 to grow well; none is listed in this tank's equipment.`;
      case "carpet": {
        const lc = (k) => this._pgL(k).toLowerCase();
        const want = [w.needLight ? `${lc(w.needLight)} light` : "", w.needCo2 ? "CO2" : ""].filter(Boolean).join(" and ");
        const have = [w.needLight ? `${lc(w.light)} light` : "", w.needCo2 ? "no CO2 listed" : ""].filter(Boolean).join(" and ");
        return `${nm} ${many ? "carpet" : "carpets"} best with ${want}; this tank has ${have}.`;
      }
      case "light": { const lv = [...new Set(w.plants.map((p) => p.light))]; return `${nm} ${many ? "do" : "does"} best with ${lv.length === 1 ? `${this._pgL(lv[0]).toLowerCase()} light` : "more light"}; this tank's Light For Plants is set to ${this._pgL(w.light).toLowerCase()}.`; }
      case "range": return `Temp target ${this._spRange("t", w.target)} is ${w.warm ? "warmer" : "cooler"} than ${nm} ${many ? "like" : "likes"} (${this._spRange("t", w.want)}).`;
      case "melt": return `${nm} ${many ? "were" : "was"} planted recently: leaves often melt at first, then new ones grow.`;
      case "rhiz": return `${nm} ${many ? "grow" : "grows"} best tied to wood or rock, with the rhizome above the substrate.`;
      default: return "";
    }
  }
  _pgTank(t) { return { co2: this._pgCo2(t), light: this._pgLight(t), targets: this._spTargets(t), today: todayStr() }; }
  // the care card (in the plant's panel on the Tank Map)
  _pgCardHtml(p, opts) {
    const gd = !!(opts && opts.guide), u = new Set(Array.isArray(p.unc) ? p.unc : []), ab = (k) => (u.has(k) ? "≈ " : "");
    const TYPE = { stem: "Stem Plant", rosette: "Rosette", crypt: "Crypt", sword: "Sword", epiphyte: "Epiphyte", carpet: "Carpet", moss: "Moss", floater: "Floating Plant", bulb: "Bulb", grass: "Grass-Like" };
    const PLACE = { foreground: "Foreground", midground: "Midground", background: "Background", epiphyte: "On Wood Or Rock", floating: "Floating" };
    const CO2 = { no: "Not Needed", helps: "Helps", needed: "Needed" }, LV = { slow: "Slow", medium: "Medium", fast: "Fast", easy: "Easy", hard: "Hard" };
    const h = Array.isArray(p.height) ? p.height : null, hTxt = h ? `${ab("height")}${fmtNum(h[0]) === fmtNum(h[1]) ? fmtNum(h[0]) : `${fmtNum(h[0])}–${fmtNum(h[1])}`} In` : "";
    const chips = [p.light ? `☀️ ${ab("light")}${this._pgL(p.light)} Light` : "", p.co2 ? `🫧 CO2 ${ab("co2")}${CO2[p.co2] || ""}` : "", p.growth ? `🌿 ${ab("growth")}${LV[p.growth] || ""} Growth` : "", p.difficulty ? `${ab("difficulty")}${LV[p.difficulty] || ""}` : ""].filter(Boolean);
    const rows = [["Type", TYPE[p.type] || ""], ["Where", (Array.isArray(p.placement) ? p.placement : []).map((x) => PLACE[x]).filter(Boolean).join(", ")], ["Temp", Array.isArray(p.t) ? `${ab("t")}${this._spRange("t", p.t)}` : ""], ["pH", Array.isArray(p.ph) ? `${ab("ph")}${this._spRange("ph", p.ph)}` : ""], ["Height", hTxt], ["Propagation", p.propagation || ""], ["Care", p.care || ""], ["Goldfish, Cichlids", p.tough === true ? "Usually Left Alone" : p.tough === false ? "Often Eaten Or Uprooted" : ""], ["Rules", p.legal || ""]];
    return `<div class="spcard pgcard" role="region" aria-label="Care Card: ${esc(p.n)}"><div class="plhh"><span><b>🌱 ${esc(p.n)}</b><br><i class="muted small">${esc(p.sci || "")}</i></span></div>
      ${chips.length ? `<div class="pgchips">${chips.map((c) => `<span class="pgc">${esc(c)}</span>`).join("")}</div>` : ""}
      ${p.note ? `<div class="spnote">${esc(p.note)}</div>` : ""}
      <div class="spgrid">${rows.filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("")}</div>
      <div class="muted small">${esc(this._pgSrcLine(p))}${u.size || p.approx ? `. ${p.approx ? "Approximate: few sources agree" : "≈ marks values the guides agree on less"}` : ""}.${gd ? "" : " Not the right plant? Change it in ✏️ Edit."}</div>${gd ? "" : this._sgdBtn(`pl:${p.id}`, p.n)}</div>`;
  }
  // "Sources: Tropica, Flowgrow · Checked Dec 2026" (PlantData.sources reads the one source table in plant-data.js)
  _pgSrcLine(p) {
    const P = this._pg(), src = P && typeof P.sources === "function" ? P.sources(p) : [], ck = P && typeof P.checkedLabel === "function" ? P.checkedLabel(p) : "";
    if (src.length) return `Sources: ${src.map((x) => x.n).join(", ")}${ck ? ` · Checked ${ck}` : ""}`;
    return ck ? `No care page found for this plant · Checked ${ck}` : "Typical care from several plant guides";
  }
  // in a plant's panel on the Tank Map: its care card, or the guide's match to accept
  _pgHistHtml(t, row) {
    const P = this._pg(); if (!P || !row) return "";
    const p = row.plant ? P.byId(row.plant) : null;
    if (p) return this._pgCardHtml(p);
    return "";
  }
  // under the Tank Map: matches to accept, then the tips
  _pgTipsHtml(t) {
    const P = this._pg(), s = this._state; if (!P || t.broken || t.archived || !Array.isArray(t.plants2) || !this._pgTipsOn()) return "";
    let html = "";
    const sug = this._pgSuggest(t);
    if (sug.length) {
      const open = s.pgReview === t.uid || sug.length === 1, same = (o) => this._pgN(o.x.name) === this._pgN(o.m.n);
      const via = (o) => (same(o) ? "" : ` <span class="muted">· From ${esc(o.m.n)}</span>`);
      html += `<div class="spbox spsugbox pgsugbox"><button type="button" class="link spbtn" id="pgreview" aria-expanded="${open}">🌱 ${sug.length === 1 ? `Add Care Info For ${esc(sug[0].x.name)}?` : `Care Info Found For ${sug.length} Plants`}</button>
        ${open ? `<div class="muted small pgkeep">From the Plant Guide. Your plant names stay as they are.</div><div class="sprows">${sug.slice(0, 20).map((o) => `<div class="sprow"><span><b>${esc(o.x.name)}</b>${via(o)}<br><i class="muted small">${esc(P.byId(o.m.id).sci || "")}</i></span><span class="spacts"><button type="button" class="primary small" data-pgyes="${esc(o.x.id)}" data-pgid="${esc(o.m.id)}" ${s.busy ? "disabled" : ""}>✓ Yes</button><button type="button" class="qb small" data-pgno="${esc(o.x.id)}" data-pgid="${esc(o.m.id)}">Not This</button></span></div>`).join("")}${sug.length > 1 ? `<button type="button" class="primary alt small" id="pgyesall" ${s.busy ? "disabled" : ""}>✓ Add Care Info To All ${sug.length}</button>` : ""}</div>` : ""}</div>`;
    }
    const hid = this._pgSet("fishroom/plants.hidden");
    const ws = t.planned ? [] : P.tips(this._pgTank(t), this._pgRows(t)).filter((w) => !hid.has(`${t.id}|${w.key}`));
    if (ws.length) {
      const all = s.pgAll === t.uid, show = all ? ws : ws.slice(0, 3);
      html += `<div class="spbox sptips pgtips" role="group" aria-label="Plant Tips"><div class="sphead">Plant Tips</div>${show.map((w) => `<div class="sptip"><span>${w.kind === "melt" ? "🌱" : "💡"} ${esc(this._pgTipTxt(w))}</span><button type="button" class="rx sphide" data-pghide="${esc(w.key)}" aria-label="Hide This Tip">✕</button></div>`).join("")}${ws.length > show.length ? `<button type="button" class="link small" id="pgmore">+${ws.length - show.length} More</button>` : ""}<button type="button" class="link small spoff" id="pgoff">Turn Off Plant Tips</button></div>`;
    }
    return html;
  }
  // Yes: the plant rows get the guide id (one save; Undo takes it off again). pairs: [[plant row id, guide id]]
  async _pgLink(t, pairs) {
    const s = this._state; if (s.busy) return;
    const raw = this._spRaw(t.uid), arr = Array.isArray(raw.plants2) ? raw.plants2 : [];
    const want = new Map(pairs.map(([id, g]) => [String(id), g])), now = Date.now(), done = [];
    const next = arr.map((x) => { if (!x || typeof x !== "object" || x.gone) return x; const g = want.get(String(x.id)); if (g && x.plant !== g) { done.push([String(x.id), g, txt(x.name)]); return { ...x, plant: g, upd: now }; } return x; });
    if (!done.length) { this._refuse("Those plants changed meanwhile. Nothing was added."); this._render(); return; }
    s.busy = t.uid; this._render();
    const res = await this._script("fish_tank_update", { tank: t.id, changes: { plants2: next } });
    s.busy = null;
    if (!res.ok) { this._toast(`⚠️ Not Saved: ${res.error}`); this._render(); return; }
    const P = this._pg(), g1 = (P && P.byId(done[0][1])) || {};
    const one = done.length === 1 ? (this._pgN(done[0][2]) === this._pgN(g1.n) ? done[0][2] : `${done[0][2]} (From ${g1.n || "The Guide"})`) : `${done.length} Plants`;
    this._spUndoToast(`✅ Care Info Added: ${one} · Names Unchanged`, () => this._pgUnlink(t, done));
    this._render();
  }
  async _pgUnlink(t, done) {
    if (this._state.busy) { this._toast("⚠️ Busy Saving: Try Undo again in a moment."); return; }
    const raw = this._spRaw(t.uid), arr = Array.isArray(raw.plants2) ? raw.plants2 : [];
    const want = new Map(done.map(([id, g]) => [String(id), g])), now = Date.now();
    let n = 0;
    const next = arr.map((x) => { if (!x || typeof x !== "object") return x; const g = want.get(String(x.id)); if (g && x.plant === g) { n++; return { ...x, plant: null, upd: now }; } return x; });
    if (!n) { this._toast("⚠️ Couldn't Undo: Those plants changed since."); return; }
    const res = await this._script("fish_tank_update", { tank: t.id, changes: { plants2: next } });
    this._toast(res.ok ? "↩️ Undone: Care Info Taken Off" : `⚠️ Couldn't Undo: ${res.error}`);
    this._render();
  }
  // ---- Edit Tank: the tank's light for plants, and a Plant Guide line in the open plant's editor ----
  _pgLightEdHtml(raw) {
    if (!this._pg()) return "";
    const v = this._pgLight(raw);
    return `<div class="pglight" id="pg_lightrow"><input type="hidden" id="ed_plantLight" value="${esc(v)}"><span class="pgll" id="pg_lightl">Light For Plants</span><div class="seg" role="group" aria-labelledby="pg_lightl">${["low", "medium", "high"].map((k) => `<button type="button" class="segb${v === k ? " on" : ""}" data-pglight="${k}" aria-pressed="${v === k}">${this._pgL(k)}</button>`).join("")}</div></div>
      ${this._pgTipsOn() ? "" : `<div class="muted small" id="pg_offline">Plant Tips Are Off <button type="button" class="link small" id="pgon">Turn On</button></div>`}`;
  }
  // the open plant's line: linked (✓ name, tap to change), a match to accept, or Find; with the picker when open
  _pgEdLineHtml(p) {
    const P = this._pg(); if (!P || !p) return "";
    const s = this._state, g = p.plant ? P.byId(p.plant) : null, nm = String(p.name || "").trim();
    const m = !g && nm ? P.match(nm) : null, open = s.pgPick === p.id;
    const head = g ? `<button type="button" class="spchip" data-pgpick="1" aria-expanded="${open}" aria-label="Care Info: ${esc(g.n)}. Change"><span>✓ Care Info: ${esc(g.n)}</span></button>`
      : m ? `<button type="button" class="spchip spsug" data-pgset="${esc(m.id)}" aria-label="Add Care Info For ${esc(nm)} From ${esc(m.n)}"><span>Add Care Info${this._pgN(m.n) === this._pgN(nm) ? "" : ` From ${esc(m.n)}`}?</span></button><button type="button" class="link small" data-pgpick="1" aria-expanded="${open}">Other</button>`
      : nm ? `<button type="button" class="link small" data-pgpick="1" aria-expanded="${open}">🔎 Find In The Plant Guide</button>` : "";
    return head + (open ? this._pgPickHtml(p) : "");
  }
  _pgPickHtml(p) {
    const q = this._state.pgQ != null ? this._state.pgQ : p.name || "";
    return `<div class="sppick pgpick" role="group" aria-label="Pick From The Plant Guide"><input class="pgq" maxlength="80" placeholder="Search The Plant Guide" value="${esc(q)}" aria-label="Search The Plant Guide"><div class="spres">${this._pgResHtml(q, p.plant)}</div>
      <div class="spacts">${p.plant ? `<button type="button" class="qb small" data-pgset="">No Care Info</button>` : ""}<button type="button" class="link small" data-pgclose="1">Close</button></div></div>`;
  }
  _pgResHtml(q, cur) {
    if (!String(q || "").trim()) return `<div class="muted small">Type a name, like Java Fern or Rotala.</div>`;
    const res = this.plantSearch(q, 8);
    if (!res.length) return `<div class="muted small">Not In The Plant Guide</div>`;
    return res.map((x) => `<button type="button" class="spopt${x.id === cur ? " on" : ""}" data-pgset="${esc(x.id)}"><b>${esc(x.n)}</b> <i class="muted small">${esc(x.sci)}</i>${x.via !== x.n && x.via !== x.sci ? `<span class="muted small"> · ${esc(x.via)}</span>` : ""}</button>`).join("");
  }
  _pgEdRefresh() {
    const r = this.shadowRoot, line = r.getElementById("pl_pg"); if (!line) return;
    const st = this._plState(), p = st && st.list ? st.list.find((x) => x.id === st.open) : null;
    const html = this._pgEdLineHtml(p);
    if (line.dataset.v === html) return;
    const typing = r.activeElement && r.activeElement.classList && r.activeElement.classList.contains("pgq");
    if (typing) return; // (the open picker keeps its box and what was typed; only its results change)
    line.dataset.v = html; line.innerHTML = html;
  }
  // put the open plant's guide id in the list being edited (saved with Save)
  _pgEdPut(id) {
    const st = this._plState(); if (!st || !st.list) return null;
    const p = st.list.find((x) => x.id === st.open); if (!p) return null;
    if (id) p.plant = id; else if (p.plant) p.plant = null; // (null, not removed: a sync then knows it was taken off)
    this.shadowRoot.getElementById("ed_plants2").value = JSON.stringify(st.list);
    return p;
  }
  _pgBind() {
    const P = this._pg(), r = this.shadowRoot, s = this._state; if (!P) return;
    const host = r.querySelector(".modal"); if (!host) return;
    const t = s.open && !s.modal && !s.editing ? (this._model().tanks || []).find((x) => x.uid === s.open) : null;
    if (t) {
      r.getElementById("pgreview")?.addEventListener("click", () => { s.pgReview = s.pgReview === t.uid ? null : t.uid; this._render(); });
      host.querySelectorAll("[data-pgyes]").forEach((b) => b.addEventListener("click", this._once(`${t.uid}|pgyes|${b.dataset.pgyes}`, () => this._pgLink(t, [[b.dataset.pgyes, b.dataset.pgid]]))));
      r.getElementById("pgyesall")?.addEventListener("click", this._once(`${t.uid}|pgyesall`, () => this._pgLink(t, this._pgSuggest(t).map((o) => [o.x.id, o.m.id]))));
      host.querySelectorAll("[data-pgno]").forEach((b) => b.addEventListener("click", () => {
        const x = this._pgRows(t).find((y) => y.id === b.dataset.pgno); if (!x) return;
        const key = `${t.id}|${x.id}|${b.dataset.pgid}`, g = P.byId(b.dataset.pgid);
        if (!this._spSetAdd("fishroom/plants.no", key, true)) return;
        this._spUndoToast(`✅ Won't suggest ${g ? g.n : "that"} for ${x.name} again`, () => { this._spSetAdd("fishroom/plants.no", key, false); this._toast("↩️ Undone: Suggestion Back"); this._render(); });
        this._render();
      }));
      host.querySelectorAll("[data-pghide]").forEach((b) => b.addEventListener("click", () => {
        const key = `${t.id}|${b.dataset.pghide}`;
        if (!this._spSetAdd("fishroom/plants.hidden", key, true)) return;
        this._spUndoToast("✅ Tip Hidden On This Device", () => { this._spSetAdd("fishroom/plants.hidden", key, false); this._toast("↩️ Undone: Tip Shown Again"); this._render(); });
        this._render();
      }));
      r.getElementById("pgmore")?.addEventListener("click", () => { s.pgAll = t.uid; this._render(); });
      r.getElementById("pgoff")?.addEventListener("click", () => {
        if (!this._spPrefSet("fishroom/pref.plantTips", false)) return;
        this._spUndoToast("✅ Plant Tips Off: Turn them on again in ✏️ Edit.", () => { this._spPrefSet("fishroom/pref.plantTips", true); this._toast("↩️ Undone: Plant Tips On"); this._render(); });
        this._render();
      });
      return;
    }
    // Add / Edit Tank's Plants section
    if (!r.getElementById("rows_pl")) return;
    const lv = r.getElementById("ed_plantLight"); // (a redraw keeps the hidden value: the buttons follow it)
    if (lv) r.querySelectorAll("[data-pglight]").forEach((x) => { const on = x.dataset.pglight === lv.value; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
    if (host.dataset.pgb) return; // the form's own listeners are added once per modal element
    host.dataset.pgb = "1";
    host.addEventListener("input", (e) => {
      const el = e.target;
      if (el.classList.contains("pgq")) { s.pgQ = el.value; const res = el.closest(".pgpick").querySelector(".spres"), st = this._plState(), p = st && st.list ? st.list.find((x) => x.id === st.open) : null; if (res) res.innerHTML = this._pgResHtml(el.value, p && p.plant); return; }
      if (el.id === "pl_name") setTimeout(() => this._pgEdRefresh(), 0); // (after _plInput has put the name in the list)
    });
    host.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.pglight) {
        const box = r.getElementById("ed_plantLight"); if (!box) return;
        const v = box.value === b.dataset.pglight ? "" : b.dataset.pglight;
        box.value = v;
        r.querySelectorAll("[data-pglight]").forEach((x) => { const on = x.dataset.pglight === v; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
        this._toast(v ? `✅ Light For Plants: ${this._pgL(v)} · Saves With The Tank` : "✅ Light For Plants: Cleared · Saves With The Tank");
        return;
      }
      if (b.id === "pgon") { if (this._spPrefSet("fishroom/pref.plantTips", true)) { this._toast("✅ Plant Tips On"); r.getElementById("pg_offline")?.remove(); } return; }
      // (opening another plant or Done redraws the editor: a picker left open closes with it)
      if (b.dataset.plopen || b.id === "pl_done" || b.id === "pl_add") { s.pgPick = null; s.pgQ = null; setTimeout(() => this._pgEdRefresh(), 0); return; }
      if (!b.closest("#pl_pg")) return;
      const st = this._plState(), p = st && st.list ? st.list.find((x) => x.id === st.open) : null; if (!p) return;
      if ((b.dataset.pgpick || b.dataset.pgclose) && r.activeElement && r.activeElement.blur) r.activeElement.blur(); // (WebKit doesn't focus a tapped button)
      if (b.dataset.pgpick) { s.pgPick = s.pgPick === p.id ? null : p.id; s.pgQ = null; this._pgEdRefresh(); if (s.pgPick) r.querySelector("#pl_pg .pgq")?.focus(); return; }
      if (b.dataset.pgclose) { s.pgPick = null; s.pgQ = null; this._pgEdRefresh(); return; }
      if (b.dataset.pgset != null) {
        const g = b.dataset.pgset ? P.byId(b.dataset.pgset) : null, nm = titleName(p.name) || "This Plant";
        if (!this._pgEdPut(g ? g.id : "")) return;
        s.pgPick = null; s.pgQ = null;
        r.activeElement && r.activeElement.blur && r.activeElement.blur();
        this._pgEdRefresh();
        this._toast(g ? `✅ ${nm}: Care Info From ${g.n} · Name Unchanged · Saves With The Tank` : `✅ ${nm}: No Care Info · Saves With The Tank`);
      }
    });
  }
  // ---------- Species guide (app/www/species.js + app/www/species-data.js; tests 330-349) ----------
  // A livestock row can carry `species` (an id from the guide), set only when the user accepts a match or picks one;
  // its name is never changed. Tips (warnings) and "Not This" answers are kept on this device only.
  _sp() { const S = typeof window !== "undefined" && window.SpeciesData; return S && typeof S.search === "function" && S.list.length ? S : (this._lazyGuide(), null); }
  // for onboarding and others: [{id, n, sci, g, w, score, via}] best first
  speciesSearch(q, limit = 20, opts) { const S = this._sp(); return S ? S.search(q, limit, opts) : []; }
  speciesInfo(id) { const S = this._sp(); return S ? S.byId(id) : null; }
  // the water every one of these species likes: {ranges: {temp, ph, gh, kh, sg} as [lo, hi] (temp in °F), conflicts:
  // ["Discus Want 82-86°F; Neon Tetras Want 72-78°F"], waterParams: [{k, lo, hi}] (ready for a tank), mixed (salt with fresh)}
  suggestTargets(ids) {
    const S = this._sp(); if (!S) return { ranges: {}, conflicts: [], waterParams: [], mixed: false };
    const o = S.overlap(ids), K = { t: "temp", ph: "ph", gh: "gh", kh: "kh", sg: "sg" }, ranges = {};
    Object.entries(o.ranges).forEach(([k, r]) => { ranges[K[k]] = r; });
    const conflicts = o.conflicts.map((c) => this._spConflictTxt(c));
    if (o.mixed) conflicts.unshift(this._spWaterTxt(o.species.map(S.byId)));
    return { ranges, conflicts, waterParams: Object.entries(ranges).map(([k, r]) => ({ k, lo: r[0], hi: r[1] })), mixed: o.mixed };
  }
  _spPl(s) { const S = this._sp(); return S ? S.plural(s) : String((s && s.n) || ""); }
  _spList(xs) { const n = xs.map((s) => this._spPl(s)); return n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`; }
  // a range as the screen shows it: temperature in this card's unit
  _spRange(k, r) {
    if (!Array.isArray(r)) return "";
    const f = (v) => (k === "t" ? fmtNum(dispV("temp", v)) : k === "ph" && isFinite(v) ? (+v).toFixed(1) : fmtNum(v));
    const a = f(r[0]), b = f(r[1]), txt = a === b ? a : `${a}–${b}`;
    return k === "t" ? `${txt}°${TU}` : k === "gh" ? `${txt} dGH` : k === "kh" ? `${txt} dKH` : k === "sg" ? `${txt} SG` : txt;
  }
  _spKName(k) { return { t: "Temp", ph: "pH", gh: "GH", kh: "KH", sg: "Salinity" }[k] || k; }
  _spConflictTxt(c) { return `${this._spPl(c.high)} want ${this._spRange(c.k, c.high.r)}; ${this._spPl(c.low)} want ${this._spRange(c.k, c.low.r)}`; }
  _spWaterTxt(sp) {
    const salt = sp.filter((s) => s && s.w === "salt"), fresh = sp.filter((s) => s && (s.w || "fresh") === "fresh");
    return `${this._spList(salt.slice(0, 2))} ${salt.length === 1 ? "is" : "are"} saltwater; ${this._spList(fresh.slice(0, 2))} ${fresh.length === 1 ? "is" : "are"} freshwater`;
  }
  _spWarnTxt(w) {
    const p = (s) => this._spPl(s);
    switch (w.kind) {
      case "water": return `${p(w.salt)} need saltwater; ${p(w.fresh)} need freshwater`;
      case "size": return `${p(w.s)} need ${fmtNum(w.need)}+ gal (this tank: ${oneDec(w.gal)} gal)`;
      case "school": return `${p(w.s)} do best in a group of ${w.need}+ (you have ${fmtCount(w.have)})`;
      case "aggr": return `${p(w.s)} are aggressive and may bully ${this._spList(w.victims.slice(0, 3))}`;
      case "nip": return `${p(w.s)} nip fins; ${this._spList(w.victims.slice(0, 3))} have long fins`;
      case "pred": return `${p(w.s)} may eat ${this._spList(w.victims.slice(0, 3))}`;
      case "solo": return `${p(w.s)} are best kept with their own kind only, not with ${this._spList(w.victims.slice(0, 3))}`;
      case "clash": return `${p(w.s)} and ${this._spList(w.victims.slice(0, 3))} tend to fight`;
      case "range": return `${this._spKName(w.k)} target ${this._spRange(w.k, w.target)} is outside what ${p(w.s)} want (${this._spRange(w.k, w.want)})`;
      default: return "";
    }
  }
  // device-only settings: tips on/off, tips hidden, "Not This" answers
  _spPrefGet(key, dflt) { try { const v = window.localStorage.getItem(key); return v == null ? dflt : JSON.parse(v); } catch (e) { return dflt; } }
  _spPrefSet(key, v) { try { window.localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { this._toast("⚠️ Couldn't Save That Choice On This Device"); return false; } }
  _spTipsOn() { return this._spPrefGet("fishroom/pref.speciesTips", true) !== false; }
  _spHidden() { const a = this._spPrefGet("fishroom/species.hidden", []); return new Set(Array.isArray(a) ? a.map(String) : []); }
  _spNo() { const a = this._spPrefGet("fishroom/species.no", []); return new Set(Array.isArray(a) ? a.map(String) : []); }
  _spSetAdd(key, item, add) {
    const a = this._spPrefGet(key, []), arr = (Array.isArray(a) ? a.map(String) : []).filter((x) => x !== item);
    if (add) arr.push(item);
    return this._spPrefSet(key, arr.slice(-400)); // (the oldest answers go first once there are very many)
  }
  // a toast with Undo that runs fn (not a log entry: the base Undo removes entries); out of date once the data is replaced
  _spUndoToast(message, fn) {
    const gen = this._undoGen || 0;
    const act = () => (gen === (this._undoGen || 0) ? fn() : this._toast("⚠️ That Undo Is Out Of Date: The data was replaced. Nothing changed."));
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 20000, action: { text: "Undo", action: act } }, bubbles: true, composed: true }));
  }
  // (app: equipment saved before names were Title Cased is renamed once per start: applayout.js gearTitleOnce)
  _gearName(x) { return gearName(x); }
  _spRaw(uid) { return parse((this._items(F_TANKS).find((x) => x.uid === uid) || {}).description); }
  // Top Off by the inch (app/applayout.js's Log For Several Tanks): a tank's gallons for these inches (null: no length and width)
  _topGal(t, inch) { return inGal(t, inch); }
  _topExtra(t, inch) { return topExtra(t, inch); }
  _topCap(t) { return topCap(t); }
  _topAmt(d) { return topAmt(d); }
  _topDetail(inch, gal) { return topDetail(inch, gal); }
  // a tank's volume in US gallons (typed, or from its dimensions), or null
  _spGal(t) { return tankGal(t); }
  // the species guide's water ranges every linked kind in the tank shares ({temp, ph, gh, kh, sg}: [lo, hi], temp in °F), used
  // for a value the tank has no target for; none while the guide isn't loaded (never loaded for this) or the kinds don't agree
  _guideRanges(t) {
    const S = typeof window !== "undefined" && window.SpeciesData;
    if (!S || !Array.isArray(S.list) || !S.list.length || typeof S.overlap !== "function") return {};
    const ids = [...new Set((t.livestock || []).filter((x) => x && x.species && !zeroRow(x)).map((x) => x.species))];
    if (!ids.length) return {};
    let o; try { o = this.suggestTargets(ids); } catch (e) { return {}; }
    const out = {};
    if (!o || o.mixed || (o.conflicts || []).length) return out;
    Object.entries(o.ranges || {}).forEach(([k, r]) => { if (Array.isArray(r) && isFinite(r[0]) && isFinite(r[1]) && +r[0] <= +r[1]) out[k] = [+r[0], +r[1]]; });
    return out;
  }
  // a water test's values outside the tank's targets (or the guide's range for its livestock): [{p, v}] (test5931)
  _testOut(t, vals) {
    const gR = this._guideRanges(t);
    return (t.wp || wpOf(t)).map((p) => (gR[p.k] && numOrNull(p.lo) == null && numOrNull(p.hi) == null ? { ...p, lo: gR[p.k][0], hi: gR[p.k][1], guide: true } : p))
      .filter((p) => vals[p.k] != null && hasRange(p) && outOf(p, vals[p.k])).map((p) => ({ p, v: vals[p.k] }));
  }
  _oorTxt(list) { return list.slice(0, 2).map((x) => `${wpName(x.p)} ${fmtVal(x.p, x.v)}`).join(", ") + (list.length > 2 ? ` +${list.length - 2}` : ""); }
  _spTargets(t) {
    const out = {}, K = { temp: "t", ph: "ph", gh: "gh", kh: "kh", sg: "sg" };
    for (const p of wpOf(t)) if (K[p.k] && numOrNull(p.lo) != null && numOrNull(p.hi) != null) out[K[p.k]] = [+p.lo, +p.hi];
    return out;
  }
  // the tank's water when it can be told: its preset (Saltwater / Brackish), a salinity target, or what its linked species
  // mostly are; "" when unknown (then no preference). preset / sg / ids: from the open form when given
  _spWater(t, preset, sgLo, ids) {
    const S = this._sp(); if (!S) return "";
    const p = preset != null ? preset : t && t.waterPreset;
    if (p === "marine") return "salt";
    if (p === "brackish") return "brackish";
    const sg = sgLo != null ? sgLo : t ? (wpOf(t).find((x) => x.k === "sg") || {}).lo : null;
    if (numOrNull(sg) != null) return +sg >= 1.018 ? "salt" : +sg > 1.0 ? "brackish" : "";
    const ws = (ids || (t ? t.livestock.map((x) => x.species) : [])).map((id) => S.byId(id)).filter(Boolean).map((sp) => sp.w || "fresh");
    if (!ws.length) return "";
    const n = (w) => ws.filter((x) => x === w).length;
    return ["fresh", "salt", "brackish"].sort((a, b) => n(b) - n(a))[0];
  }
  _spRowKey(t, x) { return `${t.id}|${(x.base && x.base.rid) || nameKey(x.name)}`; }
  // the rows the guide may know, not linked yet, not answered "Not This": [{x, m}]
  _spSuggest(t) {
    const S = this._sp(); if (!S) return [];
    const no = this._spNo();
    return t.livestock.filter((x) => !zeroRow(x) && !(x.species && S.byId(x.species))).map((x) => ({ x, m: S.match(x.name, { w: this._spWater(t) }) })).filter((o) => o.m && !no.has(`${this._spRowKey(t, o.x)}|${o.m.id}`));
  }
  // the tank popup's livestock row: the species it is linked to, tap for its care card
  _spChip(t, x) {
    const S = this._sp(), sp = S && x.species ? S.byId(x.species) : null;
    // not linked (or its suggestion answered "Not This"): pick the species yourself, where the ⓘ chip goes
    if (!sp) { if (!S || !(window.ARC && window.ARC.APP && window.ARC.APP.spFindHtml) || (window.ARC.LOOK && !this._app()) || zeroRow(x) || t.archived || t.broken || !String(x.name || "").trim()) return ""; const f = this._state.spFind, open = !!(f && f.uid === t.uid && f.name === x.name);
      return `<br><button type="button" class="spchip spfind" data-spfind="${esc(x.name)}" aria-expanded="${open}" aria-label="Find Species: ${esc(x.name)}"><span>🔎 Find Species</span></button>`; }
    const on = this._state.spInfo && this._state.spInfo.uid === t.uid && this._state.spInfo.id === sp.id;
    // (the row already named as the species, "Clown Pleco" / "ⓘ Clown Pleco": a short "ⓘ Care", not the same words twice)
    const same = String(x.name || "").replace(/\s+/g, "").toLowerCase() === String(sp.n || "").replace(/\s+/g, "").toLowerCase();
    return `<br><button type="button" class="spchip${same ? " spcare" : ""}" data-spinfo="${esc(sp.id)}" aria-expanded="${!!on}" aria-label="Care Card: ${esc(sp.n)}"><span>ⓘ ${same ? "Care" : esc(sp.n)}</span></button>`;
  }
  // 🔎 Find Species under an unlinked row (the app: applayout.js spFindHtml / spFindBind)
  _spFindHtml(t, x) { const A = window.ARC && window.ARC.APP; return A && A.spFindHtml ? A.spFindHtml(this, t, x) : ""; }
  // Species & Plant Guide (the app only: app/www/guide.js, window.ARC.GUIDE; tests 1290-1295)
  _sgdOn() { return this._app() && !!(window.ARC && window.ARC.GUIDE); }
  // Stocking Planner (the app only: app/www/planner.js, window.ARC.PLANNER; tests 1370-1379)
  _plnOn() { return this._app() && !!(window.ARC && window.ARC.PLANNER) && !!this._sp(); }
  // Breeding (the app only: app/www/breeding.js, window.ARC.BREED; tests 1420-1429)
  _brOn() { return this._app() && !!(window.ARC && window.ARC.BREED); }
  // Your Own Species (the app only: app/www/ownspecies.js, window.ARC.OWNSP; tests 4700-4706): a search with no match offers
  // ➕ Add Your Own Species and ✉️ Suggest It To Us; results mark the phone's own species
  _ownNoMatchHtml(q, inId, more) { const O = window.ARC && window.ARC.OWNSP; return O && this._app() ? O.noMatchHtml(this, q, inId, more) : ""; }
  _spOwnTag(id) { const S = this._sp(), sp = S && S.byId(id); return sp && sp.own ? `<span class="muted small"> · ⭐ Your Species</span>` : sp && sp.est ? `<span class="muted small"> · Estimated</span>` : ""; }
  _sgdBtn(key, name) { return this._sgdOn() ? `<button type="button" class="link small sgdopen" data-sgdopen="${esc(key)}" aria-label="Open In Guide: ${esc(name)}">Open In Guide</button>` : ""; }
  _wpDefault() { return WP_DEFAULT.slice(); }
  // a guide entry whose care was copied from close relatives (est: true): one line at the top of its care card
  // (its look is inline, so pages without such an entry are unchanged: test510's dashboard snapshot)
  _spEstHtml(sp) { const t = "Care Based On Close Relatives, Check Before Buying"; return sp && sp.est && !sp.own ? `<div class="spest" role="note" aria-label="${t}" style="${SP_EST_CSS}">⚠️ ${t}</div>` : ""; }
  // the care card, in the livestock section
  _spCardHtml(sp, opts) {
    const gd = !!(opts && opts.guide), u = new Set(Array.isArray(sp.unc) ? sp.unc : []), ab = (k) => (u.has(k) ? "≈ " : "");
    const R = (k) => (Array.isArray(sp[k]) ? `${ab(k)}${this._spRange(k, sp[k])}` : "");
    const school = +sp.school > 1 ? `Groups Of ${sp.school}+` : sp.temp && sp.temp !== "peaceful" ? "Fine Alone" : "Fine Alone Or In Pairs"; // (a betta: "Fine Alone", never "In Pairs" beside "one male per tank")
    const FOOD = { Carnivore: "Carnivore: Meaty Pellets, Frozen Or Live Foods", Omnivore: "Omnivore: Flakes, Pellets And Some Frozen", Herbivore: "Herbivore: Algae Wafers And Veggies", "Algae Grazer": "Algae Grazer: Algae, Plus Wafers", Insectivore: "Insectivore: Small Insects And Live Foods", Planktivore: "Planktivore: Small Frozen Or Live Foods", Detritivore: "Detritivore: Leftovers, Wafers And Biofilm" };
    const water = { fresh: "Freshwater", brackish: "Brackish", salt: "Saltwater" }[sp.w] || "Freshwater";
    const tc = (v) => String(v || "").replace(/(^|[\s-])([a-z])/g, (m, a, c) => a + c.toUpperCase());
    const flags = [sp.nip ? "Nips Fins" : "", sp.lf ? "Long Fins (Keep Away From Fin-Nippers)" : "", sp.pred ? "Eats Small Fish Or Shrimp" : "", sp.tiny ? "Small Enough To Be Eaten" : ""].filter(Boolean);
    const rows = [["Water", water], ["Temp", R("t")], ["pH", R("ph")], ["GH", R("gh")], ["KH", R("kh")], ["Salinity", R("sg")], ["Adult Size", sp.sz ? `${ab("sz")}${fmtNum(sp.sz)} In` : ""], ["Smallest Tank", sp.tank ? `${ab("tank")}${fmtNum(sp.tank)} Gal` : ""], ["Temperament", tc(sp.temp)], ["Group", school], ["Diet", FOOD[sp.diet] || sp.diet], ["Care", sp.care], ["Watch For", flags.join(" · ")]];
    return `<div class="spcard" role="region" aria-label="Care Card: ${esc(sp.n)}"><div class="plhh"><span><b>${esc(sp.n)}</b><br><i class="muted small">${esc(sp.sci || "")}</i></span>${gd ? "" : `<button type="button" class="link" id="spclose">Close</button>`}</div>${this._spEstHtml(sp)}
      ${sp.note ? `<div class="spnote">${esc(sp.note)}</div>` : ""}
      <div class="spgrid">${rows.filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("")}</div>
      <div class="muted small">${sp.own ? "⭐ Your Species: the values you entered" : `Typical ranges from common care guides${u.size ? "; ≈ marks values the guides agree on less" : ""}`}.${gd ? "" : " Not linked right? Change it in ✏️ Edit."}</div>${(() => { const S = this._sp(), src = S && S.sources ? S.sources(sp) : null; return src && src.line ? `<div class="muted small spsrc">${esc(src.line)}</div>` : ""; })()}${gd ? "" : this._sgdBtn(`sp:${sp.id}`, sp.n)}</div>`;
  }
  // under the tank popup's livestock: the care card open, matches to accept, and the tips
  _spTipsHtml(t) {
    const S = this._sp(), s = this._state; if (!S || t.broken) return "";
    let html = "";
    const inf = s.spInfo && s.spInfo.uid === t.uid ? S.byId(s.spInfo.id) : null;
    if (inf) html += this._spCardHtml(inf);
    if (!this._spTipsOn() || t.archived) return html;
    const sug = this._spSuggest(t);
    if (sug.length) {
      const open = s.spReview === t.uid;
      // the row already has the guide's name ("Axolotl" → Axolotl): ask about the care info, not "Is Axolotl Axolotl?"
      const spSame = (o) => { const k = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, "").replace(/(es|s)$/, ""); return k(o.x.name) === k(o.m.n); };
      html += `<div class="spbox spsugbox"><button type="button" class="link spbtn" id="spreview" aria-expanded="${open}">🔎 ${sug.length === 1 ? (spSame(sug[0]) ? `Add Care Info For ${esc(sug[0].x.name)}?` : `Is ${esc(sug[0].x.name)} ${esc(sug[0].m.n)}?`) : `${sug.length} Rows Match The Species Guide`}</button>${open || sug.length === 1 ? `<div class="sprows">${sug.slice(0, 12).map((o) => `<div class="sprow"><span><b>${esc(o.x.name)}</b>${spSame(o) ? "" : ` → ${esc(o.m.n)}`}<br><i class="muted small">${esc(S.byId(o.m.id).sci || "")}</i></span><span class="spacts"><button type="button" class="primary small" data-spyes="${esc(o.x.name)}" data-spid="${esc(o.m.id)}" ${s.busy ? "disabled" : ""}>✓ Yes</button><button type="button" class="qb small" data-spno="${esc(o.x.name)}" data-spid="${esc(o.m.id)}">Not This</button></span></div>`).join("")}${sug.length > 1 ? `<button type="button" class="primary alt small" id="spyesall" ${s.busy ? "disabled" : ""}>✓ Yes To All ${sug.length}</button>` : ""}</div>` : ""}</div>`;
    }
    const hid = this._spHidden();
    const rows = t.livestock.map((x) => ({ name: x.name, count: x.count, sp: x.species }));
    const ws = t.planned ? [] : S.warnings({ gal: this._spGal(t), targets: this._spTargets(t) }, rows).filter((w) => !hid.has(`${t.id}|${w.key}`)).sort((a, b) => SP_ORDER.indexOf(a.kind) - SP_ORDER.indexOf(b.kind)); // the serious ones first
    if (ws.length) {
      const all = s.spAll === t.uid, show = all ? ws : ws.slice(0, 3);
      html += `<div class="spbox sptips" role="group" aria-label="Species Tips"><div class="sphead">Species Tips</div>${show.map((w) => `<div class="sptip"><span>${w.kind === "range" || w.kind === "size" || w.kind === "school" ? "💡" : "⚠️"} ${esc(this._spWarnTxt(w))}</span><button type="button" class="rx sphide" data-sphide="${esc(w.key)}" aria-label="Hide This Tip">✕</button></div>`).join("")}${ws.length > show.length ? `<button type="button" class="link small" id="spmore">+${ws.length - show.length} More</button>` : ""}<button type="button" class="link small spoff" id="spoff">Turn Off Species Tips</button></div>`;
    }
    return html;
  }
  // Yes: the row gets the species id (one save; Undo takes it off again). names: row names; id: one id or per-name map
  async _spLink(t, pairs) {
    const s = this._state; if (s.busy) return;
    const raw = this._spRaw(t.uid), ls = Array.isArray(raw.livestock) ? raw.livestock : [];
    const want = new Map(pairs.map(([n, id]) => [nameKey(n), id]));
    let n = 0;
    const next = ls.map((x) => { if (!x || typeof x !== "object") return x; const id = want.get(nameKey(x.name)); if (id && x.species !== id) { n++; return { ...x, species: id }; } return x; });
    if (!n) { this._refuse("Those rows changed meanwhile. Nothing linked."); this._render(); return; }
    s.busy = t.uid; this._render();
    const res = await this._script("fish_tank_update", { tank: t.id, changes: { livestock: next } });
    s.busy = null;
    if (!res.ok) { this._toast(`⚠️ Not Saved: ${res.error}`); this._render(); return; }
    const S = this._sp(), one = pairs.length === 1 ? `${pairs[0][0]} → ${(S.byId(pairs[0][1]) || {}).n || ""}` : `${n} Rows`;
    this._spUndoToast(`✅ Linked To The Species Guide: ${one}`, () => this._spUnlink(t, pairs));
    this._render();
  }
  async _spUnlink(t, pairs) {
    if (this._state.busy) { this._toast("⚠️ Busy Saving: Try Undo Again In A Moment"); return; }
    const raw = this._spRaw(t.uid), ls = Array.isArray(raw.livestock) ? raw.livestock : [];
    const want = new Map(pairs.map(([n, id]) => [nameKey(n), id]));
    let n = 0;
    const next = ls.map((x) => { if (!x || typeof x !== "object") return x; const id = want.get(nameKey(x.name)); if (id && x.species === id) { n++; const { species, ...keep } = x; return keep; } return x; });
    if (!n) { this._toast("⚠️ Couldn't Undo: Those Rows Changed Since"); return; }
    const res = await this._script("fish_tank_update", { tank: t.id, changes: { livestock: next } });
    this._toast(res.ok ? "↩️ Undone: Species Link Taken Off" : `⚠️ Couldn't Undo: ${res.error}`);
    this._render();
  }
  // ---- Edit Tank: a species line under each livestock row, the picker, and Suggested Targets ----
  _spEdHtml() { return this._sp() ? `<div class="esec spsec" id="spsug" hidden></div>` : ""; }
  // every livestock row's species line (drawn from the row's data-sp, so it follows what was picked in this form)
  _spEdRows() {
    const S = this._sp(), r = this.shadowRoot; if (!S || !r.getElementById("rows_ls")) return;
    const pick = this._state.spPick, w = this._spFormWater();
    r.querySelectorAll('#rows_ls .erow[data-row="ls"]').forEach((row, i) => {
      if (row.dataset.sp0 == null) row.dataset.sp0 = row.dataset.sp || "";
      if (!row.dataset.spk) row.dataset.spk = `r${Date.now().toString(36)}${i}${Math.random().toString(36).slice(2, 6)}`;
      let line = row.querySelector(".spline");
      if (!line) { line = document.createElement("div"); line.className = "spline"; row.appendChild(line); }
      const nm = (row.querySelector(".r-name") || {}).value || "", sp = row.dataset.sp ? S.byId(row.dataset.sp) : null;
      const m = !sp && nm.trim() ? S.match(nm, { w }) : null, open = pick === row.dataset.spk;
      const head = sp ? `<button type="button" class="spchip" data-sppick="1" aria-expanded="${open}" aria-label="Species: ${esc(sp.n)}. Change"><span>✓ ${esc(sp.n)}</span></button>`
        : m ? `<button type="button" class="spchip spsug" data-spset="${esc(m.id)}" aria-label="Link To ${esc(m.n)}"><span>Link To ${esc(m.n)}?</span></button><button type="button" class="link small" data-sppick="1" aria-expanded="${open}">Other</button>`
        : nm.trim() ? `<button type="button" class="link small" data-sppick="1" aria-expanded="${open}">🔎 Find Species</button>` : "";
      const sig = row.dataset.sp !== row.dataset.sp0 ? `<input type="hidden" class="spsig" value="${esc(row.dataset.sp || "")}">` : ""; // (a link picked here counts as a change for the discard guard)
      const want = `${head}|${open}|${sig}`;
      if (line.dataset.v === want) return; // (an open picker isn't redrawn: the search box keeps focus and what was typed)
      line.dataset.v = want;
      line.innerHTML = head + sig + (open ? this._spPickHtml(row, nm) : "");
      if (open) { const q = line.querySelector(".spq"); if (q && !this._spPickFocused) { this._spPickFocused = true; q.focus(); } }
    });
    this._spEdRefresh();
  }
  // the water of the tank being edited: its Water Preset box, a salinity target typed, the species linked in the form
  _spFormWater() {
    const r = this.shadowRoot, pre = r.getElementById("ed_waterPreset");
    const sgRow = [...r.querySelectorAll('#rows_wp .erow[data-row="wp"]')].find((x) => (x.querySelector(".r-k") || {}).value === "sg");
    const sg = sgRow ? numOrNull((sgRow.querySelector(".r-lo") || {}).value) : null;
    const ids = [...r.querySelectorAll('#rows_ls .erow[data-row="ls"]')].map((x) => x.dataset.sp).filter(Boolean);
    return this._spWater(null, pre ? pre.value : "", sg, ids);
  }
  _spPickHtml(row, nm) {
    const q = this._state.spQ != null ? this._state.spQ : nm;
    return `<div class="sppick" role="group" aria-label="Pick A Species"><input class="spq" maxlength="80" placeholder="Search The Species Guide" value="${esc(q)}" aria-label="Search The Species Guide"><div class="spres">${this._spResHtml(q, row.dataset.sp)}</div>
      <div class="spacts">${row.dataset.sp ? `<button type="button" class="qb small" data-spset="">Not Linked</button>` : ""}<button type="button" class="link small" data-spclose="1">Close</button></div></div>`;
  }
  _spResHtml(q, cur) {
    const res = this.speciesSearch(q, 6, { w: this._spFormWater() });
    if (!String(q || "").trim()) return `<div class="muted small">Type a name, like Neon Tetra or Blue Dream</div>`;
    if (!res.length) return `<div class="muted small">Not In The Guide</div>${this._ownNoMatchHtml(q)}`;
    return res.map((x) => `<button type="button" class="spopt${x.id === cur ? " on" : ""}" data-spset="${esc(x.id)}"><b>${esc(x.n)}</b> <i class="muted small">${esc(x.sci)}</i>${x.via !== x.n && x.via !== x.sci ? `<span class="muted small"> · ${esc(x.via)}</span>` : ""}${this._spOwnTag(x.id)}</button>`).join("") + this._ownNoMatchHtml(q, "", true);
  }
  // Suggested Targets: the overlap of the linked rows' ranges, beside the tank's targets now
  _spEdRefresh() {
    const S = this._sp(), r = this.shadowRoot, box = r.getElementById("spsug"); if (!S || !box) return;
    const ids = [...new Set([...r.querySelectorAll('#rows_ls .erow[data-row="ls"]')].map((row) => row.dataset.sp).filter((id) => id && S.byId(id)))];
    if (!ids.length) { box.hidden = true; box.innerHTML = ""; return; }
    const o = S.overlap(ids), now = this._spFormTargets(), keys = ["t", "ph", "gh", "kh", "sg"].filter((k) => o.ranges[k]);
    const lines = keys.map((k) => { const same = now[k] && now[k][0] === o.ranges[k][0] && now[k][1] === o.ranges[k][1]; return `<div class="sptg"><span class="sptk">${this._spKName(k)}</span><b>${esc(this._spRange(k, o.ranges[k]))}</b><span class="muted small">${same ? "✓ Same As Now" : now[k] ? `Now ${esc(this._spRange(k, now[k]))}` : "Not Set Now"}</span></div>`; }).join("");
    const conf = (o.mixed ? [this._spWaterTxt(ids.map(S.byId))] : []).concat(o.conflicts.map((c) => this._spConflictTxt(c)));
    const allSame = keys.every((k) => now[k] && now[k][0] === o.ranges[k][0] && now[k][1] === o.ranges[k][1]);
    const html = `<div class="elabel">Suggested Targets</div><div class="muted small">From ${ids.length} Linked Species</div>${lines}${conf.map((c) => `<div class="small warnc spconf">⚠️ ${esc(c)}</div>`).join("")}${conf.length ? `<div class="muted small">No single range suits them all; the others still overlap.</div>` : ""}
      ${keys.length ? `<button type="button" class="primary small spuse" id="spuse" ${allSame || this._state.busy ? "disabled" : ""}>${allSame ? "✓ Using These" : "Use These"}</button>` : ""}${this._spTipsOn() ? "" : `<div class="muted small">Species Tips Are Off <button type="button" class="link small" id="spon">Turn On</button></div>`}`;
    if (box.dataset.v === html) return;
    box.dataset.v = html; box.innerHTML = html; box.hidden = false;
  }
  // the targets as the form has them now (stored units: a °C box read back to °F)
  _spFormTargets() {
    const out = {}, K = { temp: "t", ph: "ph", gh: "gh", kh: "kh", sg: "sg" };
    this.shadowRoot.querySelectorAll('#rows_wp .erow[data-row="wp"]').forEach((row) => {
      const k = K[(row.querySelector(".r-k") || {}).value]; if (!k) return;
      const rd = (cls) => { const el = row.querySelector(cls); if (!el || el.value.trim() === "" || !isFinite(+el.value)) return null; const v = +el.value; return k === "t" && TU === "C" ? (el.dataset.f != null && f2c(el.dataset.f) === v ? +el.dataset.f : c2f(v)) : v; };
      const lo = rd(".r-lo"), hi = rd(".r-hi"); if (lo != null && hi != null) out[k] = [lo, hi];
    });
    return out;
  }
  // put targets in the form's Water Values rows (a row the form has for that value, or a new row)
  _spFormPut(params) {
    const box = this.shadowRoot.getElementById("rows_wp"); if (!box) return;
    for (const p of params) {
      let row = [...box.querySelectorAll('.erow[data-row="wp"]')].find((x) => (x.querySelector(".r-k") || {}).value === p.k);
      if (p.drop) { if (row) row.remove(); continue; }
      if (!row) { box.insertAdjacentHTML("beforeend", ROWS.wp.html({ k: p.k })); row = box.lastElementChild; }
      [["r-lo", p.lo], ["r-hi", p.hi]].forEach(([cls, v]) => { const el = row.querySelector(`.${cls}`); if (!el) return; el.value = v == null ? "" : fmtNum(dispV(p.k, v)); if (p.k === "temp" && TU === "C" && v != null) el.dataset.f = v; else delete el.dataset.f; });
    }
  }
  // Use These: a tank being added gets them in its form; a saved tank saves them now (Undo puts the old targets back)
  async _spUse() {
    const s = this._state, r = this.shadowRoot; if (s.busy) return;
    const ids = [...new Set([...r.querySelectorAll('#rows_ls .erow[data-row="ls"]')].map((row) => row.dataset.sp).filter(Boolean))];
    const sug = this.suggestTargets(ids); if (!sug.waterParams.length) return;
    const uid = s.editing, clean = this._edKey && this._edSig() === this._edClean;
    if (!uid) {
      const before = this._spFormTargets(), K = { t: "temp", ph: "ph", gh: "gh", kh: "kh", sg: "sg" };
      this._spFormPut(sug.waterParams);
      this._spEdRefresh();
      this._spUndoToast("✅ Suggested Targets Filled In · Saves With The Tank", () => { this._spFormPut(sug.waterParams.map((p) => { const b = Object.entries(before).find(([k]) => K[k] === p.k); return b ? { k: p.k, lo: b[1][0], hi: b[1][1] } : { k: p.k, lo: null, hi: null }; })); this._spEdRefresh(); this._toast("↩️ Undone: Targets Put Back"); });
      return;
    }
    const raw = this._spRaw(uid), t = { ...raw, id: raw.id };
    // the tank changed after Edit opened (another phone, an Undo): saving now and moving the form on would hide that
    if (String(raw.updated ?? "") !== String(this._edBase ?? "")) { this._refuse("This tank changed while you were editing. Close it and open it again."); return; }
    const prev = Array.isArray(raw.waterParams) ? raw.waterParams : null;
    const base = (prev && prev.length ? prev : WP_DEFAULT.map((k) => ({ k }))).filter((p) => p && typeof p === "object");
    const next = base.map((p) => { const n = sug.waterParams.find((x) => x.k === p.k); return n ? { ...p, lo: n.lo, hi: n.hi } : p; });
    sug.waterParams.forEach((n) => { if (!next.some((p) => p.k === n.k)) next.push({ k: n.k, lo: n.lo, hi: n.hi }); });
    s.busy = "sptgt"; this._spEdRefresh();
    const res = await this._script("fish_tank_update", { tank: t.id, changes: { waterParams: next } });
    s.busy = null;
    if (!res.ok) { this._toast(`⚠️ Not Saved: ${res.error}`); this._spEdRefresh(); return; }
    this._spFormPut(sug.waterParams);
    await this._spRebase(uid, raw.updated, clean);
    this._spEdRefresh();
    this._spUndoToast(`✅ Saved Suggested Targets For ${titleName(raw.name || "") || "This Tank"}`, () => this._spUseUndo(uid, next, prev, sug.waterParams));
  }
  async _spUseUndo(uid, next, prev, params) {
    const raw = this._spRaw(uid);
    if (JSON.stringify(raw.waterParams || null) !== JSON.stringify(next)) { this._toast("⚠️ Couldn't Undo: The Targets Changed Since"); return; }
    const clean = this._edKey && this._edSig() === this._edClean, onBase = this._state.editing === uid && String(raw.updated ?? "") === String(this._edBase ?? "");
    const res = await this._script("fish_tank_update", { tank: raw.id, changes: { waterParams: prev || [] } });
    if (!res.ok) { this._toast(`⚠️ Couldn't Undo: ${res.error}`); return; }
    if (this._state.editing === uid && onBase) { // (a form already behind the record stays behind: its Save is refused)
      const old = prev && prev.length ? prev : WP_DEFAULT.map((k) => ({ k }));
      this._spFormPut(params.map((p) => { const o = old.find((x) => x && x.k === p.k); return o ? { k: p.k, lo: numOrNull(o.lo), hi: numOrNull(o.hi) } : { k: p.k, drop: true }; }));
      await this._spRebase(uid, raw.updated, clean);
      this._spEdRefresh();
    }
    this._toast("↩️ Undone: Old Targets Put Back");
  }
  // after a save made from inside the open Edit Tank, the form takes the saved record as its new starting point (so its
  // own Save isn't refused as "changed while editing"); a form with nothing typed stays clean
  async _spRebase(uid, before, clean) {
    for (let i = 0; i < 20 && String(this._spRaw(uid).updated ?? "") === String(before ?? ""); i++) await new Promise((res) => setTimeout(res, 150));
    if (this._state.editing !== uid) return;
    this._edBase = String(this._spRaw(uid).updated ?? "");
    if (clean) this._edClean = this._edSig();
  }
  // Save in Edit Tank / Add A Tank: the species picked in the form go on the saved rows afterwards
  _spFormLinks(t) {
    const r = this.shadowRoot;
    const rows = [...r.querySelectorAll('#rows_ls .erow[data-row="ls"]')].map((row) => ({ name: titleName((row.querySelector(".r-name") || {}).value || ""), rid: row.dataset.rid || "", sp: row.dataset.sp || "", sp0: row.dataset.sp0 != null ? row.dataset.sp0 : row.dataset.sp || "" })).filter((x) => x.name && x.sp !== x.sp0);
    return { uid: t ? t.uid : null, id: t ? t.id : null, name: (r.getElementById("ed_name") || {}).value || "", rows };
  }
  // a livestock row as Edit Tank saves it: with the species picked in the form (data-sp), or without one
  _spRowOut(row, o) {
    if (!row || !row.dataset || row.dataset.sp == null) return o;
    if (row.dataset.sp) o.species = row.dataset.sp; else delete o.species;
    return o;
  }
  // Save in Edit Tank / Add A Tank: rows the save makes through Added entries (new rows with a count) get their species
  // once those entries have made them (the rest carry it in the save itself, _spRowOut)
  async _spSave(t) {
    const L = this._sp() ? this._spFormLinks(t) : null;
    await this._saveTank(t);
    if (!L || !L.rows.length) return;
    const s = this._state;
    if ((t && s.editing === t.uid) || (!t && s.modal === "addtank")) return; // not saved (the form is still open)
    const find = () => this._items(F_TANKS).find((x) => (L.uid ? x.uid === L.uid : titleName(parse(x.description).name || x.summary) === titleName(L.name.trim())));
    const need = (ls) => L.rows.filter((w) => w.sp && !ls.some((x) => x && nameKey(x.name) === nameKey(w.name) && x.species === w.sp));
    let it = null, todo = [];
    // the rows appear only once the Added entries' saves have come back, so the record read then is the newest
    for (let i = 0; i < 20; i++) {
      it = find();
      const ls = it ? parse(it.description).livestock : null;
      todo = Array.isArray(ls) ? need(ls) : L.rows;
      if (Array.isArray(ls) && todo.every((w) => ls.some((x) => x && nameKey(x.name) === nameKey(w.name)))) break;
      await new Promise((res) => setTimeout(res, 150));
    }
    if (!it || !todo.length) return;
    const raw = parse(it.description);
    let n = 0;
    const next = raw.livestock.map((x) => { if (!x || typeof x !== "object") return x; const w = todo.find((y) => nameKey(x.name) === nameKey(y.name)); if (!w || x.species === w.sp) return x; n++; return { ...x, species: w.sp }; });
    if (!n) return;
    const res = await this._script("fish_tank_update", { tank: raw.id, changes: { livestock: next } });
    if (!res.ok) this._toast(`⚠️ Species Links Not Saved: ${res.error}`);
    this._render();
  }
  _spBind() {
    const S = this._sp(), r = this.shadowRoot, s = this._state; if (!S) return;
    const host = r.querySelector(".modal"); if (!host) return;
    // the tank popup
    const t = s.open && !s.modal && !s.editing ? (this._model().tanks || []).find((x) => x.uid === s.open) : null;
    if (t) {
      if (window.ARC && window.ARC.APP && window.ARC.APP.spFindBind) window.ARC.APP.spFindBind(this, t); // (🔎 Find Species)
      host.querySelectorAll("[data-spinfo]").forEach((b) => b.addEventListener("click", () => { const on = s.spInfo && s.spInfo.uid === t.uid && s.spInfo.id === b.dataset.spinfo; s.spInfo = on ? null : { uid: t.uid, id: b.dataset.spinfo }; this._render(); }));
      r.getElementById("spclose")?.addEventListener("click", () => { s.spInfo = null; this._render(); });
      r.getElementById("spreview")?.addEventListener("click", () => { s.spReview = s.spReview === t.uid ? null : t.uid; this._render(); });
      host.querySelectorAll("[data-spyes]").forEach((b) => b.addEventListener("click", this._once(`${t.uid}|spyes|${b.dataset.spyes}`, () => this._spLink(t, [[b.dataset.spyes, b.dataset.spid]]))));
      r.getElementById("spyesall")?.addEventListener("click", this._once(`${t.uid}|spyesall`, () => this._spLink(t, this._spSuggest(t).map((o) => [o.x.name, o.m.id]))));
      host.querySelectorAll("[data-spno]").forEach((b) => b.addEventListener("click", () => {
        const x = t.livestock.find((y) => y.name === b.dataset.spno); if (!x) return;
        const key = `${this._spRowKey(t, x)}|${b.dataset.spid}`, sp = S.byId(b.dataset.spid);
        if (!this._spSetAdd("fishroom/species.no", key, true)) return;
        this._spUndoToast(`✅ Won't Suggest ${sp ? sp.n : "That"} For ${x.name} Again`, () => { this._spSetAdd("fishroom/species.no", key, false); this._toast("↩️ Undone: Suggestion Back"); this._render(); });
        this._render();
      }));
      host.querySelectorAll("[data-sphide]").forEach((b) => b.addEventListener("click", () => {
        const key = `${t.id}|${b.dataset.sphide}`;
        if (!this._spSetAdd("fishroom/species.hidden", key, true)) return;
        this._spUndoToast("✅ Tip Hidden On This Device", () => { this._spSetAdd("fishroom/species.hidden", key, false); this._toast("↩️ Undone: Tip Shown Again"); this._render(); });
        this._render();
      }));
      r.getElementById("spmore")?.addEventListener("click", () => { s.spAll = t.uid; this._render(); });
      r.getElementById("spoff")?.addEventListener("click", () => {
        if (!this._spPrefSet("fishroom/pref.speciesTips", false)) return;
        this._spUndoToast("✅ Species Tips Off On This Device · Turn On In ✏️ Edit", () => { this._spPrefSet("fishroom/pref.speciesTips", true); this._toast("↩️ Undone: Species Tips On"); this._render(); });
        this._render();
      });
      return;
    }
    // Edit Tank / Add A Tank
    if (!r.getElementById("rows_ls")) return;
    if (!r.getElementById("spnames")) host.insertAdjacentHTML("beforeend", `<datalist id="spnames">${S.list.map((x) => `<option value="${esc(x.n)}">`).join("")}</datalist>`);
    const prep = () => r.querySelectorAll('#rows_ls .r-name').forEach((el) => { if (!el.getAttribute("list")) el.setAttribute("list", "spnames"); });
    prep(); this._spEdRows();
    if (host.dataset.spb) return; // the form's own listeners are added once per modal element
    host.dataset.spb = "1";
    host.addEventListener("input", (e) => {
      const el = e.target;
      if (el.classList.contains("spq")) { this._state.spQ = el.value; const res = el.closest(".sppick").querySelector(".spres"), row = el.closest(".erow"); if (res && row) res.innerHTML = this._spResHtml(el.value, row.dataset.sp); return; }
      if (el.classList.contains("r-name") && el.closest('#rows_ls')) this._spEdRows();
      if (el.closest("#rows_wp")) this._spEdRefresh();
    });
    host.addEventListener("change", (e) => { if (e.target.closest("#rows_wp") || e.target.id === "ed_waterPreset") setTimeout(() => this._spEdRefresh(), 0); });
    host.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.addrow === "ls") { setTimeout(() => { prep(); this._spEdRows(); }, 0); return; }
      if (b.dataset.rx) { setTimeout(() => this._spEdRefresh(), 0); return; }
      if (b.id === "spuse") { this._spUse(); return; }
      if (b.id === "spon") { if (this._spPrefSet("fishroom/pref.speciesTips", true)) { this._toast("✅ Species Tips On"); this._spEdRefresh(); } return; }
      const row = b.closest('.erow[data-row="ls"]'); if (!row) return;
      if (b.dataset.sppick) { const open = s.spPick === row.dataset.spk; s.spPick = open ? null : row.dataset.spk; s.spQ = null; this._spPickFocused = false; this._spEdRows(); return; }
      if (b.dataset.spclose) { s.spPick = null; s.spQ = null; this._spEdRows(); return; }
      if (b.dataset.spset != null) {
        const id = b.dataset.spset, sp = id ? S.byId(id) : null, nm = (row.querySelector(".r-name") || {}).value || "This Row";
        row.dataset.sp = sp ? sp.id : "";
        s.spPick = null; s.spQ = null; this._spEdRows();
        this._toast(sp ? `✅ ${titleName(nm)} → ${sp.n} · Saves With The Tank` : `✅ ${titleName(nm)} Not Linked · Saves With The Tank`);
      }
    });
  }
}

// ---- Reptile Room: warm terrarium (basalt, sand, amber) ----
// ---- Fish Room: deep water (navy, teal, aqua) ----
// the Share Tank popup (see _shareHtml): the preview, layout cards, colour swatches, toggle chips
// Tank Journal popup (see _jnHtml): the page preview on a grey desk, page arrows, dates, Kept By
const JN_CSS = `
.jnprev { margin: 8px 0 6px; padding: 12px; border-radius: 12px; background: #5E6E73; text-align: center; }
.jnprev svg { display: block; width: 100%; max-width: 420px; height: auto; margin: 0 auto; box-shadow: 0 4px 18px rgba(0,0,0,.35); background: #fff; }
.jnpgs { display: flex; align-items: center; justify-content: center; gap: 14px; margin: 0 0 6px; }
.jnpgs .link { min-height: 40px; padding: 0 8px; }
.jnpgs .link[disabled] { opacity: .4; }
.jnfield { display: flex; flex-direction: column; gap: 6px; }
.jnfield input, .jnfield select, .jndates input { font: inherit; }
.jndates { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 8px; }
.jndates label { display: flex; flex-direction: column; gap: 4px; flex: 1 1 14ch; }
.jnnote { margin-top: 12px; }
`;
const SHARE_CSS = `
.shprev { margin: 8px 0 10px; text-align: center; }
.shprev canvas { display: block; margin: 0 auto; max-width: 100%; height: auto; border-radius: 14px; box-shadow: 0 6px 24px rgba(0,0,0,.35); background: #0F1E26; }
.shprev canvas.sh-story { max-height: 56vh; width: auto; }
.shacts { margin: 4px 0 6px; }
.shacts button { flex: 1 1 10ch; min-height: 44px; }
.shlab { font-weight: 600; margin: 12px 0 6px; }
.shlayouts .segb { display: flex; flex-direction: column; align-items: center; gap: 1px; min-height: 44px; padding: 6px 4px; }
.shlayouts .segb .small { font-size: .72em; opacity: .85; }
.shlayouts .segb.on .muted { opacity: .9; color: inherit; }
.shlayouts .segb, .shchips .segb { border: 1px solid var(--t-line, var(--divider-color)); }
.shthemes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15ch), 1fr)); gap: 6px; }
.shtheme { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 6px 10px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; cursor: pointer; text-align: left; }
.shtheme.on { border-color: var(--t-accent, var(--primary-color)); box-shadow: inset 0 0 0 1px var(--t-accent, var(--primary-color)); }
.shsw { flex: none; display: inline-flex; gap: 3px; align-items: center; justify-content: center; width: 34px; height: 26px; border-radius: 7px; border: 1px solid; }
.shsw i { width: 8px; height: 8px; border-radius: 50%; }
.shchips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.shchips .segb { flex: 0 1 auto; min-height: 48px; padding: 6px 12px; border-radius: 20px; overflow-wrap: anywhere; }
.shchips .segb[disabled] { opacity: .55; cursor: default; }
.shsub { margin-top: 6px; padding-left: 10px; border-left: 2px solid var(--t-line, var(--divider-color)); }
.shbtn { padding: 0 12px; }
`;
const F_THEME = `
.offrow { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; text-align: left; width: 100%; box-sizing: border-box; margin-bottom: 8px; padding: 9px 12px; border-radius: 12px; border: 1px solid var(--divider-color); border-left: 4px solid var(--accent, var(--divider-color)); background: var(--card-background-color); color: var(--primary-text-color); font: inherit; cursor: pointer; }
.offrow b { color: var(--primary-text-color); overflow-wrap: anywhere; }
.offrow span { opacity: .75; font-size: .92em; overflow-wrap: anywhere; }
.esec { margin: 12px 0 4px; }
.elabel { font-weight: 600; margin-bottom: 4px; }
.erow { display: grid; gap: 6px; align-items: center; margin-bottom: 6px; }
.erow input, .erow select { margin-top: 0; min-width: 0; }
.rsfx { display: flex; align-items: center; gap: 6px; min-width: 0; } .rsfx > input { flex: 1 1 auto; min-width: 0; } .rsfxu { flex: none; color: var(--t-soft); font-size: .9em; }
.erow[data-row="ls"] { grid-template-columns: minmax(0, 1fr) max(72px, calc(6ch + 26px)) 44px; }
.erow[data-row="gear"] { grid-template-columns: minmax(0, 1fr) max(104px, calc(10ch + 36px)) 72px 40px; }
.erow[data-row="gear"] > .gacts { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px; }
.gacts > .rf-last { grid-column: 1 / -1; }
/* each piece is five boxes now: a line between pieces so they don't run together */
#rows_gear > .erow:not(:last-child) { border-bottom: 1px solid var(--t-line); padding-bottom: 10px; margin-bottom: 10px; }
.gbtns { display: inline-flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; }
.erow[data-row="wp"] { grid-template-columns: minmax(0, 1fr) 72px 72px 40px; }
.erow[data-row="dose"] { grid-template-columns: minmax(0, 1fr) 72px 92px 40px; }
.erow[data-row="dose"] > .r-wd { grid-column: 1 / -1; }
#rows_dose > .erow:not(:last-child) { border-bottom: 1px solid var(--t-line); padding-bottom: 10px; margin-bottom: 10px; }
.erow.rhead { margin-bottom: 2px; opacity: .7; }
.erow .rf { display: flex; flex-direction: column; gap: 2px; min-width: 0; margin: 0; }
.erow .rfl { font-size: .78em; opacity: .7; }
.erow > .rx { align-self: end; }
details.morenotes { margin: 12px 0 4px; }
/* plants: list rows, the tap grid, the Tank Map */
.plmini { display: inline-grid; grid-template-columns: repeat(3, 7px); gap: 1px; vertical-align: middle; flex: none; }
.plmini i { width: 7px; height: 7px; border-radius: 1px; background: rgba(124,196,255,.14); }
.plmini i.on { background: var(--t-ok); }
.plrow { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; margin-bottom: 6px; padding: 8px 10px; text-align: left; border: 1px solid var(--t-line); border-radius: 12px; background: rgba(124,196,255,.04); color: inherit; font: inherit; cursor: pointer; }
.plrow .pln { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.plrow .plt { flex: 0 1 auto; text-align: right; }
.pled { border: 1px solid var(--t-accent); border-radius: 12px; padding: 10px; margin-bottom: 8px; }
.plgrid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; max-width: 240px; margin: 4px 0; }
.plc { min-height: 44px; border-radius: 8px; border: 1px solid var(--t-line); background: rgba(124,196,255,.05); color: #04161c; font: inherit; font-weight: 700; cursor: pointer; }
.plc.on { background: var(--t-ok); border-color: var(--t-ok); }
.plbar { display: flex; align-items: center; gap: 12px; margin-top: 10px; }
.plbar .primary { margin-left: auto; min-height: 40px; padding: 6px 18px; }
.phbtn { min-height: 40px; min-width: 44px; border-radius: 10px; border: 1px solid var(--t-line); background: transparent; color: inherit; font: inherit; cursor: pointer; }
.hirow { background: color-mix(in srgb, var(--t-accent) 18%, transparent); border-radius: 8px; outline: 2px solid var(--t-accent); }
.plreview { border: 1px solid var(--t-warn); border-radius: 12px; padding: 10px; margin-bottom: 8px; }
.plmap { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; margin: 6px 0 4px; }
.plcell, .plstrip { border: 1px solid var(--t-line); border-radius: 8px; padding: 4px 6px; min-height: 44px; background: rgba(124,196,255,.04); display: flex; flex-wrap: wrap; gap: 2px 6px; align-content: flex-start; min-width: 0; }
.plstrip { margin-top: 4px; align-items: center; }
.plcl { width: 100%; font-size: .72em; opacity: .65; }
.plstrip .plcl { width: auto; margin-right: 4px; }
.plname { background: none; border: 0; padding: 2px 0; min-height: 28px; color: var(--t-sky); font: inherit; font-size: .88em; text-align: left; cursor: pointer; overflow-wrap: anywhere; }
.plname.on { text-decoration: underline; }
.plhist { border: 1px solid var(--t-accent); border-radius: 12px; padding: 8px 10px; margin: 8px 0; }
.plhh { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.trimwhat { display: block; }
details.morenotes > summary { cursor: pointer; font-weight: 600; padding: 6px 0; }
details.morenotes .mnh { display: block; font-weight: 400; font-size: .85em; color: var(--t-soft); }
.savebar { margin-top: 12px; }
.erow .rpaid { grid-column: 1 / 3; }
.modal:not(.newtank) .erow:not([data-orig=""]) .rpaid { display: none; }
/* the ✕ stays in the title row at any text size: the title takes what is left and wraps by words */
.mhead { flex-wrap: nowrap; }
.mhead .mtitle { flex: 1 1 0; min-width: 0; }
.mhead .edtop { margin-left: auto; margin-right: 8px; min-height: 40px; padding: 6px 16px; }
.savebar button { flex: 1 1 0; }
.erow.rhead > span { font-size: .78em; min-width: 0; overflow-wrap: break-word; }
.erow.rhead span:last-child { grid-column: span 1; }
.erow .cust { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 150px 40px; gap: 6px; }
.esec .rhead:has(+ .erows:empty) { display: none; }
.erow .cust[hidden] { display: none; }
.rx { min-height: 40px; border-radius: 10px; border: 1px solid var(--t-line, var(--divider-color)); background: transparent; color: inherit; font: inherit; cursor: pointer; }
.addrow { width: 100%; padding: 8px; min-height: 40px; margin-top: 2px; white-space: normal; overflow-wrap: anywhere; }
/* the 7 fasting days in one row (no "Sat" alone on a second line); 4 + 3 when the popup is narrow for the text size */
.fastsec { container-type: inline-size; }
.days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
@container (max-width: 30ch) { .days { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.day { display: flex; cursor: pointer; min-width: 0; }
/* a Regular Dose's On These Days boxes under its row; the box Repeat doesn't use is hidden */
.erow .r-wd { flex: 1 1 100%; margin-top: 4px; }
.erow [hidden] { display: none !important; }
.day > span { flex: 1 1 auto; min-width: 0; }
.day input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.day span { padding: 8px 0; border-radius: 10px; border: 1px solid var(--t-line, var(--divider-color)); min-width: 0; min-height: 44px; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; text-align: center; }
.day input:checked + span { background: var(--t-accent); border-color: var(--t-accent); color: #1d1308; font-weight: 600; }
.day input:focus-visible + span { outline: 2px solid var(--t-accent); outline-offset: 2px; }
:host { --t-ink: #e2f0f4; --t-soft: #8db0bd; --t-line: rgba(124,196,255,.16); --t-accent: #3fc8c0; --t-sky: #7cc4ff; --t-ok: #45cf9c; --t-warn: #f2b84b; --t-late: #ef6b6b; }
ha-card { background: radial-gradient(70% 45% at 85% 0%, rgba(124,196,255,.14), transparent 70%), radial-gradient(60% 40% at 10% 15%, rgba(63,200,192,.10), transparent 70%), linear-gradient(180deg, #0f2a38 0%, #0b1c26 50%, #08131a 100%); color: var(--t-ink); border: 1px solid #1d3b4a; border-radius: 18px; padding: 20px; }
.title { font-weight: 700; letter-spacing: .02em; background: linear-gradient(90deg, #8fe3dc, #7cc4ff); -webkit-background-clip: text; background-clip: text; color: transparent; }
.big { color: var(--t-ink); }
.muted, .tsub, .kv span:first-child { color: var(--t-soft); }
/* Due first (AGENTS.md rule 10): the due line is the bigger, bold line; .kv span:first-child (0,2,1) would mute it, so these come after it and outweigh it */
.kv span.duebig, .rgrow span.duebig { color: inherit; font-size: 1.1em; font-weight: 700; } .kv span.duebig.warnc, .rgrow span.duebig.warnc { color: var(--t-warn); } .kv span.duebig.neg, .rgrow span.duebig.neg { color: var(--t-late); }
.sect { color: var(--t-accent); letter-spacing: .12em; }
.sect2 { color: #bfe6ee; border-bottom: 1px solid var(--t-line); padding-bottom: 6px; letter-spacing: .02em; }
.tile { background: linear-gradient(165deg, rgba(124,196,255,.07), rgba(255,255,255,.02)); border: 1px solid var(--t-line); border-left: 4px solid var(--t-line); border-radius: 14px; color: var(--t-ink); box-shadow: 0 3px 14px rgba(0,0,0,.35); }
.tname { color: #f1fbfd; }
.st-ok { border-left-color: var(--t-ok); } .st-due { border-left-color: var(--t-warn); } .st-late { border-left-color: var(--t-late); } .st-planned { border-left-color: #4b6b7a; border-style: dashed; }
.badge { background: rgba(124,196,255,.12); color: #bfe6ee; }
.badge.warn { background: rgba(242,184,75,.10); color: #f6c86a; }
/* Smart Reminders: the usual rhythm (a calm teal, not a warning: a nudge, never an alarm) */
.badge.hab { background: rgba(63,200,192,.12); color: #8fe3dc; }
.habs { margin: 10px 0 2px; padding: 9px 12px 10px; border-radius: 12px; background: rgba(63,200,192,.06); border: 1px solid rgba(63,200,192,.18); }
.habhd { font-size: .78em; letter-spacing: .08em; text-transform: uppercase; color: var(--t-accent); margin-bottom: 6px; }
.habl { font-size: .92em; line-height: 1.4; padding: 3px 0; overflow-wrap: break-word; }
.habl + .habl { border-top: 1px solid var(--t-line); padding-top: 6px; margin-top: 3px; }
.habl.late { color: #8fe3dc; font-weight: 600; }
.habl.sched { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px; }
.habl.sched > span { flex: 1 1 12em; min-width: 0; }
.habuse { min-height: 44px; }
.badge.hab .nw { white-space: nowrap; }
.banner { background: rgba(242,184,75,.14); color: var(--t-warn); }
button.primary { background: linear-gradient(135deg, #3fc8c0, #3a9fd8); color: #04161c; box-shadow: 0 2px 10px rgba(0,0,0,.35); }
button.primary.alt { background: rgba(124,196,255,.08); color: #bfe6ee; border: 1px solid rgba(124,196,255,.28); box-shadow: none; }
.qb { background: rgba(124,196,255,.07); color: var(--t-ink); border: 1px solid var(--t-line); }
.qb:active { background: var(--t-accent); color: #04161c; }
.overlay { background: rgba(3,10,14,.7); backdrop-filter: blur(3px); }
.modal { background: linear-gradient(180deg, #11303f 0%, #0b1c26 100%); color: var(--t-ink); border: 1px solid #245065; border-radius: 18px; }
.mtitle { color: #bfe6ee; }
.msub { color: var(--t-soft); }
.x { color: var(--t-soft); }
select, input, textarea, .ask textarea { color-scheme: dark; background: #0a1820; color: var(--t-ink); border: 1px solid #4d7a8c; }
:host { --t-mute: var(--t-soft); }
.tile .tsub { color: #9dbfcc; }
.link.danger, .del.on { color: var(--t-late); border-color: var(--t-late); }
.del { color: var(--t-soft); }
.segb.on { background: var(--t-accent); color: #04161c; border-color: var(--t-accent); }
button:focus-visible, summary:focus-visible, .mtitle:focus-visible { outline: 2px solid var(--t-accent); outline-offset: 2px; }
.mtitle:focus { outline: none; }
select:focus, input:focus, textarea:focus { outline: none; border-color: var(--t-accent); }
.kv, .logline { border-bottom-color: rgba(124,196,255,.10); }
button.money, .money { background: linear-gradient(135deg, rgba(63,200,192,.10), rgba(124,196,255,.05)); border: 1px solid var(--t-line); color: var(--t-ink); }
.money .big { color: #e9fbff; }
.money .muted { color: #a9c8d3; }
.pos { color: var(--t-ok); } .neg { color: var(--t-late); } .warnc { color: var(--t-warn); }
.insights { margin: 4px 0 6px; } .insight { font-size: .92em; line-height: 1.35; padding: 6px 9px; margin: 4px 0; border-radius: 10px; background: color-mix(in srgb, var(--t-accent, #4fd1c5) 12%, transparent); }
.answer, .notes { background: rgba(124,196,255,.06); border: 1px solid var(--t-line); }
.link { color: var(--t-sky); }
.seg.wrap { flex-wrap: wrap; margin-top: 8px; }
.seg.wrap .segb { flex: 0 1 auto; padding: 6px 10px; background: rgba(124,196,255,.06); color: var(--t-ink); border-color: var(--t-line); }
.seg.wrap .segb.on { background: var(--t-accent); color: #04161c; border-color: var(--t-accent); }
.wchart2 { height: 90px; background: rgba(124,196,255,.05); }
.inputs .tlab { display: block; margin: 0; }
.inputs .tlname { display: block; font-size: .8em; opacity: .75; margin: 0 0 2px 2px; }
.inputs { display: grid; grid-template-columns: repeat(auto-fill, minmax(max(130px, 14ch), 1fr)); gap: 8px; margin: 6px 0; }
.suplist { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.suprow { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid var(--t-line); border-radius: 12px; background: rgba(124,196,255,.04); }
.supinfo { flex: 1; text-align: left; background: none; border: 0; color: inherit; font: inherit; cursor: pointer; padding: 0; }
.suprow .qb { min-height: 40px; min-width: 44px; padding: 6px 10px; }
.logedit { border-color: var(--t-accent); }
/* tank size: a number with its unit, and three dimensions with theirs, on one line */
.inu { display: flex; gap: 6px; }
.inu input { flex: 1 1 auto; min-width: 0; }
.inu select, .dims select { flex: 0 0 auto; width: auto; }
.dims { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) auto; gap: 6px; }
.dims input { min-width: 0; }
/* phone layout: nothing spills out of a popup, small popups use the same text sizes as the tank popup */
.modal.small { font-size: 1em; }
.modal.small .kv .small { font-size: .86em; }
/* quick buttons: words wrap whole ("Dosed", never "Dose/d"); a long name stops at 2 lines with …; every button in a row the same height */
.quick { grid-auto-rows: 1fr; }
.quick .qb { white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: manual; line-height: 1.25; }
.quick .qb .qbt { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
.quick.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.qwc { display: inline-block; }
/* (First Five Minutes: at the biggest text sizes three-across has no room for "Water Change": one per row, on one line) */
@container (max-width: 24ch) { .quick.three { grid-template-columns: minmax(0, 1fr); } .quick.three .qb { padding: 10px 8px; } }
.tstat.quiet { font-weight: 500; opacity: .7; }
/* photos */
.phrow { display: flex; align-items: center; gap: 8px; margin: 6px 0; flex-wrap: wrap; }
.phbanner { flex: 1 1 100%; max-height: 180px; overflow: hidden; border-radius: 12px; cursor: pointer; }
.phbanner[hidden] { display: none; }
.phbanner img { width: 100%; max-height: 180px; object-fit: cover; display: block; }
.phbtn { min-width: 36px; min-height: 36px; border: 1px solid var(--divider-color); border-radius: 18px; background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; cursor: pointer; padding: 0 10px; }
.phthumb:empty { display: none; }
.plrw { display: flex; align-items: center; gap: 6px; }
.plrw > .plrow { flex: 1 1 auto; min-width: 0; }
.plrw > .phthumb:not(:empty) { margin: 0 0 6px 0; width: 36px; height: 36px; flex: 0 0 auto; }
.phthumb:not(.phbanner) { display: inline-block; width: 28px; height: 28px; border-radius: 50%; overflow: hidden; vertical-align: middle; margin-right: 6px; cursor: pointer; }
.phthumb:not(.phbanner) img { width: 100%; height: 100%; object-fit: cover; display: block; }
.phv { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 99999; background: rgba(0,0,0,.92); color: #fff; display: flex; flex-direction: column; outline: none; box-sizing: border-box; padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px); }
.phv .pvbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 14px; }
.phv .pvbar button { min-width: 44px; min-height: 44px; border: 1px solid rgba(255,255,255,.4); border-radius: 22px; background: transparent; color: #fff; font: inherit; font-size: 1.1em; cursor: pointer; padding: 0 14px; }
.phv .pvbar button.danger { background: #b3261e; border-color: #b3261e; }
.phv .pvbar button:disabled { opacity: .3; }
.phv .pvimg { flex: 1 1 auto; min-height: 0; display: flex; align-items: center; justify-content: center; }
.phv .pvimg img { max-width: 100%; max-height: 100%; object-fit: contain; }
details.graph { margin-top: 8px; }
details.graph > summary { cursor: pointer; color: var(--t-mute, var(--secondary-text-color)); font-size: .9em; padding: 6px 0; }
.kv > span:first-child { flex: 1 1 25%; white-space: normal; overflow-wrap: anywhere; }
/* a livestock row: the photo, then the name as one block, so a long name's next lines line up under its first line;
   the count and 📷 stay at the top right */
.kv.lsrow { align-items: flex-start; }
.kv.lsrow { flex-wrap: wrap; row-gap: 2px; }
.kv.lsrow > .lsname { flex: 1 1 12em; min-width: 0; }
.lsname { display: flex; align-items: flex-start; gap: 6px; }
.lsname > .phthumb:not(.phbanner) { flex: 0 0 auto; margin: 0; }
/* (no photo yet: no space for one, or the name's first line would start further in than the next) */
.lsname > .phthumb:empty { display: none; }
.kv .lsname, .kv .lsname > .lsn { text-align: left; }
.lsname > .lsn { min-width: 0; overflow-wrap: break-word; }
/* level with the 📷 button (40px tall): the name's first line, the photo and the count all centred on it */
.kv.lsrow .phbtn { vertical-align: middle; }
.kv.lsrow:has(.phbtn) .lsn { padding-top: calc((40px - 1.4em) / 2); }
.kv.lsrow:has(.phbtn) .lsname > .phthumb:not(:empty) { margin-top: 6px; }
.infob { font: inherit; font-size: .95em; line-height: 1; min-width: 32px; min-height: 32px; margin-left: 4px; padding: 0; border: 0; background: none; color: var(--t-soft, var(--secondary-text-color)); cursor: pointer; vertical-align: middle; letter-spacing: 0; text-transform: none; }
.lsgone { display: block; min-height: 36px; padding: 4px 0; margin-top: 2px; }
.kv > span:last-child { flex: 0 1 auto; max-width: 75%; margin-left: auto; }
.kv span span { white-space: normal; }
.kv .badge, .pos, .neg { white-space: nowrap; }
.kv select { max-width: 100%; }
.supinfo { min-width: 0; overflow-wrap: anywhere; }
.badge, .notes, .answer, .first, .muted { overflow-wrap: anywhere; }
@media (max-width: 480px) { .kv { flex-wrap: wrap; row-gap: 2px; } .kv > span:first-child { flex-basis: 30%; } .kv > span:last-child { max-width: 100%; } }
@media (min-width: 481px) { .kv > span:first-child { flex: 0 1 auto; max-width: 60%; } .kv > span:last-child { flex: 1 1 0; max-width: none; } }
/* Edit Tank rows go to two lines when the popup is narrow for its text size (a small phone, or large text on any phone) */
.modal { container-type: inline-size; }
@container (max-width: 40ch) {
  .erow[data-row="ls"] { grid-template-columns: minmax(0, 1fr) calc(6ch + 26px) 44px; }
  .erow[data-row="wp"], .erow[data-row="dose"] { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 40px; }
  .erow[data-row="gear"] { grid-template-columns: minmax(0, 1fr) calc(3ch + 26px) 40px; }
  .erow[data-row="gear"] > :first-child, .erow[data-row="wp"] > :first-child, .erow[data-row="dose"] > :first-child { grid-column: 1 / 3; grid-row: 1; }
  .erow[data-row="gear"] > :nth-child(3), .erow[data-row="wp"] > :nth-child(3), .erow[data-row="dose"] > :nth-child(3) { grid-column: 2 / -1; }
  .erow > .rx { grid-column: 3; grid-row: 1; }
  .erow.rhead:not([data-row="ls"]) > :nth-child(2) { grid-column: 1; grid-row: 2; }
  .erow.rhead:not([data-row="ls"]) > :nth-child(3) { grid-column: 2 / -1; grid-row: 2; }
  .erow .cust { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .erows > .erow:not([data-row="ls"]) { padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid var(--t-line); }
}
/* very narrow for the text size (large text on a small phone): a livestock row's name gets the whole line, its count goes under it */
@container (max-width: 26ch) {
  .erow[data-row="ls"] { grid-template-columns: minmax(0, 1fr) 44px; }
  .erow[data-row="ls"] > :first-child { grid-column: 1; grid-row: 1; }
  .erow[data-row="ls"] > :nth-child(2) { grid-column: 1; grid-row: 2; max-width: calc(8ch + 26px); }
  .erow[data-row="ls"] > .rx { grid-column: 2; grid-row: 1; }
}
/* too narrow for Kind and Clean Every side by side: each gets its own line so "Wavemaker" shows in full */
@container (max-width: calc(13ch + 116px)) {
  .erow[data-row="gear"] > :nth-child(2), .erow[data-row="gear"] > :nth-child(3) { grid-column: 1 / -1; }
  .erow[data-row="gear"] > :nth-child(3) { grid-row: 3; }
  .erow.rhead[data-row="gear"] > :nth-child(2) { grid-column: 1 / -1; grid-row: 2; }
  .erow.rhead[data-row="gear"] > :nth-child(3) { grid-column: 1 / -1; grid-row: 3; }
}
@media (pointer: coarse) { .segb, .day span { min-height: 40px; } .day span { box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; } .dym button { min-height: 44px; } }

/* tap targets at least ~40px (layout check, Dec 18) */
.lbtns .del { min-width: 40px; min-height: 40px; }
.foot button, .foot .link { min-height: 44px; padding-top: 6px; padding-bottom: 6px; }
button[data-gear], #moneypro, #f_catchg { min-height: 40px; }
details > summary { padding: 10px 0; }
.mhead .x { min-width: 40px; min-height: 40px; }
/* final review (test121): names wrap at word boundaries (overflow-wrap: break-word breaks a word only when it can't fit a line) */
.tname, .tsub, .tstat, .kv > span, .kv > span:first-child, .lsname > .lsn, .mtitle, .msub, .badge { overflow-wrap: break-word; word-break: normal; }
/* large text on a phone (a popup under 30 characters wide): a row's label takes the whole line and its value goes under it,
   so a long name wraps between words instead of being squeezed into a few letters */
@container (max-width: 30ch) { .mhead { flex-wrap: wrap; row-gap: 6px; } .mhead > .mtitle { flex: 1 1 calc(100% - 64px); } .mhead > .x { order: 2; } .mhead > .edtop { order: 3; margin-left: 0; } }
@container (max-width: 30ch) { .kv { flex-wrap: wrap; } .kv > span:first-child { flex: 1 1 100%; max-width: none; } .kv > span:last-child { margin-left: auto; max-width: 100%; } }
/* tap targets at least 44px (the look kept: a photo button's hit area reaches past its edge) */
.mhead .x { min-width: 44px; min-height: 44px; }
.infob { min-width: 44px; min-height: 44px; margin-top: -6px; margin-bottom: -6px; }
.rx, .lbtns .del { min-width: 44px; min-height: 44px; }
.phbtn { position: relative; }
.phbtn::after { content: ""; position: absolute; top: -4px; right: -4px; bottom: -4px; left: -4px; }
#gotanks, #clearsamples { min-height: 44px; }
/* a livestock count level with its name (both centred on the 📷 button's line) */
.kv.lsrow .lscnt:has(.phbtn) { display: inline-flex; align-items: center; gap: 4px; min-height: 40px; }
/* the header's "📦 N On Order" opens them in Money */
.head .big .hdord { font: inherit; color: inherit; padding: 0; margin: 0; min-height: 0; background: none; border: 0; cursor: pointer; text-decoration: underline dotted; text-underline-offset: 3px; text-align: left; }
/* water test graph: its highest and lowest values on the left edge */
.wcwrap { position: relative; }
.wcax.r { left: auto; right: 2px; color: var(--t-warn); }
.wkey { display: flex; flex-wrap: wrap; gap: 2px 12px; margin: 4px 0 2px; color: var(--t-soft); }
.wkey span { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.wkey i { display: inline-block; width: 16px; height: 0; border-top: 2px solid var(--t-accent); font-style: normal; }
.wkey i.wk2 { border-top: 2px dashed var(--t-warn); } .wkey i.wk3 { border-top: 2px dashed var(--t-sky, #7cc4ff); }
.wkey i.wk4 { width: auto; height: auto; border: 0; font-size: .8em; }
.wovrow { margin-top: 8px; } .wovrow .seg { margin-top: 4px; }
.wcax { position: absolute; left: 2px; transform: translateY(-50%); font-size: .7em; line-height: 1.2; padding: 0 3px; border-radius: 4px; background: rgba(11,28,38,.7); color: var(--t-soft); pointer-events: none; }
/* an entry opened from Search: flashed once where it is */
.logedit.hiflash { animation: hiflash 1.6s ease-out 1; }
@keyframes hiflash { 0% { box-shadow: 0 0 0 3px var(--t-accent); } 100% { box-shadow: 0 0 0 0 transparent; } }
@media (prefers-reduced-motion: reduce) { .logedit.hiflash { animation: none; outline: 2px solid var(--t-accent); } }
/* species guide: care card, matches, tips, the Edit Tank species line and Suggested Targets */
/* a chip is a small pill inside a 44px tap area */
.spchip { font: inherit; font-size: .8em; font-weight: 600; padding: 0; margin: -4px 0 -4px; min-height: 44px; max-width: 100%; display: inline-flex; align-items: center; justify-content: flex-start; border: 0; background: none; color: var(--t-accent); cursor: pointer; text-align: left; }
.spchip > span { display: inline-block; max-width: 100%; box-sizing: border-box; padding: 4px 11px; border-radius: 999px; border: 1px solid var(--t-line); background: rgba(63,200,192,.10); overflow-wrap: break-word; line-height: 1.3; text-align: left; }
.kv .spchip > span:last-child { text-align: left; } /* (not the row's right-aligned value: "ⓘ Leopard / Ctenopoma" wraps from the left) */
.spchip.spsug { color: var(--t-sky); }
.spchip.spsug > span { background: transparent; border-style: dashed; }
.spchip[aria-expanded="true"] > span { border-color: var(--t-accent); }
.spcard { border: 1px solid var(--t-accent); border-radius: 12px; padding: 10px 12px; margin: 10px 0; background: linear-gradient(180deg, rgba(63,200,192,.07), transparent 70%); }
.spcard i { font-style: italic; }
.spnote { margin: 8px 0 6px; line-height: 1.4; }
.spgrid { margin: 4px 0 8px; }
.spbox { border: 1px solid var(--t-line); border-radius: 12px; padding: 8px 12px; margin: 10px 0 4px; background: rgba(124,196,255,.04); }
.sphead { font-weight: 600; font-size: .85em; letter-spacing: .04em; text-transform: uppercase; color: var(--t-soft); margin-bottom: 4px; }
.sptip { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 2px 0; line-height: 1.35; overflow-wrap: break-word; }
.sptip + .sptip { border-top: 1px solid var(--t-line); }
.sptip .rx { flex: none; background: none; border: 0; color: var(--t-soft); font: inherit; cursor: pointer; }
.spoff { display: block; color: var(--t-soft); }
.spbtn { text-align: left; font-weight: 600; min-height: 44px; }
.sprow { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px; padding: 6px 0; border-top: 1px solid var(--t-line); }
.spacts { display: inline-flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.spacts .qb.small, .spacts .primary.small { min-height: 40px; padding: 6px 12px; }
#spyesall { margin: 6px 0 2px; min-height: 40px; }
.erow[data-row="ls"] > .spline { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: -2px; }
.erow[data-row="ls"] > .spline:empty { display: none; }
.spline .link.small { min-height: 44px; padding: 0 2px; }
.sppick { flex: 1 1 100%; border: 1px solid var(--t-accent); border-radius: 12px; padding: 8px; margin: 2px 0 6px; }
.sppick .spres { display: flex; flex-direction: column; gap: 4px; margin: 6px 0; }
.spopt { font: inherit; text-align: left; padding: 8px 10px; min-height: 44px; border-radius: 10px; border: 1px solid var(--t-line); background: rgba(124,196,255,.05); color: var(--t-ink); cursor: pointer; overflow-wrap: break-word; }
.spopt.on { border-color: var(--t-accent); background: rgba(63,200,192,.14); }
.spsec { border: 1px solid var(--t-line); border-radius: 12px; padding: 8px 12px; background: rgba(63,200,192,.05); }
.sptg { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; padding: 6px 0; border-bottom: 1px solid var(--t-line); }
.sptg .sptk { flex: 0 0 4.6em; color: var(--t-soft); }
.sptg b { color: var(--t-accent); }
.spconf { margin: 6px 0 2px; line-height: 1.35; }
.spuse { margin-top: 8px; min-height: 44px; padding: 0 18px; }
/* plant guide: care card chips, the Edit Tank plant line and the tank's light for plants */
.pgcard { background: linear-gradient(180deg, rgba(69,207,156,.09), transparent 70%); border-color: var(--t-ok); }
.pgchips { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 2px; }
.pgc { display: inline-block; padding: 3px 10px; border-radius: 999px; border: 1px solid var(--t-line); background: rgba(69,207,156,.10); font-size: .8em; font-weight: 600; line-height: 1.4; }
.plhist .pgcard { margin: 10px 0 2px; }
.pgkeep { margin: 2px 0 2px; }
.pgline { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: 2px 0 4px; }
.pgline:empty { display: none; }
.pgline .link.small { min-height: 44px; padding: 0 2px; }
.pglight { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin: 2px 0 8px; }
.pglight .pgll { color: var(--t-soft); font-size: .9em; }
.pglight .seg { margin: 0; }
.actlist { display: flex; flex-direction: column; gap: 6px; margin: 8px 0; }
.actrow { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; padding: 8px 12px; border: 1px solid var(--t-line); border-radius: 12px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.actrow.on { border-color: var(--t-accent); background: rgba(95,224,208,.08); }
.actrow[disabled] { opacity: .5; cursor: default; }
.actbox { width: 22px; height: 22px; border-radius: 6px; border: 2px solid var(--t-soft); display: inline-flex; align-items: center; justify-content: center; flex: none; font-weight: 700; }
.actrow.on .actbox { background: var(--t-accent); border-color: var(--t-accent); color: #04161c; }
.actn { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.lbtns2 { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; } .lbtns2 > button { flex: 1 1 auto; min-height: 48px; }
.pausedacts { display: flex; flex-wrap: wrap; gap: 8px; } .pausedacts > button { flex: 1 1 auto; }
.ptag { display: inline-flex; align-items: center; min-height: 22px; padding: 0 8px; border-radius: 11px; background: rgba(242,177,76,.15); color: var(--t-warn, #f2b14c); font-size: .8em; font-weight: 600; }
`;

// ---- Onboarding (tests 300-309): the welcome screen, the guided first tank (Set Up My First Tank), the short tour after it,
// the sample tank's badge and banner, and the one-button fixes on empty states. Only the app turns the guided welcome on
// (config `guided: true`); the dashboard keeps its plain welcome. Kept in one block, apart from the rest of the card. ----
// the sample tank while it is still the sample: renamed away from "Sample: …" it is the person's own (Clear Samples then
// keeps it and takes only the made-up entries, as with the older sample tanks)
// The app's "Logged:" toast says each thing once, kind first: today's date is left out (another day's stays), the
// tank is left out when the item has its name ("Blue Dreams" shrimp in the Blue Dreams tank), and a count goes in front
// of its item: "2026-12-23 · Blue Dreams · Sale · Blue Dreams · 8 · $20" -> "Sale · 8 Blue Dreams · $20".
function shortLogged(msg, today) {
  const m = /^(✅ Logged: )(\d{4}-\d{2}-\d{2}) · ([^·]+?) · ([^·]+?)((?: · [^·]*)*)$/.exec(String(msg || ""));
  if (!m) return msg;
  const [, head, date, tank, kind, tail] = m;
  const rest = tail ? tail.split(" · ").slice(1) : [];
  const plain = (x) => x && !/^[\d.,]+%?$|^[−-]?\$|^\d{4}-/.test(x);
  let lead = [kind === "Expense" ? "Purchase" : kind]; // (stored as Expense; people say Purchase)
  if (date !== today) lead.unshift(date);
  if (tank !== "General" && !(plain(rest[0]) && rest[0].trim().toLowerCase() === tank.trim().toLowerCase())) lead.push(tank); // (General: no tank)
  if (plain(rest[0]) && /^\d+$/.test(rest[1] || "")) rest.splice(0, 2, `${rest[1]} ${rest[0]}`);
  return head + lead.concat(rest).join(" · ");
}
function isKitT(t) { return !!(t && t.sampleKit) && /^Sample: /.test(String(t.name != null ? t.name : t.summary || "")); }
// What lives in it: [key, label, group, water preset (WPRESETS), suggested water change days]
const ONB_KINDS = [
  ["community", "Community Fish", "Fish", "tropical", 7],
  ["planted", "Planted", "Fish", "planted", 7],
  ["shrimp", "Shrimp", "Shrimp", "neo", 14],
  ["betta", "Betta", "Fish", "tropical", 7],
  ["goldfish", "Goldfish", "Fish", "coldwater", 7],
  ["cichlid", "African Cichlids", "Fish", "rift", 7],
  ["livebearer", "Guppies & Livebearers", "Fish", "livebearer", 7],
  ["soft", "Discus & Soft Water", "Fish", "soft", 7],
  ["crystal", "Crystal Shrimp", "Shrimp", "caridina", 14],
  ["axolotl", "Axolotl", "Amphibian", "axolotl", 7],
  ["brackish", "Brackish", "Fish", "brackish", 14],
  ["saltwater", "Saltwater", "Fish", "marine", 14],
];
const ONB_SIZES = [5, 10, 20, 29, 40, 55, 75];
const ONB_WC = [[7, "Every Week"], [14, "Every 2 Weeks"], [30, "Every Month"], [0, "No Reminders"]];
const ONB_STEPS = 3; // name, what lives in it, size and water changes (then the Ready screen)
// the tour after the first tank: [selector of the real button (null: no button), title, text]
const ONB_TOUR = [
  // (the app's Water Change tile first, R12: its menu has the %s; the dashboard's 30% button otherwise)
  ['[data-qjob="wc"], [data-wc="30"]', "One-Tap Water Change", "Changed water today? Tap 💧 Water Change and pick 30% (or 10% / 50%) to log it. Every entry has Undo, and the next reminder counts from today."],
  ["[data-test]", "Log A Water Test", "Tap 📊 Test and type what your test kit shows. Anything outside this tank's targets is flagged."],
  [null, "Add The Home Screen Widget", (window.SiphonIOS && window.SiphonIOS.widgetTip) || "Long-press an empty spot on your home screen, tap Widgets and drag Siphon out: it shows what's due today, at a glance."],
];
const onbKind = (k) => ONB_KINDS.find((x) => x[0] === k) || null;
const onbPreset = (k) => WPRESETS.find((x) => x[0] === k) || null;
// "pH 6.5–7.5 · 75–80°F": the two values people know, from the preset
const onbRange = (key) => {
  const p = presetParams(key), ph = p.find((x) => x.k === "ph"), tp = p.find((x) => x.k === "temp"), sg = p.find((x) => x.k === "sg");
  return [ph ? `pH ${rangeTxt(ph)}` : "", sg && !ph ? `SG ${rangeTxt(sg)}` : "", tp ? `${rangeTxt(tp)}${wpUnit(tp)}` : ""].filter(Boolean).join(" · ");
};
const ONB_CSS = `
.onbw { padding: 22px 16px 18px; background: radial-gradient(120% 90% at 50% 0%, rgba(63,200,192,.14), transparent 70%); }
.onbw .big { font-size: 1.45em; }
.onbw .onblead { margin: 8px auto 16px; max-width: 34ch; line-height: 1.45; }
.onbw .onbtime { margin-top: 6px; }
.onbw .onbor { display: flex; align-items: center; gap: 10px; margin: 16px 0 10px; color: var(--t-soft); font-size: .85em; }
.onbw .onbor::before, .onbw .onbor::after { content: ""; flex: 1; border-top: 1px solid var(--t-line); }
.onbw .onblinks { display: flex; flex-direction: column; align-items: center; gap: 2px; margin-top: 12px; }
.onbw .onblinks .link { min-height: 44px; }
.onbmodal { max-width: 460px; }
.onbstep { display: flex; align-items: center; gap: 8px; margin: -2px 0 12px; color: var(--t-soft); font-size: .85em; }
.onbdots { display: inline-flex; gap: 5px; }
.onbdots i { width: 22px; height: 4px; border-radius: 2px; background: var(--t-line); }
.onbdots i.on { background: var(--t-accent); }
.onbq { font-size: 1.15em; font-weight: 700; margin: 2px 0 4px; }
.onbhint { margin-bottom: 10px; }
.onbchips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 8px 0 4px; }
.onbchips.sizes { grid-template-columns: repeat(4, minmax(0, 1fr)); }
@container (max-width: 24ch) { .onbchips { grid-template-columns: minmax(0, 1fr); } .onbchips.sizes { grid-template-columns: repeat(2, minmax(0, 1fr)); } } /* (big text: no words broken in half) */
.onbchip { text-align: left; padding: 10px 12px; min-height: 52px; border-radius: 12px; border: 1px solid rgba(124,196,255,.22); background: rgba(124,196,255,.06); color: var(--t-ink); font: inherit; cursor: pointer; overflow-wrap: break-word; }
.onbchips.sizes .onbchip { text-align: center; min-height: 44px; padding: 8px 4px; }
.onbchip b { display: block; font-weight: 600; }
.onbchip span { display: block; font-size: .78em; color: var(--t-soft); margin-top: 2px; }
.onbchip.on { border-color: var(--t-accent); background: rgba(63,200,192,.16); box-shadow: inset 0 0 0 1px var(--t-accent); }
.onbchip.on span { color: var(--t-ink); }
.onbspres { display: flex; flex-direction: column; gap: 4px; margin-top: 6px; }
.onbspr { text-align: left; min-height: 44px; padding: 8px 12px; border-radius: 10px; border: 1px solid rgba(124,196,255,.18); background: rgba(124,196,255,.05); color: var(--t-ink); font: inherit; cursor: pointer; }
.onbspr span { color: var(--t-soft); font-size: .8em; font-style: italic; }
.onbtags { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 4px; }
.onbtag { min-height: 36px; padding: 6px 10px; border-radius: 18px; border: 1px solid var(--t-accent); background: rgba(63,200,192,.14); color: var(--t-ink); font: inherit; cursor: pointer; }
.onbsize { display: flex; gap: 8px; align-items: center; margin-top: 8px; }
.onbsize input { flex: 1; min-width: 0; margin: 0; }
.onbsize select { width: auto; margin: 0; }
.onbnav { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 16px; }
.onbnav .grow { flex: 1; }
.onbnav button { min-height: 44px; white-space: nowrap; }
.onbnav .link { padding: 0 6px; }
.onbnav .primary { min-width: 96px; }
.onbdone .onbnav button { white-space: normal; }
.onbdone { text-align: center; }
.onbdone .onbcheck { width: 52px; height: 52px; margin: 2px auto 8px; border-radius: 50%; display: grid; place-items: center; font-size: 1.5em; background: rgba(69,207,156,.16); color: var(--t-ok); }
.onbsum { text-align: left; margin: 12px 0 4px; border: 1px solid var(--t-line); border-radius: 12px; padding: 4px 12px; }
.onbsum .kv { padding: 8px 0; }
.onbsum .kv + .kv { border-top: 1px solid var(--t-line); }
.onbdone .onbnav { flex-direction: column; align-items: stretch; }
.onbsample { display: flex; align-items: center; justify-content: space-between; gap: 8px 12px; flex-wrap: wrap; background: rgba(124,196,255,.1); color: var(--t-ink); border: 1px solid rgba(124,196,255,.28); font-weight: 400; }
.onbsample b { color: var(--t-sky); }
#removesample, #keepsample { min-height: 44px; }
.onbsure { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.onbsample { margin-bottom: 10px; }
.badge.onbbadge { background: rgba(124,196,255,.16); color: var(--t-sky); font-weight: 600; letter-spacing: .02em; }
.onbempty { display: flex; align-items: center; justify-content: space-between; gap: 6px 10px; flex-wrap: wrap; padding: 8px 0 4px; }
.onbempty > span { color: var(--t-soft); font-size: .9em; }
.onbempty button { min-height: 40px; }
.coachring { position: fixed; z-index: 1000; border-radius: 12px; box-shadow: 0 0 0 3px var(--t-accent), 0 0 0 9999px rgba(2,10,14,.62); pointer-events: none; transition: all .2s ease; }
.coachdim { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 1000; background: rgba(2,10,14,.62); pointer-events: none; }
.coachbub { position: fixed; z-index: 1001; left: 12px; right: 12px; max-width: 420px; margin: 0 auto; padding: 14px 14px 10px; border-radius: 14px; background: #0f2a36; border: 1px solid rgba(124,196,255,.3); color: var(--t-ink); box-shadow: 0 10px 30px rgba(0,0,0,.45); }
.coachbub .coachstep { font-size: .8em; color: var(--t-soft); }
.coachbub .coachtitle { font-weight: 700; font-size: 1.05em; margin: 2px 0 4px; }
.coachbub .coachtext { line-height: 1.4; }
.coachbub .onbnav { margin-top: 10px; }
@media (prefers-reduced-motion: reduce) { .coachring { transition: none; } }
.head.onbfresh { margin-bottom: 10px; }
.onbpickh { margin: 10px 0 2px; }
.onbpicks { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 10px; }
.onbpick { min-height: 40px; padding: 6px 12px; border-radius: 20px; border: 1px solid rgba(124,196,255,.28); background: rgba(124,196,255,.07); color: var(--t-ink); font: inherit; font-size: .92em; cursor: pointer; text-align: left; }
.onbpick span { color: var(--t-accent); font-weight: 700; }
.onbls { display: flex; flex-direction: column; gap: 6px; margin: 6px 0 6px; }
.onblsr { display: flex; align-items: center; gap: 8px; padding: 4px 4px 4px 12px; border-radius: 12px; border: 1px solid var(--t-accent); background: rgba(63,200,192,.1); }
.onblsn { flex: 1 1 auto; min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
.onblsr .onbcnt { flex: 0 0 auto; width: 7.5em; max-width: 42%; margin: 0; text-align: center; }
.onblsx { flex: 0 0 auto; min-width: 40px; min-height: 40px; border: 0; background: transparent; color: var(--t-soft); font: inherit; cursor: pointer; border-radius: 10px; }
.onbdone { position: relative; }
.onbdone .onbkick { font-size: .85em; font-weight: 600; color: var(--t-accent); letter-spacing: .02em; margin-bottom: 2px; }
.onbcele { position: absolute; left: 0; right: 0; top: 0; height: 130px; pointer-events: none; overflow: hidden; }
.onbcele i { position: absolute; bottom: 10px; width: 9px; height: 9px; border-radius: 50%; border: 1.5px solid rgba(124,196,255,.75); background: rgba(124,196,255,.12); opacity: 0; animation: onbbub 1.7s ease-out forwards; }
.onbcele i:nth-child(1) { left: 22%; animation-delay: .05s; } .onbcele i:nth-child(2) { left: 31%; width: 6px; height: 6px; animation-delay: .35s; }
.onbcele i:nth-child(3) { left: 40%; width: 12px; height: 12px; animation-delay: .15s; } .onbcele i:nth-child(4) { left: 47%; width: 7px; height: 7px; animation-delay: .5s; }
.onbcele i:nth-child(5) { left: 56%; animation-delay: .25s; } .onbcele i:nth-child(6) { left: 63%; width: 11px; height: 11px; animation-delay: .6s; }
.onbcele i:nth-child(7) { left: 71%; width: 6px; height: 6px; animation-delay: .1s; } .onbcele i:nth-child(8) { left: 78%; animation-delay: .4s; }
@keyframes onbbub { 0% { transform: translateY(0) scale(.6); opacity: 0; } 15% { opacity: .95; } 100% { transform: translateY(-120px) scale(1.15); opacity: 0; } }
.onbdone.first .onbcheck { animation: onbpop .55s cubic-bezier(.2, 1.5, .4, 1) both; box-shadow: 0 0 0 0 rgba(69,207,156,.35); }
@keyframes onbpop { 0% { transform: scale(.4); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
.coachbub { box-sizing: border-box; display: flex; flex-direction: column; }
.coachbub .coachbody { flex: 1 1 auto; min-height: 0; overflow-y: auto; }
.coachbub .onbnav { flex: 0 0 auto; }
.coachceleb { margin: -2px 0 8px; padding: 6px 10px; border-radius: 10px; background: rgba(69,207,156,.14); border: 1px solid rgba(69,207,156,.35); font-size: .9em; line-height: 1.35; animation: onbdrop .35s cubic-bezier(.2, 1.2, .4, 1) both; }
.onbceleb { position: fixed; z-index: 1002; left: 12px; right: 12px; top: calc(14px + env(safe-area-inset-top, 0px)); max-width: 420px; margin: 0 auto; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 16px; border: 1px solid rgba(69,207,156,.45); background: linear-gradient(135deg, #10343a, #0f2a36); color: var(--t-ink); font: inherit; text-align: left; cursor: pointer; box-shadow: 0 12px 30px rgba(0,0,0,.45); overflow: hidden; animation: onbdrop .35s cubic-bezier(.2, 1.2, .4, 1) both; }
.onbcelei { font-size: 1.6em; line-height: 1; }
.onbcelet { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.onbcelet span { font-size: .88em; color: var(--t-soft); }
.onbceleb .onbcele { height: 100%; }
@keyframes onbdrop { 0% { transform: translateY(-24px); opacity: 0; } 100% { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .onbcele { display: none; } .onbdone.first .onbcheck, .onbceleb, .coachceleb { animation: none; } }
`;
Object.assign(FishRoomCard.prototype, {
  _onbOn() { return !!(this._config && this._config.guided); },
  // the empty main page: what to do first
  _welcomeHtml() {
    const c = this._config || {}, title = esc(c.title || "Fish Room");
    if (!this._onbOn()) return `<div class="first"><div class="big">Welcome To ${title}</div><div class="muted" style="margin:6px 0 12px">Add a tank to start logging water changes, tests, feeding, livestock and spending.${window.ARC_DEVICE_DATES ? " Everything is saved on this phone." : ""}</div><button class="primary wide" id="firsttank">➕ Add Your First Tank</button>${c.samples ? `<button class="primary alt wide" id="trysamples" style="margin-top:8px">🐟 Try Sample Tanks</button>` : ""}${c.restore ? `<button class="primary alt wide" id="restorebtn" style="margin-top:8px">Moving From Another Phone? Restore A Backup</button>` : ""}</div>`;
    // (an "Import From A Spreadsheet" entry goes under Restore once the import work gives the app a `siphon-import` event: config `import: true`)
    return `<div class="first onbw"><div class="big">Welcome To ${esc((this._config && this._config.title) || "Fish Room")}</div>
      <div class="muted onblead">Water changes, tests, livestock and spending for every tank, with reminders when something's due.${window.ARC_DEVICE_DATES ? " Everything stays on this phone." : ""}</div>
      <button class="primary wide" id="guidestart">Set Up My First Tank</button>
      <div class="muted small onbtime">About A Minute · Skip Any Step</div>
      ${c.samples ? `<div class="onbor">Or</div><button class="primary alt wide" id="sampletank">🔍 Explore With A Sample Tank</button>` : ""}
      <div class="onblinks"><button class="link" id="firsttank">Use The Full Tank Form</button>${c.restore ? `<button class="link" id="restorebtn">Have A Backup? Restore It</button>` : ""}${c.import ? `<button class="link" id="importbtn">Import From A Spreadsheet</button>` : ""}</div></div>`;
  },
  // the sample tank (from the app's Explore With A Sample Tank) says what it is, with its one-tap Remove; once the person
  // has logged entries of their own on it, Remove asks first and says how many (Wording Sweep, test503)
  _sampleMine(tanks) {
    const ids = new Set(tanks.filter(isKitT).map((t) => String(t.id)));
    return this._items(F_LOG).filter((it) => { const d = parse(it.description); return d && ids.has(String(d.tankId)) && d.sample !== true; }).length;
  },
  _sampleKitBanner(tanks) {
    if (!tanks.some(isKitT)) { this._state.rmSample = 0; return ""; }
    const n = this._state.rmSample;
    if (n) return `<div class="banner onbsample" role="alertdialog" aria-label="Remove The Sample Tank?"><span>Remove the sample tank and the ${n} ${n === 1 ? "entry" : "entries"} you logged on it?</span><span class="onbsure"><button class="primary alt small" id="removesample" data-sure="1">🗑️ Remove</button><button class="link" id="keepsample">Keep It</button></span></div>`;
    return `<div class="banner onbsample"><span><b>Sample Tank</b> · Try anything on it: nothing in it is real, and it isn't in your Money.</span><button class="primary alt small" id="removesample">Remove Sample Tank</button></div>`;
  },
  _onbBadge(t) { return isKitT(t) ? `<div class="badge onbbadge">Sample</div>` : ""; },
  // an empty block: a friendly line and the one button that fills it
  _onbEmpty(line, btn) { return `<div class="onbempty"><span>${line}</span>${btn || ""}</div>`; },
  _onbGuideOpen() {
    const s = this._state;
    if (this._atTankLimit()) { Object.assign(s, { open: null, modal: "prolimit" }); this._render(); return; }
    Object.assign(s, { open: null, modal: "guide", gd: { step: 0, name: "", kind: "", vol: "", unit: "gal", wc: null } });
    this._render();
  },
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js)
  _guideHtml() {
    const s = this._state, g = s.gd || (s.gd = { step: 0, name: "", kind: "", vol: "", unit: "gal", wc: null });
    const busy = s.busy === "guide";
    const head = `<div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${g.done ? "You're All Set" : "Set Up Your Tank"}</div><button class="x" id="close" aria-label="Close">✕</button></div>`;
    const steps = g.done ? "" : `<div class="onbstep"><span class="onbdots" aria-hidden="true">${Array.from({ length: ONB_STEPS }, (_, k) => `<i class="${k <= g.step ? "on" : ""}"></i>`).join("")}</span><span>Step ${g.step + 1} Of ${ONB_STEPS}</span></div>`;
    const nav = (next, skip) => `<div class="onbnav">${g.step > 0 ? `<button class="link" id="gdback">‹ Back</button>` : ""}<span class="grow"></span>${skip ? `<button class="link" id="gdskip" ${busy ? "disabled" : ""}>${skip}</button>` : ""}<button class="primary" id="gdnext" ${busy ? "disabled" : ""}>${busy ? "Saving…" : next}</button></div>`;
    let body = "";
    if (g.done) {
      // (the water targets by the name picked: "Betta", never the preset's "Tropical Community" it shares ranges with; E3 #11)
      const d = g.done, k = onbKind(d.kind), pr = k && onbPreset(k[3]);
      const rows = [
        ["Water Targets", d.sp && d.sp.length && d.fish ? `From Your ${d.sp.length === 1 ? "Species" : `${d.sp.length} Species`}` : d.sp && d.sp.length ? `From Your ${d.sp.length === 1 ? "Species" : `${d.sp.length} Species`}<br><span class="muted small">${esc(d.sp.slice(0, 3).join(", "))}${d.sp.length > 3 ? ` +${d.sp.length - 3}` : ""}</span>` : pr ? `${esc(pr[1].includes(k[1]) ? pr[1] : k[1])}<br><span class="muted small">${esc(onbRange(k[3]))}</span>` : `<span class="muted">None (Add Them In ✏️ Edit)</span>`],
        ["Water Changes", d.wc ? `Every ${d.wc} Days` : `<span class="muted">No Reminders</span>`],
        ["Size", d.size ? esc(d.size) : `<span class="muted">Not Set</span>`],
      ];
      if (d.fish && d.fish.length) rows.unshift(["Livestock", `${esc(d.fish.slice(0, 3).join(", "))}${d.fish.length > 3 ? ` +${d.fish.length - 3}` : ""}`]);
      const tour = !this._onbTourSeen();
      body = `<div class="onbdone${d.first ? " first" : ""}">${d.first ? `<div class="onbcele" aria-hidden="true">${"<i></i>".repeat(8)}</div>` : ""}<div class="onbcheck" aria-hidden="true">✓</div>${d.first ? `<div class="onbkick">🎉 Your First Tank</div>` : ""}<div class="onbq">${esc(d.name)} Is Ready</div><div class="muted small">${tour ? "Next, a quick look at the buttons you'll use most." : "Open it to log your first water change or test."}</div>
        <div class="onbsum">${rows.map(([a, b]) => `<div class="kv"><span>${a}</span><span>${b}</span></div>`).join("")}</div>
        <div class="onbnav">${tour ? `<button class="primary wide" id="gddone">Show Me Around</button><button class="primary alt wide" id="gdanother">➕ Add Another Tank</button><button class="link" id="gdfinish">Done</button>` : `<button class="primary wide" id="gdfinish">Open ${esc(d.name)}</button><button class="primary alt wide" id="gdanother">➕ Add Another Tank</button>`}</div></div>`;
    } else if (g.step === 0) {
      body = `<div class="onbq" id="gdq">What Do You Call This Tank?</div><div class="muted small onbhint">Any name works, and you can change it later. Left blank, Siphon names it for you.</div>
        <label>Tank Name<input id="gd_name" value="${esc(g.name)}" placeholder="e.g. Living Room Tank" maxlength="200" autocomplete="off" enterkeyhint="next"></label>${nav("Next", "Skip")}`;
    } else if (g.step === 1) {
      const hook = this._gdSpHtml(); // the species guide's picker (when it is in the card)
      body = `<div class="onbq" id="gdq">What Lives In It?</div><div class="muted small onbhint">Sets this tank's water targets. Every value stays editable.</div>
        <div class="onbchips" role="group" aria-label="What Lives In It">${ONB_KINDS.map(([key, label, , pk]) => `<button type="button" class="onbchip${g.kind === key ? " on" : ""}" data-gdkind="${key}" aria-pressed="${g.kind === key}"><b>${esc(label)}</b><span>${esc(onbRange(pk))}</span></button>`).join("")}</div>${hook}${nav("Next", "Skip")}`;
    } else {
      const k = onbKind(g.kind), sug = k ? k[4] : 7, wc = g.wc == null ? sug : g.wc;
      body = `<div class="onbq" id="gdq">How Big Is It?</div>
        <div class="onbchips sizes" role="group" aria-label="Tank Size">${ONB_SIZES.map((n) => `<button type="button" class="onbchip${String(g.vol) === String(n) && g.unit === "gal" ? " on" : ""}" data-gdvol="${n}" aria-pressed="${String(g.vol) === String(n) && g.unit === "gal"}"><b>${n} gal</b></button>`).join("")}</div>
        <div class="onbsize"><input id="gd_vol" inputmode="decimal" value="${esc(g.vol)}" placeholder="Other Size" aria-label="Tank Size"><select id="gd_unit" aria-label="Unit">${VOL_UNITS.map((u) => `<option value="${u}" ${u === g.unit ? "selected" : ""}>${u}</option>`).join("")}</select></div>
        <div class="onbq" style="margin-top:16px">How Often Do You Change Water?</div><div class="muted small onbhint">${this._pro() ? "Siphon shows it on Today when it's due, and Phone Reminders can notify you." : "Siphon shows it on Today when it's due."}</div>
        <div class="onbchips" role="group" aria-label="Water Changes">${ONB_WC.map(([n, label]) => `<button type="button" class="onbchip${wc === n ? " on" : ""}" data-gdwc="${n}" aria-pressed="${wc === n}"><b>${label}</b>${n === sug ? "<span>Suggested</span>" : n === 0 ? "<span>Just Track</span>" : ""}</button>`).join("")}</div>${nav("Create Tank", g.vol || g.wc != null ? "" : "Skip And Create")}`;
    }
    return `<div class="overlay" id="ov"><div class="modal onbmodal" role="dialog" aria-modal="true" aria-labelledby="mtitle">${head}${steps}${body}</div></div>`;
  },
  // ---- step 2's species picker: the species guide (card.speciesSearch / suggestTargets / speciesInfo), when it's there ----
  _gdSpOn() { return typeof this.speciesSearch === "function" && typeof this.suggestTargets === "function" && !!this.speciesSearch("neon", 1).length; },
  _gdSpHtml() {
    if (!this._gdSpOn()) return "";
    const g = this._state.gd, sp = (g.sp || []).map((id) => this.speciesInfo(id)).filter(Boolean);
    const sug = sp.length ? this.suggestTargets(sp.map((x) => x.id)) : null;
    const picked = sp.length ? `${this._gdLsRows(sp)}${sug && sug.conflicts.length ? `<div class="small warnc">⚠️ ${esc(sug.conflicts[0])}</div>` : `<div class="muted small">Targets come from these species${g.kind ? ", the rest from the kind picked" : ""}.</div>`}` : "";
    return `<div class="onbq" style="margin-top:14px">Your Fish &amp; Shrimp (Optional)</div><div class="muted small onbhint">Tap what you keep, or search. How Many is optional. Siphon suggests water that suits them all.</div>
      ${picked}${this._gdPicksHtml()}<input id="gd_spq" placeholder="Search, e.g. Cherry Barb" autocomplete="off" enterkeyhint="search" aria-label="Search Species" value="${esc(g.spq || "")}"><div id="gd_spres" class="onbspres">${this._gdSpRes(g.spq || "")}</div>`;
  },
  _gdSpRes(q) {
    const g = this._state.gd; if (!String(q || "").trim()) return "";
    const res = this.speciesSearch(q, 6).filter((x) => !(g.sp || []).includes(x.id));
    return res.length ? res.map((x) => `<button type="button" class="onbspr" data-gdsp="${esc(x.id)}"><b>${esc(x.n)}</b> <span>${esc(x.sci || "")}</span>${this._spOwnTag(x.id)}</button>`).join("") + this._ownNoMatchHtml(q, "gd_spq", true) : `<div class="muted small">No Match: Pick a kind above, or add it later</div>${this._ownNoMatchHtml(q, "gd_spq")}`;
  },
  // targets and group from the picked species (with the kind's preset, or the usual ammonia / nitrite / nitrate, for the rest)
  _gdSpFields(k) {
    const g = this._state.gd, ids = (g.sp || []).filter((id) => this.speciesInfo && this.speciesInfo(id));
    if (!ids.length || !this._gdSpOn()) return null;
    const sug = this.suggestTargets(ids), base = k ? presetParams(k[3]) : [{ k: "temp" }, { k: "ph" }, { k: "nh3", lo: 0, hi: 0 }, { k: "no2", lo: 0, hi: 0 }, { k: "no3", lo: 0, hi: 20 }];
    const by = new Map(base.map((p) => [p.k, { ...p }]));
    for (const p of sug.waterParams || []) if (p && p.k && isFinite(p.lo) && isFinite(p.hi) && p.lo <= p.hi) by.set(p.k, { k: p.k, lo: p.lo, hi: p.hi });
    const G = { Fish: "Fish", Shrimp: "Shrimp", Amphibian: "Amphibian", Snail: "Invert", Crayfish: "Invert", Crab: "Invert", Invert: "Invert" };
    const sp = ids.map((id) => this.speciesInfo(id)), counts = {};
    sp.forEach((x) => { const gg = G[x.g] || "Other"; counts[gg] = (counts[gg] || 0) + 1; });
    const group = counts.Fish ? "Fish" : Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || "Fish";
    return { waterParams: [...by.values()].filter((p) => p.lo != null || p.hi != null || ["temp", "ph"].includes(p.k)), group, livestock: sp.map((x) => ({ name: titleName(x.n), count: null, species: x.id })), names: sp.map((x) => x.n), conflicts: sug.conflicts || [] };
  },
  // @lazy end
  // what the form shows, kept as typed (a redraw draws it again from here)
  _gdRead() {
    const r = this.shadowRoot, g = this._state.gd; if (!g) return;
    const n = r.getElementById("gd_name"); if (n) g.name = n.value;
    const v = r.getElementById("gd_vol"); if (v) g.vol = v.value.trim();
    const u = r.getElementById("gd_unit"); if (u) g.unit = VOL_UNITS.includes(u.value) ? u.value : "gal";
    r.querySelectorAll("[data-gdcnt]").forEach((b) => { g.cnt = { ...(g.cnt || {}), [b.dataset.gdcnt]: b.value.trim() }; });
  },
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js)
  // the name to save: as typed, else from what lives in it and its size ("Planted 20"), else "My Tank"; never one that is taken
  _gdName() {
    const g = this._state.gd, k = onbKind(g.kind), typed = String(g.name || "").replace(/\s+/g, " ").trim();
    if (typed) return { name: typed, typed: true };
    const vol = +g.vol > 0 ? `${oneDec(+g.vol)}${g.unit === "L" ? " L" : ""}` : "";
    const sp1 = !k && (g.sp || []).length === 1 && this.speciesInfo ? this.speciesInfo(g.sp[0]) : null;
    const base = [k ? k[1].replace(/ &.*$/, "") : sp1 ? titleName(sp1.n) : "My Tank", vol].filter(Boolean).join(" ");
    const taken = new Set(this._items(F_TANKS).map((it) => nameKey(it.summary)));
    let name = base; for (let i = 2; taken.has(nameKey(name)); i++) name = `${base} ${i}`;
    return { name, typed: false };
  },
  async _gdCreate(skip) {
    const s = this._state, g = s.gd; if (!g || s.busy) return;
    this._gdRead();
    if (skip) { g.vol = ""; g.wc = 0; }
    const k = onbKind(g.kind), wc = g.wc == null ? (k ? k[4] : 7) : g.wc;
    let vol = null;
    if (g.vol) {
      const x = readNum(g.vol, "value", "Tank Size"); if (x.err) { this._toast(x.err); return; }
      if (!(x.v > 0)) { this._refuse("Tank Size Must Be More Than 0"); return; }
      vol = x.v;
    }
    for (const id of g.sp || []) if (this._gdCount(id) === null) {
      const x = this.speciesInfo && this.speciesInfo(id);
      g.step = 1; this._render(); this._refuse(`How Many ${titleName(x ? x.n : id)}: Use a whole number up to ${ONB_COUNT_MAX}, or leave it blank`); return;
    }
    const { name } = this._gdName();
    if (name.length > 200) { this._refuse("Tank Names Can Be Up To 200 Characters"); return; }
    if (this._items(F_TANKS).some((it) => nameKey(it.summary) === nameKey(name) || nameKey((parse(it.description) || {}).name) === nameKey(name))) {
      g.step = 0; this._render(); this._refuse(`⚠️ You Already Have A Tank Called ${titleName(name)}: Give This One Another Name`); return;
    }
    if (this._atTankLimit()) { this._toast(`⚠️ Not Saved: Siphon Free covers ${this._freeTanks()} active tanks. Archive one, or get Siphon Pro.`); return; }
    const fields = { name, group: k ? k[2] : "Fish", wcDays: wc };
    if (vol != null) { fields.volume = vol; fields.volumeUnit = VOL_UNITS.includes(g.unit) ? g.unit : "gal"; fields.size = sizeText(fields); }
    if (k) { fields.waterPreset = k[3]; fields.waterParams = presetParams(k[3]); }
    const spf = this._gdSpFields(k);
    if (spf) { fields.waterParams = spf.waterParams; fields.livestock = spf.livestock; if (!k) { fields.group = spf.group; fields.waterPreset = "custom"; } }
    const ch = this._diff({}, fields); ch.added = todayStr();
    const first = !this._items(F_TANKS).some((it) => { const d = parse(it.description) || {}; return !d.sample && !d.sampleKit; }); // (the first-tank moment)
    const counted = spf ? spf.livestock.map((x) => ({ name: x.name, n: this._gdCount(x.species) })).filter((x) => x.n > 0) : [];
    s.busy = "guide"; this._render();
    let res; try { res = await this._script("fish_tank_update", { tank: name, changes: ch, add: true }); } catch (e) { res = { ok: false, error: (e && e.message) || String(e) }; }
    if (!res || !res.ok) { s.busy = null; this._render(); this._toast(`⚠️ Not Saved: ${(res && res.error) || "Unknown Error"}`); return; }
    const lg = counted.length ? await this._gdLogCounts(res.id || name, counted) : { ok: 0, failed: [] };
    s.busy = null;
    const fish = spf ? spf.livestock.map((x) => { const n = this._gdCount(x.species); return n && !lg.failed.includes(`${x.name} × ${n}`) ? `${n} ${x.name}` : x.name; }) : null;
    g.done = { id: res.id || name, name, kind: g.kind, wc, size: fields.size || "", sp: spf ? spf.names : null, fish, first };
    this._onbTour = !this._onbTourSeen(); // the app holds its Quick Tips back: the tour comes next (once per phone)
    this._render();
    this._toast(lg.failed.length ? `⚠️ Saved ${name}, But Not Counted: ${lg.failed.join(", ")}. Log them as Added in the tank.` : `✅ Saved ${name}${lg.ok ? ` · ${counted.map((x) => `${x.n} ${x.name}`).join(", ")}` : ""}`);
  },
  // @lazy end
  _gdStep(n) { const g = this._state.gd; this._gdRead(); g.step = Math.max(0, Math.min(ONB_STEPS - 1, n)); this._render(); this.shadowRoot.getElementById("gdq")?.focus?.(); },
  _onbBind(t) {
    const r = this.shadowRoot, s = this._state;
    // the guided setup closed some other way (✕ on the Ready screen): no tour is coming
    if (this._onbTour && s.modal !== "guide" && s.coach == null) this._onbTourEnd(false);
    r.getElementById("guidestart")?.addEventListener("click", () => this._onbGuideOpen());
    r.getElementById("sampletank")?.addEventListener("click", () => this.dispatchEvent(new CustomEvent("siphon-sample-tank", { bubbles: true, composed: true })));
    r.getElementById("removesample")?.addEventListener("click", (ev) => {
      // entries of their own on it: ask first (the count named); none: one tap, as before
      if (!ev.currentTarget.dataset.sure) { const mine = this._sampleMine(this._model().tanks || []); if (mine) { s.rmSample = mine; this._render(); return; } }
      s.rmSample = 0;
      this.dispatchEvent(new CustomEvent("siphon-sample-remove", { bubbles: true, composed: true }));
    });
    r.getElementById("keepsample")?.addEventListener("click", () => { s.rmSample = 0; this._render(); });
    r.getElementById("moneyfirst")?.addEventListener("click", () => r.getElementById("moneybuy")?.click());
    r.getElementById("moneyfirstsale")?.addEventListener("click", () => r.getElementById("moneysale")?.click());
    r.getElementById("importbtn")?.addEventListener("click", () => this.dispatchEvent(new CustomEvent("siphon-import", { bubbles: true, composed: true })));
    r.getElementById("celebrate")?.addEventListener("click", () => { s.celebrate = null; clearTimeout(this._celebTimer); this._render(); });
    if (s.modal === "guide" && s.gd) {
      const g = s.gd;
      r.getElementById("gd_name")?.addEventListener("input", (e) => { g.name = e.target.value; });
      r.getElementById("gd_name")?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); this._gdStep(1); } });
      r.getElementById("gd_vol")?.addEventListener("input", (e) => {
        g.vol = e.target.value.trim(); if (g.vol) r.getElementById("gdskip")?.remove();
        r.querySelectorAll("[data-gdvol]").forEach((b) => { const on = g.unit === "gal" && b.dataset.gdvol === g.vol; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
      });
      r.getElementById("gd_unit")?.addEventListener("change", (e) => { g.unit = VOL_UNITS.includes(e.target.value) ? e.target.value : "gal"; this._gdRead(); this._render(); });
      r.querySelectorAll("[data-gdkind]").forEach((b) => b.addEventListener("click", () => { this._gdRead(); g.kind = g.kind === b.dataset.gdkind ? "" : b.dataset.gdkind; g.wc = null; this._render(); }));
      // a size chip fills the box in place (a redraw would put back what the box held)
      r.querySelectorAll("[data-gdvol]").forEach((b) => b.addEventListener("click", () => {
        g.vol = b.dataset.gdvol; g.unit = "gal"; r.getElementById("gdskip")?.remove();
        const v = r.getElementById("gd_vol"), u = r.getElementById("gd_unit"); if (v) v.value = g.vol; if (u) u.value = "gal";
        r.querySelectorAll("[data-gdvol]").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
      }));
      r.querySelectorAll("[data-gdwc]").forEach((b) => b.addEventListener("click", () => { this._gdRead(); g.wc = +b.dataset.gdwc; this._render(); }));
      r.getElementById("gd_spq")?.addEventListener("input", (e) => { g.spq = e.target.value; const box = r.getElementById("gd_spres"); if (box) box.innerHTML = this._gdSpRes(g.spq); });
      r.getElementById("gd_spres")?.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-gdsp]"); if (!b) return; this._gdRead(); g.sp = [...(g.sp || []), b.dataset.gdsp]; g.spq = ""; this._render(); this.shadowRoot.querySelector(`[data-gdcnt="${String(b.dataset.gdsp).replace(/["\\]/g, "")}"]`)?.focus?.(); });
      r.querySelectorAll("[data-gdspx]").forEach((b) => b.addEventListener("click", () => { this._gdRead(); g.sp = (g.sp || []).filter((x) => x !== b.dataset.gdspx); this._render(); }));
      // Popular Picks: one tap adds it, and its How Many box takes the keyboard (number pad)
      r.querySelectorAll("[data-gdpick]").forEach((b) => b.addEventListener("click", () => {
        this._gdRead(); const id = b.dataset.gdpick; if ((g.sp || []).includes(id)) return;
        g.sp = [...(g.sp || []), id]; this._render(); this.shadowRoot.querySelector(`[data-gdcnt="${String(id).replace(/["\\]/g, "")}"]`)?.focus?.();
      }));
      r.querySelectorAll("[data-gdcnt]").forEach((b) => {
        // (kept as typed: "2.5" is refused on Next with a clear message, never quietly turned into 25)
        b.addEventListener("input", () => { g.cnt = { ...(g.cnt || {}), [b.dataset.gdcnt]: b.value.trim() }; });
        b.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); b.blur(); } });
      });
      r.getElementById("gdback")?.addEventListener("click", () => this._gdStep(g.step - 1));
      r.getElementById("gdnext")?.addEventListener("click", () => { if (g.step < ONB_STEPS - 1) this._gdStep(g.step + 1); else this._gdCreate(false); });
      r.getElementById("gdskip")?.addEventListener("click", () => {
        if (g.step === 0) { const n = r.getElementById("gd_name"); if (n) n.value = ""; g.name = ""; }
        if (g.step === 1) { g.kind = ""; g.sp = []; g.spq = ""; }
        if (g.step < ONB_STEPS - 1) this._gdStep(g.step + 1); else this._gdCreate(true);
      });
      const toTank = (tour) => {
        const id = g.done && g.done.id, it = this._items(F_TANKS).find((x) => (parse(x.description) || {}).id === id);
        Object.assign(s, { modal: null, gd: null, open: it ? it.uid : null, coach: tour && it ? 0 : null });
        if (!tour || !it) this._onbTourEnd(false);
        this._render();
      };
      r.getElementById("gddone")?.addEventListener("click", () => toTank(true));
      r.getElementById("gdfinish")?.addEventListener("click", () => toTank(false));
      r.getElementById("gdanother")?.addEventListener("click", () => { s.gd = null; this._onbTourEnd(false); this._onbGuideOpen(); });
    }
    // empty states: their one button
    r.querySelectorAll("[data-onbfix]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.onbfix;
      if (k === "added") { s.ev = "added"; s.whatSel = null; this._skipIds = F_NEW_EV; this._render(); this.shadowRoot.getElementById("ev")?.scrollIntoView?.({ block: "center" }); this.shadowRoot.getElementById("f_what")?.focus?.(); return; }
      if (k === "supply") { Object.assign(s, { open: null, modal: "supply", supEdit: null, confirmSupDel: null }); this._render(); return; }
      if ((k === "plants" || k === "gear") && t) {
        s.editing = t.uid; this._render();
        const R = this.shadowRoot;
        if (k === "plants") { R.getElementById("rows_pl")?.scrollIntoView?.({ block: "start" }); R.getElementById("pl_add")?.focus?.(); }
        else { // Equipment's section opens (it was closed on an existing tank) with a first empty row to fill
          const a = R.querySelector('[data-addrow="gear"]'), sec = a && a.closest && a.closest("details.esect"); if (sec) sec.open = true;
          if (a && !R.querySelector('#ov [data-row="gear"]')) a.click();
          const n = R.querySelector('#ov [data-row="gear"] .r-name'); (n || a)?.scrollIntoView?.({ block: "center" }); (n || a)?.focus?.(); }
      }
    }));
    // a search that found nothing: clear it (the results are drawn again in place, so the button is found through the list)
    r.getElementById("sres")?.addEventListener("click", (e) => {
      if (!(e.target && e.target.closest && e.target.closest("#sqclear"))) return;
      const q = r.getElementById("sq"); if (q) { q.value = ""; q.dispatchEvent(new Event("input")); q.focus(); }
    });
    this._coachPlace(t);
  },
  // ---- the tour: points at the real buttons in the new tank's popup ----
  _coachSteps() { return ONB_TOUR.filter(([sel]) => sel || (this._config && this._config.widget_tip)); },
  _coachHtml(t) {
    const s = this._state; if (s.coach == null || !t || s.modal || s.editing || s.moving) return "";
    const steps = this._coachSteps(), i = Math.min(s.coach, steps.length - 1), [sel, title, text] = steps[i], last = i === steps.length - 1;
    if (s.celebrate) s.celebrate.inTour = true; // (shown here: no banner for it after the tour)
    const cel = s.celebrate ? `<div class="coachceleb" role="status" aria-label="${esc(s.celebrate.title)}. ${esc(s.celebrate.sub)}"><span aria-hidden="true">🎉</span> <b>${esc(s.celebrate.title)}</b></div>` : ""; // (First Five Minutes: the first-entry moment, inside the tour)
    return `${sel ? `<div class="coachring" id="coachring" aria-hidden="true"></div>` : `<div class="coachdim" aria-hidden="true"></div>`}<div class="coachbub" id="coach" role="dialog" aria-modal="false" aria-labelledby="coachtitle"><div class="coachbody">${cel}<div class="coachstep">Tour · ${i + 1} Of ${steps.length}</div><div class="coachtitle" id="coachtitle" tabindex="-1" role="heading" aria-level="2">${esc(title)}</div><div class="coachtext">${esc(text)}</div></div><div class="onbnav">${last ? "" : `<button class="link" id="coachskip">Skip Tour</button>`}<span class="grow"></span><button class="primary" id="coachnext">${last ? "Done" : "Next"}</button></div></div>`;
  },
  // seen: the tour was shown (it stands in for the app's Quick Tips); false: closed without it, so Quick Tips may come
  _onbTourEnd(seen = true) {
    if (!this._onbTour && this._state.coach == null) return;
    if (seen && this._state.coach != null) this._onbPref(ONB_TOUR_SEEN, "1"); // (First Five Minutes: the tour is offered once per phone)
    this._onbTour = false; this._state.coach = null; this._coachFocus = null; this._coachScrolled = null;
    this.dispatchEvent(new CustomEvent("siphon-tour-done", { bubbles: true, composed: true, detail: { seen: !!seen } }));
  },
  _coachPlace(t) {
    const s = this._state, r = this.shadowRoot;
    if (s.coach == null) return;
    // the tank popup closed (or another form opened over it): the tour is over
    if (!t || s.modal || s.moving) { if (!t || s.modal) { this._onbTourEnd(); } return; }
    if (s.editing) return;
    r.getElementById("coachnext")?.addEventListener("click", () => { if (s.coach >= this._coachSteps().length - 1) { this._onbTourEnd(); this._render(); } else { s.coach++; this._render(); } });
    r.getElementById("coachskip")?.addEventListener("click", () => { this._onbTourEnd(); this._render(); });
    const steps = this._coachSteps(), [sel] = steps[Math.min(s.coach, steps.length - 1)] || [];
    const ring = r.getElementById("coachring"), bub = r.getElementById("coach");
    const place = () => {
      if (!bub) return;
      const el = sel && sel.split(", ").map((x) => r.querySelector(`#ov ${x}`)).find(Boolean), H = window.innerHeight || 640;
      const toastRoom = parseFloat(getComputedStyle(this).getPropertyValue("--arc-overlay-bottom")) || 0, floor = H - Math.max(8, Math.min(toastRoom, H * 0.4));
      bub.style.maxHeight = "";
      // (the app's Water Change tile opened its menu: the menu is the next step, so the bubble steps aside, never over it)
      bub.style.visibility = el && el.getAttribute("aria-expanded") === "true" ? "hidden" : "";
      if (!el || !ring) { // (no button: in the middle, and never past the screen or under the toast)
        if (ring) ring.style.display = "none";
        const bh0 = bub.offsetHeight || 180, top0 = Math.max(12, Math.min(H / 2 - 90, floor - bh0));
        bub.style.top = `${top0}px`; if (top0 + bh0 > floor) bub.style.maxHeight = `${Math.max(140, floor - top0)}px`;
        return;
      }
      const b = el.getBoundingClientRect(), pad = 6;
      Object.assign(ring.style, { display: "", top: `${b.top - pad}px`, left: `${b.left - pad}px`, width: `${b.width + pad * 2}px`, height: `${b.height + pad * 2}px` });
      const bh = bub.offsetHeight || 150, below = b.bottom + pad + 12, above = b.top - pad - 12 - bh;
      // (First Five Minutes: with big text the bubble may fit neither below nor above; it then goes below and scrolls
      // inside itself, so it never covers the button it points at)
      // below when it fits above the app's toast, else above when it fits there, else the side with more room, where
      // its text scrolls and Next / Done stay (never over the button, never under the toast)
      const roomBelow = floor - below, roomAbove = b.top - pad - 12 - 12;
      const top = below + bh <= floor ? below : above >= 12 ? above : roomAbove > roomBelow ? 12 : below;
      bub.style.top = `${top}px`;
      if (top === 12 && above < 12) bub.style.maxHeight = `${Math.max(140, roomAbove)}px`;
      else if (top + bh > floor) bub.style.maxHeight = `${Math.max(140, floor - top)}px`;
    };
    const el = sel && sel.split(", ").map((x) => r.querySelector(`#ov ${x}`)).find(Boolean);
    // a tall bubble (big text, small screen): the button goes near the top so the bubble has room under it
    const tall = bub && (bub.offsetHeight || 0) > (window.innerHeight || 640) * 0.42;
    if (this._coachScrolled !== s.coach) {
      this._coachScrolled = s.coach;
      try {
        const tb = r.querySelector("#ov .ttabs"); if (tb) (tb.closest(".tpage") || tb.parentElement).style.setProperty("--tth", tb.offsetHeight + "px"); // (the tabs' height now: big text wraps them)
        if (el && el.scrollIntoView) el.scrollIntoView({ block: tall ? "start" : "center" });
        const ovs = r.getElementById("ov"); if (tall && el && ovs) { const top = el.getBoundingClientRect().top; if (top < 20) ovs.scrollTop -= 20 - top; } // (room for the ring)
      } catch (e) { /* no layout */ }
    }
    place();
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(place);
    setTimeout(place, 260);
    if (!this._coachWatch && typeof window !== "undefined" && window.addEventListener) {
      this._coachWatch = () => { if (this._state.coach != null) this._coachPlace2 && this._coachPlace2(); };
      window.addEventListener("resize", this._coachWatch);
    }
    this._coachPlace2 = place;
    if (!r._coachMenu) { r._coachMenu = true; const again = () => setTimeout(() => { if (this._state.coach != null && this._coachPlace2) this._coachPlace2(); }, 0); r.addEventListener("click", again, true); r.addEventListener("keydown", again, true); }
    const ov = r.getElementById("ov"); if (ov && !ov._coachScroll) { ov._coachScroll = true; ov.addEventListener("scroll", () => { if (this._coachPlace2) this._coachPlace2(); }, { passive: true }); }
    if (this._coachFocus !== s.coach) { this._coachFocus = s.coach; try { r.getElementById("coachtitle").focus({ preventScroll: true }); } catch (e) { /* no focus */ } }
  },
});

// ---- Check Before You Buy: "Will It Fit?" (tests 470-479). Rules: SpeciesData.fit / fitRank (app/www/species.js).
// A popup over a tank's popup: search the species guide, pick one and how many, and see what it would meet in this tank,
// grouped Conflicts / Worth Knowing / Good To Go, each line naming the tankmates involved, with the water window it shares
// with all of them. The same check runs inline (never blocking) under Log Something's Added and Purchase forms for a new
// name the guide knows. "Which Of My Tanks Fits Best?" ranks every tank (Siphon Pro in the app; the dashboard has it all).
// Nothing here saves anything: the only state is this._state.fit (search, species, count) while it is open. ----
const FIT_LV = [["bad", "⚠️", "Conflicts"], ["know", "💡", "Worth Knowing"], ["good", "✅", "Good To Go"]];
// Supplies running out (only drawn once a supply has a bottle size, a CO2 cylinder or a forecast: the dashboard is unchanged)
const SUPRUN_CSS = `
.suprow.suprun { flex-wrap: wrap; }
.suprow .supnew { flex: 1 1 100%; min-height: 48px; }
.supfc { color: var(--t-soft); }
.supchip { display: inline-block; padding: 1px 8px; border-radius: 999px; font-weight: 600; background: rgba(242,184,75,.16); color: var(--t-warn); white-space: nowrap; }
`;
const SUPX_CSS = `
.sxlab { margin: 10px 0 4px; font-weight: 600; }
.sxchips { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0; }
.sxchip { min-width: 48px; min-height: 48px; padding: 6px 10px; border-radius: 999px; border: 1px solid var(--t-line, var(--divider-color)); background: transparent; color: var(--t-ink, var(--primary-text-color)); font: inherit; cursor: pointer; }
.sxchip[aria-pressed="true"] { background: var(--a-acc, var(--t-accent, #3fc8c0)); border-color: transparent; color: var(--a-ac, #06222a); font-weight: 600; }
.sxrow { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--t-line, var(--divider-color)); }
.sxrow > div:first-child { flex: 1 1 12em; min-width: 0; overflow-wrap: anywhere; }
.sxbtns { display: flex; flex-wrap: wrap; gap: 6px; }
.sxbtns button, .sxrow > button.primary { min-height: 48px; }
.sxcheck { flex: 1 1 12em; display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 4px 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; overflow-wrap: anywhere; }
.sxbox { flex: none; width: 26px; height: 26px; border-radius: 6px; border: 2px solid var(--t-accent, var(--primary-color)); display: inline-flex; align-items: center; justify-content: center; font-weight: 700; }
.shoprow.got b { text-decoration: line-through; opacity: .75; }
.shoprow.got .sxbox { background: var(--a-acc, var(--t-accent, #3fc8c0)); color: var(--a-ac, #06222a); }
.shopadd { align-items: end; }
.shopadd button { min-height: 48px; }
`;
const SP_EST_CSS = "margin: 8px 0 6px; padding: 8px 12px; border: 1px solid #e0a84a; border-radius: 10px; background: rgba(224,168,74,.14); font-weight: 700; line-height: 1.35; overflow-wrap: anywhere;";
const FIT_CSS = `
.fitentry { display: flex; align-items: center; gap: 12px; width: 100%; box-sizing: border-box; margin: 12px 0 2px; padding: 10px 14px; min-height: 56px; border-radius: 14px; border: 1px solid var(--t-line); background: linear-gradient(135deg, rgba(63,200,192,.12), rgba(124,196,255,.05) 70%); color: var(--t-ink); font: inherit; text-align: left; cursor: pointer; }
.fitentry .fiti { font-size: 1.5em; line-height: 1; flex: none; }
.fitentry b { display: block; color: var(--t-accent); }
.fitentry .muted { display: block; }
.fitentry .fitgo { margin-left: auto; color: var(--t-soft); font-size: 1.2em; flex: none; }
.fitm .fitfor { margin: -2px 0 10px; }
.fitq { width: 100%; box-sizing: border-box; }
.fitres { display: flex; flex-direction: column; gap: 6px; margin: 8px 0 4px; }
.fitres .spopt { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.fitres .spopt i { color: var(--t-soft); font-size: .85em; }
.fitpick { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border-radius: 14px; border: 1px solid var(--t-accent); background: linear-gradient(180deg, rgba(63,200,192,.10), transparent 80%); }
.fitpick .fitpn { flex: 1; min-width: 0; overflow-wrap: break-word; }
.fitpick .fitpn b { font-size: 1.08em; }
.fitpick .fitfacts { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 6px; }
.fitpick .fitfact { font-size: .78em; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--t-line); color: var(--t-soft); }
.fitpick .link { flex: none; min-height: 44px; }
.fitcnt { display: flex; align-items: center; gap: 10px; margin: 12px 0 4px; }
.fitcnt label { flex: 1; color: var(--t-soft); }
.fitcnt .fitstep { display: inline-flex; align-items: center; border: 1px solid var(--t-line); border-radius: 12px; overflow: hidden; }
.fitcnt .fitstep button { width: 44px; min-height: 44px; border: 0; background: rgba(124,196,255,.06); color: var(--t-ink); font: inherit; font-size: 1.2em; cursor: pointer; margin: 0; border-radius: 0; }
.fitcnt .fitstep input { width: 4.2em; min-height: 44px; border: 0; border-left: 1px solid var(--t-line); border-right: 1px solid var(--t-line); border-radius: 0; text-align: center; margin: 0; background: transparent; }
.fitv { border-radius: 16px; padding: 14px 14px 12px; margin: 14px 0 8px; border: 1px solid var(--t-line); }
.fitv.fit-good { border-color: rgba(69,207,156,.55); background: linear-gradient(160deg, rgba(69,207,156,.20), rgba(69,207,156,.03) 65%); }
.fitv.fit-know { border-color: rgba(242,184,75,.55); background: linear-gradient(160deg, rgba(242,184,75,.18), rgba(242,184,75,.03) 65%); }
.fitv.fit-bad { border-color: rgba(239,107,107,.6); background: linear-gradient(160deg, rgba(239,107,107,.20), rgba(239,107,107,.03) 65%); }
.fitv .fitvh { display: flex; align-items: center; gap: 12px; }
.fitv .fitvi { font-size: 2em; line-height: 1; flex: none; }
.fitv .fitvt { font-size: 1.25em; font-weight: 700; line-height: 1.2; }
.fit-good .fitvt { color: var(--t-ok); } .fit-know .fitvt { color: var(--t-warn); } .fit-bad .fitvt { color: var(--t-late); }
.fitv .fitpills { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.fitpill { font-size: .78em; font-weight: 600; padding: 3px 10px; border-radius: 999px; border: 1px solid var(--t-line); white-space: nowrap; }
.fitpill.fit-bad { color: var(--t-late); border-color: rgba(239,107,107,.5); } .fitpill.fit-know { color: var(--t-warn); border-color: rgba(242,184,75,.5); } .fitpill.fit-good { color: var(--t-ok); border-color: rgba(69,207,156,.5); }
.fitgrp { margin: 12px 0 4px; }
.fitgrp .sphead { display: flex; align-items: center; gap: 6px; }
.fitgrp.fit-bad .sphead { color: var(--t-late); } .fitgrp.fit-know .sphead { color: var(--t-warn); } .fitgrp.fit-good .sphead { color: var(--t-ok); }
.fitln { padding: 8px 10px 8px 12px; margin: 4px 0; border-radius: 12px; background: rgba(124,196,255,.04); border-left: 3px solid var(--t-line); line-height: 1.4; overflow-wrap: break-word; }
.fitgrp.fit-bad .fitln { border-left-color: var(--t-late); } .fitgrp.fit-know .fitln { border-left-color: var(--t-warn); } .fitgrp.fit-good .fitln { border-left-color: var(--t-ok); }
.fitwater { margin: 12px 0 4px; border: 1px solid var(--t-line); border-radius: 14px; padding: 6px 12px; }
.fitwr { display: grid; grid-template-columns: 4.2em 1fr; gap: 2px 10px; padding: 8px 0; align-items: baseline; }
.fitwr + .fitwr { border-top: 1px solid var(--t-line); }
.fitwr .fitwk { color: var(--t-soft); }
.fitwr .fitwv { font-weight: 700; color: var(--t-accent); }
.fitwr .fitwv.none { color: var(--t-late); }
.fitwr .fitws { grid-column: 2; font-size: .82em; color: var(--t-soft); }
.fitwr .fitws .neg { color: var(--t-late); }
.fitbar { grid-column: 2; position: relative; height: 8px; border-radius: 999px; background: rgba(124,196,255,.10); margin: 4px 0 2px; }
.fitbar > span { position: absolute; top: 0; bottom: 0; border-radius: 999px; }
.fitbar .own { background: rgba(124,196,255,.28); }
.fitbar .win { background: var(--t-accent); }
.fitbar .tgt { top: -3px; bottom: -3px; border: 2px solid var(--t-ink); background: transparent; border-radius: 6px; box-sizing: border-box; }
.fitall { margin: 14px 0 4px; }
.fitallb { width: 100%; min-height: 48px; }
#fitall.link { min-height: 44px; }
.fitrank { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.fitrk { display: flex; align-items: center; gap: 10px; width: 100%; box-sizing: border-box; padding: 10px 12px; min-height: 52px; border-radius: 12px; border: 1px solid var(--t-line); background: rgba(124,196,255,.04); color: var(--t-ink); font: inherit; text-align: left; cursor: pointer; }
.fitrk.on { border-color: var(--t-accent); background: rgba(63,200,192,.10); }
.fitrk .fitrn { flex: none; width: 1.8em; height: 1.8em; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: .85em; background: rgba(124,196,255,.12); }
.fitrk.fit-good .fitrn { background: rgba(69,207,156,.25); color: var(--t-ok); } .fitrk.fit-know .fitrn { background: rgba(242,184,75,.22); color: var(--t-warn); } .fitrk.fit-bad .fitrn { background: rgba(239,107,107,.22); color: var(--t-late); }
.fitrk .fitrt { flex: 1; min-width: 0; overflow-wrap: break-word; }
.fitrk .fitrt .muted { display: block; }
.fitin { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 10px; margin: 8px 0 2px; padding: 4px 6px 4px 12px; border-radius: 12px; border: 1px solid var(--t-line); line-height: 1.35; }
.fitin.fit-good { border-color: rgba(69,207,156,.5); background: rgba(69,207,156,.08); } .fitin.fit-know { border-color: rgba(242,184,75,.5); background: rgba(242,184,75,.08); } .fitin.fit-bad { border-color: rgba(239,107,107,.55); background: rgba(239,107,107,.08); }
.fitin:empty { display: none; }
.fitin .link { min-height: 44px; padding: 0 8px; }
.fitnote { margin-top: 12px; line-height: 1.4; }
`;
Object.assign(FishRoomCard.prototype, {
  _fitOn() { const S = this._sp(); return !!(S && typeof S.fit === "function"); },
  // the tanks it can check: not archived, readable (planned ones too: that's when a fish is chosen)
  _fitTanks() { return this._model().tanks.filter((t) => !t.broken && !t.archived && t.id); },
  // what the rules need from a tank (its water only from its preset or salinity, not guessed from what lives there)
  _fitCtx(t) {
    // (a set preset or a salinity target says freshwater too; no preset and no salinity: unknown)
    const sgT = this._spTargets(t).sg, w = this._spWater(t, undefined, undefined, []) || (t.waterPreset || (sgT && +sgT[1] <= 1.0) ? "fresh" : "");
    return { key: t.uid, name: t.name, gal: this._spGal(t), targets: this._spTargets(t), w, rows: t.livestock.map((x) => ({ name: x.name, count: x.count, sp: x.species })) };
  },
  _fitRun(t, sp, count) { if (!this._fitOn() || !t || !sp) return null; const c = this._fitCtx(t); return this._sp().fit(c, c.rows, { sp, count }); },
  // the count box: a whole number from 1 up, else null (not decided)
  _fitCount(v) { const t = String(v == null ? "" : v).replace(/,/g, "").trim(), n = Math.round(+t); return t !== "" && isFinite(n) && n > 0 ? Math.min(n, 99999) : null; },
  // the tank popup's way in, under Livestock
  _fitEntryHtml(t) {
    if (!this._fitOn() || t.archived || t.broken) return "";
    return `<button type="button" class="fitentry" id="fitbtn" aria-label="Will It Fit? Check A Fish Before You Buy It For ${esc(t.name)}"><span class="fiti" aria-hidden="true">🛒</span><span><b>Will It Fit?</b><span class="muted small">Check a fish against this tank before you buy</span></span><span class="fitgo" aria-hidden="true">›</span></button>`;
  },
  // open it for a tank (uid); opts: {sp, count, back: {ev, whatSel, vals}} (from Log Something: its typed values come back after)
  _fitOpen(uid, opts = {}) {
    const s = this._state, f = s.fit && s.fit.tank === uid ? s.fit : { q: "", sp: null, n: "" };
    Object.assign(f, { from: uid, tank: uid, back: opts.back || null, all: false });
    if (opts.sp) { f.sp = opts.sp; f.n = opts.count != null ? String(opts.count) : ""; f.q = ""; }
    s.fit = f;
    Object.assign(s, { open: null, modal: "fit", editing: null, moving: null, editLog: null, confirmDel: null });
    this._skipIds = /^fit/; this._render();
    if (!f.sp) { const q = this.shadowRoot.getElementById("fitq"); if (q) { try { q.focus({ preventScroll: true }); } catch (e) { /* no focus */ } } }
  },
  // ✕ / Back: to the tank it was opened from, with Log Something's typed values put back
  _fitClose() {
    const s = this._state; if (s.modal !== "fit" || !s.fit) return false;
    const f = s.fit, back = f.back, uid = f.from; f.back = null; f.from = null;
    s.modal = null; s.open = this._model().tanks.some((x) => x.uid === uid) ? uid : null;
    if (s.open && back && back.ev) { s.ev = back.ev; s.whatSel = back.whatSel; this._skipIds = F_NEW_EV; }
    this._render();
    if (s.open && back) { for (const [id, v] of Object.entries(back.vals || {})) { const el = this.shadowRoot.getElementById(id); if (el) el.value = v; } this._fitInline(); }
    return true;
  },
  _fitNames(ms, max = 3) {
    const u = [...new Set(ms.map((m) => m.name).filter(Boolean))];
    if (u.length <= 1) return u.join("");
    const shown = u.length > max ? u.slice(0, max - 1) : u, more = u.length - shown.length;
    return more ? `${shown.join(", ")} and ${more} more` : `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`; // (inside sentences)
  },
  _fitWater(w) { return { fresh: "Freshwater", brackish: "Brackish Water", salt: "Saltwater" }[w] || "Freshwater"; },
  // one line of the check: a sentence (AGENTS.md rule 4), so sentence case; species, tank and row names stay as they are,
  // tankmates by the names they have here ("is" for a single animal)
  _fitLine(x, res) {
    const s = res.s, P = this._spPl(s), A = (b) => (b ? "about " : ""), them = this._fitNames(x.mates), your = them ? `your ${them}` : "";
    // one animal: a single row of one (or not counted) whose name isn't a plural ("Axolotl", not "Female Bettas")
    const one = x.mates.length === 1 && (x.mates[0].count == null || String(x.mates[0].count) === "1") && !/s$/i.test(String(x.mates[0].name).trim()), v = (sg, pl) => (one ? sg : pl);
    const inch = (n, ab) => `${A(ab)}${fmtNum(n)} in`, R = (k, r, ab) => `${A(ab)}${this._spRange(k, r)}`;
    const sized = (ms, ab) => this._fitNames(ms.map((m) => ({ name: +m.s.sz > 0 ? `${m.name} (${inch(m.s.sz, ab)})` : m.name })));
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1), W = (w) => this._fitWater(w).toLowerCase();
    const line = (() => { switch (x.kind) {
      case "water":
        if (x.unknown) return `${P} need ${W(x.want)}: set this tank's Water Preset in ✏️ Edit to check it.`;
        if (x.lv === "good") return x.tank ? `${cap(W(x.want))}, like this tank.` : x.n ? `${cap(W(x.want))}, like ${x.n === 1 ? "its tankmate" : "its tankmates"}.` : `Needs ${W(x.want)}.`;
        return x.tank ? `${P} need ${W(x.want)}; this tank is set up for ${W(x.tank)}.` : `${P} need ${W(x.want)}; ${your} ${v("needs", "need")} ${W(x.mates[0].s.w || "fresh")}.`;
      case "size":
        if (x.lv === "good") return `Room to grow: needs ${x.need ? `${A(x.about)}${fmtNum(x.need)}+ gal` : "little space"}, and this tank is ${oneDec(x.gal)} gal${x.sz ? `. Grows to ${inch(x.sz, x.aboutSz)}` : ""}.`;
        return `${P} need ${A(x.about)}${fmtNum(x.need)}+ gal; this tank is ${oneDec(x.gal)} gal${x.sz ? `. Grows to ${inch(x.sz, x.aboutSz)}` : ""}.`;
      case "crowd": {
        const who = `${fmtCount(x.total)} ${x.total === 1 ? s.n : P}${x.others ? ` with your ${fmtCount(x.others)} other fish` : ""}`;
        if (x.already) return `This tank is already heavily stocked: its fish suit ${A(x.about)}${fmtNum(x.need)}+ gal, and it is ${oneDec(x.gal)} gal.`;
        if (x.lv === "bad") return `Too many fish for this tank: ${who} suit ${A(x.about)}${fmtNum(x.need)}+ gal; it is ${oneDec(x.gal)} gal.`;
        return `A heavy load: ${who} suit ${A(x.about)}${fmtNum(x.need)}+ gal; it is ${oneDec(x.gal)} gal. Plan on strong filtration and more water changes.`;
      }
      case "nosize": return `Add this tank's size in ✏️ Edit to check space${x.need ? ` (${P} need ${A(x.about)}${fmtNum(x.need)}+ gal)` : ""}.`;
      case "school": {
        const grp = `${A(x.about)}${x.need}+`;
        if (x.total == null) return `${P} do best in a group of ${grp}: how many are you getting?`;
        if (x.lv === "good") return x.have ? `With your ${fmtCount(x.have)} already here, that's ${fmtCount(x.total)}: enough for their group of ${grp}.` : `A group of ${fmtCount(x.total)} is enough for their ${grp}.`;
        return `${P} do best in a group of ${grp}: ${x.have ? `with your ${fmtCount(x.have)} already here that's ${fmtCount(x.total)}` : `that's ${fmtCount(x.total)}`}, so get ${x.short} more.`;
      }
      case "have": return x.lv === "good" ? `You already have ${fmtCount(x.have)} here.` : `You already have ${fmtCount(x.have)} here, and they're ${{ "semi-aggressive": "semi-aggressive", aggressive: "aggressive" }[s.temp] || "territorial"}${x.note ? `: ${x.note.charAt(0).toLowerCase() + x.note.slice(1).replace(/\.$/, "")}` : ""}.`;
      case "aggr": return x.dir === "it" ? `${P} are aggressive and may bully ${your}.` : `${cap(your)} ${v("is", "are")} aggressive and may bully ${P}.`;
      case "nip": return x.dir === "it" ? `${P} nip fins; ${your} ${v("has", "have")} long fins.` : `${cap(your)} ${v("nips", "nip")} fins; ${P} have long fins.`;
      case "pred": return x.dir === "it" ? `${P} may eat ${your}.` : `${cap(your)} may eat ${P}.`;
      case "solo": return x.dir === "it" ? `${P} are best kept with their own kind only, not with ${your}.` : `${cap(your)} ${v("is", "are")} best kept with ${v("its", "their")} own kind only.`;
      case "clash": return `${P} and ${your} tend to fight.`;
      case "mouth": return x.dir === "it" ? `${P} grow to ${inch(s.sz, x.about)} and can swallow your ${sized(x.mates)}.` : `Your ${sized(x.mates, x.about)} can swallow ${P} (${inch(s.sz)}).`;
      case "rivals": return `Two aggressive kinds: watch for fights with ${your}.`;
      case "pushy": { const how = x.temp === "aggressive" ? "aggressive" : x.temp === "mixed" ? "rougher" : "semi-aggressive"; return x.dir === "it" ? `${P} are ${how} and may push around ${your}, half their size or less.` : `${cap(your)} ${v("is", "are")} ${how} and may push ${P} around.`; }
      case "mates": return `No temperament, fin or predator problems with ${your}.`;
      case "range": return `No shared ${this._spKName(x.k)}: ${P} want ${R(x.k, x.want, (s.unc || []).includes(x.k))}; ${x.mates.slice(0, 3).map((m) => `${m.name} ${R(x.k, m.r, (m.s.unc || []).includes(x.k))}`).join(", ")}.`;
      case "nowin": return `${this._spKName(x.k)}: each tankmate overlaps ${P}, but not all at once.`;
      case "target": return `Your ${this._spKName(x.k)} target ${this._spRange(x.k, x.target)} is outside the ${R(x.k, x.win, x.about)} ${res.mates ? "they share" : `${P} want`}.`;
      case "window": return x.n ? `Shared water with ${x.n === 1 ? "your tankmate" : x.n === 2 ? "both tankmates" : `all ${x.n} tankmates`}${x.keys.length ? `: ${x.keys.map((k) => this._spKName(k)).join(", ")}` : ""}.` : x.targets ? (x.inside ? `Your targets sit inside what ${P} want.` : `Your targets overlap what ${P} want.`) : "No tankmates to check yet.";
      case "care": return "Care level Hard: best for experienced keepers.";
      case "unlinked": return `Not checked against ${your} (not linked to the species guide: link them in ✏️ Edit).`;
      default: return "";
    } })();
    return line;
  },
  _fitHead(res) {
    if (res.verdict === "bad") return ["⚠️", `${res.n.bad} Conflict${res.n.bad === 1 ? "" : "s"} To Check`];
    if (res.verdict === "know") return ["💡", "Worth Knowing Before You Buy"];
    return ["✅", "Looks Like A Good Fit"];
  },
  // the shared water: per value, its own range, the window with every tankmate, and the tank's target, with a small bar
  _fitWaterHtml(res) {
    const keys = Object.keys(res.win); if (!keys.length) return "";
    const row = (k) => {
      const w = res.win[k], ab = w.about ? "About " : "";
      const all = [w.own, ...(w.target ? [w.target] : []), ...w.none.map((m) => m.r)], lo = Math.min(...all.map((r) => r[0])), hi = Math.max(...all.map((r) => r[1]));
      const span = hi - lo || 1, pos = (r) => `left:${(((r[0] - lo) / span) * 100).toFixed(1)}%;width:${Math.max(((r[1] - r[0]) / span) * 100, 2).toFixed(1)}%`;
      const bar = `<div class="fitbar" aria-hidden="true"><span class="own" style="${pos(w.own)}"></span>${w.r ? `<span class="win" style="${pos(w.r)}"></span>` : ""}${w.target ? `<span class="tgt" style="${pos(w.target)}"></span>` : ""}</div>`;
      const val = w.r ? `${ab}${this._spRange(k, w.r)}` : w.none.length ? "No Shared Range" : "Not All At Once";
      const sub = [w.mates ? esc(`${this._spPl(res.s)} ${ab}${this._spRange(k, w.own)}`) : "", w.target ? `${esc(`Your Target ${this._spRange(k, w.target)}`)}${w.outside ? ` <span class="neg">Outside</span>` : w.inside ? " ✓" : " (Partly Outside)"}` : ""].filter(Boolean).join(" · ");
      return `<div class="fitwr"><span class="fitwk">${this._spKName(k)}</span><span class="fitwv${w.r ? "" : " none"}">${esc(val)}</span>${bar}${sub ? `<span class="fitws">${sub}</span>` : ""}</div>`;
    };
    return `<div class="fitwater" role="group" aria-label="Shared Water"><div class="sphead">${res.mates ? "Shared Water With Tankmates" : "What They Want"}</div>${keys.map(row).join("")}</div>`;
  },
  // the verdict card and the three groups
  _fitResultHtml(t, res) {
    const [ic, title] = this._fitHead(res);
    const pills = FIT_LV.filter(([lv]) => res.n[lv] && lv !== res.verdict).map(([lv, i, name]) => `<span class="fitpill fit-${lv}">${i} ${res.n[lv]} ${name}</span>`).join("");
    const groups = FIT_LV.map(([lv, i, name]) => {
      const xs = res.items.filter((x) => x.lv === lv); if (!xs.length) return "";
      return `<div class="fitgrp fit-${lv}" role="group" aria-label="${name}"><div class="sphead"><span aria-hidden="true">${i}</span> ${name}</div>${xs.map((x) => `<div class="fitln">${esc(this._fitLine(x, res))}</div>`).join("")}</div>`;
    }).join("");
    const what = `${res.count != null ? `${fmtCount(res.count)} ` : ""}${res.count === 1 ? res.s.n : this._spPl(res.s)} In ${t.name}`;
    return `<div class="fitv fit-${res.verdict}" role="status"><div class="fitvh"><span class="fitvi" aria-hidden="true">${ic}</span><span><span class="fitvt">${esc(title)}</span><br><span class="muted small">${esc(what)}</span></span></div>${pills ? `<div class="fitpills">${pills}</div>` : ""}</div>${groups}${this._fitWaterHtml(res)}`;
  },
  // Which Of My Tanks Fits Best? (Siphon Pro in the app: a free phone gets the Pro sheet, never a dead button)
  _fitAllHtml(f) {
    const tanks = this._fitTanks(); if (tanks.length < 2) return "";
    if (!this._pro()) return `<div class="fitall"><button type="button" class="primary alt fitallb" id="fitpro">⭐ Which Of My Tanks Fits Best? · Siphon Pro</button></div>`;
    if (!f.all) return `<div class="fitall"><button type="button" class="primary alt fitallb" id="fitall" aria-expanded="false">🏆 Which Of My Tanks Fits Best?</button></div>`;
    const ranked = this._sp().fitRank(tanks.map((t) => this._fitCtx(t)), { sp: f.sp, count: this._fitCount(f.n) });
    const first = (r) => { const x = r.items.find((y) => y.lv === "bad") || r.items.find((y) => y.lv === "know"); return x ? this._fitLine(x, r) : "No conflicts found."; };
    const P = this._spPl(this._sp().byId(f.sp));
    const lead = ranked.length && ranked[0].res.verdict === "bad" ? `<div class="muted small">No tank is free of conflicts for ${esc(P)}. Fewest first.</div>` : "";
    return `<div class="fitall"><button type="button" class="link small" id="fitall" aria-expanded="true">▾ Which Of My Tanks Fits Best?</button>${lead}<div class="fitrank" role="list">${ranked.map((x, i) => `<button type="button" role="listitem" class="fitrk fit-${x.res.verdict}${x.key === f.tank ? " on" : ""}" data-fittank="${esc(x.key)}" aria-current="${x.key === f.tank}"><span class="fitrn">${i + 1}</span><span class="fitrt"><b>${esc(x.name)}</b><span class="muted small">${esc(first(x.res))}</span></span><span class="fitpill fit-${x.res.verdict}">${x.res.verdict === "bad" ? `⚠️ ${x.res.n.bad}` : x.res.verdict === "know" ? `💡 ${x.res.n.know}` : "✅"}</span></button>`).join("")}</div></div>`;
  },
  _fitResHtml(f, t) {
    const q = String(f.q || "").trim(); if (!q) return `<div class="muted small">Type a fish, shrimp or snail you're thinking of buying.</div>`;
    const res = this._sp().search(q, 6, { w: this._spWater(t, undefined, undefined, []) || undefined });
    if (!res.length) return `<div class="muted small">Nothing in the species guide matches “${esc(q)}”.</div>${this._ownNoMatchHtml(q, "fitq")}`;
    return res.map((x) => `<button type="button" class="spopt" data-fitsp="${esc(x.id)}"><span><b>${esc(x.n)}</b>${x.via && x.via !== x.n && x.via !== x.sci ? ` <span class="muted small">(${esc(x.via)})</span>` : ""}${this._spOwnTag(x.id)}<br><i>${esc(x.sci)}</i></span><span aria-hidden="true">›</span></button>`).join("") + this._ownNoMatchHtml(q, "fitq", true);
  },
  // below the species: the check (redrawn alone as the count changes)
  _fitOutHtml(f, t) {
    const res = this._fitRun(t, f.sp, this._fitCount(f.n)); if (!res) return "";
    return this._fitResultHtml(t, res) + this._fitAllHtml(f) + `<div class="muted small fitnote">From typical ranges in common care guides; individual fish vary, so use it as a guide. “About” marks values the guides agree on less.</div>`;
  },
  _fitHtml() {
    const s = this._state, f = s.fit || {}, t = this._model().tanks.find((x) => x.uid === f.tank && !x.broken), S = this._sp();
    const head = `<div class="overlay" id="ov"><div class="modal fitm" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">🛒 Will It Fit?</div><button class="x" id="close" aria-label="Close">✕</button></div>`;
    if (!t || !S) return `${head}<div class="muted">That tank is gone.</div></div></div>`;
    const sp = f.sp ? S.byId(f.sp) : null, u = new Set((sp && sp.unc) || []), ab = (k) => (u.has(k) ? "About " : "");
    const facts = sp ? [sp.sz ? `Grows To ${ab("sz")}${fmtNum(sp.sz)} In` : "", sp.tank ? `Needs ${ab("tank")}${fmtNum(sp.tank)}+ Gal` : "", +sp.school > 1 ? `Groups Of ${ab("school")}${sp.school}+` : "", { peaceful: "Peaceful", "semi-aggressive": "Semi-Aggressive", aggressive: "Aggressive" }[sp.temp] || "", sp.care ? `${sp.care} Care` : ""].filter(Boolean) : [];
    const body = sp ? `<div class="fitpick"><span class="fitpn"><b>${esc(sp.n)}</b><br><i class="muted small">${esc(sp.sci || "")}</i><span class="fitfacts">${facts.map((x) => `<span class="fitfact">${esc(x)}</span>`).join("")}</span></span><button type="button" class="link" id="fitchg">Change</button></div>
      <div class="fitcnt"><label for="fitn">How Many?</label><span class="fitstep"><button type="button" id="fitminus" aria-label="One Fewer">−</button><input id="fitn" inputmode="numeric" maxlength="5" value="${esc(f.n || "")}" placeholder="?"><button type="button" id="fitplus" aria-label="One More">+</button></span></div>
      <div id="fitout">${this._fitOutHtml(f, t)}</div>`
      : `<label class="lf">Search The Species Guide<input id="fitq" class="fitq" autocomplete="off" value="${esc(f.q || "")}" placeholder="e.g. Betta, Neon Tetra, Oscar"></label><div class="fitres" id="fitres">${this._fitResHtml(f, t)}</div>`;
    return `${head}<div class="muted small fitfor">For <b>${esc(t.name)}</b>${t.planned ? " (Planned)" : ""} · Nothing is saved</div>${body}</div></div>`;
  },
  _fitBind() {
    const s = this._state, r = this.shadowRoot;
    // from the tank popup: an open Edit Entry asks first (as ✕ would); what's typed in Log Something comes back with the tank
    r.getElementById("fitbtn")?.addEventListener("click", () => {
      if (!s.open) return;
      if (s.editLog || s.editing) { if (!this._backdropClose("x")) return; }
      this._fitOpen(s.open, { back: this._fitFormVals() });
    });
    if (s.open && !s.modal) {
      // Log Something (Added / Purchase): the check follows the name, count and category as they are typed
      ["f_what", "f_count"].forEach((id) => r.getElementById(id)?.addEventListener("input", () => this._fitInline()));
      r.getElementById("f_cat")?.addEventListener("change", () => this._fitInline());
      this._fitInline();
    }
    if (s.modal !== "fit" || !s.fit) return;
    const f = s.fit, t = this._model().tanks.find((x) => x.uid === f.tank && !x.broken); if (!t) return;
    const q = r.getElementById("fitq"), box = r.getElementById("fitres");
    const bindRes = () => r.querySelectorAll("[data-fitsp]").forEach((b) => b.addEventListener("click", () => {
      const sp = this._sp().byId(b.dataset.fitsp); if (!sp) return;
      f.sp = sp.id; f.q = ""; f.all = false;
      if (this._fitCount(f.n) == null) f.n = String(+sp.school > 1 ? sp.school : 1);
      this._skipIds = /^fit/; this._render();
    }));
    q?.addEventListener("input", () => { f.q = q.value; if (box) { box.innerHTML = this._fitResHtml(f, t); bindRes(); } });
    bindRes();
    const out = () => { const o = r.getElementById("fitout"); if (o) { o.innerHTML = this._fitOutHtml(f, t); bindOut(); } };
    const bindOut = () => {
      r.getElementById("fitpro")?.addEventListener("click", () => this._getPro("fit"));
      r.getElementById("fitall")?.addEventListener("click", () => { f.all = !f.all; out(); try { r.getElementById("fitall").focus({ preventScroll: true }); } catch (e) { /* no focus */ } });
      r.querySelectorAll("[data-fittank]").forEach((b) => b.addEventListener("click", () => {
        const nt = this._model().tanks.find((x) => x.uid === b.dataset.fittank && !x.broken); if (!nt) { this._toast("⚠️ That Tank Is Gone"); return; }
        if (nt.uid === f.tank) return;
        f.tank = nt.uid; this._skipIds = /^fit/; this._render();
        this._toast(`✅ Now Checking ${nt.name}`);
      }));
    };
    bindOut();
    const n = r.getElementById("fitn");
    n?.addEventListener("input", () => { f.n = n.value; out(); });
    const step = (d) => { const v = Math.max(1, Math.min(99999, (this._fitCount(f.n) || 0) + d)); f.n = String(v); if (n) n.value = f.n; out(); };
    r.getElementById("fitminus")?.addEventListener("click", () => step(-1));
    r.getElementById("fitplus")?.addEventListener("click", () => step(1));
    r.getElementById("fitchg")?.addEventListener("click", () => { f.sp = null; f.all = false; this._skipIds = /^fit/; this._render(); const qq = this.shadowRoot.getElementById("fitq"); if (qq) { try { qq.focus({ preventScroll: true }); } catch (e) { /* no focus */ } } });
  },
  // Log Something's new name (Added, Purchase) when the guide knows it: [tank, species id, count] or null
  _fitFormPick() {
    const s = this._state, r = this.shadowRoot; if (!this._fitOn() || !s.open || s.modal || !["added", "expense"].includes(s.ev)) return null;
    const t = this._model().tanks.find((x) => x.uid === s.open && !x.broken && !x.archived); if (!t) return null;
    const what = r.getElementById("f_what"), sel = r.getElementById("f_what_sel");
    if (!what || (sel && sel.value !== "__other__")) return null;
    const name = String(what.value || "").trim(); if (name.length < 3) return null;
    if (t.livestock.some((x) => !zeroRow(x) && nameKey(x.name) === nameKey(name))) return null; // more of what's already here
    if (s.ev === "expense") { const c = r.getElementById("f_cat"); if (!c || !["Fish", "Shrimp", "Snails", "Inverts"].includes(c.value)) return null; }
    const m = this._sp().match(name, { w: this._spWater(t, undefined, undefined, []) || undefined }); if (!m) return null;
    return [t, m.id, this._fitCount((r.getElementById("f_count") || {}).value)];
  },
  // the inline check under the form: one line that never stands in the way of Log
  _fitInline() {
    const r = this.shadowRoot, box = r.getElementById("fitinline"); if (!box) return;
    const p = this._fitFormPick(), res = p ? this._fitRun(p[0], p[1], p[2]) : null;
    if (!res) { if (box.innerHTML) box.innerHTML = ""; box.className = "fitin"; box.dataset.sig = ""; return; }
    const P = res.count === 1 ? res.s.n : this._spPl(res.s);
    const say = res.verdict === "bad" ? `⚠️ ${P}: ${res.n.bad} conflict${res.n.bad === 1 ? "" : "s"} in this tank` : res.verdict === "know" ? `💡 ${P}: ${res.n.know} thing${res.n.know === 1 ? "" : "s"} worth knowing` : `✅ ${P}: no conflicts found`;
    const html = `<span>${esc(say)}</span><button type="button" class="link small" id="fitopen">See Why</button>`;
    if (box.dataset.sig !== html) {
      box.innerHTML = html; box.dataset.sig = html; box.className = `fitin fit-${res.verdict}`;
      r.getElementById("fitopen")?.addEventListener("click", () => this._fitFromForm());
    }
  },
  // See Why: the full check; Log Something's typed values are kept for when it closes
  _fitFromForm() {
    const s = this._state, r = this.shadowRoot, p = this._fitFormPick(); if (!p) { this._fitInline(); return; }
    this._fitOpen(p[0].uid, { sp: p[1], count: p[2], back: this._fitFormVals() });
  },
  // Log Something as typed (to put back when the check closes)
  _fitFormVals() {
    const s = this._state, vals = {};
    this.shadowRoot.querySelectorAll("#ov input[id], #ov select[id]").forEach((x) => { if (/^(f_|fnote$|fdate$|ftime$)/.test(x.id) && x.type !== "checkbox") vals[x.id] = x.value; });
    return { ev: s.ev, whatSel: s.whatSel, vals };
  },
});

// ---- First Five Minutes (app only, config `guided`; tests 490-499): the brand-new welcome, the setup's Popular Picks and
// How Many, the first-tank moment on the Ready screen, the tour's first stop done for real, the first-entry moment, Back ----
// what people keep most, per kind (species guide ids; one the guide doesn't have is left out)
const ONB_PICKS = {
  "": ["neon-tetra", "guppy", "betta", "bronze-cory", "neocaridina-shrimp", "nerite-snail"],
  community: ["neon-tetra", "harlequin-rasbora", "bronze-cory", "otocinclus", "guppy", "nerite-snail"],
  planted: ["ember-tetra", "neon-tetra", "otocinclus", "neocaridina-shrimp", "amano-shrimp", "nerite-snail"],
  shrimp: ["neocaridina-shrimp", "amano-shrimp", "ghost-shrimp", "nerite-snail", "otocinclus", "ramshorn-snail"],
  betta: ["betta", "nerite-snail", "ember-tetra", "pygmy-cory", "amano-shrimp", "mystery-snail"],
  goldfish: ["fancy-goldfish", "comet-goldfish"],
  cichlid: ["yellow-lab", "demasoni-cichlid", "acei-cichlid", "red-zebra-cichlid", "electric-blue-hap", "cobalt-blue-zebra"],
  livebearer: ["guppy", "platy", "molly", "endlers-livebearer", "bronze-cory", "nerite-snail"],
  soft: ["discus", "cardinal-tetra", "german-blue-ram", "sterbai-cory", "angelfish", "otocinclus"],
  crystal: ["crystal-red-shrimp", "tiger-shrimp", "amano-shrimp", "otocinclus"],
  axolotl: ["axolotl"],
  brackish: ["figure-8-puffer", "bumblebee-goby", "mono", "archerfish", "molly"],
  saltwater: ["ocellaris-clownfish", "yellowtail-blue-damselfish", "royal-gramma", "firefish-goby", "skunk-cleaner-shrimp", "blue-leg-hermit-crab"],
};
const ONB_COUNT_MAX = 9999;
const ONB_TOUR_SEEN = "fishroom/pref.tourSeen";
const ONB_FIRST_LOG = "fishroom/pref.firstLog"; // "1": the first-entry moment was shown, or this phone already had entries
Object.assign(FishRoomCard.prototype, {
  // nothing saved at all (not even an archived tank, an entry or a supply): only the welcome is drawn
  _onbFresh(tanks, logs, supplies) { return this._onbOn() && !tanks.length && !logs.length && !supplies.length && !this._items(F_TANKS).length && !this._items(F_LOG).length; },
  _onbFreshHtml(body) {
    return `<div class="head onbfresh"><div class="title" role="heading" aria-level="2">🐟 ${esc(this._lbl("title", (this._config && this._config.title) || "Fish Room"))}</div></div>${body}`;
  },
  // per-phone notes the app keeps (only where the card runs on the phone's own data)
  _onbPref(k, v) {
    if (!(this._hass && this._hass.local)) return null;
    try { if (v === undefined) return window.localStorage.getItem(k); window.localStorage.setItem(k, v); } catch (e) { /* storage off: shown again next time, nothing lost */ }
    return null;
  },
  // the tour was seen (done or skipped) on this phone: later tanks go straight to the tank instead
  _onbTourSeen() { return this._onbPref(ONB_TOUR_SEEN) === "1"; },
  // how many of a picked species, as typed ("" = not counted); null when it isn't a whole number in range
  _gdCount(id) {
    const v = String(((this._state.gd || {}).cnt || {})[id] ?? "").trim();
    if (!v || /^0+$/.test(v)) return "";
    return /^\d+$/.test(v) && +v <= ONB_COUNT_MAX ? +v : null;
  },
  _gdPicksHtml() {
    const g = this._state.gd, have = new Set(g.sp || []);
    const picks = (ONB_PICKS[g.kind] || ONB_PICKS[""]).filter((id) => !have.has(id)).map((id) => this.speciesInfo(id)).filter(Boolean).slice(0, 6);
    if (!picks.length) return "";
    const k = onbKind(g.kind);
    return `<div class="muted small onbpickh">${k ? `Popular For ${esc(k[1])}` : "Popular Picks"}</div><div class="onbpicks" role="group" aria-label="Popular Picks">${picks.map((x) => `<button type="button" class="onbpick" data-gdpick="${esc(x.id)}" aria-label="Add ${esc(x.n)}"><span aria-hidden="true">＋</span> ${esc(x.n)}</button>`).join("")}</div>`;
  },
  // a picked species: its name, How Many (number pad) and ✕
  _gdLsRows(sp) {
    const g = this._state.gd;
    return `<div class="onbls" role="group" aria-label="Your Picks">${sp.map((x) => `<div class="onblsr"><span class="onblsn">${esc(x.n)}</span><input class="onbcnt" data-gdcnt="${esc(x.id)}" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" maxlength="6" autocomplete="off" placeholder="How Many?" aria-label="How Many ${esc(x.n)}" value="${esc(((g.cnt || {})[x.id]) || "")}"><button type="button" class="onblsx" data-gdspx="${esc(x.id)}" aria-label="Remove ${esc(x.n)}">✕</button></div>`).join("")}</div>`;
  },
  // after the tank is saved: the counted picks are logged as Added (today), so their numbers come from the log like any other
  async _gdLogCounts(tankId, rows) {
    const failed = []; let ok = 0;
    // (one save for all of them: fish_batch on the phone)
    const all = rows.length ? await this._scriptMany(rows.map((r) => ({ service: "fish_log", data: { tank: tankId, type: "added", what: r.name, count: r.n, date: todayStr() } }))) : [];
    rows.forEach((r, i) => { if (all[i] && all[i].ok) ok++; else failed.push(`${r.name} × ${r.n}`); });
    return { ok, failed };
  },
  // a fish_log save went through (the card's _logVia): the tour's water change stop moves on, and the very first entry gets its moment
  _onbLogged(data) {
    if (!this._onbOn() || !data) return;
    const s = this._state; let redraw = false;
    if (s.coach === 0 && data.type === "wc") { s.coach = 1; redraw = true; }
    if (this._hass && this._hass.local && this._onbPref(ONB_FIRST_LOG) !== "1") {
      const tanks = this._model().tanks, t = tanks.find((x) => x.id === data.tank) || tanks.find((x) => nameKey(x.name) === nameKey(data.tank));
      if (t && !isKitT(t) && !t.sample) {
        const kit = new Set(tanks.filter((x) => isKitT(x) || x.sample).map((x) => x.id));
        const real = this._items(F_LOG).map((it) => parse(it.description) || {}).filter((d) => d.sample !== true && !d.sampleKit && !kit.has(d.tankId));
        // (the Added entries the setup logged for How Many don't count: unpriced, dated today, on a tank added today;
        // any other entry, a priced or older Added too, means this phone already has a log)
        const today = todayStr(), newT = new Set(tanks.filter((x) => x.added === today).map((x) => x.id));
        const setupAdd = (d) => d.type === "added" && (d.price == null || d.price === "") && d.date === today && newT.has(d.tankId);
        const mine = data.type === "added" ? real : real.filter((d) => !setupAdd(d));
        this._onbPref(ONB_FIRST_LOG, "1"); // once, whatever happens next (a phone that already had entries never sees it)
        if (mine.length === 1) {
          const wc = data.type === "wc", next = wc && t.nextWc ? `Next One Due ${pretty(t.nextWc)}` : "";
          s.celebrate = { title: wc ? "First Water Change Logged" : "First Entry Logged", sub: next || `${titleName(t.name)}'s Log Has Started` };
          clearTimeout(this._celebTimer);
          this._celebTimer = setTimeout(() => { if (this._state.celebrate) { this._state.celebrate = null; this._render(); } }, 4200);
          redraw = true;
        }
      }
    }
    if (redraw) this._render();
  },
  _onbCelebHtml() {
    const c = this._state.celebrate; if (!c || c.inTour) return "";
    if (this._state.coach != null && this._state.open && !this._state.modal && !this._state.editing) return ""; // the tour's bubble shows it
    return `<button type="button" class="onbceleb" id="celebrate" role="status" aria-label="${esc(c.title)}. ${esc(c.sub)} Tap To Close"><span class="onbcele small" aria-hidden="true">${"<i></i>".repeat(6)}</span><span class="onbcelei" aria-hidden="true">🎉</span><span class="onbcelet"><b>${esc(c.title)}</b><span>${esc(c.sub)}</span></span></button>`;
  },
  // Android back (app.js goBack asks first): a step back in the setup, the tour closed, the first-entry moment closed
  _onbBack() {
    const s = this._state;
    if (s.celebrate) { s.celebrate = null; clearTimeout(this._celebTimer); this._render(); return true; }
    if (s.modal === "guide" && s.gd && !s.gd.done && s.gd.step > 0 && !s.busy) { this._gdStep(s.gd.step - 1); return true; }
    if (s.coach != null && s.open && !s.modal && !s.editing) { this._onbTourEnd(); this._render(); return true; }
    return false;
  },
});

// ---- Room Equipment (free; tests 2080-2089): equipment that belongs to the room, not a tank (an RO/DI unit and its
// cartridges, the room's air pump, battery backups and UPS, a rack's shared sump, a CO2 cylinder shared by tanks). Each
// piece is a record in todo.fish_supplies with kind "gear" (so backup, restore and the Home Assistant sync carry it with no
// new list; _supList leaves these out of Supplies): {id, kind: "gear", gk (Kind), act (Button Says), every + everyU
// ("d" | "w" | "mo"; 0 / blank = no schedule), gal (or after this many gallons of water: every Water Change and Top Off
// logged since, all tanks), last, added, done [{date, act, gal?}] (newest first, 24 kept), note, bought, price, warranty}.
// It shows under Supplies on Tanks (and the dashboard), and on Today when due.
const RG_KINDS = [["rodi", "RO/DI Unit", "Replaced"], ["air", "Air Pump", "Checked"], ["ups", "Battery Backup / UPS", "Checked"], ["sump", "Sump", "Cleaned"], ["co2", "CO2 Cylinder", "Refilled"], ["pump", "Water Pump", "Cleaned"], ["other", "Other", "Done"]];
const RG_UNITS = [["d", "Days"], ["w", "Weeks"], ["mo", "Months"]];
const RG_VERB = { Cleaned: "Clean", Refilled: "Refill", Replaced: "Replace", Changed: "Change", Checked: "Check", Serviced: "Service" };
const RG = {
  kindOf: (k) => RG_KINDS.find((x) => x[0] === k) || RG_KINDS[RG_KINDS.length - 1],
  actOf: (d) => (GEAR_ACTS.includes(d && d.act) ? d.act : RG.kindOf(d && d.gk)[2]),
  // a date some months on (Jan 31 + 1 month = Feb 28)
  addMonths(date, n) {
    if (!realDate(date)) return null;
    const [y, m, dd] = date.split("-").map(Number), t = (y * 12 + (m - 1)) + n, yy = Math.floor(t / 12), mm = (t % 12) + 1;
    const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    return `${yy}-${String(mm).padStart(2, "0")}-${String(Math.min(dd, last)).padStart(2, "0")}`;
  },
  // a piece as the model reads it (R6): older text read by the shared readers, the record kept as saved: dates
  // ("12/01/2026") by ARC.oldDate, a schedule ("monthly", "every 90", no unit = days) by oldDays, a price ("$25") and
  // gallons by ARC.oldNum; what can't be read is no value here
  clean(x) {
    for (const k of ["last", "added", "bought", "warranty"]) if (x[k] != null && !realDate(x[k])) { const d = oldDate(x[k]); if (d) x[k] = d; else delete x[k]; }
    if (x.every != null && x.every !== "" && typeof x.every !== "number") { const n = oldDays(x.every); if (n > 0) { const u = /^\s*\d+(\.\d+)?\s*$/.test(String(x.every)) ? x.everyU : "d"; x.every = n; x.everyU = u || "d"; } else delete x.every; }
    if (x.every != null && !x.everyU) x.everyU = "d"; // (no unit has always meant days: RG.nextOf)
    for (const k of ["price", "gal"]) if (x[k] != null && typeof x[k] !== "number") { const n = oldNum(x[k]); if (n != null && n >= 0) x[k] = n; else delete x[k]; }
    if (x.note != null && typeof x.note !== "string") x.note = txt(x.note);
    return x;
  },
  nextOf(base, every, u) {
    const n = Number(every);
    if (!realDate(base) || !(n > 0)) return null;
    return u === "mo" ? RG.addMonths(base, n) : addDays(base, u === "w" ? n * 7 : n);
  },
  everyTxt(d) {
    const n = Number(d.every), u = RG_UNITS.find((x) => x[0] === d.everyU) || RG_UNITS[0], g = Number(d.gal) > 0 ? `${fmtNum(d.gal)} gal` : "";
    const t = n > 0 ? `Every ${n === 1 ? u[1].replace(/s$/, "") : `${n} ${u[1]}`}` : "";
    return t && g ? `${t} Or ${g}` : t || (g ? `Every ${g}` : "");
  },
};
Object.assign(FishRoomCard.prototype, {
  // the pieces as saved (records of the supplies list with kind "gear")
  _rgList() {
    return this._items(F_SUP).filter((it) => it && typeof it === "object").map((it) => ({ it, d: parse(it.description) })).filter((x) => x.d && x.d.kind === "gear").map(({ it, d }) => RG.clean({ ...d, uid: it.uid, name: txt(it.summary) || "Equipment" }));
  },
  // gallons of water every tank took since a date (after it): Water Changes (the percent of the tank's size) and Top Offs
  _rgGalSince(since) {
    const m = this._model(); // (worked out once per date for each version of the data: Today asks for 8 days)
    if (this._rgGalM !== m) { this._rgGalM = m; this._rgGalC = new Map(); }
    const ck = String(since || "");
    if (this._rgGalC.has(ck)) return this._rgGalC.get(ck);
    let n = 0;
    for (const t of this._model().tanks || []) {
      if (t.broken || isKitT(t)) continue;
      const vol = this._spGal(t);
      for (const l of t.logs || []) {
        const d = l._d || {}; if (!realDate(d.date) || (since && d.date <= since)) continue;
        if (d.type === "topoff" && +d.gal > 0) n += +d.gal;
        else if (d.type === "wc" && vol > 0 && +d.pct > 0 && +d.pct <= 100) n += (vol * +d.pct) / 100;
      }
    }
    n = Math.round(n * 10) / 10; this._rgGalC.set(ck, n);
    return n;
  },
  // one piece's state today: {next, left (days; < 0 late), galUsed, galLeft, due, late, act}
  _rgState(x, today = todayStr()) {
    const act = RG.actOf(x), base = realDate(x.last) ? x.last : realDate(x.added) ? x.added : null;
    const next = this._rgNext(base, x, today), left0 = next ? daysBetween(today, next) : null;
    const left = left0 != null && left0 < 0 ? -this._lateDays(null, next, today) : left0; // (Away Dates: a Whole Room trip's days don't count)
    const gal = Number(x.gal) > 0 ? Number(x.gal) : 0, galUsed = gal ? this._rgGalSince(base) : 0;
    const galDue = gal > 0 && galUsed >= gal, timeDue = left != null && left <= 0;
    return { act, base, next, left, gal, galUsed, galLeft: gal ? Math.max(0, Math.round((gal - galUsed) * 10) / 10) : null, due: galDue || timeDue, late: left != null && left < 0 ? -left : 0, galDue };
  },
  // a piece's next due date from base (its last date), moved onto a Maintenance Day (MAINT) when the setting is on
  _rgNext(base, x, today = todayStr()) {
    const next = RG.nextOf(base, x.every, x.everyU), ms = this._maintSet(); if (!next || !ms) return next;
    const n = Number(x.every), days = x.everyU === "mo" ? n * 30 : x.everyU === "w" ? n * 7 : n;
    return maintSnap(next, ms, { today, lastDone: realDate(x.last) ? x.last : "", every: days, exact: x.maintExact === true });
  },
  _rgTitle(x, act) { const n = titleName(x.name); return act === "Bulb Changed" ? `Change ${n} Bulb` : RG_VERB[act] ? `${RG_VERB[act]} ${n}` : n; },
  _rgDoneToday() {
    const today = todayStr();
    return this._rgList().filter((x) => Array.isArray(x.done) && x.done[0] && x.done[0].date === today).map((x) => ({ kind: "gear", title: `${GEAR_ACTS.includes(x.done[0].act) ? x.done[0].act : RG.actOf(x)} ${titleName(x.name)}`, sub: "Room Equipment", tank: `rg:${x.uid}` }));
  },
  // the Room Equipment section (under Supplies on Tanks and the dashboard)
  _rgHtml() {
    const list = this._rgList(), today = todayStr();
    const rows = list.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" })).map((x) => {
      try {
        const st = this._rgState(x, today), ev = RG.everyTxt(x);
        // Due first (AGENTS.md rule 10): the big line is when it is due (Overdue red, due within 3 days amber), the small line when it
        // was last done and how often; no schedule: the last date is the big line
        const lastT = realDate(x.last) ? `${st.act} ${agoT(x.last)}` : "Never Logged";
        const sitR = this._awaySitter(null);
        const due = st.galDue && !sitR ? "Due Now: Gallons Reached" : st.next || st.galDue ? dueSayS(st.galDue ? 0 : st.left, sitR) : "";
        const line1 = due || lastT, cls1 = st.galDue && !sitR ? "neg" : due ? dueClsS(st.galDue ? 0 : st.left, sitR) : "";
        const wEnd = realDate(x.warranty) ? (x.warranty < today ? `Warranty Ended ${prettyIn(x.warranty)}` : `Warranty Until ${prettyIn(x.warranty)}`) : "";
        const line2 = [due ? lastT : "", ev || "No Schedule", st.gal ? `${fmtNum(st.galUsed)} Of ${fmtNum(st.gal)} gal Used` : "", wEnd].filter(Boolean).join(" · ");
        return `<div class="suprow rgrow"><button class="supinfo" data-rgopen="${esc(x.uid)}" aria-label="${esc(x.name)}, ${esc(line1)}"><b>${esc(x.name)}</b><br><span class="duebig ${cls1}">${esc(line1)}</span><br><span class="small muted">${esc(line2)}</span></button>
          <button class="qb rgdone" data-rgdone="${esc(x.uid)}" aria-label="${esc(st.act)}: ${esc(x.name)}">✓ ${esc(st.act)}</button></div>`;
      } catch (e) { return `<div class="suprow">⚠️ Can't Show This One</div>`; }
    }).join("");
    // (shown once there is a piece: the app adds the first from the Tanks ⋮ menu, Add Room Equipment)
    return list.length ? `${this._sect("Room Equipment", { major: true, right: `<button class="primary alt small" id="rgadd" aria-label="Add Room Equipment">➕ Equipment</button>` })}<style>.suprow .qb.rgdone { min-height: 48px; min-width: 48px; white-space: nowrap; }</style><div class="suplist">${rows}</div>` : "";
  },
  _rgOpen(uid) { Object.assign(this._state, { open: null, modal: "roomgear", rgEdit: uid || null, confirmRgDel: null }); this._render(); this._appFocus = "#mtitle"; if (this._appDoFocus) this._appDoFocus(); },
  // @lazy extras (dashboard bundle: fetched on first use, build/build.js; the app and tests load this file whole)
  _rgFormHtml(x) {
    const s = this._state, v = (k) => esc(x && x[k] != null ? x[k] : ""), gk = x ? RG.kindOf(x.gk)[0] : "rodi", act = x ? RG.actOf(x) : RG.kindOf(gk)[2];
    const st = x ? this._rgState(x) : null, more = x && (x.bought || x.price != null || x.warranty || x.note);
    const hist = x && Array.isArray(x.done) && x.done.length ? `<div class="esec"><div class="elabel">History</div>${x.done.slice(0, 6).map((h) => `<div class="small muted">${esc(GEAR_ACTS.includes(h.act) ? h.act : act)} ${esc(prettyIn(h.date))}${+h.gal > 0 ? ` · ${esc(fmtNum(h.gal))} gal` : ""}</div>`).join("")}</div>` : "";
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${x ? `Edit ${esc(x.name)}` : "Add Room Equipment"}</div><button class="x" id="close" aria-label="Close">✕</button></div>
      ${x ? `<button class="primary" id="rg_do" style="width:100%;min-height:48px;margin-bottom:8px">✓ ${esc(st.act)} Today</button>` : ""}
      <label>Name<input id="rg_name" maxlength="200" value="${v("name")}" placeholder="e.g. RO/DI Cartridges, Air Pump Battery"></label>
      <div class="row2"><label>Kind<select id="rg_kind">${RG_KINDS.map(([k, n]) => `<option value="${k}" ${k === gk ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
      <label>Button Says<select id="rg_act">${GEAR_ACTS.map((a) => `<option value="${esc(a)}" ${a === act ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></label></div>
      <div class="row2"><label>Every<input id="rg_every" inputmode="numeric" value="${x && +x.every > 0 ? esc(x.every) : ""}" placeholder="Blank = No Schedule"></label>
      <label>Every Unit<select id="rg_unit">${RG_UNITS.map(([k, n]) => `<option value="${k}" ${k === (x && x.everyU ? x.everyU : x && x.every != null ? "d" : gk === "rodi" ? "mo" : "d") ? "selected" : ""}>${n}</option>`).join("")}</select></label></div>
      <div data-rgrodi ${gk === "rodi" || (x && +x.gal > 0) ? "" : "hidden"}><label>Or After (Gallons)<input id="rg_gal" inputmode="decimal" value="${x && +x.gal > 0 ? esc(fmtNum(x.gal)) : ""}" placeholder="Optional, e.g. 200"></label>
      <div class="muted small">Counts the gallons of every water change and top off logged since, from all tanks.</div></div>
      <div class="row2"><label>Last Done<input id="rg_last" type="date" value="${v("last")}"></label><span></span></div>
      <details class="esect" ${more ? "open" : ""}><summary>More</summary>
        <div class="row2"><label>Bought On<input id="rg_bought" type="date" value="${v("bought")}"></label><label>Price $<input id="rg_price" inputmode="decimal" value="${x && x.price != null ? esc(fmtNum(x.price)) : ""}" placeholder="Optional"></label></div>
        ${x && x.buyId ? `<div class="muted small">💰 Logged As A Purchase In Money</div>` : `<label class="chk" data-rgbuy style="min-height:48px${x && x.price != null ? "" : ";display:none"}"><input type="checkbox" id="rg_buy" ${!x || x.price == null ? "checked" : ""}> Log As A Purchase In Money</label>`}
        <div class="row2"><label>Warranty Until<input id="rg_warr" type="date" value="${v("warranty")}"></label><span></span></div>
        <label>Note (Optional)<input id="rg_note" maxlength="500" value="${v("note")}" placeholder="e.g. 5-stage, 75 GPD membrane"></label>
      </details>
      ${hist}
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="rgcancel">Cancel</button><button class="primary" id="rgsave" ${s.busy === "rg" ? "disabled" : ""}>Save</button></div>
      ${x ? `<div class="foot"><span></span><button class="link danger" id="rgdel" style="min-height:48px;min-width:48px">${s.confirmRgDel === x.uid ? "Tap Again To Delete" : "🗑️ Delete"}</button></div>` : ""}
    </div></div>`;
  },
  async _rgWrite(uid, changes) {
    const it = this._items(F_SUP).find((x) => x.uid === uid);
    if (!it) return { ok: false, error: "That equipment is gone (deleted elsewhere?)" };
    const d = this._stamp(F_SUP, { ...parse(it.description), ...changes });
    for (const k of Object.keys(d)) if (d[k] === undefined || d[k] === null) delete d[k]; // (empty means absent)
    try { await this._hass.callService("todo", "update_item", { entity_id: F_SUP, item: uid, description: JSON.stringify(d) }); return { ok: true, d, name: it.summary }; }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  },
  // ✓ Replaced (or its word): today becomes Last Done, with the gallons it had used; Undo puts the old dates back
  async _rgDone(uid) {
    const x = this._rgList().find((y) => y.uid === uid);
    if (!x) { this._refuse("That equipment is gone (deleted elsewhere?)"); return false; }
    const st = this._rgState(x), today = todayStr(), before = { last: x.last ?? null, done: Array.isArray(x.done) ? x.done : null };
    const done = [{ date: today, act: st.act, ...(st.gal ? { gal: st.galUsed } : {}) }, ...(before.done || [])].slice(0, 24);
    const w = await this._rgWrite(uid, { last: today, done });
    if (!w.ok) { this._toast(`⚠️ Not Saved: ${w.error}`); return false; }
    const at = w.d.updated;
    const nx = this._rgNext(today, { ...x, last: today }, today), tail = nx ? ` · Next ${prettyIn(nx)}` : st.gal ? ` · Next After ${fmtNum(st.gal)} gal` : "";
    this._spUndoToast(`✅ ${st.act}: ${x.name}${tail}`, async () => {
      const now = parse((this._items(F_SUP).find((y) => y.uid === uid) || {}).description);
      if (String(now.updated) !== String(at)) { this._toast(`⚠️ Couldn't Undo: ${x.name} Changed Since`); return; }
      const w2 = await this._rgWrite(uid, before);
      this._toast(w2.ok ? `↩️ Undone: ${st.act} · ${x.name}` : `⚠️ Couldn't Undo: ${w2.error}`); this._render();
    });
    this._render();
    return true;
  },
  async _rgSubmit(x) {
    const r = this.shadowRoot, s = this._state;
    if (s.busy) return;
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const name = g("rg_name");
    if (!name) { this._refuse("Give The Equipment A Name"); return; }
    const it = x ? this._items(F_SUP).find((y) => y.uid === x.uid) : null;
    if (x && !it) { this._refuse("That equipment is gone (deleted elsewhere?)"); return; }
    const old = it ? parse(it.description) : {};
    // a box left as drawn keeps what was saved, exactly (R6: older text such as "monthly", "12/01/2026", "$25" is never
    // rewritten or deleted by a save that didn't change it)
    const un = (id) => { if (!x) return false; const el = r.getElementById(id); if (!el) return true; return el.tagName === "SELECT" ? el.selectedIndex === Math.max(0, [...el.options].findIndex((o) => o.defaultSelected)) : el.value === el.defaultValue; };
    const rd = (id, f) => (un(id) ? { v: null, keep: true } : f(g(id)));
    const ev = rd("rg_every", (t) => readNum(t, "days", "Every")), gal = rd("rg_gal", (t) => readNum(t, "amount", "Gallons")), pr = rd("rg_price", (t) => readNum(t, "money", "Price"));
    const last = rd("rg_last", (t) => readDate(t, { label: "Last Done Date" })), bought = rd("rg_bought", (t) => readDate(t, { label: "Bought On Date" })), warr = rd("rg_warr", (t) => readDate(t, { future: true, label: "Warranty Date" }));
    for (const y of [ev, gal, pr, last, bought, warr]) if (y.err) { this._toast(y.err); return; }
    // Every is up to 3,650 days in its unit too (520 weeks, 121 months), as equipment on a tank (R8)
    { const u = g("rg_unit"), k = u === "mo" ? 30 : u === "w" ? 7 : 1, n = ev.keep ? (un("rg_unit") ? 0 : Number(x && x.every)) : ev.v;
      if (n > 0 && n * k > MAX_DAYS) { const cap = Math.floor(MAX_DAYS / k); this._refuse(`Every Must Be 0 To ${cap.toLocaleString("en-US")} ${u === "mo" ? "Months" : u === "w" ? "Weeks" : "Days"}`); return; } }
    if (this._rgList().some((y) => supKey(y.name) === supKey(name) && (!x || y.uid !== x.uid))) { this._refuse(`${name} is already in Room Equipment`); return; }
    const gk = RG.kindOf(g("rg_kind"))[0];
    const d = { ...old, id: old.id || `rg-${Date.now()}`, kind: "gear", gk };
    ["act", "every", "everyU", "gal", "last", "bought", "price", "warranty", "note"].forEach((k) => delete d[k]);
    const keep = (...ks) => ks.forEach((k) => { if (old[k] !== undefined) d[k] = old[k]; else delete d[k]; });
    if (un("rg_kind")) keep("gk");
    const act = g("rg_act"); if (un("rg_act") && un("rg_kind")) keep("act"); else if (GEAR_ACTS.includes(act) && act !== RG.kindOf(gk)[2]) d.act = act;
    if (ev.keep && un("rg_unit")) keep("every", "everyU");
    else { const n = ev.keep ? Number(x.every) : ev.v; if (n > 0) { d.every = n; d.everyU = RG_UNITS.some((u) => u[0] === g("rg_unit")) ? g("rg_unit") : "d"; } }
    if (gal.keep) keep("gal"); else if (gal.v > 0) d.gal = gal.v;
    if (last.keep) keep("last"); else if (last.v) d.last = last.v;
    if (bought.keep) keep("bought"); else if (bought.v) d.bought = bought.v;
    if (pr.keep) keep("price"); else if (pr.v != null) d.price = pr.v;
    if (warr.keep) keep("warranty"); else if (warr.v) d.warranty = warr.v;
    if (un("rg_note")) keep("note"); else if (g("rg_note")) d.note = g("rg_note");
    if (!x && !d.added) d.added = todayStr(); // (a new piece: its schedule counts from today)
    const same = (o) => JSON.stringify(Object.entries(o).filter(([k]) => k !== "updated" && k !== "v").sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    const prV = pr.keep ? (x && typeof x.price === "number" ? x.price : null) : pr.v; // (the price as read, for a purchase)
    const buyBox = r.getElementById("rg_buy"), buy = !!(buyBox && buyBox.checked && prV > 0 && !old.buyId);
    if (x && !buy && name === it.summary && same(d) === same(old)) { this._toast("No Changes"); Object.assign(s, { modal: null, rgEdit: null, confirmRgDel: null }); this._render(); return; }
    // Log As A Purchase In Money (ticked, with a price, never logged for this piece before): an Equipment purchase on the
    // Bought On date, made first so the piece keeps its id (buyId) and is never logged twice; Undo takes the purchase back
    this._stamp(F_SUP, d);
    s.busy = "rg"; this._render();
    let bought1 = null;
    if (buy) {
      const e = { type: "expense", what: name, price: prV, cat: "Equipment", extra: { roomGear: d.id } };
      const bOn = bought.keep ? (x && realDate(x.bought) ? x.bought : null) : bought.v;
      if (bOn && bOn !== todayStr()) e.date = bOn;
      const res = await this._script("fish_log", e);
      if (!res.ok || !res.id) { s.busy = null; this._toast(`⚠️ Not Saved: ${this._failTxt(res.error || "No Entry Made")}`); this._render(); return; }
      bought1 = res; d.buyId = res.id;
    }
    try {
      if (x) await this._hass.callService("todo", "update_item", { entity_id: F_SUP, item: x.uid, rename: name, description: JSON.stringify(d) });
      else await this._hass.callService("todo", "add_item", { entity_id: F_SUP, item: name, description: JSON.stringify(d) });
      const msg = `✅ ${x ? "Saved" : "Added"} ${name}`;
      if (bought1) {
        // Undo: the purchase goes; the piece stays, free to be logged again
        const rid = d.id, more = async () => { const p = this._rgList().find((y) => y.id === rid); if (p && p.buyId === bought1.id) await this._rgWrite(p.uid, { buyId: undefined }); return " · Equipment Kept"; };
        this._toastUndo(`${msg} · 💰 Logged In Money: ${fmtMoney(prV)}`, F_LOG, bought1.id, more);
      } else this._toast(msg);
      Object.assign(s, { modal: null, rgEdit: null, confirmRgDel: null });
    } catch (e) {
      if (bought1) await this._undoQuiet(F_LOG, bought1.id); // (the piece wasn't saved: nor is its purchase)
      this._toast(`⚠️ Not Saved: ${e.message || e}`);
    }
    s.busy = null; this._render();
  },
  async _rgDelete(x) {
    const s = this._state;
    if (s.confirmRgDel !== x.uid) {
      s.confirmRgDel = x.uid; const db = this.shadowRoot.getElementById("rgdel"); if (db) db.textContent = "Tap Again To Delete";
      this._armFor("rgdel", () => s.confirmRgDel === x.uid, () => { s.confirmRgDel = null; const b = this.shadowRoot.getElementById("rgdel"); if (b) b.textContent = "🗑️ Delete"; });
      return;
    }
    if (this._armFresh("rgdel")) return;
    try {
      const it = this._items(F_SUP).find((y) => y.uid === x.uid);
      await this._hass.callService("todo", "remove_item", { entity_id: F_SUP, item: x.uid });
      await this._tombstone(F_SUP, it);
      this._toast(`🗑️ Deleted: ${x.name}`);
      Object.assign(s, { modal: null, rgEdit: null, confirmRgDel: null });
    } catch (e) { this._toast(`⚠️ Couldn't Delete: ${e.message || e}`); }
    this._render();
  },
  // @lazy end
  _rgBind(r) {
    const s = this._state;
    r.getElementById("rgadd")?.addEventListener("click", () => this._rgOpen(null));
    r.getElementById("rgmenu")?.addEventListener("click", () => this._rgOpen(null));
    r.querySelectorAll("[data-rgopen]").forEach((el) => el.addEventListener("click", () => this._rgOpen(el.dataset.rgopen)));
    r.querySelectorAll("[data-rgdone]").forEach((el) => el.addEventListener("click", this._once(`rgdone|${el.dataset.rgdone}`, () => this._rgDone(el.dataset.rgdone))));
    if (s.modal !== "roomgear") return;
    const x = s.rgEdit ? this._rgList().find((y) => y.uid === s.rgEdit) : null;
    // Kind: its usual button word (until Button Says is picked by hand) and, for an RO/DI unit, the gallons box
    const kind = r.getElementById("rg_kind"), act = r.getElementById("rg_act");
    let actTouched = !!(x && x.act);
    act?.addEventListener("change", () => { actTouched = true; });
    kind?.addEventListener("change", () => {
      const k = RG.kindOf(kind.value);
      if (act && !actTouched) act.value = k[2];
      const box = r.querySelector("[data-rgrodi]"); if (box && !(x && +x.gal > 0)) box.hidden = k[0] !== "rodi";
      const u = r.getElementById("rg_unit"), e = r.getElementById("rg_every"); if (u && e && !e.value) u.value = k[0] === "rodi" ? "mo" : "d";
    });
    r.getElementById("rgcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; Object.assign(s, { modal: null, rgEdit: null, confirmRgDel: null }); this._render(); });
    r.getElementById("rgsave")?.addEventListener("click", () => this._rgSubmit(x));
    r.getElementById("rg_price")?.addEventListener("input", (e) => { const b = r.querySelector("[data-rgbuy]"); if (b) b.style.display = e.target.value.trim() ? "" : "none"; });
    r.getElementById("rgdel")?.addEventListener("click", () => x && this._rgDelete(x));
    r.getElementById("rg_do")?.addEventListener("click", this._once(`rgdone|${x && x.uid}`, async () => { const ok = x && (await this._rgDone(x.uid)); if (ok) { Object.assign(s, { modal: null, rgEdit: null }); this._render(); } return ok; }));
  },
});

if (!customElements.get("fish-room-card")) customElements.define("fish-room-card", FishRoomCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "fish-room-card", name: "Fish Room", description: "Tanks, water changes, sales" });
})();
