// Isopod rules, one copy for the dashboard card and (later) the phone app: how a bin's count, dates, tended check and
// problem follow its log (IsoLogic), the count rule shared with Home Assistant's script.isopod_log (countParse), and isoLog,
// a JavaScript copy of what script.isopod_log does with one new entry (test258 keeps it in step with the script's results
// recorded on Home Assistant). Plain functions only: no DOM, no Home Assistant calls. Loaded before the isopod card in dist;
// `require("./isopodlogic.js")` in Node.
(function (root) {
"use strict";
const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
const DAY = 86400000;
const dnum = (s) => Date.parse(s + "T00:00:00Z");
const dstr = (n) => (typeof n === "number" && isFinite(n) ? new Date(n).toISOString().slice(0, 10) : null);
const addDays = (s, n) => (typeof s === "string" && s ? dstr(dnum(s) + n * DAY) : null);
const realDate = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && dstr(dnum(x)) === x;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const prettyShort = (s) => (realDate(s) ? `${MON[+s.slice(5, 7) - 1]} ${+s.slice(8, 10)}` : "");
// today: the dashboard's own rule when it is loaded (Phoenix, or the phone's clock in the app), else Phoenix (UTC-7)
const todayStr = () => (root && root.ARC && root.ARC.todayStr ? root.ARC.todayStr() : new Date(Date.now() - 7 * 3600000).toISOString().slice(0, 10));
// A colony count as typed: "40", "~40", "About 40", "1,500", "1.5k", "20-30" (→ 25), "25 to 34"; anything else ("lots") has no
// number. → {n: whole number or null, text: what was typed when it wasn't a plain number}. script.isopod_log reads counts the
// same way (keep the two in step).
// A comma is a thousands separator only before exactly three digits ("1,500"); "1,5" has no number (D9: never read as 15).
// A space works the same way ("1 500"), and a word after the number is the count's note: "40 adults", "40ish", "20-30 adults".
const COUNT_WORDS = /\s*(?:ish|adults?|isopods?|springtails?|juveniles?|juvies|babies|mancae|animals?|ct|count|total|or so|in (?:the )?bin)\.?$/;
const countParse = (v) => {
  if (typeof v === "number") return isFinite(v) ? { n: Math.max(0, Math.round(v)), text: "" } : { n: null, text: "" };
  const raw = String(v == null ? "" : v).trim();
  if (!raw) return { n: null, text: "" };
  const thou = (x) => x.replace(/\b(\d{1,3})((?:[, ]\d{3})+)\b/g, (m, a, b) => a + b.replace(/[, ]/g, ""));
  let t = thou(raw.toLowerCase()).replace(/^(~|≈|about\s*|approximately\s+|approx\.?\s*|around\s*|maybe\s+|roughly\s+|probably\s+|nearly\s+|almost\s+|est\.?\s+|estimated\s+|\+)/, "").replace(/^(~|about\s+|around\s+)/, "").trim();
  for (let i = 0; i < 2 && COUNT_WORDS.test(t); i++) t = t.replace(COUNT_WORDS, "").trim();
  t = t.replace(/\+$/, "").trim();
  let n = null;
  if (/^\d+$/.test(t)) n = +t;
  else if (/^\d+(\.\d+)?k$/.test(t)) n = Math.round(parseFloat(t) * 1000);
  else { const m = t.match(/^(\d+)\s*(?:-|–|to)\s*(\d+)$/); if (m) n = Math.round((+m[1] + +m[2]) / 2); }
  return { n, text: n != null && /^\d{1,3}(,\d{3})*$|^\d+$/.test(raw) ? "" : raw };
};
// a typed count that has a comma in the wrong place ("1,5"): the form says to use a period (a count has no decimals)
const badComma = (v) => { const t = String(v == null ? "" : v); return /,/.test(t) && !/^[^,]*\d{1,3}(,\d{3})+(\.\d+)?[^,\d]*$/.test(t.trim()); };
// a bin's count: the number (count) and, when it was typed as a range or text, that text (countNote)
const binCount = (d) => {
  const c = countParse(d && d.count), note = d && d.countNote != null ? String(d.countNote).trim() : "";
  return { n: c.n, text: note || c.text };
};
// "last_care" is YYYY-MM-DD or "Dec 10" (script.isopod_log, no year: this year, or last year when that would be in the future)
// (older data and the HA chat also wrote "12/20/2026", "2026/12/20" and "2026-12-7": read as that day)
// (R9: one reader for every date shape older data, the HA chat or a hand edit wrote, as ARC.oldDate reads them: "12/19/26",
// "12-19-2026", "2026.12.19", Home Assistant's "2026-12-19T10:00:00", "19 December 2026", "Dec 19th, 2026")
const MON3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const monOf = (w) => { const x = String(w || "").toLowerCase().replace(/\.$/, ""); const i = MON3.indexOf(x.slice(0, 3)); return i >= 0 && (x.length === 3 || (x === "sept" && i === 8) || ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"][i] === x) ? i : -1; };
const isoOf = (y, mo, da) => { const iso = `${y}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`; return realDate(iso) ? iso : ""; };
const careIso = (v) => {
  let t = String(v || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return realDate(t) ? t : "";
  // a time after the day (Home Assistant's datetime, "2026-12-19 10:00"): the day as written
  const tm = t.match(/^(\d{4}-\d{1,2}-\d{1,2})[T ]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/i);
  if (tm) t = tm[1];
  const ymd = t.match(/^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})$/), mdy = t.match(/^(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})$/);
  if (ymd) return isoOf(ymd[1], ymd[3], ymd[4]);
  if (mdy) return isoOf(mdy[4].length === 2 ? `20${mdy[4]}` : mdy[4], mdy[1], mdy[3]);
  // "19 December 2026", "19 Dec, 2026"
  const dmy = t.match(/^(\d{1,2})(?:st|nd|rd|th)? ([A-Za-z]{3,}\.?),? (\d{4})$/);
  if (dmy) { const mo = monOf(dmy[2]); return mo < 0 ? "" : isoOf(dmy[3], mo + 1, dmy[1]); }
  const m = t.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/);
  if (!m) return "";
  const mo = MON3.indexOf(m[1].toLowerCase());
  if (mo < 0) return "";
  const today = todayStr(), md = `${String(mo + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  const y = m[3] || (`${today.slice(0, 4)}-${md}` > today ? String(+today.slice(0, 4) - 1) : today.slice(0, 4));
  // (R8: "Dec 99", "Feb 30", "Jun 31", "Dec 0" are no day: no date, never NaN or rolled on to Mar 2)
  return realDate(`${y}-${md}`) ? `${y}-${md}` : "";
};
// (R8) a stored value written like a date that is no real day ("Dec 99", "Feb 30", "2026-02-30", "13/45/2026"): read as no
// date everywhere (careIso), and the screens say so (badDateSay) instead of keeping it quietly. (R9: every shape careIso
// reads: "13/45/26", "2026.02.30", "2026-02-30T10:00:00", "30 February 2026", "Feb 30th, 2026")
const DATE_SHAPE = /^(\d{4}([-/.])\d{1,2}\2\d{1,2}([T ]\d{1,2}:\d{2}.*)?|\d{1,2}([-/.])\d{1,2}\4(\d{4}|\d{2})|\d{1,2}(st|nd|rd|th)? [a-z]{3,}\.?,? \d{4}|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2}(st|nd|rd|th)?(,? \d{4})?)$/i;
const badDate = (v) => { const t = String(v == null ? "" : v).trim(); return !!t && DATE_SHAPE.test(t) && !careIso(t); };
const badDateSay = (v) => `${String(v).trim().slice(0, 24)} Isn't A Real Date`;
// ---------- one reader per bin value (R6: the card, Today, the Pet Sitter Sheet, the room check, Edit Bin and the popup all
// read a bin's schedules, care targets and quarantine through these, never a copy of their own) ----------
// a schedule as stored in every[k]: a number, or older text read as Siphon and Corkbark read it: "14 days" / "every 14 days" /
// "3d" → 14 / 3, "2 weeks" → 14, "6 months" → 180, "daily", "every other day", "weekly", "biweekly", "monthly", "quarterly"
// (R7); anything else (blank, "1,5", "lots", "10-14") → null (not set: the default applies)
const EVERY_WORDS = { daily: 1, "every day": 1, "every other day": 2, weekly: 7, "every week": 7, biweekly: 14, fortnightly: 14, "every other week": 14, "every two weeks": 14, monthly: 30, "every month": 30, quarterly: 90 };
const daysTxt = (v0) => {
  const s = v0.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "");
  if (EVERY_WORDS[s] != null) return EVERY_WORDS[s];
  // (R8: "1 year" / "2 yrs" as Corkbark's readDays reads them, 365 a year; "yearly" / "annually" too)
  if (s === "yearly" || s === "annually" || s === "every year") return 365;
  const m = /^(?:every )?(\d+(?:\.\d+)?) ?(d|days?|w|wks?|weeks?|mo|mos|months?|y|yrs?|years?)?$/.exec(s);
  if (!m) return null;
  const u = m[2] || "d";
  return +m[1] * (/^w/.test(u) ? 7 : /^m/.test(u) ? 30 : /^y/.test(u) ? 365 : 1);
};
const everyRaw = (d, k) => {
  const v0 = d && d.every && typeof d.every === "object" ? d.every[k] : undefined;
  const v = typeof v0 === "string" ? (v0.trim() === "" ? "" : daysTxt(v0)) : v0;
  return v !== undefined && v !== null && v !== "" && typeof v !== "boolean" && isFinite(+v) ? Math.max(0, +v) : null;
};
// (R8: Edit Bin's box is whole 0 to 3,650, so text past it, "100000 days" or "999 months", is no value of its own and the
// default applies, as Restore leaves it out; a part day such as "0.4" is daily (1), never a silent 0 = no schedule)
const everyOf = (d, k) => { const v = everyRaw(d, k); return v == null || v > 3650 ? null : v > 0 ? Math.max(1, Math.round(v)) : 0; };
// the days a schedule runs every: the bin's own (everyOf), else the default (mist 7, protein 14, calcium 30, top-up 30
// (Dec 30 2026: it was none, so a top-up never reached Today); Edit Bin's 0 still turns one off;
// a springtail culture has no protein or calcium; a care card that says twice a week mists every 3 days). 0 = none
const SCHED_DEF = { mist: 7, protein: 14, calcium: 30, topup: 30 };
const schedEvery = (d, k) => {
  const own = everyOf(d, k); if (own != null) return own;
  if (d && d.kind === "springtail" && (k === "protein" || k === "calcium")) return 0;
  // (leaftend2: a care card saying calcium is "always in", the guide's for every species, has no calcium job unless one is
  // set: cuttlebone left in the bin needn't nag every 30 days; Edit Bin's Calcium Every still turns one on)
  if (k === "calcium" && d && d.care && typeof d.care === "object" && /\balways in\b/i.test(String(d.care.protein_calcium || ""))) return 0;
  return k === "mist" && /twice/i.test(String((d && d.care && d.care.mist_schedule) || "")) ? 3 : SCHED_DEF[k] || 0;
};
// a bin's °F range for the room check, the popup's Care Targets and the Pet Sitter Sheet: tgt.t [lo, hi] (two numbers, lo ≤ hi,
// 40 to 100 °F like Edit Bin's boxes), or older text that plainly is one: tgt.t "70-80", or (no tgt.t at all) the care card's
// temperature "72-80°F is ideal…" (its first range in °F). ["", 80], [80, 70] or [150, 200] are no range. → [lo, hi] or null
const tgtTxt = (s, needF) => { const m = String(s || "").match(needF ? /(\d{2,3})\s*(?:-|–|to)\s*(\d{2,3})\s*°?\s*F\b/i : /^\s*(\d{2,3})\s*(?:-|–|to)\s*(\d{2,3})\s*(?:°?\s*F)?\s*$/i); return m && +m[1] <= +m[2] && +m[1] >= 40 && +m[2] <= 100 ? [+m[1], +m[2]] : null; };
const tgtRange = (d) => {
  const o = d && typeof d === "object" ? d : {}, t = o.tgt && typeof o.tgt === "object" ? o.tgt.t : undefined;
  const num = (v) => (typeof v === "number" || (typeof v === "string" && v.trim() !== "")) && isFinite(+v) ? +v : NaN;
  if (Array.isArray(t)) { const a = num(t[0]), z = num(t[1]); return t.length === 2 && a <= z && a >= 40 && z <= 100 ? [a, z] : null; }
  if (typeof t === "string" && t.trim()) return tgtTxt(t, false);
  return t == null && o.care && typeof o.care.temperature === "string" ? tgtTxt(o.care.temperature, true) : null;
};
// a bin's moisture target: "dry" | "medium" | "humid" (case and spaces ignored: "Humid" is humid), else "" (none, or text
// such as "wet" that isn't one of the three: kept as stored, never shown as a choice it isn't)
const MOISTS = ["dry", "medium", "humid"];
const moistOf = (v) => { const t = String(v == null ? "" : v).trim().toLowerCase(); return MOISTS.includes(t) ? t : ""; };
// quarantine {since, days}: on when since reads as a date (careIso: "2026-12-20", "12/20/2026", "Dec 20"), for its days
// (28 when blank or not a number) → {since (YYYY-MM-DD), days, end} or null. The tile, the popup, Edit Bin's tick, the
// Pet Sitter Sheet, the Available List, the Quarantine filter and "Quarantine Done" all use this one rule.
const quarOf = (d) => {
  const q = d && typeof d === "object" ? d.quarantine : null;
  if (!q || typeof q !== "object") return null;
  const since = careIso(q.since); if (!since) return null;
  const n = countParse(q.days).n, days = n > 0 ? n : 28;
  return { since, days, end: addDays(since, days) };
};
// (R9) a quarantine whose since no reader takes ("Dec 99", "sometime"): quarOf has none, so this names it → the since as
// stored, else "". The popup says so and the Available List doesn't offer the colony until Edit Bin puts it right.
const quarBad = (d) => { const q = d && typeof d === "object" ? d.quarantine : null; if (!q || typeof q !== "object" || q.since == null) return ""; const t = String(q.since).trim(); return t && !careIso(t) ? t : ""; };
// ---------- the bin rules: what the log says a bin's dates, tended check, problem and count are ----------
// script.isopod_log does the same for each new entry (dates only move forward and are YYYY-MM-DD; a Misted & Fed checks the
// bin off only when dated this week; each entry keeps fx, the bin's values it replaced). The card uses these rules after a
// save, a delete, an Undo or an edit, so a backdated, deleted or edited entry leaves the bin as its log says.
const DATE_EV = { "Misted & Fed": "last_care", Protein: "protein", Calcium: "calcium", "Mancae Spotted": "mancae", "Litter / Substrate Top-Up": "topup" };
const PROB_EV = ["Mold / Mites", "Problem Cleared"];
const CNT_EV = ["Count Update", "Sold", "Traded", "Loss", "Bought", "Split", "Split In", "Arrived"];
// every event a form or script.isopod_log writes (the card's I_ALL_EVENTS); isoLog and Restore take no other (R7)
const LOG_EVENTS = ["Misted & Fed", "Protein", "Calcium", "Count Update", "Sold", "Bought", "Traded", "Mancae Spotted", "Mold / Mites", "Problem Cleared", "Litter / Substrate Top-Up", "Treatment", "Split", "Split In", "Selected", "Arrived", "Loss", "Note"];
// an event as sent or stored, read as one of them: case, outer and doubled spaces ignored ("sold", "Sold ", "misted &  fed");
// "Added" (the bin's first line, isopod_add's) only when allowed. → the event as the log spells it, or "" (not one of them)
// (R9) the categories the Purchase and Sale forms offer (the card's I_BUY_CATS / I_SALE_CATS), and one reader for a stored or
// typed one: case, spaces and a plural "s" ignored ("isopods", "ISOPODS", "Isopod" → "Isopods"); "" when none, null when it
// is none of them. isoCat(c) is true for a purchase or sale of isopods (no category, or Isopods in any spelling).
const I_MONEY_EVS = ["Sold", "Bought", "Traded"];
const BUY_CATS = ["Isopods", "Supplies", "Food", "Substrate", "Enclosure", "Other"], SALE_CATS = ["Isopods", "Other"];
const catFold = (v) => String(v == null ? "" : v).trim().replace(/\s+/g, " ").toLowerCase().replace(/ies$/, "y").replace(/s$/, "");
const catOf = (v, ev) => { const t = catFold(v); if (!t) return ""; return (ev === "Bought" ? BUY_CATS : ev === "Sold" || ev === "Traded" ? SALE_CATS : BUY_CATS).find((c) => catFold(c) === t) || null; };
const isoCat = (v) => { const t = catFold(v); return !t || t === "isopod"; };
const evOf = (v, added = false) => { const t = String(v == null ? "" : v).trim().replace(/\s+/g, " ").toLowerCase(); return (added ? LOG_EVENTS.concat("Added") : LOG_EVENTS).find((e) => e.toLowerCase() === t) || ""; };
// Split / Split In / Arrived move a count only when script.isopod_log counted them (fx has the count; older Splits were notes)
const fxCounted = (d) => !!d.fx && typeof d.fx === "object" && "count" in d.fx;
// a Bought adds to the bin's count only when script.isopod_log counted it (its fx has the count it replaced); older Bought
// entries never changed a count, and a new bin's starter culture is noCount
const buyCounts = (d) => d.event === "Bought" && !d.noCount && !!d.fx && typeof d.fx === "object" && "count" in d.fx;
// a Count Update dated before the bin was added says nothing about this bin: it stays in the log and the count is left alone
const preAdded = (d, added) => d.event === "Count Update" && String(d.date || "") < careIso(added);
const evSk = (d) => (isFinite(+d.sortKey) && +d.sortKey ? +d.sortKey : d.date ? dnum(d.date) : 0);
// (a stored How Many is read with the one quantity reader: "1,000" is a thousand, as Money counts it; R6 U10)
const subQty = (d) => (String(d.qty ?? "").trim() === "" ? null : countParse(d.qty).n);
// (IsoLogic.ents' cache: per list array, the items and descriptions it was built from, and the entries by bin)
const ENTS = typeof WeakMap === "function" ? new WeakMap() : { get: () => null, set: () => {} };
const entsSame = (c, l) => {
  if (c.items.length !== l.length) return false;
  for (let i = 0; i < l.length; i++) { const it = l[i]; if (it !== c.items[i] || (it && it.description) !== c.desc[i]) return false; }
  return true;
};
// (E11 #3: the card's model is asked for hundreds of times in one draw, and comparing both lists field by field on every
// ask was most of a 300-bin draw: a token for the current run of code, so a list checked once in it is taken as unchanged
// until anything else gets to run, a save's answer or a tap. IsoLogic.ents still checks every time: it is cheap)
let TURN = null;
const turnNow = () => { if (!TURN) { TURN = {}; Promise.resolve().then(() => { TURN = null; }); } return TURN; };
const entsBuild = (l) => {
  const by = new Map(), items = l.slice(), desc = items.map((it) => it && it.description);
  for (const it of items) { const d = parse(it && it.description); if (d.type !== "event") continue; const k = d.species; if (!by.has(k)) by.set(k, []); by.get(k).push({ it, d }); }
  for (const g of by.values()) g.sort((a, b) => evSk(a.d) - evSk(b.d) || String(a.d.id || "").localeCompare(String(b.d.id || "")));
  return { items, desc, by };
};
const IsoLogic = {
  buyCounts,
  turnNow,
  // the bin's JSON entries, oldest first. (E5 scale: the log is parsed once and split by bin, kept until an entry changes;
  // asked per bin and per job on every draw, it parsed the whole log each time: 5 s a tap after a year of 60 bins. The
  // entries are shared between callers, so they are read, never changed: a change is a copy, as repairFx makes)
  ents(items, name) {
    const l = Array.isArray(items) ? items : [];
    let c = ENTS.get(l);
    if (!c || !entsSame(c, l)) { c = entsBuild(l); ENTS.set(l, c); }
    const g = c.by.get(name);
    return g ? g.slice() : [];
  },
  // one entry's effect on a count {n, text}: a Count Update sets it, a Sold / Traded / Loss takes from it (never below 0)
  step(c, d) {
    if (d.event === "Count Update") { if (String(d.qty ?? "").trim() === "") return c; const x = countParse(d.qty); return { n: x.n, text: x.text }; }
    if (["Sold", "Traded", "Loss"].includes(d.event)) { const q = subQty(d); return q == null || c.n == null ? c : { n: Math.max(0, c.n - q), text: "" }; }
    if (buyCounts(d) || (["Split In", "Arrived"].includes(d.event) && fxCounted(d))) { const q = subQty(d); return q == null ? c : { n: (c.n == null ? 0 : c.n) + q, text: "" }; }
    if (d.event === "Split" && fxCounted(d)) { const q = subQty(d); return q == null || c.n == null ? c : { n: Math.max(0, c.n - q), text: "" }; }
    return c;
  },
  // the count: the bin's baseline (countBase {n, text, at}: what the count was at that moment) and every entry after it, in date order
  recount(base, ents) { return ents.filter((x) => evSk(x.d) > base.at).reduce((c, x) => IsoLogic.step(c, x.d), { n: base.n, text: base.text || "" }); },
  // an entry dated at or before the baseline (old, or backdated) changes the baseline itself, unless a Count Update after it
  // and before the baseline already set the number (sign 1: added, -1: removed)
  adjust(base, d, ents, sign) {
    if (!CNT_EV.includes(d.event) || evSk(d) > base.at) return { base };
    const between = ents.filter((x) => x.d.id !== d.id && evSk(x.d) > evSk(d) && evSk(x.d) <= base.at);
    // (the bin's "Added" entry with a rough count is a count too: a Count Update dated before the bin was added is older news)
    if (between.some((x) => (x.d.event === "Count Update" || x.d.event === "Added") && String(x.d.qty ?? "").trim() !== "")) return { base, covered: true };
    if (d.event === "Count Update") {
      if (sign < 0) return { base, kept: true }; // the number before an old count isn't known: the count stays
      const c = between.reduce((acc, x) => IsoLogic.step(acc, x.d), IsoLogic.step({ n: null, text: "" }, d));
      return { base: { ...base, n: c.n, text: c.text } };
    }
    const q = subQty(d);
    if (["Split", "Split In", "Arrived"].includes(d.event) && !fxCounted(d)) return { base };
    // taking back the entry that gave an uncounted bin its first number: the bin is uncounted again (not 0)
    // (an arrival of 0 alive is saved with no How Many: it gave the bin its 0)
    if (sign < 0 && ["Bought", "Split In", "Arrived"].includes(d.event) && d.fx && "count" in d.fx && String(d.fx.count ?? "") === "" && (q != null || d.event === "Arrived") && (base.n || 0) - (q || 0) <= 0) return { base: { ...base, n: null, text: "" } };
    if (["Split In", "Arrived"].includes(d.event)) {
      if (q == null) return { base };
      return { base: { ...base, n: sign > 0 ? (base.n == null ? 0 : base.n) + q : Math.max(0, (base.n || 0) - q), text: "" } };
    }
    if (d.event === "Bought") {
      if (!buyCounts(d) || q == null) return { base };
      return { base: { ...base, n: sign > 0 ? (base.n == null ? 0 : base.n) + q : Math.max(0, (base.n || 0) - q), text: "" } };
    }
    if (q == null || base.n == null) return { base };
    return { base: { ...base, n: sign > 0 ? Math.max(0, base.n - q) : base.n + q, text: "" } };
  },
  // a deleted entry's later entries that recorded its values as "what they replaced" get its own fx instead, so deleting
  // an older entry and then a newer one gives back what was there before both. → [{it, d}] to save
  repairFx(r, ents) {
    if (!r || !r.fx) return [];
    const F = DATE_EV[r.event], prob = PROB_EV.includes(r.event), at = +r.fx.at || 0;
    const said = r.event === "Problem Cleared" ? "" : `${prettyShort(r.date) || r.date}${r.note ? `: ${r.note}` : ""}`;
    const out = [];
    for (const x of ents) {
      const f = x.d.fx; if (!f || !(+f.at > at) || x.d.id === r.id) continue;
      let nf = null;
      if (F && F in f && careIso(f[F]) === r.date && x.d.event === r.event) {
        nf = { ...f, [F]: r.fx[F] ?? "" };
        if (r.event === "Misted & Fed" && "status" in f && "status" in r.fx) nf.status = r.fx.status;
      } else if (prob && PROB_EV.includes(x.d.event) && "problem" in f && f.problem === said && "problem" in r.fx) nf = { ...f, problem: r.fx.problem };
      if (nf) out.push({ it: x.it, d: { ...x.d, fx: nf } });
    }
    return out;
  },
  // the bin after entries were removed and/or added (ents: the bin's entries as they are now). pre / t0: the bin before a new
  // entry was saved and when (the baseline for its count, the first time one is needed). → {next, status, kept}
  fix(binItem, ents, { removed = [], added = [], pre = null, t0 = Date.now() } = {}) {
    const b = parse(binItem.description), next = { ...b };
    let status = binItem.status, kept = false;
    const all = [...removed, ...added];
    for (const [ev, F] of Object.entries(DATE_EV)) {
      if (!all.some((x) => x.event === ev)) continue;
      const cur = careIso(b[F]);
      let v = cur;
      const rem = removed.filter((r) => r.event === ev);
      // the bin's date came from a removed entry: the newest of what it replaced and the entries left
      if (rem.some((r) => careIso(r.date) === cur)) {
        const prev = rem.map((r) => careIso(r.fx && r.fx[F])).filter(Boolean);
        const left = ents.filter((x) => x.d.event === ev && careIso(x.d.date)).map((x) => careIso(x.d.date));
        v = [...prev, ...left].sort().pop() || "";
      }
      added.filter((a) => a.event === ev && careIso(a.date)).forEach((a) => { if (careIso(a.date) > v) v = careIso(a.date); }); // (R9: one date reader)
      if (v !== cur) { if (v) next[F] = v; else delete next[F]; }
    }
    const wk = weekStartOf(todayStr());
    if (!b.archived && all.some((x) => x.event === "Misted & Fed" && careIso(x.date) >= wk)) {
      const done = ents.some((x) => x.d.event === "Misted & Fed" && careIso(x.d.date) >= wk && careIso(x.d.date) <= todayStr())
        || removed.some((r) => r.event === "Misted & Fed" && r.fx && r.fx.status === "completed" && +r.fx.at >= dnum(wk) + 7 * 3600000);
      status = done ? "completed" : "needs_action";
    }
    if (all.some((x) => PROB_EV.includes(x.event))) {
      const probs = ents.filter((x) => PROB_EV.includes(x.d.event)), latest = probs.length ? probs[probs.length - 1].d : null;
      const remLast = removed.filter((r) => PROB_EV.includes(r.event)).sort((x, y) => evSk(y) - evSk(x))[0];
      const said = (d) => (d.event === "Problem Cleared" ? "" : `${prettyShort(d.date) || d.date}${d.note ? `: ${d.note}` : ""}`);
      // (an edited entry is in both lists: its new text counts)
      if (latest && (!remLast || evSk(latest) > evSk(remLast) || latest.id === remLast.id)) next.problem = said(latest);
      // the newest one went: an older problem entry left says it (its text as it is now, after an edit); none left: what it replaced
      else if (latest && remLast) next.problem = said(latest);
      else if (remLast && remLast.fx && "problem" in remLast.fx) next.problem = remLast.fx.problem;
    }
    const counts = (d) => CNT_EV.includes(d.event) && !preAdded(d, b.added);
    if (all.some(counts)) {
      ents = ents.filter((x) => !preAdded(x.d, b.added)); removed = removed.filter(counts); added = added.filter(counts);
      const cb = b.countBase;
      let base = cb && typeof cb === "object" && isFinite(+cb.at) ? { n: cb.n == null ? null : +cb.n, text: cb.text || "", at: +cb.at, seen: Array.isArray(cb.seen) ? cb.seen.slice(-50) : [] } : null;
      // (a range or text typed with the number stays with it, "20-30" for 25, until an entry changes the number)
      if (!base) { const c = binCount(pre || b); base = { n: c.n, text: c.text, at: (pre ? t0 : Date.now()) - 1, seen: [] }; }
      // in the baseline: an entry dated before it that was logged before it, or one already put into it (seen)
      const inBase = (d) => base.seen.includes(d.id) || !(d.fx && +d.fx.at > base.at);
      const addedIds = new Set(added.map((a) => a.id));
      for (const r of removed) {
        if (evSk(r) <= base.at && !inBase(r)) continue; // never put into the baseline: nothing to take out
        const x = IsoLogic.adjust(base, r, ents, -1); base = x.base;
        if (x.kept && !addedIds.has(r.id)) kept = true;
        base = { ...base, seen: base.seen.filter((id) => id !== r.id) };
      }
      // entries dated before the baseline but logged after it (backdated, here or by voice) go into it once
      const late = ents.map((x) => x.d).filter((d) => CNT_EV.includes(d.event) && evSk(d) <= base.at && !inBase(d) && !addedIds.has(d.id));
      for (const a of [...added, ...late]) {
        if (evSk(a) > base.at) continue;
        base = { ...IsoLogic.adjust(base, a, ents, 1).base, seen: [...base.seen, a.id].filter(Boolean).slice(-50) };
      }
      const c = IsoLogic.recount(base, ents);
      next.countBase = base;
      if (c.n != null) { next.count = c.n; if (c.text && c.text !== String(c.n)) next.countNote = c.text; else delete next.countNote; }
      else if (c.text) { next.count = c.text; next.countNote = c.text; }
      else { delete next.count; delete next.countNote; } // no count any more (its only Count Update was taken back)
    }
    if (!next.id) next.id = binId(binItem.summary);
    return { next, status, kept };
  },
};
const weekStartOf = (t) => addDays(t, -((new Date(dnum(t)).getUTCDay() + 6) % 7));
// a bin's own id (names are still how the log points at a bin; the id stays when a bin is renamed)
const binId = (name) => `bin-${Date.now().toString(36)}-${String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30)}`;

// ---------- isoLog: what script.isopod_log does with one entry ----------
// Home Assistant stores a rendered value as its native type: "5" → 5, "1.50" → 1.5, "20-30" stays text
const native = (v) => { const t = String(v); return /^-?(0|[1-9]\d*)(\.\d+)?$/.test(t) ? +t : t; };
// D9: the script refuses what the forms refuse, naming the field: money ($, "1,250.50" fine; "1,5" → use a period; no minus;
// 0 to 1,000,000, 2 decimals), a How Many (whole, 0 to 100,000; a Count Update takes a range or 1.5k), Treatment days (1 to
// 3,650) and a date (YYYY-MM-DD or 12/26/2026, not ahead of today). → "" or the error. (docs/playbook/ha-prompt-2026-12-27-d9-isopod.md)
const moneyErr = (t, label) => {
  const s0 = String(t == null ? "" : t).trim(); if (s0 === "") return "";
  if (/^-|^\$\s*-/.test(s0)) return `${label} Can't Be Negative`;
  let x = s0.replace(/^\$\s*/, "");
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(x)) x = x.replace(/,/g, ""); else if (x.includes(",")) return `${label}: Use A Period For Decimals (3.5)`;
  if (!/^(\d+\.?\d*|\.\d+)$/.test(x)) return `${label} Must Be A Number`;
  if ((x.split(".")[1] || "").length > 2) return `${label} Can Have Up To 2 Decimals`;
  return +x > 1000000 ? `${label} Must Be 0 To 1,000,000` : "";
};
// a stored price as Money reads it: a number, or text that plainly is one ("25", "$12", "1,250.50"); anything else
// ("12.99 each", "-5", "1,5") is null, so the entry goes under Need A Look (never counted as $0 or a negative)
const priceOf = (v) => {
  if (typeof v === "number") return isFinite(v) && v >= 0 ? v : null;
  const t = String(v == null ? "" : v).trim().replace(/^\$\s*/, "");
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return +t.replace(/,/g, "");
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? +t : null;
};
// ONE reader per value (D9): stored quantities (a log entry's qty, a starter size) are read with qtyOf (countParse's number:
// "1,500", "3 adults" → 1500, 3); a typed whole number (How Many, Days, waitlist, Arrived Dead) with wholeErr / wholeNum
// ("1,000" is a thousand; "1,5", "1.5", "-5", "abc" are refused); prices with priceOf (stored) and moneyErr / moneyNum (typed).
const qtyOf = (v) => countParse(v).n;
const wholeNum = (t) => { const s = String(t == null ? "" : t).trim(), x = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s; return /^\d+$/.test(x) ? +x : NaN; };
const wholeErr = (t, label, min = 0, max = 100000) => {
  const s = String(t == null ? "" : t).trim(); if (s === "") return "";
  if (/^-/.test(s)) return `${label} Can't Be Negative`;
  if (badComma(s)) return `${label}: Use A Period For Decimals (3.5)`;
  const n = wholeNum(s); if (!Number.isFinite(n)) return `${label} Must Be A Whole Number`;
  return n < min || n > max ? `${label} Must Be ${min.toLocaleString("en-US")} To ${max.toLocaleString("en-US")}` : "";
};
const moneyNum = (t) => String(t == null ? "" : t).trim().replace(/^\$\s*/, "").replace(/,/g, "");
// (E5: a springtail culture of thousands is never counted: its Count may be words, "Lots" or "Booming", kept as typed and
// shown Not Counted; a colony's count still needs a number)
const cultureWords = (t) => /^[a-z][a-z .'!-]{0,39}$/i.test(String(t == null ? "" : t).trim()) && countParse(t).n == null;
const inputErr = (ev, q, input, today, spring) => {
  for (const [k, label] of [["price", "Price"], ["fee", "Fees"]]) { const e = moneyErr(input[k], label); if (e) return e; }
  if (q !== "") {
    if (ev === "Count Update") {
      if (badComma(q)) return "Count: Use A Period For Decimals (3.5)";
      const c = countParse(q); if (c.n == null && !(spring && cultureWords(q))) return "Count Must Be A Number, A Range Like 20-30, Or 1.5k";
      if (c.n > 100000) return "Count Must Be 0 To 100,000";
    } else {
      const e = ev === "Treatment" ? wholeErr(q, "Days", 1, 3650) : wholeErr(q, "How Many"); if (e) return e;
      // (R6: a Sold, Traded, Loss or Split of 0 moves nothing; the forms refuse it with these words)
      if (["Sold", "Traded", "Loss", "Split", "Split In"].includes(ev) && wholeNum(q) === 0) return "How Many Must Be At Least 1";
    }
  }
  const dt = String(input.date == null ? "" : input.date).trim();
  if (dt && !realDate(dt) && !(/\//.test(dt) && realDate(careIso(dt)))) return "Date Must Be A Date Like 2026-12-26";
  if (dt && (realDate(dt) ? dt : careIso(dt)) > today) return "Date Can't Be In The Future";
  return "";
};
// bin: {description, status} (or null for a General purchase / sale), input: the script's fields, opts {now (ms), today, tz}
// → {ok, entry, summary, next (the bin's JSON after), status} or {ok:false, error}
const isoLog = (bin, input, opts = {}) => {
  const now = opts.now != null ? opts.now : Date.now(), today = opts.today || todayStr();
  const tr = (v) => (v == null ? "" : String(v).trim());
  // the script's variables are typed by Home Assistant ("12.50" → 12.5, "5" → 5) and a 0 counts as empty in its `if`s
  const typed = (v) => { const x = native(v); return x === 0 ? "" : String(x); };
  // (R7: the event is read as the log spells it, "sold" or "Sold " is a Sold that counts; one the log doesn't take is refused,
  // never saved as a line that moves nothing)
  const ev0 = String(input.event == null ? "" : input.event).trim(), ev = evOf(ev0), n = tr(input.note), q0t = tr(input.quantity), sp = tr(input.species);
  if (!ev) return { ok: false, error: ev0 ? `${ev0.slice(0, 40)} Isn't An Event The Log Takes (Like Sold, Protein Or Misted & Fed)` : "Pick An Event (Like Sold, Protein Or Misted & Fed)" };
  const bad = inputErr(ev, q0t, input, today, !!(bin && parse(bin.description).kind === "springtail")); if (bad) return { ok: false, error: bad };
  const q = ev !== "Count Update" && q0t !== "" ? String(wholeNum(q0t)) : q0t;
  // (a price of 0 is kept on a sale, trade or purchase: a gift or free cuttings shows Free, not Missing Price)
  const p0 = moneyNum(input.price), p = p0 !== "" && +p0 === 0 && ["Sold", "Traded", "Bought"].includes(ev) ? "0" : typed(p0);
  const w = tr(input.what), c0 = tr(input.cat), by = tr(input.buyer), pl = tr(input.platform), fe = moneyNum(input.fee), se = tr(input.seller);
  // (R8: What and Buyer as the forms cap them, 200 characters; Seller and Platform the same; a longer one is refused, never
  // stored whole or cut without a word)
  // (R9: Category and Pair capped the same)
  for (const [v, label] of [[w, "What"], [by, "Buyer"], [se, "Seller"], [pl, "Platform"], [c0, "Category"], [tr(input.pair), "Pair"]]) if (v.length > 200) return { ok: false, error: `${label} Can Be At Most 200 Characters` };
  // (R9: Category read as the forms offer it, case and a plural ignored, "isopods" is Isopods and counts and runs the line
  // check; on a sale or purchase one the form doesn't offer is refused, never stored as a category Money can't group)
  const c1 = catOf(c0, ev);
  if (c1 === null && I_MONEY_EVS.includes(ev)) return { ok: false, error: `Category Must Be One Of ${(ev === "Bought" ? BUY_CATS : SALE_CATS).join(", ")}` };
  const c = c1 === null ? c0 : c1;
  const nc = [true, "true", "on", 1, "1"].includes(input.no_count), pr = tr(input.pair), od = tr(input.order).toLowerCase();
  const dIn = tr(input.date), d = realDate(dIn) ? dIn : dIn && careIso(dIn) ? careIso(dIn) : today;
  if ((sp && !bin) || (!sp && !["Bought", "Sold", "Traded"].includes(ev))) return { ok: false, error: sp ? `No bin named ${sp}` : `Pick a bin for ${ev}` };
  // Keep Lines Pure: a Split / Split In comes only in a pair the card makes after its line check, an Arrived only with its
  // order; one alone (Assist, an automation) could move animals between any two bins, so it is refused
  if (["Split", "Split In", "Arrived"].includes(ev) && !tr(input.pair)) return { ok: false, error: ev === "Arrived" ? "An Arrived needs its order: mark the order Arrived on the colony" : "A split is made in the app or on the dashboard, where the line check runs: open the colony and use Split" };
  // ...and a Split In only with the real other half: a Split of as many on another bin of the same species and line, with
  // that pair, not counted in yet; an Arrived only for an open order (a Bought with that id) on this bin (opts.log: the log's
  // todo items, opts.bins: the bins' todo items; a made-up pair, from Assist or an automation, is refused)
  if (bin && ["Split In", "Arrived"].includes(ev)) {
    const log = (Array.isArray(opts.log) ? opts.log : []).map((it) => parse(it && it.description)).filter((x) => x.type === "event");
    const used = log.some((x) => x.event === ev && String(x.pair ?? "") === pr);
    if (ev === "Split In") {
      const half = log.find((x) => x.event === "Split" && String(x.pair ?? "") === pr && x.species !== sp);
      if (!half) return { ok: false, error: "A Split In comes only with its Split: open the other colony and use Split" };
      if (used) return { ok: false, error: "That split is already counted in" };
      if (String(native(half.qty ?? "")) !== String(native(q))) return { ok: false, error: `A Split In moves as many as its Split (${half.qty ?? 0})` };
      const src = (Array.isArray(opts.bins) ? opts.bins : []).find((b) => b && b.summary === half.species), sd = src ? parse(src.description) : null, td = parse(bin.description);
      // (a new bin made for this split: nothing in it yet, named after the source's species and morph)
      const fresh = countParse(td.count ?? "").n == null && !log.some((x) => x.species === sp && !(x.event === "Added" && String(x.qty ?? "") === ""));
      // (a Mixed bin takes any split in; a Mixed bin's animals go only into another Mixed bin)
      if (sd && isMixed(sd) && !isMixed(td)) return { ok: false, error: `${half.species} is a Mixed Bin, so its animals go only into another Mixed Bin` };
      if (!sd || !(isMixed(td) || sameLine(binKey(half.species, sd), binKey(sp, td)) || (fresh && splitNameCheck(half.species, sd, sp).ok))) return { ok: false, error: `${half.species} and ${sp} aren't the same species and line, so one can't be split into the other` };
    } else {
      const ord = log.find((x) => x.event === "Bought" && String(x.id ?? "") === pr);
      if (!ord || ord.species !== sp || ord.order !== "open" || used) return { ok: false, error: "An Arrived needs an open order on this colony: mark the order Arrived on the colony" };
      // (R10: only an order of isopods is counted in, and only one of the colony's own species, morph and line: its What
      // and Category may have changed since it was made, in Edit Entry, a restored backup or the HA chat)
      if (!isoCat(ord.cat)) return { ok: false, error: `Only Isopods Arrive Into A Colony: This Order Is ${ord.cat}` };
      if (ord.what && !isMixed(parse(bin.description))) {
        const k = buyCheck(sp, parse(bin.description), String(ord.what).trim(), (Array.isArray(opts.bins) ? opts.bins : []).map((b) => b && b.summary));
        if (!k.ok) return { ok: false, error: `Lines Stay Separate: ${String(ord.what).trim()} Can't Go Into ${sp}` };
      }
    }
  }
  // (R10: an online order is counted into its bin when it arrives, so it is isopods, as the Purchase form makes it)
  if (ev === "Bought" && od === "open" && (!bin || !isoCat(c))) return { ok: false, error: "An Online Order Needs A Bin And The Isopods Category" };
  // Keep Lines Pure: isopods bought into a bin are its own species, morph and line, or a What that names none (buyCheck)
  if (bin && ev === "Bought" && isoCat(c) && w && !isMixed(parse(bin.description))) {
    const k = buyCheck(sp, parse(bin.description), w, (Array.isArray(opts.bins) ? opts.bins : []).map((b) => b && b.summary));
    if (!k.ok) return { ok: false, error: k.line ? `${sp} is ${k.line}, and ${w} doesn't say that line: write the line in what, or add it as its own bin` : `${w} isn't ${sp}'s species, morph or line, so it can't go into that bin: add it as its own bin` };
  }
  // the time of day where it was logged (opts.tz: minutes ahead of UTC; Phoenix, the scripts' zone, when not given), on
  // the entry's day: the phone app gives its own, so a day's entries keep their order wherever the phone is
  const tz = Number.isFinite(opts.tz) ? opts.tz : -420;
  const sortKey = Date.parse(`${d}T00:00:00Z`) - tz * 60000 + ((((now + tz * 60000) % DAY) + DAY) % DAY), id = `ha-${now}`;
  const said = prettyShort(d);
  // (a Count Update of 0 keeps its 0: the colony crashed, and the bin's log replay must say 0)
  const q0 = q !== "" && (native(q) !== 0 || ev === "Count Update");
  const summary = `${said} · ${sp || "General"} · ${ev}${q0 ? ` ${native(q)}` : ""}${p ? ` · $${p}` : ""}${[w, by ? `→ ${by}` : "", n].filter(Boolean).map((x) => ` · ${x}`).join("")}`;
  const e = { type: "event", id, date: d, sortKey, species: sp, event: ev };
  if (q0) e.qty = native(q); if (p) e.price = native(p); if (w) e.what = w; if (c) e.cat = c; if (by) e.buyer = by; if (n) e.note = n;
  // (Add A Job, app/www/carejobs.js: a Note done for a bin's own job names it; Home Assistant's script, which keeps no
  // `job`, still counts by its What)
  { const jb = tr(input.job); if (jb && ev === "Note") e.job = jb.slice(0, 40); }
  if (pl) e.platform = pl; if (fe) e.fee = native(fe); if (se) e.seller = se; if (nc && ev === "Bought") e.noCount = true;
  if (pr) e.pair = pr; if (["open", "arrived", "cancelled"].includes(od)) e.order = od;
  const stamp = () => { e.updated = now; e.v = 1; };
  if (!bin) { stamp(); return { ok: true, entry: e, summary, next: null, status: null }; }
  const old = parse(bin.description), next = { ...old };
  const buy = ev === "Bought" && /^\d+$/.test(q) && isoCat(c) && !nc && od !== "open";
  const have = countParse(old.count ?? "").n, nq = countParse(q).n;
  const f = { bin: sp, at: now };
  if (ev === "Misted & Fed") Object.assign(f, { last_care: old.last_care ?? "", status: bin.status });
  else if (ev === "Protein") f.protein = old.protein ?? ""; else if (ev === "Calcium") f.calcium = old.calcium ?? "";
  else if (ev === "Mancae Spotted") f.mancae = old.mancae ?? ""; else if (ev === "Litter / Substrate Top-Up") f.topup = old.topup ?? "";
  else if (PROB_EV.includes(ev)) f.problem = old.problem ?? "";
  else if (["Count Update", "Sold", "Traded", "Loss", "Split", "Split In", "Arrived"].includes(ev) || buy) Object.assign(f, { count: old.count ?? "", countNote: old.countNote ?? "" });
  e.fx = f; stamp();
  const bare = () => { const o = { ...next }; delete o.countNote; return o; };
  let out = next;
  const fwd = (k) => { if (d > (careIso(old[k]) || "")) out = { ...out, [k]: d }; };
  if (ev === "Misted & Fed") fwd("last_care"); else if (ev === "Protein") fwd("protein"); else if (ev === "Calcium") fwd("calcium");
  else if (ev === "Count Update" && q !== "" && !preAdded({ event: ev, date: d }, old.added)) {
    out = nq != null ? { ...bare(), count: nq, ...(/^[\d,]+$/.test(q) ? {} : { countNote: q }) } : { ...bare(), count: q, countNote: q };
    // backdated: the bin's count-changing entries after it still count on top (opts.log: the log's todo items; a Count
    // dated Dec 20 of 120 with a Split of 10 on Dec 24 leaves 110), and the bin's baseline is that count at its date
    const later = Array.isArray(opts.log) ? IsoLogic.ents(opts.log, sp).filter((x) => CNT_EV.includes(x.d.event) && evSk(x.d) > sortKey && !preAdded(x.d, old.added)) : [];
    if (later.length) {
      const c0 = countParse(q), c = later.reduce((a, x) => IsoLogic.step(a, x.d), { n: c0.n, text: c0.n == null ? c0.text : "" });
      out = { ...bare(), countBase: { n: c0.n, text: c0.n == null ? c0.text : "", at: sortKey, seen: [id] } };
      if (c.n != null) out.count = c.n; else { out.count = c.text; out.countNote = c.text; }
    }
  }
  else if (["Sold", "Traded", "Loss"].includes(ev) && /^\d+$/.test(q) && have != null) out = { ...bare(), count: Math.max(0, have - +q) };
  else if (buy) out = { ...bare(), count: (have != null ? have : 0) + +q };
  else if (["Split In", "Arrived"].includes(ev) && /^\d+$/.test(q)) out = { ...bare(), count: (have != null ? have : 0) + +q };
  else if (ev === "Split" && /^\d+$/.test(q) && have != null) out = { ...bare(), count: Math.max(0, have - +q) };
  else if (ev === "Mancae Spotted") fwd("mancae");
  else if (ev === "Litter / Substrate Top-Up") fwd("topup");
  else if (ev === "Mold / Mites") out = { ...out, problem: `${said}${n ? `: ${n}` : ""}` };
  else if (ev === "Problem Cleared") out = { ...out, problem: "" };
  const status = ev === "Misted & Fed" && d >= weekStartOf(today) ? "completed" : bin.status;
  // a bin it changed is stamped too
  if (JSON.stringify(out) !== JSON.stringify(old)) out = { ...out, updated: now, v: out.v || 1 };
  return { ok: true, entry: e, summary, next: out, status };
};

// a bin's name needs a letter (R6: "🐛", "½" or "0" names no colony; the log files entries by the name). → "" or the refusal
const binNameErr = (name) => (/\p{L}/u.test(String(name == null ? "" : name)) ? "" : "A Bin Name Needs A Letter, Like Dairy Cow B");
// ---------- Restore From A Backup (R6): a value no form or isoLog would take is never stored ----------
// list: "tanks" (bins) | "log" | "supplies"; d: the record. → [{k, said}] each value that can't be right ("Count -40",
// "Date 2099-01-01"). Old text the forms can't read but that isn't wrong ("lots", "12.99 each", "Dec 7") passes: D9 keeps it.
// Bins keep everything else (the bad values are left out); a log entry or supply with any is left out whole.
const restoreJunk = (list, d, today = todayStr()) => {
  const o = d && typeof d === "object" ? d : {}, out = [], bad = (k, said) => out.push({ k, said });
  const show = (v) => { const t = String(v).trim(); return t.length > 24 ? `${t.slice(0, 24)}…` : t; };
  const neg = (v) => (typeof v === "number" && v < 0) || (typeof v === "string" && /^\s*(\$\s*)?-\s*\d/.test(v));
  const has = (v) => v != null && v !== "";
  // (R7: "1e3", "0x10", "Infinity" are numbers to JavaScript but no form takes them: never read as $1,000)
  const oddNum = (v) => typeof v === "string" && /^\s*\$?\s*([+-]?(\d+\.?\d*|\.\d+)e[+-]?\d+|[+-]?0[xob][\da-f]+|[+-]?infinity|nan)\s*$/i.test(v);
  // a whole number from 0 to max (a How Many, a count); text with no number ("lots") passes
  const qtyBad = (v, max = 100000) => has(v) && (neg(v) || oddNum(v) || (typeof v === "number" && !Number.isFinite(v)) || (countParse(v).n != null && countParse(v).n > max));
  const moneyBad = (v) => has(v) && (neg(v) || oddNum(v) || (typeof v === "number" && !Number.isFinite(v)) || (priceOf(v) != null && priceOf(v) > 1000000));
  // a date: an impossible one ("2026-02-30") or one ahead of today (2099) can't be right; text that isn't a date passes
  const dateBad = (v, future = false) => { if (!has(v)) return false; const t = String(v).trim(); if (badDate(t)) return true; const i = careIso(t); return !!i && !future && i > today; };
  if (list === "tanks") {
    if (qtyBad(o.count)) bad("count", `Count ${show(o.count)}`);
    // (R7) the count's baseline is a count too
    if (o.countBase != null && (!o.countBase || typeof o.countBase !== "object" || qtyBad(o.countBase.n))) bad("countBase", `Count ${show(o.countBase && typeof o.countBase === "object" ? o.countBase.n : o.countBase)}`);
    if (qtyBad(o.starterSize)) bad("starterSize", `Starter Size ${show(o.starterSize)}`);
    if (moneyBad(o.starterPrice)) bad("starterPrice", `Starter Price ${show(o.starterPrice)}`);
    for (const [k, w] of [["added", "Added"], ["last_care", "Misted & Fed"], ["protein", "Protein"], ["calcium", "Calcium"], ["mancae", "Mancae Spotted"], ["topup", "Top-Up"]]) if (dateBad(o[k])) bad(k, `${w} ${show(o[k])}`);
    if (o.every && typeof o.every === "object") for (const k of Object.keys(SCHED_DEF)) { const v = o.every[k]; if (has(v) && (neg(v) || (everyRaw(o, k) != null && everyRaw(o, k) > 3650))) bad(`every.${k}`, `Every ${show(v)} Days`); }
    if (o.tgt != null) {
      const t = o.tgt && typeof o.tgt === "object" ? o.tgt : null;
      if (!t) bad("tgt", `Care Targets ${show(o.tgt)}`);
      else {
        if (has(t.moist) && !moistOf(t.moist)) bad("tgt.moist", `Moisture ${show(t.moist)}`);
        if (t.t != null && !tgtRange({ tgt: { t: t.t } })) bad("tgt.t", `Temperature ${show(Array.isArray(t.t) ? t.t.join("-") : t.t)}`);
      }
    }
    if (o.quarantine != null) {
      const q = o.quarantine && typeof o.quarantine === "object" ? o.quarantine : null;
      if (!q || dateBad(q.since) || qtyBad(q.days, 3650)) bad("quarantine", `Quarantine ${q ? `Since ${show(q.since)} For ${show(q.days)} Days` : show(o.quarantine)}`);
    }
    if (o.sell != null) {
      const sl = o.sell && typeof o.sell === "object" ? o.sell : null;
      if (!sl) bad("sell", `Available List ${show(o.sell)}`);
      else {
        if (has(sl.size) && (qtyBad(sl.size) || countParse(sl.size).n == null || countParse(sl.size).n < 1)) bad("sell.size", `Starter Size ${show(sl.size)}`);
        if (has(sl.price) && (moneyBad(sl.price) || priceOf(sl.price) == null)) bad("sell.price", `Available List Price ${show(sl.price)}`);
      }
    }
    if (o.kind != null && o.kind !== "springtail" && o.kind !== "isopod" && o.kind !== "") bad("kind", `Kind ${show(o.kind)}`);
    if (o.mixed != null && typeof o.mixed !== "boolean") bad("mixed", `Mixed ${show(o.mixed)}`);
  } else if (list === "log" && o.type === "event") {
    const evn = evOf(o.event, true) || o.event, max = evn === "Treatment" ? 3650 : 100000;
    if (qtyBad(o.qty, max)) bad("qty", `How Many ${show(o.qty)}`);
    if (moneyBad(o.price)) bad("price", `Price ${show(o.price)}`);
    if (moneyBad(o.fee)) bad("fee", `Fees ${show(o.fee)}`);
    if (dateBad(o.date)) bad("date", `Date ${show(o.date)}`);
    // (R7) an event in another case or with outer spaces, "sold ", is that event: put right, the entry kept. One no form
    // offers is kept as it is: older data has "Misted" / "Fed" lines (the upgrade fixtures: hundreds), history that moves
    // nothing; isoLog refuses new ones
    // (R8: except one that moves a count or money, "sold 5", "loss 3", "bought 10": on the phone it came from it moved
    // nothing, so put right it would change Money now and the count at the next recount without a word. It stays history
    // as written (hist), and the Restore sheet says so)
    if (has(o.event) && evOf(o.event, true) && evOf(o.event, true) !== o.event) out.push(CNT_EV.includes(evOf(o.event, true)) ? { k: "event", said: "", part: true, fix: true, hist: evOf(o.event, true) } : { k: "event", said: "", part: true, fix: true, to: evOf(o.event, true) });
    // the parts a form adds later are checked as their forms check them; a bad one leaves out only that part (part: the entry
    // is kept): a sale's DOA report (Arrived Dead no more than the sale, a refund 0 to the sale's price, not dated ahead),
    // its shipping (not dated ahead, tracking 60 characters like the box), an arrived order's Alive / DOA (no more than ordered)
    const sq = qtyOf(o.qty), sp = priceOf(o.price) || 0, part = (k, said) => out.push({ k, said, part: true });
    if (evn !== "Bought" && o.doa != null) {
      const r = o.doa && typeof o.doa === "object" ? o.doa : null, n = r ? countParse(r.n).n : null;
      if (!r || (has(r.n) && (neg(r.n) || n == null || (sq != null && n > sq))) || neg(r.refund) || moneyBad(r.refund) || (has(r.refund) && priceOf(r.refund) == null) || (sp > 0 && priceOf(r.refund) > sp) || dateBad(r.date) || (r.note != null && String(r.note).length > 200)) part("doa", `DOA Report ${r ? `${show(r.n ?? "")} Dead${has(r.refund) ? `, Refund ${show(r.refund)}` : ""}${has(r.date) ? `, ${show(r.date)}` : ""}` : show(o.doa)}`);
    }
    if (o.ship != null) {
      const h = o.ship && typeof o.ship === "object" ? o.ship : null;
      if (!h || dateBad(h.date) || (h.track != null && String(h.track).length > 60) || (h.carrier != null && String(h.carrier).length > 40)) part("ship", `Shipping ${h ? [h.date ? show(h.date) : "", h.track != null && String(h.track).length > 60 ? `Tracking ${String(h.track).length} Characters` : ""].filter(Boolean).join(", ") : show(o.ship)}`);
    }
    if (evn === "Bought") {
      const al = countParse(o.alive).n, dd = countParse(o.doa).n;
      if (has(o.alive) && (neg(o.alive) || al == null || (sq != null && al > sq))) part("alive", `Arrived Alive ${show(o.alive)}`);
      if (has(o.doa) && (neg(o.doa) || dd == null || (sq != null && dd > sq))) part("doa", `Dead On Arrival ${show(o.doa)}`);
      if (sq != null && al != null && dd != null && al + dd > sq && !out.some((x) => x.k === "alive" || x.k === "doa")) part("alive", `Arrived ${al} Alive + ${dd} Dead Of ${sq}`);
      if (has(o.arrived) && dateBad(o.arrived)) part("arrived", `Arrived ${show(o.arrived)}`);
    }
  } else if (list === "supplies") {
    if (has(o.qty) && (neg(o.qty) || (typeof o.qty === "number" && !(o.qty <= 100000)))) bad("qty", `On Hand ${show(o.qty)}`);
    if (has(o.low) && (neg(o.low) || (typeof o.low === "number" && !(o.low <= 100000)))) bad("low", `Low At ${show(o.low)}`);
    if (dateBad(o.expires, true)) bad("expires", `Expires ${show(o.expires)}`);
    if (dateBad(o.prepared)) bad("prepared", `Prepared ${show(o.prepared)}`);
  }
  return out;
};
// a bin with its bad values left out (restoreJunk's keys; "every.mist" drops one schedule, "tgt.t" the range only)
const restoreFix = (d, junk) => {
  const n = { ...d };
  for (const { k, to } of junk) {
    if (k === "event") { if (to) n.event = to; continue; }
    const [a, b] = k.split(".");
    if (b && n[a] && typeof n[a] === "object") { n[a] = { ...n[a] }; delete n[a][b]; if (!Object.keys(n[a]).length) delete n[a]; }
    else { delete n[a]; if (a === "count") { delete n.countNote; delete n.countBase; } if (a === "alive" || (a === "doa" && evOf(n.event) === "Bought")) { delete n.alive; delete n.doa; } }
  }
  return n;
};

// ---------- one line per bin (Keep Lines Pure) ----------
// a Line / Generation box, or the "(…)" part of a name, that holds two lines: "A x B", "AxB", "A/B", "A+B", "A & B", "A, B",
// "A; B", "A | B", "A ✕ B", "A and B", "A or B", "A with B", "A plus B", "A vs B", "Hybrid", "Mixed Lines", "Crossed"
const twoLines = (t) => { const s = String(t || ""); return /\s(x|×|✕|\+|&|\/|and|or|with|plus|vs\.?|versus)\s|[,/&×✕+;|]|\b(hybrid|mixed|mix|cross(ed)?)\b/i.test(s) || /\b[A-Z\d]x[A-Z\d]\b/.test(s); };
// a whole bin name: its "(…)" part as above, and two names in the name itself ("Dairy Cow x Rubber Ducky", "A / B",
// "Rubber Ducky; Zebra", "Mixed Isopods", "Cubaris Mix"); a morph name with "+" or "Plus" in it ("T+ Albino") is fine
const twoNames = (n) => {
  const t = String(n || ""), m = t.replace(/\s*#\d+$/, "").match(/\(([^)]*)\)\s*$/);
  return (m ? twoLines(m[1]) : false) || /\s(x|×|✕|or|vs\.?|versus)\s|[×✕;|]|\S\s*\/\s*\S|\b(hybrid|mixed|mix|cross(ed)?)\b/i.test(t.replace(/\(([^)]*)\)\s*$/, ""))
    || /\b[A-Z\d]x[A-Z\d]\b/.test(t);
};
// a bin name's parts: "Dairy Cow (Line B) #3" → base "Dairy Cow (Line B)", species "Dairy Cow", line "Line B". The "(2)" a
// sync adds to a name ("Colony 3 (2)") is part of the name, never a Line
const baseName = (n) => String(n || "").replace(/\s*#\d+$/, "").trim();
const nameLine = (n) => { const m = baseName(n).match(/\(([^)]*)\)\s*$/); return m && !/^\s*\d+\s*$/.test(m[1]) ? m[1].trim() : ""; };
const speciesPart = (n) => (nameLine(n) ? baseName(n).replace(/\s*\([^)]*\)\s*$/, "").trim() : baseName(n)) || String(n || "");
const lineKey = (t) => String(t || "").trim().toLowerCase().replace(/^line\s+/, "").replace(/\s+/g, " ");
// the scientific name in a care card's name ("Dairy Cow (Porcellio laevis)" → "porcellio laevis")
const sciOf = (care) => { const m = String((care && typeof care === "object" && care.name) || "").match(/\b([A-Z][a-z]{2,}) ([a-z]{3,})\b/); return m ? `${m[1]} ${m[2]}`.toLowerCase() : ""; };

// ---------- what a bin may take in (Purchase, isoLog's Bought, a split's new bin) ----------
// words of a What or a name: lower case, letters and digits only, "Duckies" → "ducky", "Cows" → "cow"
const nameWords = (t) => String(t == null ? "" : t).toLowerCase().replace(/mixed sizes?/g, " ").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean)
  .map((w) => (w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
// words that name no species, morph or line ("Starter Culture", "10 Adults", "Restock", "Breeding Group Of Juvies")
const PLAIN_WORDS = ["isopod", "springtail", "starter", "culture", "colony", "restock", "more", "extra", "adult", "juvenile", "juvy", "juv", "mancae", "manca",
  "baby", "young", "breeder", "breeding", "group", "sub", "subadult", "size", "add", "on", "addon", "the", "of", "from", "for", "pack", "lot", "count", "ct",
  "pc", "piece", "live", "new", "sp", "spp", "bin", "tub", "box", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
// a bin's own words: its name (no "#n"), Line, Generation, care card name and guide id
const ownWords = (binName, d) => {
  const o = d && typeof d === "object" ? d : {}, line = String(o.line || nameLine(binName) || "").trim();
  const care = o.care && typeof o.care === "object" ? o.care.name : "";
  const w = new Set([baseName(binName), line, o.gen, care, typeof o.guide === "string" ? o.guide.replace(/-/g, " ") : ""].flatMap(nameWords));
  if (line) w.add("line");
  return w;
};
// Purchase into a bin, and isoLog's Bought (Stephen, 26 Dec 2026: two lines or two species never share a bin): the What is
// the bin's own species / morph / line (case, plurals and spacing ignored) or names none at all ("Starter Culture"). Any
// other word ("Orange Dairy Cow", "Dairy Cow Line B", "Dairy Cow F2" into a bin with no Generation, "Cubaris"), or the
// name of another bin (others: the other bins' names), is refused. → {ok: true} or {ok: false, word}
const buyCheck = (binName, d, what, others = []) => {
  const w = String(what == null ? "" : what).trim();
  if (!w) return { ok: true };
  const fold = (x) => nameWords(baseName(x)).join(" ");
  const other = (others || []).find((n) => n !== binName && fold(n) && (fold(n) === fold(w) || fold(speciesPart(n)) === fold(w)) && fold(speciesPart(n)) !== fold(speciesPart(binName)));
  if (other) return { ok: false, word: w, other };
  const own = ownWords(binName, d), named = nameWords(w).filter((x) => !PLAIN_WORDS.includes(x) && !/^\d+$/.test(x)), bad = named.find((x) => !own.has(x));
  if (bad) return { ok: false, word: bad };
  // a bin with a Line: a What that names the species names the line too ("Dairy Cow Line A"; "Restock" names neither)
  const line = String((d && d.line) || nameLine(binName) || "").trim(), lw = nameWords(line).filter((x) => x !== "line");
  if (named.length && lw.length && !lw.every((x) => named.includes(x))) return { ok: false, line };
  return { ok: true };
};
// the name of a bin a split makes (Split Into A New Bin): the source's own species and morph, with a Line, Generation, "#n"
// or plain words added ("Dairy Cow F2", "Dairy Cow (Line B)", "Dairy Cow Breeders"), never another species or morph
// ("Zebra" from Kim), and no other Line than the source's. → {ok: true} or {ok: false, word, line}
const splitNameCheck = (fromName, d, newName) => {
  const o = d && typeof d === "object" ? d : {}, t = baseName(newName);
  const nl = nameLine(t) || ((t.match(/\bline\s+([a-z0-9]+)\b/i) || [])[0] || ""), pl = String(o.line || nameLine(fromName) || "").trim();
  if (nl && pl && lineKey(nl) !== lineKey(pl)) return { ok: false, line: pl };
  const rest = (nameLine(t) ? t.replace(/\s*\([^)]*\)\s*$/, "") : t).replace(/\bline\s+[a-z0-9]+\b/gi, " ").replace(/\bf\d+\b/gi, " ");
  // (a letter or number tells two bins apart: "Dairy Cow B", "Kim 2")
  const own = ownWords(fromName, o), bad = nameWords(rest).find((x) => !own.has(x) && !PLAIN_WORDS.includes(x) && !/^(\d+|[a-z])$/.test(x));
  return bad ? { ok: false, word: bad } : { ok: true };
};
// ---------- Mixed Bin (Cleanup Crew; Stephen, 26 Dec 2026) ----------
// a bin with `mixed: true` takes any species, morph or line (Purchase, Split In, Arrived), its name is free and it has no
// Line or Generation; its animals go only into another Mixed bin (or a new bin, made Mixed). It can be turned off only while
// what came into it (Split In, Bought of isopods, Arrived) is one species, morph and line. → the kinds that came in
const isMixed = (d) => !!(d && typeof d === "object" && d.mixed === true);
const mixedKinds = (binName, logItems, bins = []) => {
  const log = (logItems || []).map((it) => parse(it && it.description)).filter((x) => x.type === "event");
  const named = (t) => nameWords(t).filter((x) => !PLAIN_WORDS.includes(x) && !/^\d+$/.test(x)).join(" ");
  const kinds = new Set();
  for (const e of log) {
    if (e.species !== binName) continue;
    if (e.event === "Bought" && isoCat(e.cat) && named(e.what)) kinds.add(named(e.what));
    else if (e.event === "Arrived") { const o = log.find((x) => x.event === "Bought" && String(x.id ?? "") === String(e.pair ?? "")); if (o && named(o.what)) kinds.add(named(o.what)); }
    else if (e.event === "Split In") {
      const h = log.find((x) => x.event === "Split" && String(x.pair ?? "") === String(e.pair ?? "") && x.species !== binName);
      if (!h) continue;
      const src = (bins || []).find((b) => b && b.summary === h.species), sd = src ? parse(src.description) : {};
      if (isMixed(sd)) { kinds.add(`* ${h.species}`); kinds.add("* mixed"); continue; } // (a Mixed bin's animals are many kinds)
      const ln = lineKey(sd.line || nameLine(h.species));
      kinds.add(`${named(speciesPart(h.species))}${ln ? ` line ${nameWords(ln).join(" ")}` : ""}`);
    }
  }
  return [...kinds].filter(Boolean);
};
// two bins hold the same species and line (what script.isopod_log checks on a Split In; the card's own line check also asks
// the guide): springtail or isopod alike; the same guide id when both have one, else the same name (no "#n", no Line), and
// no two scientific names; and the same Line (or none on both)
// (E5: two morphs can share one guide entry, "Orange Dairy Cow" and "Dairy Cow" both linked to Dairy Cow, so with one guide
// id the names must still name the same morph: a word one name has and the other hasn't is another morph, unless it is the
// guide id's or the scientific name's; plain words, "#n", a Line, a letter, a number and "F2" tell bins apart, not morphs)
const spWords = (name) => nameWords(speciesPart(name).replace(/\bline\s+[a-z0-9]+\b/gi, " ")).filter((x) => !PLAIN_WORDS.includes(x) && !/^(\d+|[a-z]|f\d+)$/.test(x));
const guideWords = (o) => (o && typeof o === "object" ? [typeof o.guide === "string" ? o.guide.replace(/-/g, " ") : "", sciOf(o.care)] : []).flatMap(nameWords);
// (Stephen, Dec 31 2026, Duet E15 #1: bins of one morph named for where they sit or what they're for, "Dairy Cow Main" /
// "Dairy Cow Backup" / "Dairy Cow Shelf 2" / "Dairy Cow Sale Stock", are one line. Only a word that names a species or
// morph makes two morphs: a word of a name the app's species guide knows (setMorphNames, from isoguide.js; the keeper's own
// species included), "Orange" in "Orange Dairy Cow". With no guide loaded (the dashboard), no word does: two bins on one
// guide entry are then one line unless their Lines differ, as before E5.)
let MORPH_W = null;
const setMorphNames = (names) => { const w = (Array.isArray(names) ? names : []).flatMap(nameWords).filter((x) => !PLAIN_WORDS.includes(x) && !/^(\d+|[a-z])$/.test(x)); MORPH_W = w.length ? new Set(w) : null; return MORPH_W ? MORPH_W.size : 0; };
const morphWord = (x) => !!MORPH_W && MORPH_W.has(x);
// → the words that make two names two morphs ([] = the same morph)
const morphDiff = (wa, wb, excuse) => { const a = new Set(wa), b = new Set(wb), ok = new Set(excuse || []); return [...[...a].filter((x) => !b.has(x)), ...[...b].filter((x) => !a.has(x))].filter((x) => !ok.has(x) && morphWord(x)); };
const binKey = (name, d) => { const o = d && typeof d === "object" ? d : {}; return { spring: o.kind === "springtail", guide: typeof o.guide === "string" ? o.guide : "", sci: sciOf(o.care), sp: speciesPart(name).toLowerCase().replace(/\s+/g, " "), line: lineKey(o.line || nameLine(name)), w: spWords(name), gw: guideWords(o) }; };
const sameLine = (a, b) => {
  if (a.spring !== b.spring) return false;
  if (a.guide && b.guide) { if (a.guide !== b.guide) return false; if (a.w && b.w && morphDiff(a.w, b.w, [...(a.gw || []), ...(b.gw || [])]).length) return false; }
  else if ((a.sci && b.sci && a.sci !== b.sci) || a.sp !== b.sp) return false;
  return a.line === b.line;
};

// ---------- two bins with one name (a sync): the log files entries by name, so a name is never shared ----------
// phone, ha: {tanks, log} todo items; base: the last sync's {lists: {tanks: {id: …}, log: {id: …}}} or null. A bin whose
// name on the phone is new since the last sync (a new bin, or renamed here) and that Home Assistant will have on another bin
// after the sync (a bin added there, or renamed there; a bin renamed here as well goes by its name here) is renamed on the
// phone first, "Name (2)" (the next free on both sides), with all its entries, a Split's "To …" note pointing at it and the
// bins split from it → {ops (Store ops on the phone), renamed: [[from, to]]}
const nameFold = (n) => String(n == null ? "" : n).toLowerCase().replace(/\s+/g, " ").trim();
const dupRename = (phone, ha, base) => {
  const P = (it) => { try { const d = JSON.parse(it.description || ""); return d && typeof d === "object" ? d : {}; } catch (e) { return {}; } };
  const baseRow = (list, id) => (base && base.lists && base.lists[list] && id != null && Object.prototype.hasOwnProperty.call(base.lists[list], String(id)) ? base.lists[list][String(id)] : null);
  // the name a record had at the last sync (base rows are JSON [summary, status, description]), or null
  const baseName = (id) => { const r = baseRow("tanks", id); if (r == null) return null; try { const a = JSON.parse(r); return Array.isArray(a) ? String(a[0]) : null; } catch (e) { return null; } };
  const ops = [], renamed = [], pt = (phone && phone.tanks) || [], ht = (ha && ha.tanks) || [], plog = (phone && phone.log) || [];
  const taken = new Set([...pt, ...ht].map((x) => nameFold(x.summary)));
  const phoneById = new Map(pt.map((x) => [String(P(x).id || ""), x]));
  // a Home Assistant bin's name after the sync: renamed on the phone only, the phone's name wins
  const haAfter = (h) => {
    const id = String(P(h).id || ""), p = id && phoneById.get(id), was = id ? baseName(id) : null;
    return p && was != null && p.summary !== was && h.summary === was ? p.summary : h.summary;
  };
  for (const b of pt) {
    const d = P(b), id = d.id;
    if (!id) continue;
    const was = baseName(id);
    if (was != null && was === b.summary) continue; // its name was in the last sync: nothing new here
    const other = ht.find((h) => String(P(h).id || "") !== String(id) && nameFold(haAfter(h)) === nameFold(b.summary));
    if (!other) continue;
    const from = b.summary;
    let to = ""; for (let i = 2; ; i++) { to = `${from} (${i})`; if (!taken.has(nameFold(to))) break; }
    taken.add(nameFold(to)); renamed.push([from, to]);
    const now = Date.now(), stamp = (o) => ({ ...o, updated: Math.max(now, (+o.updated || 0) + 1), v: o.v || 1 });
    ops.push({ op: "update", list: "tanks", uid: b.uid, rename: to, description: JSON.stringify(stamp(d)), status: b.status });
    const swap = (t) => String(t || "").split(` · ${from} · `).join(` · ${to} · `).replace(new RegExp(` · ${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), ` · ${to}`);
    const pairs = new Set();
    // (the phone's names are its own: every entry filed under this name here is this bin's, older ones too)
    for (const it of plog) {
      const e = P(it);
      if (e.type !== "event" || e.species !== from) continue;
      if (e.pair) pairs.add(e.pair);
      const n = { ...e, species: to }; if (n.fx && n.fx.bin === from) n.fx = { ...n.fx, bin: to };
      ops.push({ op: "update", list: "log", uid: it.uid, rename: swap(it.summary), description: JSON.stringify(stamp(n)), status: it.status });
    }
    // the other half of its splits says where they went ("To Colony 3" → "To Colony 3 (2)")
    for (const it of plog) {
      const e = P(it);
      if (e.type !== "event" || e.species === from || !e.pair || !pairs.has(e.pair)) continue;
      const note = String(e.note || "").replace(new RegExp(`^(To|From) ${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?= · |$)`), `$1 ${to}`);
      if (note !== String(e.note || "")) ops.push({ op: "update", list: "log", uid: it.uid, rename: String(it.summary).replace(new RegExp(`· (To|From) ${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?= · |$)`), `· $1 ${to}`), description: JSON.stringify(stamp({ ...e, note })), status: it.status });
    }
    for (const c of pt) { const cd = P(c); if (c !== b && cd.parent === from) ops.push({ op: "update", list: "tanks", uid: c.uid, description: JSON.stringify(stamp({ ...cd, parent: to })), status: c.status }); }
  }
  return { ops, renamed };
};

// ---------- Maintenance Days (tests 2960-2962): the keeper's care weekdays; due dates move onto them ----------
// set {days: [ISO weekdays, Mon = 1 … Sun = 7], mode: "earlier" | "closest" | "later"}; none on or all 7 on: nothing moves
const MAINT_MODES = ["earlier", "closest", "later"];
const maintNorm = (x) => {
  const o = x && typeof x === "object" ? x : {};
  const days = [...new Set((Array.isArray(o.days) ? o.days : []).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 7))].sort((a, b) => a - b);
  return { days, mode: MAINT_MODES.includes(o.mode) ? o.mode : "closest" };
};
const maintOn = (set) => { const n = maintNorm(set).days.length; return n > 0 && n < 7; };
const isoWd = (s) => ((new Date(dnum(s)).getUTCDay() + 6) % 7) + 1;
// the longest wait between two maintenance days around the week (Mon only → 7; Mon + Fri → 4)
const maintGap = (days) => { if (!days.length) return 0; let g = days[0] + 7 - days[days.length - 1]; for (let i = 1; i < days.length; i++) g = Math.max(g, days[i] - days[i - 1]); return g; };
// due: the real due date (from the day the job was last done); ctx {today, lastDone, every, exact} → "YYYY-MM-DD"
// A missed care day rolls the job forward to the first care day on or after its real due date, and it stays there; it
// turns late only once that day has passed. Odd inputs (tests 3050-3099, same in all three apps): every 0, missing or not
// a number → no gap rule; a null ctx → {}; an impossible date → returned unchanged; a lastDone / today that isn't a date is ignored.
const maintSnap = (due, set, ctx) => {
  const c = ctx && typeof ctx === "object" ? ctx : {};
  if (!realDate(due)) return due;
  const s = maintNorm(set); if (!s.days.length || s.days.length >= 7 || c.exact) return due;
  const every = (typeof c.every === "number" || typeof c.every === "string") && c.every !== "" ? Number(c.every) : NaN;
  if (every > 0 && every < maintGap(s.days)) return due; // (daily or every-few-days jobs stay exact)
  const on = (d) => s.days.includes(isoWd(d));
  let prev = due, next = due;
  for (let i = 0; i < 7 && !on(prev); i++) prev = addDays(prev, -1);
  for (let i = 0; i < 7 && !on(next); i++) next = addDays(next, 1);
  let r = s.mode === "earlier" ? prev : s.mode === "later" ? next : Math.round((dnum(due) - dnum(prev)) / DAY) <= Math.round((dnum(next) - dnum(due)) / DAY) ? prev : next;
  if (realDate(c.lastDone) && r <= c.lastDone) r = next; // never due on the day it was done, or before
  if (realDate(c.today) && r < c.today) r = next; // a passed care day rolls on to the one on or after the real date
  return r;
};
// Finding 15 (Stephen, Dec 26: keep the simple rule, show it): the gaps a job of `every` days lands at on the
// maintenance days, done each time on the day shown, from each of the days. Only when every one of them differs from
// its own interval (one day a week and an interval that isn't a multiple of 7, say) is there a note: "Lands Every 7 Days
// On Your Days" (maintLandsTxt; the same words in all three apps). Off, Keep Exact Date or every under the gap: "".
const maintLands = (every, set, exact) => {
  const ev = Number(every), s = maintNorm(set); if (exact || !(ev > 0) || !s.days.length || s.days.length >= 7 || ev < maintGap(s.days)) return null;
  const gaps = new Set(s.days.map((wd) => { const d0 = addDays("2026-01-04", wd); return Math.round((dnum(maintSnap(addDays(d0, Math.round(ev)), s, { today: d0, lastDone: d0, every: ev })) - dnum(d0)) / DAY); })); // (Jan 4 2026 is a Sunday)
  return gaps.has(Math.round(ev)) ? null : [...gaps].sort((a, b) => a - b);
};
const maintLandsTxt = (every, set, exact) => { const g = maintLands(every, set, exact); return g ? `Lands Every ${g.join(" Or ")} Days On Your Days` : ""; };
const MAINT_WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// "Mon, Fri · Closest" (or "Off")
const maintLabel = (set) => { const s = maintNorm(set); return maintOn(s) ? `${s.days.map((d) => MAINT_WD[d - 1]).join(", ")} · ${s.mode[0].toUpperCase()}${s.mode.slice(1)}` : "Off"; };

const api = { cultureWords, spWords, guideWords, morphDiff, setMorphNames, morphWord, quarBad, LOG_EVENTS, evOf, BUY_CATS, SALE_CATS, catOf, isoCat, binNameErr, restoreJunk, restoreFix, everyOf, schedEvery, SCHED_DEF, tgtRange, moistOf, MOISTS, quarOf, badComma, moneyErr, moneyNum, priceOf, qtyOf, wholeNum, wholeErr, isMixed, mixedKinds, twoLines, twoNames, baseName, nameLine, speciesPart, lineKey, sciOf, nameWords, PLAIN_WORDS, ownWords, buyCheck, splitNameCheck, binKey, sameLine, dupRename, nameFold, countParse, binCount, careIso, badDate, badDateSay, IsoLogic, DATE_EV, PROB_EV, CNT_EV, weekStartOf, binId, isoLog, evSk, maintNorm, maintOn, maintSnap, maintGap, maintLabel, maintLands, maintLandsTxt, MAINT_WD };
if (typeof module !== "undefined" && module.exports) module.exports = api;
if (root) root.IsopodLogic = api;
})(typeof window !== "undefined" ? window : null);
