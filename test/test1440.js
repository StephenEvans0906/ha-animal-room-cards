// UVB bulbs, the model (test1440): Replace By from the typical lifespan of each type (T5 HO 12 months, T8 6, compact 6,
// mercury vapor 12; the keeper's own months win), month ends clamp, the reminder 3 weeks before (Soon), Due on the day,
// Late after; a Bulb Changed entry takes over the date typed in (deleting it puts the old date back); heat bulbs have
// only Last Changed; only a due bulb counts as due (badge, widget); the daily reminder names it on the day it turns Soon
// and on its Replace By day.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const it = (o, s) => ({ uid: "u" + Math.random().toString(36).slice(2), summary: s || "x", description: JSON.stringify(o) });
const animal = (bulbs, extra = {}) => it({ id: "noodle", feedDays: 7, bulbs, ...extra }, "Noodle");
const L = (o) => it({ animalId: "noodle", sortKey: Date.parse(o.date + "T12:00:00Z"), ...o });

// addMonths: same day, clamped to the month's last day
assert.strictEqual(M.addMonths("2026-01-10", 12), "2027-01-10");
assert.strictEqual(M.addMonths("2026-08-31", 6), "2027-02-28");
assert.strictEqual(M.addMonths("2027-08-31", 6), "2028-02-29");
assert.strictEqual(M.addMonths("2026-12-15", 1), "2027-01-15");
// typical months per type
const exp = { t5: 12, t8: 6, compact: 6, mvb: 12 };
for (const [k, n] of Object.entries(exp)) {
  const m = M.build({ animals: [animal([{ id: "b", kind: "uvb", type: k, installed: "2026-03-01" }])], log: [] }, { today: "2026-03-02" });
  const b = m.animals[0].bulbList[0];
  assert.strictEqual(b.months, n, `${k}: ${n} months`);
  assert.strictEqual(b.replaceBy, M.addMonths("2026-03-01", n), `${k}: Replace By`);
  assert.strictEqual(b.own, false);
}
assert.deepStrictEqual(M.BULB_TYPES.map((t) => t[1]), ["T5 HO", "T8", "Compact", "Mercury Vapor"]);
// the keeper's own months
let m = M.build({ animals: [animal([{ id: "b", kind: "uvb", type: "t8", months: 9, installed: "2026-03-01" }])], log: [] }, { today: "2026-03-02" });
assert.strictEqual(m.animals[0].bulbList[0].replaceBy, "2026-12-01"); assert.strictEqual(m.animals[0].bulbList[0].own, true);
// labels and strengths
assert.strictEqual(M.strengthOf("12"), "12%"); assert.strictEqual(M.strengthOf("uvb 10.0"), "10%"); assert.strictEqual(M.strengthOf("6 %"), "6%"); assert.strictEqual(M.strengthOf("Desert"), "Desert");
assert.strictEqual(M.bulbLabel({ kind: "uvb", type: "t5", brand: "Arcadia", strength: "12" }), "Arcadia T5 HO 12% UVB");
assert.strictEqual(M.bulbLabel({ kind: "uvb", type: "mvb" }), "Mercury Vapor UVB");
assert.strictEqual(M.bulbLabel({ kind: "heat", name: "" }), "Heat Bulb");

// states through the year: ok → soon (21 days before) → due (the day) → late
const bulb = [{ id: "b1", kind: "uvb", type: "t5", brand: "Arcadia", strength: "12%", installed: "2026-01-10" }];
const at = (today, log = []) => M.build({ animals: [animal(bulb)], log }, { today });
m = at("2026-12-19"); assert.strictEqual(m.animals[0].bulbList[0].state, "ok"); assert.ok(!m.todayRows.some((r) => r.kind === "bulb"));
m = at("2026-12-20"); let b = m.animals[0].bulbList[0]; assert.strictEqual(b.state, "soon"); assert.strictEqual(b.left, 21);
let row = m.todayRows.find((r) => r.kind === "bulb");
assert.ok(row && row.soon && row.state === "soon", "a Soon row 3 weeks before");
assert.strictEqual(row.text, "Arcadia T5 HO 12% UVB: Replace By Jan 10, 2027 (In 21 Days)");
assert.strictEqual(m.dueCount, 0, "a Soon bulb isn't counted as due");
assert.ok(!M.widgetData(m).rows.length, "nor on the widget");
m = at("2027-01-10"); row = m.todayRows.find((r) => r.kind === "bulb");
assert.strictEqual(row.state, "due"); assert.strictEqual(row.text, "Arcadia T5 HO 12% UVB: Replace Today"); assert.strictEqual(m.dueCount, 1);
assert.strictEqual(M.widgetData(m).rows[0].text, "Arcadia T5 HO 12% UVB: Replace Today");
m = at("2027-01-13"); row = m.todayRows.find((r) => r.kind === "bulb");
assert.strictEqual(row.state, "late"); assert.strictEqual(row.late, 3); assert.ok(/Replace By Jan 10, 3 Days Ago$/.test(row.text), row.text);
// Bulb Changed resets it (the newest of the typed date and the log's)
const chg = L({ type: "bulb", bulb: "b1", what: "Arcadia T5 HO 12% UVB", date: "2027-01-12" });
m = at("2027-01-13", [chg]); b = m.animals[0].bulbList[0];
assert.strictEqual(b.since, "2027-01-12"); assert.strictEqual(b.replaceBy, "2028-01-12"); assert.strictEqual(b.state, "ok"); assert.strictEqual(b.changedUid, chg.uid);
assert.ok(!m.todayRows.some((r) => r.kind === "bulb"));
// another bulb's entry, or an older one, doesn't
m = at("2027-01-13", [L({ type: "bulb", bulb: "other", date: "2027-01-12" }), L({ type: "bulb", bulb: "b1", date: "2025-06-01" })]);
assert.strictEqual(m.animals[0].bulbList[0].since, "2026-01-10");
// no date: asks for one, never due
m = M.build({ animals: [animal([{ id: "b", kind: "uvb", type: "t8" }])], log: [] }, { today: "2026-12-24" });
assert.strictEqual(m.animals[0].bulbList[0].state, "nodate"); assert.ok(!m.todayRows.some((r) => r.kind === "bulb"));
// heat bulbs: Last Changed only, never reminded
m = M.build({ animals: [animal([{ id: "h", kind: "heat", name: "Basking Bulb", installed: "2020-01-01" }])], log: [] }, { today: "2026-12-24" });
b = m.animals[0].bulbList[0];
assert.strictEqual(b.kind, "heat"); assert.strictEqual(b.replaceBy, undefined); assert.strictEqual(b.label, "Basking Bulb"); assert.ok(!m.todayRows.some((r) => r.kind === "bulb"));
// bad records are skipped; every stored bulb shows (R6 #35: a 5th from the HA chat is no longer hidden; only adding is held to 4)
m = M.build({ animals: [animal([null, "x", { kind: "uvb" }, ...[1, 2, 3, 4, 5].map((i) => ({ id: "b" + i, kind: "uvb", type: "t5", installed: "2026-01-01" }))])], log: [] }, { today: "2026-12-24" });
assert.strictEqual(m.animals[0].bulbList.length, 5);
// an archived animal's bulbs don't remind
m = M.build({ animals: [animal(bulb, { archived: true })], log: [] }, { today: "2027-01-10" });
assert.ok(!m.todayRows.some((r) => r.kind === "bulb"));
// an older animal record with no bulbs at all
m = M.build({ animals: [it({ id: "old", feedDays: 7 }, "Old")], log: [] }, { today: "2026-12-24" });
assert.deepStrictEqual(m.animals[0].bulbList, []);

// the daily reminder (the app's plan): the bulb on the day it turns Soon and on its Replace By day, not in between
const { boot } = require("./reptile-app-rig.js");
(async () => {
  const store = { "reptileroom/animals.json": JSON.stringify([animal(bulb)]), "reptileroom/log.json": "[]", "reptileroom/settings.json": JSON.stringify({ remind: { on: true, hour: 9 } }) };
  const r = await boot(store, Date.parse("2026-12-18T15:00:00"));
  const plan = r.R.reminderPlan();
  const day = (p) => `${p.schedule.at.getFullYear()}-${String(p.schedule.at.getMonth() + 1).padStart(2, "0")}-${String(p.schedule.at.getDate()).padStart(2, "0")}`;
  assert.strictEqual(plan.map(day).join(), "2026-12-20", "only the first Soon day: " + plan.map(day));
  assert.ok(/Noodle's Arcadia T5 HO 12% UVB bulb: replace by Jan 10\./.test(plan[0].body), plan[0].body);
  const r2 = await boot(store, Date.parse("2027-01-07T15:00:00"));
  const p2 = r2.R.reminderPlan();
  assert.ok(p2.some((p) => day(p) === "2027-01-10" && /Replace Noodle's Arcadia T5 HO 12% UVB bulb\./.test(p.body) && /1 (Thing|Animal) Due Today/.test(p.title)), "on the Replace By day");
  console.log("test1440 ok: UVB Replace By, Soon / Due / Late, Bulb Changed, heat bulbs, reminders");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
