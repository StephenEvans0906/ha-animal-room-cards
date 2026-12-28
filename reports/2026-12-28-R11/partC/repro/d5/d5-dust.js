// D5: the Fed sheet's food picks and Dusting chips for insect eaters added the usual way (a Popular / guide pick, Prey
// left blank as the guide leaves it). eatsInsects (rapp.js:1100) reads only the group (amphibian) and the typed Prey,
// never the guide's diet, so a Leopard Gecko or a chameleon added from the guide gets neither.
// Run: REPO=<checkout> node d5-dust.js   (writes ../out/d5-dust.txt)
const { boot, sleep, recorder } = require("./lib.js");
const { check, note, finish } = recorder("d5-dust");
(async () => {
  const T = await boot({});
  const { R } = T; R.db.settings.pro = true; // 6 animals: the test switch, so the free limit isn't in the way
  const species = [["leopard-gecko", "Leopard Gecko"], ["crested-gecko", "Crested Gecko"], ["bearded-dragon", "Bearded Dragon"], ["veiled-chameleon", "Veiled Chameleon"], ["blue-poison-dart-frog", "Blue Poison Dart Frog"]];
  for (const [gid, n] of species) {
    await T.tab("animals"); await T.click('[data-act="addanimal"]'); T.fill("a_name", n.replace(/ /g, "") + "1"); T.fill("a_species", n); await sleep(60);
    const use = T.$(`#sheethost [data-act="guse"][data-id="${gid}"]`) || T.$('#sheethost [data-act="guse"]'); if (use) await T.click(use);
    const prey = T.$("#a_prey").value;
    await T.click('#sheethost [data-act="save"]', 60);
    const a = R.model.animals.find((x) => x.name.startsWith(n.replace(/ /g, "")));
    await T.openAnimal(a.id); await T.click(`[data-act="log"][data-id="${a.id}"]`); await T.click('#sheethost [data-act="pickk"][data-v="feed"]').catch(() => {});
    const chips = T.$$('#sheethost [data-act="pickdust"]').map((b) => b.textContent), foods = T.$$('#sheethost [data-act="pickprey"]').map((b) => b.textContent);
    const diet = (R.model.byId[a.id].guide && T.w.ReptileGuide && T.w.ReptileGuide.byId(R.model.byId[a.id].guide) || {}).diet;
    note(`${n}: guide ${R.model.byId[a.id].guide || "-"} (diet "${diet}"), group ${a.group}, Prey box after the guide fill "${prey}" → Food picks [${foods.join(", ")}], Dusting [${chips.join(", ")}]`);
    if (gid !== "bearded-dragon") check(`${n} from the guide: the Fed sheet has Dusting chips`, chips.length === 4);
    await T.click('[data-act="close"]');
  }
  // the same Leopard Gecko with "Crickets" typed in Prey: the chips appear
  await T.addAnimal("Typed", { a_species: "Leopard Gecko", a_prey: "Crickets" });
  const t = R.model.animals.find((x) => x.name === "Typed"); if (!t) note("animals: " + R.model.animals.map((x) => x.name).join() + " toast " + T.toast() + " sheet " + T.sheet().slice(0, 200));
  await T.openAnimal(t.id); await T.click(`[data-act="log"][data-id="${t.id}"]`); await T.click('#sheethost [data-act="pickk"][data-v="feed"]').catch(() => {});
  check("control: a Leopard Gecko with Prey 'Crickets' typed gets the Dusting chips", T.$$('#sheethost [data-act="pickdust"]').length === 4);
  await T.click('[data-act="close"]');
  // and the quick Fed logs no powder for the guide-added gecko even after a dusted feed: it never had a way to pick one
  check("no thrown errors", !T.errors.length, T.errors.join(" | "));
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
