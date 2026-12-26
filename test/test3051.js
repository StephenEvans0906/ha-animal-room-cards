// Maintenance Days, R5 blocker 5 (test3051): the phone reminder plan (dueSchedule) and the widget's / Today's later days
// (widgetRows(date)) work out each later day as that day, so what they say for a day is what the app shows when opened
// on it (as Corkbark does). Siphon: Mon only, Closest and Earlier; Reef's water change every 10 days, last Mon Dec 21
// (real due Thu Dec 31 → Mon Dec 28); the plan is made Sat Dec 26 and nothing is logged after. Mon Dec 28 is missed, so
// it rolls on to Mon Jan 4 and only turns late after that. Then Leaflitter's day plan the same way.
const { boot } = require("./suprun-rig.js");
const B = require("./iso-boot.js");
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log("FAIL - " + msg); } else console.log("ok - " + msg); };
const DAY = 86400000, add = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
async function siphon(now, set) {
  const b = await boot({ now: `${now}T10:00:00`, layout: "app" });
  b.w.ARC.maintDays = set;
  await b.tank("Reef", { wcDays: 10, started: "2026-06-01" });
  await b.tank("Shrimp", { wcDays: 14, started: "2026-06-01" });
  await b.log("Reef", { type: "wc", date: "2026-12-21", pct: 20 });
  await b.log("Shrimp", { type: "wc", date: "2026-12-17", pct: 20 }); // real Thu Dec 31 too, Closest → Mon Dec 28
  return b;
}
const wcOf = (rows) => rows.filter((r) => r.kind === "wc").map((r) => `${r.sub}:${r.late}`).sort().join(",");
const namedOf = (sched, d) => { const e = sched.find((x) => x.date === d); return ((e && e.named.find((x) => /^Water Change Due/.test(x))) || "").replace(/^Water Change Due: /, "").split(", ").filter(Boolean).sort().join(","); };
(async () => {
  for (const mode of ["closest", "earlier"]) {
    const set = { days: [1], mode };
    const p = await siphon("2026-12-26", set), sched = p.card.dueSchedule(14);
    const plan = {}, wid = {};
    for (let i = 1; i < 14; i++) { const d = add("2026-12-26", i); plan[d] = namedOf(sched, d); wid[d] = wcOf(p.card.widgetRows(d)); }
    check(plan["2026-12-28"] === "Reef,Shrimp" && !plan["2026-12-29"] && !plan["2027-01-01"] && plan["2027-01-04"] === "Reef,Shrimp", `${mode}: the plan made Dec 26 has the water changes on Mon Dec 28, then Mon Jan 4, nothing between (${JSON.stringify(plan)})`);
    check(wid["2026-12-31"] === "" && wid["2027-01-04"] === "Reef:0,Shrimp:0" && wid["2027-01-06"] === "Reef:2,Shrimp:2", `${mode}: the widget's days: not due Dec 31, due Jan 4, 2 days late Jan 6 (${wid["2026-12-31"]} | ${wid["2027-01-04"]} | ${wid["2027-01-06"]})`);
    for (const d of ["2026-12-28", "2026-12-29", "2026-12-31", "2027-01-01", "2027-01-04", "2027-01-06"]) {
      const a = await siphon(d, set), today = wcOf(a.card.widgetRows());
      check(today === wid[d], `${mode}: opened on ${d}, Today's water changes (${today || "none"}) = what Dec 26's widget said for that day (${wid[d] || "none"})`);
      const names = today.split(",").filter(Boolean).map((x) => x.split(":")[0]).join(",");
      check(names === plan[d], `${mode}: ${d}: the reminder made Dec 26 names the same tanks (${plan[d] || "none"})`);
    }
    // off: the plan is as before (the real date, then late every day)
    p.w.ARC.maintDays = null;
    const off = p.card.dueSchedule(14);
    check(namedOf(off, "2026-12-31") === "Reef,Shrimp" && namedOf(off, "2027-01-02") === "Reef,Shrimp" && !namedOf(off, "2026-12-28"), `${mode}: with the setting off, due Thu Dec 31 and late after it`);
  }
  // ---- Room Equipment: a plan made on the maintenance day itself doesn't carry the piece onto the next days (the app
  // that next day has it on the Monday it rolls on to) ----
  {
    const set = { days: [1], mode: "closest" };
    const rg = async (now) => { const b = await boot({ now: `${now}T10:00:00`, layout: "app" }); b.w.ARC.maintDays = set; await b.tank("Reef", { wcDays: 30, started: "2026-06-01" }); await b.addSup("Air Pump", { kind: "gear", gk: "air", every: 10, everyU: "d", last: "2026-12-21", added: "2026-12-01" }); return b; };
    const roomOn = (rows) => rows.filter((r) => r.room).map((r) => r.late).join(",");
    const p = await rg("2026-12-28"), sched = p.card.dueSchedule(14);
    const has = (d) => { const e = sched.find((x) => x.date === d); return !!e && e.named.some((x) => /Room Equipment/.test(x)); };
    check(has("2026-12-28") && !has("2026-12-29") && !has("2026-12-31") && has("2027-01-04"), `Room Equipment: the plan made Mon Dec 28 has it that day and Mon Jan 4, not between (${sched.filter((x) => x.named.some((y) => /Room Equipment/.test(y))).map((x) => x.date)})`);
    check(roomOn(p.card.widgetRows("2026-12-29")) === "" && roomOn(p.card.widgetRows("2027-01-06")) === "2", "and the widget's days: not Dec 29, 2 days late Jan 6");
    const a29 = await rg("2026-12-29");
    check(roomOn(a29.card.widgetRows()) === "", "the app opened Dec 29 agrees: not due");
  }
  // ---- Leaflitter (the app's clock: Thu Dec 24): misting every 7 days, last Thu Dec 24 → real Thu Dec 31, Closest Mon
  // Dec 28; a missed Monday rolls on to Mon Jan 4, and the plan has that day too, as the app would show it then ----
  const a = await B.boot({});
  const run = (s, d) => a.w.IsoScripts.runScript(a.w.IsoApp.store, s, d);
  await a.w.IsoApp.local.run(async () => {
    const r = await run("isopod_add", { species: "Dairy Cow", count: "" }); if (!r.ok) throw new Error(r.error);
    const it = a.lists().tanks.find((x) => x.summary === "Dairy Cow");
    await a.w.IsoApp.store.applyOps([{ op: "update", list: "tanks", uid: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), last_care: "2026-12-24", every: { mist: 7, protein: 0, calcium: 0, topup: 0 } }), status: "completed" }]);
  });
  a.w.IsoApp.local.notify(); await B.tick(150);
  const daysOf = (sch) => sch.filter((d) => d.items.some((x) => x.bin === "Dairy Cow" && x.kind === "Misting")).map((d) => d.date);
  check(JSON.stringify(daysOf(a.card.dueSchedule(14))) === JSON.stringify(["2026-12-31"]), `Leaflitter off: Thu Dec 31 in the plan (${daysOf(a.card.dueSchedule(14))})`);
  a.w.IsoApp.maintSave({ days: [1], mode: "closest" });
  const on = daysOf(a.card.dueSchedule(14));
  check(JSON.stringify(on) === JSON.stringify(["2026-12-28", "2027-01-04"]), `Leaflitter Mon Closest: Mon Dec 28, and Mon Jan 4 if it's missed (${on})`);
  console.log(bad ? `test3051: ${bad} failed` : "test3051: all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
