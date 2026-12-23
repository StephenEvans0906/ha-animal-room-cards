// Spreadsheet import (test188): livestock (name + count) come in as Added entries so the rows count from the log, names
// capitalized as the app saves them; purchases (date, item, price) as Money expenses with category, How Many and From; a
// mixed file gives both; Undo puts a changed tank back and is refused (nothing changed) once something was logged since.
const assert = require("assert");
const { bootApp, rec, tick } = require("./import-rig");
const I = require("../app/www/importer.js");
(async () => {
  const files = { "fishroom/tanks.json": JSON.stringify([rec("Planted 29", { id: "planted-29", name: "Planted 29", livestock: [], volume: 29, volumeUnit: "gal" })]) };
  const h = await bootApp(files);
  const { $ } = h;
  // livestock
  await h.open("stock.csv", "Tank,Species,Qty,Notes\nPlanted 29,neon tetra,12,from the club\nplanted 29,bn pleco (albino),1,\nPlanted 29,otocinclus,lots,\n");
  assert.strictEqual(h.colSel("Species").value, "live"); assert.strictEqual(h.colSel("Qty").value, "count");
  await h.check();
  assert.ok(/^1 Tank · 2 Livestock Rows · 1 Row Skipped$/.test($("si_sum").textContent), $("si_sum").textContent);
  assert.ok(/Can't Read The Count "lots"/.test($("si_skipped").textContent));
  await h.go();
  let t = h.tanks()[0];
  assert.deepStrictEqual(t.livestock.map((r) => [r.name, r.count]), [["Neon Tetra", 12], ["Bn Pleco (Albino)", 1]], "rows counted from the Added entries");
  const added = h.log().filter((e) => e.type === "added");
  assert.ok(added.every((e) => e.source === "import" && e.rid && e.fx && e.fx.tank === "planted-29"));
  assert.strictEqual(added[0].note, "from the club");
  // Undo puts the tank's rows back
  await h.undo();
  assert.deepStrictEqual(h.tanks()[0].livestock, [], "the tank as it was");
  assert.strictEqual(h.log().length, 0);
  // purchases: no tank column → No Tank offered (General)
  await h.open("purchases.csv", "Date,Item,Price,Category,Qty,Store\n11/2/2026,Fluval 307,$129.99,Equipment,1,Petco\n11/9/2026,cherry shrimp,30,Shrimp,10,Club Auction\n11/10/2026,Stuff,12.5,Misc,,\n11/11/2026,Broken,free,,,\n");
  assert.strictEqual(h.colSel("Item").value, "item"); assert.strictEqual(h.colSel("Price").value, "price"); assert.strictEqual(h.colSel("Store").value, "seller");
  assert.ok([...$("si_q_tank").options].some((o) => o.value === "__none__" && o.textContent === "No Tank"));
  assert.strictEqual($("si_q_tank").value, "__none__");
  await h.check();
  assert.ok(/^3 Purchases · 1 Row Skipped$/.test($("si_sum").textContent), $("si_sum").textContent);
  await h.go();
  const ex = h.log().filter((e) => e.type === "expense");
  const f = ex.find((e) => e.what === "Fluval 307");
  assert.deepStrictEqual([f.price, f.cat, f.count, f.seller, f.tankId], [129.99, "Equipment", 1, "Petco", null]);
  assert.strictEqual(ex.find((e) => /shrimp/i.test(e.what)).what, "Cherry Shrimp", "an animal purchase is capitalized");
  const st = ex.find((e) => e.what === "Stuff");
  assert.deepStrictEqual([st.cat, st.note], ["Other", "Category: Misc"], "an unknown category is kept in the note");
  // the card's Money sees them
  // mixed file: tests and livestock on the same rows
  await h.open("mixed.csv", "Date,Tank,pH,Fish,Count\n12/1/2026,Planted 29,7.2,Ember Tetra,10\n12/2/2026,Planted 29,7.1,,\n");
  await h.check();
  assert.ok(/2 Water Tests · 1 Livestock Row/.test($("si_sum").textContent), $("si_sum").textContent);
  await h.go();
  assert.deepStrictEqual(h.tanks()[0].livestock.map((r) => [r.name, r.count]), [["Ember Tetra", 10]]);
  // something logged on that tank since: Undo refused, nothing changed
  const n = h.log().length;
  const card = h.w.document.querySelector("fish-room-card");
  await card._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: "planted-29", type: "count", what: "Ember Tetra", count: 9 }, return_response: true });
  await tick(100);
  await h.undo();
  assert.ok(/⚠️ Not Undone: Planted 29 Was Changed Since The Import/.test(h.toast()), h.toast());
  assert.strictEqual(h.log().length, n + 1);
  // pure: undoOps refuses an entry logged on a new tank since
  const u = I.undoOps({ tanks: [{ uid: "a", summary: "N", description: JSON.stringify({ id: "n" }) }], log: [{ uid: "b", summary: "x", description: JSON.stringify({ id: "y", tankId: "n" }) }] }, { log: [], tanks: ["n"], before: {}, after: {}, madeDesc: { n: JSON.stringify({ id: "n" }) } });
  assert.ok(!u.ok && /Logged On An Imported Tank/.test(u.error));
  // review fixes: names matched exactly (never "Neon Tetra" into "Black Neon Tetra"); repeats in one file all come in;
  // an updated file brings in only what changed; a priced row with no tank in a test file still comes in
  {
    const P0 = { tanks: [], log: [], supplies: [], deleted: [] };
    const FL = require("../app/www/fishlogic.js");
    const sheet = (await I.readFile({ name: "s.csv", text: "Tank,Species,Count\nT,Black Neon Tetra,6\nT,Neon Tetra,10\nT,Neon Tetra,2\n" })).sheets[0], an = I.analyze(sheet);
    const p = await I.plan([{ sheet, an, mapping: an.mapping }], {}, { tanks: [] });
    assert.strictEqual(p.entries.length, 3, "the repeated line is its own entry"); assert.strictEqual(p.dupes, 0);
    const b = await I.build(P0, p, {}, FL);
    const t = b.ops.filter((o) => o.list === "tanks").map((o) => JSON.parse(o.description))[0];
    assert.deepStrictEqual(t.livestock.map((r) => [r.name, r.count]), [["Black Neon Tetra", 6], ["Neon Tetra", 12]]);
    // edited row: only the changed test comes in again, not the water change and feeding beside it
    const s1 = (await I.readFile({ name: "e.csv", text: "Date,Tank,pH,WC %,Fed\n1/12/2026,A,7.2,25,y\n" })).sheets[0], a1 = I.analyze(s1);
    const p1 = await I.plan([{ sheet: s1, an: a1, mapping: a1.mapping }], {}, { tanks: [] });
    const keys = new Set(p1.entries.map((e) => e.key));
    const s2 = (await I.readFile({ name: "e.csv", text: "Date,Tank,pH,WC %,Fed\n2026-01-12,A,7.3,25,y\n" })).sheets[0], a2 = I.analyze(s2);
    const p2 = await I.plan([{ sheet: s2, an: a2, mapping: a2.mapping }], {}, { tanks: [], keys });
    assert.deepStrictEqual(p2.entries.map((e) => e.kind), ["test"]); assert.strictEqual(p2.dupes, 2, "ISO dates match M/D/Y");
    // a long file with a value added for a day: only the new value
    const l1 = (await I.readFile({ name: "l.csv", text: "Date,Tank,Parameter,Value\n1/5/2026,A,pH,7\n" })).sheets[0], la = I.analyze(l1);
    const lp = await I.plan([{ sheet: l1, an: la, mapping: la.mapping }], {}, { tanks: [] });
    const lk = new Set(lp.entries.flatMap((e) => e.extra.importParts));
    const l2 = (await I.readFile({ name: "l.csv", text: "Date,Tank,Parameter,Value\n1/5/2026,A,pH,7\n1/5/2026,A,GH,8\n" })).sheets[0], lb = I.analyze(l2);
    const lp2 = await I.plan([{ sheet: l2, an: lb, mapping: lb.mapping }], {}, { tanks: [], keys: lk });
    assert.deepStrictEqual(lp2.entries.map((e) => e.vals), [{ gh: 8 }]);
    // a gallons water change: percent of the tank it goes into (Import Into), worked out when saving
    const g = (await I.readFile({ name: "g.csv", text: "Date,Tank,Water Change (gal)\n1/5/2026,Big,10\n" })).sheets[0], ga = I.analyze(g);
    const gp = await I.plan([{ sheet: g, an: ga, mapping: ga.mapping }], {}, { tanks: [] });
    const lists = { tanks: [{ uid: "u1", summary: "Forty", description: JSON.stringify({ id: "forty", name: "Forty", volume: 40, volumeUnit: "gal" }) }], log: [], supplies: [], deleted: [] };
    const gb = await I.build(lists, gp, { big: { id: "forty" } }, FL);
    assert.strictEqual(JSON.parse(gb.ops.find((o) => o.list === "log").description).pct, 25);
    // price with no item: said, not lost silently
    const c = (await I.readFile({ name: "c.csv", text: "Date,Tank,Temp,Cost\n1/5/2026,A,78,$5.00\n" })).sheets[0], ca = I.analyze(c);
    const cp = await I.plan([{ sheet: c, an: ca, mapping: ca.mapping }], {}, { tanks: [] });
    assert.ok(cp.problems.some((x) => /Price "\$5\.00" Has No Item Column/.test(x.reason)), JSON.stringify(cp.problems));
  }
  console.log("test188 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
