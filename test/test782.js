// Data safety 3 (docs/launch/data-safety-stress-test.md): Replace Everything and Undo Last Import never lose the phone's data.
//  1. a write that fails part-way through Replace Everything: the phone, its files and the Undo Last Import copy are as before
//  2. the import is saved but reading it back fails (a storage read error): the copy of what the phone held stays for Undo Last
//     Import (it used to be put back to the older copy, or emptied, so the phone's earlier data was gone for good)
//  3. the app stopped at every write of an import, an undo and a multi-list save, and with that write cut off half-way: on the
//     next start every list is all old or all new, never a mix, and nothing else is lost
//  4. Undo Last Import stopped after its safety copy was written but before the restore was saved: the next start gives Undo
//     Last Import its copy back (it used to be replaced by the safety copy, so the data from before the import was gone)
//  5. restore → Undo Last Import → Put Back Before Undo gives back each version exactly; restoring the same file twice keeps the
//     real data in Undo Last Import
const assert = require("assert");
const A = require("./ds-app.js");
const G = require("./ds-gen.js");
const { FishStore } = G;
const J = JSON.stringify;
const same = (a, b, what) => assert.ok(J(a) === J(b), what);
const undoCopy = (h) => { const t = h.files["fishroom/before-import.json"]; return t ? JSON.parse(t) : null; };
const shapeOf = (l) => G.shape(l);

(async () => {
  const mine = G.dataSet(11, 1), theirs = G.dataSet(13, 1);
  assert.ok(mine.tanks.length && theirs.tanks.length && mine.log.length && theirs.log.length);
  const backup = G.exportDoc(theirs);

  // ---- 1. a write fails part-way: nothing changes ----
  for (const failOn of ["tanks.json.new", "log.json.new", "log.json", "supplies.json", "deleted.json"]) {
    const h = await A.boot({ lists: mine });
    const before = J(h.shape()), copy0 = h.files["fishroom/before-import.json"] || "";
    let n = 0;
    h.hooks.write = (p) => { if (p === `fishroom/${failOn}` && n++ === 0) throw new Error("No space left on device"); };
    const r = await h.restore(backup);
    assert.ok(r.previewed && /Import didn't finish/.test(r.msg), r.msg);
    h.hooks.write = null;
    assert.strictEqual(J(h.shape()), before, `${failOn}: the phone's files changed`);
    assert.strictEqual(h.files["fishroom/before-import.json"] || "", copy0, `${failOn}: the Undo Last Import copy changed`);
    const again = await A.boot({ files: h.files });
    assert.strictEqual(J(again.shape()), before, `${failOn}: after a restart`);
    assert.strictEqual(again.card()._items("todo.fish_tanks").length, mine.tanks.length);
  }

  // ---- 2. saved, but reading it back fails: the copy of the phone's data stays ----
  {
    const h = await A.boot({ lists: mine });
    const before = h.shape();
    let armed = false, failed = 0;
    h.hooks.write = (p) => { if (p === "fishroom/tanks.json") armed = true; };
    h.hooks.read = (p) => { if (armed && p === "fishroom/tanks.json" && !failed++) throw new Error("I/O error"); };
    const r = await h.restore(backup);
    assert.ok(/Import didn't finish/.test(r.msg) && /Undo Last Import puts it back/.test(r.msg), r.msg);
    h.hooks.write = h.hooks.read = null;
    same(h.shape(), shapeOf(theirs), "the import was saved");
    const c = undoCopy(h);
    assert.ok(c && c.phone, "the copy of the phone's data is still there");
    same(shapeOf(c.phone), before, "and it is the phone's data from before");
    assert.ok(!h.$("restore").classList.contains("hidden") && /Undo Last Import/.test(h.$("restore").textContent), h.$("restore").textContent);
  }
  // the same on an empty phone (nothing to keep): the import stands, no copy is made up
  {
    const h = await A.boot({ lists: { tanks: [], log: [], supplies: [], deleted: [] } });
    let armed = false, failed = 0;
    h.hooks.write = (p) => { if (p === "fishroom/tanks.json") armed = true; };
    h.hooks.read = (p) => { if (armed && p === "fishroom/tanks.json" && !failed++) throw new Error("I/O error"); };
    const r = await h.restore(backup);
    assert.ok(/Import didn't finish/.test(r.msg) && !/Undo Last Import puts it back/.test(r.msg), r.msg);
  }

  // ---- 3. stopped at every write (and with that write cut off half-way) ----
  {
    const runs = [
      ["Replace Everything", async (st) => st.importBackup(FishStore.parseBackup(backup))],
      ["Undo Last Import", async (st) => st.restoreLists(theirs)],
      ["a log entry with its tank", async (st) => { const t = JSON.parse(st.lists.tanks[0].description); const { ops } = G.FishLogic.fishLog(st.lists, { tank: t.name, type: "added", what: "Neon Tetra", count: 2, price: 5 }, { now: Date.now() }); assert.ok(new Set(ops.map((o) => o.list)).size >= 2, J(ops)); await st.applyOps(ops); }],
    ];
    let cuts = 0;
    for (const [what, act] of runs) {
      // the phone before, and every write the change makes
      const base = {}; const st0 = await G.fresh(base); await st0.restoreLists(mine);
      const start = { ...base };
      const writes = [];
      const st = await new FishStore.Store(G.phone({ ...start }, (name, text) => writes.push([name, text]))).load();
      await act(st);
      const done = J(G.shape(st.lists)), old = J(G.shape(mine));
      for (let k = 0; k <= writes.length; k++) for (const torn of [false, true]) {
        if (torn && k === writes.length) continue;
        const files = { ...start };
        for (let i = 0; i < k; i++) files[writes[i][0]] = writes[i][1];
        if (torn) files[writes[k][0]] = writes[k][1].slice(0, Math.floor(writes[k][1].length / 2));
        const back = await G.fresh(files);
        const now = G.shape(back.lists);
        // each list is all old or all new, and the lists agree (one save: all of it or none)
        const got = J(now);
        assert.ok(got === old || got === done, `${what}: stopped at write ${k}/${writes.length}${torn ? " (cut off)" : ""} (${writes[k] ? writes[k][0] : "end"}): a mix of old and new`);
        if (k === writes.length) assert.strictEqual(got, done, `${what}: finished`);
        // and a second start (stopped again, or not) says the same
        assert.strictEqual(J(G.shape((await G.fresh(files)).lists)), got);
        cuts++;
      }
    }
    assert.ok(cuts > 30, `${cuts}`);
  }

  // ---- 4. Undo Last Import stopped part-way ----
  {
    const h = await A.boot({ lists: mine });
    await h.restore(backup);
    same(h.shape(), shapeOf(theirs), "imported");
    assert.ok(undoCopy(h) && undoCopy(h).why === "import");
    // log one entry on the imported data, then Undo Last Import, stopped right after the safety copy was written
    const t = JSON.parse(h.list("tanks")[0].description);
    const lr = await h.send("fish_log", { tank: t.name, type: "wc", pct: 20 });
    assert.ok(lr && lr.ok !== false, J(lr));
    const imported = h.shape();
    let snapAt = null;
    h.hooks.write = (p, data) => { if (p === "fishroom/before-import.json" && !snapAt) { snapAt = { ...h.files, [p]: data }; } };
    h.$("restore").click(); await A.tick(700); h.$("restore").click(); await A.tick(500);
    assert.ok(snapAt, "the safety copy was written");
    assert.ok(/Phone restored/.test(h.msg()), h.msg());
    same(h.shape(), shapeOf(mine), "the undo worked");
    // the app stopped right after the safety copy: the phone still holds the import, and the next start
    const k = await A.boot({ files: snapAt });
    same(k.shape(), imported, "the phone is as it was");
    const c = undoCopy(k);
    assert.ok(c && c.phone && c.why === "import" && !c.undoOf, "Undo Last Import has its copy back: " + J(c && Object.keys(c)));
    same(shapeOf(c.phone), shapeOf(mine), "the copy is the data from before the import");
    // and Undo Last Import then works
    k.$("restore").click(); await A.tick(700); k.$("restore").click(); await A.tick(500);
    same(k.shape(), shapeOf(mine), "undone after the restart");
    // the undo that finished: its safety copy is the imported data (with the entry), and no extra copy is left in it
    const s = undoCopy(h);
    assert.ok(s && s.why === "undo" && !s.undoOf && s.result, J(s && Object.keys(s)));
    same(shapeOf(s.phone), imported, "Put Back Before Undo holds the imported data and the entry");
    // ---- 5. Put Back Before Undo gives the imported data back exactly
    assert.ok(/Put Back Before Undo/.test(h.$("restore").textContent), h.$("restore").textContent);
    h.$("restore").click(); await A.tick(700); h.$("restore").click(); await A.tick(500);
    same(h.shape(), imported, "put back");
    // an undo that finished but whose tidy-up didn't run is tidied on the next start (both copies were kept till then)
    const s2 = undoCopy(h); const cur = Object.fromEntries(FishStore.LISTS.map((n) => [n, h.list(n)])); const extra = { ...s2, undoOf: { at: 1, phone: cur, why: "import" } }; delete extra.result;
    const files = { ...h.files, "fishroom/before-import.json": J(extra) };
    const k2 = await A.boot({ files });
    const c2 = undoCopy(k2);
    assert.ok(c2 && !c2.undoOf && c2.result, J(c2 && Object.keys(c2)));
  }
  // restoring the same backup twice keeps the real data in Undo Last Import
  {
    const h = await A.boot({ lists: mine });
    await h.restore(backup);
    await h.restore(backup);
    assert.ok(/Replace Everything|Imported/.test(h.msg()), h.msg());
    same(shapeOf(undoCopy(h).phone), shapeOf(mine), "the copy is still the phone's own data");
  }
  console.log("test782 ok: Replace Everything and Undo Last Import keep the phone's data through failed writes, failed reads and the app stopping at every write");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
