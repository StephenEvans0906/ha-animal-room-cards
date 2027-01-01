// Cloud Backup, two phones on one Google Drive backup file (Duet E16 #1, Dec 31 2026; test6909), on the controller in
// app/www/drivebackup.js (Siphon's; Corkbark and Leaflitter use the same through forApp) with test/folder-rig.js's fake
// plugin: each copy carries this phone's mark. When the file holds a copy another phone made after this phone's last
// backup (or its restore from the file), an automatic run never writes over it: the place is held ("Waiting: This File
// Has A Backup From Another Phone") and Back Up Now says so; Back Up Now again replaces it, as the hold says. A restore
// from the file takes it over, so this phone backs up there again without asking. Folder mode is unchanged.
const assert = require("assert");
const { FB, fakePlugin } = require("./folder-rig");
const hashText = (t) => require("../app/www/store.js").hashText(t);
let clock = new Date(2026, 11, 23, 12, 0).getTime();
const tank = (n) => ({ uid: n, summary: n, description: JSON.stringify({ id: n }) });
const phone = (P, names) => {
  const mem = {}, store = { lists: { tanks: names.map(tank), log: [], supplies: [], deleted: [] } };
  const C = FB.create({ plugin: P, store, hashText, isPro: () => true, now: () => clock, photos: () => null, storage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } } });
  return { C, store, P };
};
const inFile = (P) => JSON.parse(P.file).lists.tanks.map((t) => t.summary);
(async () => {
  const PA = fakePlugin({ now: () => clock }), PB = fakePlugin({ now: () => clock });
  Object.defineProperty(PB, "file", { get: () => PA.file, set: (v) => { PA.file = v; } }); // (one Drive file)
  const A = phone(PA, ["Reef", "Nano"]), B = phone(PB, []);
  PA.setTarget(PA.filePick, "file", false); PA.st.pro = true;
  let r = await A.C.run("app"); assert.ok(r.ok, JSON.stringify(r));
  assert.ok(JSON.parse(PA.file).phone, "the copy carries the phone's mark");
  // B picks the file to restore from (held), restores, then backs up there with its own new tank
  clock += 3600000; PB.setTarget(PB.filePick, "file", true); PB.st.pro = true; await B.C.refresh();
  B.store.lists.tanks = [tank("Reef"), tank("Nano"), tank("Bowl On B")];
  await B.C.release();
  clock += 3600000; r = await B.C.run("app"); assert.ok(r.ok, "B backs up after its restore: " + JSON.stringify(r));
  assert.deepStrictEqual(inFile(PA), ["Reef", "Nano", "Bowl On B"]);
  // A's automatic run: held, the file keeps B's
  clock += 3600000; A.store.lists.tanks = [tank("Reef"), tank("Nano"), tank("Shrimp On A")];
  r = await A.C.run("app");
  assert.ok(!r.ok && r.held && r.other, JSON.stringify(r));
  assert.deepStrictEqual(inFile(PA), ["Reef", "Nano", "Bowl On B"], "B's backup is kept");
  assert.strictEqual(A.C.health().level, "hold");
  assert.ok(/Waiting: This File Has A Backup From Another Phone/.test(A.C.health().title), A.C.health().title);
  r = await A.C.run("night"); assert.ok(!r.ok, "still held");
  // Back Up Now again (held): replaces it, as the hold says
  r = await A.C.run("app", true); assert.ok(r.ok, JSON.stringify(r));
  assert.deepStrictEqual(inFile(PA), ["Reef", "Nano", "Shrimp On A"]);
  // now B's next run waits in turn; a restore on B from the file takes it over and B writes again
  clock += 3600000; B.store.lists.tanks.push(tank("Second On B"));
  r = await B.C.run("app"); assert.ok(!r.ok && r.other, "B waits: " + JSON.stringify(r));
  B.store.lists.tanks = [tank("Reef"), tank("Nano"), tank("Shrimp On A")]; await B.C.release(); // (B restored A's copy)
  clock += 60000; B.store.lists.tanks.push(tank("Third On B"));
  r = await B.C.run("app"); assert.ok(r.ok, "after its restore B backs up: " + JSON.stringify(r));
  // the same phone's own copy never holds; an older build's copy (no mark) never holds
  clock += 3600000; B.store.lists.tanks.push(tank("Fourth On B")); r = await B.C.run("app"); assert.ok(r.ok, "its own copy: " + JSON.stringify(r));
  const doc = JSON.parse(PA.file); delete doc.phone; PA.file = JSON.stringify(doc);
  clock += 3600000; A.store.lists.tanks.push(tank("Fifth On A")); r = await A.C.run("app"); assert.ok(r.ok, "no mark: as before: " + JSON.stringify(r));
  console.log("test6909 ok: a phone never writes over a backup file another phone wrote since its last backup without asking");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
