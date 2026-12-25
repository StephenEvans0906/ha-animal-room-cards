// Stocking Planner (test1372): plans are kept on the phone (ARC.PLANS, localStorage fishroom/plans) and survive a backup
// round trip: parseBackup passes a backup's `plans` on, importBackup adds or replaces them by id (a plan only on the
// phone stays), a backup without plans (every older one) leaves them alone, damaged plan records are cleaned or dropped,
// and the stored shape is backward compatible (a bare array, as an early build might have kept, still reads).
const assert = require("assert");
const path = require("path");
global.window = global;
global.localStorage = { m: {}, getItem(k) { return k in this.m ? this.m[k] : null; }, setItem(k, v) { this.m[k] = String(v); } };
for (const f of ["species-data.js", "species.js", "planner.js"]) require(path.join(__dirname, "../app/www", f));
const FishStore = require(path.join(__dirname, "../app/www/store.js"));
const P = window.ARC.PLANS;

(async () => {
  assert.deepStrictEqual(P.all(), [], "none yet");
  const a = P.put({ id: "plan-a", name: "Living Room 29", gal: 29, w: "fresh", planted: true, rows: [{ sp: "neon-tetra", count: 8 }, { sp: "pygmy-cory", count: 6 }] });
  assert.ok(a && a.updated > 0 && a.name === "Living Room 29");
  P.put({ id: "plan-b", name: "Reef Idea", dims: { l: 36, w: 18, h: 16 }, w: "salt", rows: [{ sp: "ocellaris-clownfish", count: 2 }] });
  assert.deepStrictEqual(P.all().map((p) => p.id), ["plan-a", "plan-b"]);
  assert.deepStrictEqual(P.get("plan-b").dims, { l: 36, w: 18, h: 16 });
  // edit keeps its place; delete and put back at its place
  P.put({ ...P.get("plan-a"), name: "Living Room" });
  assert.deepStrictEqual(P.all().map((p) => p.name), ["Living Room", "Reef Idea"]);
  const gone = P.remove("plan-a"); assert.ok(gone && gone.at === 0 && gone.plan.name === "Living Room");
  assert.deepStrictEqual(P.all().map((p) => p.id), ["plan-b"]);
  assert.ok(P.restore(gone.plan, gone.at)); assert.deepStrictEqual(P.all().map((p) => p.id), ["plan-a", "plan-b"], "back at its place");
  assert.strictEqual(P.remove("nope"), null);
  // cleaning: bad fields fixed, junk records dropped, duplicates once, counts whole and at least 1
  const c = P.clean([{ id: "x", name: 5, gal: "-3", w: "lava", rows: [{ sp: "neon-tetra", count: "2.6" }, { sp: 7 }, null, { sp: "guppy", count: 0 }] }, { id: "x" }, { name: "no id" }, null, "text", { id: "" }, { id: "y", __proto__: { evil: 1 } }]);
  assert.strictEqual(c.length, 2);
  assert.deepStrictEqual({ ...c[0], updated: 0 }, { id: "x", name: "My Plan", gal: null, dims: null, w: "fresh", planted: false, tank: null, rows: [{ sp: "neon-tetra", count: 3 }, { sp: "guppy", count: 1 }], made: "", updated: 0 });
  // an early shape: a bare array
  const keep = localStorage.m[P.KEY];
  localStorage.m[P.KEY] = JSON.stringify([{ id: "old", name: "Old", rows: [] }]); assert.deepStrictEqual(P.all().map((p) => p.id), ["old"]);
  localStorage.m[P.KEY] = "{damaged"; assert.deepStrictEqual(P.all(), [], "damaged: none, no crash");
  localStorage.m[P.KEY] = keep;

  // backup round trip: export with plans → wipe → restore
  const doc = { format: "fish-room-backup", version: 1, exported: "2026-12-24T20:00:00Z", lists: { tanks: [{ summary: "Alpha", status: "needs_action", description: JSON.stringify({ id: "alpha", name: "Alpha" }) }], log: [], supplies: [], deleted: [] }, plans: P.all() };
  const text = JSON.stringify(doc);
  const parsed = FishStore.parseBackup(text);
  assert.ok(parsed.ok && Array.isArray(parsed.plans) && parsed.plans.length === 2, "parseBackup passes the plans on");
  const before = P.all();
  localStorage.m = {}; assert.deepStrictEqual(P.all(), [], "wiped");
  P.put({ id: "plan-phone", name: "Only On This Phone", rows: [] });
  const st = await new FishStore.Store(FishStore.memoryBackend({})).load();
  await st.importBackup(parsed);
  const after = P.all();
  assert.deepStrictEqual(after.map((p) => p.id), ["plan-phone", "plan-a", "plan-b"], "added; the phone's own plan stays");
  assert.deepStrictEqual(after.filter((p) => p.id !== "plan-phone"), before, "exactly as exported");
  // the same backup again replaces by id, no duplicates
  P.put({ ...P.get("plan-a"), name: "Changed Since" });
  await st.importBackup(FishStore.parseBackup(text));
  assert.strictEqual(P.all().length, 3); assert.strictEqual(P.get("plan-a").name, "Living Room", "the backup's copy");
  // an older backup with no plans leaves them alone
  const old = { ...doc }; delete old.plans;
  const po = FishStore.parseBackup(JSON.stringify(old)); assert.ok(po.ok && po.plans === null);
  await st.importBackup(po); assert.strictEqual(P.all().length, 3, "untouched");
  // a damaged plans field doesn't stop the restore
  const bad = FishStore.parseBackup(JSON.stringify({ ...doc, plans: [{ id: "deep", rows: JSON.parse("[".repeat(80) + "]".repeat(80)) }, 5, { no: "id" }] }));
  assert.ok(bad.ok && bad.plans.length === 0, "damaged plans dropped");
  const notArr = FishStore.parseBackup(JSON.stringify({ ...doc, plans: "x" })); assert.ok(notArr.ok && notArr.plans === null);
  console.log("test1372 ok: plans kept, cleaned, duplicated/deleted/put back, and through a backup round trip (old backups leave them)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
