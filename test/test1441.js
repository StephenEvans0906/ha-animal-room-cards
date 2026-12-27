// UVB bulbs in the app (test1441): Add A Bulb (UVB: Type, Brand, Strength chips, Went In, Replace After prefilled from
// the type and following it until changed; Heat: Name, Last Changed), a UVB Gear item moves over, Bulb Changed with
// Undo, Edit keeps the id, Remove (tap twice) with Undo, input checks, Today's Soon row, Title Case labels.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const lbl = (el) => (el.getAttribute("aria-label") || el.textContent).replace(/\(Optional\)/g, "").trim();
const titleCaseOk = (s) => s.split(/\s+/).filter((w) => /^[a-z]/.test(w) && !/^(g|oz|mL|lb|of|in|to|and|or|a|the|for|on|by|with|from|at)$/.test(w)).length === 0;
(async () => {
  const now = Date.parse("2026-12-24T15:00:00");
  const store = {
    "reptileroom/animals.json": JSON.stringify([{ uid: "a1", summary: "Noodle", description: JSON.stringify({ id: "noodle", species: "Bearded Dragon", feedDays: 7, enclosure: "Viv 1", gear: [{ name: "UVB Bulb", every: 180 }, { name: "Water Bowl", every: 30 }] }) }]),
    "reptileroom/log.json": JSON.stringify([{ uid: "l1", summary: "g", description: JSON.stringify({ id: "app-1", animalId: "noodle", type: "gear", what: "UVB Bulb", date: "2026-07-01", sortKey: Date.parse("2026-07-01T12:00:00Z"), ts: 1 }) }]),
  };
  const r = await boot(store, now);
  const { $, $$, click, fill, toast, R } = r;
  const rec = () => JSON.parse(R.db.lists.animals[0].description);
  await click('[data-act="animal"][data-id="noodle"]');
  await click('[data-act="atab"][data-t="details"]');
  await click('[data-act="bulbadd"]');
  // the sheet: Kind, Type, Strength chips; Went In from the old Gear item; Replace After 12 (T5 HO)
  assert.ok($('[data-act="pickbk"][data-v="uvb"][aria-pressed="true"]') && $('[data-act="pickbt"][data-v="t5"][aria-pressed="true"]'));
  assert.strictEqual($("#b_date").value, "2026-07-01", "Went In from the Gear item's last date");
  assert.strictEqual($("#b_mon").value, "12");
  assert.ok(/Typical manufacturer guidance for T5 HO bulbs: about 12 months/.test($("#b_hint").textContent) && /"UVB Bulb" moves here/.test($("#b_hint").textContent));
  const labels = $$("#sheethost button, #sheethost label, #sheethost h2").map(lbl).filter(Boolean);
  labels.forEach((t) => assert.ok(titleCaseOk(t), "Title Case: " + t));
  // typed text survives a Type switch; Replace After follows the type until changed
  fill("b_brand", "zoo med"); fill("b_str", "10");
  await click('[data-act="pickbt"][data-v="t8"]');
  assert.strictEqual($("#b_brand").value, "zoo med"); assert.strictEqual($("#b_str").value, "10"); assert.strictEqual($("#b_mon").value, "6");
  fill("b_mon", "8");
  await click('[data-act="pickbt"][data-v="compact"]');
  assert.strictEqual($("#b_mon").value, "8", "a changed Replace After stays");
  fill("b_mon", "6");
  await click('[data-act="pickstr"][data-v="12%"]');
  assert.strictEqual($("#b_str").value, "12%");
  // checks: a future date, Replace After out of range
  fill("b_date", "2027-01-05"); await click('[data-act="save"]');
  assert.ok(/Future/.test($("#sherr").textContent));
  fill("b_date", "2026-07-01"); fill("b_mon", "0"); await click('[data-act="save"]');
  assert.ok(/Replace After/.test($("#sherr").textContent));
  fill("b_mon", "6"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Added: Noodle Zoo Med Compact 12% UVB · Replace By Jan 1, 2027 (Moved From Gear)");
  let a = rec();
  assert.strictEqual(a.bulbs.length, 1); assert.strictEqual(a.bulbs[0].type, "compact"); assert.strictEqual(a.bulbs[0].brand, "Zoo Med"); assert.strictEqual(a.bulbs[0].strength, "12%"); assert.strictEqual(a.bulbs[0].months, undefined, "typical months aren't stored");
  assert.deepStrictEqual(a.gear.map((g) => g.name), ["Water Bowl"], "the UVB Gear item moved");
  const bid = a.bulbs[0].id;
  // the overview row and Today's Soon row (Jan 1 is 8 days away)
  await click('[data-act="atab"][data-t="overview"]');
  assert.ok(/Zoo Med Compact 12% UVB/.test($("main").textContent) && /Due In 8dWent In Jul 1 · Replace By Jan 1, 2027/.test($("main").textContent) /* (R7 #28: the due line leads) */, $("main").textContent);
  await click('[data-act="tab"][data-t="today"]');
  assert.ok(/Zoo Med Compact 12% UVB: Replace By Jan 1, 2027 \(In 8 Days\)/.test($("main").textContent));
  // Bulb Changed from Today, with Undo
  await click(`[data-act="bulbchg"][data-b="${bid}"]`);
  assert.strictEqual(toast(), "✅ Logged: Noodle Zoo Med Compact 12% UVB Changed · Replace By Jun 24, 2027");
  assert.ok(!/Replace By Jan 1/.test($("main").textContent), "the Soon row is gone");
  const logged = R.db.lists.log.map((l) => JSON.parse(l.description)).find((d) => d.type === "bulb");
  assert.strictEqual(logged.bulb, bid); assert.strictEqual(logged.date, "2026-12-24"); assert.ok(/^app-/.test(logged.id));
  await click("#toastact");
  assert.strictEqual(toast(), "↩️ Undone");
  assert.ok(!R.db.lists.log.some((l) => JSON.parse(l.description).type === "bulb"));
  assert.ok(/Replace By Jan 1/.test($("main").textContent), "back after Undo");
  // a double tap logs once
  await r.sleep(500); const btn = $(`[data-act="bulbchg"][data-b="${bid}"]`); r.w.__trustTaps = true;
  btn.dispatchEvent(new r.w.MouseEvent("click", { bubbles: true })); await r.sleep(20);
  const b2 = $(`[data-act="bulbchg"][data-b="${bid}"]`); if (b2) b2.dispatchEvent(new r.w.MouseEvent("click", { bubbles: true })); await r.sleep(30);
  assert.strictEqual(R.db.lists.log.filter((l) => JSON.parse(l.description).type === "bulb").length, 1, "one entry for a double tap");
  r.w.__trustTaps = false;
  await click("#toastact");
  // History shows it as Bulb Changed while it's there; Edit keeps the id
  await click('[data-act="animal"][data-id="noodle"]');
  await click(`[data-act="bulbedit"][data-b="${bid}"]`);
  assert.ok(!$('[data-act="pickbk"]'), "an existing bulb keeps its kind");
  fill("b_mon", "9"); await click('[data-act="save"]');
  assert.ok(/^✅ Saved: Noodle Zoo Med Compact 12% UVB · Replace By Apr 1, 2027$/.test(toast()), toast());
  a = rec(); assert.strictEqual(a.bulbs[0].id, bid); assert.strictEqual(a.bulbs[0].months, 9);
  // a heat bulb
  await click('[data-act="bulbadd"]');
  await click('[data-act="pickbk"][data-v="heat"]');
  assert.ok($("#b_name") && !$("#b_mon"));
  await click('[data-act="save"]'); assert.ok(/Name/.test($("#sherr").textContent));
  fill("b_name", "basking bulb"); fill("b_date", "2026-12-01"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Added: Noodle Basking Bulb");
  assert.ok(/Basking Bulb.*Last Changed Dec 1/.test($("main").textContent));
  // remove: tap twice, Undo brings it back
  const hid = rec().bulbs[1].id;
  await click(`[data-act="bulbedit"][data-b="${hid}"]`);
  await click('[data-act="delbulb"]'); assert.strictEqual($('[data-act="delbulb"]').textContent, "Tap Again To Remove");
  await click('[data-act="delbulb"]');
  assert.strictEqual(toast(), "✅ Removed: Noodle Basking Bulb"); assert.strictEqual(rec().bulbs.length, 1);
  await click("#toastact"); assert.strictEqual(rec().bulbs.length, 2);
  // the Vet Sheet and Details name the bulbs; History labels the entry
  await click(`[data-act="bulbchg"][data-b="${bid}"]`);
  await click('[data-act="atab"][data-t="history"]');
  assert.ok(/Bulb Changed · Zoo Med Compact 12% UVB/.test($("main").textContent));
  await click('[data-act="atab"][data-t="details"]');
  assert.ok(/BulbsZoo Med Compact 12% UVB, Basking Bulb/.test($("main").textContent));
  console.log("test1441 ok: bulbs in the app (add, gear move, Bulb Changed + Undo, edit, heat, remove + Undo)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
