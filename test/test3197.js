// test3197 (D9 #17): Hand Over Records carries what the seller typed in older shapes, read: care schedules as strings
// ("2"), Prey % ["10","15"] and "10-15%", Feeds Every "every 10 days" / "10-14", targets "84-88", Hatched "2024" (as
// typed), the keeper's Day / Night Temps and Humidity text, and entries dated "12/20/2026" (sent as 2026-12-20). The new
// keeper's phone stores them in the types the app keeps.
const assert = require("assert");
const IM = require("../apps/reptile/www/rimport.js");
const { ANIMALS, LOG } = require("./corkbark-d9-rig.js");
const animals = ANIMALS(), log = LOG();
const by = (n) => animals.find((a) => a.summary === n);
const ho = (n) => IM.readHandover(IM.makeHandover(by(n), log, { appName: "Corkbark", made: "2026-12-24T10:00:00Z" }));
let h = ho("Loki");
assert.ok(h.ok);
assert.deepStrictEqual(h.animal.preyPct, [10, 15]);
assert.deepStrictEqual([h.animal.tempDay, h.animal.tempNight, h.animal.humidity], ["88-90°F warm hide", "75-78°F", "55-65%"]);
assert.strictEqual(h.log.length, 4, "the 12/20/2026 weight goes too");
assert.ok(h.log.some((e) => e.type === "weight" && e.date === "2026-12-20"));
h = ho("Betty");
assert.strictEqual(h.animal.feedDays, 10);
assert.deepStrictEqual(h.animal.care, { mist: 2, water: 3 });
assert.deepStrictEqual(h.animal.tgt, { tDay: [84, 88], rhDay: [60, 80], tNight: [72, 76] });
assert.strictEqual(h.animal.hatched, "2024");
assert.deepStrictEqual(ho("Kyle").animal.preyPct, [10, 15]);
assert.strictEqual(ho("Snakey").animal.feedDays, 10);
assert.deepStrictEqual(ho("Snakey").animal.care, { own_perch: 14, water: 3 });
// a file from an older phone with a date in another shape: read on arrival
const old = JSON.stringify({ format: IM.HANDOVER, version: 1, made: "2026-12-20", id: "luna", animal: { name: "Luna", feedDays: "7" }, log: [{ type: "feed", date: "12/18/2026", id: "f1" }, { type: "weight", date: "2026-12-10", grams: 900 }] });
h = IM.readHandover(old);
assert.deepStrictEqual(h.log.map((e) => e.date), ["2026-12-18", "2026-12-10"]);
console.log("test3197 ok: Hand Over Records carries old-shape care, prey %, schedules, targets, temps and dates, read");
