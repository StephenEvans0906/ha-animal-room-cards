// test3502 (R10 finding 6, regression from the R9 caps): Hand Over Records of an animal with a father's name over 80
// characters (a hatchling made on R8 from a typed father) or an own care item named 41 to 80 characters no longer fails as a
// whole: each is cut to fit (sireName 80, own care name 40) and named under Left Out, and the animal and its entries are added.
const assert = require("assert");
const IM = require("../apps/reptile/www/rimport.js");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const file = (animal) => ({ format: "corkbark-handover", version: 1, made: "2026-12-20T10:00:00", id: "kyle", animal: { name: "Kyle", species: "Ball Python", feedDays: 7, ...animal }, log: [{ id: "1", type: "feed", date: "2026-12-10", prey: "Mouse" }] });
(async () => {
  for (const [label, animal, re, check] of [
    ["sireName 100", { sireName: "S".repeat(100) }, /Father's Name Is Longer Than 80 Characters: Cut To Fit/, (a) => a.sireName === "S".repeat(80)],
    ["own care name 50", { careOwn: [{ k: "own_perch", name: "Perch Check " + "p".repeat(38), every: 14 }], care: { own_perch: 14 } }, /Own Care Item .* Is Longer Than 40 Characters: Cut To Fit/, (a) => a.careOwn[0].name.length <= 40 && a.careOwn[0].k === "own_perch"],
  ]) {
    const h = IM.readHandover(J(file(animal)), { today: "2026-12-21" });
    assert.ok(h.ok, `${label}: ${J(h)}`);
    assert.ok(h.skipped.some((s) => re.test(s)), `${label}: Left Out names the cut: ${J(h.skipped)}`);
    const T = await boot({ "reptileroom/settings.json": J({ pro: true }) }, Date.parse("2026-12-21T19:00:00Z"));
    T.R.importText(J(file(animal))); await sleep(40);
    T.$('#sheethost [data-act="save"]').click(); await sleep(150);
    assert.ok(/✅ Added Kyle With 1 Entry/.test(T.toast()), `${label}: ${T.toast()}`);
    const kyle = T.R.db.lists.animals.map((it) => JSON.parse(it.description)).find((a) => a.name === "Kyle");
    assert.ok(kyle && check(kyle), `${label}: ${J(kyle).slice(0, 300)}`);
    assert.strictEqual(T.R.db.lists.log.length, 1, `${label}: the entry is added`);
  }
  console.log("test3502 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
