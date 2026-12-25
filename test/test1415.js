// Supplies running out (test1415): Remind Me A Week Before It Runs Out puts "Running Out Soon: <supply>" on the phone
// reminder (dueSchedule, Siphon Pro's reminders) a week before the forecast day (or today, once that's past and it hasn't run
// out); without the tick nothing is added. A CO2 cylinder's next refill works the same. The app's Today ends with a quiet
// "Running Low:" line, each name opening its supply; nothing there when nothing runs low.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00", layout: "app" });
  const { R, s, card } = b;
  await b.tank("Black Rose", { group: "Fish", size: "40 gal", wcDays: 7 });
  // Flourish: 4 mL a day (doses Dec 10-19), 40 mL left on Dec 20 → runs out Dec 30; the reminder's day is Dec 23
  for (let d = 10; d <= 19; d++) await b.dose("Black Rose", "Flourish", 4, "mL", `2026-12-${d}`);
  await b.addSup("Flourish", { size: 250, sizeU: "mL", ml0: 40, mlAt: Date.now(), mlDay: "2026-12-20", remind: true });
  await b.addSup("Easy Green", { size: 500, sizeU: "mL", ml0: 40, mlAt: Date.now(), mlDay: "2026-12-20" });
  for (let d = 10; d <= 19; d++) await b.dose("Black Rose", "Easy Green", 4, "mL", `2026-12-${d}`);
  let x = b.sup("Flourish");
  assert.strictEqual(x.fc.date, "2026-12-30"); assert.strictEqual(x.remindOn, "2026-12-23");
  assert.ok(!b.sup("Easy Green").remindOn, "no tick: no reminder");
  let days = card.dueSchedule(14);
  const on = (d) => (days.find((y) => y.date === d) || { named: [], text: "" });
  assert.ok(on("2026-12-23").named.includes("Running Out Soon: Flourish"), JSON.stringify(days));
  assert.ok(/1 Supply Running Out/.test(on("2026-12-23").text));
  assert.ok(!days.some((y) => y.date !== "2026-12-23" && y.named.some((l) => /Running Out Soon/.test(l))), "only on that day");
  assert.ok(!days.some((y) => y.named.some((l) => /Easy Green/.test(l))), "Easy Green has no tick");
  // a CO2 cylinder with the tick: a week before its next refill
  await b.addSup("CO2 Cylinder", { size: 5, sizeU: "lb", refills: ["2026-11-01", "2026-12-01"], remind: true }); // next: Dec 31
  days = card.dueSchedule(14);
  assert.ok(on("2026-12-24").named.includes("Running Out Soon: CO2 Cylinder"), JSON.stringify(days.map((y) => [y.date, y.named])));
  // past the reminder's day, not run out yet: on today's entry
  const it = card._items("todo.fish_supplies").find((y) => y.summary === "Easy Green");
  await card._supWrite(it.uid, { remind: true, ml0: 10, mlAt: Date.now() - 1 }); await b.tick(40);
  assert.strictEqual(b.sup("Easy Green").fc.date, "2026-12-22");
  days = card.dueSchedule(14);
  assert.ok(on("2026-12-20").named.includes("Running Out Soon: Easy Green"), JSON.stringify(on("2026-12-20")));
  assert.ok(!on("2026-12-21").named.some((l) => /Easy Green/.test(l)), "today's entry only");
  // (the line has no reminder kind of its own: always on, as Supplies Low)
  assert.ok(!/^(Water Changes? Due|Feeding Due|Gear Due|Doses? Due|Tests? Due|Treatments? Due)/.test("Running Out Soon: Easy Green"));

  // ---- Today: the quiet Running Low line ----
  card.appTab("today"); await b.draw();
  const line = R.querySelector(".todayrun");
  assert.ok(line, "Running Low line on Today");
  assert.strictEqual(b.txt(line.querySelector(".trl")), "Running Low:");
  assert.strictEqual([...line.querySelectorAll("button")].map(b.txt).join(" | "), "CO2 Cylinder · Next Refill Around Dec 31 | Easy Green · About 2 Days Left | Flourish · About 10 Days Left");
  const btn = [...line.querySelectorAll("button[data-supopen]")].find((y) => /Flourish/.test(y.textContent));
  assert.ok(/Flourish, About \d+ Days Left/.test(btn.getAttribute("aria-label")), btn.getAttribute("aria-label"));
  btn.click(); await b.tick(60);
  assert.strictEqual(s.modal, "supply"); assert.strictEqual(s.supEdit, b.sup("Flourish").uid);
  assert.ok(R.getElementById("sp_name") && R.getElementById("sp_name").value === "Flourish", "it opens Edit Flourish");
  Object.assign(s, { modal: null, supEdit: null }); await b.draw();
  // nothing running low: no line
  for (const n of ["Flourish", "Easy Green", "CO2 Cylinder"]) { const y = card._items("todo.fish_supplies").find((z) => z.summary === n); await card._supWrite(y.uid, { lowDays: 0 }); }
  await b.tick(40); await b.draw();
  assert.ok(!R.querySelector(".todayrun"), "no Running Low line when nothing runs low");
  console.log("test1415 ok: reminders and Today's Running Low line");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
