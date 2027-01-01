// E18 part 2 (Corkbark, jsdom): incubation windows from the care guide for the five species, the Animals CSV round trip
// for hatchlings (hatch date, parents, lineage), Hand Over Records for a hatchling, the share card and Vet Sheet facts,
// and Free's room for hatchlings. Usage: REPO=<checkout> node flow2.js   (writes ../out/flow2.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js"); const { sleep, J } = L;
const out = []; const say = (s) => out.push(s); const ok = (c, s, d = "") => out.push(`${c ? "ok  " : "FAIL"} ${s}${d ? " :: " + d : ""}`);
const NOW = Date.parse("2026-06-01T18:00:00");
const an = (id, name, f) => L.item(name, { id, name, added: "2026-01-01", acquired: "2025-01-01", feedDays: 7, group: "snake", ...f }, "u-" + id);
const lg = (id, f) => L.item(f.type, { id, sortKey: Date.parse(f.date), ts: Date.parse(f.date), ...f }, "l-" + id);
(async () => {
  // (A. the incubation windows are in incubation.js)
  let T;
  // ---- B. hatchlings: CSV round trip, Hand Over, share and vet facts
  const A2 = [an("peach", "Peach", { species: "Ball Python", sex: "Female", morph: "Pastel", hets: "Het Clown" }), an("rex", "Rex", { species: "Ball Python", sex: "Male", morph: "Mojave", hets: "Het Clown" }),
    an("h1", "Hatchling #1", { species: "Ball Python", sex: "Female", morph: "Pastel Mojave", hets: "66% Het Clown", hatched: "2026-04-20", acquired: "2026-04-20", dam: "peach", sire: "rex", clutchId: "c1", hatchNo: 1, source: "Own Breeding", lineage: "Peach × Rex", stage: "baby", forSale: { price: 150 } }),
    an("h2", "Hatchling #2", { species: "Ball Python", sex: "Male", morph: "Clown", hatched: "2026-04-20", acquired: "2026-04-20", dam: "peach", sireName: "Outside Male", clutchId: "c1", hatchNo: 2, source: "Own Breeding", lineage: "Peach × Outside Male", stage: "baby" })];
  const L2 = [lg("c1", { type: "clutch", animalId: "peach", animal: "Peach", date: "2026-02-20", count: 2, mateId: "rex", what: "Rex" }), lg("h", { type: "hatch", animalId: "peach", animal: "Peach", date: "2026-04-20", count: 2, clutchId: "c1" })];
  T = await L.boot({ store: L.seedStore({ animals: A2, log: L2, settings: { pro: true } }), now: NOW });
  const csv = T.R.csvOf("animals");
  say("Animals CSV header: " + csv.split("\n")[0]);
  say("Hatchling #1 row: " + csv.split("\n").find((l) => l.startsWith("Hatchling #1")));
  ok(/Hatch/i.test(csv.split("\n")[0]), "the Animals CSV has a hatch date column");
  ok(/Mother|Dam|Father|Sire/i.test(csv.split("\n")[0]), "the Animals CSV names the parents (or a lineage that the import reads back as the parents)");
  const g = await L.boot({ now: NOW + 86400000, setup: (w) => { w.TextDecoder = TextDecoder; } });
  await g.R.addFileBytes("corkbark-animals.csv", new TextEncoder().encode(csv)); await sleep(200);
  for (let i = 0; i < 4; i++) { const go = g.$('#sheethost [data-act="save"]'); if (!go) break; go.click(); await sleep(250); }
  const back = g.recs();
  for (const n of ["Hatchling #1", "Hatchling #2"]) {
    const a = back.find((x) => x.name === n), o = A2.map((x) => JSON.parse(x.description)).find((x) => x.name === n);
    say(`  after import ${n}: ${a ? J({ hatched: a.hatched, acquired: a.acquired, morph: a.morph, hets: a.hets, sex: a.sex, lineage: a.lineage, dam: a.dam, sire: a.sire, sireName: a.sireName, source: a.source, stage: a.stage }) : "MISSING"}`);
    ok(a && a.hatched === o.hatched, `${n}: hatch date survives Export → Animals CSV → Import`, a ? `${o.hatched} → ${J(a.hatched)}` : "");
  }
  // Hand Over Records for Hatchling #1
  const IM = T.w.ReptileImport || require(path.join(L.REPO, "apps/reptile/www/rimport.js"));
  const names = Object.fromEntries(T.R.model.animals.map((a) => [a.id, a.name]));
  const hoTxt = IM.makeHandover(T.R.db.lists.animals.find((x) => x.summary === "Hatchling #1"), T.R.db.lists.log, { names, appName: "Corkbark", made: new Date(NOW).toISOString() });
  const ho = JSON.parse(hoTxt); say("Hand Over animal: " + J(ho.animal).slice(0, 600));
  say("For Sale list text: " + J(T.R.saleListText()));
  ok(/Het Clown/.test(T.R.saleListText()), "the For Sale list says Hatchling #1 is 66% Het Clown");
  // share card and vet sheet facts
  const SH = T.w.ReptileShare, VT = T.w.CorkbarkVet;
  const h1 = T.R.model.byId["h1"];
  if (SH && SH.facts) say("Share card facts (Hatchling #1): " + J(SH.facts(h1, { today: "2026-06-01" })).slice(0, 500));
  if (VT && VT.facts) { const f = VT.facts(h1, { today: "2026-06-01", appName: "Corkbark" }); say("Vet Sheet rows (Hatchling #1): " + J(f.id || f.rows || Object.keys(f)).slice(0, 700)); }
  // ---- C. Free room for hatchlings (Play-like Free: 4 animals, a clutch of 3 waiting)
  
  const A3 = [an("f1", "Fern", { species: "Corn Snake", sex: "Female" }), an("m1", "Moss", { species: "Corn Snake", sex: "Male" }), an("x1", "X1", { species: "Corn Snake" }), an("x2", "X2", { species: "Corn Snake" })];
  const L3 = [lg("c9", { type: "clutch", animalId: "f1", animal: "Fern", date: "2026-03-01", count: 3, mateId: "m1", what: "Moss" }), lg("h9", { type: "hatch", animalId: "f1", animal: "Fern", date: "2026-05-01", count: 3, clutchId: "c9" })];
  T = await L.boot({ store: L.seedStore({ animals: A3, log: L3, settings: {} }), now: NOW });
  say("Free? isPro=" + T.R.Gate.isPro() + " limit=" + T.R.Gate.limit);
  await L.act(T, "brhatchlings", { id: "c9" }); say("Free hatchlings sheet: " + T.sheet().slice(0, 300));
  await T.click('#sheethost [data-act="brmakeall"]'); say("Free Add All toast: " + T.toast() + " · active now " + T.active().length);
  say("errors: " + J(T.errors.slice(0, 5)) + J(g.errors.slice(0, 5)));
  const txt = out.join("\n"); console.log(txt); fs.writeFileSync(path.join(__dirname, "..", "out", "flow2.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); console.log(out.join("\n")); process.exit(1); });
