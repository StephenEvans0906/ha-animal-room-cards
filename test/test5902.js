// Corkbark's saves are journalled (rstore.js): a save that changes two or more files (Done For All: the log, every
// animal, the freezer) writes their new text to journal.json first, and the next start finishes it, so the app stopped at
// ANY write leaves the whole change or (journal not yet whole) none of it, never the log without the animals or half the
// feeds. A journal older than a newer save is left out. The finished change is said at start, by name.
const assert = require("assert");
const S = require("../apps/reptile/www/rstore.js");
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, get length() { return m.size; }, key: (i) => [...m.keys()][i] }; };
(async () => {
  const ls = mem();
  const db = await S.open(S.localBackend(ls));
  for (let i = 1; i <= 8; i++) db.lists.animals.push({ uid: `a${i}`, summary: `Gecko ${i}`, status: "needs_action", description: JSON.stringify({ id: `an${i}`, name: `Gecko ${i}`, fed: "2026-12-01" }) });
  db.lists.freezer.push({ uid: "f1", summary: "Crickets", status: "needs_action", description: JSON.stringify({ id: "fz1", count: 100 }) });
  await db.save();
  const base = new Map(ls.m);
  // Done For All: eight feeds, eight animals, the freezer, one save; the files kept after every write
  const snaps = [], be = S.localBackend(ls), w0 = be.write.bind(be);
  be.write = async (n, t) => { await w0(n, t); snaps.push({ n, m: new Map(ls.m) }); };
  const db2 = await S.open(be);
  for (let i = 1; i <= 8; i++) {
    db2.lists.log.push({ uid: `l${i}`, summary: `Gecko ${i} · Fed`, status: "needs_action", description: JSON.stringify({ id: `app-${i}`, type: "feed", animal: `Gecko ${i}`, date: "2026-12-20" }) });
    const a = db2.lists.animals[i - 1]; a.description = JSON.stringify({ ...JSON.parse(a.description), fed: "2026-12-20" });
  }
  db2.lists.freezer[0].description = JSON.stringify({ id: "fz1", count: 92 });
  await db2.save();
  assert.ok(snaps[0].n === "journal.json" && JSON.parse(snaps[0].m.get("reptileroom/journal.json")).files["log.json"], "the journal first, with the new text");
  assert.strictEqual(snaps[snaps.length - 1].n, "journal.json", "cleared last");
  const state = (d) => ({ fed: d.lists.log.length, an: d.lists.animals.filter((x) => JSON.parse(x.description).fed === "2026-12-20").length, fz: JSON.parse(d.lists.freezer[0].description).count });
  let finished = 0, old = 0;
  for (const s of snaps) {
    const d = await S.open(S.localBackend(mem(Object.fromEntries(s.m))));
    const st = state(d);
    const whole = st.fed === 8 && st.an === 8 && st.fz === 92, none = st.fed === 0 && st.an === 0 && st.fz === 100;
    assert.ok(whole || none, `stopped after ${s.n}: ${JSON.stringify(st)}`);
    if (whole && d.recovered) { finished++; assert.ok(d.recovered.includes("log") || d.recovered.includes("animals") || d.recovered.includes("freezer"), d.recovered); }
    if (none) old++;
  }
  assert.ok(finished >= 3, `finished from the journal ${finished} times`);
  // a single-file save goes through the journal too (Duet E13 #9: one cut off by a kill is finished and said at the next start)
  const n0 = snaps.length; db2.settings.x = 1; await db2.save();
  assert.ok(snaps.slice(n0).some((s) => s.n === "journal.json"), "one file: journaled too");
  // a journal older than a newer save is left out (its "before" no longer matches)
  const stale = mem(Object.fromEntries(base));
  stale.setItem("reptileroom/journal.json", JSON.stringify({ at: 1, files: { "log.json": "[]", "animals.json": "[]" }, before: { "log.json": "0:x", "animals.json": "0:y" } }));
  const d3 = await S.open(S.localBackend(stale));
  assert.strictEqual(d3.lists.animals.length, 8, "a stale journal changes nothing");
  assert.ok(!d3.recovered, "and says nothing");
  assert.strictEqual(stale.getItem("reptileroom/journal.json"), "", "and is cleared");
  // the app says it at start (rapp.js)
  const src = require("fs").readFileSync(require("path").join(__dirname, "../apps/reptile/www/rapp.js"), "utf8");
  assert.ok(/db\.recovered && db\.recovered\.length/.test(src) && /A Change Cut Off Last Time Was Finished/.test(src), "rapp.js names it at start");
  console.log(`test5902 ok: Done For All stopped at each of ${snaps.length - 1} writes: ${finished} finished from the journal, ${old} none, never part`);
})().catch((e) => { console.error(e); process.exit(1); });
