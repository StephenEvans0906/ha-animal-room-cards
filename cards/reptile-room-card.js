// Reptile Room card for Home Assistant (custom:reptile-room-card).
// Data lives in local_todo lists; each item's description is a JSON record. Moved out of animal-room-cards.js (Phase R0).
(() => {
const { realDate, readNum, readDate } = window.ARC;
const { esc, parse, todayStr, dnum, DAY, addDays, daysBetween, nextSat, pretty, prettyShort, prettyIn, noteTxt, ago, fmtMoney, g2oz, fmtG, nameKey, nameMatch, readSensor, resolveTgt, loadHist, histChartHtml, RoomCardBase, STYLE } = window.ARC;

// ======================= REPTILES =======================
const R_ANIMALS = "todo.reptiles", R_LOG = "todo.reptile_log", R_FREEZER = "todo.reptile_freezer";
// Supplies (Phase R9): one item per supply (summary = name): {id, qty, unit, low, expires, note, updated}
const R_SUP = "todo.reptile_supplies";
// Sync-ready (Phase R10): a deletion marker for every deleted reptile record (summary = its id; {id, list, deleted, summary, v})
const R_DEL = "todo.reptile_deleted";
// CSV: text cells that start like a formula get a ' (so a spreadsheet doesn't run them); a BOM so Excel reads accents
const rCsvCell = (v) => { if (v == null) return ""; if (typeof v === "number") return String(v); let s = String(v); if (/^[=+\-@]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const R_BOM = "\uFEFF";
const rCsv = (rows) => R_BOM + rows.map((r) => r.map(rCsvCell).join(",")).join("\r\n") + "\r\n";
// Home Assistant's feeding schedule (script.reptile_feeding_due, kept in this sensor): the one place the Saturday rules live.
// The card uses its due dates when the sensor is there and current; the phone app (no sensor) works them out below.
const R_SCHEDULE = "sensor.reptile_feeding_schedule";
const R_BLUE_MAX = 14; // days In Blue with no shed logged before the snake comes back to the feeding list
const R_LABEL = { med: "Medication", dose: "Dose Given", move: "Moved", pair: "Paired", clutch: "Clutch Laid", care: "Care", gear: "Gear", feed: "Fed", refuse: "Refused", blue: "In Blue", shed: "Shed", weight: "Weighed", waste: "Waste", handle: "Handled", clean: "Cleaned", vet: "Vet", note: "Note", reading: "Temp / RH", freezer: "Freezer", expense: "Expense", sale: "Sale" };
const R_FORM = ["note", "feed", "refuse", "blue", "shed", "weight", "waste", "handle", "clean", "vet", "med", "dose", "move", "pair", "clutch"];
// Care schedules (Phase R8): optional per animal (`care: {key: days}`; blank = not tracked, 0 = none), logged as
// type "care" with `care: <key>` and `what` = the done word
const R_CARE = [["mist", "Misting", "Misted", "💦"], ["water", "Water Change", "Water Changed", "💧"], ["spot", "Spot Clean", "Spot Cleaned", "🧹"], ["substrate", "Full Substrate Change", "Substrate Changed", "🪣"], ["dust", "Calcium / Vitamin Dusting", "Dusted", "🧂"], ["soak", "Soak", "Soaked", "🛁"]];
// Enclosure gear: `gear: [{name, kind, every, last}]`; a ✓ logs type "gear" with `what` = the name, `act` = the word
const R_GEAR_KINDS = [["uvb", "UVB Bulb", "Bulb Changed", 182], ["heat", "Heat Bulb", "Replaced", 0], ["other", "Other", "Done", 0]];
// (a piece with no kind, as Corkbark makes them, says "Replaced" as Corkbark does: rmodel.js gearAct, R8 #22)
const gearAct = (g) => (R_GEAR_KINDS.find((k) => k[0] === g.kind) || [0, 0, "Replaced"])[2];
const R_GEAR_MAX = 3;
// Edit's gear boxes (R9 blocker 1): what each box shows for a stored row, so a box left as shown keeps what was stored.
// A row with no kind shows Kind "Not Set" (kept as no kind, as Corkbark makes them); a kind no list has shows As Saved.
const rGearObj = (g) => !!g && typeof g === "object" && !Array.isArray(g);
const rGearShown = (g0) => { const g = rGearObj(g0) ? g0 : {}; return { name: rTxt(g.name).trim(), kind: g.kind == null ? "" : String(g.kind).trim(), every: String(g.every ?? "").trim(), last: RR.readDate(g.last) }; };
const rGearKindOpts = (g) => { const k = g.kind == null ? "" : String(g.kind).trim(), o = [["", "Not Set"], ...R_GEAR_KINDS.map(([v, n]) => [v, n])]; if (k && !o.some((x) => x[0] === k)) o.push([k, `${k} (As Saved)`]); return o; };
// (gear past the three rows Edit shows is kept and named, as Corkbark names it: R9 #19)
const rGearMore = (a) => { const n = (a && Array.isArray(a.gear) ? a.gear : []).slice(R_GEAR_MAX).filter((g) => rGearObj(g) && rTxt(g.name).trim()).length; return n ? `<div class="muted small">${n} more gear piece${n === 1 ? " is" : "s are"} saved but not shown here.</div>` : ""; };
const R_CATS = ["Supplies", "Food", "Enclosure", "Heat / Light", "Vet", "Animal", "Other"];
const R_SALE_CATS = ["Animal", "Feeders", "Supplies", "Other"];
const rTitleCase = (s) => String(s || "").replace(/(^|[\s-/])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
const rLogDate = (s) => {
  if (!s) return "";
  const d = new Date(dnum(s));
  if (isNaN(d)) return s;
  const opts = s.slice(0, 4) === todayStr().slice(0, 4)
    ? { month: "short", day: "numeric", timeZone: "UTC" }
    : { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" };
  return d.toLocaleDateString("en-US", opts);
};
// Display names by animal id. The id (and the todo item's summary, used by the scripts) stays unchanged.
const R_DISPLAY = window.ARC.DISPLAY_NAMES;
// Deep-link keys (?animal=<key>) from the Home dashboard that differ from the animal's id or name.
const R_LINK_ALIASES = { snakey: "gtp", betty: "carpet", loki: "bp_jennie", kyle: "cham", zachary_s_ball: "bp", liam_s_ball: "bp_liam2", cal_king: "calking" };
const rSlug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
// "Fed Today", "Fed Yesterday", "Fed 3 Days Ago", "5 Weeks Ago", "3 Months Ago": Corkbark's words (rmodel.js ago; Stephen,
// Jan 1 2027: Corkbark's wording wins on this card). A day still to come: "Tomorrow" or its date. Only this card: the Fish
// Room and Isopod cards keep their own short "3d Ago" (shared.js ago / agoI), as Siphon and Leaflitter say it.
const agoT = (s) => {
  if (!s) return "";
  const d = daysBetween(s, todayStr());
  if (isNaN(d)) return "";
  if (d <= 0) return d === 0 ? "Today" : d === -1 ? "Tomorrow" : prettyIn(s);
  if (d === 1) return "Yesterday";
  if (d < 14) return `${d} Days Ago`;
  if (d < 70) return `${Math.round(d / 7)} Weeks Ago`;
  return `${Math.round(d / 30.4)} Months Ago`;
};
// Due first: due within this many days shows amber (the same in all three apps)
const R_DUE_SOON = 3;
const titleName = (x) => String(x == null ? "" : x).trim().replace(/\s+/g, " ").replace(/(^|[\s(])(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());
// Search: accents and case folded; a query matches when every word of it is found
const rFold = (x) => String(x == null ? "" : x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const rSearch = (model, q) => {
  const words = rFold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return { animals: [], freezer: [], logs: [], n: 0 };
  const hit = (parts) => { const h = rFold(parts.filter(Boolean).join(" ")); return words.every((w) => h.includes(w)); };
  const animals = model.animals.filter((a) => hit([a.name, a.realName, a.species, a.morph, a.hets, a.sex, a.enclosure, a.notes, a.prey, a.archived ? "archived" : ""]));
  const freezer = model.fz.filter((f) => hit([f.name, f.vendor, f.id]));
  const byId = model.byId || {};
  const logs = model.logs.slice().reverse().filter((l) => { const d = l._d, an = byId[d.animalId]; return hit([l.summary, d.note, d.what, d.prey, d.buyer, d.seller, d.platform, d.cat, d.quality, an && an.name, d.date, d.date && realDate(d.date) ? prettyIn(d.date) : ""]); });
  return { animals: animals.slice(0, 50), freezer: freezer.slice(0, 50), logs: logs.slice(0, 50), nLogs: logs.length, n: animals.length + freezer.length + logs.length };
};
const fmtCount = (n) => (typeof n === "number" && isFinite(n) ? n.toLocaleString("en-US") : String(n == null ? "" : n));
const fmtSigned = (n) => (n < 0 ? `−${fmtMoney(Math.abs(n))}` : fmtMoney(n));
// Bad-record guard: records are cleaned on the way in, so one odd record (a number where text belongs, a description
// that isn't an object) can't stop the page; anything still failing shows as "⚠️ Can't Show This Record".
const rTxt = (v) => (typeof v === "string" ? v : typeof v === "number" && isFinite(v) ? String(v) : "");
// THE reader for every stored number on this card (D9, one reader per value): a number, or text that plainly is one: "$12",
// "1,250.50" (a comma only before exactly three digits), "30g" / "30 g", "60%", "7 days". "1,5", "0x10", "1e3", "abc" → null.
const rNum = (v) => {
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  let t = v.trim().replace(/^\$\s*/, "").replace(/\s*(g|grams?|%|days?|d)\.?$/i, "");
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, "");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? +t : null;
};
const rNum0 = (v) => rNum(v) || 0; // (a sum's term: unreadable is nothing)
// Corkbark's readers for old stored text (R6: one reading of a record in the app and on this card). A copy of
// apps/reptile/www/rmodel.js readNum / readRange / readDate / readDays / readExpiry / sexOf (that file isn't in the
// dashboard bundle); test3290 runs both on the same values and fails when they part. Used for the model only: stored
// text is never rewritten by reading it.
const RR = (() => {
  const NUM_RE = /^[-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|^[-+]?\.\d+/;
  const readNum = (v) => {
    if (typeof v === "number") return isFinite(v) ? v : null;
    if (typeof v !== "string") return null;
    const s = v.trim().replace(/^(?:about|approx\.?|around|every|~|\$|≈)\s*/i, "").replace(/^\$/, "");
    const m = s.match(NUM_RE); if (!m) return null;
    if (/^\s*[,./:]\s*\d|^[xXeEbBoO]\s*\d|^\d|^\s+\d/.test(s.slice(m[0].length))) return null;
    const n = +m[0].replace(/,/g, ""); return isFinite(n) ? n : null;
  };
  const num = (v) => (v == null || v === "" || typeof v === "object" || typeof v === "boolean" ? null : readNum(v));
  const readRange = (v) => {
    if (Array.isArray(v)) return v.length === 2 && num(v[0]) != null && num(v[1]) != null && num(v[0]) <= num(v[1]) ? [num(v[0]), num(v[1])] : null;
    if (typeof v !== "string") return null;
    const m = v.trim().match(/^~?\s*(-?\d+(?:\.\d+)?)\s*(?:°?\s*[FfCc%])?\s*(?:-|–|—|to)\s*(-?\d+(?:\.\d+)?)(?![\d,.])/);
    if (!m) return null; const a = +m[1], b = +m[2]; return a <= b ? [a, b] : null;
  };
  // a temperature range in text (Day / Night Temps), in °F unless it is Celsius: the unit written on the range itself wins
  // ("84-88°F (29-31°C)" is °F, "29-31°C (84-88°F)" is °C, "28–30 C"); with none on it, °C written elsewhere
  // means °C only under 50; otherwise (no unit on it, none or only °F elsewhere) a range up to 38 ("26-32", "32-38", the
  // "24-27" of "24-27 (75-80°F)": no animal is kept near freezing) is °C and one above ("39-46", a hibernation fridge)
  // stays °F (R8 #14, R9 #6, R10 #11). Celsius is turned into °F.
  const readTemp = (v) => {
    const r = readRange(v); if (!r || typeof v !== "string") return r;
    const m = v.trim().match(/^~?\s*-?\d+(?:\.\d+)?\s*(°?\s*[FfCc](?![a-z]))?\s*(?:-|–|—|to)\s*-?\d+(?:\.\d+)?\s*(°?\s*[FfCc](?![a-z]))?/);
    const own = m ? (m[2] || m[1] || "").replace(/[°\s]/g, "").toUpperCase() : "", hasF = /\d\s*°?\s*F(?![a-z])/i.test(v), hasC = /\d\s*°?\s*C(?![a-z])/i.test(v);
    const c = own ? own === "C" : hasC ? r[1] < 50 : r[1] <= 38;
    return c ? r.map((x) => Math.round(x * 1.8 + 32)) : r;
  };
  const MON3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], mon = (x) => MON3.indexOf(x.slice(0, 3).toLowerCase()) + 1;
  const readDate = (v) => {
    if (typeof v !== "string") return "";
    const s = v.trim(); if (realDate(s)) return s;
    let y, m, d, x;
    if ((x = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/))) [y, m, d] = [x[1], x[2], x[3]];
    else if ((x = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) [m, d, y] = [x[1], x[2], x[3]];
    else if ((x = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/)) && mon(x[1])) [m, d, y] = [mon(x[1]), x[2], x[3]];
    else if ((x = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/)) && mon(x[2])) [m, d, y] = [mon(x[2]), x[1], x[3]];
    else return "";
    const out = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    return +y >= 1900 && +y <= 2100 && realDate(out) ? out : "";
  };
  const DAYS_W = { daily: 1, "every day": 1, "every other day": 2, weekly: 7, "every week": 7, biweekly: 14, fortnightly: 14, "every other week": 14, "every two weeks": 14, monthly: 30, "every month": 30, quarterly: 90, yearly: 365, "every year": 365 };
  const readDays = (v) => {
    if (typeof v !== "string") return num(v);
    const s = v.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, ""); if (DAYS_W[s]) return DAYS_W[s];
    const r = readRange(s), n = r ? r[0] : readNum(s); if (n == null) return null;
    return n * (/\bweeks?\b|\bwks?\b/.test(s) ? 7 : /\bmonths?\b|\bmos?\b/.test(s) ? 30 : /\byears?\b|\byrs?\b/.test(s) ? 365 : 1);
  };
  const readExpiry = (v) => {
    const d = readDate(v); if (d || typeof v !== "string") return d;
    const s = v.trim(); let y, m, x;
    if ((x = s.match(/^(\d{1,2})\s*[/.-]\s*(\d{4})$/))) [m, y] = [+x[1], +x[2]];
    else if ((x = s.match(/^(\d{4})[-/](\d{1,2})$/))) [y, m] = [+x[1], +x[2]];
    else if ((x = s.match(/^([A-Za-z]{3,9})\.?,?\s+(\d{4})$/)) && mon(x[1])) [m, y] = [mon(x[1]), +x[2]];
    else return "";
    if (!(m >= 1 && m <= 12 && y >= 1900 && y <= 2100)) return "";
    return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  };
  const sexOf = (v) => { const s = typeof v === "string" ? v.trim().toLowerCase() : ""; if (/^(m|male|1\.0(\.0)?)\b/.test(s)) return "Male"; if (/^(f|female|0\.1(\.0)?)\b/.test(s)) return "Female"; if (/^(u|unknown|unsexed|0\.0\.1)\b/.test(s)) return "Unknown"; return ""; };
  // a target: a pair, "84-88", or one value ("84°F" → [84, 84]), as Corkbark reads tgt
  const tgtOf = (v) => readRange(v) || (typeof v === "string" && num(v) != null ? [num(v), num(v)] : null);
  return { readNum, num, readRange, readTemp, readDate, readDays, readExpiry, sexOf, tgtOf };
})();
// text that is only another record's junk ("[object Object]", left by an older Corkbark's Edit) reads as nothing
const rJunk = (v) => (v === "[object Object]" ? "" : v);
// the targets the warnings use (an animal's own tgt), shown beside the Day / Night Temps and Humidity notes (D9: what's used
// is visible; the notes are kept as typed)
const R_TXT_TGT = { tDay: ["tempDay", "Day Temps"], tNight: ["tempNight", "Night Temps"], rhDay: ["humidity", "Humidity"] };
const tgtRows = (a) => { const T = (a && (a.tgtUse || a.tgt)) || {}, from = (a && a.tgtFromText) || [], pr = (k, u) => (Array.isArray(T[k]) && rNum(T[k][0]) != null && rNum(T[k][1]) != null ? `${rNum(T[k][0])}–${rNum(T[k][1])}${u}${from.includes(k) ? ` (Read From ${R_TXT_TGT[k][1]})` : ""}` : ""); return [["Day Target", pr("tDay", "°F")], ["Night Target", pr("tNight", "°F")], ["Day RH Target", pr("rhDay", "%")], ["Night RH Target", pr("rhNight", "%")]]; };
const rMoneyTxt = (v) => (rNum(v) != null ? `$${+rNum(v).toFixed(2)}` : String(v)); // (a stored price in a line: text that isn't one, as typed)
const R_TEXT = ["species", "sex", "prey", "freezerItem", "tempDay", "tempNight", "humidity", "enclosure", "morph", "hets", "lineage", "source", "acquired", "notes", "haTemp", "haRh", "encType", "encSize", "qSince"];
// no feeder sizes yet: the card has no form for them (they live in todo.reptile_freezer)
const R_FZ_EMPTY = "No Feeder Sizes Yet. Sizes are added to the Reptile Freezer list in Home Assistant.";
const R_BROKEN = "⚠️ Can't Show This Record";
const cleanAnimal = (raw, it) => {
  const a = raw && typeof raw === "object" && !Array.isArray(raw) ? { ...raw } : {};
  R_TEXT.forEach((k) => { if (k in a) a[k] = rJunk(rTxt(a[k])); });
  a.id = rTxt(a.id) || `uid:${(it && it.uid) || ""}`;
  // R6: old text is read as Corkbark reads it ("every 10 days", "10-14" → 10, "2 weeks" → 14; "10-15%"; "84-88", "84°F";
  // care "every 3 days"); Edit shows what was read, and a box left as shown writes nothing
  if ("feedDays" in a) { const n = RR.readDays(a.feedDays); a.feedDays = n != null && n > 0 && n <= 3650 ? Math.round(n) : ""; }
  if ("preyPct" in a) { const r = RR.readRange(a.preyPct); if (r && r[0] > 0) a.preyPct = r; else delete a.preyPct; }
  if (a.tgt && typeof a.tgt === "object" && !Array.isArray(a.tgt)) { a.tgt = { ...a.tgt }; ["tDay", "tNight", "rhDay", "rhNight"].forEach((k) => { const r = a.tgt[k] != null ? RR.tgtOf(a.tgt[k]) : null; if (r) a.tgt[k] = r; }); }
  if (a.care && typeof a.care === "object" && !Array.isArray(a.care) && Object.values(a.care).some((x) => typeof x === "string")) a.care = Object.fromEntries(Object.entries(a.care).map(([k, x]) => [k, typeof x === "string" ? RR.readDays(x) : x]));
  // R7: the Day / Night Temps and Humidity text ("88-90°F") gives a target when none is set, as in Corkbark (rmodel.js); used by the
  // sensor check and shown "Read From …" (tgtUse; the stored tgt and the text stay as they are, so Edit writes nothing new)
  const T0 = a.tgt && typeof a.tgt === "object" && !Array.isArray(a.tgt) ? a.tgt : {};
  Object.entries(R_TXT_TGT).forEach(([k, [f]]) => { if (!RR.readRange(T0[k]) && typeof a[f] === "string") { const r = k === "rhDay" ? RR.readRange(a[f]) : RR.readTemp(a[f]); if (r) { a.tgtUse = { ...(a.tgtUse || T0), [k]: r }; a.tgtFromText = (a.tgtFromText || []).concat(k); } } });
  if (a.price != null && typeof a.price === "object") a.price = "";
  a.archived = !!a.archived; a.noFeedTracking = !!a.noFeedTracking;
  // (Feeding Mode "none" is Not Tracked, as Corkbark reads it: its Import A Spreadsheet stores only feedMode; E17 #1)
  if (a.feedMode === "none") a.noFeedTracking = true;
  return a;
};
// Corkbark's feeding pauses (rmodel.js build, E17 #1; test6970 runs both on the same lists, so change them together):
// brumation (Brumation entries, phase start / end), a gravid sign (Ovulation, Pre-lay Shed, Gravid; at most 90 days) with no
// clutch or birth after it, the 120 days after a clutch, and a hatchling never fed (its first feed after its first shed)
const R_GRAVID_MAX = 90, R_HATCH_SHED_MAX = 21, R_REGURG_DAYS = 14;
const rPausesOf = (a, mine, last, lastOffer, lastFeed, today) => {
  const out = { brum: null, lastEnd: null, gravid: null, afterLay: null, hatch: "", firstShed: null };
  const periods = []; let open = null;
  mine.forEach((l) => {
    if (l._d.type !== "brum" || !realDate(l._d.date)) return;
    if (l._d.phase === "end") { if (open && l._d.date >= open.start) { periods.push({ ...open, end: l._d.date, endKey: l._d.sortKey }); open = null; } }
    else if (!open) open = { start: l._d.date };
  });
  if (open && open.start <= today && !a.archived) out.brum = open;
  out.lastEnd = periods.reverse().find((p) => !lastOffer || p.endKey > lastOffer._d.sortKey) || null;
  const sign = a.archived ? null : last(["ovul", "preshed", "gravid"]), litter = last(["clutch", "birth"]);
  if (sign && realDate(sign._d.date) && !(litter && litter._d.date >= sign._d.date) && !(lastFeed && lastFeed._d.sortKey > sign._d.sortKey) && daysBetween(sign._d.date, today) <= R_GRAVID_MAX) out.gravid = sign;
  if (litter && sign && litter._d.date >= sign._d.date && !(lastOffer && lastOffer._d.sortKey > litter._d.sortKey) && daysBetween(litter._d.date, today) <= 120) out.afterLay = litter;
  const hd = RR.readDate(a.hatched);
  if (hd && !lastOffer && daysBetween(hd, today) <= 120) { out.hatch = hd; out.firstShed = mine.find((l) => l._d.type === "shed" && realDate(l._d.date) && l._d.date >= hd) || null; }
  return out;
};
const cleanRLog = (raw) => {
  const d = raw && typeof raw === "object" && !Array.isArray(raw) ? { ...raw } : {};
  d.type = rTxt(d.type) || "note";
  // other date shapes are read ("12/20/2026", "Dec 18, 2026", "2026-12-18T10:00:00"), as Corkbark reads them; the stored
  // entry keeps its text (Edit Entry shows the read day and keeps the text unless the day is changed)
  if (d.date != null && d.date !== "" && !realDate(d.date)) d.dateText = rTxt(d.date);
  d.date = RR.readDate(d.date);
  const sk = rNum(d.sortKey); d.sortKey = sk != null ? sk : d.date ? dnum(d.date) : 0;
  ["grams", "preyG", "qty", "price", "count", "fee"].forEach((k) => { if (k in d && d[k] !== "" && rNum(d[k]) == null) delete d[k]; });
  ["animalId", "item", "kind", "freezerItem", "prey", "quality", "what", "cat", "buyer", "note"].forEach((k) => { if (k in d && d[k] != null && typeof d[k] !== "string") d[k] = rTxt(d[k]); if (k in d) d[k] = rJunk(d[k]); });
  return d;
};

class ReptileRoomCard extends RoomCardBase {
  constructor() { super(); this.LISTS = [R_ANIMALS, R_LOG, R_FREEZER, "todo.reptile_briefing", R_SUP]; this.SYNC_LISTS = { [R_ANIMALS]: "animals", [R_LOG]: "log", [R_FREEZER]: "freezer", [R_SUP]: "supplies" }; this.DELETED_LIST = R_DEL; this.SETTINGS_LIST = "todo.reptile_briefing"; this.PAGE = "reptile"; this.SECT_NAMES = { feedlist: "Feeding", spending: "Money" }; this.ACCENTS = { amber: "#e39b3f", jade: "#4fb38a", crimson: "#d0574b", violet: "#9b7be0", slate: "#8aa0b4" }; this._wantsLive = true; this.THEME = R_THEME; this.MONEY_CORK = true; }

  // the model is worked out again only when a list, the feeding schedule, the settings, the day or the minute changes
  _model() {
    const k = [this._data && this._data[R_ANIMALS], this._data && this._data[R_LOG], this._data && this._data[R_FREEZER], this._data && this._data["todo.reptile_briefing"], this._hass && this._hass.states && this._hass.states[R_SCHEDULE], todayStr(), Math.floor(Date.now() / 60000)];
    const c = this._mc;
    if (c && c.k.length === k.length && c.k.every((x, i) => x === k[i])) return c.m;
    const m = this._model0();
    this._mc = { k, m };
    return m;
  }
  _model0() {
    const logs = this._items(R_LOG).map((l) => ({ ...l, _d: cleanRLog(parse(l.description)) })).sort((a, b) => (a._d.sortKey || 0) - (b._d.sortKey || 0));
    const freezer = this._items(R_FREEZER).map((f) => { const d = parse(f.description); return { ...(d && typeof d === "object" && !Array.isArray(d) ? d : {}), uid: f.uid }; }).map((f) => ({ ...f, id: rTxt(f.id) || `uid:${f.uid}`, name: rTitleCase(rTxt(f.name) || rTxt(f.id) || "?"), rawName: rTxt(f.name), vendor: rTxt(f.vendor), plural: rTxt(f.plural) }));
    const today = todayStr();
    const fsSt = this._hass && !this._hass.local && this._hass.states ? this._hass.states[R_SCHEDULE] : null;
    const fsDue = fsSt && fsSt.attributes && fsSt.attributes.today === today && Array.isArray(fsSt.attributes.animals)
      ? Object.fromEntries(fsSt.attributes.animals.filter((x) => x && x.id && x.due).map((x) => [x.id, { due: x.due, last: x.last || "" }])) : null;
    const animals = this._items(R_ANIMALS).map((it) => { try { return this._animalModel(it, logs, freezer, fsDue, today); } catch (e) {
      const raw = parse(it.description) || {};
      return { id: rTxt(raw.id) || `uid:${it.uid}`, uid: it.uid, realName: rTxt(it.summary), name: rTxt(it.summary) || "?", archived: !!raw.archived, broken: true, logs: [], weights: [], alerts: [], status: "none", statusText: R_BROKEN };
    } });
    return this._modelRest(animals, logs, freezer);
  }
  _animalModel(it, logs, freezer, fsDue, today) {
    {
      const a = cleanAnimal(parse(it.description), it); a.realName = rTxt(it.summary); a.name = R_DISPLAY[a.id] || a.realName; a.uid = it.uid;
      const mine = logs.filter((l) => l._d.animalId === a.id);
      const last = (t) => { for (let i = mine.length - 1; i >= 0; i--) if (t.includes(mine[i]._d.type)) return mine[i]; return null; };
      const lastOffer = last(["feed", "refuse"]), lastFeed = last(["feed"]), lastBlue = last(["blue"]), lastShed = last(["shed", "preshed"]); // (a Pre-lay Shed is a shed too, as Corkbark: E17 #1)
      const weights = mine.filter((l) => l._d.type === "weight" && rNum(l._d.grams) > 0).map((l) => ({ date: l._d.date, g: rNum(l._d.grams), id: l._d.id, uid: l.uid }));
      let due = null, status = "none", statusText = "";
      // (only a feed or a shed ends In Blue: a refusal during blue keeps feeding paused, as Corkbark: corktrust #2)
      const blueOpen = !!(lastBlue && !(lastFeed && lastFeed._d.sortKey > lastBlue._d.sortKey));
      const inBlue = blueOpen && !(lastShed && lastShed._d.sortKey > lastBlue._d.sortKey);
      const blueStale = inBlue && daysBetween(lastBlue._d.date, today) >= R_BLUE_MAX;
      // Corkbark's feeding pauses (E17 #1; rmodel.js build, the same rules: test6970 runs both on the same lists): brumation,
      // a gravid sign (Ovulation, Pre-lay Shed, Gravid) with no clutch or birth after it, a hatchling's first shed; after a
      // clutch, brumation or a regurgitation the next offer waits as in Corkbark
      const P = rPausesOf(a, mine, last, lastOffer, lastFeed, today);
      // (Corkbark's "Logged, No Schedule" (feedMode "log"): feeds are logged but never due, so no In Blue safety net and
      // nothing late, as rmodel.js; R11 #12)
      const logOnly = !a.noFeedTracking && a.feedMode === "log";
      if (P.brum) { status = "blue"; a.feedPause = "brum"; statusText = `Brumating Since ${prettyIn(P.brum.start)}${a.noFeedTracking ? "" : ", Feeding Paused"}`; }
      else if (a.noFeedTracking) { status = "none"; statusText = "Feeding Not Tracked"; } // (Corkbark's words: Stephen, Jan 1 2027)
      else if (logOnly) { status = "none"; statusText = lastFeed ? `Last Fed ${agoT(lastFeed._d.date)}` : "No Feeds Logged Yet"; }
      else if (inBlue && !blueStale) { status = "blue"; statusText = "In Blue, Feeding Paused"; }
      else if (P.gravid) { status = "blue"; a.feedPause = "gravid"; statusText = `${{ preshed: "Pre-lay Shed", ovul: "Ovulated" }[P.gravid._d.type] || "Gravid"} ${agoT(P.gravid._d.date)}, Feeding Paused`; }
      else if (P.hatch && !P.firstShed && daysBetween(P.hatch, today) < R_HATCH_SHED_MAX) { status = "blue"; a.feedPause = "firstshed"; statusText = `Hatched ${agoT(P.hatch)} · First Feed After Its First Shed`; }
      else {
        const every = a.feedDays || 7;
        // In Blue safety net: 14 days with no shed logged, the snake comes back to the feeding list (owner, Dec 27 2026)
        if (blueStale) { due = nextSat(addDays(lastBlue._d.date, R_BLUE_MAX)); if (lastOffer && lastOffer._d.sortKey > lastBlue._d.sortKey && lastOffer._d.type === "refuse") { const r = nextSat(addDays(lastOffer._d.date, Math.min(4, every))); if (r > due) due = r; } }
        // out of brumation: the first offer a week after it ended (or one schedule, when shorter)
        else if (P.lastEnd && !(blueOpen && lastBlue._d.sortKey > P.lastEnd.endKey)) due = nextSat(addDays(P.lastEnd.end, Math.min(7, every)));
        else if (blueOpen && lastShed && lastShed._d.sortKey > lastBlue._d.sortKey && (!lastOffer || lastOffer._d.sortKey < lastShed._d.sortKey) && !(P.afterLay && P.afterLay._d.sortKey > lastShed._d.sortKey)) due = nextSat(addDays(lastShed._d.date, 1));
        // after laying: the first offer a week later
        else if (P.afterLay) due = nextSat(addDays(P.afterLay._d.date, Math.min(7, every)));
        else if (P.hatch && P.firstShed) due = nextSat(addDays(P.firstShed._d.date, 1));
        else if (P.hatch) due = nextSat(addDays(P.hatch, R_HATCH_SHED_MAX));
        // Regurgitated (a Refused entry with regurg: true): the next meal waits two weeks, or one schedule when longer
        else if (lastOffer && lastOffer._d.regurg === true) due = nextSat(addDays(lastOffer._d.date, Math.max(R_REGURG_DAYS, every)));
        else if (lastOffer) {
          due = lastOffer._d.type === "feed" ? nextSat(addDays(lastOffer._d.date, every - 3)) : nextSat(addDays(lastOffer._d.date, 4));
          // (a refusal on an early offer never pulls the next feed earlier than the regular schedule, as Corkbark: corktrust #8)
          if (lastOffer._d.type === "refuse" && lastFeed) { const s0 = nextSat(addDays(lastFeed._d.date, every - 3)); if (s0 > due) due = s0; }
        }
        // never fed here: its first feed as Corkbark works it out (rmodel.js, Stephen Jan 1 2027): a new arrival on the day
        // of its first-feed step (Corkbark's `arrival` steps); others one schedule after the day they were added (`added`; older records:
        // Acquired), moved to the Feeding Day (Saturday here) for weekly-or-longer schedules
        let fresh = false;
        const addedD = RR.readDate(a.added), acqD = RR.readDate(a.acquired);
        if (!due && !lastOffer && (addedD || acqD)) {
          const arr = a.arrival && typeof a.arrival === "object" && a.arrival.state !== "dismissed" && realDate(a.arrival.on) && Array.isArray(a.arrival.steps) ? a.arrival : null;
          const arrFeed = arr ? arr.steps.find((x) => x && x.k === "feed" && rNum(x.day) != null && +x.day >= 0) : null;
          const arrDay = arrFeed ? addDays(arr.on, Math.round(+arrFeed.day)) : "";
          const from = addedD && (!acqD || addedD > acqD) ? addedD : acqD;
          due = arrDay && arrDay >= (addedD || arr.on) ? arrDay : every >= 7 ? nextSat(addDays(from, every)) : addDays(from, every); fresh = true;
        }
        // Home Assistant's schedule wins only while it has seen this animal's latest feed or refusal: right after a tap it
        // still holds the old due date for a few seconds, which kept a just-fed animal on the list (owner, Dec 27 2026)
        const fs = fsDue && fsDue[a.id];
        if (fs && !(fs.last && lastOffer && fs.last !== `${lastOffer._d.date} ${lastOffer._d.type}`)) { due = fs.due; fresh = false; }
        if (!due) { status = "none"; statusText = "No Feeds Logged Yet"; }
        else if (fresh && due > today) { status = "ok"; statusText = `No Feeds Logged Yet · First Feed ${pretty(due)}`; }
        else if (due > today) { status = "ok"; statusText = `Next Feed ${pretty(due)}`; }
        else if (due === today) { status = "due"; statusText = "Feed Due Today"; }
        else { status = "late"; statusText = `Feed Overdue Since ${pretty(due)}`; }
      }
      // alerts
      const alerts = [];
      // (a regurgitation isn't a refusal; brumation has no refusal or In Blue alerts: as Corkbark)
      let streak = 0; for (let i = mine.length - 1; i >= 0; i--) { const t = mine[i]._d.type; if (t === "refuse" && mine[i]._d.regurg !== true) streak++; else if (t === "feed") break; }
      if (streak >= 3 && !P.brum) alerts.push(`${streak} Refusals In A Row`);
      if (blueStale && !P.brum && !a.noFeedTracking && !logOnly) alerts.push(`In Blue ${daysBetween(lastBlue._d.date, today)} Days: Log The Shed`);
      { const rg = mine.filter((l) => l._d.type === "refuse" && l._d.regurg === true && realDate(l._d.date)).pop(); if (rg && daysBetween(rg._d.date, today) <= R_REGURG_DAYS && !(lastFeed && lastFeed._d.sortKey > rg._d.sortKey)) alerts.push(`Regurgitated ${prettyIn(rg._d.date)}: Let It Rest, Next Meal Smaller`); }
      // losing weight: the last 3 weighings (or more) each lower than the one before (one lower reading alone isn't a trend)
      let down = 0; for (let i = weights.length - 1; i > 0 && weights[i].g < weights[i - 1].g; i--) down++;
      const lossG = down >= 2 ? weights[weights.length - 1 - down].g - weights[weights.length - 1].g : 0;
      if (down >= 2) alerts.push(`Losing Weight: −${+lossG.toFixed(1)} g Over ${down + 1} Weighings`);
      // sheds: the days between them, the average of the last 5 gaps, "Shed Due Soon" from it, a retained shed lately
      const sheds = mine.filter((l) => l._d.type === "shed" && l._d.date).map((l) => ({ date: l._d.date, quality: l._d.quality || "", uid: l.uid, id: l._d.id }));
      sheds.forEach((x, i) => { x.gap = i ? daysBetween(sheds[i - 1].date, x.date) : null; });
      const gaps = sheds.map((x) => x.gap).filter((g) => g != null && g > 0).slice(-5);
      const shedAvg = gaps.length ? Math.round(gaps.reduce((t, g) => t + g, 0) / gaps.length) : null;
      const lastS = sheds.length ? sheds[sheds.length - 1] : null, sinceShed = lastS ? daysBetween(lastS.date, today) : null;
      // due soon from 5 days before the average until twice the average (after that the guess is too old to say)
      const shedSoon = shedAvg && gaps.length >= 2 && sinceShed >= shedAvg - 5 && sinceShed <= shedAvg * 2 && !a.noFeedTracking ? (sinceShed >= shedAvg ? `Shed Due (Every ~${shedAvg}d)` : "Shed Due Soon") : "";
      if (lastS && lastS.quality === "retained" && sinceShed <= 14) alerts.push("Retained Shed: Check Eye Caps And Tail Tip");
      let noHandle = null;
      if (lastFeed && lastFeed._d.ts) { const until = lastFeed._d.ts + 48 * 3600000; if (until > Date.now()) noHandle = until; }
      // prey size vs body weight
      const pg = mine.filter((l) => l._d.type === "feed" && rNum(l._d.preyG) > 0).map((l) => rNum(l._d.preyG)).slice(-3);
      const m = /(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*g/.exec(a.prey || "");
      const preyG = pg.length ? pg.reduce((s, x) => s + x, 0) / pg.length : m ? (+m[1] + +m[2]) / 2 : null;
      let preyChk = null;
      if (preyG && weights.length && Array.isArray(a.preyPct)) {
        const w = weights[weights.length - 1].g, pct = (preyG / w) * 100;
        preyChk = { preyG, w, pct, lo: a.preyPct[0], hi: a.preyPct[1], stepUp: pct < a.preyPct[0], big: pct > a.preyPct[1] };
        if (preyChk.stepUp) alerts.push(`Prey Is ${pct.toFixed(1)}% Of Body Weight: Time To Step Up`);
      }
      // food cost: freezer unit cost × feeds per month
      const fi0 = freezer.find((f) => f.id === a.freezerItem), uc = fi0 ? this._unitCost(fi0, logs) : null;
      const fi = fi0 ? { ...fi0, unitCost: uc } : null;
      const costMo = fi && fi.unitCost && a.feedDays && !a.noFeedTracking && !a.archived && rNum(a.feedDays) > 0 ? (rNum0(fi.unitCost) * 30.4) / rNum(a.feedDays) : null;
      // prey size against the weight at the time of each feed (the newest weighing on or before it), the last 3
      const preyTrend = mine.filter((l) => l._d.type === "feed" && rNum(l._d.preyG) > 0).map((l) => { const w = weights.filter((x) => x.date <= l._d.date).pop(); return w && w.g > 0 ? { date: l._d.date, pct: (rNum(l._d.preyG) / w.g) * 100 } : null; }).filter(Boolean).slice(-3);
      // care schedules and gear: last done (newest entry, or the gear's own last date), next due, days late
      const care = a.care && typeof a.care === "object" && !Array.isArray(a.care) ? a.care : {}, careSet = a.careSet && typeof a.careSet === "object" ? a.careSet : {};
      const careDue = R_CARE.map(([k, name, done, icon]) => {
        const every = RR.num(care[k]); if (!(every > 0 && every <= 3650)) return null;
        const le = mine.slice().reverse().find((l) => l._d.type === "care" && l._d.care === k);
        // from the last time it was done, else the day the schedule was set; never done and no start (the HA chat, older
        // versions): due today, as Corkbark counts it (R6)
        const lastD = le ? le._d.date : "", from = lastD || RR.readDate(careSet[k]);
        const dueD = from ? addDays(from, every) : today, late = daysBetween(dueD, today);
        return { k, name, done, icon, every, last: lastD, due: dueD, late, isDue: late >= 0 };
      }).filter(Boolean);
      const gAll = (Array.isArray(a.gear) ? a.gear : []).filter((g) => g && typeof g === "object" && rTxt(g.name).trim()), gearMore = Math.max(0, gAll.length - R_GEAR_MAX);
      const gear = gAll.slice(0, R_GEAR_MAX).map((g, i) => {
        const name = rTxt(g.name).trim(), ev = RR.readDays(g.every), every = ev > 0 && ev <= 3650 ? Math.round(ev) : 0, le = mine.slice().reverse().find((l) => l._d.type === "gear" && rFold(l._d.what).trim() === rFold(name));
        // (the gear's own Last is read like every date: "06/01/2026" is Jun 1)
        const lastD = [le ? le._d.date : "", RR.readDate(g.last)].filter(Boolean).sort().pop() || "";
        const dueD = every > 0 && lastD ? addDays(lastD, every) : "", late = dueD ? daysBetween(dueD, today) : null;
        return { i, name, kind: g.kind || "other", act: gearAct(g), every, last: lastD, due: dueD, late, isDue: late != null && late >= 0 };
      });
      // Add A Job (app/www/carejobs.js, E17 #2): the animal's own jobs, worked out as Corkbark's rmodel.js does (a Done is a
      // Note naming the job; an entry with no job id counts by its name from the day the job was added)
      const CJ = window.CareJobs;
      const jobList = CJ && !a.archived ? CJ.list(a.jobs, mine.filter((l) => l._d.job || l._d.type === "note").map((l) => l._d), today, { from: RR.readDate(a.added) || "" }) : [];
      return { ...a, logs: mine, lastFeed, lastShed, lastOffer, weights, due, status, statusText, alerts, streak, noHandle, preyChk, costMo, costItem: fi, sheds, shedAvg, sinceShed, shedSoon, preyTrend, careDue, gearList: gear, gearMore, jobList };
    }
  }
  _modelRest(animals, logs, freezer) {
    {
    // freezer counts
    const fz = freezer.filter((f) => !f.unused).map((f) => {
      const flogs = logs.filter((l) => l._d.type === "freezer" && l._d.item === f.id);
      const counts = flogs.filter((l) => l._d.kind === "count");
      const base = counts.length ? counts[counts.length - 1] : null;
      const baseKey = base ? base._d.sortKey : -Infinity;
      // an online order counts from the moment it arrived (never while open or once cancelled)
      const at = (l) => (l._d.order === "arrived" ? rNum(l._d.arrivedKey) || l._d.sortKey : l._d.sortKey);
      const counted = (l) => l._d.kind === "buy" && (!l._d.order || l._d.order === "arrived");
      const buys = flogs.filter((l) => counted(l) && at(l) > baseKey);
      const orders = flogs.filter((l) => l._d.kind === "buy" && l._d.order === "open");
      const used = flogs.filter((l) => l._d.kind === "pull" && l._d.sortKey > baseKey).reduce((n, l) => n + (rNum(l._d.qty) || 1), 0);
      const count = (base ? rNum0(base._d.qty) : 0) + buys.reduce((s, l) => s + (rNum0(l._d.qty)), 0) - used;
      const nextOf = (id) => (freezer.find((x) => x.id === id) || {}).nextItem || "";
      const tracked = animals.filter((a) => !a.archived && !a.noFeedTracking && a.freezerItem);
      const eaters = tracked.filter((a) => a.freezerItem === f.id && !(a.preyChk && a.preyChk.stepUp && nextOf(a.freezerItem)));
      const coming = tracked.filter((a) => a.preyChk && a.preyChk.stepUp && nextOf(a.freezerItem) === f.id);
      const leaving = tracked.filter((a) => a.freezerItem === f.id && a.preyChk && a.preyChk.stepUp && nextOf(a.freezerItem));
      const perWeek = eaters.concat(coming).reduce((s, a) => s + 7 / (a.feedDays || 7), 0);
      const weeks = perWeek ? count / perWeek : null;
      const allBuys = flogs.filter(counted).slice().reverse();
      let need = count, oldest = null; for (const b of allBuys) { if (need <= 0) break; oldest = b._d.date; need -= rNum0(b._d.qty); }
      const th = this._st().thresholds || {};
      const old = oldest && daysBetween(oldest, todayStr()) > (+th.oldDays || 270);
      // (a size no animal eats is never low: a spare size isn't a shopping job, as Corkbark has it)
      const low = (eaters.length + coming.length) > 0 && ((rNum(f.low) != null && count <= rNum(f.low)) || (weeks != null && weeks < (f.source === "order" ? (+th.orderWeeks || 5) : (+th.shopWeeks || 2))));
      return { ...f, unitCostNow: this._unitCost(f, logs), count, weeks, eaters, coming, leaving, low, old, oldest, orders, onOrder: orders.reduce((n, l) => n + rNum0(l._d.qty), 0) };
    });
    const costMo = animals.reduce((t, a) => t + (a.costMo || 0), 0);
    const byId = Object.create(null); animals.forEach((a) => { byId[a.id] = a; });
    const buys = logs.filter((l) => (l._d.type === "expense" || (l._d.type === "freezer" && l._d.kind === "buy")) && rNum(l._d.price) != null);
    const salesLogs = logs.filter((l) => l._d.type === "sale" && rNum(l._d.price) != null);
    const yr = todayStr().slice(0, 4);
    const catOf = (l) => (l._d.type === "freezer" ? "Food" : l._d.cat || "Other");
    const sumP = (arr) => arr.reduce((t, l) => t + (rNum0(l._d.price)), 0);
    const byCat = Object.create(null); buys.filter((l) => (l._d.date || "").startsWith(yr)).forEach((l) => { byCat[catOf(l)] = (byCat[catOf(l)] || 0) + (rNum0(l._d.price)); });
    const moneySpends = buys.map((l) => {
      const an = byId[l._d.animalId];
      return { item: l, date: l._d.date || "", sortKey: l._d.sortKey || 0, price: rNum0(l._d.price), qty: l._d.type === "freezer" ? rNum0(l._d.qty) : rNum0(l._d.count), entity: an ? an.name : "General", noTank: !an, cat: catOf(l), what: l._d.what || (l._d.type === "freezer" ? (freezer.find((f) => f.id === l._d.item) || {}).name || l._d.item || "" : ""), seller: rTxt(l._d.seller).trim(), platform: rTxt(l._d.platform).trim() };
    });
    const moneySales = salesLogs.map((l) => {
      const an = byId[l._d.animalId];
      return { item: l, date: l._d.date || "", sortKey: l._d.sortKey || 0, price: rNum0(l._d.price), qty: rNum0(l._d.count), entity: an ? an.name : "General", noTank: !an, buyer: (l._d.buyer || "").trim(), cat: l._d.cat || "Other", what: l._d.what || "", platform: rTxt(l._d.platform).trim(), fee: rNum(l._d.fee) || 0, ...(!l._d.animalId && l._d.cat === "Animal" ? { needsWhere: "Animal" } : {}) };
    });
    // sales and purchases saved without a price: listed under Need A Look, not in the totals
    const moneyUnpriced = logs.filter((l) => ["sale", "expense"].includes(l._d.type) && rNum(l._d.price) == null).map((l) => {
      const an = byId[l._d.animalId], sale = l._d.type === "sale";
      return { item: l, sale, noPrice: true, noTank: !an, date: l._d.date || "", sortKey: l._d.sortKey || 0, price: 0, qty: rNum0(l._d.count), entity: an ? an.name : "General", buyer: sale ? rTxt(l._d.buyer).trim() : "", seller: rTxt(l._d.seller).trim(), platform: rTxt(l._d.platform).trim(), cat: l._d.cat || "Other", what: l._d.what || "" };
    });
    const spend = {
      buys, sales: salesLogs,
      year: sumP(buys.filter((l) => (l._d.date || "").startsWith(yr))),
      yearIn: sumP(salesLogs.filter((l) => (l._d.date || "").startsWith(yr))),
      byCat, moneySpends, moneySales, moneyUnpriced,
    };
    const byAnimal = this._byAnimal(logs, fz, byId, freezer, moneySales, buys, null);
    return { animals, logs, fz, costMo, spend, byAnimal, byId, freezer };
    }
  }
  // By Animal: food (feeds × the freezer's cost per feeder) and other spending per animal, with sales. per: a Money period
  // ({k, a}); entries dated in it count (All Time / null: everything; the freezer's unused value only then).
  _byAnimal(logs, fz, byId, freezer, moneySales, buys, per) {
    {
    const inPer = (d) => !per || per.k === "all" || String(d || "").startsWith(per.a);
    const sumP = (arr) => arr.reduce((t, l) => t + (rNum0(l._d.price)), 0);
    // By Animal food-cost & spending breakdown
    const whole = !per || per.k === "all";
    const fzById = Object.create(null);
    freezer.forEach((f) => { fzById[f.id] = f; });
    const buyTotals = Object.create(null);
    logs.forEach((l) => {
      const d = l._d;
      if (d.type === "freezer" && d.kind === "buy" && d.item && rNum(d.price) != null) {
        const b = (buyTotals[d.item] = buyTotals[d.item] || { price: 0, qty: 0 });
        b.price += rNum(d.price);
        b.qty += rNum0(d.qty);
      }
    });
    const unitCostOf = (id) => {
      if (!id) return 0;
      const b = buyTotals[id];
      if (b && b.qty > 0) return b.price / b.qty;
      const f = fzById[id];
      return f ? rNum0(f.unitCost) : 0;
    };
    const anSpend = Object.create(null);
    const ensureAn = (an) => (anSpend[an.id] = anSpend[an.id] || { id: an.id, name: an.name, archived: !!an.archived, food: 0, other: 0 });
    let generalSpent = 0;
    logs.forEach((l) => {
      const d = l._d;
      if (!inPer(d.date)) return;
      if (d.type === "feed" || d.type === "refuse") {
        const an = byId[d.animalId];
        if (!an) return;
        let cost = 0;
        if (d.live || d.fromShop) {
          cost = rNum0(d.price);
        } else if (d.freezerItem) {
          cost = unitCostOf(d.freezerItem);
        }
        if (cost > 0) ensureAn(an).food += cost;
      } else if (d.type === "expense" && rNum(d.price) != null) {
        const p = rNum(d.price);
        const an = byId[d.animalId];
        if (an) ensureAn(an).other += p;
        else generalSpent += p;
      }
    });
    const salesByAn = Object.create(null);
    let generalSales = null;
    const addSale = (obj, e) => {
      obj.rev += rNum0(e.price); obj.n++; obj.cnt += rNum0(e.qty);
      if (e.date && e.date < obj.first) obj.first = e.date;
      if (e.date && e.date > obj.last) obj.last = e.date;
    };
    moneySales.filter((e) => inPer(e.date)).forEach((e) => {
      const an = byId[e.item._d.animalId];
      if (an) {
        salesByAn[an.id] = salesByAn[an.id] || { rev: 0, n: 0, cnt: 0, first: "9999", last: "" };
        addSale(salesByAn[an.id], e);
        ensureAn(an);
      } else {
        generalSales = generalSales || { rev: 0, n: 0, cnt: 0, first: "9999", last: "" };
        addSale(generalSales, e);
      }
    });
    const animalRows = Object.values(anSpend)
      .map((x) => ({ ...x, total: x.food + x.other, sale: salesByAn[x.id] || null }))
      .filter((x) => x.total >= 0.005 || x.sale)
      .sort((a, b) => (b.total - a.total) || a.name.localeCompare(b.name));
    const inFreezerVal = whole ? fz.reduce((s, f) => s + Math.max(0, f.count) * unitCostOf(f.id), 0) : 0;
    const shownGeneral = generalSpent >= 0.005 ? generalSpent : 0;
    const shownInFreezer = inFreezerVal >= 0.005 ? inFreezerVal : 0;
    const allSpent = sumP(buys.filter((l) => inPer(l._d.date)));
    const rowsSum = animalRows.reduce((s, x) => s + x.total, 0) + shownGeneral + shownInFreezer;
    const unalloc = allSpent - rowsSum;
    const showUnalloc = whole && Math.abs(unalloc) > 0.01;
    return { animalRows, general: shownGeneral, generalSales, inFreezer: shownInFreezer, unalloc, showUnalloc, allSpent };
    }
  }

  // ---- log display & editing ----
  _freezerItemLabel(itemId, qty) {
    const fi = this._items(R_FREEZER).map((f) => parse(f.description)).find((f) => f.id === itemId);
    if (!fi) return itemId || "";
    const raw = Number(qty) !== 1 && fi.plural ? fi.plural : fi.name;
    return raw ? rTitleCase(raw) : (itemId || "");
  }
  _fzRowHtml(f) {
    return `<div class="fz ${f.low ? "low" : ""}"><div><b>${esc(f.name)}</b>${f.old ? ` <span class="badge warn">Old</span>` : ""}<div class="muted small">${f.source === "order" ? `📦 ${esc(f.vendor || "Ordered")}` : `🏪 ${esc(f.vendor || "Shop")}`} · ${f.eaters.map((a) => esc(a.name)).join(", ") || (f.leaving && f.leaving.length ? `${f.leaving.map((a) => esc(a.name)).join(", ")} Stepping Up Off This Size` : "No Animal On This Size")}${f.coming && f.coming.length ? ` · ⬆️ ${f.coming.map((a) => esc(a.name)).join(", ")} Stepping Up` : ""}</div>${f.onOrder ? `<div class="muted small">📦 On Order: ${f.onOrder}</div>` : ""}</div>
      <div class="fzn">${f.count}${f.unitCostNow ? `<div class="muted small">${"$"}${(+f.unitCostNow).toFixed(2)} ea</div>` : ""}${f.weeks != null ? `<div class="muted small">${f.weeks >= 52 ? "1 yr+" : `${Math.floor(f.weeks)} wk`}</div>` : ""}</div></div>`;
  }
  _formatLog0(l, opts) {
    const d = l._d || cleanRLog(parse(l.description));
    if (d.type === "freezer") {
      const verb = d.kind === "count" ? "Recount" : d.kind === "pull" ? "Pulled" : "Bought";
      const qty = d.qty ?? 0;
      const name = this._freezerItemLabel(d.item, qty);
      const parts = [rLogDate(d.date), "Freezer", `${verb} ${qty}${name ? ` ${name}` : ""}`];
      if (d.kind === "buy" && d.price != null && d.price !== "") parts.push(fmtMoney(d.price));
      return parts.filter(Boolean).join(" · ");
    }
    let text = l.summary || "";
    const strip = Array.isArray(opts) ? opts : (opts && opts.strip) || [];
    strip.forEach((x) => { text = text.replace(x, ""); });
    return text.replace(/^(\d{4}-\d{2}-\d{2})(?=\s*·|$)/, (_, ds) => rLogDate(ds));
  }
  _editLogHeader(l) { return this._formatLog(l); }
  _byAnimalHtml(byAnimal, hasSales) {
    const { animalRows, general, generalSales, inFreezer, unalloc, showUnalloc } = byAnimal;
    if (!animalRows.length && !general && !generalSales && !inFreezer && !showUnalloc) return "";
    const fmtSpend = (x) => {
      if (x.total < 0.005) return "";
      const parts = [];
      if (x.food >= 0.005) parts.push(`Food ${fmtMoney(x.food)}`);
      if (x.other >= 0.005) parts.push(`Other ${fmtMoney(x.other)}`);
      return `${fmtMoney(x.total)}${parts.length ? ` (${parts.join(" · ")})` : ""}`;
    };
    const fmtSaleBlock = (v, spent, spendLabel) => {
      const n = v.rev - spent;
      const range = v.last ? (v.first === v.last ? prettyShort(v.first) : `${prettyShort(v.first)} – ${prettyShort(v.last)}`) : "";
      return `${fmtMoney(v.rev)} In · ${v.cnt ? `${v.cnt} Sold · ${fmtMoney(v.rev / v.cnt)} Each` : `${v.n} Sale${v.n > 1 ? "s" : ""}`}${spendLabel ? `<br>${esc(spendLabel)} · <b class="${n >= 0 ? "pos" : "neg"}">${n >= 0 ? "+" : "−"}${fmtMoney(Math.abs(n))} Net</b>` : ""}${range ? `<br><span class="muted small">${esc(range)}</span>` : ""}`;
    };
    const rows = [];
    animalRows.forEach((x) => {
      const cls = x.archived ? "kv muted" : "kv";
      const sp = fmtSpend(x);
      const valHtml = hasSales && x.sale ? fmtSaleBlock(x.sale, x.total, sp) : esc(sp);
      rows.push(`<div class="${cls}"><span>${esc(x.name)}</span><span>${valHtml}</span></div>`);
    });
    if (general > 0 || generalSales) {
      const sp = general > 0 ? fmtMoney(general) : "";
      const valHtml = hasSales && generalSales ? fmtSaleBlock(generalSales, general, sp) : esc(sp);
      rows.push(`<div class="kv"><span>General</span><span>${valHtml}</span></div>`);
    }
    if (inFreezer > 0) {
      rows.push(`<div class="kv"><span>In Freezer (Unused)</span><span>${fmtMoney(inFreezer)}</span></div>`);
    }
    if (showUnalloc) {
      rows.push(`<div class="kv"><span>Unallocated Food</span><span>${fmtSigned(unalloc)}</span></div>`);
    }
    return `${this._sect("By Animal")}${rows.join("")}`;
  }

  _editFields(d) {
    if (d.type === "freezer") return d.kind === "count" || d.kind === "pull" ? [["date", "Date"], ["qty", "How Many", "num"], ["note", "Note"]] : [["date", "Date"], ["qty", "How Many", "num"], ["price", "Total Paid $", "num"], ["note", "Note"]];
    if (d.type === "expense") return [["date", "Date"], ["what", "What"], ["count", "How Many", "num"], ["price", "Total Paid $", "num"], ["cat", "Category", "select"], ["animalId", "For", "select"], ...this._moneyEditFields(d), ["note", "Note"]];
    if (d.type === "sale") return [["date", "Date"], ["what", "What"], ["count", "How Many", "num"], ["price", "Total Received $", "num"], ["buyer", "Buyer"], ["cat", "Category", "select"], ["animalId", "For", "select"], ...this._moneyEditFields(d), ["note", "Note"]];
    const f = [["date", "Date"], ["type", "What Happened", "select"]];
    if (["feed", "refuse"].includes(d.type)) f.push(["prey", "Prey"], ["freezerItem", "Came From", "select"], ["preyG", "Prey Grams", "num"]);
    if (d.type === "weight") f.push(["grams", "Body Grams", "num"]);
    if (d.type === "shed") f.push(["quality", "Shed", "select"]);
    f.push(["note", "Note"]);
    return f;
  }
  _editOptions(k, d) {
    if (k === "type") return (R_FORM.includes(d && d.type) || !(d && d.type) ? [] : [[d.type, R_LABEL[d.type] || rTitleCase(d.type)]]).concat(R_FORM.map((t) => [t, R_LABEL[t]]));
    if (k === "cat") { const cs = [...new Set(R_CATS.concat(R_SALE_CATS))]; return (d && d.cat && !cs.includes(d.cat) ? [[d.cat, d.cat]] : []).concat(d && d.cat ? [] : [["", "Not Recorded"]], cs.map((c) => [c, c])); }
    if (k === "animalId") { const opts = [["", "General (No Animal)"]].concat(this._items(R_ANIMALS).map((x) => [cleanAnimal(parse(x.description), x).id, x.summary])); return d && d.animalId && !opts.some((o) => o[0] === d.animalId) ? opts.concat([[d.animalId, "An Animal No Longer Listed"]]) : opts; }
    if (k === "quality") { const q = [["clean", "Clean"], ["sections", "In Sections"], ["retained", "Retained"]]; return (d && d.quality ? (q.some((x) => x[0] === d.quality) ? [] : [[d.quality, d.quality]]) : [["", "Not Recorded"]]).concat(q); }
    if (k === "freezerItem") return [["", "Live / Shop (Not My Freezer)"]].concat(this._items(R_FREEZER).map((f) => parse(f.description)).map((f) => [f.id, `Freezer: ${rTitleCase(f.name || f.id)}`]));
    return [];
  }
  _summaryFor(d, oldSummary) {
    const parts = oldSummary.split(" · ");
    if (d.type === "freezer") {
      const p = [d.date, "Freezer", `${d.kind === "count" ? "Recount" : d.kind === "pull" ? "Pulled" : "Bought"} ${d.qty ?? 0}`, parts[3] || d.item || ""];
      if (d.kind === "buy" && d.price != null && d.price !== "") p.push(rNum(d.price) != null ? `$${+rNum(d.price).toFixed(2)}` : String(d.price));
      return p.filter(Boolean).join(" · ");
    }
    if (d.type === "expense") { const an = this._items(R_ANIMALS).find((x) => parse(x.description).id === d.animalId); if (!d.animalId) delete d.animalId; return [d.date, an ? an.summary : "General", "Expense", d.what, d.price != null && d.price !== "" ? rMoneyTxt(d.price) : ""].filter(Boolean).join(" · "); }
    if (d.type === "sale") { const an = this._items(R_ANIMALS).find((x) => parse(x.description).id === d.animalId); if (!d.animalId) delete d.animalId; return [d.date, an ? an.summary : "General", "Sale", d.what, d.count ? String(d.count) : "", d.price != null && d.price !== "" ? rMoneyTxt(d.price) : "", d.buyer ? `→ ${d.buyer}` : ""].filter(Boolean).join(" · "); }
    let out = `${d.date} · ${parts[1]} · ${R_LABEL[d.type] || d.type}`;
    if (d.prey) out += ` · ${d.prey}`;
    const g = d.type === "weight" ? d.grams : d.preyG; if (g != null && g !== "") out += ` · ${g} g`;
    if (d.quality) out += ` · ${d.quality}`;
    if (d.count != null && d.count !== "" && !["sale", "expense"].includes(d.type)) out += ` · ${d.count}`;
    if (d.what) out += ` · ${d.what}`;
    return out;
  }

  // ---- sensor history chart (HA recorder) ----
  _histKey(a) { return `${a.id}:${this._state.histHrs || 24}`; }
  async _loadHist(a) {
    const hrs = this._state.histHrs || 24, key = this._histKey(a);
    const c = (this._hist = this._hist || {});
    if (c[key] && (c[key].loading || Date.now() - c[key].at < 300000)) return;
    c[key] = { loading: true, at: Date.now() };
    c[key] = await loadHist(this._hass, { haTemp: a.haTemp, haRh: a.haRh, hrs });
    this._render();
  }
  _histChart(a) {
    if (!a.haTemp) return "";
    const hrs = this._state.histHrs || 24, h = (this._hist || {})[this._histKey(a)];
    if (!h || (!h.loading && Date.now() - h.at >= 300000)) setTimeout(() => this._loadHist(a), 0);
    return histChartHtml({ haTemp: a.haTemp, haRh: a.haRh, tgt: resolveTgt(this._hass, a), hrs, hist: h });
  }

  // a reading older than 3 hours (a sensor that stopped reporting) shows nothing and raises no off-target alert
  _sensor(a) {
    if (!a.haTemp || !this._hass || !this._hass.states) return null;
    const st = this._hass.states[a.haTemp], at = st && Date.parse(st.last_updated || st.last_changed || "");
    if (st && isFinite(at) && Date.now() - at > 3 * 3600000) return null;
    return readSensor(this._hass, a.tgtUse ? { ...a, tgt: a.tgtUse } : a);
  }
  _sensorHtml(a, big) {
    const s = this._sensor(a); if (!s || isNaN(s.tf)) return "";
    const c = (f) => (f === null ? "" : f ? "in" : "out");
    if (!big) return `<div class="sens"><span class="${c(s.inT)}">${s.tf.toFixed(1)}°F</span>${isNaN(s.hv) ? "" : ` · <span class="${c(s.inH)}">${Math.round(s.hv)}%</span>`}</div>`;
    return `<div class="kv"><span>Now (${s.ramp ? "Ramp" : s.day ? "Day" : "Night"} Target)</span><span><span class="${c(s.inT)}">${s.tf.toFixed(1)}°F</span>${s.tr ? ` <span class="muted">vs ${s.tr[0]}–${s.tr[1]}°F</span>` : ""}${isNaN(s.hv) ? "" : `<br><span class="${c(s.inH)}">${Math.round(s.hv)}% RH</span>${s.hrng ? ` <span class="muted">vs ${s.hrng[0]}–${s.hrng[1]}%</span>` : ""}`}</span></div>`;
  }
  _spark(weights) {
    if (weights.length < 2) return "";
    const W = 320, H = 140, L = 44, R = 14, T = 20, B = 26;
    const xs = weights.map((w) => dnum(w.date)), ys = weights.map((w) => w.g);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const mn = Math.min(...ys), mx = Math.max(...ys);
    const mid = (mn + mx) / 2, half = Math.max((mx - mn) * 0.65, mid * 0.15);
    const lo = Math.max(0, mid - half), hi = mid + half;
    const px = (x) => L + ((x - x0) / ((x1 - x0) || 1)) * (W - L - R), py = (y) => T + (1 - (y - lo) / (hi - lo)) * (H - T - B);
    const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000].find((x) => (hi - lo) / x <= 4) || 50000;
    let grid = "";
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      const y = py(v);
      grid += `<line x1="${L}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="currentColor" opacity=".12"/><text x="${L - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor" opacity=".55">${v} g</text>`;
    }
    const pts = weights.map((w) => [px(dnum(w.date)), py(w.g)]);
    const line = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    const area = `${L},${H - B} ${line} ${(W - R)},${H - B}`;
    const showVal = (i) => weights.length <= 6 || i === 0 || i === weights.length - 1;
    const dots = weights.map((w, i) => `<circle cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="3.5" fill="var(--t-accent, var(--primary-color))"/>${showVal(i) ? `<text x="${pts[i][0].toFixed(1)}" y="${(pts[i][1] - 8).toFixed(1)}" text-anchor="${i === 0 ? "start" : i === weights.length - 1 ? "end" : "middle"}" font-size="10.5" font-weight="600" fill="currentColor">${+w.g.toFixed(1)}</text>` : ""}`).join("");
    const short = (d) => pretty(d).replace(/^\w+, /, "");
    const xl = `<text x="${L}" y="${H - 8}" font-size="10" fill="currentColor" opacity=".55">${short(weights[0].date)}</text><text x="${W - R}" y="${H - 8}" text-anchor="end" font-size="10" fill="currentColor" opacity=".55">${short(weights[weights.length - 1].date)}</text>`;
    const f = weights[0], l = weights[weights.length - 1], dg = l.g - f.g, days = daysBetween(f.date, l.date) || 1;
    const sign = dg >= 0 ? "+" : "−";
    const sum = `${sign}${Math.abs(+dg.toFixed(1))} g (${g2oz(Math.abs(dg))} oz) · ${sign}${Math.abs((dg / f.g) * 100).toFixed(0)}% over ${days} days · ≈${sign}${Math.abs(+((dg / days) * 7).toFixed(1))} g/week`;
    return `<svg class="wchart" viewBox="0 0 ${W} ${H}"><polygon points="${area}" fill="var(--t-accent, var(--primary-color))" opacity=".10"/>${grid}<polyline points="${line}" fill="none" stroke="var(--t-accent, var(--primary-color))" stroke-width="2" stroke-linejoin="round"/>${dots}${xl}</svg>
      <div class="muted small">${sum}</div>`;
  }

  _purchaseCfg(live) {
    return {
      cats: R_CATS,
      forLabel: "Animal",
      forItems: live.slice().sort((x, y) => x.name.localeCompare(y.name)).map((x) => [x.realName, x.name]),
      whatPh: "What",
      hint: "Frozen Feeders: Use Freezer → Bought, So The Count Updates.",
      animalMode: true,
      showQty: true,
      // the category follows the last purchase of that name until picked by hand
      catFor: (forVal, what) => this._lastCat(["expense"], "", what),
      whatNames: (forVal) => { const m = this._model(); return this._moneyNames(this._animalId(forVal), m.spend.moneySales, m.spend.moneySpends); },
      sellers: () => this._moneyWords("seller"),
      platforms: () => this._moneyPlatforms(),
      onSubmit: async ({ what, price, cat, forVal, qty, note, date, seller, platform }) => {
        if (qty === 0) { this._refuse("How Many Must Be At Least 1"); return false; }
        const d = { type: "expense", what, price, cat };
        if (qty != null) d.count = qty;
        if (seller || platform) d.extra = { ...(seller ? { seller } : {}), ...(platform ? { platform } : {}) };
        if (forVal) d.animal = forVal;
        if (note) d.note = note;
        if (date && date !== todayStr()) d.date = date;
        return this._logVia("reptile_log", d, "buy", R_LOG);
      },
      onAnimal: async ({ what: what0, species, price, sex, note, date }) => {
        const s = this._state;
        let what = titleName(what0);
        if (!/[a-z0-9]/i.test(what)) { this._refuse("The Name Needs At Least One Letter Or Number"); return; }
        if (this._items(R_ANIMALS).some((x) => x.summary.toLowerCase() === what.toLowerCase())) { this._refuse(`${what} Is Already In The Room`); return; }
        const ch = { acquired: date || todayStr(), price };
        if (species) ch.species = species; if (sex) ch.sex = sex; if (note) ch.source = note;
        if (s.busy) return;
        s.busy = "buy"; this._render();
        const res = await this._script("reptile_update", { animal: what, changes: ch, add: true });
        if (!res.ok) { s.busy = null; this._toast(`⚠️ Not Added: ${res.error}`); this._render(); return; }
        // the animal and its purchase go together: a purchase that doesn't save takes the animal back out
        let expId = null;
        if (price > 0) {
          const e = { type: "expense", what: `Bought ${what}${ch.species ? ` (${ch.species.split("(")[0].trim()})` : ""}`, price, cat: "Animal", animal: what };
          if (note) e.note = note; if (date && date !== todayStr()) e.date = date;
          const lr = await this._script("reptile_log", e);
          if (!lr.ok) {
            let back = false; try { back = await this._removeAnimalNamed(what); } catch (err) { back = false; }
            s.busy = null;
            this._toast(back ? `⚠️ Not Added: The Purchase Didn't Save (${lr.error}). Nothing Changed.` : `⚠️ Added ${what}, But The Purchase Didn't Save (${lr.error}) And ${what} Couldn't Be Taken Back Out`);
            this._render(); return;
          }
          expId = lr.id || null;
        }
        s.busy = null;
        this._toastUndoAnimal(price > 0 ? `✅ Added ${what} And Logged ${fmtMoney(price)}. Open ${what} To Set Feeding Details.` : `✅ Added ${what}. Open It To Set Feeding Details.`, what, expId);
        s.modal = null; s.bcat = null; this._render();
      },
    };
  }
  _saleCfg(live) {
    return {
      hasTrade: false,
      cats: R_SALE_CATS,
      forLabel: "Animal",
      forItems: live.slice().sort((x, y) => x.name.localeCompare(y.name)).map((x) => [x.realName, x.name]),
      whatPh: "What",
      fees: true,
      // the category of the last sale of that name, else of that animal's last sale
      catFor: (forVal, what) => this._lastCat(["sale"], "", what) || this._lastCat(["sale"], this._animalId(forVal), ""),
      whatNames: (forVal) => { const m = this._model(); return this._moneyNames(this._animalId(forVal), m.spend.moneySales, m.spend.moneySpends); },
      platforms: () => this._moneyPlatforms(),
      onSubmit: async ({ what, qty, price, buyer, cat, forVal, note, date, platform, fee }) => {
        if (qty === 0) { this._refuse("How Many Must Be At Least 1"); return false; }
        const d = { type: "sale", price, cat };
        if (platform || fee) d.extra = { ...(platform ? { platform } : {}), ...(fee ? { fee } : {}) };
        if (what) d.what = what;
        if (qty != null) d.count = qty;
        if (buyer) d.buyer = buyer;
        if (forVal) d.animal = forVal;
        if (note) d.note = note;
        if (date && date !== todayStr()) d.date = date;
        return this._logVia("reptile_log", d, "sale", R_LOG);
      },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this._onLoc) this._onLoc = () => { this._readLink(); this._render(); };
    window.addEventListener("location-changed", this._onLoc);
    window.addEventListener("popstate", this._onLoc);
    this._readLink();
    this._render();
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._onLoc) { window.removeEventListener("location-changed", this._onLoc); window.removeEventListener("popstate", this._onLoc); }
  }
  // ?animal=<key> opens that animal's pop-up (once the animal list has loaded), then the parameter is removed.
  _readLink() {
    const key = new URLSearchParams(window.location.search).get("animal");
    if (key) this._linkKey = key;
  }
  _applyLink(animals) {
    if (!this._linkKey || !this._state || !this._data || !this._data[R_ANIMALS]) return;
    const key = rSlug(this._linkKey); this._linkKey = null;
    const id = R_LINK_ALIASES[key] || key;
    const pick = (list) => list.find((x) => x.id === id) || list.find((x) => rSlug(x.realName) === key || rSlug(x.name) === key);
    const a = pick(animals.filter((x) => !x.archived)) || pick(animals);
    if (!a) return;
    Object.assign(this._state, { open: a.uid, modal: null, ev: "note", fpick: null, shedPick: null, confirmDel: null, editing: null, confirmArch: null, editLog: null });
    const url = new URL(window.location.href);
    url.searchParams.delete("animal");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }

  // 🔍 Search over animals, the log (notes, what, prey, buyer…) and the freezer; entries edit / delete in place
  _searchHtml(model) {
    const s = this._state, q = s.sq || "", res = rSearch(model, q);
    const an = res.animals.map((a) => `<button class="srow" data-sopen="${esc(a.uid)}"><b>${esc(a.name)}</b>${a.archived ? ` <span class="muted">Archived</span>` : ""}<div class="muted small">${esc([(a.species || "").split("(")[0].trim(), a.morph].filter(Boolean).join(" · "))}</div></button>`).join("");
    const fz = res.freezer.map((f) => `<button class="srow" data-sfz="${esc(f.id)}"><b>🧊 ${esc(f.name)}</b><div class="muted small">${f.count} On Hand${f.vendor ? ` · ${esc(f.vendor)}` : ""}</div></button>`).join("");
    const body = !q.trim() ? `<div class="muted">Animals, Notes, Feeds, Sheds, Weights, Money And The Freezer.</div>`
      : !res.n ? `<div class="muted">Nothing Found For “${esc(q.trim())}”</div>`
      : `${an ? `${this._sect(`Animals (${res.animals.length})`)}${an}` : ""}${fz ? `${this._sect(`Freezer (${res.freezer.length})`)}${fz}` : ""}${res.logs.length ? `${this._sect(`Log (${fmtCount(res.nLogs)})`)}${this._logList(R_LOG, res.logs)}${res.nLogs > res.logs.length ? `<div class="muted small">Showing The Newest ${res.logs.length}: Type More To Narrow It Down</div>` : ""}` : ""}`;
    return `<div class="overlay" id="ov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Search</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <input id="sq" type="search" placeholder="Search" aria-label="Search" value="${esc(q)}" autocomplete="off">
      <div class="sres">${body}</div></div></div>`;
  }
  // "Showing The Newest N Of M" + Show More (data-rmore: recent, fz, w, shed)
  _rMore(key, n, total) { return total > n ? `<div class="muted small rmore">Showing The Newest ${n} Of ${fmtCount(total)}</div><button class="primary alt wide" data-rmore="${key}">Show More</button>` : ""; }
  // ---- photos (Phase R7): kept on this device (ARC.photos, IndexedDB), never synced. Keys: animal:<animal id>,
  // entry:<log entry id> (a shed or a weight). Keys use ids, so a rename keeps them; deleting an entry deletes its photos.
  // (the methods below are copied from the Fish card, as the playbook says: never edited there for this card's sake)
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
      if (th && th.querySelector("img")) { e.preventDefault(); this._phOpen(th.dataset.thumb, th); }
    });
    this.shadowRoot.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const th = e.target.closest && e.target.closest("[data-thumb]");
      if (th && th.querySelector("img")) { e.preventDefault(); this._phOpen(th.dataset.thumb, th); }
    });
  }
  // fill the thumbnails in the page (called after each render)
  _phFill() {
    const P = this._P();
    if (!P.available()) return;
    if (this._phRev !== P.rev) { this._phNewest = Object.create(null); this._phRev = P.rev; } // a backup restore added photos
    this._phNewest = this._phNewest || Object.create(null);
    const els = [...this.shadowRoot.querySelectorAll("[data-thumb]")];
    const paint = (el, d) => {
      if (!el.isConnected) return;
      const banner = el.classList.contains("phbanner");
      const ok = d && P.validData(d.data);
      el.innerHTML = ok ? `<img src="${esc(d.data)}" alt="${banner ? "Tank Photo" : "Photo"}" loading="lazy">` : "";
      if (ok) { el.setAttribute("role", "button"); el.setAttribute("tabindex", "0"); el.setAttribute("aria-label", el.dataset.label ? `View Photos: ${el.dataset.label}` : "View Photos"); } else { el.removeAttribute("role"); el.removeAttribute("tabindex"); el.removeAttribute("aria-label"); }
      d = ok ? d : null;
      if (banner) el.hidden = !d;
    };
    const need = new Set();
    els.forEach((el) => { const k = el.dataset.thumb; if (k in this._phNewest) paint(el, this._phNewest[k]); else if (el.classList.contains("phbanner")) el.hidden = true; if (!(k in this._phNewest)) need.add(k); });
    need.forEach((k) => {
      const L = this._phLoading = this._phLoading || new Set();
      if (L.has(k)) return;
      L.add(k);
      P.list(k).then((l) => { this._phNewest[k] = l[0] || null; }, () => { this._phNewest[k] = null; })
        .then(() => { this._phLoading.delete(k); this.shadowRoot.querySelectorAll("[data-thumb]").forEach((el) => { if (el.dataset.thumb === k) paint(el, this._phNewest[k]); }); });
    });
  }
  _phPick(key) {
    const P = this._P();
    if (!P.available()) { this._toast("⚠️ Couldn't Save The Photo: This Browser Can't Keep Photos"); return; }
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*"; inp.style.display = "none";
    const done = () => inp.remove();
    inp.addEventListener("change", () => { const f = inp.files && inp.files[0]; done(); if (f) this._phSave(key, f); });
    inp.addEventListener("cancel", done);
    document.body.appendChild(inp);
    inp.click();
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
    if (!v.del) { v.del = true; this._phViewer(); clearTimeout(this._phDelT); this._phDelT = setTimeout(() => { if (this._pv === v && v.del) { v.del = false; this._phViewer(); } }, 4000); return; }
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
  async _removeItem(eid, it) {
    const res = await super._removeItem(eid, it);
    // a Move taken back: the enclosure goes back to where it was, if it is still where this move put it
    const md = eid === R_LOG && it ? parse(it.description) || {} : {};
    if (md.type === "move" && md.what && "from" in md) {
      const an = this._items(R_ANIMALS).find((x) => (parse(x.description) || {}).id === md.animalId), cur = an ? parse(an.description) || {} : null;
      if (an && rFold(cur.enclosure) === rFold(md.what)) { const r2 = await this._script("reptile_update", { animal: an.summary, changes: { enclosure: md.from } }); const said = r2.ok ? `Enclosure Back To ${md.from || "None"}` : `⚠️ Enclosure Not Put Back: ${r2.error}`; res.note = `${res.note || ""} · ${said}`; res.kept = said; }
    }
    const id = eid === R_LOG && it ? (parse(it.description) || {}).id : null, P = this._P();
    if (id && P.available()) { try { const l = await P.list(`entry:${id}`); if (l.length) { await P.removeMany(l.map((x) => x.id)); res.note = `${res.note || ""} · ${l.length === 1 ? "Its Photo" : `Its ${l.length} Photos`} Deleted Too`; } } catch (e) { res.note = `${res.note || ""} · ⚠️ Its Photos Stayed On This Device`; } }
    return res;
  }
  // ---- care schedules and the due list (Phase R8) ----
  // What is due on each of the next `days` days (today includes anything overdue): feeds (the model's due date, which
  // follows Home Assistant's feeding schedule when it is current), care schedules and gear. [{date, items:[{kind, what,
  // animal, uid, late}], named:[text]}]. The header summary reads today's; an app's reminders and widget can read the rest.
  dueSchedule(days = 14) {
    const m = this._model(), today = todayStr(), out = [];
    const live = m.animals.filter((a) => !a.archived && !a.broken);
    for (let i = 0; i < days; i++) {
      const d = addDays(today, i), items = [];
      const on = (due) => due && (i === 0 ? due <= d : due === d);
      live.forEach((a) => {
        if (!a.noFeedTracking && a.status !== "blue" && on(a.due)) items.push({ kind: "feed", what: "Feed", animal: a.name, uid: a.uid, late: daysBetween(a.due, d) });
        (a.careDue || []).forEach((c) => { if (on(c.due)) items.push({ kind: "care", key: c.k, what: c.name, animal: a.name, uid: a.uid, late: daysBetween(c.due, d) }); });
        (a.gearList || []).forEach((g) => { if (on(g.due)) items.push({ kind: "gear", what: g.name, act: g.act, animal: a.name, uid: a.uid, late: daysBetween(g.due, d) }); });
        const CJ = window.CareJobs; if (CJ) (a.jobList || []).forEach((j) => { const jd = j.paused || j.finished ? "" : CJ.dueOn(j, d); if (on(jd)) items.push({ kind: "job", key: j.id, what: j.name, animal: a.name, uid: a.uid, late: daysBetween(jd, d) }); });
        const q = this._quar(a); if (q && q.end === d) items.push({ kind: "quar", what: "Quarantine Done", animal: a.name, uid: a.uid, late: 0 });
        this._courses(a).forEach((c) => { if (d >= c.start && d <= c.end && !(i === 0 && c.dosedToday)) items.push({ kind: "dose", what: `${c.what} Dose`, animal: a.name, uid: a.uid, late: 0 }); });
      });
      const by = Object.create(null); items.forEach((x) => { const k = x.kind === "gear" ? `${x.what} ${x.act === "Bulb Changed" ? "Bulb Change" : x.act}` : x.what; (by[k] = by[k] || []).push(x.animal); });
      out.push({ date: d, items, named: Object.entries(by).map(([k, l]) => `${k}${/Done$/.test(k) ? "" : " Due"}: ${l.slice(0, 3).join(", ")}${l.length > 3 ? ` +${l.length - 3}` : ""}`) });
    }
    return out;
  }
  // the main page's Care section (only once an animal has a schedule or gear): today's due list and Tend All buttons
  _careSectHtml(live, todayDue) {
    if (!todayDue.length && !live.some((a) => (a.careDue || []).length || (a.gearList || []).length || (a.jobList || []).length)) return "";
    const by = Object.create(null); todayDue.forEach((x) => { const k = x.kind === "care" ? x.key : `${x.kind}:${x.what}`; (by[k] = by[k] || []).push(x); });
    const lines = Object.entries(by).map(([k, l]) => { const c = R_CARE.find((x) => x[0] === k), x0 = l[0]; const name = c ? `${c[3]} ${c[1]}` : x0.kind === "gear" ? `💡 ${x0.what} ${x0.act}` : x0.kind === "quar" ? `🩺 ${x0.what}` : x0.kind === "job" ? `📋 ${x0.what}` : `💊 ${x0.what}`;
      return `<div class="kv"><span>${esc(name)}</span><span>${l.map((x) => `<span class="offname" role="button" tabindex="0" data-open="${esc(x.uid)}">${esc(x.animal)}</span>${x.late > 0 ? ` <span class="late small">(${x.late}d)</span>` : ""}`).join(", ")}</span></div>`; }).join("");
    const tend = ["mist", "water"].map((k) => { const n = todayDue.filter((x) => x.key === k).length, c = R_CARE.find((x) => x[0] === k); return n ? `<button class="primary alt small" data-tend="${k}">${c[3]} ${{ mist: "Mist", water: "Change Water" }[k]}: All Due (${n})</button>` : ""; }).join("");
    return `${this._sect(this._lbl("care", "🌿 Care"), { major: true })}${lines || `<div class="muted small">Nothing Due Today</div>`}${tend ? `<div class="row2 tend">${tend}</div>` : ""}`;
  }
  _lateTxt(late) { return late > 0 ? `Overdue ${late}d` : late === 0 ? "Due Today" : `Due In ${-late}d`; }
  // the popup's Care block: each schedule and gear piece with its last date, when it is due, and a ✓ button
  _careHtml(a) {
    // Due first (AGENTS.md): the big line is when it is due (Overdue red, Due Today or within 3 days amber), the small line under it
    // when it was last done and how often; gear with no schedule keeps its last date as the big line
    const cls = (late) => (late > 0 ? "late" : late >= -R_DUE_SOON ? "warnc" : "");
    const every = (n) => `Every ${n} ${+n === 1 ? "Day" : "Days"}`;
    const rows = (a.careDue || []).map((c) => `<div class="kv care${c.isDue ? " due" : ""}"><span>${c.icon} ${esc(c.name)}</span><span><span class="duebig ${cls(c.late)}">${esc(this._lateTxt(c.late))}</span><div class="muted small">${c.last ? `${esc(c.done)} ${esc(agoT(c.last))}` : "Never Logged"} · ${every(c.every)}</div><button class="small" data-care="${esc(c.k)}" aria-label="${esc(c.done)}">✓ ${esc(c.done)}</button></span></div>`)
      .concat((a.gearList || []).map((g) => `<div class="kv care${g.isDue ? " due" : ""}"><span>💡 ${esc(g.name)}</span><span>${g.due ? `<span class="duebig ${cls(g.late)}">${esc(this._lateTxt(g.late))}</span><div class="muted small">${g.last ? `${esc(g.act)} ${esc(agoT(g.last))}` : "Never Logged"} · ${every(g.every)}</div>` : `<span class="duebig">${g.last ? `${esc(g.act)} ${esc(agoT(g.last))}` : "Never Logged"}</span><div class="muted small">${g.every ? every(g.every) : "No Schedule"}</div>`}<button class="small" data-gear="${g.i}" aria-label="${esc(g.act)}: ${esc(g.name)}">✓ ${esc(g.act)}</button></span></div>`));
    // (gear past the three shown is named, as Corkbark names it: R9 #19)
    if (a.gearMore) rows.push(`<div class="muted small">${a.gearMore} more gear piece${a.gearMore === 1 ? " is" : "s are"} saved but not shown here.</div>`);
    return rows.length ? `${this._sect("Care")}${rows.join("")}` : "";
  }
  // log a care entry (or a gear one) for an animal; returns the result
  _careLog(a, kind, x) {
    const d = kind === "care" ? { animal: a.realName, type: "care", what: x.done, extra: { care: x.k } } : { animal: a.realName, type: "gear", what: x.name, extra: { act: x.act } };
    return this._logVia("reptile_log", d, a.uid, R_LOG);
  }
  // ---- Add A Job (app/www/carejobs.js, tests 4800-4809; E17 #2): Corkbark's own jobs on an animal, kept in its record as
  // `jobs`, in the popup (Done, Edit, Pause, Delete, Add A Job), on the main page's Care list and in dueSchedule. Free. ----
  _jobRaw(a) { const d = parse((this._items(R_ANIMALS).find((x) => x.uid === a.uid) || {}).description) || {}; return Array.isArray(d.jobs) ? d.jobs : []; }
  _jobsBlockHtml(a, busy) {
    const CJ = window.CareJobs; if (!CJ || a.archived) return "";
    const rank = (j) => (j.finished ? 2 : j.paused ? 1 : 0), list = (a.jobList || []).slice().sort((x, y) => rank(x) - rank(y) || String(x.next).localeCompare(String(y.next)));
    const add = CJ.addHtml({ disabled: busy });
    if (!list.length) return `<style>${CJ.CSS}</style>${add}`;
    return `<style>${CJ.CSS}</style>${this._sect("Jobs")}${CJ.rowsHtml(list, { today: todayStr(), busy })}${add}`;
  }
  _jobFormHtml(a) {
    const CJ = window.CareJobs, s = this._state, cur = s.jobEdit === "new" ? null : CJ.clean(this._jobRaw(a)).find((j) => j.id === s.jobEdit) || null;
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><style>${CJ.CSS}</style><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${cur ? `Edit Job: ${esc(cur.name)}` : "Add A Job"}</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div class="muted small">${esc(a.name)}${cur ? "" : " · Jobs of your own, beside feeding and care: they show on the Care list when due."}</div>
      ${CJ.formHtml(cur, { p: "jb", today: todayStr() })}
      <div class="cj-acts"><button class="primary alt" id="jbcancel">Cancel</button><button class="primary" id="jbsave" ${s.busy ? "disabled" : ""}>${cur ? "Save" : "Add Job"}</button></div>
      ${CJ.moreHtml(cur, { armed: !!cur && s.jobArm === cur.id })}</div></div>`;
  }
  _jobOpen(a, id) {
    if (!a || a.archived || !window.CareJobs) return;
    if (id !== "new" && !window.CareJobs.clean(this._jobRaw(a)).some((j) => j.id === id)) { this._toast("⚠️ That Job Is Gone"); return; }
    Object.assign(this._state, { jobFor: a.uid, jobEdit: id, jobArm: null }); this._render();
  }
  _jobClose() { Object.assign(this._state, { jobFor: null, jobEdit: null, jobArm: null }); }
  // the animal's whole jobs list saved (reptile_update); Undo puts back the list it had, only while nothing changed it since
  async _jobWrite(a, next, msg, undoMsg) {
    const s = this._state; if (s.busy) return false;
    const before = this._jobRaw(a);
    s.busy = a.uid; this._busyMark();
    let res; try { res = await this._script("reptile_update", { animal: a.realName, changes: { jobs: next } }); } finally { s.busy = null; }
    if (!res || !res.ok) { this._toast(`⚠️ Not Saved: ${(res && res.error) || "No Response"}`); this._render(); return false; }
    this._jobClose();
    const saved = JSON.stringify(next);
    this._toastAct(msg, async () => {
      if (JSON.stringify(this._jobRaw(a)) !== saved) { this._toast(`⚠️ Couldn't Undo: ${a.name}'s Jobs Changed Since`); return; }
      const r2 = await this._script("reptile_update", { animal: a.realName, changes: { jobs: before } });
      this._toast(r2 && r2.ok ? `↩️ Undone: ${undoMsg}` : `⚠️ Couldn't Undo: ${(r2 && r2.error) || "No Response"}`);
    });
    this._render();
    return true;
  }
  async _jobSave(a) {
    const CJ = window.CareJobs, s = this._state, r = this.shadowRoot, raw = this._jobRaw(a), jobs = CJ.clean(raw), old = s.jobEdit === "new" ? null : jobs.find((j) => j.id === s.jobEdit);
    if (s.jobEdit !== "new" && !old) { this._toast("⚠️ Not Saved: That Job Is Gone"); return false; }
    const got = CJ.readForm(r, { p: "jb", old, others: jobs, today: todayStr() });
    if (got.err) { this._toast(`⚠️ ${got.err}`); const f = r.getElementById(got.field); if (f) f.focus(); return false; }
    if (old && JSON.stringify(CJ.store(old)) === JSON.stringify(CJ.store({ ...old, ...got.job }))) { this._toast("No Changes"); this._jobClose(); this._render(); return false; }
    return this._jobWrite(a, CJ.put(raw, got.job.id, got.job), old ? `✅ Job Saved: ${got.job.name}` : `✅ Job Added: ${got.job.name} · ${CJ.everyText(CJ.clean([got.job])[0])}`, old ? `${old.name} Back As It Was` : `${got.job.name} Removed`);
  }
  async _jobPause(a, id) {
    const CJ = window.CareJobs, raw = this._jobRaw(a), j = CJ.clean(raw).find((x) => x.id === id); if (!j) { this._toast("⚠️ That Job Is Gone"); return false; }
    return this._jobWrite(a, CJ.put(raw, id, { ...j, paused: !j.paused }), j.paused ? `✅ Job Resumed: ${j.name}` : `✅ Job Paused: ${j.name} · It won't come due until you resume it.`, j.paused ? `${j.name} Paused Again` : `${j.name} Resumed`);
  }
  async _jobDelete(a, id) {
    const CJ = window.CareJobs, raw = this._jobRaw(a), j = CJ.clean(raw).find((x) => x.id === id); if (!j) { this._toast("⚠️ That Job Is Gone"); return false; }
    return this._jobWrite(a, CJ.put(raw, id, null), `🗑️ Job Deleted: ${j.name}`, `${j.name} Is Back`);
  }
  // Done: a Note naming the job, as Corkbark logs it (the entry's Undo takes it back, so the job is due again as it was)
  _jobDone(a, id) {
    const j = (a.jobList || []).find((x) => x.id === id); if (!j) { this._toast("⚠️ That Job Is Gone"); return false; }
    if (j.paused || j.finished) { this._toast(j.paused ? "⚠️ That Job Is Paused: Resume It First" : "⚠️ That Job Is Already Done"); return false; }
    return this._logVia("reptile_log", { animal: a.realName, type: "note", what: j.name, extra: { job: j.id } }, a.uid, R_LOG);
  }
  _jobBind(a) {
    const r = this.shadowRoot, s = this._state; if (!a || !window.CareJobs) return;
    r.querySelectorAll("[data-jobadd]").forEach((el) => el.addEventListener("click", () => this._jobOpen(a, "new")));
    r.querySelectorAll("[data-jobedit]").forEach((el) => el.addEventListener("click", () => this._jobOpen(a, el.dataset.jobedit)));
    r.querySelectorAll("[data-jobdone]").forEach((el) => el.addEventListener("click", this._once(`jobdone:${a.uid}:${el.dataset.jobdone}`, () => this._jobDone(a, el.dataset.jobdone))));
    if (s.jobFor !== a.uid) return;
    window.CareJobs.bindForm(r, "jb");
    r.getElementById("jbcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; this._jobClose(); this._render(); });
    r.getElementById("jbsave")?.addEventListener("click", this._once(`jbsave:${a.uid}:${s.jobEdit}`, () => this._jobSave(a)));
    r.querySelectorAll("[data-jobpause]").forEach((el) => el.addEventListener("click", this._once(`jobpause:${el.dataset.jobpause}:${/Resume/.test(el.textContent) ? "on" : "off"}`, () => this._jobPause(a, el.dataset.jobpause))));
    r.querySelectorAll("[data-jobdel]").forEach((el) => el.addEventListener("click", () => {
      const id = el.dataset.jobdel;
      if (s.jobArm !== id) { s.jobArm = id; el.textContent = "Tap Again To Delete"; el.classList.add("arm"); this._toast("Tap Again To Delete This Job"); this._armFor("jobdel", () => s.jobArm === id, () => { s.jobArm = null; const x = r.querySelector("[data-jobdel]"); if (x) { x.textContent = "🗑️ Delete Job"; x.classList.remove("arm"); } }); return; }
      if (this._armFresh("jobdel")) return;
      s.jobArm = null; this._jobDelete(a, id);
    }));
  }
  // Tend All: one kind of care logged for every animal it is due for, with one Undo for all of them
  async _tendAll(key) {
    const s = this._state; if (s.busy) return false;
    const c0 = R_CARE.find((c) => c[0] === key); if (!c0) return false;
    const list = this._model().animals.filter((a) => !a.archived && !a.broken && (a.careDue || []).some((c) => c.k === key && c.isDue));
    if (!list.length) { this._toast(`Nothing Due: ${c0[1]}`); return false; }
    s.busy = `tend:${key}`; this._busyMark(); this._holdPush = true;
    const ids = [], bad = [];
    try { for (const a of list) { const r = await this._script("reptile_log", { animal: a.realName, type: "care", what: c0[2], extra: { care: key } }); if (r.ok && r.id) ids.push(r.id); else bad.push(`${a.name}${r.error ? ` (${r.error})` : ""}`); } }
    finally { this._holdPush = false; s.busy = null; }
    const msg = `${ids.length ? `✅ ${c0[2]}: ${list.filter((a) => !bad.some((b) => b.startsWith(a.name))).map((a) => a.name).join(", ")}` : ""}${bad.length ? `${ids.length ? " · " : ""}⚠️ Not Logged: ${bad.join(", ")}` : ""}`;
    if (ids.length) this._toastUndo(msg, R_LOG, ids); else this._toast(msg);
    this._render();
    return ids.length > 0;
  }
  // ---- one copy of the rules (Phase R10): with card config `use_logic: true` (or in an app, `hass.local`) the card runs
  // app/www/reptilelogic.js (bundled) instead of Home Assistant's reptile_log / reptile_update and writes its result with
  // plain todo calls; otherwise the scripts (the dashboard default: reptile_update also tells the habitat sensor to re-read)
  _useLogic() { return !!(window.ReptileLogic && ((this._config && this._config.use_logic) || (this._hass && this._hass.local))); }
  async _script(service, data) {
    if (!this._useLogic() || !["reptile_log", "reptile_update"].includes(service)) return super._script(service, data);
    const lists = { [R_ANIMALS]: this._items(R_ANIMALS), [R_FREEZER]: this._items(R_FREEZER) };
    const plan = window.ReptileLogic[service === "reptile_log" ? "log" : "update"](lists, data || {}, Date.now());
    if (!plan.result.ok) return plan.result;
    try {
      for (const a of plan.adds) await this._hass.callService("todo", "add_item", { entity_id: a.entity_id, item: a.item, description: a.description });
      for (const u of plan.updates) await this._hass.callService("todo", "update_item", { entity_id: u.entity_id, item: u.item, ...(u.rename ? { rename: u.rename } : {}), description: u.description });
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
    return plan.result;
  }
  // cost per feeder: the newest priced, counted Buy of that size in the log (so Undo, a delete or a price edit re-derive it),
  // else the freezer record's unitCost (which reptile_log sets on a priced Buy)
  _unitCost(f, logs) {
    const b = logs.filter((l) => l._d.type === "freezer" && l._d.item === f.id && l._d.kind === "buy" && l._d.order !== "open" && l._d.order !== "cancelled" && rNum(l._d.price) != null && rNum(l._d.qty) > 0).pop();
    return b ? Math.round((rNum(b._d.price) / rNum(b._d.qty)) * 100) / 100 : rNum(f.unitCost);
  }
  // ---- export (Phase R10): CSVs and a full backup, Download or Copy ----
  _exportData(kind) {
    const m = this._model(), day = todayStr(), nameOf = (id) => (m.byId[id] ? m.byId[id].name : ""), fzName = (id) => (m.freezer.find((f) => f.id === id) || {}).name || id || "";
    const L = (types) => m.logs.filter((l) => types.includes(l._d.type));
    const csv = (name, rows) => ({ name: `reptiles-${name}-${day}.csv`, text: rCsv(rows), mime: "text/csv" });
    if (kind === "animals") return csv("animals", [["Name", "Species", "Sex", "Morph", "Hets", "Acquired", "Paid", "Prey", "Feeds Every (Days)", "Freezer Size", "Enclosure", "Enclosure Type", "Enclosure Size", "Quarantine Since", "Archived", "Notes"]].concat(m.animals.map((a) => [a.realName, a.species, a.sex, a.morph, a.hets, a.acquired, a.price, a.prey, a.feedDays, fzName(a.freezerItem), a.enclosure, a.encType, a.encSize, a.qSince, a.archived ? "Yes" : "", a.notes])));
    if (kind === "feeds") return csv("feeds", [["Date", "Animal", "Fed Or Refused", "Prey", "Prey g", "From", "Note"]].concat(L(["feed", "refuse"]).map((l) => [l._d.date, nameOf(l._d.animalId), l._d.type === "feed" ? "Fed" : "Refused", l._d.prey, l._d.preyG, l._d.live ? "Live" : l._d.fromShop ? "Shop" : fzName(l._d.freezerItem), l._d.note])));
    if (kind === "weights") return csv("weights", [["Date", "Animal", "Grams", "Ounces", "Note"]].concat(L(["weight"]).map((l) => [l._d.date, nameOf(l._d.animalId), l._d.grams, l._d.grams != null ? +g2oz(rNum0(l._d.grams)) : "", l._d.note])));
    if (kind === "sheds") return csv("sheds", [["Date", "Animal", "Quality", "Note"]].concat(L(["shed"]).map((l) => [l._d.date, nameOf(l._d.animalId), l._d.quality ? rTitleCase(l._d.quality) : "", l._d.note])));
    if (kind === "freezer") return csv("freezer", [["Date", "Item", "Kind", "How Many", "Price", "Order", "Animal", "Note"]].concat(L(["freezer"]).map((l) => [l._d.date, fzName(l._d.item), { buy: "Bought", count: "Recount", pull: "Pulled" }[l._d.kind] || l._d.kind, l._d.qty, l._d.price, l._d.order ? rTitleCase(l._d.order) : "", nameOf(l._d.animalId), l._d.note])));
    if (kind === "money") return csv("money", [["Date", "Type", "What", "Animal", "Category", "How Many", "Amount", "Fees", "Buyer / From", "Platform", "Note"]].concat(L(["sale", "expense"]).concat(L(["freezer"]).filter((l) => l._d.kind === "buy" && l._d.price != null)).sort((a, b) => a._d.sortKey - b._d.sortKey).map((l) => [l._d.date, l._d.type === "sale" ? "Sale" : "Purchase", l._d.what || (l._d.type === "freezer" ? fzName(l._d.item) : ""), nameOf(l._d.animalId) || "General", l._d.type === "freezer" ? "Food" : l._d.cat, l._d.type === "freezer" ? l._d.qty : l._d.count, l._d.price, l._d.fee, l._d.buyer || l._d.seller, l._d.platform, l._d.note])));
    // everything the page keeps in Home Assistant (each list's items as stored) and the page settings
    const lists = Object.fromEntries([R_ANIMALS, R_LOG, R_FREEZER, R_SUP, "todo.reptile_briefing"].map((eid) => [eid, this._items(eid).map((x) => ({ summary: x.summary, status: x.status, description: x.description }))]));
    return { name: `reptiles-backup-${day}.json`, text: JSON.stringify({ format: "reptile-room-backup", v: 1, made: new Date(Date.now()).toISOString(), lists }, null, 1), mime: "application/json" };
  }
  _exportHtml() {
    const kinds = [["animals", "Animals"], ["feeds", "Feeds"], ["weights", "Weights"], ["sheds", "Sheds"], ["freezer", "Freezer"], ["money", "Money"], ["backup", "Full Backup (All Lists)"]];
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">⬇️ Export</div><button class="x" id="close" aria-label="Close">✕</button></div>
      ${kinds.map(([k, n]) => `<div class="kv"><span>${n}</span><span class="supbtns"><button class="small" data-xdl="${k}" aria-label="Download ${n}">⬇️ Download</button><button class="small" data-xcp="${k}" aria-label="Copy ${n}">📋 Copy</button></span></div>`).join("")}</div></div>`;
  }
  async _download({ name, text, mime }) {
    const save = window.ARC && window.ARC.saveFile;
    if (save) { try { const msg = await save({ name, text, mime }); this._toast(`✅ ${msg || `Saved ${name}`}`); } catch (e) { this._toast(`⚠️ Couldn't Share ${name}: ${e.message || e}. Try Copy.`); } return true; }
    try {
      const url = URL.createObjectURL(new Blob([text], { type: mime }));
      const a = document.createElement("a"); a.href = url; a.download = name; a.style.display = "none";
      this.shadowRoot.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      this._toast(`✅ Downloaded ${name}`); return true;
    } catch (e) { this._toast(`⚠️ Couldn't Download: ${e.message || e}. Try Copy.`); return false; }
  }
  async _copy({ name, text }) {
    const copy = window.ARC && window.ARC.copyText;
    if (text.startsWith(R_BOM)) text = text.slice(1);
    try { await (copy ? copy(text) : navigator.clipboard.writeText(text)); this._toast(`✅ Copied ${name}`); return true; } catch (e) { this._toast(`⚠️ Couldn't Copy: ${e.message || e}`); return false; }
  }
  // ---- orders, courses, quarantine, supplies (Phase R9) ----
  // supplies (one list with Corkbark, R6): a supply has a count (qty, read like Corkbark reads text: "2 bags" is 2) and/or a
  // level (Corkbark's Plenty / Low / Out: "ok" / "low" / "out"). Low = Corkbark marked it Low or Out, or the count is at or
  // under its Low At (0 when none is set). One with no count shows its level, never "0 On Hand". A count the card writes
  // also writes the level it means, so Corkbark shows the same. Expiring = within 30 days or past ("06/2027" is Jun 30).
  _supplies() {
    const today = todayStr();
    return this._items(R_SUP).map((it) => { const d = parse(it.description); const x = d && typeof d === "object" && !Array.isArray(d) ? d : {};
      const qty = RR.readNum(rTxt(x.qty)), low = RR.readNum(rTxt(x.low)), exp = RR.readExpiry(rTxt(x.expires)), level = ["ok", "low", "out"].includes(x.level) ? x.level : "";
      const isLow = level === "low" || level === "out" || (qty != null && qty <= (low == null ? 0 : low));
      return { uid: it.uid, name: rTxt(it.summary), d: x, qty, counted: qty != null, level, unit: rTxt(x.unit), lowAt: low, isLow, out: level === "out" || qty === 0, expires: exp, expiring: exp && daysBetween(today, exp) <= 30, note: rTxt(x.note) };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }
  // the level a count means (written with it, so Corkbark reads the card's supplies the same)
  _supLevel(qty, lowAt) { return qty <= 0 ? "out" : qty <= (lowAt == null ? 0 : lowAt) ? "low" : "ok"; }
  _supOnHand(x) { return x.counted ? `${fmtCount(x.qty)}${x.unit ? ` ${esc(x.unit)}` : ""} On Hand` : x.level === "out" ? "Out" : x.level === "low" ? "Running Low" : "Plenty"; }
  _supHtml() {
    const s = this._state, list = this._supplies(), ed = s.supEdit, e = ed && ed !== "new" ? list.find((x) => x.uid === ed) : null;
    const rows = list.map((x) => `<div class="kv sup"><span><b>${esc(x.name)}</b>${x.isLow ? ` <span class="badge warn">${x.out ? "Out" : "Low"}</span>` : ""}${x.expiring ? ` <span class="badge warn">${x.expires < todayStr() ? "Expired" : "Expires"} ${esc(prettyIn(x.expires))}</span>` : x.expires ? ` <span class="muted small">Expires ${esc(prettyIn(x.expires))}</span>` : ""}<div class="muted small">${this._supOnHand(x)}${x.lowAt != null ? ` · Low At ${fmtCount(x.lowAt)}` : ""}${x.note ? ` · ${esc(x.note)}` : ""}</div></span>
      <span class="supbtns"><button class="small" data-supuse="${esc(x.uid)}" aria-label="Used 1: ${esc(x.name)}" ${x.qty > 0 ? "" : "disabled"}>−1 Used</button><input id="supn_${esc(x.uid)}" inputmode="decimal" placeholder="Qty" aria-label="How Many Bought: ${esc(x.name)}"><button class="small" data-supbuy="${esc(x.uid)}" aria-label="Bought: ${esc(x.name)}">+ Bought</button><button class="del" data-supedit="${esc(x.uid)}" aria-label="Edit ${esc(x.name)}">✏️</button></span></div>`).join("");
    const f = (id, label, val, extra = "") => `<label>${label}<input id="sup_${id}" value="${esc(val == null ? "" : val)}" ${extra}></label>`;
    // (an edit shows what is stored: On Hand "2 bags" as typed, an Expires a date box can't show ("06/2027") in a text box;
    // a box left as shown keeps it; a supply with no count shows On Hand blank and its level under it)
    const sv = this._supShown(e), expBox = e && sv.expires && !realDate(sv.expires) ? 'placeholder="YYYY-MM-DD"' : 'type="date"';
    const form = ed ? `<div class="logedit">${this._sect(e ? `Edit ${e.name}` : "Add A Supply")}${f("name", "Name", e ? e.name : "")}<div class="row2">${f("qty", "On Hand", sv.qty, `inputmode="decimal"${e && !e.counted ? ` placeholder="${e.level === "out" ? "Out" : e.level === "low" ? "Running Low" : "Plenty"}"` : ""}`)}${f("unit", "Unit (Optional)", sv.unit, 'placeholder="Bags, g"')}</div><div class="row2">${f("low", "Low At (Optional)", sv.low, 'inputmode="decimal"')}${f("expires", "Expires (Optional)", sv.expires, expBox)}</div>${f("note", "Note (Optional)", sv.note)}
      <div class="row2"><button class="primary alt" id="supcancel">Cancel</button><button class="primary" id="supsave">Save</button></div>${e ? `<button class="link danger" id="supdel">${s.supDel === e.uid ? "Tap Again To Delete" : "🗑️ Delete"}</button>` : ""}</div>` : `<button class="primary alt wide" id="supadd">➕ Add A Supply</button>`;
    return `<div class="overlay" id="ov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">📦 Supplies</div><button class="x" id="close" aria-label="Close">✕</button></div>
      ${rows || `<div class="muted">No Supplies Yet.</div>`}${form}</div></div>`;
  }
  async _supWrite(x, d, msg, undoD) {
    try { await this._hass.callService("todo", "update_item", { entity_id: R_SUP, item: x.uid, description: JSON.stringify({ ...d, updated: Date.now(), v: 1 }) }); }
    catch (e) { this._toast(`⚠️ Not Saved: ${e.message || e}`); return false; }
    this._toastAct(msg, async () => { try { await this._hass.callService("todo", "update_item", { entity_id: R_SUP, item: x.uid, ...(undoD.summary ? { rename: undoD.summary } : {}), description: JSON.stringify(undoD.d) }); this._toast(`↩️ Undone: ${x.name}`); } catch (e) { this._toast(`⚠️ Couldn't Undo: ${e.message || e}`); } });
    this._render(); return true;
  }
  // what Edit shows for each box: the stored value as typed (a number as a number)
  _supShown(e) {
    const t = (v) => (v == null ? "" : typeof v === "number" ? String(v) : rTxt(v).trim());
    return e ? { qty: t(e.d.qty), unit: t(e.d.unit), low: t(e.d.low), expires: t(e.d.expires), note: t(e.d.note) } : { qty: "", unit: "", low: "", expires: "", note: "" };
  }
  async _supSave() {
    const s = this._state, r = this.shadowRoot, g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const e = s.supEdit !== "new" ? this._supplies().find((x) => x.uid === s.supEdit) : null;
    const sv = this._supShown(e), B = e && this._supBase && this._supBase.uid === e.uid ? this._supBase : null;
    // a box left as it was shown keeps the stored value (old text such as "2 bags" or "06/2027" isn't checked again)
    const asWas = (k) => !!e && g(`sup_${k}`) === sv[k];
    const typedName = g("sup_name"), name = e && typedName === e.name ? e.name : titleName(typedName); if (!name) { this._refuse("Give The Supply A Name"); return; }
    if (this._supplies().some((x) => x.name.toLowerCase() === name.toLowerCase() && (!e || x.uid !== e.uid))) { this._refuse(`${name} Is Already On The List`); return; }
    const q = asWas("qty") ? null : this._num(g("sup_qty"), "amount", "On Hand"); if (q === undefined) return;
    const lo = asWas("low") ? null : this._num(g("sup_low"), "amount", "Low At"); if (lo === undefined) return;
    const ex = g("sup_expires"); if (ex && !asWas("expires")) { const x = readDate(ex, { future: true, label: "Expiry Date" }); if (x.err) { this._toast(x.err); return; } }
    const d = { ...(e ? e.d : { id: `sup-${Date.now().toString(36)}` }) };
    // On Hand: as stored when left (Used / Bought meanwhile: kept); a new supply with none typed starts at 0
    if (q) { if (B && B.counted && q.v === B.qty && e.qty !== B.qty) d.qty = e.d.qty; else if (q.v != null) d.qty = q.v; else if (e) delete d.qty; else d.qty = 0; }
    ["unit", "note"].forEach((k) => { if (asWas(k)) return; const v = g(`sup_${k}`); if (v) d[k] = v; else delete d[k]; });
    if (lo) { if (lo.v != null) d.low = lo.v; else delete d.low; }
    if (!asWas("expires")) { if (ex) d.expires = ex; else delete d.expires; }
    if (e && JSON.stringify(d) === JSON.stringify(e.d) && name === e.name) { this._toast("No Changes"); s.supEdit = null; this._render(); return; }
    // a count typed here writes the level it means (Corkbark reads the level)
    if (q || lo || !e) { const n = RR.readNum(rTxt(d.qty)); if (n != null) d.level = this._supLevel(n, RR.readNum(rTxt(d.low))); }
    Object.assign(d, { updated: Date.now(), v: 1 });
    try {
      if (e) await this._hass.callService("todo", "update_item", { entity_id: R_SUP, item: e.uid, rename: name, description: JSON.stringify(d) });
      else await this._hass.callService("todo", "add_item", { entity_id: R_SUP, item: name, description: JSON.stringify(d) });
    } catch (err) { this._toast(`⚠️ Not Saved: ${err.message || err}`); return; }
    s.supEdit = null; this._toast(`✅ ${e ? "Saved" : "Added"} ${name}`); this._render();
  }
  // ---- orders, courses (Phase R9) ----
  // a feeder order marked Arrived (the freezer count goes up from now) or Cancelled (the payment stays in Money); Undo puts it back
  async _orderSet(uid, to) {
    const it = this._items(R_LOG).find((x) => x.uid === uid); if (!it) { this._toast("⚠️ That Order Is Gone (Deleted Elsewhere?)"); return false; }
    const old = parse(it.description); if (old.order !== "open") { this._toast(`⚠️ Already ${old.order === "arrived" ? `Marked Arrived${old.arrived ? ` On ${prettyIn(old.arrived)}` : ""}` : "Cancelled"}`); return false; }
    const d = this._stamp(R_LOG, { ...old, order: to });
    if (to === "arrived") { const t = Date.now(); d.arrived = todayStr(); d.arrivedKey = Date.parse(`${d.arrived}T00:00:00-07:00`) + ((t - 25200000) % 86400000); }
    try { await this._hass.callService("todo", "update_item", { entity_id: R_LOG, item: uid, description: JSON.stringify(d) }); }
    catch (e) { this._toast(`⚠️ Not Saved: ${e.message || e}`); return false; }
    const name = this._freezerItemLabel(old.item, old.qty);
    this._toastAct(to === "arrived" ? `📦 Arrived: ${old.qty} ${name} · Freezer Count Up ${old.qty}` : `✅ Order Cancelled: ${old.qty} ${name} · The Payment Stays (Delete It If You Were Refunded)`, async () => {
      const cur = this._items(R_LOG).find((x) => x.uid === uid);
      if (!cur) { this._toast("⚠️ Couldn't Undo: That Order Is Gone"); return; }
      try { await this._hass.callService("todo", "update_item", { entity_id: R_LOG, item: uid, description: JSON.stringify(old) }); this._toast(`↩️ Undone: ${old.qty} ${name} On Order Again`); } catch (e) { this._toast(`⚠️ Couldn't Undo: ${e.message || e}`); }
    });
    this._render();
    return true;
  }
  // a toast with an Undo that runs `undo` (older Undos stop working once the data is replaced)
  _toastAct(message, undo) {
    const gen = this._undoGen || 0;
    const act = async () => { if (gen !== (this._undoGen || 0)) { this._toast("⚠️ That Undo Is Out Of Date: The Data Was Replaced. Nothing Changed."); return; } this._lastTap = null; this._lastUndo = null; await undo(); this._render(); };
    this._lastUndo = { m: this._nice(message), act, at: performance.now() };
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: this._nice(message), duration: 20000, action: { text: "Undo", action: act } }, bubbles: true, composed: true }));
  }
  // medication courses: a "med" entry is a course from its date for `days`; a "dose" of that medicine (case ignored) on a
  // course day counts as given. Running: day N of M and whether today's dose is in; ended within 7 days: how many were given.
  _courses(a) {
    const today = todayStr(), meds = a.logs.filter((l) => l._d.type === "med" && l._d.what && rNum(l._d.days) > 0);
    return meds.map((l) => {
      const d = l._d, days = Math.round(rNum(d.days)), end = addDays(d.date, days - 1), key = rFold(d.what).trim();
      const doses = a.logs.filter((x) => x._d.type === "dose" && rFold(x._d.what).trim() === key && x._d.date >= d.date && x._d.date <= end);
      const given = new Set(doses.map((x) => x._d.date)).size + (d.dosed && !doses.some((x) => x._d.date === d.date) ? 1 : 0);
      const day = daysBetween(d.date, today) + 1;
      return { uid: l.uid, what: d.what, days, start: d.date, end, day, given, running: today >= d.date && today <= end, dosedToday: doses.some((x) => x._d.date === today) || (d.dosed && d.date === today), recent: today > end && daysBetween(end, today) <= 7 };
    }).filter((c) => c.running || c.recent);
  }
  // quarantine: from `qSince` for `qDays` (60 if blank); the old enclosure-text rule still marks it for the feeding order
  _quar(a) {
    const since = RR.readDate(a.qSince); if (!since) return null;
    const days = RR.num(a.qDays) > 0 ? Math.round(RR.num(a.qDays)) : 60, end = addDays(since, days), left = daysBetween(todayStr(), end);
    return { since, days, end, left, done: left <= 0 };
  }
  // ---- Money (Phase R5) ----
  _animalId(realName) { const it = realName && this._items(R_ANIMALS).find((x) => x.summary === realName); return it ? cleanAnimal(parse(it.description), it).id : ""; }
  // the Purchase / Sale "For" picker opens on the animal whose popup is open
  _soleFor() { const s = this._state, it = s.open && this._items(R_ANIMALS).find((x) => x.uid === s.open); return it ? it.summary : ""; }
  _moneyWords(k) {
    const seen = new Set(), out = [];
    this._items(R_LOG).map((it) => cleanRLog(parse(it.description))).filter((d) => d[k]).sort((a, b) => (b.sortKey || 0) - (a.sortKey || 0))
      .forEach((d) => { const v = String(d[k]).trim(), key = v.toLowerCase(); if (v && !seen.has(key)) { seen.add(key); out.push(v); } });
    return out;
  }
  _moneyPlatforms() { const used = this._moneyWords("platform"), seen = new Set(used.map((x) => x.toLowerCase())); return used.concat(window.ARC.MONEY.PLATFORMS.filter((x) => !seen.has(x.toLowerCase()))); }
  // the category of the newest entry of these types with that name (case and spacing ignored) or, without a name, for that animal
  _lastCat(types, animalId, what) {
    const key = window.ARC.MONEY.fold(String(what || "").trim().replace(/\s+/g, " "));
    if (!key && !animalId) return "";
    const hit = this._model().logs.filter((l) => types.includes(l._d.type) && l._d.cat && (key ? window.ARC.MONEY.fold(String(l._d.what || "").trim().replace(/\s+/g, " ")) === key : l._d.animalId === animalId))
      .sort((a, b) => (b._d.sortKey || 0) - (a._d.sortKey || 0))[0];
    return hit ? hit._d.cat : "";
  }
  // how the money numbers show on the main page, kept on this device: auto | show | small
  // (default Always Big: the Reptiles page always showed the full tile)
  _moneyPref() { try { const v = window.localStorage.getItem("arc/reptile-room-card/pref.moneyTile"); return ["auto", "show", "small"].includes(v) ? v : "show"; } catch (e) { return "show"; } }
  _setMoneyPref(v) {
    try { window.localStorage.setItem("arc/reptile-room-card/pref.moneyTile", v); } catch (e) { this._toast("⚠️ Couldn't Save That Choice On This Device"); return; }
    this._toast(`✅ Money On The Main Page: ${{ auto: "Auto", show: "Always Big", small: "Always Small" }[v]}`); this._render();
  }
  // Edit Entry on a sale / purchase: Platform, Fees, From too
  _moneyEditFields(d) { return d.type === "sale" ? [["platform", "Platform"], ["fee", "Fees $", "num"]] : d.type === "expense" ? [["seller", "From"], ["platform", "Platform"]] : []; }

  // ---- input rules (Phase R2): ARC.readNum / ARC.readDate in every form; a refusal always starts with ⚠️ ----
  _rules() { return true; }
  // Edit Entry shows an old-shape date as the day Corkbark reads it as (kept as stored unless changed)
  _editDateOf(o) { const v = o && o.date; return typeof v !== "string" ? "" : RR.readDate(v) || v; }
  _refuse(message) { this._toast(String(message).startsWith("⚠️") ? message : `⚠️ ${message}`); }
  _numKind(k) { return { qty: "count", count: "count", price: "money", fee: "money", grams: "value", preyG: "value" }[k] || "value"; }
  _numLabel(k, label) { return { qty: "How Many", count: "How Many", price: "Price", fee: "Fees", grams: "Body Grams", preyG: "Prey Grams" }[k] || label; }
  // a typed number: { v } (null when blank) or a refusal toast and undefined
  _num(text, kind, label, { need = "", pos = false } = {}) {
    const x = readNum(text, kind, label);
    if (x.err) { this._toast(x.err); return undefined; }
    if (x.v == null && need) { this._refuse(need); return undefined; }
    if (pos && x.v != null && !(x.v > 0)) { this._refuse(`${label} Must Be More Than 0`); return undefined; }
    return x;
  }
  // a log date: required, a real day, not after today
  _day(text, label = "Date") { const x = readDate(text, { required: true, max: todayStr(), label }); if (x.err) { this._toast(x.err); return undefined; } return x.v; }
  // a weight more than 25% away from the last one asks once; the same weight again saves it
  // (the second tap counts only after half a second and while the same popup is open: a double tap doesn't confirm it)
  _weightOk(a, g, btn = "Weigh") {
    const lw = a && a.weights && a.weights.length ? a.weights[a.weights.length - 1] : null;
    if (!lw || !(lw.g > 0)) return true;
    const ch = (g - lw.g) / lw.g, key = `${a.uid}|${g}|${this._viewKey()}`, W = this._wOk;
    if (Math.abs(ch) <= 0.25) return true;
    if (W && W.key === key && performance.now() - W.at >= 500 && performance.now() - W.at < 60000) { this._wOk = null; return true; }
    if (W && W.key === key && performance.now() - W.at < 500) return false;
    this._wOk = { key, at: performance.now() };
    this._toast(`⚠️ ${fmtG(g)} Is ${Math.round(Math.abs(ch) * 100)}% ${ch > 0 ? "More" : "Less"} Than The Last Weight (${fmtG(lw.g)}, ${prettyShort(lw.date)}). Tap ${btn} Again If Right`);
    return false;
  }

  // ---- guards (Phase R1) ----
  // An Undo belongs to the save it was offered on; the double-tap guard re-offers it
  // toasts show dates in screen format ("Dec 21"; another year: "Dec 21, 2025")
  _nice(m) { return String(m == null ? "" : m).replace(/(?<![\w.-])\d{4}-\d{2}-\d{2}(?![\w.-])/g, (x) => (realDate(x) ? prettyIn(x) : x)); }
  _toast(message) { super._toast(this._nice(message)); }
  _toastUndo(message, eid, id, more) { const m = this._nice(message); this._lastUndo = { m, eid, id, more, at: performance.now() }; super._toastUndo(m, eid, id, more); }
  _undo(...a) { this._lastTap = null; this._lastUndo = null; return super._undo(...a); }
  // a button tapped again within 1.5 s of its own save is a double tap: the toast already confirmed it; a tap while a save
  // is still running is dropped. sig: what the form holds (a form filled in again is a new entry, not a double tap).
  _once(key, fn, sig) {
    return async () => {
      if (this._state.busy) return;
      const L = this._lastTap;
      if (this._tapTrusted && L && L.k === key && L.warned && performance.now() - L.warned < 500 && (!sig || L.sig === sig())) return;
      if (L && L.k === key && !L.warned && performance.now() - L.at < 1500 && (!sig || L.sig === sig())) {
        this._lastTap = { k: key, warned: performance.now(), sig: L.sig }; const U = this._lastUndo;
        if (U && U.at >= L.at - 5000 && U.act) this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: `Already Saved: ${U.m.replace(/^✅ /, "")}. Tap Again To Save Another`, duration: 20000, action: { text: "Undo It", action: U.act } }, bubbles: true, composed: true }));
        else if (U && U.at >= L.at - 5000) super._toastUndo(`Already Saved: ${U.m.replace(/^✅ /, "")}. Tap Again To Save Another`, U.eid, U.id, U.more, "Undo It"); // (one entry: its Undo says so, so it isn't read as taking back a second one; E3 #12)
        else this._toast("Just Saved That. Tap Again To Save Another");
        return;
      }
      if (await fn()) this._lastTap = { k: key, at: performance.now(), sig: sig ? sig() : null };
    };
  }
  // while a save runs, every button that saves is disabled where it is (no redraw before the save)
  _busyMark() {
    const r = this.shadowRoot; if (!r) return false;
    r.querySelectorAll("[data-q], [data-sq], [data-shed], [data-care], [data-gear], [data-tend], #wbtn, #logbtn, [data-flpull], [data-flfed], [data-flref], #fzbuy, #fzcount, #edsave, #bsave, #ssave").forEach((b) => { b.disabled = true; });
    return true;
  }
  // Discard guard: Edit Animal, Add Animal, Purchase, Sale, Edit Entry, the Freezer form and the animal popup's typed
  // Log / Weigh boxes. A tap outside, ✕ or Back asks first; a second one within 5 s discards. Cancel discards at once.
  _formKey() {
    const s = this._state, r = this.shadowRoot;
    if (s.editLog) return `le:${s.editLog}`;
    if (s.modal === "addanimal") return "new";
    if (s.modal === "buy" || s.modal === "sale") return s.modal;
    if (s.modal === "freezer") return "fz";
    if (s.modal === "supplies") return s.supEdit ? `sup:${s.supEdit}` : null;
    if (s.modal) return null;
    if (s.editing) return `ed:${s.editing}`;
    if (s.open && r.getElementById("fnote")) return `an:${s.open}`;
    return null;
  }
  _edSig() {
    const m = this.shadowRoot.querySelector(".modal"); if (!m) return "";
    // the animal popup and the Freezer form: only what is typed counts (their pickers and the date aren't an edit)
    if (/^(an:|fz$)/.test(String(this._edKey || ""))) return [...m.querySelectorAll("input, textarea")].filter((el) => !["date", "hidden", "checkbox", "radio", "button"].includes(el.type)).map((el) => el.value.trim()).filter(Boolean).join("\u0001");
    return JSON.stringify([...m.querySelectorAll("input, textarea, select")].map((el) => (el.type === "checkbox" ? el.checked : el.value)));
  }
  // the animal record as it was when Edit Animal opened (a save refuses when it changed underneath)
  _formBase() {
    const k = String(this._edKey || ""); if (!k.startsWith("ed:")) return null;
    const it = this._items(R_ANIMALS).find((x) => x.uid === k.slice(3));
    return it ? { summary: it.summary, description: it.description } : null;
  }
  _edPut() {
    const was = this._edKey;
    this._edKey = this._formKey();
    if (this._edKey !== was) { this._edClean = this._edKey ? (/^(an:|fz$)/.test(this._edKey) ? "" : this._edSig()) : null; this._discardAt = 0; this._edBase = this._formBase(); }
  }
  _backdropClose(how) {
    if (!this._edKey || this._edSig() === this._edClean) return true;
    if (this._tapTrusted && this._discardAt && performance.now() - this._discardAt < 500) return false;
    if (this._discardAt && performance.now() - this._discardAt < 5000) { this._discardAt = 0; this._toast("Discarded Changes"); return true; }
    this._discardAt = performance.now();
    this._toast(how === "outside" ? "⚠️ Not Saved Yet. Tap Outside Again To Discard" : "⚠️ Not Saved Yet. Tap Again To Discard");
    return false;
  }
  _cancelOk() {
    if (this._viaBack) return this._backdropClose("x");
    if (this._edKey && this._edSig() !== this._edClean) this._toast("Discarded Changes");
    return true;
  }
  // ✕ on Edit Entry or Edit Animal goes back one layer (to the animal popup or Money)
  _closeTo() {
    const s = this._state;
    if (s.editLog && ((s.open && !s.modal) || s.modal === "money" || s.modal === "freezer" || s.modal === "search")) { s.editLog = null; s.confirmDel = null; this._render(); return true; }
    if (s.modal === "supplies" && s.supEdit) { s.supEdit = null; s.supDel = null; this._render(); return true; }
    if (s.jobFor && s.open && !s.modal) { this._jobClose(); this._render(); return true; }
    if (s.editing && !s.modal) { s.editing = null; this._render(); return true; }
    // an animal or the freezer opened from a search result goes back to the search, the query kept
    if (s.fromSearch && (s.open || s.modal === "freezer")) { Object.assign(s, { open: null, modal: "search", fromSearch: false, editLog: null, confirmDel: null }); this._render(); return true; }
    if (s.editing && !s.modal) { s.editing = null; this._render(); return true; }
    return false;
  }
  _viewKey() { const s = this._state; return [s.open, s.modal, s.editing, s.editLog, s.jobFor && `${s.jobFor}:${s.jobEdit}`].map((x) => x || "").join("|"); }
  // the shed quality picked in the Log form stays across a redraw
  _keepSelect(id) { return /^(fq|bcat|scat)$/.test(id); }
  // tick boxes (No Feed Tracking) are kept across a redraw of the same form too
  _snapshot() {
    const snap = super._snapshot(); snap.checks = {};
    this.shadowRoot.querySelectorAll("input[type=checkbox][id]").forEach((el) => { snap.checks[el.id] = el.checked; });
    return snap;
  }
  _restore(snap) {
    const same = this._viewKey() === this._lastView;
    super._restore(snap);
    if (same && snap.checks) Object.entries(snap.checks).forEach(([id, v]) => { const el = this.shadowRoot.getElementById(id); if (el && el.type === "checkbox") el.checked = v; });
  }
  // Edit Entry: what an entry can't lose, and a select that never silently picks its first option
  _editRequired(d) { return ({ weight: ["grams"], expense: ["what", "price"], sale: ["price"], freezer: ["qty"], note: ["note"] }[d.type] || []); }
  _editCheck(d, old) {
    if (d.type === "weight" && d.grams != null && !(+d.grams > 0) && String(d.grams) !== String(old.grams ?? "")) return "⚠️ Body Grams Must Be More Than 0";
    if (d.type !== old.type) {
      const L = { grams: "Body Grams", note: "Note" };
      const miss = this._editRequired(d).find((k) => d[k] == null || d[k] === "");
      if (miss) return `⚠️ ${R_LABEL[d.type] || d.type} Needs ${L[miss] || miss}: Log It As A New Entry`;
    }
    return "";
  }
  // an old entry that is only a summary line (no record) can't be edited (a save would replace it with a near-empty record)
  _canEditLog(l) { const d = parse(l && l.description); return !!(d && typeof d === "object" && !Array.isArray(d) && d.type); }
  _formatLog(l, opts) { try { return this._formatLog0(l, opts); } catch (e) { return String((l && l.summary) || R_BROKEN); } }
  // a new animal and its purchase are saved together: one Undo takes both back
  async _removeAnimalNamed(name) {
    const it = this._items(R_ANIMALS).find((x) => x.summary === name);
    if (!it) return false;
    await this._hass.callService("todo", "remove_item", { entity_id: R_ANIMALS, item: it.uid });
    await this._tombstone(R_ANIMALS, it);
    return true;
  }
  // Archive / Unarchive: Undo sets it back
  _toastUndoArchive(message, realName, name, to) {
    const gen = this._undoGen || 0;
    const act = async () => {
      if (gen !== (this._undoGen || 0)) { this._toast("⚠️ That Undo Is Out Of Date: The Data Was Replaced. Nothing Changed."); return; }
      const res = await this._script("reptile_update", { animal: realName, changes: { archived: !to } });
      this._toast(res.ok ? `↩️ Undone: ${name} ${to ? "Back From The Archive" : "Archived Again"}` : `⚠️ Couldn't Undo: ${res.error}`);
      this._render();
    };
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 20000, action: { text: "Undo", action: act } }, bubbles: true, composed: true }));
  }
  _toastUndoAnimal(message, name, expenseId) {
    const gen = this._undoGen || 0;
    const act = async () => {
      if (gen !== (this._undoGen || 0)) { this._toast("⚠️ That Undo Is Out Of Date: The Data Was Replaced. Nothing Changed."); return; }
      if (expenseId) { const u = await this._undoQuiet(R_LOG, expenseId); if (u.error || u.pending) { this._toast(`⚠️ Couldn't Undo: ${u.error || "The Purchase Entry Wasn't Found"}`); return; } }
      try { const gone = await this._removeAnimalNamed(name); this._toast(gone ? `↩️ Undone: Added ${name}${expenseId ? " And Its Purchase" : ""}` : `⚠️ ${name} Was Already Removed`); } catch (e) { this._toast(`⚠️ Couldn't Remove ${name}: ${e.message || e}`); }
      this._render();
    };
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 20000, action: { text: "Undo", action: act } }, bubbles: true, composed: true }));
  }

  _render() {
    if (!this.shadowRoot) return;
    if (!this._data) this._data = {};
    if (!this._state) this._state = {};
    const snap = this._snapshot();
    const s = this._state;
    const { animals, logs, fz, costMo, spend } = this._model();
    if (this._linkKey === undefined) this._readLink();
    if (this._linkKey) this._applyLink(animals);
    const live = animals.filter((a) => !a.archived);
    const archived = animals.filter((x) => x.archived);
    const rank = { late: 0, due: 1, blue: 2, ok: 3, none: 4 };
    const due = live.filter((a) => a.status === "due" || a.status === "late");
    const alertN = live.reduce((n, a) => n + a.alerts.length, 0);
    const lowN = fz.filter((f) => f.low).length;
    // Worst first: degrees °F outside the target, plus RH points outside / 5 (temperature counts more)
    const miss = (v, rg) => (rg && !isNaN(v) ? Math.max(rg[0] - v, v - rg[1], 0) : 0);
    const offBy = (r) => (r.inT === false ? miss(r.tf, r.tr) : 0) + (r.inH === false ? miss(r.hv, r.hrng) / 5 : 0);
    const offT = live.map((a) => ({ a, r: this._sensor(a) })).filter(({ r }) => r && (r.inT === false || r.inH === false))
      .sort((x, y) => offBy(y.r) - offBy(x.r) || x.a.name.localeCompare(y.a.name));
    // Only clearly-off tanks get a warning box (3°F+ or 10+ RH points outside the target);
    // small misses (a misting spike settling, a degree low) go on one quiet line instead
    const bigOff = ({ r }) => (r.inT === false && miss(r.tf, r.tr) >= 3) || (r.inH === false && miss(r.hv, r.hrng) >= 10);
    const offBig = offT.filter(bigOff), offSmall = offT.filter((x) => !bigOff(x));
    const todayDue = this.dueSchedule(1)[0].items.filter((x) => x.kind !== "feed");
    const sups = this._supplies(), supLow = sups.filter((x) => x.isLow).length, supExp = sups.filter((x) => x.expiring).length;
    const summary = [due.length ? `${due.length} To Feed` : live.length ? "Nobody Due To Feed" : "No Animals Yet", todayDue.length ? `${todayDue.length} Care Due` : "", offBig.length ? `${offBig.length} Off Target` : "", alertN ? `${alertN} Alert${alertN > 1 ? "s" : ""}` : "", lowN ? `${lowN} Freezer Item${lowN > 1 ? "s" : ""} Low` : "", supLow ? `${supLow} Suppl${supLow > 1 ? "ies" : "y"} Low` : "", supExp ? `${supExp} Suppl${supExp > 1 ? "ies" : "y"} Expiring` : ""].filter(Boolean).join(" · ");
    const fC = (f) => `${f.toFixed(1)}°F`;
    const slightHtml = offSmall.length ? `<div class="offslight muted small">Slightly Off: ${offSmall.map(({ a }) => `<span class="offname" role="button" tabindex="0" data-open="${esc(a.uid)}">${esc(a.name)}</span>`).join(", ")}</div>` : "";
    const offHtml = (offBig.length ? `<div class="offt">${offBig.map(({ a, r }) => {
      const bits = [];
      if (r.inT === false) bits.push(`${fC(r.tf)}, Target ${r.tr[0]}–${r.tr[1]}°F`);
      if (r.inH === false) bits.push(`${Math.round(r.hv)}% RH, Target ${r.hrng[0]}–${r.hrng[1]}%`);
      return `<button class="offrow" data-open="${esc(a.uid)}"><b>⚠️ ${esc(a.name)}</b> <span>${esc(bits.join(" · "))}</span></button>`;
    }).join("")}</div>` : "") + slightHtml;

    // Within each feeding group: Snakey, Betty, then snakes, lizards, frogs (each by species, then name)
    const kind = (a) => {
      if (a.id === "gtp") return 0;
      if (a.id === "carpet") return 1;
      const sp = `${a.species || ""} ${a.realName || ""}`;
      if (/python|snake|boa|king/i.test(sp)) return 2;
      if (/gecko|chameleon|lizard|skink|dragon|monitor|iguana|anole|tegu/i.test(sp)) return 3;
      if (/frog|toad/i.test(sp)) return 4;
      return 5;
    };
    const tileOrder = (a, b) => (rank[a.status] - rank[b.status]) || (kind(a) - kind(b))
      || (a.species || "").localeCompare(b.species || "", undefined, { sensitivity: "base" }) || a.name.localeCompare(b.name);
    const tiles = live.slice().sort(tileOrder).map((a) => { try {
      if (a.broken) throw new Error("broken");
      const lf = a.lastFeed ? `Fed ${agoT(a.lastFeed._d.date)}` : "";
      return `<button class="tile st-${a.status}" data-open="${esc(a.uid)}">
        <div class="tname">${this._phThumb(`animal:${a.id}`, "tthumb", a.name)}${esc(a.name)}</div>
        ${this._show("species") ? `<div class="tsub">${esc((a.species || "").split("(")[0].trim())}</div>` : ""}
        ${this._show("status") ? `<div class="tstat${a.status === "none" && a.noFeedTracking ? " muted" : ""}">${esc(a.statusText)}</div>` : ""}
        ${lf && this._show("lastfed") ? `<div class="tsub">${esc(lf)}</div>` : ""}
        ${this._show("sensor") ? this._sensorHtml(a, false) : ""}
        ${this._show("alerts") ? `${a.noHandle ? `<div class="badge">🚫 No Handling</div>` : ""}${a.shedSoon ? `<div class="badge">${esc(a.shedSoon)}</div>` : ""}${(() => { const q = this._quar(a); return q && !q.done ? `<div class="badge">🩺 Quarantine: ${q.left} Days Left</div>` : ""; })()}${this._courses(a).some((c) => c.running && !c.dosedToday) ? `<div class="badge warn">💊 Dose Due</div>` : ""}
        ${a.alerts.map((x) => `<div class="badge warn">⚠️ ${esc(x)}</div>`).join("")}` : ""}
      </button>`;
    } catch (e) { return `<button class="tile st-none" data-open="${esc(a.uid)}"><div class="tname">${esc(a.name)}</div><div class="tstat">${esc(R_BROKEN)}</div></button>`; } }).join("");

    const fzRows = fz.map((f) => { try { return this._fzRowHtml(f); } catch (e) { return `<div class="fz"><div><b>${esc(f.name)}</b><div class="muted small">${esc(R_BROKEN)}</div></div></div>`; } }).join("");

    // Feeding list: who is due (or due on the coming Saturday), prey size in grams, and what to pull from the freezer
    let satStr = nextSat(todayStr());
    const gRange = (a) => {
      const m = /(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*g/.exec(a.prey || "");
      if (m) return [+m[1], +m[2]];
      const w = a.weights.length ? a.weights[a.weights.length - 1].g : 0;
      return w && Array.isArray(a.preyPct) ? [Math.round((w * a.preyPct[0]) / 100), Math.round((w * a.preyPct[1]) / 100)] : null;
    };
    const quar = (a) => /quarantine/i.test(a.enclosure || "") || !!(this._quar(a) && !this._quar(a).done);
    const mkList = (d) => live.filter((a) => !a.noFeedTracking && a.due && a.due <= d && a.status !== "blue")
      .map((a) => ({ a, rng: gRange(a) }))
      .sort((x, y) => (quar(x.a) - quar(y.a)) || (((x.rng ? x.rng[0] + x.rng[1] : 0)) - ((y.rng ? y.rng[0] + y.rng[1] : 0))) || x.a.name.localeCompare(y.a.name));
    let feedList = mkList(satStr);
    if (!feedList.length) { satStr = nextSat(addDays(satStr, 1)); feedList = mkList(satStr); }
    const satMode = feedList.length > 0 && daysBetween(todayStr(), satStr) <= 1;
    // Overdue animals always get the full list (with Fed/Refused buttons), even mid-week
    const lateList = feedList.filter((x) => x.a.due < todayStr());
    const lateMode = !satMode && lateList.length > 0;
    const fullMode = satMode || lateMode;
    let feedHtml = "";
    if (feedList.length) {
      const dTo = daysBetween(todayStr(), satStr), whenTxt = dTo <= 0 ? "Today" : dTo === 1 ? "Tomorrow" : pretty(satStr);
      // A pull counts only for this feeding: after the last offer AND within 2 days (Dec 27 2026: a week-old pull that never got a feed kept Betty's row checked)
      const pullFrom = addDays(todayStr(), -2);
      const pulledNow = (a) => logs.some((l) => l._d.type === "freezer" && l._d.kind === "pull" && l._d.animalId === a.id && (l._d.date || "") >= pullFrom && l._d.sortKey > (a.lastOffer ? a.lastOffer._d.sortKey : -1));
      const rowsHtml = (lateMode ? lateList : feedList).map(({ a, rng }, i) => {
        const w = a.weights.length ? a.weights[a.weights.length - 1] : null;
        const item = fz.find((f) => f.id === a.freezerItem);
        const gTxt = rng ? `${rng[0]}–${rng[1]} g` : "";
        const pulled = pulledNow(a);
        const wTxt = w ? `Last Weighed ${fmtG(w.g)} On ${pretty(w.date)}${rng && w.g ? ` · ${Math.round((rng[0] / w.g) * 100)}–${Math.round((rng[1] / w.g) * 100)}% Of Body Weight` : ""}` : "No Weight Logged";
        return `<div class="flrow"><div class="flnum">${i + 1}</div><div class="flmain"><div class="flinfo" data-open="${esc(a.uid)}"><div><b>${esc(a.name)}</b>${a.status === "late" ? ` <span class="badge warn">Overdue</span>` : ""}${a.due > todayStr() ? ` <span class="badge">${esc(pretty(a.due))}</span>` : ""}${quar(a) ? ` <span class="badge warn">Last, Own Tools</span>` : ""}</div>
          <div>${a.freezerItem ? `🧊 ${esc(item ? item.name : a.freezerItem)}${item ? ` · ${item.count} Left` : ""}` : "No Freezer Item Set"}${gTxt ? ` · <b>${esc(gTxt)}</b>${rng ? ` (${g2oz(rng[0])}–${g2oz(rng[1])} oz)` : ""}` : ""}</div>
          <div class="muted small">${esc(wTxt)}</div>${a.prey ? `<div class="muted small">${esc(a.prey)}</div>` : ""}</div><div class="flbtns">${a.freezerItem ? (pulled ? `<button class="small" disabled>✓ Pulled</button>` : `<button class="small" data-flpull="${esc(a.uid)}">🧊 Pulled</button>`) : ""}<button class="primary small" data-flfed="${esc(a.uid)}">🍽️ Fed</button><button class="small" data-flref="${esc(a.uid)}">🙅 Refused</button></div></div></div>`;
      }).join("");
      const groups = Object.create(null);
      feedList.forEach(({ a }) => { if (!a.freezerItem || (fullMode && pulledNow(a))) return; (groups[a.freezerItem] = groups[a.freezerItem] || []).push(a); });
      const shorts = [];
      Object.keys(groups).forEach((id) => {
        const f = fz.find((x) => x.id === id); if (!f) return;
        const buy = groups[id].length - Math.max(0, f.count);
        if (buy > 0) shorts.push({ id, name: f.name, buy, ord: f.source === "order", vendor: f.vendor });
      });
      const ordS = shorts.filter((x) => x.ord);
      const banner = (icon, t, l) => {
        const v = (l.find((x) => x.vendor) || {}).vendor;
        const list = l.map((x) => `${x.buy} ${esc(x.name)}`).join(", ");
        return `<div class="offrow"><b>${icon} ${t}${v ? ` · ${esc(v)}` : ""}</b> <span>${list}</span></div>`;
      };
      // No Shop Run banner: the Reptile Junction arrival alert lists what is low and asks what was bought on the way out
      const bannerHtml = ordS.length ? banner("📦", "Order Or Bridge", ordS) : "";
      const laterNames = feedList.filter((x) => !(x.a.due < todayStr())).map((x) => esc(x.a.name));
      const lateSince = lateList.length ? lateList.map((x) => x.a.due).sort()[0] : "";
      feedHtml = lateMode
        ? `${this._sect(this._lbl("feedlist", `🥩 Feeding Overdue (${lateList.length})`), { major: true, sub: `· Since ${pretty(lateSince)} · Smallest Prey First` })}${bannerHtml}<div class="fllist">${rowsHtml}</div>${laterNames.length ? `<div class="muted small">Next Feed ${esc(pretty(satStr))}: ${laterNames.join(", ")}</div>` : ""}`
        : fullMode
        ? `${this._sect(this._lbl("feedlist", `🥩 Feeding List (${whenTxt})`), { major: true, sub: "· Smallest Prey First, Quarantine Last" })}${bannerHtml}<div class="fllist">${rowsHtml}</div>`
        : `${this._sect(this._lbl("feedlist", `🥩 Next Feed: ${pretty(satStr)}`), { major: true })}<div class="muted small">Feeding: ${feedList.map((x) => esc(x.a.name)).join(", ")}</div>${bannerHtml}`;
    }

    const buyCfg = this._purchaseCfg(live);
    const saleCfg = this._saleCfg(live);

    let modal = "";
    if (s.modal === "freezer") {
      const nFz = (s.more || {}).fz || 12, fzAll = logs.filter((l) => l._d.type === "freezer").slice().reverse(), fzLogs = fzAll.slice(0, nFz);
      modal = `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Freezer</div><button class="x" id="close" aria-label="Close">✕</button></div>
        ${fz.length ? "" : `<div class="muted">${R_FZ_EMPTY}</div></div></div>`}${!fz.length ? "" : `<label>Item<select id="fzitem">${fz.map((f) => `<option value="${esc(f.id)}" ${f.id === s.fzItem ? "selected" : ""}>${esc(f.name)} (${f.count} On Hand)</option>`).join("")}</select></label>
        <label>How Many<input id="fzqty" inputmode="numeric"></label>
        <label>Total Paid $ (Optional, Bought Only)<input id="fzprice" inputmode="decimal" placeholder="Incl. Shipping / Tax"></label>
        <label>Note (Optional)<input id="fznote"></label>
        <label>Date<input id="fzdate" type="date" value="${todayStr()}" max="${todayStr()}"></label>
        <label class="chk"><input type="checkbox" id="fzorder">Not Arrived Yet (Online Order)</label>
        ${(() => { const open = fz.flatMap((f) => f.orders.map((l) => ({ f, l }))); return open.length ? `${this._sect(`📦 On Order (${open.length})`)}${open.map(({ f, l }) => `<div class="kv order"><span>${esc(`${l._d.qty} ${f.name}`)}<div class="muted small">Ordered ${esc(prettyIn(l._d.date))}${l._d.price != null ? ` · ${fmtMoney(l._d.price)}` : ""}</div></span><span><button class="small" data-arrived="${esc(l.uid)}" aria-label="Arrived: ${esc(`${l._d.qty} ${f.name}`)}">📦 Arrived</button> <button class="small" data-ocancel="${esc(l.uid)}" aria-label="Cancel Order: ${esc(`${l._d.qty} ${f.name}`)}">${s.confirmCancel === l.uid ? "Tap Again To Cancel" : "Cancel Order"}</button></span></div>`).join("")}` : ""; })()}
        <div class="row2"><button class="primary" id="fzbuy" ${s.busy ? "disabled" : ""}>➕ Bought</button><button class="primary alt" id="fzcount" ${s.busy ? "disabled" : ""}>🔢 Recount</button></div>
        ${fzLogs.length ? `${this._sect("Freezer History")}${this._logList(R_LOG, fzLogs)}${this._rMore("fz", nFz, fzAll.length)}` : ""}</div></div>`}`;
    }
    if (s.jobFor && (s.jobFor !== s.open || s.modal)) this._jobClose(); // (Add A Job belongs to the open animal's popup)
    const a0 = s.open && animals.find((x) => x.uid === s.open);
    const a = a0 && !a0.broken ? a0 : null;
    if (a0 && a0.broken) modal = `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${esc(a0.name)}</div><button class="x" id="close" aria-label="Close">✕</button></div><div class="muted">${esc(R_BROKEN)}</div></div></div>`;
    if (a) {
      const busy = s.busy === a.uid;
      const lw = a.weights[a.weights.length - 1];
      const status = [
        ["Feeding", a.statusText],
        ["Last Fed", a.lastFeed ? `${pretty(a.lastFeed._d.date)}${a.lastFeed._d.prey ? ` · ${a.lastFeed._d.prey}` : ""}${a.lastFeed._d.preyG ? ` ${fmtG(a.lastFeed._d.preyG)}` : ""}` : "—"],
        ["Last Offer", a.lastOffer && a.lastOffer !== a.lastFeed ? `${R_LABEL[a.lastOffer._d.type]} ${pretty(a.lastOffer._d.date)}` : ""],
        ["Last Shed", a.lastShed ? `${pretty(a.lastShed._d.date)}${a.lastShed._d.quality ? ` · ${rTitleCase(a.lastShed._d.quality)}` : ""}${a.sinceShed != null ? ` · ${a.sinceShed}d Ago` : ""}${a.shedAvg ? ` · Every ~${a.shedAvg}d` : ""}` : "—"],
        ["Weight", lw ? `${fmtG(lw.g)} · ${pretty(lw.date)}` : "—"],
        ["Prey Size", a.preyChk ? `${+a.preyChk.preyG.toFixed(1)} g = ${a.preyChk.pct.toFixed(1)}% Of Body Weight (Target ${a.preyChk.lo}–${a.preyChk.hi}%)${a.preyChk.stepUp ? " · ⬆️ Step Up" : a.preyChk.big ? " · Above Target" : " · ✅"}` : (Array.isArray(a.preyPct) ? `Target ${a.preyPct[0]}–${a.preyPct[1]}% (Needs A Weight And Prey Grams)` : "")],
        ["Prey Trend", a.preyTrend && a.preyTrend.length >= 2 ? `${a.preyTrend.map((x) => `${x.pct.toFixed(1)}%`).join(" → ")} Of Body Weight (Last ${a.preyTrend.length} Feeds)` : ""],
        ["Food Cost", a.costMo ? `≈${"$"}${a.costMo.toFixed(2)}/Month (${a.costItem.name} At ${"$"}${(+a.costItem.unitCost).toFixed(2)}, Every ${a.feedDays} Days)` : ""],
        ["Handling", a.noHandle ? `🚫 Don't Handle Until ${new Date(a.noHandle).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" })}` : (a.feedDays ? "OK To Handle" : "")],
      ].filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("") + this._sensorHtml(a, true);
      const details = [["Species", a.species], ["Sex", a.sex], ["Prey", a.prey], ["Feeds Every", a.feedDays ? `${a.feedDays} Days (Saturdays)` : ""], ["Day Temp", a.tempDay], ["Night Temp", a.tempNight], ["Humidity", a.humidity], ...tgtRows(a), ["Enclosure", a.enclosure], ["Enclosure Type", a.encType], ["Enclosure Size", a.encSize], ["Morph", a.morph], ["Hets / Possible Hets", a.hets], ["Lineage", a.lineage], ["Breeder / Source", a.source], ["Acquired", realDate(a.acquired) ? prettyIn(a.acquired) : a.acquired], ["Paid", a.price !== undefined && a.price !== "" && a.price != null ? (rNum(a.price) != null ? fmtMoney(rNum(a.price)) : a.price) : ""]]
        .filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("") + (a.notes ? `<div class="notes">${esc(a.notes)}</div>` : "");
      const ev = s.ev || "note";
      const showPrey = ["feed", "refuse"].includes(ev), showG = ["feed", "refuse", "weight"].includes(ev), showQ = ev === "shed";
      const WHAT = { med: "Medicine", dose: "Medicine", move: "New Enclosure", pair: "Paired With", clutch: "Note On The Eggs (Optional)" }, cMeds = [...new Set(this._courses(a).filter((c) => c.running).map((c) => c.what))];
      const extraForm = WHAT[ev] ? `<input id="fwhat" placeholder="${WHAT[ev]}" aria-label="${WHAT[ev]}"${ev === "dose" && cMeds.length ? ` value="${esc(cMeds[0])}"` : ""}>${ev === "med" ? `<div class="row2"><input id="fdays" inputmode="numeric" placeholder="Days" aria-label="Course Length (Days)"><label class="chk"><input type="checkbox" id="fdosed" checked>Dosed That Day</label></div>` : ""}${ev === "clutch" ? `<input id="fcount" inputmode="numeric" placeholder="How Many Eggs" aria-label="How Many Eggs">` : ""}` : "";
      const more = s.more || {}, nRecent = more.recent || 12;
      const logs = a.logs.slice().reverse().slice(0, nRecent);
      if (s.editing === a.uid) {
        modal = this._editAnimalHtml(a, fz);
      } else if (s.jobFor === a.uid && window.CareJobs && !a.archived) {
        modal = this._jobFormHtml(a);
      } else {
        const quickHtml = `<div class="quick${!a.noFeedTracking && a.id !== "frogs" ? " two" : ""}">
          ${a.noFeedTracking ? "" : `<button class="qb" data-q="feed" ${busy ? "disabled" : ""}>🍽️ Fed</button><button class="qb" data-q="refuse" ${busy ? "disabled" : ""}>🙅 Refused</button><button class="qb" data-q="blue" ${busy ? "disabled" : ""}>🔵 In Blue</button>`}
          ${a.id === "frogs" ? "" : `<button class="qb" data-shed="1" ${busy ? "disabled" : ""}>${a.id === "cham" ? "🦎" : "🐍"} Shed</button>`}
        </div>
        ${s.shedPick === a.uid ? `<div class="quick"><button class="qb" data-sq="clean">Clean</button><button class="qb" data-sq="sections">Sections</button><button class="qb" data-sq="retained">Retained</button></div>` : ""}
        <div class="row2"><input id="wq" inputmode="decimal" placeholder="Weight (g)" aria-label="Weight (g)"><button class="primary" id="wbtn" ${busy ? "disabled" : ""}>⚖️ Weigh</button></div>
        ${a.prey && !a.noFeedTracking ? `<div class="muted small">Fed Logs: ${esc(a.prey)}</div>` : ""}`;
        // the weight chart over 3 months, a year or all of it; the weight and shed lists newest first, 6 then Show More
        const wr = s.wRange || "all", cut = wr === "3m" ? addDays(todayStr(), -91) : wr === "1y" ? addDays(todayStr(), -365) : "";
        const wIn = a.weights.filter((w) => !cut || w.date >= cut), wShown = wIn.length >= 2 ? wIn : a.weights;
        const wPick = a.weights.length >= 3 ? `<div class="seg wrange" role="group" aria-label="Weight Chart Range">${[["3m", "3 Months"], ["1y", "1 Year"], ["all", "All"]].map(([k, t]) => `<button class="segb${k === wr ? " on" : ""}" data-wr="${k}" aria-pressed="${k === wr}">${t}</button>`).join("")}</div>` : "";
        const nW = more.w || 6, wl = a.weights.slice().reverse();
        const wList = wl.slice(0, nW).map((w, i) => { const prev = wl[i + 1], d = prev ? w.g - prev.g : null, pk = w.id ? `entry:${w.id}` : ""; return `<div class="kv"><span>${pk ? this._phThumb(pk, "", `Weight ${prettyIn(w.date)}`) : ""}${esc(prettyIn(w.date))}</span><span>${esc(fmtG(w.g))}${d != null ? ` <span class="muted">${d >= 0 ? "+" : "−"}${+Math.abs(d).toFixed(1)} g</span>` : ""}${pk ? ` ${this._phBtn(pk, `Weight ${prettyIn(w.date)}`)}` : ""}</span></div>`; }).join("") + this._rMore("w", nW, wl.length);
        const nS = more.shed || 6, sl = a.sheds.slice().reverse();
        const sList = sl.slice(0, nS).map((x) => { const pk = x.id ? `entry:${x.id}` : ""; return `<div class="kv"><span>${pk ? this._phThumb(pk, "", `Shed ${prettyIn(x.date)}`) : ""}${esc(prettyIn(x.date))}</span><span>${esc(x.quality ? rTitleCase(x.quality) : "Shed")}${x.gap ? ` <span class="muted">${x.gap}d After The Last</span>` : ""}${pk ? ` ${this._phBtn(pk, `Shed ${prettyIn(x.date)}`)}` : ""}</span></div>`; }).join("") + this._rMore("shed", nS, sl.length);
        const pKey = `animal:${a.id}`, phHtml = this._P().available() ? `<div class="phrow">${this._phThumb(pKey, "phbanner", a.name)}${this._phBtn(pKey, a.name, "📷 Photo")}</div>` : "";
        const cs = this._courses(a), q = this._quar(a);
        const medHtml = cs.length ? `${this._sect("Medication")}${cs.map((c) => c.running ? `<div class="kv"><span>💊 ${esc(c.what)}<div class="muted small">Day ${c.day} Of ${c.days} · ${c.given} Of ${c.days} Doses Given</div></span><span>${c.dosedToday ? "✅ Dosed Today" : `<button class="small" data-dose="${esc(c.uid)}">💊 Dose Given</button>`}</span></div>` : `<div class="kv"><span>💊 ${esc(c.what)}</span><span class="muted">Finished ${esc(prettyIn(c.end))}: ${c.given} Of ${c.days} Doses Given</span></div>`).join("")}` : "";
        const qHtml = q ? `<div class="kv"><span>🩺 Quarantine</span><span>${q.done ? `Done ${esc(prettyIn(q.end))}` : `${q.left} Days Left (Until ${esc(prettyIn(q.end))})`}</span></div>` : "";
        const brd = a.logs.filter((l) => l._d.type === "pair" || l._d.type === "clutch").slice().reverse();
        const brdHtml = brd.length ? `${this._sect("Breeding")}${brd.slice(0, 6).map((l) => `<div class="kv"><span>${esc(prettyIn(l._d.date))}</span><span>${l._d.type === "pair" ? `Paired${l._d.what ? ` With ${esc(l._d.what)}` : ""}` : `Clutch${l._d.count != null ? `: ${l._d.count} Eggs` : ""}${l._d.what ? ` · ${esc(l._d.what)}` : ""}`}</span></div>`).join("")}` : "";
        const blocksHtml = `${phHtml}${qHtml}${medHtml}${this._careHtml(a)}${this._jobsBlockHtml(a, busy)}${brdHtml}${a.haTemp ? `${this._sect("Enclosure History")}${this._histChart(a)}` : ""}${a.weights.length >= 2 ? `${this._sect("Weight")}${wPick}${this._spark(wShown)}` : ""}${a.weights.length ? `${this._sect("Weights")}${wList}` : ""}${a.sheds.length ? `${this._sect("Sheds")}${sList}` : ""}`;
        const logFormHtml = `<select id="ev" aria-label="What To Log">${R_FORM.map((t) => `<option value="${t}" ${t === ev ? "selected" : ""}>${R_LABEL[t]}</option>`).join("")}</select>
          ${showPrey ? `<label>Prey Came From<select id="fpick">${fz.map((f) => `<option value="fz:${esc(f.id)}" ${f.id === (s.fpick ? s.fpick.replace("fz:", "") : a.freezerItem) ? "selected" : ""}>🧊 ${esc(f.name)} (${f.count} Left)</option>`).join("")}
            <option value="shop" ${s.fpick === "shop" ? "selected" : ""}>🏪 Bought Thawed At The Shop</option><option value="live" ${s.fpick === "live" || (!s.fpick && !a.freezerItem) ? "selected" : ""}>🐁 Live</option></select></label>
            <input id="fprey" placeholder="Prey Detail (Blank = ${esc(a.prey ? a.prey.replace(/,?\s*F\/T.*$/i, "") : "The Size Picked")})" aria-label="Prey Detail">` : ""}
          ${showG || showQ ? `<div class="row2">${showG ? `<input id="fg" inputmode="decimal" placeholder="${ev === "weight" ? "Body Weight (g)" : "Prey Weight (g, Optional)"}" aria-label="${ev === "weight" ? "Body Weight (g)" : "Prey Weight (g, Optional)"}">` : ""}${showQ ? `<select id="fq" aria-label="Shed"><option value="clean">Clean</option><option value="sections">In Sections</option><option value="retained">Retained</option></select>` : ""}</div>` : ""}
          ${extraForm}
          <input id="fnote" placeholder="Note${ev === "note" ? "" : " (Optional)"}" aria-label="Note">
          <input id="fdate" type="date" value="${todayStr()}" max="${todayStr()}" aria-label="Date">
          <button class="primary wide" id="logbtn" ${busy ? "disabled" : ""}>Log</button>`;
        modal = this._itemModalHtml({
          titleHtml: esc(a.name),
          subtitle: [a.species, a.morph, a.sex].filter(Boolean).join(" · "),
          alerts: a.alerts,
          quickHtml,
          statusHtml: status,
          blocksHtml,
          logFormHtml,
          recentHtml: this._logList(R_LOG, logs, [` · ${a.realName}`]) + this._rMore("recent", nRecent, a.logs.length),
          detailsTitle: "Details & Notes",
          detailsHtml: details,
          footerHtml: this._itemFooterHtml({ archived: a.archived, confirmKey: a.uid, extraHtml: `<button class="link" id="apbuy">🧾 Purchase</button><button class="link" id="apsale">💵 Sale</button>` }),
        });
      }
    }
    if (s.modal === "addanimal") modal = this._editAnimalHtml(null, fz);
    if (s.modal === "search") modal = this._searchHtml(this._model());
    if (s.modal === "supplies") modal = this._supHtml();
    if (s.modal === "export") modal = this._exportHtml();
    if (s.modal === "buy") modal = this._purchaseModalHtml(buyCfg);
    if (s.modal === "sale") modal = this._saleModalHtml(saleCfg);
    if (s.modal === "money") {
      modal = this._moneyModalHtml({
        logEid: R_LOG,
        entityLabel: "Animal",
        sales: spend.moneySales,
        spends: spend.moneySpends,
        extraKvs: costMo ? [["Food At The Current Rate", `≈${fmtMoney(costMo)}/month`]] : [],
        byHtml: (() => { const m = this._model(), per = this._moneyPerNow(); return this._byAnimalHtml(this._byAnimal(m.logs, m.fz, m.byId, m.freezer, m.spend.moneySales, m.spend.buys, per), m.spend.moneySales.some((e) => per.k === "all" || String(e.date).startsWith(per.a))); })(),
        byPeriod: true,
        unpriced: spend.moneyUnpriced,
        hasSource: true,
        richItems: true,
        settingsHtml: `<label class="yrpick">Money On The Main Page<select id="moneypref">${[["auto", "Auto (Big Once Something Is Sold)"], ["show", "Always Big"], ["small", "Always Small"]].map(([k, n]) => `<option value="${k}" ${k === this._moneyPref() ? "selected" : ""}>${n}</option>`).join("")}</select></label>`,
      });
    }

    const mPref = this._moneyPref(), yr0 = todayStr().slice(0, 4), lastYr = String(+yr0 - 1);
    const soldIn = (y) => spend.moneySales.some((e) => String(e.date).startsWith(y));
    const bigMoney = mPref === "show" || (mPref === "auto" && (soldIn(yr0) || (todayStr().slice(5, 7) === "01" && soldIn(lastYr))));
    const moneyTile = this._moneyTileHtml({
      slim: !bigMoney,
      sales: spend.moneySales,
      spends: spend.moneySpends,
      extraStatsHtml: `<div><span class="muted small">Food Rate</span> <span class="big">≈${fmtMoney(costMo)}/mo</span></div>`,
    });

    this.shadowRoot.innerHTML = `<style>${STYLE}${this.THEME || ""}${this._styleExtra()}</style><ha-card>
      ${this._headHtml({
        titleHtml: `🦎 ${esc(this._lbl("title", "Reptile Room"))}`,
        summary,
        subDef: "Everything feeds on Saturdays.",
        extraBtn: `<button class="primary alt" id="searchbtn" aria-label="Search">🔍</button><button class="primary alt" id="addanimal">${esc(this._lbl("addanimal", "➕ Animal"))}</button>`,
      })}
      ${offHtml}
      ${this._askHtml("Log Or Ask Anything…")}
      ${this._sections([
        ...(feedHtml ? [["feedlist", feedHtml]] : []),
        ...(this._careSectHtml(live, todayDue) ? [["care", this._careSectHtml(live, todayDue)]] : []),
        ["animals", live.length ? `<div class="grid">${tiles}</div>` : `<div class="muted" style="margin:8px 0 14px">${archived.length ? "No Active Animals" : "No Animals Yet"}. Tap ${esc(this._lbl("addanimal", "➕ Animal"))} to add one.</div>`],
        ["freezer", `${this._sect(this._lbl("freezer", "🧊 Freezer"), { major: true, sub: costMo ? `· Food ≈ $${costMo.toFixed(2)}/mo ($${(costMo * 12).toFixed(0)}/yr)` : "", right: `<span class="fzhb"><button class="primary alt small" id="supopen">📦 Supplies</button><button class="primary small" id="fzopen">🧊 Update</button></span>` })}${fz.length ? `<div class="fzgrid">${fzRows}</div>` : `<div class="muted" style="margin:8px 0 14px">${R_FZ_EMPTY}</div>`}`],
        ...(sups.length ? [["supplies", `${this._sect(this._lbl("supplies", "📦 Supplies"), { major: true })}${sups.filter((x) => x.isLow || x.expiring).map((x) => `<div class="kv"><span>${esc(x.name)}</span><span class="warnc">${x.isLow ? (x.out ? "Out" : x.counted ? `Low: ${fmtCount(x.qty)}${x.unit ? ` ${esc(x.unit)}` : ""}` : "Running Low") : ""}${x.isLow && x.expiring ? " · " : ""}${x.expiring ? `${x.expires < todayStr() ? "Expired" : "Expires"} ${esc(prettyIn(x.expires))}` : ""}</span></div>`).join("") || `<div class="muted small">${sups.length} Supplies, None Low</div>`}<button class="link" id="supopen2">📦 All Supplies ›</button>`]] : []),
        ["spending", moneyTile],
        ["archived", this._archivedHtml(archived.map((x) => ({ key: x.uid, name: x.name })))],
      ])}
      ${this._undoHtml()}
      <div class="footlinks"><button class="link" id="exportopen">⬇️ Export</button></div>
    </ha-card>${modal}`;
    this._restore(snap);
    this._edPut();
    this._phBind(); this._phFill(); this._phViewer();
    this._bind(a, buyCfg, saleCfg);
  }

  _editAnimalHtml(a) {
    const v = (k) => esc(a ? ((k === "name" ? a.realName : a[k]) ?? "") : "");
    // (older records, the card's first version and the HA chat can hold "Spring 2024" or a time: shown as typed, kept unless changed)
    const dBox = (k) => { const x = a ? a[k] : null; return x != null && x !== "" && !realDate(x) ? `<input id="ed_${k}" value="${v(k)}" placeholder="YYYY-MM-DD">` : `<input id="ed_${k}" type="date" max="${todayStr()}" value="${v(k)}">`; };
    const pp = a && Array.isArray(a.preyPct) ? a.preyPct : ["", ""];
    const fzOpts = `<option value="">None</option>` + this._items(R_FREEZER).map((f) => parse(f.description)).filter((f) => !f.unused || (a && a.freezerItem === f.id)).map((f) => `<option value="${esc(f.id)}" ${a && a.freezerItem === f.id ? "selected" : ""}>${esc(rTitleCase(f.name || f.id))}</option>`).join("")
      + (a && a.freezerItem && !this._items(R_FREEZER).some((f) => parse(f.description).id === a.freezerItem) ? `<option value="${esc(a.freezerItem)}" selected>${esc(a.freezerItem)} (Not In The Freezer List)</option>` : "");
    const t = (id, label, ph) => `<label>${label}<input id="ed_${id}" value="${v(id)}" placeholder="${esc(ph || "")}"></label>`;
    return `<div class="overlay" id="ov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${a ? `Edit ${esc(a.name)}` : "Add An Animal"}</div><button class="x" id="close" aria-label="Close">✕</button></div>
      ${t("name", "Name")}${t("species", "Species")}${this._sexBox(a)}
      ${t("prey", "Prey (What Fed Logs)")}
      <div class="row2"><label>Feeds Every (Days)<input id="ed_feedDays" inputmode="numeric" value="${v("feedDays")}" placeholder="7"></label>
        <label>Freezer Size<select id="ed_freezerItem">${fzOpts}</select></label></div>
      <div class="row2"><label>Prey Target Min %<input id="ed_pmin" inputmode="decimal" value="${esc(pp[0])}"></label><label>Max %<input id="ed_pmax" inputmode="decimal" value="${esc(pp[1])}"></label></div>
      ${t("tempDay", "Day Temps")}${t("tempNight", "Night Temps")}${t("humidity", "Humidity")}${t("enclosure", "Enclosure")}
      ${this._sect("Genetics & Value")}
      <div class="row2">${t("morph", "Morph")}${t("hets", "Hets")}</div>
      ${t("lineage", "Lineage")}
      <div class="row2">${t("source", "Breeder / Source")}<label>Acquired${dBox("acquired")}</label></div>
      <label>Paid ($)<input id="ed_price" inputmode="decimal" value="${v("price")}"></label>
      ${this._sect("Enclosure & Quarantine")}
      <div class="row2">${t("encType", "Enclosure Type")}${t("encSize", "Enclosure Size")}</div>
      <div class="row2"><label>Quarantine Since${dBox("qSince")}</label><label>Quarantine Days<input id="ed_qDays" inputmode="numeric" value="${v("qDays")}" placeholder="60"></label></div>
      ${this._sect("Care Schedules")}
      <div class="muted small">Every How Many Days (Blank = Not Tracked)</div>
      <div class="cgrid">${R_CARE.map(([k, name]) => `<label>${esc(name)}<input id="ed_care_${k}" inputmode="numeric" value="${esc(a && a.care && a.care[k] != null ? a.care[k] : "")}" placeholder="Off"></label>`).join("")}</div>
      ${this._sect("Enclosure Gear")}
      ${Array.from({ length: R_GEAR_MAX }, (_, i) => { const g0 = (a && Array.isArray(a.gear) ? a.gear : [])[i], g = rGearObj(g0) ? g0 : {}, sh = rGearShown(g0); return `<div class="grow2"><label>Name<input id="ed_gname_${i}" value="${esc(sh.name)}" placeholder="${i === 0 ? "UVB Bulb" : ""}"></label><label>Kind<select id="ed_gkind_${i}">${rGearKindOpts(g).map(([k, n]) => `<option value="${esc(k)}" ${k === sh.kind ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label><label>Every (Days)<input id="ed_gevery_${i}" inputmode="numeric" value="${esc(sh.every)}" placeholder="Off"></label><label>Last<input id="ed_glast_${i}" type="date" max="${todayStr()}" value="${esc(sh.last)}"></label></div>`; }).join("")}${rGearMore(a)}
      ${this._sect("Targets")}
      <div class="muted small">Warnings use these numbers. Day Temps, Night Temps and Humidity above are notes, shown as typed.</div>
      ${(() => { const T = (a && a.tgt) || {}, pair = (k) => (Array.isArray(T[k]) ? T[k] : ["", ""]); const two = (k, label, unit) => `<div class="row2"><label>${label} Min ${unit}<input id="ed_t_${k}_0" inputmode="decimal" value="${esc(pair(k)[0] ?? "")}"></label><label>Max ${unit}<input id="ed_t_${k}_1" inputmode="decimal" value="${esc(pair(k)[1] ?? "")}"></label></div>`;
        return `${two("tDay", "Day", "°F")}${two("tNight", "Night", "°F")}${two("rhDay", "Day RH", "%")}${two("rhNight", "Night RH", "%")}<div class="row2"><label>Lights On (Hour)<input id="ed_t_dayStart" inputmode="numeric" value="${esc(T.dayStart ?? "")}" placeholder="0–23"></label><label>Lights Off (Hour)<input id="ed_t_dayEnd" inputmode="numeric" value="${esc(T.dayEnd ?? "")}" placeholder="0–23"></label></div>`; })()}
      <label>Notes<textarea id="ed_notes" rows="6">${v("notes")}</textarea></label>
      <label class="chk"><input type="checkbox" id="ed_nofeed" ${a && a.noFeedTracking ? "checked" : ""}> No Feed Tracking</label>
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="edcancel">Cancel</button><button class="primary" id="edsave">${a ? "Save" : "Add Animal"}</button></div>
    </div></div>`;
  }
  // Sex (R6): the choices breeding reads (Male / Female / Unknown); an older value that isn't one of them ("0.1", "probably
  // female") is listed as saved, with what it reads as, and is kept unless another choice is picked
  _sexBox(a) {
    const cur = a ? rTxt(a.sex).trim() : "", opts = [["", "Not Set"], ["Male", "Male"], ["Female", "Female"], ["Unknown", "Unknown"]];
    if (cur && !opts.some((o) => o[0] === cur)) opts.push([cur, `${cur} (As Saved${RR.sexOf(cur) ? `: Reads As ${RR.sexOf(cur)}` : ""})`]);
    return `<label>Sex<select id="ed_sex">${opts.map(([v, n]) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
  }
  async _saveAnimal(a) {
    const r = this.shadowRoot, s = this._state;
    if (s.busy) return; // a second tap while the first save runs
    try { s.busy = "animal"; this._busyMark(); await this._saveAnimal0(a); } finally { s.busy = null; }
    this._render();
  }
  async _saveAnimal0(a) {
    const r = this.shadowRoot, s = this._state;
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const fields = { name: g("ed_name"), species: g("ed_species"), sex: g("ed_sex"), prey: g("ed_prey"), freezerItem: g("ed_freezerItem"), tempDay: g("ed_tempDay"), tempNight: g("ed_tempNight"), humidity: g("ed_humidity"), enclosure: g("ed_enclosure"), notes: g("ed_notes"),
      morph: g("ed_morph"), hets: g("ed_hets"), lineage: g("ed_lineage"), source: g("ed_source"), acquired: g("ed_acquired"), price: g("ed_price").replace("$", "") };
    // a typed (new or changed) name is saved capitalized; a name left as it was is kept exactly as saved
    if (!a || fields.name !== String(a.realName || "").trim()) fields.name = titleName(fields.name); else fields.name = a.realName;
    if (!fields.name) { this._refuse("Give It A Name"); return; }
    // (a typed Sex can only be one of the choices, or the older value it showed)
    if (fields.sex && !["Male", "Female", "Unknown"].includes(fields.sex) && !(a && fields.sex === rTxt(a.sex).trim())) { this._refuse("Sex: Pick Male, Female Or Unknown"); return; }
    const raw0 = a ? parse((this._items(R_ANIMALS).find((x) => x.uid === a.uid) || {}).description) || {} : {}, rawCare = raw0.care && typeof raw0.care === "object" ? raw0.care : {};
    if (!/[a-z0-9]/i.test(fields.name)) { this._refuse("The Name Needs At Least One Letter Or Number"); return; }
    const dup = this._items(R_ANIMALS).find((x) => x.summary.trim().toLowerCase() === fields.name.toLowerCase() && (!a || x.uid !== a.uid));
    if (dup) { this._refuse(`${dup.summary} Is Already In The Room${parse(dup.description).archived ? " (Archived)" : ""}`); return; }
    const asShown = (id, k) => a && a[k] != null && a[k] !== "" && g(id) === String(a[k]).trim();
    if (asShown("ed_feedDays", "feedDays")) fields.feedDays = a.feedDays;
    else { const fd = this._num(g("ed_feedDays"), "days1", "Feeds Every (Days)"); if (!fd) return; fields.feedDays = fd.v != null ? fd.v : ""; }
    // prey target: both boxes or neither (both empty clears it)
    const p1 = g("ed_pmin"), p2 = g("ed_pmax");
    if (p1 || p2) {
      if (!p1 || !p2) { this._refuse("Prey Target Needs Both Min And Max (Or Clear Both)"); return; }
      const x1 = this._num(p1, "value", "Prey Target Min"), x2 = x1 && this._num(p2, "value", "Prey Target Max"); if (!x1 || !x2) return;
      if (x1.v > 100 || x2.v > 100) { this._refuse("Prey Target Must Be 0 To 100%"); return; }
      if (x1.v > x2.v) { this._refuse("Prey Target Min Is More Than Max"); return; }
      fields.preyPct = [x1.v, x2.v];
    } else fields.preyPct = "";
    // Paid and Acquired follow the same rules as Purchase; a value left as it was shown is kept as saved
    const shownPrice = a ? String(a.price ?? "") : "";
    if (fields.price !== shownPrice.replace("$", "")) { const px = this._num(g("ed_price"), "money", "Paid"); if (!px) return; fields.price = px.v != null ? px.v : ""; }
    else if (a) fields.price = a.price ?? "";
    // a date left as it was shown is kept as saved; a changed one is read (12/20/2026 too) or refused, naming the box
    const dateIn = (k, label) => {
      const t = fields[k]; if (!t || (a && t === String(a[k] ?? "").trim())) { if (a && t) fields[k] = a[k]; return true; }
      const us = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/), iso = us ? `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}` : t;
      if (!realDate(iso)) { this._refuse(`${label} Must Be A Date Like ${todayStr()}`); return false; }
      const x = readDate(iso, { max: todayStr(), label: `${label} Date` }); if (x.err) { this._toast(x.err); return false; }
      fields[k] = iso; return true;
    };
    if (!dateIn("acquired", "Acquired")) return;
    fields.encType = g("ed_encType"); fields.encSize = g("ed_encSize"); fields.qSince = g("ed_qSince");
    if (!dateIn("qSince", "Quarantine Since")) return;
    if (asShown("ed_qDays", "qDays")) fields.qDays = a.qDays;
    else { const qd = this._num(g("ed_qDays"), "days1", "Quarantine Days"); if (!qd) return; fields.qDays = qd.v != null ? qd.v : ""; }
    if (fields.qDays !== "" && !fields.qSince) { this._refuse("Quarantine Days Need A Quarantine Since Date"); return; }
    // care schedules: blank = not tracked; a schedule set for the first time remembers the day (it is due `every` days later)
    const care = {}, careSet = { ...((a && a.careSet) || {}) };
    for (const [k, name] of R_CARE) { const x = this._num(g(`ed_care_${k}`), "days", name); if (!x) return; if (x.v != null) { care[k] = x.v; if (!(a && a.care && rNum(a.care[k]) > 0) && x.v > 0) careSet[k] = todayStr(); } }
    const oldCare = a && a.care && typeof a.care === "object" ? a.care : {};
    Object.entries(oldCare).forEach(([k, v]) => { if (!R_CARE.some((c) => c[0] === k)) care[k] = v; else if (k in care && String(v).trim() === String(care[k])) care[k] = v; });
    const careTxt = (o) => JSON.stringify(Object.keys(o).filter((k) => o[k] !== "" && o[k] != null).sort().map((k) => [k, String(o[k])]));
    // (compared as read; a box left as shown keeps the stored value, "every 3 days" too)
    if (careTxt(care) !== careTxt(oldCare)) { Object.keys(care).forEach((k) => { if (k in rawCare && care[k] === oldCare[k]) care[k] = rawCare[k]; }); fields.care = care; fields.careSet = careSet; }
    // gear (R9 blocker 1, matched as Corkbark's rapp.js matches): a row's name finds its stored row by name (rFold), else
    // the row saved in its place; a box left as shown keeps what that row stored, so a rename changes only the name (kind,
    // Every, Last, note, brand, id and anything else kept; no kind stays no kind; Every "2 weeks" or null stays); a row
    // renamed in place takes the newest ✓ logged under its old name as its Last; a name typed onto another row's name
    // brings that whole row (a swap swaps whole rows); two rows with one name are refused; Every blank or 0 is No Schedule;
    // a new piece with Last blank starts today, as in Corkbark (R9 #17); a row that isn't an object is kept as stored (#22)
    const rawGear = a && Array.isArray(a.gear) ? a.gear : [], gF = (x) => rFold(rTxt(x)).trim(), gear = [];
    // (the name each shown row ends up with; a stored row is brought by its name only when its own row moves too, onto a
    // stored name or blank, as in a swap; when its own row is renamed to a new name, each row keeps its own piece, R10 #4)
    const nameAt = (j) => {
      const r = rawGear[j], o = rGearObj(r) ? r : null, sh = rGearShown(r), nb = g(`ed_gname_${j}`);
      return nb === sh.name && o ? o.name : titleName(nb);
    };
    const movesOff = (j) => j >= R_GEAR_MAX || !rTxt(nameAt(j)).trim() || rawGear.some((x) => rGearObj(x) && gF(x.name) === gF(nameAt(j)));
    for (let i = 0; i < R_GEAR_MAX; i++) {
      const r0 = rawGear[i], o0 = rGearObj(r0) ? r0 : null, sh = rGearShown(r0);
      const box = { name: g(`ed_gname_${i}`), kind: g(`ed_gkind_${i}`), every: g(`ed_gevery_${i}`), last: g(`ed_glast_${i}`) };
      const as = (k) => box[k] === sh[k];
      if (as("name") && as("kind") && as("every") && as("last")) { if (r0 !== undefined) gear.push(r0); continue; }
      const name = as("name") && o0 ? o0.name : titleName(box.name);
      if (!rTxt(name).trim()) { if (r0 !== undefined && !o0 && as("name")) gear.push(r0); continue; }
      const old = (o0 && gF(o0.name) === gF(name) ? o0 : rawGear.find((x, j) => rGearObj(x) && gF(x.name) === gF(name) && movesOff(j))) || o0;
      const gr = { ...(old || {}), name };
      if (!as("kind")) { if (box.kind) gr.kind = box.kind; else delete gr.kind; }
      if (!as("every")) { const ev = this._num(box.every, "days", `${titleName(name)} Every`); if (!ev) return; gr.every = ev.v != null ? ev.v : 0; }
      else if (!old) gr.every = 0;
      if (!as("last")) {
        if (box.last) { const lx = readDate(box.last, { max: todayStr(), label: `${titleName(name)} Last Date` }); if (lx.err) { this._toast(lx.err); return; } gr.last = box.last; } else delete gr.last;
      } else if (!old) gr.last = todayStr();
      else if (old === o0 && gF(o0.name) !== gF(name)) {
        // (its ✓ entries were logged under the old name: the newest of those is kept as its Last, as Corkbark keeps it)
        const was = (a.gearList || []).find((x) => gF(x.name) === gF(o0.name));
        if (was && was.last && was.last !== RR.readDate(o0.last)) gr.last = was.last;
      }
      gear.push(gr);
    }
    // rows past the three shown (the script copy, a restore or a hand edit) are kept as stored, as Corkbark keeps them (R8 #4)
    gear.push(...rawGear.slice(R_GEAR_MAX));
    // (two pieces with one name share one set of ✓ entries: a new or changed row can't take a name already in the list)
    for (let i = 0; i < Math.min(gear.length, R_GEAR_MAX); i++) {
      const x = gear[i]; if (!rGearObj(x) || JSON.stringify(x) === JSON.stringify(rawGear[i])) continue;
      if (gear.filter((y) => rGearObj(y) && gF(y.name) === gF(x.name)).length > 1) { this._refuse(`${titleName(x.name)} Is Already In The Gear List`); return; }
    }
    if (JSON.stringify(gear) !== JSON.stringify((a && Array.isArray(a.gear) ? a.gear : []))) fields.gear = gear;
    // targets: each pair both or neither (saved into tgt, which Home Assistant's habitat sensor reads); only changed ones
    const T0 = (a && a.tgt) || {}, tch = {};
    for (const [k, label, max] of [["tDay", "Day Temp", 130], ["tNight", "Night Temp", 130], ["rhDay", "Day RH", 100], ["rhNight", "Night RH", 100]]) {
      const lo = g(`ed_t_${k}_0`), hi = g(`ed_t_${k}_1`), was = Array.isArray(T0[k]) ? T0[k] : null;
      if (was && lo === String(was[0] ?? "").trim() && hi === String(was[1] ?? "").trim()) continue; // (as shown: kept as stored)
      if (!lo && !hi) { if (was) tch[k] = null; continue; }
      if (!lo || !hi) { this._refuse(`${label} Needs Both Min And Max (Or Clear Both)`); return; }
      const x1 = this._num(lo, "value", `${label} Min`), x2 = x1 && this._num(hi, "value", `${label} Max`); if (!x1 || !x2) return;
      if (x1.v > x2.v || x2.v > max) { this._refuse(x1.v > x2.v ? `${label} Min Is More Than Max` : `${label} Must Be Up To ${max}`); return; }
      if (!was || +was[0] !== x1.v || +was[1] !== x2.v) tch[k] = [x1.v, x2.v];
    }
    for (const [k, label] of [["dayStart", "Lights On"], ["dayEnd", "Lights Off"]]) {
      const v = g(`ed_t_${k}`); if (v === "" && T0[k] == null) continue;
      if (v === "") { tch[k] = null; continue; }
      const x = this._num(v, "count", label); if (!x) return;
      if (x.v > 23) { this._refuse(`${label} Must Be An Hour From 0 To 23`); return; }
      if (+T0[k] !== x.v) tch[k] = x.v;
    }
    const lOn = g("ed_t_dayStart"), lOff = g("ed_t_dayEnd");
    if (!!lOn !== !!lOff) { this._refuse("Lights On And Lights Off Go Together (Or Clear Both)"); return; }
    if (Object.keys(tch).length) fields.tgt = tch;
    const nofeed = !!r.getElementById("ed_nofeed")?.checked;
    if (a) {
      // only what was changed in the form, against the record as it was when the form opened; a field someone else changed
      // meanwhile (another phone, voice) is never written back with the old value
      const b = this._edBase && String(this._edKey || "") === `ed:${a.uid}` ? this._edBase : null;
      const was = b ? cleanAnimal(parse(b.description)) : a, wasName = b ? b.summary : a.realName;
      const ch = this._diff({ ...was, name: wasName }, fields);
      // (_diff compares objects as text: care, careSet and tgt are only in fields when they changed)
      ["care", "careSet", "tgt"].forEach((k) => { if (k in fields) ch[k] = fields[k]; else delete ch[k]; });
      // (Corkbark reads Feeding Mode first: No Feed Tracking writes "none", and turned off a "none" is back on a schedule; E17 #1)
      if (nofeed !== !!was.noFeedTracking) { ch.noFeedTracking = nofeed; if (nofeed && was.feedMode != null && was.feedMode !== "none") ch.feedMode = "none"; if (!nofeed && was.feedMode === "none") ch.feedMode = "schedule"; }
      if (!Object.keys(ch).length) { this._toast("No Changes"); s.editing = null; this._render(); return; }
      const nowRec = { ...a, name: a.realName };
      const clash = b && Object.keys(ch).filter((k) => JSON.stringify(k === "name" ? wasName : was[k] ?? "") !== JSON.stringify(nowRec[k] ?? "") && JSON.stringify(nowRec[k] ?? "") !== JSON.stringify(ch[k] ?? ""));
      if (clash && clash.length) { this._toast(`⚠️ Not Saved: ${a.name} Was Changed Elsewhere While This Was Open (${clash.join(", ")}). Close And Open It Again.`); return; }
      const res = await this._script("reptile_update", { animal: a.realName, changes: ch });
      if (res.ok) { this._toast(`✅ Saved ${ch.name || a.name}`); s.editing = null; } else this._toast(`⚠️ Not Saved: ${res.error}`);
    } else {
      const ch = {}; Object.entries(fields).forEach(([k, v]) => { if (k !== "name" && v !== "" && v != null) ch[k] = v; });
      if (nofeed) ch.noFeedTracking = true;
      const res = await this._script("reptile_update", { animal: fields.name, changes: ch, add: true });
      if (res.ok) { this._toastUndoAnimal(`✅ Added ${fields.name}`, fields.name, null); s.modal = null; } else this._toast(`⚠️ Not Saved: ${res.error}`);
    }
    this._render();
  }

  _bind(a, buyCfg, saleCfg) {
    const r = this.shadowRoot, s = this._state;
    this._bindCommon("reptile_assistant");
    this._bindPurchase(buyCfg);
    this._bindSale(saleCfg);
    r.querySelectorAll("[data-open]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { more: {}, wRange: s.wRange, open: el.dataset.open, modal: null, ev: "note", fpick: null, shedPick: null, confirmDel: null, editing: null, confirmArch: null, editLog: null }); this._render(); }));
    r.getElementById("fzopen")?.addEventListener("click", () => { s.modal = "freezer"; s.more = {}; this._render(); });
    r.querySelectorAll("[data-rmore]").forEach((el) => el.addEventListener("click", () => { const k = el.dataset.rmore; s.more = { ...(s.more || {}), [k]: ((s.more || {})[k] || (k === "recent" || k === "fz" ? 12 : 6)) + (k === "recent" || k === "fz" ? 12 : 6) }; this._render(); }));
    r.querySelectorAll("[data-wr]").forEach((el) => el.addEventListener("click", () => { s.wRange = el.dataset.wr; this._render(); }));
    r.getElementById("searchbtn")?.addEventListener("click", () => { Object.assign(s, { modal: "search", open: null, editing: null, editLog: null, confirmDel: null, fromSearch: false }); this._wantFocus = { sel: "#sq", at: Date.now() }; this._render(); });
    const sq = r.getElementById("sq");
    if (sq) sq.addEventListener("input", () => { s.sq = sq.value; clearTimeout(this._sqT); this._sqT = setTimeout(() => { this._wantFocus = { sel: "#sq", at: Date.now() }; this._render(); }, 120); });
    r.querySelectorAll("[data-sopen]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { open: el.dataset.sopen, modal: null, fromSearch: true, more: {}, ev: "note", fpick: null, shedPick: null, confirmDel: null, editing: null, editLog: null }); this._render(); }));
    r.querySelectorAll("[data-sfz]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { modal: "freezer", fzItem: el.dataset.sfz, fromSearch: true, more: {}, editLog: null, confirmDel: null }); this._render(); }));
    r.getElementById("exportopen")?.addEventListener("click", () => { Object.assign(s, { modal: "export", open: null, editing: null, editLog: null }); this._render(); });
    r.querySelectorAll("[data-xdl]").forEach((el) => el.addEventListener("click", () => this._download(this._exportData(el.dataset.xdl))));
    r.querySelectorAll("[data-xcp]").forEach((el) => el.addEventListener("click", () => this._copy(this._exportData(el.dataset.xcp))));
    const openSup = () => { Object.assign(s, { modal: "supplies", supEdit: null, supDel: null, open: null, editing: null, editLog: null }); this._render(); };
    r.getElementById("supopen")?.addEventListener("click", openSup); r.getElementById("supopen2")?.addEventListener("click", openSup);
    r.getElementById("supadd")?.addEventListener("click", () => { s.supEdit = "new"; this._skipIds = /^sup_/; this._render(); });
    r.querySelectorAll("[data-supedit]").forEach((el) => el.addEventListener("click", () => { s.supEdit = el.dataset.supedit; s.supDel = null; this._skipIds = /^sup_/; this._supBase = this._supplies().find((x) => x.uid === el.dataset.supedit) || null; this._render(); }));
    r.getElementById("supcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; s.supEdit = null; this._render(); });
    r.getElementById("supsave")?.addEventListener("click", this._once("supsave", async () => { await this._supSave(); return !s.supEdit; }));
    r.getElementById("supdel")?.addEventListener("click", async () => {
      const e = this._supplies().find((x) => x.uid === s.supEdit); if (!e) return;
      if (s.supDel !== e.uid) { s.supDel = e.uid; this._render(); this._armFor("supdel", () => s.supDel === e.uid, () => { s.supDel = null; this._render(); }); return; }
      if (this._armFresh("supdel")) return;
      try { await this._hass.callService("todo", "remove_item", { entity_id: R_SUP, item: e.uid }); } catch (err) { this._toast(`⚠️ Couldn't Delete: ${err.message || err}`); return; }
      await this._tombstone(R_SUP, { summary: e.name, description: JSON.stringify(e.d) });
      s.supEdit = null; s.supDel = null;
      this._toastAct(`🗑️ Deleted: ${e.name}`, async () => { try { await this._hass.callService("todo", "add_item", { entity_id: R_SUP, item: e.name, description: JSON.stringify({ ...e.d, updated: Date.now(), v: 1 }) }); this._toast(`↩️ Undone: ${e.name} Back`); } catch (err) { this._toast(`⚠️ Couldn't Undo: ${err.message || err}`); } });
      this._render();
    });
    r.querySelectorAll("[data-supuse]").forEach((el) => el.addEventListener("click", this._once(`supuse:${el.dataset.supuse}`, () => {
      const x = this._supplies().find((y) => y.uid === el.dataset.supuse); if (!x) return false;
      if (!x.counted) { this._refuse(`${x.name} Has No Count: Tap ✏️ And Enter How Many`); return false; }
      const n = Math.max(0, Math.round((x.qty - 1) * 1000) / 1000);
      return this._supWrite(x, { ...x.d, qty: n, level: this._supLevel(n, x.lowAt) }, `✅ Used 1 ${x.name} · ${fmtCount(n)} Left${x.lowAt != null && n <= x.lowAt || n === 0 ? " · Low" : ""}`, { d: x.d });
    })));
    r.querySelectorAll("[data-supbuy]").forEach((el) => el.addEventListener("click", this._once(`supbuy:${el.dataset.supbuy}`, () => {
      const x = this._supplies().find((y) => y.uid === el.dataset.supbuy); if (!x) return false;
      const q = this._num(r.getElementById(`supn_${x.uid}`)?.value || "", "amount", "How Many", { need: "Enter How Many You Bought", pos: true }); if (!q) return false;
      const n = Math.round(((x.counted ? x.qty : 0) + q.v) * 1000) / 1000;
      const box = r.getElementById(`supn_${x.uid}`); if (box) box.value = "";
      return this._supWrite(x, { ...x.d, qty: n, level: this._supLevel(n, x.lowAt) }, `✅ Bought ${fmtCount(q.v)} ${x.name} · ${fmtCount(n)} On Hand`, { d: x.d });
    })));
    r.querySelectorAll("[data-arrived]").forEach((el) => el.addEventListener("click", this._once(`arr:${el.dataset.arrived}`, () => this._orderSet(el.dataset.arrived, "arrived"))));
    r.querySelectorAll("[data-ocancel]").forEach((el) => el.addEventListener("click", () => {
      const uid = el.dataset.ocancel;
      if (s.confirmCancel !== uid) { s.confirmCancel = uid; this._render(); this._armFor("ocancel", () => s.confirmCancel === uid, () => { s.confirmCancel = null; this._render(); }); return; }
      if (this._armFresh("ocancel")) return;
      s.confirmCancel = null; this._orderSet(uid, "cancelled");
    }));
    r.querySelectorAll("[data-tend]").forEach((el) => el.addEventListener("click", this._once(`tend:${el.dataset.tend}`, () => this._tendAll(el.dataset.tend))));
    r.getElementById("moneypref")?.addEventListener("change", (e) => this._setMoneyPref(e.target.value));
    r.getElementById("fzitem")?.addEventListener("change", (e) => { s.fzItem = e.target.value; });
    const fzSig = () => ["fzitem", "fzqty", "fzprice", "fznote", "fzdate", "fzorder"].map((id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "")).join("|");
    const fz = async (kind) => {
      const item = r.getElementById("fzitem").value, note = r.getElementById("fznote").value.trim();
      const q = this._num(r.getElementById("fzqty").value, "count", "How Many", { need: "Enter How Many" }); if (!q) return false;
      if (kind === "buy" && !(q.v > 0)) { this._refuse("How Many Must Be More Than 0"); return false; }
      const p = this._num(r.getElementById("fzprice").value, "money", "Total Paid"); if (!p) return false;
      const day = this._day(r.getElementById("fzdate") ? r.getElementById("fzdate").value : todayStr()); if (day === undefined) return false;
      const order = kind === "buy" && !!r.getElementById("fzorder")?.checked;
      const ok = await this._logVia("reptile_log", { type: "freezer", item, kind, qty: q.v, ...(note ? { note } : {}), ...(p.v != null && kind === "buy" ? { price: p.v } : {}), ...(day !== todayStr() ? { date: day } : {}), ...(order ? { extra: { order: "open" } } : {}) }, "freezer", R_LOG, order ? " · 📦 On Order: The Count Goes Up When It Arrives" : "");
      if (ok) { s.modal = null; this._render(); }
      return ok;
    };
    r.getElementById("fzbuy")?.addEventListener("click", this._once("fz:buy", () => fz("buy"), fzSig));
    r.getElementById("fzcount")?.addEventListener("click", this._once("fz:count", () => fz("count"), fzSig));
    r.getElementById("addanimal")?.addEventListener("click", () => { s.modal = "addanimal"; s.open = null; this._render(); });
    r.getElementById("edcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; s.editing = null; if (s.modal === "addanimal") s.modal = null; this._render(); });
    r.getElementById("edsave")?.addEventListener("click", () => this._saveAnimal(a));
    const flLog = (uid, type) => {
      const fa = this._model().animals.find((x) => x.uid === uid); if (!fa) return;
      const d = { animal: fa.realName, type };
      if (fa.prey) d.prey = fa.prey.replace(/,?\s*F\/T.*$/i, "");
      return this._logVia("reptile_log", d, fa.uid, R_LOG);
    };
    r.querySelectorAll("[data-flpull]").forEach((el) => el.addEventListener("click", this._once(`pull:${el.dataset.flpull}`, () => {
      const fa = this._model().animals.find((x) => x.uid === el.dataset.flpull); if (!fa || !fa.freezerItem) return false;
      return this._logVia("reptile_log", { type: "freezer", item: fa.freezerItem, kind: "pull", qty: 1, animal: fa.realName }, fa.uid, R_LOG);
    })));
    r.querySelectorAll("[data-flfed]").forEach((el) => el.addEventListener("click", this._once(`q:${el.dataset.flfed}:feed`, () => flLog(el.dataset.flfed, "feed"))));
    r.querySelectorAll("[data-flref]").forEach((el) => el.addEventListener("click", this._once(`q:${el.dataset.flref}:refuse`, () => flLog(el.dataset.flref, "refuse"))));
    if (!a) return;
    r.getElementById("editbtn")?.addEventListener("click", () => { s.editing = a.uid; this._render(); });
    // Purchase / Sale from the animal popup: For is that animal
    r.getElementById("apbuy")?.addEventListener("click", () => { Object.assign(s, { modal: "buy", bcat: null, bfor: a.realName, bwhatSel: null, bsup: false, bsupName: "", bsupTouched: false, open: null, editing: null, editLog: null, confirmDel: null }); this._render(); });
    r.getElementById("apsale")?.addEventListener("click", () => { Object.assign(s, { modal: "sale", saleType: "Sold", saleFor: a.realName, saleCat: null, saleWhat: null, open: null, editing: null, editLog: null, confirmDel: null }); this._render(); });
    r.getElementById("archbtn")?.addEventListener("click", async () => {
      if (!a.archived && s.confirmArch !== a.uid) {
        s.confirmArch = a.uid; this._render();
        this._armFor("arch", () => s.confirmArch === a.uid, () => { s.confirmArch = null; const b = this.shadowRoot.getElementById("archbtn"); if (b) b.textContent = "🗄️ Archive"; });
        return;
      }
      if (!a.archived && this._armFresh("arch")) return; // the second half of a double tap is not the confirm
      s.confirmArch = null;
      if (s.busy) return;
      s.busy = a.uid; this._busyMark();
      const to = !a.archived, res = await this._script("reptile_update", { animal: a.realName, changes: { archived: to } });
      s.busy = null;
      if (res.ok) { this._toastUndoArchive(`✅ ${to ? "Archived" : "Unarchived"} ${a.name}`, a.realName, a.name, to); s.open = null; } else this._toast(`⚠️ Not Saved: ${res.error}`);
      this._render();
    });
    const base = { animal: a.realName };
    r.querySelectorAll("[data-q]").forEach((el) => el.addEventListener("click", this._once(`q:${a.uid}:${el.dataset.q}`, () => {
      const t = el.dataset.q; const d = { ...base, type: t };
      if (["feed", "refuse"].includes(t) && a.prey) d.prey = a.prey.replace(/,?\s*F\/T.*$/i, "");
      return this._logVia("reptile_log", d, a.uid, R_LOG);
    })));
    r.querySelectorAll("[data-dose]").forEach((el) => el.addEventListener("click", this._once(`dose:${el.dataset.dose}`, () => { const c = this._courses(a).find((x) => x.uid === el.dataset.dose); return c ? this._logVia("reptile_log", { animal: a.realName, type: "dose", what: c.what }, a.uid, R_LOG, ` · Day ${c.day} Of ${c.days}`) : false; })));
    r.querySelectorAll("[data-care]").forEach((el) => el.addEventListener("click", this._once(`care:${a.uid}:${el.dataset.care}`, () => { const c = (a.careDue || []).find((x) => x.k === el.dataset.care); return c ? this._careLog(a, "care", c) : false; })));
    this._jobBind(a);
    r.querySelectorAll("[data-gear]").forEach((el) => el.addEventListener("click", this._once(`gear:${a.uid}:${el.dataset.gear}`, () => { const g = (a.gearList || [])[+el.dataset.gear]; return g ? this._careLog(a, "gear", g) : false; })));
    r.querySelector("[data-shed]")?.addEventListener("click", () => { s.shedPick = s.shedPick === a.uid ? null : a.uid; this._render(); });
    r.querySelectorAll("[data-sq]").forEach((el) => el.addEventListener("click", this._once(`shed:${a.uid}`, async () => { s.shedPick = null; return this._logVia("reptile_log", { ...base, type: "shed", quality: el.dataset.sq }, a.uid, R_LOG); })));
    const wSig = () => (r.getElementById("wq") ? r.getElementById("wq").value.trim() : "");
    r.getElementById("wbtn")?.addEventListener("click", this._once(`w:${a.uid}`, async () => {
      const x = this._num(r.getElementById("wq").value, "value", "Weight", { need: "Enter The Weight In Grams", pos: true }); if (!x) return false;
      const v = x.v;
      if (!this._weightOk(a, v)) return false;
      // the prey % goes in the same toast, so its Undo stays
      const pc = a.preyChk, pct = pc ? (pc.preyG / +v) * 100 : null;
      const suffix = pc ? ` · Prey ${+pc.preyG.toFixed(1)} g Is Now ${pct.toFixed(1)}% (Target ${pc.lo}–${pc.hi}%)${pct < pc.lo ? ": Time To Step Up" : pct > pc.hi ? ": Above Target" : ""}` : "";
      const ok = await this._logVia("reptile_log", { ...base, type: "weight", grams: +v }, a.uid, R_LOG, suffix);
      if (ok) { const el = r.getElementById("wq"); if (el) el.value = ""; }
      return ok;
    }, wSig));
    // a new kind of entry starts clean (only the date is kept)
    r.getElementById("ev")?.addEventListener("change", (e) => { s.ev = e.target.value; s.fpick = null; this._skipIds = /^(fg|fprey|fpick|fq|fnote|fwhat|fdays|fcount|fdosed)$/; this._render(); });
    r.getElementById("fpick")?.addEventListener("change", (e) => { s.fpick = e.target.value; });
    r.querySelectorAll("[data-hrs]").forEach((el) => el.addEventListener("click", () => { s.histHrs = +el.dataset.hrs; this._render(); }));
    const logSig = () => [s.ev || "note", ...["fpick", "fprey", "fg", "fq", "fnote", "fdate", "fwhat", "fdays", "fcount"].map((id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : ""))].join("|");
    r.getElementById("logbtn")?.addEventListener("click", this._once(`log:${a.uid}`, async () => {
      const v = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
      const t = s.ev || "note"; const d = { ...base, type: t };
      const note = v("fnote"); if (note) d.note = note;
      if (t === "note" && !note) { this._refuse("Type The Note First"); return false; }
      if (["feed", "refuse"].includes(t)) {
        const pick = v("fpick") || (a.freezerItem ? `fz:${a.freezerItem}` : "live");
        const fzi = pick.startsWith("fz:") ? this._items(R_FREEZER).map((f) => parse(f.description)).find((f) => f.id === pick.slice(3)) : null;
        if (fzi) d.freezer_item = fzi.id; else if (pick === "live") d.live = true; else if (pick === "shop") d.from_shop = true;
        d.prey = v("fprey") || (fzi && fzi.id !== a.freezerItem ? fzi.name : (a.prey || "").replace(/,?\s*F\/T.*$/i, "")) || (pick === "live" ? "Live" : "");
        if (!d.prey) delete d.prey;
      }
      const gx = this._num(v("fg"), "value", t === "weight" ? "Body Weight" : "Prey Weight", { need: t === "weight" ? "Enter The Weight In Grams" : "", pos: true }); if (!gx) return false;
      const g = gx.v; if (g != null) d.grams = g;
      if (t === "weight" && !this._weightOk(a, g, "Log")) return false;
      if (t === "shed") d.quality = v("fq");
      // medication, dose, move, pairing, clutch
      if (["med", "dose", "move", "pair"].includes(t)) { const w = titleName(v("fwhat")); if (!w) { this._refuse(`Enter ${{ med: "The Medicine", dose: "The Medicine", move: "The New Enclosure", pair: "Who It Was Paired With" }[t]}`); return false; } d.what = w; }
      if (t === "clutch" && v("fwhat")) d.what = v("fwhat");
      if (t === "move") d.extra = { from: a.enclosure || "" };
      if (t === "med") {
        const x = this._num(v("fdays"), "days1", "Course Length", { need: "Enter The Course Length In Days" }); if (!x) return false;
        if (this._courses(a).some((c) => c.running && rFold(c.what).trim() === rFold(d.what).trim())) { this._refuse(`${d.what} Course Already Running`); return false; }
        d.extra = { days: x.v, dosed: !!r.getElementById("fdosed")?.checked };
      }
      if (t === "clutch") { const x = this._num(v("fcount"), "count", "How Many Eggs"); if (!x) return false; if (x.v != null) d.count = x.v; }
      const dt = this._day(v("fdate")); if (dt === undefined) return false;
      if (dt !== todayStr()) d.date = dt;
      const ok = await this._logVia("reptile_log", d, a.uid, R_LOG);
      // a move also changes the animal's enclosure (said in a second toast only when it fails)
      if (ok && t === "move") {
        const newer = a.logs.some((l) => l._d.type === "move" && l._d.date > (d.date || todayStr()));
        if (!newer) { const res = await this._script("reptile_update", { animal: a.realName, changes: { enclosure: d.what } }); if (!res.ok) this._toast(`⚠️ Moved Logged, But The Enclosure Wasn't Changed: ${res.error}`); }
      }
      if (ok) ["fnote", "fprey", "fg", "fwhat", "fdays", "fcount"].forEach((id) => { const el = r.getElementById(id); if (el) el.value = ""; });
      return ok;
    }, logSig));
  }
}


const R_THEME = `
:host { --t-ink: #efe6d6; --t-soft: #a9997f; --t-line: #3b3228; --t-accent: #e39b3f; --t-sand: #dcbc82; --t-ok: #93b46c; --t-warn: #e8a640; --t-late: #dc664d; }
.offt { display: flex; flex-direction: column; gap: 6px; margin: 10px 0 4px; }
.offt .offrow { margin-bottom: 0; }
.offslight { margin: 2px 2px 10px; }
.offslight .offname { cursor: pointer; text-decoration: underline dotted; }
.offrow { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; text-align: left; width: 100%; box-sizing: border-box; margin-bottom: 8px; padding: 9px 12px; border-radius: 12px; border: 1px solid var(--t-late); background: rgba(220,102,77,.12); color: var(--t-ink); font: inherit; cursor: pointer; }
.offrow b { color: var(--t-late); }
.offrow span { color: var(--t-ink); }
ha-card { background: radial-gradient(120% 70% at 0% 0%, #33281c 0%, #1c1814 55%, #161310 100%); color: var(--t-ink); border: 1px solid var(--t-line); border-radius: 18px; padding: 20px; box-shadow: inset 0 1px 0 rgba(255,220,160,.06); }
.title { font-family: Georgia, "Iowan Old Style", "Palatino Linotype", serif; font-weight: 600; color: var(--t-sand); letter-spacing: .01em; }
.big { color: var(--t-ink); }
.muted, .tsub, .kv span:first-child { color: var(--t-soft); }
/* Due first (AGENTS.md rule 10): the due line is the bigger, bold line; .kv span:first-child (0,2,1) would mute it, so these come after it and outweigh it */
.kv span.duebig { color: inherit; font-size: 1.1em; font-weight: 700; } .kv.care span.duebig { display: block; } /* (the small line sits under it, R9 #22) */ .kv span.duebig.warnc { color: var(--t-warn); } .kv span.duebig.late, .kv span.duebig.neg { color: var(--t-late); }
.sect { color: var(--t-accent); letter-spacing: .12em; }
.sect2 { color: var(--t-sand); font-family: Georgia, serif; font-weight: 600; border-bottom: 1px solid var(--t-line); padding-bottom: 6px; }
.tile { background: linear-gradient(165deg, #2b241c 0%, #201b16 100%); border: 1px solid var(--t-line); border-left: 4px solid var(--t-line); border-radius: 14px; color: var(--t-ink); box-shadow: 0 3px 12px rgba(0,0,0,.35); }
.tname { font-family: Georgia, serif; color: #f6ecdb; }
.st-ok { border-left-color: var(--t-ok); } .st-due { border-left-color: var(--t-warn); } .st-late { border-left-color: var(--t-late); } .st-blue { border-left-color: #6f9bd1; }
.in { color: var(--t-ok); } .out { color: var(--t-warn); }
.badge { background: #352c22; color: var(--t-sand); }
.badge.warn { background: rgba(232,166,64,.16); color: var(--t-warn); }
.banner { background: rgba(232,166,64,.14); color: var(--t-warn); }
button.primary { background: var(--t-accent); color: #1d1308; box-shadow: 0 2px 8px rgba(0,0,0,.3); }
button.primary.alt { background: rgba(220,188,130,.06); color: var(--t-sand); border: 1px solid #5a4934; box-shadow: none; }
.qb { background: #2a231c; color: var(--t-ink); border: 1px solid var(--t-line); }
.qb:active, .segb.on { background: var(--t-accent); color: #1d1308; border-color: var(--t-accent); }
.segb { background: #221d18; color: var(--t-ink); border-color: var(--t-line); }
.overlay { background: rgba(12,9,6,.65); backdrop-filter: blur(2px); }
.modal { background: linear-gradient(175deg, #2a2219 0%, #1b1713 100%); color: var(--t-ink); border: 1px solid #4a3c2b; border-radius: 18px; }
.mtitle { font-family: Georgia, serif; color: var(--t-sand); font-weight: 600; }
.msub { color: var(--t-soft); font-style: italic; margin-top: -2px; }
.x { color: var(--t-soft); }
select, input, textarea, .ask textarea { color-scheme: dark; background: #1a1612; color: var(--t-ink); border: 1px solid var(--t-line); }
select:focus, input:focus, textarea:focus { outline: none; border-color: var(--t-accent); }
.kv, .logline { border-bottom-color: #2e271f; }
.kv.muted, .kv.muted span { color: var(--t-soft); opacity: .75; }
.fz { background: linear-gradient(165deg, #251f19, #1d1915); border-color: var(--t-line); }
.fz.low { border-color: var(--t-warn); }
.fzn { color: var(--t-sand); }
.fzn .small { font-size: .5em; font-weight: 500; margin-top: 0; }
/* phones and large text (Phase R4): nothing sideways, nothing clipped, 44px tap targets */
.fzgrid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); }
.fz > div:first-child { min-width: 0; overflow-wrap: anywhere; }
.quick, .quick.two { grid-template-columns: repeat(auto-fit, minmax(min(100%, 7.5em), 1fr)); }
.qb { white-space: normal; }
button { min-height: 44px !important; }
.del, .mhead .x { min-width: 44px; min-height: 44px; }
input:not([type=checkbox]):not([type=radio]), select { min-height: 40px; box-sizing: border-box; }
.tname, .tsub, .tstat, .flinfo, .kv > span { overflow-wrap: break-word; word-break: normal; }
.flbtns { flex-wrap: wrap; }
/* photos */
.phrow { display: flex; align-items: center; gap: 8px; margin: 6px 0; flex-wrap: wrap; }
.phbanner { flex: 1 1 100%; max-height: 180px; overflow: hidden; border-radius: 12px; cursor: pointer; }
.phbanner[hidden] { display: none; }
.phbanner img { width: 100%; max-height: 180px; object-fit: cover; display: block; }
.phbtn { min-width: 36px; min-height: 36px; border: 1px solid var(--divider-color); border-radius: 18px; background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; cursor: pointer; padding: 0 10px; }
.phthumb:empty { display: none; }
.phthumb:not(.phbanner) { display: inline-block; width: 28px; height: 28px; border-radius: 50%; overflow: hidden; vertical-align: middle; margin-right: 6px; cursor: pointer; }
.phthumb:not(.phbanner) img { width: 100%; height: 100%; object-fit: cover; display: block; }
.phv { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 99999; background: rgba(0,0,0,.92); color: #fff; display: flex; flex-direction: column; outline: none; box-sizing: border-box; padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px); }
.phv .pvbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 14px; }
.phv .pvbar button { min-width: 44px; min-height: 44px; border: 1px solid rgba(255,255,255,.4); border-radius: 22px; background: transparent; color: #fff; font: inherit; font-size: 1.1em; cursor: pointer; padding: 0 14px; }
.phv .pvbar button.danger { background: #b3261e; border-color: #b3261e; }
.phv .pvbar button:disabled { opacity: .3; }
.phv .pvimg { flex: 1 1 auto; min-height: 0; display: flex; align-items: center; justify-content: center; }
.phv .pvimg img { max-width: 100%; max-height: 100%; object-fit: contain; }

.tthumb { pointer-events: none; }
.cgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9em), 1fr)); gap: 0 10px; }
.grow2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8em), 1fr)); gap: 0 8px; padding: 6px 0; border-bottom: 1px solid var(--t-line); }
.kv.care.due > span:first-child { color: var(--t-warn); }
.late { color: var(--t-late); }
.tend { margin-top: 6px; }
.supbtns { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; align-items: center; }
.supbtns input { width: 6em; }
.fzhb { display: inline-flex; gap: 6px; flex-wrap: wrap; }
.warnc { color: var(--t-warn); }
.footlinks { margin-top: 10px; text-align: right; }
/* rows: the label wraps instead of running under its value (shared.js keeps it on one line) */
.kv { flex-wrap: wrap; }
.kv > span:first-child { white-space: normal; flex: 1 1 40%; min-width: 0; overflow-wrap: anywhere; }
.kv > span:last-child { min-width: 0; max-width: 100%; overflow-wrap: anywhere; text-align: right; margin-left: auto; }
.kv.sup > span, .kv.order > span, .kv.care > span { flex: 1 1 100%; text-align: left; }
.kv.sup > span:last-child, .kv.order > span:last-child, .kv.care > span:last-child { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; align-items: center; }
button.small:not(.primary):not(.qb):not(.segb) { background: #2a231c; color: var(--t-ink); border: 1px solid var(--t-line); border-radius: 10px; padding: 6px 12px; font: inherit; cursor: pointer; overflow-wrap: break-word; }
button.small:not(.primary):disabled { opacity: .5; }
.srow { overflow-wrap: anywhere; }
.srow { display: block; width: 100%; text-align: left; margin: 0 0 6px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--t-line); background: #221c16; color: var(--t-ink); font: inherit; cursor: pointer; }
#sq { width: 100%; margin-bottom: 8px; }
.wrange { margin: 4px 0 6px; }
.answer, .notes { background: #231d17; border: 1px solid var(--t-line); }
.hist { background: #1a1612; }
.link { color: var(--t-sand); }
.logedit { border-color: var(--t-accent); }
button.money, .money { background: linear-gradient(165deg, #2a231c, #1f1a15); border: 1px solid var(--t-line); color: var(--t-ink); margin-top: 10px; }
.money .big { color: var(--t-sand); }
.pos { color: var(--t-ok); } .neg { color: var(--t-late); } .warnc { color: var(--t-warn); }
`;

if (!customElements.get("reptile-room-card")) customElements.define("reptile-room-card", ReptileRoomCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "reptile-room-card", name: "Reptile Room", description: "Animals, feeding, freezer" });
})();
