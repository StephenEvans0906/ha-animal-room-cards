// Corkbark Done For All Due in the app: Today shows "✅ Done For All: Feeding (3)" when 3 feeds are due; it opens one sheet
// with each animal checked and its usual prey / freezer count; clearing one and Log Feeds logs the rest (each with its
// prey, one freezer pull each), one toast, and one Undo takes back every entry. Care groups
// (Misting for two frogs) log Done For each the same way. Nothing checked is an error. A group of one has no button.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({});
  const { w, $, $$, click, fill, toast, R } = T;
  await T.addFeeder("Small Rats", 5);
  for (const n of ["Ada", "Bo", "Cy"]) await T.addAnimal(n, { a_feed: "7", a_acq: "2026-12-10", a_prey: "Small Rat" });
  // due from Acquired, as for animals added before the add day counted (a new add counts from the add day, test2650)
  R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); delete d.added; delete d.arrival; it.description = JSON.stringify(d); }); R.refresh(); R.render();
  // the freezer feeder on each (Edit → Freezer Feeder)
  const fz = R.model.freezer[0].id;
  for (const a of R.model.active) { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${a.id}"]`); await click(`[data-act="editanimal"][data-id="${a.id}"]`); fill("a_fz", fz); await click('[data-act="save"]'); }
  await click('[data-act="tab"][data-t="today"]');
  const btn = $('[data-act="bulk"][data-k="feed"]'); assert.ok(btn, "the button"); assert.strictEqual(btn.getAttribute("aria-label"), "Feeding: Done For All 3"); assert.strictEqual(btn.textContent, "Feeding (3)");
  assert.ok(btn.closest(".bulkbar").previousElementSibling.textContent === "Needs Doing", "under Needs Doing");
  await click(btn);
  assert.strictEqual($("#shtitle").textContent, "Feeding: 3 Due");
  const boxes = $$(".bulkrow input"); assert.strictEqual(boxes.length, 3); assert.ok(boxes.every((b) => b.checked));
  assert.ok(/Ada · Small Rat · Freezer: 5 Left/.test($(".bulkrow").textContent), $(".bulkrow").textContent);
  assert.ok(!/tick/i.test($("#sheethost").textContent));
  // every one set to Skip: an error, nothing saved (corkfix: each row is Fed / Refused / Skip)
  const before = R.model.logs.length;
  for (let i = 0; i < 3; i++) await click(`[data-act="bkout"][data-i="${i}"][data-v="skip"]`);
  await click('[data-act="save"]');
  assert.strictEqual($("#sherr").textContent, "⚠️ Nothing To Log: Every One Is Set To Skip"); assert.strictEqual(R.model.logs.length, before);
  for (const i of [0, 2]) await click(`[data-act="bkout"][data-i="${i}"][data-v="fed"]`); // Bo skipped
  await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: 2 Fed · 2 Feeders Out Of The Freezer");
  const fed = R.model.logs.slice(before).filter((l) => l.d.type === "feed");
  assert.deepStrictEqual(fed.map((l) => R.model.byId[l.d.animalId].name).join(","), "Ada,Cy"); assert.ok(fed.every((l) => l.d.prey === "Small Rat"));
  assert.strictEqual(R.model.freezer[0].count, 3);
  assert.ok(!$('[data-act="bulk"][data-k="feed"]'), "one left due: no group button");
  assert.ok($$('[data-act="quickfeed"]').length === 1);
  // one Undo takes back both feeds and both pulls
  await click("#toastact"); await sleep(30);
  assert.strictEqual(R.model.logs.length, before); assert.strictEqual(R.model.freezer[0].count, 5);
  assert.ok($('[data-act="bulk"][data-k="feed"]'));
  // care: misting for two frogs
  for (const n of ["Fern", "Moss"]) { await T.addAnimal(n, { a_care_mist: "1" }); }
  T.setNow(Date.parse("2026-12-25T15:00:00")); R.refresh(); R.render(); await click('[data-act="tab"][data-t="today"]');
  const mb = $('[data-act="bulk"][data-k="care:mist"]'); assert.ok(mb); assert.strictEqual(mb.getAttribute("aria-label"), "Misting: Done For All 2"); assert.strictEqual(mb.textContent, "Misting (2)");
  await click(mb); assert.strictEqual($("#shtitle").textContent, "Misting: 2 Due");
  await click('[data-act="save"]'); assert.strictEqual(toast(), "✅ Logged: Misting Done For 2");
  assert.ok(!$('[data-act="caredone"][data-care="mist"]'), "both done");
  const mist = R.model.logs.filter((l) => l.d.type === "care" && l.d.care === "mist");
  assert.strictEqual(mist.length, 2); assert.ok(mist.every((l) => l.d.what === "Misted"));
  console.log("test2111 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
