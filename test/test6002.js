// Corkbark trust fixes, breeder side (corktrust #6 #10 #11 #19 #24 #25 and hatchlings' first feeder): Make Animals gives
// each hatchling a first feeder (a hatchling-sized freezer size when the mother eats rodents) and says so; new hatchlings
// wait for their first shed; the clutch page offers Weigh This Clutch and Log Sheds; Done For All: Weigh logs every typed
// weight in one save (a bad one refused, blank skipped, one Undo) and Shed logs the checked ones with one quality; More
// Options has both; Hets on Add Animal and Edit; list rows show morph, hets and sex; the breeding cards keep their order
// while the screen is open; a Money sale for an active animal offers Archive As Sold.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, entry, ANIMALS, animal } = require("./breed-rig.js");
const CL = "app-1766000000001";
const J = JSON.stringify;
const fz = [{ uid: "fz-1", summary: "Rat Pup", status: "needs_action", description: J({ id: "rat_pup", name: "Rat Pup", count: 20, grams: 10 }) }, { uid: "fz-2", summary: "Medium Rat", status: "needs_action", description: J({ id: "medium_rat", name: "Medium Rat", count: 20 }) }];
const animals = ANIMALS().map((it) => { const d = JSON.parse(it.description); if (d.name === "Pumpkin") { d.prey = "Medium Rat"; d.freezerItem = "medium_rat"; } return { ...it, description: J(d) }; })
  .concat([animal("Hera", { species: "Ball Python", sex: "Female", group: "snake", stage: "adult" }), animal("Zeus", { species: "Ball Python", sex: "Male", group: "snake", stage: "adult" })]);
const log = [
  entry("2026-10-01 · Pumpkin · Clutch Laid · 3", { id: CL, animalId: "pumpkin", type: "clutch", date: "2026-10-01", count: 3, mateId: "rex", what: "Rex" }),
  entry("2026-12-20 · Pumpkin · Hatched · 3", { id: "app-h1", animalId: "pumpkin", type: "hatch", clutchId: CL, date: "2026-12-20", count: 3 }),
  entry("2026-12-01 · Hera · Paired", { id: "app-p1", animalId: "hera", type: "pair", mateId: "zeus", what: "Zeus", date: "2026-12-01" }),
  entry("2026-12-03 · Ruby · Paired", { id: "app-p2", animalId: "ruby", type: "pair", what: "Gus", date: "2026-12-03" }),
];
(async () => {
  const st = seed({ animals, log }); st["reptileroom/freezer.json"] = J(fz);
  const T = await boot(st);
  const { $, $$, click, fill, toast, R } = T;
  R.db.settings.pro = true;
  // Make Animals: the first feeder
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]');
  const names0 = () => $$("main .sect").map((x) => x.textContent);
  await click($$(".trow").find((r) => r.querySelector('[data-act="brhatchlings"]')).querySelector('[data-act="brhatchlings"]'));
  await click('#sheethost [data-act="brmakeall"]');
  assert.ok(/First Feeder: Rat Pup/.test(toast()), toast());
  const kids = () => R.model.animals.filter((a) => a.clutchId === CL);
  assert.strictEqual(kids().length, 3); assert.ok(kids().every((a) => a.prey === "Rat Pup" && a.freezerItem === "rat_pup"), JSON.stringify(kids().map((a) => [a.prey, a.freezerItem])));
  assert.ok(kids().every((a) => a.status === "firstshed"), "new hatchlings wait for their first shed (#11): " + kids().map((a) => a.status));
  void names0;
  // the clutch page: Weigh This Clutch
  const cl = $$('main [data-act="brclutch"]')[0]; assert.ok(cl, "a clutch row"); await click(cl);
  const wb = $('[data-act="batch"][data-w="weight"]');
  assert.ok(wb, "Weigh This Clutch on the clutch page"); assert.strictEqual(wb.textContent, "⚖️ Weigh This Clutch");
  await click(wb);
  assert.strictEqual($("#shtitle").textContent, "Weigh: This Clutch");
  const boxes = $$("#sheethost input[id^=bw_]"); assert.strictEqual(boxes.length, 3, "only this clutch");
  boxes[0].value = "62"; boxes[2].value = "1,5";
  await click('#sheethost [data-act="save"]'); assert.ok(/^⚠️ /.test($("#sherr").textContent), "a bad box is refused");
  boxes[2].value = "58.5";
  const n0 = R.model.logs.length;
  await click('#sheethost [data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: 2 Weights");
  assert.strictEqual(R.model.logs.length, n0 + 2);
  await click("#toastact"); await sleep(30); assert.strictEqual(R.model.logs.length, n0, "one Undo");
  // Log Sheds: the clutch starts checked; one save; then the hatchlings come due
  await click('[data-act="batch"][data-w="shed"]');
  assert.strictEqual($$("#sheethost input[id^=bs_]:checked").length, 3);
  await click('[data-act="pickq"][data-v="pieces"]');
  await click('#sheethost [data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: 3 Sheds · In Pieces");
  assert.ok(kids().every((a) => a.status !== "firstshed"));
  // More Options: Done For All: Weigh / Shed (everyone)
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="mainmenu"]');
  assert.ok($('[data-act="menugo"][data-v="batch:weight"]') && $('[data-act="menugo"][data-v="batch:shed"]'));
  await click('[data-act="menugo"][data-v="batch:shed"]');
  assert.strictEqual($("#shtitle").textContent, "Shed: Done For All"); assert.strictEqual($$("#sheethost input[id^=bs_]:checked").length, 0, "nobody checked");
  await click('#sheethost [data-act="save"]'); assert.strictEqual($("#sherr").textContent, "⚠️ Nothing Picked: Check At Least One");
  await click('[data-act="close"]');
  // Hets on Add and Edit; rows show morph, hets and sex
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); assert.ok($("#a_hets"), "Hets on Add Animal");
  fill("a_name", "Iris"); fill("a_morph", "Pastel"); fill("a_hets", "het clown"); await click('[data-act="picks"][data-v="Female"]'); await click('[data-act="pickt"][data-v="snake"]'); await click('[data-act="save"]');
  const iris = R.model.animals.find((a) => a.name === "Iris"); assert.strictEqual(iris.hets, "Het Clown");
  await click('[data-act="tab"][data-t="animals"]');
  const row = $(`[data-act="animal"][data-id="${iris.id}"]`); assert.ok(/Pastel · Het Clown ♀/.test(row.textContent), row.textContent);
  await click(row); await click(`[data-act="editanimal"][data-id="${iris.id}"]`); assert.strictEqual($("#a_hets").value, "Het Clown"); fill("a_hets", "Het Clown, 50% Het Pied"); await click('[data-act="save"]');
  assert.strictEqual(R.model.byId[iris.id].hets, "Het Clown, 50% Het Pied");
  // #6 the breeding cards keep their order while open (a lock on the second pairing doesn't move it to the top)
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]');
  const pairs = () => $$('main [data-act="brlock"]').map((b) => b.dataset.id || b.dataset.dam);
  const before = pairs(); assert.strictEqual(before.length, 2, "two pairings with a Lock button: " + $("main").textContent.slice(0, 300));
  await click($$('main [data-act="brlock"]')[1]); if ($('#sheethost [data-act="save"]')) await click('#sheethost [data-act="save"]');
  assert.ok(/Lock/.test(toast()), toast());
  assert.deepStrictEqual(pairs(), before, "no jump while open");
  await click('[data-act="tab"][data-t="today"]'); await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]');
  assert.deepStrictEqual(pairs(), before.slice().reverse(), "re-sorted once left");
  // #10 a Money sale for an active animal offers Archive As Sold
  await click('[data-act="tab"][data-t="money"]'); await click('main [data-act="sale"]');
  fill("m_what", "Iris"); fill("m_price", "150"); fill("m_animal", iris.id); await click('#sheethost [data-act="save"]');
  assert.ok(/^✅ Sale Logged: Iris \$150/.test(toast()), toast()); assert.strictEqual($("#toastgo").textContent, "Archive Iris As Sold");
  await click("#toastgo"); assert.strictEqual(toast(), "✅ Iris Archived As Sold"); assert.strictEqual(R.model.byId[iris.id].archived, true);
  assert.ok(!/tick/i.test($("body").textContent));
  console.log("test6002 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
