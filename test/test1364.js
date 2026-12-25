// Corkbark New Arrival Checklist, the pure part (rmodel.js arrivalSteps / cleanArrival / arrivalView): the steps come from
// the species' guide entry (numbers only from it; a field the guide lists in `unc` reads "About …"), 5-8 steps for every
// guide species, type and option, generic steps with no numbers when there's no guide link, Quarantine only with other
// animals, Weigh only when weights are tracked, due days from the arrival date, the Done date, old records without it.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const RG = require("../apps/reptile/www/rguide.js");
const grp = (e) => M.groupOf({ group: e.g.toLowerCase() });
const labels = (st) => st.map((s) => s.t);
// Title Case: every word starts with a capital or a digit; units (°F, in, ft, gal) and "×" sizes stay as written
const titleOk = (t) => t.split(/\s+/).every((w) => /^[A-Z0-9(]/.test(w) || /^(°F|in|ft|gal|×|\(.*)$/.test(w) || /^[\d×.–+-]+(in|ft|gal)?$/.test(w));
// 1. a snake with confirmed numbers: California Kingsnake (day and rh not in unc → no "About")
const CK = RG.byId("california-kingsnake");
assert.ok(!CK.unc.includes("day") && !CK.unc.includes("rh"));
let st = M.arrivalSteps({ group: "snake", stage: "juv", trackWeight: true, feedMode: "schedule" }, CK, { others: true });
const by = (k) => st.find((s) => s.k === k);
assert.strictEqual(by("heat").t, `Set Warm Side To ${CK.day[1]} °F`);
assert.ok(by("heat").n.startsWith(`Cool side ${CK.day[0]} °F, basking spot ${CK.unc.includes("bask") ? "about " : ""}${CK.bask[0]}–${CK.bask[1]} °F`), by("heat").n);
assert.strictEqual(by("rh").t, `Humidity ${CK.rh[0]}–${CK.rh[1]}%`);
assert.strictEqual(by("leave").t, "Leave Alone 5–7 Days Before Handling");
assert.strictEqual(by("feed").t, "First Feeding After 7 Days"); assert.strictEqual(by("feed").day, 7); assert.strictEqual(by("feed").log, "feed");
assert.ok(by("feed").n.includes(`every ${CK.feed.juv[0]}–${CK.feed.juv[1]} days (Juvenile)`), by("feed").n);
assert.strictEqual(by("weigh").t, "Weigh On Arrival"); assert.strictEqual(by("weigh").log, "weight"); assert.strictEqual(by("weigh").day, 0);
assert.strictEqual(by("quar").t, "Quarantine Separate From Other Animals"); assert.ok(/30–90 days/.test(by("quar").n));
assert.ok(!labels(st).some((t) => /About/.test(t)), "confirmed values have no About");
// 2. approximate values: Ball Python's temps and humidity are in unc → "About …"
const BP = { ...RG.byId("ball-python"), unc: ["day", "rh"] }; // (unc forced: the About wording, whatever the live data marks)
st = M.arrivalSteps({ group: "snake", stage: "adult", trackWeight: true }, BP, { others: false });
assert.strictEqual(st.find((s) => s.k === "heat").t, `Set Warm Side To About ${BP.day[1]} °F`);
assert.strictEqual(st.find((s) => s.k === "rh").t, `Humidity About ${BP.rh[0]}–${BP.rh[1]}%`);
assert.ok(!st.some((s) => s.k === "quar"), "no other animals → no Quarantine step");
// 3. a lizard: Offer Food On Day 2–3 from the guide's diet; UVB when the guide says it's required
const AM = RG.byId("ackie-monitor");
st = M.arrivalSteps({ group: "lizard", stage: "baby", trackWeight: false }, AM, {});
const f = st.find((s) => s.k === "feed");
assert.strictEqual(f.t, "Offer Food On Day 2–3"); assert.strictEqual(f.day, 2); assert.ok(f.n.startsWith(`Diet: ${AM.diet.toLowerCase()}.`), f.n);
assert.ok(st.some((s) => s.t === "Set Up UVB Lighting"));
assert.ok(!st.some((s) => s.k === "weigh"), "no Weigh when weights aren't tracked");
// 4. a fully aquatic animal: the water temp, not warm / cool sides
const aq = RG.data().find((e) => e.rh == null && Array.isArray(e.day));
st = M.arrivalSteps({ group: grp(aq) }, aq, {});
assert.ok(/^Set Water To (About )?\d/.test(st[0].t), st[0].t);
assert.ok(!st.some((s) => s.k === "rh"));
// 5. feeding not tracked: the feed step is a plain check (no log)
assert.strictEqual(M.arrivalSteps({ group: "snake", feedMode: "none" }, CK, {}).find((s) => s.k === "feed").log, "");
// 6. no guide link: generic steps for the type, no numbers from any guide
const gen = M.arrivalSteps({ group: "snake", trackWeight: true }, null, { others: true });
assert.deepStrictEqual(labels(gen), ["Check Warm And Cool Sides", "Check Humidity", "Leave Alone 5–7 Days Before Handling", "Weigh On Arrival", "First Feeding After 7 Days", "Quarantine Separate From Other Animals"]);
assert.ok(gen.every((s) => !/°F|%/.test(s.t + s.n)), "generic steps carry no temps or humidity");
assert.ok(labels(M.arrivalSteps({ group: "lizard" }, null, {})).includes("Offer Food On Day 2–3"));
// 7. every guide species × options: 5-8 steps, unique keys, Title Case labels, sentence-case notes, no "tick"
let n = 0;
for (const e of RG.data()) for (const o of [{}, { trackWeight: true, stage: "juv" }]) for (const others of [false, true]) {
  const s = M.arrivalSteps({ group: grp(e), ...o }, e, { others });
  assert.ok(s.length >= 5 && s.length <= 8, `${e.id}: ${s.length} steps`);
  assert.strictEqual(new Set(s.map((x) => x.k)).size, s.length, e.id);
  s.forEach((x) => { assert.ok(titleOk(x.t), `${e.id}: Title Case "${x.t}"`); assert.ok(!x.n || /^[A-Z]/.test(x.n), x.n); assert.ok(!/\btick/i.test(x.t + x.n)); assert.ok(!/°C|\bcm\b|liters?/i.test(x.t + x.n), "US units"); });
  n++;
}
for (const g of ["snake", "lizard", "amphibian", "turtle", "other"]) { const s = M.arrivalSteps({ group: g }, null, {}); assert.ok(s.length >= 5 && s.length <= 8, g); s.forEach((x) => assert.ok(titleOk(x.t), x.t)); }
// 8. saved shape → the page view: due days from the arrival date, count, done date; broken / old → null
const arr = { on: "2026-12-25", state: "open", steps: M.arrivalSteps({ group: "snake", trackWeight: true }, CK, {}), done: {} };
let v = M.arrivalView(arr, "2026-12-26");
assert.strictEqual(v.steps.find((s) => s.k === "feed").due, "Day 7 · Jan 1");
assert.strictEqual(v.steps.find((s) => s.k === "weigh").due, "Arrival Day · Dec 25");
assert.strictEqual(v.count, 0); assert.ok(!v.allDone);
arr.done = Object.fromEntries(arr.steps.map((s, i) => [s.k, i ? "2026-12-26" : "2026-12-27"]));
v = M.arrivalView(arr, "2026-12-27"); assert.ok(v.allDone); assert.strictEqual(v.doneOn, "2026-12-27");
assert.strictEqual(M.cleanArrival(undefined), null); assert.strictEqual(M.cleanArrival({ on: "x", steps: [] }), null); assert.strictEqual(M.cleanArrival({ on: "2026-12-25", steps: [{}] }), null);
assert.deepStrictEqual(M.cleanArrival({ ...arr, done: { feed: "bad", heat: "2026-12-26", gone: "2026-12-26" } }).done, { heat: "2026-12-26" });
// by: the log entry that checked a step off, kept only for a step that is done
assert.deepStrictEqual(M.cleanArrival({ ...arr, done: { weigh: "2026-12-26" }, by: { weigh: "app-1", feed: "app-2", heat: 5 } }).by, { weigh: "app-1" });
assert.deepStrictEqual(M.cleanArrival({ ...arr, by: "x" }).by, {});
// the model keeps it on the animal (and old records have none)
const items = [{ uid: "1", summary: "Kai", description: JSON.stringify({ id: "kai", group: "snake", arrival: arr }) }, { uid: "2", summary: "Old", description: JSON.stringify({ id: "old" }) }];
const m = M.build({ animals: items, log: [], freezer: [] }, { today: "2026-12-27" });
assert.strictEqual(m.byId.kai.arrival.steps.length, arr.steps.length); assert.strictEqual(m.byId.old.arrival, null);
console.log(`test1364 ok (${n} guide checks)`);
