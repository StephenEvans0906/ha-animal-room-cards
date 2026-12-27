// test3365 (R7 12): reptilelogic.js (the copy of reptile_log / reptile_update) refuses the junk R7 found, naming the field:
// archived / noFeedTracking / trackWeight / keepExact read "no" / "false" as false (never archives or stops tracking) and
// refuse other words; Paid is checked on `price` (where both apps keep it) as well as `paid`; careSet, gear (every, last,
// name), bulbs (installed, months), careOwn, forSale, feedMode, an Acquired in "2099" and unknown target or care
// keys; reptile_log refuses a 0-egg clutch, Good + Slugs over the eggs, an Expected Hatch outside laid..+1 year, an empty
// reading, a care with no known care, minutes -30, a shed quality with markup, and (when the log is given) a hatch or
// egg loss over the eggs still incubating or on a clutch that doesn't exist. Rows already saved in old shapes still save.
const assert = require("assert");
const L = require("../app/www/reptilelogic.js");
const J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z");
const rex = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, gear: [{ name: "Screen Clean", every: "2 weeks", last: "06/01/2026" }], careSet: { mist: "12/01/2026" } };
const luna = { id: "luna", name: "Luna", species: "Ball Python" };
const lists = () => ({ "todo.reptiles": [{ uid: "u-rex", summary: "Rex", description: J(rex) }, { uid: "u-luna", summary: "Luna", description: J(luna) }], "todo.reptile_freezer": [],
  "todo.reptile_log": [{ uid: "c", summary: "c", description: J({ id: "c1", type: "clutch", animalId: "luna", date: "2026-11-25", count: 8, good: 6, slugs: 2, sortKey: 1 }) }, { uid: "h", summary: "h", description: J({ id: "h1", type: "hatch", clutchId: "c1", animalId: "luna", date: "2026-12-20", count: 2, sortKey: 2 }) }] });
const up = (changes, animal = "Rex") => L.update(lists(), { animal, changes }, NOW);
const lg = (x) => L.log(lists(), x, NOW);
const refused = (p, re) => { assert.ok(!p.result.ok, `should refuse: ${J(p.result)}`); if (re) assert.ok(re.test(p.result.error), p.result.error); };
const stored = (p) => JSON.parse(p.updates[0].description);
// booleans
for (const v of ["no", "false", "No", 0, false]) assert.strictEqual(stored(up({ archived: v })).archived, false, `archived ${J(v)}`);
assert.strictEqual(stored(up({ archived: "yes" })).archived, true);
assert.strictEqual(stored(up({ noFeedTracking: "false" })).noFeedTracking, false);
refused(up({ archived: "maybe" }), /Archived Must Be true Or false/);
refused(up({ trackWeight: "kinda" }), /Track Weight/);
// money, dates, lists
refused(up({ price: -150 }), /Paid Can't Be Negative/); refused(up({ price: "abc" }), /Paid Must Be A Number/);
assert.strictEqual(stored(up({ price: "$150" })).price, 150);
refused(up({ careSet: { mist: "2099-01-01" } }), /Care Start Can't Be In The Future/);
refused(up({ careSet: { mist: "soon" } }), /Care Start Must Be A Date/);
assert.ok(up({ careSet: { mist: "12/01/2026", water: "2026-12-20" } }).result.ok, "an old careSet value left as it was still saves");
refused(up({ gear: [{ name: "UVB Tube", every: -5, last: "2026-12-01" }] }), /UVB Tube Every Can't Be Negative/);
refused(up({ gear: [{ name: "UVB Tube", every: 30, last: "2099-12-01" }] }), /UVB Tube Last Can't Be In The Future/);
refused(up({ gear: [{ name: "  ", every: 30 }] }), /Give Each Piece A Name/);
assert.ok(up({ gear: [{ name: "Screen Cleaning", every: "2 weeks", last: "06/01/2026" }] }).result.ok, "a renamed row keeps its old every / last text");
refused(up({ bulbs: [{ id: "b9", type: "t5", installed: "not a date", months: 6 }] }), /Bulb Went In Must Be A Date/);
refused(up({ bulbs: [{ id: "b9", type: "t5", installed: "2026-06-01", months: 999 }] }), /Bulb Replace After/);
refused(up({ careOwn: [{ k: "own_x", name: "", every: 3 }] }), /Give Each One A Name/);
refused(up({ careOwn: [{ k: "own_x", name: "Bath", every: -3 }] }), /Bath Every Can't Be Negative/);
refused(up({ forSale: { since: "2026-12-01", price: "-5" } }), /For Sale Price Can't Be Negative/);
refused(up({ forSale: { since: "2099-01-01", price: 50 } }), /For Sale Since Can't Be In The Future/);
assert.ok(up({ forSale: null }).result.ok, "taking a listing down still saves");
refused(up({ feedMode: "bogus" }), /Feeding Must Be/);
refused(up({ acquired: "2099" }), /Acquired Can't Be In The Future/);
refused(up({ qSince: "2026-02-30" }), /Quarantine Since Must Be A Date/);
assert.ok(up({ acquired: "2026-02-30" }).result.ok, "a date-shaped Acquired is kept as typed, as the importer keeps it (R6 #35)");
assert.ok(up({ acquired: "Spring 2024" }).result.ok, "old Acquired text still saves");
refused(up({ tgt: { foo: 999 } }), /Unknown Target foo/);
refused(up({ care: { bogus: 3 } }), /Unknown Care bogus/);
assert.ok(up({ care: { mist: 3, own_bath: 7 } }).result.ok);
// reptile_log
refused(lg({ type: "clutch", animal: "Luna", count: 0 }), /How Many Must Be 1 To 500/);
refused(lg({ type: "clutch", animal: "Luna" }), /Eggs Laid/);
refused(lg({ type: "clutch", animal: "Luna", count: 8, extra: { good: 50, slugs: 40 } }), /More Than The 8 Eggs/);
refused(lg({ type: "clutch", animal: "Luna", count: 8, extra: { expect: "2099-01-01" } }), /Expected Hatch Must Be On Or After/);
refused(lg({ type: "clutch", animal: "Luna", count: 8, date: "2026-12-01", extra: { expect: "2026-11-01" } }), /Expected Hatch/);
assert.ok(lg({ type: "clutch", animal: "Luna", count: 8, date: "2026-12-01", extra: { expect: "2027-02-01", good: 6, slugs: 2 } }).result.ok);
refused(lg({ type: "hatch", animal: "Luna", count: 400, extra: { clutchId: "c1" } }), /Only 4 Eggs Are Still Incubating/);
assert.ok(lg({ type: "hatch", animal: "Luna", count: 4, extra: { clutchId: "c1" } }).result.ok);
refused(lg({ type: "eggloss", animal: "Luna", count: 300, extra: { clutchId: "c1" } }), /Only 4/);
refused(lg({ type: "candle", animal: "Luna", extra: { clutchId: "c1", good: 50 } }), /More Than The 8 Eggs/);
refused(lg({ type: "candle", animal: "Luna", extra: { clutchId: "nope", good: 3 } }), /No Clutch/);
refused(lg({ type: "reading", animal: "Rex" }), /Give A Temp Or Humidity/);
refused(lg({ type: "care", animal: "Rex", extra: { care: "bogus" } }), /Care: Give Which Care/);
assert.ok(lg({ type: "care", animal: "Rex", extra: { care: "own_bath" } }).result.ok);
refused(lg({ type: "handle", animal: "Rex", extra: { minutes: -30 } }), /Minutes Can't Be Negative/);
refused(lg({ type: "shed", animal: "Rex", quality: "<img src=x onerror=1>" }), /Shed Quality/);
assert.ok(lg({ type: "shed", animal: "Rex", quality: "complete" }).result.ok);
console.log("test3365 ok: the reptile script copy refuses R7's junk and still saves old shapes left as they were");
