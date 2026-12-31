// Duet E14 #1, E10 #9 (test6652):
// - E14 #1: a tank added today with its real Started date of last year counts its never-logged schedules from the day it
//   was added (the later of Started and added), so Today doesn't open with "606 Days Overdue". A tank with no `added`
//   still counts from Started (test5933's "Water Change Never Logged").
// - E10 #9: a fraction keeps as many decimals as its box shows and takes back ("1/3" → 0.333, "1/16" → 0.0625), so
//   retyping the value shown is accepted; one too small for the box is refused, never saved as 0.
const assert = require("assert");
const { boot } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true, now: "2026-12-29T10:00:00" });
  const A = h.w.ARC, ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  ok(await h.send("fish_tank_update", { add: true, tank: "Reef 40", changes: { group: "Fish", started: "2025-05-01", added: "2026-12-29", wcDays: 7, testDays: 7, livestock: [] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Old 20", changes: { group: "Fish", started: "2026-11-01", wcDays: 7, livestock: [] } }));
  await h.tick(80);
  const m = h.card()._model(), reef = m.tanks.find((t) => t.name === "Reef 40"), old = m.tanks.find((t) => t.name === "Old 20");
  assert.ok(reef.status !== "late" && /Water Change In 7d/.test(reef.statusText), `Reef 40 counts from today: ${reef.status} ${reef.statusText}`);
  const rows = h.card().widgetRows();
  assert.ok(!rows.some((r) => /Reef 40/.test(r.text || "") && /Overdue/.test(r.text || "")), `nothing overdue on Reef 40: ${JSON.stringify(rows.map((r) => r.text))}`);
  assert.ok(old.status === "late" && /Never Logged/.test(old.statusText), `a tank with no added date still counts from Started: ${old.statusText}`);
  // fractions
  const n = (t, k = "pos") => A.readNum(t, k, "Amount");
  assert.strictEqual(n("1/3").v, 0.333); assert.strictEqual(n("0.333").v, 0.333, "the shown value types back in");
  assert.strictEqual(n("1/16").v, 0.0625); assert.strictEqual(n("0.0625").v, 0.0625, "under 0.1: 4 decimals, as shown");
  assert.strictEqual(n("1/32", "amount").v, 0.0313); assert.strictEqual(n("0.0313", "amount").v, 0.0313);
  assert.strictEqual(n("2/3").v, 0.667);
  assert.ok(/3 Decimals/.test(n("0.3333").err || ""), "4 decimals over 0.1 still refused");
  assert.ok(/3 Decimals/.test(n("0.06251").err || ""), "5 decimals refused");
  assert.ok(/Too Small/.test(n("1/100000", "amount").err || ""), "a fraction too small for the box is refused, never 0");
  assert.strictEqual(n("0/5", "amount").v, 0, "a real zero is still 0");
  assert.strictEqual(n("1/3", "value").v, 0.3333, "a box with no decimals limit keeps 4");
  console.log("test6652 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
