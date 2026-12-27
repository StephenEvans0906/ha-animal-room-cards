// test3503 (R10 finding 7, regression): a bulb whose stored id is a number ({id: 7}, from Home Assistant chat or a hand
// edit). Corkbark reads it as text ("7"); reptile_log and Corkbark's own readers now compare bulb ids as text, so Bulb
// Changed logs it (not "Has No Bulb 7"), the bulb shows the new Went In date, and Edit and Remove find the stored bulb.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const L = require("../app/www/reptilelogic.js");
const J = JSON.stringify;
const item = (summary, d, uid) => ({ uid, summary, status: "needs_action", description: J(d) });
const store = (animals, log = []) => ({ "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]", "reptileroom/deleted.json": "[]", "reptileroom/settings.json": J({ pro: true }) });
const act = async (T, a, data = {}, ms = 80) => { const b = T.w.document.createElement("button"); b.type = "button"; b.dataset.act = a; Object.entries(data).forEach(([k, v]) => { b.dataset[k] = v; }); T.w.document.getElementById("app").appendChild(b); b.click(); b.remove(); await T.sleep(ms); };
const BULB = { id: 7, kind: "uvb", type: "t5", brand: "Arcadia", installed: "2025-06-01", months: 12 };
const rex = (x) => ({ id: "rex", name: "Rex", species: "Bearded Dragon", group: "lizard", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1, bulbs: [BULB], ...x });
(async () => {
  // reptile_log: "7" and 7 both name the stored bulb 7; a bulb it doesn't have is still refused
  const lists = { "todo.reptiles": [{ uid: "a1", summary: "Rex", description: J(rex()) }], "todo.reptile_log": [] };
  for (const bid of ["7", 7]) { const p = L.log(lists, { type: "bulb", animal: "Rex", what: "T5 UVB", extra: { bulb: bid } }, Date.parse("2026-12-21T19:00:00Z")); assert.ok(p.result.ok, `${J(bid)}: ${J(p.result)}`); }
  assert.strictEqual(L.log(lists, { type: "bulb", animal: "Rex", what: "T5 UVB", extra: { bulb: "8" } }, Date.parse("2026-12-21T19:00:00Z")).result.ok, false);
  // Corkbark: Bulb Changed, then the page reads the change as the bulb's date
  {
    const T = await boot(store([item("Rex", rex(), "u-rex")]));
    await act(T, "bulbchg", { id: "rex", b: "7" }, 150);
    assert.ok(/✅ Logged: Rex .*Changed/.test(T.toast()), T.toast());
    const e = T.R.db.lists.log.map((it) => JSON.parse(it.description)).find((d) => d.type === "bulb");
    assert.ok(e, "a Bulb Changed entry");
    assert.strictEqual(T.R.model.byId.rex.bulbList[0].since, e.date, J(T.R.model.byId.rex.bulbList[0]));
  }
  // Corkbark: Edit finds the stored bulb (its brand shown) and Remove takes it off
  {
    const T = await boot(store([item("Rex", rex(), "u-rex")]));
    await act(T, "bulbedit", { id: "rex", b: "7" }, 120);
    assert.strictEqual(T.$("#b_brand") && T.$("#b_brand").value, "Arcadia", "Edit shows the stored bulb");
    await T.click('#sheethost [data-act="save"]'); await T.sleep(120);
    assert.ok(/No Changes/.test(T.toast()), T.toast());
    await act(T, "delbulb", { id: "rex", b: "7" }, 40); await act(T, "delbulb", { id: "rex", b: "7" }, 150);
    assert.ok(/✅ Removed: Rex/.test(T.toast()), T.toast());
    assert.strictEqual(JSON.parse(T.R.db.lists.animals[0].description).bulbs.length, 0, "the bulb is removed");
  }
  console.log("test3503 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
