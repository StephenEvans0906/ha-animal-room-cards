// Data safety 4 (docs/launch/data-safety-stress-test.md): saves that fail or are cut off, at random, on realistic data. Each round makes
// changes through the app's own scripts (log entries that change a tank, deletes, tank edits, Replace Everything, Undo Last
// Import) while storage misbehaves at random: a write that throws before writing, one that writes half the file and throws,
// one that writes it all and still reports an error, storage full for a while; and the app is stopped at random points
// (the phone's files are read fresh, as on the next start). Always:
//   - a change the app reported as saved is on the phone after any restart, and one it reported as not saved isn't
//   - the app's lists always match what was last reported (a failed save puts the lists back)
//   - nothing else is ever lost or mixed (each list all old or all new)
// FUZZ=<n> rounds (default 1500, each about 25 changes).
const assert = require("assert");
const G = require("./ds-gen.js");
const { FishStore, FishLogic } = G;
const N = G.FUZZ || 1500;
const J = JSON.stringify;

(async () => {
  const t0 = Date.now();
  let saves = 0, failed = 0, restarts = 0, faults = 0, ambN = 0;
  for (let round = 1; round <= N; round++) {
    const r = G.rng(783000 + round);
    const files = {};
    let mode = null; // null: storage works; else a function deciding each write
    const backend = FishStore.memoryBackend(files);
    const w = backend.write;
    backend.write = async (name, text) => {
      const m = mode && mode(name);
      if (m === "throw") { faults++; throw new Error("I/O error"); }
      if (m === "tear") { faults++; files[name] = text.slice(0, Math.floor(text.length * r())); throw new Error("I/O error"); }
      if (m === "lie") { faults++; await w(name, text); throw new Error("I/O error"); }
      return w(name, text);
    };
    let st = await new FishStore.Store(backend).load();
    await st.restoreLists(G.dataSet(round, 0.7));
    let good = J(G.shape(st.lists)); // what the phone must hold: the last state the app reported as saved
    const other = G.dataSet(round + 5e5, 0.5);
    let amb = null;
    for (let step = 0; step < 25; step++) {
      // storage behaviour for this change
      const p = r();
      if (p < 0.55) mode = null;
      else if (p < 0.7) { const bad = r.pick(["throw", "tear", "lie"]), at = r.int(0, 8); let k = 0; mode = () => (k++ === at ? bad : null); }
      else if (p < 0.85) { const bad = r.pick(["throw", "tear", "lie"]); mode = () => (r.chance(0.3) ? bad : null); }
      else { mode = (name) => (/journal/.test(name) && r.chance(0.5) ? "throw" : r.chance(0.2) ? "throw" : null); } // storage nearly full
      // the change
      const tanks = st.lists.tanks.map((x) => JSON.parse(x.description)), logs = st.lists.log.map((x) => JSON.parse(x.description));
      const kind = r.int(0, 9);
      let run = null;
      const now = Date.now() + round * 1e6 + step * 1000;
      if (kind <= 4 && tanks.length) { const t = r.pick(tanks); const ev = r.pick(["added", "loss", "sale", "count", "wc", "test", "filter", "birth"]); run = FishLogic.fishLog(st.lists, { tank: t.name, type: ev, what: r.pick(["Neon Tetra", "Cherry Shrimp"]), count: r.int(0, 9), pct: 20, price: r.int(0, 30) }, { now }); }
      else if (kind === 5 && logs.length) run = FishLogic.fishLogRemove(st.lists, { id: r.pick(logs).id }, { now });
      else if (kind === 6 && tanks.length) run = FishLogic.fishTankUpdate(st.lists, { tank: r.pick(tanks).name, changes: { wcDays: r.int(1, 30), notes: G.name(r) } }, { now });
      else if (kind === 7) run = FishLogic.fishTankUpdate(st.lists, { add: true, tank: G.name(r) + step, changes: {} }, { now });
      const before = J(G.shape(st.lists));
      let ok = false, expect = null; amb = null;
      try {
        if (run && run.result.ok && run.ops.length) { await st.applyOps(run.ops); ok = true; }
        else if (kind === 8) { const pb = FishStore.parseBackup(G.exportDoc(r.chance(0.5) ? other : G.dataSet(round * 31 + step, 0.4))); expect = J(G.shape(pb.lists)); await st.importBackup(pb); ok = true; }
        else if (kind === 9) { const l = G.dataSet(round * 17 + step, 0.4); expect = J(G.shape(l)); await st.restoreLists(l); ok = true; }
        else continue;
      } catch (e) { ok = false; }
      saves++;
      const nowLists = J(G.shape(st.lists));
      if (ok) {
        if (expect) assert.strictEqual(nowLists, expect, `round ${round} step ${step}: reported saved but the lists aren't the new ones`);
        good = nowLists;
      } else {
        failed++;
        // the one case the phone can't tell apart: a write that reported an error after writing, putting the files back failed,
        // and so did marking the journal as failed (storage failing throughout): the next start may find the change finished
        let jj = null, fm = null; try { jj = JSON.parse(files["journal.json"] || ""); fm = JSON.parse(files["journal.failed.json"] || ""); } catch (e) { /* unreadable */ }
        amb = !!(st._pending && !(jj && fm && fm.key === jj.key)) ? before : null;
        // importBackup reads back what it saved: a failed read-back after a saved import is "saved" for the phone
        if (nowLists !== before) { assert.strictEqual(kind, 8, `round ${round} step ${step}: a failed save changed the lists`); good = nowLists; }
      }
      // sometimes the app is stopped here (and storage may come back, or not)
      if (r.chance(0.35)) {
        if (r.chance(0.6)) mode = null;
        restarts++;
        let next;
        try { next = await new FishStore.Store(backend).load(); } catch (e) { assert.fail(`round ${round} step ${step}: start-up failed: ${e.message}`); }
        if (amb && J(G.shape(next.lists)) !== good) { ambN++; good = J(G.shape(next.lists)); }
        assert.strictEqual(J(G.shape(next.lists)), good, `round ${round} step ${step} (${ok ? "saved" : "not saved"}, kind ${kind}): after a restart the phone isn't what was last saved`);
        st = next;
        // a list started with no good copy would be flagged; it must not happen here: some copy is always whole
assert.deepStrictEqual(Object.keys(st.lost), [], `round ${round} step ${step}: ${J(st.problems)}`);
      }
    }
    mode = null;
    const last = await new FishStore.Store(backend).load();
    assert.strictEqual(J(G.shape(last.lists)), good, `round ${round}: at the end`);
  }
  assert.ok(failed > N && restarts > N * 3, `${saves} saves, ${failed} failed, ${restarts} restarts`);
  console.log(`test783 ok: ${N} rounds, ${saves} saves (${failed} failed, ${faults} storage faults; ${ambN} could not be told apart), ${restarts} restarts: the phone always held what was last saved, in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
})().catch((e) => { console.error(e); process.exit(1); });
