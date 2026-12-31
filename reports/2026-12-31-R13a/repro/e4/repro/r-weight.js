// E4 repro: a weight typed ten times too big is saved with no question, in the Log sheet and in Done For All: Weigh, and
// the snake's prey-size advice follows it ("Aim For 750–1050 g", Time To Size Up rows on Today).
// Run: REPO=<checkout> node r-weight.js   (prints ✓ / ✗ lines; writes ../out/r-weight.txt)
const fs = require("fs"), path = require("path");
const { keeper, sleep } = require("./keeper.js");
const out = [], ok = (c, s) => { out.push(`${c ? "✓" : "✗"} ${s}`); };
(async () => {
  const K = await keeper("r-weight-run", { start: "2026-12-01", hour: 18 });
  await K.addAnimal("Gizmo", { a_species: "Leopard Gecko" });
  await K.addAnimal("Dex", { a_species: "Ball Python", a_prey: "Small Rat" }, { picks: "Male" });
  const g = K.idOf("Gizmo"), d = K.idOf("Dex");
  await K.logSheet(g, "weight", { f_g: "37" }); await K.logSheet(d, "weight", { f_g: "1571" });
  K.T.setNow(K.at("2026-12-08", 18)); K.R.refresh();
  // the Log sheet: 450 for 45.0
  const r = await K.logSheet(g, "weight", { f_g: "450" });
  out.push(`Log sheet, Gizmo (last 37 g) typed 450: ${r.toast} ${r.err} · sheet still open: ${K.sheetOpen()}`);
  ok(K.sheetOpen() || /Check|Sure|Again/i.test(r.err), "a leopard gecko weight 12× the last one gets a question before it saves");
  // Done For All: Weigh: 15000 for 1500
  await K.tab("animals"); await K.tap("mainmenu"); await K.click(K.T.$('[data-act="menugo"][data-v="batch:weight"]'), "batch");
  const box = K.T.$$('#sheethost input[id^="bw_"]').find((b) => b.dataset.id === d); box.value = "15000";
  await K.save("batch weigh"); out.push(`Done For All: Weigh, Dex (last 1571 g) typed 15000: ${K.toast()} ${K.sherr()}`);
  ok(K.sheetOpen(), "Done For All: Weigh asks about a weight almost 10× the last one");
  const a = K.A(d); out.push(`Dex now: last weight ${a.lastW.g} g; prey size ${a.preySize ? `aim ${a.preySize.aim.join("–")} g (${a.preySize.lo}–${a.preySize.hi}% of ${a.preySize.w} g)` : "none"}`);
  await K.tab("today"); const t = K.text(); out.push(`Today: ${(t.match(/Dex.{0,90}/) || ["no Dex row"])[0]}`);
  const txt = out.join("\n"); console.log(txt); fs.writeFileSync(path.join(__dirname, "..", "out", "r-weight.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
