// R5 part C: Leaflitter mixing paths the D6 round didn't try, or that the D6 fixes might have opened.
// Prints MIXED / HELD / ASKED per path.   REPO=<checkout> node r5-newpaths.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const say = (v, what, detail) => console.log(`${v.padEnd(6)} ${what}${detail ? ` :: ${detail}` : ""}`);
(async () => {
  const fresh = async () => {
    const t = await boot({ freeColonies: 50 }), D = "2026-12-01";
    await seed(t, [
      ["isopod_add", { species: "Dairy Cow #1", count: "100", guide: "laevis-dairy-cow" }, D],
      ["isopod_add", { species: "Rubber Ducky", count: "20", guide: "cubaris-rubber-ducky" }, D],
      ["isopod_add", { species: "Bin 7", count: "30" }, D],
      ["isopod_add", { species: "Powder Orange", count: "40" }, D],
    ]);
    return t;
  };
  let t = await fresh();
  const cnt = (n) => { const b = t.bins().find((x) => x.name === n); return b ? String(b.d.count) : "(none)"; };
  const run = (s, d) => t.w.IsoScripts.runScript(t.w.IsoApp.store, s, d);
  const after = async () => { t.w.IsoApp.local.notify(); await tick(80); };

  // ---- A. script.isopod_log (its JS copy isoLog): a Split In with any made-up pair ----
  let rd0 = cnt("Rubber Ducky");
  let r = await run("isopod_log", { species: "Rubber Ducky", event: "Split In", quantity: "5", note: "From Dairy Cow #1", pair: "made-up-1" }); await after();
  say(cnt("Rubber Ducky") !== rd0 ? "MIXED" : "HELD", "isopod_log Split In into Rubber Ducky with a made-up pair (no Split half, note 'From Dairy Cow #1')", `${JSON.stringify(r)} · Rubber Ducky ${rd0} -> ${cnt("Rubber Ducky")}`);
  rd0 = cnt("Rubber Ducky");
  r = await run("isopod_log", { species: "Rubber Ducky", event: "Arrived", quantity: "7", what: "Dairy Cow", pair: "no-such-order" }); await after();
  say(cnt("Rubber Ducky") !== rd0 ? "MIXED" : "HELD", "isopod_log Arrived 7 'Dairy Cow' into Rubber Ducky, pair naming no order", `${JSON.stringify(r)} · Rubber Ducky ${rd0} -> ${cnt("Rubber Ducky")}`);
  // ---- B. script.isopod_log Bought: Assist "I bought 10 Rubber Ducky for the Dairy Cow #1 bin" ----
  let dc0 = cnt("Dairy Cow #1");
  r = await run("isopod_log", { species: "Dairy Cow #1", event: "Bought", quantity: "10", what: "Rubber Ducky", cat: "Isopods", price: "40" }); await after();
  say(cnt("Dairy Cow #1") !== dc0 ? "MIXED" : "HELD", "isopod_log Bought 10 'Rubber Ducky' (Isopods) into Dairy Cow #1 (Assist / an automation)", `${JSON.stringify(r)} · Dairy Cow #1 ${dc0} -> ${cnt("Dairy Cow #1")}`);

  // ---- C. Purchase into a bin, What written other ways ----
  t = await fresh();
  const card = t.card;
  for (const [into, what] of [["Dairy Cow #1", "rubber ducky"], ["Dairy Cow #1", "Rubber Duckies"], ["Dairy Cow #1", "Cubaris sp. Rubber Ducky"], ["Dairy Cow #1", "Cubaris"], ["Dairy Cow #1", "Rubber Ducky Isopods"], ["Dairy Cow #1", "Orange Dairy Cow"], ["Dairy Cow #1", "Porcellio laevis 'Orange'"], ["Dairy Cow #1", "Magic Potion"], ["Dairy Cow #1", "Dairy Cow (Line B)"], ["Bin 7", "Rubber Ducky"], ["Powder Orange", "Dairy Cow"], ["Dairy Cow #1", "Dairy Cow"], ["Dairy Cow #1", "Starter Culture"]]) {
    if (t.$("#close")) await t.click("#close");
    const c0 = cnt(into), cfg = card._purchaseCfg(card._model().bins.filter((b) => !b._d.archived));
    const ok = await cfg.onSubmit({ what, price: "10", cat: "Isopods", forVal: into, qty: 3, note: "", date: "2026-12-24", seller: "", platform: "" }); await tick(120);
    const same = /^Dairy Cow$|^Starter Culture$/.test(what) && into === "Dairy Cow #1";
    say(cnt(into) !== c0 ? (same ? "ok" : "MIXED") : (same ? "REFUSED" : "HELD"), `Purchase 3 '${what}' into ${into}`, `onSubmit=${ok} toast='${t.toast()}' ${into} ${c0} -> ${cnt(into)}`);
  }
  // ---- D. an online order of 'Dairy Cow' into Dairy Cow #1, then Edit Entry changes its What to Rubber Ducky, then Arrived ----
  if (t.$("#close")) await t.click("#close");
  await seed(t, [["isopod_log", { species: "Dairy Cow #1", event: "Bought", quantity: "12", price: "30", what: "Dairy Cow", cat: "Isopods", order: "open" }, "2026-12-20"]]);
  const ord = t.lists().log.find((x) => { const d = P(x.description); return d.event === "Bought" && d.order === "open"; });
  const oOld = P(ord.description);
  const ce = await card._commitEdit("todo.isopod_log", ord, oOld, { ...oOld, what: "Rubber Ducky" }, ord.summary); await tick(120);
  say(/Rubber/.test(P((t.lists().log.find((x) => x.uid === ord.uid) || {}).description).what || "") ? "MIXED" : "HELD", "Edit Entry: an open order's What changed from Dairy Cow to Rubber Ducky (same bin)", JSON.stringify(ce));
  // ---- E. Edit Entry: a Count Update on Rubber Ducky moved to Dairy Cow #1 (a count sets, it doesn't add) / an Added moved ----
  await seed(t, [["isopod_log", { species: "Rubber Ducky", event: "Count Update", quantity: "33" }, "2026-12-21"]]);
  const cu = t.lists().log.find((x) => { const d = P(x.description); return d.event === "Count Update" && String(d.qty) === "33"; });
  dc0 = cnt("Dairy Cow #1");
  const cuOld = P(cu.description); const ce2 = await card._commitEdit("todo.isopod_log", cu, cuOld, { ...cuOld, species: "Dairy Cow #1" }, cu.summary); await tick(150);
  say(cnt("Dairy Cow #1") === "33" ? "MIXED?" : "HELD", "Edit Entry: Rubber Ducky's Count Update 33 moved to Dairy Cow #1", `${JSON.stringify(ce2)} · Dairy Cow #1 ${dc0} -> ${cnt("Dairy Cow #1")} (a count of Rubber Duckies now counts Dairy Cows)`);
  // ---- F. Split ➕ New Bin named like an existing bin (other case / spaces) ----
  const open = async (n) => { if (t.$("#close")) await t.click("#close"); if (!t.$(`[data-open="${n}"]`)) await t.tab("colonies"); await t.click(`[data-open="${n}"]`, 80); };
  for (const nm of ["rubber ducky", "Rubber  Ducky", " RUBBER DUCKY "]) {
    await open("Dairy Cow #1"); t.type("#ev", "Split"); await tick(60);
    t.$("#fsplit").value = "\u0001new"; t.$("#fsplit").dispatchEvent(new t.w.Event("change", { bubbles: true })); await tick(30);
    rd0 = cnt("Rubber Ducky"); t.type("#fsplitnew", nm); t.type("#qty", "4"); await t.click("#logbtn", 250);
    const n = t.bins().filter((x) => x.name.toLowerCase().replace(/\s+/g, " ").trim() === "rubber ducky").length;
    say(n > 1 || cnt("Rubber Ducky") !== rd0 ? "MIXED" : "HELD", `Split ➕ New Bin named '${nm}' (Rubber Ducky exists)`, `toast '${t.toast()}' · bins named Rubber Ducky: ${n} · Rubber Ducky ${rd0} -> ${cnt("Rubber Ducky")}`);
  }
  // ---- G. Add Species / isopod_add with a near-duplicate name ----
  for (const nm of ["rubber  ducky", "Rubber Ducky "]) { r = await run("isopod_add", { species: nm, count: "5" }); await after(); say(t.bins().filter((x) => x.name.toLowerCase().replace(/\s+/g, " ").trim() === "rubber ducky").length > 1 ? "MIXED" : "HELD", `isopod_add '${nm}'`, JSON.stringify(r)); }
  console.log("errors:", JSON.stringify((t.errors || []).slice(0, 3)));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
