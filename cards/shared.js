// Shared utilities, base class, modals, and structural CSS for Reptile, Fish, and Isopod room cards.
(() => {
if (window.ARC && window.ARC._loaded) return;
const ARC = (window.ARC = window.ARC || {});

const DISPLAY_NAMES = { frogs: "Dart Frogs", bp_jennie: "Loki" };
// display-only names for stored words: the tank group "Invert" and the Money category "Inverts" read "Invertebrates"
// (stored data unchanged; Wording Sweep, test502)
const SHOW_AS = Object.assign(Object.create(null), { Invert: "Invertebrates", Inverts: "Invertebrates" });
const showLabel = (s) => SHOW_AS[s] || s;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
const DAY = 86400000;
// dates are YYYY-MM-DD in Phoenix time (no DST, UTC-7)
// Home Assistant's scripts work in Phoenix time, so the dashboard does too. The phone app sets ARC_DEVICE_DATES
// and uses the phone's own date instead (its copy of the scripts does the same).
const deviceDates = () => typeof window !== "undefined" && !!window.ARC_DEVICE_DATES;
const todayStr = () => {
  if (deviceDates()) { const t = new Date(), p = (n) => String(n).padStart(2, "0"); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; }
  return new Date(Date.now() - 7 * 3600000).toISOString().slice(0, 10);
};
// ms at the start of a YYYY-MM-DD day, in the zone the page works in
const dayStartMs = (date) => { if (deviceDates()) { const [y, m, d] = String(date).split("-").map(Number); return new Date(y, m - 1, d).getTime(); } return dnum(date) + 7 * 3600000; };
const dnum = (s) => Date.parse(s + "T00:00:00Z");
// A bad date or a huge number of days gives null instead of throwing, so one odd record can't stop a page.
const dstr = (n) => (typeof n === "number" && isFinite(n) && Math.abs(n) <= 8.64e15 ? new Date(n).toISOString().slice(0, 10) : null);
const addDays = (s, n) => (typeof s === "string" && s ? dstr(dnum(s) + n * DAY) : null);
const daysBetween = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
const nextSat = (s) => { const d = new Date(dnum(s)); if (isNaN(d)) return null; const add = (6 - d.getUTCDay() + 7) % 7; return addDays(s, add); };
// toLocaleDateString is slow (tens of µs a call) and a long log draws the same few thousand days again and again:
// the words for a day never change, so they are remembered (dropped wholesale past 20,000 days)
const memoDay = (f) => { const m = new Map(); return (s) => { const k = typeof s === "string" ? s : null; if (k == null) return f(s); let v = m.get(k); if (v === undefined) { if (m.size > 20000) m.clear(); v = f(s); m.set(k, v); } return v; }; };
const pretty = memoDay((s) => { if (!s) return "—"; const d = new Date(dnum(s)); return isNaN(d) ? "—" : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }); });
const prettyShort = memoDay((s) => { if (!s) return ""; const d = new Date(dnum(s)); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); });
// with the year ("Feb 2, 2025"; wd: "Fri, Mar 8, 2024"): for dates outside this year
const prettyY = (s, wd) => { if (!s) return ""; const d = new Date(dnum(s)); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { ...(wd ? { weekday: "short" } : {}), month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }); };
const prettyIn = (s, wd) => (s && String(s).slice(0, 4) !== todayStr().slice(0, 4) ? prettyY(s, wd) : wd ? pretty(s) : prettyShort(s));
// a script's note in toast wording: ISO dates in screen format; "Count Left As Is: Counted <date>" is "Count Left As Is (Counted <date>)"
const noteTxt = (n) => String(n == null ? "" : n)
  .replace(/Count Left As Is: Counted (\d{4}-\d{2}-\d{2})/g, "Count Left As Is (Counted $1)")
  .replace(/\d{4}-\d{2}-\d{2}/g, (m) => (realDate(m) ? pretty(m) : m));
// "Dec 20 – Dec 26"; with the year on both ends only when the two dates are in different years
const prettyRange = (a, b) => {
  if (!a || !b || a === b) return prettyShort(a || b);
  if (String(a).slice(0, 4) === String(b).slice(0, 4)) return `${prettyShort(a)} – ${prettyShort(b)}`;
  const y = (s) => `${prettyShort(s)}, ${String(s).slice(0, 4)}`;
  return `${y(a)} – ${y(b)}`;
};
// ---- matching typed names against names already saved ----
// nameKey: the name with case, punctuation, spacing and plurals taken out ("Cherry  Shrimps" = "cherry shrimp").
// Letters and digits of any script count (ネオン and グッピー differ); a name of only symbols or emoji keys as itself.
// (pure, and called for the same few hundred names thousands of times per draw with a long log: answers are kept, at most
// 20,000 of them before starting over; test1932)
const memo1 = (f) => { let m = new Map(); return (x) => { let v = m.get(x); if (v === undefined && !m.has(x)) { v = f(x); if (m.size >= 20000) m = new Map(); m.set(x, v); } return v; }; };
const nameKey = (n) => (typeof n === "string" ? nameKeyM(n) : nameKey0(n));
const nameKey0 = (n) => {
  const raw = String(n == null ? "" : n).toLowerCase();
  const k = raw.replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w)).join(" ");
  return k || raw.replace(/\s+/g, " ").trim();
};
const nameKeyM = memo1(nameKey0);
// longest name a form takes (the phone's import and sync keep the same 200, store.js NAME_MAX)
const NAME_LEN = 200;
const editDist = (a, b) => {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
};
// nameMatch(typed, names) → { same } when it is one of them written differently, { near } when it is probably a typo
// or a shorter / longer way of saying one of them, {} when it looks new.
const nameMatch = (typed, names) => {
  const k = nameKey(typed);
  if (!k) return {};
  const base = (n) => nameKey(String(n).split(" (")[0]);
  const same = names.find((n) => nameKey(n) === k) || names.find((n) => base(n) === k);
  if (same != null) return { same };
  const kw = k.split(" "), kws = new Set(kw);
  let best = null, bestD = 99;
  for (const n of names) {
    const nk = nameKey(n), nw = nk.split(" "), nws = new Set(nw);
    if (!nk) continue;
    const sub = kw.every((w) => nws.has(w)) || nw.every((w) => kws.has(w));
    const lim = Math.max(k.length, nk.length) >= 8 ? 2 : 1;
    // the distance is at least the difference in length, and a typo check on very long text (a pasted paragraph) is
    // pointless and slow (length × length): skip both
    const d = sub ? 0.5 : Math.abs(k.length - nk.length) > lim || Math.min(k.length, nk.length) > NAME_LEN ? 99 : editDist(k, nk);
    if ((sub || d <= lim) && d < bestD) { best = n; bestD = d; }
  }
  return best != null ? { near: best } : {};
};
const ago = (s) => { if (!s) return ""; const n = daysBetween(s, todayStr()); if (isNaN(n)) return ""; return n === 0 ? "today" : n === 1 ? "yesterday" : n === -1 ? "tomorrow" : n < 0 ? `in ${-n}d` : `${n}d ago`; };
// ---- one set of rules for numbers and dates typed into a form ----
// realDate: a YYYY-MM-DD string that is a day on the calendar.
const realDate0 = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && dstr(dnum(x)) === x;
const realDateM = memo1(realDate0);
const realDate = (x) => typeof x === "string" && realDateM(x);
// readNum(text, kind, label) → { v } (null when blank) or { err } (the toast to show). Nothing is cut or rounded silently.
//   count: whole 0..100000 · pct: whole 1..100 · days: whole 0..3650 · money: 0..1000000, up to 2 decimals
//   amount: 0..1000000, up to 3 decimals · value: 0..1000000
// Money takes a leading "$", percent a trailing "%"; "5." and ".5" are read as 5 and 0.5 wherever decimals are allowed.
// Thousands commas in the right places are fine ("1,250", "$1,250.50"); "7,2" is not. Whole-number kinds take digits (and "12.0").
const NUM_RULES = { count: { whole: true, min: 0, max: 100000 }, pct: { whole: true, min: 1, max: 100 }, days: { whole: true, min: 0, max: 3650 }, days1: { whole: true, min: 1, max: 3650 }, money: { min: 0, max: 1000000, dec: 2 }, amount: { min: 0, max: 1000000, dec: 3 }, value: { min: 0, max: 1000000 },
  // more than 0 (a dose, feed or treatment amount, an Expense's How Many): the refusal names the real range (R6)
  pos: { min: 0, gt: true, max: 1000000, dec: 3 }, count1: { whole: true, min: 1, max: 100000 },
  // any size, for a box whose own limits are checked after (a water test's kit range, a top off's tank size)
  big: { min: 0, max: Number.MAX_SAFE_INTEGER } };
const COMMA_ERR = "⚠️ Use A Period For Decimals (3.5)";
const readNum = (text, kind, label) => {
  const R = NUM_RULES[kind] || NUM_RULES.value;
  let s = String(text == null ? "" : text).trim();
  if (s === "") return { v: null };
  if (/^-\s*\$?\s*[\d.,]*[1-9][\d.,]*%?$/.test(s)) return { err: `⚠️ ${label} Can't Be Negative` }; // "-5", "-1,000", "-$5" (not "-0")
  if (kind === "money") s = s.replace(/^\$\s*/, "");
  if (kind === "pct") s = s.replace(/\s*%$/, "");
  // an amount (a dose, 3 decimals allowed) written "1,250" could be 1250 or a comma-decimal phone's 1.25: ask, don't guess
  // (a price can't have 3 decimals, and a water value that size, TDS 1,200, is thousands)
  const ask = (a, b) => ({ err: `⚠️ ${label} ${text.trim()}: Write ${a} Or ${b}` });
  // commas, the same rule in every app (Stephen, 26 Dec 2026): a comma before exactly three digits is a thousands
  // separator ("1,250" = 1250, "1,250.50" = 1250.5); any other comma is refused, never read as "3,5" = 35 or 3.5
  if (/^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, "");
  else if (s.includes(",")) return { err: COMMA_ERR };
  // a whole number written "1.000" is a thousand in much of Europe and 1 in the US: ask ("12.0", "1.00" are fine)
  if (R.whole && /^[1-9]\d{0,2}\.000$/.test(s)) return ask(s.replace(".", ""), s.split(".")[0]);
  if (R.whole && /^\d+\.0+$/.test(s)) s = s.replace(/\.0+$/, "");
  const range = `${R.min.toLocaleString("en-US")} To ${R.max.toLocaleString("en-US")}`;
  // a fraction where a number with decimals is asked ("1/2", "1/16", "1 1/2", "1-1/2" tsp): its value, to 4 decimals
  // (s-planted: "1/2" tsp refused twice; test5935). Never in a whole-number or money box.
  const fr = !R.whole && kind !== "money" ? /^(?:(\d+)[\s-]+)?(\d+)\s*\/\s*(\d+)$/.exec(s) : null;
  if (fr && !(+fr[3] > 0)) return { err: `⚠️ ${label} Must Be A Number` };
  // how many decimals a box keeps: its limit, and one more under 0.1 in a 3-decimal box, as the cards show amounts
  // (fmtNum: "1/16" tsp is 0.0625, E3 #10). A fraction is kept to that many, so the value the app shows can be typed back
  // in ("1/3" saves 0.333, not 0.3333 that the same box refused), and one too small for it is refused, never saved as 0
  // (Duet E10 #9)
  const places = (v) => (R.dec == null ? 4 : R.dec === 3 && Math.abs(v) < 0.1 ? 4 : R.dec);
  if (fr) {
    const fv = (+fr[1] || 0) + +fr[2] / +fr[3], p10 = 10 ** places(fv), rv = Math.round(fv * p10) / p10;
    if (fv > 0 && rv === 0) return { err: `⚠️ ${label} Is Too Small To Save: The Smallest Is ${1 / p10}` };
    s = String(rv);
  }
  if (R.whole) {
    if (!/^\d+$/.test(s)) return { err: `⚠️ ${label} Must Be A Whole Number` };
  } else if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return { err: `⚠️ ${label} Must Be A Number` };
  else if (!fr && R.dec != null && (s.split(".")[1] || "").length > places(+s)) return { err: `⚠️ ${label} Can Have Up To ${R.dec} Decimals${R.dec === 3 ? " (4 Under 0.1)" : ""}` };
  const v = +s;
  if (R.gt && !(v > R.min && v <= R.max)) return { err: `⚠️ ${label} Must Be More Than 0, Up To ${R.max.toLocaleString("en-US")}` };
  if (!(v >= R.min && v <= R.max)) return { err: `⚠️ ${label} Must Be ${range}` };
  return { v };
};
// ---- competing inputs (D9, Stephen 27 Dec 2026): two boxes that give the same thing two ways ("Change %" or "Amount",
// "Gallons" or "Size In Inches") never both hold a value. oneOf(boxes, keep): typing in one clears the others (keep(box) is
// called for each box it clears, so a form that remembers what's typed forgets it too); the result says which one it
// used. Register every such group in EITHER (test3176 fails on an "Or …" box that isn't listed).
const oneOf = (boxes, keep) => {
  const els = boxes.filter(Boolean);
  els.forEach((el) => el.addEventListener("input", () => {
    if (!String(el.value).trim()) return;
    els.forEach((o) => { if (o !== el && o.value !== "") { o.value = ""; if (keep) keep(o); } });
  }));
  return els;
};
// every group, by box ids: the calculators' Water Change, the Stocking Planner's size. (Deliberately not groups: Top Off
// In / Gal is one box with a unit picker; Room Equipment's "Or After (Gallons)" is whichever comes first, both kept.)
const EITHER = [["cx_wcpct", "cx_wcamt"], ["plngal", "plndl", "plndw", "plndh"], ["le_gal", "le_in"]];
// ---- values saved by older versions or the Home Assistant chat, read as what they plainly say (Stephen, 26 Dec 2026) ----
// oldNum(v, kind) → a number, or null when it can't be read (the record keeps it as it was). "30%", "$12", "78°F",
// "12 adults", "~20", "<5" (5), "7.2-7.4" (the middle, 7.3), "1,250.50"; "3,5", "0x10", "1e3", "12/26", "abc" → null.
// kind "temp": a value in °C ("25 C", "25°C") is made °F, as everything is stored.
const OLD_N = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)";
const OLD_RE = new RegExp(`^(-)?\\s*\\$?\\s*${OLD_N}(?:\\s*(?:-|–|to)\\s*\\$?\\s*${OLD_N})?\\s*([a-z°%"'.\\s]*)$`, "i");
const oldNum = (v, kind) => {
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const s = v.trim().replace(/^(about|approx\.?|around|~|≈|<=?|>=?|≤|≥)\s*/i, "");
  const m = OLD_RE.exec(s);
  if (!m || (m[1] && m[3])) return null; // (no negative ranges)
  const n = (x) => +x.replace(/,/g, "");
  let r = m[3] != null ? (n(m[2]) + n(m[3])) / 2 : n(m[2]);
  if (m[1]) r = -r;
  if (kind === "temp" && /^°?\s*c(elsius)?$/i.test(m[4].trim())) r = r * 9 / 5 + 32;
  return isFinite(r) ? +r.toFixed(4) : null;
};
// oldDate(v) → "YYYY-MM-DD", or "" when it can't be read: "2026-12-5", "2026/12/05", "12/19/2026", "12/19/26",
// "2026-12-18T10:00:00", "Dec 18, 2026", "18 December 2026"
const MON3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const oldDate = (v) => {
  if (typeof v !== "string") return "";
  const s = v.trim();
  if (realDate(s)) return s;
  const mk = (y, mo, d) => { const x = `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`; return realDate(x) ? x : ""; };
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ]\d{1,2}:\d{2}.*)?$/.exec(s);
  if (m) return mk(m[1], m[2], m[3]);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(s);
  if (m) return mk(m[3].length === 2 ? `20${m[3]}` : m[3], m[1], m[2]);
  m = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i.exec(s);
  if (m && MON3.includes(m[1].toLowerCase())) return mk(m[3], MON3.indexOf(m[1].toLowerCase()) + 1, m[2]);
  m = /^(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})$/i.exec(s);
  if (m && MON3.includes(m[2].toLowerCase())) return mk(m[3], MON3.indexOf(m[2].toLowerCase()) + 1, m[1]);
  return "";
};
// readDate(text, opts) → { v } ("" when blank and not required) or { err }. Not before 1990-01-01 and not after tomorrow
// (opts.future: an expiry date, any day up to 2100; opts.min / opts.max: other limits, e.g. a tank's start date).
const readDate = (text, opts = {}) => {
  const s = String(text == null ? "" : text).trim(), label = opts.label || "Date";
  if (s === "") return opts.required ? { err: "⚠️ Pick A Date" } : { v: "" };
  if (!realDate(s)) return { err: `⚠️ That ${label} Is Not A Real Date` };
  const min = opts.min || "1990-01-01";
  if (s < min) return { err: `⚠️ That ${label} Is Before ${min.slice(0, 4)}` };
  // (a limit of today: "Is In The Future"; one further ahead, such as a start date: "Is Too Far Ahead")
  if (opts.max) { if (s > opts.max) return { err: `⚠️ That ${label} ${opts.max <= todayStr() ? "Is In The Future" : "Is Too Far Ahead"}` }; }
  else if (opts.future ? s > "2100-12-31" : s > addDays(todayStr(), 1)) return { err: opts.future ? `⚠️ That ${label} Is Too Far Ahead` : `⚠️ That ${label} Is In The Future` };
  return { v: s };
};
// on screen: $1,234.50 / $12 (stored summaries are written without commas)
const fmtMoney = (n) => { const [i, f] = (+n || 0).toFixed(2).replace(/\.00$/, "").split("."); return `$${i.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${f ? `.${f}` : ""}`; };
const g2oz = (g) => (g / 28.3495).toFixed(g < 100 ? 2 : 1);
const fmtG = (g) => g == null || g === "" ? "" : `${+(+g).toFixed(1)} g (${g2oz(+g)} oz)`;

// Enclosure targets come from sensor.reptile_habitat_data (HA's single source, also read by the phone widget,
// morning summary and nightly trend check). Its `targets` attribute is {"<key>": [on, off, tDayLo, tDayHi,
// rhDayLo, rhDayHi, tNightLo, tNightHi, rhNightLo, rhNightHi, daysBetweenMeals]}; the old sensor.habitat_targets
// (same object as JSON in its state, 10 numbers) is the fallback. The first 2 hours after lights on and after
// lights off are ramp hours, when the day and night ranges are combined. An animal's own `tgt` is the last fallback.
const HABITAT_SENSOR = "sensor.reptile_habitat_data";
const HABITAT_SENSOR_OLD = "sensor.habitat_targets";
const HABITAT_KEYS = { gtp: "snakey", carpet: "betty", bp_jennie: "loki", cham: "kyle", frogs: "frogs" };
const habitatAll = (hass) => {
  const st = hass.states[HABITAT_SENSOR];
  const at = st && st.attributes && st.attributes.targets;
  if (at && typeof at === "object") return at;
  const old = hass.states[HABITAT_SENSOR_OLD];
  if (!old) return null;
  try { return JSON.parse(old.state); } catch (e) { return null; }
};
const habitatTgt = (hass, key) => {
  if (!key || !hass || !hass.states) return null;
  const all = habitatAll(hass);
  if (!all || typeof all !== "object") return null;
  const k = String(key).toLowerCase();
  const a = all[HABITAT_KEYS[k] || k] || all[k];
  if (!Array.isArray(a) || a.length < 10 || a.slice(0, 10).some((x) => typeof x !== "number")) return null;
  return { dayStart: a[0], dayEnd: a[1], tDay: [a[2], a[3]], rhDay: [a[4], a[5]], tNight: [a[6], a[7]], rhNight: [a[8], a[9]], ramp: true, src: "habitat" };
};
const resolveTgt = (hass, { tgt, sensorId, id } = {}) => habitatTgt(hass, sensorId) || habitatTgt(hass, id) || tgt || null;
// (a side saved as text, ["80°F", "85"], is read as numbers first, as readSensor reads it)
const spanRange = (a, b) => { const n = (r) => (Array.isArray(r) && r.length === 2 && oldNum(r[0]) != null && oldNum(r[1]) != null ? [oldNum(r[0]), oldNum(r[1])] : null), x = n(a), y = n(b); return x && y ? [Math.min(x[0], y[0]), Math.max(x[1], y[1])] : x || y || a || b; };
// (no Lights On / Off on the record: 7 AM to 7 PM, a side with no range of its own using the other's, as Corkbark's
// Govee, Home Assistant link, reading form and Log It do; Stephen, Jan 1 2027, test7004)
const targetsAt = (tg, hr) => {
  if (!tg) return { day: true, tr: undefined, hrng: undefined };
  const hrOk = (v) => typeof v === "number" && Number.isFinite(v);
  if (!hrOk(tg.dayStart) || !hrOk(tg.dayEnd)) {
    if (!tg.tNight && !tg.rhNight) return { day: true, tr: tg.tDay, hrng: tg.rhDay };
    tg = { ...tg, dayStart: 7, dayEnd: 19, tDay: tg.tDay || tg.tNight, tNight: tg.tNight || tg.tDay, rhDay: tg.rhDay || tg.rhNight, rhNight: tg.rhNight || tg.rhDay };
  }
  const day = hr >= tg.dayStart && hr < tg.dayEnd;
  // (the 2 hours after lights on and off are ramp hours, the day and night ranges combined, for a record's own targets too:
  // as Corkbark's rangesAt, so the app and the dashboard agree)
  const ramp = (hr >= tg.dayStart && hr < tg.dayStart + 2) || (hr >= tg.dayEnd && hr < tg.dayEnd + 2);
  if (ramp) return { day, ramp, tr: spanRange(tg.tDay, tg.tNight), hrng: spanRange(tg.rhDay, tg.rhNight) };
  return { day, tr: day ? tg.tDay : tg.tNight, hrng: day ? tg.rhDay : tg.rhNight };
};

const readSensor = (hass, { haTemp, haRh, tgt, sensorId, id } = {}) => {
  if ((!haTemp && !haRh) || !hass || !hass.states) return null;
  const t = haTemp ? hass.states[haTemp] : null, h = haRh ? hass.states[haRh] : null;
  const tv = t ? parseFloat(t.state) : NaN, hv = h ? parseFloat(h.state) : NaN;
  const hr = new Date(Date.now() - 7 * 3600000).getUTCHours();
  const tg = resolveTgt(hass, { tgt, sensorId, id }) || {};
  const { day, ramp = false, tr, hrng } = targetsAt(tg, hr);
  const tf = t && t.attributes && t.attributes.unit_of_measurement === "°C" ? tv * 9 / 5 + 32 : tv;
  // (a target saved as text, ["84°F", "88°F"], is read as 84–88; one that can't be read gives no check, never "out of range")
  const pair = (r) => { const a = Array.isArray(r) && r.length === 2 ? r.map((x) => oldNum(x)) : null; return a && a[0] != null && a[1] != null && a[0] <= a[1] ? a : null; };
  const trN = pair(tr), hrN = pair(hrng);
  const inT = trN && !isNaN(tf) ? tf >= trN[0] && tf <= trN[1] : null;
  const inH = hrN && !isNaN(hv) ? hv >= hrN[0] && hv <= hrN[1] : null;
  return { tf, hv, inT, inH, tr: trN || tr, hrng: hrN || hrng, day, ramp, tg };
};

const loadHist = async (hass, { haTemp, haRh, hrs = 24 } = {}) => {
  const ids = [haTemp, haRh].filter(Boolean);
  if (!ids.length || !hass || !hass.connection) return { at: Date.now(), t: [], h: [] };
  try {
    const res = await hass.connection.sendMessagePromise({
      type: "history/history_during_period",
      start_time: new Date(Date.now() - hrs * 3600000).toISOString(),
      entity_ids: ids,
      minimal_response: true,
      no_attributes: true,
      significant_changes_only: false,
    });
    const pts = (id) => (res && res[id] || []).map((p) => [((p.lu ?? p.lc) || 0) * 1000, parseFloat(p.s)]).filter((x) => x[0] && !isNaN(x[1]));
    const unitC = haTemp ? ((hass.states?.[haTemp]?.attributes?.unit_of_measurement || "") === "°C") : false;
    return {
      at: Date.now(),
      t: haTemp ? pts(haTemp).map(([x, y]) => [x, unitC ? y * 9 / 5 + 32 : y]) : [],
      h: haRh ? pts(haRh) : [],
    };
  } catch (e) {
    return { at: Date.now(), err: e.message || String(e) };
  }
};

const histChartHtml = ({ haTemp, haRh, tgt, hrs = 24, hist, now = Date.now(), buttons = [[24, "24 h"], [168, "7 days"]] } = {}) => {
  if (!haTemp && !haRh) return "";
  const btns = buttons
    ? `<div class="seg">${buttons.map(([v, t]) => `<button type="button" class="segb ${v === hrs ? "on" : ""}" data-hrs="${v}" aria-pressed="${v === hrs ? "true" : "false"}">${esc(t)}</button>`).join("")}</div>`
    : "";
  if (!hist || hist.loading) return `${btns}<div class="muted small">Loading history…</div>`;
  if (hist.err) return `${btns}<div class="bad small">⚠️ Couldn't load history: ${esc(hist.err)}</div>`;
  const tg = tgt || {}, t1 = now, t0 = t1 - hrs * 3600000;
  // range in force at a moment: same rules as the alerts (targetsAt), so ramp hours use the combined range
  const rangeAt = (ms, k) => { const r = targetsAt(tg, new Date(ms - 7 * 3600000).getUTCHours()); return k === "t" ? r.tr : r.hrng; };
  const panel = (pts, k, dayR, nightR, unit, fmt) => {
    if (!pts || pts.length < 2) return `<div class="muted small">Not enough ${unit === "%" ? "humidity" : "temperature"} history yet.</div>`;
    const W = 300, H = 80, ys = pts.map((p) => p[1]).concat([dayR, nightR].filter(Boolean).flat());
    let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = (y1 - y0) * 0.1 || 1; y0 -= pad; y1 += pad;
    const px = (x) => ((x - t0) / (t1 - t0)) * W, py = (y) => H - ((y - y0) / (y1 - y0)) * H;
    let band = "";
    const same = (a, b) => (a && b ? a[0] === b[0] && a[1] === b[1] : a === b);
    let segStart = t0, segR = rangeAt(t0, k);
    const flush = (end) => { if (segR) band += `<rect x="${px(segStart).toFixed(1)}" y="${py(segR[1]).toFixed(1)}" width="${(px(end) - px(segStart)).toFixed(1)}" height="${(py(segR[0]) - py(segR[1])).toFixed(1)}" fill="var(--success-color, #43a047)" opacity=".26"/>${[segR[0], segR[1]].map((v) => `<line x1="${px(segStart).toFixed(1)}" x2="${px(end).toFixed(1)}" y1="${py(v).toFixed(1)}" y2="${py(v).toFixed(1)}" class="bedge" stroke="var(--success-color, #43a047)" stroke-width="1" style="stroke-dasharray:4 3" opacity=".9" vector-effect="non-scaling-stroke"/>`).join("")}`; }; // (a stronger fill with a dashed edge at the low and high: "pretty subtle", Jan 1 2027)
    for (let x = t0 + 3600000; x < t1; x += 3600000) { const r = rangeAt(x, k); if (!same(r, segR)) { flush(x); segStart = x; segR = r; } }
    flush(t1);
    const line = pts.filter((p) => p[0] >= t0).map((p) => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(" ");
    const vals = pts.map((p) => p[1]), lo = Math.min(...vals), hi = Math.max(...vals);
    const inR = (p) => { const r = rangeAt(p[0], k); return !r || (p[1] >= r[0] && p[1] <= r[1]); };
    const pctIn = Math.round((pts.filter(inR).length / pts.length) * 100);
    return `<svg class="hist" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${band}<polyline points="${line}" fill="none" stroke="var(--primary-color, #03a9f4)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>
      <div class="muted small">Low ${fmt(lo)} · high ${fmt(hi)}${dayR || nightR ? ` · ${pctIn}% of readings in the green target band` : ""}</div>`;
  };
  const fF = (v) => `${v.toFixed(1)}°F`, fH = (v) => `${Math.round(v)}%`;
  return `${btns}${haTemp ? `<div class="small" style="margin-top:6px"><b>Temperature</b></div>${panel(hist.t, "t", tg.tDay, tg.tNight, "°F", fF)}` : ""}
    ${haRh ? `<div class="small" style="margin-top:6px"><b>Humidity</b></div>${panel(hist.h, "h", tg.rhDay, tg.rhNight, "%", fH)}` : ""}`;
};

// ---- Money periods, totals and breakdowns (pure, shared by every card's Money tile and popup; test102) ----
// A period is { k: "month", a: "YYYY-MM" } | { k: "year", a: "YYYY" } | { k: "all", a: "" }. An entry is in it when its
// date (local YYYY-MM-DD, as saved) starts with the period's prefix, the same rule the year picker always used.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ymAdd = (ym, n) => {
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n;
  const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12 + 1;
  return `${yy}-${String(mm).padStart(2, "0")}`;
};
const MONEY_PRESETS = [["thisMonth", "This Month"], ["lastMonth", "Last Month"], ["thisYear", "This Year"], ["lastYear", "Last Year"], ["all", "All Time"]];
const signMoney = (n) => { const v = Math.round((+n || 0) * 100) / 100; return v > 0 ? `+${fmtMoney(v)}` : v < 0 ? `−${fmtMoney(-v)}` : fmtMoney(0); };
const signCls = (n) => { const v = Math.round((+n || 0) * 100) / 100; return v > 0 ? "pos" : v < 0 ? "neg" : ""; };
// where a sale was made: the Platform field when filled in (a known name is tidied: "fb" → Facebook), else read from the
// buyer, From and note of older entries: "" when none is named
const PLATFORMS = [[/facebook|\bfb\b|marketplace/i, "Facebook"], [/aquabid/i, "AquaBid"], [/\bebay\b/i, "eBay"], [/whatnot/i, "Whatnot"], [/craigslist/i, "Craigslist"], [/offer\s?up/i, "OfferUp"], [/instagram|\binsta\b/i, "Instagram"], [/reddit/i, "Reddit"], [/discord/i, "Discord"], [/auction/i, "Auction"], [/\bexpo\b|swap\s?meet|\bswap\b/i, "Expo / Swap"], [/\bclub\b/i, "Club"], [/\bshop\b|\bstore\b|\blfs\b/i, "Store"]];
// a big amount when room is short: $1.4k, $12.4k, $1.2M (whole dollars under $1,000); sign: "+" / "−" as signMoney does
const shortMoney = (n, sign) => {
  const v = Math.sign(+n || 0) * Math.round(Math.abs(+n || 0)), a = Math.abs(v);
  const sg = sign ? (v > 0 ? "+" : v < 0 ? "−" : "") : v < 0 ? "−" : "";
  if (a < 1000) return `${sg}${fmtMoney(a)}`;
  const [x, u] = a >= 999500 ? [a / 1e6, "M"] : [a / 1e3, "k"];
  return `${sg}$${x >= 99.95 ? Math.round(x) : (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, "")}${u}`;
};
// about how wide a line is, in em (tabular digits about .6em at weight 600, "." and "," narrow, letters about .56em)
const emOf = (txt) => [...String(txt)].reduce((w, c) => w + (/[.,]/.test(c) ? 0.3 : /\d/.test(c) ? 0.6 : c === " " ? 0.28 : /[+−-]/.test(c) ? 0.62 : /[\u{1F300}-\u{1FAFF}]/u.test(c) ? 1.25 : /[A-Z$%↑↓MW]/.test(c) ? 0.66 : /[il]/.test(c) ? 0.28 : 0.55), 0);
// one step of a layout that adapts to its room: the class `prefix` goes on the element (data-fit) when it is narrower than
// `need` em of its own font. Measured after each render (_moneyFit), so it also follows the phone's text size (Android's
// font scale reaches a WebView as a text zoom that CSS container queries in em don't see)
const fitCls = (prefix, need) => `${prefix}:${Math.round(need * 100) / 100}`;
const MONEY = {
  MONTHS, PRESETS: MONEY_PRESETS, PLATFORMS: PLATFORMS.map((p) => p[1]), ymAdd, signMoney, shortMoney, emOf, fitCls,
  // a platform as Money shows it everywhere: a known one tidied ("facebook" → Facebook), else as typed
  // a person (buyer, From) as Money shows them: each word capitalized ("dan" → Dan), as livestock names are; stored as typed
  personName(v) { return String(v == null ? "" : v).trim().replace(/\s+/g, " ").replace(/(^|[\s(])(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase()); },
  platformName(v) { const f = String(v || "").trim(); if (!f) return ""; const k = PLATFORMS.find(([re]) => re.test(f)); return k ? k[1] : f; },
  preset(name, today) {
    const ym = today.slice(0, 7), y = today.slice(0, 4);
    if (name === "lastMonth") return { k: "month", a: ymAdd(ym, -1) };
    if (name === "thisYear") return { k: "year", a: y };
    if (name === "lastYear") return { k: "year", a: String(+y - 1) };
    if (name === "all") return { k: "all", a: "" };
    return { k: "month", a: ym };
  },
  presetOf(per, today) { const p = MONEY_PRESETS.find(([n]) => MONEY.same(MONEY.preset(n, today), per)); return p ? p[0] : ""; },
  same(a, b) { return !!a && !!b && a.k === b.k && a.a === b.a; },
  valid(per) { return !!per && ((per.k === "month" && /^\d{4}-(0[1-9]|1[0-2])$/.test(per.a)) || (per.k === "year" && /^\d{4}$/.test(per.a)) || (per.k === "all" && per.a === "")); },
  // ‹ › step a month (a month period) or a year (a year period); never past the current month / year, and never before
  // `first` (the month of the earliest entry, "YYYY-MM"; without it, back to 1990)
  canStep(per, dir, today, first) {
    if (!MONEY.valid(per) || per.k === "all") return false;
    const cur = per.k === "month" ? today.slice(0, 7) : today.slice(0, 4);
    if (dir > 0) return per.a < cur;
    const lo = /^\d{4}-\d{2}$/.test(first || "") ? (per.k === "month" ? first : first.slice(0, 4)) : null;
    return lo ? per.a > lo : +per.a.slice(0, 4) > 1990;
  },
  step(per, dir, today, first) {
    if (!MONEY.canStep(per, dir, today, first)) return per;
    return per.k === "month" ? { k: "month", a: ymAdd(per.a, dir > 0 ? 1 : -1) } : { k: "year", a: String(+per.a + (dir > 0 ? 1 : -1)) };
  },
  inPer(e, per) { return per.k === "all" || String((e && e.date) || "").startsWith(per.a); },
  label(per) { return per.k === "all" ? "All Time" : per.k === "year" ? per.a : `${MONTHS[+per.a.slice(5, 7) - 1]} ${per.a.slice(0, 4)}`; },
  // Siphon Free: This Month, Last Month (also December in January) and anything inside the current year; the rest is Pro
  free(per, today) {
    const y = today.slice(0, 4);
    if (per.k === "month") return per.a.slice(0, 4) === y || per.a === ymAdd(today.slice(0, 7), -1);
    if (per.k === "year") return per.a === y;
    return false;
  },
  sum(arr) { return arr.reduce((s, e) => s + (+e.price || 0), 0); },
  // how many were in one entry (How Many on the form), 0 when not given
  qtyOf(e) { const d = (e && e.item && e.item._d) || {}; const q = +(e && e.qty) || +d.count || 0; return q > 0 ? q : 0; },
  sellerOf(e) { const d = (e && e.item && e.item._d) || {}; return String((e && e.seller) || d.seller || "").trim(); },
  // a sale's fees (platform / auction cut, shipping paid): kept apart from the price, which stays what the buyer paid
  feeOf(e) { const d = (e && e.item && e.item._d) || {}; const f = oldNum((e && e.fee) ?? d.fee) || 0; /* ("$3" reads as 3: the one reader, R7) */ return (f > 0 ? f : 0) + MONEY.postOf(e); },
  // shipping on a sale (Leaflitter Pro; the card puts them on its rows): what the buyer paid for shipping, already in the
  // sale's price (In), and the postage the keeper paid, counted with the fees (Spent) wherever fees are
  postOf(e) { const v = +(e && e.postage) || 0; return v > 0 ? v : 0; },
  shipInOf(e) { const v = +(e && e.shipIn) || 0; return v > 0 ? v : 0; },
  fees(arr) { return Math.round(arr.reduce((s, e) => s + MONEY.feeOf(e), 0) * 100) / 100; },
  // an entry with no tank / animal (the card says so with noTank; "General" is the old way)
  noTank(e) { return !!(e && (e.noTank || !e.entity || e.entity === "General" || e.entity === "No Tank")); },
  // a purchase that counts as Bought: not an order still on its way, nor a cancelled one (Spent still counts them)
  boughtOf(e) { return ["open", "cancelled"].includes(MONEY.orderOf(e)) ? 0 : MONEY.qtyOf(e); },
  // a year or All Time: net per month and the best month. Months counted: a past year's 12 (from the first entry's month
  // when it starts that year), this year's up to this month; All Time from the first entry's month to this month
  monthly(sales, spends, per, today, first) {
    if (per.k === "month") return null;
    const cur = today.slice(0, 7);
    let from = per.k === "year" ? `${per.a}-01` : first, to = per.k === "year" ? `${per.a}-12` : cur;
    if (from < first) from = first; if (to > cur) to = cur;
    if (from > to) return null;
    let n = 0, best = null;
    for (let ym = from; ym <= to; ym = ymAdd(ym, 1)) {
      n++;
      const t = MONEY.totals(sales, spends, { k: "month", a: ym });
      if ((t.nSales + t.nTrades + t.nBuys + (t.nRefunds || 0)) && (!best || t.net > best.net)) best = { ym, net: t.net };
    }
    const T = MONEY.totals(sales, spends, per);
    return { months: n, avg: n ? Math.round((T.net / n) * 100) / 100 : 0, best: best && best.net > 0 ? best : null };
  },
  // "Missing: Price · Category" and any other note ("On Order 31 Days")
  needsText(list) { const miss = list.filter((x) => !/^On Order/.test(x)), other = list.filter((x) => /^On Order/.test(x)); return [miss.length ? `Missing: ${miss.join(" · ")}` : "", ...other].filter(Boolean).join(" · "); },
  // a breakdown sorted by a column: "name" (A→Z when asc) or "in" | "spent" | "net"; ties keep the activity order
  sortRows(rows, k, dir) {
    const sign = dir === "asc" ? 1 : -1;
    const val = (r) => (k === "name" ? MONEY.fold(r.key && r.key !== "General" && r.key !== "No Tank" ? r.name : "") : r[k]);
    // (an unnamed row, "Not Recorded" / "General", stays last whichever way the names are sorted)
    return rows.map((r, i) => [r, i]).sort(([a, i], [b, j]) => {
      const x = val(a), y = val(b);
      if (k === "name" && !x !== !y) return !x ? 1 : -1;
      const c = k === "name" ? x.localeCompare(y) : x - y; return (c ? sign * c : 0) || i - j;
    }).map(([r]) => r);
  },
  // the item name as a key (Group By Item): trimmed, case and accents folded
  itemKey(e) { return MONEY.fold(String((e && e.what) || "").trim().replace(/\s+/g, " ")); },
  // an online order on a purchase: "open" | "arrived" | "cancelled" | ""
  // (a card can say better with e.orderState: Fish counts an order with an Added logged for it as arrived)
  orderOf(e) { const d = (e && e.item && e.item._d) || {}, o = e && e.orderState ? e.orderState : d.order; return ["open", "arrived", "cancelled"].includes(o) ? o : ""; },
  // no category: a blank one. "Other" the keeper picked is a category (Stephen, Dec 30 2026); the cards show a blank stored
  // category as "Other" too, so for an entry with a record, Other counts as missing only when the record's own is blank
  noCat(e) {
    const c = String((e && e.cat) == null ? "" : e.cat).trim();
    if (!c) return true;
    if (c !== "Other" || !e.item) return false;
    const d = e.item._d || parse(e.item.description);
    return !String((d && d.cat) == null ? "" : d.cat).trim();
  },
  // what an entry is missing (Needs Attention): a price, How Many on a sale, a category (blank only: Other is a
  // category the keeper picked, Stephen 2026-12-30); or an order open over 30 days
  needs(e, sale) {
    const out = [];
    const d = (e && e.item && e.item._d) || {};
    if (!sale && MONEY.orderOf(e) === "open" && e.date) { const n = daysBetween(e.date, todayStr()); if (n > 30) out.push(`On Order ${n} Days`); }
    if (e.price == null || e.price === "" || e.noPrice) out.push("Price");
    if (sale && !e.isTrade && !MONEY.qtyOf(e)) out.push("How Many");
    // a sale of animals with no tank / bin / animal: no count went down (the card names it: "Bin", "Tank", "Animal")
    if (sale && e.needsWhere) out.push(e.needsWhere);
    if (MONEY.noCat(e)) out.push("Category");
    return out;
  },
  totals(sales, spends, per) {
    const S = sales.filter((e) => MONEY.inPer(e, per)), P = spends.filter((e) => MONEY.inPer(e, per));
    // Spent is every dollar out: purchases and the sales' fees (so In − Spent = Net on screen); buys = purchases alone
    const inn = MONEY.sum(S), buys = MONEY.sum(P), fees = MONEY.fees(S), spent = Math.round((buys + fees) * 100) / 100;
    const r2 = (v) => Math.round(v * 100) / 100, shipIn = r2(S.reduce((a, e) => a + MONEY.shipInOf(e), 0)), postage = r2(S.reduce((a, e) => a + MONEY.postOf(e), 0));
    // items sold: the How Many of each sale (not trades); the average is over the sales that say how many and were paid
    // for ($0 gifts are left out of Avg Each)
    const counted = S.filter((e) => !e.isTrade && MONEY.qtyOf(e) > 0), paid = counted.filter((e) => +e.price > 0);
    const items = counted.reduce((a, e) => a + MONEY.qtyOf(e), 0), paidN = paid.reduce((a, e) => a + MONEY.qtyOf(e), 0), itemsIn = r2(MONEY.sum(paid) - paid.reduce((a, e) => a + MONEY.shipInOf(e), 0)); // (Avg Each is per animal: the Shipping Charged in a Total is left out, Duet E19 #3)
    // bought: the How Many of the purchases that say it (not orders still on their way or cancelled)
    const bought = P.reduce((a, e) => a + MONEY.boughtOf(e), 0);
    return { in: inn, spent, buys, fees, shipIn, postage, bought, net: Math.round((inn - spent) * 100) / 100, nSales: S.filter((e) => !e.isTrade).length, nTrades: S.filter((e) => e.isTrade).length, nBuys: P.filter((e) => !e.refund).length, nRefunds: P.filter((e) => e.refund).length, items, avg: paidN ? Math.round((itemsIn / paidN) * 100) / 100 : 0 };
  },
  // the period before (for "↑ 18% vs November"); none for All Time
  prev(per) { return per.k === "month" ? { k: "month", a: ymAdd(per.a, -1) } : per.k === "year" ? { k: "year", a: String(+per.a - 1) } : null; },
  // a total against the one before: { text, cls } or null. In and Spent as a percent, Net in dollars; green when better
  // (more In, less Spent, higher Net), red when worse; nothing before: "None In …" rather than an endless percent
  change(cur, prev, kind) {
    const c = Math.round((+cur || 0) * 100) / 100, p = Math.round((+prev || 0) * 100) / 100;
    if (c === p) return c ? { text: "same", cls: "" } : null;
    const up = c > p, cls = (kind === "spent" ? !up : up) ? "pos" : "neg";
    if (kind === "net") return { text: `${up ? "↑" : "↓"} ${fmtMoney(Math.abs(c - p))}`, cls };
    if (p === 0) return { text: "none", cls: "" };
    // a huge percent ("↑ 1816%") says little: over 999% (or the one before under 5% of this one) the dollars instead
    const pct = Math.round((Math.abs(c - p) / Math.abs(p)) * 100);
    if (pct > 999 || Math.abs(p) < 0.05 * Math.abs(c)) return { text: `${up ? "↑" : "↓"} ${fmtMoney(Math.round(Math.abs(c - p) * 100) / 100)}`, cls };
    return { text: `${up ? "↑" : "↓"} ${pct}%`, cls };
  },
  // "5 × $6.50 = $32.50" for a total price over several (≈ when the unit price isn't a whole number of cents)
  unitText(price, qty) {
    const pr = +price || 0, q = +qty || 0;
    if (!(q > 1) || !(pr > 0)) return "";
    const u = Math.round((pr / q) * 100) / 100, exact = Math.abs(u * q - pr) < 0.005;
    return `${q} × ${exact ? "" : "≈"}${fmtMoney(u)} = ${fmtMoney(pr)}`;
  },
  // "= $5.25 each" under a form's total (≈ when it isn't whole cents)
  eachText(price, qty) {
    const pr = +price || 0, q = +qty || 0;
    if (!(q > 1) || !(pr > 0)) return "";
    const u = Math.round((pr / q) * 100) / 100;
    return `= ${Math.abs(u * q - pr) < 0.005 ? "" : "≈"}${fmtMoney(u)} each`;
  },
  // the home tile: this month and this year
  tile(sales, spends, today) { return { month: MONEY.totals(sales, spends, MONEY.preset("thisMonth", today)), year: MONEY.totals(sales, spends, MONEY.preset("thisYear", today)) }; },
  platformOf(e) {
    const d = (e && e.item && e.item._d) || {};
    const f = String((e && e.platform) || d.platform || "").trim();
    if (f) { const k = PLATFORMS.find(([re]) => re.test(f)); return k ? k[1] : f; }
    const t = [e && e.buyer, e && e.seller, d.note, d.buyer, d.seller].filter(Boolean).join(" ");
    const p = PLATFORMS.find(([re]) => re.test(t));
    return p ? p[1] : "";
  },
  // rows for one breakdown: by "cat" | "entity" | "item" | "buyer" | "platform"; sorted by activity (In + Spent, as sizes), then name
  // feesRow (the Reptiles card, as Corkbark's Money: Duet E17 #5): by Category, the sales' fees are a row of their own, "Fees"
  breakdown(sales, spends, per, by, feesRow = false) {
    const rows = Object.create(null), feeRow = feesRow && by === "cat";
    const rowOf = (k) => (rows[k] = rows[k] || { key: k, in: 0, spent: 0, fees: 0, nIn: 0, nOut: 0, items: 0, bought: 0, last: "", hasSpent: false, names: Object.create(null), buyers: Object.create(null) });
    // Item and Who: the most common way the name is written is the one shown ("jamie" and "Jamie" are one row)
    const named = (r, e, sale) => { if (by === "item" || by === "buyer") { const n0 = String(by === "item" ? e.what || "" : sale ? e.buyer || "" : MONEY.sellerOf(e)).trim().replace(/\s+/g, " "), n = by === "buyer" ? MONEY.personName(n0) : n0; if (n) r.names[n] = (r.names[n] || 0) + 1; } };
    sales.filter((e) => MONEY.inPer(e, per)).forEach((e) => { const r = rowOf(MONEY.keyOf(e, by, true)); r.in += +e.price || 0; if (feeRow) { const f = MONEY.feeOf(e); if (f) { const fr = rowOf("Fees"); fr.fees += f; if (e.date > fr.last) fr.last = e.date; } } else r.fees += MONEY.feeOf(e); r.nIn++; if (!e.isTrade) r.items += MONEY.qtyOf(e); if (e.date > r.last) r.last = e.date; named(r, e, true); });
    // purchases: Who is the From field and Platform the field or a guess; one without it is under Not Recorded, so the
    // rows always add up to the totals
    spends.filter((e) => MONEY.inPer(e, per)).forEach((e) => { const k = MONEY.keyOf(e, by, false); const r = rowOf(k); r.spent += +e.price || 0; r.bought += MONEY.boughtOf(e); r.nOut++; r.hasSpent = true; if (e.date > r.last) r.last = e.date; named(r, e, false); });
    return Object.values(rows).map((r) => {
      const caps = (x) => (x.match(/[A-Z]/g) || []).length; // a tie: the one written with capitals
      const name = Object.keys(r.names).sort((a, b) => r.names[b] - r.names[a] || caps(b) - caps(a) || a.localeCompare(b))[0] || (by === "cat" ? showLabel(r.key) : r.key);
      // Spent includes the row's sale fees (buys: its purchases alone), so In − Spent = Net on every row
      const buys = Math.round(r.spent * 100) / 100, fees = Math.round(r.fees * 100) / 100, spent = Math.round((r.spent + r.fees) * 100) / 100;
      return { ...r, name, buys, fees, spent, hasSpent: r.hasSpent || fees > 0, net: Math.round((r.in - spent) * 100) / 100 };
    })
      // (a Not Recorded row, key "", comes last)
      .sort((a, b) => (!a.key !== !b.key ? (!a.key ? 1 : -1) : 0) || (Math.abs(b.in) + Math.abs(b.spent)) - (Math.abs(a.in) + Math.abs(a.spent)) || (b.nIn + b.nOut) - (a.nIn + a.nOut) || String(a.key).localeCompare(String(b.key)));
  },
  // Who (by "buyer"): the buyer of a sale, the From of a purchase
  keyOf(e, by, sale) { return by === "cat" ? e.cat || "Other" : by === "entity" ? e.entity || "General" : by === "item" ? MONEY.itemKey(e) : by === "buyer" ? MONEY.fold(String(sale === false ? MONEY.sellerOf(e) : e.buyer || "").trim().replace(/\s+/g, " ")) : MONEY.platformOf(e); },
  // the entries behind one breakdown row (tap a row to see them), newest first: { e, sale }
  entries(sales, spends, per, by, key, feesRow = false) {
    // (feesRow: the Fees row lists the sales its fees came from)
    const S = sales.filter((e) => MONEY.inPer(e, per) && (MONEY.keyOf(e, by, true) === key || (feesRow && by === "cat" && key === "Fees" && MONEY.feeOf(e) > 0))).map((e) => ({ e, sale: true }));
    const P = spends.filter((e) => MONEY.inPer(e, per) && MONEY.keyOf(e, by, false) === key).map((e) => ({ e, sale: false }));
    return S.concat(P).sort((a, b) => (b.e.sortKey || 0) - (a.e.sortKey || 0) || String(b.e.date || "").localeCompare(String(a.e.date || "")));
  },
  // search: every word typed must be in the entry's name, tank / animal, buyer, platform, category, note or summary
  fold(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); },
  match(e, q) {
    const words = MONEY.fold(q).split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const d = (e.item && e.item._d) || {};
    const hay = MONEY.fold([e.what, e.entity, e.buyer, MONEY.sellerOf(e), MONEY.platformOf(e), e.cat, d.note, e.item && e.item.summary].filter(Boolean).join(" · "));
    return words.every((w) => hay.includes(w));
  },
  // the bar chart: the year's 12 months (Jan–Dec) for a month or a year period, or (All Time) one bar per year (up to 12)
  bars(sales, spends, per, today) {
    let pers;
    // a month or a year: that calendar year's 12 months, so the bars never move when one is picked
    if (per.k === "month" || per.k === "year") pers = MONTHS.map((_, i) => ({ k: "month", a: `${per.a.slice(0, 4)}-${String(i + 1).padStart(2, "0")}` }));
    else {
      const ys = [...sales, ...spends].map((e) => String(e.date || "").slice(0, 4)).filter((y) => /^\d{4}$/.test(y));
      const last = +today.slice(0, 4), first = Math.max(Math.min(last, ...ys.map(Number)), last - 11);
      pers = Array.from({ length: last - first + 1 }, (_, i) => ({ k: "year", a: String(first + i) }));
    }
    // (Spent includes the period's sale fees: money out, like a purchase)
    return pers.map((p) => { const t = MONEY.totals(sales, spends, p); return { per: p, in: t.in, spent: t.spent, n: t.nSales + t.nTrades + t.nBuys + (t.nRefunds || 0) }; });
  },
  // the month of the earliest dated entry ("YYYY-MM"), or this month when there is none: ‹ stops there
  first(sales, spends, today) {
    const ms = [...sales, ...spends].map((e) => String(e.date || "").slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)).sort();
    return ms.length && ms[0] < today.slice(0, 7) ? ms[0] : today.slice(0, 7);
  },
  years(sales, spends, today) {
    return [...new Set([...sales, ...spends].map((e) => String(e.date || "").slice(0, 4)).filter((y) => /^\d{4}$/.test(y) && y <= today.slice(0, 4)).concat(today.slice(0, 4)))].sort().reverse();
  },
};
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || `${one}s`}`;

class RoomCardBase extends HTMLElement {
  setConfig(config) { this._config = config || {}; }
  getCardSize() { return 10; }
  getGridOptions() { return { columns: "full" }; }
  // the photo store this card draws from: ARC.photos (this device). The dashboard's app look (dist/app-look.js) gives a
  // `layout: "app"` card one that adds the Home Assistant photos (apps/shared/photosync.js)
  _P() { return window.ARC.photos; }
  // Optional config `open: "<item key>"` opens that item's detail popup once the data has loaded (used for screenshots and deep links).
  _autoOpen() {
    const want = this._config && this._config.open;
    if (!want) return;
    let tries = 0;
    const t = setInterval(() => {
      const el = [...this.shadowRoot.querySelectorAll("[data-open]")].find((e) => e.dataset.open === String(want) || (e.querySelector(".tname") && e.querySelector(".tname").textContent.trim() === String(want)));
      if (el) { clearInterval(t); el.click(); } else if (++tries > 40) clearInterval(t);
    }, 300);
  }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) { this._state = {}; this._data = {}; this.attachShadow({ mode: "open" }); this._tapWatch(); this._subscribe(); this._render(); this._autoOpen(); }
    else if (this._wantsLive && !this._typing() && Date.now() - (this._lastLive || 0) > 30000) { this._lastLive = Date.now(); this._render(); }
    // a page left open past midnight draws the new day (this._today is the day of the last draw)
    else if (this._today && this._today !== todayStr() && !this._typing()) this._render();
  }
  // Real taps only (a script's .click() is never held back): remembers whether the latest tap was a real one, and swallows
  // real taps outside a popup for a moment after one closed (_shieldUntil)
  _typing() { const a = this.shadowRoot && this.shadowRoot.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
  _tapWatch() {
    // Escape closes the top layer, in the same order as Android Back (the app's goBack)
    this.shadowRoot.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // in an app, Escape is the app's own Back (Siphon: the whole Back order, so a page opened from More goes back to More;
      // Leaflitter: its sheets over the card), when it has one for what is open (accessibility audit, test5650)
      if (window.ARC && typeof window.ARC.appEscape === "function" && window.ARC.appEscape()) { e.preventDefault(); e.stopPropagation(); return; }
      // Money's period panel first (as Back does), focus back on its button
      if (this._state && this._state.modal === "money" && this._state.moneySheet) { e.preventDefault(); e.stopPropagation(); this._state.moneySheet = false; this._wantFocus = { sel: "#mperbtn", at: Date.now() }; this._render(); return; }
      const b = ["lecancel", "edcancel", "spcancel", "mvcancel", "plhistclose", "close"].map((id) => this.shadowRoot.getElementById(id)).find(Boolean);
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      this._viaBack = true; try { b.click(); } finally { this._viaBack = false; }
    });
    this.shadowRoot.addEventListener("click", (e) => {
      this._tapTrusted = e.isTrusted;
      const el = e.composedPath()[0];
      if (e.isTrusted && performance.now() < (this._shieldUntil || 0) && !(el && el.closest && el.closest(".modal"))) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  }
  // a card set to layout: "app" with Corkbark on the dashboard (dist/app-look.js) is run by its host: the browser calls the
  // connected/disconnected methods the card had when it was defined, never the add-on's later ones, so they hand over here
  _appHost() { const CB = window.CorkbarkDash; return this.__corkbark && CB && CB.isApp && CB.isApp(this) ? this.__corkbark : null; }
  connectedCallback() { const ah = this._appHost(); if (ah) { ah.connected(); return; } if (this._hass && !this._subs) this._subscribe(); }
  disconnectedCallback() {
    const ah = this._appHost(); if (ah) { ah.disconnected(); return; }
    if (this._onArcPop) window.removeEventListener("popstate", this._onArcPop);
    if (this._fitOnResize) { window.removeEventListener("resize", this._fitOnResize); this._fitOnResize = null; }
    this._arcPushed = false; this._arcIgnore = 0;
    (this._subs || []).forEach((p) => p.then((u) => u && u()).catch(() => {})); this._subs = null; }
  _subscribe() {
    if (!this._hass || this._subs || this._appHost()) return;
    const c = this._hass.connection;
    this._subs = this.LISTS.map((eid) => c.subscribeMessage((m) => {
      // (a card whose hass came first through the app host has no _data/_state of its own yet)
      if (!this._data) this._data = {};
      if (!this._state) this._state = {};
      const prevDoc = eid === this.SETTINGS_LIST && this._data[eid] ? JSON.stringify(this._settingsDoc()) : null;
      // always a new array object when data arrives: the model cache is keyed on array identity (a sender may re-send the same, edited, array)
      this._data[eid] = m.items ? (m.items === this._data[eid] ? m.items.slice() : m.items) : [];
      if (eid === this.SETTINGS_LIST && this._state._askedSettings != null) {
        const curDoc = JSON.stringify(this._settingsDoc());
        if (curDoc !== this._state._askedSettings && curDoc !== prevDoc) {
          this._state.layoutSaved = true;
          this._state._askedSettings = null;
        }
      }
      if (this._holdPush) return;
      // in the app, lists that arrive together (all of them at start, a change to a log entry and its tank) are drawn
      // once, right after (a microtask: before any timer or the next frame), not once per list
      if (this._hass && this._hass.local && typeof queueMicrotask === "function") {
        if (this._pushDue) return;
        this._pushDue = true;
        queueMicrotask(() => { this._pushDue = false; if (!this._holdPush) this._render(); });
      } else this._render();
    }, { type: "todo/item/subscribe", entity_id: eid }));
    // a list that doesn't exist (yet) just stays empty instead of throwing
    this._subs.forEach((p) => p && p.catch && p.catch(() => {}));
  }
  _items(eid) { return (this._data && this._data[eid]) || []; }

  // ---- page settings (whitelisted, changed via script.page_settings_update) ----
  _settingsDoc() { const it = this._items(this.SETTINGS_LIST).find((x) => x.summary === "Page Settings"); return it ? parse(it.description) : {}; }
  _st() { const c = this._settingsDoc().current; return c && typeof c === "object" ? c : {}; }
  _lbl(key, def) { const l = this._st().labels; return (l && typeof l[key] === "string" && l[key]) || def; }
  _show(field) { const t = this._st().tile; return !Array.isArray(t) || t.includes(field); }
  _sections(defs) {
    // defs: [[key, html]] in default order; apply order + hide
    const st = this._st(), hide = Array.isArray(st.hide) ? st.hide : [], order = Array.isArray(st.order) ? st.order : [];
    const keys = defs.map((d) => d[0]); const map = Object.fromEntries(defs);
    const seq = order.filter((k) => keys.includes(k)).concat(keys.filter((k) => !order.includes(k)));
    const hidden = seq.filter((k) => hide.includes(k));
    return seq.filter((k) => !hide.includes(k)).map((k) => map[k]).join("") + (hidden.length ? `<div class="muted small" style="margin-top:10px">Hidden: ${hidden.map((k) => esc(this._sectName(k))).join(", ")}.${this._config && this._config.ask === false ? "" : " Ask the box to show them."}</div>` : "");
  }
  // a section key as people read it in the Hidden note: the card's SECT_NAMES, else the key with a capital ("money" → "Money")
  _sectName(k) { const n = (this.SECT_NAMES || {})[k]; return n || String(k).replace(/^./, (c) => c.toUpperCase()); }
  _accentCss(a) {
    return `:host { --t-accent: ${a}; } button.primary { background: ${a}; } .sect { color: ${a}; } .qb:active, .segb.on { background: ${a}; border-color: ${a}; } .logedit { border-color: ${a}; }`;
  }
  _styleExtra() {
    const st = this._st(), a = (this.ACCENTS || {})[st.accent];
    let css = "";
    if (a) css += this._accentCss(a);
    if (st.density === "compact") css += `.grid { grid-template-columns: repeat(auto-fill, minmax(135px, 1fr)); gap: 7px; } .tile { padding: 7px 9px; } .tname { font-size: .95em; } .tstat { font-size: .85em; margin-top: 2px; } .tsub { font-size: .74em; } .badge { font-size: .7em; } .sect2 { margin: 12px 0 6px; } ha-card { padding: 14px; }`;
    return css;
  }
  _undoHtml() {
    if (!this._state.layoutSaved) return "";
    const d = this._settingsDoc();
    return d.prev && JSON.stringify(d.prev) !== JSON.stringify(d.current || {}) ? `<div style="text-align:right;margin-top:10px"><button class="link small" id="layoutundo">↩️ Undo</button></div>` : "";
  }
  async _layoutUndo() {
    const r = await this._script("page_settings_update", { page: this.PAGE, undo: true });
    if (r.ok) { this._state.layoutSaved = false; this._render(); }
    this._toast(r.ok ? `✅ ${r.summary}` : `⚠️ Couldn't Undo: ${r.error}`);
  }

  // ---- notifications, script calls, undo ----
  // a form refusing what was typed; cards can mark these (the fish card puts ⚠️ in front)
  _refuse(message) { this._toast(message); }
  // Cards with typed-number / date rules (ARC.readNum, ARC.readDate) return true; the shared forms then use them.
  _rules() { return false; }
  // with _rules(): check a typed number / date; shows why and returns false when it can't be used
  _okNum(text, kind, label, needMsg) { const x = readNum(text, kind, label); if (x.err) { this._toast(x.err); return false; } if (x.v == null && needMsg) { this._refuse(needMsg); return false; } return true; }
  _okDate(text, opts) { const x = readDate(text, opts); if (x.err) { this._toast(x.err); return false; } return true; }
  // ask the app to offer Siphon Pro (it answers with a toast or the purchase)
  _getPro(why) { this.dispatchEvent(new CustomEvent("siphon-pro", { detail: { why }, bubbles: true, composed: true })); }
  // 📷 Add A Photo in the phone apps (test1320): a small sheet, "📷 Take Photo" (the camera: capture="environment") or
  // "🖼️ Choose From Photos", then open(capture) opens the card's file input (inside this tap, so the phone allows it).
  // Both end in the same resize / save path. The dashboard never shows it: its 📷 opens the picker as before.
  _phSource(open) {
    this._phSrcClose(true);
    const from = this.shadowRoot.activeElement || null;
    const el = this._phSrcEl = document.createElement("div");
    el.className = "phsrc";
    el.innerHTML = `<style>.phsrc{position:fixed;top:0;right:0;bottom:0;left:0;z-index:99998;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55)}`
      + `.phsrc .phsrcsh{width:100%;max-width:520px;box-sizing:border-box;margin:0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px));border-radius:20px 20px 0 0;background:var(--card-background-color,#16262b);color:var(--primary-text-color,#fff);display:flex;flex-direction:column;gap:10px;outline:none}`
      + `.phsrc h2{margin:0 0 4px;font-size:1.1em;font-weight:700}`
      + `.phsrc button{min-height:48px;width:100%;border-radius:14px;border:1px solid var(--divider-color,rgba(255,255,255,.2));background:var(--secondary-background-color,rgba(255,255,255,.06));color:inherit;font:inherit;font-weight:600;font-size:1em;text-align:left;padding:0 16px;cursor:pointer}`
      + `.phsrc button.phsrcx{text-align:center;background:transparent}</style>`
      + `<div class="phsrcsh" role="dialog" aria-modal="true" aria-labelledby="phsrct" tabindex="-1"><h2 id="phsrct">Add A Photo</h2>`
      + `<button type="button" id="phsrccam" data-src="camera">📷 Take Photo</button>`
      + `<button type="button" id="phsrclib" data-src="library">🖼️ Choose From Photos</button>`
      + `<button type="button" id="phsrcx" class="phsrcx" data-src="cancel">Cancel</button></div>`;
    el._from = from;
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const b = e.target.closest && e.target.closest("[data-src]");
      if (!b && e.target !== el) return; // a tap on the sheet itself
      const a = b ? b.dataset.src : "cancel";
      this._phSrcClose(a !== "cancel");
      if (a === "camera") open(true); else if (a === "library") open(false);
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); this._phSrcClose(); }
      else if (e.key === "Tab") { // focus stays in the sheet
        const bs = [...el.querySelectorAll("button")], i = bs.indexOf(this.shadowRoot.activeElement);
        e.preventDefault(); bs[(i < 0 ? 0 : i + (e.shiftKey ? -1 : 1) + bs.length) % bs.length].focus();
      }
    });
    this.shadowRoot.appendChild(el);
    try { el.querySelector("#phsrccam").focus(); } catch (e) { /* not focusable */ }
  }
  // closes the sheet (Cancel, a tap outside, Escape, Android Back); true when it was open. keep: focus stays (a picker opens)
  _phSrcClose(keep) {
    const el = this._phSrcEl;
    if (!el) return false;
    this._phSrcEl = null; el.remove();
    if (!keep && el._from && el._from.isConnected) { try { el._from.focus(); } catch (e) { /* gone */ } }
    return true;
  }
  // after a redraw: the open sheet goes back on the page (a render replaces the page's markup)
  _phSrcKeep() { const el = this._phSrcEl; if (el && el.parentNode !== this.shadowRoot) this.shadowRoot.appendChild(el); }
  _toast(message) { this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 4500 }, bubbles: true, composed: true })); }
  async _script(service, data) {
    try {
      const res = await this._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
      return (res && res.response) || { ok: false, error: "No response" };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  }
  // more: optional async () => text, run after a successful Undo; its text is added to the "Undone" toast
  // An Undo belongs to the data it was offered on: once that data is replaced (an import, Replace Everything, a restore;
  // the app calls _dropUndos), an older Undo does nothing, so it can't remove an entry the restore brought back.
  // label: the button's text ("Undo" unless given: the double-tap notice says "Undo It", the one entry it was saved as; E3 #12)
  _toastUndo(message, eid, id, more, label) {
    const gen = this._undoGen || 0;
    const act = () => (gen === (this._undoGen || 0) ? this._undo(eid, id, more) : this._toast("⚠️ That Undo Is Out Of Date: The data was replaced. Nothing changed."));
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 20000, action: { text: label || "Undo", action: act } }, bubbles: true, composed: true }));
  }
  _dropUndos() { this._undoGen = (this._undoGen || 0) + 1; this._lastUndo = null; }
  // true when Home Assistant (or the app's stand-in) has this script; older setups may lack the newer ones
  _hasScript(name) { const sv = this._hass && this._hass.services; return !!(sv && sv.script && sv.script[name]); }
  // Remove one log entry and leave its sync marker. Cards whose data has a script for this override it.
  // Returns {summary, reverted?, kept?, warned?} (kept: why the tank was left as it is; warned: removed, but a warning toast is
  // already up); throws when nothing was removed.
  async _removeItem(eid, it) {
    await this._hass.callService("todo", "remove_item", { entity_id: eid, item: it.uid });
    return { summary: it.summary, warned: !(await this._tombstone(eid, it)) };
  }
  // Undo without toasts: {undone: [summaries], reverted, kept: [texts], warned, pending, error}
  async _undoQuiet(eid, idOrIds) {
    const pending = Array.isArray(idOrIds) ? idOrIds.filter(Boolean) : [idOrIds].filter(Boolean);
    const out = { undone: [], reverted: 0, kept: [], warned: false, pending: 0, error: "" };
    const gen = this._undoGen || 0, stale = () => gen !== (this._undoGen || 0);
    for (let i = 0; i < 6 && pending.length; i++) {
      const items = this._data[eid] || [];
      for (let j = pending.length - 1; j >= 0; j--) {
        const it = items.find((x) => parse(x.description).id === pending[j]);
        // the data was replaced while this waited: stop, so nothing the replacement brought in is removed
        if (it && stale()) { out.error = "The Data Was Replaced, So Nothing More Was Undone"; out.pending = pending.length; return out; }
        if (it) {
          try {
            const res = await this._removeItem(eid, it);
            out.undone.push(res.summary); if (res.kept) out.kept.push(res.kept); else if (res.reverted) out.reverted++; if (res.warned) out.warned = true;
            pending.splice(j, 1);
            // ids the same save removed too (the other half of a Move): done, not missing
            for (const x of Array.isArray(res.also) ? res.also : []) { const k = pending.indexOf(x); if (k >= 0) { pending.splice(k, 1); if (k < j) j--; out.undone.push(res.alsoSummary || String(x)); if (res.reverted) out.reverted++; } }
          } catch (e) { out.error = e.message || String(e); out.pending = pending.length; return out; }
        }
      }
      if (pending.length) await new Promise((res) => setTimeout(res, 700));
      if (pending.length && stale()) { out.error = "The Data Was Replaced, So Nothing More Was Undone"; out.pending = pending.length; return out; }
    }
    out.pending = pending.length;
    return out;
  }
  async _undo(eid, idOrIds, more) {
    const u = await this._undoQuiet(eid, idOrIds);
    if (u.error) { this._toast(`⚠️ Couldn't Undo: ${u.error}`); return false; }
    // one toast: a second one would replace the first
    let msg = "";
    if (u.undone.length) {
      const extra = more ? (await more()) || "" : "";
      msg = `↩️ Undone: ${u.undone.length === 1 ? u.undone[0] : `${u.undone.length} entries`}${u.reverted ? ` · Tank${u.reverted > 1 ? "s" : ""} Put Back` : ""}${[...new Set(u.kept)].map((k) => ` · ${k}`).join("")}${extra}`;
    }
    if (u.pending) msg = msg ? `${msg} · ⚠️ ${u.pending} More Not Found (Delete From Recent)` : "⚠️ Couldn't find that entry to undo. Delete it from Recent instead.";
    if (msg && !(u.warned && !u.pending)) this._toast(msg);
    return u.undone.length > 0 && !u.pending;
  }
  // more: as in _toastUndo (run after its Undo worked, e.g. a Health case the entry closed opens again)
  async _logVia(service, data, busyKey, eid, toastSuffix = "", toastMsg = "", more) {
    // a caller that draws again itself right after a save that worked (_drawAfterLog, set just before the call) gets no
    // redraw here too: one redraw, not two in a row
    const later = !!this._drawAfterLog; this._drawAfterLog = false;
    // busy: a card that can mark its buttons busy in place (_busyMark) skips a whole redraw before the save
    if (busyKey) { this._state.busy = busyKey; if (!(typeof this._busyMark === "function" && this._busyMark())) this._render(); }
    // the list pushes that arrive while the save runs wait for the one render below (the data is already in this._data)
    this._holdPush = !!busyKey;
    let r; try { r = await this._script(service, data); } finally { this._holdPush = false; }
    if (busyKey) { this._state.busy = null; }
    const okMsg = toastMsg || `✅ Logged: ${r.summary}${r.note ? ` · ${noteTxt(r.note)}` : ""}${toastSuffix}`;
    if (r.ok && r.id && eid) this._toastUndo(okMsg, eid, r.id, more);
    else if (r.ok) this._toast(okMsg);
    else this._toast(this._failTxt(r.error));
    if (!(later && r.ok)) this._render();
    return r.ok;
  }
  // only the fields that changed; "" clears to empty, numbers stay numbers
  _diff(old, fields) {
    const ch = {};
    for (const [k, v] of Object.entries(fields)) {
      const o = old[k];
      if (Array.isArray(v) ? JSON.stringify(v) !== JSON.stringify(o) : String(v ?? "") !== String(o ?? "")) ch[k] = v;
    }
    return ch;
  }
  // Sync support (cards that set SYNC_LISTS): edits carry an `updated` time and data version `v`,
  // and deletes leave a marker in DELETED_LIST so a synced copy knows the record is gone.
  _syncKind(eid) { return this.SYNC_LISTS ? this.SYNC_LISTS[eid] || null : null; }
  _stamp(eid, d) { if (this._syncKind(eid)) { d.updated = Date.now(); d.v = d.v || 1; } return d; }
  async _tombstone(eid, it) {
    const kind = this._syncKind(eid), id = it ? parse(it.description).id : null;
    if (!kind || !this.DELETED_LIST || !id) return true;
    try {
      await this._hass.callService("todo", "add_item", { entity_id: this.DELETED_LIST, item: String(id), description: JSON.stringify({ id, list: kind, deleted: Date.now(), summary: it.summary, v: 1 }) });
      return true;
    } catch (e) { this._toast(`⚠️ Deleted, But The Change Didn't Save For Syncing: ${e.message || e}`); return false; }
  }
  // a card's extra words for the Deleted toast (what deleting this entry did not do)
  _delNote() { return ""; }
  async _removeLog(eid, uid, label) {
    if (this._delBusy === uid) return; // a third quick tap
    this._delBusy = uid;
    const it = this._items(eid).find((x) => x.uid === uid);
    // (where focus goes once the entry is gone: the next entry's Delete, else the one before, else the page's heading;
    // a screen reader keeps its place in the log instead of starting again from the top: E8 #2)
    try {
      const all = [...this.shadowRoot.querySelectorAll("[data-del]")], k = all.findIndex((b) => b.dataset.del === uid), nb = k >= 0 ? all[k + 1] || all[k - 1] : null;
      const q = (v) => String(v).replace(/["\\]/g, "\\$&");
      this._wantFocus = { sel: nb ? `[data-del="${q(nb.dataset.del)}"]` : "h1, h2, [role=heading]", at: Date.now() };
    } catch (e) { /* no page drawn */ }
    try {
      const res = it ? await this._removeItem(eid, it) : (await this._hass.callService("todo", "remove_item", { entity_id: eid, item: uid }), {});
      // a "marker didn't save" warning stays up instead of being replaced
      // an entry that had changed the tank but could not be put back (its row was renamed or removed since) says so
      const fx = it ? (parse(it.description) || {}).fx : null, changed = !!(fx && typeof fx === "object" && (typeof fx.row === "string" || fx.gear));
      if (!res.warned) this._toast(`🗑️ ${res.head || `Deleted: ${label}`}${res.kept ? ` · ${res.kept}` : res.now ? ` · ${res.now}` : res.reverted ? " · Tank Put Back" : changed && res.reverted === false ? " · Tank Not Changed" : ""}${res.note || ""}${it && !res.head ? this._delNote(eid, it) : ""}`);
    } catch (e) { this._toast(`⚠️ Couldn't Delete: ${e.message || e}`); }
    this._delBusy = null;
    this._state.confirmDel = null; this._render();
  }

  // ---- ask box ----
  async _ask(service) {
    const r = this.shadowRoot;
    const text = r.getElementById("asktext").value.trim();
    if (!text || this._state.asking) return;
    const prevSettings = JSON.stringify(this._settingsDoc());
    Object.assign(this._state, { asking: true, answer: null, askText: text, _askedSettings: prevSettings }); this._render();
    const payload = { text };
    if (this._state.askConv) payload.conversation_id = this._state.askConv;
    const out = await this._script(service, payload);
    if (out.reply !== undefined) {
      if (JSON.stringify(this._settingsDoc()) !== prevSettings) {
        this._state.layoutSaved = true;
        this._state._askedSettings = null;
      }
      this._state.askConv = out.conversation_id || null;
      this._state.answer = { q: text, reply: out.reply || "No answer came back.", done: out.done || [], failed: out.failed || [] };
      this._state.askText = "";
      if ((out.done || []).length) this._toast(`✅ Logged ${out.done.length} thing${out.done.length === 1 ? "" : "s"}`);
    } else {
      this._state._askedSettings = null;
      this._state.answer = { q: text, reply: `⚠️ Couldn't reach Gemini: ${out.error}. Nothing was logged.`, done: [], failed: [] };
    }
    this._state.asking = false;
    const box = this.shadowRoot.getElementById("asktext"); if (box) box.value = this._state.askText || "";
    this._render();
  }
  _askHtml(ph) {
    if (this._config && this._config.ask === false) return ""; // e.g. the phone app, which has no assistant
    const s = this._state;
    return `<div class="ask"><textarea id="asktext" rows="1" placeholder="${esc(ph)}" ${s.asking ? "disabled" : ""}></textarea>
      <button class="primary" id="askbtn" ${s.asking ? "disabled" : ""}>${s.asking ? "⏳" : esc(this._lbl("send", "Send"))}</button></div>
      ${s.asking ? `<div class="answer muted">⏳ Working on: “${esc(s.askText)}”…</div>` : ""}
      ${s.answer ? `<div class="answer"><div class="ahead"><span class="muted">You: ${esc(s.answer.q)}</span><button class="x" id="ansclose">✕</button></div>
        ${s.answer.done.length ? `<div class="good">${s.answer.done.map((d) => `✅ ${esc(d)}`).join("<br>")}</div>` : ""}
        ${s.answer.failed.length ? `<div class="bad">${s.answer.failed.map((d) => `⚠️ Not logged: ${esc(d)}`).join("<br>")}</div>` : ""}
        <div>${esc(s.answer.reply)}</div></div>` : ""}`;
  }

  // ---- uniform page structure helpers ----
  _headHtml({ titleHtml, summary, subKey = "subtitle", subDef = "", extraBtn = "" }) {
    return `<div class="head"><div><div class="title" role="heading" aria-level="2">${titleHtml}</div><div class="big">${esc(summary)}</div><div class="muted">${esc(this._lbl(subKey, subDef))}</div></div>
      <div class="hbtns${((extraBtn || "").match(/<button/g) || []).length >= 2 ? " four" : ""}"><button class="primary alt" id="buyopen">${esc(this._lbl("purchase", "🧾 Purchase"))}</button><button class="primary alt" id="saleopen">${esc(this._lbl("sale", "💵 Sale"))}</button>${extraBtn}</div></div>`;
  }
  _sect(title, opts = {}) {
    const label = opts.rawTitle ? title : esc(title);
    const sub = opts.sub ? ` <span class="muted small">${opts.sub}</span>` : "";
    // (a heading with buttons beside it: the heading is its words only, so a screen reader doesn't read the buttons as part of it)
    // (the Siphon app only: the dashboard draws exactly as before, test510)
    const split = opts.right && typeof this._app === "function" && this._app();
    if (opts.major) return split ? `<div class="sect2"><span role="heading" aria-level="3">${label}${sub}</span>${opts.right}</div>` : `<div class="sect2" role="heading" aria-level="3"><span>${label}${sub}</span>${opts.right || ""}</div>`;
    if (opts.right) return split ? `<div class="sect sect-row"><span role="heading" aria-level="4">${label}${sub}</span>${opts.right}</div>` : `<div class="sect sect-row" role="heading" aria-level="4"><span>${label}${sub}</span>${opts.right}</div>`;
    return `<div class="sect" role="heading" aria-level="4">${label}${sub}</div>`;
  }
  _archivedHtml(items) {
    return items.length
      ? `<div class="muted small" style="margin-top:12px">Archived: ${items.map((x) => `<button class="link small" data-open="${esc(x.key)}">${esc(x.name)}</button>`).join(", ")}</div>`
      : "";
  }
  _itemFooterHtml({ archived, confirmKey, extraHtml = "" }) {
    const conf = this._state.confirmArch === confirmKey;
    return `<div class="foot"><button class="link" id="editbtn">✏️ Edit</button>${extraHtml}<button class="link danger footarch" id="archbtn">${archived ? "♻️ Unarchive" : conf ? "Tap Again To Archive" : "🗄️ Archive"}</button></div>`;
  }
  _itemModalHtml({ titleHtml, subtitle = "", alerts = [], quickHtml = "", statusHtml = "", blocksHtml = "", logFormHtml = "", recentHtml = "", detailsTitle = "Details & Notes", detailsHtml = "", footerHtml = "" }) {
    return `<div class="overlay" id="ov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${titleHtml}</div><button class="x" id="close" aria-label="Close">✕</button></div>
      ${subtitle ? `<div class="msub">${esc(subtitle)}</div>` : ""}
      ${alerts.map((x) => `<div class="banner">⚠️ ${esc(x)}</div>`).join("")}
      ${quickHtml}
      ${this._sect("Status")}${statusHtml}
      ${blocksHtml}
      ${this._sect("Log Something")}${logFormHtml}
      ${this._sect("Recent")}${recentHtml}
      ${detailsHtml ? `<details><summary class="sect">${esc(detailsTitle)}</summary>${detailsHtml}</details>` : ""}
      ${footerHtml}
    </div></div>`;
  }

  // ---- shared money tile & modal ----
  // the main-page tile: one line for This Month and one for This Year (In · Spent · Net); details are in the popup
  _moneyTileHtml({ sales = [], spends = [], extraStatsHtml = "", hasActivity, slim = false, noteLine = "" }) {
    // slim: one quiet line that still opens the Money popup (for pages where the big numbers aren't wanted)
    if (slim) return `<button class="money slim" id="moneyopen"><span>💰 Money</span><span class="muted small">Purchases &amp; Sales ›</span></button>`;
    const t = MONEY.tile(sales, spends, todayStr());
    const active = hasActivity !== undefined ? hasActivity : (sales.length > 0 || spends.length > 0);
    // each amount comes three ways: exact, whole dollars, and short ($1.4k); the tile shows the longest that fits, and the
    // layout steps down as the room shrinks (a phone, large text): labels beside the amounts, then above them, then one
    // amount a line, then short amounts. Never cut off. The steps are worked out from the amounts' widths in em (fitCls; CSS container query)
    // (whole dollars as the tables round them: halves away from 0; the whole Net is whole In − whole Spent, so it adds up)
    const rw = (v) => Math.sign(v) * Math.round(Math.abs(v));
    const forms = (x) => [[fmtMoney(x.in), fmtMoney(rw(x.in)), shortMoney(x.in)], [fmtMoney(x.spent), fmtMoney(rw(x.spent)), shortMoney(x.spent)], [signMoney(x.net), signMoney(rw(x.in) - rw(x.spent)), shortMoney(rw(x.in) - rw(x.spent), true)]];
    const F = [forms(t.month), forms(t.year)];
    const wid = (k) => 1.02 * Math.max(3, ...F.flatMap((r) => r.map((f) => emOf(f[k])))) + 0.15;
    const lab = 0.9 * Math.max(emOf("This Month"), emOf("This Year")), title = 0.95 * emOf("💰 Money"), gap = 0.5;
    const labCol = Math.max(lab, title) + gap;
    const fit = [fitCls("mtfa", labCol + 3 * wid(0) + 2 * gap), fitCls("mtfb", labCol + 3 * wid(1) + 2 * gap), fitCls("mtfd", 3 * wid(1) + 2 * gap), fitCls("mtfe", 0.6 + 0.85 * emOf("Spent") + gap + wid(1))].join(" ");
    const kinds = ["In", "Spent", "Net"];
    const three = (f, i) => `<span class="mt-k muted">${kinds[i]}</span><span class="mt-n"><span class="mt-x">${f[0]}</span><span class="mt-w">${f[1]}</span><span class="mt-s">${f[2]}</span></span>`;
    const line = (label, x, f) => `<span class="mt-l muted">${label}</span>${f.map((ff, i) => `<span class="mt-v${i === 2 ? ` ${signCls(x.net)}` : ""}">${three(ff, i)}</span>`).join("")}`;
    // the money entries ever logged (any year): none at all says "Nothing Logged Yet", none this year "Nothing Yet This Year"
    const anyEver = sales.length > 0 || spends.length > 0;
    return `<button class="money mtile" id="moneyopen" aria-label="Money: This Month In ${fmtMoney(t.month.in)}, Spent ${fmtMoney(t.month.spent)}, Net ${signMoney(t.month.net)}. This Year In ${fmtMoney(t.year.in)}, Spent ${fmtMoney(t.year.spent)}, Net ${signMoney(t.year.net)}. Open Money">
      <div class="mt-grid" data-fit="${fit}"><span class="mt-l mt-h">💰 Money</span><span class="mt-h muted">In</span><span class="mt-h muted">Spent</span><span class="mt-h muted">Net</span>
      ${line("This Month", t.month, F[0])}${line("This Year", t.year, F[1])}</div>
      ${extraStatsHtml ? `<div class="mt-extra">${extraStatsHtml}</div>` : ""}
      <div class="muted small mt-foot">${active ? "" : `${anyEver ? "Nothing Yet This Year" : "Nothing Logged Yet"}<br>`}${noteLine ? `${esc(noteLine)}<br>` : ""}Details ›</div>
    </button>`;
  }
  // long Money lists show the newest N with a Show More button (like Recent in the item popup)
  _moreHtml(id, n, total) {
    return total > n ? `<div class="muted small" style="margin-top:8px">Showing the newest ${n} of ${total}</div><button class="primary alt wide" id="${id}" style="min-height:44px;margin-top:6px">Show More</button>` : "";
  }
  // the chosen period and tab, kept per device (like the money tile switch); the period only when it's a quick one
  _moneyViewKey() { return `arc/${(this.localName || "card").toLowerCase()}/pref.moneyView`; }
  _moneyView() { try { const v = JSON.parse(window.localStorage.getItem(this._moneyViewKey()) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } }
  _saveMoneyView(patch) { try { window.localStorage.setItem(this._moneyViewKey(), JSON.stringify({ ...this._moneyView(), ...patch })); } catch (e) { /* not kept on this device: the popup still works */ } }
  // the period the popup opens on: the one last picked from the quick buttons (if still allowed), else This Month
  _moneyOpenState() {
    const today = todayStr(), v = this._moneyView();
    let per = MONEY.preset(MONEY_PRESETS.some(([n]) => n === v.preset) ? v.preset : "thisMonth", today);
    if (!this._proYears() && !MONEY.free(per, today)) per = MONEY.preset("thisMonth", today);
    // a remembered In / Out filter opens as All: the filter is kept only while the popup is open
    const tab = typeof v.tab === "string" ? (v.tab === "sales" || v.tab === "buys" ? "txn" : v.tab) : "cat";
    return { moneyPer: per, moneyTab: tab, moneyQ: "", moneySaleN: 20, moneyBuyN: 20, moneyTxnN: 20, moneyOpen: [], moneyOpenN: {}, moneySheet: false, moneyEntry: null, moneyAttn: false, moneyRename: null, moneySettings: false, moneyOrders: false, moneySort: null };
  }
  // open the popup on one entry (Search): its month, on the Sales or Purchases list
  _moneyFocusOn(d, isSale) {
    const date = String((d && d.date) || "");
    Object.assign(this._state, this._moneyOpenState(), { moneyPer: /^\d{4}-\d{2}/.test(date) ? { k: "month", a: date.slice(0, 7) } : { k: "all", a: "" }, moneyTab: isSale ? "sales" : "buys" });
  }
  // the period the Money popup shows
  _moneyPerNow() { const s = this._state; return MONEY.valid(s.moneyPer) ? s.moneyPer : MONEY.preset("thisMonth", todayStr()); }
  _setMoneyPer(per) {
    const s = this._state, today = todayStr();
    if (!MONEY.valid(per)) return;
    Object.assign(s, { moneyPer: per, moneySaleN: 20, moneyBuyN: 20, moneyTxnN: 20, moneyOpen: [], moneyOpenN: {}, confirmDel: null });
    const p = MONEY.presetOf(per, today); if (p) this._saveMoneyView({ preset: p });
    this._render();
  }
  // one Money entry as a row: a coloured dot (green Sale, orange Purchase, blue Trade), name, "5 × $6.50 = $32.50", date,
  // tank (not when it's the item's own name), To / From, platform; the amount. Tapping it opens its details right under it
  // (every field, Edit, Delete); tapping it again closes them. One open at a time.
  _moneyItemHtml({ e, sale }, eid, by, needs = false) {
    const s = this._state, it = (e && e.item) || {};
    try {
      if (s.editLog === it.uid && it.uid) return this._editLogHtml(it);
      const d = it._d || parse(it.description) || {};
      // the title is just the name; how many is in the subline: "5 × $12 = $60", or "6 Sold" when there's no unit price
      const qty = MONEY.qtyOf(e), unit = e.noPrice ? "" : MONEY.unitText(e.price, qty);
      const what = e.what || it.summary || "";
      const kind = sale ? (e.isTrade ? "trade" : "in") : "out", kindName = sale ? (e.isTrade ? "Trade" : "Sale") : e.refund ? "Refund" : "Purchase";
      const count = unit || (qty > 0 ? `${qty} ${sale ? (e.isTrade ? "Traded" : "Sold") : "Bought"}` : "");
      const src = sale ? "" : MONEY.personName(MONEY.sellerOf(e)), plat = MONEY.platformName(e.platform || d.platform), fee = sale ? MONEY.feeOf(e) : 0;
      const who = by === "buyer" ? "" : sale || e.refund ? (e.buyer ? `To ${MONEY.personName(e.buyer)}` : "") : src ? `From ${src}` : "";
      // the tank: not when there is none, nor when it is the item's own name
      const sameName = MONEY.fold(String(e.entity || "").trim()) === MONEY.fold(String(e.what || "").trim());
      // an online order: "📦 On Order", "Arrived Dec 23 (2 DOA)" or "Order Cancelled"
      const ord = sale ? "" : MONEY.orderOf(e), ordTxt = ord === "open" ? "📦 On Order" : ord === "arrived" ? `Arrived${d.arrived ? ` ${prettyIn(d.arrived)}` : ""}${+d.doa > 0 ? ` (${d.doa} DOA)` : ""}` : ord === "cancelled" ? "Order Cancelled" : "";
      const sub = [count, e.date ? prettyIn(e.date) : "Undated", by !== "entity" && !sameName && !MONEY.noTank(e) ? e.entity : "", who, by !== "platform" ? plat : "", fee > MONEY.postOf(e) ? `Fees ${fmtMoney(Math.round((fee - MONEY.postOf(e)) * 100) / 100)}` : "", MONEY.postOf(e) ? `Postage ${fmtMoney(MONEY.postOf(e))}` : ""].concat(ordTxt ? [ordTxt] : []).filter(Boolean).join(" · ");
      const free = !e.noPrice && !(+e.price > 0);
      const amt = e.noPrice ? "No Price" : free ? "Free" : sale ? `+${fmtMoney(e.price)}` : `−${fmtMoney(e.price)}`;
      const miss = needs ? MONEY.needs(e, sale) : [];
      const open = s.moneyEntry === it.uid, ctx = this._moneyCtx || {};
      return `<button class="logline mitem${open ? " open" : ""}" data-mentry="${esc(it.uid)}" aria-expanded="${open}"${open ? ` aria-controls="mentry"` : ""}><span class="mdot2 ${kind}" aria-hidden="true"></span><span class="mi-main"><span class="mi1"><span class="mkind msr">${kindName}: </span><b>${esc(what)}</b>${d.note ? ` <span class="mnote" title="Has A Note" aria-label="Has A Note">📝</span>` : ""}</span><span class="muted small mi-sub">${esc(sub)}</span>${miss.length ? `<span class="small warnc mi-sub mi-miss">${esc(MONEY.needsText(miss))}</span>` : ""}</span><span class="mamt ${e.noPrice || free ? "muted" : sale ? "inc" : "outc"}">${amt}</span></button>${open ? this._moneyEntryHtml({ e, sale }, eid, ctx.entityLabel || "Tank", ctx.sales || []) : ""}`;
    } catch (err) { return `<div class="logline mitem"><div class="bad">⚠️ Can't Show This One</div></div>`; }
  }
  // the entries behind one breakdown row, newest first (10, then Show More); each opens the entry sheet
  _moneyDrillHtml(id, list, key, tab, eid, name) {
    const s = this._state, nn = (s.moneyOpenN && s.moneyOpenN[key]) || 10;
    // Group By Item: rename every entry with this name (all periods), e.g. to merge two spellings
    let renameHtml = "";
    if (tab === "item" && key) {
      const rn = s.moneyRename && s.moneyRename.key === key ? s.moneyRename : null, n = this._moneyRenameList(key).length;
      renameHtml = !rn ? `<div class="mrename"><button class="link small" data-mrename="${esc(key)}">✏️ Rename</button></div>`
        : rn.step === "confirm" ? `<div class="mrename" role="group" aria-label="Rename"><div>Rename ${plural(n, "Entry", "Entries")} From “${esc(name)}” To “${esc(rn.shown || rn.to)}”?</div><div class="mentrybtns"><button class="primary alt" id="mrncancel">Cancel</button><button class="primary" id="mrngo" ${s.busy === "rename" ? "disabled" : ""}>Rename</button></div></div>`
        : `<div class="mrename" role="group" aria-label="Rename"><label>New Name For ${esc(name)}<input id="mrnto" maxlength="200" value="${esc(rn.to != null ? rn.to : name)}" list="mrnto_l" autocomplete="off"></label><datalist id="mrnto_l">${(this._moneyCtx && this._moneyCtx.names || []).map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist><div class="mentrybtns"><button class="primary alt" id="mrncancel">Cancel</button><button class="primary" id="mrnnext">Next</button></div></div>`;
    }
    const items = list.slice(0, nn).map((x) => this._moneyItemHtml(x, eid, tab)).join("");
    const more = list.length > nn ? `<div class="muted small" style="margin-top:8px">Showing the newest ${nn} of ${list.length}</div><button class="primary alt wide" data-mgmore="${esc(key)}" style="min-height:44px;margin-top:6px">Show More</button>` : "";
    return `<div class="mdrill" id="${id}" role="group" aria-label="${esc(name)} Entries">${renameHtml}${items || `<div class="muted small">Nothing Logged</div>`}${more}</div>`;
  }
  // every money entry (all periods) whose name folds to this key, as { e, sale }
  _moneyRenameList(key) {
    const c = this._moneyCtx || {};
    return [...(c.sales || []).map((e) => ({ e, sale: true })), ...(c.spends || []).map((e) => ({ e, sale: false })), ...(c.unpriced || []).map((e) => ({ e, sale: !!e.sale }))].filter((x) => x.e.item && MONEY.itemKey(x.e) === key);
  }
  // the name an entry is saved with when renamed to `to` (a card may tidy it: Fish capitalizes a livestock name)
  _moneySavedName(eid, old, d) { return d.what; }
  // the new name as the rename will save it: the most common of the entries' saved names
  _moneyRenameShown(list, to) {
    const n = Object.create(null);
    list.forEach(({ e }) => { const old = (e.item && (e.item._d || parse(e.item.description))) || {}; const w = this._moneySavedName(this._moneyEid, old, { ...old, what: to }) || to; n[w] = (n[w] || 0) + 1; });
    return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || to;
  }
  // renames them all through the same path as Edit Entry (each one stamped and saved; a card's script recount included)
  async _moneyRename(key, to, eid) {
    const s = this._state, list = this._moneyRenameList(key);
    if (s.busy) return;
    s.busy = "rename"; this._render();
    let ok = 0, err = "";
    const notes = [], saved = Object.create(null);
    for (const { e } of list) {
      const it = this._items(eid).find((x) => x.uid === e.item.uid);
      if (!it) { err = err || "An Entry Is Gone"; continue; }
      const old = parse(it.description) || {};
      if (old.what === to) { ok++; continue; }
      // a rename in Money changes only the name on the entry: an entry that counts on a tank's livestock row stays on that
      // row (into "keep"; never moved to another row or a new one, even one with this exact name)
      const d = { ...old, what: to, into: "keep" };
      try {
        const r = await this._commitEdit(eid, it, old, d, this._summaryFor(d, it.summary));
        if (r && r.error) err = err || r.error; else { ok++; const w = this._moneySavedName(eid, old, { ...old, what: to }) || to; saved[w] = (saved[w] || 0) + 1; if (r && r.note) notes.push(`${old.what || "Entry"}${String(r.note)}`); }
      } catch (x) { err = err || (x.message || String(x)); }
    }
    s.busy = null; s.moneyRename = null;
    // anything beyond the rename itself (a number that changed) is said, entry by entry
    const shown = Object.keys(saved).sort((a, b) => saved[b] - saved[a])[0] || to;
    if (!err) { s.moneyOpen = [MONEY.itemKey({ what: to })]; this._toast(`✅ Renamed ${plural(ok, "Entry", "Entries")} To ${shown}${notes.length ? ` · ${notes.join(" · ")}` : ""}`); }
    else this._toast(`⚠️ Renamed ${ok} Of ${list.length}: ${err}`);
    this._render();
  }
  // the names already used in money entries, newest first, one per spelling (case ignored); a tank's own first
  _moneyNames(tankId, sales, spends) {
    const c = this._moneyCtx || {}, all = [...(sales || c.sales || []), ...(spends || c.spends || [])].filter((e) => e.what).sort((a, b) => (b.sortKey || 0) - (a.sortKey || 0));
    const tid = (e) => ((e.item && e.item._d) || {}).tankId;
    const pick = tankId ? all.filter((e) => tid(e) === tankId).concat(all.filter((e) => tid(e) !== tankId)) : all;
    const seen = new Set(), out = [];
    pick.forEach((e) => { const n = String(e.what).trim().replace(/\s+/g, " "), k = MONEY.fold(n); if (n && !seen.has(k)) { seen.add(k); out.push(n); } });
    return out;
  }
  // a card's actions for an online order in its details (Fish: Arrived, Cancel Order); "" for none
  _moneyOrderHtml() { return ""; }
  // an entry's details, under its row: every field, with Edit (the usual Edit Entry) and Delete (tap twice)
  _moneyEntryHtml({ e, sale }, eid, entityLabel, sales) {
    const s = this._state, it = e.item || {}, d = it._d || parse(it.description) || {};
    const qty = MONEY.qtyOf(e), fee = sale ? MONEY.feeOf(e) : 0;
    const kindName = sale ? (e.isTrade ? "Trade" : "Sale") : "Purchase", kind = sale ? (e.isTrade ? "trade" : "in") : "out";
    const each = !e.noPrice && qty > 1 && e.price > 0 ? MONEY.eachText(e.price, qty).replace(/^= /, "").replace(/ each$/, "") : "";
    // how many times this buyer has bought (all time, sales only)
    const bk = MONEY.fold(String(e.buyer || "").trim()), times = sale && bk ? sales.filter((x) => !x.isTrade && MONEY.fold(String(x.buyer || "").trim()) === bk).length : 0;
    const miss = MONEY.needs(e, sale);
    const rows = [
      ["Date", e.date ? prettyIn(e.date, true) : "Undated"],
      [entityLabel, MONEY.noTank(e) ? "None" : e.entity],
      ["Category", e.cat && e.cat !== "Other" ? showLabel(e.cat) : ""],
      ["How Many", qty ? String(qty) : ""],
      ["Each", each],
      sale ? [e.isTrade ? "Traded With" : "Buyer", e.buyer ? `${MONEY.personName(e.buyer)}${times > 1 ? ` · Bought ${times} Times` : ""}` : ""] : ["From", MONEY.personName(MONEY.sellerOf(e))],
      ["Platform", MONEY.platformName(e.platform || d.platform)],
      ["Shipping Charged", sale && MONEY.shipInOf(e) ? fmtMoney(MONEY.shipInOf(e)) : ""],
      ["Postage Paid", sale && MONEY.postOf(e) ? fmtMoney(MONEY.postOf(e)) : ""],
      ["Fees", fee ? `${fee > MONEY.postOf(e) ? fmtMoney(Math.round((fee - MONEY.postOf(e)) * 100) / 100) : ""}${MONEY.postOf(e) ? `${fee > MONEY.postOf(e) ? " + " : ""}${fmtMoney(MONEY.postOf(e))} Postage` : ""} · You Kept ${fmtMoney(Math.round((e.price - fee) * 100) / 100)}` : ""],
      ["Note", d.note ? this._noteShown(d.note) : ""],
    ].filter(([, v]) => v);
    const conf = s.confirmDel === it.uid;
    const amt = e.noPrice ? "No Price" : !(+e.price > 0) ? "Free" : `${sale ? "+" : "−"}${fmtMoney(e.price)}`;
    return `<div class="mentry" id="mentry" role="region" aria-label="${esc(e.what || it.summary || kindName)} Details">
      <div class="mentryamt"><span class="muted">${kindName}</span> <span class="big ${e.noPrice ? "muted" : sale ? "inc" : "outc"}">${amt}</span></div>
      ${miss.length ? `<div class="small warnc" style="margin:4px 0">${esc(MONEY.needsText(miss))}</div>` : ""}
      ${this._moneyOrderHtml({ e, sale }, eid)}
      ${rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join("")}
      <div class="mentrybtns"><button class="primary alt" id="mentryedit" data-uid="${esc(it.uid)}" data-eid="${esc(eid)}">✏️ Edit</button><button class="primary alt mentrydel${conf ? " on" : ""}" id="mentrydel" data-uid="${esc(it.uid)}" data-eid="${esc(eid)}" data-label="${esc(it.summary || "")}">${conf ? "Tap Again To Delete" : "🗑️ Delete"}</button></div>
    </div>`;
  }
  // hasSource: the card's Purchase form has a From field (Who then lists purchases too)
  // richItems: Transactions drawn as Money rows (dot, unit price, who, platform) that open the entry sheet; otherwise as the
  // card's own log lines (logOpts). unpriced: sales / purchases saved without a price (only listed under Need A Look)
  // settingsHtml: the card's own Money settings, behind ⚙ in the header
  // byPeriod: the card's By section already follows the period picked (no "covers all years" note)
  _moneyModalHtml({ logEid, logOpts, entityLabel, sales = [], spends = [], unpriced = [], extraKvs = [], byHtml, footHtml = "", settingsHtml = "", hasSource = false, richItems = false, byPeriod = false, emptyHtml = "", emptyOnly = false }) {
    const s = this._state, today = todayStr(), yr = today.slice(0, 4);
    const pro = this._proYears();
    // MONEY_CORK (the Reptiles card only): Corkbark's Money wording wins (Stephen, Jan 1 2027; Duet E17 #5): a total against
    // a period that had $0 of it says the dollars ("↑ $170.11 vs Nov", not "None In Nov"), the sales' fees are their own
    // "Fees" row in the Category breakdown, and there is no "Need A Look" line (unpriced entries are listed in Transactions
    // instead, as Corkbark lists them in See All Money). Siphon's and Leaflitter's cards keep their own wording.
    const ck = !!this.MONEY_CORK;
    // what an open row's details need (the entity's name, all sales for "Bought N Times"); an entry gone since is closed
    this._moneyCtx = { entityLabel, sales, spends, unpriced }; this._moneyEid = logEid;
    this._moneyCtx.names = this._moneyNames("");
    if (s.moneyEntry && ![...sales, ...spends, ...unpriced].some((x) => x.item && x.item.uid === s.moneyEntry)) s.moneyEntry = null;
    const per = MONEY.valid(s.moneyPer) ? s.moneyPer : MONEY.preset("thisMonth", today);
    const locked = !pro && !MONEY.free(per, today);
    const perLabel = MONEY.label(per);
    const preset = MONEY.presetOf(per, today);

    // period: ‹ [December 2026 ▾] ›; the label opens a sheet with the quick periods and the Year / Month pickers
    const sheetOpen = !!s.moneySheet, first = MONEY.first(sales, spends, today);
    this._moneyFirst = first;
    const chips = MONEY_PRESETS.map(([n, t]) => {
      const lockMark = !pro && !MONEY.free(MONEY.preset(n, today), today) ? " ⭐" : "";
      return `<button class="mchip segb${n === preset ? " on" : ""}" data-mper="${n}" aria-pressed="${n === preset}">${t}${lockMark}</button>`;
    }).join("");
    const unit = per.k === "year" ? "Year" : "Month";
    // (the last word and the ▾ stay together when the label wraps: "All" / "Time ▾")
    const perWords = perLabel.split(" "), perLast = perWords.pop();
    const perBtn = `<button class="mlabel mperbtn" id="mperbtn" aria-haspopup="true" aria-expanded="${sheetOpen}" aria-controls="msheet" aria-label="Period: ${esc(perLabel)}. Change Period">${perWords.length ? `${esc(perWords.join(" "))} ` : ""}<span class="mpertail">${esc(perLast)}</span></button>`;
    // an easy way back once the period isn't This Month: a small chip beside the label (under it when the row is too narrow)
    const todayChip = preset === "thisMonth" ? "" : `<button class="mchip mtoday" id="mtoday" aria-label="Back To This Month">↩ This Month</button>`;
    const mid = `<span class="mnavmid">${perBtn}${todayChip}</span>`;
    const nav = per.k === "all" ? `<div class="mnav"><span class="mstep-sp"></span>${mid}<span class="mstep-sp"></span></div>`
      : `<div class="mnav"><button class="mstep" id="mprev" aria-label="Previous ${unit}" ${MONEY.canStep(per, -1, today, first) ? "" : "disabled"}>‹</button>${mid}<button class="mstep" id="mnext" aria-label="Next ${unit}" ${MONEY.canStep(per, 1, today, first) ? "" : "disabled"}>›</button></div>`;
    const todayHtml = "";
    const years = MONEY.years(sales, spends, today);
    const pickYear = per.k === "all" ? "all" : per.a.slice(0, 4);
    if (pickYear !== "all" && !years.includes(pickYear)) { years.push(pickYear); years.sort().reverse(); }
    const lastM = ymAdd(today.slice(0, 7), -1);
    // (a past year is Pro, also last year in January: its whole year opens locked; only Last Month in it is free)
    const yearLocked = (y) => !pro && y !== yr;
    const yearSel = `<label>Year<select id="mpyear"><option value="all" ${pickYear === "all" ? "selected" : ""}>All Time${pro ? "" : " (Pro)"}</option>${years.map((y) => `<option value="${y}" ${y === pickYear ? "selected" : ""}>${y}${yearLocked(y) ? " (Pro)" : ""}</option>`).join("")}</select></label>`;
    const monthSel = `<label>Month<select id="mpmonth" ${pickYear === "all" ? "disabled" : ""}><option value="" ${per.k !== "month" ? "selected" : ""}>Whole Year${!pro && pickYear !== yr ? " (Pro)" : ""}</option>${MONTHS.map((m, i) => { const ym = `${pickYear}-${String(i + 1).padStart(2, "0")}`; const future = ym > today.slice(0, 7); return future ? "" : `<option value="${ym.slice(5)}" ${per.k === "month" && per.a === ym ? "selected" : ""}>${m}${!pro && pickYear !== "all" && !MONEY.free({ k: "month", a: ym }, today) ? " (Pro)" : ""}</option>`; }).join("")}</select></label>`;
    const perHtml = `<div class="mper">${nav}${todayHtml}<div class="msheet" id="msheet" role="group" aria-label="Pick A Period"${sheetOpen ? "" : " hidden"}><div class="mchips">${chips}</div><div class="mpick">${yearSel}${monthSel}</div></div></div>`;

    const lockHtml = `<div class="mlock"><div>Totals before ${esc(yr)}${lastM.slice(0, 4) < yr ? " (except Last Month)" : ""} come with Siphon Pro. Your entries are still listed under Transactions.</div><button class="link" id="moneypro">⭐ Past Years With Siphon Pro</button></div>`;

    // one summary row for the period, each total against the period before (not when that one is Pro-only here)
    const T = MONEY.totals(sales, spends, per);
    // (an empty period only says "Nothing Logged In …" under its $0 totals)
    // nothing to compare with when the period before is wholly before the first entry
    const prevPer = MONEY.prev(per), first0 = MONEY.first(sales, spends, today);
    const prevInData = prevPer && (prevPer.k === "month" ? prevPer.a >= first0 : prevPer.a >= first0.slice(0, 4));
    const Tp = prevPer && prevInData && (pro || MONEY.free(prevPer, today)) && (T.nSales + T.nTrades + T.nBuys + (T.nRefunds || 0)) ? MONEY.totals(sales, spends, prevPer) : null;
    const vs = prevPer ? (prevPer.k === "month" ? MONTHS[+prevPer.a.slice(5, 7) - 1].slice(0, 3) : prevPer.a) : "";
    // each comparison in pieces that wrap whole under its own column: "↑ $1,239.35" (or "↑ $1.2k" when the column is narrow)
    // then "vs Nov"
    const cmpW = [];
    const cmp = (kind, c, p) => {
      let x = Tp ? MONEY.change(c, p, kind) : null;
      if (!x) return "";
      if (ck && x.text === "none") x = { text: `${c > p ? "↑" : "↓"} ${fmtMoney(Math.round(Math.abs(c - p) * 100) / 100)}`, cls: x.cls };
      const k = { in: "In", spent: "Spent", net: "Net" }[kind];
      if (x.text === "same" || x.text === "none") { const t = x.text === "same" ? `Same As ${vs}` : `None In ${vs}`; cmpW.push(Math.max(...t.split(" ").map(emOf))); return `<div class="mcmp ${x.cls}" data-k="${k}">${esc(t)}</div>`; }
      const m = x.text.match(/^([↑↓]) \$([\d,.]+)$/), sh = m && +m[2].replace(/,/g, "") >= 1000 ? `${m[1]} ${shortMoney(+m[2].replace(/,/g, ""))}` : x.text;
      cmpW.push(emOf(sh), emOf(`vs ${vs}`)); cmpW.x = Math.max(cmpW.x || 0, emOf(x.text));
      const val = sh === x.text ? `<span class="mcv">${esc(x.text)}</span>` : `<span class="mcv"><span class="mc-x">${esc(x.text)}</span><span class="mc-s">${esc(sh)}</span></span>`;
      return `<div class="mcmp ${x.cls}" data-k="${k}">${val} <span class="mcv">vs ${esc(vs)}</span></div>`;
    };
    // one line: "3 Sales · 2 Purchases · 67 Items · Avg $5.17"
    const counts = [T.nSales ? plural(T.nSales, "Sale") : "", T.nTrades ? plural(T.nTrades, "Trade") : "", T.nBuys ? plural(T.nBuys, "Purchase") : "", T.nRefunds ? plural(T.nRefunds, "Refund") : "", T.items ? `${T.items} Sold` : "", T.items && T.avg ? `Avg ${fmtMoney(T.avg)} Each` : ""].filter(Boolean).join(" · ");
    // a year or All Time: net per month and the best month, on a line of their own
    const mo = MONEY.monthly(sales, spends, per, today, first0);
    // (the same decimals as the summary: whole dollars when its totals are whole, halves away from 0)
    const moCents = [T.in, T.spent, T.net].some((v) => Math.round(Math.abs(+v || 0) * 100) % 100 !== 0);
    const moM = (v) => signMoney(moCents ? v : Math.sign(v) * Math.round(Math.abs(v)));
    const moLine = mo && (T.nSales + T.nTrades + T.nBuys + (T.nRefunds || 0)) ? [`Avg ${moM(mo.avg)}/Month`, mo.best ? `Best Month: ${per.k === "year" ? MONTHS[+mo.best.ym.slice(5) - 1] : MONEY.label({ k: "month", a: mo.best.ym })} (${moM(mo.best.net)})` : ""].filter(Boolean).join(" · ") : "";
    // Need A Look: the period's entries missing a price, How Many (a sale) or a category
    const pUnpriced = unpriced.filter((e) => MONEY.inPer(e, per));
    const attn = [...sales.filter((e) => MONEY.inPer(e, per)).map((e) => ({ e, sale: true })), ...spends.filter((e) => MONEY.inPer(e, per)).map((e) => ({ e, sale: false })), ...pUnpriced.map((e) => ({ e, sale: !!e.sale }))].filter((x) => MONEY.needs(x.e, x.sale).length);
    const attnHtml = attn.length && !ck ? `<button class="link small mattn" id="mattn">⚠️ ${attn.length} Need${attn.length === 1 ? "s" : ""} A Look</button>` : "";
    // the comparisons sit in their own row under the totals, on the same three columns
    const cmps = [cmp("in", T.in, Tp && Tp.in), cmp("spent", T.spent, Tp && Tp.spent), cmp("net", T.net, Tp && Tp.net)];
    // Spent includes the sales' fees (platform cuts, shipping), said under it when there are any; Net = In − Spent
    // the three summary figures match: when any has cents, all show cents ($565.00 beside $326.65)
    const sumCents = [T.in, T.spent, T.net].some((v) => Math.round(Math.abs(+v || 0) * 100) % 100 !== 0);
    const c2 = (txt) => (sumCents && !txt.includes(".") ? `${txt}.00` : txt);
    // the totals never break mid-number: smaller when three don't fit side by side, then one a line (fitCls, in em)
    const sumV = [c2(fmtMoney(T.in)), c2(fmtMoney(T.spent)), c2(signMoney(T.net))];
    const colW = (f) => Math.max(...sumV.map((v) => f * emOf(v)), 0.8 * emOf("Spent") + 1);
    const gapS = 0.55, need3 = (f) => 3 * colW(f) + 2 * gapS;
    const cmpNeed = (w) => 3 * 0.78 * w + 2 * gapS;
    const sumFit = [fitCls("msfs", need3(1.15)), fitCls("msfb", need3(1)), cmpW.length ? fitCls("mcfs", cmpNeed(Math.max(cmpW.x || 0, ...cmpW))) : ""].filter(Boolean).join(" ");
    const sumHtml = `<div class="msumc"><div class="msum" data-fit="${sumFit}"><div><div class="muted small"><i class="mdot in"></i>In</div><div class="big">${sumV[0]}</div>${T.shipIn ? `<div class="small muted mfee">incl. ${fmtMoney(T.shipIn)} Shipping</div>` : ""}</div><div><div class="muted small"><i class="mdot out"></i>Spent</div><div class="big">${sumV[1]}</div>${T.fees ? `<div class="small muted mfee">incl. ${[T.fees > T.postage ? `${fmtMoney(Math.round((T.fees - T.postage) * 100) / 100)} Fees` : "", T.postage ? `${fmtMoney(T.postage)} Postage` : ""].filter(Boolean).join(" · ")}</div>` : ""}</div><div><div class="muted small">Net</div><div class="big ${signCls(T.net)}">${sumV[2]}</div></div></div>
      ${cmps.some(Boolean) ? `<div class="mcmps" data-fit="${sumFit}">${cmps.map((c) => `<div>${c}</div>`).join("")}</div>` : ""}</div>
      <div class="mcountrow"><span class="muted small mcount">${counts || `Nothing Logged In ${esc(perLabel)}`}</span>${attnHtml}</div>${emptyHtml && !emptyOnly && !sales.length && !spends.length && !unpriced.length ? emptyHtml : ""}${moLine ? `<div class="muted small mmonthly">${moLine}</div>` : ""}
      ${extraKvs.filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><span>${v}</span></div>`).join("")}`;

    // bar chart: In and Spent bars with a light top-of-scale label; the window never moves when a bar is picked
    // (a month or a year: that year's Jan–Dec, months still to come are dimmed and can't be picked; All Time: one per year)
    const bars = MONEY.bars(sales, spends, per, today);
    const barLocked = (b) => !pro && !MONEY.free(b.per, today);
    const future = (b) => b.per.k === "month" && b.per.a > today.slice(0, 7);
    const hi = Math.max(0, ...bars.filter((b) => !barLocked(b) && !future(b)).map((b) => Math.max(b.in, b.spent)));
    const h = (v) => (hi > 0 && v > 0 ? Math.max(2, Math.round((v / hi) * 100)) : 0);
    const barLab = (p) => (p.k === "year" ? `’${p.a.slice(2)}` : MONTHS[+p.a.slice(5, 7) - 1].slice(0, 1));
    const chartHtml = `<div class="mchart"><div class="mbars" role="group" aria-label="In And Spent By ${per.k === "all" ? "Year" : "Month"}">${hi > 0 ? `<span class="maxis muted" aria-hidden="true">${fmtMoney(hi)}</span>` : ""}${bars.map((b) => {
      const lk = barLocked(b), fu = future(b), on = MONEY.same(b.per, per), name = MONEY.label(b.per);
      const lab = fu ? `${name}: Not Yet` : lk ? `${name}: Siphon Pro` : `${name}: In ${fmtMoney(b.in)}, Spent ${fmtMoney(b.spent)}`;
      return `<button class="mbar${on ? " on" : ""}${lk ? " lock" : ""}${fu ? " future" : ""}" data-mbar="${b.per.k}:${b.per.a}" aria-label="${esc(lab)}" aria-pressed="${on}" title="${esc(lab)}"${fu ? " disabled" : ""}><span class="mb-pair">${lk || fu ? "" : `<span class="mb-in" style="height:${h(b.in)}%"></span><span class="mb-out" style="height:${h(b.spent)}%"></span>`}</span><span class="mb-lab">${esc(barLab(b.per))}</span></button>`;
    }).join("")}</div><div class="mlegend muted small"><span><i class="mdot in"></i>In</span><span><i class="mdot out"></i>Spent</span></div></div>`;

    // a year (or All Time): a month (year) table under the chart, one row per month with anything logged, on the breakdown's
    // grid; a row picks that month (a Pro-only one shows ⭐ instead of amounts, as its bar does)
    // a table amount twice: exact cents, and whole dollars for a narrow table (a phone), so the three columns don't crowd
    // (CSS container query, as the home tile does; the exact one stays readable to a screen reader). "—" stays one.
    // (halves round away from 0, so −$89.50 shows −$90 beside a Spent of $90)
    const rnd = (v) => Math.sign(v) * Math.round(Math.abs(v));
    // a whole-dollar Net is the whole In minus the whole Spent (passed as wv), so a narrow row always adds up
    const amt2 = (v, net, wv) => { const x = net ? signMoney(v) : fmtMoney(v), w = net ? signMoney(wv != null ? wv : rnd(v)) : fmtMoney(rnd(v)); return x === w ? x : `<span class="ma-x">${x}</span><span class="ma-w" aria-hidden="true">${w}</span>`; };
    const emOf2 = (x) => [...x].reduce((w, c) => w + (/[.,]/.test(c) ? 0.28 : c === "—" ? 1 : /[+−-]/.test(c) ? 0.6 : 0.56), 0);
    // the column width for a set of amounts as shown: [exact, whole]
    const mwOf = (vals) => [0, 1].map((k) => Math.ceil((Math.max(2.8, ...vals.map(([v, net, none]) => emOf2(none ? "—" : (net ? signMoney : fmtMoney)(k ? rnd(v) : v)))) + 0.15) * 10) / 10);
    // a table's fit classes (in the container's em; rows are .93em, gaps about 1em): whole dollars, the name on its own
    // line, then each amount named and wrapping whole (no letter-by-letter names, no sideways scroll at large text)
    const tFit = (names, mw, mww) => {
      const nm = Math.min(10, Math.max(5, ...names.flatMap((n) => String(n).split(/\s+/)).map(emOf))) + 1.1;
      return [fitCls("mtba", 0.93 * (nm + 3 * mw) + 3), fitCls("mtbb", 0.93 * (nm + 3 * mww) + 3), fitCls("mtbc", 0.93 * 3 * mww + 2)].join(" ");
    };
    let perTableHtml = "";
    if (per.k !== "month") {
      const tr = bars.filter((b) => b.n && !future(b)).slice().reverse();
      if (tr.length) {
        const [mwP, mwPw] = mwOf(tr.filter((b) => !barLocked(b)).flatMap((b) => [[b.in, false, !b.in], [b.spent, false, !b.spent], [Math.round((b.in - b.spent) * 100) / 100, true]]));
        const rowP = (b) => {
          const name = b.per.k === "year" ? b.per.a : MONTHS[+b.per.a.slice(5, 7) - 1], lk = barLocked(b), net = Math.round((b.in - b.spent) * 100) / 100;
          const cells = lk ? `<span class="mamt mplock muted">⭐ Siphon Pro</span>` : `<span class="mamt${b.in ? " inc" : ""}" data-l="In">${b.in ? amt2(b.in) : "—"}</span><span class="mamt${b.spent ? " outc" : ""}" data-l="Spent">${b.spent ? amt2(b.spent) : "—"}</span><span class="mamt ${signCls(net)}" data-l="Net">${amt2(net, true, rnd(b.in) - rnd(b.spent))}</span>`;
          return `<button class="mrow mrowbtn mperrow" data-mperrow="${b.per.k}:${b.per.a}" aria-label="${esc(MONEY.label(b.per))}${lk ? ": Siphon Pro" : `: In ${fmtMoney(b.in)}, Spent ${fmtMoney(b.spent)}, Net ${signMoney(net)}`}. Show ${b.per.k === "year" ? "This Year" : "This Month"}"><span class="mname">${esc(name)}</span>${cells}</button>`;
        };
        perTableHtml = `<div class="mtwrap"><div class="mtable mpertable${mwP > 4.5 ? " mwide" : ""}${mwPw > 4.5 ? " mwidew" : ""}" data-fit="${tFit(tr.map((b) => (b.per.k === "year" ? b.per.a : MONTHS[+b.per.a.slice(5, 7) - 1])), mwP, mwPw)}" style="--mw:${mwP}em;--mww:${mwPw}em"><div class="mrow mthead muted" aria-hidden="true"><span class="mname">${per.k === "all" ? "Year" : "Month"}</span><span class="mamt">In</span><span class="mamt">Spent</span><span class="mamt">Net</span></div>${tr.map(rowP).join("")}</div></div>`;
      }
    }

    // Breakdown (Group By Category / Tank / Who / Platform) or Transactions (All / In / Out)
    const pSales = sales.filter((e) => MONEY.inPer(e, per)), pSpends = spends.filter((e) => MONEY.inPer(e, per));
    const hasPlatform = [...sales, ...spends].some((e) => MONEY.platformOf(e));
    const groups = [["cat", "Category"], ["entity", entityLabel], ["item", "Item"], ["buyer", "Who"], ...(hasPlatform ? [["platform", "Platform"]] : [])];
    // (Reptiles, as Corkbark: the period's unpriced entries are listed among the rest, marked No Price)
    const ckUn = ck ? pUnpriced : [], ckUnS = ckUn.filter((e) => e.sale), ckUnB = ckUn.filter((e) => !e.sale);
    const filters = [["txn", `All (${pSales.length + pSpends.length + ckUn.length})`], ["sales", `In (${pSales.length + ckUnS.length})`], ["buys", `Out (${pSpends.length + ckUnB.length})`]];
    const isTxn = (k) => ["txn", "sales", "buys"].includes(k);
    const tabOk = (k) => [...groups, ...filters].some(([x]) => x === k) && !(locked && !isTxn(k));
    const tab = tabOk(s.moneyTab) ? s.moneyTab : locked ? "txn" : "cat";
    const view = isTxn(tab) ? "txn" : "group";
    const lastGroup = groups.some(([k]) => k === s.moneyGroup) ? s.moneyGroup : "cat", lastFilter = isTxn(s.moneyFilter) ? s.moneyFilter : "txn";
    const viewTabs = `<div class="mtabs mviews" role="tablist" aria-label="Money Details">${locked ? "" : `<button class="mtab mchip segb${view === "group" ? " on" : ""}" role="tab" data-mview="${view === "group" ? tab : lastGroup}" aria-selected="${view === "group"}">Breakdown</button>`}<button class="mtab mchip segb${view === "txn" ? " on" : ""}" role="tab" data-mview="${view === "txn" ? tab : lastFilter}" aria-selected="${view === "txn"}">Transactions</button></div>`;
    // Group By: one segmented row that fits a phone; Show: All / In / Out (and the Need A Look filter when it is on)
    const attnOn = !!s.moneyAttn && view === "txn" && !locked && !ck;
    // the open orders (from the main page's "📦 N On Order"): every period
    const ordersOn = !!s.moneyOrders && view === "txn";
    // (the same set as the main page's count: unpriced open orders too, shown as "No Price")
    const orderList = ordersOn ? spends.concat(unpriced.filter((e) => !e.sale)).filter((e) => MONEY.orderOf(e) === "open").map((e) => ({ e, sale: false })) : [];
    const chipRow = (list, cls, label, shown, extra = "", fit = "") => `<div class="msubtabs ${cls}" role="group" aria-label="${label}"${fit ? ` data-fit="${fit}"` : ""}${shown ? "" : " hidden"}>${cls === "mfilter" ? `<span class="muted small">${label}</span>` : ""}${list.map(([k, t]) => { const on = k === tab && !((attnOn || ordersOn) && cls === "mfilter"); return `<button class="mchip segb${on ? " on" : ""}" data-mtab="${k}" aria-pressed="${on}">${esc(t)}</button>`; }).join("")}${extra}</div>`;
    const attnChip = ordersOn ? "" : attnOn ? `<button class="mchip segb on mattnchip" id="mattnclear" aria-label="Showing Entries That Need A Look. Show All">⚠️ Need A Look ✕</button>` : "";
    // the open orders are a view of their own (every period): a heading and a way back, no period, totals or chart
    const ordersHead = ordersOn ? `<div class="mordhead"><div class="mordtitle" role="heading" aria-level="3">📦 On Order (${orderList.length})</div><button class="mchip segb on mattnchip" id="mordersclear" aria-label="Showing Open Orders. Back To All Money">📦 On Order ✕</button></div><div class="muted small mordsub">Not Arrived Yet, From Every Month</div>` : "";
    // a period locked to Siphon Pro shows no empty chart (only month letters): just the lock message
    const chartOn = !locked || bars.some((b) => !barLocked(b) && !future(b) && b.n);
    const tabsHtml = `${viewTabs}${locked ? "" : chipRow(groups, "mgroupby mseg", "Group By", view === "group", "", fitCls("mgf", groups.length * (0.8 * Math.max(...groups.map(([, t]) => emOf(t))) + 0.7)))}${chipRow(filters, "mfilter", "Show", view === "txn", attnChip)}`;

    let bodyHtml = "";
    if (view === "group") {
      const rows0 = MONEY.breakdown(sales, spends, per, tab, ck);
      // tap a column heading to sort by it: In / Spent / Net highest first, then lowest first, then back to by activity;
      // the name A→Z, Z→A, then back. Kept while the popup is open (also across Group By)
      const so = s.moneySort && ["name", "in", "spent", "net"].includes(s.moneySort.k) ? s.moneySort : null;
      const rows = so ? MONEY.sortRows(rows0, so.k, so.dir) : rows0;
      const noneName = { buyer: "Not Recorded", platform: "Not Recorded", item: "Unnamed" }[tab] || "General";
      // one shared column template for the header and every row: the three amount columns are as wide as the widest amount
      const cells = (r) => [r.nIn ? amt2(r.in) : "—", r.hasSpent ? amt2(r.spent) : "—", amt2(r.net, true, rnd(r.nIn ? r.in : 0) - rnd(r.hasSpent ? r.spent : 0))];
      // widths in em (digits are tabular, about .56em; "." and "," narrow; "—" a full em) so no column is wider than it needs
      const [mw, mww] = mwOf(rows.flatMap((r) => [[r.in, false, !r.nIn], [r.spent, false, !r.hasSpent], [r.net, true]]));
      // tap a row to list its entries (not where the totals are hidden)
      const drill = !locked, opened = Array.isArray(s.moneyOpen) ? s.moneyOpen : [];
      const rowHtml = (r, i) => {
        const [cIn, cOut, cNet] = cells(r);
        const sub = [tab === "buyer" && r.key && r.nIn > 1 ? "Repeat" : "", r.nIn ? `${plural(r.nIn, "Sale")}${r.items && r.items !== r.nIn ? ` (${r.items} Sold)` : ""}` : "", r.nOut ? `${plural(r.nOut, "Purchase")}${r.bought && r.bought !== r.nOut ? ` (${r.bought} Bought)` : ""}` : "", r.fees && !(ck && tab === "cat" && r.key === "Fees") ? `Fees ${fmtMoney(r.fees)}` : "", r.last ? `Last ${prettyIn(r.last)}` : ""].filter(Boolean).join(" · ");
        const inner = `<span class="mname${r.key ? "" : " muted"}">${esc(r.key ? r.name : noneName)}</span><span class="mamt${r.nIn ? " inc" : ""}" data-l="In">${cIn}</span><span class="mamt${r.hasSpent ? " outc" : ""}" data-l="Spent">${cOut}</span><span class="mamt ${signCls(r.net)}" data-l="Net">${cNet}</span>${sub ? `<span class="mrsub muted small">${esc(sub)}</span>` : ""}`;
        // (no share bar: a shaded bar behind the row cut through the amounts on a wide screen; the rows are sorted by activity)
        if (!drill) return `<div class="mrow">${inner}</div>`;
        const on = opened.includes(r.key);
        return `<button class="mrow mrowbtn" data-mgrp="${esc(r.key)}" aria-expanded="${on}"${on ? ` aria-controls="mgrp${i}"` : ""}>${inner}</button>${on ? this._moneyDrillHtml(`mgrp${i}`, MONEY.entries(sales, spends, per, tab, r.key, ck), r.key, tab, logEid, r.key ? r.name : noneName) : ""}`;
      };
      const head = esc(groups.find(([k]) => k === tab)[1]);
      const sortHead = (k, label, cls) => {
        const on = so && so.k === k, dir = on ? so.dir : "";
        // (no table roles: the rows are buttons, which can't take the row role; the button says how the list is sorted)
        const how = !on ? "" : k === "name" ? (dir === "asc" ? ", A To Z" : ", Z To A") : dir === "asc" ? ", Lowest First" : ", Highest First";
        return `<span class="${cls}"><button class="mthb" data-msort="${k}" aria-pressed="${on ? "true" : "false"}" aria-label="Sort By ${label}${how}">${label}${on ? `<span class="msortar" aria-hidden="true">${dir === "asc" ? " ▲" : " ▼"}</span>` : ""}</button></span>`;
      };
      const whoNote = tab !== "buyer" ? "" : hasSource ? "Purchases are listed by From when it is filled in, else under Not Recorded." : "Purchases don't record who they were from, so they are under Not Recorded.";
      bodyHtml = rows.length ? `<div class="mtable${drill ? " mdrillon" : ""}${mw > 4.5 ? " mwide" : ""}${mww > 4.5 ? " mwidew" : ""}" data-fit="${tFit([head, ...rows.map((r) => (r.key ? r.name : noneName))], mw, mww)}" style="--mw:${mw}em;--mww:${mww}em"><div class="mrow mthead muted">${sortHead("name", head, "mname")}${sortHead("in", "In", "mamt")}${sortHead("spent", "Spent", "mamt")}${sortHead("net", "Net", "mamt")}</div>${rows.map(rowHtml).join("")}</div>${whoNote ? `<div class="muted small" style="margin-top:6px">${whoNote}</div>` : ""}`
        // an empty period already says so under the totals; otherwise this grouping just has nothing (Who without buyers)
        : pSales.length + pSpends.length ? `<div class="muted">Nothing To Show By ${head}</div>` : "";
      // a card's own By section (Reptiles: food and freezer costs) is worked out over all years: say so when a period is picked
      if (tab === "entity" && byHtml) bodyHtml += `${byHtml}${per.k !== "all" && !byPeriod ? `<div class="muted small">By ${esc(entityLabel)} covers all years, not just ${esc(perLabel)}.</div>` : ""}`;
    } else {
      // Transactions: sales and purchases together (or just In / Out), newest first, under month headings with their totals
      const q = s.moneyQ || "";
      const list = (ordersOn ? orderList : attnOn ? attn : (tab === "buys" ? [] : pSales.concat(ckUnS).map((e) => ({ e, sale: true }))).concat(tab === "sales" ? [] : pSpends.concat(ckUnB).map((e) => ({ e, sale: false })))).filter((x) => MONEY.match(x.e, q));
      const nKey = tab === "sales" ? "moneySaleN" : tab === "buys" ? "moneyBuyN" : "moneyTxnN";
      const n = Math.max(20, +s[nKey] || 20);
      const sorted = list.slice().sort((a, b) => (b.e.sortKey || 0) - (a.e.sortKey || 0) || (b.e.date || "").localeCompare(a.e.date || ""));
      const groupsM = [], gm = {};
      sorted.forEach((x, i) => {
        const ym = /^\d{4}-\d{2}/.test(x.e.date || "") ? x.e.date.slice(0, 7) : "";
        if (!gm[ym]) { gm[ym] = { ym, items: [], in: 0, out: 0, fees: 0 }; groupsM.push(gm[ym]); }
        if (i < n) gm[ym].items.push(x);
        if (!x.e.noPrice) { gm[ym][x.sale ? "in" : "out"] += +x.e.price || 0; if (x.sale) gm[ym].fees += MONEY.feeOf(x.e); }
      });
      const search = `<input id="moneyq" type="search" class="mq" placeholder="Search" aria-label="Search Transactions: Name, ${esc(entityLabel)}, Who, Platform, Note" value="${esc(q)}">`;
      const what = { sales: "Sales", buys: "Purchases" }[tab] || "Transactions";
      const none = ordersOn ? "Nothing On Order" : attnOn ? `Nothing Needs A Look In ${esc(perLabel)}` : tab === "sales" ? `No Sales In ${esc(perLabel)}` : tab === "buys" ? `No Purchases In ${esc(perLabel)}` : `Nothing Logged In ${esc(perLabel)}`;
      // month headings: "December 2026" on the left, "In $565 · Spent $193.93 · Net +$371.07" on the right (Spent with the
      // sales' fees, as everywhere); each part stays whole when the line wraps
      const r2 = (x) => Math.round(x * 100) / 100;
      const gTot = (g) => (locked || attnOn || ordersOn ? [] : tab === "sales" ? [`In ${fmtMoney(r2(g.in))}`] : tab === "buys" ? [`Spent ${fmtMoney(r2(g.out))}`]
        : [`In ${fmtMoney(r2(g.in))}`, `Spent ${fmtMoney(r2(g.out + g.fees))}`, `Net <span class="${signCls(r2(g.in - g.out - g.fees))}">${signMoney(r2(g.in - g.out - g.fees))}</span>`]);
      const mHead = (g) => { const t = gTot(g); return `<div class="mmonth"><span class="mmonth-l">${g.ym ? MONEY.label({ k: "month", a: g.ym }) : "Undated"}</span>${t.length ? ` <span class="mmonth-r">${t.map((x) => `<span class="mmt">${x}</span>`).join('<span class="mmsep"> · </span>')}</span>` : ""}</div>`; };
      // every month heading the same way: all with their totals beside the month, or (too narrow for the longest) all under it
      const shownG = groupsM.filter((g) => g.items.length);
      const mmNeed = Math.max(0, ...shownG.map((g) => 0.88 * (emOf(g.ym ? MONEY.label({ k: "month", a: g.ym }) : "Undated") + emOf(gTot(g).join(" · ").replace(/<[^>]*>/g, "")) + 0.8)));
      const listHtml = shownG.map((g) => `${mHead(g)}${richItems || attnOn || ordersOn ? g.items.map((x) => this._moneyItemHtml(x, logEid, "", attnOn)).join("") : this._logList(logEid, g.items.map((x) => x.e.item), logOpts)}`).join("");
      const moreId = { sales: "salemore", buys: "buymore" }[tab] || "txnmore";
      bodyHtml = `${search}${list.length ? `<div class="mtxl" data-fit="${fitCls("mmf", mmNeed)}">${listHtml}</div>` : `<div class="muted" style="margin-top:8px">${q.trim() ? `No ${what} Match “${esc(q.trim())}”` : none}</div>`}${this._moreHtml(moreId, n, list.length)}`;
    }

    // nothing logged at all (a card that gives an empty state): just that, with its Purchase / Sale buttons; no $0 totals,
    // empty chart or tabs to step through
    const none0 = emptyOnly && !!emptyHtml && !sales.length && !spends.length && !unpriced.length && !ordersOn;
    // Purchase and Sale sit in the header, beside the title, so they are there whenever the popup opens
    return `<div class="overlay" id="ov"><div class="modal mmodal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Money</div><div class="mhbtns"><button class="primary alt small" id="moneybuy" aria-label="Purchase">🧾<span class="mhl"> Purchase</span></button><button class="primary alt small" id="moneysale" aria-label="Sale">💵<span class="mhl"> Sale</span></button>${settingsHtml ? `<button class="x mgear" id="msettings" aria-label="Money Settings" aria-expanded="${!!s.moneySettings}"${s.moneySettings ? ' aria-controls="msetpanel"' : ""}>⚙</button>` : ""}<button class="x" id="close" aria-label="Close">✕</button></div></div>
      ${settingsHtml && s.moneySettings ? `<div class="msetpanel" id="msetpanel">${settingsHtml}</div>` : ""}
      ${none0 ? emptyHtml : `${ordersOn ? ordersHead : `${perHtml}${locked ? lockHtml : sumHtml}${chartOn ? chartHtml : ""}${perTableHtml}<div class="mtabsc">${tabsHtml}</div>`}<div class="mbody" role="tabpanel">${bodyHtml}</div>`}
      ${footHtml}
    </div></div>`;
  }

  // an optional text box with earlier values offered (a datalist): Platform on a sale, From on a purchase
  _suggestHtml(id, label, ph, values) {
    const v = [...new Set((values || []).map((x) => String(x || "").trim()).filter(Boolean))].slice(0, 40);
    return `<label>${esc(label)} (Optional)<input id="${id}" maxlength="100" list="${id}_l" autocomplete="off" placeholder="${esc(ph)}"><datalist id="${id}_l">${v.map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist></label>`;
  }
  // ---- shared Log a Purchase modal ----
  _purchaseModalHtml(cfg) {
    const s = this._state;
    const cat = s.bcat || (cfg.defaultCat ? cfg.defaultCat(s.bfor || "") : cfg.cats[0]);
    const isAnimal = Boolean(cfg.animalMode && cat === "Animal");
    const catSelect = `<label>Category<select id="bcat">${cfg.cats.map((c) => `<option value="${esc(c)}" ${c === cat ? "selected" : ""}>${esc(showLabel(c))}</option>`).join("")}</select></label>`;
    const body = isAnimal
      ? `${catSelect}
        <label>New Animal's Name<input id="bwhat" maxlength="200" placeholder="e.g. Nova"></label>
        <label>Species<input id="bspecies" placeholder="e.g. False water cobra (Hydrodynastes gigas)"></label>
        <div class="row2"><label>Total Paid $<input id="bprice" inputmode="decimal" placeholder="0 if free"></label><label>Sex<input id="bsex" placeholder="Optional"></label></div>
        <label>Note (Optional)<input id="bnote" placeholder="Breeder / where from (optional)"></label>
        <div class="muted small">Adds the animal to the room. Open it afterwards to set prey, feeding interval and temps.</div>`
      : (() => {
        const forHtml = `<label>For Which ${esc(cfg.forLabel)}<select id="bfor"><option value="">General (No ${esc(cfg.forLabel)})</option>${cfg.forItems.map(([v, t]) => `<option value="${esc(v)}" ${v === (s.bfor || "") ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
        // cards that know what lives where: an animal bought for a tank is picked from that tank's list and updates its count
        const live = Boolean(cfg.whatOptions && (cfg.liveCats || []).includes(cat));
        const opts = live && s.bfor ? cfg.whatOptions(s.bfor) : [];
        // nothing is pre-picked (the first animal used to be, and got logged by mistake)
        const selWhat = live && s.bfor ? (s.bwhatSel === "__other__" || opts.includes(s.bwhatSel) ? s.bwhatSel : (opts.length ? "" : "__other__")) : "";
        const whatHtml = live && s.bfor
          ? `<label>What<select id="bwhat_sel">${opts.length ? `<option value="" ${selWhat === "" ? "selected" : ""} disabled>Choose…</option>` : ""}${opts.map((n) => `<option value="${esc(n)}" ${n === selWhat ? "selected" : ""}>${esc(n)}</option>`).join("")}<option value="__other__" ${selWhat === "__other__" ? "selected" : ""}>➕ New Kind</option></select></label>${selWhat === "__other__" ? `<label>New Kind's Name<input id="bwhat" maxlength="200" placeholder="e.g. Congo tetra"></label>` : ""}`
          : `<label>What<input id="bwhat" maxlength="200" placeholder="${esc(cfg.whatPh || "")}"${cfg.whatNames ? ` list="bwhat_l" autocomplete="off"` : ""}></label>${cfg.whatNames ? `<datalist id="bwhat_l">${cfg.whatNames(s.bfor || "").slice(0, 60).map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>` : ""}`;
        const qtyHtml = cfg.showQty ? `<label>How Many${live && s.bfor ? "" : " (Optional)"}<input id="bqty" inputmode="numeric"></label>` : "";
        const priceHtml = `<label>Total Paid $<input id="bprice" inputmode="decimal" placeholder="incl. shipping/tax"></label>`;
        // an online order (cfg.orders): the money now, the tank's count when it is marked arrived
        const order = live && s.bfor && cfg.orders && !!s.bOrder;
        const liveNote = live && s.bfor ? `${cfg.orders ? `<label class="chk"><input type="checkbox" id="border" ${order ? "checked" : ""}>Not Arrived Yet (Online Order)</label>` : ""}<div class="muted small" id="blivenote" aria-live="polite">${order ? "Counts the money now; adds to the tank when you mark it arrived." : `Adds to this ${esc(cfg.forLabel.toLowerCase())}'s livestock count.`}</div>` : "";
        const srcHtml = (cfg.sellers ? this._suggestHtml("bseller", "From", "Store or seller", cfg.sellers()) : "") + (cfg.platforms ? this._suggestHtml("bplatform", "Platform", "e.g. eBay, Whatnot, AquaBid", cfg.platforms()) : "");
        return cfg.whatOptions
          ? `${forHtml}${catSelect}${whatHtml}${liveNote}<div class="row2">${qtyHtml}${priceHtml}</div><div class="muted small meach" id="beach" aria-live="polite"></div>${srcHtml}<label>Note (Optional)<input id="bnote"></label>`
          : `${whatHtml}${priceHtml}${qtyHtml}<div class="muted small meach" id="beach" aria-live="polite"></div>${catSelect}${forHtml}${srcHtml}<label>Note (Optional)<input id="bnote"></label>`;
      })();
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Purchase</div><button class="x" id="close" aria-label="Close">✕</button></div>
      ${cfg.hint ? `<div class="muted small">${esc(cfg.hint)}</div>` : ""}
      ${body}
      ${cfg.extraHtml || ""}
      <label>Date<input id="bdate" type="date" value="${todayStr()}"></label>
      <button class="primary wide" id="bsave" ${s.busy ? "disabled" : ""}>Save</button>
    </div></div>`;
  }
  _bindPurchase(cfg) {
    const r = this.shadowRoot, s = this._state;
    if (s.modal !== "buy") return;
    // redraw (the What list depends on category and tank) without losing what is already typed
    const redraw = () => {
      const ids = ["bwhat", "bqty", "bprice", "bseller", "bplatform", "bnote", "bdate"], keep = {};
      ids.forEach((id) => { const el = r.getElementById(id); if (el) keep[id] = el.value; });
      // a name typed before the tank was chosen is carried over: picked if the tank has it, otherwise as a New Kind
      const typed = (keep.bwhat || "").trim();
      if (typed && cfg.whatOptions && s.bfor && !s.bwhatSel) s.bwhatSel = cfg.whatOptions(s.bfor).find((n) => n.trim().toLowerCase() === typed.toLowerCase()) || "__other__";
      this._render();
      ids.forEach((id) => { const el = this.shadowRoot.getElementById(id); if (el && keep[id] != null) el.value = keep[id]; });
    };
    r.getElementById("bcat")?.addEventListener("change", (e) => {
      s.bcat = e.target.value;
      const bf = r.getElementById("bfor"); if (bf) s.bfor = bf.value;
      if (cfg.whatOptions) redraw(); else if (cfg.animalMode) this._render();
    });
    r.getElementById("bfor")?.addEventListener("change", (e) => { s.bfor = e.target.value; if (cfg.whatOptions) { s.bwhatSel = null; redraw(); } });
    r.getElementById("bwhat_sel")?.addEventListener("change", (e) => { s.bwhatSel = e.target.value; redraw(); if (s.bwhatSel === "__other__") this.shadowRoot.getElementById("bwhat")?.focus(); });
    this._bindEach("bqty", "bprice", "beach");
    r.getElementById("border")?.addEventListener("change", (e) => {
      s.bOrder = e.target.checked;
      const n = r.getElementById("blivenote"); if (n) n.textContent = s.bOrder ? "Counts the money now; adds to the tank when you mark it arrived." : `Adds to this ${(cfg.forLabel || "").toLowerCase()}'s livestock count.`;
    });
    // typing a name picks the category it had last time, unless one was picked by hand (never switching the form into or
    // out of adding livestock to a tank)
    r.getElementById("bwhat")?.addEventListener("input", (e) => {
      const bc = r.getElementById("bcat"); if (!bc || s.bcat || !cfg.catFor) return;
      const forVal = r.getElementById("bfor") ? r.getElementById("bfor").value : "";
      const c = cfg.catFor(forVal, e.target.value), live = (x) => !!(forVal && cfg.whatOptions && (cfg.liveCats || []).includes(x));
      if (c && c !== bc.value && !live(c) && !live(bc.value) && [...bc.options].some((o) => o.value === c)) bc.value = c;
    });
    const save = async (forced) => {
      const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
      const sel = g("bwhat_sel"), price = g("bprice").replace("$", ""), cat = g("bcat") || cfg.cats[0];
      let what = sel && sel !== "__other__" ? sel : g("bwhat"), isNew = false;
      const note = g("bnote"), date = g("bdate"), forVal = g("bfor"), qty = g("bqty"), seller = g("bseller"), platform = g("bplatform");
      if (cfg.animalMode && cat === "Animal") {
        if (!what) { this._refuse("Give The New Animal A Name"); return; }
        // with the card's number rules: "1,250" is read as 1250, a bad or future date is refused (as in the other purchases)
        if (this._rules()) { if (!this._okNum(g("bprice"), "money", "Total Paid", "Enter The Total Paid (0 If Free)") || !this._okDate(date, { required: true })) return; }
        else if (!/^\d+(\.\d+)?$/.test(price)) { this._refuse("Enter The Total Paid (0 If Free)"); return; }
        await cfg.onAnimal({ what, species: g("bspecies"), price: this._rules() ? readNum(g("bprice"), "money", "").v : +price, sex: g("bsex"), note, date });
        return;
      }
      if (r.getElementById("bwhat_sel") && !sel) { this._toast("⚠️ Choose What You Bought"); return; }
      if (!what) { this._refuse("Say What You Bought"); return; }
      if (this._rules()) { if (!this._okNum(g("bprice"), "money", "Total Paid", "Enter The Total Paid") || !this._okNum(qty, "count", "How Many") || !this._okDate(date, { required: true })) return; }
      else {
        if (!/^\d+(\.\d+)?$/.test(price)) { this._refuse("Enter The Total Paid"); return; }
        if (qty && !/^\d+$/.test(qty)) { this._refuse("How Many Must Be A Whole Number"); return; }
      }
      const live = Boolean(cfg.whatOptions && (cfg.liveCats || []).includes(cat) && forVal);
      if (live) {
        if (!qty || !((this._rules() ? readNum(qty, "count", "").v : +qty) > 0)) { this._refuse("Enter how many, so the livestock count updates"); return; }
        const opts = cfg.whatOptions(forVal);
        if (!opts.includes(what)) {
          // typed by hand: is it one of this tank's animals written differently?
          if (forced) { what = forced.name; isNew = forced.isNew; }
          else {
            const m = nameMatch(what, opts);
            if (m.same != null) what = m.same;
            else if (m.near != null) { this._askName(r.getElementById("bsave"), what, m.near, (name, isNew2) => save({ name, isNew: isNew2 }), `No, "${what}" Is A New Kind`); return; }
            else isNew = true;
          }
        }
      }
      // with the number rules, what was typed is read the same way it was checked ("1,250.50", "$12")
      const pn = this._rules() ? readNum(g("bprice"), "money", "").v : +price, qn = this._rules() ? readNum(qty, "count", "").v : (qty ? +qty : null);
      const order = live && !!cfg.orders && !!(r.getElementById("border") && r.getElementById("border").checked);
      // the same animals already Added that day with no price (Livestock › Added, then this Purchase for its price: E3 #8):
      // asked once, so one betta never counts as two. Just Record The Price saves the money and leaves the count
      if (live && !isNew && !order && cfg.addedOn && !(forced && (forced.again || forced.priceOnly))) {
        const n = cfg.addedOn(forVal, what, date || todayStr());
        if (n > 0) { this._askAdded(r.getElementById("bsave"), n, what, date && date !== todayStr() ? "On That Day" : "Today", (again) => save({ name: what, isNew: false, ...(again ? { again: true } : { priceOnly: true }) })); return; }
      }
      const priceOnly = !!(forced && forced.priceOnly);
      const ok = await cfg.onSubmit({ what, price: pn, cat, forVal, qty: qn, note, date, live: live && !priceOnly, isNew, seller, platform, order });
      if (ok) { s.modal = null; s.bcat = null; s.bfor = ""; s.bwhatSel = null; s.bOrder = false; this._render(); }
    };
    r.getElementById("bsave")?.addEventListener("click", () => save());
  }

  // ---- "Already Added 1 Betta Today": a Purchase of animals just added without a price (E3 #8); pick(again) ----
  _askAdded(before, n, what, when, pick) {
    const r = this.shadowRoot;
    r.getElementById("dym")?.remove();
    const box = document.createElement("div");
    box.className = "dym"; box.id = "dym"; box.setAttribute("role", "alert");
    box.innerHTML = `<div class="dymq">Already Added ${esc(String(n))} ${esc(what)} ${esc(when)}</div><div class="muted small">Record just what they cost, or add more to the count?</div>
      <button class="primary" id="dym_yes">Just Record The Price</button><button class="primary alt" id="dym_no">Add Another</button>`;
    before.parentNode.insertBefore(box, before);
    box.querySelector("#dym_yes").addEventListener("click", () => { box.remove(); pick(false); });
    box.querySelector("#dym_no").addEventListener("click", () => { box.remove(); pick(true); });
    box.scrollIntoView?.({ block: "nearest" });
    try { box.querySelector("#dym_yes").focus({ preventScroll: true }); } catch (e) { /* no focus here */ }
  }

  // ---- "Did you mean…?" for a typed name that is close to one already saved ----
  // Puts the question right above `before` without redrawing, so nothing typed is lost. pick(name, isNew) gets the answer.
  _askName(before, typed, match, pick, newLabel) {
    const r = this.shadowRoot;
    r.getElementById("dym")?.remove();
    const box = document.createElement("div");
    box.className = "dym"; box.id = "dym"; box.setAttribute("role", "alert");
    box.innerHTML = `<div class="dymq">Did You Mean ${esc(match)}?</div><div class="muted small">You typed "${esc(typed)}".</div>
      <button class="primary" id="dym_yes">Yes, Use ${esc(match)}</button><button class="primary alt" id="dym_no">${esc(newLabel || `No, Keep "${typed}"`)}</button>`;
    before.parentNode.insertBefore(box, before);
    box.querySelector("#dym_yes").addEventListener("click", () => { box.remove(); pick(match, false); });
    box.querySelector("#dym_no").addEventListener("click", () => { box.remove(); pick(typed, true); });
    box.scrollIntoView?.({ block: "nearest" });
    try { box.querySelector("#dym_yes").focus({ preventScroll: true }); } catch (e) { /* no focus here */ }
  }

  // ---- shared Log a Sale modal ----
  _saleModalHtml(cfg) {
    const s = this._state;
    const isTrade = Boolean(cfg.hasTrade && s.saleType === "Traded");
    const selFor = s.saleFor || "";
    // cards that know what lives where (cfg.whatOptions) offer a list instead of typing the name again
    const opts = cfg.whatOptions && selFor ? cfg.whatOptions(selFor) : [];
    // nothing is pre-picked (the first animal used to be, and got logged by mistake)
    const selWhat = opts.length ? (s.saleWhat === "__other__" || opts.includes(s.saleWhat) ? s.saleWhat : "") : "";
    // until a category is picked by hand it follows the tank / animal chosen (cfg.catFor)
    const selCat = s.saleCat || (cfg.catFor && cfg.catFor(selFor, selWhat && selWhat !== "__other__" ? selWhat : "")) || cfg.defaultCat || cfg.cats[0];
    const forHtml = `<label>For Which ${esc(cfg.forLabel)}<select id="sfor"><option value="">General (No ${esc(cfg.forLabel)})</option>${cfg.forItems.map(([v, t]) => `<option value="${esc(v)}" ${v === selFor ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
    const whatHtml = opts.length
      ? `<label>What<select id="swhat_sel"><option value="" ${selWhat === "" ? "selected" : ""} disabled>Choose…</option>${opts.map((n) => `<option value="${esc(n)}" ${n === selWhat ? "selected" : ""}>${esc(n)}</option>`).join("")}<option value="__other__" ${selWhat === "__other__" ? "selected" : ""}>➕ New Kind</option></select></label>${selWhat === "__other__" ? `<label>New Kind's Name<input id="swhat" maxlength="200" placeholder="${esc(cfg.whatPh || "")}"></label>` : ""}`
      : `<label>What<input id="swhat" maxlength="200" placeholder="${esc(cfg.whatPh || "")}"${cfg.whatNames ? ` list="swhat_l" autocomplete="off"` : ""}></label>${cfg.whatNames ? `<datalist id="swhat_l">${cfg.whatNames(selFor).slice(0, 60).map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>` : ""}`;
    // what the card fills in (cfg.prefill: a bin's own starter size and price; s.salePre: a sale from a claim); typed
    // boxes are never overwritten (_bindSale follows a new For only while a box still shows what was filled in)
    const pre = s.salePre && (s.salePre.for || "") === selFor ? s.salePre : cfg.prefill && selFor ? cfg.prefill(selFor) || null : null;
    const pv = (k) => (pre && pre[k] != null && pre[k] !== "" ? ` value="${esc(pre[k])}"` : "");
    const names = cfg.buyerNames ? cfg.buyerNames() : [];
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Sale</div><button class="x" id="close" aria-label="Close">✕</button></div>
      ${cfg.hint ? `<div class="muted small">${esc(cfg.hint)}</div>` : ""}
      ${cfg.hasTrade ? `<label>Type<select id="stype"><option value="Sold" ${!isTrade ? "selected" : ""}>Sold</option><option value="Traded" ${isTrade ? "selected" : ""}>Traded</option></select></label>` : ""}
      ${cfg.whatOptions ? forHtml : ""}${whatHtml}
      <div class="row2"><label>How Many<input id="sqty" inputmode="numeric" placeholder="${esc(cfg.qtyPh || "")}"${pv("qty")}></label>
      <label>Total Received $${isTrade ? " (Optional)" : ""}<input id="sprice" inputmode="decimal"${isTrade ? "" : pv("price")}></label></div>${cfg.prefill || pre ? `
      <div class="muted small" id="sprefill" aria-live="polite">${pre && pre.say ? esc(pre.say) : ""}</div>` : ""}
      <div class="muted small meach" id="seach" aria-live="polite"></div>
      <label>${isTrade ? "Traded With" : "Buyer"} (Optional)<input id="sbuyer" maxlength="200" placeholder="${isTrade ? "Who you traded with" : "Who bought it"}"${pv("buyer")}${names.length ? ` list="sbuyer_l" autocomplete="off"` : ""}></label>${names.length ? `<datalist id="sbuyer_l">${names.slice(0, 80).map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>` : ""}
      ${cfg.platforms ? this._suggestHtml("splatform", "Platform", "e.g. Facebook, AquaBid", cfg.platforms()) : ""}
      ${cfg.fees ? `<label>Fees $ (Optional)<input id="sfee" inputmode="decimal" placeholder="${esc(cfg.feeHint || "Platform cut, shipping you paid")}"></label>` : ""}
      <label>Category<select id="scat">${cfg.cats.map((c) => `<option value="${esc(c)}" ${c === selCat ? "selected" : ""}>${esc(showLabel(c))}</option>`).join("")}</select></label>
      ${cfg.whatOptions ? "" : forHtml}
      <label>Note (Optional)<input id="snote"></label>${cfg.extraHtml || ""}
      <label>Date<input id="sdate" type="date" value="${todayStr()}"></label>
      <button class="primary wide" id="ssave" ${s.busy ? "disabled" : ""}>Save</button>
    </div></div>`;
  }
  // "= $5.25 each" under a form's total while How Many is over 1
  _bindEach(qtyId, priceId, outId) {
    const r = this.shadowRoot, out = r.getElementById(outId);
    if (!out) return;
    const upd = () => { const q = readNum((r.getElementById(qtyId) || {}).value || "", "count", "").v, p = readNum((r.getElementById(priceId) || {}).value || "", "money", "").v; out.textContent = q && p ? MONEY.eachText(p, q) : ""; };
    [qtyId, priceId].forEach((id) => r.getElementById(id)?.addEventListener("input", upd));
    upd();
  }
  // the last sale's Platform, kept on this device: the Sale form starts with it (Leaflitter seller sim: retyped every sale)
  _salePlatKey() { return `arc/${this.localName || "card"}/pref.salePlatform`; }
  _bindSale(cfg) {
    const r = this.shadowRoot, s = this._state;
    if (s.modal !== "sale") { s.salePlatSet = false; return; }
    if (!s.salePlatSet) { s.salePlatSet = true; const pl = r.getElementById("splatform"); let lp = ""; try { lp = window.localStorage.getItem(this._salePlatKey()) || ""; } catch (e) { /* none kept */ } if (pl && !pl.value && lp && !(cfg.hasTrade && s.saleType === "Traded")) pl.value = lp.slice(0, 60); }
    r.getElementById("stype")?.addEventListener("change", (e) => {
      s.saleType = e.target.value;
      // (a trade never takes the last sale's platform: a box still holding it is emptied, Duet E19 #2)
      if (s.saleType === "Traded") { const pl = r.getElementById("splatform"); let lp = ""; try { lp = window.localStorage.getItem(this._salePlatKey()) || ""; } catch (e2) { /* none kept */ } if (pl && lp && pl.value === lp.slice(0, 60)) pl.value = ""; }
      const sf = r.getElementById("sfor"); if (sf) s.saleFor = sf.value;
      const sc = r.getElementById("scat"); if (sc) s.saleCat = sc.value;
      this._render();
    });
    // redraw (the What list depends on the tank) without losing what is already typed
    const redraw = () => {
      const ids = ["swhat", "sqty", "sprice", "sbuyer", "splatform", "sfee", "snote", "sdate"], keep = {};
      ids.forEach((id) => { const el = r.getElementById(id); if (el) keep[id] = el.value; });
      // a name typed before the tank was chosen is carried over: picked if the tank has it, otherwise as Something Else
      const typed = (keep.swhat || "").trim();
      if (typed && cfg.whatOptions && s.saleFor && !s.saleWhat) s.saleWhat = cfg.whatOptions(s.saleFor).find((n) => String(n).trim().toLowerCase() === typed.toLowerCase()) || "__other__";
      const sc = r.getElementById("scat"); if (sc && !cfg.catFor) s.saleCat = sc.value;
      this._render();
      ids.forEach((id) => { const el = this.shadowRoot.getElementById(id); if (el && keep[id] != null) el.value = keep[id]; });
    };
    r.getElementById("sfor")?.addEventListener("change", (e) => {
      // (cfg.prefill: a box still showing what the last For filled in, or empty, follows the new one; a typed box is kept)
      const was = cfg.prefill && s.saleFor ? cfg.prefill(s.saleFor) || {} : {};
      s.saleFor = e.target.value; if (s.salePre && (s.salePre.for || "") !== s.saleFor) s.salePre = null;
      if (cfg.prefill) {
        const now = (s.saleFor && cfg.prefill(s.saleFor)) || {};
        // (a trade is never given a price: Total Received stays blank unless money is typed, so a cashless trade isn't income)
        const trade = Boolean(cfg.hasTrade && (r.getElementById("stype") || {}).value === "Traded");
        for (const [id, k] of trade ? [["sqty", "qty"]] : [["sqty", "qty"], ["sprice", "price"]]) { const el = r.getElementById(id); if (el && (el.value.trim() === "" || el.value === String(was[k] ?? ""))) el.value = now[k] != null ? String(now[k]) : ""; }
        const say = r.getElementById("sprefill"); if (say) say.textContent = now.say || "";
        r.getElementById("sqty")?.dispatchEvent(new Event("input"));
      }
      if (cfg.whatOptions) { s.saleWhat = null; redraw(); }
    });
    r.getElementById("swhat_sel")?.addEventListener("change", (e) => { s.saleWhat = e.target.value; redraw(); if (s.saleWhat === "__other__") this.shadowRoot.getElementById("swhat")?.focus(); });
    r.getElementById("scat")?.addEventListener("change", (e) => { s.saleCat = e.target.value; });
    // "= $5.25 each" under the total while How Many is over 1
    this._bindEach("sqty", "sprice", "seach");
    // typing a name picks the category it had last time (or the tank's), unless one was picked by hand
    r.getElementById("swhat")?.addEventListener("input", (e) => {
      const sc = r.getElementById("scat"); if (!sc || s.saleCat || !cfg.catFor) return;
      const c = cfg.catFor(r.getElementById("sfor") ? r.getElementById("sfor").value : "", e.target.value);
      if (c && [...sc.options].some((o) => o.value === c)) sc.value = c;
    });
    const save = async (forced) => {
      const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
      const type = cfg.hasTrade ? (g("stype") || s.saleType || "Sold") : "sale";
      const isTrade = type === "Traded";
      const sel = g("swhat_sel"), opts = cfg.whatOptions && g("sfor") ? cfg.whatOptions(g("sfor")) : [];
      let what = sel && sel !== "__other__" ? sel : g("swhat"), isNew = false;
      const qty = g("sqty"), price = g("sprice").replace("$", "");
      const buyer = g("sbuyer"), cat = g("scat") || cfg.cats[0], forVal = g("sfor"), note = g("snote"), date = g("sdate"), platform = g("splatform"), feeTxt = g("sfee");
      if (r.getElementById("swhat_sel") && !sel) { this._toast("⚠️ Choose What You Sold"); return; }
      if (feeTxt && !this._okNum(feeTxt, "money", "Fees")) return;
      if (this._rules()) { if (!this._okNum(g("sprice"), "money", "Total Received", isTrade ? "" : "Enter The Total Received") || !this._okNum(qty, "count", "How Many") || !this._okDate(date, { required: true })) return; }
      else if (!isTrade) {
        if (!/^\d+(\.\d+)?$/.test(price)) { this._refuse("Enter The Total Received"); return; }
      } else if (price && !/^\d+(\.\d+)?$/.test(price)) {
        this._refuse("Total Received Must Be A Number"); return;
      }
      if (!this._rules() && qty && !/^\d+$/.test(qty)) { this._refuse("How Many Must Be A Whole Number"); return; }
      if (opts.length && what && !opts.includes(what)) {
        // typed by hand: is it one of this tank's animals written differently?
        if (forced) { what = forced.name; isNew = forced.isNew; }
        else {
          const m = nameMatch(what, opts);
          if (m.same != null) what = m.same;
          else if (m.near != null) { this._askName(r.getElementById("ssave"), what, m.near, (name, isNew2) => save({ name, isNew: isNew2 }), `No, It's Something Else`); return; }
          else isNew = true;
        }
      }
      const pn = this._rules() ? readNum(g("sprice"), "money", "").v : price !== "" ? +price : null, qn = this._rules() ? readNum(qty, "count", "").v : qty ? +qty : null;
      const fee = feeTxt ? readNum(feeTxt, "money", "").v : null;
      // fees more than the price is likely a slip: said beside the box, and a second Save saves it as typed
      const fkey = `${pn}|${fee}`;
      if (fee > 0 && fee > (+pn || 0) && this._feeOk !== fkey) {
        this._feeOk = fkey;
        const box = r.getElementById("sfee"); let w = r.getElementById("sfeewarn");
        if (box && !w) { w = document.createElement("div"); w.id = "sfeewarn"; w.className = "small warnc"; w.setAttribute("role", "alert"); box.closest("label").after(w); }
        if (w) w.textContent = "⚠️ Fees more than the price? Tap Save again to keep them.";
        this._toast("⚠️ Fees more than the price? Tap Save again to keep them");
        return;
      }
      this._feeOk = null;
      const ok = await cfg.onSubmit({ type, isTrade, what, isNew, qty: qn, price: pn, buyer, cat, forVal, note, date, platform, fee });
      // (Duet E19 #2: the platform a sale was saved with is next time's, a cleared box included, so a cash sale at an expo
      // isn't saved as eBay; a trade keeps what the last sale had and never takes it. Decided, Stephen Jan 1 2027: keep)
      if (ok && type !== "Traded") { try { if (platform) window.localStorage.setItem(this._salePlatKey(), platform.slice(0, 60)); else window.localStorage.removeItem(this._salePlatKey()); } catch (e) { /* kept next time */ } }
      if (ok) { s.modal = null; s.saleType = "Sold"; s.saleFor = ""; s.saleCat = null; s.saleWhat = null; s.salePre = null; this._render(); }
    };
    r.getElementById("ssave")?.addEventListener("click", () => save());
  }

  // ---- shared log list with edit/delete ----
  _canEditLog() { return true; }
  // a log note as shown (a card can tidy its wording; the stored note is never changed)
  _noteShown(n) { return n; }
  // opened from the top of the page: a card with exactly one choice pre-selects it (id), else ""
  _soleFor() { return ""; }
  _formatLog(l, opts) {
    let text = l.summary;
    const strip = Array.isArray(opts) ? opts : (opts && opts.strip) || [];
    strip.forEach((x) => { text = text.replace(x, ""); });
    return text;
  }
  // Pro hooks (the Siphon app): true here, so the dashboard and other cards are never limited
  _proYears() { return true; }
  // money on a log line: green for money in (a sale), Money's orange for money out (anything else with a price); red is
  // kept for losses and errors
  _moneyDir(d) { return d.type === "sale" ? "pos" : d.price != null && d.price !== "" && +d.price > 0 ? "outc" : ""; }
  _logList(eid, logs, opts) {
    if (!logs.length) return `<div class="muted">Nothing logged yet.</div>`;
    const money = (html, d) => { const c = this._moneyDir(d); return c ? html.replace(/\$[\d,]+(?:\.\d+)?/, (m) => `<span class="${c} amtc">${m}</span>`) : html; };
    return logs.map((l) => {
      // one entry that can't be drawn must not stop the rest of the list
      try {
        const d = l._d || parse(l.description);
        const conf = this._state.confirmDel === l.uid;
        if (this._state.editLog === l.uid && !(opts && opts.noEdit)) return this._editLogHtml(l);
        if (opts && opts.twoLine) {
          const [top, amt, sub] = opts.twoLine(d);
          return `<div class="logline two"><div><div class="l1"><b>${esc(top)}</b><span class="amt">${money(esc(amt), d)}</span></div><div class="muted small">${esc(sub)}</div>${d.note ? `<div class="muted small">${esc(this._noteShown(d.note))}</div>` : ""}</div>
          ${this._lineBtns(eid, l, conf)}</div>`;
        }
        const text = this._formatLog(l, opts);
        const showNote = d.note && !String(text).includes(d.note);
        return `<div class="logline"><div><div>${money(esc(text), d)}</div>${showNote ? `<div class="muted small">${esc(this._noteShown(d.note))}</div>` : ""}</div>
          ${this._lineBtns(eid, l, conf)}</div>`;
      } catch (e) {
        let btn = ""; try { btn = `<span class="lbtns"><button class="del ${this._state.confirmDel === l.uid ? "on" : ""}" data-del="${esc(l.uid)}" data-eid="${eid}" data-label="${esc(l.summary)}" data-said="This Entry" aria-label="${this._state.confirmDel === l.uid ? "Tap Again To Delete" : "Delete"} This Entry">${this._state.confirmDel === l.uid ? "Tap Again To Delete" : "✕"}</button></span>`; } catch (e2) { /* no button */ }
        return `<div class="logline"><div class="bad">⚠️ Can't Show This One</div>${btn}</div>`;
      }
    }).join("");
  }
  _lineBtns(eid, l, conf) {
    const said = this._editLogHeader(l); // spoken label: the pretty date and the type name as shown
    const editBtn = this._canEditLog(l) ? `<button class="del" data-editlog="${esc(l.uid)}" data-eid="${eid}" aria-label="Edit ${esc(said)}">✏️</button>` : "";
    return `<span class="lbtns">${editBtn}<button class="del ${conf ? "on" : ""}" data-del="${esc(l.uid)}" data-eid="${eid}" data-label="${esc(l.summary)}" data-said="${esc(said)}" aria-label="${conf ? "Tap Again To Delete" : "Delete"} ${esc(said)}">${conf ? "Tap Again To Delete" : "✕"}</button></span>`;
  }
  // ---- edit a log entry in place: fields come from the subclass ----
  _editLogHeader(l) { return l.summary; }
  _editDelHtml(l) { return ""; } // a card can add a Delete row under the editor
  _editLogHtml(l) {
    const d = l._d || parse(l.description);
    const f = this._editFields(d);
    const val = (k) => this._editInput(k, d) ?? (k === "price" && d[k] != null && d[k] !== "" ? (+d[k]).toFixed(2).replace(/\.00$/, "") : d[k] ?? "");
    return `<div class="logedit"><div class="muted small">Editing ${esc(this._editLogHeader(l))}</div>
      ${f.map(([k, label, kind]) => k === "date" ? this._editDateBox(l, label) : kind === "select" ? `<label>${esc(label)}<select id="le_${esc(k)}">${(this._editOptions(k, d) || []).map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(this._editShown(k, d)) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`
        : `<label>${esc(label)}<input id="le_${esc(k)}" ${kind === "num" ? 'inputmode="decimal"' : ""} ${k === "date" ? 'type="date"' : kind === "time" ? 'type="time"' : ""} value="${esc(val(k))}"${(this._editList(k, d) || []).length ? ` list="le_${esc(k)}_l" autocomplete="off"` : ""}></label>${(this._editList(k, d) || []).length ? `<datalist id="le_${esc(k)}_l">${this._editList(k, d).map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>` : ""}`).join("")}
      <div class="row2" style="margin-top:10px"><button class="primary alt" id="lecancel">Cancel</button><button class="primary" id="lesave">Save</button></div>${this._editDelHtml(l)}</div>`;
  }
  // Edit Entry's date (R6, every card): a stored date in another shape ("12/20/2026", "2026-12-7") shows as the day it reads
  // as; one that can't be read shows as typed in a text box. Left as shown, the stored date is kept exactly (no "Pick A Date").
  _editDateOf(o) { const v = o && o.date; return typeof v !== "string" ? "" : realDate(v) ? v : this._editRead(v) || v; }
  // the card's one date reader for Edit Entry (Leaflitter: IsopodLogic.careIso)
  _editRead(v) { return oldDate(v); }
  _editDateBox(l, label) {
    const raw = parse(l.description) || {}, v = this._editDateOf(raw);
    return `<label>${esc(label)}<input id="le_date" ${v === "" || realDate(v) ? 'type="date"' : 'placeholder="YYYY-MM-DD"'} value="${esc(v)}"></label>`;
  }
  _editOptions() { return []; }
  // suggestions for a text box in Edit Entry (a datalist), e.g. the names already used
  _editList() { return null; }
  // the value a select shows for an entry (a card can show a default for a value that was never saved)
  _editShown(k, d) { return d[k] ?? ""; }
  // a card can show a number field in another form than stored (null = as stored); a left-alone box is kept as saved
  _editInput() { return null; }
  // hooks: values this kind of entry can't lose, and a note for the Saved toast
  _editRequired() { return []; }
  // with _rules(): which number rule an Edit Entry field follows, and its name in a refusal
  _numKind() { return "value"; }
  _numLabel(k, label) { return label; }
  _editNote() { return ""; }
  // with _rules(): read one typed number of an Edit Entry field → { v } or { err }
  _editNum(v, k, label) { return readNum(v, this._numKind(k), this._numLabel(k, label)); }
  // a card's own check of the edited entry: the refusal to show, or ""
  _editCheck() { return ""; }
  async _saveLogEdit() {
    const r = this.shadowRoot, s = this._state, eid = s.editLogEid;
    const it = this._items(eid).find((x) => x.uid === s.editLog);
    if (!it) { this._toast("⚠️ That entry is gone (deleted elsewhere?)"); s.editLog = null; this._render(); return; }
    const old = parse(it.description), d = { ...old };
    for (const [k, label, kind] of this._editFields(old)) {
      const el = r.getElementById(`le_${k}`); if (!el) continue;
      let v = el.value.trim();
      // a box left exactly as it was drawn keeps the saved value as it is, even when the form showed it read ("12/19/2026"
      // shown as 2026-12-19, "7.2-7.4" as 7.3, "$12" as 12): an Edit save never rewrites a box that wasn't changed (R6)
      if (kind !== "select" && el.tagName === "INPUT" && el.value === el.defaultValue) continue;
      if (k === "date") {
        if (old.date != null && old.date !== "" && v === this._editDateOf(old)) continue; // (left as shown: the stored date is kept)
        if (v && !realDate(v) && this._editRead(v)) v = this._editRead(v); // (one typed in the text box: "12/21/2026" too)
        if (this._rules()) { if (!this._okDate(v, { required: true })) return; }
        else if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { this._refuse("Pick A Date"); return; }
        if (v !== old.date) {
          // keep the time-of-day part of the sort key, move the day
          const off = old.sortKey != null && old.date ? old.sortKey - dayStartMs(old.date) : (old.ts || 0) % DAY;
          d.date = v; d.sortKey = dayStartMs(v) + off;
        }
        continue;
      }
      // a select left on what it showed keeps the saved value as it is (or its absence); both sides trimmed (R10: a stored
      // " Sold " or "Dairy Cow " shows as its own option, and its trimmed box is no change)
      if (kind === "select" && v === String(this._editShown(k, old)).trim()) continue;
      if (v === "") { delete d[k]; continue; }
      if (kind === "num" && this._rules()) {
        // a value left exactly as it was shown is kept as saved (older entries may not fit today's rules)
        const shown = this._editInput(k, old) ?? (k === "price" && old[k] != null && old[k] !== "" ? (+old[k]).toFixed(2).replace(/\.00$/, "") : String(old[k] ?? ""));
        if (v === shown.trim()) continue;
        const x = this._editNum(v, k, label); if (x.err) { this._toast(x.err); return; } d[k] = x.v;
      }
      else if (kind === "num") { const n = v.replace("$", ""); if (!/^\d+(\.\d+)?$/.test(n)) { this._refuse(`${label} Must Be A Number`); return; } d[k] = +n; }
      else d[k] = v;
    }
    if (JSON.stringify(d) === JSON.stringify(old)) { this._toast("No Changes"); this._wantFocus = { sel: `[data-editlog="${String(s.editLog).replace(/["\\]/g, "\\$&")}"]`, at: Date.now() }; s.editLog = null; this._render(); return; }
    const why = this._editCheck(d, old); if (why) { this._toast(why); return; }
    const has = (o, k) => o[k] != null && o[k] !== "";
    const lost = this._editRequired(d, old).find((k) => has(old, k) && !has(d, k));
    if (lost) { const fl = this._editFields(old).find((x) => x[0] === lost); this._toast(`⚠️ ${fl ? fl[1] : lost} Can't Be Empty`); return; }
    const noteTxt = this._editNote(old, d);
    const summary = this._summaryFor(d, it.summary);
    try {
      const r = await this._commitEdit(eid, it, old, d, summary);
      if (r && r.error) { this._toast(r.error); this._render(); return; } // refused: the editor stays open
      this._toast(`✅ Saved: ${summary}${noteTxt}${(r && r.note) || ""}`); this._wantFocus = { sel: `[data-editlog="${String(s.editLog).replace(/["\\]/g, "\\$&")}"]`, at: Date.now() }; s.editLog = null; // (focus back on the entry's Edit, as Cancel: E8 #2)
    } catch (e) { this._toast(`⚠️ Not Saved: ${e.message || e}`); }
    this._render();
  }
  // saves an edited entry (a card can route it through a script that recounts something); returns {note?, error?} or throws
  async _commitEdit(eid, it, old, d, summary) {
    delete d.into; // (a row choice for the fish rules, never saved on an entry)
    this._stamp(eid, d);
    await this._hass.callService("todo", "update_item", { entity_id: eid, item: it.uid, rename: summary, description: JSON.stringify(d) });
    return {};
  }
  // the toast for a script that refused or failed
  _failTxt(err) { return `⚠️ Not Saved: ${err || "unknown error"}`; }

  // keep typed values + scroll across re-renders
  _snapshot() {
    const keep = {}; const r = this.shadowRoot;
    r.querySelectorAll("input, textarea, select").forEach((el) => { if (el.id) keep[el.id] = el.value; });
    const ov = r.getElementById("ov");
    const fo = this._focusKey(r.activeElement);
    // the button that opened a popup, to give focus back to when it closes
    if (!ov) this._opener = fo ? fo.sel : null;
    return { keep, scroll: ov ? ov.scrollTop : null, focus: fo, hadOv: !!ov };
  }
  // a selector for a control that survives a redraw: its id, else its first data-* attribute
  _focusKey(el) {
    if (!el || !el.getAttribute || el === this.shadowRoot.host) return null;
    const q = (n, v) => `[${n}="${String(v).replace(/["\\]/g, "\\$&")}"]`;
    let sel = null;
    if (el.id) sel = q("id", el.id);
    else { const a = [...el.attributes].find((x) => x.name.startsWith("data-")); if (a) sel = q(a.name, a.value); }
    if (!sel) return null;
    let from = null, to = null; try { from = el.selectionStart; to = el.selectionEnd; } catch (e) { /* not a text box */ }
    return { sel, from, to, inOv: !!(el.closest && el.closest("#ov")) };
  }
  _focusBack(snap) {
    const r = this.shadowRoot, ov = r.getElementById("ov");
    // the page behind a popup can't be reached with Tab or a screen reader
    r.querySelectorAll("ha-card").forEach((c) => { if (ov) c.setAttribute("inert", ""); else c.removeAttribute("inert"); });
    if (!!ov !== !!this._popupOpen) { this._popupOpen = !!ov; try { this.dispatchEvent(new CustomEvent("siphon-popup", { bubbles: true, composed: true, detail: { open: !!ov } })); } catch (e) { /* no events here */ } }
    const go = (sel) => { if (!sel) return false; let el = null; try { el = r.querySelector(sel); } catch (e) { return false; } if (!el || el.disabled) return false; try { el.focus({ preventScroll: true }); } catch (e) { return false; } return true; };
    // a popup just opened: focus goes into it, not back to the page behind
    const intoPopup = ov && (!snap.hadOv || !(snap.focus && snap.focus.inOv));
    // focus a control asked for by a tap (an edit form opening or closing), or one that was disabled while saving, as soon as it can take it
    const want = this._wantFocus; if (want && (intoPopup || Date.now() - want.at > 6000)) this._wantFocus = null;
    if (!intoPopup && this._wantFocus && go(this._wantFocus.sel)) { this._wantFocus = null; return; }
    if (!intoPopup && snap.focus && !go(snap.focus.sel)) { let gone = null; try { gone = r.querySelector(snap.focus.sel); } catch (e) { /* bad selector */ } if (gone && gone.disabled && snap.focus.inOv) this._wantFocus = { sel: snap.focus.sel, at: Date.now() }; }
    if (!intoPopup && snap.focus && go(snap.focus.sel)) {
      const el = r.activeElement; if (el && snap.focus.from != null) { try { el.setSelectionRange(snap.focus.from, snap.focus.to); } catch (e) { /* not a text box */ } }
      return;
    }
    if (ov) { const t = r.getElementById("mtitle"); if (t) { try { t.focus({ preventScroll: true }); } catch (e) { /* no focus here */ } } return; }
    if (snap.hadOv && this._opener) go(this._opener);
  }
  // Cards that name the popup / form on screen here get scroll and their own selects (_keepSelect) restored only within the same one.
  _viewKey() { return null; }
  _keepSelect() { return false; }
  _restore(snap) {
    const r = this.shadowRoot, vk = this._viewKey(), sameView = vk == null || vk === this._lastView;
    this._lastView = vk;
    // a date box still holding the old "today" moves on when the day changes
    const today = todayStr(), was = this._today; this._today = today;
    const skip = this._skipIds; this._skipIds = null; // one-shot: ids (RegExp) to leave as freshly drawn
    Object.entries(snap.keep).forEach(([id, v]) => {
      if (this._skipLe && id.startsWith("le_")) return;
      if (skip && skip.test(id)) return;
      const el = r.getElementById(id); if (!el) return;
      if (el.tagName === "SELECT") {
        if (!(id.startsWith("ed_") || id.startsWith("le_") || (sameView && this._keepSelect(id)))) return;
        if (![...el.options].some((o) => o.value === v)) return;
      } else if (el.type === "date" && was && was !== today && v === was) return;
      el.value = v;
    });
    this._skipLe = false;
    const ov = r.getElementById("ov"); if (ov && snap.scroll != null && sameView) ov.scrollTop = snap.scroll;
    if (this._state.asking && this._state.askText) { const t = r.getElementById("asktext"); if (t) t.value = this._state.askText; }
    this._focusBack(snap);
    this._historySync();
  }
  // Phone/browser Back closes the popup instead of leaving the page. While any popup (#ov) is on screen the card owns exactly ONE
  // extra history entry (same URL, only a state marker; no location-changed, so Home Assistant's router never sees it). Back (a popstate
  // where our marker is gone) closes the top layer like ✕. Closing any other way pops the entry again. The standalone Android app
  // handles Back itself (app.js sets ARC.appBack), so it never adds entries. Several cards on a page each use their own marker id.
  _historySync() {
    if (window.ARC && window.ARC.appBack) return;
    const open = !!(this.shadowRoot && this.shadowRoot.getElementById("ov"));
    if (open && !this._arcPushed) {
      this._arcId = this._arcId || ("c" + Math.random().toString(36).slice(2));
      const prev = history.state && typeof history.state === "object" ? history.state : {};
      try { history.pushState({ ...prev, arcPopup: this._arcId }, ""); } catch (e) { return; }
      this._arcPushed = true;
      if (!this._onArcPop) this._onArcPop = () => this._arcPop();
      window.addEventListener("popstate", this._onArcPop);
    } else if (!open && this._arcPushed) {
      this._arcPushed = false;
      this._arcIgnore = (this._arcIgnore || 0) + 1;
      history.back();
    }
  }
  _arcPop() {
    if (this._arcIgnore) { this._arcIgnore--; return; } // the popstate from our own history.back()
    if (!this._arcPushed) return;
    if (history.state && history.state.arcPopup === this._arcId) return; // our entry is still current
    this._arcPushed = false; // Back already used it up
    // the full-screen photo viewer sits on top of the popup: Back closes it first (the popup's entry is put back below)
    if (this._pv && typeof this._phClose === "function") { this._phClose(); this._historySync(); return; }
    // one layer, like ✕; if the card refuses (unsaved edits, it toasts) the popup stays and the sync below puts the entry back
    if (this._backdropClose("x") && !this._closeTo()) this._closeAll();
    this._historySync();
  }
  _closeAll() {
    Object.assign(this._state, { open: null, modal: null, confirmDel: null, editing: null, moving: null, whatSel: null, confirmArch: null, editLog: null, fromSearch: false, recentFocus: null, bcat: null, bfor: "", saleType: "Sold", saleFor: "", saleCat: null, lsGone: null });
    this._render();
  }
  // a tap outside a popup (how: "outside") or its ✕ ("x") closes it; a card can say no (typed text that isn't saved yet)
  _backdropClose() { return true; }
  _cancelOk() { return true; }
  // a card can close part of a popup instead of all of it (true: done, already redrawn)
  _closeTo() { return false; }
  // a "tap again" that goes back after 5 seconds: still() says whether it is still armed, reset() puts the button back
  _armFor(name, still, reset) {
    const T = (this._armT = this._armT && typeof this._armT === "object" ? this._armT : {}); // (never a bare timer id)
    clearTimeout(T[name]);
    T[name] = setTimeout(() => { if (still()) reset(); }, 5000);
    (this._armAt = this._armAt || {})[name] = performance.now();
  }
  // a second tap within half a second of arming is the same double tap, not a confirm
  _armFresh(name) { return !!(this._tapTrusted && this._armAt && this._armAt[name] != null && performance.now() - this._armAt[name] < 500); }
  // the data-fit layouts (fitCls): each step's class on when the element is narrower than its need, in its own font's px
  // (which includes the phone's text size); again when the window is resized
  _moneyFit() {
    const r = this.shadowRoot; if (!r) return;
    r.querySelectorAll("[data-fit]").forEach((el) => {
      const steps = String(el.dataset.fit).split(" ").filter(Boolean).map((t) => t.split(":"));
      steps.forEach(([c]) => el.classList.remove(c));
      const w = el.clientWidth, fs = parseFloat(getComputedStyle(el).fontSize) || 0;
      if (!w || !fs) return; // not laid out (hidden, or no layout engine): left as drawn
      steps.forEach(([c, n]) => { if (w < +n * fs) el.classList.add(c); });
    });
    if (!this._fitOnResize && typeof window !== "undefined" && window.addEventListener) {
      let t = null; this._fitOnResize = () => { clearTimeout(t); t = setTimeout(() => this._moneyFit(), 100); };
      window.addEventListener("resize", this._fitOnResize);
    }
  }
  _bindCommon(askService) {
    this._moneyFit();
    const r = this.shadowRoot, s = this._state;
    r.getElementById("askbtn")?.addEventListener("click", () => this._ask(askService));
    r.getElementById("asktext")?.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); this._ask(askService); } });
    r.getElementById("ansclose")?.addEventListener("click", () => { s.answer = null; s.askConv = null; this._render(); });
    const close = () => this._closeAll();
    r.getElementById("close")?.addEventListener("click", () => { if (this._backdropClose("x") && !this._closeTo()) close(); });
    const ov = r.getElementById("ov"); if (ov) ov.addEventListener("click", (e) => { if (e.target === ov && this._backdropClose("outside") && !this._closeTo()) close(); });
    const openBuy = () => { Object.assign(s, { modal: "buy", bcat: null, bfor: this._soleFor(), bwhatSel: null, bsup: false, bsupName: "", bsupTouched: false, open: null, editing: null, editLog: null, confirmDel: null }); this._render(); };
    const openSale = () => { Object.assign(s, { modal: "sale", saleType: "Sold", saleFor: this._soleFor(), saleCat: null, saleWhat: null, open: null, editing: null, editLog: null, confirmDel: null }); this._render(); };
    r.getElementById("buyopen")?.addEventListener("click", openBuy);
    r.getElementById("moneybuy")?.addEventListener("click", openBuy);
    r.getElementById("saleopen")?.addEventListener("click", openSale);
    r.getElementById("moneysale")?.addEventListener("click", openSale);
    r.getElementById("moneypro")?.addEventListener("click", () => this._getPro("years"));
    r.getElementById("moneyopen")?.addEventListener("click", () => { Object.assign(s, { modal: "money", open: null, editing: null, editLog: null, confirmDel: null }, this._moneyOpenState()); this._render(); });
    if (s.modal === "money") {
      const today = todayStr(), cur = () => (MONEY.valid(s.moneyPer) ? s.moneyPer : MONEY.preset("thisMonth", today));
      // the period sheet: the label opens and closes it; a quick period picks and closes it (the pickers leave it open)
      r.getElementById("mperbtn")?.addEventListener("click", () => { s.moneySheet = !s.moneySheet; this._render(); });
      r.querySelectorAll("[data-mper]").forEach((el) => el.addEventListener("click", () => { s.moneySheet = false; this._wantFocus = { sel: "#mperbtn", at: Date.now() }; this._setMoneyPer(MONEY.preset(el.dataset.mper, today)); }));
      const first = () => (this._moneyFirst || today.slice(0, 7));
      r.getElementById("mprev")?.addEventListener("click", () => this._setMoneyPer(MONEY.step(cur(), -1, today, first())));
      r.getElementById("mnext")?.addEventListener("click", () => this._setMoneyPer(MONEY.step(cur(), 1, today, first())));
      r.getElementById("mtoday")?.addEventListener("click", () => { s.moneySheet = false; this._wantFocus = { sel: "#mperbtn", at: Date.now() }; this._setMoneyPer(MONEY.preset("thisMonth", today)); });
      r.querySelectorAll("[data-mbar]").forEach((el) => el.addEventListener("click", () => { const [k, a] = el.dataset.mbar.split(":"); this._setMoneyPer({ k, a }); }));
      // a year's month table (All Time: its year table): a row picks that period, as its bar does
      r.querySelectorAll("[data-mperrow]").forEach((el) => el.addEventListener("click", () => { const [k, a] = el.dataset.mperrow.split(":"); this._wantFocus = { sel: "#mperbtn", at: Date.now() }; this._setMoneyPer({ k, a }); }));
      r.getElementById("mpyear")?.addEventListener("change", (e) => {
        const y = e.target.value, p = cur();
        if (y === "all") return this._setMoneyPer({ k: "all", a: "" });
        // keep the month picked when that month of the new year has happened; else the whole year
        const ym = p.k === "month" ? `${y}-${p.a.slice(5)}` : "";
        this._setMoneyPer(ym && ym <= today.slice(0, 7) ? { k: "month", a: ym } : { k: "year", a: y });
      });
      r.getElementById("mpmonth")?.addEventListener("change", (e) => { const p = cur(), y = p.k === "all" ? today.slice(0, 4) : p.a.slice(0, 4); this._setMoneyPer(e.target.value ? { k: "month", a: `${y}-${e.target.value}` } : { k: "year", a: y }); });
      // Breakdown / Transactions, then Group By (Category, Tank, Who, Platform) or Show (All, In, Out): one remembered tab
      const pickTab = (k) => { Object.assign(s, { moneyTab: k, moneyOpen: [], moneyOpenN: {}, moneyAttn: false, moneyOrders: false, confirmDel: null }, ["txn", "sales", "buys"].includes(k) ? { moneyFilter: k } : { moneyGroup: k }); this._saveMoneyView({ tab: k }); this._render(); };
      r.querySelectorAll("[data-mtab]").forEach((el) => el.addEventListener("click", () => pickTab(el.dataset.mtab)));
      r.querySelectorAll("[data-mview]").forEach((el) => el.addEventListener("click", () => pickTab(el.dataset.mview)));
      // breakdown rows open and close their entry lists (kept while the popup is open; a new period or tab closes them)
      r.querySelectorAll("[data-mgrp]").forEach((el) => el.addEventListener("click", () => {
        const k = el.dataset.mgrp, o = Array.isArray(s.moneyOpen) ? s.moneyOpen : [];
        s.moneyOpen = o.includes(k) ? o.filter((x) => x !== k) : [...o, k];
        this._render();
      }));
      r.querySelectorAll("[data-mgmore]").forEach((el) => el.addEventListener("click", () => {
        const k = el.dataset.mgmore, m = s.moneyOpenN && typeof s.moneyOpenN === "object" ? s.moneyOpenN : {};
        s.moneyOpenN = { ...m, [k]: (m[k] || 10) + 10 };
        this._render();
      }));
      // Need A Look: Transactions with only the entries missing something; the chip puts the list back
      r.getElementById("mattn")?.addEventListener("click", () => { Object.assign(s, { moneyAttn: true, moneyTab: "txn", moneyFilter: "txn", moneyQ: "", moneyTxnN: 20 }); this._wantFocus = { sel: "#mattnclear", at: Date.now() }; this._render(); });
      r.getElementById("mattnclear")?.addEventListener("click", () => { s.moneyAttn = false; this._render(); });
      r.getElementById("mordersclear")?.addEventListener("click", () => { s.moneyOrders = false; this._render(); });
      // a row opens its details under it; tapping it again closes them (one open at a time)
      // sorting the breakdown: a new column starts highest first (the name A→Z), then the other way, then back to by activity
      r.querySelectorAll("[data-msort]").forEach((el) => el.addEventListener("click", () => {
        const k = el.dataset.msort, cur = s.moneySort && s.moneySort.k === k ? s.moneySort.dir : "";
        const first = k === "name" ? "asc" : "desc", second = first === "asc" ? "desc" : "asc";
        s.moneySort = !cur ? { k, dir: first } : cur === first ? { k, dir: second } : null;
        this._render();
      }));
      r.getElementById("msettings")?.addEventListener("click", () => { s.moneySettings = !s.moneySettings; this._render(); });
      // Rename (Group By Item): the new name, then "Rename N Entries From X To Y?"
      r.querySelectorAll("[data-mrename]").forEach((el) => el.addEventListener("click", () => { s.moneyRename = { key: el.dataset.mrename, step: "edit", to: null }; this._wantFocus = { sel: "#mrnto", at: Date.now() }; this._render(); }));
      r.getElementById("mrncancel")?.addEventListener("click", () => { const k = s.moneyRename && s.moneyRename.key; s.moneyRename = null; this._wantFocus = { sel: `[data-mrename="${String(k).replace(/["\\]/g, "\\$&")}"]`, at: Date.now() }; this._render(); });
      r.getElementById("mrnnext")?.addEventListener("click", () => {
        const to = (r.getElementById("mrnto").value || "").trim().replace(/\s+/g, " ");
        if (!to) { this._refuse("Type The New Name"); return; }
        const list = this._moneyRenameList(s.moneyRename.key);
        if (list.every((x) => x.e.what === to)) { this._toast("No Changes"); s.moneyRename = null; this._render(); return; }
        // asked as it will be saved (a card may capitalize a livestock name: "fancy guppies" → "Fancy Guppies")
        Object.assign(s.moneyRename, { step: "confirm", to, shown: this._moneyRenameShown(list, to) }); this._wantFocus = { sel: "#mrngo", at: Date.now() }; this._render();
      });
      r.getElementById("mrngo")?.addEventListener("click", () => { const rn = s.moneyRename; if (rn) this._moneyRename(rn.key, rn.to, this._moneyEid); });
      r.querySelectorAll("[data-mentry]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { moneyEntry: s.moneyEntry === el.dataset.mentry ? null : el.dataset.mentry, confirmDel: null }); this._render(); }));
      r.getElementById("mentryedit")?.addEventListener("click", (e) => { const b = e.currentTarget; Object.assign(s, { moneyEntry: null, editLog: b.dataset.uid, editLogEid: b.dataset.eid, confirmDel: null }); this._skipLe = true; this._wantFocus = { sel: ".logedit input, .logedit select", at: Date.now() }; this._render(); });
      r.getElementById("mentrydel")?.addEventListener("click", (e) => {
        const b = e.currentTarget, uid = b.dataset.uid;
        if (s.confirmDel === uid) { if (!this._armFresh("del")) { s.moneyEntry = null; this._removeLog(b.dataset.eid, uid, b.dataset.label); } return; }
        // tap twice, as everywhere: armed for 5 seconds
        s.confirmDel = uid; b.textContent = "Tap Again To Delete"; b.classList.add("on");
        this._armFor("del", () => s.confirmDel === uid, () => { s.confirmDel = null; const x = this.shadowRoot.getElementById("mentrydel"); if (x) { x.textContent = "🗑️ Delete"; x.classList.remove("on"); } });
      });
      r.getElementById("moneyq")?.addEventListener("input", (e) => { Object.assign(s, { moneyQ: e.target.value, moneySaleN: 20, moneyBuyN: 20, moneyTxnN: 20 }); this._render(); });
    }
    r.getElementById("salemore")?.addEventListener("click", () => { s.moneySaleN = Math.max(20, +s.moneySaleN || 20) + 20; this._render(); });
    r.getElementById("buymore")?.addEventListener("click", () => { s.moneyBuyN = Math.max(20, +s.moneyBuyN || 20) + 20; this._render(); });
    r.getElementById("txnmore")?.addEventListener("click", () => { s.moneyTxnN = Math.max(20, +s.moneyTxnN || 20) + 20; this._render(); });
    r.querySelectorAll("[data-del]").forEach((el) => el.addEventListener("click", () => {
      if (s.confirmDel === el.dataset.del) { if (!this._armFresh("del")) this._removeLog(el.dataset.eid, el.dataset.del, el.dataset.label); }
      else {
        // "Tap Again To Delete" only stays armed for 5 seconds; only the buttons change, both ways (typing elsewhere is left alone)
        // every copy of that row's button (the Money popup and the page behind it can both show one)
        const btns = (id) => [...this.shadowRoot.querySelectorAll("[data-del]")].filter((x) => x.dataset.del === id);
        const off = (id) => btns(id).forEach((b) => { if (b._xFace != null) { b.innerHTML = b._xFace; b._xFace = null; } else b.textContent = "✕"; /* (the face it was drawn with: the app's line icon, as a redraw draws it; R11 finding 14) */ b.classList.remove("on"); if (b.dataset.said != null) b.setAttribute("aria-label", `Delete ${b.dataset.said}`); });
        const was = s.confirmDel, uid = el.dataset.del; s.confirmDel = uid;
        if (was) off(was);
        btns(uid).forEach((b) => { if (b._xFace == null) b._xFace = b.innerHTML; b.textContent = "Tap Again To Delete"; b.classList.add("on"); if (b.dataset.said != null) b.setAttribute("aria-label", `Tap Again To Delete ${b.dataset.said}`); });
        this._armFor("del", () => s.confirmDel === uid, () => {
          s.confirmDel = null; off(uid);
        });
      }
    }));
    r.querySelectorAll("[data-editlog]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { editLog: el.dataset.editlog, editLogEid: el.dataset.eid, confirmDel: null }); this._skipLe = true; this._wantFocus = { sel: ".logedit input, .logedit select", at: Date.now() }; this._render(); }));
    r.getElementById("lecancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; const id = s.editLog; s.editLog = null; this._wantFocus = { sel: `[data-editlog="${String(id).replace(/["\\]/g, "\\$&")}"]`, at: Date.now() }; this._render(); });
    r.getElementById("lesave")?.addEventListener("click", () => this._saveLogEdit());
    r.getElementById("layoutundo")?.addEventListener("click", () => this._layoutUndo());
    r.querySelectorAll("[data-nav]").forEach((el) => el.addEventListener("click", () => {
      history.pushState(null, "", el.dataset.nav); window.dispatchEvent(new CustomEvent("location-changed"));
    }));
  }
}

// the fit classes (fitCls, _moneyFit): later ones win over earlier ones (same specificity, later in the sheet), so the
// steps add up as the room shrinks
const FIT_RULES = [
  // the home Money tile: whole dollars; then the labels over the amounts; then one amount a line; then short ($1.4k)
  ["mtfa", (c) => `.mt-grid${c} .mt-x { display: none; } .mt-grid${c} .mt-w { display: inline; }`],
  ["mtfb", (c) => `.mt-grid${c} { grid-template-columns: repeat(3, minmax(0, 1fr)); } .mt-grid${c} > .mt-l { grid-column: 1 / -1; }`],
  ["mtfd", (c) => `.mt-grid${c} { grid-template-columns: minmax(0, 1fr); row-gap: 1px; } .mt-grid${c} > .mt-h:not(.mt-l) { display: none; } .mt-grid${c} > .mt-v { display: flex; justify-content: space-between; gap: .5em; padding-left: .6em; } .mt-grid${c} .mt-k { display: inline; } .mt-grid${c} > .mt-l:not(.mt-h) { margin-top: 3px; } .mt-grid${c} .mt-w { display: inline; } .mt-grid${c} .mt-s { display: none; }`],
  ["mtfe", (c) => `.mt-grid${c} .mt-w { display: none; } .mt-grid${c} .mt-s { display: inline; }`],
  // Money's summary: smaller totals; short comparisons ($1.2k); then one total a line (comparisons too, each named)
  ["msfs", (c) => `.msum${c} .big { font-size: 1em; }`],
  ["mcfs", (c) => `.mcmps${c} .mc-x { display: none; } .mcmps${c} .mc-s { display: inline; }`],
  ["msfb", (c) => `.msum${c} { grid-template-columns: minmax(0, 1fr); gap: 2px; } .msum${c} > div { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; column-gap: .6em; } .msum${c} > div > .mfee { flex: 0 0 100%; text-align: right; } .mcmps${c} { grid-template-columns: minmax(0, 1fr); gap: 0; } .mcmps${c} > div { text-align: right; } .mcmps${c} > div > .mcmp::before { content: attr(data-k) ": "; } .mcmps${c} .mc-x { display: inline; } .mcmps${c} .mc-s { display: none; }`],
  // the breakdown and month tables: whole dollars; the name on its own line; then each amount named, wrapping as a whole
  ["mtba", (c) => `.mtable${c} { --mwc: var(--mww, var(--mw)); } .mtable${c} .ma-w { display: inline; } .mtable${c} .ma-x { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }`],
  ["mtbb", (c) => `.mtable${c}, .mtable${c} > .mrow { grid-template-columns: repeat(3, minmax(0, 1fr)); } .mtable${c} > .mrow > .mname { grid-column: 1 / -1; }`],
  ["mtbc", (c) => `.mtable${c} { display: block; } .mtable${c} > .mrow { display: flex; flex-wrap: wrap; column-gap: 1em; } .mtable${c} > .mrow > .mname, .mtable${c} > .mrow > .mrsub { flex: 0 0 100%; box-sizing: border-box; } .mtable${c} > .mrow > .mamt { flex: 0 0 auto; text-align: left; } .mtable${c} > .mrow > .mamt[data-l]::before { content: attr(data-l) " "; font-weight: 400; color: var(--secondary-text-color); } .mtable${c} .mplock { flex: 0 0 100%; text-align: left; }`],
  // Group By: one segmented row, or wrapped onto two when the names don't fit
  ["mgf", (c) => `.msubtabs.mseg${c} { flex-wrap: wrap; } .msubtabs.mseg${c} > .mchip { flex: 1 1 auto; overflow: visible; text-overflow: clip; padding: 4px 8px; border-bottom: 1px solid var(--divider-color); }`],
  // Transactions month headings: all side by side, or all with their totals under the month
  ["mmf", (c) => `${c} .mmonth { display: block; } ${c} .mmonth-r { display: block; margin-left: 0; text-align: left; }`],
];
const FIT_CSS = FIT_RULES.map(([p, f]) => f(`.${p}`)).join("\n");
const STYLE = `
ha-card { padding: 16px; }
.head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
@media (max-width: 560px) { .head { flex-direction: column; } .hbtns { width: 100%; flex-wrap: wrap; justify-content: stretch; } .hbtns button { flex: 1 1 auto; min-width: 0; padding-left: 6px; padding-right: 6px; } .hbtns.four { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 440px) { .hbtns:not(.four) button { flex: 1 1 auto; } .head .hbtns button { font-size: .86em; padding-left: 3px; padding-right: 3px; letter-spacing: -.01em; } }
.title { font-size: 1.5em; font-weight: 700; }
.big { font-size: 1.15em; font-weight: 600; margin-top: 2px; }
.muted { color: var(--secondary-text-color); font-size: .9em; }
.small { font-size: .8em; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); gap: 10px; }
.tile { text-align: left; border: 1px solid var(--divider-color); border-left: 5px solid var(--divider-color); border-radius: 12px; padding: 10px 12px; background: var(--card-background-color); color: var(--primary-text-color); cursor: pointer; font: inherit; display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-start; }
.tile:active { transform: scale(.98); }
.st-ok { border-left-color: var(--success-color, #43a047); }
.st-due { border-left-color: var(--warning-color, #ffa000); }
.st-late { border-left-color: var(--error-color, #db4437); }
.st-blue { border-left-color: #4f8bd6; }
.st-planned { border-left-color: var(--secondary-text-color); border-style: dashed; }
.tname { font-weight: 700; font-size: 1.05em; }
.tstat { margin-top: 4px; font-size: .92em; font-weight: 600; }
.tsub { margin-top: 2px; font-size: .8em; color: var(--secondary-text-color); }
.sens { margin-top: 4px; font-size: .85em; }
.in { color: var(--success-color, #43a047); } .out { color: var(--warning-color, #ffa000); font-weight: 600; }
.badge { display: inline-block; margin-top: 4px; font-size: .75em; padding: 2px 6px; border-radius: 8px; background: var(--secondary-background-color); }
.badge.warn { background: rgba(255,160,0,.18); color: var(--warning-color, #ffa000); }
.banner { margin-top: 8px; padding: 8px 10px; border-radius: 10px; background: rgba(255,160,0,.15); color: var(--warning-color, #ffa000); font-weight: 600; }
button.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); border: none; border-radius: 10px; padding: 10px 14px; font: inherit; font-weight: 600; cursor: pointer; white-space: normal; overflow-wrap: break-word; }
button.primary.alt { background: var(--secondary-background-color); color: var(--primary-text-color); border: 1px solid var(--divider-color); }
button.primary.small { padding: 6px 10px; font-size: .85em; }
button.primary:disabled, .qb:disabled { opacity: .5; }
button.wide { width: 100%; margin-top: 10px; }
.sect { margin: 16px 0 6px; font-weight: 700; text-transform: uppercase; font-size: .78em; letter-spacing: .06em; color: var(--secondary-text-color); cursor: default; }
.sect.sect-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
details summary.sect { cursor: pointer; }
.sect2 { display: flex; justify-content: space-between; align-items: center; margin: 18px 0 8px; font-weight: 700; font-size: 1.05em; }
.sect2 { flex-wrap: wrap; column-gap: 8px; } .sect2 > button { white-space: normal; margin-left: auto; max-width: 100%; }
.kv { display: flex; justify-content: space-between; gap: 12px; padding: 5px 0; border-bottom: 1px solid var(--divider-color); font-size: .93em; }
.kv > span:first-child { color: var(--secondary-text-color); white-space: nowrap; }
/* Money "By …" rows: on a phone the name always sits on its own line with the figures under it */
@media (max-width: 480px) { .kv.kv-stack { flex-direction: column; align-items: stretch; gap: 2px; } .kv.kv-stack > span:first-child, .kv.kv-stack > span:last-child { flex: none; max-width: none; white-space: normal; } }
.kv span:last-child { text-align: right; }
.notes { margin-top: 10px; padding: 10px; border-radius: 10px; background: var(--secondary-background-color); white-space: pre-wrap; font-size: .9em; line-height: 1.4; }
.overlay { position: fixed; top: 0; right: 0; bottom: 0; left: 0; background: rgba(0,0,0,.55); z-index: 999; display: flex; align-items: flex-start; justify-content: center; overflow-y: auto; padding: max(24px, calc(env(safe-area-inset-top, 0px) + 8px)) 8px var(--arc-overlay-bottom, 24px); }
.modal { background: var(--card-background-color, #1c1c1c); color: var(--primary-text-color); border-radius: 16px; padding: 16px; width: 100%; max-width: 560px; box-shadow: 0 8px 30px rgba(0,0,0,.4); }
.modal.small { max-width: 420px; }
.mhead { display: flex; justify-content: space-between; align-items: center; }
.mtitle { font-size: 1.35em; font-weight: 700; }
.msub { color: var(--secondary-text-color); margin-top: 2px; font-size: .9em; }
.x { background: none; border: none; color: var(--primary-text-color); font-size: 1.4em; cursor: pointer; padding: 4px 8px; }
.quick { display: grid; grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); gap: 8px; margin: 10px 0 4px; }
.quick.two { grid-template-columns: 1fr 1fr; }
@media (min-width: 561px) { .quick.two { grid-template-columns: repeat(4, 1fr); } }
.qb { border: 1px solid var(--divider-color); border-radius: 10px; padding: 12px 4px; background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; min-height: 44px; }
select, input, textarea { width: 100%; box-sizing: border-box; padding: 10px; margin-top: 6px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; }
input[type=checkbox] { width: auto; margin: 0 6px 0 0; }
label { display: block; margin-top: 10px; font-size: .9em; }
label.chk { display: flex; align-items: center; }
.row2 { display: flex; flex-wrap: wrap; gap: 8px; align-items: stretch; margin-top: 6px; }
.row2 > * { flex: 1; margin-top: 0; }
.row2 button { flex: 0 1 auto; max-width: 100%; }
/* two fields side by side: labels at the top, inputs on one line even when one label wraps */
.row2 > label { display: flex; flex-direction: column; justify-content: space-between; min-width: min(100%, calc(8ch + 22px)); }
.logline { display: flex; justify-content: space-between; gap: 8px; align-items: flex-start; padding: 6px 0; border-bottom: 1px solid var(--divider-color); font-size: .9em; }
.del { background: none; border: 1px solid transparent; color: var(--secondary-text-color); border-radius: 8px; cursor: pointer; padding: 2px 8px; font: inherit; white-space: nowrap; }
.del.on { color: var(--error-color, #db4437); border-color: var(--error-color, #db4437); font-weight: 600; white-space: normal; text-align: right; }
.ask { display: flex; gap: 8px; align-items: stretch; margin-bottom: 10px; }
.ask textarea { flex: 1; margin-top: 0; resize: vertical; }
.answer { padding: 12px; border-radius: 12px; background: var(--secondary-background-color); margin-bottom: 12px; line-height: 1.4; }
.ahead { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.good { margin: 6px 0; font-weight: 600; color: var(--success-color, #43a047); }
.bad { margin: 6px 0; font-weight: 600; color: var(--warning-color, #ffa000); }
.fzgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; }
.fz { display: flex; justify-content: space-between; gap: 8px; padding: 10px 12px; border: 1px solid var(--divider-color); border-radius: 12px; }
.fz.low { border-color: var(--warning-color, #ffa000); }
.fllist { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.flrow { display: flex; gap: 10px; align-items: flex-start; text-align: left; width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid var(--divider-color); border-radius: 12px; }
.flinfo { cursor: pointer; }
.flbtns { display: flex; gap: 8px; margin-top: 6px; }
.flnum { min-width: 24px; height: 24px; border-radius: 50%; background: var(--primary-color, #888); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: .85em; }
.flmain { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.fzn { font-size: 1.4em; font-weight: 700; text-align: right; flex: none; white-space: nowrap; }
.wchart { width: 100%; height: auto; display: block; margin-top: 4px; }
.hbtns { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
/* wide screens: header buttons sit beside the title and wrap to a second row when there isn't room (large text) */
/* wide screens: the title keeps room for about 18 characters; buttons that don't fit beside it go under it */
@media (min-width: 561px) { .head { flex-wrap: wrap; } .head > div:first-child { flex: 1 1 18ch; min-width: min(18ch, 100%); } .hbtns { flex: 0 1 auto; max-width: 100%; flex-wrap: wrap; margin-left: auto; } }
.foot { display: flex; justify-content: flex-start; align-items: center; gap: 18px; flex-wrap: wrap; margin-top: 16px; }
.foot .footarch { margin-left: auto; }
.logline.two > div:first-child { flex: 1 1 auto; min-width: 0; }
.logline.two .l1 { display: flex; justify-content: space-between; gap: 10px; }
.logline.two .amt { white-space: nowrap; font-weight: 600; }
.link { background: none; border: none; color: var(--primary-color); font: inherit; cursor: pointer; padding: 6px 0; }
.link.small { font-size: inherit; padding: 0; }
.link.danger { color: var(--error-color, #db4437); }
/* fingers need more room than a mouse pointer */
.dym { margin: 8px 0; padding: 10px; border: 1px solid var(--t-warn, #e8a640); border-radius: 12px; display: flex; flex-direction: column; gap: 8px; }
.dym .dymq { font-weight: 600; } .catline { margin: 2px 0 10px; } .amtc { font-weight: 600; }
.first { text-align: center; padding: 18px 14px; margin-top: 12px; border: 1px solid var(--t-line, var(--divider-color)); border-radius: 12px; }
@media (pointer: coarse) { button.link, button.del, button.primary.small, button.x { min-height: 40px; min-width: 40px; } button.link.small { padding: 0 6px; } }
.pos { color: var(--success-color, #43a047); } .neg { color: var(--error-color, #db4437); } .warnc { color: var(--warning-color, #ffa000); }
.seg { display: flex; gap: 6px; margin-top: 4px; }
.segb { flex: 1; border: 1px solid var(--divider-color); border-radius: 8px; padding: 6px; background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; cursor: pointer; }
.segb.on { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
.hist { width: 100%; height: 80px; margin-top: 4px; border-radius: 8px; background: var(--secondary-background-color); }
.logedit { padding: 10px; margin: 6px 0; border: 1px solid var(--primary-color); border-radius: 10px; }
.lbtns { display: flex; gap: 2px; flex: 0 0 auto; }
.kv.gear button { margin-top: 4px; }
button.money { width: 100%; text-align: left; background: var(--card-background-color); color: var(--primary-text-color); font: inherit; cursor: pointer; }
.money.slim { align-items: center; justify-content: space-between; gap: 12px; padding: 8px 12px; }
.yrpick { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; }
.yrpick select { flex: 1 1 auto; min-width: 0; }
.money { display: flex; gap: 24px; align-items: flex-end; flex-wrap: wrap; padding: 10px 12px; border: 1px solid var(--divider-color); border-radius: 12px; margin-bottom: 4px; }
.money.mtile { display: block; container-type: inline-size; }
/* the tile's amounts: exact, whole dollars or short ($1.4k), and the layout, stepped down by fit classes (FIT_CSS) */
.mt-grid { display: grid; grid-template-columns: auto repeat(3, minmax(0, 1fr)); gap: 3px .5em; align-items: baseline; font-variant-numeric: tabular-nums; }
.mt-grid > span { text-align: right; white-space: nowrap; }
.mt-grid > .mt-l { text-align: left; font-size: .9em; }
.mt-grid > .mt-h { font-size: .78em; }
.mt-grid > .mt-h.mt-l { font-size: .95em; font-weight: 600; }
.mt-v { font-weight: 600; font-size: 1.02em; }
.mt-w, .mt-s, .mt-k { display: none; }
.mt-k { font-weight: 400; font-size: .85em; }
.mt-extra { display: flex; gap: 16px; margin-top: 6px; } .money .mt-extra .big { font-size: 1.05em; }
.mt-foot { margin-top: 6px; }
.mper { margin: 0 0 8px; }
.mchips, .mtabs { display: flex; flex-wrap: wrap; gap: 6px; }
.mchips > .mchip, .mtabs > .mchip { flex: 0 1 auto; white-space: nowrap; padding: 4px 11px; }
.mchip { font: inherit; font-size: .85em; min-height: 36px; padding: 4px 10px; border-radius: 18px; border: 1px solid var(--divider-color); background: transparent; color: inherit; cursor: pointer; }
.mchip.on { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); font-weight: 600; }
.mnav { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 8px 0 4px; }
.mlabel { flex: 1; text-align: center; font-weight: 700; font-size: 1.1em; }
/* the period label is the button that opens the period sheet */
.mperbtn { font: inherit; font-weight: 700; font-size: 1.1em; min-height: 40px; padding: 4px 10px; border-radius: 10px; border: 1px solid transparent; background: none; color: inherit; cursor: pointer; }
.mpertail { white-space: nowrap; } .mpertail::after { content: " ▾"; font-size: .8em; opacity: .7; } .mperbtn[aria-expanded="true"] .mpertail::after { content: " ▴"; }
.mperbtn:hover, .mperbtn[aria-expanded="true"] { border-color: var(--divider-color); background: var(--secondary-background-color); }
/* focus comes back to it after a quick period is picked: no ring and no box, so it looks the same in every mode */
.mperbtn:focus-visible { outline: none; }
.mstep-sp { min-width: 44px; }
.msheet { margin: 4px 0 8px; padding: 10px; border: 1px solid var(--divider-color); border-radius: 12px; background: var(--secondary-background-color); display: grid; gap: 8px; }
.msheet[hidden] { display: none; }
.mstep { font: inherit; font-size: 1.4em; line-height: 1; min-width: 44px; min-height: 40px; border-radius: 10px; border: 1px solid var(--divider-color); background: none; color: inherit; cursor: pointer; }
.mstep:disabled { opacity: .35; cursor: default; }
.mpick { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.mpick label { margin: 0; } .mpick select { width: 100%; }
.msum { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; padding: 10px 0 2px; border-top: 1px solid var(--divider-color); font-variant-numeric: tabular-nums; }
.msumc { container-type: inline-size; }
.msum .big { white-space: nowrap; }
.mcmps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: -2px 0 4px; } .mcmps > div { min-width: 0; }
.mcmp { font-size: .78em; color: var(--secondary-text-color); }
.mcv { white-space: nowrap; } .mc-s { display: none; }
.mcmp.pos { color: var(--success-color, #43a047); } .mcmp.neg { color: var(--error-color, #db4437); }
/* (a comparison wraps between its pieces, "↑ $1,239.35" / "vs Nov", though .pos / .neg alone stay on one line) */
.mcmp.pos, .mcmp.neg { white-space: normal; }
.mcountrow { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 10px; margin-bottom: 6px; }
.mattn { color: var(--warning-color, #ef8a00); min-height: 32px; padding: 0; }
.mfee { color: var(--warning-color, #ef8a00); margin-top: 1px; }
/* Money colours: In green, Spent / purchases orange, Net green or red */
.inc { color: var(--success-color, #43a047); } .outc { color: var(--warning-color, #ef8a00); }
.mlock { padding: 10px 12px; border: 1px dashed var(--divider-color); border-radius: 10px; margin: 8px 0; }
.mchart { margin: 10px 0 8px; }
.mbars { position: relative; display: flex; gap: 2px; align-items: stretch; height: 112px; padding-top: 12px; }
.maxis { position: absolute; top: -2px; left: 2px; font-size: .68em; line-height: 1; pointer-events: none; }
.mbars::before { content: ""; position: absolute; left: 0; right: 0; top: 12px; border-top: 1px dashed var(--divider-color); opacity: .6; pointer-events: none; }
.mbar { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; padding: 2px 1px 0; border: 1px solid transparent; border-radius: 6px; background: none; color: inherit; font: inherit; cursor: pointer; }
.mbar.on { border-color: var(--t-accent, var(--primary-color)); font-weight: 700; }
.mb-pair { flex: 1; display: flex; align-items: flex-end; justify-content: center; gap: 1px; border-bottom: 1px solid var(--divider-color); }
.mbar.future { opacity: .35; cursor: default; }
/* the label and Back To This Month side by side; the chip drops just under the label when the row is too narrow */
.mnavmid { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 2px 6px; }
.mtoday { min-height: 32px; padding: 2px 10px; font-size: .78em; white-space: nowrap; }
/* a year's month table: a row picks that month; a Pro-only month spans the amount columns */
.mpertable { margin: 2px 0 12px; }
.mpertable .mplock { grid-column: 2 / -1; text-align: right; }
/* its rows go to a month rather than open, so no ▸ */
.mpertable .mperrow > .mname::before { content: none; } .mpertable .mperrow > .mname, .mpertable > .mthead > .mname { padding-left: 0; }
.mb-in, .mb-out { display: block; width: 42%; max-width: 10px; border-radius: 2px 2px 0 0; }
.mb-in, .mdot.in { background: var(--success-color, #43a047); } .mb-out, .mdot.out { background: var(--warning-color, #ffa000); }
.mbar.lock .mb-pair { background: repeating-linear-gradient(135deg, transparent 0 4px, var(--divider-color) 4px 6px); opacity: .6; }
.mb-lab { font-size: .72em; text-align: center; line-height: 1.6; opacity: .75; } .mbar.on .mb-lab { opacity: 1; }
.mlegend { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 4px; }
.mdot { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 4px; }
.mtabs { margin: 10px 0 8px; }
.msubtabs { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 8px; }
.msubtabs[hidden] { display: none; }
.msubtabs > .muted { margin-right: 2px; } .msubtabs > .mchip { flex: 0 1 auto; white-space: nowrap; padding: 4px 11px; min-height: 32px; }
/* Money breakdown: one grid for the header and every row. Each row is a subgrid of the table, so the three amount columns
   are as wide as the widest amount in any row (large phone text too); without subgrid every row uses --mw (em, worked out
   from the widest amount). The container is .mbody, so the narrow rules below can change the table's own columns. */
.mbody { container-type: inline-size; }
.mtable { display: grid; grid-template-columns: minmax(0, 1fr); column-gap: 14px; font-variant-numeric: tabular-nums; --mw: 4.5em; }
.mrow { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) repeat(3, var(--mwc, var(--mw))); column-gap: 14px; padding: 7px 0; border: 0; border-bottom: 1px solid var(--divider-color); align-items: baseline; font-size: .93em; font-variant-numeric: tabular-nums; }
.mtable > .mdrill { grid-column: 1 / -1; }
@supports (grid-template-columns: subgrid) { .mtable { grid-template-columns: minmax(0, 1fr) repeat(3, max-content); } .mtable > .mrow { grid-template-columns: subgrid; } }
button.mrow { width: 100%; box-sizing: border-box; margin: 0; padding: 8px 0; background-color: transparent; color: inherit; font-family: inherit; font-size: .93em; font-weight: inherit; line-height: inherit; text-align: left; border-radius: 0; cursor: pointer; min-height: 44px; }
button.mrow:hover { background-color: var(--secondary-background-color); }
.mrow > .mamt { text-align: right; white-space: nowrap; }
/* a table narrower than 480px shows whole dollars (the exact cents stay for a screen reader, and in the details), so the
   three amount columns don't crowd; columns sized for the form shown (--mww) */
.mtwrap { container-type: inline-size; }
.ma-w { display: none; }
@container (max-width: 479px) {
  .mtable { --mwc: var(--mww, var(--mw)); }
  .mtable .ma-w { display: inline; }
  .mtable .ma-x { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
}
.mrow > .mname { text-align: left; overflow-wrap: break-word; min-width: 0; }
.mrow > .mrsub { grid-column: 1 / -1; margin-top: 1px; }
.mrowbtn > .mname { position: relative; }
.mrowbtn > .mname::before { content: "▸"; position: absolute; left: 0; opacity: .7; }
.mrowbtn[aria-expanded="true"] > .mname::before { content: "▾"; }
.mrowbtn > .mname, .mrowbtn > .mrsub, .mdrillon > .mthead > .mname { padding-left: 1.1em; }
/* the header row keeps the rows' font size (the fallback columns are in em) and shrinks its labels instead */
.mthead { padding-top: 0; } .mthead > span { font-size: .84em; }
/* the column headings sort the breakdown */
.mthb { font: inherit; color: inherit; background: none; border: 0; padding: 4px 0; margin: 0; cursor: pointer; min-height: 32px; width: 100%; text-align: inherit; white-space: nowrap; }
.mthead > .mamt > .mthb { text-align: right; } .mthead > .mname > .mthb { text-align: left; }
.mthead > * > .mthb[aria-pressed="true"] { color: var(--primary-text-color); font-weight: 600; }
.msortar { font-size: .8em; }
@container (min-width: 600px) { .mtable, .mtable > .mrow { column-gap: 20px; } }
/* a narrow popup with big amounts: the name gets its own line and the three amounts share the line under it */
@container (max-width: 420px) { .mtable.mwidew, .mtable.mwidew > .mrow { grid-template-columns: repeat(3, minmax(0, 1fr)); } .mwidew > .mrow > .mname { grid-column: 1 / -1; } }
/* very narrow (large text on a phone): always stacked, and an amount may wrap rather than push the popup sideways */
@container (max-width: 300px) { .mtable.mtable, .mtable.mtable > .mrow { grid-template-columns: repeat(3, minmax(0, 1fr)); } .mtable > .mrow > .mname { grid-column: 1 / -1; } .mtable > .mrow > .mamt { white-space: normal; overflow-wrap: anywhere; } }
.mdrill { margin: 0 0 4px .45em; padding: 2px 0 6px .65em; border-left: 2px solid var(--divider-color); border-bottom: 1px solid var(--divider-color); }
.mdrill > .logline:last-of-type { border-bottom: 0; }
/* a Money row is a button that opens the entry sheet: dot, name and subline, amount */
button.mitem { width: 100%; box-sizing: border-box; display: flex; align-items: center; gap: 10px; margin: 0; padding: 9px 2px; background: none; border: 0; border-bottom: 1px solid var(--divider-color); border-radius: 0; color: inherit; font: inherit; font-size: .9em; text-align: left; cursor: pointer; min-height: 48px; }
button.mitem:hover { background-color: var(--secondary-background-color); }
.mi-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; }
.mi1 { display: block; } .mi-sub { display: block; margin-top: 1px; }
.mdot2 { flex: none; display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: var(--success-color, #43a047); }
.mdot2.out { background: var(--warning-color, #ffa000); } .mdot2.trade { background: var(--info-color, #039be5); }
.msr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.mitem > .mamt { flex: none; white-space: nowrap; font-weight: 600; font-variant-numeric: tabular-nums; }
.mitem > div:first-child { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
/* Transactions month headings: the month on the left, its totals on the right (under it when there's no room) */
.mmonth { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 12px; margin: 16px 0 2px; padding-bottom: 4px; border-bottom: 1px solid var(--divider-color); color: var(--secondary-text-color); font-size: .88em; }
.mmonth-r { font-variant-numeric: tabular-nums; margin-left: auto; text-align: right; }
/* each total stays whole when the heading wraps at a phone's width */
.mmt { white-space: nowrap; }
/* Group By: one segmented row */
.msubtabs.mseg { flex-wrap: nowrap; gap: 0; border: 1px solid var(--divider-color); border-radius: 10px; overflow: hidden; }
.msubtabs.mseg > .mchip { flex: 1 1 0; min-width: 0; margin: 0; border: 0; border-left: 1px solid var(--divider-color); border-radius: 0; padding: 4px 2px; font-size: .8em; font-weight: 500; letter-spacing: -.01em; min-height: 38px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.msubtabs.mseg > .mchip:first-child { border-left: 0; }
.mattnchip { white-space: nowrap; }
/* Purchase and Sale in the Money header, beside the title */
.mmodal > .mhead { flex-wrap: wrap; row-gap: 6px; }
.mmodal > .mhead > .mtitle { flex: 1 1 auto; }
.mhbtns { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 6px; margin-left: auto; max-width: 100%; }
.mhbtns > .primary { min-height: 36px; padding: 4px 10px; font-size: .85em; white-space: nowrap; }
/* little room (a narrow popup or large text): just the icons (each button keeps its name for screen readers) */
@container (max-width: 34ch) { .mhbtns .mhl { display: none; } .mhbtns > .primary { padding: 4px 9px; } }
.mgear { font-size: 1.2em; }
.msetpanel { margin: 4px 0 8px; padding: 10px 12px; border: 1px solid var(--divider-color); border-radius: 12px; background: var(--secondary-background-color); }
.msetpanel label { margin: 0; }
.mnote { font-size: .8em; opacity: .8; }
.mmonthly { margin: -2px 0 6px; }
.mrename { margin: 6px 0 8px; } .mrename .mentrybtns { margin-top: 8px; }
/* online orders: the open order (tank popup, Money details) and its Arrived form */
.morder, .marrive { padding: 8px 0; border-bottom: 1px solid var(--divider-color); }
.morder .mentrybtns, .marrive .mentrybtns { margin-top: 8px; }
.ordersrow { margin: 6px 0 2px; } .ordersrow .link { min-height: 36px; padding: 0; }
label.chk { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
/* an entry's details, under its row in the list */
button.mitem.open { background-color: var(--secondary-background-color); border-bottom-color: transparent; }
.mentry { margin: 0 0 6px; padding: 8px 12px 12px; border-radius: 0 0 12px 12px; background: var(--secondary-background-color); border-bottom: 1px solid var(--divider-color); }
.mentryamt { display: flex; justify-content: space-between; align-items: baseline; margin: 6px 0 8px; font-variant-numeric: tabular-nums; }
.mentrybtns { display: flex; gap: 8px; margin-top: 14px; } .mentrybtns > button { flex: 1 1 0; min-height: 44px; }
.mentrydel.on { border-color: var(--error-color, #db4437); color: var(--error-color, #db4437); }
.mq { width: 100%; box-sizing: border-box; margin-bottom: 4px; }
.mtabsc { container-type: inline-size; }
/* the open orders, a view of their own */
.mordhead { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px; margin: 10px 0 2px; padding-top: 10px; border-top: 1px solid var(--divider-color); }
.mordtitle { font-weight: 700; font-size: 1.1em; } .mordsub { margin-bottom: 6px; }
/* overflow guards: long unbroken text wraps instead of pushing buttons off screen or making a popup wider than the screen */
.modal { min-width: 0; }
.mhead { gap: 8px; }
.mtitle, .tile, .logline > div:first-child, .kv > span { min-width: 0; }
.mtitle, .msub, .tname, .tsub, .tstat, .banner, .logline > div:first-child, .kv > span:last-child, .dym { overflow-wrap: anywhere; }
.tile > * { max-width: 100%; }
.x, .lbtns { flex: none; }
.qb { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dym button { white-space: normal; overflow-wrap: anywhere; min-width: 0; }
${FIT_CSS}
`;

// ---- photos: kept on this device in IndexedDB (database "siphon-photos", store "photos"), never synced ----
// Keys: tank:<tankId>, row:<tankId>:<rowId>, plant:<tankId>:<plantId>; Reptiles: animal:<animalId>, entry:<log entry id>. Several photos per key, newest first, 12 at most.
const PHOTOS = (() => {
  const CAP_LEN = 140;
  const MAX_PER_KEY = 12, KEEP_MAX = 300, MAX_SIDE = 1280, QUALITY = 0.8, DB = "siphon-photos", STORE = "photos";
  const seg = (v) => String(v == null ? "" : v).replace(/:/g, "_");
  const tankKey = (t) => `tank:${seg(t)}`, rowKey = (t, r) => `row:${seg(t)}:${seg(r)}`, plantKey = (t, p) => `plant:${seg(t)}:${seg(p)}`;
  const validKey = (k) => typeof k === "string" && /^(tank:[^:]+|row:[^:]+:[^:]+|plant:[^:]+:[^:]+|animal:[^:]+|entry:[^:]+)$/.test(k); // (animal: / entry: are the Reptile card's)
  // the only photo data accepted anywhere (taken here, from a backup, or read back from storage): a base64 image data: URL.
  // Anything else (a backup can carry any text) is refused, so nothing but an image can reach a src attribute.
  const DATA_RE = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
  const validData = (d) => typeof d === "string" && DATA_RE.test(d);
  // a restored photo longer than this (characters of its data: URL) is shrunk like a new one; one that can't be is left out
  const MAX_DATA = 1500000;
  // the size a photo is shrunk to: the long side is at most MAX_SIDE, never enlarged
  const fitSize = (w, h) => {
    w = +w; h = +h;
    if (!(w > 0) || !(h > 0)) return { w: 0, h: 0 };
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
  };
  const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error || new Error("storage error")); });
  let dbP = null;
  const open = () => {
    if (dbP) return dbP;
    dbP = new Promise((res, rej) => {
      const idb = typeof indexedDB !== "undefined" ? indexedDB : null;
      if (!idb) { rej(new Error("this browser can't keep photos")); return; }
      const rq = idb.open(DB, 1);
      rq.onupgradeneeded = () => { const st = rq.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true }); st.createIndex("key", "key", { unique: false }); };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error || new Error("couldn't open the photo storage"));
      rq.onblocked = () => rej(new Error("the photo storage is busy"));
    }).catch((e) => { dbP = null; throw e; });
    return dbP;
  };
  // a storage error in words (a full disk says so, not "The quota has been exceeded.")
  const nice = (e) => {
    if (e && (e.name === "QuotaExceededError" || /quota/i.test(String(e.message || "")))) { const x = new Error("the storage on this device is full"); x.name = "QuotaExceededError"; return x; }
    return e || new Error("storage error");
  };
  // one transaction: fn(store) returns a promise for its result; resolves once the transaction has committed. A failed
  // request aborts the transaction (every change in it is undone). Both promises are always awaited (no unhandled rejection).
  const tx = async (mode, fn) => {
    const db = await open(); const t = db.transaction(STORE, mode);
    const done = new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error || new Error("storage error")); t.onabort = () => rej(t.error || new Error("storage error")); });
    let out;
    try { out = Promise.resolve(fn(t.objectStore(STORE))); } catch (e) { out = Promise.reject(e); try { t.abort(); } catch (e2) { /* already over */ } }
    try { const [v] = await Promise.all([out, done]); return v; } catch (e) { throw nice(e); }
  };
  const newestFirst = (a, b) => (b.at - a.at) || (b.id - a.id);
  // photo records already checked with validData (a photo's data is a few hundred KB: the check is done once per record read
  // from storage, not on every redraw). ok(rec) is validData(rec.data) for a record list/get/all gave.
  const checked = new WeakSet();
  const small = new Map(), smallDone = new Map(); // the smaller copies (thumb): "id|at|side" -> promise / URL
  const okRec = (x) => { if (!x || typeof x !== "object") return false; if (checked.has(x)) return true; if (!validData(x.data)) return false; checked.add(x); return true; };
  const api = {
    MAX_PER_KEY, KEEP_MAX, MAX_SIDE, QUALITY, MAX_DATA, tankKey, rowKey, plantKey, validKey, validData, fitSize, ok: okRec,
    // Photo Timeline: a photo may carry a caption (`cap`) and be the key's cover (`cover: true`, picked with Set As Cover).
    // cover(list): the photo a card shows for a key (the picked cover, else the newest); list is newest first, as list() gives.
    cover: (list) => (Array.isArray(list) && (list.find((x) => x && x.cover) || list[0])) || null,
    // a caption as kept: one line, at most CAP_LEN characters
    cleanCap: (c) => String(c == null ? "" : c).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, CAP_LEN),
    CAP_LEN,
    // a photo as a backup (or the app's photo file) keeps it: {key, at, data} plus cap / cover only when set
    out: (x) => { const o = { key: x.key, at: x.at, data: x.data }; if (x.cap) o.cap = String(x.cap); if (x.cover) o.cover = true; return o; },
    // sets a photo's caption and / or makes it the cover (patch {cap, cover: true}). One transaction: a new cover takes the
    // flag from the key's other photos. Returns the photo as saved, or null when it isn't here.
    async setMeta(id, patch = {}) {
      const r = await tx("readwrite", (st) => reqP(st.get(id)).then((x) => {
        if (!x || !validKey(x.key)) return null;
        const y = { ...x };
        if ("cap" in patch) { const c = api.cleanCap(patch.cap); if (c) y.cap = c; else delete y.cap; }
        if (patch.cover === true) y.cover = true; else if (patch.cover === false) delete y.cover;
        const done = [reqP(st.put(y))];
        if (patch.cover === true) done.push(reqP(st.index("key").getAll(x.key)).then((rows) => Promise.all(rows.filter((o) => o.id !== x.id && o.cover).map((o) => { const c = { ...o }; delete c.cover; return reqP(st.put(c)); }))));
        return Promise.all(done).then(() => y);
      }));
      api.rev = (api.rev || 0) + 1; // cards draw the new cover
      return r;
    },
    // true where the browser has IndexedDB
    available: () => typeof indexedDB !== "undefined" && !!indexedDB,
    // the photos of one key, newest first: [{id, key, data (a data: URL), at}]
    async list(key) {
      if (!validKey(key)) return [];
      const rows = await tx("readonly", (st) => reqP(st.index("key").getAll(key)));
      return rows.filter(okRec).sort(newestFirst);
    },
    // adds a photo. At 12 or more for the key it rejects with code "full" (and `have`, how many there are) unless
    // dropOldest is true: then exactly one photo, the oldest, goes (a restore can leave more than 12; one new photo never
    // removes more than one).
    // The count, the removal of the oldest and the add are one transaction: all happen or none (a full disk keeps the
    // oldest), and two saves close together can't both see 11 and pass the limit.
    async add(key, data, opts = {}) {
      if (!validKey(key)) throw new Error("that photo has nowhere to go");
      if (!validData(data)) throw new Error("that isn't a photo");
      const r = await tx("readwrite", (st) => new Promise((res, rej) => {
        const q = st.index("key").getAll(key);
        q.onerror = () => rej(q.error || new Error("storage error"));
        q.onsuccess = () => {
          const have = (q.result || []).slice().sort(newestFirst);
          // (the phone apps' Photo Timeline, api.keepAll: every photo is kept, up to KEEP_MAX a key; past that one is refused, none is dropped)
          const lim = api.keepAll ? KEEP_MAX : MAX_PER_KEY;
          if (have.length >= lim && (!opts.dropOldest || api.keepAll)) { res({ full: true, have: have.length }); return; }
          const at = Math.max(Date.now(), have.length ? have[0].at + 1 : 0);
          if (have.length >= MAX_PER_KEY && !api.keepAll) { const d = st.delete(have[have.length - 1].id); d.onerror = () => rej(d.error || new Error("storage error")); }
          // a new photo is the cover again: one picked with Set As Cover gives way (it stays in the timeline)
          have.forEach((x) => { if (x.cover) { const c = { ...x }; delete c.cover; st.put(c); } });
          const a = st.add({ key, data, at });
          a.onsuccess = () => res({ at }); a.onerror = () => rej(a.error || new Error("storage error"));
        };
      }));
      if (r.full) { const e = new Error(`there are already ${r.have} photos here`); e.code = "full"; e.have = r.have; throw e; }
      api.chg = (api.chg || 0) + 1; // (the Photo Timeline reads the key again)
      return r.at;
    },
    // moves every photo of one key to another (a plant merged into another keeps its photos), in one transaction.
    // It never deletes anything (the 12-per-key limit is for new photos taken). Returns how many moved.
    async rekey(fromKey, toKey) {
      if (!validKey(fromKey) || !validKey(toKey) || fromKey === toKey) return 0;
      const n = await tx("readwrite", (st) => reqP(st.index("key").getAll(fromKey)).then((rows) => Promise.all(rows.map((x) => reqP(st.put({ ...x, key: toKey })))).then(() => rows.length)));
      if (n) api.rev = (api.rev || 0) + 1;
      return n;
    },
    // A smaller copy of a photo for drawing in a card or thumbnail (its long side at most `side`): a blob: URL, made once per
    // photo and size and kept while the page is open. Drawing the 1280 px photo in a 380 px card costs the phone decode time,
    // memory and drawing time on every redraw. thumbNow(rec, side): the URL if ready, null when there is none (this browser
    // can't make one, or it failed: draw rec.data), undefined while it isn't made yet; thumb(rec, side) resolves once it is.
    thumbNow(rec, side) { const k = rec && `${rec.id}|${rec.at}|${side}`; return k && smallDone.has(k) ? smallDone.get(k) : (api.canThumb() ? undefined : null); },
    canThumb: () => typeof createImageBitmap === "function" && typeof fetch === "function" && typeof URL !== "undefined" && typeof URL.createObjectURL === "function" && typeof document !== "undefined",
    thumb(rec, side) {
      if (!okRec(rec) || !api.canThumb()) return Promise.resolve(null);
      const k = `${rec.id}|${rec.at}|${side}`;
      if (!small.has(k)) small.set(k, (async () => {
        const blob = await (await fetch(rec.data)).blob();
        const bm = await createImageBitmap(blob);
        try {
          const kk = Math.min(1, side / Math.max(bm.width, bm.height, 1)), w = Math.max(1, Math.round(bm.width * kk)), h = Math.max(1, Math.round(bm.height * kk));
          if (kk >= 1) return URL.createObjectURL(blob);
          const c = document.createElement("canvas"); c.width = w; c.height = h;
          const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(bm, 0, 0, w, h);
          const out = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.85));
          return out ? URL.createObjectURL(out) : null;
        } finally { if (bm.close) bm.close(); }
      })().catch(() => null).then((u) => { smallDone.set(k, u); return u; }));
      return small.get(k);
    },
    async remove(id) { await tx("readwrite", (st) => reqP(st.delete(id))); api.chg = (api.chg || 0) + 1; },
    // removes several photos (by id) in one transaction: all or none
    async removeMany(ids) { const l = (Array.isArray(ids) ? ids : []).filter((x) => x != null); if (l.length) await tx("readwrite", (st) => Promise.all(l.map((id) => reqP(st.delete(id))))); api.rev = (api.rev || 0) + 1; return l.length; },
    // every photo on this device (for a backup)
    async all() { return (await tx("readonly", (st) => reqP(st.getAll()))).filter(okRec).sort(newestFirst); },
    async count() { return (await tx("readonly", (st) => reqP(st.count()))); },
    // what is stored, without the photos' data: [{id, key, at, size (characters of its data), cover (only when set)}], read one photo at a time so
    // a big collection is never held in memory at once (the app's photo files and backup sizes use it)
    async index() {
      return tx("readonly", (st) => new Promise((res, rej) => {
        const out = [], c = st.openCursor();
        c.onerror = () => rej(c.error || new Error("storage error"));
        c.onsuccess = () => { const cur = c.result; if (!cur) { res(out.sort(newestFirst)); return; } const v = cur.value; if (v && validKey(v.key) && typeof v.data === "string" && v.data.startsWith("data:image/")) out.push(v.cover ? { id: v.id, key: v.key, at: v.at, size: v.data.length, cover: true } : { id: v.id, key: v.key, at: v.at, size: v.data.length }); cur.continue(); };
      }));
    },
    // one photo by its id ({id, key, data, at}), or null
    async get(id) { const x = await tx("readonly", (st) => reqP(st.get(id))); return x && validKey(x.key) && okRec(x) ? x : null; },
    // puts photos from a backup back. It only adds: ones already here (same key and time) are skipped, and nothing on
    // this device is ever removed (the 12-per-key limit is for new photos taken, not restores). Only base64 image data is
    // accepted; a photo bigger than MAX_DATA is shrunk first (left out if this device can't). Returns how many were added;
    // api.lastRestore then holds { added, tooBig } (tooBig: left out because they couldn't be shrunk).
    async restore(list) {
      const clean = (Array.isArray(list) ? list : []).filter((x) => x && validKey(x.key) && validData(x.data) && Number.isFinite(+x.at));
      api.lastRestore = { added: 0, tooBig: 0 };
      if (!clean.length) return 0;
      const have = await api.all();
      const seen = new Set(have.map((x) => `${x.key}|${x.at}`));
      const put = [];
      for (const x of clean) {
        const k = `${x.key}|${+x.at}`; if (seen.has(k)) continue; seen.add(k);
        let data = x.data;
        if (data.length > MAX_DATA) { try { data = await api.shrink(data); } catch (e) { api.lastRestore.tooBig++; continue; } if (!validData(data) || data.length > MAX_DATA) { api.lastRestore.tooBig++; continue; } }
        const rec = { key: x.key, data, at: +x.at }, cap = api.cleanCap(x.cap);
        if (cap) rec.cap = cap;
        if (x.cover === true) rec.cover = true;
        put.push(rec);
      }
      if (!put.length) return 0;
      // (a restored cover where this device already has one for that key: the device's own pick stays)
      const hasCover = new Set(have.filter((x) => x.cover).map((x) => x.key));
      put.forEach((x) => { if (x.cover) { if (hasCover.has(x.key)) delete x.cover; else hasCover.add(x.key); } });
      await tx("readwrite", (st) => Promise.all(put.map((x) => reqP(st.add(x)))));
      api.rev = (api.rev || 0) + 1; // cards drop their cached thumbnails
      api.lastRestore.added = put.length;
      return put.length;
    },
    // draws an image (a URL it can load) at most MAX_SIDE on its long side and returns a JPEG data: URL
    async _draw(url) {
      const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("can't read that photo")); im.src = url; });
      const { w, h } = fitSize(img.naturalWidth || img.width, img.naturalHeight || img.height);
      if (!w) throw new Error("can't read that photo");
      let out = "";
      try {
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        const g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
        out = c.toDataURL("image/jpeg", QUALITY);
      } catch (e) { out = ""; }
      if (!validData(out) || !/^data:image\/jpeg/.test(out)) throw new Error("this device couldn't shrink that photo");
      return out;
    },
    // a photo's data: URL shrunk like a new one
    async shrink(data) { if (!validData(data)) throw new Error("that isn't a photo"); return api._draw(data); },
    // a picked file, shrunk to MAX_SIDE and saved as a JPEG data: URL. Uses the browser's image decoder and a canvas.
    async resize(file) {
      if (!file || !/^image\//.test(file.type || "image/")) throw new Error("that isn't a photo");
      const url = URL.createObjectURL(file);
      try { return await api._draw(url); } finally { URL.revokeObjectURL(url); }
    },
    _reset() { dbP = null; },
  };
  return api;
})();

Object.assign(ARC, {
  photos: PHOTOS,
  nameKey, nameMatch, NAME_LEN,
  habitatTgt, resolveTgt, targetsAt,
  MONEY,
  prettyY, prettyIn, noteTxt, prettyRange, realDate, readNum, readDate, NUM_RULES, oldNum, oldDate, oneOf, EITHER,
  showLabel, esc, parse, DAY, todayStr, dnum, dstr, addDays, daysBetween, nextSat, pretty, prettyShort, ago, fmtMoney, g2oz, fmtG,
  DISPLAY_NAMES, readSensor, loadHist, histChartHtml, RoomCardBase, STYLE, _loaded: true,
});
})();
