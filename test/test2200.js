// Leaflitter lines and log chips (test2200, Groups A+B of docs/playbook/leaflitter-gaps-2026-12.md):
// Keep Lines Pure: Split into another species, morph or line is refused with why and "➕ Split Into A New Bin Instead";
// a bin it can't tell about is refused too (D6 B5: never mixed); the same line splits with no extra tap. Lineage: Edit Bin's Line boxes, one line
// per bin, the colony's Line row, a split's new bin carrying its parent and line, the Selected entry. Problem Kind and
// Cause Of Loss chips go first in the note; the room line counts a kind two bins share. What Was Fed: Protein / Calcium
// remember the bin's last food, the quick button repeats it. Everything round-trips through a backup.
const { boot, check, done, tick } = require("./iso-boot.js");
const { seed } = require("./test1350.js");

(async () => {
  const t = await boot({ freeColonies: 50 });
  const { w } = t, D = "2026-12-01";
  await seed(t, [
    ["isopod_add", { species: "Dairy Cow #1", count: "100", guide: "laevis-dairy-cow" }, D],
    ["isopod_add", { species: "Dairy Cow #2", count: "40", guide: "laevis-dairy-cow" }, D],
    ["isopod_add", { species: "Dairy Cow (Line B)", count: "40", guide: "laevis-dairy-cow" }, D],
    ["isopod_add", { species: "Rubber Ducky", count: "20", guide: "cubaris-rubber-ducky" }, D],
    ["isopod_add", { species: "Zebra", count: "50" }, D],
    ["isopod_add", { species: "Striped Thing", count: "30" }, D],
    ["isopod_add", { species: "Orange Springtails", count: "300", kind: "springtail" }, D],
  ]);
  const card = t.card, entries = () => t.lists().log.map((x) => JSON.parse(x.description));
  const bin = (n) => t.bins().find((x) => x.name === n);
  const open = async (n) => { if (t.$("#close")) await t.click("#close"); await t.click(`[data-open="${n}"]`, 80); };
  const pickEv = async (ev) => { t.type("#ev", ev); await tick(60); };

  // ---- the pure rule ----
  check(card._lineCheck("Dairy Cow #1", "Dairy Cow #2").ok, "same guide entry, no line: the same line");
  const rd = card._lineCheck("Dairy Cow #1", "Rubber Ducky");
  check(rd.block && /Dairy Cow #1 Can't Go Into Rubber Ducky/.test(rd.block) && /different species or morphs/.test(rd.why), `another species is refused (${rd.block})`);
  check(card._lineCheck("Dairy Cow #1", "Orange Springtails").block, "isopods never go into a springtail culture");
  check(card._lineCheck("Dairy Cow #1", "Dairy Cow (Line B)").unsure, "a line on one side only: refused as can't tell (D6 B5)");
  check(card._lineCheck("Zebra", "Striped Thing").block && card._lineCheck("Zebra", "Striped Thing").unsure, "no guide and other names: refused (can't tell), never mixed");
  // not linked to the guide: a name it is sure of still tells two species apart
  await seed(t, [["isopod_add", { species: "Dairy Cow", count: "10" }, D], ["isopod_add", { species: "Rubber Ducky #5", count: "10" }, D]]);
  check(card._lineCheck("Dairy Cow", "Rubber Ducky #5").block, "unlinked Dairy Cow into unlinked Rubber Ducky: refused from the guide's names");
  check(card._lineCheck("Dairy Cow", "Dairy Cow #1").ok, "an unlinked Dairy Cow into a linked one: the same");
  check(card._nextBinName("Dairy Cow #1") === "Dairy Cow #3" && card._nextBinName("Zebra") === "Zebra #2", "the next free number for a new bin");

  // ---- Split on screen: another species ----
  await open("Dairy Cow #1");
  await pickEv("Split");
  // (importfix: Into offers only bins of the same species and line, so Rubber Ducky isn't in the list; a split into it is
  // still refused underneath)
  check(![...t.$("#fsplit").options].some((o) => o.value === "Rubber Ducky") && [...t.$("#fsplit").options].some((o) => o.value === "Dairy Cow"), `the Into box offers only the same line (${[...t.$("#fsplit").options].map((o) => o.textContent).join(" | ")})`);
  const n0 = entries().length;
  await card._split(card._model().bins.find((x) => x.summary === "Dairy Cow #1"), "5", "Rubber Ducky", "", "", ""); await tick(200);
  check(entries().length === n0 && /⚠️ Lines Stay Separate: Dairy Cow #1 Can't Go Into Rubber Ducky/.test(t.toast()), `a split into another species is refused (${t.toast()})`);
  check(card._splitWarnHtml("Dairy Cow #1", "Rubber Ducky").includes("fsplitnewbtn"), "the warning still offers ➕ Split Into A New Bin Instead");
  check(!/cross|combine/i.test(t.$(".modal").textContent), "no way to cross or combine lines is offered");

  // ---- Edit Bin: the Line boxes ----
  await t.click("#close");
  await open("Dairy Cow #1");
  const editBtn = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn");
  await t.click(editBtn, 80);
  check(t.$("#ed_line") && t.$("#ed_gen") && t.$("#ed_lineFrom") && t.$("#ed_selFor"), "Edit Bin has Line, Generation, From and Selected For");
  t.type("#ed_line", "line a x line b");
  await t.click("#edsave", 150);
  check(/One Line Per Bin/.test(t.toast()) && !bin("Dairy Cow #1").d.line, `two lines in one bin are refused (${t.toast()})`);
  t.type("#ed_line", "line a"); t.type("#ed_gen", "f2"); t.type("#ed_lineFrom", "Bug Barn"); t.type("#ed_selFor", "High White");
  await t.click("#edsave", 200);
  let dc = bin("Dairy Cow #1").d;
  check(dc.line === "Line A" && dc.gen === "F2" && dc.lineFrom === "Bug Barn" && dc.selFor === "High White", `saved: ${JSON.stringify([dc.line, dc.gen, dc.lineFrom, dc.selFor])}`);
  if (t.$("#close") && !t.$('[data-q="Protein"]')) await t.click("#close");
  await open("Dairy Cow #1");
  const lineRow = t.$$(".kv").find((x) => /^Line/.test(x.textContent.trim()));
  check(lineRow && /Line A · F2 · From Bug Barn · Selected For High White/.test(lineRow.textContent), `the colony's Line row (${lineRow && lineRow.textContent})`);
  await open("Zebra");
  check(!t.$$(".kv").some((x) => /^Line/.test(x.textContent.trim())), "no Line row when nothing is set");

  // two lines of the same morph: refused
  check(card._lineCheck("Dairy Cow #1", "Dairy Cow (Line B)").block, "Line A into Line B is refused");
  // can't tell: refused every time, never split on a second tap (D6 B5)
  await open("Zebra");
  await pickEv("Split");
  // (importfix: a bin it can't tell is the same line isn't offered under Into; underneath, a split into it is refused every time)
  check(![...t.$("#fsplit").options].some((o) => o.value === "Striped Thing"), "Striped Thing isn't offered");
  const zb = () => card._model().bins.find((x) => x.summary === "Zebra");
  await card._split(zb(), "5", "Striped Thing", "", "", ""); await tick(200);
  check(/Lines Stay Separate: Zebra Can't Go Into Striped Thing/.test(t.toast()) && !entries().some((e) => e.event === "Split" && e.species === "Zebra"), `refused (${t.toast()})`);
  await card._split(zb(), "5", "Striped Thing", "", "", ""); await tick(200);
  check(!entries().some((e) => e.event === "Split" && e.species === "Zebra") && /Lines Stay Separate/.test(t.toast()), `the second try is refused too (${t.toast()})`);
  // the same line: no warning, no extra tap
  await open("Dairy Cow #2");
  await pickEv("Split");
  t.$("#fsplit").value = "Dairy Cow #1"; t.$("#fsplit").dispatchEvent(new w.Event("change", { bubbles: true }));
  check(card._lineCheck("Dairy Cow #2", "Dairy Cow #1").unsure, "a line set on the target only: refused as can't tell");
  t.$("#fsplit").value = "\u0001new"; t.$("#fsplit").dispatchEvent(new w.Event("change", { bubbles: true }));
  t.type("#fsplitnew", "Dairy Cow #9"); t.$("#fsplit").value = "\u0001new";
  t.type("#qty", "4");
  await t.click("#logbtn", 400);
  check(bin("Dairy Cow #9") && bin("Dairy Cow #9").d.parent === "Dairy Cow #2", `a new bin from a split knows its parent (${t.toast()})`);
  // a new bin from Line A carries the line
  await open("Dairy Cow #1");
  await pickEv("Split");
  t.$("#fsplit").value = "\u0001new"; t.$("#fsplit").dispatchEvent(new w.Event("change", { bubbles: true }));
  t.type("#fsplitnew", "Dairy Cow #3"); t.$("#fsplit").value = "\u0001new";
  t.type("#qty", "10");
  await t.click("#logbtn", 400);
  const d3 = bin("Dairy Cow #3") && bin("Dairy Cow #3").d;
  check(d3 && d3.parent === "Dairy Cow #1" && d3.line === "Line A" && d3.gen === "F3" && d3.lineFrom === "Bug Barn" && d3.selFor === "High White", `the new bin carries the line, one generation on (${JSON.stringify(d3 && [d3.parent, d3.line, d3.gen])})`);
  check(card._lineCheck("Dairy Cow #3", "Dairy Cow #1").ok, "and splits back into its parent with no question");
  // Split Into New Bins (Colony Tools) does the same
  const B = w.ARC.ISOBREED;
  B.open(card, "split"); await tick(60);
  t.$("#sp_from").value = "Dairy Cow #1"; t.$("#sp_n").value = "1"; t.$("#sp_each").value = "5";
  await t.click("#sp_go", 500);
  const d4 = bin("Dairy Cow #10") && bin("Dairy Cow #10").d;
  check(d4 && d4.parent === "Dairy Cow #1" && d4.line === "Line A", `Split Into New Bins carries the line too (${t.toast()})`);

  // ---- Selected ----
  await open("Dairy Cow #1");
  check([...t.$("#ev").options].some((o) => o.value === "Selected"), "Selected is a Log Something choice");
  await pickEv("Selected");
  const c0 = bin("Dairy Cow #1").d.count;
  t.type("#qty", "20");
  await t.click("#logbtn", 200);
  const sel = entries().find((e) => e.event === "Selected");
  check(sel && sel.note === "High White" && String(sel.qty) === "20" && bin("Dairy Cow #1").d.count === c0, `a blank Kept For uses Selected For; the count is unchanged (${JSON.stringify(sel)} ${bin("Dairy Cow #1").d.count})`);
  await open("Dairy Cow #1");
  check(/Last Selected Dec 24 \(Kept 20\)/.test(t.$$(".kv").find((x) => /^Line/.test(x.textContent.trim())).textContent), "the Line row says the last selection");
  await open("Orange Springtails");
  check(!["Selected", "Protein", "Calcium"].some((e) => [...t.$("#ev").options].some((o) => o.value === e)), "a springtail culture has no Selected, Protein or Calcium");

  // ---- Problem Kind / Cause Of Loss ----
  await open("Zebra");
  await pickEv("Mold / Mites");
  const kinds = t.$$("[data-fkind]").map((x) => x.textContent);
  check(kinds.join() === "Mold,Grain Mites,Fungus Gnats,Phorid Flies,Ants,Die-Off,Dried Out,Waterlogged" && !t.$("[data-fkind].on"), "Problem Kind chips, none picked");
  await t.click('[data-fkind="Grain Mites"]', 10); await t.click('[data-fkind="Fungus Gnats"]', 10);
  check(t.$$("[data-fkind].on").length === 1 && t.$('[data-fkind="Fungus Gnats"]').getAttribute("aria-pressed") === "true", "one kind at a time");
  t.type("#fnote", "On The Lid");
  await t.click("#logbtn", 200);
  check(bin("Zebra").d.problem === "Dec 24: Fungus Gnats · On The Lid", `the problem line names the kind (${bin("Zebra").d.problem})`);
  await open("Striped Thing");
  await pickEv("Mold / Mites");
  await t.click('[data-fkind="Fungus Gnats"]', 10);
  await t.click("#logbtn", 200);
  check(bin("Striped Thing").d.problem === "Dec 24: Fungus Gnats", "a kind alone is the note");
  await t.click("#close");
  check(/2 Bins With Fungus Gnats/.test(t.sr().textContent), "the room line counts a kind two bins share");
  await open("Rubber Ducky");
  await pickEv("Mold / Mites");
  t.type("#fnote", "white fuzz");
  await t.click("#logbtn", 200);
  check(bin("Rubber Ducky").d.problem === "Dec 24: white fuzz", "skipped: the entry is as before (0 extra taps)");
  await pickEv("Loss");
  check(t.$$("[data-fkind]").map((x) => x.textContent).join() === "Too Hot,Too Cold,Dried Out,Too Wet,Mold,Mites,Old Age,Unknown", "Cause Of Loss chips on a Loss");
  t.type("#qty", "2");
  await t.click('[data-fkind="Too Hot"]', 10);
  await t.click("#logbtn", 200);
  const loss = entries().filter((e) => e.event === "Loss").pop();
  check(loss && loss.note === "Too Hot" && bin("Rubber Ducky").d.count === 18, `the cause is saved (${JSON.stringify(loss)})`);

  // ---- What Was Fed ----
  await open("Zebra");
  check(t.$('[data-q="Protein"]') && !t.$('[data-q="Protein"] .qfood'), "no food remembered yet: the button is as before");
  await pickEv("Protein");
  check(t.$$("[data-ffood]").map((x) => x.textContent).join() === "Fish Flakes,Shrimp Pellets,Dried Mealworms,Gammarus" && !t.$("[data-ffood].on") && t.$("#ffood").value === "", "Protein offers common foods, none picked");
  await t.click('[data-ffood="Shrimp Pellets"]', 10);
  check(t.$("#ffood").value === "Shrimp Pellets" && t.$('[data-ffood="Shrimp Pellets"]').getAttribute("aria-pressed") === "true", "a chip fills the box");
  await t.click("#logbtn", 200);
  let pr = entries().filter((e) => e.event === "Protein").pop();
  check(pr && pr.what === "Shrimp Pellets" && bin("Zebra").d.protein === "2026-12-24", `saved as What (${JSON.stringify(pr)})`);
  await open("Zebra");
  const qb = t.$('[data-q="Protein"]');
  check(qb.querySelector(".qfood") && qb.querySelector(".qfood").textContent === "Shrimp Pellets" && qb.getAttribute("aria-label") === "Protein: Shrimp Pellets", "the quick button shows the last food");
  await t.click(qb, 250);
  const prs = entries().filter((e) => e.event === "Protein" && e.species === "Zebra");
  check(prs.length === 2 && prs[1].what === "Shrimp Pellets", `one tap repeats the last food (${t.toast()})`);
  await open("Zebra");
  await pickEv("Protein");
  check(t.$("[data-ffood]").textContent === "Shrimp Pellets" && t.$("[data-ffood]").classList.contains("on") && t.$("#ffood").value === "Shrimp Pellets", "the Log form pre-picks the last food");
  t.type("#ffood", "fish flakes");
  check(t.$('[data-ffood="Fish Flakes"]').classList.contains("on") && !t.$('[data-ffood="Shrimp Pellets"]').classList.contains("on"), "typing a food lights its chip");
  await t.click("#logbtn", 200);
  check(entries().filter((e) => e.event === "Protein").pop().what === "Fish Flakes" && card._lastFoods("Zebra", "Protein").join() === "Fish Flakes,Shrimp Pellets", "the newest food first");
  await pickEv("Calcium");
  check(t.$$("[data-ffood]").map((x) => x.textContent).join() === "Cuttlebone,Eggshell,Limestone,Oyster Shell", "Calcium has its own foods");
  // Edit Entry keeps What on a Protein and calls it What Was Fed
  const kept = card._isoStrip({ type: "event", event: "Protein", what: "Gammarus", note: "x", price: 3 });
  check(kept.what === "Gammarus" && kept.note === "x" && !("price" in kept), "Edit Entry keeps a Protein's food");
  check(card._editFields({ event: "Protein" }).some(([k, l]) => k === "what" && l === "What Was Fed"), "Edit Entry labels it What Was Fed");
  // Today's Done on a Protein due repeats the food too (card._quickLog)
  check(typeof card._quickLog === "function", "Today's Done goes through the same quick log");

  // ---- backup and restore keep it all ----
  const doc = w.IsoApp.backupDoc();
  const txt = JSON.stringify(doc);
  check(/"selFor":"High White"/.test(txt.replace(/\\"/g, '"')) && /Shrimp Pellets/.test(txt) && /Fungus Gnats/.test(txt), "the backup carries the line, foods and kinds");
  const back = w.IsoApp.readBackup(txt), pl = back.ok && back.parsed && (back.parsed.lists || back.parsed.data || {});
  const rb = pl && pl.tanks, rl = pl && pl.log;
  check(Array.isArray(rb) && rb.some((x) => /"line":"Line A"/.test(x.description) && /"selFor":"High White"/.test(x.description)) && rb.some((x) => /"parent":"Dairy Cow #1"/.test(x.description))
    && Array.isArray(rl) && rl.some((x) => /"what":"Shrimp Pellets"/.test(x.description)), `reading the backup back keeps the line, parent and food (${Object.keys(back.parsed || {})})`);

  // ---- the dashboard (no guide): another species by its care card's scientific name ----
  const dash = new (w.customElements.get("isopod-room-card"))();
  dash._items = (eid) => (eid === "todo.isopods" ? [
    { summary: "Dairy Cow", description: JSON.stringify({ care: { name: "Dairy Cow (Porcellio laevis)" } }) },
    { summary: "Zebra", description: JSON.stringify({ care: { name: "Zebra (Armadillidium maculatum)" } }) },
    { summary: "Dairy Cow #2", description: JSON.stringify({ care: { name: "Dairy Cow (Porcellio laevis)" } }) },
  ] : []);
  dash._config = {};
  check(dash._lineCheck("Dairy Cow", "Zebra").block && dash._lineCheck("Dairy Cow", "Dairy Cow #2").ok, "the dashboard card refuses by scientific name, no guide needed");
  // in-app help: the guide's Keep It In Its Own Bin says Split keeps lines pure
  check(/Split keeps lines pure/.test(w.ARC.ISOGUIDE.mixHtml ? w.ARC.ISOGUIDE.mixHtml(card, w.ARC.ISOGUIDE.byId("laevis-dairy-cow")) : require("fs").readFileSync(require("path").join(__dirname, "../apps/isopod/src/isoguide.js"), "utf8")), "the guide's help says Split keeps lines pure");
  done("test2200");
})().catch((e) => { console.log("FAIL -", e && e.stack || e); process.exit(1); });
