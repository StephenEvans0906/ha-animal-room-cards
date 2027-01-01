// A restore on a phone linked to Home Assistant never removes from Home Assistant what another device logged after the
// backup (Duet E16 #3, Dec 31 2026; test6911): with keepHA (the restore's state), planSync copies Home Assistant's extra
// records to the phone instead of removing them, and Home Assistant gets the phone's own changes as before. Without it
// (Undo Last Import) Home Assistant still matches the phone. Siphon's restore writes keepHA; the room-app link's
// imported(true) too; Siphon's plan text says nothing is removed.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const S = require("../app/www/sync.js");
const J = JSON.stringify;
let n = 0;
const item = (summary, d) => ({ uid: `u${++n}`, summary, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const tank = item("Reef", { id: "t1", name: "Reef" });
const e1 = item("WC", { id: "e1", tankId: "t1", type: "wc", date: "2026-12-19" });
const e2 = item("WC", { id: "e2", tankId: "t1", type: "wc", date: "2026-12-21" }), e3 = item("WC", { id: "e3", tankId: "t1", type: "wc", date: "2026-12-21" });
const phone = { ...empty(), tanks: [tank], log: [e1] }; // (the restored Dec 20 backup)
const ha = { ...empty(), tanks: [{ ...tank, uid: "h1" }], log: [{ ...e1, uid: "h2" }, { ...e2, uid: "h3" }, { ...e3, uid: "h4" }] };
const base = S.baseOf(ha);
const kept = S.planSync({ phone, ha, base, phoneWins: true, keepHA: true, markAt: 5 });
assert.strictEqual(kept.haOps.filter((o) => o.op === "remove").length, 0, "nothing removed from Home Assistant");
assert.strictEqual(kept.counts.markers, 0, "no deletion records");
assert.deepStrictEqual(kept.phoneOps.filter((o) => o.op === "add" && o.list === "log").map((o) => JSON.parse(o.description).id).sort(), ["e2", "e3"], "copied to the phone");
assert.strictEqual(kept.counts.kept, 2);
const undo = S.planSync({ phone, ha, base, phoneWins: true, markAt: 5 });
assert.strictEqual(undo.haOps.filter((o) => o.op === "remove" && o.list === "log").length, 2, "Undo Last Import: Home Assistant matches the phone");
assert.strictEqual(undo.counts.kept, undefined);
const app = fs.readFileSync(path.join(__dirname, "../app/www/app.js"), "utf8"), rl = fs.readFileSync(path.join(__dirname, "../apps/shared/roomlink.js"), "utf8");
assert.ok(/JSON\.stringify\(\{ phoneWins: true, keepHA: true, at: Date\.now\(\) \}\)/.test(app), "Siphon's restore writes keepHA");
assert.ok(/but nothing is removed from it/.test(app) && /but nothing is removed from it/.test(rl), "the plan says so");
assert.ok(/restored === true \? \{ keepHA: true \}/.test(rl), "the room-app link's imported(true)");
console.log("test6911 ok: a restore on a linked phone never removes what another device logged from Home Assistant");
