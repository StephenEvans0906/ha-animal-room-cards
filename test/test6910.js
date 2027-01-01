// Cloud Backup restore list in a folder: "Newest" is the copy made last, by the UTC time inside each copy, never by its
// file name (the writing phone's local time: a phone in another time zone put an older copy on top: Duet E16 #2, Dec 31
// 2026; test6910). The kit's detail() reads that time even when the app's parse leaves it out (Corkbark, Leaflitter), and
// byMade() orders the copies once every one is read; a copy it can't read leaves the name order.
const assert = require("assert");
const { FB, fakePlugin } = require("./folder-rig");
const hashText = (t) => require("../app/www/store.js").hashText(t);
(async () => {
  const doc = (ex, n) => JSON.stringify({ format: "fish-room-backup", version: 1, exported: ex, lists: { tanks: [{ summary: "T", description: "{}" }], log: Array.from({ length: n }, () => ({ summary: "L", description: "{}" })), supplies: [], deleted: [] } });
  // A (UTC-7) wrote at 03:00Z, named 20:00 local; B (UTC-10) wrote at 03:30Z, named 17:30 local
  const folder = { "siphon-auto-2026-12-23-2000.json": doc("2026-12-24T03:00:00.000Z", 31), "siphon-auto-2026-12-23-1730.json": doc("2026-12-24T03:30:00.000Z", 32) };
  const P = fakePlugin({ folder });
  P.setTarget(P.pick, "tree", false);
  // (an app whose parse gives no exported, as Corkbark's and Leaflitter's)
  const parse = (t) => { const p = require("../app/www/store.js").parseBackup(t); return p.ok ? { ...p, exported: null } : p; };
  const C = FB.create({ plugin: P, store: { lists: { tanks: [], log: [], supplies: [], deleted: [] } }, hashText, isPro: () => true, photos: () => null });
  await C.refresh();
  const items = await C.copies();
  assert.deepStrictEqual(items.map((x) => x.name), ["siphon-auto-2026-12-23-2000.json", "siphon-auto-2026-12-23-1730.json"], "by name first");
  const det = {};
  for (const x of items) det[x.name] = await C.detail(x.name, parse);
  assert.strictEqual(det["siphon-auto-2026-12-23-1730.json"].exported, "2026-12-24T03:30:00.000Z", "read from the copy");
  const o = C.byMade(items, det);
  assert.deepStrictEqual(o.map((x) => x.name), ["siphon-auto-2026-12-23-1730.json", "siphon-auto-2026-12-23-2000.json"], "the one made last first");
  assert.strictEqual(o[0].when, FB.fmtWhen(Date.parse("2026-12-24T03:30:00.000Z")), "shown in this phone's time");
  // one copy unread or damaged: the name order stays
  assert.strictEqual(C.byMade(items, { [items[0].name]: det[items[0].name] }), items);
  assert.strictEqual(C.byMade(items, { ...det, [items[1].name]: { ok: false } }), items);
  console.log("test6910 ok: a folder's restore list puts the copy made last on top");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
