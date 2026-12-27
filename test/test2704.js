// test2704 (Duet D6 #6): the Available List (a list buyers see) gives each Line its own line, so two lines of one species
// set in Edit Bin's Line box are never offered as one ("Dairy Cow (Line A)", "Dairy Cow (Line B)"); bins of one line still
// add up. The waitlist chip: a want for one Line shows on that Line's bins only; a want for the species on both.
const { boot, check, done, tick } = require("./iso-boot.js");
const { seed } = require("./test1350.js");

(async () => {
  const t = await boot({ freeColonies: 50 });
  const { w } = t, card = t.card, D = "2026-12-01";
  await seed(t, [
    ["isopod_add", { species: "Dairy Cow #1", count: "200", guide: "laevis-dairy-cow" }, D],
    ["isopod_add", { species: "Dairy Cow #2", count: "150", guide: "laevis-dairy-cow" }, D],
    ["isopod_add", { species: "Dairy Cow #3", count: "60", guide: "laevis-dairy-cow" }, D],
    ["isopod_add", { species: "Zebra", count: "80" }, D],
  ]);
  for (const [n, l] of [["Dairy Cow #1", "Line A"], ["Dairy Cow #2", "Line B"], ["Dairy Cow #3", "line a"]]) {
    if (t.$("#close")) await t.click("#close");
    await t.click(`[data-open="${n}"]`, 100);
    const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80);
    t.type("#ed_line", l); await t.click("#edsave", 200);
  }
  if (t.$("#close")) await t.click("#close");
  const S = w.ARC.ISOSELL, rows = S.lines(card, card._model());
  const by = Object.fromEntries(rows.map((r) => [r.line, r]));
  check(by["Dairy Cow (Line A)"] && by["Dairy Cow (Line B)"] && !by["Dairy Cow"], `one list line per Line (${rows.map((r) => r.line).join(" · ")})`);
  check(by["Dairy Cow (Line A)"].n === 260 && by["Dairy Cow (Line A)"].bins.length === 2 && by["Dairy Cow (Line B)"].n === 150, "bins of one line (case ignored) add up, the other line stays apart");
  check(by.Zebra && by.Zebra.n === 80, "a bin with no Line is its name, as before");
  const txt = S.availText(card, card._model());
  check(/Dairy Cow \(Line A\)/.test(txt) && /Dairy Cow \(Line B\)/.test(txt), `the list text names each line (${txt.replace(/\n/g, " / ")})`);
  // the waitlist chip
  await w.IsoApp.buyersSave({ v: 1, b: { sam: { name: "Sam", wants: [{ id: "w1", what: "Dairy Cow (Line B)", at: "2026-12-20" }] }, kai: { name: "Kai", wants: [{ id: "w2", what: "Dairy Cow", at: "2026-12-21" }] } } });
  const who = (n) => S.waitingFor(card, n).map((x) => x.name).sort().join(",");
  check(who("Dairy Cow #2") === "Kai,Sam" && who("Dairy Cow #1") === "Kai", `a Line B want shows on Line B only; a Dairy Cow want on both (${who("Dairy Cow #1")} / ${who("Dairy Cow #2")})`);
  await tick(10);
  done("test2704");
})().catch((e) => { console.log("FAIL -", (e && e.stack) || e); process.exit(1); });
