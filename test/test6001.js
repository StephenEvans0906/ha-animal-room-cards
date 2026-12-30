// Corkbark trust fixes in the app (corktrust #1 #4 #5 #7 #11 #14 #21): Done For All starts an animal with no prey on Skip and
// counts on its button ("Log 2 Feeds", "+ 1 Refused" as rows change), with a Date that back-dates the feeds and says so in
// the toast, and the freezer feeder's name saved as the prey; quick Fed logs no powder; Edit Entry with Dusted off clears
// "· Calcium"; the rodent chip takes the freezer size's grams and picks the feeder; Refused and Shed are one tap with Undo
// and Add Details, and a refusal while In Blue keeps it; Fed While You Were Away? logs the picked days in one save.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({});
  const { $, $$, click, fill, toast, R, setNow } = T;
  await T.addFeeder("Rat Pups", 10);
  const fz = R.model.freezer[0].id;
  for (const n of ["Ada", "Bo"]) await T.addAnimal(n, { a_feed: "7", a_acq: "2026-12-10", a_prey: "Small Rat" });
  await T.addAnimal("Cy", { a_feed: "7", a_acq: "2026-12-10" }); // no prey
  R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); delete d.added; delete d.arrival; d.group = "snake"; if (d.name === "Bo" || it.summary === "Bo") { d.prey = ""; d.freezerItem = fz; } it.description = JSON.stringify(d); }); R.refresh(); R.render();
  const id = (n) => R.model.animals.find((a) => a.name === n).id;
  await click('[data-act="tab"][data-t="today"]');
  await click('[data-act="bulk"][data-k="feed"]');
  const on = () => $$(".bulkrow").map((r) => r.querySelector('[aria-pressed="true"]').dataset.v);
  assert.deepStrictEqual(on(), ["fed", "fed", "skip"], "no prey: Skip");
  const save = () => $('#sheethost [data-act="save"]');
  assert.strictEqual(save().textContent, "Log 2 Feeds");
  assert.strictEqual($('[data-act="bkout"][data-i="0"][data-v="fed"]').getAttribute("aria-label"), "Fed: Ada");
  await click('[data-act="bkout"][data-i="0"][data-v="refuse"]');
  assert.strictEqual(save().textContent, "Log 1 Feed + 1 Refused");
  assert.ok($("#bk_date"), "a Date row");
  fill("bk_date", "2026-12-22");
  await click(save());
  assert.strictEqual(toast(), "✅ Logged (Dec 22): 1 Fed, 1 Refused · 1 Feeder Out Of The Freezer");
  const bo = R.model.logs.filter((l) => l.d.animalId === id("Bo") && l.d.type === "feed").pop();
  assert.strictEqual(bo.d.date, "2026-12-22"); assert.strictEqual(bo.d.prey, "Rat Pups", "the feeder's name is the prey (#7)");
  // the rodent chip: the freezer's own Rat Pup grams (10 g, not 12 g) and the feeder picked
  R.db.lists.freezer.forEach((it) => { const d = JSON.parse(it.description); d.grams = 10; it.description = JSON.stringify(d); }); R.refresh(); R.render();
  await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id("Ada")}"]`);
  await click('.qgrid [data-act="log"][data-kind="feed"], .k-qmenu [data-act="log"][data-kind="feed"]');
  const chip = $('[data-act="pickrodent"][data-v="Rat Pup"]'); assert.ok(chip); assert.strictEqual(chip.dataset.g, "10"); assert.ok(/10 g/.test(chip.textContent));
  await click(chip); assert.strictEqual($("#f_preyg").value, "10"); assert.strictEqual($("#f_fz").value, fz);
  await click('[data-act="close"]');
  // #21 Refused in one tap; while In Blue it stays In Blue; Add Details opens the entry
  await click('.qgrid [data-act="quickblue"], .k-qmenu [data-act="quickblue"]');
  assert.strictEqual(R.model.byId[id("Ada")].status, "blue");
  const n0 = R.model.logs.length;
  await click('.qgrid [data-act="quickrefuse"], .k-qmenu [data-act="quickrefuse"]');
  assert.ok(/^✅ Logged: Ada Refused · Still In Blue, Feeding Paused/.test(toast()), toast());
  assert.strictEqual(R.model.logs.length, n0 + 1); assert.strictEqual(R.model.byId[id("Ada")].status, "blue", "#2: a refusal keeps In Blue");
  assert.strictEqual($("#toastgo").textContent, "Add Details");
  await click("#toastgo"); assert.strictEqual($("#shtitle").textContent, "Edit Ada · Refused"); await click('[data-act="close"]');
  // Shed in one tap ends the blue, with Undo
  await click('.qgrid [data-act="quickshed"], .k-qmenu [data-act="quickshed"]');
  assert.strictEqual(toast(), "✅ Logged: Ada Shed · Complete (One Piece)");
  assert.notStrictEqual(R.model.byId[id("Ada")].status, "blue");
  await click("#toastact"); await sleep(30); assert.strictEqual(R.model.byId[id("Ada")].status, "blue", "Undo");
  // #4 / #5 a leopard gecko: Fed With… Calcium, then quick Fed logs no powder; Edit Entry Dusted off clears "· Calcium"
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", "Pancake"); fill("a_species", "Leopard Gecko"); fill("a_prey", "Mealworms"); await click('[data-act="pickt"][data-v="lizard"]'); await click('[data-act="save"]');
  await click(`[data-act="animal"][data-id="${id("Pancake")}"]`);
  await click('.qgrid [data-act="log"][data-kind="feed"], .k-qmenu [data-act="log"][data-kind="feed"]');
  await click('[data-act="pickdust"][data-v="cal"]'); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Pancake Fed · Calcium");
  await click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]');
  assert.strictEqual(toast(), "✅ Logged: Pancake Fed"); const pl = R.model.logs.filter((l) => l.d.animalId === id("Pancake")).pop(); assert.strictEqual(pl.d.dust, undefined);
  const cal = R.model.logs.find((l) => l.d.animalId === id("Pancake") && l.d.dust === "cal");
  await click('[data-act="atab"][data-t="history"]'); await click(`[data-act="editlog"][data-uid="${cal.uid}"]`);
  $("#e_dust").checked = false; await click('[data-act="save"]');
  const after = R.model.logs.find((l) => l.uid === cal.uid); assert.strictEqual(after.d.dust, undefined); assert.notStrictEqual(after.d.dusted, true);
  assert.ok(!/· Calcium/.test($("main").textContent), "the row lost · Calcium");
  // #14 Fed While You Were Away?: Cy is a week overdue; pick days, one save
  setNow(Date.parse("2027-01-02T15:00:00")); R.refresh(); R.render(); await click('[data-act="tab"][data-t="today"]');
  assert.ok($('[data-act="catchup"]'), "the offer on Today"); assert.ok(/Fed While You Were Away\?/.test($("main").textContent));
  await click('[data-act="catchup"]'); assert.strictEqual($("#shtitle").textContent, "Fed While You Were Away?");
  const cards = $$(".cuanimal"); assert.ok(cards.length >= 1);
  const cy = cards.find((c) => c.dataset.id === id("Cy")); const boxes = [...cy.querySelectorAll("input")];
  boxes.forEach((b) => { b.checked = false; }); boxes[0].checked = true; boxes[1].checked = true;
  cards.filter((c) => c !== cy).forEach((c) => c.querySelectorAll("input").forEach((b) => { b.checked = false; }));
  const before = R.model.logs.length;
  await click('#sheethost [data-act="save"]');
  assert.ok(/^✅ Logged: 2 Feeds While You Were Away \(/.test(toast()), toast());
  assert.strictEqual(R.model.logs.filter((l) => l.d.type === "feed").length - R.model.logs.slice(0, before).filter((l) => l.d.type === "feed").length, 2);
  await click("#toastact"); await sleep(30); assert.strictEqual(R.model.logs.length, before, "one Undo");
  await click('[data-act="catchupno"]'); assert.ok(!$('[data-act="catchup"]'), "Not Now hides it today");
  assert.ok(!/tick/i.test($("main").textContent));
  console.log("test6001 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
