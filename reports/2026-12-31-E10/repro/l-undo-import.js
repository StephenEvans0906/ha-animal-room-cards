// E10 (Leaflitter, Undo Last Import, new since R12): a colony deleted months ago keeps its sales in the log (Money still
// counts them). A spreadsheet later brings a colony with the same name (the name is free again). Undo Last Import then
// removes every log entry with that name, the old colony's sales included, though they were logged long before the import.
// REPO=<checkout> node l-undo-import.js
const fs = require("fs"), path = require("path");
const B = require("./leaf-boot.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
(async () => {
  const a = await B.boot({ now: "2026-06-01T10:00:00", pro: true });
  const S = a.w.IsoScripts, st = a.w.IsoApp.store;
  await S.runScript(st, "isopod_add", { species: "Dairy Cow", count: "60" });
  for (const [q, p] of [["10", "40"], ["5", "25"]]) { const r = await S.runScript(st, "isopod_log", { species: "Dairy Cow", event: "Sold", quantity: q, price: p, buyer: "Sam" }); if (!r.ok) say("sold: " + r.error); }
  a.w.IsoApp.local.notify(); await B.tick(80);
  const sales = () => a.logs().filter((l) => /Sold/.test(l.d.event || l.summary) && /dairy cow/i.test(l.d.species || "")).length;
  say(`June: Dairy Cow with ${sales()} sales logged ($65)`);
  // the colony is deleted (its log stays: Money keeps the sales)
  const it = st.lists.tanks.find((x) => x.summary === "Dairy Cow");
  await a.card()._removeItem("todo.isopods", it); a.w.IsoApp.local.notify(); await B.tick(80);
  say(`deleted the colony: bins ${a.bins().length}, its sales still in the log: ${sales()}`);
  // December: a new Dairy Cow colony comes in from a spreadsheet
  a.setNow("2026-12-31T10:00:00");
  await a.w.IsoApp.importBytes("colonies.csv", new TextEncoder().encode("Name,Species,Count\r\nDairy Cow,Porcellio laevis,40\r\nRubber Ducky,Cubaris sp.,12\r\n")); await B.tick(80);
  a.w.document.getElementById("imgo").click(); await B.tick(300);
  say(`import: "${a.toast()}"; sales named Dairy Cow in the log: ${sales()}`);
  a.w.IsoApp.action("undoimport"); await B.tick(80);
  say(`Undo Last Import sheet: "${a.sheet().replace(/\s+/g, " ").slice(0, 260)}"`);
  const go = a.w.document.getElementById("unimgo"); if (go) { go.click(); await B.tick(300); }
  say(`after Undo: "${a.toast()}"; bins ${JSON.stringify(a.bins().map((b) => b.name))}; the June sales left in the log: ${sales()} (expected 2)`);
  fs.writeFileSync(path.join(__dirname, "../out/l-undo-import.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
