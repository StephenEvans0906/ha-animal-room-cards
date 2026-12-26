// D6 Leaflitter: two lines of Dairy Cow kept apart with Edit Bin's Line box (the way the Lineage feature asks), named
// Dairy Cow #1 and Dairy Cow #2. What do the Available List (a list buyers see) and the waitlist chip do with them?
//   REPO=<checkout> node d6-avail.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
(async () => {
  const t = await boot({ freeColonies: 50 });
  const { w } = t, card = t.card;
  await seed(t, [["isopod_add", { species: "Dairy Cow #1", count: "200", guide: "laevis-dairy-cow" }, "2026-12-01"], ["isopod_add", { species: "Dairy Cow #2", count: "150", guide: "laevis-dairy-cow" }, "2026-12-01"]]);
  // Edit Bin: Line A on #1, Line B on #2 (as a keeper would)
  for (const [n, l] of [["Dairy Cow #1", "Line A"], ["Dairy Cow #2", "Line B"]]) {
    if (t.$("#close")) await t.click("#close");
    await t.click(`[data-open="${n}"]`, 100);
    const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80);
    t.type("#ed_line", l); await t.click("#edsave", 200);
  }
  console.log("bins:", t.bins().map((x) => `${x.name} line=${x.d.line} count=${x.d.count}`).join(" · "));
  console.log("lineCheck #1 -> #2:", JSON.stringify(card._lineCheck("Dairy Cow #1", "Dairy Cow #2")));
  const L = w.ARC.ISOSELL;
  const c = card._model();
  const rows = L.lines(card, c);
  console.log("Available List rows:", JSON.stringify(rows.map((r) => ({ line: r.line, bins: r.bins.map((b) => b.summary), n: r.n, ready: r.ready, size: r.size, price: r.price }))));
  try { console.log("Available List text:\n" + L.availText(card, c)); } catch (e) { console.log("availText:", e.message); }
  console.log(rows.length === 1 && rows[0].bins.length === 2 ? "MIXED  one Available List line for two lines (Line A and Line B) with their counts added" : "HELD");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
