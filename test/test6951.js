// test6951 (Duet E19 #6; Stephen, Dec 31 2026 "One line"): on the selling side too, bins of one morph with everyday names
// are one line, by the app's own line check (IsopodLogic sameLine). "Dairy Cow Main" and "Dairy Cow Backup" on the guide's
// Dairy Cow: one Available List line ("Dairy Cow") that keeps one breeding group back, a claim that can be sold from
// either bin, one Breeder Money row, the Backup's Sale form takes Main's starter price, and a want for "Dairy Cow Main"
// shows on Backup. "Orange Dairy Cow" (another morph) and Line C stay their own lines.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({ now: "2027-01-08T19:00:00" });
  const S = a.w.ARC.ISOSELL, Sc = a.w.IsoScripts, st = a.w.IsoApp.store, card = () => a.card(), c = () => ({ parsed: card()._model().parsed });
  const g = { guide: "laevis-dairy-cow", care: { name: "Dairy Cow (Porcellio laevis)" } };
  await Sc.runScript(st, "isopod_add", { species: "Dairy Cow Main", count: "30", ...g });
  await Sc.runScript(st, "isopod_add", { species: "Dairy Cow Backup", count: "25", ...g });
  await Sc.runScript(st, "isopod_add", { species: "Orange Dairy Cow", count: "40", ...g });
  await Sc.runScript(st, "isopod_add", { species: "Dairy Cow (Line C)", count: "40", ...g });
  a.w.IsoApp.local.notify(); await tick(100);
  // Main's starter price, set on the bin as the Available List keeps it
  const main = st.lists.tanks.find((x) => x.summary === "Dairy Cow Main");
  await card()._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: main.uid, description: JSON.stringify({ ...JSON.parse(main.description), sell: { price: 25, size: 10 } }) });
  await tick(100);
  const ls = S.lines(card(), c()), dc = ls.find((x) => x.line === "Dairy Cow");
  check(dc && dc.bins.length === 2 && dc.n === 55, `Main and Backup are one Available List line of 55 (${ls.map((x) => `${x.line} ${x.n}`).join(" | ")})`);
  check(dc && dc.ready === 3, `one breeding group (20) is kept back across both bins: 3 ready at 10 ct (${dc && dc.ready})`);
  check(ls.some((x) => x.line === "Orange Dairy Cow") && ls.some((x) => x.line === "Dairy Cow (Line C)"), "Orange Dairy Cow and Line C stay their own lines");
  // a claim made on the line can be sold from Backup when Main can't hold it
  const t = await L.addClaim(a, { line: "Dairy Cow", who: "Ann", n: 3, size: 10, price: 25 });
  check(/Claimed: Ann · 3 × Dairy Cow/.test(t), `a claim of 3 on the joined line (${t})`);
  const ann = S.claimsAll().find((x) => x.name === "Ann");
  await L.claimsSheet(a, null); a.$(`[data-clsale="${ann.id}"]`).click(); await tick(150);
  check(a.$("#sfor") && a.$("#sfor").value === "Dairy Cow Main", `Log Sale picks the bin that holds the 30 (${a.$("#sfor") && a.$("#sfor").value})`);
  await L.closeAll(a);
  // the colony pages of both bins show the claim
  await L.open(a, "Dairy Cow Backup"); check(!!a.$("#isoclaimchip"), "Backup's page shows the line's 🔖 claim chip");
  // a want named for one bin is the line's: it shows on the other
  const bk = S.book(); bk.b.fay = { name: "Fay", wants: [{ id: "wf", what: "Dairy Cow Main", at: "2027-01-05" }] }; await a.w.IsoApp.buyersSave(bk);
  const bb = card()._model().bins.find((b) => b.summary === "Dairy Cow Backup");
  check(S.waitOf(card(), bb).some((w) => w.name === "Fay"), "a want for Dairy Cow Main is waiting on Backup too");
  // the Sale form on Backup takes Main's starter price
  const pre = card()._salePrefill("Dairy Cow Backup");
  check(pre && pre.price === 25 && pre.qty === 10, `Backup's Sale form takes the line's price (${JSON.stringify(pre)})`);
  // Breeder Money: one row for Main and Backup, Orange its own
  await L.saleForm(a, { bin: "Dairy Cow Main", qty: 5, price: 20, date: "2027-01-06" });
  await L.saleForm(a, { bin: "Dairy Cow Backup", qty: 5, price: 20, date: "2027-01-07" });
  await L.saleForm(a, { bin: "Orange Dairy Cow", qty: 5, price: 30, date: "2027-01-07" });
  const CH = a.w.ARC.ISOCHARTS;
  const rows = CH && CH.breeder ? CH.breeder(card()._model().money, "all", card()._model().bins).rows : null;
  if (rows) check(rows.filter((r) => /Dairy Cow/.test(r.key)).map((r) => r.key).sort().join("|") === "Dairy Cow|Orange Dairy Cow", `Breeder Money: one Dairy Cow row, Orange its own (${rows.map((r) => `${r.key} ${r.in}`).join(" | ")})`);
  else check(false, "Breeder Money's rows can be read");
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6951");
})().catch((e) => { console.error(e); process.exit(1); });
