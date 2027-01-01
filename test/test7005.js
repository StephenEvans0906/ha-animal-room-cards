// test7005 (Stephen, Jan 1 2027, decision 8 a-c), Corkbark:
// (a) hatchlings at the Free limit stay Waiting on the clutch (unchanged); the clutch view says in one line that Pro or
//     archiving one makes room;
// (b) Log Only animals (frogs) are never in Done For All: Feeding (as today: they have no feed due);
// (c) Free: Details' Govee "Comes With Corkbark Pro" card has ✕ Hide This; once tapped it never shows again on this phone.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const NOW = Date.parse("2027-01-05T15:00:00");
(async () => {
  const t = await boot({}, NOW);
  const { w, $, click, toast, addAnimal, R } = t;
  // ---- (b) Done For All: Feeding leaves Log Only animals out ----
  await addAnimal("Kiwi", { a_species: "Blue Poison Dart Frog", a_lastfed: "2026-12-01" });
  await addAnimal("Lime", { a_species: "Blue Poison Dart Frog", a_lastfed: "2026-12-01" });
  await addAnimal("Gex", { a_species: "Leopard Gecko", a_feed: "3", a_lastfed: "2026-12-20" });
  await addAnimal("Rex", { a_species: "Leopard Gecko", a_feed: "3", a_lastfed: "2026-12-20" });
  // (Log Only, as a frog's type sets it on the form)
  for (const n of ["Kiwi", "Lime"]) { const db = w.__reptile.db; db.apply(w.ReptileLogic.update(db.forLogic(), { animal: n, changes: { group: "amphibian", feedMode: "log" } }, NOW, { tz: -420 })); await db.save(); }
  R.refresh(); R.render();
  const frogs = R.model.animals.filter((a) => /Kiwi|Lime/.test(a.name));
  assert.ok(frogs.length === 2 && frogs.every((a) => a.feedMode === "log"), `frogs are Log Only (${frogs.map((a) => a.feedMode)})`);
  const fb = (R.model.bulk || []).find((g) => g.key === "feed");
  assert.ok(fb && fb.rows.length === 2, `Done For All: Feeding for the two geckos (${JSON.stringify((R.model.bulk || []).map((g) => [g.key, g.rows.length]))})`);
  assert.ok(!fb.rows.some((r) => /Kiwi|Lime/.test((r.a && r.a.name) || r.name || "")), "no Log Only animal in it");
  // ---- (c) the Govee card, Free ----
  const gecko = R.model.animals.find((a) => a.name === "Gex");
  const details = async () => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${gecko.id}"]`); await click('[data-act="atab"][data-t="details"]'); };
  await details();
  assert.ok(/Comes with/.test($(".apage").textContent) && $('[data-act="gvhide"]'), "Free: the Govee card with ✕ Hide This");
  assert.strictEqual($('[data-act="gvhide"]').textContent.trim(), "✕ Hide This");
  await click('[data-act="gvhide"]');
  assert.ok(/^✅ Hidden: Govee Sensors Come With/.test(toast()), toast());
  await details();
  assert.ok(!$('[data-act="gvadd"]') && !/Govee Sensor/.test($(".apage").textContent), "hidden on this animal");
  const other = R.model.animals.find((a) => a.name === "Rex");
  await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${other.id}"]`); await click('[data-act="atab"][data-t="details"]');
  assert.ok(!$('[data-act="gvadd"]'), "and on every other animal, for good");
  assert.strictEqual(w.localStorage.getItem("corkbark/pref.goveeHide"), "1", "kept on this phone");
  // ---- (a) the clutch at the Free limit ----
  const src = require("fs").readFileSync(require("path").join(__dirname, "../apps/reptile/www/rbreedui.js"), "utf8");
  assert.ok(src.includes("or archiving one makes room.</div>") && /const fullNote = \(n\) => \{ if \(R\.Gate\.isPro\(\)\) return "";/.test(src), "the clutch view's note");
  // a clutch with hatchlings waiting and the Free limit reached (the breeding rig: 3 active animals, 2 more make 5)
  const { seed, entry, ANIMALS, animal } = require("./breed-rig.js");
  const CL = "app-1766000000000";
  const B = await boot(seed({ animals: ANIMALS().concat([animal("Full One", { species: "Corn Snake" }), animal("Full Two", { species: "Corn Snake" })]), log: [entry("2026-11-01 · Pumpkin · Clutch Laid · 6", { id: CL, animalId: "pumpkin", type: "clutch", date: "2026-11-01", count: 6, slugs: 1, mateId: "rex", what: "Rex", incF: 89 })] }));
  assert.ok(!B.R.Gate.canAddActive(B.R.model), `at the Free limit (${B.R.model.active.length})`);
  await B.click('[data-act="tab"][data-t="today"]');
  await B.click(B.$$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent)).querySelector('[data-act="brclutch"]'));
  await B.click('.qgrid [data-act="brhatch"]'); B.fill("b_count", "3"); B.fill("b_date", "2026-12-22"); await B.click('[data-act="save"]');
  const main = B.$("main").textContent;
  assert.ok(/3 Hatchlings Waiting/.test(main), "they stay Waiting on the clutch");
  assert.ok(/Free keeps up to 5 active animals: Corkbark Pro or archiving one makes room\./.test(main), `the clutch view says what makes room: ${main.slice(0, 400)}`);
  console.log("test7005 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
