// Corkbark review fixes (corkfix), breeding (test5720): the clutch form says it is checking the care guide (never "no
// incubation time") until the guide has loaded, then shows the guide's hatch window; Log Pairing offers males of her
// species first and is titled by what happened; Hatched's toast has Add Hatchlings and Today lists the hatchlings waiting;
// the hatchlings sheet starts Morph empty (the parents' morphs named and offered), has Sex and Hets per baby, and each
// baby gets the guide's hatchling feeding (every 6 days for a ball python, prey 10–15%), not the mother's adult schedule.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, entry, animal } = require("./breed-rig.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
const CL = "app-1766000000001";
(async () => {
  let release = null;
  const animals = [
    animal("Duchess", { species: "Ball Python", guide: "ball-python", sex: "Female", morph: "Mojave", hets: "Het Clown", group: "snake", stage: "adult", feedDays: 14 }),
    animal("Rex", { species: "Ball Python", guide: "ball-python", sex: "Male", morph: "Pastel", group: "snake", stage: "adult", feedDays: 14 }),
    animal("Zeus", { species: "Leopard Gecko", sex: "Male", group: "lizard", stage: "adult" }),
  ];
  const log = [entry("2026-10-28 · Duchess · Clutch Laid · 6", { id: CL, animalId: "duchess", type: "clutch", date: "2026-10-28", count: 6, mateId: "rex", what: "Rex", incF: 89 })];
  const T = await boot(seed({ animals, log, settings: { pro: true } }), undefined, (w) => {
    // the guide arrives only when the test lets it (a slow phone)
    w.__guideLoader = () => new Promise((res) => { release = () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); res(); }; });
  });
  const { $, $$, click, fill, toast, R } = T;
  const title = () => $("#shtitle") && $("#shtitle").textContent, sheet = () => $("#sheethost").textContent;
  // ---- Log A Clutch before the guide has loaded: "Checking", never "no incubation time"; typed values kept after
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]');
  await click('.appbar [data-act="brclutchnew"]');
  for (let i = 0; i < 20 && !release; i++) await sleep(20);
  assert.ok(/Checking the care guide for Ball Python/.test(sheet()), sheet());
  assert.ok(!/no incubation time/.test(sheet()));
  fill("b_count", "7");
  release(); await sleep(80);
  assert.ok(/From the care guide/.test(sheet()) && /55–60 Days/.test(sheet()), sheet());
  assert.strictEqual($("#b_count").value, "7", "what was typed is kept");
  await click('[data-act="close"]');
  // ---- Log Pairing: her species' males only, and titled by what happened
  await click('.appbar [data-act="brpairnew"]');
  assert.deepStrictEqual([...$("#b_sire").options].map((o) => o.textContent).filter((t) => /Rex|Zeus/.test(t)), ["Rex"], "no leopard gecko for a ball python");
  await click('[data-act="brpk"][data-v="ovul"]'); assert.strictEqual(title(), "Log Ovulation");
  await click('[data-act="brpk"][data-v="preshed"]'); assert.strictEqual(title(), "Log Pre-lay Shed");
  await click('[data-act="close"]');
  // ---- Hatched from Today: the toast offers Add Hatchlings
  await click('[data-act="tab"][data-t="today"]');
  await click('[data-act="brhatch"]'); fill("b_count", "3"); await click('[data-act="save"]');
  assert.ok(/3 Hatched From Duchess's Clutch/.test(toast()), toast());
  assert.ok(!$("#toastgo").classList.contains("hidden") && $("#toastgo").textContent === "Add Hatchlings");
  assert.ok(/Hatchlings Waiting/.test($("main").textContent) && $('main [data-act="brhatchlings"]'), "Today lists them");
  await click("#toastgo");
  assert.strictEqual(title(), "Hatchlings: Duchess × Rex");
  assert.deepStrictEqual($$('#sheethost input[id^="b_m"]').map((i) => i.value), ["", "", ""], "Morph starts empty");
  assert.ok(/Parents' morphs: Duchess: Mojave Het Clown · Rex: Pastel/.test(sheet()), sheet());
  assert.deepStrictEqual($$("#brmorphs option").map((o) => o.value), ["Normal", "Mojave", "Pastel"]);
  assert.ok(/every 6 days, prey 10–15% of body weight/.test(sheet()), sheet());
  $("#b_x0").value = "Female"; fill("b_h0", "50% possible het clown"); fill("b_m0", "pastel mojave");
  await click('#sheethost [data-act="brmakeall"]');
  assert.ok(/Added 3 Hatchlings/.test(toast()), toast());
  const kids = R.model.animals.filter((a) => a.clutchId === CL);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(kids.map((a) => [a.morph || "", a.sex || "", a.hets || "", a.feedDays]))), [["Pastel Mojave", "Female", "50% Possible Het Clown", 6], ["", "", "50% Possible Het Clown", 6], ["", "", "50% Possible Het Clown", 6]]); // (Pro: Hets start from the pairing, Duet E18 #4)
  assert.deepStrictEqual(JSON.parse(JSON.stringify(kids[0].preyPct)), [10, 15]);
  console.log("test5720 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
