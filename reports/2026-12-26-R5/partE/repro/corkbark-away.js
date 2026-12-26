// (copied from reports/2026-12-26-D3/repro for R5 part E; MAINT='{"days":[1],"mode":"closest"}' turns Maintenance Days on)
// D3 Corkbark Away Dates (rmodel.js awayOf / build, the Pet Sitter Sheet's saved dates): a trip over the year end, a
// one-day trip, an animal left off the sheet, a trip edited under way; with a UVB bulb, a gear item and a care item due.
// Checks: nothing on Today or Animals says Late on trip days, no reminder on trip days (rapp.js reminderPlan), the widget
// (M.widgetData) has no late rows on trip days, Welcome Back lists what came due. The app boots as test/reptile-app-rig.js
// does, but the shared files configure.js would copy into www/ are read from their sources (nothing is written).
// Run: REPO=<checkout> [TZ=...] node corkbark-away.js
const fs = require("fs"), path = require("path");
const ROOT = process.env.REPO || "/root/w/r5wE";
const { JSDOM } = require(path.join(ROOT, "node_modules/jsdom"));
const WWW = path.join(ROOT, "apps/reptile/www");
const SRC = { "reptilelogic.js": "app/www/reptilelogic.js", "sitter.js": "app/www/sitter.js", "journal.js": "cards/journal.js", "importer.js": "app/www/importer.js" };
const J = JSON.stringify;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = []; let fails = 0;
const ok = (name, cond, detail = "") => { res.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(detail).slice(0, 500)}`}`); if (!cond) fails++; };
const info = (s) => res.push(`INFO  ${s}`);
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
const day = (d) => Date.parse(`${d}T15:00:00`);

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
  if (process.env.MAINT) { w.__reptile.db.settings.maint = JSON.parse(process.env.MAINT); await w.__reptile.db.save(); w.__reptile.refresh(); w.__reptile.render(); }
  const $ = (s) => w.document.querySelector(s);
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; if (!el) throw new Error("no element " + s); el.click(); await sleep(30); };
  const fill = (id, v) => { const el = w.document.getElementById(id); if (!el) throw new Error("no field " + id); el.value = v; };
  const R = w.__reptile;
  const addAnimal = async (name, f = {}) => { await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", name); for (const [k, v] of Object.entries(f)) fill(k, v); await click('[data-act="save"]'); };
  const tab = async (n) => { R.refresh(); R.render(); await click(`[data-act="tab"][data-t="${n}"]`); };
  const text = () => String(($("main") || w.document.body).textContent).replace(/\s+/g, " ");
  return { w, $, click, fill, R, addAnimal, tab, text, setNow: (ms) => { t = ms; }, dump: () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; } };
}
// what a room looks like: Bo fed every 7 (due on the trip), Rex (late before leaving), Kyle a chameleon with a UVB bulb
// (Replace By during the trip), a water bowl to replace every 30 days and misting every 2
async function room(T) {
  await T.addAnimal("Bo", { a_feed: "7", a_acq: "2026-12-24" });
  await T.addAnimal("Rex", { a_feed: "7", a_acq: "2026-12-15" });
  await T.addAnimal("Kyle", { a_feed: "2", a_acq: "2026-12-25" });
  const L = T.R.db.lists.animals, k = L.find((x) => x.summary === "Kyle"), d = JSON.parse(k.description);
  d.bulbs = [{ id: "b1", kind: "uvb", type: "t5", months: 12, installed: "2025-12-30" }];
  d.gear = [{ name: "Water Bowl", every: 30, last: "2026-11-30" }];
  d.care = { ...(d.care || {}), mist: 2 }; d.careSet = { ...(d.careSet || {}), mist: "2026-12-26" };
  k.description = J(d); await T.R.db.save(); T.R.refresh();
}
const lateTxt = /\bLate\b|Overdue/;

(async () => {
  // ---- over the year end: Leave Dec 28, Back Jan 3 ----
  {
    const T = await boot(day("2026-12-26")); await room(T);
    T.R.db.settings.sitter = { v: 1, from: "2026-12-28", to: "2027-01-03" }; T.R.db.settings.remind = { on: true, hour: 8 }; await T.R.db.save();
    const plan0 = T.R.reminderPlan().map((p) => ({ day: p.extra.wall.slice(0, 10), body: p.body }));
    info(`${TZ} year end: the plan made Dec 26: ${J(plan0)}`);
    ok(`${TZ} year end: no reminder Dec 28 - Jan 2 (Back Jan 3)`, !plan0.some((p) => p.day >= "2026-12-28" && p.day < "2027-01-03"), J(plan0.filter((p) => p.day >= "2026-12-28" && p.day < "2027-01-03")));
    for (const d of ["2026-12-31", "2027-01-01"]) {
      T.setNow(Date.parse(`${d}T${d === "2026-12-31" ? "23:30" : "00:30"}:00`)); await T.tab("today");
      const tt = T.text();
      ok(`${TZ} year end ${d}: Today has the Away card`, /Away Until/.test(tt), tt.slice(0, 160));
      ok(`${TZ} year end ${d}: Today shows nothing Late`, !lateTxt.test(tt), tt.match(/.{0,60}(Late|Overdue).{0,30}/g));
      await T.tab("animals"); const at = T.text();
      ok(`${TZ} year end ${d}: Animals shows nothing Late`, !lateTxt.test(at), at.match(/.{0,60}(Late|Overdue).{0,30}/g));
      const plan = T.R.reminderPlan().map((p) => ({ day: p.extra.wall.slice(0, 10), body: p.body }));
      ok(`${TZ} year end ${d}: no reminder on the trip's days`, !plan.some((p) => p.day < "2027-01-03"), J(plan.filter((p) => p.day < "2027-01-03")));
      const M = T.w.ReptileModel || T.w.RModel || null;
      const wd = T.R.model && M && M.widgetData ? M.widgetData(T.R.model) : null;
      if (wd) ok(`${TZ} year end ${d}: the widget has no late rows`, !(wd.rows || []).some((r) => r.state === "late"), J(wd.rows));
    }
    T.setNow(day("2027-01-03")); await T.tab("today"); const wb = T.$(".awaycard");
    info(`${TZ} year end Jan 3 (Back): ${wb ? wb.textContent.replace(/\s+/g, " ").slice(0, 300) : "no card"}`);
    ok(`${TZ} year end Jan 3: Welcome Back lists the feeding and the misting that came due`, wb && /Welcome Back/.test(wb.textContent) && /Bo/.test(wb.textContent) && /Mist/i.test(wb.textContent), wb && wb.textContent);
  }
  // ---- a one-day trip: Leave Dec 28, Back Dec 28 (the sheet's dates for a day away) ----
  {
    const T = await boot(day("2026-12-26")); await room(T);
    T.R.db.settings.sitter = { v: 1, from: "2026-12-28", to: "2026-12-28" }; T.R.db.settings.remind = { on: true, hour: 8 }; await T.R.db.save();
    T.setNow(day("2026-12-28")); await T.tab("today"); const tt = T.text();
    info(`${TZ} one day (Leave = Back = Dec 28): model.away ${J(T.R.model.away && { inTrip: T.R.model.away.inTrip })}; Today: ${tt.slice(0, 160)}`);
    ok(`${TZ} one-day trip (Leave = Back): treated as away that day, as in Siphon and Leaflitter`, !!(T.R.model.away && T.R.model.away.now), J(T.R.model.away));
    T.R.db.settings.sitter = { v: 1, from: "2026-12-28", to: "2026-12-29" }; await T.R.db.save(); T.setNow(day("2026-12-28")); await T.tab("today");
    ok(`${TZ} one-day trip as Leave Dec 28 / Back Dec 29: away on Dec 28`, !!(T.R.model.away && T.R.model.away.now));
    T.setNow(day("2026-12-29")); await T.tab("today");
    ok(`${TZ} ... and not away on the Back day (Dec 29)`, !(T.R.model.away && T.R.model.away.now));
  }
  // ---- left off the sheet: Rex unticked (he goes along on the trip, say) ----
  {
    const T = await boot(day("2026-12-26")); await room(T);
    const rex = T.R.model.active.find((a) => a.name === "Rex");
    T.R.db.settings.sitter = { v: 1, from: "2026-12-27", to: "2027-01-02", skip: [rex.id] }; await T.R.db.save();
    T.setNow(day("2026-12-30")); await T.tab("today");
    const r2 = T.R.model.byId[rex.id];
    info(`${TZ} left off the sheet: Rex ${r2.status} "${r2.statusText}"`);
    ok(`${TZ} an animal left off the Pet Sitter Sheet isn't "With The Sitter"`, !/With The Sitter/.test(r2.statusText), r2.statusText);
  }
  // ---- edited under way: Back moved from Dec 31 to Jan 4 on Dec 29 ----
  {
    const T = await boot(day("2026-12-29")); await room(T);
    T.R.db.settings.sitter = { v: 1, from: "2026-12-27", to: "2026-12-31" }; T.R.db.settings.remind = { on: true, hour: 8 }; await T.R.db.save(); await T.tab("today");
    T.R.db.settings.sitter = { v: 1, from: "2026-12-27", to: "2027-01-04" }; await T.R.db.save(); await T.tab("today");
    ok(`${TZ} edited under way: still away`, T.R.model.away && T.R.model.away.now);
    const plan = T.R.reminderPlan().map((p) => p.extra.wall.slice(0, 10));
    ok(`${TZ} edited under way: no reminder until the new Back day (Jan 4)`, !plan.some((d) => d < "2027-01-04"), plan.join(","));
    T.R.openSitter(); await sleep(80);
    ok(`${TZ} edited under way: the sheet reopened mid-trip keeps Dec 27 - Jan 4`, T.$("#st_from").value === "2026-12-27" && T.$("#st_to").value === "2027-01-04", `${T.$("#st_from").value} ${T.$("#st_to").value}`);
  }
  console.log(res.join("\n"));
  console.log(`\n${TZ}: ${res.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
