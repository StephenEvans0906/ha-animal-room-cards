// test2700 (Duet D6 B1, B2, B5, #7, #12, #13, #14): Keep Lines Pure in the Leaflitter app (the guide loaded). Purchase into a
// bin refuses another species (B1); Edit Entry can't turn an entry into a Split / Split In / Arrived, and can't move counted
// animals into another species' bin (B2); a Split into a bin it can't tell about is refused every time, never on a second
// tap (B5); a blank New Bin name takes the next number (#13); the One Line Per Bin rule catches more ways of writing two
// lines and runs on Add Species, rename and Add Several Bins (#12); a rename moves its splits' parent (#7); a morph's guide
// subtitle doesn't repeat its species (#14).
const { boot, check, done, tick } = require("./iso-boot.js");
const { seed } = require("./test1350.js");
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };

(async () => {
  const t = await boot({ freeColonies: 50 });
  const { w } = t, D = "2026-12-01";
  await seed(t, [
    ["isopod_add", { species: "Dairy Cow #1", count: "100", guide: "laevis-dairy-cow" }, D],
    ["isopod_add", { species: "Rubber Ducky", count: "20", guide: "cubaris-rubber-ducky" }, D],
    ["isopod_add", { species: "Bin 7", count: "30" }, D],
    ["isopod_add", { species: "Powder Orange", count: "40" }, D],
    ["isopod_add", { species: "Zebra", count: "50" }, D],
  ]);
  const card = t.card, bin = (n) => t.bins().find((x) => x.name === n), cnt = (n) => String((bin(n) || { d: {} }).d.count);
  const ents = () => t.lists().log.map((x) => P(x.description));
  const open = async (n) => { if (t.$("#close")) await t.click("#close"); if (!t.$(`[data-open="${n}"]`)) await t.tab("colonies"); await t.click(`[data-open="${n}"]`, 80); };
  const buy = (o) => card._purchaseCfg(card._model().bins.filter((b) => !b._d.archived)).onSubmit({ price: "30", cat: "Isopods", qty: 6, note: "", date: "2026-12-24", seller: "", platform: "", ...o });

  // ---- B1: Purchase ----
  check(!(await buy({ what: "Rubber Ducky", forVal: "Dairy Cow #1" })) && cnt("Dairy Cow #1") === "100" && /Lines Stay Separate: Rubber Ducky Can't Go Into Dairy Cow #1/.test(t.toast()), `Purchase of Rubber Ducky into Dairy Cow #1 is refused (${t.toast()})`);
  check(!(await buy({ what: "Rubber Ducky", forVal: "Powder Orange" })) && cnt("Powder Orange") === "40", `the guide knows both names: refused for an unlinked bin too (${t.toast()})`);
  check(!(await buy({ what: "Rubber Ducky", forVal: "Dairy Cow #1", cat: "Isopods" })) && !ents().some((e) => e.event === "Bought" && e.species === "Dairy Cow #1"), "nothing logged");
  w.IsoApp.card._state.iOrder = true;
  check(!(await buy({ what: "Rubber Ducky", forVal: "Dairy Cow #1" })) && !ents().some((e) => e.order === "open"), "an online order into another species' bin is refused too (it would add on Arrived)");
  w.IsoApp.card._state.iOrder = false;
  check(await buy({ what: "Starter Add-On", forVal: "Rubber Ducky" }), `a What that names no species is fine (${t.toast()})`);
  check(await buy({ what: "Dairy Cow", forVal: "Dairy Cow #1" }) && cnt("Dairy Cow #1") === "106", `the bin's own species adds (${t.toast()})`);
  check(await buy({ what: "Cork Bark", forVal: "Rubber Ducky", cat: "Supplies", qty: 1 }), "a supply bought for a bin is never checked");
  // on screen
  await t.tab("money"); await t.click("#buyopen", 80);
  t.$("#bfor").value = "Powder Orange"; t.$("#bfor").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(40);
  t.type("#bwhat", "Rubber Ducky"); t.$("#bcat").value = "Isopods"; t.$("#bcat").dispatchEvent(new w.Event("change", { bubbles: true }));
  t.type("#bqty", "6"); t.type("#bprice", "30"); await t.click("#bsave", 250);
  check(cnt("Powder Orange") === "40" && /Lines Stay Separate/.test(t.toast()), `the Purchase form on screen is refused (${t.toast()})`);
  if (t.$("#close")) await t.click("#close");

  // ---- B2: Edit Entry ----
  const evs = card._editOptions("event", { event: "Note" }).map((x) => x[0]);
  check(!evs.includes("Split") && !evs.includes("Split In") && !evs.includes("Arrived"), `Edit Entry offers no Split / Split In / Arrived (${evs.join(", ")})`);
  check(card._editOptions("event", { event: "Split In" }).map((x) => x[0]).includes("Split In"), "a Split In keeps its own event in the list");
  await seed(t, [["isopod_log", { species: "Rubber Ducky", event: "Bought", quantity: "8", price: "40", what: "Rubber Ducky", cat: "Isopods" }, "2026-12-20"], ["isopod_log", { species: "Dairy Cow #1", event: "Loss", quantity: "6" }, "2026-12-24"]]);
  const find = (f) => t.lists().log.find((x) => f(P(x.description)));
  const rdBuy = find((d) => d.event === "Bought" && d.species === "Rubber Ducky" && String(d.qty) === "8"), dc0 = cnt("Dairy Cow #1"), rd0 = cnt("Rubber Ducky");
  const o1 = P(rdBuy.description);
  const e1 = await card._commitEdit("todo.isopod_log", rdBuy, o1, { ...o1, species: "Dairy Cow #1" }, rdBuy.summary); await tick(150);
  check(e1 && /Lines Stay Separate: Rubber Ducky Can't Go Into Dairy Cow #1/.test(e1.error || "") && cnt("Dairy Cow #1") === dc0 && cnt("Rubber Ducky") === rd0, `a Bought can't move to another species' bin (${JSON.stringify(e1)})`);
  const e1b = await card._commitEdit("todo.isopod_log", rdBuy, o1, { ...o1, what: "Dairy Cow" }, rdBuy.summary);
  check(e1b && /Lines Stay Separate/.test(e1b.error || ""), "nor change its What to another species");
  const loss = find((d) => d.event === "Loss" && d.species === "Dairy Cow #1"), o2 = P(loss.description);
  const e2 = await card._commitEdit("todo.isopod_log", loss, o2, { ...o2, event: "Split In", species: "Rubber Ducky", note: "From Dairy Cow" }, loss.summary); await tick(150);
  check(e2 && /Split In Can't Be Picked Here/.test(e2.error || "") && cnt("Rubber Ducky") === rd0, `a Loss can't become an unpaired Split In (${JSON.stringify(e2)})`);
  const e3 = await card._commitEdit("todo.isopod_log", loss, o2, { ...o2, event: "Arrived" }, loss.summary);
  check(e3 && /Arrived Can't Be Picked Here/.test(e3.error || ""), "nor an Arrived");
  const e4 = await card._commitEdit("todo.isopod_log", loss, o2, { ...o2, qty: 5 }, loss.summary); await tick(150);
  check(e4 && !e4.error, `an ordinary edit still saves (${JSON.stringify(e4)})`);

  // ---- B5: can't tell is refused every time ----
  await open("Dairy Cow #1");
  t.type("#ev", "Split"); await tick(60);
  // (importfix: Into offers only bins of the same species and line, so Bin 7 and Rubber Ducky aren't listed; underneath, a
  // split into a bin it can't tell about is refused every time)
  check(![...t.$("#fsplit").options].some((o) => o.value === "Bin 7" || o.value === "Rubber Ducky"), "the Into box offers neither a bin it can't tell about nor another line");
  check(card._splitWarnHtml("Dairy Cow #1", "Bin 7").includes("fsplitnewbtn") && /Lines Stay Separate: Dairy Cow #1 Can('|&#39;)t Go Into Bin 7/.test(card._splitWarnHtml("Dairy Cow #1", "Bin 7")), "the warning still says so, with ➕ Split Into A New Bin Instead");
  const dc1 = () => card._model().bins.find((x) => x.summary === "Dairy Cow #1");
  for (let i = 0; i < 3; i++) { await card._split(dc1(), "5", "Bin 7", "", "", ""); await tick(200); }
  check(cnt("Bin 7") === "30" && !ents().some((e) => e.event === "Split In" && e.species === "Bin 7") && /Lines Stay Separate/.test(t.toast()), `three tries never split (${t.toast()})`);

  // ---- #13: a blank New Bin name takes the next number ----
  t.$("#fsplit").value = "\u0001new"; t.$("#fsplit").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(20);
  check(/Blank: Dairy Cow #2/.test(t.$("#fsplitnew").placeholder), `the box says what a blank name gives (${t.$("#fsplitnew").placeholder})`);
  t.type("#fsplitnew", ""); t.type("#qty", "10"); await t.click("#logbtn", 400);
  check(bin("Dairy Cow #2") && cnt("Dairy Cow #2") === "10" && /Into Dairy Cow #2 \(New Bin\)/.test(t.toast()), `split into Dairy Cow #2 (${t.toast()})`);
  if (t.$("#close")) await t.click("#close");

  // ---- #7: a rename moves its splits' parent ----
  const ren = async (from, to) => { await open(from); const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80); t.type("#ed_name", to); await t.click("#edsave", 250); const m = t.toast(); if (t.$("#close")) await t.click("#close"); return m; };
  await open("Zebra"); t.type("#ev", "Split"); await tick(60);
  t.$("#fsplit").value = "\u0001new"; t.$("#fsplit").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(20);
  t.type("#fsplitnew", "Zebra #2"); t.type("#qty", "10"); await t.click("#logbtn", 300);
  check(bin("Zebra #2") && bin("Zebra #2").d.parent === "Zebra", "Zebra #2 split from Zebra");
  await ren("Zebra", "Zebra Line A");
  await seed(t, [["isopod_add", { species: "Zebra", count: "12" }, D]]);
  check(bin("Zebra #2").d.parent === "Zebra Line A", `the split's parent follows the rename (${bin("Zebra #2").d.parent})`);

  // ---- #12: one line per bin ----
  const L = w.IsopodLogic;
  for (const x of ["Line A, Line B", "A/B", "A+B", "A&B", "Line A with Line B", "Line A plus Line B", "Line A vs Line B", "Hybrid", "Mixed Lines", "Line A x Line B", "Crossed"]) check(L.twoLines(x), `two lines: "${x}"`);
  for (const x of ["Line A", "F2", "High White", "Bug Barn"]) check(!L.twoLines(x), `one line: "${x}"`);
  check(L.twoNames("Dairy Cow (Line A x Line B)") && L.twoNames("Dairy Cow x Rubber Ducky") && L.twoNames("Dairy Cow (A/B) #3"), "a name with two lines");
  check(!L.twoNames("T+ Albino") && !L.twoNames("T Plus Albino") && !L.twoNames("Dairy Cow (Line B) #3") && !L.twoNames("Magic Potion"), "morph names with + or Plus are fine");
  await open("Dairy Cow #1"); { const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80); }
  t.type("#ed_line", "Line A, Line B"); await t.click("#edsave", 200);
  check(/One Line Per Bin/.test(t.toast()) && !bin("Dairy Cow #1").d.line, `Edit Bin refuses "Line A, Line B" (${t.toast()})`);
  if (t.$("#close")) await t.click("#close");
  const rm = await ren("Bin 7", "Bin 7 (Line A x Line B)");
  check(/One Line Per Bin/.test(rm) && bin("Bin 7"), `a rename with two lines is refused (${rm})`);
  await t.tab("colonies"); await t.click("#addbtn", 80);
  t.type("#newname", "Dairy Cow (Line A / Line B)"); await t.click("#addgo", 200);
  check(/One Line Per Bin/.test(t.toast()) && !t.bins().some((x) => /Line A \/ Line B/i.test(x.name)), `Add Species refuses two lines in its name (${t.toast()})`);
  if (t.$("#close")) await t.click("#close");
  const B = w.ARC.ISOBREED;
  B.open(card, "bulk"); await tick(60);
  t.type("#bk_sp", "Zebra"); t.type("#bk_line", "Line A, Line B"); t.type("#bk_n", "2");
  const n0 = t.bins().length; await t.click("#bk_go", 200);
  check(t.bins().length === n0 && /One Line Per Bin/.test(t.toast()), `Add Several Bins refuses two lines in its Line box (${t.toast()})`);
  card._state.isoTool = null; card._render(); await tick(20);

  // ---- #14: a morph's guide subtitle ----
  const G = w.ARC.ISOGUIDE, src = require("fs").readFileSync(require("path").join(__dirname, "../apps/isopod/src/isoguide.js"), "utf8");
  const e = G && G.byId && G.byId("laevis-dairy-cow");
  check(e && e.morphOf && /morphOfTxt/.test(src), "the guide has a Dairy Cow morph entry");
  check(!/A morph of \$\{esc\(e\.ofN\)\}/.test(src), "no \"A morph of Porcellio Laevis\" under \"Porcellio laevis\"");
  done("test2700");
})().catch((e) => { console.log("FAIL -", (e && e.stack) || e); process.exit(1); });
