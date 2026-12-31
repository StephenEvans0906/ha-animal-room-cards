// Duet E13 #1, #2, #9 (Corkbark's store, rstore.js): damaged data is never emptied silently and never written over the good copy.
// - a list file that is torn, isn't a list, or holds damaged records falls back to the good spare (.bak), says so in
//   db.problems, keeps the damaged text as <file>.damaged.json, and a save never writes the damaged text over the good .bak
// - a read that fails with anything but "no such file" (tried 3 times) sets db.readOnly: every save is refused
// - a single-file save is journaled, so one cut off is finished at the next start (db.recovered); a torn journal says db.undone
// - a torn photo index is rebuilt from its spare and the photo files still there, so the earlier photos are never deleted
const assert = require("assert");
const S = require("../apps/reptile/www/rstore.js");
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, get length() { return m.size; }, key: (i) => [...m.keys()][i] }; };
const P = "reptileroom/";
const animal = (n) => ({ uid: `u-${n}`, summary: n, status: "needs_action", description: JSON.stringify({ id: n.toLowerCase(), name: n }) });
const names = (db) => db.lists.animals.map((x) => x.summary).join(",");
const IMG = "data:image/jpeg;base64,AAAA";
(async () => {
  // seed: Noodle saved, then Pickles (so .bak holds Noodle only, the main file both)
  const ls = mem();
  let db = await S.open(S.localBackend(ls));
  db.lists.animals.push(animal("Noodle")); await db.save();
  db.lists.animals.push(animal("Pickles")); await db.save();
  assert.deepStrictEqual(db.problems, []); assert.strictEqual(db.readOnly, false);
  const seed = new Map(ls.m);
  const boot = async (patch) => { const m = mem(Object.fromEntries(seed)); for (const [k, v] of Object.entries(patch)) { if (v === null) m.m.delete(P + k); else m.m.set(P + k, v); } return { m, db: await S.open(S.localBackend(m)) }; };

  // 1. each kind of damage to animals.json alone: the spare comes back, it's said, the damaged text is kept, and two saves later
  //    the good spare hasn't been replaced by the damaged text
  for (const [kind, text] of [["torn", seed.get(P + "animals.json").slice(0, 30)], ["not a list", '{"animals":[]}'], ["numbers", "[1,2,3]"], ["empty", ""]]) {
    const { m, db: d } = await boot({ "animals.json": text });
    assert.strictEqual(names(d), "Noodle", `${kind}: the spare`);
    assert.strictEqual(d.problems.length, 1, kind); assert.strictEqual(d.problems[0].kind, "spare", kind); assert.strictEqual(d.problems[0].file, "animals.json");
    if (text) assert.strictEqual(m.m.get(P + "animals.json.damaged.json"), text, `${kind}: damaged text kept`);
    assert.deepStrictEqual(d.damagedKept, text ? ["animals.json"] : [], kind);
    d.lists.animals.push(animal("Zed")); await d.save();
    assert.strictEqual(JSON.parse(m.m.get(P + "animals.json.bak")).map((x) => x.summary).join(","), "Noodle", `${kind}: the good spare stays`);
    d.lists.animals.push(animal("Zed2")); await d.save();
    assert.strictEqual(JSON.parse(m.m.get(P + "animals.json.bak")).map((x) => x.summary).join(","), "Noodle,Zed", `${kind}: then the spare is one save older again`);
  }
  // 2. records saved with an object description are put back as text, nothing lost
  {
    const t = JSON.stringify(JSON.parse(seed.get(P + "animals.json")).map((x) => ({ ...x, description: JSON.parse(x.description) })));
    const { db: d } = await boot({ "animals.json": t, "animals.json.bak": t });
    assert.strictEqual(names(d), "Noodle,Pickles"); assert.strictEqual(d.problems[0].kind, "repaired");
    assert.strictEqual(typeof d.lists.animals[0].description, "string");
  }
  // 3. both copies damaged: empty, said ("lost"), the damaged text kept, and the damaged spare isn't overwritten by the first save
  {
    const { m, db: d } = await boot({ "log.json": "{not json", "log.json.bak": "[1," });
    assert.strictEqual(d.lists.log.length, 0); assert.strictEqual(d.problems[0].kind, "lost"); assert.strictEqual(d.problems[0].file, "log.json");
    assert.strictEqual(m.m.get(P + "log.json.damaged.json"), "{not json");
    d.lists.log.push({ uid: "l1", summary: "x", status: "needs_action", description: "{}" }); await d.save();
    assert.strictEqual(m.m.get(P + "log.json.bak"), "[1,", "the damaged spare isn't replaced by a damaged main either");
    // the next start: clean files, but the damaged copy is still kept (the app keeps the Automatic Backup paused) until cleared
    const d2 = await S.open(S.localBackend(m));
    assert.deepStrictEqual(d2.problems, []); assert.deepStrictEqual(d2.damagedKept, ["log.json"]);
    await d2.clearDamaged(); assert.deepStrictEqual(d2.damagedKept, []); assert.strictEqual(m.m.get(P + "log.json.damaged.json"), undefined);
  }
  // 4. a read that fails (not "no such file"): retried, and when it keeps failing nothing can be saved
  {
    const m = mem(Object.fromEntries(seed)); let fails = 0;
    const be = S.localBackend(m), flaky = { ...be, read: async (n) => { if (/^animals\.json/.test(n) && fails-- > 0) throw new Error("EIO"); return be.read(n); } };
    fails = 2; let d = await S.open(flaky);
    assert.strictEqual(names(d), "Noodle,Pickles", "a failed read is tried again"); assert.strictEqual(d.readOnly, false);
    fails = 1e9; d = await S.open(flaky);
    assert.strictEqual(d.readOnly, true); assert.strictEqual(d.problems[0].kind, "unreadable");
    const before = new Map(m.m);
    d.lists.animals.push(animal("Zed"));
    await assert.rejects(() => d.save(), /Couldn't Read Your Saved Data/);
    assert.deepStrictEqual(new Map(m.m), before, "nothing written");
  }
  // 4b. the phone's backend (Capacitor Filesystem): "no such file" is null, any other failure with the file there throws
  {
    const files = { "reptileroom/animals.json": "[]" };
    const fsm = { readFile: async ({ path }) => { if (path.endsWith("animals.json")) throw new Error("EIO"); if (!(path in files)) throw new Error("File does not exist"); return { data: files[path] }; }, stat: async ({ path }) => { if (!(path in files)) throw new Error("File does not exist"); return { mtime: 1 }; }, writeFile: async ({ path, data }) => { files[path] = data; }, deleteFile: async () => {}, readdir: async () => ({ files: [] }) };
    global.window = { Capacitor: { isNativePlatform: () => true, Plugins: { Filesystem: fsm } } };
    const d = await S.open();
    delete global.window;
    assert.strictEqual(d.readOnly, true, "an i/o error on a file that is there");
    assert.ok(d.problems.some((p) => p.file === "animals.json" && p.kind === "unreadable"));
    assert.ok(!d.problems.some((p) => p.file === "log.json"), "a missing file is just empty");
  }
  // 5. a single-file save cut off part way (main file torn) is finished from the journal at the next start, and said
  {
    const m = mem(Object.fromEntries(seed));
    let cut = false; const be = S.localBackend(m), killer = { ...be, write: async (n, t) => { if (cut && n === "animals.json") { m.setItem(P + n, t.slice(0, 20)); throw new Error("killed"); } return be.write(n, t); } };
    const d = await S.open(killer); cut = true;
    d.lists.animals.push(animal("Zed")); await d.save().catch(() => {});
    const d2 = await S.open(S.localBackend(m));
    assert.strictEqual(names(d2), "Noodle,Pickles,Zed", "finished from the journal"); assert.deepStrictEqual(d2.recovered, ["animals"]); assert.deepStrictEqual(d2.problems, []);
    // a journal torn before any file was touched: nothing changed, and that's said
    m.setItem(P + "journal.json", '{"at":1,"files":{"anim');
    const d3 = await S.open(S.localBackend(m));
    assert.strictEqual(d3.undone, true); assert.strictEqual(names(d3), "Noodle,Pickles,Zed");
  }
  // 6. a torn photo index: the earlier photos are kept (spare + the files there), and the start-up tidy deletes none of them
  {
    const m = mem(); const d = await S.open(S.localBackend(m)); let t = 1798000000000; d.clock = () => (t += 1000);
    d.lists.animals.push(animal("Pickles")); await d.save();
    await d.addPhoto("pickles", IMG, 0, "one"); await d.addPhoto("pickles", IMG, 0, "two"); await d.addPhoto("pickles", IMG, 0, "three");
    const files = () => [...m.m.keys()].filter((k) => /photos\/photo-pickles\.\d+\.txt$/.test(k)).length;
    assert.strictEqual(files(), 3);
    m.setItem(P + "photos/photos-pickles.json", '[{"at":17'); // the app killed while writing the index
    m.setItem(P + `photos/photo-pickles.${t + 5000}.txt`, IMG); // (the 4th photo's file had been written first)
    const d2 = await S.open(S.localBackend(m)); d2.clock = () => (t += 10000);
    const l = await d2.photoList("pickles");
    assert.strictEqual(l.length, 4, "every photo file is in the timeline again");
    assert.ok(l.some((e) => e.cap === "two"), "captions come back from the spare");
    await d2.addPhoto("pickles", IMG);
    const d3 = await S.open(S.localBackend(m)); await d3.tidyPhotos();
    assert.strictEqual(files(), 5, "nothing deleted"); assert.strictEqual((await d3.photoList("pickles")).length, 5);
  }
  console.log("test6700 ok: damaged files fall back to the spare and are said, saves refused when unreadable, cut-off saves finished, torn photo index rebuilt");
})().catch((e) => { console.error(e); process.exit(1); });
