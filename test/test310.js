// Reminders you can act on (test310): card.widgetRows(date). Today (or no date) is exactly the widget's list; a later
// date gives what would be due that day if nothing is logged before, by dueSchedule's rules, with the same keys, titles
// and log objects, and "late" counted from that day. The phone reminders post one notification per row.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window; w.ARC_DEVICE_DATES = true;
for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
w.customElements.define("ha-card", class extends w.HTMLElement {});
const { todayStr, addDays } = w.ARC, today = todayStr();
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const wdOf = (d) => { const [y, m, da] = d.split("-").map(Number); return WD[new Date(y, m - 1, da).getDay()]; };
const mk = (tanks, log = []) => {
  const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ask: false });
  const lists = { "todo.fish_tanks": tanks, "todo.fish_log": log, "todo.fish_supplies": [] };
  c.hass = { states: {}, callService: async () => ({}), connection: { subscribeMessage: async () => () => {}, sendMessagePromise: async () => ({}) } };
  c._items = (e) => lists[e] || []; c._state = c._state || {};
  return c;
};
const L = (id, tankId, type, date, x = {}) => rec(type, { id, tankId, type, date, sortKey: Number(date.replace(/-/g, "")), ...x });

// one tank: water change every 7 (last 5 days ago, 40%), a canister every 14 (12 days ago), Ferts every 3 (1 day ago),
// a test every 7 (6 days ago), fed daily (yesterday, a fast day the day after tomorrow)
const fastDay = wdOf(addDays(today, 2));
const tank = rec("Reef", { id: "t1", name: "reef", group: "Fish", wcDays: 7, testDays: 7, feedDays: 1, food: "flakes", fastDays: [fastDay],
  equipmentList: [{ name: "Canister", kind: "canister", every: 14, last: addDays(today, -12) }], doses: [{ what: "Ferts", every: 3, amount: 2, unit: "ml" }] });
const log = [L("w1", "t1", "wc", addDays(today, -5), { pct: 40 }), L("d1", "t1", "dose", addDays(today, -1), { what: "Ferts" }), L("x1", "t1", "test", addDays(today, -6), { ph: 7 }), L("f1", "t1", "feed", addDays(today, -1))];
const c = mk([tank, rec("Old", { id: "t2", name: "Old", group: "Fish", wcDays: 7, archived: true }), rec("Plan", { id: "t3", name: "Plan", group: "Fish", wcDays: 7, planned: true })], log);

// today: exactly the widget's list (no date, today's date, a past date and junk all give it)
const r0 = c.widgetRows();
assert.strictEqual(J(c.widgetRows(today)), J(r0), "today's date is the widget's list");
assert.strictEqual(J(c.widgetRows(addDays(today, -3))), J(r0), "a past date is today");
assert.strictEqual(J(c.widgetRows("nope")), J(r0), "junk is today");
assert.strictEqual(J(r0.map((r) => r.key)), J(["feed|t1"]), `today only the feeding: ${J(r0)}`);

// tomorrow: the test (due), the feeding
const r1 = c.widgetRows(addDays(today, 1));
assert.strictEqual(J(r1.map((r) => r.key).sort()), J(["feed|t1", "test|t1"]), J(r1));
const test1 = r1.find((r) => r.key === "test|t1");
assert.ok(test1.open === "test" && !test1.log && test1.late === 0 && test1.title === "Water Test" && test1.sub === "Reef", `a test opens the form: ${J(test1)}`);

// in 2 days (a fast day): water change, canister, Ferts, the test 1 day late; no feeding
const r2 = c.widgetRows(addDays(today, 2));
const k2 = r2.map((r) => r.key);
assert.ok(!k2.includes("feed|t1"), `no feeding on a fast day: ${J(k2)}`);
for (const k of ["wc|t1", "gear|t1|canister", "dose|t1|fert", "test|t1"]) assert.ok(k2.includes(k), `${k} on day 2: ${J(k2)}`);
const wc2 = r2.find((r) => r.key === "wc|t1"), gear2 = r2.find((r) => r.key === "gear|t1|canister"), dose2 = r2.find((r) => r.key === "dose|t1|fert");
assert.strictEqual(J(wc2.log), J({ type: "wc", pct: 40 }), "the usual %");
assert.strictEqual(wc2.title, "40% Water Change");
assert.strictEqual(J(gear2.log), J({ type: "filter", what: "Canister", extra: { act: "Cleaned" } }));
assert.strictEqual(gear2.title, "Clean Canister");
assert.strictEqual(J(dose2.log), J({ type: "dose", what: "Ferts", extra: { amount: 2, unit: "ml" }, detail: " · 2 ml" }));
assert.strictEqual(dose2.title, "Dose Ferts · 2 ml");
assert.strictEqual(r2.find((r) => r.key === "test|t1").late, 1, "late counted from that day");
assert.strictEqual(r2[0].key, "test|t1", "most overdue first");
assert.ok(r2.every((r) => r.tank === "t1"), "archived and planned tanks left out");

// in 4 days: the water change 2 days late; the feeding back
const r4 = c.widgetRows(addDays(today, 4));
assert.strictEqual(r4.find((r) => r.key === "wc|t1").late, 2);
assert.ok(r4.some((r) => r.key === "feed|t1"));
assert.strictEqual(r4.find((r) => r.key === "wc|t1").text, "Reef · 40% Water Change · Overdue 2d");

// the rows agree with dueSchedule's lines day by day (one row per tank named under each kind)
const sched = c.dueSchedule(14);
for (const d of sched.slice(1)) {
  const rows = c.widgetRows(d.date), has = (k) => rows.some((r) => r.key.startsWith(`${k}|`));
  const line = (re) => d.named.some((x) => re.test(x));
  assert.strictEqual(has("wc"), line(/^Water Change Due/), `${d.date} water change`);
  assert.strictEqual(has("feed"), line(/^Feeding Due/), `${d.date} feeding`);
  assert.strictEqual(has("gear"), line(/^Gear Due/), `${d.date} gear`);
  assert.strictEqual(has("dose"), line(/^Doses? Due/), `${d.date} dose`);
  assert.strictEqual(has("test"), line(/^Test Due/), `${d.date} test`);
}

// a treatment course: a row on each day it runs (Day N from that day), opening the tank; none after it ends
const tr = mk([rec("QT", { id: "q", name: "QT", group: "Fish", wcDays: 0 })], [L("tr1", "q", "treat", addDays(today, -1), { what: "Prazipro", days: 3 })]);
const tq = (n) => tr.widgetRows(addDays(today, n)).filter((r) => r.key.startsWith("treat|"));
assert.ok(tq(0).length, "the course is due today"); {
  assert.strictEqual(tq(1)[0].title, "Treat: Prazipro · Day 3");
  assert.strictEqual(tq(1)[0].open, "tank");
  assert.strictEqual(tq(2).length, 0, "the course is over");
}
console.log("test310 ok");
