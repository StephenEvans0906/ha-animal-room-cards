// corkpro 4, Corkbark Pro: the Genetics Calculator's screens. Free: More → Genetics Calculator shows an example and a Pro
// button that opens the Pro sheet (never a dead end), and 🧬 Odds on a pairing does the same. Pro: 🧬 Odds on a pairing
// fills in both parents from their Morph and Hets; Pick An Animal lists that species' animals of the right sex; Edit Genes
// changes a parent (with a toast); the results list every baby with its share, name and hets, and the welfare notes.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const h = await boot({}, Date.parse("2026-12-20T10:00:00"));
  const { $, $$, click, R } = h;
  const setRec = (name, f) => { const it = R.db.lists.animals.find((x) => x.summary === name); it.description = JSON.stringify({ ...JSON.parse(it.description), ...f }); };
  await h.addAnimal("Duchess", { a_species: "Ball Python" }); await h.addAnimal("Rex", { a_species: "Ball Python" }); await h.addAnimal("Bowie", { a_species: "Ball Python" }); await h.addAnimal("Zeus", { a_species: "Leopard Gecko" });
  setRec("Duchess", { sex: "Female", morph: "Mojave", hets: "Clown" }); setRec("Rex", { sex: "Male", morph: "Pastel Orange Dream", hets: "Clown" }); setRec("Bowie", { sex: "Male", morph: "Spider" }); setRec("Zeus", { sex: "Male", morph: "Mack Snow" });
  await R.db.save(); R.refresh(); R.render(); await sleep(30);
  const id = (n) => R.model.animals.find((a) => a.name === n).id;
  // a pairing to start from
  R.db.lists.log.push({ uid: "p1", summary: "Duchess Paired", status: "needs_action", description: JSON.stringify({ id: "app-p1", type: "pair", animalId: id("Duchess"), animal: "Duchess", date: "2026-12-01", mateId: id("Rex"), what: "Rex", sortKey: "2026-12-01" }) });
  await R.db.save(); R.refresh(); R.render(); await sleep(30);
  // ---- Free
  await click('[data-act="tab"][data-t="more"]');
  const row = $('[data-act="more:genetics"]'); assert.ok(row && /Genetics Calculator/.test(row.textContent) && /⭐ Pro/.test(row.textContent), "More lists it, marked Pro");
  await click(row);
  assert.ok(/Pastel Het Clown × Mojave Het Clown/.test($("main").textContent) && /18\.75%/.test($("main").textContent), "an example for Free");
  await click('[data-act="genpro"]');
  assert.ok(/Genetics Calculator comes with Corkbark Pro/.test($("#sheethost").textContent), "the Pro sheet says why");
  assert.ok(/Genetics Calculator/.test($(".proadds").textContent), "and lists it among what Pro adds");
  await click('#sheethost [data-act="close"]');
  await click('[data-act="back"]'); await click('[data-act="more:breeding"]');
  const odds = $('[data-act="genpair"]'); assert.ok(odds && /🧬 Odds/.test(odds.textContent), "a pairing has 🧬 Odds");
  await click(odds); assert.ok(/Unlock With Corkbark Pro/.test($("main").textContent), "Free: the calculator's Pro screen");
  // ---- Pro
  R.db.settings.pro = true; await R.db.save(); R.render(); await sleep(20);
  await click('[data-act="back"]'); await click('[data-act="more:breeding"]'); await click('[data-act="genpair"]');
  const main = () => $("main").textContent;
  assert.ok(/Female · Duchess/.test(main()) && /Mojave Het Clown/.test(main()), main());
  assert.ok(/Male · Rex/.test(main()) && /Pastel Het Clown/.test(main()), "the male from his Morph and Hets: " + main());
  assert.ok(/Not In The Gene List: Orange Dream/.test(main()), "Orange Dream isn't guessed");
  assert.ok(/Possible Babies \(8\)/.test(main()), main());
  const rows = $$(".genrow").map((r) => [r.querySelector(".tn").textContent, r.querySelector(".genpct b").textContent]);
  assert.deepStrictEqual(rows.find((r) => r[0] === "Pastel Mojave Clown"), ["Pastel Mojave Clown", "6.25%"]);
  assert.deepStrictEqual(rows.find((r) => r[0] === "Pastel Mojave"), ["Pastel Mojave", "18.75%"]);
  assert.ok($$(".genrow").some((r) => /66% Possible Het Clown/.test(r.textContent)), "possible hets shown");
  // Pick An Animal: ball python males only
  await click('[data-act="genpick"][data-v="sire"]');
  const names = $$('#sheethost [data-act="genuse"] .k-row-t').map((x) => x.textContent);
  assert.deepStrictEqual(names, ["Rex", "Bowie"], "ball python males (no leopard gecko, no female)");
  await click($$('#sheethost [data-act="genuse"]')[1]);
  assert.ok(/Male: Bowie · Spider/.test(h.toast()), h.toast());
  assert.ok(/wobble/.test(main()), "the Spider wobble note");
  // Edit Genes: the female gets Pastel too, and a refusal for three BEL genes
  await click('[data-act="genedit"][data-v="dam"]');
  assert.ok(/Female's Genes/.test($("#sheethost").textContent));
  h.fill("gg_pastel", "1"); await click('#sheethost [data-act="save"]');
  assert.ok(/Female: Pastel Mojave Het Clown/.test(h.toast()), h.toast());
  assert.ok(/Bumblebee/.test(main()), "Spider × Pastel: Bumblebee");
  await click('[data-act="genedit"][data-v="dam"]'); h.fill("gg_lesser", "1"); h.fill("gg_butter", "1"); await click('#sheethost [data-act="save"]');
  assert.ok(/Only Two BEL Complex Genes/.test($("#sherr").textContent), "three BEL genes refused");
  await click('#sheethost [data-act="close"]');
  // leopard geckos
  await click('[data-act="gensp"][data-v="leo"]'); assert.ok(/Leopard Gecko: Pick The Parents/.test(h.toast()));
  await click('[data-act="genpick"][data-v="sire"]'); await click('#sheethost [data-act="genuse"]');
  await click('[data-act="genedit"][data-v="dam"]'); h.fill("gg_macksnow", "1"); h.fill("gg_lemonfrost", "1"); await click('#sheethost [data-act="save"]');
  assert.ok(/Super Snow/.test(main()) && /iridophoroma/.test(main()), "Super Snow, and the Lemon Frost note");
  // labels are Title Case, nothing names Home Assistant
  const src = ["rgenetics.js", "rgeneticsui.js"].map((f) => require("fs").readFileSync(require("path").join(__dirname, "../apps/reptile/www", f), "utf8")).join("\n");
  assert.ok(!/Home Assistant|\bowner\b/i.test(src), "no Home Assistant / owner words");
  $$("main button, main .sect, #sheethost button").forEach((b) => { const t = b.textContent.trim(); if (t && /^[a-z]/.test(t)) throw new Error(`lowercase label: ${t}`); });
  console.log("test5763 ok: Genetics Calculator screens (Free prompt, Pro pairing)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
