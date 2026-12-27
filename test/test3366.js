// test3366 (R7 13): Hand Over Records: the order of a file's entries comes from their dates, not the file's own sortKey (a
// Dec 1 feed keyed 9e15 isn't Last Fed over a Dec 19 feed); a careSet in the future, a clutch of 9,999 eggs (the forms
// take 1 to 500) and an Expected Hatch in 2099 are left out and named; a care entry with no known care, handling minutes
// -30, a feeding mode or life stage the app doesn't have and an own care item with a blank name are left out too. Left Out
// no longer says "Care Every  Days Not Used" for a blank care, and an unreadable date says "Kept As Typed", as it is.
const assert = require("assert");
const IM = require("../apps/reptile/www/rimport.js");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const FILE = { format: "corkbark-handover", version: 1, made: "2026-12-20T10:00:00", id: "ivy", animal: { name: "Ivy", species: "Crested Gecko", feedDays: 7, stage: "<b>x</b>", feedMode: "bogus", care: { mist: 3, water: null }, careSet: { mist: "2099-01-01", water: "2026-12-01" }, careOwn: [{ k: "own_a", name: "   ", every: 4 }, { k: "own_b", name: "Bath", every: 7 }] },
  log: [{ id: "1", type: "feed", date: "2026-12-01", prey: "Old Feed", sortKey: 9e15 }, { id: "2", type: "feed", date: "2026-12-19", prey: "Newest Feed", sortKey: 1797681600000 },
    { id: "3", type: "clutch", date: "2026-12-01", count: 9999, expect: "2099-01-01" }, { id: "4", type: "clutch", date: "2026-12-02", count: 6, expect: "2099-01-01" }, { id: "5", type: "care", date: "2026-12-18", care: "bogus" },
    { id: "6", type: "handle", date: "2026-12-18", minutes: -30 }, { id: "7", type: "shed", date: "2026-02-30" }] };
(async () => {
  const h = IM.readHandover(J(FILE), { today: "2026-12-21" });
  assert.ok(h.ok);
  for (const w of ["Care Start 2099-01-01 Is In The Future: Not Used", "Feeding bogus Not Used", "Life Stage <b>x</b> Not Used", "Expected Hatch 2099-01-01 · Eggs Laid 9999 · Entry Not Used", "Expected Hatch 2099-01-01 Not Used", "Care bogus Isn't One The App Knows", "Minutes -30 min Not Used", "Shed 2026-02-30: Date Not Read, Kept As Typed"])
    assert.ok(h.skipped.some((s) => s.includes(w)), `Left Out names "${w}": ${J(h.skipped)}`);
  assert.ok(!h.skipped.some((s) => /Care Every\s+Days/.test(s)), `no "Care Every  Days": ${J(h.skipped)}`);
  assert.deepStrictEqual(h.animal.careSet, { water: "2026-12-01" }); assert.ok(!("stage" in h.animal) && !("feedMode" in h.animal));
  assert.deepStrictEqual(h.animal.careOwn.map((c) => c.k), ["own_b"]);
  assert.deepStrictEqual(h.log.map((e) => e.id), ["1", "2", "4", "6", "7"]);
  assert.ok(!("expect" in h.log.find((e) => e.id === "4")) && !("minutes" in h.log.find((e) => e.id === "6")));
  assert.ok(h.log.find((e) => e.id === "1").sortKey < h.log.find((e) => e.id === "2").sortKey, "sort keys follow the dates");
  // in the app: Last Fed is the Dec 19 feed
  const T = await boot({ "reptileroom/settings.json": J({ pro: true }) }, Date.parse("2026-12-21T19:00:00Z"));
  T.R.importText(J(FILE)); await sleep(40);
  T.$('#sheethost [data-act="save"]').click(); await sleep(150);
  const ivy = T.R.model.animals.find((a) => a.name === "Ivy");
  assert.strictEqual(ivy.lastFeed.d.prey, "Newest Feed");
  assert.ok(!/Overdue/.test(ivy.statusText), ivy.statusText);
  console.log("test3366 ok: Hand Over Records orders entries by date and leaves out R7's junk, naming it");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
