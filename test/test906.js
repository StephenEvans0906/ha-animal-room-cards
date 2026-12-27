// Reptile app: medication courses (Day N Of M, a dose a day on Today, the first entry counts, ends by itself), quarantine
// (Day N Of M chip, Quarantine Done on Today, End Quarantine), gear (replace every N days from when it was set, Replaced
// logs it), supplies (Plenty / Low / Out, expiry within 14 days, Restocked, tap-twice remove), and all of it in the
// backup and the reminder.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const DAY = 86400000, T0 = new Date(2026, 11, 24, 10, 0).getTime();
(async () => {
  const t = await boot({}, T0);
  await t.addAnimal("Noodle", { a_gear0: "uvb bulb", a_gevery0: "2", a_qsince: "2026-12-20", a_qdays: "5" });
  let a = t.R.model.animals[0];
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.gear)), [{ name: "UVB Bulb", every: 2, last: "2026-12-24" }]);
  assert.strictEqual(a.quarantine.day, 5); assert.strictEqual(a.quarantine.done, false);
  assert.ok(/Quarantine Day 5 Of 5/.test(t.$(".acard").textContent));
  // a 3-day course of Baytril: the Medication entry is the first dose
  await t.click('[data-act="animal"]'); await t.click('.qgrid [data-kind="more"]'); await t.click('[data-act="pickk"][data-v="med"]');
  t.fill("f_what", "Baytril"); t.fill("f_dose", "0.2"); t.fill("f_days", "0"); await t.click('[data-act="save"]');
  assert.ok(/Course: Enter A Whole Number/.test(t.$("#sherr").textContent), t.$("#sherr").textContent);
  t.fill("f_days", "3"); await t.click('[data-act="save"]');
  a = t.R.model.animals[0];
  assert.strictEqual(a.course.day, 1); assert.strictEqual(a.course.dosed, true); assert.strictEqual(a.course.doseMl, 0.2);
  assert.ok(/Dose Given Today/.test(t.$("main").textContent));
  // next day: dose due on Today, gear due (every 2 days from the 24th → the 26th, not yet), quarantine done
  t.setNow(T0 + DAY); t.R.refresh(); await t.click('[data-act="back"]'); await t.click('[data-act="tab"][data-t="today"]');
  let main = t.$("main").textContent;
  assert.ok(/Baytril: Day 2 Of 3, Dose Due/.test(main), main); assert.ok(/Quarantine Done/.test(main)); assert.ok(!/UVB Bulb: Replace/.test(main));
  await t.click('[data-act="dosegiven"]'); assert.strictEqual(t.toast(), "✅ Logged: Noodle Baytril Dose (Day 2 Of 3)");
  assert.ok(!/Dose Due/.test(t.$("main").textContent));
  const dose = t.R.model.logs.find((l) => l.d.type === "dose"); assert.strictEqual(dose.d.what, "Baytril"); assert.strictEqual(dose.d.doseMl, 0.2);
  await t.click('[data-act="qend"]'); assert.strictEqual(t.toast(), "✅ Noodle: Quarantine Ended"); assert.strictEqual(t.R.model.animals[0].quarantine, null);
  // day 4: the course is over; the gear is 1 day late, Replaced moves it on
  t.setNow(T0 + 3 * DAY); t.R.refresh(); t.R.render();
  main = t.$("main").textContent;
  assert.ok(!/Baytril/.test(main), "course ended"); assert.strictEqual(t.R.model.animals[0].course, null);
  assert.ok(/UVB Bulb: Overdue 1d/.test(main), main); // (R9: the button says the verb)
  await t.click('[data-act="gearrep"]'); assert.strictEqual(t.toast(), "✅ Logged: Noodle UVB Bulb Replaced");
  assert.strictEqual(t.R.model.animals[0].gearList[0].due, "2026-12-29");
  // supplies
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:supplies"]'); assert.ok(/No Supplies Yet/.test(t.$("main").textContent));
  await t.click('.appbar [data-act="supadd"]'); t.fill("u_name", "calcium with d3"); t.fill("u_exp", "2027-01-05"); await t.click('[data-act="save"]');
  assert.strictEqual(t.toast(), "✅ Added Calcium With D3");
  await t.click('.appbar [data-act="supadd"]'); t.fill("u_name", "Dubia Roaches"); await t.click('[data-act="save"]');
  await t.click('[data-act="suplevel"][data-id="dubia_roaches"][data-v="low"]'); assert.strictEqual(t.toast(), "✅ Dubia Roaches: Low");
  await t.click('[data-act="tab"][data-t="today"]'); main = t.$("main").textContent;
  assert.ok(/Dubia Roaches: Running Low/.test(main)); assert.ok(/Calcium With D3: Expires Jan 5/.test(main), main);
  await t.click('[data-act="suplevel"]'); assert.strictEqual(t.toast(), "✅ Dubia Roaches: Plenty");
  // remove: tap twice
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:supplies"]'); await t.click('[data-act="supedit"][data-id="dubia_roaches"]');
  await t.click('[data-act="delsup"]'); assert.ok(/Tap Again/.test(t.$('[data-act="delsup"]').textContent)); await t.click('[data-act="delsup"]');
  assert.strictEqual(t.toast(), "✅ Removed Dubia Roaches"); assert.strictEqual(t.R.model.supplies.length, 1);
  // backup keeps supplies; a backup from before supplies existed still restores
  const file = await t.R.db.exportBackup();
  const t2 = await boot(); t2.R.importText(file); await t2.click('[data-act="save"]'); await t2.sleep(40);
  assert.strictEqual(t2.R.model.supplies.length, 1);
  const old = JSON.parse(file); delete old.lists.supplies; const t3 = await boot(); t3.R.importText(JSON.stringify(old)); await t3.click('[data-act="save"]'); await t3.sleep(40);
  assert.strictEqual(t3.R.model.supplies.length, 0); assert.strictEqual(t3.R.model.animals.length, 1);
  // edit animal keeps the gear's last date when the name stays
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click('[data-act="animal"]'); await t.click('.appbar [data-act="editanimal"]'); await t.click('[data-act="save"]');
  assert.strictEqual(t.R.model.animals[0].gearList[0].due, "2026-12-29");
  console.log("test906 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
