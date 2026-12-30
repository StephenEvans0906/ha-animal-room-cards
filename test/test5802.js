// Leaflitter Log sheet (Siphon's, Dec 30 2026): + Log, then a colony and what you did: 2 taps for Misted Only, Fed Only,
// Protein (the last food), Top-Up, Looks Fine; a form kind (Note) opens the colony's History tab at that form; Purchase
// and Sale open the card's forms for that colony; Several Colonies logs a kind for every one picked, one save, one Undo;
// counts, splits, losses and money stay one colony at a time; Back steps out.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  const s = a.card._state;
  await a.click("#isofab", 100);
  check(a.$("#isosheetov") && a.$("#isosheett").textContent === "Log" && a.$$("[data-ltpick]").length === 4, "+ Log opens the sheet with every colony");
  check(a.$$("[data-ltpick]")[0].getAttribute("aria-checked") === "true", "the first colony is picked");
  await a.click('[data-ltpick="Duck"]', 50);
  check(a.$('[data-ltpick="Duck"]').getAttribute("aria-checked") === "true" && /Logging for Duck/.test(a.$(".bpick").textContent), "a tap picks Duck");
  await a.click('[data-ltkind="mistonly"]', 300);
  const e = a.logOf("Duck").slice(-1)[0];
  check(/✅ Duck Misted/.test(a.toast()) && e.event === "Misted & Fed" && e.note === "Misted Only" && !a.$("#isosheetov"), `Misted Only in 2 taps (${a.toast()})`);
  await a.click("#isofab", 100); await a.click('[data-ltpick="Zebra"]', 50); await a.click('[data-ltkind="fedonly"]', 300);
  check(/✅ Zebra Fed/.test(a.toast()) && a.logOf("Zebra").slice(-1)[0].note === "Fed Only", "Fed Only");
  await a.click("#isofab", 100); await a.click('[data-ltpick="Zebra"]', 50); await a.click('[data-ltkind="topup"]', 300);
  check(a.logOf("Zebra").slice(-1)[0].event === "Litter / Substrate Top-Up" && a.bin("Zebra").d.topup === "2026-12-24", "Top-Up logs and dates the bin");
  await a.click("#isofab", 100); await a.click('[data-ltpick="Cow"]', 50); await a.click('[data-ltkind="note"]', 200);
  check(s.open === "Cow" && s.ev === "Note" && a.$("#ov #ev").value === "Note" && a.$('[data-kdtab="log"]').getAttribute("aria-selected") === "true" && a.$('[data-kdtab="log"]').textContent === "History", "Note opens Cow's History tab at the Note form");
  await a.back(); await a.back();
  await a.click("#isofab", 100); await a.click('[data-ltpick="Cow"]', 50); await a.click('[data-ltkind="sale"]', 200);
  check(s.modal === "sale" && s.saleFor === "Cow", "Sale opens the sale form for Cow");
  await a.back();
  await a.click("#isofab", 100); await a.click('[data-ltpick="Orange"]', 50); await a.click('[data-ltkind="buy"]', 200);
  check(s.modal === "buy" && s.bfor === "Orange", "Purchase opens the purchase form for Orange");
  await a.back();
  // Several Colonies
  await a.click("#isofab", 100); await a.click("#ltmulti", 50);
  check(a.$$("[data-ltsel]").length === 4 && a.$$('[data-ltsel][aria-checked="true"]').length === 1, "Several Colonies: checkboxes, the picked one on");
  check(a.$('[data-ltkind="count"]').disabled && a.$('[data-ltkind="split"]').disabled && a.$('[data-ltkind="sale"]').disabled && !a.$('[data-ltkind="calcium"]').disabled, "count, split, money: one colony at a time");
  await a.click("#ltall", 50);
  check(a.$$('[data-ltsel][aria-checked="true"]').length === 4 && /4 Colonies/.test(a.$(".bpick").textContent), "Select All");
  await a.click('[data-ltsel="Cow"]', 50);
  await a.click('[data-ltkind="calcium"]', 50);
  check(/Calcium \(e\.g\. Cuttlebone\) For 3 Colonies/.test(a.$(".bpick").textContent) && a.$$("[data-ltfood]").length >= 2, "Calcium: the foods to pick from");
  await a.click("[data-ltfood]:nth-child(2)", 50);
  const food = a.$("[data-ltfood].on").dataset.ltfood, n0 = a.lists().log.length;
  await a.click("#ltgo", 900);
  check(/Calcium \(e\.g\. Cuttlebone\) For 3 Colonies: 3 Jobs Done/.test(a.toast()) && a.lists().log.length === n0 + 3, `3 entries, one toast (${a.toast()})`);
  check(["Zebra", "Duck", "Orange"].every((b) => a.logOf(b).slice(-1)[0].what === food && a.logOf(b).slice(-1)[0].event === "Calcium"), "each with the food picked");
  const u = a.w.document.getElementById("toastact"); u.click(); await tick(900);
  check(a.lists().log.length === n0, "one Undo takes all three back");
  // a Note for several needs its words; Back steps back to the colonies
  await a.click("#isofab", 100); await a.click("#ltmulti", 50); await a.click("#ltall", 50); await a.click('[data-ltkind="note"]', 50);
  await a.click("#ltgo", 200); check(/Type The Note First/.test(a.toast()), "an empty note isn't logged");
  await a.back(); check(a.$("#isosheetov") && a.$("#ltall"), "Back: back to the colonies");
  await a.back(); check(!a.$("#isosheetov"), "Back again closes the sheet");
  done();
})().catch((e) => { console.error(e); process.exit(1); });
