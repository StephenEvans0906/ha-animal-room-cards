// Data safety 1 (docs/launch/data-safety-stress-test.md): thousands of random but valid data sets (tanks with odd characters, emoji and
// 200-character names, archived and paused tanks, plants, gear, doses, custom water values; log entries of every kind through
// the app's own scripts, deleted entries with their deletion records, supplies, money) survive Export → Full Backup → wipe →
// restore exactly: every list, every record's line, status and record text, in order. The sync's cleaner leaves them alone too.
// FUZZ=<n> for more data sets (default 2500, well under a minute).
const assert = require("assert");
const G = require("./ds-gen.js");
const { FishStore } = G;
const N = G.FUZZ || 2500;

(async () => {
  const t0 = Date.now();
  let tanks = 0, log = 0, odd = 0, longLine = 0;
  for (let seed = 1; seed <= N; seed++) {
    const lists = G.dataSet(seed, seed % 50 === 0 ? 4 : 1);
    tanks += lists.tanks.length; log += lists.log.length;
    longLine += lists.log.filter((x) => x.summary.length > FishStore.NAME_MAX).length;
    odd += lists.tanks.filter((x) => /[^\x20-\x7e]/.test(x.summary)).length;
    const text = G.exportDoc(lists);
    const p = FishStore.parseBackup(text);
    assert.ok(p.ok, `seed ${seed}: the backup was refused: ${p.error}`);
    assert.deepStrictEqual(p.skipped, [], `seed ${seed}: records were skipped`);
    assert.deepStrictEqual(p.missing, [], `seed ${seed}`);
    // the phone being restored onto already has other data: Replace Everything wipes it
    const other = G.dataSet(seed + 1e6, 0.5);
    const files = {};
    const st = await G.fresh(files);
    if (other.tanks.length + other.log.length) await st.restoreLists(other);
    const counts = await st.importBackup(p);
    assert.deepStrictEqual(counts, FishStore.countsOf(lists), `seed ${seed}: counts`);
    // what is read back from the phone's files after a restart is exactly what was exported
    const back = await G.fresh(files);
    assert.deepStrictEqual(back.problems, [], `seed ${seed}: problems on load`);
    const a = G.shape(lists), b = G.shape(back.lists);
    for (let i = 0; i < a.length; i++) {
      assert.strictEqual(b[i].length, a[i].length, `seed ${seed}: ${FishStore.LISTS[i]} count`);
      for (let j = 0; j < a[i].length; j++) if (JSON.stringify(a[i][j]) !== JSON.stringify(b[i][j])) assert.fail(`seed ${seed}: ${FishStore.LISTS[i]}[${j}] changed in the round trip:\n${JSON.stringify(a[i][j]).slice(0, 400)}\n${JSON.stringify(b[i][j]).slice(0, 400)}`);
    }
    // exporting the restored phone again gives the same file (but its date)
    assert.strictEqual(G.exportDoc(back.lists, "x"), G.exportDoc(lists, "x"), `seed ${seed}: second export`);
    // the uids are new and unique (they are phone-only)
    for (const n of FishStore.LISTS) assert.strictEqual(new Set(back.lists[n].map((x) => x.uid)).size, back.lists[n].length);
    // a record of valid data that comes back from Home Assistant isn't "fixed" by the sync's cleaner
    if (seed % 5 === 0) for (const n of FishStore.LISTS) for (const it of lists[n]) { const c = FishStore.cleanItem(n, it); assert.ok(!c.bad && !c.changed, `seed ${seed}: cleanItem changed a valid ${n} record: ${it.summary.slice(0, 80)}`); }
  }
  assert.ok(tanks > N && log > N * 10 && odd > 50 && longLine > 20, `the data sets cover enough (${tanks} tanks, ${log} entries, ${odd} odd names, ${longLine} long lines)`);
  // a log line longer than 200 characters (a long tank name and a long livestock name) keeps its count and price
  {
    const lists = { tanks: [], log: [], supplies: [], deleted: [] };
    const tn = "T".repeat(200), what = "W".repeat(200);
    const r1 = FishStore.cleanItem; // (named for the message only)
    let o = G.FishLogic.fishTankUpdate(lists, { add: true, tank: tn, changes: {} }, { now: 1 }); lists.tanks.push({ uid: "t", summary: o.ops[0].summary, status: "needs_action", description: o.ops[0].description });
    o = G.FishLogic.fishLog(lists, { tank: tn, type: "sale", what, count: 3, price: 12.5, date: "2026-12-01" }, { now: 2 });
    const add = o.ops.find((x) => x.list === "log"); lists.log.push({ uid: "l", summary: add.summary, status: "needs_action", description: add.description });
    assert.ok(add.summary.length > 400 && /· 3 · \$12\.50$/.test(add.summary), add.summary.slice(-40));
    const p = FishStore.parseBackup(G.exportDoc(lists));
    assert.strictEqual(p.lists.log[0].summary, add.summary, "the long log line is kept whole");
    assert.strictEqual(r1("log", lists.log[0]).changed, false);
    // still capped: a crafted 1 MB line is cut
    const huge = FishStore.parseBackup(JSON.stringify({ format: "fish-room-backup", lists: { log: [{ summary: "x".repeat(1e6), description: JSON.stringify({ id: "a", date: "2026-01-01" }) }] } }));
    assert.strictEqual(huge.lists.log[0].summary.length, FishStore.LINE_MAX);
  }
  console.log(`test780 ok: ${N} data sets (${tanks} tanks, ${log} log entries) round-tripped exactly in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
})().catch((e) => { console.error(e); process.exit(1); });
