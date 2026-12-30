// Corkbark breeding: hatchlings → animals (test1432). Hatched (its checks: no more than are still incubating, not before
// the clutch was laid) → the clutch page's "N Hatchlings Waiting" → Make Animals: one "Hatchling #N" row each (names
// editable, morph from the mother), Add one (the sheet stays with the rest, typed names kept) or Add All; each new animal
// gets the parents, the hatch date as its birthday, the mother's species, guide link, type and targets, Hatchling stage;
// Undo takes the whole batch back. The free limit (5 active animals): eggs never count, hatchlings count once added;
// Add All adds as many as fit and says the rest are waiting for Corkbark Pro; with no room it says so and opens the Pro
// sheet; Pro adds them all. A name already used is refused; the numbers skip names already taken.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, entry, ANIMALS, animal } = require("./breed-rig.js");
const CL = "app-1766000000000";
const log = [
  entry("2026-11-01 · Pumpkin · Clutch Laid · 6", { id: CL, animalId: "pumpkin", type: "clutch", date: "2026-11-01", count: 6, slugs: 1, mateId: "rex", what: "Rex", incF: 89 }),
];
(async () => {
  // one more animal named like a hatchling, so numbering skips it
  const T = await boot(seed({ animals: ANIMALS().concat([animal("Hatchling #2", { species: "Corn Snake", archived: true })]), log }));
  const { w, $, $$, click, fill, toast, R } = T;
  const D = w.document;
  const title = () => $("#shtitle") && $("#shtitle").textContent, err = () => $("#sherr").textContent, sheet = () => $("#sheethost").textContent;
  const undoable = () => !$("#toastact").classList.contains("hidden");
  const undo = async () => { $("#toastact").click(); await sleep(40); };
  const kids = () => [...R.model.animals].filter((a) => a.clutchId === CL);
  assert.strictEqual(R.model.active.length, 3, "3 active animals; the eggs don't count");
  assert.ok(R.Gate.canAddActive(R.model));
  // ---- the clutch page → Hatched
  await click('[data-act="tab"][data-t="today"]');
  const row = () => $$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent));
  assert.ok(/Incubating: Day 54/.test(row().textContent), "no expected date, no guide data: the day count: " + row().textContent);
  await click(row().querySelector('[data-act="brclutch"]'));
  assert.ok(/Typical Range Unknown/.test($("main").textContent) && /Expected HatchNot Set/.test($("main").textContent));
  await click('.qgrid [data-act="brhatch"]');
  assert.strictEqual(title(), "Hatched: Pumpkin's Clutch"); assert.strictEqual($("#b_count").value, "5", "starts at the eggs still in");
  fill("b_count", "6"); await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ How Many Hatched: Only 5 Eggs Are Still Incubating");
  fill("b_count", "4"); fill("b_date", "2026-10-30"); await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Date: Can't Be Before The Clutch Was Laid (Nov 1)");
  fill("b_date", "2026-12-22"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: 4 Hatched From Pumpkin's Clutch · 1 Egg Still Incubating"); assert.ok(undoable());
  assert.ok(/4 Hatchlings Waiting/.test($("main").textContent), $("main").textContent);
  // ---- Make Animals: the rows
  await click('[data-act="brhatchlings"]');
  assert.strictEqual(title(), "Hatchlings: Pumpkin × Rex");
  assert.ok(/added with Ball Python, Pumpkin as mother, Rex as father and Dec 22 as its hatch day/.test(sheet()), sheet());
  assert.ok(/Free keeps up to 5 active animals: room for 2 more\. Corkbark Pro removes the limit\./.test(sheet()), sheet());
  const names = () => $$('#sheethost [id^="b_n"]').map((i) => i.value);
  assert.deepStrictEqual(names(), ["Hatchling #1", "Hatchling #3", "Hatchling #4", "Hatchling #5"], "Hatchling #2 is taken (archived): skipped");
  assert.deepStrictEqual($$('#sheethost [id^="b_m"]').map((i) => i.value), ["", "", "", ""], "Morph starts empty (corkfix: a baby isn't the mother's morph)");
  // ---- Add one, renamed: the sheet stays with the rest, names typed for them kept
  fill("b_n0", "sunny"); fill("b_m0", "pastel het clown"); fill("b_n2", "Biscuit");
  await click('#sheethost [data-act="brmake"][data-i="0"]');
  assert.strictEqual(toast(), "✅ Added Sunny · 3 Still Waiting"); assert.ok(undoable());
  let a = R.model.animals.find((x) => x.name === "Sunny");
  assert.deepStrictEqual([a.species, a.morph, a.dam, a.sire, a.clutchId, a.hatched, a.acquired, a.stage, a.group, a.sex, a.lineage, a.source, a.hatchNo, a.archived], ["Ball Python", "Pastel Het Clown", "pumpkin", "rex", CL, "2026-12-22", "2026-12-22", "baby", "snake", "", "Pumpkin × Rex", "Own Breeding", 1, false]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.tgt)), { tDay: [78, 88] }, "the mother's targets");
  assert.strictEqual(title(), "Hatchlings: Pumpkin × Rex", "the sheet stays open");
  assert.deepStrictEqual(names(), ["Hatchling #3", "Biscuit", "Hatchling #5"], "the rest, with the typed name kept");
  // a name already used is refused
  fill("b_n0", "rex"); await click('#sheethost [data-act="brmakeall"]'); assert.strictEqual(err(), "⚠️ Name: Rex Already Exists");
  fill("b_n0", "Biscuit"); await click('#sheethost [data-act="brmakeall"]'); assert.strictEqual(err(), "⚠️ Name: Biscuit Is Used Twice");
  fill("b_n0", "Hatchling #3");
  // ---- Add All with room for one more: one is added, the rest wait for Pro
  await click('#sheethost [data-act="brmakeall"]');
  assert.strictEqual(toast(), "✅ Added Hatchling #3 · Free Keeps Up To 5 Active Animals: 2 Still Waiting For Corkbark Pro");
  assert.deepStrictEqual(kids().map((x) => x.name), ["Sunny", "Hatchling #3"]);
  assert.strictEqual(R.model.active.length, 5);
  // Undo takes that one back
  await undo(); assert.deepStrictEqual(kids().map((x) => x.name), ["Sunny"]);
  await click('[data-act="brhatchlings"]');
  await click('#sheethost [data-act="brmakeall"]');
  assert.deepStrictEqual(kids().map((x) => x.name), ["Sunny", "Hatchling #3"]);
  // ---- no room: it says so and opens the Pro sheet; nothing added
  assert.ok(/2 Hatchlings Waiting/.test($("main").textContent));
  await click('[data-act="brhatchlings"]');
  assert.ok(/Free keeps up to 5 active animals and you have 5\./.test(sheet()), sheet());
  await click('#sheethost [data-act="brmake"][data-i="0"]');
  assert.strictEqual(toast(), "⚠️ Free Keeps Up To 5 Active Animals: Get Corkbark Pro Or Archive One To Add Hatchling #4");
  assert.strictEqual(title(), "Corkbark Pro", "the Pro sheet");
  assert.strictEqual(kids().length, 2);
  // the Add An Animal button agrees
  await click('[data-act="close"]');
  // ---- Pro: the rest in one go, one Undo for the batch
  R.db.settings.pro = true; // (a test build's Unlock switch; the rig has no build.json)
  await click('[data-act="tab"][data-t="more"]');
  assert.ok(R.Gate.isPro());
  await click('[data-act="more:breeding"]');
  assert.ok(/Hatchlings Waiting/.test($("main").textContent));
  await click($$(".trow").find((r) => /Pumpkin × Rex/.test(r.textContent) && r.querySelector('[data-act="brhatchlings"]')).querySelector('[data-act="brhatchlings"]'));
  assert.ok(!/Free keeps/.test(sheet()), "no limit line with Pro");
  await click('#sheethost [data-act="brmakeall"]');
  assert.strictEqual(toast(), "✅ Added 2 Hatchlings From Pumpkin's Clutch"); assert.ok(undoable());
  assert.deepStrictEqual(kids().map((x) => [x.name, x.hatchNo]), [["Sunny", 1], ["Hatchling #3", 2], ["Hatchling #4", 3], ["Hatchling #5", 4]]);
  await undo(); assert.strictEqual(kids().length, 2, "one Undo takes the whole batch back");
  await click('[data-act="brhatchlings"]'); await click('#sheethost [data-act="brmakeall"]');
  assert.strictEqual(kids().length, 4);
  // ---- every hatchling now an animal: the page lists them, the sheet says so
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]');
  assert.ok(!/Hatchlings Waiting/.test($("main").textContent));
  await click($$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent)).querySelector('[data-act="brclutch"]'));
  const m = $("main").textContent;
  assert.ok(/HatchlingsSunnyBall Python · Pastel Het Clown/.test(m) && !/Waiting/.test(m), m);
  // a hatchling's page: where it came from, and it's fed like a hatchling
  await click($$(".trow").find((r) => /^Sunny/.test(r.textContent)).querySelector('[data-act="animal"]'));
  assert.strictEqual($("#ptitle").textContent, "Sunny");
  await click('[data-act="atab"][data-t="details"]');
  const det = $("main").textContent;
  assert.ok(/HatchedDec 22, 2026/.test(det) && /MotherPumpkin/.test(det) && /FatherRex/.test(det) && /Life StageHatchling/.test(det) && /Breeder \/ SourceOwn Breeding/.test(det), det);
  // ---- editing the Hatched entry can't go below the hatchlings already added
  await click('[data-act="tab"][data-t="log"]');
  await click($$(".lrow").find((r) => /Hatched/.test(r.textContent)).querySelector('[data-act="editlog"]'));
  assert.strictEqual(title(), "Edit Hatch");
  fill("b_count", "3"); await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ How Many Hatched: 4 Hatchlings Already Added As Animals");
  fill("b_count", "5"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Saved: 5 Hatched From Pumpkin's Clutch");
  const c = R.model && JSON.parse(R.db.lists.log.find((x) => JSON.parse(x.description).type === "hatch").description);
  assert.strictEqual(c.count, 5);
  console.log("test1432 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
