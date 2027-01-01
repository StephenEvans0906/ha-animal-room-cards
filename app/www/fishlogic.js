// Fish Room script logic, ported from the Home Assistant scripts so the app works offline.
//   script.fish_log          -> fishLog(lists, args, opts)
//   script.fish_tank_update  -> fishTankUpdate(lists, args, opts)
//   script.fish_log_remove   -> fishLogRemove(lists, {id}, opts)   delete a log entry and put the tank back
//   script.fish_move         -> fishMove(lists, {from, to, what, count}, opts)   app only: both tanks in one save
// Each function is pure: it reads the lists ({tanks, log, supplies, deleted}, items shaped like HA todo
// items {uid, summary, status, description}) and returns {result, ops}. `result` is what the HA script
// returns ({ok, summary, ...} or {ok:false, error}); `ops` are the todo list changes to make, in order:
//   {op:"add", list, summary, description}
//   {op:"update", list, uid, description, rename?}
//   {op:"remove", list, uid}
// The Store applies ops to the phone copy; the sync step can send the same ops to Home Assistant.
// Keep this in step with the HA scripts: same field names, summaries, matching and stamping (AGENTS.md).
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  // in a page (the dashboard bundle, the app) always on the window, even if something else left a global `module`
  if (typeof self !== "undefined" && self.document) self.FishLogic = api; else if (!(typeof module === "object" && module.exports)) root.FishLogic = api;
})(typeof self !== "undefined" ? self : this, function () {
  const DATA_VERSION = 1;
  const LABEL = {
    wc: "Water Change", topoff: "Top Off", test: "Test", loss: "Loss", birth: "Birth", filter: "Filter Clean", dose: "Dose",
    sale: "Sale", count: "Count", added: "Added", note: "Note", trim: "Trim", molt: "Molt", berried: "Berried",
    expense: "Expense", feed: "Fed", treat: "Treatment", spawn: "Spawn", fry: "Fry Seen",
  };
  const LIST_OF = { "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted" };

  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const parse = (s) => { try { const v = JSON.parse(s); return isObj(v) ? v : null; } catch (e) { return null; } };
  const str = (x) => (x == null ? "" : String(x));
  // a log entry's id and ts (what fishLog needs to keep new ones apart), kept by the entry's text: the app hands fishLog
  // new item objects for the same entries on every save, so a memo per object missed every time. idTsAll keeps only
  // the texts of the list it was given (the last call's), so the memo never grows past one log.
  let idTsMemo = new Map();
  const idTsOf = (it, memo = idTsMemo) => {
    if (!isObj(it)) return {};
    const k = it.description, m = typeof k === "string" ? memo.get(k) : undefined; if (m) return m;
    const o = parse(k) || {};
    return { id: o.id, ts: o.ts };
  };
  const idTsAll = (arr) => {
    const old = idTsMemo, next = new Map();
    const out = arr.map((it) => { const v = idTsOf(it, old); if (isObj(it) && typeof it.description === "string") next.set(it.description, v); return v; });
    idTsMemo = next;
    return out;
  };
  // A livestock name as saved: outer spaces off, runs of spaces made one, and the first letter of each word (at the start,
  // after a space or "(") made a capital; everything else as typed ("BN pleco" → "BN Pleco", "upside-down catfish" →
  // "Upside-down Catfish", "bichir (fettuccine)" → "Bichir (Fettuccine)"). Matching stays case-blind.
  const titleName = (x) => str(x).trim().replace(/\s+/g, " ").replace(/(^|[\s(])(['"\u2018\u201C]?)(\p{Ll})/gu, (m, a, q, c) => a + q + c.toUpperCase());
  // the money categories that are animals (a sale or purchase with one names livestock)
  const LIVE_CATS = ["shrimp", "fish", "snails", "snail", "invert", "inverts", "invertebrates", "livestock", "amphibian", "amphibians"];
  const NAME_TYPES = ["added", "count", "loss", "sale", "birth", "molt", "berried", "spawn", "fry"];
  const given = (x) => x !== undefined && x !== null && x !== ""; // Jinja: "is defined and not in [none, '']"
  const toInt = (x) => { const n = Math.trunc(Number(x)); return Number.isFinite(n) ? n : 0; }; // Jinja | int
  const toFloat = (x) => { const n = Number(x); return Number.isFinite(n) ? n : 0; }; // Jinja | float
  // ---------- what fish_log / fish_tank_update take (D9, Stephen 26 Dec 2026: nothing typed may break a feature) ----------
  // The Home Assistant chat's scripts once read every number with Jinja's `| int` / `| float`, so "twelve" saved 0, an Added
  // of -5 took 5 away and "$12" saved $0. Now each value must read plainly as a number, or the call is refused naming the
  // field and the fix (the same rules as the app's boxes, ARC.readNum): money may start with "$", a percent end with "%",
  // a comma before exactly three digits is thousands ("1,250"), any other comma is refused, and hex or exponents are not
  // numbers. The YAML side: docs/playbook/ha-prompt-2026-12-27-d9-scripts.md.
  const ARG_RULES = { count: { whole: true, min: 0, max: 100000 }, pct: { whole: true, min: 1, max: 100 }, money: { min: 0, max: 1000000, dec: 2 }, amount: { min: 0, max: 1000000, dec: 3 }, value: { min: 0, max: 1000000 }, days: { whole: true, min: 0, max: 3650 }, days1: { whole: true, min: 1, max: 3650 }, size: { min: 0, max: 100000, pos: true }, big: { min: 0, max: Number.MAX_SAFE_INTEGER }, signed: { min: -1000000, max: 1000000 } };
  const readArg = (x, kind, label) => {
    const R = ARG_RULES[kind];
    if (typeof x === "number") {
      if (!Number.isFinite(x)) return { err: `${label} Must Be A Number` };
      if (x < 0 && R.min >= 0) return { err: `${label} Can't Be Negative` };
      if (R.whole && !Number.isInteger(x)) return { err: `${label} Must Be A Whole Number` };
      if (x > R.max || (R.pos && x === 0)) return { err: R.pos ? `${label} Must Be More Than 0, Up To ${R.max.toLocaleString("en-US")}` : `${label} Must Be ${R.min.toLocaleString("en-US")} To ${R.max.toLocaleString("en-US")}` };
      if (x < R.min) return { err: `${label} Must Be ${R.min.toLocaleString("en-US")} To ${R.max.toLocaleString("en-US")}` };
      return { v: x };
    }
    if (typeof x !== "string") return { err: `${label} Must Be A Number` };
    let s = x.trim();
    if (kind === "signed" && /^-\s*[\d.]/.test(s)) { const r = readArg(s.replace(/^-\s*/, ""), "value", label); return r.err ? r : { v: -r.v }; }
    if (/^-/.test(s)) return { err: `${label} Can't Be Negative` };
    if (kind === "money") s = s.replace(/^\$\s*/, "");
    if (kind === "pct") s = s.replace(/\s*%$/, "");
    if (/^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, "");
    else if (s.includes(",")) return { err: "Use A Period For Decimals (3.5)" };
    if (R.whole && /^\d+\.0+$/.test(s)) s = s.replace(/\.0+$/, "");
    if (R.whole ? !/^\d+$/.test(s) : !/^(\d+\.?\d*|\.\d+)$/.test(s)) return { err: `${label} Must Be A ${R.whole ? "Whole " : ""}Number` };
    if (R.dec != null && (s.split(".")[1] || "").length > R.dec) return { err: `${label} Can Have Up To ${R.dec} Decimals` };
    return readArg(+s, kind, label);
  };
  // test results a kit can't give (the card's WP_RANGE): refused
  const UNIT_RE = /^\p{L}[\p{L}\d _/.-]{0,19}$/u;
  const P_RANGE = { ph: [0, 14], temp: [32, 120], gh: [0, 50], kh: [0, 50], nh3: [0, 20], no2: [0, 20], no3: [0, 500], po4: [0, 500], tds: [0, 5000] };
  const P_LABEL = { temp: "Temp", ph: "pH", gh: "GH", kh: "KH", nh3: "Ammonia", no2: "Nitrite", no3: "Nitrate", po4: "Phosphate", tds: "TDS" };
  // fish_log's numbers, read and checked; { a } with the numbers as numbers, or { err }
  const checkLogArgs = (a) => {
    a = { ...a };
    // a name of only spaces made a row the card hides
    if (typeof a.what === "string" && a.what !== "" && !a.what.trim()) {
      if (["added", "loss", "count", "birth"].includes(str(a.type).toLowerCase().trim())) return { err: "Say Which Animal" };
      delete a.what;
    }
    const one = (k, kind, label) => { if (!given(a[k])) return null; const r = readArg(a[k], kind, label); if (r.err) return r.err; a[k] = r.v; return null; };
    const bad = one("count", "count", "Count") || one("pct", "pct", "Percent") || one("price", "money", "Price");
    if (bad) return { err: bad };
    const ty = str(a.type).toLowerCase().trim();
    // what the forms refuse too (R7): a Sale or Purchase of 0, a Dose or Treatment with no product
    if (["sale", "expense"].includes(ty) && a.count === 0) return { err: "Count Must Be 1 To 100,000" };
    if (["dose", "treat"].includes(ty) && !cleanName(a.what)) return { err: ty === "dose" ? "Say Which Product" : "Say Which Medicine" };
    // the rest of what the forms check (R6): a category or cause the card can show, a unit that says something
    if (given(a.cat) && !/\p{L}/u.test(str(a.cat))) return { err: "Category Must Be A Word (Like Fish Or Food)" };
    if (given(a.cause) && !CAUSES.includes(str(a.cause).trim().toLowerCase())) return { err: `Cause Must Be One Of: ${CAUSES.join(", ")}` };
    if (given(a.cause)) a.cause = str(a.cause).trim().toLowerCase();
    // a treatment's days said outside extra (as the HA chat may) are its course length, read the same way
    if (given(a.days) && !(isObj(a.extra) && given(a.extra.days))) { a.extra = { ...(isObj(a.extra) ? a.extra : {}), days: a.days }; }
    delete a.days;
    if (isObj(a.extra)) {
      const x = { ...a.extra };
      if ("unit" in x && typeof x.unit === "string" && !x.unit.trim()) delete x.unit;
      // (a unit is a word, as the dose row's: "mL", "drops"; "🐟" or "123" is refused, R8)
      if (given(x.unit) && !UNIT_RE.test(str(x.unit).trim())) return { err: "Unit Must Be A Word (Like mL Or Drops)" };
      if (typeof x.unit === "string") x.unit = x.unit.trim(); // (stored as the check read it: " mL " is "mL", R9)
      if (given(x.fee)) { const r = readArg(x.fee, "money", "Fees"); if (r.err) return { err: r.err }; x.fee = r.v; }
      if (given(x.days)) { const r = readArg(x.days, ty === "treat" ? "days1" : "days", "Days"); if (r.err) return { err: r.err }; x.days = r.v; }
      if (given(x.cause) && !CAUSES.includes(str(x.cause).trim().toLowerCase())) return { err: `Cause Must Be One Of: ${CAUSES.join(", ")}` };
      if (given(x.cause)) x.cause = str(x.cause).trim().toLowerCase();
      // a test's time of day that isn't HH:MM ("25:99", "7pm") is not kept (test2001: the entry is ordered by when it was logged)
      if (given(x.time)) { if (typeof x.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time.trim())) x.time = x.time.trim(); else delete x.time; }
      for (const k of Object.keys(x)) {
        if (!given(x[k])) continue;
        // (a custom value, ORP say, can be below 0; the kit values and amounts can't)
        const kind = k === "amount" ? "amount" : k === "gal" || k === "in" ? "size" : P_LABEL[k.slice(2)] && k.startsWith("p_") ? "value" : k.startsWith("p_") ? "signed" : null;
        if (!kind) continue;
        const label = k === "amount" ? "Amount" : k === "gal" ? "Gallons" : k === "in" ? "Inches" : P_LABEL[k.slice(2)] || k.slice(2).toUpperCase();
        const lim = k.startsWith("p_") && P_RANGE[k.slice(2)];
        // a kit value's refusal names its own range (R6: never "Can't Be Negative" or "0 To 1,000,000" for a pH)
        const rng = lim ? `(${lim[0].toLocaleString("en-US")} To ${lim[1].toLocaleString("en-US")})` : "";
        if (lim && /^\s*-\s*[\d.]/.test(str(x[k]))) return { err: `${label} ${str(x[k]).trim()} Is Not Possible ${rng}` };
        const r = readArg(x[k], lim ? "big" : kind, label);
        if (r.err) return { err: r.err };
        if (lim && (r.v < lim[0] || r.v > lim[1])) return { err: `${label} ${r.v} Is Not Possible (${lim[0].toLocaleString("en-US")} To ${lim[1].toLocaleString("en-US")})` };
        if (k === "amount" && ["dose", "feed", "treat"].includes(ty) && !(r.v > 0)) return { err: "Amount Must Be More Than 0, Up To 1,000,000" };
        x[k] = r.v;
      }
      a.extra = x;
    }
    return { a };
  };
  const CAUSES = ["disease", "age", "jumped", "water", "aggression", "new", "unknown", "other"]; // (the card's HL_CAUSES keys)
  const GROUPS = ["fish", "amphibian", "invert", "shrimp", "other"]; // (the card's F_GROUPS)
  const OLD_EVERY = ["daily", "weekly", "biweekly", "fortnightly", "monthly", "quarterly"];
  // a schedule in days a list row may hold: a whole number 0-3650 (0 = no schedule), or plain words ("monthly", "30 days")
  // (words count as their days: "9999 months" is more than 3,650 days, R7)
  const okEvery = (v) => { if (typeof v === "number") return Number.isInteger(v) && v >= 0 && v <= 3650; if (typeof v !== "string") return false; const t = v.trim().toLowerCase(); if (OLD_EVERY.includes(t)) return true; const m = /^(every )?(\d{1,4}) ?(d|days?|w|weeks?|mo|months?)?$/i.exec(t); return !!m && +m[2] * (/^w/.test(m[3] || "") ? 7 : /^m/.test(m[3] || "") ? 30 : 1) <= 3650; };
  const GEAR_ACTS = ["Cleaned", "Refilled", "Replaced", "Changed", "Bulb Changed", "Checked", "Serviced", "Done"]; // (the card's GEAR_ACTS)
  const TYPES = [...Object.keys(LABEL), "health"]; // (the card's F_LABEL)
  // the day after `day` (YYYY-MM-DD): the forms take dates up to tomorrow (today: the later of the call's clock and this device's)
  const nextDay = (day) => { const [y, m, d] = String(day).split("-").map(Number), t = new Date(Date.UTC(y, m - 1, d + 1)); return isNaN(t) ? "" : t.toISOString().slice(0, 10); };
  // a real day as YYYY-MM-DD ("12/26/2026" too), or ""
  const dayOf = (v) => { const t = str(v).trim(); let m; if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) { const x = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`; return validDate(x) ? x : ""; } if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(t))) { const x = `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`; return validDate(x) ? x : ""; } return ""; };
  // what a tank holds and how tall it is, from its numbers (the app and the dashboard use the card's one size reader)
  const tankCap = (t) => {
    const n = (v) => (typeof v === "number" || (typeof v === "string" && /^\s*\d+(\.\d+)?\s*$/.test(v)) ? +v : null);
    const A = typeof self !== "undefined" && self.ARC && self.ARC.rawTankGal ? self.ARC.rawTankGal : null;
    const L = n(t.dimL), W = n(t.dimW), H = n(t.dimH), cm = t.dimUnit === "cm" ? 1 / 2.54 : 1;
    const v = n(t.volume), gal = A ? A(t) : v > 0 ? (t.volumeUnit === "L" ? v / 3.785411784 : v) : L > 0 && W > 0 && H > 0 ? (L * W * H * cm * cm * cm) / 231 : null;
    return { gal: gal > 0 ? Math.round(gal * 10) / 10 : null, h: H > 0 ? Math.round(H * cm * 10) / 10 : null };
  };
  // a date a person wrote: YYYY-MM-DD, M/D/YYYY or M/D/YY that is a real day; "12/26", "13/45/2024" are not
  const realDay = (v) => {
    const t = str(v).trim(); let m;
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(t)) { const [y, mo, d] = t.split("-"); return validDate(`${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`); }
    if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(t))) { const y = m[3].length === 2 ? `20${m[3]}` : m[3]; return validDate(`${y}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`); }
    return false;
  };
  // list rows sent by fish_tank_update (R6, the forms' rules): only a row that differs from the saved one is checked, so a
  // record's older rows ("12 adults", a row kept as typed) still save
  const checkRows = (ch, old, today) => {
    const was = (k) => (isObj(old) && Array.isArray(old[k]) ? old[k] : []).map((x) => JSON.stringify(x));
    const fresh = (k) => (Array.isArray(ch[k]) ? ch[k] : []).filter((x) => !was(k).includes(JSON.stringify(x)));
    // a value the row in the same place already had (a renamed row keeps its "2 mL"): never refused (R7)
    let cur = null;
    const had = (k, f, v) => { const i = Array.isArray(ch[k]) ? ch[k].indexOf(cur) : -1, r = i >= 0 && isObj(old) && Array.isArray(old[k]) ? old[k][i] : null; return isObj(r) && given(r[f]) && JSON.stringify(r[f]) === JSON.stringify(v); };
    const oldRow = (k, key, v) => (isObj(old) && Array.isArray(old[k]) ? old[k] : []).find((x) => isObj(x) && str(x[key]).trim().toLowerCase() === str(v).trim().toLowerCase()) || {};
    // two rows with one name, ignoring case ("Otos" / "otos"): refused unless the tank already had that many (R7)
    const twice = (k, key, label) => {
      const rows = (Array.isArray(ch[k]) ? ch[k] : []).filter((x) => isObj(x) && cleanName(x[key]));
      const n = (a, w) => a.filter((x) => isObj(x) && nameKey(x[key]) === w).length, olds = isObj(old) && Array.isArray(old[k]) ? old[k] : [];
      for (let i = 0; i < rows.length; i++) for (let j = 0; j < i; j++) if (nameKey(rows[i][key]) === nameKey(rows[j][key]) && n(rows, nameKey(rows[i][key])) > n(olds, nameKey(rows[i][key]))) return `"${cleanName(rows[i][key])}" is in the ${label} list twice. ${k === "livestock" ? "Put them on one row." : "Give each a different name."}`;
      return "";
    };
    { const e = twice("livestock", "name", "livestock") || twice("equipmentList", "name", "equipment") || twice("doses", "what", "dose"); if (e) return e; }
    for (const x of fresh("livestock")) {
      if (!isObj(x)) return "A Livestock Row Must Be A Name And A Count";
      if (!cleanName(x.name)) { if (JSON.stringify(x) === JSON.stringify(oldRow("livestock", "name", x.name))) continue; return "A Livestock Row Needs A Name"; }
      const o = oldRow("livestock", "name", x.name);
      // a count is a whole number 0-100,000, or words ("lots"); never below 0
      if (given(x.count) && x.count !== o.count && (typeof x.count === "number" || /^\s*[-\d$.,]/.test(str(x.count)))) { const r = readArg(x.count, "count", `Count For ${cleanName(x.name)}`); if (r.err) return r.err; }
    }
    for (const x of fresh("doses")) {
      if (!isObj(x)) continue;
      cur = x;
      const nm = cleanName(x.what) || "A Dose", o = oldRow("doses", "what", x.what);
      if (!cleanName(x.what)) return "A Dose Row Needs A Product";
      if (given(x.amount) && x.amount !== o.amount && !had("doses", "amount", x.amount)) { const r = readArg(x.amount, "amount", `Dose Amount For ${nm}`); if (r.err) return r.err; if (!(r.v > 0)) return `Dose Amount For ${nm} Must Be More Than 0`; }
      if (given(x.every) && x.every !== o.every && !had("doses", "every", x.every) && !okEvery(x.every)) return `Every (Days) For ${nm} Must Be 0 To 3,650`;
      // On These Days (1.0.4): weekdays 0 = Sun … 6 = Sat, at least one, each once (a row as saved before stays as it was)
      if (x.weekdays !== undefined && JSON.stringify(x.weekdays) !== JSON.stringify(o.weekdays) && !(Array.isArray(x.weekdays) && x.weekdays.length && x.weekdays.length <= 7 && new Set(x.weekdays).size === x.weekdays.length && x.weekdays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6))) return `On These Days For ${nm} Must Be Days From Sun To Sat`;
      // (a unit is a word: "mL", "drops", an older "scoop"; "🐟" or "123" isn't one, R8)
      if (given(x.unit) && x.unit !== o.unit && !had("doses", "unit", x.unit) && !UNIT_RE.test(str(x.unit).trim())) return `Unit For ${nm} Must Be A Word (Like mL Or Drops)`;
    }
    for (const x of fresh("equipmentList")) {
      if (!isObj(x)) continue;
      cur = x;
      const nm = cleanName(x.name) || "A Piece Of Equipment", o = oldRow("equipmentList", "name", x.name);
      if (!cleanName(x.name)) return "An Equipment Row Needs A Name";
      if (given(x.every) && x.every !== o.every && !had("equipmentList", "every", x.every) && !okEvery(x.every)) return `Every (Days) For ${nm} Must Be 0 To 3,650`;
      if (given(x.last) && x.last !== o.last && !had("equipmentList", "last", x.last) && !realDay(x.last)) return `Last Done For ${nm} Must Be A Date (YYYY-MM-DD)`;
      // (R7) no date ahead of today (Edit Tank refuses a future Last); the button words are the card's
      if (given(x.last) && x.last !== o.last && !had("equipmentList", "last", x.last) && dayOf(x.last) > today) return `Last Done For ${nm} Is In The Future`;
      if (given(x.added) && x.added !== o.added && !had("equipmentList", "added", x.added) && (!dayOf(x.added) || dayOf(x.added) > today)) return `Added For ${nm} Must Be A Date Up To Today (YYYY-MM-DD)`;
      for (const f of ["act", "act2"]) if (given(x[f]) && x[f] !== o[f] && !had("equipmentList", f, x[f]) && !GEAR_ACTS.includes(str(x[f]))) return `${f === "act" ? "Button" : "Second Button"} For ${nm} Must Be One Of: ${GEAR_ACTS.join(", ")}`;
      // (any word: older and Home Assistant records use kinds the form doesn't list, "filter"; "🐟" or "123" isn't one)
      if (given(x.kind) && x.kind !== o.kind && !had("equipmentList", "kind", x.kind) && !/^\p{L}[\p{L}\d _/-]{0,39}$/u.test(str(x.kind).trim())) return `Kind For ${nm} Must Be A Word (Like Canister Or Heater)`;
    }
    for (const x of fresh("waterParams")) {
      if (!isObj(x)) continue;
      cur = x;
      const k = str(x.k), lim = P_RANGE[k], nm = P_LABEL[k] || cleanName(x.name) || k.toUpperCase(), o = oldRow("waterParams", "k", k);
      // a key is a short word ("ph", "c_copper"); "🐟" or nothing is refused (R7)
      if (!/^[a-z][a-z0-9_]{0,39}$/i.test(k)) return "A Water Value Needs A Key Made Of Letters (Like ph Or c_copper)";
      for (const [f, w] of [["lo", "Min"], ["hi", "Max"]]) {
        if (!given(x[f]) || x[f] === o[f] || had("waterParams", f, x[f])) continue;
        const r = readArg(x[f], lim ? "value" : "signed", `${w} For ${nm}`);
        if (r.err && lim && /^\s*-/.test(str(x[f]))) return `${w} For ${nm} Must Be ${lim[0].toLocaleString("en-US")} To ${lim[1].toLocaleString("en-US")}`;
        if (r.err) return r.err;
        if (lim && (r.v < lim[0] || r.v > lim[1])) return `${w} For ${nm} Must Be ${lim[0].toLocaleString("en-US")} To ${lim[1].toLocaleString("en-US")}`;
      }
      const lo = readArg(x.lo, "signed", "Min"), hi = readArg(x.hi, "signed", "Max");
      if (given(x.lo) && given(x.hi) && !lo.err && !hi.err && lo.v > hi.v) return `${nm}: Min Is Higher Than Max`;
    }
    // plants: each new or changed one needs an id and a name, as the card's plant list (R7)
    for (const x of fresh("plants2")) if (!isObj(x) || x.id == null || str(x.id).trim() === "" || !cleanName(x.name)) return "Each Plant Needs An Id And A Name";
    return "";
  };
  // Seasonal Schedules (seasons) and Away Dates (away) in the shapes the card reads (R8; the card's SEASON and app/www/away.js):
  // only a rule or trip this call changes is checked, so one saved before in an older shape still goes back on an Undo
  const SEASON_KEY = /^(wc|feed|test|top|(gear|dose):\S(.*\S)?)$/;
  // (a month is a number or digits as text: true or [4] is no month, though +true is 1, R9)
  const numOk = (v) => typeof v === "number" || (typeof v === "string" && /^\s*\d+\s*$/.test(v));
  const monthsOk = (a) => Array.isArray(a) && a.length > 0 && a.length <= 12 && a.every((m) => numOk(m) && Number.isInteger(+m) && m >= 1 && m <= 12);
  const checkSeasons = (ch, old) => {
    const S = ch.seasons; if (!("seasons" in ch) || S === null || S === "") return "";
    if (!isObj(S)) return "Seasons Must Be A Set Of Rules";
    const was = isObj(old) && isObj(old.seasons) ? old.seasons : {};
    for (const [k, r] of Object.entries(S)) {
      if (JSON.stringify(r) === JSON.stringify(was[k])) continue;
      // (a gear / dose key is the card's name key: "gear:Winter Filters" should be "gear:winter filter")
      const q = `Season Key "${k.slice(0, 40)}"`, g = /^(gear|dose):/.test(k) && k.slice(0, 5) + cardKey(k.slice(5));
      if (!SEASON_KEY.test(k)) return `${q} Must Be wc, feed, test, top, gear:<name> Or dose:<name>`;
      if (g && g !== k) return `${q} Should Be "${g}"`;
      if (r === null) continue;
      const a = isObj(r) ? r.alt : 0, ev = a && numOk(a.every) ? +a.every : NaN;
      if (!isObj(r) || (r.on !== undefined && !monthsOk(r.on)) || (a != null && (!isObj(a) || !monthsOk(a.m)))) return `Months For ${k} Must Be 1 To 12`;
      // (a rule is on and alt only, alt is m and every: what the card reads and writes, R9)
      if (Object.keys(r).some((x) => x !== "on" && x !== "alt") || (a && Object.keys(a).some((x) => x !== "m" && x !== "every"))) return `A Rule For ${k} Can Only Have on And alt (m, every)`;
      if (a && !(Number.isInteger(ev) && ev >= 1 && ev <= 3650)) return `Every (Days) For ${k} Must Be 1 To 3,650`;
    }
    return "";
  };
  // (the Away Dates form's own limits, away.js check / listFor: up to 120 days, not over a year ago, leave within 2 years, 20
  // trips kept, one trip per id; R9). day: today here (YYYY-MM-DD)
  const AWAY_DAYS = 120, AWAY_KEEP = 20, dNum = (s) => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5);
  const checkAway = (ch, old, day) => {
    if (!("away" in ch) || ch.away === null) return "";
    if (!Array.isArray(ch.away)) return "Away Must Be A List Of Trips";
    const prev = isObj(old) && Array.isArray(old.away) ? old.away : [], was = new Set(prev.map((x) => JSON.stringify(x))), ymd = (v) => /^\d{4}-\d\d-\d\d$/.test(str(v)) && realDay(v);
    if (ch.away.length > Math.max(AWAY_KEEP, prev.length)) return `Up To ${AWAY_KEEP} Trips Are Kept`;
    const idOf = (x) => (isObj(x) && (typeof x.id === "string" || typeof x.id === "number") ? str(x.id).trim() : null);
    const ids = ch.away.map(idOf), oldIds = prev.map(idOf);
    for (const i of ids) if (i && ids.filter((y) => y === i).length > Math.max(1, oldIds.filter((y) => y === i).length)) return `Two Trips Have The Id "${i.slice(0, 40)}"`;
    for (const x of ch.away) { // (each tank keeps its own copy: {id, from, to, note?, room?})
      if (was.has(JSON.stringify(x))) continue;
      if (!isObj(x) || !given(x.id) || !idOf(x) || idOf(x).length > 40) return "Each Trip Needs An Id (Up To 40 Letters Or Digits)";
      if (!ymd(x.from) || !ymd(x.to)) return "A Trip's From And To Must Be Dates (YYYY-MM-DD)";
      if (x.to < x.from) return "A Trip's Back Date Is Before Its Leave Date";
      if (dNum(x.to) - dNum(x.from) + 1 > AWAY_DAYS) return `A Trip Can Be Up To ${AWAY_DAYS} Days`;
      if (day && dNum(x.to) < dNum(day) - 365) return "That Trip Is Over A Year Ago";
      if (day && dNum(x.from) > dNum(day) + 730) return "A Trip's Leave Date Must Be In The Next 2 Years";
      if (x.room !== undefined && typeof x.room !== "boolean") return "A Trip's Room Must Be True Or False";
      const o = prev.find((y) => isObj(y) && str(y.id) === str(x.id)) || {};
      // (a field the form doesn't write is kept only where the trip already had it, as Edit Trip keeps it, R9)
      { const bad = Object.keys(x).find((f) => !["id", "from", "to", "note", "room"].includes(f) && !(f in o)); if (bad) return `A Trip Can Only Have id, from, to, note And room (Not "${bad.slice(0, 40)}")`; }
      if (x.note !== undefined && x.note !== o.note && !(typeof x.note === "string" && x.note.length <= 140)) return "A Trip's Note Can Be Up To 140 Characters";
    }
    return "";
  };
  // fish_tank_update: only the fields this call changes are checked, so a record's older text ("7 days") still saves
  const TANK_NUMS = { volume: ["size", "Volume"], dimL: ["size", "Length"], dimW: ["size", "Width"], dimH: ["size", "Height"], wcDays: ["days", "Water Change Every"], testDays: ["days", "Test Every"], topDays: ["days", "Top Off Every"], feedDays: ["days", "Feed Every"] };
  const checkTankChanges = (ch, old, today, day) => {
    const out = { ...ch };
    for (const [k, [kind, label]] of Object.entries(TANK_NUMS)) {
      if (!(k in out) || JSON.stringify(out[k]) === JSON.stringify(isObj(old) ? old[k] : undefined)) continue;
      if (out[k] === null || out[k] === "") continue; // blank = none
      const r = readArg(out[k], kind, label);
      if (r.err) return { err: r.err };
      out[k] = r.v;
    }
    if ("size" in out && typeof out.size === "string" && out.size !== (isObj(old) ? old.size : undefined)) out.size = out.size.trim().replace(/\s+/g, " ");
    const changed = (k) => k in out && given(out[k]) && JSON.stringify(out[k]) !== JSON.stringify(isObj(old) ? old[k] : undefined);
    if (changed("started")) {
      // a date written in numbers must be a real day ("13/45/2024" is refused); words with a year ("Spring 2024") are fine
      const t = typeof out.started === "string" ? out.started.trim() : "";
      const ok = /\d{1,4}[/.-]\d{1,2}/.test(t) ? realDay(t) : /\b(19|20)\d{2}\b/.test(t);
      if (!ok) return { err: "Started Must Be A Date (YYYY-MM-DD)" };
    }
    if (changed("qDays")) { const r = readArg(out.qDays, "days", "Quarantine Days"); if (r.err) return { err: r.err }; out.qDays = r.v; }
    if (changed("group") && !GROUPS.includes(str(out.group).trim().toLowerCase())) return { err: "Group Must Be One Of: Fish, Amphibian, Invert, Shrimp, Other" };
    // yes / no fields take true or false only ("yes", "abc" are refused; R7)
    for (const [k, label] of [["archived", "Archived"], ["quarantine", "Quarantine Tank"], ["planned", "Planned"], ["maintExact", "Keep Exact Date"]]) if (changed(k) && typeof out[k] !== "boolean") return { err: `${label} Must Be True Or False` };
    { const e = checkRows(out, old, today); if (e) return { err: e }; }
    // a dose row's unit stored as the check read it (" mL " is "mL", R9); a row as saved before stays exactly as it was
    if (Array.isArray(out.doses)) { const was = new Set((isObj(old) && Array.isArray(old.doses) ? old.doses : []).map((x) => JSON.stringify(x))); out.doses = out.doses.map((x) => (isObj(x) && typeof x.unit === "string" && x.unit !== x.unit.trim() && !was.has(JSON.stringify(x)) ? { ...x, unit: x.unit.trim() } : x)); }
    { const e = checkSeasons(out, old); if (e) return { err: e }; }
    { const e = checkAway(out, old, day); if (e) return { err: e }; }
    return { ch: out };
  };
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Jinja | title: words split at spaces, hyphens and brackets (not underscores); first letter up, rest down
  const title = (s) => s.split(/([-\s({\[<]+)/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join("");
  // Python '%g': 6 significant digits, no trailing zeros
  const fmtG = (n) => {
    if (n === 0) return "0";
    const e = Math.floor(Math.log10(Math.abs(n)));
    if (e < -4 || e >= 6) {
      const [m, x] = n.toExponential(5).split("e");
      const ex = Number(x);
      return `${m.replace(/\.?0+$/, "")}e${ex < 0 ? "-" : "+"}${String(Math.abs(ex)).padStart(2, "0")}`;
    }
    return String(Number(n.toPrecision(6)));
  };
  // money in summaries: "$12", "$12.50"
  const fmtMoney = (n) => (Number.isInteger(n) ? String(n) : Number.isFinite(n) ? n.toFixed(2) : fmtG(n));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const sameKeys = (a, b) => { const k = Object.keys(a).sort(); return k.length === Object.keys(b).length && k.every((x) => same(a[x], b[x])); };
  const pad = (n) => String(n).padStart(2, "0");
  // tz: minutes east of UTC for a fixed zone (the dashboard passes Phoenix, -420, as Home Assistant's scripts use); none = this device
  const localDate = (ms, tz) => {
    if (tz != null) { const t = new Date(ms + tz * 60000); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; }
    const t = new Date(ms); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
  };
  // ms since local midnight of `ms`, added to local midnight of `date`: keeps same-day entries in time order
  const sortKeyFor = (date, ms, tz) => {
    const [y, m, d] = date.split("-").map(Number);
    if (tz != null) { const DAY = 86400000, since = (((ms + tz * 60000) % DAY) + DAY) % DAY; return Date.UTC(y, m - 1, d) - tz * 60000 + since; }
    // the wall-clock time of day (not ms since midnight: the day the clocks go back has 25 hours, and an entry backdated
    // late that evening would sort into the next day)
    const t = new Date(ms);
    const since = ((t.getHours() * 60 + t.getMinutes()) * 60 + t.getSeconds()) * 1000 + t.getMilliseconds();
    return new Date(y, m - 1, d).getTime() + since;
  };
  // the sort key of a wall-clock time on a day (a water test's time of day)
  const timeKeyFor = (date, h, mi, tz) => {
    const [y, m, d] = date.split("-").map(Number);
    return tz != null ? Date.UTC(y, m - 1, d) - tz * 60000 + (h * 60 + mi) * 60000 : new Date(y, m - 1, d, h, mi).getTime();
  };
  const items = (lists, name) => (lists && Array.isArray(lists[name]) ? lists[name] : []);
  // a real calendar date written YYYY-MM-DD
  const validDate = (x) => {
    if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
    const [y, m, d] = x.split("-").map(Number);
    const t = new Date(Date.UTC(2000, m - 1, d)); t.setUTCFullYear(y);
    return m >= 1 && m <= 12 && d >= 1 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  };
  // a name with zero-width characters and outer spaces removed ("" = nothing a person can see)
  // a name with its invisible characters taken out (E10 #7): zero-width spaces and joiners (a joiner inside an emoji stays),
  // the soft hyphen, BOM, direction marks and control characters, so "Reef" and "Reef\u200B" are one name, and a name of
  // only those is no name
  const cleanName = (x) => str(x).replace(/[\u200B\u200C\u2060\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069]|(?<!\p{Extended_Pictographic}\uFE0F?)\u200D|\u200D(?!\p{Extended_Pictographic})/gu, "").replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim();
  const nameKey = (x) => cleanName(x).toLowerCase();
  // the card's own name key (ARC.nameKey, cards/shared.js): case, punctuation, spacing and plurals taken out ("Winter Ferts" =
  // "winter fert"). Seasonal Schedules keys (gear:<key>, dose:<key>) and a dose's entries are matched with it, as the card
  // does (R8). Without the page (Node tests): trimmed and lower case.
  const cardKey = (n) => (typeof self !== "undefined" && self.ARC && self.ARC.nameKey ? self.ARC.nameKey(n) : nameKey(n));
  // the looser key (as cards/shared.js nameKey): case, punctuation, spacing and simple plurals taken out ("Guppies" = "guppy")
  const lkey = (x) => {
    const raw = str(x).toLowerCase();
    const k = raw.replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean)
      .map((w) => (w.length > 3 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w)).join(" ");
    return k || raw.replace(/\s+/g, " ").trim();
  };
  // The row an old / spoken name means, when no row has exactly that name: the same name ignoring plurals ("guppies" = Guppy),
  // then a row whose name starts with it, then one containing it (the shortest: "neon" = Neon Tetra, not Black Neon Tetra),
  // then a row whose name is inside it ("neon tetras school"). strict: several equally close rows = none. -1 = none.
  // plain: no plural handling (voice in Home Assistant matches only by containing, so the same here)
  // The rule the Home Assistant voice script uses (and every build used before row ids): the first row, in list order,
  // whose name contains the spoken word or is contained in it. Kept exactly, so the app picks the row voice picked.
  function voiceIndex(ls, name) {
    const wq = str(name).toLowerCase().trim(); if (!wq) return -1;
    return ls.findIndex((x) => { if (!isObj(x)) return false; const xl = str(x.name).toLowerCase(); return !!xl && (xl.includes(wq) || wq.includes(xl) || wq.includes(xl.split(" (")[0])); });
  }
  function looseIndex(ls, name, strict, plain) {
    const kf = plain ? (x) => str(x).toLowerCase().trim() : lkey;
    const w = kf(name); if (!w) return -1;
    const rows = ls.map((x, k) => ({ k, key: kf(x && x.name), key2: kf(str(x && x.name).split(" (")[0]) })).filter((p) => isObj(ls[p.k]) && p.key);
    const pick = (c, longest) => {
      if (!c.length) return -1;
      c.sort((a, b) => (longest ? b.key.length - a.key.length : a.key.length - b.key.length));
      return strict && c.length > 1 && c[0].key.length === c[1].key.length ? -2 : c[0].k;
    };
    const tiers = [rows.filter((p) => p.key === w || p.key2 === w), rows.filter((p) => p.key.startsWith(`${w} `)), rows.filter((p) => ` ${p.key} `.includes(` ${w} `)), rows.filter((p) => plain && p.key.includes(w)), // (part of a word only for voice)
      rows.filter((p) => p.key2.length >= 2 && (plain ? w.includes(p.key2) : ` ${w} `.includes(` ${p.key2} `)))];
    for (let k = 0; k < tiers.length; k++) { const i = pick(tiers[k], k === 4); if (i === -2) return -1; if (i >= 0) return i; }
    return -1;
  }
  // a livestock count as a number, or null when the row isn't counted (null, "", text that isn't a number)
  const countOf = (x) => {
    if (typeof x === "number") return Number.isFinite(x) ? x : null;
    if (typeof x !== "string" || x.trim() === "") return null;
    const n = Number(x); return Number.isFinite(n) ? n : null;
  };
  // Which tank a script's `tank` argument means. cands: [{id, name, ref}]. An id match wins outright (the
  // exact text first, then ignoring case); only with no id match an exact name (ignoring case); only then
  // "name contains". Returns the matching refs: one = found, none / several = the script's error.
  function pickTank(cands, arg, firstName) {
    const raw = str(arg).trim(), q = raw.toLowerCase();
    if (!raw) return [];
    const byId = cands.filter((c) => c.id != null && String(c.id) === raw);
    if (byId.length) return [byId[0].ref];
    const byIdCi = cands.filter((c) => c.id != null && c.id !== "" && String(c.id).toLowerCase() === q);
    if (byIdCi.length) return byIdCi.map((c) => c.ref);
    const byName = cands.filter((c) => str(c.name).toLowerCase() === q);
    if (byName.length) return firstName ? [byName[0].ref] : byName.map((c) => c.ref);
    // (the same name with its invisible or control characters taken out, as a tank is saved now: E10 #7)
    const byClean = cands.filter((c) => nameKey(c.name) === nameKey(raw));
    if (byClean.length) return firstName ? [byClean[0].ref] : byClean.map((c) => c.ref);
    return cands.filter((c) => str(c.name).toLowerCase().includes(q)).map((c) => c.ref);
  }
  const tankError = (arg, names) => (names.length === 0 ? `No tank matches ${arg}` : `More than one tank matches ${arg}: ${names.join(", ")}`);
  const stamp = (rec, ms) => ({ ...rec, updated: ms, v: rec.v || DATA_VERSION });
  // a tank's settings (every field but its livestock, plants and stamps) remember when each last changed (`fat`: field ->
  // ms), so a sync joining two changed copies keeps the newer change of each field (sync.js mergeTankFields). Gear also
  // has a stamp per piece (`fat["equipmentList:<name>"]`), so a newer clean of one filter isn't lost to a change of another.
  const NOT_SETTINGS = new Set(["livestock", "gone", "goneAt", "plants2", "updated", "id", "v", "fat"]);
  const gearMap = (a) => new Map((Array.isArray(a) ? a : []).filter((x) => isObj(x) && typeof x.name === "string").map((x) => [x.name, x]));
  const fieldStamp = (old, nt, ms) => {
    const fat = { ...(isObj(old) && isObj(old.fat) ? old.fat : {}) }; let ch = false;
    for (const k of new Set([...Object.keys(isObj(old) ? old : {}), ...Object.keys(nt)])) {
      if (NOT_SETTINGS.has(k) || JSON.stringify(isObj(old) ? old[k] : undefined) === JSON.stringify(nt[k])) continue;
      fat[k] = ms; ch = true;
      if (k === "equipmentList") {
        const a = gearMap(isObj(old) ? old[k] : null), b = gearMap(nt[k]);
        for (const n of new Set([...a.keys(), ...b.keys()])) if (JSON.stringify(a.get(n)) !== JSON.stringify(b.get(n))) fat[`equipmentList:${n}`] = ms;
      }
    }
    return ch ? { ...nt, fat } : nt;
  };

  // ---------- script.fish_log ----------
  function fishLog(lists, args = {}, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now();
    let a = args || {};
    const d = a.date ? str(a.date) : localDate(now, opts.tz);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { result: { ok: false, error: `Date must be YYYY-MM-DD, not ${d}` }, ops: [] };
    if (!validDate(d)) return { result: { ok: false, error: `⚠️ Not A Real Date: ${d}` }, ops: [] };
    const ev = str(a.type === undefined ? "note" : a.type).toLowerCase().trim();
    // the forms' rules (R7): a date up to tomorrow; a kind the card has
    // (the Home Assistant copy, source "ha": the app's own forms check their dates against the phone's day themselves)
    const lim = opts.source === "ha" ? nextDay(localDate(Math.max(Number(now) || 0, Date.now()), opts.tz)) : "";
    if (lim && d > lim) return { result: { ok: false, error: "⚠️ That Date Is In The Future" }, ops: [] };
    if (!TYPES.includes(ev)) return { result: { ok: false, error: `Type Must Be One Of: ${TYPES.join(", ")}` }, ops: [] };
    { const c = checkLogArgs(a); if (c.err) return { result: { ok: false, error: c.err }, ops: [] }; a = c.a; }
    const tq = str(a.tank).toLowerCase().trim();
    const tankItems = items(lists, "tanks");
    const tanks = tankItems.map((it) => parse(it.description)).filter(Boolean);

    const match = tq ? pickTank(tanks.map((t) => ({ id: t.id, name: t.name, ref: t })), a.tank, true) : [];
    if (tq && match.length !== 1) return { result: { ok: false, error: tankError(a.tank, match.map((t) => t.name)) }, ops: [] };
    const t = match[0] || null;
    // never more water than the tank holds, or a top off more than it is tall (Log Something's topCap, R7)
    if (t && (ev === "topoff" || ev === "wc") && isObj(a.extra)) {
      const cap = tankCap(t), x = a.extra;
      if (cap.gal && +x.gal > cap.gal) return { result: { ok: false, error: `${ev === "wc" ? "Water Change" : "Top Off"} Can't Be More Than ${t.name} Holds (${cap.gal} gal)` }, ops: [] };
      if (ev === "topoff" && cap.h && +x.in > cap.h) return { result: { ok: false, error: `Top Off Can't Be More Than ${t.name} Is Tall (${cap.h} in)` }, ops: [] };
    }
    // a livestock name is saved capitalized (titleName): the livestock kinds, and a sale or purchase of animals (an animal
    // category, or the name of one of the tank's rows)
    if (given(a.what) && str(a.what).trim()) {
      const isRow = t && Array.isArray(t.livestock) && t.livestock.some((x) => isObj(x) && nameKey(x.name) === nameKey(a.what));
      const liveCat = LIVE_CATS.includes(str(a.cat || (isObj(a.extra) ? a.extra.cat : "")).toLowerCase().trim());
      if ((NAME_TYPES.includes(ev) && (ev !== "sale" || isRow || liveCat)) || (ev === "expense" && liveCat)) a = { ...a, what: titleName(a.what) };
    }

    const logDs = idTsAll(items(lists, "log")); // (just each entry's id and ts, read once per entry: a big log isn't parsed again on every entry)
    const logIds = new Set(logDs.map((o) => o.id));
    const pre = opts.source === "ha" ? "ha" : "app"; // as the Home Assistant script names its entries
    let id = `${pre}-${now}`;
    for (let i = 2; logIds.has(id); i++) id = `${pre}-${now}-${i}`;
    // entries logged in the same millisecond (a new tank's rows) get 1 ms each, in the order logged, so "same date: order
    // logged" always has one answer, whatever is edited later
    const tsTaken = new Set(logDs.map((o) => Number(o.ts)).filter((v) => v > 0));
    let ts = now;
    while (tsTaken.has(ts)) ts++;

    // `at`: when it was really done (a widget or notification tick, logged when Siphon next opens): its time of day orders the
    // day's list, so an evening tick taken next morning isn't shown before that day's noon entries (ts stays the order logged)
    const at = Number(a.at);
    // a water test's time of day ("HH:MM", test2000): it orders the day's entries, whenever it was logged
    const hm = ev === "test" && isObj(a.extra) && typeof a.extra.time === "string" ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(a.extra.time) : null;
    const sk = hm ? timeKeyFor(d, +hm[1], +hm[2], opts.tz) : Number.isFinite(at) && at > 0 && at <= now && localDate(at, opts.tz) === d ? sortKeyFor(d, at, opts.tz) : sortKeyFor(d, ts, opts.tz);
    let e = { id, tankId: t ? t.id : null, type: ev, date: d, sortKey: sk, ts, source: opts.source || "app", updated: now, v: DATA_VERSION };
    if (a.what) e.what = a.what;
    if (given(a.count)) e.count = toInt(a.count);
    if (given(a.pct)) e.pct = toInt(a.pct);
    if (given(a.price)) e.price = toFloat(a.price);
    if (a.buyer) e.buyer = a.buyer;
    if (ev === "sale" || ev === "expense") e.cat = a.cat ? a.cat : "Other";
    if (a.note) e.note = a.note;
    if (isObj(a.extra)) {
      const extra = {};
      for (const [k, v] of Object.entries(a.extra)) if (v !== null && v !== undefined && k !== "fx" && k !== "__proto__") extra[k] = v; // no nulls (sync contract); fx is ours
      e = { ...extra, ...e }; // core fields win
    }

    const mvLabel = e.move === "out" ? "Moved Out" : e.move === "in" ? "Moved In" : "";
    let summary = `${d} · ${t ? t.name : "General"} · ${mvLabel || LABEL[ev] || title(ev)}`;
    if (a.what) summary += ` · ${a.what}`;
    if (a.count || (ev === "count" && given(a.count))) summary += ` · ${toInt(a.count)}`; // a Count of 0 is a real count
    if (a.pct) summary += ` · ${toInt(a.pct)}%`;
    if (given(a.price)) summary += ` · $${fmtMoney(toFloat(a.price))}`;
    if (a.detail) summary += a.detail;

    const ops = [];
    let note = "";
    const changesTank = t && ((["sale", "loss", "added", "count", "birth"].includes(ev) && given(a.count) && (a.count !== 0 || ev === "count")) || ev === "filter");
    // fx: what this entry did to which tank, so removing the entry can put exactly that back.
    // An entry of a kind that can change a tank always gets one, even {tank} alone (it changed nothing).
    // fx {tank}: it changed nothing on that tank; fx {} (no tank): it changed nothing, even if Edit Entry later gives it a tank
    if (["sale", "loss", "added", "count", "birth", "filter"].includes(ev)) e.fx = t ? { tank: t.id } : {};
    if (changesTank) {
      let titem = null;
      for (const it of tankItems) if ((parse(it.description) || {}).id === t.id) titem = it;
      let { tank: nt, fx } = tankEffect(t, ev, str(a.what).toLowerCase().trim(), given(a.count) ? toInt(a.count) : 0, d, a.what, a.as_new === true, opts.exactRow === true);
      // livestock: the row's number comes from its log (see recountInfo); this entry is added to that log
      if (["sale", "loss", "added", "count", "birth"].includes(ev)) {
        const ls0 = Array.isArray(t.livestock) ? t.livestock : [];
        let rowName = fx && typeof fx.row === "string" ? fx.row : null;
        if (!rowName && a.as_new !== true && given(a.what)) {
          const k = opts.exactRow === true ? moveIndex(ls0, a.what) : rowIndex(ls0, a.what);
          if (k >= 0) rowName = str(ls0[k].name);
        }
        if (rowName) {
          const logs = items(lists, "log").map((x) => parse(x.description)).filter(isObj);
          const made = !!(fx && fx.made); // this entry made the row (a new kind, even with a name the tank already has)
          const before = made ? null : ls0.find((x) => isObj(x) && str(x.name) === rowName);
          const base = before ? ensureBase(before, t, logs, now) : newNot(logs, t, rowName, { rid: madeRid(t, rowName, e.id), n: null, ids: [], not: sameNameIds(logs, t, rowName, null), made: true });
          e.row = rowName; e.rid = base.rid;
          // a number typed in Edit Tank is what's there now: dated after any entry of that row dated ahead (tomorrow)
          if (ev === "count" && isObj(a.extra) && a.extra.hand === true && !a.date) {
            const last = rowLog(logs, t, rowName).map((o) => str(o.date)).filter(validDate).sort().pop();
            if (last && last > d) { summary = summary.replace(d, last); e.date = last; e.sortKey = sortKeyFor(last, now, opts.tz); }
          }
          const tb = before ? { ...t, livestock: ls0.map((x) => (x === before ? { ...x, base } : x)) } : t; // the row with the baseline it just got (its entries by id count)
          const all = rowLog(logs, tb, rowName).concat([e]);
          const showsText = before && textOn(before, base, all, e, opts.tz); // "lots" that day: nothing to check against
          if ((ev === "loss" || ev === "sale") && given(a.count) && !showsText) {
            const r0 = replayCount(base, all, e), at = r0 === null && base.made ? 0 : r0; // a row its entries made had none before them
            if (at !== null && at < toInt(a.count)) return { result: { ok: false, error: `Only ${at} ${rowName} On ${d}` }, ops: [] };
          }
          const n = replayCount(base, all), was = before ? countOf(before.count) : null;
          const ls1 = Array.isArray(nt.livestock) ? nt.livestock : [];
          let at = -1; ls1.forEach((x, k) => { if (isObj(x) && str(x.name) === rowName && (made ? true : at < 0)) at = k; }); // made: the new (last) row
          nt = { ...nt, livestock: ls1.map((x, k) => (k === at ? { ...x, count: keepCount(before || x, n, all, base), base } : x)) };
          fx = n === was && !base.made ? null : { row: rowName, to: n, ...(was !== null ? { from: was } : {}), ...(base.made ? { made: true } : {}) };
          if (ev !== "count" && n === was) {
            const later = all.filter((o) => o !== e && o.type === "count" && byWhen(o, e) > 0);
            if (later.length) note = `Count Left As Is (Counted ${str(later.sort(byWhen)[later.length - 1].date)})`;
          } else if (ev === "count" && n !== toInt(a.count)) {
            const k2 = all.filter((o) => o !== e && byWhen(o, e) > 0).length;
            note = `Count Of ${toInt(a.count)} On ${d}, Plus ${k2} Later ${k2 === 1 ? "Entry" : "Entries"}: ${n}`;
          }
        }
      }
      if (titem) {
        if (!same(nt, t)) ops.push({ op: "update", list: "tanks", uid: titem.uid, description: JSON.stringify(stamp(fieldStamp(t, nt, now), now)) });
        if (fx && fx.gear) lateCleanBefore(fx, t, items(lists, "log").map((x) => parse(x.description)).filter(isObj), d);
        if (fx && (!same(nt, t) || fx.gear)) e.fx = { ...fx, tank: t.id };
      }
    }
    ops.push({ op: "add", list: "log", summary, description: JSON.stringify(e) });
    return { result: { ok: true, summary, tank: t ? t.name : "General", id, ...(note ? { note } : {}) }, ops };
  }

  // The tank side effects of a log entry: livestock counts, or filter "last cleaned" dates.
  // asNew: "what" is not one of the tank's animals, so no existing row is touched.
  // exactRow (fish_move): only a row with this name (ignoring case and plurals: moveIndex) is touched; anything else is a new row.
  // Returns {tank, fx}. fx says what changed so fish_log_remove can undo it:
  //   livestock {row, to, from?, made?} (from left out when the row had no count; made = this entry created the row)
  //   filter    {gear: {"<gear name>": "<last before, or empty>"}, on: "<date it set>"} (every gear the clean
  //             counted for, also one already cleaned that day or later — then with "" — so removing one clean
  //             falls back to the others)
  function tankEffect(t, ev, wq, n, d, what, asNew, exactRow) {
    const ls = Array.isArray(t.livestock) ? t.livestock : [];
    const eq = Array.isArray(t.equipmentList) ? t.equipmentList : [];
    if (ev === "filter") {
      // the gear named exactly is the only one cleaned; otherwise the looser match that spoken names need
      const exact = eq.filter((x) => wq && nameKey(x.name) === wq).map((x) => x.name);
      const hit = exact.length ? exact : eq.filter((x) => {
        const nm = str(x.name).toLowerCase();
        return wq && (nm.includes(wq) || wq.includes(nm) || (x.kind != null && wq.includes(str(x.kind))));
      }).map((x) => x.name);
      const gear = Object.create(null); // keyed by gear names people type ("__proto__" is an ordinary key)
      const out = eq.map((x) => {
        if (!(hit.length ? hit.includes(x.name) : ["canister", "sponge", "hob"].includes(x.kind))) return x;
        // an older clean logged late never moves "last cleaned" back, but is still recorded (with no previous date) so
        // it counts if the newer clean is deleted
        if (validDate(x.last) && x.last > d) { gear[str(x.name)] = ""; return x; }
        gear[str(x.name)] = x.last == null ? "" : str(x.last);
        return x.last === d ? x : { ...x, last: d };
      });
      return { tank: { ...t, equipmentList: out }, fx: Object.keys(gear).length ? { gear, on: d } : null };
    }
    let i = -1;
    if (exactRow) i = moveIndex(ls, what);
    else if (!asNew) {
      // the exact name first, then the looser match that spoken / typed-by-hand names need
      ls.forEach((x, k) => { if (i < 0 && wq && str(x.name).toLowerCase().trim() === wq) i = k; });
      if (i < 0 && wq) i = voiceIndex(ls, what);
      if (i < 0 && ls.length === 1 && ev !== "added") i = 0;
    }
    let fx = null;
    const out = ls.map((x, k) => {
      if (k !== i) return x;
      const was = countOf(x.count); // counts typed as text are numbers; anything else is "not counted"
      let c = was;
      if (ev === "count") c = n;
      else if (c !== null) c = Math.max(0, c + (ev === "added" || ev === "birth" ? n : -n));
      else if (ev === "added") c = n;
      if (c === null && x.count !== undefined && x.count !== null) return x; // text that isn't a number is left alone
      if (c !== null && c !== was) fx = was === null ? { row: str(x.name), to: c } : { row: str(x.name), to: c, from: was };
      return { ...x, count: c };
    });
    if (i < 0 && (ev === "added" || ev === "count") && what) { out.push({ name: what, count: n }); fx = { row: str(what), to: n, made: true }; }
    return { tank: { ...t, livestock: out }, fx };
  }
  const applyToTank = (t, ev, wq, n, d, what, asNew) => tankEffect(t, ev, wq, n, d, what, asNew).tank;
  // the livestock row with this name: the very same text first, then ignoring case and outer spaces. -1 = none.
  function rowIndex(ls, name) {
    let i = ls.findIndex((x) => isObj(x) && x.name === name);
    if (i < 0 && nameKey(name)) i = ls.findIndex((x) => isObj(x) && nameKey(x.name) === nameKey(name));
    return i;
  }
  // the row a Move's animals join on the other tank: rowIndex, then the one row with the same name ignoring plurals and
  // punctuation ("Guppy" joins Guppies, as Edit Tank and the Log form treat them as one); never a merely similar name
  // ("Neon" doesn't join Neon Tetra). Two such rows: none (-1).
  function moveIndex(ls, name) {
    const i = rowIndex(ls, name);
    if (i >= 0) return i;
    const k = lkey(name); if (!k) return -1;
    const c = ls.map((x, j) => (isObj(x) && lkey(x.name) === k ? j : -1)).filter((j) => j >= 0);
    return c.length === 1 ? c[0] : -1;
  }

  // ---------- script.fish_tank_update ----------
  // a tank's id, made from its name; a name with no a-z or 0-9 still gets one, and no two tanks share an id
  function makeTankId(tankItems, nm, now) {
    const base = str(nm).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || `tank-${now.toString(36)}`;
    const ids = new Set(tankItems.map((i) => str((parse(i.description) || {}).id).toLowerCase()));
    let newId = base;
    for (let k = 2; ids.has(newId); k++) newId = `${base}-${k}`;
    return newId;
  }
  function fishTankUpdate(lists, args = {}, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now();
    const a = args || {};
    let ch = isObj(a.changes) ? a.changes : {};
    const nm = a.add ? cleanName(a.tank) : str(a.tank).trim();
    const tankItems = items(lists, "tanks");

    // names are unique ignoring case and outer spaces (the item's name, or the name inside its record)
    const nameTaken = (name, but) => tankItems.some((i) => i !== but && (nameKey(i.summary) === nameKey(name) || nameKey((parse(i.description) || {}).name) === nameKey(name)));
    if (a.add) {
      if (cleanName(nm) === "") return { result: { ok: false, error: "Give the tank a name" }, ops: [] };
      { const c = checkTankChanges(ch, null, opts.source === "ha" ? localDate(Math.max(Number(now) || 0, Date.now()), opts.tz) : "9999-12-31", localDate(Number(now) || Date.now(), opts.tz)); if (c.err) return { result: { ok: false, error: c.err }, ops: [] }; ch = c.ch; }
      if (nameTaken(nm, null)) return { result: { ok: false, error: `${nm} already exists` }, ops: [] };
      // the id comes from the name; a name with no a-z or 0-9 still gets one, and no two tanks share an id
      const newId = makeTankId(tankItems, nm, now);
      // every initial setting is stamped (as script.fish_tank_update does), so a sync can tell a later change of it from this
      const rec = fieldStamp({}, { group: "Fish", wcDays: 30, order: 50, ...ch, id: newId, name: nm, updated: now, v: DATA_VERSION }, now);
      return { result: { ok: true, summary: `Added ${nm}`, id: newId }, ops: [{ op: "add", list: "tanks", summary: nm, description: JSON.stringify(rec) }] };
    }

    const match = pickTank(tankItems.map((i) => ({ id: (parse(i.description) || {}).id, name: i.summary, ref: i })), nm, false);
    if (match.length !== 1) return { result: { ok: false, error: tankError(nm, match.map((i) => i.summary)) }, ops: [] };
    const it = match[0];
    const old = parse(it.description) || {};
    { const c = checkTankChanges(ch, old, opts.source === "ha" ? localDate(Math.max(Number(now) || 0, Date.now()), opts.tz) : "9999-12-31", localDate(Number(now) || Date.now(), opts.tz)); if (c.err) return { result: { ok: false, error: c.err }, ops: [] }; ch = c.ch; }
    const newname = ch.name ? cleanName(ch.name) : str(it.summary).trim();
    if (ch.name && cleanName(newname) === "") return { result: { ok: false, error: "Give the tank a name" }, ops: [] };
    if (ch.name && nameTaken(newname, it)) return { result: { ok: false, error: `${newname} already exists` }, ops: [] };
    // a tank saved without an id (an older or hand-made record) gets one here, so its entries land on it (D9, test3157)
    const hasId = old.id != null && str(old.id).trim() !== "";
    const merged = { ...old, ...ch, id: hasId ? old.id : makeTankId(tankItems, newname, now), name: newname, updated: now, v: DATA_VERSION };
    // a gear piece renamed in Edit Tank (renamedFrom, not stored): its Filter Clean entries on this tank take the new name (what,
    // the summary and the fx.gear key), in the same save, so its dates, Undo and Delete still find it
    const logOps = [], seaMv = []; // (seaMv: Seasonal Schedules keys a rename moves, [from, to])
    // rows sent with renamedFrom (not stored): ren gets old key → new name; an entry's update keeps its summary in step
    const unRen = (arr, f, ren, k) => arr.map((g) => {
      if (!isObj(g) || !Object.prototype.hasOwnProperty.call(g, "renamedFrom")) return g;
      const { renamedFrom: r, ...x } = g;
      if (given(r) && k(r) && k(r) !== k(x[f])) ren.set(k(r), str(x[f]));
      return x;
    });
    const renOp = (li, o, to, o2) => { const sm = to ? str(li.summary).split(" · ").map((p) => (p === str(o.what) ? to : p)).join(" · ") : null; return { op: "update", list: "log", uid: li.uid, ...(sm && sm !== str(li.summary) ? { rename: sm } : {}), description: JSON.stringify(o2) }; };
    if (Array.isArray(ch.equipmentList)) {
      const ren = new Map();
      merged.equipmentList = unRen(ch.equipmentList, "name", ren, str);
      // (not when the old name is still a piece here: its entries stay its own; unless that piece was renamed to it in this
      // save, a swap: then both move at once, each entry once, R9)
      { const to = new Set([...ren.values()]); for (const k of [...ren.keys()]) if (!to.has(k) && merged.equipmentList.some((x) => isObj(x) && str(x.name) === k)) ren.delete(k); }
      for (const [k, to] of ren) seaMv.push([`gear:${cardKey(k)}`, `gear:${cardKey(to)}`]);
      if (ren.size) for (const li of items(lists, "log")) {
        const o = parse(li.description);
        if (!isObj(o) || o.type !== "filter" || !onTank(o, old.id)) continue;
        const to = ren.get(str(o.what)) || [...ren].find(([k]) => nameKey(k) === nameKey(o.what) && nameKey(k))?.[1];
        const g0 = isObj(o.fx) && isObj(o.fx.gear) ? o.fx.gear : null, gk = g0 ? Object.keys(g0).filter((k) => ren.has(k)) : [];
        if (!to && !gk.length) continue;
        const o2 = { ...o, updated: now };
        if (to) o2.what = to;
        if (gk.length) { const g = {}; for (const [k, v] of Object.entries(g0)) g[ren.has(k) ? ren.get(k) : k] = v; o2.fx = { ...o.fx, gear: g }; }
        logOps.push(renOp(li, o, to, o2));
      }
    }
    // a Regular Dose renamed in Edit Tank (renamedFrom, not stored; R8): its Dose entries on this tank take the new name (what and
    // the summary), so its last dose and schedule still count, as a gear piece's Filter Clean entries do
    const doseRen = new Map();
    if (Array.isArray(ch.doses)) {
      merged.doses = unRen(ch.doses, "what", doseRen, cardKey);
      // (not when a dose of the old name is still here: its entries stay its own)
      { const to = new Set([...doseRen.values()].map(cardKey)); for (const k of [...doseRen.keys()]) if (!to.has(k) && merged.doses.some((x) => isObj(x) && cardKey(x.what) === k)) doseRen.delete(k); }
      // (nor onto a name another dose already had, R9: the two histories would merge for good)
      const had0 = (Array.isArray(old.doses) ? old.doses : []).filter(isObj).map((x) => cardKey(x.what));
      { const from = new Set(doseRen.keys()); for (const [k, to] of [...doseRen]) if (had0.includes(cardKey(to)) && !from.has(cardKey(to))) doseRen.delete(k); } // (a swap still moves)
      if (doseRen.size) for (const li of items(lists, "log")) {
        const o = parse(li.description), to = isObj(o) && o.type === "dose" && onTank(o, old.id) && doseRen.get(cardKey(o.what));
        if (to) logOps.push(renOp(li, o, to, { ...o, what: to, updated: now }));
      }
    }
    // a renamed gear piece or dose keeps its Seasonal Schedules rule (seasons gear:<name key> / dose:<name key>; R8), unless this
    // call sets the rules itself or a rule is already saved under the new name
    if (!("seasons" in ch) && isObj(old.seasons)) {
      for (const [k, to] of doseRen) seaMv.push([`dose:${k}`, `dose:${cardKey(to)}`]);
      // (all at once, R9: two names swapped in one save trade their rules, never keep each other's; a rule left under the new
      // name by a piece gone before is replaced by the renamed piece's own, or dropped when it has none, never taken over)
      const src = old.seasons, sea = { ...src }, mv = seaMv.filter(([a0, b0]) => a0 !== b0), from = new Set(mv.map(([a0]) => a0)); let moved = false;
      for (const [a0] of mv) if (sea[a0] !== undefined) { delete sea[a0]; moved = true; }
      for (const [a0, b0] of mv) {
        if (src[a0] !== undefined) { sea[b0] = src[a0]; moved = true; }
        else if (!from.has(b0) && sea[b0] !== undefined) { delete sea[b0]; moved = true; }
      }
      if (moved) merged.seasons = sea;
    }
    // livestock rows sent by a form keep their baseline (by name); a row typed new starts from what was typed
    if (Array.isArray(ch.livestock)) {
      const prev = Array.isArray(old.livestock) ? old.livestock : [];
      const logs = items(lists, "log").map((y) => parse(y.description)).filter(isObj);
      merged.livestock = ch.livestock.map((x0, k) => {
        if (!isObj(x0)) return x0;
        // names are saved capitalized (titleName); a row the tank had, only capitalized now, is that row renamed
        const nm = titleName(x0.name);
        if (str(x0.name).trim() && nm !== str(x0.name)) x0 = { ...x0, name: nm, ...(!given(x0.renamedFrom) && !x0.fresh && prev.some((y) => isObj(y) && str(y.name) === str(x0.name)) ? { renamedFrom: str(x0.name) } : {}) };
        const { renamedFrom, fresh, ...x } = x0; // fresh: a row added in this form (never one the tank had, whatever its name)
        // a row renamed in Edit Tank: its history comes along (the old name is kept in base.names)
        if (given(renamedFrom) && str(renamedFrom) !== str(x.name)) {
          const o = prev.find((y) => isObj(y) && str(y.name) === str(renamedFrom));
          if (o) {
            const b = ensureBase(o, old, logs, now);
            const names = [...new Set([...(Array.isArray(b.names) ? b.names : []), str(renamedFrom)])].filter((nm) => nm !== str(x.name));
            // entries with no row id that the new name would now match but that weren't this row's (a Count that changed no
            // row, another row's spoken name): the renamed row skips them (base.not), as a new row of that name would
            const own = new Set(Array.isArray(b.own) ? b.own.map(String) : []), b1 = { ...b, names };
            const tb = { ...old, livestock: prev.map((y) => (y === o ? { ...y, name: str(x.name), base: b1 } : y)) };
            const skip = rowLog(logs, tb, str(x.name)).filter((y) => !given(y.rid) && given(y.id) && !own.has(str(y.id)) && rowOf(y, prev) !== str(renamedFrom)).map((y) => str(y.id));
            const not = [...new Set([...(Array.isArray(b.not) ? b.not.map(String) : []), ...skip])];
            const base = not.length ? { ...b1, not } : b1, n = countOf(x.count);
            return n !== countOf(o.count) ? { ...x, base } : { ...x, count: o.count, base };
          }
        }
        if (isObj(x.base) && !fresh) return x;
        const o = fresh ? null : prev.find((y) => isObj(y) && str(y.name) === str(x.name));
        if (o && isObj(o.base)) return { ...x, base: o.base };
        // a row from before the log rules whose number is changed here: the old number (with its entries so far) becomes its
        // baseline first, so the Count the form logs next can be deleted back to it
        if (o) return countOf(x.count) !== countOf(o.count) ? { ...x, base: ensureBase(o, old, logs, now) } : x;
        // a new row: starts from what was typed, without the history of any removed row that had its name
        const r0 = ridFor(old, x.name, now, prev.filter(isObj).map((y) => ridOf(y) || stableRid(old, y.name))), s0 = stableRid(old, x.name);
        return { ...x, base: newNot(logs, old, str(x.name), { rid: r0 === s0 ? s0 : `${s0}-t${Number(now).toString(36)}${k}`, n: countOf(x.count), ids: [], not: sameNameIds(logs, old, str(x.name), null) }) };
      });
      // a count typed as text here ("lots") is the number now: kept until a Count logged after this (base.text / textAt)
      merged.livestock = merged.livestock.map((x) => {
        if (!isObj(x) || !isObj(x.base) || typeof x.count !== "string" || x.count.trim() === "" || countOf(x.count) !== null) return x;
        const o = prev.find((y) => isObj(y) && ((ridOf(y) && ridOf(y) === ridOf(x)) || str(y.name) === str(x.name)));
        if (o && o.count === x.count && x.base.text === x.count) return x;
        const hist = Number(x.base.textAt) > 0 ? [...new Set([...(Array.isArray(x.base.textHist) ? x.base.textHist : []), Number(x.base.textAt)])] : x.base.textHist;
        return { ...x, base: { ...x.base, text: x.count, textAt: now, ...(hist && hist.length ? { textHist: hist } : {}) } };
      });
      // rows taken out here are remembered (gone: their id, or the entries of one without), so a sync or an edit of an old
      // entry doesn't bring them back
      const kept = new Set(ch.livestock.filter(isObj).flatMap((x) => (given(x.renamedFrom) && str(x.renamedFrom) !== str(x.name) ? [str(x.renamedFrom)] : x.fresh ? [] : [str(x.name)])));
      const keptRids = new Set(merged.livestock.map(ridOf).filter(Boolean));
      const gone = prev.filter((y) => isObj(y) && !kept.has(str(y.name)) && !(ridOf(y) && keptRids.has(ridOf(y))))
        .flatMap((y) => [ridOf(y) || stableRid(old, y.name), ...(ridOf(y) && Array.isArray(y.base.own) ? y.base.own.map(String) : []),
          ...rowLog(logs, old, str(y.name)).filter((o) => given(o.id)).map((o) => str(o.id))]);
      if (gone.length) {
        merged.gone = [...new Set([...(Array.isArray(old.gone) ? old.gone : []), ...gone])];
        merged.goneAt = { ...(isObj(old.goneAt) ? old.goneAt : {}) };
        for (const y of prev) if (isObj(y) && gone.includes(ridOf(y) || stableRid(old, y.name))) merged.goneAt[ridOf(y) || stableRid(old, y.name)] = now;
      }
    }
    // order (app and dashboard only, after Edit Tank's Added entries made their rows): the livestock in the order of these
    // names, as the form listed them (rows not named keep their place after them); nothing else changes
    if (Array.isArray(a.order) && Array.isArray(merged.livestock)) {
      const pos = (x) => { const k = isObj(x) ? a.order.map(str).indexOf(str(x.name)) : -1; return k < 0 ? a.order.length : k; };
      const sorted = merged.livestock.map((x, k) => [x, k]).sort((p, q) => pos(p[0]) - pos(q[0]) || p[1] - q[1]).map(([x]) => x);
      if (!Object.keys(ch).length && same(sorted, merged.livestock)) return { result: { ok: true, summary: `Nothing To Change In ${newname}` }, ops: [] };
      merged.livestock = sorted;
    }
    return {
      result: { ok: true, summary: `Updated ${newname}: ${Object.keys(ch).join(", ")}` },
      ops: [{ op: "update", list: "tanks", uid: it.uid, rename: newname, description: JSON.stringify(fieldStamp(old, merged, now)) }, ...logOps],
    };
  }

  // ---------- script.fish_log_remove ----------
  // Delete (or undo) a log entry: the entry goes, its deletion record is written, and the tank is put back
  // the way the entry found it, all in one save. args: {id} (the entry's id; {uid} also works).
  // pair: true (app and dashboard): one half of a Move takes its other half (FishLogic.movePartner) with it in the same save,
  // so a Move is never left half deleted (result.partner: its id; partnerSummary). Without it, or with no other half, one entry.
  function fishLogRemove(lists, args = {}, opts = {}) {
    const a = args || {};
    const r1 = removeOne(lists, a, opts);
    if (a.pair !== true || !r1.result.ok) return r1;
    const it = items(lists, "log").find((x) => (given(a.id) && str((parse(x.description) || {}).id) === str(a.id)) || (given(a.uid) && x.uid === a.uid));
    const e = parse(it.description) || {}, p = movePartner(items(lists, "log"), e, it.uid);
    if (!p) return r1;
    const pd = parse(p.description) || {};
    const r2 = removeOne(withOps(lists, r1.ops), { uid: p.uid }, opts);
    if (!r2.result.ok) return r2;
    // one save: a later update of the same record replaces an earlier one
    const all = r1.ops.concat(r2.ops), ops = all.filter((op, k) => !(op.op === "update" && all.slice(k + 1).some((q) => q.op === "update" && q.list === op.list && q.uid === op.uid)));
    return { result: { ...r1.result, reverted: r1.result.reverted || r2.result.reverted, partner: pd.id, partnerSummary: r2.result.summary, partnerTank: r2.result.tank }, ops };
  }
  function removeOne(lists, a, opts) {
    const now = opts.now != null ? opts.now : Date.now();
    const it = items(lists, "log").find((x) => (given(a.id) && str((parse(x.description) || {}).id) === str(a.id)) || (given(a.uid) && x.uid === a.uid));
    if (!it) return { result: { ok: false, error: "That entry is already gone" }, ops: [] };
    const e0 = parse(it.description) || {};
    // an entry made another type in Edit Entry by an older build kept its livestock undo data: that is no longer its own
    const e = !LIVE_TYPES.includes(e0.type) && isObj(e0.fx) && (given(e0.fx.row) || given(e0.fx.to)) ? { ...e0, fx: { tank: e0.fx.tank } } : e0;
    const ops = [{ op: "remove", list: "log", uid: it.uid }];
    if (given(e.id)) ops.push({ op: "add", list: "deleted", summary: String(e.id), description: JSON.stringify({ id: e.id, list: "log", deleted: now, summary: it.summary, v: DATA_VERSION }) });
    // the tank the entry was logged on (fx.tank): Edit Entry may have pointed the entry at another tank since
    const tid = isObj(e.fx) && given(e.fx.tank) ? e.fx.tank : e.tankId;
    let titem = null, t = null;
    if (given(tid)) for (const ti of items(lists, "tanks")) { const d = parse(ti.description); if (d && d.id === tid) { titem = ti; t = d; } }
    let reverted = false, kept = null;
    if (t) {
      const others = items(lists, "log").filter((x) => x !== it).map((x) => parse(x.description)).filter(isObj);
      const ls = Array.isArray(t.livestock) ? t.livestock : [];
      const rowName = LIVE_TYPES.includes(e.type) && onTank(e, t.id) ? rowOf(e, ls) : null;
      const row = rowName ? ls.find((x) => isObj(x) && str(x.name) === rowName) : null;
      let nt;
      if (row) {
        // livestock: the row without this entry, worked out from its log. A row from before these rules first takes its
        // baseline from the old undo (the number as if this entry had never been logged).
        const rest = rowLog(others, t, rowName);
        const base = unfreeze(ensureBase(row, t, others.concat([e]), now), e, laterCountOf(rest, e));
        const live = rest.filter((o) => !(Array.isArray(base.ids) && base.ids.includes(str(o.id))));
        if (base.made && !live.length && !base.text) nt = { ...t, livestock: ls.filter((x) => x !== row) }; // a row its entries made, none left: it goes
        else { const n = replayCount(base, rest); nt = { ...t, livestock: ls.map((x) => (x === row ? { ...x, count: keepCount(x, n, rest, base), base } : x)) }; }
      } else if (LIVE_TYPES.includes(e.type) && onTank(e, t.id) && (given(e.rid) || (Array.isArray(t.gone) && t.gone.includes(str(e.id))))) {
        nt = t; // an entry of a row since removed: the row stays gone, nothing else changes
      } else {
        const r = revertInfo(t, e, others);
        kept = r.kept; nt = r.tank;
        laterFixups(lists, it, e, t.id, kept, ops, now);
      }
      if (!same(nt, t)) { ops.push({ op: "update", list: "tanks", uid: titem.uid, description: JSON.stringify(stamp(fieldStamp(t, nt, now), now)) }); reverted = !same({ ...nt, livestock: (nt.livestock || []).map((x) => ({ ...x, base: undefined })) }, { ...t, livestock: (t.livestock || []).map((x) => ({ ...x, base: undefined })) }); }
    }
    const result = { ok: true, summary: it.summary, reverted, tank: t ? str(t.name || titem.summary) : "General" };
    if (kept) result.kept = kept;
    return { result, ops };
  }
  // Later entries remember numbers and dates that included the deleted entry e; they are brought in step in the same save:
  // livestock: the later entries of that row lose e's share from their "before" (and "after", up to and including the
  //   first later Count, which set the number outright), so deleting them later goes back to a number without e;
  //   a row e made passes "made" on, so the row still goes when the last of its entries does; a deleted Count passes its
  //   "before" (or "made") to the first later entry of that row.
  // filter: a later clean whose "before" was e's date gets e's own "before" instead.
  function laterFixups(lists, it, e, tid, kept, ops, now) {
    const fx = isObj(e.fx) ? e.fx : null;
    if (!fx) return;
    const ch = new Map(); // uid -> changed entry
    const all = items(lists, "log").filter((x) => x !== it).map((x) => ({ x, o: ch.get(x.uid) || parse(x.description) })).filter((p) => isObj(p.o) && isObj(p.o.fx) && onTank(p.o, tid));
    if (typeof fx.row === "string" && typeof fx.to === "number" && e.type !== "count" && kept !== "Count Kept: Changed Since") {
      const later = laterOnRow(all.map((p) => p.o), e, tid), rp = replayRow(e, later);
      (rp ? rp.steps : []).forEach((st, k) => {
        const p = all.find((q) => q.o === st.o), nfx = { ...st.o.fx, from: st.from };
        delete nfx.made; if (k === 0 && fx.made) nfx.made = true;
        if (st.o.type !== "count") nfx.to = st.to;
        if (!sameKeys(nfx, st.o.fx)) ch.set(p.x.uid, { ...st.o, fx: nfx, updated: now });
      });
    }
    // a deleted Count (left as it is): the first later entry of that row found the number it set. A later Count takes the
    // deleted Count's "before" instead; any later entry takes "made", so the row still goes with its last entry.
    if (typeof fx.row === "string" && typeof fx.to === "number" && e.type === "count" && kept) {
      const later = all.filter((p) => p.o.fx.row === fx.row && typeof p.o.fx.to === "number" && laterThan(p.o, e)).sort((a, b) => (Number(a.o.ts) || 0) - (Number(b.o.ts) || 0));
      const p = later[0];
      if (p && (p.o.type === "count" || fx.made)) {
        const nfx = { ...p.o.fx };
        if (p.o.type === "count") { delete nfx.from; delete nfx.made; if (fx.made) nfx.made = true; else if (typeof fx.from === "number") nfx.from = fx.from; }
        else nfx.made = true;
        ch.set(p.x.uid, { ...p.o, fx: nfx, updated: now });
      }
    }
    if (isObj(fx.gear)) {
      const on = validDate(fx.on) ? fx.on : str(e.date);
      for (const p of all) {
        const o = ch.get(p.x.uid) || p.o;
        if (!isObj(o.fx.gear)) continue;
        let g = null;
        for (const name of Object.keys(fx.gear)) if (Object.prototype.hasOwnProperty.call(o.fx.gear, name) && o.fx.gear[name] === on && fx.gear[name] !== on) (g = g || { ...o.fx.gear })[name] = str(fx.gear[name]);
        if (g) ch.set(p.x.uid, { ...o, fx: { ...o.fx, gear: g }, updated: now });
      }
    }
    for (const [uid, o] of ch) ops.push({ op: "update", list: "log", uid, description: JSON.stringify(o) });
  }
  // The row as if entry e had never been logged: start from what e found and replay the later entries of that row (in the
  // order logged) up to and including the first later Count. Each later entry adds or takes away what it did; a Loss / Sale
  // that was cut off at 0 takes away its full count; a change made by hand between two entries (one's "after" is not the
  // next one's "before") is kept. null when e found the row not counted.
  // Returns {steps: [{o, from, to}], end, count} (count: it stopped at a later Count).
  function replayRow(e, later) {
    const fx = e.fx;
    let run = typeof fx.from === "number" ? fx.from : fx.made ? 0 : null, prev = fx.to;
    if (run === null) return null;
    const steps = [];
    for (const o of later) {
      if (o.type === "count") {
        // a Count dated before e had e applied on top of it: without e it is that Count less e's change
        if (validDate(o.date) && validDate(e.date) && o.date < e.date && typeof fx.from === "number") {
          const back = Math.max(0, o.fx.to - (fx.to - fx.from));
          steps.push({ o, from: run, to: back }); return { steps, end: back, count: true };
        }
        steps.push({ o, from: run, to: o.fx.to }); return { steps, end: run, count: true };
      }
      const f = typeof o.fx.from === "number" ? o.fx.from : o.fx.made ? 0 : null;
      if (f === null) break; // the row was not counted when it was logged
      run = Math.max(0, run + (f - prev)); // a change made by hand between the two entries is kept
      prev = o.fx.to;
      let d = o.fx.to - f;
      if ((o.type === "loss" || o.type === "sale") && o.fx.to === 0 && typeof o.count === "number" && o.count > -d) d = -o.count;
      const to = Math.max(0, run + d);
      steps.push({ o, from: run, to }); run = to;
    }
    return { steps, end: run, count: false };
  }
  const byTs = (a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0);
  const laterOnRow = (list, e, tid) => list.filter((o) => isObj(o.fx) && onTank(o, tid) && o.fx.row === e.fx.row && typeof o.fx.to === "number" && laterThan(o, e)).sort(byTs);
  // A clean logged late (older than the gear's "last cleaned") takes the date the gear had before it: follow the newer
  // cleans' "before" dates back to the first one on or before this clean ("" if none is known).
  function lateCleanBefore(fx, t, logs, d) {
    const eq = Array.isArray(t.equipmentList) ? t.equipmentList : [];
    for (const name of Object.keys(fx.gear)) {
      const g = eq.find((x) => isObj(x) && str(x.name) === name);
      if (fx.gear[name] !== "" || !g || !validDate(g.last) || g.last <= d) continue;
      const mine = logs.filter((o) => onTank(o, t.id) && isObj(o.fx) && isObj(o.fx.gear) && Object.prototype.hasOwnProperty.call(o.fx.gear, name));
      let p = g.last;
      for (let k = 0; k < 200 && validDate(p) && p > d; k++) {
        const o = mine.find((x) => (validDate(x.fx.on) ? x.fx.on : str(x.date)) === p);
        const q = o ? str(o.fx.gear[name]) : "";
        p = q === p ? "" : q;
      }
      fx.gear[name] = validDate(p) && p <= d ? p : "";
    }
  }
  // was log entry o logged after entry e? A Count replaces the number when it is logged, whatever its date: one logged
  // before e was already in the number e changed, one logged after it replaced it. Entries without ts: by date, then ts.
  const laterThan = (o, e) => {
    const a = Number(o.ts) || 0, b = Number(e.ts) || 0;
    if (a > 0 && b > 0) return a > b;
    return str(o.date) > str(e.date) || (str(o.date) === str(e.date) && a > b);
  };
  // the tank an entry changed: fx.tank; fx without a tank ({}) changed none, whatever Edit Entry set; no fx (old entries): tankId
  const onTank = (o, tid) => (isObj(o.fx) ? given(o.fx.tank) && o.fx.tank === tid : o.tankId === tid);
  // ---------- livestock counts come from the log ----------
  // A row's number = its baseline, then its log entries in date order (same date: the order typed): a Count sets it,
  // Added / Birth add, Loss / Sale take away, never below 0. Not counted (null) stays null, except a Count or an Added
  // (counting from 0). The baseline {n, ids, made?} is the number the row had when these rules first touched it, with the
  // entries already in it (ids, skipped in the replay); a row an entry made starts at {n: null, ids: [], made: true}.
  const LIVE_TYPES = ["added", "birth", "loss", "sale", "count"];
  const FX_TYPES = ["sale", "loss", "added", "count", "birth", "filter"]; // the kinds of entry that carry fx
  // does this livestock entry change a number when logged (a Count of 0 does; a Loss of 0 or no count doesn't)
  const counts = (o) => LIVE_TYPES.includes(o.type) && given(o.count) && (toInt(o.count) !== 0 || o.type === "count");
  // the row (by its current name) a log entry belongs to on a tank with livestock ls: the row it recorded, else the row its
  // name matches; a row renamed in Edit Tank keeps its old names (base.names), so its entries stay with it
  // Rows have a permanent id (base.rid) their entries carry (rid): a renamed row keeps it, a new row with an old name gets
  // a new one, so an entry with a rid belongs to that row only (none once the row is removed). Entries without one (voice,
  // or from before row ids): the row that claimed them (base.own, on its first touch), else by name, skipping a row that
  // disowned them (base.not: a removed row's history, when a new row took its name).
  const ridOf = (x) => (isObj(x) && isObj(x.base) && given(x.base.rid) ? str(x.base.rid) : null);
  // A row's id comes from its tank and name, so the phone and the dashboard touching the same row (or making the same new
  // kind) separately give it the same id; only when that id is gone (removed) or taken on the tank does it get the time.
  // (letters and digits of any script; a name of only symbols or emoji by a short hash of it). A name made again after a
  // removal gets the next free -2, -3…, the same on both devices.
  const cpKey = (x) => [...x].filter((ch) => ch.trim()).map((ch) => ch.codePointAt(0).toString(36)).join(".");
  const stableRid = (t, name) => { const k = nameKey(name).replace(/[^\p{L}\p{N}]+/gu, ""); return `r-${str(t.id)}-${k || `u${cpKey(nameKey(name))}`}`; };
  const ridFor = (t, name, now, taken = []) => {
    const s = stableRid(t, name);
    const used = new Set([...(Array.isArray(t.gone) ? t.gone : []), ...(Array.isArray(t.livestock) ? t.livestock : []).map(ridOf).filter(Boolean), ...taken].map(String));
    let r = s; for (let k = 2; used.has(r); k++) r = `${s}-${k}`;
    return r;
  };
  // a row an entry makes: the tank-and-name id the first time (so both devices making it agree); made again after that id
  // was removed, an id of its own (from the entry), so two devices re-making it never share one id for different rows
  // (never an id the tank's rows or removed rows already have: the same entry re-making a row it made before gets -2…)
  const madeRid = (t, name, eid) => {
    const s = stableRid(t, name), r = ridFor(t, name, 0);
    if (r === s) return s;
    const used = new Set([...(Array.isArray(t.gone) ? t.gone : []), ...(Array.isArray(t.livestock) ? t.livestock : []).map(ridOf).filter(Boolean)].map(String));
    const m = `${s}-${str(eid).replace(/[^a-z0-9]+/gi, "")}`;
    let x = m; for (let k = 2; used.has(x); k++) x = `${m}-${k}`;
    return x;
  };
  const rowOf = (o, ls) => {
    const all = ls.filter(isObj);
    if (given(o.rid)) { const r = all.find((x) => ridOf(x) === str(o.rid)); return r ? str(r.name) : null; }
    const id = given(o.id) ? str(o.id) : null;
    if (id) { const r = all.find((x) => isObj(x.base) && Array.isArray(x.base.own) && x.base.own.includes(id)); if (r) return str(r.name); }
    const rows = id ? all.filter((x) => !(isObj(x.base) && Array.isArray(x.base.not) && x.base.not.includes(id))) : all;
    const cur = (nm) => {
      if (rows.some((x) => str(x.name) === nm)) return nm;
      const r = rows.find((x) => isObj(x.base) && Array.isArray(x.base.names) && x.base.names.some((a) => str(a) === nm || nameKey(a) === nameKey(nm)));
      return r ? str(r.name) : all.some((x) => str(x.name) === nm) ? null : nm;
    };
    if (typeof o.row === "string") return cur(o.row);
    if (isObj(o.fx) && typeof o.fx.row === "string") return cur(o.fx.row);
    // an entry that recorded what it changed ({tank} with no row: voice matched no row, or the row wasn't counted) changed no
    // row, so it counts on none (deleting it gives nothing back)
    // (not a Count: one that found the number already right recorded no row, but it is that row's Count)
    if (isObj(o.fx) && given(o.fx.tank) && !given(o.row) && o.type !== "count") return null;
    const i = given(o.what) ? rowIndex(rows, o.what) : -1;
    if (i >= 0) return str(rows[i].name);
    // no animal named: voice (and every older build) used the only row of a one-row tank, except for an Added
    if (!given(o.what)) return !given(o.rid) && !isObj(o.fx) && rows.length === 1 && o.type !== "added" ? str(rows[0].name) : null;
    if (cur(str(o.what)) !== str(o.what)) return cur(str(o.what));
    // an old or spoken name ("neon", "guppies", "Cardinals"): first the row voice (and every older build) picked for it, so
    // deleting it takes it back from that row; else the row it loosely means (plurals, a renamed row's old name)
    const v = voiceIndex(rows, o.what);
    if (v >= 0) return str(rows[v].name);
    // voice matched no row: on a one-row tank it used that row (not for an Added, which makes a row); else it changed nothing
    if (o.source === "ha") return rows.length === 1 && o.type !== "added" ? str(rows[0].name) : null;
    const j = looseIndex(rows, o.what, true);
    return j >= 0 ? str(rows[j].name) : null;
  };
  const rowLog = (logs, t, name) => {
    const ls = Array.isArray(t.livestock) ? t.livestock : [], gone = new Set(Array.isArray(t.gone) ? t.gone.map(String) : []);
    return logs.filter((o) => isObj(o) && LIVE_TYPES.includes(o.type) && onTank(o, t.id) && !gone.has(str(o.id)) && rowOf(o, ls) === name);
  };
  // an unknown number stays as it was written (text such as "lots" is kept)
  // ...and a count written as text ("lots") stays until a Count gives the row a number (Added / Loss on "lots" keep "lots")
  // (the text is kept in the row's base, so deleting that Count brings it back)
  const textOf = (x, base) => (typeof x.count === "string" && x.count.trim() !== "" && countOf(x.count) === null ? x.count : isObj(base) && typeof base.text === "string" ? base.text : null);
  // the day a text count began (entries dated before it were against a number)
  const textFrom = (base, tz) => (isObj(base) && Number(base.textAt) > 1 ? localDate(Number(base.textAt), tz) : "");
  // did the row show text where entry e sits in its history? From the day its text began until the first Count logged
  // after it (a Count before e in the history: e was against that number)
  // (every time the text began counts: base.textHist holds the earlier starts, so typing it again doesn't undo an earlier period)
  const textOn = (x, base, entries, e, tz) => {
    if (textOf(x, base) === null || !isObj(base)) return false;
    const starts = [...(Array.isArray(base.textHist) ? base.textHist : []), base.textAt].map(Number).filter((v) => v > 0);
    if (!starts.length) starts.push(0);
    return starts.some((since) => (since <= 1 || localDate(since, tz) <= str(e.date))
      && !(entries || []).some((o) => isObj(o) && o !== e && o.type === "count" && (Number(o.ts) || 0) >= since && byWhen(o, e) < 0));
  };
  const keepCount = (x, n, entries, base) => {
    const since = isObj(base) && Number(base.textAt) > 0 ? Number(base.textAt) : 0;
    const text = textOf(x, base), counted = (entries || []).some((o) => isObj(o) && o.type === "count" && (Number(o.ts) || 0) >= since);
    if (text !== null && !counted) return text;
    if (countOf(x.count) !== null || text !== null) return n;
    return n === null ? x.count : n;
  };
  // (same date and same ts, logged in the same millisecond on two devices: by id, so every device counts them in one order;
  // a position with no id, such as base.at, is level with the entry at it)
  const byWhen = (a, b) => { const da = str(a.date), db = str(b.date); if (da !== db) return da < db ? -1 : 1; const t = (Number(a.ts) || 0) - (Number(b.ts) || 0); if (t || !given(a.id) || !given(b.id)) return t; const ia = str(a.id), ib = str(b.id); return ia < ib ? -1 : ia > ib ? 1 : 0; };
  // upto: stop just before that entry (what the row had then)
  function replayCount(base, entries, upto) {
    const skip = new Set(isObj(base) ? [].concat(Array.isArray(base.ids) ? base.ids : [], Array.isArray(base.not) ? base.not : []).map(String) : []);
    let n = isObj(base) ? (base.made && base.n == null ? 0 : countOf(base.n)) : null; // a row its entries made starts at 0
    const live = entries.filter((o) => !(isObj(base) && (!given(o.id) ? !base.made : skip.has(str(o.id))))).sort(byWhen);
    // base.off: a row whose old history doesn't add up to the number it had keeps the difference (off), as of its last
    // entry then (base.at); a Count logged after that sets the number outright and the difference is gone
    // (applied at that point, so entries after it, and a Count after it, work on the corrected number)
    const at = isObj(base) && base.off && isObj(base.at) ? base.at : null;
    let applied = !at;
    const applyOff = () => { if (!applied) { applied = true; if (n !== null) n = Math.max(0, n + Number(base.off)); } };
    for (const o of live) {
      if (upto && (o === upto || byWhen(o, upto) >= 0)) { if (byWhen(upto, at || upto) > 0) applyOff(); return n; }
      if (!applied && byWhen(o, at) > 0) applyOff();
      if (!given(o.count)) continue;
      const c = toInt(o.count);
      if (o.type === "count") n = c;
      else if (o.type === "added") n = (n === null ? 0 : n) + c;
      else if (o.type === "birth") n = n === null ? null : n + c;
      else n = n === null ? null : Math.max(0, n - c);
    }
    if (!upto || byWhen(upto, at || upto) > 0) applyOff();
    return n;
  }
  // A livestock row's number over time (the Siphon app's Breeding view draws its colony chart from it): the row's counted
  // entries (Count, Added, Birth, Loss, Sale, both halves of a Move) in date order, each with the number the row had after
  // it, by the same replay as the count itself. tank: the tank record; logs: the log entries (parsed). Returns
  // {points: [{date, n, type, count, id, move?, fry?}], now} (now: the row's number as saved; null when not counted).
  function rowHistory(tank, logs, rowName) {
    const t = isObj(tank) ? tank : {}, ls = Array.isArray(t.livestock) ? t.livestock : [];
    const row = ls.find((x) => isObj(x) && str(x.name) === str(rowName));
    if (!row) return { points: [], now: null };
    const all = rowLog((Array.isArray(logs) ? logs : []).filter(isObj), t, str(row.name)).filter((o) => given(o.count) && validDate(str(o.date))).sort(byWhen);
    const base = isObj(row.base) ? row.base : { n: null, ids: [] }, points = [];
    for (let i = 0; i < all.length; i++) {
      const o = all[i], n = replayCount(base, all.slice(0, i + 1));
      if (n === null) continue;
      points.push({ date: str(o.date), n, type: str(o.type), count: toInt(o.count), id: str(o.id), ...(o.move ? { move: str(o.move) } : {}), ...(o.fry === true ? { fry: true } : {}) });
    }
    return { points, now: countOf(row.count) };
  }
  // a row from before these rules: a starting number such that replaying ALL its entries gives the number it has now (so
  // its old entries stay live: deleting or editing one counts); when its history can't give that number (changed by hand
  // before), still live with the difference kept (base.off). Bases with ids (entries counted in) are from earlier test builds.
  const sigOf = (o) => [o.type, o.count, o.date, o.what, isObj(o.fx) ? o.fx.tank : o.tankId].map(str).join("|");
  const effOf = (o) => (o.type === "added" || o.type === "birth" ? toInt(o.count) : o.type === "loss" || o.type === "sale" ? -toInt(o.count) : 0);
  // (also gives the row its id, claiming its entries so far that have none: own)
  const ensureBase = (row, t, logs, now, ridOver, noCarry) => {
    const gone = new Set(Array.isArray(t.gone) ? t.gone.map(String) : []);
    const byName = rowLog(logs, t, str(row.name)).filter((o) => !given(o.rid) && given(o.id));
    const claim = () => byName.filter((o) => !gone.has(str(o.id))).map((o) => str(o.id));
    if (isObj(row.base)) {
      const own = Array.isArray(row.base.own) ? row.base.own : [], more = given(row.base.rid) ? claim().filter((x) => !own.includes(x)) : claim();
      if (given(row.base.rid) && !more.length) return row.base;
      return { ...row.base, rid: given(row.base.rid) ? row.base.rid : ridFor(t, row.name, now), own: [...new Set([...own, ...more])] };
    }
    const not = byName.filter((o) => gone.has(str(o.id))).map((o) => str(o.id));
    const rid = ridOver || ridFor(t, row.name, now);
    const tx = typeof row.count === "string" && row.count.trim() !== "" && countOf(row.count) === null ? { text: row.count, textAt: Math.max(1, ...byName.map((o) => (Number(o.ts) || 0) + 1)) } : {};
    const mk = (b) => ({ rid, ...b, own: claim(), ...(not.length ? { not } : {}), ...tx });
    // entries already carrying the id this row gets (another device gave it that id): when this device logs or edits, the
    // number has them in it (the recount after a sync would have given the row its base otherwise), so they count in the
    // baseline like the rest of its history. Not in the recount's step 3: there they were logged on the other side, without it.
    const carry = noCarry ? [] : logs.filter((o) => isObj(o) && LIVE_TYPES.includes(o.type) && onTank(o, t.id) && given(o.rid) && str(o.rid) === rid && given(o.id) && !gone.has(str(o.id)));
    const n = countOf(row.count), seen = new Set(), mine = rowLog(logs, t, str(row.name)).concat(carry).filter((o) => given(o.id) && given(o.count) && !gone.has(str(o.id)) && !seen.has(o) && seen.add(o));
    if (n === null) {
      if (replayCount({ n: null, ids: [] }, mine) === null) return mk({ n: null, ids: [] });
      // not counted ("lots") but with numbers in its history: a live start like any row (the text shows until a newer Count)
      const sorted = mine.slice().sort(byWhen), fc = sorted.findIndex((o) => o.type === "count");
      let b = 0;
      if (fc >= 0) { const c0 = sorted[fc], m = /\(was (\d+)\)/i.exec(str(c0.note)), v = isObj(c0.fx) && typeof c0.fx.from === "number" ? c0.fx.from : m ? Number(m[1]) : given(c0.count) ? toInt(c0.count) : 0; b = Math.max(0, v - sorted.slice(0, fc).reduce((sum, o) => sum + effOf(o), 0)); }
      return mk({ n: b, ids: [] });
    }
    else {
      // a live start number, so later Counts keep setting the number. With a Count in the history every start replays to
      // today's number, so pick the likeliest: what the row had just before its first Count (that entry's "from", or the old
      // build's "(was 27)"); unknown: that the Count matched it. Without a Count: the start that replays to today's number.
      // Frozen only when no start fits.
      const sorted = mine.slice().sort(byWhen), fc = sorted.findIndex((o) => o.type === "count"), cands = [];
      if (fc >= 0) {
        const c0 = sorted[fc], m = /\(was (\d+)\)/i.exec(str(c0.note)), v = isObj(c0.fx) && typeof c0.fx.from === "number" ? c0.fx.from : m ? Number(m[1]) : null;
        const before = sorted.slice(0, fc).reduce((sum, o) => sum + effOf(o), 0);
        if (v !== null) cands.push(v - before);
        if (given(c0.count)) cands.push(toInt(c0.count) - before);
      }
      cands.push(n - mine.reduce((sum, o) => sum + effOf(o), 0), 0);
      for (const cand of cands) if (cand >= 0 && replayCount({ n: cand, ids: [] }, mine) === n) return mk({ n: cand, ids: [] });
      // no start fits (an old entry changed nothing, a number typed by hand): still live, with the difference kept (off)
      // until a newer Count; so later Counts, backdated and moved entries all count as on any other row
      const b0 = cands.find((c) => c >= 0) || 0, r = replayCount({ n: b0, ids: [] }, mine), last = sorted[sorted.length - 1];
      if (r !== null && last) return mk({ n: b0, ids: [], off: n - r, at: { date: str(last.date), ts: Number(last.ts) || 0 } });
    }
    return mk({ n, ids: mine.map((o) => str(o.id)), eff: Object.fromEntries(mine.map((o) => [str(o.id), o.type === "count" ? null : effOf(o)])), sig: Object.fromEntries(mine.map((o) => [str(o.id), sigOf(o)])) });
  };
  const laterCountOf = (entries, e) => entries.some((o) => o !== e && o.type === "count" && str(o.id) !== str(e.id) && byWhen(o, e) > 0);
  // the baseline without entry e when e is one of the entries counted into it (its own effect taken back out)
  // later: a Count of the row comes after e, so e's effect was overwritten and the number stays as it is
  const unfreeze = (base, e, later) => {
    if (!isObj(base) || !Array.isArray(base.ids) || !base.ids.includes(str(e.id))) return base;
    const n = base.n === null || base.n === undefined || e.type === "count" || later ? base.n : Math.max(0, countOf(base.n) - effOf(e));
    return { ...base, n, ids: base.ids.filter((x) => x !== str(e.id)) };
  };
  // entries on tank t already named like a row (a removed row's history): a new row with that name starts without them
  const sameNameIds = (logs, t, name, except) => logs.filter((o) => isObj(o) && LIVE_TYPES.includes(o.type) && onTank(o, t.id) && o !== except && given(o.id)
    && (str(o.row) === name || (isObj(o.fx) && str(o.fx.row) === name) || nameKey(o.what) === nameKey(name))).map((o) => str(o.id));
  // a new row (made by an entry, or typed new in Edit Tank) starts without the earlier entries that carry no row id but its
  // name would match loosely (a Count logged on no row, an old spoken name): they changed no row when they were logged, so
  // they never count on it later either (the same number whichever save recounts it first)
  const newNot = (logs, t, name, base) => {
    const tb = { ...t, livestock: (Array.isArray(t.livestock) ? t.livestock : []).concat([{ name, base }]) };
    const more = rowLog(logs, tb, name).filter((o) => !given(o.rid) && given(o.id)).map((o) => str(o.id));
    const not = [...new Set([...(Array.isArray(base.not) ? base.not : []), ...more])];
    return not.length ? { ...base, not } : base;
  };
  // The tank as it would be without log entry e. others: the tank's other log entries (to see what came after).
  const revertOnTank = (t, e, others) => revertInfo(t, e, others).tank;
  // {tank, kept}: kept says why the tank was deliberately left as it is ("Count Kept: Recounted Since").
  function revertInfo(t, e, others = []) {
    const fx = isObj(e.fx) ? e.fx : null;
    const ls = Array.isArray(t.livestock) ? t.livestock : null;
    const keep = (kept) => ({ tank: t, kept });
    if (fx && isObj(fx.gear) && Array.isArray(t.equipmentList)) {
      // only where this entry's date is still the "last cleaned" date: a later clean stays. It goes back to the
      // newest other clean of that gear on or before it, or to what it was before this one.
      const on = validDate(fx.on) ? fx.on : e.date;
      const out = t.equipmentList.map((x) => {
        if (!isObj(x) || !Object.prototype.hasOwnProperty.call(fx.gear, str(x.name)) || x.last !== on) return x;
        let prev = str(fx.gear[str(x.name)]);
        for (const o of others) {
          if (!onTank(o, t.id) || !isObj(o.fx) || !isObj(o.fx.gear) || !Object.prototype.hasOwnProperty.call(o.fx.gear, str(x.name))) continue;
          const d = validDate(o.fx.on) ? o.fx.on : str(o.date);
          if (validDate(d) && d <= on && d > prev) prev = d;
        }
        const y = { ...x };
        if (validDate(prev)) y.last = prev; else delete y.last;
        return y;
      });
      return { tank: { ...t, equipmentList: out }, kept: null };
    }
    // a later Count of the same animals on this tank: that number was counted, so it stays
    // a Count recounts this entry only if logged after it and not dated before it (a Count dated earlier had this entry applied on top)
    const recounted = (row) => others.some((o) => o.type === "count" && onTank(o, t.id) && laterThan(o, e) && !(validDate(o.date) && validDate(e.date) && o.date < e.date) && (isObj(o.fx) && typeof o.fx.row === "string" ? o.fx.row === row : nameKey(o.what) === nameKey(row)));
    if (fx && typeof fx.row === "string" && typeof fx.to === "number" && ls) {
      const i = ls.findIndex((x) => isObj(x) && x.name === fx.row);
      if (i < 0) return keep(null);
      const cur = countOf(ls[i].count), from = typeof fx.from === "number" ? fx.from : null;
      if (cur === null) return keep(null);
      // later entries of this row (in the order logged): the row as if this entry had never been logged replays them
      const rp = replayRow(e, laterOnRow(others, e, t.id)), after = !!(rp && rp.steps.length);
      if (cur === fx.to && !recounted(fx.row) && !after) {
        // untouched since: exactly as before
        if (fx.made) return { tank: { ...t, livestock: ls.filter((x, k) => k !== i) }, kept: null };
        return { tank: { ...t, livestock: ls.map((x, k) => (k === i ? { ...x, count: from } : x)) }, kept: null };
      }
      // changed since. A Count set the number outright, and so did a later Count: either way it stays.
      if (e.type === "count") return keep("Count Kept: Changed Since");
      if (recounted(fx.row)) return keep("Count Kept: Recounted Since");
      // otherwise the row as if this entry had never been logged (the later entries replayed, keeping any change made by hand
      // since); with no later entries, this entry's share comes back out. A row this entry made that is left with none goes.
      const c = after ? cur + (rp.end - rp.steps[rp.steps.length - 1].o.fx.to) : cur - (fx.to - (from === null ? 0 : from));
      if (fx.made && c <= 0) return { tank: { ...t, livestock: ls.filter((x, k) => k !== i) }, kept: null };
      return { tank: { ...t, livestock: ls.map((x, k) => (k === i ? { ...x, count: Math.max(0, c) } : x)) }, kept: null };
    }
    if (!fx && ls && ["loss", "sale", "added", "birth"].includes(e.type) && typeof e.count === "number" && e.count > 0 && nameKey(e.what)) {
      // entries from before fx was recorded: only a row with exactly this name, and only if it is counted
      const i = rowIndex(ls, e.what), cur = i < 0 ? null : countOf(ls[i].count);
      if (cur === null) return keep(null);
      if (recounted(str(ls[i].name))) return keep("Count Kept: Recounted Since");
      const c = Math.max(0, cur + (e.type === "loss" || e.type === "sale" ? e.count : -e.count));
      return { tank: { ...t, livestock: ls.map((x, k) => (k === i ? { ...x, count: c } : x)) }, kept: null };
    }
    return keep(null);
  }

  // ---------- script.fish_move (app only: Home Assistant does it as two fish_log calls) ----------
  // Move livestock between tanks in one save: a Loss on the source, an Added on the destination, both tanks.
  function fishMove(lists, args = {}, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now();
    const a = args || {};
    const tankItems = items(lists, "tanks");
    const tanks = tankItems.map((it) => parse(it.description)).filter(Boolean);
    const find = (arg) => {
      const m = str(arg).trim() ? pickTank(tanks.map((t) => ({ id: t.id, name: t.name, ref: t })), arg, true) : [];
      return m.length === 1 ? { t: m[0] } : { error: str(arg).trim() ? tankError(arg, m.map((t) => t.name)) : "Choose a tank" };
    };
    const bad = (error) => ({ result: { ok: false, error }, ops: [] });
    const src = find(a.from), dst = find(a.to);
    if (src.error) return bad(src.error);
    if (dst.error) return bad(dst.error);
    if (src.t === dst.t || (given(src.t.id) && src.t.id === dst.t.id)) return bad("Choose a different tank to move to");
    const n = Number(a.count);
    // one wording for every count it can't move (R6: 0 and 99,999,999 no longer get two answers that disagree)
    if (!given(a.count) || !Number.isInteger(n) || n <= 0 || n > 100000) return bad("Count Must Be A Whole Number From 1 To 100,000");
    const ls = Array.isArray(src.t.livestock) ? src.t.livestock : [];
    const i = given(a.what) ? rowIndex(ls, a.what) : -1;
    if (i < 0) return bad(`No ${str(a.what) || "livestock"} in ${src.t.name}`);
    const what = str(ls[i].name), have = countOf(ls[i].count);
    // enough to move is checked at the move's date by fishLog's Loss (the number then, not now)
    void have;
    const extra = a.note ? ` · ${a.note}` : "", date = a.date ? { date: a.date } : {};
    const o = { ...opts, now, exactRow: true };
    const fry = a.fry === true ? { fry: true } : {}; // fry moved to a grow-out tank (the Breeding section's Move Fry): both halves say so
    const out = fishLog(lists, { tank: src.t.id, type: "loss", what, count: n, note: `Moved to ${dst.t.name}${extra}`, extra: { move: "out", moveTank: dst.t.id, ...fry }, ...date }, o);
    if (!out.result.ok) return bad(out.result.error);
    const lossAdd = out.ops[out.ops.length - 1];
    const inn = fishLog({ ...lists, log: items(lists, "log").concat([{ uid: "", summary: lossAdd.summary, description: lossAdd.description }]) }, { tank: dst.t.id, type: "added", what, count: n, note: `Moved from ${src.t.name}${extra}`, extra: { move: "in", moveTank: src.t.id, ...fry }, ...date }, { ...o, now: now + 1 });
    if (!inn.result.ok) return bad(inn.result.error);
    const note = [out.result.note && `${src.t.name}: ${out.result.note}`, inn.result.note && `${dst.t.name}: ${inn.result.note}`].filter(Boolean).join(" · ");
    return { result: { ok: true, ids: [out.result.id, inn.result.id], summary: `Moved ${n} ${what} to ${dst.t.name}`, ...(note ? { note } : {}) }, ops: out.ops.concat(inn.ops) };
  }

  // ---------- deletes (sync contract: every delete leaves a marker) ----------
  function removeRecord(lists, list, uid, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now();
    const it = items(lists, list).find((x) => x.uid === uid);
    if (!it) return { result: { ok: false, error: "That item is already gone" }, ops: [] };
    const ops = [{ op: "remove", list, uid }];
    const id = (parse(it.description) || {}).id;
    if (id && list !== "deleted") ops.push({ op: "add", list: "deleted", summary: String(id), description: JSON.stringify({ id: String(id), list, deleted: now, summary: it.summary, v: DATA_VERSION }) });
    return { result: { ok: true, summary: `Deleted ${it.summary}` }, ops };
  }

  // the other half of a Move (fish_move writes a Loss marked move "out" and an Added marked move "in", 1 ms apart): the
  // opposite half between the same two tanks, same animal, count and date (nearest in time); else, for halves an older build
  // let one edit split, the one logged with it (1 ms apart). logItems: todo items; selfUid: the entry's own item.
  function movePartner(logItems, d, selfUid) {
    if (!isObj(d) || !(d.move === "out" || d.move === "in") || !given(d.moveTank)) return null;
    const want = d.move === "out" ? "in" : "out", ts = Number(d.ts) || 0;
    const c = (Array.isArray(logItems) ? logItems : []).filter((x) => x && x.uid !== selfUid).map((x) => ({ x, o: parse(x.description) }))
      .filter(({ o }) => o && o.move === want && str(o.moveTank) === str(d.tankId) && str(o.tankId) === str(d.moveTank) && (nameKey(o.what) === nameKey(d.what) || lkey(o.what) === lkey(d.what)) && str(o.id) !== str(d.id));
    const dist = (p) => Math.abs((Number(p.o.ts) || 0) - ts);
    const strict = c.filter(({ o }) => str(o.count) === str(d.count) && str(o.date) === str(d.date)).sort((p, q) => dist(p) - dist(q));
    if (strict.length) return strict[0].x;
    const near = ts > 0 ? c.filter((p) => dist(p) <= 1) : [];
    return near.length === 1 ? near[0].x : null;
  }
  // ops applied to a copy of the lists (to work out a second change on top of a first, for one save)
  const withOps = (lists, ops) => {
    const out = { ...lists };
    for (const op of ops) {
      const l = items(out, op.list).slice();
      if (op.op === "update") { const k = l.findIndex((x) => x.uid === op.uid); if (k >= 0) l[k] = { ...l[k], description: op.description, ...(given(op.rename) ? { summary: op.rename } : {}) }; }
      else if (op.op === "remove") { const k = l.findIndex((x) => x.uid === op.uid); if (k >= 0) l.splice(k, 1); }
      else if (op.op === "add") l.push({ uid: "", summary: op.summary, description: op.description });
      out[op.list] = l;
    }
    return out;
  };

  // ---------- Edit Entry (app + dashboard): change a log entry, then recount the livestock rows it was and now is on ----------
  // args: {id, changes: {field: value, null = remove}, summary?}
  // One half of a Move: a new count or date goes to both halves in one save (both tanks recounted); its tank, type or animal
  // can't be changed (delete the move and move again). A half whose other half is missing is edited alone (result.lone).
  // Edit Entry giving an Added / Count another animal (or tank): which row it then counts on. The choices: rename the row
  // this entry made (it keeps its id, photos and history: "Delhezi" was really "Endlicher's Bichir"), a new row of the new
  // name, or an existing row of the tank (only ever picked by hand, or by its exact name: a merely similar name such as
  // "Bichir (Fettuccine)" for "Endlicher's Bichir" never takes it). args {id, what, tankId, type?}.
  // → {show, from (the row it is on now, same tank only), made, opts: [[value, label]], def}; value "rename", "new" or a row name.
  // A row "made" by the entry: its fx says so, or (an old / voice entry with no fx) no other entry counts on that row and
  // the row has exactly what the entry put there.
  function editRowInfo(lists, args = {}) {
    const a = args || {}, none = { show: false, from: null, made: false, opts: [], def: null };
    const it = items(lists, "log").find((x) => given(a.id) && str((parse(x.description) || {}).id) === str(a.id));
    const e = it ? parse(it.description) || {} : null;
    const type = given(a.type) ? str(a.type) : e && e.type, what = cleanName(a.what);
    if (!e || !(type === "added" || type === "count") || !LIVE_TYPES.includes(e.type) || !what) return none;
    const oldTid = isObj(e.fx) && given(e.fx.tank) ? e.fx.tank : e.tankId, tid = given(a.tankId) ? a.tankId : e.tankId;
    if (!given(tid) || (what === str(e.what) && str(tid) === str(e.tankId))) return none;
    const ti = items(lists, "tanks").find((x) => str((parse(x.description) || {}).id) === str(tid)); if (!ti) return none;
    const t = parse(ti.description) || {}, ls = (Array.isArray(t.livestock) ? t.livestock : []).filter(isObj);
    const same = given(oldTid) && str(oldTid) === str(tid), gone = Array.isArray(t.gone) && t.gone.includes(str(e.id));
    const others = items(lists, "log").filter((x) => x !== it).map((x) => parse(x.description)).filter(isObj);
    const from = same && !gone ? rowOf(e, ls) : null, row = from ? ls.find((x) => str(x.name) === from) : null;
    const made = !!row && madeBy(e, t, row, others);
    // other entries counting on that row: a rename would rename it for them too, so it is only picked by hand, with a warning
    const n2 = made ? rowLog(others, t, from).length : 0;
    const ex = rowIndex(ls, what), exact = ex >= 0 ? str(ls[ex].name) : null;
    const opts = [];
    const shown = titleName(what); // (as it will be saved)
    if (made && (!exact || exact === from)) opts.push(["rename", n2 ? `Rename This Row To ${shown} · Also Renames ${n2} Other ${n2 === 1 ? "Entry's" : "Entries'"} Row` : `Rename This Row To ${shown}`]);
    if (!exact) opts.push(["new", `New Row: ${shown}`]);
    if (row) opts.push([from, `Keep On ${from}`]);
    for (const x of ls) if (str(x.name) !== from) opts.push([str(x.name), `Add To ${str(x.name)}`]);
    const def = exact && exact !== from ? exact : made && !n2 ? "rename" : made ? from : exact || "new";
    return { show: true, from, made: made && !n2, opts, def };
  }
  const madeBy = (e, t, row, others) => {
    if (isObj(e.fx) && e.fx.made) return true;
    if (isObj(e.fx) && given(e.fx.row)) return false; // it was counted onto a row that was there already
    if (rowLog(others, t, str(row.name)).length) return false;
    const n = countOf(row.count);
    return n !== null && given(e.count) && n === toInt(e.count);
  };
  function fishEdit(lists, args = {}, opts = {}) {
    const a = args || {};
    const it = items(lists, "log").find((x) => given(a.id) && str((parse(x.description) || {}).id) === str(a.id));
    const e = it ? parse(it.description) || {} : null;
    if (!e || !(e.move === "out" || e.move === "in")) return editOne(lists, args, opts);
    const ch = isObj(a.changes) ? a.changes : {};
    const has = (k) => Object.prototype.hasOwnProperty.call(ch, k);
    const diff = (k) => has(k) && str(ch[k]) !== str(e[k]);
    if (diff("tankId") || diff("type") || diff("move") || diff("moveTank") || (has("what") && nameKey(ch.what) !== nameKey(e.what)))
      return { result: { ok: false, error: "⚠️ A Move's Tank, Type Or Animal Can't Be Changed: Delete The Move And Move Again" }, ops: [] };
    if (!diff("count") && !diff("date")) return editOne(lists, args, opts);
    const p = movePartner(items(lists, "log"), e, it.uid);
    if (!p) { const r = editOne(lists, args, opts); return r.result.ok ? { ...r, result: { ...r.result, lone: true } } : r; }
    const r1 = editOne(lists, args, opts);
    if (!r1.result.ok) return r1;
    const pd = parse(p.description) || {}, pch = {};
    for (const k of ["count", "date"]) if (diff(k)) pch[k] = ch[k];
    if (diff("date") && has("sortKey") && Number.isFinite(+ch.sortKey)) pch.sortKey = +ch.sortKey; // both halves sort on the new day
    // its summary as written, with the new date and count
    const parts = str(p.summary).split(" · ");
    if (diff("date") && parts[0] === str(pd.date)) parts[0] = str(ch.date);
    if (diff("count")) { for (let k = parts.length - 1; k >= 3; k--) if (parts[k] === str(pd.count)) { parts[k] = str(toInt(ch.count)); break; } }
    const r2 = editOne(withOps(lists, r1.ops), { id: pd.id, changes: pch, summary: parts.join(" · ") }, opts);
    if (!r2.result.ok) return r2;
    // one save: a later update of the same record replaces an earlier one
    const all = r1.ops.concat(r2.ops), ops = all.filter((op, k) => !(op.op === "update" && all.slice(k + 1).some((q) => q.op === "update" && q.list === op.list && q.uid === op.uid)));
    return { result: { ...r1.result, partner: pd.id, partnerTank: pd.tankId }, ops };
  }
  function editOne(lists, args = {}, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now();
    const a = args || {};
    const it = items(lists, "log").find((x) => given(a.id) && str((parse(x.description) || {}).id) === str(a.id));
    if (!it) return { result: { ok: false, error: "That entry is already gone" }, ops: [] };
    const e = parse(it.description) || {};
    let ch = isObj(a.changes) ? a.changes : {};
    // a livestock name is saved capitalized (titleName), as when logged
    if (Object.prototype.hasOwnProperty.call(ch, "what") && str(ch.what).trim()) {
      const ty = str(ch.type || e.type), cat = str(ch.cat || e.cat).toLowerCase().trim();
      const animal = ty === "sale" ? given(e.row) || given(e.rid) || (isObj(e.fx) && given(e.fx.row)) || LIVE_CATS.includes(cat) : ty === "expense" ? LIVE_CATS.includes(cat) : NAME_TYPES.includes(ty);
      if (animal) ch = { ...ch, what: titleName(ch.what) };
    }
    const e2 = { ...e, ...ch, id: e.id, updated: now, v: e.v || DATA_VERSION };
    for (const k of Object.keys(e2)) if (e2[k] === null && k !== "tankId") delete e2[k];
    if (Object.prototype.hasOwnProperty.call(ch, "date") && !validDate(str(e2.date))) return { result: { ok: false, error: `⚠️ Not A Real Date: ${str(e2.date)}` }, ops: [] };
    const live = LIVE_TYPES.includes(e.type) || LIVE_TYPES.includes(e2.type);
    const oldTid = isObj(e.fx) && given(e.fx.tank) ? e.fx.tank : e.tankId;
    let retarget = false, wake = false, pick = null;
    if (live) {
      const moved = Object.prototype.hasOwnProperty.call(ch, "tankId") && str(ch.tankId) !== str(e.tankId);
      retarget = moved || (Object.prototype.hasOwnProperty.call(ch, "what") && str(ch.what) !== str(e.what));
      // an entry that counted on no row because it changed no number (no count, a Loss of 0, or another type such as a Note)
      // and now does: it counts as if it were logged now with these values (by name; an Added / Count with no row starts one)
      wake = !retarget && counts(e2) && !counts(e);
      // into "keep" (a rename in Money): only the entry's name changes; it stays on the row it counts on (none: just saved)
      if (str(a.into) === "keep" && retarget && !moved) { retarget = false; pick = { mode: "keep" }; }
      // an Added / Count given another animal or tank: the row it goes to (args.into, else the same default Edit Entry shows)
      else if (retarget && (e2.type === "added" || e2.type === "count") && given(e2.what)) {
        const info = editRowInfo(lists, { id: e.id, what: e2.what, tankId: e2.tankId, type: e2.type });
        if (info.show) {
          const v = given(a.into) ? str(a.into) : info.def;
          if (!info.opts.some(([k]) => k === v)) return { result: { ok: false, error: v === "new" || v === "rename" ? `⚠️ ${str(e2.what)} Is Already A Row: Choose It Under Row` : `⚠️ No ${v} Row To Add To` }, ops: [] };
          pick = v === "rename" ? { mode: "rename", from: info.from } : v === "new" ? { mode: "new", from: info.from } : { mode: "row", name: v, from: info.from };
          if (pick.mode === "rename") retarget = false; // the entry stays on its row; the row takes the new name
        }
      }
      if (moved) e2.fx = given(e2.tankId) ? { tank: e2.tankId } : {};
      else if (wake) e2.fx = given(e2.tankId) ? { tank: e2.tankId } : {};
      if (retarget || wake) { delete e2.row; delete e2.rid; if (isObj(e2.fx)) { e2.fx = { ...e2.fx }; delete e2.fx.row; delete e2.fx.made; delete e2.fx.to; delete e2.fx.from; } }
      // a livestock entry made another type (a Note): it no longer belongs to any row, and its old undo data goes with it,
      // so deleting it later changes no row
      if (!LIVE_TYPES.includes(e2.type)) {
        delete e2.row; delete e2.rid;
        if (FX_TYPES.includes(e2.type)) e2.fx = given(oldTid) ? { tank: oldTid } : {}; else delete e2.fx;
      }
    }
    const ops = [{ op: "update", list: "log", uid: it.uid, ...(given(a.summary) ? { rename: str(a.summary) } : {}), description: "" }];
    // a Filter Clean given another date, piece, tank or type: the gear's "last" dates follow, as if the old clean were deleted
    // (fish_log_remove) and the new one logged (fish_log): the gear it named goes back to its newest other clean, and the gear
    // it names now takes its date (never moved back by an older clean)
    const chg = (k) => Object.prototype.hasOwnProperty.call(ch, k) && str(ch[k]) !== str(e[k]);
    if (!live && (e.type === "filter" || e2.type === "filter") && ["date", "what", "tankId", "type"].some(chg)) {
      const tankItems = items(lists, "tanks"), touched = new Map(); // tank id -> {ti, t0, t}
      const tankOf = (tid) => {
        if (!given(tid)) return null;
        if (touched.has(str(tid))) return touched.get(str(tid));
        const ti = tankItems.find((x) => str((parse(x.description) || {}).id) === str(tid)); if (!ti) return null;
        const t0 = parse(ti.description), rec = { ti, t0, t: t0 }; touched.set(str(tid), rec); return rec;
      };
      const others = items(lists, "log").filter((x) => x !== it).map((x) => parse(x.description)).filter(isObj);
      let logsNow = others;
      if (e.type === "filter" && isObj(e.fx) && isObj(e.fx.gear)) {
        const r = tankOf(e.fx.tank);
        if (r) {
          r.t = revertInfo(r.t, e, others).tank;
          const n0 = ops.length; laterFixups(lists, it, e, str(r.t.id), null, ops, now);
          const fixed = new Map(ops.slice(n0).map((op) => [op.uid, parse(op.description)]));
          logsNow = items(lists, "log").filter((x) => x !== it).map((x) => fixed.get(x.uid) || parse(x.description)).filter(isObj);
        }
      }
      if (FX_TYPES.includes(e2.type)) e2.fx = given(e2.tankId) ? { tank: e2.tankId } : {}; else delete e2.fx;
      if (e2.type === "filter") {
        const r = tankOf(e2.tankId);
        if (r) {
          const { tank: nt, fx } = tankEffect(r.t, "filter", str(e2.what).toLowerCase().trim(), 0, str(e2.date), e2.what, false, false);
          if (fx && fx.gear) { lateCleanBefore(fx, r.t, logsNow, str(e2.date)); e2.fx = { ...fx, tank: r.t.id }; }
          r.t = nt;
        }
      }
      for (const r of touched.values()) if (!same(r.t, r.t0)) ops.push({ op: "update", list: "tanks", uid: r.ti.uid, description: JSON.stringify(stamp(fieldStamp(r.t0, r.t, now), now)) });
    }
    let renamed = null, madeGone = null;
    if (live) {
      const tankItems = items(lists, "tanks");
      const others = items(lists, "log").filter((x) => x !== it).map((x) => parse(x.description)).filter(isObj);
      const newLogs = others.concat([e2]);
      const newTid = isObj(e2.fx) && given(e2.fx.tank) ? e2.fx.tank : e2.tankId;
      for (const tid of [...new Set([oldTid, newTid].filter(given).map(String))]) {
        const ti = tankItems.find((x) => str((parse(x.description) || {}).id) === tid); if (!ti) continue;
        let t = parse(ti.description); let ls = Array.isArray(t.livestock) ? t.livestock : [];
        const ls0 = ls;
        if (pick && pick.mode === "rename" && tid === str(oldTid)) {
          // the row this entry made takes the new name (its id, photos and the rest stay; the old name is kept in base.names)
          const row0 = ls.find((x) => isObj(x) && str(x.name) === pick.from);
          if (row0) {
            const b = ensureBase(row0, t, others.concat([e]), now), to = str(e2.what);
            const base = { ...b, names: [...new Set([...(Array.isArray(b.names) ? b.names : []), pick.from])].filter((nm) => nm !== to) };
            ls = ls.map((x) => (x === row0 ? { ...x, name: to, base } : x)); t = { ...t, livestock: ls };
            e2.row = to; e2.rid = base.rid; renamed = { from: pick.from, to };
          }
        }
        const ungone = retarget && Array.isArray(t.gone) && t.gone.includes(str(e.id));
        if (ungone) t = { ...t, gone: t.gone.filter((x) => x !== str(e.id)) };
        const names = new Set();
        if (onTank(e, t.id)) { const r = rowOf(e, ls); if (r && ls.some((x) => isObj(x) && str(x.name) === r)) names.add(r); }
        let nls = ls;
        // an entry of a row since removed (what and tank unchanged): only the entry changes, the row stays gone
        // (an entry of a removed row stays on none even when edited into one that counts: only a new animal or tank moves it)
        const inGone = !retarget && Array.isArray(t.gone) && t.gone.includes(str(e2.id)), wk = wake && !inGone;
        const orphan = given(e2.rid) ? !ls.some((x) => ridOf(x) === str(e2.rid)) : inGone && (wake || !ls.some((x) => isObj(x) && str(x.name) === rowOf(e2, ls)));
        if (onTank(e2, t.id) && LIVE_TYPES.includes(e2.type) && !orphan) {
          // a new animal / tank: by name, not by an old claim; otherwise the row the entry was on (a type-only edit keeps it there)
          let r = retarget || wk ? rowOf({ ...e2, id: undefined, fx: undefined, source: undefined, rid: undefined, row: undefined }, ls) : names.size ? [...names][0] : rowOf(e2, ls);
          if (pick && pick.mode === "row") r = pick.name; else if (pick && pick.mode === "new") r = null;
          if (pick && pick.mode === "keep" && !names.size) continue; // on no row before the rename: on none after it
          if (!r || !ls.some((x) => isObj(x) && str(x.name) === r)) {
            // woken (now counted) with no row of its name: as logging it would, an Added / Count starts its row, anything else
            // is just saved
            if (wk && !(e2.type === "added" || e2.type === "count")) continue;
            // now an animal this tank doesn't have: Added / Count start its row (as logging it would); a Loss, Sale or Birth can't
            // an old entry no row matches, its animal and tank unchanged: just saved (a row is only started when the edit gives
            // it a new animal or tank, never brought back or made up from an old entry)
            if (!retarget && !wk && names.size === 0) continue;
            if (!(e2.type === "added" || e2.type === "count") || !given(e2.what)) return { result: { ok: false, error: `No ${str(e2.what) || "Such Animals"} In ${str(t.name)}` }, ops: [] };
            r = str(e2.what);
            nls = nls.concat([{ name: r, count: null, base: newNot(others, t, r, { rid: madeRid(t, r, e2.id), n: null, ids: [], not: sameNameIds(others, t, r, null), made: true }) }]);
          }
          names.add(r); e2.row = r;
          // it carries its new row's id from the start, so the row it left (recounted first) can't take it back by an old name
          // (a renamed row keeps its old names: the entry is still "Guppies" while the new Guppies row skips it until its pass)
          const tr = nls.find((x) => isObj(x) && str(x.name) === r);
          if (!given(e2.rid) && ridOf(tr)) e2.rid = ridOf(tr);
        }
        for (const name of names) {
          const row = nls.find((x) => isObj(x) && str(x.name) === name); if (!row) continue;
          const was = rowOf(e, ls) === name && onTank(e, t.id);
          let base = ensureBase(row, t, was ? others.concat([e]) : others, now), keepFrozen = false;
          if (was && Array.isArray(base.ids) && base.ids.includes(str(e.id))) {
            // a later Count of the row set the number: what the entry did before it doesn't change it (and an entry still
            // dated before that Count stays frozen, with its new values)
            const rest = rowLog(others, t, name), cs = rest.filter((o) => o.type === "count" && byWhen(o, e) > 0);
            keepFrozen = !retarget && cs.some((c) => byWhen(c, e2) > 0) && onTank(e2, t.id) && LIVE_TYPES.includes(e2.type);
            if (keepFrozen) base = { ...base, ...(isObj(base.eff) ? { eff: { ...base.eff, [str(e.id)]: e2.type === "count" ? null : effOf(e2) } } : {}), ...(isObj(base.sig) ? { sig: { ...base.sig, [str(e.id)]: sigOf(e2) } } : {}) };
            else base = unfreeze(base, e, cs.length > 0);
          }
          // the row the entry left lets go of it
          if (retarget && e2.row !== name && Array.isArray(base.own) && base.own.includes(str(e.id))) base = { ...base, own: base.own.filter((x) => x !== str(e.id)) };
          if (e2.row === name && base.rid) e2.rid = base.rid;
          // the row it now belongs to counts it (a new row of that name had skipped it as the removed row's history)
          if ((retarget || wk) && e2.row === name && Array.isArray(base.not) && base.not.includes(str(e.id))) base = { ...base, not: base.not.filter((x) => x !== str(e.id)) };
          const rl = rowLog(newLogs, { ...t, livestock: nls.map((x) => (x === row ? { ...x, base } : x)) }, name);
          // the edited Loss / Sale must still have had enough animals at its (new) date, as when it was logged
          if (!keepFrozen && e2.row === name && (e2.type === "loss" || e2.type === "sale") && given(e2.count) && rl.includes(e2)) {
            const txt = textOn(row, base, rl, e2, opts.tz); // "lots" that day: nothing to check against
            const r0 = txt ? null : replayCount(base, rl, e2), at0 = r0 === null && base.made && !txt ? 0 : r0;
            if (at0 !== null && at0 < toInt(e2.count)) return { result: { ok: false, error: `Only ${at0} ${name} On ${str(e2.date)}` }, ops: [] };
          }
          // an edited Added / Birth (fewer, another tank or date, another type): the Losses, Sales and Move Outs after it must
          // still have had enough animals, as when they were logged (one already short before this edit isn't held against it)
          if (!keepFrozen && (e.type === "added" || e.type === "birth")) {
            const shortOf = (b, list) => list.filter((o) => o !== e2 && (o.type === "loss" || o.type === "sale") && given(o.count) && !textOn(row, b, list, o, opts.tz)).sort(byWhen)
              .map((o) => { const r0 = replayCount(b, list, o), at = r0 === null && b.made ? 0 : r0; return at !== null && at < toInt(o.count) ? { o, at } : null; }).filter(Boolean);
            const row0 = ls.find((x) => isObj(x) && str(x.name) === name);
            const was0 = new Set();
            if (row0) {
              const logs0 = others.concat([e]), b0 = ensureBase(row0, t, logs0, now);
              for (const { o } of shortOf(b0, rowLog(logs0, { ...t, livestock: ls.map((x) => (x === row0 ? { ...x, base: b0 } : x)) }, name))) was0.add(str(o.id));
            }
            const hit = shortOf(base, rl).find(({ o }) => !was0.has(str(o.id)));
            if (hit) return { result: { ok: false, error: `Only ${hit.at} ${name} On ${str(hit.o.date)} For The Later ${hit.o.move === "out" ? "Moved Out" : LABEL[hit.o.type]} Of ${toInt(hit.o.count)}` }, ops: [] };
          }
          const live = rl.filter((o) => !(Array.isArray(base.ids) && base.ids.includes(str(o.id))));
          // a row its entries made, none left: it goes (also an older row this very entry made, moved to another row)
          if ((base.made || (pick && pick.mode !== "rename" && pick.from === name && e2.row !== name && madeBy(e, t, ls.find((x) => isObj(x) && str(x.name) === name) || row, others))) && !live.length && !base.text) { nls = nls.filter((x) => x !== row); if (e2.row !== name) madeGone = name; continue; }
          const n = replayCount(base, rl);
          nls = nls.map((x) => (x === row ? { ...x, count: keepCount(x, n, rl, base), base } : x));
        }
        if (!same(nls, ls0) || ungone) ops.push({ op: "update", list: "tanks", uid: ti.uid, description: JSON.stringify(stamp({ ...t, livestock: nls }, now)) });
      }
    }
    ops[0].description = JSON.stringify(e2);
    // what happened to the rows, said as it is ("Renamed Row Delhezi → Endlicher's Bichir", "Moved 1 From A To B")
    let did = "";
    if (renamed) did = `Renamed Row ${renamed.from} → ${renamed.to}`;
    // kept on its row under another name: the toast says which row it counts on ("Row Kept As Neon Tetra")
    else if (pick && pick.mode === "row" && pick.from && e2.row === pick.from && str(e2.what) !== pick.from) did = `Row Kept As ${pick.from}`;
    else if (pick && pick.from && e2.row && e2.row !== pick.from) did = `${e2.type === "count" ? "Count" : `Moved ${toInt(e2.count)}`} From ${pick.from} To ${pick.mode === "new" ? "New Row " : ""}${e2.row}${madeGone === pick.from ? ` · ${pick.from} Row Removed` : ""}`;
    return { result: { ok: true, summary: given(a.summary) ? str(a.summary) : it.summary, id: e.id, ...(did ? { did } : {}) }, ops };
  }

  // ---------- recount (after a sync): every row with a baseline, from its log; only tanks whose numbers change are written ----------
  // args.rows: [{tank, row}] the phone's rows before the sync. A row there whose base the sync lost (an older tank record
  // won) gets it back; a row whose entries are here but the row isn't (made on one side, the other side's tank won) comes
  // back, unless it was removed on purpose (tank.gone).
  function fishRecount(lists, args = {}, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now();
    const a = args || {}, ops = [], changed = [], notes = [], said = new Set(); // said: rows a note already names
    const logs = items(lists, "log").map((x) => parse(x.description)).filter(isObj);
    const byTank = new Map();
    for (const o of logs) {
      if (!LIVE_TYPES.includes(o.type)) continue;
      const k = isObj(o.fx) ? (given(o.fx.tank) ? o.fx.tank : undefined) : o.tankId;
      if (isObj(o.fx) && !given(o.fx.tank)) continue;
      const g = byTank.get(k); if (g) g.push(o); else byTank.set(k, [o]);
    }
    for (const ti of items(lists, "tanks")) {
      const t = parse(ti.description); if (!isObj(t) || (given(a.tank) && str(t.id) !== str(a.tank))) continue;
      const ls0 = Array.isArray(t.livestock) ? t.livestock : [], tname = str(t.name || ti.summary);
      const mine = (Array.isArray(a.rows) ? a.rows : []).filter((x) => isObj(x) && isObj(x.row) && str(x.tank) === str(t.id)).map((x) => x.row);
      // rows removed on the phone (args.gone: {tank: [...]}) whose removal the sync lost (the other side's tank record won)
      const phoneGone = isObj(a.gone) && Array.isArray(a.gone[t.id]) ? a.gone[t.id].map(String) : [];
      const gone = new Set([...(Array.isArray(t.gone) ? t.gone.map(String) : []), ...phoneGone]);
      // (the phone's removal times only for rows it had removed, and the later time when both have one: a time left over
      // from an earlier removal that was undone would judge a newer removal by it, and two phones would undo each other)
      const goneAt = { ...(isObj(t.goneAt) ? t.goneAt : {}) }, pAt = isObj(a.goneAt) && isObj(a.goneAt[t.id]) ? a.goneAt[t.id] : {};
      for (const r of phoneGone) if (Object.prototype.hasOwnProperty.call(pAt, r) && !(Number(goneAt[r]) >= Number(pAt[r]))) goneAt[r] = pAt[r];
      const rid0 = (x) => ridOf(x) || stableRid(t, x.name); // a row without a base: the id it will get
      const live = (o) => LIVE_TYPES.includes(o.type) && onTank(o, t.id);
      const tl = byTank.get(t.id) || []; // this tank's live entries (grouped once for all tanks; every use below only looks at those)
      const ofRow = (o, x, r) => (given(o.rid) ? str(o.rid) === r : rowOf(o, [x]) === str(x.name));
      let ls = ls0.filter(isObj);
      // 1. a removal the sync lost is applied again, unless the row has entries since (logged on the other side after it):
      //    then it stays, counted from those alone
      ls = ls.flatMap((x) => {
        const r = rid0(x);
        if (!gone.has(r)) return [x];
        const at = Number(goneAt[r]) || 0;
        const since = tl.filter((o) => live(o) && !gone.has(str(o.id)) && ofRow(o, x, r) && (Number(o.ts) || 0) > at);
        if (!since.some((o) => o.type === "added" || o.type === "count")) { notes.push(`Removed ${str(x.name)} In ${tname}`); said.add(str(x.name)); return []; }
        gone.delete(r);
        // (a new row of that name was added there meanwhile: this one gets the next free "Name 2")
        let nm = str(x.name);
        for (let k = 2; ls0.some((z) => isObj(z) && z !== x && str(z.name) === nm); k++) nm = `${str(x.name)} ${k}`;
        notes.push(`Kept ${nm} In ${tname} (Logged Since It Was Removed)`); said.add(nm);
        return [{ ...x, name: nm, count: null, base: { rid: r, n: null, ids: [], not: tl.filter((o) => live(o) && ofRow(o, x, r) && (gone.has(str(o.id)) || (Number(o.ts) || 0) <= at)).map((o) => str(o.id)), made: true } }];
      });
      // 2. the phone's copy of the same row (same id): a base the sync lost comes back, and so does a rename the sync lost
      //    (the phone's name, when it renamed from this one), unless that would give two rows one name
      ls = ls.map((x) => {
        const m = mine.find((y) => isObj(y.base) && ridOf(y) === rid0(x));
        if (!m) return x;
        // (not when the sync's copy was itself renamed from the phone's name: both renamed, one into the other's name, and
        // the sync's record won; putting the phone's name back would make each device undo the other on every sync)
        const renamed = str(m.name) !== str(x.name) && Array.isArray(m.base.names) && m.base.names.some((nm) => nameKey(nm) === nameKey(x.name))
          && !(isObj(x.base) && Array.isArray(x.base.names) && x.base.names.some((nm) => nameKey(nm) === nameKey(m.name)));
        const base = isObj(x.base) ? (renamed ? { ...x.base, names: [...new Set([...(Array.isArray(x.base.names) ? x.base.names : []), ...m.base.names])].filter((nm) => nm !== str(m.name)) } : x.base) : m.base;
        return renamed ? { ...x, name: str(m.name), base, from: str(x.name) } : { ...x, base };
      });
      // (names compared as Edit Tank does, ignoring case and plurals; a name kept that is itself taken by then gets the next
      // free "Name 2", so no two rows ever share a name)
      ls = ls.reduce((done, x, k) => {
        if (!given(x.from)) return done.concat([x]);
        const { from, ...y } = x;
        const others = done.concat(ls.slice(k + 1)).filter(isObj).map((z) => lkey(z.name)), taken = (nm) => others.includes(lkey(nm));
        if (!taken(x.name)) { notes.push(`Renamed ${from} To ${str(x.name)} In ${tname}`); said.add(str(x.name)); return done.concat([y]); }
        let nm = from;
        for (let n = 2; taken(nm); n++) nm = `${from} ${n}`;
        // (the old name itself taken too: the row gets a new name, so say it was renamed, from the name it was being given)
        notes.push(nm === from ? `Kept The Name ${nm} In ${tname}: ${str(x.name)} Is Taken` : `Renamed ${str(x.name)} To ${nm} In ${tname}: ${str(x.name)} And ${from} Are Taken`); said.add(nm); said.add(str(x.name));
        return done.concat([{ ...y, name: nm }]);
      }, []);
      // 3. a row without a base whose id other entries already carry (touched on the other side, whose tank record lost):
      //    its baseline now, from the number it has without those entries
      ls = ls.map((x) => {
        if (isObj(x.base)) return x;
        const r = stableRid(t, x.name);
        if (gone.has(r) || !tl.some((o) => live(o) && str(o.rid) === r)) return x;
        return { ...x, base: { ...ensureBase(x, { ...t, gone: [...gone], livestock: ls }, tl, now, r, true), rid: r } };
      });
      // 4. entries whose row (by id) is missing: the row comes back (the phone's copy if it has one)
      //    (a row removed here comes back too when the other side logged an Added or a Count on it after the removal: counted
      //    from those entries alone)
      const lost = {}, after = (o) => given(o.rid) && gone.has(str(o.rid)) && (Number(o.ts) || 0) > (Number(goneAt[str(o.rid)]) || Infinity);
      for (const o of tl) if (live(o) && given(o.rid) && (!gone.has(str(o.rid)) || after(o)) && !gone.has(str(o.id)) && !ls.some((x) => ridOf(x) === str(o.rid))) (lost[str(o.rid)] = lost[str(o.rid)] || []).push(o);
      for (const rid of Object.keys(lost)) if (gone.has(rid) && !lost[rid].some((o) => o.type === "added" || o.type === "count")) delete lost[rid];
      for (const rid of Object.keys(lost)) {
        if (gone.has(rid)) {
          const g0 = Number(goneAt[rid]) || 0, first = lost[rid].slice().sort(byWhen)[0];
          let name = str(first.row || first.what || "Animals");
          for (let k = 2; ls.some((x) => isObj(x) && str(x.name) === name); k++) name = `${str(first.row || first.what)} ${k}`;
          ls = ls.concat([{ name, count: null, base: { rid, n: null, ids: [], not: tl.filter((o) => live(o) && str(o.rid) === rid && (Number(o.ts) || 0) <= g0).map((o) => str(o.id)), made: true } }]);
          gone.delete(rid); notes.push(`Kept ${name} In ${tname} (Logged Since It Was Removed)`); said.add(name);
          continue;
        }
        const m = mine.find((y) => ridOf(y) === rid), first = lost[rid].slice().sort(byWhen)[0];
        let name = m ? str(m.name) : str(first.row || first.what || "Animals");
        for (let k = 2; ls.some((x) => isObj(x) && str(x.name) === name); k++) name = `${m ? str(m.name) : str(first.row || first.what)} ${k}`;
        ls = ls.concat([m ? { ...m, name } : { name, count: null, base: { rid, n: null, ids: [], made: true } }]);
        gone.delete(rid);
        notes.push(`Brought Back ${name} In ${tname}`); said.add(name);
      }
      // 5. entries counted into a baseline (frozen) that were deleted or changed since, on the other side: unfrozen as Edit
      //    Entry or Delete would (the old effect comes out; a changed one still on this row then counts as it is now, at its date)
      const byId = new Map(tl.map((o) => [str(o.id), o]));
      ls = ls.map((x) => {
        const b = x.base;
        if (!isObj(b) || !Array.isArray(b.ids) || !isObj(b.eff)) return x;
        const mineNow = new Set(rowLog(tl, { ...t, gone: [...gone], livestock: ls }, str(x.name)).map((o) => str(o.id)));
        let n = b.n, ids = b.ids.slice(), changedHere = false; const eff = { ...b.eff }, sig = isObj(b.sig) ? { ...b.sig } : null;
        // the row's Counts (live, or frozen and since deleted: from what they were): one after an entry set the number, so what
        // the entry did before it doesn't change it
        const rowEs = rowLog(tl, { ...t, gone: [...gone], livestock: ls }, str(x.name));
        const counts = rowEs.filter((o) => o.type === "count").map((o) => ({ id: str(o.id), date: str(o.date), ts: Number(o.ts) || 0 }));
        if (sig) for (const id of b.ids) if (!byId.get(str(id)) && String(sig[id]).split("|")[0] === "count") counts.push({ id: str(id), date: String(sig[id]).split("|")[2], ts: Infinity });
        const laterC = (id, o, upto) => {
          const d0 = sig && sig[id] !== undefined ? String(sig[id]).split("|")[2] : o ? str(o.date) : null, ts0 = o ? Number(o.ts) || 0 : Infinity;
          return d0 !== null && counts.some((c) => c.id !== str(id) && (c.date > d0 || (c.date === d0 && c.ts > ts0)) && (!upto || c.date > upto.date || (c.date === upto.date && c.ts > (Number(upto.ts) || 0))));
        };
        for (const id of b.ids) {
          const o = byId.get(str(id)), still = o && mineNow.has(str(id));
          const same0 = still && (sig && sig[id] !== undefined ? sigOf(o) === sig[id] : given(o.count) && (o.type === "count" ? null : effOf(o)) === eff[id]);
          if (same0) continue;
          const later = laterC(id, o, null);
          if (still && later && laterC(id, o, o)) { // changed, and still before that Count: stays frozen with its new values
            eff[id] = o.type === "count" ? null : effOf(o); if (sig) sig[id] = sigOf(o); changedHere = true; continue;
          }
          if (n !== null && n !== undefined && typeof eff[id] === "number" && !later) n = Math.max(0, countOf(n) - eff[id]);
          ids = ids.filter((z) => z !== id); delete eff[id]; if (sig) delete sig[id];
          changedHere = true;
        }
        if (!changedHere) return x;
        notes.push(`Recounted ${str(x.name)} In ${tname} (An Older Entry Changed On The Other Side)`); said.add(str(x.name));
        return { ...x, base: { ...b, n, ids, eff, ...(sig ? { sig } : {}) } };
      });
      const t1 = gone.size || Array.isArray(t.gone) ? { ...t, gone: [...gone], ...(Object.keys(goneAt).length ? { goneAt } : {}) } : t;
      let nls = ls;
      for (const row of ls) {
        if (!isObj(row) || !isObj(row.base)) continue; // never touched by these rules: as typed
        const rl = rowLog(tl, { ...t1, livestock: ls }, str(row.name)), base = row.base;
        const live = rl.filter((o) => !(Array.isArray(base.ids) && base.ids.includes(str(o.id))));
        if (base.made && !live.length && !base.text) { nls = nls.filter((x) => x !== row); continue; }
        const n = keepCount(row, replayCount(base, rl), rl, base);
        if (n !== row.count) {
          nls = nls.map((x) => (x === row ? { ...x, count: n } : x));
          const shown = (mine.find((y) => ridOf(y) && ridOf(y) === ridOf(row)) || row).count;
          const from = countOf(shown) !== countOf(n) ? shown : row.count;
          if (!said.has(str(row.name)) && n !== null && countOf(n) !== countOf(row.count)) notes.push(`Recounted ${str(row.name)} In ${tname}: ${countOf(from) === null ? (str(from) || "?") : countOf(from)} → ${n}`);
        }
      }
      if (!same(nls, ls0) || !same(t1.gone, t.gone)) { ops.push({ op: "update", list: "tanks", uid: ti.uid, description: JSON.stringify(stamp({ ...t1, livestock: nls }, now)) }); changed.push(str(t.name || ti.summary)); }
    }
    return { result: { ok: true, changed, notes, summary: changed.length ? `Recounted ${changed.join(", ")}` : "Nothing To Recount" }, ops };
  }

  // Several scripts as one change (app only; Log For Several Tanks): each is worked out on the lists as the ones before it
  // left them, and all their changes are saved together, once (a big log is written once, not once per tank; a save cut
  // off part-way undoes all of them). args.calls: [{ service, data }]. result.results: each call's own result, in order.
  // A call that fails changes nothing and the others go ahead, as when they run one at a time. A batch where a later call
  // would change an item an earlier one adds (it has no uid until saved) is refused with `oneByOne: true`: run them one
  // at a time instead.
  function fishBatch(lists, args = {}, opts = {}) {
    const calls = Array.isArray(args && args.calls) ? args.calls : [];
    if (!calls.length) return { result: { ok: false, error: "Nothing to log" }, ops: [] };
    const PEND = "\u0000pending-";
    let work = { ...lists }, n = 0;
    const ops = [], results = [];
    for (const c of calls) {
      const fn = c && c.service !== "fish_batch" ? SCRIPTS[c.service] : null;
      if (!fn) { results.push({ ok: false, error: `The app can't run ${c && c.service} yet` }); continue; }
      let r; try { r = fn(work, c.data || {}, opts); } catch (e) { results.push({ ok: false, error: e && e.message ? e.message : String(e) }); continue; }
      results.push(r.result);
      if (!r.result || !r.result.ok || !r.ops || !r.ops.length) continue;
      if (r.ops.some((op) => String(op.uid || "").startsWith(PEND))) return { result: { ok: false, oneByOne: true, error: "These have to be saved one at a time" }, ops: [] };
      // the change on the working copy, as Store.applyOps makes it (an added item gets a stand-in uid until it is saved)
      const next = { ...work }, own = {};
      const get = (name) => { if (!Array.isArray(next[name])) throw new Error(`Unknown list ${name}`); return own[name] || (own[name] = next[name] = next[name].slice()); };
      for (const op of r.ops) {
        const arr = get(op.list);
        if (op.op === "add") arr.push({ uid: PEND + ++n, summary: op.summary, status: op.status === "completed" ? "completed" : "needs_action", description: op.description == null ? "" : String(op.description) });
        else { const i = arr.findIndex((x) => x.uid === op.uid); if (i < 0) continue; if (op.op === "remove") arr.splice(i, 1); else arr[i] = { ...arr[i], ...(op.rename != null ? { summary: String(op.rename) } : {}), ...(op.description != null ? { description: String(op.description) } : {}), ...(op.status ? { status: op.status === "completed" ? "completed" : "needs_action" } : {}) }; }
      }
      work = next; ops.push(...r.ops);
    }
    const okN = results.filter((x) => x && x.ok).length;
    return { result: { ok: okN > 0, results, summary: `${okN} Of ${calls.length} Saved`, ...(okN ? {} : { error: (results.find((x) => x && x.error) || {}).error || "Nothing saved" }) }, ops };
  }

  const SCRIPTS = { fish_recount: fishRecount, fish_edit: fishEdit, fish_log: fishLog, fish_tank_update: fishTankUpdate, fish_log_remove: fishLogRemove, fish_move: fishMove, fish_batch: fishBatch };

  // Run a ported script against the phone Store: work out the changes, save them, return the script's result.
  // A failed save returns {ok:false, error} and leaves the phone data as it was.
  async function runScript(store, service, data, opts = {}) {
    const fn = SCRIPTS[service];
    if (!fn) return { ok: false, error: `The app can't run ${service} yet` };
    // a change that was cut off earlier is finished first, so this one is worked out from what is really saved
    try { if (typeof store.finishPending === "function") await store.finishPending(); } catch (e) { return { ok: false, error: `Couldn't save on this phone: ${e && e.message ? e.message : e}` }; }
    const { result, ops } = fn(store.lists, data, opts);
    if (!result.ok || !ops.length) return result;
    try { await store.applyOps(ops); } catch (e) { return { ok: false, error: `Couldn't save on this phone: ${e && e.message ? e.message : e}` }; }
    return result;
  }

  // (the app reads every entry's id once while the phone is idle after start, so its first save doesn't: store.js _warmSoon)
  const warmIds = (log) => { if (Array.isArray(log)) idTsAll(log); };
  return { warmIds, titleName, rowHistory, editRowInfo, stableRid, ridFor, movePartner, fishRecount, fishEdit, fishLog, fishTankUpdate, fishLogRemove, fishMove, fishBatch, removeRecord, runScript, applyToTank, tankEffect, revertOnTank, revertInfo, pickTank, rowIndex, moveIndex, validDate, cleanName, countOf, sortKeyFor, localDate, fmtG, fmtMoney, stamp, SCRIPTS, LIST_OF, LABEL, DATA_VERSION };
});
