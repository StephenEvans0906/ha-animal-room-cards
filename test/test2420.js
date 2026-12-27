// Leaflitter flow after batch 4 (test2420): new features stay out of the way until they matter.
// Split: the New Bin Name box shows only while ➕ New Bin is picked and suggests the next number; a bin of another species
// or line says "· Other Line" in the Into list. Mold / Mites: the 4 common Problem Kinds first, the rest behind More….
// Edit Bin: the Line boxes fold away until a bin has a line. Money: a Sales Log row (Buyer Book, Available List) once
// something was sold. Available List: a line left off shows only its name. Today: the room card says its temperature once,
// and Welcome Back keeps Got It beside its title.
const { boot, check, done, tick } = require("./iso-boot.js");
const fs = require("fs"), path = require("path");

(async () => {
  const t = await boot(); await t.w.IsoApp.samples(); await tick(300);
  const { w } = t;

  // ---- Money: no sales yet → no Sales Log row; the samples have a sale → the row opens the Sales Log ----
  await t.tab("money");
  const row = t.$('.iso-app [data-isotool="sales"]');
  check(row && /Sales Log/.test(row.textContent) && /Buyer Book/.test(row.textContent), "Money has a Sales Log row once something was sold");
  await t.click(row, 120);
  check(t.$("#isotoolov") && /Sales Log/.test(t.$("#isotoolov").textContent) && t.$("#isoavailopen"), "it opens the Sales Log with the Available List");
  await t.click('#isotoolov [data-isotool=""]', 60);
  await t.tab("colonies");

  // ---- Split ----
  await t.click('[data-open="Dairy Cow"]', 80);
  t.type("#ev", "Split"); await tick(80);
  const nb = () => t.$("#fsplitnew");
  check(t.$("#fsplit").value === "\u0001new" && nb().style.display !== "none", "Into starts on ➕ New Bin with its name box showing");
  check(/Blank: Dairy Cow #2/.test(nb().placeholder), `the name box suggests the next number (${nb().placeholder})`);
  const opts = [...t.$("#fsplit").options].map((o) => o.textContent);
  check(opts.includes("Powder Orange · Other Line") && opts.includes("Rubber Ducky · Other Line"), `bins of another species say so in the list (${opts.join(" | ")})`);
  t.$("#fsplit").value = "Powder Orange"; t.$("#fsplit").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(20);
  check(nb().style.display === "none" && /Lines Stay Separate/.test(t.$("#fsplitwarn").textContent), "an existing bin hides the name box; the warning shows");
  await t.click("#fsplitnewbtn", 40);
  check(t.$("#fsplit").value === "\u0001new" && nb().style.display !== "none" && nb().value === "Dairy Cow #2", "Split Into A New Bin Instead brings the box back, filled");

  // ---- Problem Kind: 4 first, the rest behind More… ----
  t.type("#ev", "Mold / Mites"); await tick(80);
  const shown = () => t.$$("[data-fkind]").filter((x) => x.style.display !== "none").map((x) => x.textContent);
  check(shown().join() === "Mold,Grain Mites,Fungus Gnats,Phorid Flies" && t.$("#fkmore") && t.$$("[data-fkind]").length === 8, `4 kinds, then More… (${shown().join()})`);
  await t.click("#fkmore", 20);
  check(shown().length === 8 && !t.$("#fkmore"), "More… shows them all and goes away");
  await t.click('[data-fkind="Waterlogged"]', 10);
  check(t.$('[data-fkind="Waterlogged"]').classList.contains("on"), "a kind from behind More… can be picked");

  // ---- Edit Bin: Line folded until set ----
  await t.click("#editbtn", 80);
  const det = () => t.$("details.lineedit");
  check(det() && !det().open && det().querySelector("#ed_line"), "a bin with no line: the Line boxes are folded away");
  t.$("#ed_line").value = "Line B"; await t.click("#edsave", 300);
  check(t.bins().find((x) => x.name === "Dairy Cow").d.line === "Line B", "a line typed in the folded boxes saves");
  if (t.$("#close")) await t.click("#close");
  await t.click('[data-open="Dairy Cow"]', 80); await t.click("#editbtn", 80);
  check(det() && det().open, "a bin with a line: the Line boxes start open");

  // ---- Available List: a line left off shows only its name ----
  check(/\.isosell-av\.off \.row3 \{ display: none; \}/.test(w.ARC.ISOSELL.css), "an unticked line hides its boxes");

  // ---- Today ----
  const room = fs.readFileSync(path.join(__dirname, "../apps/isopod/src/isoroom.js"), "utf8");
  check(/"Last Reading"/.test(room), "the warm / cold room card says Last Reading under its heading, not Room Temperature again");
  check(/^\.iso-hhead \{ display: flex/m.test(fs.readFileSync(path.join(__dirname, "../apps/isopod/src/isolayout.js"), "utf8")), "Welcome Back's Got It sits beside its title");
  done("test2420");
})().catch((e) => { console.log("FAIL -", e && e.stack || e); process.exit(1); });
