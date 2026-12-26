// Seasonal Schedules over a month change (test2553; D3 #4): the interval comes from the month the task was last done in,
// never today's month, so a due date doesn't jump overnight. A pond's water test every 14 days, every 30 in Nov-Mar:
// last Oct 16 → due Oct 30, still Oct 30 on Nov 1 (it was Nov 15 there, and the row vanished from Today); last Mar 15 →
// due Apr 14, still Apr 14 on Apr 1 (it was "3d Overdue" there). The reminders made on Oct 26 say on each day what Today
// says that day.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
const ALT = { test: { alt: { m: [11, 12, 1, 2, 3], every: 30 } } };
(async () => {
  let b = await boot({ now: "2026-10-26T10:00:00", layout: "app" });
  const S = b.w.ARC.SEASON, r = S.clean(ALT.test);
  for (const d of ["2026-10-20", "2026-10-31", "2026-11-01", "2026-11-20"]) assert.strictEqual(S.next(r, 14, "2026-10-16", null, d), "2026-10-30", `done Oct 16 (14 days), seen ${d}`);
  for (const d of ["2027-03-20", "2027-03-31", "2027-04-01", "2027-04-10"]) assert.strictEqual(S.next(r, 14, "2027-03-15", null, d), "2027-04-14", `done Mar 15 (30 days), seen ${d}`);
  assert.strictEqual(S.next(r, 14, "2026-11-02", null, "2026-11-05"), "2026-12-02", "done in November: 30 days");
  // an off season still starts on its first day back (Apr-Oct only, last done Oct 20)
  assert.strictEqual(S.next({ on: [4, 5, 6, 7, 8, 9, 10] }, 14, "2026-10-20", null, "2027-03-25"), "2027-04-01");
  assert.strictEqual(S.next({ on: [4, 5, 6, 7, 8, 9, 10] }, 14, "2026-10-20", null, "2027-04-01"), "2027-04-01");

  // the app: the plan made Oct 26 against Today on each day after
  const lists = { tanks: [], log: [] };
  await b.tank("Patio Pond", { wcDays: 0, testDays: 14, seasons: ALT });
  await b.log("Patio Pond", { type: "test", date: "2026-10-16", extra: { p_ph: 7 } });
  const plan = b.card.dueSchedule(14), testOn = (d) => plan.some((x) => x.date === d && x.named.some((l) => /^Test Due: Patio Pond/.test(l)));
  const items = b.card._items("todo.fish_tanks"), logs = b.card._items("todo.fish_log");
  lists.tanks = items.map((x) => ({ summary: x.summary, description: x.description, status: x.status }));
  lists.log = logs.map((x) => ({ summary: x.summary, description: x.description, status: x.status }));
  for (const d of ["2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01", "2026-11-03", "2026-11-08"]) {
    b = await boot({ now: `${d}T10:00:00`, layout: "app", lists: { tanks: lists.tanks, log: lists.log } });
    const t = b.card._model().tanks.find((x) => x.name === "Patio Pond");
    assert.ok(t, "the pond is there");
    assert.strictEqual(t.testInfo.next, "2026-10-30", `${d}: still due Oct 30`);
    const row = b.card.widgetRows().find((x) => x.kind === "test");
    assert.strictEqual(!!row, testOn(d), `${d}: Today ${row ? "has" : "hasn't"} the test, the Oct 26 plan ${testOn(d) ? "has" : "hasn't"}`);
    if (row) assert.strictEqual(row.late, Math.max(0, Math.round((Date.parse(d) - Date.parse("2026-10-30")) / 864e5)), `${d}: late counts from Oct 30`);
  }
  console.log("test2553 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
