// E19 part 2: claims, holds and paid claims through a rename and a split, the Waitlist, and sales history.
// A Pro breeder has "Rubber Duckie" (typo) with 3 claims (claimed, held, paid) and a buyer waiting; they fix the name in
// Edit Bin to "Rubber Ducky". Then a split, and the owner's Dec 31 line decisions against the selling side.
// REPO=<checkout> node repro/s2-claims-rename.js   (out: out/s2-claims-rename.txt)
const L = require("./lib.js"); const { tick } = L;
const lines = []; const log = (...a) => { const t = a.join(" "); lines.push(t); console.log(t); };
let bad = 0; const chk = (ok, msg) => { if (!ok) bad++; log(`${ok ? "ok  " : "BAD "} ${msg}`); };
(async () => {
  const a = await L.boot({ now: "2027-01-08T19:00:00" });
  const S = a.w.ARC.ISOSELL, card = () => a.card(), c = () => ({ parsed: card()._model().parsed });
  const avail = () => S.lines(card(), c()).map((x) => `${x.line}: n ${x.n} · ready ${x.ready} · claims ${x.claims.length}`);
  log("add:", await L.addColony(a, { name: "Rubber Duckie", count: 200 }));
  log("add:", await L.addColony(a, { name: "Dairy Cow", count: 150 }));
  // a sale, so the line has history, and a starter price for the Available List
  await L.saleForm(a, { bin: "Rubber Duckie", qty: 10, price: 35, buyer: "Zed", date: "2027-01-02" });
  log("claims:", await L.addClaim(a, { line: "Rubber Duckie", who: "Ann", n: 2, price: 30 }));
  log("claims:", await L.addClaim(a, { line: "Rubber Duckie", who: "Bo", n: 3, price: 30, state: "held" }));
  log("claims:", await L.addClaim(a, { line: "Rubber Duckie", who: "Cy", n: 1, price: 30, state: "paid" }));
  log("claims now:", JSON.stringify(L.claims(a).map((x) => [x.name, x.what, x.state, x.n])));
  log("Available List before:", avail().join(" | "));
  const before = S.lines(card(), c()).find((x) => x.line === "Rubber Duckie");
  // Edit Bin: fix the typo
  await L.open(a, "Rubber Duckie"); a.$("#editbtn").click(); await tick(120); a.put("#ed_name", "Rubber Ducky");
  await a.click("#edsave", 400); log("\nEdit Bin rename Rubber Duckie → Rubber Ducky, Save:", a.toast());
  await a.click("#edsave", 600); log("Save again:", a.toast()); await L.closeAll(a);
  log("bins:", a.bins().map((b) => b.name).join(", "));
  log("claims after:", JSON.stringify(L.claims(a).map((x) => [x.name, x.what, x.state, x.n])));
  log("Available List after:", avail().join(" | "));
  const after = S.lines(card(), c()).find((x) => x.line === "Rubber Ducky");
  chk(after && after.claims.length === 3, `the 3 claims follow the renamed line (claims on Rubber Ducky: ${after ? after.claims.length : "no line"})`);
  chk(after && before && after.ready === before.ready, `Ready stays as before the rename (${before && before.ready} → ${after && after.ready}): the 6 claimed starters stay off Ready`);
  const mo = card()._model().money; log("sales now on:", mo.sales.map((e) => `${e.date} ${e.entity} $${e.price}`).join(", "));
  chk(mo.sales.every((e) => e.entity === "Rubber Ducky"), "the sale moved with the rename (Money's bin is Rubber Ducky)");
  // the colony page's claim chip
  await L.open(a, "Rubber Ducky"); const chip = a.$("#isoclaimchip"); log("colony page claim chip:", chip ? chip.textContent.trim() : "(none)");
  chk(!!chip, "the renamed colony's page shows its 🔖 claims chip");
  // the paid claim's 📦 Log Sale
  const cy = L.claims(a).find((x) => x.name === "Cy");
  await L.claimsSheet(a, null); const lsb = a.$(`[data-clsale="${cy.id}"]`); lsb.click(); await tick(150);
  log("Cy's paid claim › 📦 Log Sale:", a.$("#ssave") ? `Sale form opens, bin ${a.$("#sfor").value}` : `refused: ${a.toast()}`);
  chk(!!a.$("#ssave"), "the paid claim's Log Sale opens the Sale form on the renamed bin");
  await L.closeAll(a);
  // the claims sheet for the renamed line, from the Available List / colony chip
  await L.claimsSheet(a, "Rubber Ducky"); log("Claims And Holds: Rubber Ducky sheet:", L.vis(a, a.w.document.getElementById("sheetbody") || a.sr()).slice(0, 300));
  await L.closeAll(a);
  // Buyer Book: a buyer waiting for the old name
  const bk = S.book(); log("buyer book keys:", Object.keys(bk.b).join(", "));
  // ---------- a split: claims and the sale history ----------
  log("\nSplit 60 of Rubber Ducky into a new bin:", await L.logEv(a, "Rubber Ducky", "Split", { qty: 60 }));
  log("bins:", a.bins().map((b) => `${b.name} ${b.d.count}`).join(", "));
  log("Available List after split:", avail().join(" | "));
  const m2 = card()._model().money; log("sales:", m2.sales.map((e) => `${e.entity}`).join(", "));
  // ---------- Dec 31 decisions on the selling side ----------
  log("\n== Dec 31 'One line' decision: Main / Backup bins of one morph ==");
  log("add:", await L.addColony(a, { name: "Magic Potion Main", count: 30 }));
  log("add:", await L.addColony(a, { name: "Magic Potion Backup", count: 25 }));
  log("Available List:", avail().join(" | "));
  const mpl = S.lines(card(), c()).filter((x) => /Magic Potion/.test(x.line));
  log(`Magic Potion is ${mpl.length} Available List line(s): ${mpl.map((x) => `${x.line} (ready ${x.ready}, keeps ${x.keep} back)`).join(", ")}`);
  chk(mpl.length === 1, "Main and Backup are one line on the Available List (owner: 'One line'): 55 animals, one breeding group kept back");
  await L.saleForm(a, { bin: "Magic Potion Main", qty: 5, price: 40, buyer: "Di" });
  await L.saleForm(a, { bin: "Magic Potion Backup", qty: 5, price: 40, buyer: "Eve" });
  const br = a.w.ARC.ISOCHARTS.breeder(card()._model().money, "all").rows.filter((r) => /Magic Potion/.test(r.key));
  log("Breeder Money rows:", br.map((r) => `${r.key} in ${r.in} sold ${r.sold}`).join(" | "));
  chk(br.length === 1, "Breeder Money keeps one Magic Potion row for one line's two bins");
  log("errors:", JSON.stringify(a.errs));
  log(bad ? `${bad} BAD` : "all ok");
  require("fs").writeFileSync(require("path").join(__dirname, "../out/s2-claims-rename.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
