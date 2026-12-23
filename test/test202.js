// Reptile R3: Undo that really undoes. Every number the card shows (freezer count, last fed / weight / shed, status)
// comes from the log, so deleting, undoing or editing an entry puts it back or re-derives it. Archive / Unarchive and
// a new-animal purchase have an Undo; a Recount has one like every log entry.
const assert = require("assert");
const R = require("./reptile-rig.js");
const fzCount = (h, id) => h.card._model().fz.find((f) => f.id === id).count;
const an = (h, name) => h.card._model().animals.find((a) => a.realName === name);
(async () => {
  const h = R.make(R.SEED()); await h.ready();
  // Pulled lowers the freezer count; Undo puts it back
  assert.strictEqual(fzCount(h, "weanedrat"), 20);
  h.card._state.open = null; h.card._render();
  await h.click("[data-open='a1']"); await h.click("#close");
  // pull from the feeding list is only shown when due: log a pull through the Freezer path instead
  await h.card._logVia("reptile_log", { type: "freezer", item: "weanedrat", kind: "pull", qty: 1, animal: "Snakey" }, "x", "todo.reptile_log"); await h.tick();
  assert.strictEqual(fzCount(h, "weanedrat"), 19, "a pull takes one out");
  await h.lastT().action.action(); await h.tick();
  assert.strictEqual(fzCount(h, "weanedrat"), 20, "Undo of the pull puts it back");
  // Fed doesn't change the freezer count (only a pull does, as Home Assistant's script)
  await h.click("[data-open='a1']"); await h.click("[data-q='feed']");
  assert.strictEqual(fzCount(h, "weanedrat"), 20);
  assert.strictEqual(an(h, "Snakey").lastFeed._d.date, "2026-12-21");
  await h.lastT().action.action(); await h.tick();
  assert.strictEqual(an(h, "Snakey").lastFeed._d.date, "2026-12-12", "Undo of Fed: last fed is back");
  // In Blue then Undo: status back
  h.advance(5000); await h.click("[data-q='blue']"); assert.strictEqual(an(h, "Snakey").status, "blue");
  await h.lastT().action.action(); await h.tick(); assert.notStrictEqual(an(h, "Snakey").status, "blue", "Undo of In Blue: feeding status back");
  // a weight: delete puts the last weight back
  h.advance(5000); h.set("wq", "410"); await h.click("#wbtn");
  assert.strictEqual(an(h, "Snakey").weights.pop().g, 410);
  const wid = h.logs().find((l) => l.type === "weight" && l.grams === 410)._uid;
  await h.click(`[data-del='${wid}']`); await h.click(`[data-del='${wid}']`, 30);
  assert.strictEqual(an(h, "Snakey").weights.pop().g, 400, "deleting the weight: the last one is back");
  // a Recount has an Undo
  await h.click("#close"); await h.click("#fzopen"); h.set("fzqty", "7"); await h.click("#fzcount");
  assert.strictEqual(fzCount(h, "weanedrat"), 7); assert.ok(h.lastT().action, "Recount offers Undo");
  await h.lastT().action.action(); await h.tick(); assert.strictEqual(fzCount(h, "weanedrat"), 20, "Undo of a Recount");
  // editing an entry's amount or date re-derives what follows
  const buy = h.logs().find((l) => l.id === "e3");
  h.card._state.modal = "freezer"; h.card._render();
  await h.click(`[data-editlog='${buy._uid}']`); h.set("le_qty", "25"); await h.click("#lesave");
  assert.strictEqual(fzCount(h, "weanedrat"), 25, "an edited Bought amount changes the count");
  await h.click("#close");
  const feed = h.logs().find((l) => l.id === "e4");
  h.card._state.open = "a3"; h.card._render();
  await h.click(`[data-editlog='${feed._uid}']`); h.set("le_date", "2026-12-20"); await h.click("#lesave");
  assert.strictEqual(an(h, "Gus").lastFeed._d.date, "2026-12-20", "an edited feed date moves last fed");
  assert.strictEqual(an(h, "Gus").status, "ok", "and the feeding status follows");
  // Archive and Unarchive have an Undo
  await h.click("#archbtn"); await h.click("#archbtn");
  assert.ok(h.animal("Gus").archived, "archived");
  assert.ok(/Archived Gus/.test(h.last()) && h.lastT().action, h.last());
  await h.lastT().action.action(); await h.tick();
  assert.ok(!h.animal("Gus").archived, "Undo of Archive"); assert.ok(/Back From The Archive/.test(h.last()), h.last());
  console.log("test202 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
