// test3383 (R8 findings 13, 14, 17, 22; Corkbark model and its readers): readTemp reads a °C range ("28-30°C", "28–30 C",
// "26-32" with no °F, both under 50) as °F, the same in rmodel.js and the card's RR; on a Pet Sitter trip a UVB bulb due
// after today keeps "soon" (not With The Sitter) and isn't on Today; Today says "Overdue 5d", never "Days Late"; a supply
// counted 0 is Out, and one expiring within 30 days is on Today (as the card's Expiring); feeder cultures read lastCare
// "Dec 19, 2026", restart "14 days", care "every 3 days" and level "LOW"; the Pet Sitter Sheet and Corkbark read a trip
// saved as "12/28/2026".
const assert = require("assert");
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const M = require(path.join(root, "apps/reptile/www/rmodel.js"));
const F = require(path.join(root, "apps/reptile/www/rfeeders.js"));
const S = require(path.join(root, "app/www/sitter.js"));
const J = JSON.stringify;
const src = fs.readFileSync(path.join(root, "cards/reptile-room-card.js"), "utf8");
const block = src.slice(src.indexOf("const RR = (() => {"), src.indexOf("// text that is only another record's junk"));
const ctx = { realDate: M.realDate }; vm.createContext(ctx); vm.runInContext(block + "\nthis.RR = RR;", ctx);
// 14: Celsius
for (const [v, want] of [["28-30°C", [82, 86]], ["28–30 C", [82, 86]], ["26-32", [79, 90]], ["80-85°F", [80, 85]], ["88-90°F warm hide", [88, 90]], ["84-88", [84, 88]], ["55-65%", [55, 65]], ["abc", null], [["84", "88"], [84, 88]]]) {
  const r = v === "55-65%" ? M.readRange(v) : M.readTemp(v);
  assert.strictEqual(J(r), J(want), `readTemp(${J(v)}) ${J(r)}`);
  assert.strictEqual(J(ctx.RR.readTemp(v)), J(M.readTemp(v)), `card RR.readTemp(${J(v)})`);
}
const an = (uid, d) => ({ uid, summary: d.name, description: J({ id: uid, group: "lizard", feedMode: "log", ...d }) });
{
  const m = M.build({ animals: [an("cel", { name: "Cel", tempDay: "28-30°C" })], log: [] }, { today: "2026-12-24", settings: {} });
  assert.deepStrictEqual(m.byId.cel.tgt.tDay, [82, 86]);
}
// 13: a bulb due after the trip
{
  const bulbs = [{ id: "b1", kind: "uvb", type: "t5", installed: "2026-01-10", months: 12 }, { id: "b2", kind: "uvb", type: "t5", installed: "2025-11-01", months: 12 }];
  const m = M.build({ animals: [an("rex", { name: "Rex", bulbs, care: { mist: 1 }, careSet: { mist: "2026-12-20" } })], log: [] }, { today: "2026-12-24", settings: { sitter: { from: "2026-12-22", to: "2026-12-28" } } });
  const [b1, b2] = m.byId.rex.bulbList.slice().sort((x, y) => (x.id < y.id ? -1 : 1));
  assert.ok(b1.state === "soon" && !b1.away, `due after the trip: ${J(b1)}`);
  assert.ok(b2.away, "overdue bulb rests with the sitter");
  assert.ok(!m.todayRows.some((r) => r.kind === "bulb"), J(m.todayRows.map((r) => r.text)));
}
// 22: Today wording, Maintenance Days marked on the model
{
  const m = M.build({ animals: [an("rex", { name: "Rex", care: { water: 2 }, careSet: { water: "2026-12-17" }, gear: [{ name: "Thermostat", every: 180, last: "2026-05-28" }] })], log: [] }, { today: "2026-12-24", settings: {} });
  const t = m.todayRows.map((r) => r.text);
  assert.ok(t.includes("Fresh Water: Overdue 5d") && t.includes("Thermostat: Replace (Overdue 30d)") && !t.some((x) => /Days? Late/.test(x)), J(t));
  assert.strictEqual(m.byId.rex.gearList[0].act, "Replaced");
  assert.deepStrictEqual([M.gearAct({ kind: "uvb" }), M.gearAct({ kind: "other" }), M.gearAct({ kind: "heat" }), M.gearAct({})], ["Bulb Changed", "Done", "Replaced", "Replaced"]);
}
// 17: supplies
{
  const sup = (uid, d) => ({ uid, summary: d.name, description: J({ id: uid, ...d }) });
  const m = M.build({ animals: [], log: [], supplies: [sup("s1", { name: "Calcium", level: "low", qty: 0 }), sup("s2", { name: "Coco Fiber", level: "ok", expires: "2027-01-13" }), sup("s3", { name: "Moss", level: "ok", expires: "2027-02-20" })] }, { today: "2026-12-24", settings: {} });
  const t = m.todayRows.map((r) => r.text);
  assert.ok(t.includes("Calcium: Out") && t.some((x) => /^Coco Fiber: Expires/.test(x)) && !t.some((x) => /^Moss/.test(x)), J(t));
}
// 22: feeder cultures
{
  const [c] = F.clean([{ id: "a", kind: "spring", started: "2026-11-01", lastCare: "Dec 19, 2026", restart: "14 days", care: "every 3 days", level: "LOW" }]);
  assert.deepStrictEqual([c.lastCare, c.restart, c.care, c.level], ["2026-12-19", 14, 3, "low"], J(c));
  const v = F.view(c, "2026-12-24");
  assert.ok(v.rows.some((r) => r.text === "Springtails: Feed / Water (Overdue 2d)"), J(v.rows));
}
// 22: a trip saved as "12/28/2026"
{
  const n = S.norm({ from: "12/28/2026", to: "01/03/2027" });
  assert.deepStrictEqual([n.from, n.to], ["2026-12-28", "2027-01-03"]);
  assert.deepStrictEqual([S.norm({ from: "Dec 28, 2026" }).from, S.norm({ from: "2026/12/28" }).from, S.norm({ from: "13/45/2026" }).from, S.norm({ from: "2026-02-30" }).from], ["2026-12-28", "2026-12-28", "", ""]);
  const aw = M.awayOf({ sitter: { from: "12/28/2026", to: "01/03/2027" } }, "2026-12-30");
  assert.ok(aw && aw.now && aw.from === "2026-12-28", J(aw));
}
// sweep: a hand-over file with text longer than reptile_update takes, a type the app doesn't have and Lights On / Off
{
  const IM = require(path.join(root, "apps/reptile/www/rimport.js"));
  const L = require(path.join(root, "app/www/reptilelogic.js"));
  const h = IM.readHandover(J({ format: IM.HANDOVER, version: 1, animal: { name: "Kyle", species: "Veiled Chameleon", notes: "n".repeat(3000), group: "bogus", tgt: { tDay: [75, 85], dayStart: 7, dayEnd: 19 } }, log: [] }), { today: "2026-12-24" });
  assert.ok(h.ok && h.animal.notes.length === 2000 && !("group" in h.animal), J(h.skipped));
  assert.ok(h.skipped.includes("Notes Is Longer Than 2,000 Characters: Cut To Fit") && h.skipped.includes("Type bogus Not Used") , J(h.skipped));
  const p = L.update({ "todo.reptiles": [], "todo.reptile_freezer": [] }, { animal: "Kyle", add: true, changes: { ...h.animal } }, Date.parse("2026-12-24T15:00:00Z"));
  assert.ok(p.result.ok, J(p.result));
}
console.log("test3383 ok");
