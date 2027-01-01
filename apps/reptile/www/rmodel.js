// Corkbark (the Reptile Room app): the model. Pure functions that turn the saved lists (Home Assistant todo-item shape:
// {uid, summary, description: JSON}) into what the screens show: each animal's feeding status and next feed, shed
// rhythm, weight trend, alerts, care schedules due, the freezer's counts, the Today list, money totals and the
// widget's rows. Nothing here writes; writes go through ReptileLogic (app/www/reptilelogic.js, the same rules as the
// Home Assistant scripts) in rapp.js. Dates are the phone's own (YYYY-MM-DD), passed in as `today`.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReptileModel = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const DAY = 86400000;
  const P = (s) => { try { const x = JSON.parse(s); return x && typeof x === "object" && !Array.isArray(x) ? x : {}; } catch (e) { return {}; } };
  const txt = (v) => (typeof v === "string" ? v : typeof v === "number" && isFinite(v) ? String(v) : "");
  // D9: old text that plainly reads as a number is read ("52g", "60%", "$12", "1,250", "every 10 days", "10-14" → 10);
  // a comma that isn't a thousands separator ("3,5"), hex ("0x10") and exponents ("1e3") aren't (the text is kept as stored)
  const NUM_RE = /^[-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|^[-+]?\.\d+/;
  const readNum = (v) => {
    if (typeof v === "number") return isFinite(v) ? v : null;
    if (typeof v !== "string") return null;
    let s = v.trim().replace(/^(?:about|approx\.?|around|every|~|\$|≈)\s*/i, "").replace(/^\$/, "");
    const m = s.match(NUM_RE); if (!m) return null;
    const rest = s.slice(m[0].length);
    if (/^\s*[,./:]\s*\d|^[xXeEbBoO]\s*\d|^\d|^\s+\d/.test(rest)) return null;
    const n = +m[0].replace(/,/g, "");
    return isFinite(n) ? n : null;
  };
  const num = (v) => (v == null || v === "" || typeof v === "object" || typeof v === "boolean" ? null : readNum(v));
  // "84-88", "10-15%", "88-90°F warm hide", "55 to 65%" → [84, 88]; an array of two readable numbers too
  const readRange = (v) => {
    if (Array.isArray(v)) return v.length === 2 && num(v[0]) != null && num(v[1]) != null && num(v[0]) <= num(v[1]) ? [num(v[0]), num(v[1])] : null;
    if (typeof v !== "string") return null;
    const m = v.trim().match(/^~?\s*(-?\d+(?:\.\d+)?)\s*(?:°?\s*[FfCc%])?\s*(?:-|–|—|to)\s*(-?\d+(?:\.\d+)?)(?![\d,.])/);
    if (!m) return null;
    const a = +m[1], b = +m[2]; return a <= b ? [a, b] : null;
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
  // a calendar date that really exists (Feb 30 doesn't)
  const realDate = (s) => { if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const t = Date.parse(s + "T00:00:00Z"); return !isNaN(t) && new Date(t).toISOString().slice(0, 10) === s; };
  const MON3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  // D9: old dates in other shapes are read: "2026-12-18T10:00:00", "2026-12-5", "2026/12/20", "12/20/2026", "Dec 21, 2026",
  // "21 Dec 2026". Anything else ("Spring 2024", "2024", "12/26") reads as "" (the text itself is kept where it's stored)
  const readDate = (v) => {
    if (typeof v !== "string") return "";
    const s = v.trim(); if (realDate(s)) return s;
    let y, m, d, x;
    if ((x = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/))) [y, m, d] = [x[1], x[2], x[3]];
    else if ((x = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) [m, d, y] = [x[1], x[2], x[3]];
    else if ((x = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/)) && MON3.includes(x[1].slice(0, 3).toLowerCase())) [m, d, y] = [MON3.indexOf(x[1].slice(0, 3).toLowerCase()) + 1, x[2], x[3]];
    else if ((x = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/)) && MON3.includes(x[2].slice(0, 3).toLowerCase())) [m, d, y] = [MON3.indexOf(x[2].slice(0, 3).toLowerCase()) + 1, x[1], x[3]];
    else return "";
    const out = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    return +y >= 1900 && +y <= 2100 && realDate(out) ? out : "";
  };
  // sex and life stage typed as text by older versions ("male", "F", "1.0", "Adult")
  // names matched the way the dashboard card matches them (R7: "Cafe Bulb" is "Café Bulb"; case, accents and outer spaces aside)
  const fold = (x) => txt(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const sexOf = (v) => { const s = typeof v === "string" ? v.trim().toLowerCase() : ""; if (/^(m|male|1\.0(\.0)?)\b/.test(s)) return "Male"; if (/^(f|female|0\.1(\.0)?)\b/.test(s)) return "Female"; if (/^(u|unknown|unsexed|0\.0\.1)\b/.test(s)) return "Unknown"; return ""; };
  const stageOf = (v) => { const s = typeof v === "string" ? v.trim().toLowerCase() : ""; if (["baby", "juv", "adult"].includes(s)) return s; if (/^(hatchling|baby|neonate)/.test(s)) return "baby"; if (/^(juv|sub-?adult|yearling)/.test(s)) return "juv"; if (/^adult/.test(s)) return "adult"; return ""; };
  // Feeds Every / care / gear Replace Every typed as text: "every 10 days", "10-14" (the shorter), "weekly", "2 weeks",
  // "6 months" (30 days a month, as Siphon reads it), "every other day", "quarterly" (R7: one schedule reader for all three)
  const DAYS_W = { daily: 1, "every day": 1, "every other day": 2, weekly: 7, "every week": 7, biweekly: 14, fortnightly: 14, "every other week": 14, "every two weeks": 14, monthly: 30, "every month": 30, quarterly: 90, yearly: 365, "every year": 365 };
  const readDays = (v) => {
    if (typeof v !== "string") return num(v);
    const s = v.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, ""); if (DAYS_W[s]) return DAYS_W[s];
    const r = readRange(s), n = r ? r[0] : readNum(s); if (n == null) return null;
    return n * (/\bweeks?\b|\bwks?\b/.test(s) ? 7 : /\bmonths?\b|\bmos?\b/.test(s) ? 30 : /\byears?\b|\byrs?\b/.test(s) ? 365 : 1);
  };
  // a supply's Expires: a date, or a month ("06/2027", "Jan 2027", "2027-06") read as the last day of that month
  const readExpiry = (v) => {
    const d = readDate(v); if (d || typeof v !== "string") return d;
    const s = v.trim(); let y, m, x;
    if ((x = s.match(/^(\d{1,2})\s*[/.-]\s*(\d{4})$/))) [m, y] = [+x[1], +x[2]];
    else if ((x = s.match(/^(\d{4})[-/](\d{1,2})$/))) [y, m] = [+x[1], +x[2]];
    else if ((x = s.match(/^([A-Za-z]{3,9})\.?,?\s+(\d{4})$/)) && MON3.includes(x[1].slice(0, 3).toLowerCase())) [m, y] = [MON3.indexOf(x[1].slice(0, 3).toLowerCase()) + 1, +x[2]];
    else return "";
    if (!(m >= 1 && m <= 12 && y >= 1900 && y <= 2100)) return "";
    return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  };
  const dnum = (s) => Date.parse(s + "T00:00:00Z");
  // (never throws: a date that can't be read gives "", so one odd entry can't stop the app starting, D9)
  const dstr = (n) => (isFinite(n) ? new Date(n).toISOString().slice(0, 10) : "");
  const addDays = (s, n) => dstr(dnum(s) + n * DAY);
  const daysBetween = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
  const localToday = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const pretty = (s, today) => {
    if (!realDate(s)) return "";
    if (today) { const d = daysBetween(today, s); if (d === 0) return "Today"; if (d === 1) return "Tomorrow"; if (d === -1) return "Yesterday"; }
    const [y, m, d] = s.split("-").map(Number);
    return `${MONTHS[m - 1]} ${d}${today && String(y) !== today.slice(0, 4) ? `, ${y}` : ""}`;
  };
  // "Today", "Yesterday", "3 Days Ago", "5 Weeks Ago" (Title Case: these sit in labels)
  const ago = (s, today) => {
    if (!realDate(s)) return "";
    const d = daysBetween(s, today);
    if (d <= 0) return d === 0 ? "Today" : pretty(s, today);
    if (d === 1) return "Yesterday";
    if (d < 14) return `${d} Days Ago`;
    if (d < 70) return `${Math.round(d / 7)} Weeks Ago`;
    return `${Math.round(d / 30.4)} Months Ago`;
  };
  // the first date on or after s that falls on weekday wd (0 = Sunday)
  const onOrAfterWeekday = (s, wd) => { const d = new Date(dnum(s)).getUTCDay(); return addDays(s, (wd - d + 7) % 7); };
  const fmtG = (g) => String(+(+g).toFixed(1)); // as typed, to one decimal
  const g2oz = (g) => (+g / 28.3495).toFixed(+g >= 283 ? 1 : 2).replace(/\.?0+$/, "");
  const fmtWeight = (g) => (g == null || g === "" ? "" : `${fmtG(g)} g (${g2oz(g)} oz)`);
  const money = (n) => { const v = Math.abs(+n || 0); const s = v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); return `${+n < 0 ? "−" : ""}$${s}`; };
  // Title Case for names; keeper acronyms stay capitals (UVB Bulb, LED, CHE, Calcium With D3)
  const ACRO = { uvb: "UVB", uva: "UVA", uv: "UV", led: "LED", che: "CHE", dhp: "DHP", d3: "D3", diy: "DIY", rh: "RH" };
  const titleCase = (s) => String(s || "").replace(/(^|[\s(/-])([a-z])/g, (m, a, c) => a + c.toUpperCase()).replace(/\b[A-Za-z]+\d?\b/g, (w) => (Object.prototype.hasOwnProperty.call(ACRO, w.toLowerCase()) ? ACRO[w.toLowerCase()] : w));

  const CARE = [["mist", "Misting", "Misted"], ["water", "Water Change", "Water Changed"], ["spot", "Spot Clean", "Spot Cleaned"], ["substrate", "Substrate Change", "Substrate Changed"], ["dust", "Calcium / Vitamins", "Dusted"], ["soak", "Soak", "Soaked"]];
  // the keeper's own care items (tests 2100-2104): a.careOwn [{k: "own_…", name}], every N days in a.care[k] like the six
  // above; done = the name (the log entry's What). careOf(a): the six, then the animal's own (at most OWN_MAX)
  // a gear piece's verb, from its kind as the Reptiles card sets it (the card's gearAct, R8 #22): UVB "Bulb Changed",
  // Other "Done", a heat bulb or no kind (Corkbark's own pieces) "Replaced"
  const gearAct = (g) => ({ uvb: "Bulb Changed", other: "Done" })[g && g.kind] || "Replaced";
  const OWN_MAX = 8, OWN_KEY = /^own_[a-z0-9_]{1,40}$/;
  const cleanOwn = (v) => { const seen = new Set(); return (Array.isArray(v) ? v : []).filter((o) => o && typeof o === "object" && OWN_KEY.test(txt(o.k)) && txt(o.name).trim() && !seen.has(o.k) && seen.add(o.k)).slice(0, OWN_MAX).map((o) => { const e = readDays(o.every); return { k: o.k, name: titleCase(txt(o.name).trim().slice(0, 40)), ...(e > 0 && e <= 3650 ? { every: Math.round(e) } : {}) }; }); };
  // each own item also keeps its Every in careOwn (D1): the previous release's Edit Animal rewrites care with the six
  // keys only, so a missing care[k] falls back to it
  const careOf = (a) => CARE.concat(cleanOwn(a && a.careOwn).map((o) => [o.k, o.name, o.name, true, o.every]));
  const ownKey = (name, taken) => { const b = "own_" + (String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30) || "item"); let k = b, i = 2; while ((taken || []).includes(k)) k = `${b}_${i++}`; return k; };
  // Away Dates (tests 2105-2109): the Pet Sitter Sheet's saved dates (settings.sitter {from, to}). While away (from up to
  // the Back day) feeds and care don't show as due or late; from the Back day anything that came due on the trip counts
  // from that day. settings.away {off: "from|to" (the keeper said I'm Not Away for these dates), seen: "from|to"
  // (Welcome Back put away)}: keyed by the dates, so new dates start fresh.
  // Days (D3, the same in all three apps): Back is the first day home; the trip covers Leave up to the day before Back,
  // inclusive. Leave = Back is a one-day trip (that day, home the next). skip: the ids left off the Pet Sitter Sheet,
  // which stay with the keeper (nothing about them pauses).
  function awayOf(st, today) {
    // (a trip saved in an older shape, "12/28/2026", is read with readDate as the Pet Sitter Sheet reads it: R8 #22)
    const s0 = st && st.sitter && typeof st.sitter === "object" ? st.sitter : null, s = s0 && !(realDate(s0.from) && realDate(s0.to)) ? { ...s0, from: readDate(s0.from), to: readDate(s0.to) } : s0;
    if (!s || !realDate(s.from) || !realDate(s.to) || s.to < s.from || daysBetween(s.from, s.to) > 90) return null;
    const key = `${s.from}|${s.to}`, aw = st.away && typeof st.away === "object" ? st.away : {}, off = aw.off === key;
    const last = s.to > s.from ? addDays(s.to, -1) : s.from, home = addDays(last, 1);
    const inTrip = today >= s.from && today <= last, back = today >= home;
    const skip = Array.isArray(s.skip) ? s.skip.filter((x) => typeof x === "string") : [];
    return { from: s.from, to: s.to, last, home, skip, key, off, inTrip, now: inTrip && !off, back: back && !off, seen: aw.seen === key, sinceBack: back ? daysBetween(home, today) : null, shifted: [] };
  }
  // Maintenance Days (tests 2930-2959; the same rule in all three apps): settings.maint {days: [ISO weekdays, Mon = 1],
  // mode: "earlier" | "closest" | "later"}. Routine due dates (feeds, care, gear, UVB bulbs, checkups, cultures) move onto
  // those days; the real due date still comes from the day the job was last done, so nothing drifts. No days or all 7:
  // nothing moves. maintSnap(due, set, ctx {today, lastDone, every, exact}) → "YYYY-MM-DD".
  const MAINT_MODES = ["earlier", "closest", "later"], MAINT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const maintClean = (m) => {
    if (!m || typeof m !== "object" || Array.isArray(m)) return { days: [], mode: "closest" };
    const days = [...new Set((Array.isArray(m.days) ? m.days : []).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 7))].sort((x, y) => x - y);
    return { days, mode: MAINT_MODES.includes(m.mode) ? m.mode : "closest" };
  };
  // the set when it moves anything (1-6 days on), else null
  const maintOf = (st) => { const m = maintClean(st && st.maint); return m.days.length && m.days.length < 7 ? m : null; };
  const isoWd = (s) => ((new Date(dnum(s)).getUTCDay() + 6) % 7) + 1;
  // the longest gap in days between consecutive maintenance days around the week (Mon only 7; Mon + Fri 4)
  const maintGap = (days) => days.reduce((g, d, i) => Math.max(g, i ? d - days[i - 1] : 7 - days[days.length - 1] + d), 0);
  // A missed maintenance day rolls the job forward to the first maintenance day on or after its real due date, and it
  // stays there; it turns late only once that day has passed. Odd inputs (tests 3050-3099): every 0, missing or not a
  // number → no gap rule; a null ctx → {}; an impossible date ("2026-02-30") → returned unchanged.
  const maintDate = (s) => realDate(s) && dstr(dnum(s)) === s;
  function maintSnap(due, set, ctx) {
    const c = ctx && typeof ctx === "object" ? ctx : {}, m = maintClean(set);
    if (!maintDate(due) || !m.days.length || m.days.length === 7 || c.exact) return due;
    const ev = (typeof c.every === "number" || typeof c.every === "string") && c.every !== "" ? Number(c.every) : NaN;
    if (ev > 0 && ev < maintGap(m.days)) return due;
    let prev = due, next = due;
    for (let i = 0; i < 7; i++) { prev = addDays(due, -i); if (m.days.includes(isoWd(prev))) break; }
    for (let i = 0; i < 7; i++) { next = addDays(due, i); if (m.days.includes(isoWd(next))) break; }
    let r = m.mode === "earlier" ? prev : m.mode === "later" ? next : daysBetween(prev, due) <= daysBetween(due, next) ? prev : next;
    if (maintDate(c.lastDone) && r <= c.lastDone) r = next;
    if (maintDate(c.today) && r < c.today) r = next; // a passed maintenance day rolls on to the one on or after the real date
    return r;
  }
  // Finding 15 (Stephen, Dec 26: keep the simple rule, show it): the gaps a job of `every` days lands at on the
  // maintenance days, done each time on the day shown, from each of the days. Only when every one of them differs from
  // its own interval (one day a week and an interval that isn't a multiple of 7, say) is there a note: "Lands Every 7 Days
  // On Your Days" (maintLandsTxt; the same words in all three apps). Off, Keep Exact Date or every under the gap: "".
  function maintLands(every, set, exact) {
    const ev = Number(every), m = maintClean(set); if (exact || !(ev > 0) || !m.days.length || m.days.length === 7 || ev < maintGap(m.days)) return null;
    const gaps = new Set(m.days.map((wd) => { const d0 = addDays("2026-01-04", wd); return daysBetween(d0, maintSnap(addDays(d0, Math.round(ev)), m, { today: d0, lastDone: d0, every: ev })); })); // (Jan 4 2026 is a Sunday)
    return gaps.has(Math.round(ev)) ? null : [...gaps].sort((a, b) => a - b);
  }
  const maintLandsTxt = (every, set, exact) => { const g = maintLands(every, set, exact); return g ? `Lands Every ${g.join(" Or ")} Days On Your Days` : ""; };
  // "Mon, Fri · Closest" (the saved toast and the Settings line)
  const maintLabel = (set) => { const m = maintOf({ maint: set }); return m ? `${m.days.map((d) => MAINT_DAYS[d - 1]).join(", ")} · ${m.mode[0].toUpperCase()}${m.mode.slice(1)}` : ""; };
  const GEAR_MAX = 3;
  // UVB bulbs: [key, name, typical months] (typical manufacturer guidance for when the UVB output has dropped; the
  // keeper can change the months per bulb to follow the box). Heat bulbs have no Replace By, only Last Changed.
  const BULB_TYPES = [["t5", "T5 HO", 12], ["t8", "T8", 6], ["compact", "Compact", 6], ["mvb", "Mercury Vapor", 12]];
  const BULB_MAX = 4, BULB_SOON = 21; // the reminder comes 3 weeks before Replace By
  const addMonths = (s, n) => { const [y, m, d] = s.split("-").map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(d, last)); return dstr(t.getTime()); };
  const bulbType = (k) => BULB_TYPES.find((t) => t[0] === k) || null;
  // "12" → "12%", "uvb 10.0" → "10%"; anything else as typed
  const strengthOf = (s) => { const t = txt(s).trim(); const m = /^(?:uvb\s*)?(\d{1,2}(?:\.\d)?)\s*%?$/i.exec(t); return m ? `${+m[1]}%` : t; };
  const bulbLabel = (b) => (b.kind === "heat" ? txt(b.name).trim() || "Heat Bulb" : [txt(b.brand).trim(), (bulbType(b.type) || [0, "UVB"])[1], strengthOf(b.strength)].filter(Boolean).join(" ") + (b.type ? " UVB" : ""));
  // one animal's bulbs, with the newest Bulb Changed entry for each (by its id) taking over the date typed in
  function bulbsOf(a, mine, today, snap) {
    return (Array.isArray(a.bulbs) ? a.bulbs : []).filter((b) => b && typeof b === "object" && txt(b.id)).map((b) => {
      const kind = b.kind === "heat" ? "heat" : "uvb", t = kind === "uvb" ? bulbType(b.type) : null;
      let le = null; for (let i = mine.length - 1; i >= 0; i--) if (mine[i].d.type === "bulb" && mine[i].d.bulb != null && txt(mine[i].d.bulb) === txt(b.id)) { le = mine[i]; break; }
      const typed = readDate(b.installed), logged = le ? le.d.date : "";
      const since = [typed, logged].filter(Boolean).sort().pop() || "";
      const typical = t ? t[2] : null, months = kind === "uvb" ? (num(b.months) > 0 && num(b.months) <= 60 ? Math.round(num(b.months)) : typical || 12) : null;
      const out = { id: txt(b.id), kind, type: t ? t[0] : "", typeName: t ? t[1] : "", brand: txt(b.brand).trim(), strength: kind === "uvb" ? strengthOf(b.strength) : "", name: txt(b.name).trim(), label: bulbLabel({ ...b, kind }), since, changedUid: le ? le.uid : "", months, typical, own: kind === "uvb" && months !== typical };
      if (kind === "uvb" && since) {
        { const raw = addMonths(since, months); out.replaceBy = snap ? snap(raw, since, months * 30) : raw; out.moved = out.replaceBy !== raw; } out.left = daysBetween(today, out.replaceBy); out.ageDays = daysBetween(since, today);
        out.state = out.left < 0 ? "late" : out.left === 0 ? "due" : out.left <= BULB_SOON ? "soon" : "ok";
      } else { out.state = kind === "uvb" ? "nodate" : "ok"; out.ageDays = since ? daysBetween(since, today) : null; }
      return out;
    });
  }
  // brumation: Brumation entries (type "brum", phase "start" / "end") make periods; an end closes the open one
  function brumOf(mine, weights, today) {
    const periods = []; let open = null;
    mine.forEach((l) => {
      if (l.d.type !== "brum" || !realDate(l.d.date)) return;
      if (l.d.phase === "end") { if (open && l.d.date >= open.start) { open.end = l.d.date; open.endUid = l.uid; open.endKey = l.d.sortKey; periods.push(open); open = null; } }
      else if (!open) open = { start: l.d.date, uid: l.uid };
    });
    // weight change from the start: the newest weight on or before it (within 60 days), else the first one after it
    const change = (p) => {
      const to = p.end || today;
      const before = weights.filter((w) => w.date <= p.start && daysBetween(w.date, p.start) <= 60).pop();
      const inside = weights.filter((w) => w.date >= p.start && w.date <= to);
      const base = before || inside[0], last = inside.length ? inside[inside.length - 1] : null;
      if (!base || !last || last === base) return { base: base || null, last: null, delta: null, pct: null };
      return { base, last, delta: last.g - base.g, pct: ((last.g - base.g) / base.g) * 100 };
    };
    periods.forEach((p) => { p.days = daysBetween(p.start, p.end) + 1; Object.assign(p, change(p)); });
    let now = null;
    if (open && open.start <= today) {
      const since = weights.filter((w) => w.date >= open.start), lastWeigh = since.length ? since[since.length - 1].date : "";
      const next = addDays(lastWeigh || open.start, 7);
      now = { ...open, day: daysBetween(open.start, today) + 1, lastWeigh, weighNext: next, weighDue: next <= today, ...change(open) };
    }
    return { now, past: periods.reverse() };
  }
  // a Today row that counts as due (the badge, the widget, the daily reminder): a bulb only once its Replace By comes
  const isDueRow = (r) => ["feed", "care", "dose", "gear", "weigh", "job"].includes(r.kind) || (r.kind === "bulb" && !r.soon);
  // animal types: [key, plural (filter chip), singular (the Type pick), emoji]
  const GROUPS = [["snake", "Snakes", "Snake", "🐍"], ["lizard", "Lizards", "Lizard", "🦎"], ["amphibian", "Amphibians", "Amphibian", "🐸"], ["turtle", "Turtles", "Turtle / Tortoise", "🐢"], ["other", "Other", "Other", "🐾"]];
  const GROUP_KEYS = GROUPS.map((g) => g[0]);
  // a type from the species when the keeper didn't pick one (frog, toad, salamander, newt, axolotl… are amphibians)
  const guessGroup = (sp) => {
    const t = String(sp || "").toLowerCase();
    if (!t) return "other";
    if (/frog|toad|salamander|newt|axolotl|caecilian|mantella|siren|amphiuma|bombina|ceratophrys|dendrobates|ranitomeya|phyllobates|hyla|litoria|pacman|tiger sal/.test(t)) return "amphibian";
    if (/turtle|tortoise|terrapin|slider|cooter|box turtle|musk|mud turtle/.test(t)) return "turtle";
    if (/snake|python|boa\b|boa$|^boa|colubrid|viper|adder|garter|racer|hognose|kingsnake|milksnake|rattle|mamba|cobra/.test(t)) return "snake";
    if (/gecko|lizard|chameleon|dragon|skink|monitor|tegu|iguana|anole|uromastyx|agama|basilisk|chuckwalla|swift|whiptail|tokay|leachie|crested|bearded/.test(t)) return "lizard";
    return "other";
  };
  // the care guide's groups (Snake, Gecko, Frog…) map onto these types
  const GUIDE_TYPE = { snake: "snake", lizard: "lizard", gecko: "lizard", chameleon: "lizard", turtle: "turtle", tortoise: "turtle", frog: "amphibian", salamander: "amphibian", caecilian: "amphibian" };
  const groupOf = (a) => { const g = String((a && a.group) || "").toLowerCase(); return GROUP_KEYS.includes(g) ? g : GUIDE_TYPE[g] || guessGroup(a && a.species); };
  // feeding: "schedule" (every N days, due dates), "log" (fed entries kept, no due dates or reminders), "none" (not tracked)
  const FEED_MODES = ["schedule", "log", "none"];
  const feedModeOf = (a) => (FEED_MODES.includes(a && a.feedMode) ? a.feedMode : a && a.noFeedTracking ? "none" : "schedule");
  // weights: tracked for reptiles; amphibians only when the keeper turns it on (or already logged weights)
  const tracksWeight = (a, hasWeights) => a.trackWeight === true || (a.trackWeight !== false && (groupOf(a) !== "amphibian" || !!hasWeights));
  // targets, the dashboard's shape: tDay / tNight / bask / water (°F), rhDay / rhNight (%), each [min, max]
  const TGT = [["rhDay", "Day Humidity", "%"], ["rhNight", "Night Humidity", "%"], ["tDay", "Day Temp", "°F"], ["tNight", "Night Temp", "°F"], ["bask", "Basking Temp", "°F"], ["water", "Water Temp", "°F"]];
  // R6 #22: read through readRange, so a target stored as text items (["84°F", "88°F"], from the HA chat) is 84–88
  // Lights On / Lights Off: whole hours on the record (tgt dayStart / dayEnd, on before off), else 7 AM to 7 PM, the one
  // default every reader uses (Govee rangesAt, the Home Assistant link, the reading form, Log It, the dashboard's targetsAt;
  // Stephen, Jan 1 2027, test7004)
  const LIGHTS_ON = 7, LIGHTS_OFF = 19;
  const lightsOf = (tgt) => { const s = tgt && typeof tgt === "object" ? num(tgt.dayStart) : null, e = tgt && typeof tgt === "object" ? num(tgt.dayEnd) : null; return Number.isInteger(s) && Number.isInteger(e) && s >= 0 && e <= 23 && s < e ? { on: s, off: e, set: true } : { on: LIGHTS_ON, off: LIGHTS_OFF, set: false }; };
  const isNightAt = (tgt, ms) => { const L = lightsOf(tgt), hr = new Date(ms).getHours(); return !(hr >= L.on && hr < L.off); };
  const rangeOf = (tgt, k) => { const v = tgt && typeof tgt === "object" ? tgt[k] : null; return Array.isArray(v) ? readRange(v) : null; };
  const LABEL = { feed: "Fed", refuse: "Refused", blue: "In Blue", shed: "Shed", weight: "Weighed", waste: "Waste", handle: "Handled", clean: "Cleaned", vet: "Vet", note: "Note", reading: "Temp / Humidity", freezer: "Freezer", expense: "Purchase", sale: "Sale", med: "Medication", dose: "Dose Given", move: "Moved", pair: "Paired", clutch: "Clutch Laid", hatch: "Hatched", care: "Care", gear: "Gear", bulb: "Bulb Changed", brum: "Brumation" };
  // shed quality: the four a keeper picks, plus "retained" from older entries and the dashboard card
  const QUALITY = { clean: "Complete (One Piece)", pieces: "In Pieces", stuck: "Stuck Shed", eyecaps: "Eye Caps Retained", retained: "Retained" };
  const QPICK = ["clean", "pieces", "stuck", "eyecaps"];
  const BADSHED = ["stuck", "eyecaps", "retained"];
  const STAGE = { baby: "Hatchling", juv: "Juvenile", adult: "Adult" };
  // the prey rule when the guide gives none: growing snakes 10-15% of body weight, adults 5-7%
  const PREY_RULE = { grow: [10, 15], adult: [5, 7] };
  // the freezer: a purchase still in it past this many days is Old (9 months, as the Reptile Room card has it)
  const REGURG_DAYS = 14;
  // a reading out of its target (corktrust #12): this much give before it's called out (79 °F on a 75–78 °F night is fine)
  const OUT_SLACK = { t: 2, rh: 3 };
  const outOf = (v, r, slack) => (r && v != null ? (v < r[0] - slack ? "low" : v > r[1] + slack ? "high" : "") : "");
  const OUT_TIP = {
    rhlow: "Humidity low? Try a bigger water bowl, cover part of the screen top, or add a damp moss hide.",
    rhhigh: "Humidity high? Open up some ventilation, use a smaller water bowl and let the substrate dry a little.",
    tlow: "Too cool? Check the thermostat and the heat source, and measure where the animal sits.",
    thigh: "Too warm? Check the thermostat probe, raise or dim the heat lamp, and make sure there's a cooler side.",
  };
  const GRAVID_MAX = 90; // days a gravid sign pauses feeding before the female comes back to the list (corktrust #11)
  const HATCH_SHED_MAX = 21; // a hatchling with no first shed logged comes due this many days after hatching
  const OLD_DAYS = 270, SHOP_DAYS = 21, ORDER_LEAD = 14, ORDER_DAYS = 35;
  // What To Buy (the Reptile Room card's buying rules, in the app). A size with Bought From "Mail Order" (source "order")
  // that runs short before an order could arrive (2 weeks: ordered by Friday, it ships the next week) is Order Or Bridge:
  // order a bag, or bridge the gap with single feeders from the shop; one that runs short within 5 weeks, or is at its
  // Warn At, is Order Soon. Any other size (the shop) that is at its Warn At or runs short within 3 weeks is on the Shop
  // Run, with how many to buy. Sizes set No Longer Used are never here.
  function shoppingOf(fz) {
    const shop = [], bridge = [], soon = [];
    fz.forEach((f) => {
      if (!f.eaters || !f.eaters.length) return; // (nobody eats it: nothing to buy)
      const floor = f.warnAt != null ? f.warnAt + 1 - f.count : 0, atLow = f.warnAt != null && f.count <= f.warnAt;
      const bag = num(f.bag) > 0 ? Math.round(num(f.bag)) : null;
      if (!f.order) { const need = f.feedsIn(SHOP_DAYS); if (f.count < need || atLow) shop.push({ f, qty: Math.max(1, need - f.count, floor) }); return; }
      const lead = f.feedsIn(ORDER_LEAD), later = f.feedsIn(ORDER_DAYS);
      if (f.count < lead) bridge.push({ f, qty: lead - f.count, bag });
      else if (f.count < later || atLow) soon.push({ f, qty: Math.max(1, later - f.count, floor), bag });
    });
    return { shop, bridge, soon };
  }
  // a pull logged for this animal after its last feed or refusal, and not that feed's own pull (logged with it, 1 ms later):
  // a feeder out of the freezer for the coming feed
  const pullAhead = (l, a) => {
    if (l.d.animalId !== a.id) return false;
    const o = a.lastOffer; if (!o) return true;
    return l.d.sortKey > o.d.sortKey && !(l.d.date === o.d.date && Math.abs((l.d.ts || 0) - (o.d.ts || 0)) <= 5);
  };
  // "3 Small Fuzzy Mice", "1 Hopper Mouse": the size's own plural when it has one
  const fzQty = (f, n) => `${n} ${n === 1 || !txt(f.plural).trim() ? f.name : titleCase(txt(f.plural).trim())}`;
  // prey size is checked for snakes (the Type, else guessed from the species) and any animal given its own prey size target
  const isSnake = (a) => groupOf(a) === "snake" || !!(a.preyPct && a.preyPct.length === 2);
  // biweekly paydays from one known payday; feeding on the first feed weekday (Saturday unless set) on or after each
  const payFeedOnOrAfter = (s, anchor, every, wd) => {
    let k = Math.floor((dnum(s) - dnum(anchor)) / (every * DAY)) - 1;
    for (let i = 0; i < 6; i++, k++) { const f = onOrAfterWeekday(addDays(anchor, k * every), wd); if (f >= s) return f; }
    return onOrAfterWeekday(s, wd);
  };

  const cleanLog = (raw) => {
    const d = { ...raw };
    d.type = txt(d.type) || "note";
    // other date shapes are read ("12/20/2026" is Dec 20); one that can't be read is "" here (no date: left out of due
    // dates), and the stored entry keeps its text
    if (d.date != null && d.date !== "" && !realDate(d.date)) d.dateText = txt(d.date);
    d.date = readDate(d.date);
    const sk = typeof d.sortKey === "number" && isFinite(d.sortKey) ? d.sortKey : null; d.sortKey = sk != null ? sk : d.date ? dnum(d.date) : 0;
    ["grams", "preyG", "qty", "price", "count", "fee", "rh", "tempF", "doseMl", "lengthIn"].forEach((k) => { if (k in d && d[k] !== "" && d[k] != null) { const n = num(d[k]); if (n == null) delete d[k]; else d[k] = n; } });
    // the dashboard card's "In Sections" shed
    if (d.type === "shed" && d.quality === "sections") d.quality = "pieces";
    ["animalId", "item", "kind", "freezerItem", "prey", "quality", "what", "cat", "buyer", "note", "care", "bulb", "phase"].forEach((k) => { if (k in d && d[k] != null && typeof d[k] !== "string") d[k] = txt(d[k]); });
    return d;
  };
  const cleanAnimal = (raw, it) => {
    const a = { ...raw };
    ["species", "sex", "prey", "freezerItem", "morph", "hets", "enclosure", "notes", "acquired", "added", "hatched", "source", "lineage"].forEach((k) => { if (k in a) a[k] = txt(a[k]); });
    a.id = txt(a.id) || `uid:${it.uid}`;
    const fd = readDays(a.feedDays); a.feedDays = fd != null && fd > 0 && fd <= 3650 ? Math.round(fd) : "";
    // D9: old text read for every feature; the stored text stays as typed (rapp's Edit keeps it unless that box changes)
    ["acquired", "hatched", "added", "qSince", "archivedOn"].forEach((k) => { if (typeof a[k] === "string" && a[k] && !realDate(a[k])) { const r = readDate(a[k]); if (r) a[k] = r; } });
    if (a.sex && sexOf(a.sex)) a.sex = sexOf(a.sex);
    { const q = num(a.qDays); a.qDays = q != null && q > 0 && q <= 3650 ? Math.round(q) : a.qDays === "" || a.qDays == null ? "" : txt(a.qDays); }
    a.archived = !!a.archived; a.noFeedTracking = !!a.noFeedTracking;
    a.group = groupOf(a); a.feedMode = feedModeOf(a); if (a.feedMode === "none") a.noFeedTracking = true;
    a.tgt = a.tgt && typeof a.tgt === "object" && !Array.isArray(a.tgt) ? a.tgt : {};
    a.care = a.care && typeof a.care === "object" && !Array.isArray(a.care) ? a.care : {};
    a.careOwn = cleanOwn(a.careOwn);
    ["guide", "stage", "sched"].forEach((k) => { a[k] = txt(a[k]); });
    if (a.stage && !STAGE[a.stage]) a.stage = stageOf(a.stage) || a.stage;
    if (Object.keys(a.tgt).some((k) => typeof a.tgt[k] === "string" || Array.isArray(a.tgt[k]))) { a.tgt = { ...a.tgt }; TGT.forEach(([k]) => { if (k in a.tgt && a.tgt[k] != null) { const r = readRange(a.tgt[k]) || (!Array.isArray(a.tgt[k]) && num(a.tgt[k]) != null ? [num(a.tgt[k]), num(a.tgt[k])] : null); if (r) a.tgt[k] = r; } }); }
    // the first dashboard card's text boxes (Day Temps "88-90°F", Humidity "55-65%") give targets when none are set
    [["tDay", "tempDay"], ["tNight", "tempNight"], ["rhDay", "humidity"]].forEach(([k, f]) => { if (!rangeOf(a.tgt, k) && typeof a[f] === "string") { const r = k === "rhDay" ? readRange(a[f]) : readTemp(a[f]); if (r) { a.tgt = { ...a.tgt, [k]: r }; a.tgtFromText = (a.tgtFromText || []).concat(k); } } });
    if (Object.values(a.care).some((x) => typeof x === "string")) a.care = Object.fromEntries(Object.entries(a.care).map(([k, x]) => [k, typeof x === "string" ? readDays(x) : x]));
    a.arrival = cleanArrival(a.arrival);
    { const r = readRange(a.preyPct); a.preyPct = r && r[0] > 0 ? r : null; }
    return a;
  };

  // The log as build reads it: each entry parsed and cleaned, oldest first. E11 #2: a tap builds the model several times
  // (the widget's next 6 days, the reminders' 14) from the same lists, and a save changes one entry or a few, so each
  // stored item's parsed entry is kept while its text is the same, and the whole sorted list while no item changed.
  // (Nothing changes these entries once made: every reader filters or slices them.)
  // (keyed by uid, so a restore or an Undo, which reads the lists back as new objects, still finds them)
  let parsedOf = new Map();
  let lastLog = null; // { src, items, descs, sums, uids, logs, memo }
  const sortLog = (a, b) => (a.d.sortKey || 0) - (b.d.sortKey || 0) || (a.d.ts || 0) - (b.d.ts || 0);
  // next: the map being made (in a full pass a new one; for items added at the end, parsedOf itself, which then holds
  // every item in the list). An item whose uid is already in it is a second copy: it gets an entry of its own.
  const entryOf = (l, next) => {
    const uid = l && typeof l === "object" ? l.uid : undefined, fresh = () => ({ uid: l.uid, summary: txt(l.summary), d: cleanLog(P(l.description)) });
    if (uid == null || next.has(uid)) return fresh();
    const c = parsedOf.get(uid), e = c && c.desc === l.description && c.sum === l.summary ? c.e : fresh();
    next.set(uid, { desc: l.description, sum: l.summary, e });
    return e;
  };
  const sameAt = (L, src, i) => { const l = src[i]; return l === L.items[i] && !!l && l.description === L.descs[i] && l.summary === L.sums[i] && l.uid === L.uids[i]; };
  const remember = (src, logs) => { lastLog = { src, items: src.slice(), descs: src.map((l) => l && l.description), sums: src.map((l) => l && l.summary), uids: src.map((l) => l && l.uid), logs, memo: {} }; };
  function logsOf(src) {
    const L = lastLog;
    // (the same stored items, none changed since: the same entries, and what build worked out from them alone, `memo`)
    let same = !!L && L.items.length <= src.length;
    for (let i = 0; same && i < L.items.length; i++) same = sameAt(L, src, i);
    if (same && L.items.length === src.length) return { logs: L.logs.slice(), memo: L.memo };
    if (same) {
      // only new items at the end (a feed, a shed): each goes in after every entry that sorts the same, as the stable sort
      // of the whole list puts it (it comes after them in the list)
      const logs = L.logs.slice();
      for (let i = L.items.length; i < src.length; i++) {
        const e = entryOf(src[i], parsedOf);
        let lo = 0, hi = logs.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (sortLog(logs[mid], e) <= 0) lo = mid + 1; else hi = mid; }
        logs.splice(lo, 0, e);
      }
      remember(src, logs);
      return { logs: logs.slice(), memo: lastLog.memo };
    }
    const next = new Map();
    const logs = src.map((l) => entryOf(l, next)).sort(sortLog);
    parsedOf = next;
    remember(src, logs);
    return { logs: logs.slice(), memo: lastLog.memo };
  }

  // lists: { animals, log, freezer } (item arrays); opts: { today, settings: { feedDay (-1 any | 0-6), retryDays } }
  function build(lists, opts = {}) {
    const today = opts.today || localToday();
    const st = opts.settings || {};
    const feedDay = Number.isInteger(+st.feedDay) && +st.feedDay >= 0 && +st.feedDay <= 6 ? +st.feedDay : -1;
    const retryDays = num(st.retryDays) > 0 ? Math.round(num(st.retryDays)) : 4;
    const payAnchor = readDate(st.payday), payEvery = num(st.payEvery) >= 7 && num(st.payEvery) <= 31 ? Math.round(num(st.payEvery)) : 14;
    const payWd = feedDay >= 0 ? feedDay : 6;
    const payNext = payAnchor ? payFeedOnOrAfter(today, payAnchor, payEvery, payWd) : "";
    const md = maintOf(st);
    // opts.haDue: {today, animals: [{id, due, last}]} as sensor.reptile_feeding_schedule holds it; only one made today counts
    const hs = opts.haDue && typeof opts.haDue === "object" ? opts.haDue : null;
    const haDue = hs && hs.today === today && Array.isArray(hs.animals) ? Object.fromEntries(hs.animals.filter((x) => x && x.id && x.due).map((x) => [String(x.id), { due: String(x.due), last: x.last ? String(x.last) : "" }])) : null;
    const { logs, memo } = logsOf(lists.log || []);
    const freezer = (lists.freezer || []).map((f) => { const d = P(f.description); return { ...d, uid: f.uid, id: txt(d.id) || `uid:${f.uid}`, name: titleCase(txt(d.name) || txt(f.summary) || "?"), low: num(d.low), grams: num(d.grams) > 0 ? num(d.grams) : null }; });
    // each animal's entries, in log order (E11 #2: one pass over the log, not one per animal)
    const byAnimal = memo.byAnimal || (memo.byAnimal = new Map());
    if (!memo.grouped) { for (const l of logs) { const k = l.d.animalId; const arr = byAnimal.get(k); if (arr) arr.push(l); else byAnimal.set(k, [l]); } memo.grouped = true; }
    const animals = (lists.animals || []).map((it) => {
      const a = cleanAnimal(P(it.description), it); a.uid = it.uid; a.name = txt(it.summary) || "?";
      const mine = (byAnimal.get(a.id) || []).slice();
      // (an entry whose date can't be read is left out of due dates)
      const last = (t) => { for (let i = mine.length - 1; i >= 0; i--) if (t.includes(mine[i].d.type) && mine[i].d.date) return mine[i]; return null; };
      const lastOffer = last(["feed", "refuse"]), lastFeed = last(["feed"]), lastBlue = last(["blue"]), lastShed = last(["shed", "preshed"]); // (a Pre-lay Shed is a shed too: corktrust #9)
      // gravid (corktrust #11): an Ovulation, Pre-lay Shed or Gravid sign with no clutch or birth on or after it pauses feeding,
      // like In Blue (at most GRAVID_MAX days, then it comes back); after the clutch, the first offer a week later
      const lastSign = a.archived ? null : last(["ovul", "preshed", "gravid"]), lastLitter = last(["clutch", "birth"]);
      const gravidNow = !!(lastSign && !(lastLitter && lastLitter.d.date >= lastSign.d.date) && !(lastFeed && lastFeed.d.sortKey > lastSign.d.sortKey) && daysBetween(lastSign.d.date, today) <= GRAVID_MAX);
      const afterLay = lastLitter && lastSign && lastLitter.d.date >= lastSign.d.date && !(lastOffer && lastOffer.d.sortKey > lastLitter.d.sortKey) && daysBetween(lastLitter.d.date, today) <= 120 ? lastLitter : null;
      // a hatchling never fed (corktrust #11): its first feed comes after its first shed (the day after), not a week after hatching;
      // with no shed in HATCH_SHED_MAX days it comes due anyway
      const hatchD = realDate(a.hatched) && !lastOffer && daysBetween(a.hatched, today) <= 120 ? a.hatched : "";
      const firstShed = hatchD ? mine.find((l) => (l.d.type === "shed") && realDate(l.d.date) && l.d.date >= hatchD) : null;
      const weights = mine.filter((l) => l.d.type === "weight" && num(l.d.grams) > 0).map((l) => ({ date: l.d.date, g: +l.d.grams, uid: l.uid }));
      const brum = a.archived ? { now: null, past: brumOf(mine, weights, today).past } : brumOf(mine, weights, today);
      // the newest brumation end with no feed or refusal logged after it: feeding counts again from that day
      const lastEnd = brum.past.find((p) => !lastOffer || p.endKey > lastOffer.d.sortKey) || null;
      let due = null, status = "none", statusText = "", feedMoved = false, retryFrom = "";
      const every = a.feedDays || 7;
      // Maintenance Days (snap): applied to the real due date, worked out from the day it was last done; Keep Exact Date
      // (a.keepExact) opts this animal out
      const snap = (d, last, ev) => (md ? maintSnap(d, md, { today, lastDone: last, every: ev, exact: !!a.keepExact }) : d);
      // the Feeding Day only moves weekly-or-longer schedules (a frog fed every 2 days isn't pushed to Saturdays);
      // Maintenance Days replace it while they're on
      const fday = every >= 7 && !md ? feedDay : -1;
      // "Feeding Days: After Payday" (only with a payday set, and only for scheduled feeding): the first feed weekday on or after each payday
      // (After Payday wins over Maintenance Days: those feeds aren't moved)
      const payday = a.sched === "payday" && !!payAnchor && a.feedMode === "schedule";
      const roundUp = (s, last, ev) => { if (payday) return payFeedOnOrAfter(s, payAnchor, payEvery, payWd); if (md) { const r = snap(s, last, ev || every); feedMoved = r !== s; return r; } return fday >= 0 ? onOrAfterWeekday(s, fday) : s; };
      // (only a feed or a shed ends In Blue: a refusal during blue is normal and keeps feeding paused, corktrust #2)
      const blueOpen = !!(lastBlue && !(lastFeed && lastFeed.d.sortKey > lastBlue.d.sortKey));
      const inBlue = blueOpen && !(lastShed && lastShed.d.sortKey > lastBlue.d.sortKey);
      const blueStale = inBlue && daysBetween(lastBlue.d.date, today) >= 14;
      if (brum.now) { status = "brum"; statusText = `Brumating Since ${pretty(brum.now.start, today)}${a.feedMode === "none" ? "" : ", Feeding Paused"}`; }
      else if (a.feedMode === "none") statusText = "Feeding Not Tracked";
      else if (a.feedMode === "log") { status = "log"; statusText = lastFeed ? `Last Fed ${ago(lastFeed.d.date, today)}` : "No Feeds Logged Yet"; }
      else if (inBlue && !blueStale) { status = "blue"; statusText = "In Blue, Feeding Paused"; }
      else if (gravidNow) { status = "gravid"; statusText = `${lastSign.d.type === "preshed" ? "Pre-lay Shed" : lastSign.d.type === "ovul" ? "Ovulated" : "Gravid"} ${ago(lastSign.d.date, today)}, Feeding Paused`; }
      else if (hatchD && !firstShed && daysBetween(hatchD, today) < HATCH_SHED_MAX) { status = "firstshed"; statusText = `Hatched ${ago(hatchD, today)} · First Feed After Its First Shed`; }
      else {
        // out of brumation: the first offer a week after it ended (or one schedule, when shorter)
        // In Blue safety net: 14 days with no shed logged, the snake comes back to the feeding list (owner, Dec 27 2026)
        if (blueStale) { due = roundUp(addDays(lastBlue.d.date, 14), lastBlue.d.date); if (lastOffer && lastOffer.d.sortKey > lastBlue.d.sortKey && lastOffer.d.type === "refuse") { const r = roundUp(addDays(lastOffer.d.date, Math.min(retryDays, every)), lastOffer.d.date); if (r > due) due = r; } }
        else if (lastEnd && !(blueOpen && lastBlue.d.sortKey > lastEnd.endKey)) due = roundUp(addDays(lastEnd.end, Math.min(7, every)), lastEnd.end);
        // (E4 #5: In Blue, then her pre-lay shed, then the clutch: the clutch counts, so the first offer is a week after laying)
        else if (blueOpen && lastShed && lastShed.d.sortKey > lastBlue.d.sortKey && (!lastOffer || lastOffer.d.sortKey < lastShed.d.sortKey) && !(afterLay && afterLay.d.sortKey > lastShed.d.sortKey)) due = roundUp(addDays(lastShed.d.date, 1), lastShed.d.date);
        else if (afterLay) due = roundUp(addDays(afterLay.d.date, Math.min(7, every)), afterLay.d.date);
        else if (hatchD && firstShed) due = roundUp(addDays(firstShed.d.date, 1), firstShed.d.date);
        else if (hatchD) due = roundUp(addDays(hatchD, HATCH_SHED_MAX), hatchD);
        // (Regurgitated, a Refused entry with regurg: true: the next meal waits two weeks, or one schedule when longer; corkfix #8)
        else if (lastOffer && lastOffer.d.regurg === true) due = roundUp(addDays(lastOffer.d.date, Math.max(REGURG_DAYS, every)), lastOffer.d.date, Math.max(REGURG_DAYS, every));
        else if (lastOffer) {
          const sched = (f) => roundUp(addDays(f.d.date, fday >= 0 || payday ? Math.max(1, every - 3) : every), f.d.date);
          due = lastOffer.d.type === "feed" ? sched(lastOffer) : payday ? addDays(lastOffer.d.date, Math.min(retryDays, every)) : roundUp(addDays(lastOffer.d.date, Math.min(retryDays, every)), lastOffer.d.date, Math.min(retryDays, every));
          // (a refusal on an early offer never pulls the next feed earlier: the later of the regular schedule and the retry, corktrust #8)
          if (lastOffer.d.type === "refuse" && lastFeed && !payday) { const s0 = sched(lastFeed); if (s0 > due) due = s0; }
          if (lastOffer.d.type === "refuse") retryFrom = lastOffer.d.date;
        }
        // never fed here: a payday animal is due the next payday feeding; a new arrival on its New Arrival Checklist's first
        // feeding day (Day 7 snakes, Day 2 others: Today agrees with the checklist, D5); others one schedule after the day
        // they were added to the app (`added`, set by ReptileLogic on every add; older records: Acquired), so an existing
        // collection entered with real Acquired dates isn't hundreds of days late on its first day (D8); logging a past
        // feed puts it on its real schedule
        let fresh = false;
        if (!due && !lastOffer && payday) due = roundUp(today);
        else if (!due && !lastOffer && (realDate(a.acquired) || realDate(a.added))) {
          // (the checklist's day only when it isn't before the day the animal was added: a day already gone helps no one)
          const arrFeed = a.arrival && a.arrival.state !== "dismissed" ? a.arrival.steps.find((s) => s.k === "feed" && s.day != null) : null;
          const arrDay = arrFeed ? addDays(a.arrival.on, arrFeed.day) : "";
          const from = realDate(a.added) && (!realDate(a.acquired) || a.added > a.acquired) ? a.added : a.acquired; // (no Acquired: the add day, so it still comes due; corkfix)
          due = arrDay && arrDay >= (realDate(a.added) ? a.added : a.arrival.on) ? arrDay : roundUp(addDays(from, every), from); fresh = true;
        }
        // Home Assistant's feeding schedule (the dashboard only: opts.haDue, from script.reptile_feeding_due's sensor, made
        // today) wins only while it has seen this animal's latest feed or refusal, as the Reptile Room card has it: right
        // after a tap it still holds the old due date for a few seconds
        const hd = haDue && haDue[a.id];
        if (hd && realDate(hd.due) && !(hd.last && lastOffer && hd.last !== `${lastOffer.d.date} ${lastOffer.d.type}`)) { due = hd.due; fresh = false; }
        if (!due) { status = "new"; statusText = "No Feeds Logged Yet"; }
        // (never fed here, first feed still ahead: it says when, and shows in Coming Up, so it never goes quiet; corkfix #5)
        else if (fresh && due > today) { status = "new"; statusText = `No Feeds Logged Yet · First Feed ${pretty(due, today)}`; }
        else if (due > today) { status = "ok"; statusText = `Next Feed ${pretty(due, today)}`; }
        else if (due === today) { status = "due"; statusText = "Feed Due Today"; }
        else { status = "late"; statusText = `Feed Overdue Since ${pretty(due, today)}`; }
      }
      const alerts = [];
      let streak = 0; for (let i = mine.length - 1; i >= 0; i--) { const t = mine[i].d.type; if (t === "refuse" && mine[i].d.regurg !== true) streak++; else if (t === "feed") break; }
      if (blueStale && status !== "brum" && a.feedMode === "schedule") alerts.push({ k: "shed", text: `In Blue ${daysBetween(lastBlue.d.date, today)} Days: Log The Shed` });
      if (streak >= 3 && !brum.now) alerts.push({ k: "refuse", text: `${streak} Refusals In A Row` });
      { const rg = mine.filter((l) => l.d.type === "refuse" && l.d.regurg === true && realDate(l.d.date)).pop(); if (rg && daysBetween(rg.d.date, today) <= REGURG_DAYS && !(lastFeed && lastFeed.d.sortKey > rg.d.sortKey)) alerts.push({ k: "regurg", text: `Regurgitated ${pretty(rg.d.date, today)}: Let It Rest, Next Meal Smaller` }); }
      let down = 0; for (let i = weights.length - 1; i > 0 && weights[i].g < weights[i - 1].g; i--) down++;
      const trackW = tracksWeight(a, weights.length > 0);
      if (down >= 2 && trackW && !brum.now) alerts.push({ k: "weight", text: `Losing Weight: −${fmtG(weights[weights.length - 1 - down].g - weights[weights.length - 1].g)} g Over ${down + 1} Weighings` });
      const sheds = mine.filter((l) => (l.d.type === "shed" || l.d.type === "preshed") && l.d.date).map((l) => ({ date: l.d.date, quality: l.d.quality || "", uid: l.uid }));
      sheds.forEach((x, i) => { x.gap = i ? daysBetween(sheds[i - 1].date, x.date) : null; });
      const gaps = sheds.map((x) => x.gap).filter((g) => g > 0).slice(-5);
      const shedAvg = gaps.length ? Math.round(gaps.reduce((t, g) => t + g, 0) / gaps.length) : null;
      const lastS = sheds.length ? sheds[sheds.length - 1] : null, sinceShed = lastS ? daysBetween(lastS.date, today) : null;
      const shedSoon = shedAvg && gaps.length >= 2 && sinceShed >= shedAvg - 5 && sinceShed <= shedAvg * 2 ? (sinceShed >= shedAvg ? "Shed Due" : "Shed Due Soon") : "";
      const badShed = !!(lastS && BADSHED.includes(lastS.quality) && sinceShed <= 14);
      if (badShed) alerts.push({ k: "shed", text: lastS.quality === "eyecaps" ? "Retained Eye Caps: Check Them" : "Retained Shed: Check Eye Caps And Tail Tip" });
      const blueSince = status === "blue" ? lastBlue.d.date : "";
      // prey size: the newest feed's prey weight (else one of its freezer feeder) against the newest weight
      let prey = null;
      const lastW0 = weights.length ? weights[weights.length - 1] : null;
      if (isSnake(a) && trackW && lastW0 && a.feedMode !== "none") {
        const growing = a.stage === "baby" || a.stage === "juv";
        const [lo, hi] = a.preyPct || (growing ? PREY_RULE.grow : PREY_RULE.adult);
        const lf = lastFeed && num(lastFeed.d.preyG) > 0 ? +lastFeed.d.preyG : null;
        const fzi = !lf && freezer.find((f) => f.id === ((lastFeed && lastFeed.d.freezerItem) || a.freezerItem));
        const preyG = lf || (fzi && fzi.grams) || null, w = lastW0.g;
        const aim = [Math.round((w * lo) / 10) / 10, Math.round((w * hi) / 10) / 10];
        if (preyG) {
          const pct = (preyG / w) * 100, r = Math.round(pct);
          prey = { preyG, w, wDate: lastW0.date, pct, lo, hi, aim, own: !!a.preyPct, state: r < lo ? "up" : r > hi ? "big" : "ok", from: lf ? "feed" : "freezer" };
          if (prey.state === "up") alerts.push({ k: "prey", text: `Time To Size Up: Prey Is ${r}% Of Body Weight` });
          if (prey.state === "big") alerts.push({ k: "prey", text: `Prey Too Big: ${r}% Of Body Weight` });
        } else prey = { preyG: null, w, wDate: lastW0.date, lo, hi, aim, own: !!a.preyPct, state: "none" };
      }
      // growth: the newest weight against the one about a month or more before it (within 120 days)
      let growth = null;
      if (trackW && weights.length >= 2) {
        const lw = weights[weights.length - 1];
        let base = null; for (let i = weights.length - 2; i >= 0; i--) { const d = daysBetween(weights[i].date, lw.date); if (d > 120) break; base = weights[i]; if (d >= 28) break; }
        if (!base) base = weights[weights.length - 2];
        const dd = Math.max(1, daysBetween(base.date, lw.date)), delta = lw.g - base.g, pctCh = (delta / base.g) * 100;
        const word = Math.abs(pctCh) < 2 ? "Steady" : delta > 0 ? "Up" : "Down";
        growth = { delta, days: dd, perMonth: (delta / dd) * 30.4, word, text: word === "Steady" ? `Steady Over ${dd} ${dd === 1 ? "Day" : "Days"}` : `${word} ${fmtG(Math.abs(delta))} g (${g2oz(Math.abs(delta))} oz) In ${dd} ${dd === 1 ? "Day" : "Days"}` };
      }
      const careDue = careOf(a).map(([k, name, done, own, ownEvery]) => {
        const ev = num(a.care[k]) > 0 && num(a.care[k]) <= 3650 ? num(a.care[k]) : own && ownEvery > 0 ? ownEvery : null; if (!(ev > 0)) return null;
        // (Calcium / Vitamins: a feed dusted with a powder counts as done too, one calcium record: corktrust #3)
        const dustFeed = (d) => k === "dust" && d.type === "feed" && d.dust !== "plain" && (d.dusted === true || (typeof d.dust === "string" && d.dust !== ""));
        let le = null; for (let i = mine.length - 1; i >= 0; i--) if ((mine[i].d.type === "care" && mine[i].d.care === k) || dustFeed(mine[i].d)) { le = mine[i]; break; }
        // from the last time it was done, else from the day the schedule was set; never done and no start: due today
        const set = a.careSet && typeof a.careSet === "object" && readDate(a.careSet[k]);
        const lastD = le ? le.d.date : "", from = lastD || set;
        const raw = from ? addDays(from, ev) : today, dueD = from ? snap(raw, from, ev) : raw, late = daysBetween(dueD, today);
        return { k, name, done, own: !!own, every: ev, last: lastD, due: dueD, late, isDue: late >= 0, moved: dueD !== raw };
      }).filter(Boolean);
      // Add A Job (app/www/carejobs.js, tests 4800-4809): the keeper's own jobs, kept on the animal as `jobs`; a Done is a
      // Note naming the job (its `job` id), so Undo or Delete of the entry puts it back; Maintenance Days move them too
      const CJ = (typeof window !== "undefined" ? window : globalThis).CareJobs;
      const jobList = CJ && !a.archived ? CJ.list(a.jobs, mine.filter((l) => l.d.job || l.d.type === "note").map((l) => l.d), today, { from: readDate(a.added) || "", snap: md ? (d, last, ev) => snap(d, last || d, ev) : null }) : [];
      const lastW = weights.length ? weights[weights.length - 1] : null;
      // the newest Temp / Humidity reading, checked against the day or night target it was taken for
      let lastReading = null, lastRh = null, lastT = null;
      for (let i = mine.length - 1; i >= 0; i--) {
        const e = mine[i].d; if (e.type !== "reading") continue;
        const r = { date: e.date, rh: num(e.rh), tempF: num(e.tempF), night: !!e.night, uid: mine[i].uid };
        if (!lastReading && (r.rh != null || r.tempF != null)) lastReading = r;
        if (!lastRh && r.rh != null) lastRh = r;
        if (!lastT && r.tempF != null) lastT = r;
        if (lastRh && lastT) break;
      }
      const targets = TGT.map(([k, label, unit]) => { const r = rangeOf(a.tgt, k); return r ? { k, label, unit, min: r[0], max: r[1] } : null; }).filter(Boolean);
      if (a.group !== "amphibian") targets.sort((x, y) => (x.unit === "°F" ? 0 : 1) - (y.unit === "°F" ? 0 : 1)); // humidity first for amphibians, temperature first for reptiles
      // each is checked on its own newest reading (a temperature-only reading doesn't clear a humidity warning)
      // (corktrust #12: a reading counts for about a day (today's or yesterday's), says how old it is, has OUT_SLACK of give
      // and carries a short tip; one Out Of Range row on Today, never repeated under Needs Doing)
      const fresh = (r) => r && realDate(r.date) && daysBetween(r.date, today) <= 1;
      if (fresh(lastRh)) {
        const tod = lastRh.night ? "Night" : "Day", rr = rangeOf(a.tgt, "rh" + tod), v = lastRh.rh, k = outOf(v, rr, OUT_SLACK.rh);
        if (k) alerts.push({ k: "rh", dir: k, tip: OUT_TIP["rh" + k], date: lastRh.date, text: `Humidity ${k === "low" ? "Low" : "High"}: ${fmtG(v)}% (${tod} Target ${rr[0]}–${rr[1]}%)` });
      }
      if (fresh(lastT)) {
        const tod = lastT.night ? "Night" : "Day", tr = rangeOf(a.tgt, "t" + tod), v = lastT.tempF, k = outOf(v, tr, OUT_SLACK.t);
        if (k) alerts.push({ k: "temp", dir: k, tip: OUT_TIP["t" + k], date: lastT.date, text: `${k === "low" ? "Too Cool" : "Too Warm"}: ${fmtG(v)}°F (${tod} Target ${tr[0]}–${tr[1]}°F)` });
      }
      // a medication course: the newest Medication entry with a number of days, from its date; a dose a day
      let course = null;
      for (let i = mine.length - 1; i >= 0; i--) { const e = mine[i].d; if (e.type === "med" && num(e.days) > 0 && realDate(e.date)) { course = e; break; } }
      if (course) {
        const days = Math.round(num(course.days)), day = daysBetween(course.date, today) + 1, what = txt(course.what) || "Medication", f = fold(what);
        const dosed = mine.some((l) => l.d.date === today && ((l.d.type === "dose" && fold(l.d.what) === f) || l.d === course));
        const done = mine.filter((l) => l.d.date >= course.date && ((l.d.type === "dose" && fold(l.d.what) === f) || l.d === course)).length;
        course = day >= 1 && day <= days && !a.archived ? { what, days, day, dosed, done, doseMl: num(course.doseMl) } : null;
      }
      // quarantine: from qSince for qDays (60 when not set); "Quarantine Done" once the days are up, until ended
      let quarantine = null;
      if (realDate(a.qSince) && !a.qEnded) {
        const qd = num(a.qDays) > 0 ? Math.round(num(a.qDays)) : 60, day = daysBetween(a.qSince, today) + 1;
        const ends = addDays(a.qSince, qd);
        quarantine = { start: a.qSince, days: qd, day: Math.max(1, day), done: day > qd, ends, left: Math.max(0, daysBetween(today, ends)) };
      }
      // gear (up to 3): replace every N days, from the newest Gear entry with its name or the date typed in
      const gear = (Array.isArray(a.gear) ? a.gear : []).filter((g) => g && typeof g === "object" && txt(g.name).trim()).slice(0, GEAR_MAX).map((g) => {
        const name = txt(g.name).trim(), ev = readDays(g.every), every = ev > 0 && ev <= 3650 ? Math.round(ev) : 0, f = fold(name);
        let le = null; for (let i = mine.length - 1; i >= 0; i--) if (mine[i].d.type === "gear" && fold(mine[i].d.what) === f) { le = mine[i]; break; }
        const lastD = [le ? le.d.date : "", readDate(g.last)].filter(Boolean).sort().pop() || "";
        const raw = every && lastD ? addDays(lastD, every) : "", dueD = raw ? snap(raw, lastD, every) : "", late = dueD ? daysBetween(dueD, today) : null;
        return { name, act: gearAct(g), every, last: lastD, due: dueD, late, isDue: late != null && late >= 0, moved: dueD !== raw };
      });
      const bulbs = bulbsOf(a, mine, today, snap);
      return { ...a, bulbList: bulbs, brum: brum.now, brumPast: brum.past, trackWeight: trackW, lastReading, targets, logs: mine, lastFeed, lastOffer, lastShed, weights, lastW, due, feedMoved: feedMoved && !!due, keepExact: !!a.keepExact, status, statusText, alerts, streak, sheds, shedAvg, sinceShed, shedSoon, careDue, jobList, course, quarantine, gearList: gear, badShed, blueSince, gravid: status === "gravid", hatchling: !!hatchD, retryFrom: status === "ok" || status === "due" || status === "late" ? retryFrom : "", preySize: prey, prey: a.prey === "[object Object]" ? "" : a.prey, growth, payday };
    });
    const byId = Object.create(null); animals.forEach((a) => { byId[a.id] = a; });
    const active = animals.filter((a) => !a.archived);
    // away: on the trip, scheduled feeds and care due by today rest with the sitter; back, what came due on the trip counts from the Back day
    const away = awayOf(st, today);
    if (away && (away.now || away.back)) active.filter((a) => !away.skip.includes(a.id)).forEach((a) => {
      const onTrip = (d) => realDate(d) && d >= away.from && d <= away.last, home = away.home;
      if (a.feedMode === "schedule" && a.due && (a.status === "due" || a.status === "late")) {
        if (away.now) { a.away = true; a.status = "ok"; a.statusText = `With The Sitter (Back ${pretty(home, today)})`; }
        else if (onTrip(a.due)) { away.shifted.push({ a, what: "Feeding" }); a.awayDue = a.due; a.status = home === today ? "due" : "late"; a.statusText = home === today ? "Feed Due Today" : `Feed Overdue Since ${pretty(home, today)}`; a.feedFrom = home; }
      }
      // (a job that comes due later in the trip, up to its last night away, is with the sitter too: never "Due In 1d",
      // the same rule as Siphon and Leaflitter, R10 #14; a feed, care or gear piece due after the trip keeps its line)
      const later = (d) => away.now && realDate(d) && d > today && d <= away.last;
      if (a.feedMode === "schedule" && a.status === "ok" && later(a.due)) { a.away = true; a.statusText = `With The Sitter (Back ${pretty(home, today)})`; }
      a.careDue.forEach((c) => {
        if (!c.isDue) { if (later(c.due)) c.away = true; return; }
        if (away.now) { c.away = true; c.isDue = false; }
        else if (onTrip(c.due)) { away.shifted.push({ a, what: c.name }); c.awayDue = c.due; c.due = home; c.late = daysBetween(home, today); }
      });
      // (the keeper's own jobs too, as care: Add A Job)
      (a.jobList || []).forEach((j) => {
        if (j.paused || j.finished) return;
        if (!j.isDue) { if (later(j.next)) j.away = true; return; }
        if (away.now) { j.away = true; j.isDue = false; }
        else if (onTrip(j.next)) { away.shifted.push({ a, what: j.name }); j.awayDue = j.next; j.next = home; j.left = daysBetween(today, home); j.late = Math.max(0, -j.left); }
      });
      // gear and UVB bulbs rest with the trip too (D3): no row or reminder on trip days; one that came due counts from Back
      a.gearList.forEach((g) => {
        if (!g.isDue) { if (later(g.due)) g.away = true; return; }
        if (away.now) { g.away = true; g.isDue = false; }
        else if (onTrip(g.due)) { away.shifted.push({ a, what: g.name }); g.awayDue = g.due; g.due = home; g.late = daysBetween(home, today); }
      });
      a.bulbList.forEach((b) => {
        if (b.kind !== "uvb" || !["soon", "due", "late"].includes(b.state)) return;
        // (only a bulb due now rests with the sitter, as care and gear: one due after today keeps its "Due In 17d", R8 #13)
        if (away.now) { if (b.state !== "soon") { b.away = true; b.awayState = b.state; b.state = "ok"; } }
        else if (b.state !== "soon" && onTrip(b.replaceBy)) { away.shifted.push({ a, what: `${b.label} Bulb` }); b.awayDue = b.replaceBy; b.left = daysBetween(today, home); b.state = b.left === 0 ? "due" : "late"; }
      });
    });
    // the freezer: the last Recount, plus what was bought since, less what was pulled since
    const fzLogs = memo.fzLogs || (memo.fzLogs = logs.filter((l) => l.d.type === "freezer"));
    const fz = freezer.filter((f) => !f.unused).map((f) => {
      const fl = fzLogs.filter((l) => l.d.item === f.id), pulls = fl.filter((l) => l.d.kind === "pull");
      const counts = fl.filter((l) => l.d.kind === "count"), base = counts.length ? counts[counts.length - 1] : null, bk = base ? base.d.sortKey : -Infinity;
      // replayed in order and never below 0: a deleted or lowered buy can't leave a negative count (a pull with none
      // left takes nothing, as Fed does then)
      let count = base ? Math.max(0, +base.d.qty || 0) : 0;
      // (an online order, as the Reptile Room card logs it, counts from the moment it arrived: never while open or once
      // cancelled; a buy with no order is in the freezer when logged)
      const inHand = (l) => l.d.kind !== "buy" || !l.d.order || l.d.order === "arrived";
      const at = (l) => (l.d.kind === "buy" && l.d.order === "arrived" ? num(l.d.arrivedKey) || l.d.sortKey : l.d.sortKey);
      fl.filter((l) => at(l) > bk && (l.d.kind === "buy" || l.d.kind === "pull") && inHand(l)).sort((x, y) => at(x) - at(y)).forEach((l) => { count = Math.max(0, count + (l.d.kind === "buy" ? +l.d.qty || 0 : -(+l.d.qty || 1))); });
      const eaters = active.filter((a) => a.feedMode !== "none" && a.freezerItem === f.id);
      const perWeek = eaters.filter((a) => a.feedMode === "schedule" && !a.brum).reduce((s, a) => s + 7 / (a.feedDays || 7), 0);
      const weeks = perWeek ? count / perWeek : null;
      const order = f.source === "order";
      // low: at or under Warn At, or under 2 weeks left (a mail-order size: 5 weeks, time to order; as the card has it)
      // (a size no active animal eats is never low or on What To Buy: a spare size isn't a shopping job; corkfix #3)
      const low = eaters.length > 0 && ((f.low != null && count <= f.low) || (weeks != null && weeks < (order ? 5 : 2)));
      const buys = fl.filter((l) => l.d.kind === "buy"), lastBuy = buys[buys.length - 1];
      // cost each: from the newest buy with a price that's still in the log (an edited or deleted buy changes it)
      const priced = fl.filter((l) => l.d.kind === "buy" && num(l.d.price) != null && +l.d.qty > 0).pop();
      // Old: the oldest purchase still in the freezer (first in, first out: the newest buys cover the count) is over
      // 270 days (9 months) old, as the card works it out
      let need = count, oldest = ""; for (const b of buys.filter(inHand).slice().reverse()) { if (need <= 0) break; oldest = b.d.date; need -= +b.d.qty || 0; }
      const oldDays = oldest && count > 0 ? daysBetween(oldest, today) : null;
      // feeds from this size in the next n days (Every N Days animals with a due date; a feeder already pulled for the
      // coming feed is out of the count, so that feed needs none)
      const feedsIn = (n) => eaters.filter((a) => a.feedMode === "schedule" && !a.brum && a.due).reduce((s, a) => {
        const end = addDays(today, n), from = a.due > today ? a.due : today; if (from > end) return s;
        const ahead = pulls.some((l) => pullAhead(l, a)); // (this size's pulls: fl holds every freezer entry for it)
        return s + Math.max(0, 1 + Math.floor(daysBetween(from, end) / (a.feedDays || 7)) - (ahead ? 1 : 0));
      }, 0);
      return { ...f, warnAt: f.low, count, eaters, perWeek, weeks, low, order, empty: count <= 0, oldest, oldDays, old: oldDays != null && oldDays > OLD_DAYS, feedsIn, unitCost: priced ? Math.round((+priced.d.price / +priced.d.qty) * 100) / 100 : null, lastBuy: lastBuy ? lastBuy.d.date : "", lastBuyQty: lastBuy ? +lastBuy.d.qty || 0 : 0, lastBuyPrice: lastBuy ? num(lastBuy.d.price) : null, restocks: buys.slice(-10).reverse() };
    });
    const shopping = shoppingOf(fz);
    // Today: what needs doing, the most urgent first
    const todayRows = [];
    active.forEach((a) => {
      if (a.status === "late") todayRows.push({ kind: "feed", state: "late", a, text: a.statusText, rank: 0, late: daysBetween(a.feedFrom || a.due, today) });
      else if (a.status === "due") todayRows.push({ kind: "feed", state: "due", a, text: a.statusText, rank: 1, late: 0 });
      a.careDue.filter((c) => c.isDue).forEach((c) => todayRows.push({ kind: "care", state: c.late > 0 ? "late" : "due", a, care: c, text: c.late > 0 ? `${c.name}: Overdue ${c.late}d` : `${c.name} Due Today`, rank: c.late > 0 ? 0 : 1, late: c.late }));
      (a.jobList || []).filter((j) => j.isDue && !j.away).forEach((j) => todayRows.push({ kind: "job", state: j.late > 0 ? "late" : "due", a, job: j, text: j.late > 0 ? `${j.name}: Overdue ${j.late}d` : `${j.name} Due Today`, rank: j.late > 0 ? 0 : 1, late: j.late }));
      a.alerts.filter((al) => al.k !== "temp" && al.k !== "rh").forEach((al) => todayRows.push({ kind: "alert", state: "warn", a, text: al.text, rank: 2 })); // (readings: Today's one Out Of Range row, corktrust #12)
      if (a.course && !a.course.dosed) todayRows.push({ kind: "dose", state: "due", a, text: `${a.course.what}: Day ${a.course.day} Of ${a.course.days}, Dose Due`, rank: 1 });
      if (a.quarantine && a.quarantine.done) todayRows.push({ kind: "quarantine", state: "ok", a, text: "Quarantine Done", rank: 3 });
      a.gearList.filter((g) => g.isDue).forEach((g) => todayRows.push({ kind: "gear", state: g.late > 0 ? "late" : "due", a, gear: g, text: g.late > 0 ? `${g.name}: Overdue ${g.late}d` : `${g.name} Due Today` /* (as the care rows: the button says the verb, R9 #22) */, rank: g.late > 0 ? 0 : 1, late: g.late }));
      a.bulbList.filter((b) => b.kind === "uvb" && ["soon", "due", "late"].includes(b.state) && !(b.state === "soon" && away && away.now && !away.skip.includes(a.id))).forEach((b) => todayRows.push({ kind: "bulb", soon: b.state === "soon", state: b.state === "soon" ? "soon" : b.state, a, bulb: b, text: b.state === "soon" ? `${b.label}: Replace By ${pretty(b.replaceBy, today)} (In ${b.left} ${b.left === 1 ? "Day" : "Days"})` : b.state === "due" ? `${b.label}: Replace Today` : `${b.label}: Replace By ${pretty(b.awayDue ? away.home : b.replaceBy, today)}, ${-b.left} ${b.left === -1 ? "Day" : "Days"} Ago`, rank: b.state === "soon" ? 3 : b.state === "late" ? 0 : 1, late: b.state === "late" ? -b.left : 0 }));
      if (a.brum && a.brum.weighDue && a.trackWeight) todayRows.push({ kind: "weigh", state: "due", a, text: `Brumation Weigh-In${a.brum.lastWeigh ? ` (Last ${pretty(a.brum.lastWeigh, today)})` : ""}`, rank: 1 });
      if (a.shedSoon && a.status !== "blue") todayRows.push({ kind: "shed", state: "soon", a, text: a.shedAvg ? `${a.shedSoon} (Every ~${a.shedAvg} Days)` : a.shedSoon, rank: 3 });
    });
    fz.filter((f) => f.low).forEach((f) => todayRows.push({ kind: "freezer", state: f.empty ? "late" : "warn", f, text: f.empty ? `${f.name}: None Left` : `${f.name}: ${f.count} Left${f.weeks != null ? ` (About ${Math.max(0, Math.floor(f.weeks))} ${Math.floor(f.weeks) === 1 ? "Week" : "Weeks"})` : ""}`, rank: 2 }));
    // supplies: Low / Out, and anything expiring within 30 days (or expired), as the Reptiles card says Expiring (R8 #17). One with only the card's count (no level) reads
    // its level from the count as the card does (R7): 0 is Out, at or under Low At is Low
    const levelOfCount = (d) => { const q = num(d.qty), lo = num(d.low) == null ? 0 : num(d.low); return q == null ? "ok" : q <= 0 ? "out" : q <= lo ? "low" : "ok"; };
    // (a count of 0 is Out whatever the level says, as the card reads it: R8 #17)
    const supplies = (lists.supplies || []).map((it) => { const d = P(it.description); return { ...d, uid: it.uid, id: txt(d.id) || `uid:${it.uid}`, name: titleCase(txt(d.name) || txt(it.summary) || "?"), level: num(d.qty) === 0 ? "out" : ["ok", "low", "out"].includes(d.level) ? d.level : levelOfCount(d), expires: readExpiry(d.expires), expiresText: realDate(d.expires) ? "" : txt(d.expires) }; })
      .map((x) => ({ ...x, expIn: x.expires ? daysBetween(today, x.expires) : null })).sort((x, y) => x.name.localeCompare(y.name));
    supplies.forEach((x) => {
      if (x.level !== "ok") todayRows.push({ kind: "supply", state: x.level === "out" ? "late" : "warn", sup: x, text: x.level === "out" ? `${x.name}: Out` : `${x.name}: Running Low`, rank: 2 });
      else if (x.expIn != null && x.expIn <= 30) todayRows.push({ kind: "supply", state: x.expIn < 0 ? "late" : "warn", sup: x, text: x.expIn < 0 ? `${x.name}: Expired ${pretty(x.expires, today)}` : `${x.name}: Expires ${pretty(x.expires, today)}`, rank: 2 });
    });
    // an animal still in quarantine is serviced last: its rows sort after everyone else's
    todayRows.forEach((r) => { r.q = !!(r.a && r.a.quarantine && !r.a.quarantine.done); });
    todayRows.sort((x, y) => (x.q ? 1 : 0) - (y.q ? 1 : 0) || x.rank - y.rank || (y.late || 0) - (x.late || 0));
    const upcoming = active.filter((a) => (a.status === "ok" || a.status === "new") && !a.away && a.due && daysBetween(today, a.due) <= 7).sort((x, y) => (x.due < y.due ? -1 : 1));
    // Coming Up This Week with the care jobs too (corktrust #36): per animal, its next feed and each care item or job of its
    // own due in the next 7 days, soonest first ({a, when, items: [{what, due}]})
    const weekOf = (a) => {
      const items = [];
      if (upcoming.includes(a)) items.push({ what: "Feed", due: a.due });
      (a.careDue || []).filter((c) => !c.isDue && realDate(c.due) && daysBetween(today, c.due) <= 7 && !(away && away.now && c.due <= away.last)).forEach((c) => items.push({ what: c.name, due: c.due }));
      (a.jobList || []).filter((j) => !j.isDue && !j.away && !j.paused && j.left != null && j.left > 0 && j.left <= 7).forEach((j) => items.push({ what: j.name, due: j.next }));
      items.sort((x, y) => (x.due < y.due ? -1 : x.due > y.due ? 1 : 0));
      return items.length ? { a, when: items[0].due, items } : null;
    };
    const week = active.map(weekOf).filter(Boolean).sort((x, y) => (x.when < y.when ? -1 : x.when > y.when ? 1 : 0));
    // money: purchases (expense + freezer buys with a price) and sales
    const spends = logs.filter((l) => (l.d.type === "expense" || (l.d.type === "freezer" && l.d.kind === "buy")) && num(l.d.price) != null);
    const sales = logs.filter((l) => l.d.type === "sale" && num(l.d.price) != null);
    const sum = (arr, pre) => arr.filter((l) => !pre || String(l.d.date).startsWith(pre)).reduce((t, l) => t + (+l.d.price || 0) + (l.d.type === "sale" ? 0 : 0), 0);
    const fees = (arr, pre) => arr.filter((l) => !pre || String(l.d.date).startsWith(pre)).reduce((t, l) => t + (num(l.d.fee) || 0), 0);
    const period = (pre) => { const i = sum(sales, pre), o = sum(spends, pre) + fees(sales, pre); return { in: i, out: o, net: i - o }; };
    const money = { month: period(today.slice(0, 7)), year: period(today.slice(0, 4)), all: period(""), spends, sales };
    const dueCount = todayRows.filter(isDueRow).length;
    const payFeeds = payNext ? active.filter((a) => a.payday) : [];
    const pay = payAnchor ? { anchor: payAnchor, every: payEvery, weekday: payWd, next: payNext, animals: payFeeds.filter((a) => a.due === payNext), all: payFeeds } : null;
    // Done For All Due (tests 2110-2114): due feeds as one group, and each care item due for two or more animals (own
    // items by name); each group's rows in Today's order. Only groups of 2+ get the button.
    const bulk = [], feedRows = todayRows.filter((r) => r.kind === "feed");
    if (feedRows.length >= 2) bulk.push({ key: "feed", label: "Feeding", rows: feedRows });
    const byCare = new Map();
    todayRows.filter((r) => r.kind === "care").forEach((r) => { const g = r.care.own ? "own:" + r.care.name.toLowerCase() : r.care.k; if (!byCare.has(g)) byCare.set(g, { key: "care:" + g, label: r.care.name, rows: [] }); byCare.get(g).rows.push(r); });
    byCare.forEach((g) => { if (g.rows.length >= 2) bulk.push(g); });
    return { today, away, maint: md, bulk, pay, supplies, animals, active, archived: animals.filter((a) => a.archived), byId, logs, freezer: fz, allFreezer: freezer, shopping, todayRows, upcoming, week, money, dueCount };
  }

  // the home-screen widget's rows (at most 10; the widget shows as many as its size holds and "+N More"): late and due
  // feeds and care, then the next feeds this week. `later` (optional): the models for the next days, so the widget is right
  // on those days without the app open ("days": {"YYYY-MM-DD": {header, rows, empty}}; today's is also at the top level).
  function widgetDay(m) {
    // every due row (the widgets count "N Late" and "+N More" from the rows they get; 500 at most), then upcoming feeds to 10
    // (a late feed: "Feed Overdue Since Dec 22", as the animal page and Today say it; R5 finding 14)
    const rows = m.todayRows.filter(isDueRow).slice(0, 500).map((r) => ({ name: r.a.name, text: r.kind === "feed" ? (r.state === "late" ? r.text : "Feed Due Today") : r.text, state: r.state }));
    m.upcoming.slice(0, Math.max(0, 10 - rows.length)).forEach((a) => rows.push({ name: a.name, text: `Feed ${pretty(a.due, m.today)}`, state: "ok" }));
    const n = m.dueCount;
    return { header: n ? `${n} Due Today` : "Nothing Due Today", rows, empty: m.active.length ? "All Caught Up" : "Add Your First Animal" };
  }
  function widgetData(m, later) {
    const out = { ...widgetDay(m), stamp: Date.now() };
    if (later && later.length) { out.days = { [m.today]: widgetDay(m) }; later.forEach((x) => { out.days[x.today] = widgetDay(x); }); }
    return out;
  }

  // ---------- New Arrival Checklist (app only; tests 1364-1366) ----------
  // arrivalSteps(animal, entry, opts): the first-week steps for a new animal, pure. entry: its rguide-data.js record (or
  // null: generic steps for its type, with no numbers); numbers only ever come from the entry, and a field the guide marks
  // unconfirmed (entry.unc) reads "About …". animal: {group, stage, trackWeight, feedMode}; opts.others: other active
  // animals live here (adds Quarantine). 5-8 steps: {k, t (Title Case label), n (sentence or ""), day (from arrival) or
  // null, log ("feed" | "weight" | "")}. Saved on the animal as `arrival` {on, state ("offer" | "open" | "dismissed"),
  // steps, done: {k: "YYYY-MM-DD"}} so it rides along in backups; arrivalView() is what the animal page shows.
  const ARR_ORDER = ["heat", "rh", "uvb", "encl", "hides", "water", "leave", "weigh", "feed", "quar", "watch"];
  const rng = (r) => (Array.isArray(r) && r.length === 2 && num(r[0]) != null && num(r[1]) != null ? (+r[0] === +r[1] ? `${+r[0]}` : `${+r[0]}–${+r[1]}`) : "");
  function arrivalSteps(a, e, opts = {}) {
    a = a || {}; const g = groupOf(a), unc = (e && Array.isArray(e.unc) ? e.unc : []), ab = (k) => (unc.includes(k) ? "About " : "");
    const snake = g === "snake", amph = g === "amphibian", aquatic = !!(e && e.rh == null && Array.isArray(e.day));
    const st = { baby: "baby", juv: "juv", adult: "adult" }[a.stage] || "adult";
    const out = [], add = (k, t, n, day, log) => out.push({ k, t, n: n || "", day: day == null ? null : day, log: log || "" });
    // warm and cool sides (or the water, for a fully aquatic animal), from the guide's day / night / basking temps
    if (e && rng(e.day)) {
      if (aquatic) add("heat", `Set Water To ${ab("day")}${rng(e.day)} °F`, rng(e.night) && rng(e.night) !== rng(e.day) ? `Nights ${rng(e.night)} °F.` : "", 0);
      else {
        const bits = [`Cool side ${ab("day").toLowerCase()}${+e.day[0]} °F`]; if (rng(e.bask)) bits.push(`basking spot ${ab("bask").toLowerCase()}${rng(e.bask)} °F`); if (rng(e.night)) bits.push(`nights ${rng(e.night)} °F`);
        add("heat", `Set Warm Side To ${ab("day")}${+e.day[1]} °F`, bits.join(", ") + ".", 0);
      }
    } else add("heat", "Check Warm And Cool Sides", "Set it up warm at one end and cool at the other, with a thermometer on each side.", 0);
    if (e && rng(e.rh)) add("rh", `Humidity ${ab("rh")}${rng(e.rh)}%`, rng(e.rhN) ? `Night ${ab("rhN").toLowerCase()}${rng(e.rhN)}%.` : "", 0);
    else if (!e) add("rh", "Check Humidity", "Read it with a hygrometer inside the enclosure.", 0);
    if (e && e.uvb === "Required") add("uvb", "Set Up UVB Lighting", "The guide lists UVB as required for this species.", 0);
    const fill = [];
    if (e && typeof e.encl === "string" && e.encl) {
      const m = e.encl.match(/^[\d×.]+ (in|ft|gal)\b/), lc = e.encl.charAt(0).toLowerCase() + e.encl.slice(1);
      fill.push(["encl", m ? `Enclosure ${ab("encl")}${m[0]}` : "Check Enclosure Size", m && m[0] === e.encl ? "The guide's size for an adult." : `The guide's size for an adult: ${ab("encl").toLowerCase()}${lc}.`, null]);
    }
    if (!aquatic && !amph && g !== "turtle") fill.push(["hides", "Add Two Hides, Warm And Cool", "A snug hide on each side helps it settle.", 0]);
    if (amph) add("water", "Use Dechlorinated Water", aquatic ? "For the tank and every water change." : "For the water dish and misting.", 0);
    add("leave", "Leave Alone 5–7 Days Before Handling", amph ? "Let it settle in; amphibians are best handled as little as possible." : "Let it settle in. Only change water and spot clean.", 7);
    if (a.trackWeight) add("weigh", "Weigh On Arrival", "A first weight to track growth from.", 0, "weight");
    const fr = e && e.feed && Array.isArray(e.feed[st]) && rng(e.feed[st]) ? rng(e.feed[st]) : "", every = fr ? (fr === "1" ? "every day" : `${ab("feed").toLowerCase()}every ${fr} days`) : "";
    const diet = e && typeof e.diet === "string" && e.diet ? `Diet: ${e.diet.toLowerCase()}.` : "";
    const fnote = [diet, every ? `Then ${every} (${STAGE[st]}).` : ""].filter(Boolean).join(" ");
    const flog = a.feedMode === "none" ? "" : "feed";
    if (snake) add("feed", "First Feeding After 7 Days", fnote || "Snakes often skip a meal while they settle; that's normal.", 7, flog);
    else add("feed", "Offer Food On Day 2–3", fnote || "Offer a small meal once it has settled in.", 2, flog);
    if (opts.others) add("quar", "Quarantine Separate From Other Animals", "Keep it in another room for 30–90 days and care for it last.", 0);
    fill.push(["watch", "Watch The First Week", "Check daily that it drinks, explores and uses its hides.", null]);
    for (const f of fill) { if (out.length >= 6) break; add(...f); }
    while (out.length > 8) out.splice(out.findIndex((s) => ["encl", "hides", "watch", "uvb"].includes(s.k)), 1);
    return out.sort((x, y) => ARR_ORDER.indexOf(x.k) - ARR_ORDER.indexOf(y.k));
  }
  // a saved `arrival` cleaned up (null when missing or broken: old records and old backups have none)
  function cleanArrival(r) {
    if (!r || typeof r !== "object" || Array.isArray(r) || !realDate(r.on) || !Array.isArray(r.steps)) return null;
    const steps = r.steps.filter((s) => s && typeof s === "object" && typeof s.k === "string" && s.k && typeof s.t === "string" && s.t).slice(0, 12).map((s) => ({ k: s.k, t: s.t, n: txt(s.n), day: num(s.day) != null && +s.day >= 0 ? Math.round(+s.day) : null, log: ["feed", "weight"].includes(s.log) ? s.log : "" }));
    if (!steps.length) return null;
    const obj = (o) => o && typeof o === "object" && !Array.isArray(o);
    const done = {}; if (obj(r.done)) steps.forEach((s) => { if (realDate(r.done[s.k])) done[s.k] = r.done[s.k]; });
    // by: {k: log entry id} for a step that a log entry checked off (a weight, a feed), so deleting that entry unchecks it
    const by = {}; if (obj(r.by)) steps.forEach((s) => { if (done[s.k] && typeof r.by[s.k] === "string" && r.by[s.k]) by[s.k] = r.by[s.k]; });
    return { on: r.on, state: ["offer", "open", "dismissed"].includes(r.state) ? r.state : "offer", steps, done, by };
  }
  // what the animal page shows: each step with its due day ("Day 3 · Dec 28"), how many are done, and the done date
  // logs (optional, the animal's own entries): a feed step is done by any feed or refusal logged on or after the arrival day,
  // a weigh step by any weight then (auto: true, from the log, not tapped; corkfix #9)
  function arrivalView(arr, today, logs) {
    const r = cleanArrival(arr); if (!r) return null;
    const from = (types) => (Array.isArray(logs) ? logs.find((l) => l && l.d && types.includes(l.d.type) && realDate(l.d.date) && l.d.date >= r.on && (l.d.type !== "weight" || num(l.d.grams) > 0)) : null);
    const auto = (s) => { if (r.done[s.k]) return ""; const l = s.log === "feed" ? from(["feed", "refuse"]) : s.log === "weight" ? from(["weight"]) : null; return l ? l.d.date : ""; };
    const steps = r.steps.map((s) => ({ ...s, auto: !!auto(s), done: !!r.done[s.k] || !!auto(s), doneOn: r.done[s.k] || auto(s) || "", due: s.day == null ? "" : s.day === 0 ? `Arrival Day · ${pretty(r.on)}` : `Day ${s.day} · ${pretty(addDays(r.on, s.day))}`, dueDate: s.day == null ? "" : addDays(r.on, s.day) }));
    const n = steps.filter((s) => s.done).length, all = n === steps.length;
    return { ...r, steps, count: n, total: steps.length, allDone: all, doneOn: all ? steps.map((s) => s.doneOn).sort().pop() : "", late: !all && steps.some((s) => !s.done && s.dueDate && s.dueDate < today) };
  }

  // "What's normal" tips (free; corktrust #16): a few plain lines for the common species, else for the group. refuse: after a
  // refusal; blue: when In Blue is logged; shed: about sheds; normal: the animal page's What's Normal card
  const TIPS = {
    "ball python": {
      refuse: "Refusals are common in ball pythons, especially in winter, in blue or in breeding season; check weight and temperatures, and a healthy adult can safely skip a few weeks.",
      blue: "Cloudy blue eyes and dull skin come about a week before the shed; leave it be, keep humidity up and hold off on food until it sheds.",
      shed: "A good shed comes off in one piece; pieces usually mean humidity is low, so add a humid hide and check the eye caps and tail tip.",
      more: ["Sheds about every 4–8 weeks, more often while growing.", "Balling up when nervous is normal; keep handling short and calm."],
    },
    "corn snake": {
      refuse: "Corn snakes rarely refuse for long; a missed meal around a shed or in cooler months is normal, so check temperatures if it goes on.",
      more: ["Sheds about every 4–8 weeks, more often while growing.", "Tail rattling when startled is normal and stops as it settles."],
    },
    "leopard gecko": {
      refuse: "Leopard geckos may eat less in winter or while shedding; watch the tail, which stores fat, and check the warm side is 88–92 °F.",
      shed: "Leopard geckos often eat their shed; check toes and tail tip for stuck skin and offer a humid hide.",
      more: ["Skin turning pale or grey means a shed is a day or two away.", "Licking things is how they explore."],
    },
    "bearded dragon": {
      refuse: "Bearded dragons may eat less in winter (brumation) or while shedding; check basking temperatures and the UVB bulb's age.",
      shed: "Dragons shed in patches; a lukewarm soak helps, but never pull the skin off.",
      more: ["Arm waving and head bobbing are normal signals.", "Sleeping a lot in winter can be brumation: see a vet first if weight drops."],
    },
    "crested gecko": {
      refuse: "Crested geckos often skip a night or two, and eat less in cooler months; check the diet is fresh and the room isn't too warm.",
      more: ["They're most active at night.", "Crests fire up (darker colors) when active or stressed."],
    },
  };
  const GROUP_TIPS = {
    snake: { refuse: "Snakes often skip a meal before a shed or in cooler months; check weight and temperatures.", blue: "Cloudy eyes mean a shed is near; leave it be and hold off on food until it sheds.", shed: "A good shed comes off in one piece; pieces usually mean humidity is low." },
    lizard: { refuse: "Lizards often eat less while shedding or in cooler months; check basking temperatures and UVB.", shed: "Most lizards shed in patches; a humid hide helps." },
  };
  function tipsFor(a) {
    if (!a) return null;
    const sp = fold(a.species), byS = TIPS[sp] || TIPS[fold(String(a.guide || "").replace(/-/g, " "))] || null, byG = GROUP_TIPS[a.group] || null;
    if (!byS && !byG) return null;
    const t = { ...(byG || {}), ...(byS || {}) };
    t.normal = [t.refuse, t.blue, t.shed].filter(Boolean).concat(t.more || []);
    t.species = !!byS;
    return t;
  }
  return { lightsOf, isNightAt, LIGHTS_ON, LIGHTS_OFF, TIPS, tipsFor, OUT_SLACK, OUT_TIP, outOf, OLD_DAYS, fzQty, pullAhead, BULB_TYPES, BULB_MAX, BULB_SOON, gearAct, addMonths, bulbType, strengthOf, bulbLabel, isDueRow, GEAR_MAX, GROUPS, guessGroup, groupOf, FEED_MODES, feedModeOf, TGT, rangeOf, readNum, readRange, readTemp, readDate, readDays, readExpiry, sexOf, stageOf, fold, build, widgetData, P, txt, num, realDate, addDays, daysBetween, localToday, pretty, ago, fmtG, g2oz, fmtWeight, money, titleCase, CARE, careOf, cleanOwn, ownKey, OWN_MAX, awayOf, LABEL, QUALITY, QPICK, BADSHED, STAGE, PREY_RULE, WEEKDAYS, dnum, payFeedOnOrAfter, maintSnap, maintOf, maintClean, maintGap, maintLabel, maintLands, maintLandsTxt, MAINT_MODES, MAINT_DAYS, onOrAfterWeekday, isSnake, arrivalSteps, cleanArrival, arrivalView };
});
