// Siphon at start after a bulk save was cut off (the app closed mid-save): the toast names what was undone ("3 Log Entries
// (... +N More)") instead of only "a change ... was undone", and its Redo saves all of it again, once. Redo is refused when
// something it changes was changed since. A journal from 1.0.2 (no `redo`) still gets the old words.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  const FS = h.w.Capacitor.Plugins.Filesystem, w0 = FS.writeFile.bind(FS);
  let cut = null;
  FS.writeFile = async (o) => { const r = await w0(o); if (!cut && o.path === "fishroom/journal.json" && o.data) cut = { ...h.files }; return r; };
  const tanks = h.recs("tanks").map((t) => t.d.name);
  // (water changes, and an Added that changes its tank's livestock row)
  const r = await h.send("fish_batch", { calls: [...tanks.map((t) => ({ service: "fish_log", data: { tank: t, type: "wc", pct: 25 } })), { service: "fish_log", data: { tank: tanks[0], type: "added", what: "Neon Tetra", count: 6, extra: { cat: "Fish" } } }] });
  assert.ok(r.ok && cut, "a batch, and the files as the app stopped right after its journal");
  const wcs = (x) => x.recs("log").filter((l) => l.d.type === "wc" && l.d.pct === 25).length;
  // the next start: undone, named, Redo
  const a = await boot({ pro: true, files: { ...cut } });
  await a.tick(400);
  assert.strictEqual(wcs(a), 0, "undone");
  const t = a.toast();
  assert.ok(new RegExp(`undone: ${tanks.length + 1} Log Entries \\(.+\\)\\. Tap Redo to save it now\\.`).test(t), t);
  assert.ok(!/Check your latest entries/.test(t), "no guessing which");
  assert.strictEqual(a.$("toastact").textContent, "Redo");
  await a.tap(a.$("toastact"), 400);
  assert.strictEqual(wcs(a), tanks.length, "Redo saved every one");
  assert.ok(/^✅ Saved Again: \d+ Log Entries/.test(a.toast()), a.toast());
  // refused when a tank it changes was changed since
  const b = await boot({ pro: true, files: { ...cut } });
  await b.tick(400);
  const rr = await b.send("fish_tank_update", { tank: tanks[0], changes: { size: "55 gal" } });
  assert.ok(rr.ok);
  await b.tap(b.$("toastact"), 400);
  assert.ok(/^⚠️ Not Redone: Something it changes was changed since/.test(b.toast()), b.toast());
  assert.strictEqual(wcs(b), 0, "nothing saved twice or over the newer change");
  // a journal without `redo` (1.0.2): the old words
  const old = { ...cut }, j = JSON.parse(old["fishroom/journal.json"]); delete j.redo; old["fishroom/journal.json"] = JSON.stringify(j);
  const c = await boot({ pro: true, files: old });
  await c.tick(400);
  assert.ok(/was undone \(Log Entries/.test(c.toast()) && !/Redo/.test(c.toast()), c.toast());
  console.log("test5903 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
