// Problem log: ring buffer of 200, repeats in a row counted on one entry, a flood capped, saved and read back,
// entries carry time, build, Android version and phone model, cleared.
const assert = require("assert");
const PR = require("../app/www/problems.js");
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
(async () => {
  let t = Date.UTC(2026, 11, 23, 12, 0);
  let saved = null, writes = 0;
  const storage = { async read() { return saved; }, async write(x) { writes++; saved = x; } };
  const log = PR.create({ storage, now: () => t, env: { build: "412", android: "15", model: "Google Pixel 8" } });
  await log.load();
  for (let i = 0; i < 250; i++) { t += 61000; log.note("js", `Failed at app.js:${i}`); }
  assert.strictEqual(log.count(), PR.MAX, "200 kept");
  assert.strictEqual(PR.MAX, 200);
  assert.strictEqual(log.entries()[0].m, "Failed at app.js:50", "the oldest 50 dropped");
  const e = log.entries()[199];
  assert.strictEqual(e.v, "412"); assert.strictEqual(e.a, "15"); assert.strictEqual(e.d, "Google Pixel 8");
  assert.ok(e.t === t && e.k === "js" && e.n === 1, "time and kind kept");
  // the same message again and again: one entry, counted
  const before = log.count();
  for (let i = 0; i < 5; i++) { t += 1000; log.note("js", "Same thing"); }
  assert.strictEqual(log.count(), before === 200 ? 200 : before + 1);
  assert.strictEqual(log.entries()[199].n, 5, "repeats counted");
  // a flood of different errors in one minute: 30 at most
  const l2 = PR.create({ now: () => t });
  for (let i = 0; i < 100; i++) l2.note("js", `Failed at store.js:${i}`);
  assert.strictEqual(l2.count(), 30, "flood capped at 30 a minute");
  assert.ok(/30 More Skipped|70 More Skipped|# More Skipped/.test(l2.report()), "skipped ones are said in the report");
  // saved (debounced) and read back by a new log
  await tick(400);
  assert.ok(writes >= 1 && saved, "written to the phone");
  const back = PR.create({ storage, now: () => t });
  assert.strictEqual(await back.load(), 200, "read back");
  assert.deepStrictEqual(back.entries()[199], log.entries()[199]);
  // a broken file: starts empty, no throw
  const broken = PR.create({ storage: { async read() { return "{not json"; }, async write() {} } });
  assert.strictEqual(await broken.load(), 0);
  // notes made before the file was read stay after what the file had
  const early = PR.create({ storage, now: () => t + 5000 });
  early.note("store", "Failed at sync.js:1");
  await tick(400);
  assert.strictEqual(JSON.parse(saved).entries.length, 200, "an early note never writes over the saved log before it is read");
  await early.load();
  assert.strictEqual(early.count(), 200, "still 200 at most");
  assert.strictEqual(early.entries()[199].m, "Failed at sync.js:1");
  // clear
  await log.clear();
  assert.strictEqual(log.count(), 0);
  assert.deepStrictEqual(JSON.parse(saved).entries, [], "cleared on the phone too");
  console.log("test401 ok");
})().catch((e) => { console.error(e); process.exit(1); });
