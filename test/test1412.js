// Supplies running out (test1412): the forecast on the Supplies list from the user's own doses. Under 3 doses: mL Left only,
// no forecast. 3 or more: "About N Weeks Left" and "Runs Out Around …"; the "Running Low" chip under 14 days, or under the
// supply's own Running Low Under (days); a supply nobody doses shows as before.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00" });
  const { R, card } = b;
  await b.tank("Black Rose", { group: "Fish", size: "40 gal", wcDays: 7 });
  await b.addSup("Prime", { qty: 2, unit: "bottles" });
  await b.addSup("Flourish", { size: 250, sizeU: "mL", ml0: 160, mlAt: Date.now() - 5000, mlDay: "2026-12-10" });
  await b.tick(5);
  const row = (n) => [...R.querySelectorAll(".suprow")].find((x) => x.querySelector("b").textContent === n);
  // a row as read: its lines (| between), then its buttons
  const info = (n) => { const r = row(n); return `${r.querySelector(".supinfo").innerHTML.replace(/<br>/g, " | ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()} [${[...r.querySelectorAll("button.qb")].map((x) => x.textContent).join(" ")}]`; };
  // 2 doses: no forecast yet
  await b.dose("Black Rose", "Flourish", 5, "mL", "2026-12-13");
  await b.dose("Black Rose", "Flourish", 5, "mL", "2026-12-20");
  await b.draw();
  assert.strictEqual(b.sup("Flourish").mlLeft, 150);
  assert.strictEqual(b.sup("Flourish").fc, null, "2 doses: no forecast");
  assert.strictEqual(info("Flourish"), "Flourish | 150 mL Left [− + 🔄 New Bottle]");
  // a third (irregular) dose: a forecast. 5 + 3 + 5 mL on Dec 6, 13, 20 → 8 mL over 14 days
  await b.dose("Black Rose", "Flourish", 3, "mL", "2026-12-06");
  // (dated before the bottle's day: its use counts for the rate, not for mL Left)
  await b.draw();
  let x = b.sup("Flourish");
  assert.strictEqual(x.mlLeft, 150);
  assert.ok(Math.abs(x.fc.perDay - 8 / 14) < 1e-9, JSON.stringify(x.fc));
  assert.strictEqual(x.fc.days, 262); assert.strictEqual(x.fc.date, "2027-09-08");
  assert.ok(!x.runLow);
  assert.strictEqual(info("Flourish"), "Flourish | 150 mL Left · About 9 Months Left · Runs Out Around Sep 8 [− + 🔄 New Bottle]");
  // more dosing: Running Low under 14 days
  for (const d of ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"]) await b.dose("Black Rose", "Flourish", 7, "mL", d);
  await b.dose("Black Rose", "Flourish", 40, "mL");
  await b.draw();
  x = b.sup("Flourish");
  assert.strictEqual(x.mlLeft, 68); assert.strictEqual(x.fc.days, 17); assert.ok(!x.runLow, "17 days: not low yet");
  assert.strictEqual(info("Flourish"), "Flourish | 68 mL Left · About 2 Weeks Left · Runs Out Around Jan 6 [− + 🔄 New Bottle]");
  await b.dose("Black Rose", "Flourish", 20, "mL"); await b.draw();
  x = b.sup("Flourish");
  assert.strictEqual(x.mlLeft, 48); assert.ok(x.fc.days < 14 && x.runLow, JSON.stringify(x.fc));
  assert.ok(row("Flourish").querySelector(".supchip"), "Running Low chip");
  assert.ok(/^Flourish \| Running Low 48 mL Left · About 7 Days Left · Runs Out Around Dec 27 /.test(info("Flourish")), info("Flourish"));
  // the chip's point is the supply's own: Running Low Under 0 days turns it off
  const it = card._items("todo.fish_supplies").find((y) => y.summary === "Flourish");
  await b.local.hass.callService("todo", "update_item", { entity_id: "todo.fish_supplies", item: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), lowDays: 0 }) });
  await b.tick(40); await b.draw();
  assert.ok(!b.sup("Flourish").runLow && !row("Flourish").querySelector(".supchip"), "Running Low Under 0 days: no chip");
  // ... and set in Edit Supply
  b.s.modal = "supply"; b.s.supEdit = it.uid; card._edBase = b.raw("Flourish").updated; await b.draw();
  assert.strictEqual(R.getElementById("sp_lowd").value, "0");
  R.getElementById("sp_lowd").value = "30"; R.getElementById("spsave").click(); await b.tick(80);
  assert.strictEqual(b.last().message, "✅ Saved Flourish");
  assert.strictEqual(b.raw("Flourish").lowDays, 30); assert.ok(b.sup("Flourish").runLow);
  // a supply nobody doses (counted in bottles) shows exactly as before: no forecast, no chip, no New Bottle
  await b.draw();
  assert.strictEqual(info("Prime"), "Prime | 2 bottles [− +]");
  assert.ok(!b.sup("Prime").fc && !b.sup("Prime").runLow);
  console.log("test1412 ok: forecast, sparse data, Running Low");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
