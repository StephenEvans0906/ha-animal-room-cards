// Closed-test update 1, part 2: a widget or notification tick is logged when Siphon next opens, with the date it was ticked;
// its sort key now uses the tick's time of day (`at`), so an evening tick taken the next morning is listed after that day's
// noon entry, not before it. ts stays the order logged (counts replay by date, then ts). An `at` on another day, in the
// future or missing falls back to the time logged. Phone dates (no tz) and Phoenix (tz -420) both.
const assert = require("assert");
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify;
const lists = () => ({ tanks: [{ uid: "u1", summary: "Reef", status: "needs_action", description: J({ id: "r", name: "Reef", livestock: [] }) }], log: [], deleted: [], supplies: [] });
const entry = (o) => JSON.parse(o.ops.find((x) => x.op === "add" && x.list === "log").description);

for (const tz of [undefined, -420]) {
  // Dec 23 noon: a test logged in Siphon; Dec 23 9 pm: water change ticked on the widget; taken Dec 24 7 am
  const L = lists();
  const local = (y, m, d, h) => (tz == null ? new Date(y, m - 1, d, h).getTime() : Date.UTC(y, m - 1, d, h) - tz * 60000);
  const noon = entry(FL.fishLog(L, { tank: "r", type: "test", date: "2026-12-23" }, { now: local(2026, 12, 23, 12), tz }));
  L.log.push({ uid: "n1", summary: "t", status: "needs_action", description: J(noon) });
  const tick = local(2026, 12, 23, 21), next = local(2026, 12, 24, 7);
  const wc = entry(FL.fishLog(L, { tank: "r", type: "wc", pct: 30, date: "2026-12-23", at: tick }, { now: next, tz }));
  assert.strictEqual(wc.date, "2026-12-23");
  assert.strictEqual(wc.sortKey, FL.sortKeyFor("2026-12-23", tick, tz), `tz ${tz}: the tick's time of day`);
  assert.ok(wc.sortKey > noon.sortKey, `tz ${tz}: listed after that day's noon entry`);
  assert.strictEqual(wc.ts, next, "ts is still when it was logged");
  assert.ok(!("at" in wc), "at isn't stored");
  // without at (or a bad one): the time it was logged, as before
  const plain = entry(FL.fishLog(L, { tank: "r", type: "wc", pct: 30, date: "2026-12-23" }, { now: next, tz }));
  assert.strictEqual(plain.sortKey, FL.sortKeyFor("2026-12-23", next, tz));
  for (const at of [local(2026, 12, 22, 21), next + 3600000, "x", 0, -5]) {
    const e = entry(FL.fishLog(L, { tank: "r", type: "feed", date: "2026-12-23", at }, { now: next, tz }));
    assert.strictEqual(e.sortKey, FL.sortKeyFor("2026-12-23", e.ts, tz), `tz ${tz}: at ${at} is ignored`);
  }
}

// the card hands the queue's tap time on: widgetLog(row, date, at)
const fs = require("fs"), path = require("path");
const arc = fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"), app = fs.readFileSync(path.join(__dirname, "../app/www/app.js"), "utf8");
assert.ok(/async widgetLog\(row, date, at\)/.test(arc) && /\{ date, \.\.\.\(Number\(at\) > 0 \? \{ at: Number\(at\) \} : \{\}\) \}/.test(arc), "widgetLog passes at with its date");
assert.ok(app.includes("card.widgetLog(row, it && it.date, it && it.at)"), "app.js passes the queue's at");
console.log("test731 ok");
