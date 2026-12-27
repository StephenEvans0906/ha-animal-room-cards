// R8 finding 3 (test3390), Siphon sync / Restore: the cleaner (app/www/store.js cleanRecord / cleanItem) keeps the text the
// card reads (gear Every "2 weeks", Last "12/01/2026", Water Change Every "every 7 days", price "$12.50", pct "30%", count
// "5 fish") exactly as stored, and a log entry dated "12/19/2026" (ARC.oldDate reads it) is taken, not left alone. Plain
// numbers written as text are still made numbers, and a plain number out of range is still fixed.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) dom.window.eval(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
global.window = dom.window; // (store.js reads the card's ARC.oldDate / oldNum / oldDays from the page, as in the app)
const FS = require("../app/www/store.js");
const item = (d, summary = "x") => ({ uid: "u1", summary, status: "needs_action", description: J(d) });
const clean = (list, d) => { const c = FS.cleanItem(list, item(d)); return { ...c, d: JSON.parse(c.description) }; };

// a tank with text schedules and dates: kept as stored, nothing to clean
const tank = { id: "pl", name: "Planted", wcDays: "every 7 days", feedDays: "daily", started: "Dec 2024",
  equipmentList: [{ name: "Sponge", every: "2 weeks", last: "12/01/2026" }, { name: "HOB", every: "monthly", last: "Dec 5, 2026" }, { name: "FX6", every: "60", last: "2026-11-26" }] };
let c = clean("tanks", tank);
assert.strictEqual(c.bad, null);
assert.strictEqual(c.d.wcDays, "every 7 days"); assert.strictEqual(c.d.feedDays, "daily"); assert.strictEqual(c.d.started, "Dec 2024");
assert.deepStrictEqual(c.d.equipmentList.map((g) => [g.every, g.last]), [["2 weeks", "12/01/2026"], ["monthly", "Dec 5, 2026"], [60, "2026-11-26"]], "text kept; a plain \"60\" is made 60");
// junk that isn't text the card reads is still fixed
c = clean("tanks", { id: "a", wcDays: 99999, equipmentList: [{ name: "X", every: -3, last: 5 }, { name: "Y", every: "often", last: "garbage" }] });
assert.ok(!("wcDays" in c.d) && !("every" in c.d.equipmentList[0]) && !("last" in c.d.equipmentList[0]), J(c.d));
assert.ok(!("every" in c.d.equipmentList[1]) && !("last" in c.d.equipmentList[1]), "text nothing reads: fixed as before " + J(c.d));
assert.ok(c.changed);

// log entries: text amounts kept; plain numbers as text made numbers; out of range fixed
c = clean("log", { id: "l1", type: "sale", date: "2026-12-12", price: "$12.50", fee: "$1.50", count: "5 fish" });
assert.strictEqual(c.d.price, "$12.50"); assert.strictEqual(c.d.count, "5 fish"); assert.strictEqual(c.changed, false, "nothing rewritten");
c = clean("log", { id: "l2", type: "wc", date: "2026-12-05", pct: "30%" }); assert.strictEqual(c.d.pct, "30%");
c = clean("log", { id: "l3", type: "sale", date: "2026-12-05", price: "12.50", pct: "30", count: "4" }); assert.deepStrictEqual([c.d.price, c.d.pct, c.d.count], [12.5, 30, 4]);
c = clean("log", { id: "l4", type: "sale", date: "2026-12-05", price: -5, pct: 150 }); assert.ok(!("price" in c.d) && !("pct" in c.d), J(c.d));
c = clean("log", { id: "l5", type: "sale", date: "2026-12-05", price: "1e3", pct: "lots" }); assert.ok(!("price" in c.d) && !("pct" in c.d), "\"1e3\" (the card reads no price) is never $1,000: " + J(c.d));
// a date the card reads in another shape: taken (the card shows that day); one nothing reads is still left alone
for (const dt of ["12/19/2026", "Dec 19, 2026", "2026-12-19T09:00:00"]) assert.strictEqual(clean("log", { id: "l6", type: "wc", date: dt }).bad, null, dt);
assert.strictEqual(clean("log", { id: "l7", type: "wc", date: "13/45/2026" }).bad, "not a real date");

// Restore (parseBackup) uses the same cleaner and the same date rule
const doc = { format: FS.BACKUP_FORMAT, version: FS.BACKUP_VERSION, lists: { tanks: [item(tank, "Planted")], log: [item({ id: "w1", type: "wc", date: "12/19/2026", tankId: "pl", pct: "30%" }, "Planted · Water Change")], supplies: [], deleted: [] } };
const p = FS.parseBackup(J(doc));
assert.ok(p.ok, J(p));
assert.strictEqual(p.lists.log.length, 1, "the \"12/19/2026\" entry is restored: " + J(p.skipped));
assert.strictEqual(JSON.parse(p.lists.log[0].description).pct, "30%");
assert.strictEqual(JSON.parse(p.lists.tanks[0].description).equipmentList[0].every, "2 weeks");
console.log("test3390: the sync and Restore keep the text the card reads");
