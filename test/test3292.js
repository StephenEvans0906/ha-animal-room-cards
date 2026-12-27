// R6 #3 and #21 (Reptiles card Supplies, one list with Corkbark): Edit saved with nothing changed says "No Changes" and
// writes nothing: On Hand "2 bags" and Expires "06/2027" stay as typed (shown as typed, not 0 / blank), and a supply Corkbark
// made (a level, no count) gains no qty 0. The list reads "2 bags" as 2, "06/2027" as Jun 30, 2027, and shows Corkbark's
// level ("Running Low" / "Out" / "Plenty") instead of "0 On Hand" or "Low: 0". A count the card writes (Edit, −1 Used,
// + Bought) also writes the level it means, so Corkbark shows the card's supplies the same.
const R = require("./reptile-rig.js");
const J = JSON.stringify;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const SUP = () => [
  { uid: "s1", summary: "Sphagnum", description: { id: "s1", qty: "2 bags", low: 1, expires: "06/2027" } },
  { uid: "s2", summary: "Cypress Mulch", description: { id: "s2", level: "ok", expires: "2027-06-30" } },
  { uid: "s3", summary: "Calcium", description: { id: "s3", level: "out" } },
  { uid: "s4", summary: "Paper Towels", description: { id: "s4", qty: 6, low: 2 } },
  { uid: "s5", summary: "Vitamins", description: { id: "s5", level: "low" } },
];
(async () => {
  const h = R.make({ "todo.reptile_supplies": SUP() });
  await h.ready();
  const list = h.card._supplies(), by = (n) => list.find((x) => x.name === n);
  ok(by("Sphagnum").qty === 2 && !by("Sphagnum").isLow && by("Sphagnum").expires === "2027-06-30", `Sphagnum read: ${J(by("Sphagnum"))}`);
  ok(!by("Cypress Mulch").isLow && by("Calcium").isLow && by("Calcium").out && by("Vitamins").isLow && !by("Paper Towels").isLow, `levels read: ${J(list.map((x) => [x.name, x.isLow]))}`);
  ok(!/Low: 0/.test(h.text()), `main page shows no "Low: 0": ${h.text().slice(0, 400)}`);
  ok(/Calcium\s*Out/.test(h.text()) && /Vitamins\s*Running Low/.test(h.text()), "main page names Corkbark's Out / Running Low");
  h.card._state.modal = "supplies"; h.card._render(); await h.tick(20);
  const m0 = h.modal();
  ok(/Calcium\s*Out\s*Out/.test(m0) || /Calcium Out/.test(m0), `Supplies shows Calcium Out: ${m0.slice(0, 300)}`);
  ok(/Cypress Mulch[^✏️]*Plenty/.test(m0) && !/0 On Hand/.test(m0), `a supply with no count shows its level, never 0 On Hand: ${m0}`);
  // no-change saves
  for (const uid of ["s1", "s2", "s3", "s4", "s5"]) {
    const before = J(h.data["todo.reptile_supplies"].find((x) => x.uid === uid)); const n0 = h.toasts.length;
    await h.click(`[data-supedit='${uid}']`);
    if (uid === "s1") ok(h.$("sup_qty").value === "2 bags" && h.$("sup_expires").value === "06/2027" && h.$("sup_expires").type !== "date", `Edit shows On Hand / Expires as typed: ${h.$("sup_qty").value} · ${h.$("sup_expires").value}`);
    if (uid === "s2") ok(h.$("sup_qty").value === "" && /Plenty/.test(h.$("sup_qty").placeholder), `a level-only supply shows On Hand blank: ${h.$("sup_qty").value} · ${h.$("sup_qty").placeholder}`);
    await h.click("#supsave", 40);
    ok(J(h.data["todo.reptile_supplies"].find((x) => x.uid === uid)) === before, `${uid}: a no-change save wrote ${J(h.data["todo.reptile_supplies"].find((x) => x.uid === uid))}`);
    ok(h.toasts.slice(n0).some((t) => t.message === "No Changes"), `${uid}: toast ${J(h.toasts.slice(n0).map((t) => t.message))}`);
    h.advance(3000);
  }
  // a changed note keeps the old text values
  await h.click("[data-supedit='s1']"); h.set("sup_note", "Top shelf"); await h.click("#supsave", 40);
  const s1 = JSON.parse(h.data["todo.reptile_supplies"].find((x) => x.uid === "s1").description);
  ok(s1.qty === "2 bags" && s1.expires === "06/2027" && s1.note === "Top shelf" && /✅ Saved Sphagnum/.test(h.last()), `a Note save keeps "2 bags" / "06/2027": ${J(s1)} · ${h.last()}`);
  h.advance(3000);
  // a typed count writes its level; −1 Used and + Bought too
  await h.click("[data-supedit='s4']"); h.set("sup_qty", "2"); await h.click("#supsave", 40);
  let s4 = JSON.parse(h.data["todo.reptile_supplies"].find((x) => x.uid === "s4").description);
  ok(s4.qty === 2 && s4.level === "low", `a count at Low At writes level low: ${J(s4)}`);
  h.advance(3000);
  h.card._state.modal = "supplies"; h.card._state.supEdit = null; h.card._render(); await h.tick(20);
  await h.click("[data-supuse='s4']", 40); await h.tick(20);
  h.advance(3000); await h.click("[data-supuse='s4']", 40); await h.tick(20);
  s4 = JSON.parse(h.data["todo.reptile_supplies"].find((x) => x.uid === "s4").description);
  ok(s4.qty === 0 && s4.level === "out", `Used down to 0 writes level out: ${J(s4)}`);
  h.advance(3000);
  h.set("supn_s4", "10"); await h.click("[data-supbuy='s4']", 40);
  s4 = JSON.parse(h.data["todo.reptile_supplies"].find((x) => x.uid === "s4").description);
  ok(s4.qty === 10 && s4.level === "ok", `Bought writes level ok: ${J(s4)}`);
  h.advance(3000);
  // + Bought on a level-only supply starts its count from what was bought
  h.set("supn_s3", "3"); await h.click("[data-supbuy='s3']", 40);
  const s3 = JSON.parse(h.data["todo.reptile_supplies"].find((x) => x.uid === "s3").description);
  ok(s3.qty === 3 && s3.level === "ok", `Bought on Corkbark's Out supply: ${J(s3)}`);
  // Corkbark's model reads what the card wrote the same way
  const M = require("../apps/reptile/www/rmodel.js");
  const cm = M.build({ animals: [], log: [], freezer: [], supplies: h.data["todo.reptile_supplies"] }, { today: h.today() });
  const lv = Object.fromEntries((cm.supplies || []).map((x) => [x.name, x.level]));
  const card = Object.fromEntries(h.card._supplies().map((x) => [x.name, x.isLow ? (x.out ? "out" : "low") : "ok"]));
  ok(J(lv) === J(card), `Corkbark and the card agree: ${J(lv)} · ${J(card)}`);
  console.log(fails ? `test3292: ${fails} FAILED` : "test3292: all passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
