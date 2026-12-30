// Leaflitter's phone reminders follow every change at once (test5892; the Siphon finding of sim users s-betta /
// s-fishroom / s-planted, Dec 30 2026, checked in every app). A log or an Undo plans the reminders again right away (no
// timer between: a phone locked a second after a log still gets the new plan); quick changes in a row make one plan, one
// run at a time; nothing is cancelled before the colonies are drawn. Corkbark already plans right inside each save and
// Undo (rapp.js run(): scheduleReminders), checked here too.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const iso = require("./iso-boot.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
(async () => {
  const a = await iso.boot();
  const L = a.w.Capacitor.Plugins.LocalNotifications;
  let runs = 0, inFlight = 0, overlap = false;
  const sch = L.schedule.bind(L), can = L.cancel.bind(L);
  L.cancel = async (o) => { inFlight++; if (inFlight > 1) overlap = true; runs++; await iso.tick(5); const r = await can(o); inFlight--; return r; };
  L.schedule = async (o) => sch(o);
  L.getPending = async () => ({ notifications: [...a.pending.values()] });
  await a.w.IsoApp.samples(); await iso.tick(250);
  a.w.localStorage.setItem("isopod/remind", "on");
  const send = (data) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: data });
  const lf = () => [...a.pending.values()].filter((n) => n.extra && n.extra.rem === "lf");
  // (the days that remind about the colony: since 1.0.4 one summary a day names it, test5952; One Per Colony: its own)
  const of = (bin) => lf().filter((n) => n.extra.bin === bin || (n.extra.summary && (n.largeBody || "").includes(bin))).map((n) => n.extra.day).sort();
  // a log: planned at once (well under the old 800 ms wait)
  await send({ species: "Rubber Ducky", event: "Note", note: "x" }); await iso.tick(120);
  const before = of("Rubber Ducky");
  assert.ok(before.length, `Rubber Ducky has reminders: ${JSON.stringify(lf().map((n) => n.extra.bin))}`);
  const r0 = runs;
  await send({ species: "Rubber Ducky", event: "Misted & Fed" }); await iso.tick(120);
  assert.ok(runs > r0, "planned again right after the log");
  const after = of("Rubber Ducky");
  assert.ok(after.length < before.length || after[0] > before[0], `misted today: its next reminders move on: ${JSON.stringify(before)} → ${JSON.stringify(after)}`);
  // three quick logs: one or two runs, never at the same time
  const r1 = runs;
  for (const s of ["Rubber Ducky", "Dairy Cow", "Powder Orange"]) send({ species: s, event: "Note", note: "y" });
  await iso.tick(300);
  assert.ok(runs - r1 >= 1 && runs - r1 <= 3, `a few runs for 3 quick logs: ${runs - r1}`);
  assert.ok(!overlap, "one run at a time");
  // the source: no timer in front of the reminders' plan, and nothing cancelled before the card is there
  const src = read("apps/isopod/src/isoapp.js");
  assert.ok(!/remTimer = setTimeout\(remSchedule/.test(src), "no timer before the plan");
  assert.ok(src.includes("if (remOn() && !card) return;"), "the colonies are drawn before a plan replaces the old one");
  // Corkbark: each save and its Undo plan the reminders right there
  const r = read("apps/reptile/www/rapp.js"), run = r.slice(r.indexOf("async function run(fn, opts = {}) {"), r.indexOf("async function run(fn, opts = {}) {") + 1800);
  assert.ok((run.match(/scheduleReminders\(\)/g) || []).length >= 2, "Corkbark: a save and its Undo plan again");
  console.log("test5892 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
