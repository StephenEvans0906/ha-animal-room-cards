// test6751 (Duet campaign 4, E10 #1): Undo Last Import takes only what the import brought and what was logged on those
// colonies after it. A colony "Dairy Cow" deleted in June keeps its two sales ($65) in the log; a December import brings a
// new Dairy Cow; Undo Last Import removes the 2 colonies and their import entries, and the June sales stay (the sheet's
// count leaves them out too). A sale logged on the new Dairy Cow after the import still goes, as the sheet says.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({ now: "2026-06-01T10:00:00" });
  const S = a.w.IsoScripts, st = a.w.IsoApp.store;
  await S.runScript(st, "isopod_add", { species: "Dairy Cow", count: "60" });
  for (const [q, p] of [["10", "40"], ["5", "25"]]) await S.runScript(st, "isopod_log", { species: "Dairy Cow", event: "Sold", quantity: q, price: p, buyer: "Sam" });
  a.w.IsoApp.local.notify(); await tick(80);
  const sales = () => a.logs().filter((l) => l.d.event === "Sold" && /dairy cow/i.test(l.d.species || ""));
  const it = st.lists.tanks.find((x) => x.summary === "Dairy Cow");
  await a.card()._removeItem("todo.isopods", it); a.w.IsoApp.local.notify(); await tick(80);
  check(!a.bins().length && sales().length === 2, "setup: the June colony is deleted, its 2 sales stay in the log");
  a.setNow("2026-12-31T10:00:00");
  await a.w.IsoApp.importBytes("colonies.csv", new TextEncoder().encode("Name,Species,Count\r\nDairy Cow,Porcellio laevis,40\r\nRubber Ducky,Cubaris sp.,12\r\n")); await tick(80);
  a.w.document.getElementById("imgo").click(); await tick(300);
  check(a.bins().length === 2, `imported 2 colonies (${a.toast()})`);
  await S.runScript(st, "isopod_log", { species: "Dairy Cow", event: "Sold", quantity: "3", price: "15", buyer: "Kit" }); a.w.IsoApp.local.notify(); await tick(80);
  check(sales().length === 3, "and a sale logged on the new Dairy Cow after it");
  a.w.IsoApp.action("undoimport"); await tick(80);
  const said = a.sheet();
  check(/1 sale \(\$15(\.00)?\)/.test(said) && !/\$80|\$65/.test(said), `the sheet counts only the sale since the import (${said.replace(/\s+/g, " ").slice(0, 240)})`);
  a.w.document.getElementById("unimgo").click(); await tick(300);
  const left = sales();
  check(!a.bins().length && left.length === 2 && left.every((l) => l.d.buyer === "Sam"), `after Undo the June sales stay (${left.length}: ${left.map((l) => l.d.buyer)}; ${a.toast()})`);
  check(!a.logs().some((l) => /rubber ducky/i.test(l.d.species || "")), "and the import's own entries are gone");
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6751");
})().catch((e) => { console.error(e); process.exit(1); });
