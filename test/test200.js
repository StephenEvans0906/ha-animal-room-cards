// Reptile R1: stop data loss and silent changes (discard guard, double-tap guard, Weigh's Undo, Edit Entry selects,
// shed quality / No Feed Tracking across a redraw, stale Edit Animal, bad records, new animal + purchase together).
const assert = require("assert");
const R = require("./reptile-rig.js");
(async () => {
  // ---- double tap: a second Fed within 1.5 s doesn't log twice, and keeps the Undo
  let h = R.make(R.SEED()); await h.ready();
  const n0 = h.logs().length;
  await h.click("[data-open='a1']");
  await h.click("[data-q='feed']");
  await h.click("[data-q='feed']");
  assert.strictEqual(h.logs().length, n0 + 1, "a double tap on Fed logs once");
  assert.ok(/^Already Saved/.test(h.last()) && h.lastT().action, "the repeat says so and keeps Undo: " + h.last());
  h.advance(2000); await h.click("[data-q='feed']");
  assert.strictEqual(h.logs().length, n0 + 2, "a tap after 1.5 s is a new entry");
  // feeding list buttons too
  await h.click("#close");
  const fed = h.q("[data-flfed='a3']"); assert.ok(fed, "Gus is on the feeding list");
  fed.click(); fed.click(); await h.tick(); h.q("[data-flfed='a3']") && h.q("[data-flfed='a3']").click(); await h.tick();
  assert.strictEqual(h.logs().filter((l) => l.animalId === "gus" && l.type === "feed").length, 2, "feeding-list Fed logs once on a double tap (1 seeded + 1)");
  // a tap while a save is still running is dropped
  let release; h.script.reptile_log = (x) => new Promise((res) => { release = () => res({ ok: true, summary: "slow", id: "ha-slow" }); });
  await h.click("[data-open='a1']");
  const before = h.scriptCalls("reptile_log").length;
  h.q("[data-q='refuse']").click(); await h.tick(5);
  assert.ok(h.q("[data-q='refuse']").disabled, "buttons are disabled while saving");
  h.q("[data-q='blue']").click(); await h.tick(5);
  assert.strictEqual(h.scriptCalls("reptile_log").length, before + 1, "no second save while one runs");
  release(); await h.tick(); delete h.script.reptile_log;

  // ---- Weigh: the prey % is in the same toast, which keeps its Undo
  h.advance(5000);
  h.set("wq", "500"); await h.click("#wbtn");
  assert.ok(h.lastT().action, "Weigh keeps its Undo");
  assert.ok(/Weighed/.test(h.last()) && /Prey 33\.5 g Is Now 6\.7%/.test(h.last()) && /Time To Step Up/.test(h.last()), h.last());
  assert.strictEqual(h.toasts.filter((t) => /Is Now/.test(t.message)).length, 1, "one toast, not two");

  // ---- discard guard: typed text in the Log form isn't lost to a tap outside / ✕
  h.set("fnote", "Looked great"); await h.click("#close");
  assert.ok(h.q(".modal"), "✕ with a typed note doesn't close");
  assert.ok(/Not Saved Yet/.test(h.last()), h.last());
  await h.click("#close");
  assert.ok(!h.q(".modal"), "a second ✕ discards");
  assert.strictEqual(h.last(), "Discarded Changes");
  // Edit Animal: ✕ asks, then goes back to the animal popup (one layer)
  await h.click("[data-open='a1']"); await h.click("#editbtn");
  h.set("ed_sex", "Male"); h.q("#ov").dispatchEvent(new h.w.MouseEvent("click", { bubbles: true })); await h.tick();
  assert.ok(h.$("ed_sex"), "a tap outside Edit Animal with changes doesn't close it");
  await h.click("#close");
  assert.ok(!h.$("ed_sex") && /Snakey/.test(h.modal()) && h.q("[data-q='feed']"), "✕ after the warning goes back to the animal popup");
  // Cancel discards at once
  await h.click("#editbtn"); h.set("ed_sex", "Male"); await h.click("#edcancel");
  assert.ok(!h.$("ed_sex") && h.q("[data-q='feed']"), "Cancel discards");
  // nothing typed: ✕ closes at once
  await h.click("#close"); assert.ok(!h.q(".modal"));
  // Purchase and Sale ask too
  await h.click("#buyopen"); h.set("bwhat", "Bulb"); await h.click("#close"); assert.ok(h.$("bwhat"), "Purchase guarded");
  await h.click("#close"); assert.ok(!h.$("bwhat"));
  await h.click("#saleopen"); h.set("sprice", "20"); await h.click("#close"); assert.ok(h.$("sprice"), "Sale guarded");
  await h.click("#close");
  // Freezer form
  await h.click("#fzopen"); h.set("fzqty", "10"); await h.click("#close"); assert.ok(h.$("fzqty"), "Freezer form guarded");
  await h.click("#close"); assert.ok(!h.$("fzqty"));

  // ---- shed quality and No Feed Tracking survive a redraw (a live update)
  await h.click("[data-open='a1']");
  h.set("ev", "shed"); await h.tick();
  h.set("fq", "retained"); h.card._render();
  assert.strictEqual(h.$("fq").value, "retained", "shed quality kept across a redraw");
  await h.click("#editbtn"); h.$("ed_nofeed").checked = true; h.card._render();
  assert.strictEqual(h.$("ed_nofeed").checked, true, "No Feed Tracking kept across a redraw");
  await h.click("#edcancel"); await h.click("#close");

  // ---- Edit Animal: a change made elsewhere while open is never written back; only changed fields are sent
  await h.click("[data-open='a1']"); await h.click("#editbtn");
  h.set("ed_sex", "Male");
  // another device changes the prey meanwhile
  const it = h.data["todo.reptiles"][0]; it.description = R.make === null ? "" : JSON.stringify({ ...JSON.parse(it.description), prey: "Small rat (45-60 g)" });
  h.card._data["todo.reptiles"] = h.data["todo.reptiles"].map((x) => ({ ...x })); h.card._render();
  await h.click("#edsave");
  const up = h.scriptCalls("reptile_update").pop();
  assert.strictEqual(JSON.stringify(up.data.changes), JSON.stringify({ sex: "Male" }), "only the changed field is sent: " + JSON.stringify(up.data.changes));
  assert.strictEqual(h.animal("Snakey").prey, "Small rat (45-60 g)", "the other device's prey is kept");
  // the same field changed on both sides: refused
  await h.click("#editbtn"); h.set("ed_sex", "Unknown");
  it.description = JSON.stringify({ ...JSON.parse(it.description), sex: "Female" });
  h.card._data["todo.reptiles"] = h.data["todo.reptiles"].map((x) => ({ ...x })); h.card._render();
  const nUp = h.scriptCalls("reptile_update").length;
  await h.click("#edsave");
  assert.strictEqual(h.scriptCalls("reptile_update").length, nUp, "a clash is refused");
  assert.ok(/Changed Elsewhere/.test(h.last()), h.last());
  await h.click("#edcancel"); await h.click("#close");

  // ---- Edit Entry: a select with no matching option keeps the saved value (or its absence)
  h = R.make({ ...R.SEED(), "todo.reptile_log": [
    { uid: "s1", summary: "2026-12-10 · Snakey · Shed", description: { id: "x1", animalId: "gtp", type: "shed", date: "2026-12-10", sortKey: Date.parse("2026-12-10T08:00:00-07:00") } },
    { uid: "s2", summary: "2026-12-09 · Snakey · Temp / RH", description: { id: "x2", animalId: "gtp", type: "reading", date: "2026-12-09", sortKey: Date.parse("2026-12-09T08:00:00-07:00"), note: "84F" } },
    { uid: "s4", summary: "2026-12-07 · Snakey · Weighed · 400 g", description: { id: "x4", animalId: "gtp", type: "weight", date: "2026-12-07", sortKey: Date.parse("2026-12-07T08:00:00-07:00"), grams: 400 } },
    { uid: "s3", summary: "2026-12-08 · General · Expense · Bulb · $20", description: { id: "x3", type: "expense", what: "Bulb", price: 20, date: "2026-12-08", sortKey: Date.parse("2026-12-08T08:00:00-07:00") } },
  ] }); await h.ready();
  await h.click("[data-open='a1']");
  await h.click("[data-editlog='s1']"); h.set("le_note", "Easy"); await h.click("#lesave");
  let e = h.logs().find((l) => l.id === "x1");
  assert.ok(!("quality" in e) && e.note === "Easy", "a shed with no quality stays without one: " + JSON.stringify(e));
  await h.click("[data-editlog='s2']"); h.set("le_note", "85F"); await h.click("#lesave");
  e = h.logs().find((l) => l.id === "x2"); assert.strictEqual(e.type, "reading", "a Temp / RH entry stays one");
  await h.click("#close");
  await h.click("#moneyopen"); await h.click("[data-mtab='txn']");
  await h.click("[data-mentry='s3']"); await h.click("#mentryedit");
  h.set("le_note", "UVB"); await h.click("#lesave");
  e = h.logs().find((l) => l.id === "x3"); assert.ok(!("cat" in e) && e.note === "UVB", "an expense with no category gets none: " + JSON.stringify(e));
  // required fields can't be emptied; a weight can't be made from a note with no grams
  h.card._state.modal = null; h.card._state.editLog = null; h.card._render();
  await h.click("[data-open='a1']");
  const wl = h.logs().find((l) => l.type === "weight");
  h.card._state.editLog = wl._uid; h.card._state.editLogEid = "todo.reptile_log"; h.card._render();
  h.set("le_grams", ""); await h.click("#lesave");
  assert.ok(/Can't Be Empty/.test(h.last()), h.last());
  assert.strictEqual(h.logs().find((l) => l.id === wl.id).grams, 400);

  // ---- bad records don't blank the page
  h = R.make({ ...R.SEED(), "todo.reptiles": R.SEED()["todo.reptiles"].concat([
    { uid: "b1", summary: "Odd", description: "[1,2,3]" },
    { uid: "b2", summary: "Numbers", description: { id: "num", species: 12345, prey: 7, feedDays: "abc", preyPct: "x", enclosure: { a: 1 } } },
  ]), "todo.reptile_log": R.SEED()["todo.reptile_log"].concat([
    { uid: "bl", summary: "weird", description: { id: "w1", animalId: "num", type: "weight", date: 12345, sortKey: "x", grams: "heavy" } },
    { uid: "bl2", summary: "not json", description: "{oops" },
  ]), "todo.reptile_freezer": R.SEED()["todo.reptile_freezer"].concat([{ uid: "bf", summary: "bad", description: "null" }]) });
  await h.ready();
  const page = h.text();
  assert.ok(/Snakey/.test(page) && /Numbers/.test(page) && /Odd/.test(page), "every animal still shows");
  await h.click("[data-open='b2']"); assert.ok(/Numbers/.test(h.modal()));
  await h.click("#close");
  // a record that can't be drawn at all
  h.card._animalModel = function () { throw new Error("boom"); }; h.card._mc = null; // (the model is cached)
  h.card._render();
  assert.ok(h.text().includes("Can't Show This Record"), "a failing record shows a placeholder tile");
  await h.click("[data-open='a1']"); assert.ok(/Can't Show This Record/.test(h.modal()));

  // ---- a new animal and its purchase: saved together, one Undo takes both back
  h = R.make(R.SEED()); await h.ready();
  await h.click("#buyopen"); h.set("bcat", "Animal"); await h.tick();
  h.set("bwhat", "Noodle"); h.set("bprice", "150");
  h.fail.reptile_log = 1;
  await h.click("#bsave", 30);
  assert.ok(!h.animal("Noodle"), "the animal is taken back out when its purchase fails");
  assert.ok(/Not Added: The Purchase Didn't Save/.test(h.last()), h.last());
  await h.click("#bsave", 30);
  assert.ok(h.animal("Noodle"), "added");
  const exp = h.logs().find((l) => l.type === "expense" && /Noodle/.test(l.what));
  assert.ok(exp && exp.price === 150, "its purchase logged");
  assert.ok(h.lastT().action, "one Undo offered");
  await h.lastT().action.action(); await h.tick(30);
  assert.ok(!h.animal("Noodle") && !h.logs().some((l) => l.id === exp.id), "Undo takes back the animal and its purchase");
  assert.ok(/Undone: Added Noodle And Its Purchase/.test(h.last()), h.last());

  console.log("test200 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
