// What is watched, without changing what callers get: a plugin call's promise is the same one (and its listeners still
// work), a user cancel isn't a problem, a failed store save / load is noted and still throws, a FishLogic save failure is
// noted but a refusal (the person's input checked) isn't.
const assert = require("assert");
const PR = require("../app/www/problems.js");
(async () => {
  const notes = [];
  const log = { note: (k, m, s) => notes.push([k, m]) };
  // plugins
  const rejected = Promise.reject(Object.assign(new Error("Folder gone"), { code: "GONE" })); rejected.catch(() => {});
  const handle = Object.assign(Promise.resolve({ remove() {} }), { remove() { return "sync-remove"; } });
  const plugins = {
    SiphonBackup: { run: () => rejected, ok: async () => 5, pick: async () => { throw new Error("User cancelled the picker"); }, addListener: () => handle, version: "1" },
    NativePurchases: { purchaseProduct: async () => { throw Object.assign(new Error("Purchase was cancelled"), { code: "USER_CANCELED" }); } },
    Filesystem: { readFile: async () => { throw new Error("File does not exist"); } },
  };
  const watched = PR.watchPlugins(plugins, ["SiphonBackup", "NativePurchases", "Missing"], log);
  assert.deepStrictEqual(watched, ["SiphonBackup", "NativePurchases"]);
  assert.strictEqual(plugins.SiphonBackup.run(), rejected, "the same promise goes back to the caller");
  await rejected.catch(() => {}); await new Promise((r) => setTimeout(r, 10));
  assert.deepStrictEqual(notes.pop(), ["plugin", "SiphonBackup.run failed: Folder gone"]);
  assert.strictEqual(await plugins.SiphonBackup.ok(), 5);
  assert.strictEqual(plugins.SiphonBackup.addListener("x", () => {}), handle, "listeners untouched (their handle keeps .remove)");
  assert.strictEqual(plugins.SiphonBackup.version, "1");
  await plugins.SiphonBackup.pick().catch(() => {});
  await plugins.NativePurchases.purchaseProduct().catch(() => {});
  await plugins.Filesystem.readFile().catch(() => {});
  await new Promise((r) => setTimeout(r, 10));
  assert.deepStrictEqual(notes, [], "cancels and unwatched plugins aren't problems");
  assert.deepStrictEqual(PR.watchPlugins(plugins, ["SiphonBackup"], log), [], "not wrapped twice");
  // store.js
  const FishStore = require("../app/www/store.js");
  assert.ok(PR.watchStore(FishStore, log));
  const files = {};
  const bad = { label: "t", async read(n) { return files[n] == null ? null : files[n]; }, async write(n, t) { if (/^tanks/.test(n)) throw new Error("No space left on device"); files[n] = t; } };
  const st = new FishStore.Store(bad);
  await st.load();
  await assert.rejects(() => st.applyOps([{ op: "add", list: "tanks", summary: "Zebra Den 40", description: "{}" }]), /No space/);
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(notes.some((n) => n[0] === "store" && /^Store applyOps failed: No space left on device$/.test(n[1])), JSON.stringify(notes));
  // a damaged file found at load
  notes.length = 0;
  const st2 = new FishStore.Store({ label: "t", async read(n) { return n === "tanks.json" ? "{damaged" : null; }, async write() {} });
  await st2.load();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(notes.some((n) => n[0] === "store" && /^Load: tanks\.json was damaged/.test(n[1])), JSON.stringify(notes));
  // fishlogic.js
  notes.length = 0;
  const FL = { runScript: async (s, svc, d) => (d.fail ? { ok: false, error: "Couldn't save on this phone: disk full" } : d.refuse ? { ok: false, error: "Only 3 Kuhli Loach In Planted 29" } : d.boom ? null.x : { ok: true }) };
  assert.ok(PR.watchLogic(FL, log));
  assert.deepStrictEqual(await FL.runScript({}, "fish_log", {}), { ok: true });
  await FL.runScript({}, "fish_log", { refuse: true });
  assert.deepStrictEqual(notes, [], "a refusal isn't a problem");
  await FL.runScript({}, "fish_log", { fail: true });
  assert.deepStrictEqual(notes.pop(), ["save", "fish_log: Couldn't save on this phone: disk full"]);
  await assert.rejects(() => FL.runScript({}, "fish_move", { boom: true }), TypeError);
  assert.ok(/^fish_move threw: /.test(notes.pop()[1]));
  assert.ok(!PR.watchLogic(FL, log), "not wrapped twice");
  console.log("test406 ok");
})().catch((e) => { console.error(e); process.exit(1); });
