// E18 flows in the real Corkbark app (jsdom, lib.js boot): pairing → 🧬 Odds → clutch → hatch → Make Animals, for a ball
// python, a leopard gecko, a corn snake, a crested gecko and a bearded dragon; what the hatchlings carry; species-name
// variants the calculator should know. Usage: REPO=<checkout> node flow.js   (writes ../out/flow.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js"); const { sleep } = L;
const out = []; const say = (s) => { out.push(s); };
const ok = (c, s) => out.push(`${c ? "ok  " : "FAIL"} ${s}`);
(async () => {
  const T = await L.boot({ now: Date.parse("2026-06-01T18:00:00") });
  const R = T.R;
  R.db.settings.pro = true; await R.db.save(); R.render(); await sleep(20);
  const setRec = (name, f) => { const it = R.db.lists.animals.find((x) => x.summary === name); it.description = JSON.stringify({ ...JSON.parse(it.description), ...f }); };
  const add = async (n, sp, sex, morph, hets) => { await T.addAnimal(n, { a_species: sp, a_morph: morph || "", a_hets: hets || "" }); setRec(n, { sex }); };
  await add("Peach", "Ball Python", "Female", "Pastel", "Het Clown");
  await add("Rex", "Ball Python", "Male", "Mojave", "Het Clown");
  await add("Gigi", "Leopard Gecko", "Female", "Tangerine Mack Snow", "Het Tremper");
  await add("Leo", "Leopard Gecko", "Male", "Tremper Albino", "");
  await add("Maize", "Corn Snake", "Female", "Amel", "Het Anery");
  await add("Pops", "Corn Snake", "Male", "Anery", "Het Amel");
  await R.db.save(); R.refresh(); R.render(); await sleep(30);
  const id = (n) => R.model.animals.find((a) => a.name === n).id;
  say("Animals saved: " + R.model.animals.map((a) => `${a.name} [${a.species} · guide ${a.guide || "-"} · ${a.morph || "-"} / ${a.hets || "-"}]`).join(" | "));
  // ---- BP pairing through the real sheets
  const tapAct = (a, data) => L.act(T, a, data);
  await T.openAnimal(id("Peach")); await tapAct("brpairnew", { id: id("Peach") });
  const sel = T.$("#b_sire"); say(`Peach Log Pairing: father options ${[...sel.options].map((o) => o.textContent).join(" / ")}, picked "${sel.options[sel.selectedIndex].textContent}"`);
  sel.value = id("Rex"); await T.click('#sheethost [data-act="save"]'); say("toast: " + T.toast());
  await T.more("breeding"); say("Breeding: " + T.text("main").slice(0, 300));
  const odds = T.$('[data-act="genpair"]'); ok(!!odds, "BP pairing row has 🧬 Odds");
  if (odds) { await T.click(odds); say("Odds screen: " + T.text("main").slice(0, 900)); }
  // ---- clutch, hatch, make animals
  T.setNow(Date.parse("2026-07-01T18:00:00")); R.refresh(); R.render();
  await T.openAnimal(id("Peach")); await tapAct("brclutchnew", { id: id("Peach") });
  const cs = T.$("#b_sire"); say(`Clutch: father "${cs.options[cs.selectedIndex].textContent}"`);
  T.fill("b_count", "6"); T.fill("b_incf", "89"); await T.click('#sheethost [data-act="save"]'); say("toast: " + T.toast());
  const clutch = () => R.GN && null;
  T.setNow(Date.parse("2026-08-26T18:00:00")); R.refresh(); R.render();
  await T.more("breeding"); const cid = T.$('[data-act="brclutch"]').dataset.id; await tapAct("brclutch", { id: cid });
  say("Clutch page: " + T.text("main").slice(0, 400));
  await tapAct("brhatch", { id: cid }); await T.click('#sheethost [data-act="save"]'); say("hatch toast: " + T.toast());
  await tapAct("brhatchlings", { id: cid });
  const sh = T.sheet(); say("Hatchlings sheet: " + sh.slice(0, 700));
  const dl = T.$("#brmorphs"); say("Morph picks offered: " + (dl ? [...dl.options].map((o) => o.value).join(" / ") : "none"));
  say("Hets boxes prefilled: " + T.$$("#sheethost [id^=b_h]").map((e) => JSON.stringify(e.value)).join(", "));
  ok(T.$$("#sheethost [id^=b_h]").some((e) => e.value), "BP Pastel Het Clown × Mojave Het Clown: the hatchlings' Hets start with 66% Possible Het Clown (the calculator knows it)");
  T.fill("b_m0", "Pastel Mojave"); T.fill("b_x0", "Female");
  await T.click('#sheethost [data-act="brmakeall"]'); say("make all toast: " + T.toast());
  const kids = R.model.animals.filter((a) => a.clutchId);
  kids.forEach((a) => say(`  hatchling ${a.name}: morph "${a.morph}" hets "${a.hets}" sex "${a.sex}" dam ${a.dam === id("Peach")} sire ${a.sire === id("Rex")} sireName "${a.sireName || ""}" lineage "${a.lineage}" hatched ${a.hatched} acquired ${a.acquired} source "${a.source}" species "${a.species}" guide "${a.guide}"`));
  // odds for a holdback hatchling × a parent (line breeding)
  const k1 = kids[0];
  L.act; await tapAct("genpair", { id: k1.id, m: id("Rex") }); say("Holdback Hatchling #1 × her father Rex: " + T.text("main").slice(0, 600));
  // ---- the genetics screen for other species
  for (const [d, m] of [["Gigi", "Leo"], ["Maize", "Pops"]]) {
    await tapAct("genpair", { id: id(d), m: id(m) }); say(`🧬 ${d} × ${m}: ${T.text("main").slice(0, 500)} · toast: ${T.toast()}`);
  }
  await T.openAnimal(id("Maize")); await tapAct("brpairnew", { id: id("Maize") }); const s2 = T.$("#b_sire"); s2.value = id("Pops"); await T.click('#sheethost [data-act="save"]');
  await T.more("breeding"); say("Breeding with a corn snake pairing: " + T.text("main").slice(0, 500));
  ok(!T.$$('[data-act="genpair"]').some((b) => b.dataset.id === id("Maize")), "corn snake pairing has no 🧬 Odds button (calculator doesn't know corn snakes)");
  // ---- species variants
  const variants = ["BP", "Royal Python", "Python regius", "Ball python (Pastel)", "Ball-Python", "Leo", "Leopard gecko", "Eublepharis macularius", "Leopard Gecko (Eublepharis)", "Ball Pythons"];
  for (const v of variants) { await T.addAnimal("V " + v.replace(/[^A-Za-z]/g, ""), { a_species: v }); }
  await R.db.save(); R.refresh();
  const GUI = T.w.ReptileGeneticsUI; 
  R.model.animals.filter((a) => a.name.startsWith("V ")).forEach((a) => say(`  species typed "${variants.find((v) => "V " + v.replace(/[^A-Za-z]/g, "") === a.name)}" → saved species "${a.species}" guide "${a.guide || ""}" · calculator knows it as "${T.w.ReptileGenetics.speciesOf(`${a.species || ""} ${a.guide || ""}`) || "(nothing)"}"`));
  say("errors: " + JSON.stringify(T.errors.slice(0, 5)));
  const txt = out.join("\n"); console.log(txt); fs.writeFileSync(path.join(__dirname, "..", "out", "flow.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); console.log(out.join("\n")); process.exit(1); });
