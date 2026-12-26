// R5 part E (3): Corkbark Maintenance Days.
//  A. the real app (booted as reports/2026-12-26-D3/repro/corkbark-away.js boots it; nothing written to REPO): one feed
//     not done, day by day: the daily reminder plan and the widget made the first day against what Today / the animal
//     says when that day comes;
//  B. a seeded fuzz over months on the app's own model (rmodel.js build, which Today, Late, the badge, the widget and the
//     reminders all come from): random animals (feeds, care, gear, UVB bulbs, Keep Exact Date, a medication course, a
//     quarantine, brumation), a random setting, a keeper who logs most feeds on the day they show; each day the moved
//     dates are checked against the same model with the setting off;
//  C. the Pet Sitter Sheet (rsitter.js feedDays / tasksOf) against the days the model itself gives when each job is
//     logged on its day;
//  D. backup → restore → Undo Restore through the app.
// Run: REPO=<checkout> [TZ=<zone>] [DAYS=150] [SEED=11] node corkbark-maint.js
const fs = require("fs"), path = require("path");
const ROOT = process.env.REPO || "/root/w/r5wE";
const { JSDOM } = require(path.join(ROOT, "node_modules/jsdom"));
const WWW = path.join(ROOT, "apps/reptile/www");
const SRC = { "reptilelogic.js": "app/www/reptilelogic.js", "sitter.js": "app/www/sitter.js", "journal.js": "cards/journal.js", "importer.js": "app/www/importer.js" };
const M = require(path.join(WWW, "rmodel.js"));
const J = JSON.stringify;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = []; let fails = 0;
const ok = (name, cond, detail = "") => { res.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(detail).slice(0, 1500)}`}`); if (!cond) fails++; };
const info = (s) => res.push(`INFO  ${s}`);
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
const DAY = 864e5, dn = (s) => Date.parse(s + "T00:00:00Z"), ds = (n) => new Date(n).toISOString().slice(0, 10);
const add = (s, n) => ds(dn(s) + n * DAY), between = (a, b) => Math.round((dn(b) - dn(a)) / DAY), iso = (s) => new Date(dn(s)).getUTCDay() || 7;
const gapOf = (days) => (days.length < 2 ? 7 : Math.max(...days.map((d, i) => (i ? d - days[i - 1] : d + 7 - days[days.length - 1]))));

async function boot(nowMs, store = {}) {
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8");
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; let t = nowMs;
  Object.keys(store).forEach((k) => w.localStorage.setItem(k, store[k]));
  w.__now = () => t; w.__noDownload = true; w.__reptileManualStart = true; w.fetch = async () => ({ ok: false }); w.scrollTo = () => {};
  for (const f of (html.match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) {
    const p = SRC[f] ? path.join(ROOT, SRC[f]) : path.join(WWW, f);
    if (fs.existsSync(p)) w.eval(fs.readFileSync(p, "utf8"));
  }
  await w.__reptileStart();
  const $ = (s) => w.document.querySelector(s);
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; if (!el) throw new Error("no element " + s); el.click(); await sleep(30); };
  const fill = (id, v) => { const el = w.document.getElementById(id); if (!el) throw new Error("no field " + id); el.value = v; };
  const R = w.__reptile;
  const addAnimal = async (name, f = {}) => { await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", name); for (const [k, v] of Object.entries(f)) fill(k, v); await click('[data-act="save"]'); };
  const tab = async (n) => { R.refresh(); R.render(); await click(`[data-act="tab"][data-t="${n}"]`); };
  const text = () => String(($("main") || w.document.body).textContent).replace(/\s+/g, " ");
  return { w, $, click, fill, R, addAnimal, tab, text, setNow: (ms) => { t = ms; } };
}
const logRec = (id, aid, type, date, x = {}) => ({ uid: id, summary: "x", description: J({ id, type, animalId: aid, date, sortKey: dn(date), ...x }) });

async function sectionA() {
  for (const set of [{ days: [1], mode: "closest" }, { days: [1], mode: "earlier" }]) {
    const T = await boot(Date.parse("2026-12-26T06:00:00"));
    await T.addAnimal("Rex", { a_feed: "10" });
    const rex = () => T.R.model.animals.find((x) => x.name === "Rex");
    T.R.db.lists.log.push(logRec("l1", rex().id, "feed", "2026-12-21"));
    T.R.db.settings.maint = set; T.R.db.settings.remind = { on: true, hour: 8 }; await T.R.db.save(); T.R.refresh(); T.R.render();
    const plan0 = T.R.reminderPlan().map((p) => ({ day: p.extra.wall.slice(0, 10), body: p.body }));
    // the widget's data as pushWidget (rapp.js:217-221) makes it: today's model and one model per later day (pushWidget
    // isn't reachable from outside and only runs on a save, a resume or a new day, so its two lines are repeated here)
    const RM = T.w.ReptileModel, m0 = T.R.model, later = []; for (let i = 1; i < 7; i++) later.push(RM.build(T.R.db.lists, { today: RM.addDays(m0.today, i), settings: T.R.db.settings }));
    const wd0 = RM.widgetData(m0, later);
    const lines = [], mism = [];
    for (let i = 1; i <= 6; i++) {
      const d = add("2026-12-26", i);
      const p = plan0.find((x) => x.day === d), pr = p && /Rex/.test(p.body);
      const wrow = wd0 && wd0.days && wd0.days[d] ? (wd0.days[d].rows || []).find((r) => r.name === "Rex") : null;
      T.setNow(Date.parse(`${d}T10:00:00`)); T.R.refresh(); await T.tab("today");
      const a = rex(), tt = T.text();
      const dueNow = a.status === "due" || a.status === "late";
      lines.push(`${d}  plan: ${pr ? p.body : "-"} | widget day: ${wrow ? `${wrow.state} ${wrow.text || ""}` : "-"} | app: ${a.statusText} (due ${a.due}) | Today lists Rex: ${/Rex/.test(tt) ? "yes" : "no"}`);
      if (!!pr !== dueNow) mism.push(`${d}: plan ${pr ? "reminds" : "silent"}, app ${a.statusText}`);
      if (wd0 && wd0.days && wd0.days[d] && (!!(wrow && wrow.state !== "ok")) !== dueNow) mism.push(`${d}: widget ${wrow ? wrow.state : "none"}, app ${a.statusText}`);
    }
    info(`A ${TZ} ${J(set)}: Rex fed every 10 days, last fed Mon Dec 21 (real due Thu Dec 31):\n      ${lines.join("\n      ")}`);
    ok(`A ${TZ} ${J(set)}: the reminder plan and widget made Dec 26 agree with the app on each later day (nothing logged)`, !mism.length, mism.join(" | "));
  }
}

// ---- B. the fuzz on the model ----
let seed = Number(process.env.SEED || 11);
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const animal = (uid, name, d) => ({ uid, summary: name, description: J({ id: uid, group: "snake", feedMode: "schedule", ...d }) });
function dates(m) {
  const out = {};
  for (const a of m.animals) {
    const o = (out[a.name] = { feed: a.due, exact: !!a.keepExact, feedEvery: a.feedDays, course: J(a.course && { what: a.course.what, days: a.course.days, day: a.course.day }), quar: J(a.quarantine && a.quarantine.ends), brum: J(a.brum) });
    for (const c of a.careDue || []) { o[`care:${c.k}`] = c.due; o[`every:care:${c.k}`] = c.every; }
    for (const g of a.gearList || []) { o[`gear:${g.name}`] = g.due; o[`every:gear:${g.name}`] = g.every; }
    for (const b of a.bulbList || []) o[`bulb:${b.id}`] = b.replaceBy;
  }
  return out;
}
function sectionB(maintOn, START = process.env.START || "2026-12-26") {
  const set = maintOn ? (() => { const n = pick([1, 1, 2, 2, 3]); const days = [...new Set(Array.from({ length: n }, () => 1 + Math.floor(rnd() * 7)))].sort(); return { days, mode: pick(["earlier", "closest", "later"]) }; })() : null;
  const st = { feedDay: pick([-1, 0, 6]), payday: "2026-12-19", payEvery: 14, ...(set ? { maint: set } : {}) };
  const lists = { animals: [], log: [] };
  const names = ["Rex", "Bo", "Kyle", "Loki", "Snakey"];
  names.forEach((n, i) => {
    const fd = pick([5, 7, 10, 14, 21]);
    lists.animals.push(animal(`a${i}`, n, { feedDays: fd, care: { substrate: pick([30, 60]), mist: pick([0, 2]), water: pick([3, 7]) }, careSet: { substrate: add(START, -10), mist: add(START, -1), water: add(START, -2) },
      gear: [{ name: "Water Bowl", every: pick([30, 60]), last: add(START, -Math.floor(rnd() * 30)) }], bulbs: [{ id: `b${i}`, kind: "uvb", type: "t5", installed: add(START, -300 - Math.floor(rnd() * 60)) }],
      ...(i === 4 ? { keepExact: true } : {}), ...(i === 3 ? { qSince: add(START, -5), qDays: 30 } : {}) }));
    lists.log.push(logRec(`f${i}`, `a${i}`, "feed", add(START, -1 - Math.floor(rnd() * fd))));
  });
  lists.log.push(logRec("m1", "a1", "med", add(START, 3), { days: 10, what: "Baytril" }));
  lists.log.push(logRec("br1", "a2", "brum", add(START, 60), { phase: "start" })); lists.log.push(logRec("br2", "a2", "brum", add(START, 100), { phase: "end" }));
  const bad = { offDay: [], far: [], madeLate: [], notExact: [], moved: [], forecast: [], jumpBack: [] };
  const note = (k, x) => { bad[k].n = (bad[k].n || 0) + 1; if (bad[k].length < 4) bad[k].push(x); };
  const DAYS = Number(process.env.DAYS || 150);
  let nlog = 0, prevShown = {};
  for (let i = 0; i < DAYS; i++) {
    const today = add(START, i);
    const on = M.build(lists, { today, settings: st }), off = M.build(lists, { today, settings: { ...st, maint: undefined } });
    const A = dates(on), B = dates(off);
    for (const [an, o] of Object.entries(A)) {
      const f = B[an];
      for (const k of ["course", "quar", "brum"]) if (o[k] !== f[k]) note("moved", `${today} ${an} ${k}: ${o[k]} vs off ${f[k]}`);
      for (const k of Object.keys(o)) {
        if (["exact", "feedEvery", "course", "quar", "brum"].includes(k) || k.startsWith("every:") || !o[k] || !f[k] || o[k] === f[k]) continue;
        if (!set) { note("moved", `${today} ${an} ${k}: ${o[k]} vs ${f[k]} with nothing set`); continue; }
        // (feeds: with the setting off the Feeding Day round-up applies, so off isn't the real date for feeds when feedDay is set)
        if (k === "feed" && st.feedDay >= 0) continue;
        const ev = k === "feed" ? o.feedEvery : o[`every:${k}`];
        if (o.exact) note("notExact", `${today} ${an} ${k}: Keep Exact Date but ${f[k]} → ${o[k]}`);
        if (ev != null && +ev > 0 && +ev < gapOf(set.days)) note("notExact", `${today} ${an} ${k} every ${ev} < gap: ${f[k]} → ${o[k]}`);
        if (!set.days.includes(iso(o[k]))) note("offDay", `${today} ${an} ${k}: ${f[k]} → ${o[k]}`);
        if (Math.abs(between(f[k], o[k])) > 6) note("far", `${today} ${an} ${k}: ${f[k]} → ${o[k]}`);
        if (f[k] >= today && o[k] < today) note("madeLate", `${today} ${an} ${k}: real ${f[k]} → ${o[k]}`);
      }
      // the shown feed date jumping back from the future into Late overnight
      const pv = prevShown[an];
      if (pv && pv.due >= add(today, -1) && o.feed && o.feed < pv.due && o.feed < today && pv.loggedSince === nlog) note("jumpBack", `${an}: ${add(today, -1)} shown due ${pv.due}, ${today} shown due ${o.feed} (late ${between(o.feed, today)}d)`);
      prevShown[an] = { due: o.feed, loggedSince: nlog };
    }
    // the keeper: feeds an animal whose feed is due or late with a 70% chance
    for (const a of on.animals) if ((a.status === "due" || a.status === "late") && rnd() < 0.7) { lists.log.push(logRec(`x${i}-${a.id}`, a.id, "feed", today)); nlog++; }
  }
  const tag = set ? `set ${J(set)} feedDay ${st.feedDay}` : "Maintenance Days off (control)";
  ok(`B ${TZ} ${tag}: moved dates are maintenance days`, !bad.offDay.n, J(bad.offDay));
  ok(`B ${TZ} ${tag}: within 6 days of the real date (no drift)`, !bad.far.n, J(bad.far));
  ok(`B ${TZ} ${tag}: an on-time job is never made late`, !bad.madeLate.n, J(bad.madeLate));
  ok(`B ${TZ} ${tag}: short schedules and Keep Exact Date stay exact`, !bad.notExact.n, J(bad.notExact));
  ok(`B ${TZ} ${tag}: medication courses, quarantine and brumation never move; nothing moves when off`, !bad.moved.n, J(bad.moved));
  if (set) info(`B ${TZ} ${tag}: a feed's shown date jumped from the future back into Late overnight ${bad.jumpBack.n || 0} times, e.g. ${J(bad.jumpBack.slice(0, 2))}`);
}

// ---- C. the Pet Sitter Sheet ----
function sectionC() {
  const SS = require(path.join(ROOT, "app/www/sitter.js"));
  global.SitterSheet = SS;
  const RS = require(path.join(WWW, "rsitter.js"));
  for (const [set, fd, label] of [[{ days: [1, 2, 3, 4, 5, 6], mode: "closest" }, 2, "feed every 2, Mon-Sat"], [{ days: [1, 4], mode: "closest" }, 5, "feed every 5, Mon + Thu"], [{ days: [6], mode: "later" }, 10, "feed every 10, Sat Later"]]) {
    const st = { feedDay: -1, maint: set };
    const lists = { animals: [animal("a0", "Rex", { feedDays: fd, care: { mist: 2 }, careSet: { mist: "2026-12-25" } })], log: [logRec("f0", "a0", "feed", "2026-12-25")] };
    const m = M.build(lists, { today: "2026-12-26", settings: st }), a = m.byId.a0;
    const from = "2026-12-27", to = "2027-01-24";
    let sheet = null; try { sheet = RS.feedDays(a, st, from, to).list; } catch (e) { sheet = `throws ${e.message}`; }
    // the model's own days: log the feed on each day it shows, from the trip's first day
    const L = { animals: lists.animals, log: lists.log.slice() }; const mine = []; let d = a.due < from ? from : a.due;
    for (let i = 0; i < 40 && d < to; i++) { mine.push(d); L.log.push(logRec(`s${i}`, "a0", "feed", d)); d = M.build(L, { today: d, settings: st }).byId.a0.due; }
    info(`C ${TZ} ${label}: sheet ${J(sheet)}; model ${J(mine)}`);
    ok(`C ${TZ} ${label}: the Pet Sitter Sheet's feeds are the model's own moved days`, J(sheet) === J(mine), `sheet ${J(sheet)} vs model ${J(mine)}`);
  }
}

// ---- D. backup, restore, Undo Restore ----
async function sectionD() {
  const src = await boot(Date.parse("2026-12-26T10:00:00"));
  await src.addAnimal("Rex", { a_feed: "10" }); src.R.db.settings.maint = { days: [1, 5], mode: "closest" }; await src.R.db.save();
  const file = await src.R.db.exportBackup();
  const T = await boot(Date.parse("2026-12-26T10:00:00"));
  await T.addAnimal("Bo", { a_feed: "7" }); T.R.db.settings.maint = { days: [6], mode: "later" }; await T.R.db.save(); T.R.refresh();
  T.R.importText(file); await T.click('[data-act="save"]'); await sleep(80);
  const after = J(T.R.db.settings.maint);
  const undo = T.w.document.getElementById("toastact"); const hasUndo = undo && !undo.classList.contains("hidden");
  if (hasUndo) { undo.click(); await sleep(200); }
  const undone = J(T.R.db.settings.maint), names = T.R.model.animals.map((x) => x.name).join(",");
  info(`D ${TZ}: restore → ${after}; Undo Restore (${hasUndo ? "toast button" : "no button"}) → ${undone}, animals ${names}`);
  ok(`D ${TZ}: the restore brings the backup's setting`, after === J({ days: [1, 5], mode: "closest" }), after);
  ok(`D ${TZ}: Undo Restore puts the phone's setting back`, undone === J({ days: [6], mode: "later" }) && names === "Bo", `${undone} ${names}`);
}

(async () => {
  const only = process.env.ONLY || "ABCD";
  if (only.includes("A")) await sectionA();
  if (only.includes("B")) { const runs = Number(process.env.RUNS || 6); for (let r = 0; r < runs; r++) sectionB(true); sectionB(false); }
  if (only.includes("C")) sectionC();
  if (only.includes("D")) await sectionD();
  res.push(`${fails ? `FAILS ${fails}` : "ALL PASS"} (${TZ})`);
  console.log(res.join("\n"));
  process.exit(0);
})().catch((e) => { console.log(res.join("\n")); console.error(e); process.exit(1); });
