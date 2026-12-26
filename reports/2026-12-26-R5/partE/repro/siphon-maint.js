// R5 part E (2): Siphon Maintenance Days in the real app (app/www/index.html + app.js, the D3 harness lib-siphon.js).
//  A. one job, not done: what the phone reminder plan and the widget's days written on one day say for each later day,
//     against what Today / the widget rows / Late say when that day comes (the app opened that day);
//  B. a seeded fuzz over months: random tanks and schedules, a random setting, a keeper who does most of what's due each
//     day (some days late, some skipped), one whole-room trip; every day checks the invariants (moved only onto a
//     maintenance day, within 6 days of the real date, never makes an on-time job late, short schedules and Keep Exact Date
//     stay exact, treatments and quarantine never move, nothing late on a trip day) and that yesterday's forecast for today
//     (widgetRows(today) worked out yesterday: the plan's tasks) matches today. The same run with Maintenance Days off is
//     the control.
//  C. the Pet Sitter Sheet's meal days against the days the app itself would move them to.
//  D. Full Backup → restore on another phone → Undo Last Import: what maintdays.json holds after each.
// Run: REPO=<checkout> [TZ=<zone>] [DAYS=120] [SEED=7] node siphon-maint.js
const { boot, J } = require("./lib-siphon.js");
const res = []; let fails = 0;
const ok = (name, cond, detail = "") => { res.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(detail).slice(0, 1500)}`}`); if (!cond) fails++; };
const info = (s) => res.push(`INFO  ${s}`);
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
const DAY = 864e5, dn = (s) => Date.parse(s + "T00:00:00Z"), ds = (n) => new Date(n).toISOString().slice(0, 10);
const add = (s, n) => ds(dn(s) + n * DAY), between = (a, b) => Math.round((dn(b) - dn(a)) / DAY), iso = (s) => new Date(dn(s)).getUTCDay() || 7;
const okr = (r) => { if (!r || r.ok === false) throw new Error(J(r)); return r; };
const START = process.env.START || "2026-12-26";

async function sectionA() {
  for (const [set, label] of [[{ days: [1], mode: "closest" }, "Mon, Closest"], [{ days: [1], mode: "earlier" }, "Mon, Earlier"], [{ days: [1, 4], mode: "closest" }, "Mon + Thu, Closest"]]) {
    const files = { "fishroom/maintdays.json": J(set) };
    const h = await boot({ files, now: "2026-12-26T10:00:00" });
    okr(await h.send("fish_tank_update", { add: true, tank: "Reef", changes: { group: "Fish", started: "2026-06-01", wcDays: 10, livestock: [] } }));
    okr(await h.send("fish_log", { tank: "Reef", type: "wc", pct: 20, date: "2026-12-21" })); await h.tick(80);
    const c = h.card();
    const p0 = await h.plan();
    await h.w.SiphonWidgetWrite(); // (the app writes widget/widget.json a moment after each change; written now)
    const wj = h.files["widget/widget.json"] ? JSON.parse(h.files["widget/widget.json"]) : null;
    const said = {}, mism = [];
    for (let i = 1; i <= 13; i++) { // (the plan and the widget cover 14 days: Dec 26 - Jan 8)
      const d = add("2026-12-26", i);
      const pd = (p0.days || []).find((x) => x.date === d), pt = pd && pd.tasks.find((r) => r.kind === "wc");
      const wdNamed = wj ? ((wj.days || []).find((x) => x.date === d) || { named: [] }).named.some((n) => /Water Change Due: .*Reef/.test(n)) : null;
      await h.setNow(`${d}T10:00:00`);
      const t = c._model().tanks.find((x) => x.name === "Reef"), row = c.widgetRows().find((r) => r.kind === "wc");
      const tt = await h.todayText();
      said[d] = { plan: pt ? `reminder: ${pt.text}` : "no reminder", widgetDays: wdNamed == null ? "?" : wdNamed ? "listed" : "-", app: `${t.statusText} (next ${t.nextWc})`, todayRow: row ? `row late ${row.late}` : "no row", todayTxt: /Reef/.test(tt.split("Upcoming")[0]) ? "in Today's list" : "not in Today's list" };
      const appLate = row ? row.late : null, planLate = pt ? pt.late : null;
      if ((row ? 1 : 0) !== (pt ? 1 : 0) || appLate !== planLate || (wdNamed != null && wdNamed !== !!row)) mism.push(`${d}: plan made Dec 26 says ${pt ? `"${pt.text}"` : "nothing"}, widget day ${said[d].widgetDays}; the app that day: ${t.statusText}`);
    }
    info(`A ${TZ} ${label}: Reef every 10 days, last Mon Dec 21 (real due Thu Dec 31); plan, widget days and Today day by day:\n      ${Object.entries(said).map(([d, x]) => `${d}  ${x.plan} | widget day ${x.widgetDays} | app: ${x.app}, ${x.todayRow}, ${x.todayTxt}`).join("\n      ")}`);
    ok(`A ${TZ} ${label}: the reminder plan and widget written on Dec 26 agree with what the app shows on each later day (nothing logged)`, !mism.length, mism.join(" | "));
  }
}

// ---- B. the fuzz ----
let seed = Number(process.env.SEED || 7);
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const KIND_OF_ROW = { wc: "wc", test: "test", topoff: "top", feed: "feed", gear: "gear", dose: "dose" };
function nexts(c) {
  const out = {};
  for (const t of c._model().tanks) {
    const o = (out[t.name] = { wc: t.nextWc, feed: t.nextFeed, test: t.testInfo && t.testInfo.next, top: t.topInfo && t.topInfo.next, exact: t.maintExact === true, treat: J((t.treats || []).map((x) => [x.start, x.end])), quar: J((t.quar || []).map((x) => x.clear)), every: { wc: t.wcDays, feed: t.feedDays, test: t.testDays, top: t.topDays } });
    for (const g of t.gear || []) o[`gear:${g.name}`] = g.next;
    for (const x of t.doseAll || []) o[`dose:${x.what}`] = x.next;
  }
  return out;
}
async function sectionB(maintOn) {
  const set = maintOn ? (() => { const n = pick([1, 1, 2, 2, 3]); const days = [...new Set(Array.from({ length: n }, () => 1 + Math.floor(rnd() * 7)))].sort(); return { days, mode: pick(["earlier", "closest", "later"]) }; })() : null;
  const files = set ? { "fishroom/maintdays.json": J(set) } : {};
  const h = await boot({ files, now: `${START}T10:00:00` });
  const c = h.card(), A = h.w.ARC.AWAY;
  const gapOf = (days) => (days.length < 2 ? 7 : Math.max(...days.map((d, i) => (i ? d - days[i - 1] : d + 7 - days[days.length - 1]))));
  const tanks = [];
  for (let i = 0; i < 4; i++) {
    const name = ["Reef", "Shrimp Rack", "Lotl Lounge", "Bowl"][i];
    const ch = { group: pick(["Fish", "Shrimp", "Invert"]), started: "2026-06-01", wcDays: pick([7, 10, 14, 30]), testDays: pick([0, 7, 14]), topDays: pick([0, 3, 7]), feedDays: pick([1, 2, 3, 7]), livestock: [],
      equipmentList: [{ name: "Filter", kind: "hob", every: pick([14, 30]), last: add(START, -Math.floor(rnd() * 14)) }], doses: [{ what: "Ferts", every: pick([3, 7, 10]) }], maintExact: i === 3 && maintOn };
    okr(await h.send("fish_tank_update", { add: true, tank: name, changes: ch })); tanks.push({ name, ch });
    for (const [type, x] of [["wc", { pct: 25 }], ["test", { extra: { p_ph: 7 } }], ["topoff", {}], ["feed", {}], ["dose", { what: "Ferts" }]]) okr(await h.send("fish_log", { tank: name, type, ...x, date: add(START, -1 - Math.floor(rnd() * 9)) }));
  }
  // a treatment course and a quarantine tank: they must never move
  okr(await h.send("fish_log", { tank: "Reef", type: "treat", what: "Ich Medicine", date: add(START, 2), extra: { days: 7 } }));
  okr(await h.send("fish_tank_update", { tank: "Bowl", changes: { quarantine: true, qDays: 21 } }));
  okr(await h.send("fish_log", { tank: "Bowl", type: "added", what: "Guppy", count: 3, date: add(START, 1) }));
  await h.tick(80);
  const DAYS = Number(process.env.DAYS || 120);
  const tripFrom = add(START, 25 + Math.floor(rnd() * 10)), tripTo = add(tripFrom, 4 + Math.floor(rnd() * 8));
  let tripSaved = false;
  const bad = { offDay: [], far: [], madeLate: [], notExact: [], moved: [], tripLate: [], forecast: [], sameDay: [] };
  const note = (k, x) => { bad[k].n = (bad[k].n || 0) + 1; if (bad[k].length < 4) bad[k].push(x); };
  let forecast = null, logged = new Set();
  for (let i = 0; i < DAYS; i++) {
    const today = add(START, i);
    await h.setNow(`${today}T10:00:00`);
    if (!tripSaved && today >= add(tripFrom, -7)) { await A.save(c, "", { from: tripFrom, to: add(tripTo, 1), room: true }); await h.tick(60); tripSaved = true; }
    const rows = c.widgetRows();
    // yesterday's forecast for today, for the jobs not logged since
    const nearTrip = today >= add(tripFrom, -1) && today <= add(tripTo, 3); // (trip days and the days back: their own rules, D3)
    if (forecast && !nearTrip) {
      const key = (r) => `${r.sub}|${r.key}`;
      const now = new Map(rows.filter((r) => !r.room && !logged.has(`${r.tank}|${r.kind}`)).map((r) => [key(r), r.late]));
      const was = new Map(forecast.filter((r) => !r.room && !logged.has(`${r.tank}|${r.kind}`)).map((r) => [key(r), r.late]));
      for (const [k, v] of was) if (!now.has(k)) note("forecast", `${today} ${k}: forecast ${v}d late, today not due`); else if (now.get(k) !== v && !(today >= tripFrom && today <= add(tripTo, 1))) note("forecast", `${today} ${k}: forecast ${v}d late, today ${now.get(k)}d`);
      for (const [k, v] of now) if (!was.has(k)) note("forecast", `${today} ${k}: today due (${v}d late), not in yesterday's forecast`);
    }
    // the invariants, against the same model with Maintenance Days off
    const on = nexts(c); const keep = h.w.ARC.maintDays; h.w.ARC.maintDays = null; const off = nexts(c); h.w.ARC.maintDays = keep;
    for (const [tn, o] of Object.entries(on)) {
      const f = off[tn];
      if (o.treat !== f.treat) note("moved", `${today} ${tn}: treatment ${o.treat} vs off ${f.treat}`);
      if (o.quar !== f.quar) note("moved", `${today} ${tn}: quarantine ${o.quar} vs off ${f.quar}`);
      for (const k of Object.keys(o)) {
        if (["exact", "treat", "quar", "every"].includes(k) || !o[k] || !f[k]) continue;
        const ev = k.startsWith("gear:") ? null : k.startsWith("dose:") ? null : o.every[k];
        if (o[k] === f[k]) continue;
        if (!set) { note("moved", `${today} ${tn} ${k}: ${o[k]} vs ${f[k]} with nothing set`); continue; }
        if (o.exact) note("notExact", `${today} ${tn} ${k}: Keep Exact Date but ${f[k]} → ${o[k]}`);
        if (ev != null && +ev < gapOf(set.days)) note("notExact", `${today} ${tn} ${k} every ${ev} < gap ${gapOf(set.days)}: ${f[k]} → ${o[k]}`);
        if (!set.days.includes(iso(o[k]))) note("offDay", `${today} ${tn} ${k}: ${f[k]} → ${o[k]}`);
        if (Math.abs(between(f[k], o[k])) > 6) note("far", `${today} ${tn} ${k}: ${f[k]} → ${o[k]}`);
        if (f[k] >= today && o[k] < today) note("madeLate", `${today} ${tn} ${k}: real ${f[k]} → ${o[k]}`);
      }
    }
    const onTrip = today >= tripFrom && today <= tripTo;
    if (onTrip) for (const r of rows) if (r.late) note("tripLate", `${today} ${r.sub} ${r.kind} ${r.late}d late on a trip day`);
    // same day: today's water change rows = the reminder's "Water Change Due" names
    const d0 = c.dueSchedule(1)[0];
    // ("A, B, C +2": the first three names and how many more)
    let nm = d0 ? (d0.named.find((x) => /^Water Change Due/.test(x)) || "").replace(/^Water Change Due: /, "") : "", more = 0;
    const mm = /^(.*) \+(\d+)$/.exec(nm); if (mm) { nm = mm[1]; more = +mm[2]; }
    const names = nm.split(", ").filter(Boolean), wcList = rows.filter((r) => r.kind === "wc").map((r) => r.sub);
    if ((names.length + more !== wcList.length || !names.every((n) => wcList.includes(n))) && !onTrip) note("sameDay", `${today}: rows ${wcList.join(",")} vs reminder ${nm}${more ? ` +${more}` : ""}`);
    // the keeper: does each thing due today or late with a 70% chance (never on a trip day)
    logged = new Set();
    if (!onTrip) for (const r of rows) {
      if (!r.log || rnd() > 0.7) continue;
      okr(await h.send("fish_log", { tank: tanks.find((t) => t.name === r.sub || t.name.toLowerCase() === String(r.sub).toLowerCase()).name, ...r.log, date: today }));
      logged.add(`${r.tank}|${r.kind}`);
    }
    await h.tick(10);
    forecast = c.widgetRows(add(today, 1));
  }
  const tag = set ? `set ${J(set)}` : "Maintenance Days off (control)";
  ok(`B ${TZ} ${tag}: moved dates are maintenance days`, !bad.offDay.n, J(bad.offDay));
  ok(`B ${TZ} ${tag}: moved at most 6 days from the real date (no drift)`, !bad.far.n, J(bad.far));
  ok(`B ${TZ} ${tag}: an on-time job is never made late`, !bad.madeLate.n, J(bad.madeLate));
  ok(`B ${TZ} ${tag}: short schedules and Keep Exact Date stay exact`, !bad.notExact.n, J(bad.notExact));
  ok(`B ${TZ} ${tag}: treatments and quarantine never move; nothing moves when off`, !bad.moved.n, J(bad.moved));
  ok(`B ${TZ} ${tag}: nothing late on a trip day (${tripFrom}..${tripTo})`, !bad.tripLate.n, J(bad.tripLate));
  ok(`B ${TZ} ${tag}: Today's water-change rows = the reminder's names, every day`, !bad.sameDay.n, J(bad.sameDay));
  ok(`B ${TZ} ${tag}: yesterday's forecast (the plan / widget days) = what today shows, for jobs not logged since`, !bad.forecast.n, `${bad.forecast.n} days×jobs differ, e.g. ${J(bad.forecast)}`);
}

// ---- C. the Pet Sitter Sheet ----
// The sheet's rule (app/www/sitter.js dates): the next due date, or the trip's first day when that is already past, then
// every N days. The app's own days from that same first day: each next one is where the app moves it once fed on the day.
async function sectionC() {
  for (const [set, fd, label] of [[{ days: [1, 2, 3, 4, 5, 6], mode: "closest" }, 2, "feed every 2, Mon-Sat"], [{ days: [1, 3, 5], mode: "closest" }, 3, "feed every 3, Mon Wed Fri"], [{ days: [1, 4], mode: "closest" }, 5, "feed every 5, Mon + Thu"]]) {
    const h = await boot({ files: { "fishroom/maintdays.json": J(set) }, now: "2026-12-26T10:00:00" });
    const c = h.card();
    okr(await h.send("fish_tank_update", { add: true, tank: "Shrimp Rack", changes: { group: "Shrimp", started: "2026-06-01", wcDays: 14, feedDays: fd, food: "Bacter AE", livestock: [{ name: "Blue Dream", count: 40 }] } }));
    okr(await h.send("fish_log", { tank: "Shrimp Rack", type: "feed", date: "2026-12-25" })); await h.tick(80);
    const t = c._model().tanks[0];
    const SS = h.w.SitterSheet, SP = h.w.SiphonSitter;
    const from = "2026-12-28", to = "2027-01-25"; // (Leave Mon Dec 28, Back Mon Jan 25: the last day away is Jan 24)
    const item = SP.itemOf(t), sheet = SS.dates(item.feed, from, to);
    const app = []; let d = t.nextFeed < from ? from : t.nextFeed;
    for (let i = 0; i < 40 && d < to; i++) { app.push(d); d = h.w.ARC.maintSnap(add(d, fd), set, { today: d, lastDone: d, every: fd }); }
    info(`C ${TZ} ${label}: next feed ${t.nextFeed}; sheet meals ${J(sheet)}; the app's own days ${J(app)}`);
    const off = sheet.filter((x) => !set.days.includes(iso(x)));
    ok(`C ${TZ} ${label}: the Pet Sitter Sheet's meal days are the days the app moves feeding to`, J(sheet) === J(app), `sheet has ${off.length} meals on days that aren't maintenance days (${J(off)}); app ${J(app)}`);
  }
}

// ---- D. backup, restore, Undo Last Import ----
async function sectionD() {
  const tk = (h) => h.card()._model().tanks.find((x) => x.name === "Reef");
  const mk = async (set) => {
    const h = await boot({ files: set ? { "fishroom/maintdays.json": J(set) } : {}, now: "2026-12-26T10:00:00" });
    okr(await h.send("fish_tank_update", { add: true, tank: "Reef", changes: { group: "Fish", started: "2026-06-01", wcDays: 10, livestock: [] } }));
    okr(await h.send("fish_log", { tank: "Reef", type: "wc", pct: 20, date: "2026-12-21" })); await h.tick(80);
    return h;
  };
  for (const [phoneSet, backupSet, label] of [[{ days: [6], mode: "later" }, { days: [1, 5], mode: "closest" }, "phone Sat Later, backup Mon+Fri Closest"], [null, { days: [1], mode: "closest" }, "phone never set (Off), backup Mon Closest"], [{ days: [1], mode: "earlier" }, { days: [], mode: "closest" }, "phone Mon Earlier, backup Off"]]) {
    const src = await mk(backupSet);
    const doc = JSON.parse(src.card()._exportData("json").text);
    const h = await mk(phoneSet);
    const before = { file: h.files["fishroom/maintdays.json"] || null, next: tk(h).nextWc };
    h.w.document.querySelector('[data-more="backup"]') || (await h.w.document.getElementById("nav_more").click());
    await h.tick(60);
    const mb = h.w.document.getElementById("morehome"); const brow = mb && mb.querySelector('[data-more="backup"]'); if (brow) brow.click(); await h.tick(80);
    h.w.document.getElementById("pasteopen").click(); h.w.document.getElementById("pastetext").value = JSON.stringify(doc); h.w.document.getElementById("pastego").click(); await h.tick(150);
    h.w.document.getElementById("pgo").click(); await h.tick(200); if (h.w.document.getElementById("pgo").textContent === "Replace Everything") { h.w.document.getElementById("pgo").click(); }
    for (let i = 0; i < 100 && !/Imported/.test(h.w.document.body.textContent); i++) await h.tick(40);
    const afterRestore = { file: h.files["fishroom/maintdays.json"] || null, live: J(h.w.ARC.maintDays), next: tk(h).nextWc };
    const rb = h.w.document.getElementById("restore");
    rb.click(); await h.tick(700); rb.click();
    for (let i = 0; i < 100 && !/Phone restored/.test(h.w.document.body.textContent); i++) await h.tick(40);
    const afterUndo = { file: h.files["fishroom/maintdays.json"] || null, live: J(h.w.ARC.maintDays), next: tk(h).nextWc, said: (h.w.document.body.textContent.match(/✅ Phone restored[^.]*\./) || [""])[0] };
    info(`D ${label}: before ${J(before)}; after the restore ${J(afterRestore)}; after Undo Last Import ${J(afterUndo)}`);
    ok(`D ${label}: the backup carries the setting`, J(doc.maint || null) === J(backupSet ? h.w.ARC.MAINT.clean(backupSet) : null), J(doc.maint));
    ok(`D ${label}: the restore brings the backup's setting`, afterRestore.file === J(h.w.ARC.MAINT.clean(backupSet)), afterRestore.file);
    ok(`D ${label}: Undo Last Import puts the phone's own setting back`, (afterUndo.file || null) === (before.file || null) && afterUndo.next === before.next, `before ${J(before)} / after undo ${J(afterUndo)}`);
  }
}

(async () => {
  const only = process.env.ONLY || "ABCD";
  if (only.includes("A")) await sectionA();
  if (only.includes("B")) { const runs = Number(process.env.RUNS || 3); for (let r = 0; r < runs; r++) await sectionB(true); await sectionB(false); }
  if (only.includes("C")) await sectionC();
  if (only.includes("D")) await sectionD();
  res.push(`${fails ? `FAILS ${fails}` : "ALL PASS"} (${TZ})`);
  console.log(res.join("\n"));
  process.exit(0);
})().catch((e) => { console.log(res.join("\n")); console.error(e); process.exit(1); });
