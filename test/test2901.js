// Maintenance Days in the card's model (test2901): with Mon on (Closest), a tank whose schedules all come due Thu Dec 31
// (every 10 days from Mon Dec 21; today Sat Dec 26) has them on Mon Dec 28: water change, test, top off, gear, dose and
// Room Equipment, in the model, Today's rows (widgetRows for a day), the widget and the phone reminders (dueSchedule),
// which agree day by day. Daily feeding stays exact, Keep Exact Date keeps a tank exact, a treatment course and
// quarantine aren't moved, Late counts from the moved date, and the dashboard (no setting) is as before.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-26T10:00:00", layout: "app" });
  const A = b.w.ARC, c = b.card;
  await b.tank("Reef", { wcDays: 10, testDays: 10, topDays: 10, feedDays: 1, started: "2026-06-01", equipmentList: [{ name: "Canister", kind: "canister", every: 10, last: "2026-12-21" }], doses: [{ what: "Iron", every: 10 }] });
  await b.tank("Exact", { wcDays: 10, started: "2026-06-01", maintExact: true });
  for (const [t, type, extra] of [["Reef", "wc", { pct: 20 }], ["Reef", "test", {}], ["Reef", "topoff", {}], ["Reef", "feed", {}], ["Reef", "dose", { what: "Iron" }], ["Exact", "wc", { pct: 20 }]]) await b.log(t, { type, date: "2026-12-21", ...extra });
  await b.log("Reef", { type: "feed", date: "2026-12-26" });
  await b.log("Reef", { type: "treat", what: "Ich Medicine", date: "2026-12-24", extra: { days: 5 } });
  await b.addSup("Air Pump", { kind: "gear", gk: "air", every: 10, everyU: "d", last: "2026-12-21", added: "2026-12-01" });
  const tk = (n) => c._model().tanks.find((x) => x.name === n);
  const room = () => c._rgState(c._rgList()[0]);
  // before: everything is due Thu Dec 31
  let t = tk("Reef");
  assert.strictEqual(t.nextWc, "2026-12-31"); assert.strictEqual(t.testInfo.next, "2026-12-31"); assert.strictEqual(t.topInfo.next, "2026-12-31");
  assert.strictEqual(t.gear[0].next, "2026-12-31"); assert.strictEqual(t.doseAll[0].next, "2026-12-31"); assert.strictEqual(room().next, "2026-12-31");
  const plain = JSON.stringify(c.dueSchedule(14).map((d) => d.date));
  const treatEnd = t.treats[0].end;

  // Maintenance Days on: Mon, Closest
  A.maintDays = { days: [1], mode: "closest" };
  t = tk("Reef");
  assert.strictEqual(t.nextWc, "2026-12-28", "water change on Mon");
  assert.strictEqual(t.statusText, "Water Change In 2d");
  assert.strictEqual(t.testInfo.next, "2026-12-28"); assert.strictEqual(t.topInfo.next, "2026-12-28");
  assert.strictEqual(t.gear[0].next, "2026-12-28"); assert.strictEqual(t.doseAll[0].next, "2026-12-28");
  assert.strictEqual(room().next, "2026-12-28", "Room Equipment too");
  assert.strictEqual(t.nextFeed, "2026-12-27", "daily feeding stays exact (every 1 < gap 7)");
  assert.strictEqual(t.treats[0].end, treatEnd, "a treatment course isn't moved");
  assert.strictEqual(tk("Exact").nextWc, "2026-12-31", "Keep Exact Date");
  assert.ok(t.wcMaint && t.maintMoved.includes("wc") && t.maintMoved.includes("test"));
  // Today's rows and the phone reminders agree, day by day
  const rowsOn = (d) => c.widgetRows(d).filter((r) => (r.tank === t.id || r.room) && r.kind !== "treat").map((r) => r.kind).sort().join(",");
  assert.strictEqual(rowsOn("2026-12-27"), "feed", "Sun: only feeding");
  assert.strictEqual(rowsOn("2026-12-28"), "dose,feed,gear,gear,test,topoff,wc", "Mon: everything (gear: the canister and the room's air pump)");
  const sched = c.dueSchedule(14), dec28 = sched.find((d) => d.date === "2026-12-28"), dec27 = sched.find((d) => d.date === "2026-12-27");
  assert.ok(dec28 && /Water Change Due: Reef/.test(dec28.named.join("|")) && /Room Equipment/.test(dec28.named.join("|")), JSON.stringify(dec28));
  assert.ok(!dec27 || !/Water Change Due: Reef/.test(dec27.named.join("|")), "not the day before");
  for (const d of sched) {
    const rows = c.widgetRows(d.date).filter((r) => r.kind === "wc").map((r) => r.sub).sort().join(",");
    const named = (d.named.find((x) => /^Water Change Due/.test(x)) || "").replace(/^Water Change Due: /, "").split(", ").filter(Boolean).sort().join(",");
    assert.strictEqual(rows, named, `${d.date}: Today's water changes match the reminder`);
  }
  // the tile line says it moved
  assert.ok(/^Mon \(Maintenance Day\) · Last /.test(c._appStatusCards(t)[0].sub), c._appStatusCards(t)[0].sub);
  assert.ok(!/Maintenance/.test(c._appStatusCards(tk("Exact"))[0].sub), "not on a tank that kept its date");

  // Later: Fri Jan 1 → Mon Jan 4; Earlier with Mon + Fri: Mon Dec 28
  A.maintDays = { days: [1], mode: "later" }; assert.strictEqual(tk("Reef").nextWc, "2027-01-04");
  A.maintDays = { days: [1, 5], mode: "earlier" }; assert.strictEqual(tk("Reef").nextWc, "2026-12-28");
  // a missed Mon Dec 28 rolls on to Mon Jan 4 (the first Monday on or after the real Thu Dec 31; R5 blockers 5 and 6):
  // the forecast for Dec 30 says not due, and Late counts from Jan 4
  A.maintDays = { days: [1], mode: "closest" };
  assert.ok(!c.widgetRows("2026-12-30").some((r) => r.kind === "wc" && r.sub === "Reef"), "Dec 30: not due (it waits for Mon Jan 4)");
  const rowsLate = c.widgetRows("2027-01-06").find((r) => r.kind === "wc" && r.sub === "Reef");
  assert.strictEqual(rowsLate.late, 2, "2 days late on Jan 6 (from Mon Jan 4, the day it rolled on to)");
  // all 7 days, or none: as before
  A.maintDays = { days: [1, 2, 3, 4, 5, 6, 7], mode: "earlier" }; assert.strictEqual(tk("Reef").nextWc, "2026-12-31");
  A.maintDays = null; assert.strictEqual(tk("Reef").nextWc, "2026-12-31"); assert.strictEqual(room().next, "2026-12-31");
  assert.strictEqual(JSON.stringify(c.dueSchedule(14).map((d) => d.date)), plain, "off: the reminders are as before");
  assert.ok(!tk("Reef").wcMaint);
  console.log("test2901 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
