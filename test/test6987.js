// test6987 (Corkbark, Duet E18 #4 #6 #9 #11 #3 #5): the breeding and genetics screens.
// #11 the clutch page has 🧬 Odds for its parents (Free: the Pro screen; Pro: both parents filled in).
// #9 a leopard gecko clutch says incubation temperature decides the sex; a ball python clutch doesn't.
// #4 Make Animals: on Pro each Hets box starts with what the pairing makes likely ("66% Possible Het Clown") and the sheet
// says so; on Free the sheet says hets aren't filled in.
// #6 two Tangerine geckos: the parent cards and the results say Tangerine is line-bred with no fixed odds, the hint no
// longer promises Edit Genes can add a gene, and "No genes picked yet" isn't shown once both parents are picked.
// #3 / #5 Edit Genes keeps a share the menu doesn't list ("33% Possible Het") and offers Champagne no two copies.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
const { seed, entry, animal } = require("./breed-rig.js");
const CL = "app-1766000000000", CL2 = "app-1766000000100";
const animals = [
  animal("Pumpkin", { species: "Ball Python", sex: "Female", morph: "Pastel", hets: "Clown", group: "snake", stage: "adult", guide: "ball-python" }),
  animal("Rex", { species: "Ball Python", sex: "Male", morph: "Mojave", hets: "Clown", group: "snake", stage: "adult", guide: "ball-python" }),
  animal("Ruby", { species: "Leopard Gecko", sex: "Female", morph: "Tangerine", group: "lizard", stage: "adult", guide: "leopard-gecko" }),
  animal("Zed", { species: "Leo", sex: "Male", morph: "Tangerine", group: "lizard", stage: "adult" }),
];
const log = [
  entry("2026-11-01 · Pumpkin · Clutch Laid · 6", { id: CL, animalId: "pumpkin", type: "clutch", date: "2026-11-01", count: 6, mateId: "rex", what: "Rex", incF: 89 }),
  entry("hatch", { id: "app-h1", animalId: "pumpkin", type: "hatch", date: "2026-12-20", clutchId: CL, count: 2 }),
  entry("2026-11-20 · Ruby · Clutch Laid · 2", { id: CL2, animalId: "ruby", type: "clutch", date: "2026-11-20", count: 2, mateId: "zed", what: "Zed", incF: 81.5 }),
];
(async () => {
  const T = await boot(seed({ animals, log }), Date.parse("2026-12-24T15:00:00"), (w) => { w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); }; });
  const { $, $$, click, R } = T;
  const main = () => $("main").textContent, sheet = () => $("#sheethost").textContent;
  const clutch = async (who) => { await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]'); const b = $$('[data-act="brclutch"]').find((x) => x.textContent.includes(who)); assert.ok(b, `a clutch row for ${who}: ${main()}`); await click(b); };
  // ---- Free
  await clutch("Pumpkin");
  let odds = $('main [data-act="genpair"]'); assert.ok(odds && /🧬 Odds/.test(odds.textContent), "the clutch page has 🧬 Odds: " + main());
  assert.ok(!$(".brtsd"), "a ball python clutch: no temperature-and-sex note");
  await click('[data-act="brhatchlings"]');
  assert.strictEqual($("#b_h0").value, "", "Free: Hets start empty");
  assert.ok(/Hets aren't filled in for you/.test(sheet()), sheet());
  await click('#sheethost [data-act="close"]');
  await click(odds); assert.ok(/Unlock With Corkbark Pro/.test(main()), "Free: the calculator's Pro screen");
  await click('[data-act="back"]');
  await clutch("Ruby");
  assert.ok(/decides a leopard gecko's sex/.test($(".brtsd").textContent), "a leopard gecko clutch says temperature sets the sex");
  // ---- Pro
  R.db.settings.pro = true; await R.db.save(); R.render(); await sleep(20);
  await clutch("Pumpkin");
  await click('[data-act="brhatchlings"]');
  assert.strictEqual($("#b_h0").value, "66% Possible Het Clown"); assert.strictEqual($("#b_h1").value, "66% Possible Het Clown");
  assert.ok(/Hets are filled in from the parents' genes \(66% Possible Het Clown\)/.test(sheet()), sheet());
  T.fill("b_m0", "Clown"); await click('#sheethost [data-act="brmakeall"]');
  for (let i = 0; i < 100 && !/Added/.test(T.toast()); i++) await sleep(20); // (it loads the care guide first)
  assert.ok(/Added 2 Hatchlings/.test(T.toast()), T.toast());
  const kids = R.model.animals.filter((a) => a.clutchId === CL);
  assert.strictEqual(JSON.stringify(kids.map((a) => [a.morph, a.hets])), JSON.stringify([["Clown", "66% Possible Het Clown"], ["", "66% Possible Het Clown"]]));
  const hold = R.model.animals.find((a) => a.name === "Hatchling #2");
  await click('main [data-act="genpair"]');
  assert.ok(/Female · Pumpkin/.test(main()) && /Male · Rex/.test(main()) && /Possible Babies \(8\)/.test(main()), main());
  await click('[data-act="back"]');
  // ---- #6 Ruby × Zed: line-bred
  await clutch("Ruby");
  await click('main [data-act="genpair"]');
  assert.ok(/Female · Ruby/.test(main()) && /Male · Zed/.test(main()), "Zed's species \"Leo\" is a leopard gecko: " + main());
  assert.ok(/Line-Bred: Tangerine \(no fixed odds\)/.test(main()), main());
  assert.ok(/Line-Bred, No Fixed Odds: Tangerine/.test(main()), "the results say so");
  assert.ok(!/No genes picked yet/.test(main()) && /Neither parent carries a gene from the calculator's list/.test(main()), main());
  assert.ok(!/Add any gene that's missing/.test(main()));
  // ---- Edit Genes: a share the menu doesn't list stays; Champagne has no two copies
  await click('[data-act="gensp"][data-v="bp"]');
  R.ui.gen.dam.picks = { clown: "33" }; R.render(); await sleep(10);
  assert.ok(/33% Possible Het Clown/.test(main()), main());
  await click('[data-act="genedit"][data-v="dam"]');
  const sel = $("#gg_clown"); assert.strictEqual(sel.value, "33", "the 33% share is kept"); assert.ok([...sel.options].some((o) => o.textContent === "33% Possible Het"));
  assert.ok(![...$("#gg_champagne").options].some((o) => o.value === "2"), "Champagne: no two copies");
  assert.ok([...$("#gg_pinstripe").options].some((o) => o.value === "2"), "Pinstripe keeps two copies");
  await click('#sheethost [data-act="save"]');
  assert.ok(/Female: 33% Possible Het Clown/.test(T.toast()), T.toast());
  assert.ok(hold && hold.hets === "66% Possible Het Clown", "the holdback keeps her hets");
  console.log("test6987 ok: clutch page odds and sex note, hatchling hets, line-bred, Edit Genes shares");
  process.exit(0);
})().catch((e) => { console.log("FAIL", (e && e.stack) || e); process.exit(1); });
