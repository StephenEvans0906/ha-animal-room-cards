// Corkbark breeding: live-bearers (test1433). A boa's Log A Clutch starts on Live Birth (a ball python's on Eggs; either
// can be switched, keeping what's typed): Born Alive, Stillborn and Slugs instead of eggs and an incubator, no countdown;
// the litter's page ("Bo's Litter": Born Alive, Stillborn, Slugs, the born-alive rate); its neonates become animals with
// the birth date as their birthday; editing can't go below the neonates already added; the season counts the litter.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, ANIMALS, animal } = require("./breed-rig.js");
(async () => {
  const T = await boot(seed({ animals: ANIMALS().concat([animal("Bo", { species: "Boa Constrictor", sex: "Female", group: "snake", morph: "Hypo" }), animal("Big Al", { species: "Boa Constrictor", sex: "Male", group: "snake" })]), settings: { pro: true } }));
  const { w, $, $$, click, fill, toast, R } = T;
  const D = w.document;
  const title = () => $("#shtitle") && $("#shtitle").textContent, err = () => $("#sherr").textContent, sheet = () => $("#sheethost").textContent;
  const change = async (id, v) => { const el = D.getElementById(id); el.value = v; el.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(30); };
  const logs = () => [...R.db.lists.log].map((x) => JSON.parse(x.description));
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]');
  await click('.appbar [data-act="brclutchnew"]');
  assert.strictEqual($("#b_dam").value, "pumpkin");
  assert.strictEqual($('[data-act="brkind"][data-v="eggs"]').getAttribute("aria-pressed"), "true");
  fill("b_count", "7");
  // the mother changes to the boa: Live Birth, Big Al and Rex offered as father, nothing picked (two males)
  await change("b_dam", "bo");
  assert.strictEqual(title(), "Log A Birth");
  assert.strictEqual($('[data-act="brkind"][data-v="birth"]').getAttribute("aria-pressed"), "true", "a boa gives birth");
  assert.strictEqual($("#b_sire").value, "", "two males: none picked for her");
  assert.ok(!$("#b_incf") && !$("#b_good") && !/Expected Hatch/.test(sheet()), "no incubator, good eggs or expected date");
  assert.deepStrictEqual($$('#sheethost label').map((l) => l.firstChild.textContent.trim()).filter((t) => /Born|Stillborn|Slugs/.test(t)), ["Born", "Born Alive", "Stillborn", "Slugs / Infertile"]);
  assert.strictEqual($("#b_count").value, "7", "what was typed is kept");
  // switched to Eggs and back: still kept
  await click('[data-act="brkind"][data-v="eggs"]'); assert.ok($("#b_incf") && $("#b_count").value === "7" && title() === "Log A Clutch");
  await click('[data-act="brkind"][data-v="birth"]'); assert.ok(!$("#b_incf") && $("#b_count").value === "7");
  // the checks
  fill("b_count", ""); await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Born Alive: Enter A Number");
  fill("b_count", "0"); await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Born Alive: Enter How Many");
  fill("b_count", "12"); fill("b_still", "1"); fill("b_slugs", "2"); fill("b_date", "2026-12-20");
  await change("b_sire", D.querySelector('#b_sire option[value="big_al"]') ? "big_al" : "");
  await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Bo Live Birth · 12 Born Alive");
  const b = logs().find((l) => l.type === "birth");
  assert.deepStrictEqual([b.animalId, b.count, b.still, b.slugs, b.mateId, b.what, b.date, b.incF, b.good], ["bo", 12, 1, 2, "big_al", "Big Al", "2026-12-20", undefined, undefined]);
  // ---- the litter's page
  assert.strictEqual($("#ptitle").textContent, "Bo's Litter");
  assert.strictEqual($(".status").textContent, "Born Dec 20: 12 Alive");
  const kv = () => { const s = $$(".apage .kv span").map((e) => e.textContent); const o = {}; for (let i = 0; i < s.length; i += 2) o[s[i]] = s[i + 1]; return o; };
  let k = kv();
  assert.deepStrictEqual([k.Born, k.Mother, k.Father, k["Born Alive"], k.Stillborn, k["Slugs / Infertile"], k["Born Alive Rate"]], ["Dec 20, 2026", "Bo", "Big Al", "12", "1", "2", "80% (12 Of 15)"], JSON.stringify(k));
  assert.ok(!$(".apage .qgrid"), "no Candled / Egg Loss / Hatched for a birth");
  assert.ok(/12 Neonates Waiting/.test($("main").textContent));
  // not on Today's Incubating
  await click('[data-act="tab"][data-t="today"]'); assert.ok(!/Incubating/.test($("main").textContent));
  // ---- the neonates become animals, the birth date their birthday
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]');
  assert.ok(/Hatchlings Waiting/.test($("main").textContent) && /🐍 Bo × Big Al · 12 Born Alive/.test($("main").textContent), $("main").textContent);
  await click('[data-act="brhatchlings"]');
  assert.strictEqual(title(), "Neonates: Bo × Big Al");
  assert.ok(/Dec 20 as its birthday/.test(sheet()), sheet());
  assert.strictEqual($$('#sheethost [id^="b_n"]').length, 12);
  assert.deepStrictEqual($$('#sheethost [id^="b_m"]').map((i) => i.value)[0], "", "Morph starts empty (corkfix)");
  for (let i = 0; i < 3; i++) await click('#sheethost [data-act="brmake"][data-i="0"]');
  assert.strictEqual(toast(), "✅ Added Hatchling #3 · 9 Still Waiting");
  const kids = [...R.model.animals].filter((a) => a.clutchId === b.id);
  assert.deepStrictEqual(kids.map((a) => [a.name, a.hatched, a.acquired, a.species, a.morph, a.dam, a.sire, a.stage]), [1, 2, 3].map((i) => [`Hatchling #${i}`, "2026-12-20", "2026-12-20", "Boa Constrictor", "", "bo", "big_al", "baby"]));
  await click('[data-act="close"]');
  // ---- editing the birth can't go below the neonates added
  await click($$(".trow").find((r) => /🐍 Bo × Big Al/.test(r.textContent)).querySelector('[data-act="brclutch"]'));
  await click('.appbar [data-act="bredit"]');
  assert.strictEqual(title(), "Edit Birth"); assert.strictEqual($("#b_count").value, "12");
  fill("b_count", "2"); await click('[data-act="save"]'); assert.strictEqual(err(), "⚠️ Born Alive: 3 Neonates Already Added As Animals");
  fill("b_count", "11"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Saved: Bo's Litter · 11 Born Alive");
  k = kv(); assert.strictEqual(k["Born Alive Rate"], "79% (11 Of 14)");
  // ---- the season counts the litter
  await click('[data-act="back"]');
  assert.ok(/This Season \(2026\)Hatch Rate 79%1 Clutch · 1 Female · 14 Eggs · 12 Good · 2 Slugs · 11 Hatched Or Born · 1 Lost/.test($("main").textContent), $("main").textContent);
  console.log("test1433 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
