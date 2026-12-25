// test1332: Photo Timeline in backups and photo files (backward compatible). Siphon's Full Backup (the card's
// _backupWithPhotos) and Leaflitter's backup file carry each photo's caption and cover pick (only when set: an old app
// reads the file as before), FishStore.parseBackup keeps them, a restore brings the whole timeline back with its cover, an
// old backup without them still restores, and the app's photo files (photokeeper.js) hold the caption / cover too: Set As
// Cover and a caption rewrite the files, and a phone whose page storage was cleared gets them back from the files.
const assert = require("assert");
const { photosWindow, photo, tick, memFs, read } = require("./photo-rig.js");
const FishStore = require("../app/www/store.js");
const { photoKeeper } = require("../app/www/photokeeper.js");

(async () => {
  const { w, P } = photosWindow();
  w.eval(read("cards/phototimeline.js"));
  const k = P.tankKey("t9"), kr = P.rowKey("t9", "r1");
  for (let i = 1; i <= 15; i++) { await P.add(k, photo(i)); await tick(1); }
  await P.add(kr, photo(30));
  let l = await P.list(k);
  await P.setMeta(l[10].id, { cover: true, cap: "Day One" });
  await P.setMeta(l[3].id, { cap: "Carpet Filled In" });
  // ---- Siphon's Full Backup, through the card's own code ----
  const card = { _toast() {} };
  w.eval(`window.__bk = ${(() => {
    const src = read("cards/animal-room-cards.js");
    const i = src.indexOf("  async _backupWithPhotos(file) {"), j = src.indexOf("\n  }\n", i);
    return "async function(file) {" + src.slice(src.indexOf("{", i) + 1, j) + "\n}";
  })()}`);
  const file0 = { name: "siphon-backup.json", text: JSON.stringify({ format: "fish-room-backup", version: 1, exported: new Date().toISOString(), lists: { tanks: [], log: [], supplies: [], notes: [], deleted: [] } }) };
  const file = await w.__bk.call(card, file0);
  const doc = JSON.parse(file.text);
  assert.strictEqual(doc.photos.length, 16, "every photo in the backup (past the old 12)");
  assert.ok(doc.photos.some((x) => x.cover === true && x.cap === "Day One"), "cover and caption in the backup");
  assert.strictEqual(doc.photos.filter((x) => "cap" in x || "cover" in x).length, 2, "only on the photos that have them");
  const parsed = FishStore.parseBackup(file.text);
  assert.ok(parsed.ok, parsed.error);
  assert.strictEqual(parsed.photos.length, 16);
  assert.ok(parsed.photos.some((x) => x.cover === true && x.cap === "Day One") && parsed.photos.some((x) => x.cap === "Carpet Filled In"), "parseBackup keeps them");
  // a damaged / odd caption is cleaned, a non-true cover dropped
  const odd = JSON.parse(file.text); odd.photos[0].cap = 42; odd.photos[1].cover = "yes"; odd.photos[2].cap = "x".repeat(400);
  const po = FishStore.parseBackup(JSON.stringify(odd));
  assert.ok(!("cap" in po.photos[0]) && !("cover" in po.photos[1]) && po.photos[2].cap.length === 140, "odd values cleaned");
  // restore on a new phone: the whole timeline and its cover
  const { P: N } = photosWindow(); N.keepAll = true;
  assert.strictEqual(await N.restore(parsed.photos), 16);
  const nl = await N.list(k);
  assert.strictEqual(nl.length, 15);
  assert.strictEqual(N.cover(nl).cap, "Day One", "the cover is the picked one again");
  assert.deepStrictEqual(nl.map((x) => x.at), l.map((x) => x.at), "same photos, same order");
  // a second restore of the same backup adds nothing (only adds, never duplicates)
  assert.strictEqual(await N.restore(parsed.photos), 0);
  // an old backup (no cap / cover): restores as it always did
  const oldDoc = JSON.parse(file.text); oldDoc.photos = oldDoc.photos.map(({ key, at, data }) => ({ key, at, data }));
  const pOld = FishStore.parseBackup(JSON.stringify(oldDoc));
  const { P: O } = photosWindow();
  assert.strictEqual(await O.restore(pOld.photos), 16);
  assert.strictEqual(O.cover(await O.list(k)).at, l[0].at, "old backup: the newest is the cover");
  console.log("test1332 part 1 ok (Siphon backup)");

  // ---- Leaflitter's backup format keeps them too (isoapp.js readBackup / backupFile rules) ----
  const iso = read("apps/isopod/src/isoapp.js");
  assert.ok(/ph\.out \? ph\.out\(x\)/.test(iso), "Leaflitter's backup writes caption / cover");
  assert.ok(/x\.cover === true\) o\.cover = true/.test(iso) && /o\.cap = x\.cap\.trim\(\)\.slice\(0, 140\)/.test(iso), "and reads them back");
  const drive = read("app/www/drivebackup.js");
  assert.ok(/ph\.out \? ph\.out\(x\)/.test(drive), "Cloud Backup stages them too");
  console.log("test1332 part 2 ok (other backups)");

  // ---- the app's photo files ----
  const fsx = memFs();
  const { P: F } = photosWindow(); F.keepAll = true;
  const keeper = photoKeeper({ fs: fsx, photos: F, wait: 5, firstWait: 5 });
  await keeper.start();
  for (let i = 1; i <= 3; i++) { await F.add(k, photo(i)); await tick(2); }
  await tick(60);
  const fl = await F.list(k);
  await F.setMeta(fl[2].id, { cover: true, cap: "Before The Scape" });
  await tick(60);
  const files = () => Object.entries(fsx.files).filter(([n]) => n.startsWith("photos/")).map(([, v]) => JSON.parse(v));
  assert.strictEqual(files().length, 3, "a file a photo");
  assert.deepStrictEqual(files().filter((x) => x.cover).map((x) => x.cap), ["Before The Scape"], "the cover's file says so, with its caption");
  await F.setMeta(fl[0].id, { cover: true });
  await tick(60);
  assert.deepStrictEqual(files().filter((x) => x.cover).map((x) => x.at), [fl[0].at], "a new cover: every file agrees");
  assert.ok(files().some((x) => x.cap === "Before The Scape" && !x.cover), "the caption stays");
  // the page's storage cleared: the files put the timeline back, cover and caption too
  const { P: G } = photosWindow(); G.keepAll = true;
  const k2 = photoKeeper({ fs: fsx, photos: G, wait: 5, firstWait: 5 });
  assert.strictEqual(await k2.start(), 3, "put back from the files");
  const gl = await G.list(k);
  assert.strictEqual(G.cover(gl).at, fl[0].at, "the cover comes back");
  assert.ok(gl.some((x) => x.cap === "Before The Scape"), "and the caption");
  console.log("test1332 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
