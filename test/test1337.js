// test1337: Corkbark backups with the photo timeline (rstore.js): a new backup keeps photos: {id: cover} exactly as
// before (older app versions read only that) and adds photoTimeline: {id: [{at, cap, cover, data}]} with every photo;
// restoring it gives the whole timeline back (round trip, same order, captions, cover); an older backup (photos only)
// gives a one-photo timeline; everything read from a file is checked (image data only, good ids, captions trimmed).
const assert = require("assert");
const S = require("../apps/reptile/www/rstore.js");
const PT = S.PT;
const mem = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const IMG = (c) => `data:image/jpeg;base64,${c}AAAA`;
const animal = (id) => ({ uid: "u-" + id, summary: id, status: "needs_action", description: JSON.stringify({ id, acquired: "2025-09-01" }) });
const at = (s) => new Date(s).getTime();
(async () => {
  const ls = mem();
  ls.setItem("reptileroom/animals.json", JSON.stringify([animal("noodle"), animal("pip"), animal("bare")]));
  ls.setItem("reptileroom/photo-noodle.txt", IMG("OLD"));
  const db = await S.open(S.localBackend(ls));
  await db.addPhoto("noodle", IMG("B"), at("2026-03-04T09:00:00"), "Fresh shed");
  await db.addPhoto("noodle", IMG("C"), at("2026-11-20T09:00:00"));
  await db.setCover("noodle", at("2026-03-04T09:00:00"));
  await db.addPhoto("pip", IMG("P"), at("2026-06-01T09:00:00"));
  const text = await db.exportBackup(new Date("2026-12-24T15:00:00Z"));
  const doc = JSON.parse(text);
  assert.deepStrictEqual(doc.photos, { noodle: IMG("B"), pip: IMG("P") }, "photos: {id: cover} as before");
  assert.deepStrictEqual(Object.keys(doc.photoTimeline).sort(), ["noodle", "pip"], "no entry for an animal with no photos");
  assert.strictEqual(doc.photoTimeline.noodle.length, 3, "every photo");
  assert.deepStrictEqual(doc.photoTimeline.noodle.map((e) => e.data), [IMG("C"), IMG("B"), IMG("OLD")], "newest first, the old one included");
  assert.ok(doc.photoTimeline.noodle.every((e) => Object.keys(e).sort().join() === "at,cap,cover,data"), "only at, cap, cover, data");
  const stats = await db.photoStats();
  assert.strictEqual(stats.count, 4); assert.ok(stats.bytes > 0);

  // ---- round trip into a fresh phone ----
  const info = S.readBackup(text);
  assert.ok(info.ok); assert.strictEqual(info.counts.photos, 4);
  const ls2 = mem(); const db2 = await S.open(S.localBackend(ls2));
  db2.lists = info.lists; db2.settings = info.settings; await db2.save();
  for (const [id, t] of Object.entries(info.timeline)) await db2.setTimeline(id, t);
  for (const [id, p] of Object.entries(info.photos)) if (!info.timeline[id]) await db2.setPhoto(id, p);
  const a = await db.photoList("noodle"), b = await db2.photoList("noodle");
  assert.deepStrictEqual(b.map(({ at, cap, cover }) => ({ at, cap, cover })), a.map(({ at, cap, cover }) => ({ at, cap, cover })), "the whole timeline back: dates, captions, cover");
  assert.strictEqual(await db2.photo("noodle"), IMG("B"), "the same cover");
  for (const e of a) assert.strictEqual(await db2.photoData("noodle", e.at), await db.photoData("noodle", e.at));
  assert.strictEqual(JSON.parse(await db2.exportBackup(new Date("2026-12-24T15:00:00Z"))).photoTimeline.noodle.length, 3, "and out again");

  // ---- restoring over a phone that has photos: replaced, old files gone ----
  await db2.addPhoto("noodle", IMG("Z"), at("2026-12-01T09:00:00"));
  await db2.setTimeline("noodle", info.timeline.noodle);
  assert.strictEqual((await db2.photoList("noodle")).length, 3);
  assert.strictEqual(ls2.getItem(`reptileroom/photos/photo-noodle.${at("2026-12-01T09:00:00")}.txt`), null, "the photo not in the backup went");

  // ---- an older backup: photos only → a one-photo timeline ----
  const old = { format: S.FORMAT, version: 1, exported: "2026-01-01T00:00:00Z", lists: { animals: [animal("noodle")], log: [], freezer: [], supplies: [], deleted: [] }, settings: {}, photos: { noodle: IMG("OLDB") } };
  const oi = S.readBackup(JSON.stringify(old));
  assert.ok(oi.ok); assert.deepStrictEqual(oi.timeline, {}); assert.strictEqual(oi.counts.photos, 1);
  const ls3 = mem(); const db3 = await S.open(S.localBackend(ls3));
  db3.lists = oi.lists; await db3.save();
  for (const [id, p] of Object.entries(oi.photos)) if (!oi.timeline[id]) await db3.setPhoto(id, p);
  const l3 = await db3.photoList("noodle");
  assert.strictEqual(l3.length, 1); assert.ok(l3[0].cover); assert.strictEqual(await db3.photo("noodle"), IMG("OLDB"));

  // ---- an old app version reading a new backup: its photos are still {id: data URL} ----
  assert.ok(Object.values(doc.photos).every((v) => /^data:image\/(jpeg|png|webp);base64,/.test(v)));

  // ---- checked: bad data, bad ids, bad dates, long captions, two covers ----
  const bad = JSON.parse(text);
  bad.photos["../evil"] = IMG("E"); bad.photos.x = "javascript:alert(1)";
  bad.photoTimeline["../evil"] = [{ at: 5, data: IMG("E") }];
  bad.photoTimeline.x = "nope";
  bad.photoTimeline.pip = [
    { at: at("2026-06-01T09:00:00"), cap: "  <img src=x onerror=alert(1)>  " + "y".repeat(400), cover: true, data: IMG("P") },
    { at: at("2026-07-01T09:00:00"), cap: 7, cover: true, data: IMG("Q") },
    { at: at("2026-07-01T09:00:00"), cap: "same time", cover: "yes", data: IMG("R") },
    { at: -4, data: IMG("S") }, { at: "soon", data: IMG("T") }, { at: 10, data: "data:text/html;base64,AAAA" }, { at: 11, data: IMG("A") + "\"><script>" }, null, "str",
  ];
  const bi = S.readBackup(JSON.stringify(bad));
  assert.ok(bi.ok);
  assert.deepStrictEqual(Object.keys(bi.photos).sort(), ["noodle", "pip"], "only good ids and image data");
  assert.deepStrictEqual(Object.keys(bi.timeline).sort(), ["noodle", "pip"]);
  const pt = bi.timeline.pip;
  assert.strictEqual(pt.length, 3, "only entries with a date and image data");
  assert.strictEqual(new Set(pt.map((e) => e.at)).size, 3, "two at the same time are kept apart");
  assert.strictEqual(pt.filter((e) => e.cover).length, 1, "one cover");
  const capd = pt.find((e) => e.data === IMG("P")).cap;
  assert.ok(capd.length === 140 && capd.startsWith("<img src=x"), "caption trimmed to a string of 140 (escaped when drawn)");
  assert.strictEqual(pt.find((e) => e.data === IMG("Q")).cap, "");
  assert.ok(pt.every((e) => typeof e.cap === "string" && typeof e.cover === "boolean"));
  // not a backup / newer: refused as before
  assert.ok(!S.readBackup("{}").ok);
  assert.ok(!S.readBackup(JSON.stringify({ ...doc, version: 2 })).ok);
  console.log("test1337 ok");
})().catch((e) => { console.error(e); process.exit(1); });
