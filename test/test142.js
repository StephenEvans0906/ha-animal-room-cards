// Automatic folder backup, when it runs (test142), on the controller in app/www/drivebackup.js with a fake clock and the
// fake plugin: a change is staged 5 s later; a burst of changes is copied once it has been quiet for 2 minutes, only
// when the newest copy is 3+ hours old (otherwise tonight's job takes it); leaving the app stages and copies waiting
// changes; app start backs up when the newest copy is a day old and the data changed (not when nothing changed), keeps
// the native Pro flag in step, and prunes; nothing new means the plugin skips (no extra copy); pruning keeps the plan's
// copies and never another file; damaged or empty data is never staged.
const assert = require("assert");
const { FB, fakePlugin, backupText } = require("./folder-rig");
const store0 = () => ({ lists: { tanks: [{ uid: "a", summary: "Tank", description: "{}" }], log: [], supplies: [], deleted: [] } });

// fake timers: setTimeout calls are kept and run by advance()
let clock = new Date(2026, 11, 23, 12, 0).getTime();
const timers = [];
global.setTimeout = (fn, ms) => { const t = { fn, at: clock + ms, id: timers.length + 1 }; timers.push(t); return t.id; };
global.clearTimeout = (id) => { const t = timers.find((x) => x.id === id); if (t) t.done = true; };
const flush = () => new Promise((r) => setImmediate(r));
async function advance(ms) {
  const end = clock + ms;
  for (;;) {
    const due = timers.filter((t) => !t.done && t.at <= end).sort((a, b) => a.at - b.at)[0];
    if (!due) break;
    clock = due.at; due.done = true; due.fn();
    for (let i = 0; i < 20; i++) await flush();
  }
  clock = end;
  for (let i = 0; i < 20; i++) await flush();
}
const hashText = (t) => require("../app/www/store.js").hashText(t);

(async () => {
  const P = fakePlugin({ now: () => clock });
  let pro = true, bad = false;
  const store = store0();
  const C = FB.create({ plugin: P, store, hashText, isPro: () => pro, unsafe: () => bad, now: () => clock, photos: () => null });
  const copies = () => [...P.folder.keys()].filter((n) => /auto/.test(n)).length;
  const runs = () => P.calls.filter((c) => /^backupNow/.test(c)).length;

  // no folder: start does nothing
  await C.start();
  assert.strictEqual(runs(), 0);
  await P.pickFolder(); await C.refresh();

  // start with a folder, Pro, no copy yet: configure pro, stage, copy
  await C.start();
  assert.ok(P.calls.includes("configure:true"));
  assert.strictEqual(copies(), 1, "first copy at start");
  // start again an hour later, nothing changed: no new try at all
  await advance(3600000);
  const r0 = runs();
  await C.start();
  assert.strictEqual(runs(), r0, "a copy under a day old: no run");

  // a burst of changes 1 hour after the last copy: staged after 5 s, no copy after the quiet 2 minutes
  store.lists.log = [{ uid: "l1", summary: "x", description: "{}" }];
  C.changed(); await advance(1000); C.changed();
  const st0 = P.calls.filter((c) => c === "stage").length;
  await advance(5000);
  assert.ok(P.calls.filter((c) => c === "stage").length > st0, "staged 5 s after the last change");
  await advance(2 * 60000);
  assert.strictEqual(runs(), r0, "newest copy is 1 hour old: left for tonight");
  // 3 hours later, another burst: copied 2 minutes after it stops (not before)
  await advance(3 * 3600000);
  store.lists.log = store.lists.log.concat([{ uid: "l2", summary: "y", description: "{}" }]);
  C.changed();
  await advance(60000); C.changed(); // still changing
  await advance(90000);
  assert.strictEqual(runs(), r0, "not while still changing");
  await advance(31000);
  assert.strictEqual(runs(), r0 + 1, "copied once quiet for 2 minutes");
  assert.strictEqual(copies(), 1, "the earlier copy that day is tidied away");
  assert.strictEqual(C.dirty, false);

  // leaving the app: changes waiting and the newest copy is old → copied; not when it's fresh
  await advance(4 * 3600000);
  store.lists.log = store.lists.log.concat([{ uid: "l3", summary: "z", description: "{}" }]);
  C.changed();
  await C.paused();
  assert.strictEqual(runs(), r0 + 2, "copied on leaving the app");
  store.lists.log = store.lists.log.concat([{ uid: "l4", summary: "w", description: "{}" }]);
  C.changed();
  await C.paused();
  assert.strictEqual(runs(), r0 + 2, "fresh copy: staged only");
  assert.ok(P.st.meta.log === 4, "but the staged copy has the newest change for tonight");

  // the nightly job (native) with nothing new: skipped, no extra copy; with the staged change: one copy
  const n0 = P.folder.size;
  await P.backupNow({ by: "night" });
  assert.strictEqual(P.folder.size, n0 + 1);
  const sk = await P.backupNow({ by: "night" });
  assert.ok(sk.ok && sk.skipped, "nothing new: skipped");
  assert.strictEqual(P.folder.size, n0 + 1);

  // a day later, start: the data changed since the last copy → backed up; unchanged → only pruned
  await advance(25 * 3600000);
  store.lists.log = store.lists.log.concat([{ uid: "l5", summary: "v", description: "{}" }]);
  const r1 = runs();
  await C.start();
  assert.strictEqual(runs(), r1 + 1, "a day old and changed: backed up at start");
  await advance(25 * 3600000);
  const r2 = runs();
  await C.start();
  assert.strictEqual(runs(), r2, "a day old but nothing changed: no copy");

  // pruning: 30 old nightly copies this phone made, 10 another phone made, and a file of the person's → this phone's
  // plan is kept, the other phone's copies and the other file all stay
  const otherPhone = [];
  for (let i = 1; i <= 30; i++) { const n = FB.nameFor(new Date(2026, 10, 30 - i, 3, 0).getTime()); P.folder.set(n, backupText(1, 1)); P.st.mine.push(n); }
  for (let i = 1; i <= 10; i++) { const n = FB.nameFor(new Date(2026, 10, 30 - i, 4, 30).getTime()); P.folder.set(n, backupText(6, 60)); otherPhone.push(n); }
  P.folder.set("my-own-file.json", "{}");
  await C.refresh();
  await C.prune();
  const left = [...P.folder.keys()];
  assert.ok(left.includes("my-own-file.json"));
  for (const n of otherPhone) assert.ok(left.includes(n), `another phone's ${n} kept`);
  const mineLeft = left.filter((n) => P.st.mine.includes(n));
  assert.deepStrictEqual(FB.plan(mineLeft).remove, [], "nothing more to remove");
  assert.strictEqual(mineLeft.filter((n) => /auto/.test(n)).length, FB.KEEP_DAYS + FB.KEEP_WEEKS, mineLeft.join(","));
  // a folder that can't be listed removes nothing
  P.listFail = "offline"; await assert.rejects(C.prune()); P.listFail = null;

  // Pro went away: start turns the native flag off and copies nothing; burst does nothing
  pro = false;
  const r3 = runs();
  await C.start();
  assert.ok(P.calls.includes("configure:false"));
  C.changed(); await advance(10 * 60000);
  assert.strictEqual(runs(), r3);
  const r = await C.run("app", true);
  assert.ok(!r.ok && r.pro, "Back Up Now refuses without Pro");
  pro = true; await C.start();
  assert.strictEqual(P.st.pro, true, "back on with Pro");

  // damaged data: never staged (the staged copy stays the last good one), Back Up Now says why
  const goodMeta = P.st.meta;
  bad = true;
  store.lists.tanks = [];
  assert.strictEqual(await C.stage(true), false);
  assert.strictEqual(P.st.meta, goodMeta);
  bad = false;
  // empty phone: nothing staged
  store.lists.log = []; store.lists.supplies = [];
  assert.strictEqual(await C.stage(true), false);

  // photos: a stage that fails doesn't count them as sent (the next stage sends them again)
  {
    const P2 = fakePlugin({ now: () => clock });
    const ph = [{ key: "tank:a", at: 1, data: "data:image/jpeg;base64,AAAA" }];
    const photos = { available: () => true, count: async () => ph.length, all: async () => ph.slice() };
    const st2 = store0();
    const C2 = FB.create({ plugin: P2, store: st2, hashText, isPro: () => true, now: () => clock, photos: () => photos });
    await P2.pickFolder(); await C2.refresh();
    assert.strictEqual(await C2.stage(), true);
    ph.push({ key: "tank:a", at: 2, data: "data:image/jpeg;base64,BBBB" });
    P2.stageFail = "No space left on device";
    await assert.rejects(C2.stage(true));
    assert.ok(/couldn't get the data ready: No space left on device/.test(C2.stageErr));
    assert.ok(/newest changes aren't backed up yet/.test(C2.health().detail), "said in the status, never silent");
    P2.stageFail = null;
    assert.strictEqual(await C2.stage(), true);
    assert.strictEqual(JSON.parse(P2.st.photos).photos.length, 2, "the new photo is sent after the failed try");
    assert.strictEqual(P2.st.meta.photos, 2);
    assert.strictEqual(C2.stageErr, "");
    // a refused stage never copies an older staged copy as if it were current
    const n0 = P2.folder.size;
    bad = false;
    const C3 = FB.create({ plugin: P2, store: st2, hashText, isPro: () => true, unsafe: () => true, now: () => clock, photos: () => photos });
    const r = await C3.run("app", true);
    assert.ok(!r.ok && /looks damaged/.test(r.error), JSON.stringify(r));
    assert.strictEqual(P2.folder.size, n0, "nothing copied");
    assert.ok(!P2.calls.includes("backupNow:app:true"));
    // every tank gone while the last backup had some: not staged automatically, Back Up Now (forced) may
    st2.lists.tanks = []; st2.lists.log = [{ uid: "x", summary: "x", description: "{}" }];
    assert.strictEqual(await C2.stage(), false);
    assert.ok(/no tanks now, while the last backup had 1/.test(C2.stageErr), C2.stageErr);
    assert.strictEqual(await C2.stage(true), true);
    // held (another phone's backup there): no automatic run; Back Up Now goes ahead and ends the hold
    P2.st.hold = true; await C2.refresh();
    const before = P2.calls.length;
    C2.changed(); await advance(10 * 60000);
    assert.ok(!P2.calls.slice(before).some((c) => /^backupNow|^stage/.test(c)), "nothing while held");
    assert.ok((await C2.run("app")).held);
    const rr = await C2.run("app", true);
    assert.ok(rr.ok && P2.st.hold === false, "Back Up Now ends the hold");
  }
  console.log("test142 ok");
})().catch((e) => { console.error(e); process.exit(1); });
