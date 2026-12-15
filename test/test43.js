// Storage stress test: any write can fail or be cut short, with or without the app dying. After a restart the
// lists must be the whole old state or the whole new one, and while running, memory must match the disk.
const R = require("path").join(__dirname, "..") + "/";
const FS = require(R + "app/www/store.js");
const J = JSON.stringify;
let seed = Number(process.argv[2] || 1);
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const snap = (st) => J(st.lists);
(async () => {
  let n = 0, crashes = 0;
  for (let run = 0; run < 400; run++) {
    const files = {}; let failAt = -1, w = 0, torn = false, dead = false;
    const be = { kind: "m", label: "", files,
      async read(name) { return name in files ? files[name] : null; },
      async write(name, text) {
        if (dead) throw new Error("dead");
        if (++w === failAt) { if (torn) files[name] = text.slice(0, Math.floor(text.length * rnd())); dead = die; throw new Error("disk"); }
        files[name] = text; } };
    let die = false;
    let st = await new FS.Store(be).load();
    for (let step = 0; step < 6; step++) {
      const before = snap(st);
      const ops = []; const k = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < k; i++) {
        const list = ["tanks", "log", "supplies", "deleted"][Math.floor(rnd() * 4)];
        const L = st.lists[list]; const r = rnd();
        if (r < 0.5 || !L.length) ops.push({ op: "add", list, summary: `x${run}-${step}-${i}`, description: J({ id: `i${run}${step}${i}`, updated: 1 }) });
        else if (r < 0.8) { const it = L[Math.floor(rnd() * L.length)]; if (!ops.some((o) => o.uid === it.uid)) ops.push({ op: "update", list, uid: it.uid, rename: it.summary + "!", description: it.description }); }
        else { const it = L[Math.floor(rnd() * L.length)]; if (!ops.some((o) => o.uid === it.uid)) ops.push({ op: "remove", list, uid: it.uid }); }
      }
      // work out the "after" state on a copy
      const cf = {}; for (const [a, b] of Object.entries(files)) cf[a] = b;
      const mode = rnd();
      w = 0; failAt = mode < 0.6 ? 1 + Math.floor(rnd() * 8) : -1; torn = rnd() < 0.5; die = rnd() < 0.6;
      let threw = false;
      try { await st.applyOps(ops); } catch (e) { threw = true; }
      const afterMem = snap(st);
      if (dead || rnd() < 0.3) {
        // restart
        if (dead) crashes++;
        dead = false; const failWas = failAt; failAt = -1;
        const st2 = await new FS.Store(be).load();
        const disk = snap(st2);
        // uids are random, so compare ignoring uid
        const norm = (s) => s.replace(/"uid":"[^"]*"/g, '"uid":"u"');
        // allowed: state before the op, or the full state after the op
        const after = await (async () => { const st3 = await new FS.Store(FS.memoryBackend(cf)).load(); try { await st3.applyOps(ops); } catch (e) { return null; } return snap(st3); })();
        if (norm(disk) !== norm(before) && (after === null || norm(disk) !== norm(after))) { console.log(`seed ${process.argv[2]} run ${run} step ${step}: half-saved state after restart`, J(ops), "failAt", failWas, "torn", torn, "\nbefore", before.slice(0,400), "\ndisk", disk.slice(0,400), "\nfiles", J(files).slice(0,900), "\nproblems", J(st2.problems), st2.recovered); process.exit(1); }
        if (!threw && !crashesAllowed(disk, afterMem, norm)) { console.log(`run ${run}: op reported saved but disk differs`); process.exit(1); }
        st = st2;
      } else {
        failAt = -1;
        // still running: memory must match what a restart would load
        const st2 = await new FS.Store(FS.memoryBackend({ ...files })).load();
        if (snap(st2) !== afterMem) { console.log(`seed ${process.argv[2]} run ${run} step ${step}: memory and disk disagree while running (threw=${threw})`, J(ops)); process.exit(1); }
      }
      n++;
    }
  }
  function crashesAllowed(disk, mem, norm) { return norm(disk) === norm(mem); }
  console.log(`test43 ok (${n} saves, ${crashes} crashes)`);
})();
