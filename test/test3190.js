// test3190 (D9 #3): Corkbark starts whatever date a feed or refusal carries. Home Assistant's chat or the owner-only link
// can bring "12/18/2026", "2026-12-18T10:00:00", "Dec 18, 2026", "", null or "2026-02-30": the app used to stop at start
// ("Invalid time value", rmodel.js). Other shapes are read as that day (the next feed counts from it); a date that can't be
// read is kept as stored, shows as No Date and is left out of due dates. The model's date helpers never throw.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const { item, J, boot, sleep } = require("./corkbark-d9-rig.js");
(async () => {
  assert.strictEqual(M.addDays("", 3), "", "a missing date gives no date, not an error");
  assert.strictEqual(M.realDate("2026-02-30"), false, "Feb 30 isn't a real day");
  const rex = () => item("Rex", { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", updated: 1, v: 1 }, "u-rex");
  const READ = ["2026-12-18", "2026-12-18T10:00:00", "12/18/2026", "Dec 18, 2026", "2026-12-18 10:00", "18 Dec 2026", "2026/12/18"];
  const NOT = ["12/18", "", null, "2026-02-30", "someday"];
  for (const type of ["feed", "refuse"]) for (const date of READ.concat(NOT)) {
    const e = { id: "e1", animalId: "rex", type, date, ts: 5, sortKey: Date.parse("2026-12-18T12:00:00Z") };
    const store = { "reptileroom/animals.json": J([rex()]), "reptileroom/log.json": J([item("x", e, "u-e")]), "reptileroom/settings.json": J({ pro: true }) };
    const T = await boot(store);
    const a = T.R.model.animals[0];
    if (READ.includes(date)) assert.strictEqual(a.due, type === "feed" ? "2026-12-25" : "2026-12-22", `${type} ${J(date)} is read as Dec 18`);
    else assert.ok(a.due !== "2026-12-25" && a.due !== "2026-12-22", `${type} ${J(date)}: left out of due dates`);
    assert.strictEqual(JSON.parse(T.R.db.lists.log[0].description).date, date, "the stored date is never rewritten");
    // every screen draws
    for (const t of ["today", "animals", "log", "more"]) { await T.click(`[data-act="tab"][data-t="${t}"]`); }
    await T.click('[data-act="tab"][data-t="animals"]'); await T.click('[data-act="animal"][data-id="rex"]');
    assert.ok(/Rex/.test(T.$("#app").textContent));
  }
  // a broken record can't stop the start either: the model is built again without the entries it can't read
  const bad = { "reptileroom/animals.json": J([rex()]), "reptileroom/log.json": J([item("x", { id: "e1", animalId: "rex", type: "feed", date: "2026-12-18", sortKey: "junk", ts: "x" }, "u-e")]) };
  const T2 = await boot(bad); assert.ok(T2.R.model.animals.length === 1);
  console.log("test3190 ok: a feed or refusal in any date shape can't stop Corkbark starting; other shapes are read");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
