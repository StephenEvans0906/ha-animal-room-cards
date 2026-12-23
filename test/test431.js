// Pre-launch audit (2026-12-23): a new phone's data doesn't look "damaged". supplies.json is only written with the first
// supply, deleted.json with the first delete (log.json with the first entry), so after adding a tank and a water change
// and reopening the app, those lists simply have no file. They used to be flagged lost, which made the automatic backup
// and Cloud Backup refuse to run ("The phone's data looks damaged") for nearly every new user. Still lost: tanks gone
// beside other lists, a list the last sync knew records in (test74), and a list whose files are damaged.
const assert = require("assert");
const S = require("../app/www/store.js");
const J = JSON.stringify;
const reopen = (files) => new S.Store(S.memoryBackend(files)).load();

(async () => {
  // 1. a new phone: one tank, one entry, reopen -> nothing lost, nothing damaged
  {
    const files = {};
    const s = await reopen(files);
    assert.deepStrictEqual(s.lost, {}, "a fresh phone has nothing lost");
    await s.applyOps([{ op: "add", list: "tanks", summary: "Tank", description: J({ id: "t1", name: "Tank" }) }, { op: "add", list: "log", summary: "WC", description: J({ id: "l1", type: "wc", date: "2026-12-20", tankId: "t1" }) }]);
    assert.ok(!files["supplies.json"] && !files["deleted.json"], "(those lists were never written)");
    const s2 = await reopen(files);
    assert.deepStrictEqual(s2.lost, {}, "supplies and deleted were never there: not lost");
    assert.deepStrictEqual(s2.problems, []);
    assert.strictEqual(s2.lists.tanks.length, 1);
    // only a tank, no entry yet: log isn't lost either
    const f2 = {}; const a = await reopen(f2);
    await a.applyOps([{ op: "add", list: "tanks", summary: "Tank", description: J({ id: "t1", name: "Tank" }) }]);
    assert.deepStrictEqual((await reopen(f2)).lost, {}, "a tank with no entries yet");
  }
  // 2. tanks gone while the log is still there: lost (the backup must not copy an empty tank list)
  {
    const files = {}; const s = await reopen(files);
    await s.applyOps([{ op: "add", list: "tanks", summary: "Tank", description: J({ id: "t1", name: "Tank" }) }, { op: "add", list: "log", summary: "WC", description: J({ id: "l1", type: "wc", date: "2026-12-20", tankId: "t1" }) }]);
    delete files["tanks.json"]; delete files["tanks.json.new"];
    assert.ok((await reopen(files)).lost.tanks, "tanks missing beside the log");
  }
  // 3. a list with damaged files is still lost (and kept as .damaged.json)
  {
    const files = {}; const s = await reopen(files);
    await s.applyOps([{ op: "add", list: "supplies", summary: "Prime", description: J({ id: "s1", name: "Prime" }) }]);
    files["supplies.json"] = "{not json"; files["supplies.json.new"] = "{not json";
    const s2 = await reopen(files);
    assert.ok(s2.lost.supplies && s2.problems.length, "damaged: lost, and said so");
  }
  // 4. a synced phone that lost its supplies files: still lost, because the last sync knew records there
  {
    const files = {}; const s = await reopen(files);
    await s.applyOps([{ op: "add", list: "tanks", summary: "Tank", description: J({ id: "t1", name: "Tank" }) }]);
    files["sync-state.json"] = J({ base: { lists: { tanks: { t1: "x" }, supplies: { s1: "x" }, log: {}, deleted: {} } } });
    assert.deepStrictEqual(Object.keys((await reopen(files)).lost).sort(), ["supplies"], "only the list the sync knew records in");
  }
  console.log("test431 ok");
})().catch((e) => { console.error(e); process.exit(1); });
