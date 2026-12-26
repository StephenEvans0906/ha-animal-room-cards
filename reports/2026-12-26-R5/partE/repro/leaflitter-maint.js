// R5 part E (4): Leaflitter Maintenance Days in the real app (the repo's own test/iso-boot.js, read only; a fresh boot
// for each day, the phone's files and page storage carried from one day to the next).
//  A. one misting not done, day by day: the reminders and the widget the app set on the first day against what Today
//     (the card's dueSchedule, which Today, its badge, the widget and the reminder all use) says when that day comes;
//  B. a seeded fuzz over months: random bins and schedules, a random setting, a keeper who tends most of what's due,
//     a quarantine; each day the app's shown days are checked against the real due dates (last done + every);
//  C. the Pet Sitter Sheet's days (IsoSitter.item) against the days the app itself gives when each one is done on its day.
// Run: REPO=<checkout> [TZ=<zone>] [DAYS=90] [SEED=5] node leaflitter-maint.js
const path = require("path");
const ROOT = process.env.REPO || "/root/w/r5wE";
const B = require(path.join(ROOT, "test/iso-boot.js"));
const L = require(path.join(ROOT, "app/www/isopodlogic.js"));
const { tick } = B;
const J = JSON.stringify;
const res = []; let fails = 0;
const ok = (name, cond, detail = "") => { res.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(detail).slice(0, 1500)}`}`); if (!cond) fails++; };
const info = (s) => res.push(`INFO  ${s}`);
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
const DAY = 864e5, dn = (s) => Date.parse(s + "T00:00:00Z"), ds = (n) => new Date(n).toISOString().slice(0, 10);
const add = (s, n) => ds(dn(s) + n * DAY), between = (a, b) => Math.round((dn(b) - dn(a)) / DAY), iso = (s) => new Date(dn(s)).getUTCDay() || 7;
const bin = (name, d) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: J({ id: `bin-${name}`, added: "2026-11-01", count: 20, v: 1, ...d }) });
const FIELD = { mist: "last_care", protein: "protein", calcium: "calcium", topup: "topup" }, WORD = { mist: "Misting", protein: "Protein", calcium: "Calcium", topup: "Top-Up" };
// where the app puts each (bin, kind) now: {date, late} from dueSchedule (a late one is on today)
const shown = (sch) => { const o = {}; sch.forEach((d) => d.items.forEach((it) => { const k = `${it.bin}|${it.kind}`; if (!o[k]) o[k] = { date: d.date, late: it.late }; })); return o; };

async function sectionA() {
  for (const set of [{ days: [1], mode: "closest" }, { days: [1], mode: "earlier" }, { days: [], mode: "closest" }]) {
    const files = { "fishroom/tanks.json": J([bin("Dairy Cow", { last_care: "2026-12-21", every: { mist: 10, protein: 0, calcium: 0, topup: 0 } })]), "fishroom/log.json": "[]" };
    const ls = { "isopod/maint": J(set), "isopod/remind": "on", "isopod/remindAt": "09:00" };
    const h = await B.boot({ files, ls, now: "2026-12-26T06:00:00" }); await tick(1400);
    const plan = [...h.pending.values()].map((n) => ({ day: String(n.extra && n.extra.wall).slice(0, 10), body: n.body }));
    const wd = h.widget.length ? h.widget[h.widget.length - 1] : null;
    const lines = [], mism = [];
    for (let i = 1; i <= 6; i++) {
      const d = add("2026-12-26", i);
      const p = plan.find((x) => x.day === d), pr = !!(p && /Dairy Cow/.test(p.body));
      const wrow = wd && wd.days && wd.days[d] ? (wd.days[d].rows || []).find((r) => r.name === "Dairy Cow") : null;
      const g = await B.boot({ files, ls, now: `${d}T10:00:00` }); await tick(200);
      const s = shown(g.card.dueSchedule(14))["Dairy Cow|Misting"] || {};
      const dueNow = s.date === d;
      await g.tab("today"); const tt = String(g.sr().textContent).replace(/\s+/g, " ");
      lines.push(`${d}  reminder: ${pr ? p.body : "-"} | widget day: ${wrow ? `${wrow.what} late ${wrow.late}` : "-"} | app: misting ${s.date === d ? (s.late ? `${s.late}d late` : "due today") : `on ${s.date}`} | Today: ${(tt.match(/Overdue \d+d|Due Today|Due In \d+d/) || ["-"])[0]}`);
      // (left out: a job that went late after the plan was made isn't on the plan's later days; that is so with the setting
      // off too, see the control run, and isn't Maintenance Days')
      const preexisting = dueNow && s.late > 0 && !pr && !wrow;
      if (pr !== dueNow && !preexisting) mism.push(`${d}: reminder ${pr ? "set" : "none"}, app ${dueNow ? "due" : `next ${s.date}`}`);
      if (wd && wd.days && wd.days[d] && !!wrow !== dueNow && !preexisting) mism.push(`${d}: widget ${wrow ? "lists it" : "doesn't"}, app ${dueNow ? "due" : `next ${s.date}`}`);
    }
    info(`A ${TZ} ${J(set)}: Dairy Cow misting every 10 days, last Mon Dec 21 (real due Thu Dec 31):\n      ${lines.join("\n      ")}`);
    ok(`A ${TZ} ${J(set)}: the reminders and widget set Dec 26 agree with the app on each later day (nothing tended; a late job missing from the plan's later days is left out, as the control run with the setting off shows it too)`, !mism.length, mism.join(" | "));
  }
}

let seed = Number(process.env.SEED || 5);
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
async function sectionB(maintOn) {
  const START = process.env.START || "2026-12-26";
  const set = maintOn ? (() => { const n = pick([1, 1, 2, 2, 3]); const days = [...new Set(Array.from({ length: n }, () => 1 + Math.floor(rnd() * 7)))].sort(); return { days, mode: pick(["earlier", "closest", "later"]) }; })() : { days: [], mode: "closest" };
  const bins = ["Dairy Cow", "Rubber Ducky", "Zebra", "Orange Vigor"].map((n, i) => ({ name: n, d: { last_care: add(START, -1 - Math.floor(rnd() * 6)), protein: add(START, -Math.floor(rnd() * 14)), calcium: add(START, -Math.floor(rnd() * 30)), topup: add(START, -Math.floor(rnd() * 20)),
    every: { mist: pick([3, 5, 7, 10]), protein: pick([7, 14]), calcium: pick([0, 30]), topup: pick([0, 21, 30]) }, ...(i === 2 && maintOn ? { maintExact: true } : {}), ...(i === 3 ? { quarantine: { since: add(START, -3), days: 30 } } : {}) } }));
  const filesOf = () => ({ "fishroom/tanks.json": J(bins.map((b) => bin(b.name, b.d))), "fishroom/log.json": "[]" });
  const ls = { "isopod/maint": J(set) };
  const gap = L.maintGap(L.maintNorm(set).days), on = L.maintOn(set);
  const bad = { offDay: [], far: [], madeLate: [], notExact: [], moved: [], widget: [] };
  const note = (k, x) => { bad[k].n = (bad[k].n || 0) + 1; if (bad[k].length < 4) bad[k].push(x); };
  const DAYS = Number(process.env.DAYS || 90);
  let quar0 = null;
  for (let i = 0; i < DAYS; i++) {
    const today = add(START, i);
    const h = await B.boot({ files: filesOf(), ls, now: `${today}T10:00:00` }); await tick(80);
    const sch = h.card.dueSchedule(14), sh = shown(sch);
    const q = sch.flatMap((d) => d.items.filter((x) => x.kind === "Quarantine Done").map((x) => `${x.bin}@${d.date}`)).join(",");
    if (i === 0) quar0 = q; else if (q && quar0 && q !== quar0 && today <= add(START, 27)) note("moved", `${today}: quarantine ${q} vs ${quar0}`);
    for (const b of bins) for (const k of Object.keys(FIELD)) {
      const ev = b.d.every[k]; if (!ev) continue;
      const real = add(b.d[FIELD[k]], ev), s = sh[`${b.name}|${WORD[k]}`];
      if (!s) continue; // (beyond the 14 days)
      const at = s.date === today && s.late > 0 ? add(today, -s.late) : s.date; // the date the app has it due
      if (at === real) continue;
      if (!on) { note("moved", `${today} ${b.name} ${k}: ${real} → ${at} with nothing set`); continue; }
      if (b.d.maintExact) note("notExact", `${today} ${b.name} ${k}: Keep Exact Date but ${real} → ${at}`);
      if (ev < gap) note("notExact", `${today} ${b.name} ${k} every ${ev} < gap ${gap}: ${real} → ${at}`);
      if (!set.days.includes(iso(at))) note("offDay", `${today} ${b.name} ${k}: ${real} → ${at}`);
      if (Math.abs(between(real, at)) > 6) note("far", `${today} ${b.name} ${k}: ${real} → ${at}`);
      if (real >= today && at < today) note("madeLate", `${today} ${b.name} ${k}: real ${real} → ${at}`);
    }
    // the keeper tends what is due today or late with a 70% chance
    for (const b of bins) for (const k of Object.keys(FIELD)) { const s = sh[`${b.name}|${WORD[k]}`]; if (s && s.date === today && rnd() < 0.7) b.d[FIELD[k]] = today; }
  }
  const tag = on ? `set ${J(set)}` : "Maintenance Days off (control)";
  ok(`B ${TZ} ${tag}: moved dates are care days`, !bad.offDay.n, J(bad.offDay));
  ok(`B ${TZ} ${tag}: within 6 days of the real date (no drift)`, !bad.far.n, J(bad.far));
  ok(`B ${TZ} ${tag}: an on-time job is never made late`, !bad.madeLate.n, J(bad.madeLate));
  ok(`B ${TZ} ${tag}: short schedules and Keep Exact Date stay exact`, !bad.notExact.n, J(bad.notExact));
  ok(`B ${TZ} ${tag}: quarantine never moves; nothing moves when off`, !bad.moved.n, J(bad.moved));
}

async function sectionC() {
  for (const [set, ev, label] of [[{ days: [1, 2, 3, 4, 5, 6], mode: "closest" }, 2, "mist every 2, Mon-Sat"], [{ days: [1, 3, 5], mode: "closest" }, 3, "mist every 3, Mon Wed Fri"], [{ days: [1, 4], mode: "closest" }, 5, "mist every 5, Mon + Thu"]]) {
    const files = { "fishroom/tanks.json": J([bin("Dairy Cow", { last_care: "2026-12-25", every: { mist: ev, protein: 0, calcium: 0, topup: 0 } })]), "fishroom/log.json": "[]" };
    const h = await B.boot({ files, ls: { "isopod/maint": J(set) }, now: "2026-12-26T10:00:00" }); await tick(100);
    const b = h.card._model().bins[0], from = "2026-12-28", to = "2027-01-25";
    const it = await h.w.IsoSitter.item(b, { from, to, today: "2026-12-26", withPhoto: false });
    const sheet = h.w.SitterSheet.dates(it.feed, from, to);
    // the app's own days, done on each one
    // (the sheet's rule: the next due date, or the trip's first day when that's already past; then each next day where
    // the app moves it once done on the day)
    const nx = h.w.IsoSitter.sched(b, "mist", "2026-12-26").next, mine = []; let d = nx < from ? from : nx;
    for (let i = 0; i < 40 && d < to; i++) { mine.push(d); d = L.maintSnap(add(d, ev), set, { today: d, lastDone: d, every: ev }); }
    info(`C ${TZ} ${label}: sheet ${J(sheet)}; app ${J(mine)}`);
    ok(`C ${TZ} ${label}: the Pet Sitter Sheet's days are the app's own moved days`, J(sheet) === J(mine), `sheet ${J(sheet)} vs app ${J(mine)}`);
  }
}

(async () => {
  const only = process.env.ONLY || "ABC";
  if (only.includes("A")) await sectionA();
  if (only.includes("B")) { const runs = Number(process.env.RUNS || 3); for (let r = 0; r < runs; r++) await sectionB(true); await sectionB(false); }
  if (only.includes("C")) await sectionC();
  res.push(`${fails ? `FAILS ${fails}` : "ALL PASS"} (${TZ})`);
  console.log(res.join("\n"));
  process.exit(0);
})().catch((e) => { console.log(res.join("\n")); console.error(e); process.exit(1); });
