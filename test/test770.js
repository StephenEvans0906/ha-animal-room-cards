// Photo files (app/www/photokeeper.js, Android and iPhone) with the real ARC.photos over an IndexedDB in memory:
//  1. migration: photos already in the page's storage get a file each at start-up, exactly the same data; the page's
//     storage is never changed by it (the old copy stays)
//  2. a new photo's file is written at once; removing, removing several, moving to another key, and a 13th photo
//     (the oldest goes) each take exactly their own files away, nothing else
//  3. a new phone (the page's storage empty, the files there): every photo comes back the same; a damaged file is
//     skipped, the rest still come back
//  4. no loss: when the page's storage comes up short while the app runs, no file is deleted; a failed write is
//     reported and the photo is written at the next try; the file names are the ones the iPhone's first build wrote
const assert = require("assert");
const { tick, memFs, photosWindow, photo, fakeIDB } = require("./photo-rig.js");
const PK = require("../app/www/photokeeper.js");

(async () => {
  const fileOf = (fsx, key, at) => fsx.files[`photos/${PK.nameOf({ key, at })}`];
  const photoFiles = (fsx) => Object.keys(fsx.files).filter((k) => k.startsWith("photos/"));

  // 1. migration
  const { P } = photosWindow();
  const keys = ["tank:t1", "tank:t2", "row:t1:r1", "plant:t2:p1", "tank:t3"];
  for (let i = 0; i < keys.length; i++) await P.add(keys[i], photo(i + 1, 2000));
  await P.add("tank:t1", photo(9, 3000));
  const before = (await P.all()).map((x) => [x.id, x.key, x.at, x.data]);
  assert.strictEqual(before.length, 6);
  const fsx = memFs(), errs = [];
  const k = PK.photoKeeper({ fs: fsx, photos: P, wait: 5, firstWait: 10, onError: (e) => errs.push(String(e && e.message)) });
  assert.strictEqual(await k.start(), 0, "nothing to put back");
  await tick(80);
  assert.strictEqual(photoFiles(fsx).length, 6, "a file for every photo");
  for (const [, key, at, data] of before) {
    const j = JSON.parse(fileOf(fsx, key, at));
    assert.deepStrictEqual([j.key, j.at, j.data], [key, at, data], "the file holds exactly the photo");
  }
  assert.deepStrictEqual((await P.all()).map((x) => [x.id, x.key, x.at, x.data]), before, "the page's storage is untouched");
  // index() lists without the data
  const ix = await P.index();
  assert.strictEqual(ix.length, 6); assert.ok(ix.every((x) => x.data === undefined && x.size > 1000), "index has sizes, not data");
  assert.strictEqual((await P.get(before[0][0])).data, before[0][3], "get() by id");

  // 2. changes
  const at7 = await P.add("tank:t4", photo(7));
  assert.ok(fileOf(fsx, "tank:t4", at7), "a new photo's file is written right away (before any wait)");
  const t1 = await P.list("tank:t1");
  await P.remove(t1[0].id);
  assert.ok(!fileOf(fsx, "tank:t1", t1[0].at), "its file goes with it");
  assert.ok(fileOf(fsx, "tank:t1", t1[1].at), "the other photo of that tank keeps its file");
  const two = [...(await P.list("tank:t2")), ...(await P.list("tank:t3"))];
  await P.removeMany(two.map((x) => x.id));
  assert.ok(two.every((x) => !fileOf(fsx, x.key, x.at)), "remove several: their files go");
  const pl = await P.list("plant:t2:p1");
  assert.strictEqual(await P.rekey("plant:t2:p1", "plant:t2:p9"), 1);
  assert.ok(!fileOf(fsx, "plant:t2:p1", pl[0].at), "moved: the old file goes");
  assert.strictEqual(JSON.parse(fileOf(fsx, "plant:t2:p9", pl[0].at)).data, pl[0].data, "moved: the new file is the same photo");
  for (let i = 0; i < 12; i++) await P.add("tank:t5", photo(20 + i));
  const five = await P.list("tank:t5"); const oldest = five[five.length - 1];
  await P.add("tank:t5", photo(40), { dropOldest: true });
  await tick(40);
  assert.ok(!fileOf(fsx, "tank:t5", oldest.at), "a 13th photo: the oldest one's file goes with it");
  assert.strictEqual(photoFiles(fsx).filter((n) => n.includes("tank=3At5")).length, 12);
  await tick(60);
  const all = await P.all();
  assert.strictEqual(photoFiles(fsx).length, all.length, "one file per photo, no more");
  assert.deepStrictEqual(errs, []);

  // 3. a new phone
  const files2 = { ...fsx.files, "photos/p_tank=3Abad_1.json": "{ cut off" };
  const n2 = memFs(files2), { P: P2 } = photosWindow(fakeIDB());
  let told = 0;
  const k2 = PK.photoKeeper({ fs: n2, photos: P2, wait: 5, onRestored: (n) => { told = n; } });
  assert.strictEqual(await k2.start(), all.length, "every photo comes back");
  assert.strictEqual(told, all.length);
  const same = (l) => l.map((x) => `${x.key}|${x.at}|${x.data}`).sort();
  assert.deepStrictEqual(same(await P2.all()), same(all), "the same photos, the same data");
  await tick(40);
  assert.strictEqual(n2.writes, 0, "nothing written again");
  assert.ok(n2.files["photos/p_tank=3Abad_1.json"], "a damaged file is left as it is");

  // 4. no loss
  // the page's storage loses photos while the app runs (iOS clearing space): the next change deletes no other file
  const { P: P3, idb } = photosWindow(fakeIDB());
  for (let i = 0; i < 4; i++) await P3.add(`tank:n${i}`, photo(60 + i));
  const f3 = memFs(), e3 = [];
  await PK.photoKeeper({ fs: f3, photos: P3, wait: 5, firstWait: 5, onError: (e) => e3.push(e.message) }).start();
  await tick(60);
  assert.strictEqual(photoFiles(f3).length, 4);
  idb._dbs["siphon-photos"].rows = new Map(); // (cleared under the app)
  const a5 = await P3.add("tank:n9", photo(70));
  await tick(60);
  assert.strictEqual(photoFiles(f3).length, 5, "the 4 files stay, the new photo has its own");
  // a write that fails: reported, and written at the next try; the photo itself stays in the page's storage
  f3.failWrites = true;
  const a6 = await P3.add("tank:n8", photo(71));
  await tick(60);
  assert.ok(e3.some((m) => /No space/.test(m)), "the failure is reported");
  assert.ok(!fileOf(f3, "tank:n8", a6) && (await P3.list("tank:n8")).length === 1, "no file yet, the photo is kept");
  f3.failWrites = false;
  await P3.add("tank:n7", photo(72)); await tick(60);
  assert.ok(fileOf(f3, "tank:n8", a6), "written at the next try");
  assert.ok(fileOf(f3, "tank:n9", a5));
  // the names the iPhone's first build wrote (its users' files are read as they are)
  assert.strictEqual(PK.nameOf({ key: "row:t1:r 2", at: 1766000000000 }), "p_row=3At1=3Ar=202_1766000000000.json");
  console.log("test770 ok");
})().catch((e) => { console.error(e); process.exit(1); });
