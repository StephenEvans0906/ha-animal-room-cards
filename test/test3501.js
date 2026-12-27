// test3501 (R10 finding 5, regression from the R9 caps): an animal whose STORED Prey is over 80 characters (typed on the
// dashboard card, before R8 or in Home Assistant chat) can still be fed: Corkbark's quick ✓ Fed, its Feed form saved with
// the Prey box as it was filled, the card's ✓ Fed in use_logic mode, and reptile_log itself all log it with the prey kept.
// A stored value sent back as it is never blocks a save; newly typed text over 80 is still refused.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const CR = require("./reptile-rig.js");
const L = require("../app/www/reptilelogic.js");
const J = JSON.stringify;
const item = (summary, d, uid) => ({ uid, summary, status: "needs_action", description: J(d) });
const store = (animals, log = []) => ({ "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]", "reptileroom/deleted.json": "[]", "reptileroom/settings.json": J({ pro: true }) });
const act = async (T, a, data = {}, ms = 80) => { const b = T.w.document.createElement("button"); b.type = "button"; b.dataset.act = a; Object.entries(data).forEach(([k, v]) => { b.dataset[k] = v; }); T.w.document.getElementById("app").appendChild(b); b.click(); b.remove(); await T.sleep(ms); };
const PREY = "Frozen thawed small rat " + "r".repeat(76);
const rex = (x) => ({ id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1, prey: PREY, ...x });
const feeds = (T) => T.R.db.lists.log.map((it) => JSON.parse(it.description)).filter((d) => d.type === "feed");
(async () => {
  // reptile_log: the stored prey as it is logs; a new 81-character prey is refused
  const NOW = Date.parse("2026-12-21T19:00:00Z");
  const lists = { "todo.reptiles": [{ uid: "a1", summary: "Rex", description: J(rex()) }], "todo.reptile_log": [] };
  const p1 = L.log(lists, { type: "feed", animal: "Rex", prey: PREY }, NOW);
  assert.ok(p1.result.ok, J(p1.result)); assert.strictEqual(JSON.parse(p1.adds[0].description).prey, PREY);
  const p2 = L.log(lists, { type: "feed", animal: "Rex", prey: "Q".repeat(81) }, NOW);
  assert.strictEqual(p2.result.ok, false); assert.ok(/Prey Can Be Up To 80 Characters/.test(p2.result.error), p2.result.error);
  // Corkbark: quick ✓ Fed
  {
    const T = await boot(store([item("Rex", rex(), "u-rex")]));
    await act(T, "quickfeed", { id: "rex" }, 150);
    assert.ok(/✅ Logged: Rex Fed/.test(T.toast()), T.toast()); assert.strictEqual(feeds(T).length, 1); assert.strictEqual(feeds(T)[0].prey, PREY);
  }
  // Corkbark: Log → Fed, Prey box as filled → Save; then the same form with a new 81-character prey typed is refused
  {
    const T = await boot(store([item("Rex", rex(), "u-rex")]));
    await act(T, "log", { id: "rex", kind: "feed" }, 120); await T.click('#sheethost [data-act="save"]'); await T.sleep(150);
    assert.ok(/✅ Logged: Rex Fed/.test(T.toast()), T.toast()); assert.strictEqual(feeds(T).length, 1); assert.strictEqual(feeds(T)[0].prey, PREY);
    await act(T, "log", { id: "rex", kind: "feed" }, 120); T.fill("f_prey", "Q".repeat(81)); await T.click('#sheethost [data-act="save"]'); await T.sleep(150);
    assert.strictEqual(feeds(T).length, 1, "a newly typed long prey is still refused");
  }
  // the Reptiles card's ✓ Fed, in its default mode and use_logic
  for (const config of [{}, { use_logic: true }]) {
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: rex() }] }, { config }); await h.ready();
    await h.click("[data-open='a1']"); const fed = h.qa("button").find((b) => /Fed/.test(b.textContent) && !/Refused/.test(b.textContent));
    assert.ok(fed, "the card's Fed button"); fed.click(); await h.tick(150);
    assert.ok(/✅/.test(h.last()), `${J(config)}: ${h.last()}`); assert.strictEqual(h.logs().length, 1); assert.strictEqual(h.logs()[0].prey, PREY);
  }
  console.log("test3501 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
