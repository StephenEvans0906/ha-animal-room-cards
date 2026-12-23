// Reptile final sweep (R10): the DATA / BROKEN findings of the Sonnet helpers, each a test that failed before the fix.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const R = require("./reptile-rig.js");
const L = require("../app/www/reptilelogic.js");
const HOUR = 3600000;
(async () => {
  // 1. an entry logged after 5 pm Phoenix sorts after that morning's (the sort key used the UTC time of day)
  {
    const seed = R.SEED(); seed["todo.reptile_log"] = seed["todo.reptile_log"].filter((x) => x.uid !== "l3");
    const h = R.make(seed, { now: Date.parse("2026-12-21T17:00:00Z") }); await h.ready(); // 10 am Phoenix
    await h.click("#fzopen"); h.set("fzitem", "weanedrat"); h.set("fzqty", "10"); await h.click("#fzcount");
    h.advance(8 * HOUR); // 6 pm
    await h.card._logVia("reptile_log", { type: "freezer", item: "weanedrat", kind: "pull", qty: 1, animal: "Snakey" }, "x", "todo.reptile_log"); await h.tick();
    assert.strictEqual(h.card._model().fz.find((f) => f.id === "weanedrat").count, 9, "the evening pull counts after the morning recount");
    const p = L.log({ "todo.reptiles": h.data["todo.reptiles"], "todo.reptile_freezer": h.data["todo.reptile_freezer"] }, { type: "note", animal: "Gus", note: "x" }, Date.parse("2026-12-22T01:00:00Z"));
    assert.strictEqual(JSON.parse(p.adds[0].description).sortKey, Date.parse("2026-12-21T18:00:00-07:00"), "ReptileLogic: 6 pm Phoenix is 18:00 on the key");
  }
  // 2. an order marked Arrived after a Recount the same day counts
  {
    const h = R.make(R.SEED(), { now: Date.parse("2026-12-21T16:00:00Z") }); await h.ready(); // 9 am
    await h.click("#fzopen"); h.set("fzitem", "weanedrat"); h.set("fzqty", "10"); h.$("fzorder").checked = true; await h.click("#fzbuy");
    h.advance(HOUR); await h.click("#fzopen"); h.set("fzitem", "weanedrat"); h.set("fzqty", "3"); await h.click("#fzcount");
    h.advance(2 * HOUR); await h.click("#fzopen"); await h.click(`[data-arrived='${h.logs().find((l) => l.order === "open")._uid}']`);
    assert.strictEqual(h.card._model().fz.find((f) => f.id === "weanedrat").count, 13, "recount 3 then 10 arrived");
    await h.click("#close");
  }
  // 3 + 4. the supply editor starts from the supply picked, and Save keeps a quantity changed meanwhile
  {
    const seed = R.SEED(); seed["todo.reptile_supplies"] = [{ uid: "p1", summary: "Aspen", description: { id: "a", qty: 5, low: 2, note: "bedding" } }, { uid: "p2", summary: "Calcium", description: { id: "c", qty: 1 } }];
    const h = R.make(seed); await h.ready();
    await h.click("#supopen"); await h.click("[data-supedit='p1']");
    assert.strictEqual(h.$("sup_name").value, "Aspen");
    await h.click("[data-supedit='p2']");
    assert.strictEqual(h.$("sup_name").value, "Calcium", "the second supply's values, not the first's");
    assert.strictEqual(h.$("sup_note").value, "");
    await h.click("[data-supedit='p1']");
    await h.click("[data-supuse='p1']");
    await h.click("#supsave");
    assert.strictEqual(JSON.parse(h.data["todo.reptile_supplies"][0].description).qty, 4, "the −1 Used made while the form was open is kept");
  }
  // 5. Edit Entry keeps `what` in the summary line
  {
    const seed = R.SEED(); seed["todo.reptile_log"].push({ uid: "m1", summary: "2026-12-20 · Gus · Medication · Baytril", description: { id: "md", animalId: "gus", type: "med", what: "Baytril", days: 5, date: "2026-12-20", sortKey: 1 } });
    const h = R.make(seed); await h.ready();
    await h.click("[data-open='a3']"); await h.click("[data-editlog='m1']"); h.set("le_note", "with food"); await h.click("#lesave");
    assert.ok(/Medication · Baytril/.test(h.data["todo.reptile_log"].find((x) => x.uid === "m1").summary));
  }
  // 6. Undo of a Move puts the enclosure back; a backdated move doesn't overwrite a newer one
  {
    const seed = R.SEED(); seed["todo.reptiles"][2].description = { ...seed["todo.reptiles"][2].description, enclosure: "Tank A" };
    const h = R.make(seed); await h.ready();
    await h.click("[data-open='a3']"); h.set("ev", "move"); await h.tick(); h.set("fwhat", "Tank B"); await h.click("#logbtn", 30);
    assert.strictEqual(h.animal("Gus").enclosure, "Tank B");
    await h.lastT().action.action(); await h.tick(30);
    assert.strictEqual(h.animal("Gus").enclosure, "Tank A", "Undo: back in Tank A");
    assert.ok(/Enclosure Back To Tank A/.test(h.last()), h.last());
    h.advance(3000); h.set("ev", "move"); await h.tick(); h.set("fwhat", "Tank C"); await h.click("#logbtn", 30);
    h.advance(3000); h.set("ev", "move"); await h.tick(); h.set("fwhat", "Old Rack"); h.set("fdate", "2026-12-01"); await h.click("#logbtn", 30);
    assert.strictEqual(h.animal("Gus").enclosure, "Tank C", "a backdated move leaves the newer enclosure");
  }
  // 7. Food Rate follows the log: an undone priced Buy no longer sets the cost per feeder
  {
    const h = R.make(R.SEED(), { config: { use_logic: true } }); await h.ready();
    const rate = () => h.card._model().animals.find((a) => a.realName === "Snakey").costMo;
    const before = rate();
    await h.click("#fzopen"); h.set("fzitem", "weanedrat"); h.set("fzqty", "1"); h.set("fzprice", "300"); await h.click("#fzbuy");
    assert.ok(rate() > before * 10, "the $300 buy sets it");
    await h.lastT().action.action(); await h.tick();
    assert.strictEqual(rate(), before, "Undo: back to the earlier cost");
  }
  // 8. a name with no letters or digits is refused (it would get an empty id); ReptileLogic gives such a name an id anyway
  {
    const h = R.make(R.SEED()); await h.ready();
    await h.click("#addanimal"); h.set("ed_name", "🐍"); await h.click("#edsave");
    assert.ok(/At Least One Letter Or Number/.test(h.last()) && !h.animal("🐍"));
    const p = L.update({ "todo.reptiles": [], "todo.reptile_freezer": [] }, { animal: "🐍", add: true }, 1798000000000);
    assert.strictEqual(JSON.parse(p.adds[0].description).id, "animal_1798000000");
  }
  // 9. photos: the shared photo store accepts the Reptile keys
  {
    const src = fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8");
    const m = /validKey = \(k\) => typeof k === "string" && (\/.*\/)\.test\(k\)/.exec(src); assert.ok(m, "validKey found");
    const re = eval(m[1]);
    assert.ok(re.test("animal:gtp") && re.test("entry:ha-123") && re.test("tank:x") && !re.test("animal:a:b"));
  }
  // 10. a double tap after a supply's Used re-offers that Undo, not an older log entry's
  {
    const seed = R.SEED(); seed["todo.reptile_supplies"] = [{ uid: "p1", summary: "Aspen", description: { id: "a", qty: 5 } }];
    const h = R.make(seed); await h.ready();
    await h.click("[data-open='a1']"); await h.click("[data-q='feed']"); await h.click("#close");
    await h.click("#supopen"); await h.click("[data-supuse='p1']"); await h.click("[data-supuse='p1']");
    assert.ok(/^Already Saved: Used 1 Aspen/.test(h.last()), h.last());
    const nFeeds = h.logs().length; await h.lastT().action.action(); await h.tick();
    assert.strictEqual(h.logs().length, nFeeds, "the feed entry is untouched"); assert.strictEqual(JSON.parse(h.data["todo.reptile_supplies"][0].description).qty, 5);
  }
  // 11. Lights On and Lights Off go together
  {
    const h = R.make(R.SEED()); await h.ready();
    await h.click("[data-open='a1']"); await h.click("#editbtn"); h.set("ed_t_dayStart", "7"); await h.click("#edsave");
    assert.ok(/Go Together/.test(h.last()), h.last());
  }
  console.log("test211 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
