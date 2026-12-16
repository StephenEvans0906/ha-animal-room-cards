// Phone storage crash test (from the round-3 data-safety stream): thousands of saves where any write can fail
// cleanly or leave a torn file, and the app may die or keep running. After a restart the lists must be either
// exactly as before the save or exactly as after it; a save reported "not saved" must not appear; memory must
// match disk while running. Plus: the app still opens when storage is full right after a cut-off save.
const assert = require("assert");
const FS = require("../app/www/store.js");
const J = JSON.stringify;
const norm = (s) => s.replace(/"uid":"[^"]*"/g, '"uid":"u"');
async function fuzz(seedNo, runs) {
  let seed = seedNo;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const snap = (st) => J(st.lists);
  let steps = 0, crashes = 0;
  for (let run = 0; run < runs; run++) {
    const files = {}; let failAt = -1, w = 0, torn = false, dead = false, die = false;
    const be = { kind: "m", label: "", files,
      async read(name) { return name in files ? files[name] : null; },
      async write(name, text) {
        if (dead) throw new Error("dead");
        if (++w === failAt) { if (torn) files[name] = text.slice(0, Math.floor(text.length * rnd())); dead = die; throw new Error("disk"); }
        files[name] = text; } };
    let st = await new FS.Store(be).load();
    for (let step = 0; step < 6; step++) {
      const before = snap(st), ops = [], k = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < k; i++) {
        const list = ["tanks", "log", "supplies", "deleted"][Math.floor(rnd() * 4)];
        const L = st.lists[list], r = rnd();
        if (r < 0.5 || !L.length) ops.push({ op: "add", list, summary: `x${run}-${step}-${i}`, description: J({ id: `i${run}${step}${i}`, updated: 1 }) });
        else { const it = L[Math.floor(rnd() * L.length)]; if (!ops.some((o) => o.uid === it.uid)) ops.push(r < 0.8 ? { op: "update", list, uid: it.uid, rename: it.summary + "!", description: it.description } : { op: "remove", list, uid: it.uid }); }
      }
      const cf = { ...files };
      w = 0; failAt = rnd() < 0.6 ? 1 + Math.floor(rnd() * 8) : -1; torn = rnd() < 0.5; die = rnd() < 0.6;
      let threw = false;
      try { await st.applyOps(ops); } catch (e) { threw = true; }
      const afterMem = snap(st);
      const where = `seed ${seedNo} run ${run} step ${step} ops ${J(ops)} failAt ${failAt} torn ${torn}`;
      if (dead || rnd() < 0.3) {
        if (dead) crashes++;
        dead = false; failAt = -1;
        const st2 = await new FS.Store(be).load(), disk = snap(st2);
        const after = await (async () => { const s3 = await new FS.Store(FS.memoryBackend(cf)).load(); try { await s3.applyOps(ops); } catch (e) { return null; } return snap(s3); })();
        assert.ok(norm(disk) === norm(before) || (after !== null && norm(disk) === norm(after)), `half-saved state after restart: ${where}`);
        assert.ok(!(threw && !st2.problems.length && norm(disk) !== norm(before)), `reported not saved but there after restart: ${where}`);
        if (!threw) assert.strictEqual(norm(disk), norm(afterMem), `reported saved but disk differs: ${where}`);
        st = st2;
      } else {
        failAt = -1;
        const st2 = await new FS.Store(FS.memoryBackend({ ...files })).load();
        assert.strictEqual(snap(st2), afterMem, `memory and disk disagree while running: ${where}`);
      }
      steps++;
    }
  }
  return { steps, crashes };
}
(async () => {
  for (const s of [1, 2, 3, 4, 5]) { const r = await fuzz(s, 2000); console.log(`ok crash fuzz seed ${s}: ${r.steps} steps, ${r.crashes} crashes`); }

  // Full storage at start-up right after a cut-off save: the app opens (load doesn't throw), shows the lists as
  // they were before the cut-off save, says storage is full, and writes them once space is back.
  for (let cut = 1; cut <= 8; cut++) {
    const files = {}; let w = 0, failAt = -1, full = false;
    const be = { kind: "m", label: "", files, async read(n) { return n in files ? files[n] : null; },
      async write(n, t) { if (full && t.length > 2) throw new Error("No space left on device"); if (++w === failAt) throw new Error("killed"); files[n] = t; } };
    let st = await new FS.Store(be).load();
    await st.applyOps([{ op: "add", list: "tanks", summary: "Alpha", description: J({ id: "a", updated: 1, v: 1 }) }]);
    const before = J(st.lists.tanks.map((x) => x.summary));
    w = 0; failAt = cut;
    try { await st.applyOps([{ op: "update", list: "tanks", uid: st.lists.tanks[0].uid, rename: "Alpha2", description: J({ id: "a", updated: 2, v: 1 }) }, { op: "add", list: "log", summary: "L", description: J({ id: "l", updated: 2 }) }]); } catch (e) { /* cut off */ }
    failAt = -1; full = true;
    const st2 = await new FS.Store(be).load(); // must not throw
    const names = J(st2.lists.tanks.map((x) => x.summary));
    assert.ok(names === before || names === '["Alpha2"]', `cut ${cut}: lists half-saved on a full disk: ${names}`);
    if (names === before) assert.strictEqual(st2.lists.log.length, 0, `cut ${cut}: log entry from the undone save still there`);
    full = false;
    const st3 = await new FS.Store(be).load();
    assert.strictEqual(J(st3.lists.tanks.map((x) => x.summary)), names, `cut ${cut}: a restart after space frees shows the same lists`);
    await st3.applyOps([{ op: "add", list: "supplies", summary: "Prime", description: J({ id: "s", updated: 3 }) }]);
    const st4 = await new FS.Store(be).load();
    assert.strictEqual(J(st4.lists.tanks.map((x) => x.summary)), names, `cut ${cut}: next save keeps the lists`);
    assert.strictEqual(st4.lists.supplies.length, 1);
  }
  // when the start-up repair itself can't be written, the store says so
  {
    const files = {}; let w = 0, failAt = -1, full = false, dead = false;
    const be = { kind: "m", label: "", files, async read(n) { return n in files ? files[n] : null; },
      async write(n, t) { if (dead) throw new Error("dead"); if (full && t.length > 2) throw new Error("No space left on device"); if (++w === failAt) { dead = true; throw new Error("killed"); } files[n] = t; } };
    const st = await new FS.Store(be).load();
    await st.applyOps([{ op: "add", list: "tanks", summary: "Alpha", description: J({ id: "a", updated: 1 }) }]);
    w = 0; failAt = 3; // journal and the spare tanks copy written, then the app dies
    try { await st.applyOps([{ op: "add", list: "tanks", summary: "Beta", description: J({ id: "b", updated: 2 }) }]); } catch (e) { /* cut off */ }
    failAt = -1; dead = false; full = true;
    const st2 = await new FS.Store(be).load();
    assert.ok(st2.undone || st2.recovered, "the cut-off save is undone or finished, and that is told");
    const want = st2.undone ? '["Alpha"]' : '["Alpha","Beta"]';
    assert.strictEqual(J(st2.lists.tanks.map((x) => x.summary)), want, "lists shown match what was told");
    full = false;
    assert.strictEqual(J((await new FS.Store(be).load()).lists.tanks.map((x) => x.summary)), want, "same lists after space frees");
  }
  console.log("ok full storage at start-up");
})().catch((e) => { console.error(e); process.exit(1); });
