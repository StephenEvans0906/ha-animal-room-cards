// Reptile Room rules in one place (Phase R10): a JavaScript copy of Home Assistant's script.reptile_log and
// script.reptile_update, so the Reptile card can work without the scripts (an app later, or card config `use_logic: true`)
// and both give the same records. Pure: it reads the lists it is given and returns what to write; it never writes.
// Keep it in step with the scripts (test/test210.js compares it with the copies in test/reptile-rig.js).
(function () {
  "use strict";
  const P = (s) => { try { const x = JSON.parse(s); return x && typeof x === "object" ? x : {}; } catch (e) { return {}; } };
  const LABELS = { blue: "In Blue", clean: "Cleaned", feed: "Fed", handle: "Handled", note: "Note", reading: "Temp / RH", refuse: "Refused", shed: "Shed", vet: "Vet", waste: "Waste", weight: "Weighed", expense: "Expense", sale: "Sale", med: "Medication", dose: "Dose Given", move: "Moved", pair: "Paired", clutch: "Clutch Laid", care: "Care", gear: "Gear" };
  const KEEP = ["id", "type", "date", "sortKey", "ts", "animalId", "source"];
  const title = (s) => String(s).replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const fmtG = (n) => String(+n); // Jinja prints a float as typed ("33.5", "400.0" → the script shows the number given)
  const dollars = (n) => String(+(+n).toFixed(6)); // '%g'
  const has = (v) => v != null && v !== "";
  // the Phoenix day of a time (the scripts run in Home Assistant's zone, UTC-7, no DST)
  // tz: minutes ahead of UTC (Phoenix -420, the scripts' zone, when not given; the phone app gives its own, so a day's
  // entries keep their order wherever the phone is: in London a 6 am and an 8 am entry no longer swap at 7 am)
  const PHX = -420, DAY = 86400000;
  const today = (now, tz = PHX) => new Date(now + tz * 60000).toISOString().slice(0, 10);
  // (the time of day there: an entry logged after 5 pm sorts after that morning's, fixed in the script 2026-12-23)
  const sortKeyOf = (d, ts, tz = PHX) => Date.parse(d + "T00:00:00Z") - tz * 60000 + ((((ts + tz * 60000) % DAY) + DAY) % DAY);
  const find = (animals, name) => {
    const n = String(name || "").toLowerCase().trim(); if (!n) return [];
    const ex = animals.filter((i) => String(i.summary).toLowerCase() === n);
    return ex.length ? ex : animals.filter((i) => String(i.summary).toLowerCase().startsWith(n));
  };
  // ---------- what reptile_log / reptile_update take (R6 #32, Stephen 26 Dec 2026: nothing typed may break a feature) ----------
  // The same rule as fishlogic.js readArg (D9): a value must read plainly as a number or the call is refused, naming the
  // field and the fix; money may start with "$", a percent end with "%", a comma before exactly three digits is thousands
  // ("1,250"), any other comma is refused, hex and exponents aren't numbers. Limits are the app's boxes. The YAML side:
  // docs/playbook/ha-prompt-2026-12-27-r6-corkbark.md.
  const ARG = { count: { whole: true, min: 0, max: 100000 }, count1: { whole: true, min: 1, max: 100000 }, money: { min: 0, max: 10000000, dec: 2 }, grams: { min: 0.01, max: 100000 }, tempF: { min: -40, max: 150, signed: true }, pct: { min: 0, max: 100 }, days: { whole: true, min: 0, max: 3650 }, days1: { whole: true, min: 1, max: 3650 }, course: { whole: true, min: 1, max: 365 }, dose: { min: 0.001, max: 1000 }, eggs: { whole: true, min: 0, max: 500 }, eggs1: { whole: true, min: 1, max: 500 }, minutes: { min: 1, max: 1440 }, months: { whole: true, min: 0, max: 120 } };
  const fmtN = (n) => n.toLocaleString("en-US");
  const fold = (v) => String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  // (R8 #16) a value one of a list, and text no longer than its box: the refusal, or null
  const oneOf = (v, l, label) => (l.includes(v) ? null : `${label} Must Be ${l.slice(0, -1).join(", ")} Or ${l[l.length - 1]}`);
  const tooLong = (v, max, label) => ((typeof v === "string" || typeof v === "number") && String(v).length <= max ? null : `${label} Can Be Up To ${fmtN(max)} Characters`);
  const readArg = (x, kind, label) => {
    const R = ARG[kind], range = `${label} Must Be ${fmtN(R.min)} To ${fmtN(R.max)}`;
    if (typeof x === "number") {
      if (!Number.isFinite(x)) return { err: `${label} Must Be A Number` };
      if (x < 0 && R.min >= 0) return { err: `${label} Can't Be Negative` };
      if (R.whole && !Number.isInteger(x)) return { err: `${label} Must Be A Whole Number` };
      if (x < R.min || x > R.max) return { err: range };
      return { v: x };
    }
    if (typeof x !== "string") return { err: `${label} Must Be A Number` };
    let s = x.trim(), neg = false;
    if (/^-/.test(s)) { if (!R.signed) return { err: `${label} Can't Be Negative` }; neg = true; s = s.replace(/^-\s*/, ""); }
    if (kind === "money") s = s.replace(/^\$\s*/, "");
    if (kind === "pct") s = s.replace(/\s*%$/, "");
    if (kind === "tempF") s = s.replace(/\s*°?\s*F$/i, "");
    if (/^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, "");
    else if (s.includes(",")) return { err: "Use A Period For Decimals (3.5)" };
    if (R.whole && /^\d+\.0+$/.test(s)) s = s.replace(/\.0+$/, "");
    if (R.whole ? !/^\d+$/.test(s) : !/^(\d+\.?\d*|\.\d+)$/.test(s)) return { err: `${label} Must Be A ${R.whole ? "Whole " : ""}Number` };
    if (R.dec != null && (s.split(".")[1] || "").length > R.dec) return { err: `${label} Can Have Up To ${R.dec} Decimals` };
    return readArg(neg ? -s : +s, kind, label);
  };
  const isObj = (v) => v != null && typeof v === "object" && !Array.isArray(v);
  const realDate = (s) => { if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const t = Date.parse(s + "T00:00:00Z"); return !isNaN(t) && new Date(t).toISOString().slice(0, 10) === s; };
  // the entry kinds the apps log (Corkbark, the Reptiles card and the scripts)
  const TYPES = ["feed", "refuse", "blue", "shed", "weight", "waste", "handle", "clean", "vet", "note", "reading", "freezer", "expense", "sale", "med", "dose", "move", "care", "gear", "bulb", "brum", "pair", "lock", "ovul", "preshed", "gravid", "clutch", "birth", "candle", "eggloss", "hatch"];
  // reptile_log's values, read and checked: { x } with the numbers as numbers, or { err }
  // R7: true / false read as such ("no", "false", 0 are false; "yes", "true", 1 are true); anything else refused
  const readBool = (v) => (typeof v === "boolean" ? v : v === 1 || v === 0 ? !!v : typeof v === "string" && /^(true|yes|y|on|1)$/i.test(v.trim()) ? true : typeof v === "string" && /^(false|no|n|off|0)$/i.test(v.trim()) ? false : null);
  const CARE_KEY = /^(mist|water|spot|substrate|dust|soak|own_[a-z0-9_]{1,40})$/;
  const addDaysIso = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
  // a clutch's eggs still incubating, from the log (rbreed.js eggCounts: Good after candling, less hatched and lost)
  const eggsLeft = (logs, cid, skipId) => {
    const all = (logs || []).map((it) => P(it.description)), c = all.find((d) => d.id === cid && (d.type === "clutch" || d.type === "birth"));
    if (!c) return null;
    const eggs = Math.trunc(+c.count) || 0; let good = has(c.good) ? +c.good : Math.max(0, eggs - (+c.slugs || 0)), gone = 0;
    all.filter((d) => d.clutchId === cid && d.id !== skipId).sort((a, b) => (+a.sortKey || 0) - (+b.sortKey || 0)).forEach((d) => {
      if (d.type === "candle") { if (has(d.good)) good = +d.good; else if (has(d.slugs)) good = Math.max(0, eggs - +d.slugs); }
      if (d.type === "hatch" || d.type === "eggloss") gone += Math.trunc(+d.count) || 0;
    });
    return { eggs, left: Math.max(0, good - gone) };
  };
  const checkLog = (x, day, logs, stored) => {
    x = { ...x };
    const ev = String(x.type == null ? "note" : x.type).toLowerCase().trim();
    if (!TYPES.includes(ev)) return { err: `Unknown Entry Type ${String(x.type).slice(0, 20)}` };
    if (has(x.date)) {
      if (typeof x.date !== "string" || !realDate(x.date.trim())) return { err: "Date Must Be A Date (YYYY-MM-DD)" };
      x.date = x.date.trim();
      if (x.date > day) return { err: "Date Can't Be In The Future" };
      if (x.date < "1990-01-01") return { err: "Date Must Be 1990 Or Later" };
    }
    const one = (o, k, kind, label) => { if (!has(o[k])) return null; const r = readArg(o[k], kind, label); if (r.err) return r.err; o[k] = r.v; return null; };
    const cnt = ev === "freezer" ? null : ["feed", "refuse", "sale", "expense"].includes(ev) ? "count1" : ["eggloss", "hatch", "clutch"].includes(ev) ? "eggs1" : ev === "birth" ? "eggs" : "count";
    const bad = one(x, "grams", "grams", ev === "weight" ? "Weight" : "Prey Weight") || (cnt && one(x, "count", cnt, "How Many")) || one(x, "price", "money", "Price")
      || (ev === "freezer" && one(x, "qty", x.kind === "count" ? "count" : "count1", "How Many"));
    if (bad) return { err: bad };
    if (ev === "weight" && !has(x.grams)) return { err: "Weight: Give The Grams" };
    if (ev === "clutch" && !has(x.count)) return { err: "Eggs Laid: Give How Many (1 Or More)" };
    if (has(x.quality) && !(typeof x.quality === "string" && /^[\w\s'-]{1,40}$/.test(x.quality))) return { err: "Shed Quality Must Be A Word Like Complete" };
    const xe = isObj(x.extra) ? x.extra : {};
    // R8 #16: text as long as the forms allow, the values the apps offer, and entries that name what they are about
    for (const [v, max, label] of [[x.note, 2000, "Note"], [x.what, 120, "What"], [xe.parasite, 120, "Parasite"], [xe.method, 80, "Method"], [xe.incName, 80, "Incubator"], [x.prey, 80, "Prey"], [x.buyer, 80, "Buyer"], [x.cat, 40, "Category"]]) { const e = has(v) && !(stored && typeof v === "string" && stored.has(v)) && tooLong(v, max, label); if (e) return { err: e }; }
    // (R9 #13: any other extra value is a plain field name with a value no longer than a note)
    for (const [k, v] of Object.entries(xe)) {
      if (!/^[A-Za-z_][\w]{0,39}$/.test(k)) return { err: `Extra Field ${String(k).slice(0, 20)}: Use A Plain Field Name` };
      if (typeof v === "string" && v.length > 500) return { err: `${k} Can Be Up To 500 Characters` };
    }
    { const e = (has(xe.dust) && oneOf(xe.dust, ["plain", "cal", "d3", "multi"], "Dusting")) || (has(xe.fecal) && oneOf(xe.fecal, ["neg", "pos", "pending"], "Fecal")) || (ev === "brum" && has(xe.phase) && oneOf(xe.phase, ["start", "end"], "Brumation")); if (e) return { err: e }; }
    const gv = (v) => typeof v === "string" && !!v.trim(), mate = ev === "pair" || ev === "lock";
    if ((mate || ["med", "dose", "move"].includes(ev)) && !gv(x.what) && !(mate && gv(xe.mateId))) return { err: `${LABELS[ev] || "Lock"}: Give ${mate ? "Who With (what or mateId)" : ev === "move" ? "The New Enclosure (what)" : "The Medicine (what)"}` };
    // R7: an empty reading, a care with no care the app knows, and breeding counts that can't add up are refused
    if (ev === "reading" && !has(xe.tempF) && !has(xe.rh)) return { err: "Reading: Give A Temp Or Humidity" };
    if (ev === "care" && !(typeof xe.care === "string" && CARE_KEY.test(xe.care))) return { err: "Care: Give Which Care (mist, water, spot, substrate, dust, soak)" };
    if (isObj(x.extra)) {
      const e = { ...x.extra };
      const b2 = one(e, "tempF", "tempF", "Temp") || one(e, "rh", "pct", "Humidity") || one(e, "days", "course", "Course") || one(e, "doseMl", "dose", "Dose")
        || one(e, "fee", "money", "Fees") || one(e, "good", "eggs", "Good") || one(e, "slugs", "eggs", "Slugs") || one(e, "still", "eggs", "Stillborn")
        || one(e, "lengthIn", "grams", "Length") || one(e, "minutes", "minutes", "Minutes");
      if (b2) return { err: b2 };
      if (has(e.expect)) {
        const laid = x.date || day;
        if (typeof e.expect !== "string" || !realDate(e.expect.trim())) return { err: "Expected Hatch Must Be A Date (YYYY-MM-DD)" };
        e.expect = e.expect.trim();
        if (e.expect < laid || e.expect > addDaysIso(laid, 365)) return { err: "Expected Hatch Must Be On Or After The Laid Date, Within A Year" };
      }
      if ((ev === "clutch" || ev === "birth") && (+e.good || 0) + (+e.slugs || 0) + (ev === "birth" ? +e.still || 0 : 0) > (ev === "birth" ? Infinity : +x.count)) return { err: `Good And Slugs Are More Than The ${x.count} Eggs Laid` };
      if (["candle", "hatch", "eggloss"].includes(ev) && has(e.clutchId) && Array.isArray(logs)) {
        const c = eggsLeft(logs, e.clutchId, e.id);
        if (!c) return { err: "No Clutch With That clutchId" };
        if (ev === "candle" && (+e.good || 0) + (+e.slugs || 0) > c.eggs) return { err: `Good And Slugs Are More Than The ${c.eggs} Eggs Laid` };
        if (ev !== "candle" && +x.count > c.left) return { err: `Only ${c.left} ${c.left === 1 ? "Egg Is" : "Eggs Are"} Still Incubating` };
      }
      if (has(e.incF)) { const r = readArg(e.incF, "tempF", "Incubator Temp"); if (r.err || r.v < 50 || r.v > 110) return { err: "Incubator Temp Must Be 50 To 110" }; e.incF = r.v; }
      if (has(e.incRh)) { const r = readArg(e.incRh, "pct", "Incubator Humidity"); if (r.err) return { err: r.err }; e.incRh = r.v; }
      x.extra = e;
    }
    return { x };
  };
  // reptile_update: only the fields this call changes are checked, so a record's older text ("every 10 days") still saves
  const SEX_RE = /^(m|male|1\.0(\.0)?|f|female|0\.1(\.0)?|u|unknown|unsexed|0\.0\.1)$/i;
  const TGT_LIM = { tDay: [-40, 150], tNight: [-40, 150], bask: [-40, 150], water: [-40, 150], rhDay: [0, 100], rhNight: [0, 100] };
  const TGT_NAME = { tDay: "Day Temp", tNight: "Night Temp", bask: "Basking Temp", water: "Water Temp", rhDay: "Day Humidity", rhNight: "Night Humidity" };
  const checkChanges = (ch, old, day) => {
    const out = { ...ch }, o = isObj(old) ? old : {};
    const changing = (k) => k in out && JSON.stringify(out[k]) !== JSON.stringify(o[k]) && out[k] !== null && out[k] !== "";
    if ("name" in out && out.name != null && !String(out.name).trim()) return { err: "Give The Animal A Name" };
    for (const [k, kind, label] of [["feedDays", "days", "Feeds Every"], ["qDays", "days1", "Quarantine Days"], ["checkup", "months", "Checkup Every"], ["paid", "money", "Paid"], ["price", "money", "Paid"], ["lengthIn", "grams", "Length"]]) {
      if (!changing(k)) continue; const r = readArg(out[k], kind, label); if (r.err) return { err: r.err }; out[k] = r.v;
    }
    // R8 #16: a changed text field is text no longer than its box (the forms' and Hand Over's limits)
    for (const [k, max, label] of [["name", 60, "Name"], ["species", 80, "Species"], ["morph", 120, "Morph"], ["hets", 120, "Hets"], ["prey", 80, "Prey"], ["enclosure", 120, "Enclosure"], ["source", 120, "Breeder / Source"], ["notes", 2000, "Notes"], ["tempDay", 60, "Day Temps"], ["tempNight", 60, "Night Temps"], ["humidity", 60, "Humidity"], ["guide", 80, "Guide"], ["lineage", 200, "Lineage"], ["encType", 80, "Enclosure Type"], ["encSize", 80, "Enclosure Size"], ["sireName", 80, "Sire"]]) {
      const e = changing(k) && tooLong(out[k], max, label); if (e) return { err: e };
    }
    // (a stage and a type the apps have: Hatchling / Juvenile / Adult are read as their keys, as Hand Over's stageOf reads them)
    if (changing("stage")) {
      const sv = String(out.stage).trim().toLowerCase(), st = { hatchling: "baby", juvenile: "juv" }[sv] || sv, e = oneOf(st, ["baby", "juv", "adult"], "Life Stage");
      if (e) return { err: e }; out.stage = st;
    }
    { const e = changing("group") && oneOf(out.group, ["snake", "lizard", "amphibian", "turtle", "other"], "Type"); if (e) return { err: e }; }
    if (changing("sex") && !(typeof out.sex === "string" && SEX_RE.test(out.sex.trim()))) return { err: "Sex Must Be Male, Female Or Unknown" };
    // R7: yes / no fields are read as true / false ("no" never archives); feedMode is one the apps have
    for (const [k, label] of [["archived", "Archived"], ["noFeedTracking", "Don't Track Feeding"], ["trackWeight", "Track Weight"], ["keepExact", "Keep Exact Dates"], ["qEnded", "Quarantine Ended"]]) {
      if (!changing(k)) continue; const b = readBool(out[k]); if (b == null) return { err: `${label} Must Be true Or false` }; out[k] = b;
    }
    if (changing("feedMode") && !["schedule", "log", "none"].includes(out.feedMode)) return { err: "Feeding Must Be schedule, log Or none" };
    for (const [k, label] of [["acquired", "Acquired"], ["hatched", "Hatched"], ["qSince", "Quarantine Since"], ["added", "Added"]]) {
      if (!changing(k)) continue;
      const v = out[k], iso = typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim());
      // (Acquired / Hatched may be older text, kept as typed by the importer: "Spring 2024", "12/26"; never words alone.
      // Quarantine Since and Added must be real dates)
      const text = k === "acquired" || k === "hatched";
      if (typeof v !== "string" || (text ? !/\d/.test(v) : !(iso && realDate(v.trim())))) return { err: `${label} Must Be A Date (YYYY-MM-DD)` };
      // (a year after this one is in the future, "2099"; a date-shaped text that isn't a date, "2026-02-30", is kept as typed
      // for Acquired / Hatched, as the importer keeps it, R6 #35)
      if (!text && iso && !realDate(v.trim())) return { err: `${label} Must Be A Date (YYYY-MM-DD)` };
      if ((iso && v.trim() > day) || (v.match(/\b\d{4}\b/g) || []).some((y) => +y > +day.slice(0, 4))) return { err: `${label} Can't Be In The Future` };
    }
    if (changing("tgt")) {
      if (!isObj(out.tgt)) return { err: "Targets Must Be Like {tDay: [80, 86]}" };
      const t = { ...out.tgt };
      for (const k of Object.keys(t)) {
        if (t[k] == null || t[k] === "" || JSON.stringify(t[k]) === JSON.stringify(isObj(o.tgt) ? o.tgt[k] : undefined)) continue;
        // (Lights On / Off: a whole hour 0-23, the card's own rule; R8 #5)
        if (k === "dayStart" || k === "dayEnd") {
          const lb = k === "dayStart" ? "Lights On" : "Lights Off", r = readArg(t[k], "count", lb);
          if (r.err || r.v > 23) return { err: `${lb} Must Be An Hour From 0 To 23` };
          t[k] = r.v; continue;
        }
        if (!TGT_LIM[k]) return { err: `Unknown Target ${String(k).slice(0, 20)}: Use tDay, tNight, bask, water, rhDay, rhNight, dayStart Or dayEnd` };
        const v = t[k], lim = TGT_LIM[k], kind = k.startsWith("rh") ? "pct" : "tempF";
        if (!Array.isArray(v) || v.length !== 2) return { err: `${TGT_NAME[k]} Must Be [Min, Max]` };
        const a = readArg(v[0], kind, TGT_NAME[k]), b = readArg(v[1], kind, TGT_NAME[k]);
        if (a.err || b.err) return { err: a.err || b.err };
        if (a.v < lim[0] || b.v > lim[1]) return { err: `${TGT_NAME[k]} Must Be ${lim[0]} To ${lim[1]}` };
        if (a.v > b.v) return { err: `${TGT_NAME[k]}: Min Is More Than Max` };
        t[k] = [a.v, b.v];
      }
      out.tgt = t;
    }
    if (changing("care")) {
      if (!isObj(out.care)) return { err: "Care Must Be Like {mist: 2}" };
      const c = { ...out.care };
      for (const k of Object.keys(c)) { if (!CARE_KEY.test(k) && JSON.stringify(c[k]) !== JSON.stringify(isObj(o.care) ? o.care[k] : undefined)) return { err: `Unknown Care ${String(k).slice(0, 20)}: Use mist, water, spot, substrate, dust, soak Or an own_ key` }; if (c[k] == null || c[k] === "" || JSON.stringify(c[k]) === JSON.stringify(isObj(o.care) ? o.care[k] : undefined)) continue; const r = readArg(c[k], "days", "Care Every"); if (r.err) return { err: r.err }; c[k] = r.v; }
      out.care = c;
    }
    if (changing("preyPct")) {
      const v = out.preyPct; if (!Array.isArray(v) || v.length !== 2) return { err: "Prey Size Must Be [Min %, Max %]" };
      const a = readArg(v[0], "pct", "Prey Size"), b = readArg(v[1], "pct", "Prey Size"); if (a.err || b.err) return { err: a.err || b.err };
      if (!(a.v > 0) || a.v > b.v) return { err: "Prey Size: Min Must Be Above 0 And Not More Than Max" };
      out.preyPct = [a.v, b.v];
    }
    for (const k of ["gear", "bulbs", "careOwn"]) if (changing(k) && !Array.isArray(out[k])) return { err: `${k === "careOwn" ? "Own Care Items" : k === "gear" ? "Gear" : "Bulbs"} Must Be A List` };
    // R7: each new or changed row in a list is checked like its form (a row as it was saved before is left alone)
    // (and in a changed row only the fields that differ from the row saved in its place: old text such as every "2 weeks" stays)
    // (a gear row is compared with the stored row of its name when there is one, else the row in its place: a swap of two
    // names brings each whole row, R9 #20)
    // (R10 #4: only when the stored row's own place moves too, onto a stored name or blank; a row renamed to a new name while
    // another row takes its old name keeps its own piece, and the other row is compared with its own place)
    const gMoves = (j) => { const r = Array.isArray(out.gear) ? out.gear[j] : undefined; return !isObj(r) || !String(r.name == null ? "" : r.name).trim() || (Array.isArray(o.gear) && o.gear.some((x) => isObj(x) && fold(x.name) === fold(r.name))); };
    const byName = (k, r) => (k === "gear" && isObj(r) && Array.isArray(o[k]) ? o[k].find((x, j) => isObj(x) && fold(x.name) === fold(r.name) && gMoves(j)) : null);
    const newRows = (k) => (changing(k) ? out[k].map((r, i) => [r, byName(k, r) || (Array.isArray(o[k]) && isObj(o[k][i]) ? o[k][i] : {})]).filter(([r]) => !(Array.isArray(o[k]) && o[k].some((x) => JSON.stringify(x) === JSON.stringify(r)))) : []);
    const diff = (r, w, f) => JSON.stringify(r[f]) !== JSON.stringify(w[f]);
    const pastDate = (v, label) => { if (!has(v)) return null; if (typeof v !== "string" || !realDate(v.trim())) return `${label} Must Be A Date (YYYY-MM-DD)`; return v.trim() > day ? `${label} Can't Be In The Future` : null; };
    if (changing("gear") && Array.isArray(out.gear)) out.gear = out.gear.map((r) => (isObj(r) ? { ...r } : r)); // (read Every values are written on copies)
    for (const [g, w] of newRows("gear")) {
      if (!isObj(g) || typeof g.name !== "string" || !g.name.trim()) return { err: "Gear: Give Each Piece A Name" };
      // (Every 0, blank or spaces is No Schedule, as both apps store it: R8 blocker 1, R9 #13; a changed Every is stored as
      // the number it reads as, " 0 " → 0)
      if (has(g.every) && diff(g, w, "every")) {
        if (typeof g.every === "string" && !g.every.trim()) g.every = 0;
        else { const r = readArg(g.every, "days", `${g.name.trim()} Every`); if (r.err) return { err: r.err.replace(/Must Be 0 To/, "Must Be 0 (No Schedule) To") }; g.every = r.v; }
      }
      { const e = has(g.note) && diff(g, w, "note") && tooLong(g.note, 500, `${g.name.trim()} Note`); if (e) return { err: e }; }
      const e = diff(g, w, "last") && pastDate(g.last, `${g.name.trim()} Last`); if (e) return { err: e };
      // (the 60 cap only on a name typed now: an older longer name left as saved still takes an Every-only change, R10 #12)
      const e2 = (diff(g, w, "name") && tooLong(g.name, 60, "Gear: A Name")) || (has(g.kind) && diff(g, w, "kind") && oneOf(g.kind, ["uvb", "heat", "other"], `${g.name.trim()} Kind`)); if (e2) return { err: e2 };
      // (two pieces with one name share one set of ✓ entries, so a new or renamed row can't take a name already in the list)
      if (out.gear.filter((x) => isObj(x) && fold(x.name) === fold(g.name)).length > 1) return { err: `${g.name.trim()} Is Already In The Gear List` };
    }
    // (a row that isn't the one saved in its place, even a whole stored row brought from another place, can't share its name
    // with another row: renaming row 1 onto row 3's name would leave two pieces with one set of ✓ entries, R9)
    if (changing("gear")) for (let i = 0; i < out.gear.length; i++) {
      const g = out.gear[i]; if (!isObj(g) || (Array.isArray(o.gear) && JSON.stringify(g) === JSON.stringify(o.gear[i]))) continue;
      if (out.gear.filter((x) => isObj(x) && fold(x.name) === fold(g.name)).length > 1) return { err: `${String(g.name).trim()} Is Already In The Gear List` };
    }
    if (changing("bulbs") && out.bulbs.length > 4 && out.bulbs.length > (Array.isArray(o.bulbs) ? o.bulbs.length : 0)) return { err: "Bulbs: Up To 4 Per Animal" };
    for (const [b, w] of newRows("bulbs")) {
      if (!isObj(b)) return { err: "Bulbs: Each Bulb Must Be Like {type, installed, months}" };
      const e = diff(b, w, "installed") && pastDate(b.installed, "Bulb Went In"); if (e) return { err: e };
      { const e = (has(b.brand) && diff(b, w, "brand") && tooLong(b.brand, 40, "Bulb Brand")) || (has(b.name) && diff(b, w, "name") && tooLong(b.name, 60, "Bulb Name")); if (e) return { err: e }; }
      const e2 = (has(b.kind) && diff(b, w, "kind") && oneOf(b.kind, ["uvb", "heat"], "Bulb Kind")) || (has(b.type) && diff(b, w, "type") && oneOf(b.type, ["t5", "t8", "compact", "mvb"], "Bulb Type")); if (e2) return { err: e2 };
      if (has(b.months) && diff(b, w, "months")) { const r = readArg(b.months, "months", "Bulb Replace After"); if (r.err || r.v < 1) return { err: r.err || "Bulb Replace After Must Be 1 To 120" }; }
    }
    for (const [c, w] of newRows("careOwn")) {
      if (!isObj(c) || typeof c.name !== "string" || !c.name.trim()) return { err: "Own Care Items: Give Each One A Name" };
      { const e = diff(c, w, "name") && tooLong(c.name, 40, "Own Care Item Name"); if (e) return { err: e }; }
      if (has(c.every) && diff(c, w, "every")) { const r = readArg(c.every, "days1", `${c.name.trim()} Every`); if (r.err) return { err: r.err }; }
    }
    if (changing("careSet")) {
      if (!isObj(out.careSet)) return { err: "Care Start Must Be Like {mist: \"2026-12-01\"}" };
      for (const k of Object.keys(out.careSet)) {
        if (JSON.stringify(out.careSet[k]) === JSON.stringify(isObj(o.careSet) ? o.careSet[k] : undefined)) continue;
        if (!CARE_KEY.test(k)) return { err: `Unknown Care ${String(k).slice(0, 20)}` };
        const e = pastDate(out.careSet[k], "Care Start"); if (e) return { err: e };
      }
    }
    if (changing("forSale")) {
      const f = out.forSale;
      if (f !== false && !isObj(f)) return { err: "For Sale Must Be Like {price: 150, since: \"2026-12-01\"}" };
      if (isObj(f)) {
        const was = isObj(o.forSale) ? o.forSale : {};
        if (has(f.price) && JSON.stringify(f.price) !== JSON.stringify(was.price)) { const r = readArg(f.price, "money", "For Sale Price"); if (r.err) return { err: r.err }; }
        for (const [k, max, label] of [["platform", 80, "For Sale Platform"], ["note", 140, "For Sale Note"]]) { const e = has(f[k]) && JSON.stringify(f[k]) !== JSON.stringify(was[k]) && tooLong(f[k], max, label); if (e) return { err: e }; }
        if (JSON.stringify(f.since) !== JSON.stringify(was.since)) { const e = pastDate(f.since, "For Sale Since"); if (e) return { err: e }; }
      }
    }
    return { ch: out };
  };
  // lists: {"todo.reptiles": items, "todo.reptile_freezer": items} (items as todo.get_items gives them). x: the script's fields.
  // Returns { result: {ok, summary, id} | {ok:false, error}, adds: [{entity_id, item, description}], updates: [{entity_id, item (uid), description}] }
  // opts.tz: the phone's zone (minutes ahead of UTC); Home Assistant's copy is Phoenix
  // (E11 #2, Rule 0: a log entry read once while its text is the same; Done For All logs dozens of feeds, and each read
  // the whole log for the animal's stored words. Only read here, never changed)
  const PD = typeof WeakMap === "function" ? new WeakMap() : null;
  const pItem = (it) => {
    if (!PD || !it || typeof it !== "object") return P(it && it.description);
    const c = PD.get(it); if (c && c.desc === it.description) return c.d;
    const d = P(it.description); PD.set(it, { desc: it.description, d }); return d;
  };
  const log = (lists, x, now = Date.now(), opts = {}) => {
    const tz = Number.isFinite(opts.tz) ? opts.tz : PHX;
    // (R10 #5: a value already stored on the animal or in its log, sent back as it is, never blocks a save; only newly typed text is capped)
    const stored = new Set();
    { const m0 = find(lists["todo.reptiles"] || [], x && x.animal), a0 = m0.length === 1 ? P(m0[0].description) : null;
      if (a0) { if (typeof a0.prey === "string") stored.add(a0.prey); (lists["todo.reptile_log"] || []).forEach((it) => { const d = pItem(it); if (d && d.animalId === a0.id) ["prey", "buyer", "cat"].forEach((k) => { if (typeof d[k] === "string" && d[k].length > 40) stored.add(d[k]); }); }); } }
    { const c = checkLog(x, today(now, tz), lists["todo.reptile_log"], stored); if (c.err) return { adds: [], updates: [], result: { ok: false, error: c.err } }; x = c.x; }
    const ts = now, d = x.date || today(now, tz), ev = String(x.type == null ? "note" : x.type).toLowerCase().trim();
    const sortKey = sortKeyOf(d, ts, tz), out = { adds: [], updates: [] };
    const merge = (e) => { if (x.extra && typeof x.extra === "object" && !Array.isArray(x.extra)) Object.entries(x.extra).forEach(([k, v]) => { if (!KEEP.includes(k)) e[k] = v; }); return e; };
    const animals = lists["todo.reptiles"] || [], freezer = lists["todo.reptile_freezer"] || [];
    const m = find(animals, x.animal);
    if (ev === "freezer") {
      const it = String(x.item || "").toLowerCase(), fi = freezer.find((f) => P(f.description).id === it), f = fi ? P(fi.description) : null;
      if (!f) return { ...out, result: { ok: false, error: `Unknown freezer item: ${x.item || ""}` } };
      const kind = x.kind || "buy", qty = Math.trunc(+x.qty || 0);
      let e = { id: "ha-" + ts, type: "freezer", item: f.id, kind, qty, date: d, animalId: m.length === 1 && kind === "pull" ? P(m[0].description).id : null, sortKey, ts, note: x.note || null };
      if (has(x.price)) e.price = +x.price;
      e = merge({ ...e, updated: ts, v: 1 });
      const summary = `${d} · Freezer · ${kind === "count" ? "Recount" : kind === "pull" ? "Pulled" : "Bought"} ${qty} · ${f.name}${has(x.price) ? ` · $${dollars(x.price)}` : ""}`;
      out.adds.push({ entity_id: "todo.reptile_log", item: summary, description: JSON.stringify(e) });
      if (kind === "buy" && has(x.price) && qty > 0) out.updates.push({ entity_id: "todo.reptile_freezer", item: fi.uid, description: JSON.stringify({ ...f, unitCost: Math.round((+x.price / qty) * 100) / 100, costNote: `Last purchase ${d}: $${dollars(x.price)} for ${qty}` }) });
      return { ...out, result: { ok: true, summary, id: e.id } };
    }
    if (m.length !== 1 && !(["expense", "sale"].includes(ev) && !x.animal)) return { ...out, result: { ok: false, error: m.length === 0 ? `No animal named ${x.animal || ""}` : `More than one animal matches ${x.animal}` } };
    const a = m.length === 1 ? P(m[0].description) : { id: null }, aname = m.length === 1 ? m[0].summary : "General";
    // (R9 #13: an entry names something the animal has: a mate here, a bulb of its own, a gear piece in its list)
    const xe = isObj(x.extra) ? x.extra : {};
    if (has(xe.mateId) && !animals.some((it) => P(it.description).id === xe.mateId)) return { ...out, result: { ok: false, error: "No Animal With That mateId" } };
    if (ev === "bulb" && has(xe.bulb) && !(Array.isArray(a.bulbs) && a.bulbs.some((b) => isObj(b) && b.id != null && String(b.id) === String(xe.bulb)))) return { ...out, result: { ok: false, error: `${aname} Has No Bulb ${String(xe.bulb).slice(0, 20)}` } };
    if (ev === "gear" && m.length === 1 && !(Array.isArray(a.gear) && a.gear.some((g) => isObj(g) && fold(g.name) === fold(x.what)))) return { ...out, result: { ok: false, error: `${String(x.what || "That Piece").slice(0, 60)} Isn't In ${aname}'s Gear` } };
    const fz = x.freezer_item || a.freezerItem || null;
    let e = { id: "ha-" + ts, animalId: a.id, type: ev, date: d, sortKey, ts, source: x.source || "ha" };
    if (x.prey) e.prey = x.prey;
    if (has(x.grams)) { if (ev === "weight") e.grams = +x.grams; else e.preyG = +x.grams; }
    if (x.quality) e.quality = x.quality;
    if (x.live) e.live = true;
    if (x.from_shop) e.fromShop = true;
    if (["feed", "refuse"].includes(ev) && !x.live && !x.from_shop && fz != null) e.freezerItem = fz;
    if (has(x.price)) e.price = +x.price;
    if (x.what) e.what = x.what;
    if (["expense", "sale"].includes(ev)) e.cat = x.cat || "Other";
    if (x.buyer) e.buyer = x.buyer;
    if (has(x.count)) e.count = Math.trunc(+x.count);
    if (x.note) e.note = x.note;
    e = merge({ ...e, updated: ts, v: 1 });
    const summary = [d, aname, LABELS[ev] || title(ev), x.prey, has(x.grams) ? `${fmtG(x.grams)} g` : "", x.quality, has(x.count) ? String(x.count) : "", x.what, has(x.price) ? `$${dollars(x.price)}` : "", x.buyer ? `→ ${x.buyer}` : ""].filter(Boolean).join(" · ");
    out.adds.push({ entity_id: "todo.reptile_log", item: summary, description: JSON.stringify(e) });
    return { ...out, result: { ok: true, summary, id: e.id } };
  };
  // reptile_update: merge changes into an animal's record, or add one (add: true). Returns the same shape as log().
  const update = (lists, x, now = Date.now(), opts = {}) => {
    const tz = Number.isFinite(opts.tz) ? opts.tz : PHX;
    const nm = String(x.animal || "").trim(), out = { adds: [], updates: [] };
    let ch = x.changes && typeof x.changes === "object" && !Array.isArray(x.changes) ? x.changes : {};
    const animals = lists["todo.reptiles"] || [], fzIds = (lists["todo.reptile_freezer"] || []).map((f) => P(f.description).id);
    if (has(ch.freezerItem) && !fzIds.includes(ch.freezerItem)) return { ...out, result: { ok: false, error: `Unknown freezer item ${ch.freezerItem}. Known: ${fzIds.join(", ")}` } };
    { const m0 = x.add ? [] : find(animals, nm), c = checkChanges(ch, m0.length === 1 ? P(m0[0].description) : null, today(now, tz)); if (c.err) return { ...out, result: { ok: false, error: c.err } }; ch = c.ch; }
    if (x.add) {
      if (!nm || animals.some((i) => i.summary === nm)) return { ...out, result: { ok: false, error: nm ? `${nm} already exists` : "Give the animal a name" } };
      const base = nm.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || `animal_${Math.floor(now / 1000)}`;
      const ids = animals.map((i) => P(i.description).id);
      // a free id: the name's letters, else animal_<seconds>; taken → _<seconds>, then _2, _3… until free (D5: three
      // non-Latin names in one second got one id and merged)
      let id = base;
      if (ids.includes(id)) { const b2 = `${base}_${Math.floor(now / 1000)}`; id = b2; for (let i = 2; ids.includes(id); i++) id = `${b2}_${i}`; }
      const rec = { archived: false, acquired: today(now, tz), added: today(now, tz), ...ch, id, name: nm, updated: now, v: 1 };
      out.adds.push({ entity_id: "todo.reptiles", item: nm, description: JSON.stringify(rec) });
      return { ...out, result: { ok: true, summary: `Added ${nm}` } };
    }
    const m = find(animals, nm);
    if (m.length !== 1) return { ...out, result: { ok: false, error: m.length === 0 ? `No animal named ${nm}` : `More than one animal matches ${nm}` } };
    const old = P(m[0].description), newname = String(ch.name || m[0].summary).trim();
    const merged = { ...old, ...ch };
    if (ch.tgt && typeof ch.tgt === "object" && old.tgt && typeof old.tgt === "object") merged.tgt = { ...old.tgt, ...ch.tgt };
    Object.assign(merged, { id: old.id, name: newname, updated: now, v: 1 });
    out.updates.push({ entity_id: "todo.reptiles", item: m[0].uid, rename: newname, description: JSON.stringify(merged) });
    return { ...out, result: { ok: true, summary: `Updated ${newname}: ${Object.keys(ch).join(", ")}` } };
  };
  const api = { log, update, LABELS, sortKeyOf, today, readArg, TYPES };
  if (typeof window !== "undefined") window.ReptileLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
