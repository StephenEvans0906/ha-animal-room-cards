// Corkbark breeding, who the father is (test6451, Duet E4 #2, a release blocker) and her first feed after laying (E4 #5).
// Log A Clutch never picks a father by itself: with no pairing logged it starts on "Not Recorded", even with one male (of
// another species, or of hers); the keeper can still pick one. Log Pairing starts on her species' one male only, never a
// male of another species, and its list shows only her species' males. A pairing she had picks that male, as before.
// E4 #5: In Blue, then her Pre-lay Shed, then the clutch: the first offer is a week after laying, as without In Blue,
// and no "Fed While You Were Away?" card.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal, entry } = require("./breed-rig.js");
(async () => {
  // ---- a corn snake and a ball python male (the only male)
  let T = await boot(seed({ animals: [animal("Maize", { species: "Corn Snake", sex: "Female", group: "snake", stage: "adult" }), animal("Noodle", { species: "Ball Python", sex: "Male", group: "snake", stage: "adult" })] }));
  const opt = () => { const s = T.$("#b_sire"); return s.options[s.selectedIndex].textContent; };
  await T.click('[data-act="tab"][data-t="more"]'); await T.click('[data-act="more:breeding"]');
  await T.click('.appbar [data-act="brclutchnew"]');
  assert.strictEqual(T.$("#b_dam").value, "maize");
  assert.strictEqual(T.$("#b_sire").value, "", "no father picked for her");
  assert.strictEqual(opt(), "Not Recorded");
  assert.ok([...T.$("#b_sire").options].some((o) => o.textContent === "Noodle"), "she can still pick him (no male of hers: every male)");
  T.fill("b_count", "12"); await T.click('[data-act="save"]');
  const c = T.R.db.lists.log.map((it) => JSON.parse(it.description)).find((d) => d.type === "clutch");
  assert.ok(c && !c.mateId && !c.what, "saved with no father: " + JSON.stringify(c));
  await T.click('[data-act="close"]').catch(() => {});
  await T.click('[data-act="tab"][data-t="more"]'); await T.click('[data-act="more:breeding"]');
  await T.click('.appbar [data-act="brpairnew"]');
  assert.ok(!/Noodle/.test(opt()), "Log Pairing doesn't start on a ball python for a corn snake: " + opt());

  // ---- her species' one male (and a leopard gecko male): Log Pairing starts on him, Log A Clutch still doesn't
  T = await boot(seed({ animals: [animal("Pumpkin", { species: "Ball Python", sex: "Female", group: "snake", stage: "adult" }), animal("Rex", { species: "Ball Python", sex: "Male", group: "snake", stage: "adult" }), animal("Zeus", { species: "Leopard Gecko", sex: "Male", group: "lizard", stage: "adult" })] }));
  await T.click('[data-act="tab"][data-t="more"]'); await T.click('[data-act="more:breeding"]');
  await T.click('.appbar [data-act="brpairnew"]');
  assert.strictEqual(T.$("#b_sire").value, "rex");
  assert.deepStrictEqual([...T.$("#b_sire").options].map((o) => o.textContent).filter((t) => /Rex|Zeus/.test(t)), ["Rex"], "her species' males only");
  await T.click('[data-act="close"]');
  await T.click('.appbar [data-act="brclutchnew"]');
  assert.strictEqual(T.$("#b_sire").value, "", "a clutch with no pairing: Not Recorded");
  await T.click('[data-act="close"]');
  // after a pairing with Rex, the clutch starts on Rex
  await T.click('.appbar [data-act="brpairnew"]'); await T.click('[data-act="save"]');
  assert.strictEqual(T.toast(), "✅ Logged: Pumpkin Paired With Rex");
  await T.click('[data-act="tab"][data-t="more"]'); await T.click('[data-act="more:breeding"]');
  await T.click('.appbar [data-act="brclutchnew"]');
  assert.strictEqual(T.$("#b_sire").value, "rex", "the male she was paired with");

  // ---- E4 #5: Eve In Blue then Pre-lay Shed then clutch; Ada the same without In Blue
  const now = Date.parse("2026-04-20T20:00:00");
  const bp = (n) => animal(n, { species: "Ball Python", sex: "Female", group: "snake", stage: "adult", feedDays: 10, feedMode: "schedule" });
  const log = [];
  for (const id of ["eve", "ada"]) {
    log.push(entry("f", { id: `f-${id}`, animalId: id, type: "feed", date: "2026-03-01", prey: "Small Rat" }));
    log.push(entry("p", { id: `p-${id}`, animalId: id, type: "pair", date: "2026-03-02", mateId: "cosmo", what: "Cosmo" }));
    log.push(entry("s", { id: `s-${id}`, animalId: id, type: "preshed", date: "2026-03-25" }));
    log.push(entry("c", { id: `c-${id}`, animalId: id, type: "clutch", date: "2026-04-20", count: 6, mateId: "cosmo", what: "Cosmo" }));
  }
  log.push(entry("b", { id: "b-eve", animalId: "eve", type: "blue", date: "2026-03-12" }));
  log.push(entry("f", { id: "f-cosmo", animalId: "cosmo", type: "feed", date: "2026-04-10", prey: "Small Rat" })); // (only the females could come due)
  T = await boot(seed({ animals: [bp("Eve"), bp("Ada"), animal("Cosmo", { species: "Ball Python", sex: "Male", group: "snake", stage: "adult", feedDays: 60 })], log }), now);
  const A = (id) => T.R.model.byId[id];
  assert.strictEqual(A("ada").statusText, "Next Feed Apr 27");
  assert.strictEqual(A("eve").statusText, A("ada").statusText, `Eve: ${A("eve").statusText}`);
  await T.click('[data-act="tab"][data-t="today"]');
  assert.ok(!/Fed While You Were Away/.test(T.$("main").textContent), "no away card: she just laid");
  console.log("test6451: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
