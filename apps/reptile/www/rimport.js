// Corkbark: data in (window.CorkbarkImport; pure, so node tests can run it). Two kinds of file come in through More →
// Backup & Restore → Add From A File:
//   * Hand-Over Records (test2144): one animal and its whole history, made on the seller's phone (animal page → Share →
//     Hand Over Records) and opened on the buyer's: makeHandover / readHandover / handoverPlan.
//   * A spreadsheet (test2146-2148): another app's CSV (or .xlsx) of animals or of feeds, sheds and weights, or a
//     temperature / humidity sensor's CSV (SwitchBot, Govee, Inkbird...) for one animal. The file reading, number and
//     date readers are Siphon's (app/www/importer.js, window.SiphonImport, copied into www by scripts/configure.js);
//     the columns here are a keeper's: analyze → plan. Every entry carries source "import" and an importKey, so the
//     same file imported twice adds nothing the second time, and rows already logged by hand are skipped too.
// Units follow AGENTS.md: grams, °F. A sensor's minute-by-minute readings are thinned to each day's warmest and coolest.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CorkbarkImport = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const str = (x) => (x == null ? "" : String(x));
  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const P = (s) => { try { const v = JSON.parse(s); return isObj(v) ? v : {}; } catch (e) { return {}; } };
  const realDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(str(s));
  const fmtN = (n) => Number(n).toLocaleString("en-US");
  const plural = (n, one, many) => `${fmtN(n)} ${n === 1 ? one : many || one + "s"}`;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const md = (d) => `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}, ${d.slice(0, 4)}`;
  const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };

  // ================= Hand-Over Records =================
  const HANDOVER = "corkbark-handover";
  // what a new keeper needs; the seller's own details (what they paid, the enclosure name, the freezer, gear, money
  // entries, the buyer) stay on the seller's phone; Your Own Care Items (careOwn) and the Yearly Checkup go along (D1)
  // (D9 #17: also the keeper's typed Day / Night Temps and Humidity: care, not the seller's own details)
  // the longest text reptile_update takes in each field (app/www/reptilelogic.js, R8)
  const TXT_MAX = { name: [60, "Name"], species: [80, "Species"], morph: [120, "Morph"], hets: [120, "Hets"], prey: [80, "Prey"], source: [120, "Breeder / Source"], notes: [2000, "Notes"], tempDay: [60, "Day Temps"], tempNight: [60, "Night Temps"], humidity: [60, "Humidity"], guide: [80, "Guide"], sireName: [80, "Father's Name"] };
  const ANIMAL_KEEP = ["name", "species", "morph", "hets", "sex", "hatched", "group", "stage", "feedMode", "feedDays", "prey", "preyPct", "trackWeight", "tgt", "guide", "care", "careOwn", "careSet", "checkup", "notes", "lengthIn", "tempDay", "tempNight", "humidity"];
  // the model's readers for old text (rmodel.js: "every 10 days" → 10, "10-15%" → [10, 15], "12/20/2026" → 2026-12-20)
  const RM = () => { const g = typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : null; if (g && g.ReptileModel) return g.ReptileModel; try { return require("./rmodel.js"); } catch (e) { return null; } };
  const rDays = (v) => { const m = RM(); return m ? m.readDays(v) : numOrNull(v); };
  const rRange = (v) => { const m = RM(); return m ? m.readRange(v) : null; };
  const rDate = (v) => { const m = RM(); return m ? m.readDate(v) : calDate(v) ? v : ""; };
  const LOG_SKIP = ["sale", "expense", "freezer", "purchase", "move", "gear", "bulb"];
  const ENTRY_DROP = ["price", "fee", "buyer", "freezerItem", "item", "ship", "importKey", "mateId", "clutchId"];
  // the log entry kinds a hand-over file can carry (the app's own; sales, money, freezer and moves stay with the seller)
  const HO_TYPES = ["feed", "refuse", "shed", "blue", "weight", "reading", "clean", "waste", "handle", "vet", "note", "med", "dose", "pair", "clutch", "hatch", "brum", "care"];
  const calDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(s)); if (!m || typeof s !== "string") return false; const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return t.getUTCFullYear() === +m[1] && t.getUTCMonth() === +m[2] - 1 && t.getUTCDate() === +m[3]; };
  const smallJson = (v) => { try { const j = JSON.stringify(v); return !!j && j.length <= 2000; } catch (e) { return false; } };
  const numOrNull = (v) => (typeof v === "number" && isFinite(v) ? v : typeof v === "string" && v.trim() && isFinite(+v) ? +v : null);
  // one animal field from a hand-over file, in the type the app keeps it (null: left out)
  function keepField(k, v) {
    if (v == null) return null;
    // (old text that reads as a number or range is read: "every 10 days", "10-15%", care "2", targets "84-88")
    if (k === "feedDays") { const n = rDays(v); return n != null && n > 0 && n <= 3650 ? Math.round(n) : null; }
    if (k === "lengthIn") { const n = numOrNull(v); return n != null && n > 0 && n <= 3650 ? n : null; }
    if (k === "trackWeight") return typeof v === "boolean" ? v : null;
    // Hatched: a date (other shapes read), else the text as typed ("2024")
    if (k === "hatched") return calDate(v) ? v : rDate(v) || (typeof v === "string" && v.trim() ? v.trim().slice(0, 40) : null);
    if (k === "preyPct") { const r = rRange(v); return r && r[0] > 0 ? r : null; }
    if (k === "tgt" || k === "care") {
      if (!isObj(v)) return null;
      const o = {};
      for (const [kk, vv] of Object.entries(v).slice(0, 60)) {
        if (!/^[\w-]{1,40}$/.test(kk) || kk === "__proto__") continue;
        if (typeof vv === "number" && isFinite(vv)) o[kk] = vv;
        else if (Array.isArray(vv) && vv.length <= 2 && vv.every((n) => n == null || (typeof n === "number" && isFinite(n)))) o[kk] = vv.slice();
        else if (Array.isArray(vv) || typeof vv === "string") { if (k === "care") { const n = rDays(vv); if (n != null && n >= 0 && n <= 3650) o[kk] = Math.round(n); } else { const r = rRange(vv); if (r) o[kk] = r; else if (typeof vv === "string" && numOrNull(vv) != null) o[kk] = numOrNull(vv); } }
      }
      return o;
    }
    if (k === "checkup") { const n = numOrNull(v); return n != null && n > 0 && n <= 120 ? n : null; }
    if (k === "careOwn") {
      if (!Array.isArray(v)) return null;
      return v.slice(0, 40).filter((c) => isObj(c) && typeof c.k === "string" && /^own_[\w-]{1,40}$/.test(c.k) && typeof c.name === "string" && c.name.trim())
        .map((c) => { const o = { k: c.k, name: c.name.slice(0, 80) }; const n = numOrNull(c.every); if (n != null && n > 0 && n <= 3650) o.every = n; return o; });
    }
    if (k === "careSet") {
      if (!isObj(v)) return null;
      const o = {};
      for (const [kk, vv] of Object.entries(v).slice(0, 60)) { if (/^[\w-]{1,40}$/.test(kk) && kk !== "__proto__" && typeof vv === "string" && calDate(vv)) o[kk] = vv; }
      return o;
    }
    if (typeof v !== "string") return null;
    // (R7: a feeding mode or life stage the app doesn't have is left out)
    if (k === "feedMode") { const m = RM(); return m && !m.FEED_MODES.includes(v) ? null : v; }
    if (k === "stage") { const m = RM(), st = m ? (m.STAGE[v] ? v : m.stageOf(v)) : v; return st || null; }
    return v.slice(0, k === "notes" || k === "guide" ? 4000 : 200);
  }
  // animalItem / logItems: the app's list items ({summary, description}); names: id → name (for mother / father)
  function makeHandover(animalItem, logItems, o = {}) {
    const a = P(animalItem && animalItem.description), out = {};
    ANIMAL_KEEP.forEach((k) => { if (a[k] != null && a[k] !== "") out[k] = a[k]; });
    out.name = str(a.name || (animalItem && animalItem.summary)).trim() || "Animal";
    const nm = o.names || {};
    if (a.dam && nm[a.dam]) out.damName = nm[a.dam];
    if (a.sire && nm[a.sire]) out.sireName = nm[a.sire]; else if (typeof a.sireName === "string" && a.sireName) out.sireName = a.sireName;
    if (!out.damName && typeof a.damName === "string" && a.damName) out.damName = a.damName;
    if (str(o.breeder)) out.source = str(o.breeder).slice(0, 120);
    // every entry goes along (D9 #17): a date in another shape is sent read ("12/20/2026" as 2026-12-20), one that
    // can't be read as typed
    const log = (logItems || []).map((it) => P(it.description)).filter((d) => d.animalId === a.id && d.type && !LOG_SKIP.includes(d.type))
      .map((d) => { const e = { ...d }; ENTRY_DROP.forEach((k) => delete e[k]); delete e.animalId; if (!realDate(e.date) && rDate(e.date)) e.date = rDate(e.date); return e; })
      .sort((x, y) => (+x.sortKey || 0) - (+y.sortKey || 0));
    const file = { format: HANDOVER, version: 1, app: str(o.appName) || "Corkbark", made: str(o.made), id: str(a.id), animal: out, log };
    if (o.photo && /^data:image\/(jpeg|png|webp);base64,/.test(o.photo) && o.photo.length < 3e6) file.photo = o.photo;
    return JSON.stringify(file);
  }
  // R6 #27: the values in a hand-over file get the forms' own checks (weights over 0 up to 100,000 g, °F -40 to 150,
  // % 0 to 100, days 1 to 3,650, no future dates, a sex the app can read); a value that fails is left out and named
  // on the Add sheet (skipped), and an entry that can't stand without it (a weight with no grams, a future date) is too
  const LOCAL_TODAY = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const T_KEYS = ["tDay", "tNight", "bask", "water"], RH_KEYS = ["rhDay", "rhNight"];
  const TGT_NAME = { tDay: "Day Temp", tNight: "Night Temp", bask: "Basking Temp", water: "Water Temp", rhDay: "Day Humidity", rhNight: "Night Humidity" };
  // (E1 #5: the Animals spreadsheet's Care Targets column, so the round trip keeps the keeper's own targets and the guide's
  // don't replace them) "Day Temp 80–88°F; Night Temp 72–78°F; Day Humidity 40–60%; Lights On 7; Lights Off 19"
  const tgtText = (t) => {
    if (!t || typeof t !== "object") return "";
    const n = (x) => (typeof x === "number" && Number.isFinite(x) ? String(+x.toFixed(1)) : null), out = [];
    T_KEYS.concat(RH_KEYS).forEach((k) => { const v = t[k]; if (!Array.isArray(v) || v.length !== 2) return; const a = n(v[0]), b = n(v[1]); if (a == null || b == null) return; out.push(`${TGT_NAME[k]} ${a === b ? a : `${a}–${b}`}${RH_KEYS.includes(k) ? "%" : "°F"}`); });
    [["dayStart", "Lights On"], ["dayEnd", "Lights Off"]].forEach(([k, l]) => { if (Number.isInteger(t[k]) && t[k] >= 0 && t[k] <= 23) out.push(`${l} ${t[k]}`); });
    return out.join("; ");
  };
  const tgtRead = (txt) => {
    const t = {}, bad = [], s = str(txt);
    [["dayStart", "Lights On"], ["dayEnd", "Lights Off"]].forEach(([k, l]) => { const m = new RegExp(`${l}\\s*:?\\s*(\\d{1,2})\\b`, "i").exec(s); if (m && +m[1] <= 23) t[k] = +m[1]; else if (m) bad.push(`${l} ${m[1]} Not Used`); });
    T_KEYS.concat(RH_KEYS).forEach((k) => {
      const m = new RegExp(`${TGT_NAME[k]}\\s*:?\\s*(-?\\d+(?:\\.\\d+)?)\\s*(?:°?\\s*[fF%])?\\s*(?:[–\\-]|to)?\\s*(-?\\d+(?:\\.\\d+)?)?`, "i").exec(s); if (!m) return;
      const a = +m[1], b = m[2] != null ? +m[2] : a, lim = RH_KEYS.includes(k) ? [0, 100] : [-40, 150];
      if (a > b || a < lim[0] || b > lim[1]) { bad.push(`${TGT_NAME[k]} ${m[0].trim().slice(0, 30)} Not Used`); return; }
      t[k] = [a, b];
    });
    return { tgt: t, bad };
  };
  // entry fields: [min, max, whole number?, the label, the unit]
  const ENTRY_NUM = { grams: [0.01, 100000, false, "Weight", " g"], preyG: [0.01, 100000, false, "Prey Weight", " g"], count: [0, 100000, true, "How Many", ""], lengthIn: [0.1, 600, false, "Length", " in"], minutes: [1, 1440, false, "Minutes", " min"], tempF: [-40, 150, false, "Temp", "°F"], rh: [0, 100, false, "Humidity", "%"], days: [1, 365, true, "Course", " Days"], doseMl: [0.001, 1000, false, "Dose", " mL"], good: [0, 500, true, "Good", ""], slugs: [0, 500, true, "Slugs", ""], still: [0, 500, true, "Stillborn", ""], incF: [50, 110, false, "Incubator Temp", "°F"], incRh: [0, 100, false, "Incubator Humidity", "%"] };
  const rNum = (v) => { const m = RM(); return m ? m.num(v) : numOrNull(v); };
  const B_COUNT = ["clutch", "birth", "hatch", "eggloss"];
  // text with a year after this one ("2099", "Spring 2099") is in the future (the scripts refuse it, R7)
  const futureYear = (v, today) => (str(v).match(/\b\d{4}\b/g) || []).some((y) => +y > +String(today).slice(0, 4));
  const addDaysIso = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
  const show = (v) => { try { return str(v && typeof v === "object" ? JSON.stringify(v) : v).slice(0, 24); } catch (e) { return "?"; } };
  function checkAnimal(animal, raw, today, bad) {
    const name = (k) => ({ feedDays: "Feeds Every", preyPct: "Prey Size", checkup: "Checkup", hatched: "Hatched", sex: "Sex", lengthIn: "Length" })[k] || k;
    ["feedDays", "preyPct", "checkup", "lengthIn"].forEach((k) => { if (raw[k] != null && raw[k] !== "" && animal[k] == null) bad.push(`${name(k)} ${show(raw[k])} Not Used`); });
    if (animal.preyPct && !(animal.preyPct[1] <= 100)) { bad.push(`Prey Size ${show(raw.preyPct)} Not Used`); delete animal.preyPct; }
    if (animal.sex != null) { const m = RM(), sx = m ? m.sexOf(animal.sex) : ["Male", "Female", "Unknown"].includes(animal.sex) ? animal.sex : ""; if (sx) animal.sex = sx; else { bad.push(`Sex ${show(animal.sex)} Not Used`); delete animal.sex; } }
    if (animal.hatched != null) {
      if (calDate(animal.hatched) && (animal.hatched > today || animal.hatched < "1900-01-01")) { bad.push(`Hatched ${animal.hatched} ${animal.hatched > today ? "Is In The Future" : "Is Too Long Ago"}: Not Used`); delete animal.hatched; }
      else if (!calDate(animal.hatched) && futureYear(animal.hatched, today)) { bad.push(`Hatched ${show(animal.hatched)} Is In The Future: Not Used`); delete animal.hatched; }
      else if (!calDate(animal.hatched) && /^\d{1,4}[-/.]\d{1,2}(?:[-/.]\d{1,4})?$/.test(animal.hatched)) bad.push(`Hatched ${show(animal.hatched)} Isn't A Date: Kept As Typed`);
    }
    if (animal.tgt) Object.keys(animal.tgt).forEach((k) => {
      // (Lights On / Off: a whole hour 0-23; another value is left out and named, never failing the whole hand-over: R9 #13)
      if (k === "dayStart" || k === "dayEnd") { const h = typeof animal.tgt[k] === "string" && /^\s*\d{1,2}\s*$/.test(animal.tgt[k]) ? +animal.tgt[k] : animal.tgt[k]; if (Number.isInteger(h) && h >= 0 && h <= 23) animal.tgt[k] = h; else { bad.push(`${k === "dayStart" ? "Lights On" : "Lights Off"} ${show(animal.tgt[k])} Not Used`); delete animal.tgt[k]; } return; }
      const v = animal.tgt[k], lim = T_KEYS.includes(k) ? [-40, 150] : RH_KEYS.includes(k) ? [0, 100] : null; if (!lim) return;
      const r = Array.isArray(v) ? v : [v, v], ok = r.length === 2 && r.every((n) => n == null || (typeof n === "number" && n >= lim[0] && n <= lim[1])) && r.some((n) => n != null) && !(r[0] != null && r[1] != null && r[0] > r[1]);
      if (!ok) { bad.push(`${TGT_NAME[k]} ${show(v)} Not Used`); delete animal.tgt[k]; }
    });
    const rawCare = isObj(raw.care) ? raw.care : {};
    // (a care left blank in the file loses nothing, so it isn't listed, R7)
    if (animal.care) Object.keys(rawCare).forEach((k) => { const n = animal.care[k]; if (n == null || !(n >= 1 && n <= 3650)) { if (rawCare[k] != null && rawCare[k] !== "") bad.push(`Care Every ${show(rawCare[k])} Days Not Used`); delete animal.care[k]; } });
    // a care start in the future would put the care off for years (R7: "2099-01-01")
    if (animal.careSet) Object.keys(animal.careSet).forEach((k) => { if (animal.careSet[k] > today) { bad.push(`Care Start ${animal.careSet[k]} Is In The Future: Not Used`); delete animal.careSet[k]; } });
    ["feedMode", "stage"].forEach((k) => { if (raw[k] != null && raw[k] !== "" && animal[k] == null) bad.push(`${k === "stage" ? "Life Stage" : "Feeding"} ${show(raw[k])} Not Used`); });
    // R8: a type the app doesn't have is left out, and text longer than the app's boxes (reptilelogic.js) is cut and named,
    // so one long note never stops the whole hand-over
    if (animal.group != null && !["snake", "lizard", "amphibian", "turtle", "other"].includes(animal.group)) { bad.push(`Type ${show(animal.group)} Not Used`); delete animal.group; }
    Object.entries(TXT_MAX).forEach(([k, [max, label]]) => { if (typeof animal[k] === "string" && animal[k].length > max) { bad.push(`${label} Is Longer Than ${max.toLocaleString("en-US")} Characters: Cut To Fit`); animal[k] = animal[k].slice(0, max); } });
    // (R10 #6: an own care item's name longer than its box is cut and named too, as the other text is)
    if (Array.isArray(animal.careOwn)) animal.careOwn.forEach((c) => { if (c.name.length > 40) { bad.push(`Own Care Item ${show(c.name.slice(0, 20).trim())}… Is Longer Than 40 Characters: Cut To Fit`); c.name = c.name.slice(0, 40).trim(); } });
  }
  // one entry: {e} with the fields that fail taken out, or null when the entry itself is left out
  function checkEntry(e, today, bad) {
    const m = RM(), lab = (m && m.LABEL[e.type]) || e.type, d = rDate(e.date), when = d ? md(d) : show(e.date);
    if (d && (d > today || d < "1990-01-01")) { bad.push(`${lab} ${md(d)}: ${d > today ? "Date Is In The Future" : "Date Is Too Long Ago"}, Not Used`); return null; }
    if (e.date != null && e.date !== "" && !d) bad.push(`${lab} ${show(e.date)}: Date Not Read, Kept As Typed`);
    const x = { ...e }, why = [];
    // R7: the order comes from the date, never the file's own sort key (a Dec 1 feed keyed after a Dec 19 one isn't the last
    // feed); a key or time stamp that sits on the entry's own day is kept, for the order within a day
    const base = d ? Date.parse(d + "T00:00:00Z") : null, onDay = (v) => typeof v === "number" && isFinite(v) && base != null && Math.abs(v - base) < 2 * 86400000;
    if (!onDay(x.sortKey)) { if (base != null) x.sortKey = base + 43200000; else delete x.sortKey; }
    if (x.ts != null && !onDay(x.ts)) delete x.ts;
    // the forms' own limits by kind: a clutch or litter of 1 to 500, hatched / lost 1 to 500, an Expected Hatch on or after
    // the laid date and within a year (R7: 9,999 eggs due in 2099)
    const lim = (k) => (k === "count" && (B_COUNT.includes(x.type)) ? [1, 500, true, x.type === "hatch" ? "How Many Hatched" : "Eggs Laid", ""] : ENTRY_NUM[k]);
    if (x.expect != null && x.expect !== "") { const ex = rDate(x.expect); if (!ex || (d && (ex < d || ex > addDaysIso(d, 365)))) { why.push(`Expected Hatch ${show(x.expect)}`); delete x.expect; } }
    if (x.type === "care" && !(typeof x.care === "string" && /^(own_[\w-]{1,40}|mist|water|spot|substrate|dust|soak)$/.test(x.care))) { bad.push(`${lab} ${when}: Care ${show(x.care) || "(None)"} Isn't One The App Knows, Entry Not Used`); return null; }
    Object.keys(ENTRY_NUM).forEach((k) => {
      if (x[k] == null || x[k] === "") return;
      const [lo, hi, int, label, unit] = lim(k), n = rNum(x[k]);
      if (n == null || n < lo || n > hi || (int && n !== Math.trunc(n))) { why.push(`${label} ${show(x[k])}${n != null ? unit : ""}`); delete x[k]; }
    });
    if (x.quality != null && !/^[\w\s'-]{1,40}$/.test(str(x.quality))) { why.push(`Shed Quality ${show(x.quality)}`); delete x.quality; }
    // (a weight with no grams or a reading with neither number left is no entry at all: one line for it)
    const gone = (x.type === "weight" && x.grams == null) || (x.type === "reading" && x.tempF == null && x.rh == null) || (x.type === "clutch" && x.count == null);
    if (gone) { bad.push(`${lab} ${when}: ${why.join(" · ") || (x.type === "weight" ? "No Weight" : x.type === "clutch" ? "No Eggs Laid" : "No Temp Or Humidity")} · Entry Not Used`); return null; }
    why.forEach((w) => bad.push(`${lab} ${when}: ${w} Not Used`));
    return x;
  }
  // → null (not a hand-over file), {ok: false, error}, or {ok: true, animal, log, photo, made, app, id, skipped}
  // o.today: the phone's day (YYYY-MM-DD) that no date may be after
  function readHandover(text, o = {}) {
    const raw = str(text).replace(/^\uFEFF/, "").trim();
    if (!/^\{/.test(raw) || !raw.slice(0, 300).includes(HANDOVER)) return null;
    let b; try { b = JSON.parse(raw); } catch (e) { return { ok: false, error: "This Hand-Over File Is Damaged Or Cut Off: Nothing Was Changed" }; }
    if (!isObj(b) || b.format !== HANDOVER) return null;
    // (no version: a first-version file, as a backup: Duet E10 #6)
    const ver = b.version == null ? 1 : b.version;
    if (typeof ver === "number" && Number.isInteger(ver) && ver > 1) return { ok: false, error: "This Hand-Over File Is From A Newer Version: Update The App First" };
    if (ver !== 1) return { ok: false, error: "This Hand-Over File Is Damaged (Its Version Number Can't Be Read): Nothing Was Changed" };
    if (!isObj(b.animal) || !str(b.animal.name).trim()) return { ok: false, error: "This Hand-Over File Has No Animal In It" };
    // only what the seller's phone writes, in the types it writes them (a crafted or damaged file can't add more)
    const animal = {};
    ANIMAL_KEEP.concat(["damName", "sireName", "source"]).forEach((k) => { const v = keepField(k, b.animal[k]); if (v != null) animal[k] = v; });
    animal.name = str(b.animal.name).trim().slice(0, 80);
    const today = calDate(o.today) ? o.today : LOCAL_TODAY(), skipped = [];
    checkAnimal(animal, b.animal, today, skipped);
    const log = (Array.isArray(b.log) ? b.log : []).filter((e) => isObj(e) && (e.date == null || typeof e.date === "string") && typeof e.type === "string" && HO_TYPES.includes(e.type)).slice(0, 20000)
      .map((e) => (calDate(e.date) || !rDate(e.date) ? e : { ...e, date: rDate(e.date) }))
      .map((e) => { const x = {}; for (const [k, v] of Object.entries(e)) { if (ENTRY_DROP.includes(k) || k === "animalId" || k === "__proto__") continue; if (v == null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") x[k] = typeof v === "string" ? v.slice(0, 2000) : v; else if (smallJson(v)) x[k] = v; } return x; })
      .map((e) => checkEntry(e, today, skipped)).filter(Boolean);
    const photo = typeof b.photo === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.photo) ? b.photo : "";
    return { ok: true, animal, log, photo, made: str(b.made), app: str(b.app) || "Corkbark", id: str(b.id), skipped: skipped.slice(0, 50), skippedMore: Math.max(0, skipped.length - 50) };
  }
  // what adding it would do: the name it gets (a second "Pumpkin" becomes "Pumpkin 2"), its entries, and whether it was
  // added before (the same file again: every entry already in). existing: the app's animal and log items.
  function handoverPlan(h, existing = {}) {
    const animals = (existing.animals || []).map((it) => ({ it, d: P(it.description) }));
    const keys = new Set((existing.log || []).map((it) => P(it.description).importKey).filter(Boolean));
    const key = (e) => `ho-${hash(`${h.id}|${h.made}|${e.id || ""}|${e.type}|${e.date}`)}`;
    const entries = h.log.map((e) => ({ ...e, importKey: key(e) }));
    const fresh = entries.filter((e) => !keys.has(e.importKey));
    const again = entries.length > 0 && !fresh.length;
    const taken = new Set(animals.map((x) => str(x.it.summary).toLowerCase()));
    let name = h.animal.name, n = 2;
    // ("Hatchling #3" becomes "Hatchling #3 (2)", not "Hatchling #3 2")
    while (taken.has(name.toLowerCase())) name = /\d$/.test(h.animal.name) ? `${h.animal.name} (${n++})` : `${h.animal.name} ${n++}`;
    const counts = Object.create(null); entries.forEach((e) => { counts[e.type] = (counts[e.type] || 0) + 1; });
    return { name, entries: fresh, again, counts, total: entries.length };
  }

  // ================= spreadsheets =================
  // the columns a keeper's file can have: heading words (lowercase, units and punctuation taken off) → what it is
  // (importfix: an animals list's Last Fed, Feeds Every, Prey, Last Shed, Weight, Breeder / Source and Freezer Feeder are read,
  // the app's own Animals export headings included, so an export imports back: test5985-5987)
  const SYN = [
    ["lastfed", ["last fed", "last feed", "last feeding", "last fed on", "date last fed", "last meal", "fed last", "last fed date"]],
    ["feeddays", ["feed every", "feeds every", "feeding every", "feed interval", "feeding interval", "feed frequency", "feeding frequency", "interval", "every", "days between feeds", "feed every days", "feeds every days", "feeding schedule"]],
    ["feedmode", ["feeding mode", "feed mode", "feeding tracked"]],
    ["lastshed", ["last shed", "last shed date", "last shed on", "date last shed", "last molt", "last slough"]],
    ["lastweigh", ["last weighed", "weighed on", "last weight date", "weigh date", "date weighed", "last weigh in"]],
    ["source", ["breeder source", "breeder", "source", "bought from", "seller", "vendor", "origin", "supplier", "from breeder"]],
    ["freezer", ["freezer feeder", "freezer item", "freezer size", "freezer"]],
    ["tempday", ["day temps", "day temp", "day temperature", "day temperatures"]],
    ["tempnight", ["night temps", "night temp", "night temperature", "night temperatures"]],
    ["lineage", ["lineage", "bloodline", "parents", "line"]],
    ["mother", ["mother", "dam", "mom", "mum"]],
    ["father", ["father", "sire", "dad"]],
    ["enctype", ["enclosure type", "tank type", "cage type", "enclosure kind"]],
    ["encsize", ["enclosure size", "tank size", "cage size", "enclosure dimensions"]],
    ["archived", ["archived", "archive"]],
    ["caretargets", ["care targets", "care target", "targets"]],
    ["name", ["name", "animal", "animal name", "pet", "pet name", "reptile", "snake", "gecko", "lizard", "frog", "nickname", "animal id", "id", "tag", "subject"]],
    ["species", ["species", "common name", "scientific name", "breed", "kind", "animal type", "species name"]],
    ["morph", ["morph", "morphs", "genetics", "traits", "gene", "genes", "visual", "visuals", "phenotype", "color", "colour"]],
    ["hets", ["hets", "het", "possible hets", "het for", "hets for"]],
    ["sex", ["sex", "gender"]],
    ["hatched", ["hatched", "hatch date", "date hatched", "dob", "date of birth", "birth date", "birthdate", "birthday", "born", "hatch", "hatchdate"]],
    ["acquired", ["acquired", "acquired on", "date acquired", "acquisition date", "purchased", "purchase date", "date purchased", "bought", "adopted", "got"]],
    ["enclosure", ["enclosure", "tank", "tub", "rack", "cage", "viv", "vivarium", "terrarium", "location", "habitat"]],
    ["notes", ["notes", "note", "comments", "comment", "remarks", "details", "description", "memo"]],
    ["date", ["date", "day", "when", "timestamp", "datetime", "date time", "time stamp", "logged", "logged on", "recorded", "recorded at", "created", "created at", "event date", "feeding date", "fed on", "date fed"]],
    ["time", ["time", "time of day", "hour"]],
    ["event", ["event", "type", "activity", "action", "event type", "log type", "record type", "entry type", "what happened", "category", "entry"]],
    ["weight", ["weight", "weight g", "weight grams", "weight oz", "weight lb", "weight lbs", "weight kg", "grams", "mass", "body weight", "weighed", "wt"]],
    ["prey", ["prey", "food", "item", "feeder", "meal", "prey item", "food item", "feeder item", "prey type", "food type", "what fed", "fed", "feeding", "diet"]],
    ["preyg", ["prey weight", "food weight", "feeder weight", "prey size g", "prey grams"]],
    ["count", ["count", "qty", "quantity", "how many", "amount", "number"]],
    ["result", ["refused", "ate", "accepted", "took it", "result", "outcome", "status", "eaten", "success"]],
    ["shed", ["shed", "shed quality", "shedding", "molt", "slough"]],
    ["length", ["length", "length in", "length inches", "length cm", "size"]],
    ["temp", ["temp", "temperature", "temp f", "temp c", "temperature f", "temperature c", "temperature fahrenheit", "temperature celsius", "air temp", "air temperature", "probe", "temp1"]],
    ["rh", ["humidity", "rh", "relative humidity", "hum", "humidity %", "humidity1"]],
  ];
  const LABEL = { caretargets: "Care Targets", mother: "Mother", father: "Father", lastfed: "Last Fed", feeddays: "Feeds Every", feedmode: "Feeding Mode", lastshed: "Last Shed", lastweigh: "Last Weighed", source: "Breeder / Source", freezer: "Freezer Feeder", tempday: "Day Temps", tempnight: "Night Temps", lineage: "Lineage", enctype: "Enclosure Type", encsize: "Enclosure Size", archived: "Archived", name: "Animal", species: "Species", morph: "Morph", hets: "Hets", sex: "Sex", hatched: "Hatched", acquired: "Acquired", enclosure: "Enclosure", notes: "Notes", date: "Date", time: "Time", event: "What Happened", weight: "Weight", prey: "Food", preyg: "Prey Weight", count: "How Many", result: "Ate / Refused", shed: "Shed", length: "Length", temp: "Temperature", rh: "Humidity" };
  const clean = (h) => str(h).toLowerCase().replace(/[_\-./]+/g, " ").replace(/\([^)]*\)|\[[^\]]*\]|[°%#:*?]/g, " ").replace(/\b(fahrenheit|celsius)\b/g, (m) => m).replace(/\s+/g, " ").trim();
  function heading(h) {
    const raw = str(h).toLowerCase(), c = clean(h);
    if (!c) return null;
    // a sensor app's long headings: "Timestamp for sample frequency every 1 min", "Temperature_Celsius(°C)"
    if (/^time ?stamp|^date ?time/.test(c)) return "date";
    if (/^(day|night) temp/.test(c)) return c.startsWith("day") ? "tempday" : "tempnight";
    if (/^temp|temperature/.test(c)) return "temp";
    if (/humid|^rh\b/.test(c)) return "rh";
    for (const [to, words] of SYN) if (words.includes(c)) return to;
    for (const [to, words] of SYN) if (words.some((w) => w.length > 3 && (c.startsWith(w + " ") || c.endsWith(" " + w)))) return to;
    if (/\bweight\b|\bgrams?\b/.test(raw)) return "weight";
    return null;
  }
  // a column's unit from its heading or its cells
  const unitOf = (h, samples) => {
    const t = `${str(h)} ${samples.slice(0, 20).join(" ")}`.toLowerCase();
    // "Temperature_Celsius", "Temperature(℃)" (SwitchBot), "Temp °C", "24.0 °C", "Temp_C"
    return { c: /[°º]\s*c\b|℃|\(c\)|celsius|\btemp(erature)?[\s_]*c\b|_c\b|\bdeg\s*c\b/.test(t) && !/[°º]\s*f\b|℉|fahrenheit|\(f\)/.test(t), f: /[°º]\s*f\b|℉|fahrenheit|\(f\)|\btemp(erature)?[\s_]*f\b|_f\b/.test(t), oz: /\boz\b|ounce/.test(t), lb: /\blbs?\b|pound/.test(t), kg: /\bkg\b|kilo/.test(t), cm: /\bcm\b|centimet/.test(t) };
  };
  // what one cell of "What Happened" means
  function eventOf(s) {
    const t = str(s).toLowerCase().trim();
    if (!t) return null;
    if (/refus|reject|declin|didn'?t eat|did not eat|not eat|no eat|missed|strike/.test(t)) return "refuse";
    if (/^(fed|feed|feeding|ate|eat|meal|food)|\bfed\b|\bfeeding\b/.test(t)) return "feed";
    if (/shed|slough|molt|moult/.test(t)) return /blue|opaque|pre/.test(t) ? "blue" : "shed";
    if (/blue|opaque|pre-?shed/.test(t)) return "blue";
    if (/weigh|weight|mass/.test(t)) return "weight";
    if (/clean|substrate|spot/.test(t)) return "clean";
    if (/poop|waste|urate|fec|defecat|stool|bowel/.test(t)) return "waste";
    if (/handl/.test(t)) return "handle";
    if (/vet/.test(t)) return "vet";
    if (/temp|humid|reading/.test(t)) return "reading";
    if (/note|comment|observ/.test(t)) return "note";
    return "other";
  }
  const SHED_Q = (s) => { const t = str(s).toLowerCase(); if (!t || /^(y|yes|x|1|true|✓|done)$/.test(t)) return "clean"; if (/eye ?cap/.test(t)) return "eyecaps"; if (/stuck|retain|bad|poor/.test(t)) return "stuck"; if (/piece|partial|patch|section/.test(t)) return "pieces"; return "clean"; };
  const REFUSED = (s) => /^(n|no|false|0|refused|reject|rejected|declined|x\s*refused|didn'?t eat|not eaten|missed)$/i.test(str(s).trim());

  // what each kind of file reads (any other column is Not Used, and the preview says so at its top)
  const ANIMAL_COLS = ["name", "species", "morph", "hets", "sex", "hatched", "acquired", "enclosure", "notes"];
  const USE = {
    animals: ANIMAL_COLS.concat(["temp", "rh", "weight", "prey", "lastfed", "feeddays", "feedmode", "lastshed", "lastweigh", "source", "freezer", "tempday", "tempnight", "lineage", "enctype", "encsize", "archived", "caretargets", "mother", "father"]),
    log: ANIMAL_COLS.concat(["date", "time", "event", "weight", "prey", "preyg", "count", "result", "shed", "length", "temp", "rh"]),
    sensor: ["date", "time", "temp", "rh"],
  };
  // one sheet → {ok, kind: "animals" | "log" | "sensor", cols, rows, ask: {order}} or {ok: false, error}
  // X: SiphonImport (headerRow, readDate, dateOrder, readValue, readTime)
  function analyze(sheet, X) {
    const rows = (sheet && sheet.rows) || [];
    if (!rows.length) return { ok: false, error: "That File Is Empty" };
    // the heading row: among the first 15, the one with the most headings we know
    let h = 0, best = -1;
    for (let i = 0; i < Math.min(15, rows.length); i++) { const n = (rows[i] || []).filter((c) => heading(c)).length; if (n > best) { best = n; h = i; } }
    const head = rows[h] || [], data = rows.slice(h + 1).filter((r) => r.some((c) => str(c).trim()));
    const cols = head.map((c, i) => ({ i, heading: str(c).trim(), to: heading(c) })).filter((c) => c.heading);
    // a "Fed" column of Yes / No says whether it ate (the food is another column)
    cols.forEach((c) => { if (c.to !== "prey") return; const v = data.slice(0, 200).map((r) => str(r[c.i]).trim()).filter(Boolean); if (v.length && v.filter((x) => /^(y|yes|n|no|true|false|x|1|0|refused)$/i.test(x)).length >= v.length * 0.6) c.to = "result"; });
    // only the first column of each kind is used ("Weight" then "Weight (oz)": the first)
    const seen = new Set();
    // (the app's own export gives the weight twice, in g and in oz: the second is the same weight, left out quietly)
    cols.forEach((c) => { if (c.to && seen.has(c.to)) { if (c.to === "weight" && /\boz\b|ounce/i.test(c.heading)) c.same = true; c.to = null; } else if (c.to) seen.add(c.to); });
    const has = (k) => cols.some((c) => c.to === k);
    // "Type" holding species names, not events: it's the species
    const ev = cols.find((c) => c.to === "event");
    if (ev && !has("species")) { const vals = data.slice(0, 200).map((r) => str(r[ev.i]).trim()).filter(Boolean); const known = vals.filter((v) => eventOf(v) !== "other").length; if (vals.length && known < vals.length / 2) ev.to = "species"; }
    cols.forEach((c) => { const s = data.slice(0, 40).map((r) => str(r[c.i]).trim()).filter(Boolean); c.samples = s.slice(0, 3); c.unit = unitOf(c.heading, s); c.unitHead = unitOf(c.heading, []); });
    // decimal commas all through the file ("24,0", "1250,5"): a European file (as Siphon reads it)
    const allV = cols.flatMap((c) => data.slice(0, 100).map((r) => str(r[c.i]).trim()).filter(Boolean));
    const dcN = allV.filter((v) => /^-?\d+,\d{1,2}(\s*[a-z%°]*)?$/i.test(v)).length, dotN = allV.filter((v) => /^-?\d+\.\d{1,2}(\s*[a-z%°]*)?$/i.test(v)).length;
    const dc = sheet.delim === ";" ? dotN <= dcN : dcN >= 1 && dotN === 0;
    // a temperature column that doesn't say its unit: all of it under 50 can't be °F air for a reptile or frog, so it's °C
    cols.forEach((c) => {
      if (c.to !== "temp" || c.unit.c || c.unit.f) return;
      const nums = data.slice(0, 2000).map((r) => X.readValue(str(r[c.i]), dc).v).filter((v) => v != null);
      if (nums.length && Math.max(...nums) < 50) c.unit = { ...c.unit, c: true, byRange: true };
    });
    const log = has("event") || has("weight") || has("prey") || has("shed") || has("result");
    let kind = null;
    if ((has("temp") || has("rh")) && has("date") && !has("name")) kind = "sensor";
    else if (has("name") && has("date") && (log || has("temp") || has("rh") || has("notes"))) kind = "log";
    else if (has("name") && !has("date")) kind = "animals";
    else if (has("name") && (has("species") || has("morph") || has("sex") || has("hatched"))) kind = "animals";
    if (!kind) return { ok: false, error: has("name") ? "This File Has Animals But No Dates Or Details: Add A Date Column, Or Species And Sex" : "Couldn't Find Animal Names, Dates Or Readings In This File: The First Row Should Name The Columns (Name, Date, Weight…)" };
    const dcols = cols.filter((c) => ["date", "hatched", "acquired"].includes(c.to));
    const cells = []; dcols.forEach((c) => data.slice(0, 2000).forEach((r) => { const v = str(r[c.i]).trim(); if (v) cells.push(v); }));
    // an animals list's "Shed" column of dates is its Last Shed
    if (kind === "animals" && !has("lastshed")) { const sc = cols.find((c) => c.to === "shed"); if (sc) { const v = data.slice(0, 200).map((r) => str(r[sc.i]).trim()).filter(Boolean); if (v.length && v.filter((x) => X.readDate(x, "mdy") || X.readDate(x, "dmy")).length >= v.length * 0.6) sc.to = "lastshed"; } }
    ["lastfed", "lastshed", "lastweigh"].forEach((k) => cols.filter((c) => c.to === k).forEach((c) => dcols.push(c)));
    dcols.forEach((c) => { if (["lastfed", "lastshed", "lastweigh"].includes(c.to)) data.slice(0, 2000).forEach((r) => { const v = str(r[c.i]).trim(); if (v) cells.push(v); }); });
    const order = X.dateOrder(cells);
    // the preview names only what this kind of file really imports (c-migrate: Prey, Last Shed and Weight were "read" and lost)
    const use = new Set(USE[kind]), read = (c) => c.to && use.has(c.to);
    return { ok: true, kind, cols, rows: data, dc, order: order.order, askOrder: !!order.ask, used: cols.filter(read).map((c) => c.heading), unused: cols.filter((c) => !read(c) && !c.same).map((c) => c.heading) };
  }

  // the analysis → what would be added. ctx: {X, M (ReptileModel: titleCase, guessGroup), existing: {animals, log},
  // order ("mdy" | "dmy"), animalId (a sensor file's animal), today}
  function plan(an, ctx) {
    const X = ctx.X, today = ctx.today, order = ctx.order || an.order;
    const col = (k) => an.cols.find((c) => c.to === k);
    const cell = (r, k) => { const c = col(k); return c ? str(r[c.i]).trim() : ""; };
    const title = (s) => (ctx.M && ctx.M.titleCase ? ctx.M.titleCase(s) : s);
    const existing = (ctx.existing.animals || []).map((it) => ({ name: str(it.summary), d: P(it.description) }));
    const byName = new Map(existing.map((x) => [x.name.toLowerCase(), x]));
    const logs = (ctx.existing.log || []).map((it) => P(it.description));
    const keys = new Set(logs.map((d) => d.importKey).filter(Boolean));
    // by hand already: the same animal, kind and day (and the same weight / reading)
    const handKey = (aid, type, date, v) => `${aid}|${type}|${date}|${v == null ? "" : v}`;
    const hand = new Set();
    logs.forEach((d) => { if (!d.animalId) return; hand.add(handKey(d.animalId, d.type, d.date)); if (d.type === "weight") hand.add(handKey(d.animalId, "weight", d.date, +d.grams)); });
    const dateOf = (s) => { const r = X.readDate(s, order); return r && r.date <= today ? r : null; };
    const grams = (v, u) => (u.kg ? v * 1000 : u.lb ? v * 453.592 : u.oz ? v * 28.3495 : v);
    // a unit written in the cell wins over the heading's ("1 lb" in a Prey Weight (g) column is 453.6 g, D9 #30)
    const cellUnit = (s, u) => { const t = str(s).toLowerCase(); if (/\d\s*(lbs?|pounds?)\b/.test(t)) return { lb: true }; if (/\d\s*(oz|ounces?)\b/.test(t)) return { oz: true }; if (/\d\s*(kg|kilos?|kilograms?)\b/.test(t)) return { kg: true }; if (/\d\s*(g|grams?|gr)\b/.test(t)) return {}; return u || {}; };
    const tempF = (v, u) => (u.c ? v * 9 / 5 + 32 : v);
    const r1 = (x) => Math.round(x * 10) / 10;
    const out = { kind: an.kind, animals: [], entries: [], dupes: 0, bad: [], since: null, until: null, readingsRead: 0 };
    const addBad = (row, why) => { if (out.bad.length < 50) out.bad.push(`Row ${row}: ${why}`); else out.badMore = (out.badMore || 0) + 1; };
    const rowNo = (i) => i + 2; // the heading is row 1 (close enough when there are notes above it)
    const span = (d) => { if (!out.since || d < out.since) out.since = d; if (!out.until || d > out.until) out.until = d; };
    // an animal by name: one already on the phone, one this file adds, or a new one (with what the row says about it)
    const newAnimals = new Map();
    // (R9 #18: text longer than the app's boxes is cut to fit and named, as Hand Over names it, AGENTS.md Corkbark R8)
    // a cut never ends in half an emoji (a lone surrogate shows as "\ufffd": E10 #8)
    const cut16 = (s, n) => { s = String(s); if (s.length <= n) return s; const c = s.charCodeAt(n - 1); return s.slice(0, c >= 0xD800 && c <= 0xDBFF ? n - 1 : n); };
    const cutTo = (v, max, label, row) => { if (v.length <= max) return v; if (row != null) addBad(row, `${label} Is Longer Than ${max.toLocaleString("en-US")} Characters: Cut To Fit`); return cut16(v, max).trim(); };
    const animalFor = (name, r) => {
      const nm0 = title(String(name).replace(/[\u200B\u200C\u2060\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069]|(?<!\p{Extended_Pictographic}\uFE0F?)\u200D|\u200D(?!\p{Extended_Pictographic})/gu, "").replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim()), nm = cut16(nm0, 60).trim(); // (invisible characters out, E10 #7; never half an emoji, E10 #8; reptile_update takes a name of up to 60, R8)
      if (!nm) return null;
      const ex = byName.get(nm.toLowerCase());
      if (ex) return { id: ex.d.id, name: ex.name, old: true };
      let a = newAnimals.get(nm.toLowerCase());
      if (!a) { a = { name: nm, changes: {}, rows: 0 }; newAnimals.set(nm.toLowerCase(), a); out.animals.push(a); if (r && nm0.length > 60) cutTo(nm0, 60, "Name", rowNo(an.rows.indexOf(r))); }
      a.rows++;
      if (r) {
        const ch = a.changes, put = (k, v) => { if (v && ch[k] == null) ch[k] = v; }, rn = rowNo(an.rows.indexOf(r));
        const putT = (k, v, max, label) => { if (v && ch[k] == null) ch[k] = cutTo(v, max, label, rn); };
        putT("species", title(cell(r, "species")), 80, "Species"); putT("morph", cell(r, "morph"), 120, "Morph"); putT("hets", cell(r, "hets"), 120, "Hets");
        const sx = cell(r, "sex").toLowerCase(), sxv = /^(m|male|1\.0|♂)/.test(sx) ? "Male" : /^(f|female|0\.1|♀)/.test(sx) ? "Female" : /^(u|unknown|unsexed|0\.0\.1)\b/.test(sx) ? "Unknown" : "";
        if (sx && !sxv && !ch.sex) addBad(rowNo(an.rows.indexOf(r)), `Sex ${cell(r, "sex").slice(0, 20)} Not Read: Not Used`);
        put("sex", sxv);
        // a Hatched / Acquired that isn't a date ("Spring 2024", "2024") is kept as typed; a future one is named
        for (const k of ["hatched", "acquired"]) {
          const raw = cell(r, k); if (!raw) continue;
          const d = X.readDate(raw, order);
          if ((d && d.date > today) || (!d && futureYear(raw, today))) addBad(rowNo(an.rows.indexOf(r)), `${LABEL[k]} ${raw.slice(0, 20)} Is In The Future: Not Used`);
          else {
            // (R6 #35: a date shape that isn't a real date, "2026-02-30", "13/40/2025", "12/26", is named; "Spring 2024" isn't)
            // (R7: a real date before 1900 is named and not used, not called "Isn't A Date")
            const ys = raw.trim().match(/^(\d{4})-\d{2}-\d{2}$/);
            if (!d && ys && +ys[1] < 1900) { if (!ch[k]) addBad(rowNo(an.rows.indexOf(r)), `${LABEL[k]} ${raw.slice(0, 20)} Is Too Long Ago: Not Used`); continue; }
            if (!d && /^\d{1,4}\s*[-/.]\s*\d{1,2}(?:\s*[-/.]\s*\d{1,4})?$/.test(raw.trim()) && !ch[k]) addBad(rowNo(an.rows.indexOf(r)), `${LABEL[k]} ${raw.slice(0, 20)} Isn't A Date: Kept As Typed`);
            put(k, d ? d.date : raw.slice(0, 40));
          }
        }
        // Temp and Humidity in an animals list: kept as typed, the way the dashboard keeps them (a range also reads as a target)
        // (R7: a number outside the boxes' limits, °F -40 to 150, % 0 to 100, is named and not used)
        if (an.kind === "animals") [["tempDay", "temp", -40, 150, "Temp"], ["humidity", "rh", 0, 100, "Humidity"]].forEach(([k, c, lo, hi, lab]) => {
          const raw = cell(r, c); if (!raw || ch[k] != null) return;
          const rg = rRange(raw) || [rNum(raw)].filter((x) => x != null);
          if (rg.some((x) => x < lo || x > hi)) { addBad(rowNo(an.rows.indexOf(r)), `${lab} ${raw.slice(0, 20)} Out Of Range (${lo} To ${hi}): Not Used`); return; }
          putT(k, raw, 60, lab);
        });
        putT("enclosure", cell(r, "enclosure"), 60, "Enclosure");
        if (an.kind === "animals") putT("notes", cell(r, "notes"), 2000, "Notes");
      }
      return { key: nm.toLowerCase(), name: nm, add: a };
    };
    // (E4 #1: the same row twice in one file, a hatchling fed morning and evening, is two entries: the second's key
    // carries "#2", so it comes in and the same file again still adds nothing, as Siphon's importer keeps a repeated row)
    const seenRow = new Map();
    const push = (aRef, type, date, f, i, v) => {
      const aid = aRef.old ? aRef.id : `new:${aRef.key}`;
      const base = [aRef.name.toLowerCase(), type, date, f.time || "", v == null ? "" : v, f.prey || "", f.quality || "", f.note || ""].join("|");
      const nth = (seenRow.get(base) || 0) + 1; seenRow.set(base, nth);
      const importKey = `im-${hash(nth === 1 ? base : `${base}|#${nth}`)}`;
      // (a by-hand entry that day matches the first of them only)
      if (keys.has(importKey) || (nth === 1 && aRef.old && (type === "weight" ? hand.has(handKey(aid, "weight", date, v)) : type === "reading" ? false : hand.has(handKey(aid, type, date))))) { out.dupes++; return; }
      keys.add(importKey);
      out.entries.push({ animal: aRef.name, newKey: aRef.old ? null : aRef.key, type, date, importKey, ...f, row: rowNo(i) });
      span(date);
    };
    if (an.kind === "animals") {
      // what tells two animals of one name apart: species, sex, hatch date, morph (both given and different)
      const facts = (r) => ["species", "sex", "hatched", "morph"].map((k) => cell(r, k).toLowerCase().replace(/\s+/g, " ").replace(/^(m|male|1\.0|♂)$/, "male").replace(/^(f|female|0\.1|♀)$/, "female"));
      const clash = (a, b) => a.some((v, i) => v && b[i] && v !== b[i]);
      // an animal on the phone against a row: species, sex and hatch date (not the morph, which a keeper edits)
      const sexN = (v) => String(v || "").toLowerCase().trim().replace(/^(m|male|1\.0|♂)$/, "male").replace(/^(f|female|0\.1|♀)$/, "female").replace(/^(u|unsexed|unknown|\?|0\.0\.1)$/, "");
      const pfacts = (d) => [String(d.species || "").toLowerCase().replace(/\s+/g, " ").trim(), sexN(d.sex), rDate(String(d.hatched || "")) || ""];
      const rfacts = (r) => [cell(r, "species").toLowerCase().replace(/\s+/g, " "), sexN(cell(r, "sex")), rDate(cell(r, "hatched")) || ""];
      const phoneClash = (d, r) => clash(pfacts(d || {}), rfacts(r));
      const seenName = new Map(), fileNames = new Set(an.rows.map((r) => title(cell(r, "name").replace(/\s+/g, " ")).slice(0, 60).trim().toLowerCase()).filter(Boolean));
      an.rows.forEach((r, i) => {
        const nm = cell(r, "name"); if (!nm) { addBad(rowNo(i), "No Name"); return; }
        // (E4 #1: a second row with the same name, another app's "Unnamed" placeholders, is a second animal: "Unnamed 2",
        // as Hand Over names a second "Pumpkin"; the n-th one always gets the same name, so the same file again adds nothing)
        // (a repeat that agrees with the first, "Atlas,,,,," after Atlas's own row, is that animal listed twice: skipped, and
        // named as a repeat in the file, never "Already On This Phone")
        const k0 = title(nm.replace(/\s+/g, " ")).slice(0, 60).trim(), lk = k0.toLowerCase(), fp = facts(r), same = seenName.get(lk) || [];
        if (same.length && same.some((f) => !clash(f, fp))) { out.fileDupes = (out.fileDupes || 0) + 1; return; }
        same.push(fp); seenName.set(lk, same);
        let nmUse = nm, key = k0; // (the name as typed goes on, so one past 60 characters is still named as cut)
        const fmt = (x) => { const suf = /\d$/.test(k0) ? ` (${x})` : ` ${x}`; return k0.slice(0, 60 - suf.length).trim() + suf; /* (still 60 at most) */ };
        if (same.length > 1) { let n = same.length; while (fileNames.has(fmt(n).toLowerCase()) || newAnimals.has(fmt(n).toLowerCase())) n++; nmUse = key = fmt(n); }
        // (R13a #5: the phone's animal of this name is another animal (its species, sex or hatch date, both given, differ):
        // this one is "Name 2", as a second row of the name in the file is, and that name again next time, so the same
        // file twice still adds nothing)
        if (byName.has(key.toLowerCase()) && phoneClash(byName.get(key.toLowerCase()).d, r)) {
          let n = Math.max(2, same.length + 1);
          for (;;) { const c = fmt(n).toLowerCase(), ex = byName.get(c); if (ex ? !phoneClash(ex.d, r) : !fileNames.has(c) && !newAnimals.has(c)) break; n++; }
          nmUse = key = fmt(n); if (!byName.has(key.toLowerCase())) out.renamed = (out.renamed || 0) + 1;
        }
        if (byName.has(key.toLowerCase())) { out.dupes++; return; }
        if (newAnimals.has(key.toLowerCase())) { out.dupes++; return; }
        const aRef = animalFor(nmUse, r), ch = aRef.add.changes, rn = rowNo(i), raw = (k) => cell(r, k).slice(0, 20);
        // feeding: Feeds Every (days, 1 to 3,650) and the mode; Prey as typed; the Breeder / Source; the freezer size by name
        const fdT = cell(r, "feeddays");
        if (fdT) { const n = rDays(fdT); if (n != null && n >= 1 && n <= 3650) { ch.feedDays = Math.round(n); ch.feedMode = "schedule"; } else addBad(rn, `Feeds Every ${raw("feeddays")} Not Read: Not Used`); }
        const fm = cell(r, "feedmode").toLowerCase();
        if (fm) ch.feedMode = /not tracked|^none$|^no$|don'?t track|^off$/.test(fm) ? "none" : /log/.test(fm) ? "log" : "schedule";
        // (no interval and no mode: the app gives it the care guide's feeding for its species)
        aRef.add.noInterval = ch.feedDays == null && !ch.feedMode;
        const prey = cutTo(cell(r, "prey").replace(/\s+/g, " "), 80, "Prey", rn); if (prey) ch.prey = prey;
        const src = cutTo(cell(r, "source").replace(/\s+/g, " "), 120, "Breeder / Source", rn); if (src) ch.source = src;
        const fz = cell(r, "freezer"); if (fz) aRef.add.freezerName = fz.replace(/\s+/g, " ").slice(0, 80);
        // the rest of the app's own Animals export: Day / Night Temps, Lineage, Enclosure Type / Size, Archived
        if (cell(r, "tempday")) ch.tempDay = cutTo(cell(r, "tempday"), 60, "Day Temps", rn);
        if (cell(r, "tempnight")) ch.tempNight = cutTo(cell(r, "tempnight"), 60, "Night Temps", rn);
        [["lineage", "lineage", 200, "Lineage"], ["encType", "enctype", 60, "Enclosure Type"], ["encSize", "encsize", 60, "Enclosure Size"]].forEach(([k, c, max, lab]) => { const v = cell(r, c); if (v) ch[k] = cutTo(v, max, lab, rn); });
        // (Mother / Father: kept by name; the app links each to the animal of that name once they're all in; E18 #1)
        [["damName", "mother", "Mother"], ["sireName", "father", "Father"]].forEach(([k, c, lab]) => { const v = cell(r, c).replace(/\s+/g, " ").trim(); if (v) ch[k] = cutTo(title(v), 60, lab, rn); });
        if (/^(y|yes|true|1|x|archived)$/i.test(cell(r, "archived"))) aRef.add.archived = true;
        if (cell(r, "caretargets")) { const tr = tgtRead(cell(r, "caretargets")); tr.bad.forEach((b) => addBad(rn, b)); if (Object.keys(tr.tgt).length) ch.tgt = tr.tgt; }
        // Last Fed, Last Shed and the Weight become back-dated entries (a Fed with the prey, a Shed, a Weigh)
        const when = (k) => { const v = cell(r, k); if (!v) return null; const d = X.readDate(v, order); if (!d) { addBad(rn, `${LABEL[k]} ${raw(k)} Isn't A Date: Not Used`); return null; } if (d.date > today) { addBad(rn, `${LABEL[k]} ${raw(k)} Is In The Future: Not Used`); return null; } if (d.date < "1990-01-01") { addBad(rn, `${LABEL[k]} ${raw(k)} Is Too Long Ago: Not Used`); return null; } return d.date; };
        const fed = when("lastfed"), shed = when("lastshed"), weighed = when("lastweigh");
        if (fed) push(aRef, "feed", fed, prey ? { prey: prey.slice(0, 60) } : {}, i, prey);
        if (shed) push(aRef, "shed", shed, { quality: "clean" }, i, "clean");
        const wc = col("weight");
        if (wc && str(r[wc.i]).trim()) {
          const wv = X.readValue(str(r[wc.i]), an.dc, true), g = wv.v != null && wv.v > 0 ? r1(grams(wv.v, cellUnit(r[wc.i], wc.unitHead || wc.unit))) : null;
          // (dated by Last Weighed; else the row's latest date, else today)
          const wd = weighed || [fed, shed].filter(Boolean).sort().pop() || today;
          if (g != null && g <= 100000) push(aRef, "weight", wd, { grams: g }, i, g); else addBad(rn, `Weight ${str(r[wc.i]).trim().slice(0, 20)} Not Read: Not Used`);
        }
      });
      return finish(out);
    }
    if (an.kind === "sensor") {
      const aRef = ctx.animal ? { old: true, id: ctx.animal.id, name: ctx.animal.name } : null;
      if (!aRef) return { ...out, error: "Pick The Animal These Readings Are For" };
      const tc = col("temp"), hc = col("rh"), byDay = new Map();
      an.rows.forEach((r, i) => {
        const dt = X.readDate(cell(r, "date"), order); if (!dt || dt.date > today) { addBad(rowNo(i), "No Date"); return; }
        const tm = dt.time != null ? dt.time : X.readTime(cell(r, "time"));
        const tv = tc ? X.readValue(str(r[tc.i]), an.dc, true) : {}, hv = hc ? X.readValue(str(r[hc.i]), an.dc, true) : {};
        const t = tv.v != null ? r1(tempF(tv.v, tc.unit)) : null, rh = hv.v != null && hv.v >= 0 && hv.v <= 100 ? r1(hv.v) : null;
        if (t == null && rh == null) { addBad(rowNo(i), "No Temperature Or Humidity Read"); return; }
        if (t != null && (t < -40 || t > 150)) { addBad(rowNo(i), "Temperature Out Of Range"); return; }
        out.readingsRead++;
        const day = byDay.get(dt.date) || { hi: null, lo: null };
        const val = t != null ? t : rh, rec = { t, rh, tm, i, val };
        if (!day.hi || val > day.hi.val) day.hi = rec;
        if (!day.lo || val < day.lo.val) day.lo = rec;
        byDay.set(dt.date, day);
      });
      [...byDay.keys()].sort().forEach((d) => {
        const day = byDay.get(d), recs = day.hi === day.lo ? [day.hi] : [day.lo, day.hi].sort((x, y) => (x.tm || 0) - (y.tm || 0));
        recs.forEach((x) => {
          const hr = x.tm != null ? Math.floor(x.tm / 3600000) : 12, f = { time: x.tm != null ? `${String(hr).padStart(2, "0")}:${String(Math.floor((x.tm % 3600000) / 60000)).padStart(2, "0")}` : "", night: hr >= 19 || hr < 7 };
          if (x.t != null) f.tempF = x.t; if (x.rh != null) f.rh = x.rh;
          push(aRef, "reading", d, f, x.i, `${x.t}|${x.rh}`);
        });
      });
      out.thinned = out.readingsRead > out.entries.length + out.dupes;
      return finish(out);
    }
    // a log: one row can hold a feed and a weight from the same day
    an.rows.forEach((r, i) => {
      const nm = cell(r, "name"); if (!nm) { addBad(rowNo(i), "No Animal Name"); return; }
      const dt = dateOf(cell(r, "date")); if (!dt) { addBad(rowNo(i), cell(r, "date") ? "Date Not Read" : "No Date"); return; }
      const aRef = animalFor(nm, r); const date = dt.date;
      const tm = dt.time != null ? dt.time : X.readTime(cell(r, "time"));
      const time = tm != null ? `${String(Math.floor(tm / 3600000)).padStart(2, "0")}:${String(Math.floor((tm % 3600000) / 60000)).padStart(2, "0")}` : "";
      const note = cutTo(cell(r, "notes"), 500, "Note", rowNo(i)), evText = cell(r, "event"), ev = eventOf(evText);
      const wc = col("weight"), wv = wc ? X.readValue(str(r[wc.i]), an.dc, true) : {};
      const pc = col("preyg"), pv = pc ? X.readValue(str(r[pc.i]), an.dc, true) : {};
      const cc = col("count"), cv = cc ? X.readValue(str(r[cc.i]), an.dc, true) : {};
      const lc = col("length"), lv = lc ? X.readValue(str(r[lc.i]), an.dc, true) : {};
      // a "Fed" column of Yes / No is whether it ate, not the food
      let prey = title(cell(r, "prey")), res = cell(r, "result");
      if (/^(y|yes|n|no|true|false|x|1|0|refused)$/i.test(prey)) { res = res || prey; prey = ""; }
      prey = cutTo(prey, 60, "Prey", rowNo(i));
      const shed = cell(r, "shed");
      const tc = col("temp"), hc = col("rh"), tv = tc ? X.readValue(str(r[tc.i]), an.dc, true) : {}, hv = hc ? X.readValue(str(r[hc.i]), an.dc, true) : {};
      let n = 0, named = 0;
      const bad = (why) => { addBad(rowNo(i), why); named++; };
      const raw = (c) => str(r[c.i]).trim().slice(0, 20);
      const lenIn = lv.v != null && lv.v > 0 && lv.v <= 1000 ? r1(lc.unit.cm ? lv.v / 2.54 : lv.v) : null;
      if (lc && raw(lc) && lenIn == null) bad(`Length ${raw(lc)} Not Read: Not Used`);
      const g = wv.v != null && wv.v > 0 ? r1(grams(wv.v, cellUnit(r[wc.i], wc.unitHead || wc.unit))) : null;
      if (wc && str(r[wc.i]).trim() && (g == null || g > 100000) && (!ev || ev === "weight")) bad(`Weight ${str(r[wc.i]).trim().slice(0, 20)} Not Read`);
      if (g != null && g <= 100000 && (!ev || ev === "weight" || ev === "feed" || ev === "other" || ev === "refuse" || ev === "shed")) {
        const f = { grams: g, time }; if (lenIn != null) f.lengthIn = lenIn;
        if (ev === "weight" && note) f.note = note;
        push(aRef, "weight", date, f, i, g); n++;
      }
      const fedRow = ev === "feed" || ev === "refuse" || (!ev && (prey || res)) || (ev === "other" && prey);
      if (fedRow) {
        const type = ev === "refuse" || REFUSED(res) ? "refuse" : "feed", f = { time };
        if (prey) f.prey = prey;
        // (R7: the Fed form's limits: prey 0.01 to 100,000 g, a whole count 1 to 1,000; anything else is named, not used)
        const pg = pv.v != null && pv.v > 0 ? r1(grams(pv.v, cellUnit(r[pc.i], pc.unitHead || pc.unit))) : null;
        if (pg != null && pg >= 0.01 && pg <= 100000) f.preyG = pg; else if (pc && raw(pc)) bad(`Prey Weight ${raw(pc)} Not Read: Not Used (0.01 To 100,000 g)`);
        if (type === "feed" && cv.v != null && cv.v >= 1 && cv.v <= 1000 && Number.isInteger(cv.v)) f.count = cv.v; else if (type === "feed" && cc && raw(cc)) bad(`Count ${raw(cc)} Not Read: Not Used (A Whole Number 1 To 1,000)`);
        if (note) f.note = note;
        push(aRef, type, date, f, i, prey); n++;
      }
      if (ev === "shed" || (!ev && shed && !/^(n|no|false|0)$/i.test(shed))) { const f = { quality: SHED_Q(shed), time }; if (note) f.note = note; push(aRef, "shed", date, f, i, f.quality); n++; }
      if (["blue", "clean", "waste", "handle", "vet"].includes(ev)) { const f = { time }; if (note) f.note = note; if (ev === "vet") f.what = note && note.length <= 120 ? note : "Vet Visit"; /* (a longer note stays the note: R9 #18) */ push(aRef, ev, date, f, i, null); n++; }
      if ((tv.v != null || hv.v != null) && (!ev || ev === "reading" || ev === "other")) {
        // (R7: °F -40 to 150 and % 0 to 100, as the sensor path and the Reading form; one outside is named, not used)
        const f = { time }, tF = tv.v != null ? r1(tempF(tv.v, tc.unit)) : null;
        if (tF != null && tF >= -40 && tF <= 150) f.tempF = tF; else if (tF != null) bad(`Temp ${raw(tc)} Out Of Range (-40 To 150°F): Not Used`);
        if (hv.v != null && hv.v >= 0 && hv.v <= 100) f.rh = r1(hv.v); else if (hv.v != null) bad(`Humidity ${raw(hc)} Out Of Range (0 To 100%): Not Used`);
        if (f.tempF != null || f.rh != null) { push(aRef, "reading", date, f, i, `${f.tempF}|${f.rh}`); n++; }
      }
      if (!n && (note || (ev && evText && !named))) { push(aRef, "note", date, { note: [ev === "other" || ev === "note" ? evText : "", note].filter(Boolean).join(": ").slice(0, 500) || evText, time }, i, null); n++; }
      if (!n && !named) addBad(rowNo(i), "Nothing To Log");
    });
    return finish(out);
  }
  function finish(out) {
    const counts = Object.create(null); out.entries.forEach((e) => { counts[e.type] = (counts[e.type] || 0) + 1; });
    out.counts = counts;
    return out;
  }
  const KIND_WORD = { feed: ["Feed", "Feeds"], refuse: ["Refusal", "Refusals"], shed: ["Shed", "Sheds"], weight: ["Weight", "Weights"], reading: ["Reading", "Readings"], blue: ["In Blue", "In Blue"], clean: ["Cleaning", "Cleanings"], waste: ["Waste", "Waste"], handle: ["Handling", "Handlings"], vet: ["Vet Visit", "Vet Visits"], note: ["Note", "Notes"], med: ["Medication", "Medications"], dose: ["Dose", "Doses"], pair: ["Pairing", "Pairings"], clutch: ["Clutch", "Clutches"], hatch: ["Hatching", "Hatchings"], brum: ["Brumation", "Brumations"], care: ["Care", "Care"] };
  // "120 Feeds · 14 Sheds · 30 Weights"
  const countsLine = (counts) => Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, n]) => { const w = Object.prototype.hasOwnProperty.call(KIND_WORD, k) ? KIND_WORD[k] : [k, k]; return `${fmtN(n)} ${n === 1 ? w[0] : w[1]}`; }).join(" · ");

  return { tgtText, tgtRead, USE, HANDOVER, ANIMAL_KEEP, makeHandover, readHandover, handoverPlan, SYN, LABEL, heading, unitOf, eventOf, analyze, plan, countsLine, plural, md, hash };
});
