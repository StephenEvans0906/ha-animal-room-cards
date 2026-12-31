// E4 repro: Free at 5 animals (Play build, nothing bought; billing-mock.js).
//  A. A clutch hatches with no room: Add All only says Free keeps 5 and opens the Pro sheet; the hatchlings can't be
//     kept as archived animals the way Import A Spreadsheet parks extras, so a free keeper can't record them at all.
//  B. Import A Spreadsheet at 5 of 5: "pick the 0 to keep active … 0 Of 0 Free".
// Run: REPO=<checkout> node r-free.js   (prints ✓ / ✗ lines; writes ../out/r-free.txt)
const fs = require("fs"), path = require("path");
const { keeper, sleep } = require("./keeper.js");
const { PLAY, setupWith } = require("./billing-mock.js");
const out = [], ok = (c, s) => { out.push(`${c ? "✓" : "✗"} ${s}`); };
(async () => {
  const K = await keeper("r-free-run", { start: "2026-06-01", hour: 18, build: PLAY, setup: setupWith({}) });
  await sleep(60);
  await K.addAnimal("Maize", { a_species: "Corn Snake" }, { picks: "Female" });
  await K.addAnimal("Kernel", { a_species: "Corn Snake" }, { picks: "Male" });
  for (const n of ["Spike", "Mango", "Pebble"]) await K.addAnimal(n, { a_species: "Leopard Gecko" });
  out.push(`Free: ${!K.R.Gate.isPro()}, active ${K.model().active.length}`);
  const m = K.idOf("Maize");
  await K.openAnimal(m); await K.tap("brclutchnew", { id: m }); K.fill("b_count", "12"); await K.save("clutch");
  K.T.setNow(K.at("2026-08-05", 18)); K.R.refresh(); K.R.render();
  await K.more("breeding"); const cid = K.T.$('[data-act="brclutch"]').dataset.id;
  await K.tap("brclutch", { id: cid }); await K.tap("brhatch", { id: cid }); await K.save("hatch"); out.push(`A. ${K.toast()}`);
  await K.tap("brhatchlings", { id: cid }); out.push(`A. hatchlings sheet: ${(K.sheet().match(/Free keeps.{0,120}/) || [""])[0]}`);
  const n0 = K.model().animals.length; await K.click(K.T.$('#sheethost [data-act="brmakeall"]'), "add all", 80);
  out.push(`A. Add All: ${K.toast()} · animals ${n0} → ${K.model().animals.length}; then on screen: ${K.sheet().slice(0, 90)}`);
  ok(K.model().animals.length > n0, "A. the 12 hatchlings can be recorded (active up to the limit, the rest kept in Archived as Import does)");
  await K.close(); await K.more("breeding"); out.push(`A. Breeding afterwards: ${K.text().slice(0, 160)}`);
  // B
  await K.R.addFileBytes("more.csv", new TextEncoder().encode("Name,Species\nRio,Corn Snake\nSage,Kenyan Sand Boa\n")); await sleep(120);
  const s = K.sheet(); out.push(`B. import sheet at 5 of 5: ${(s.match(/Corkbark Free keeps.{0,200}/) || [s.slice(0, 200)])[0]}`);
  ok(!/pick the 0\b/.test(s) && !/0 Of 0 Free/.test(s), "B. the import sheet doesn't ask to \"pick the 0 to keep active\" with a \"0 Of 0 Free\" counter");
  const txt = out.join("\n"); console.log(txt); fs.writeFileSync(path.join(__dirname, "..", "out", "r-free.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
