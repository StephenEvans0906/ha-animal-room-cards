// Backup and restore with photos, through the app (app/www/index.html in jsdom, the phone's files in memory, an IndexedDB
// in memory):
//  1. on Android the photo files are made at start-up for photos already there (the migration), and Backup & Restore says
//     which backups have the photos
//  2. Export: Full Backup has every photo; Backup Without Photos has none; both say their size, with the photo count
//  3. restoring the Full Backup on an empty phone brings back every photo exactly, writes their files, and says so
//  4. the Cloud Backup / backup file reader keeps only real photos (a photo that isn't image data is left out)
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
const { fakeIDB, photo } = require("./photo-rig.js");
const PK = require("../app/www/photokeeper.js");

(async () => {
  const more = (w, idb) => {
    w.indexedDB = idb;
    const F = w.Capacitor.Plugins.Filesystem, files = F._files;
    F.readdir = async ({ path: p }) => { const pre = `${p}/`; const l = Object.keys(files).filter((k) => k.startsWith(pre)).map((k) => k.slice(pre.length)); if (!l.length) throw new Error("Directory does not exist"); return { files: l.map((name) => ({ name })) }; };
    F.deleteFile = async ({ path: p }) => { delete files[p]; };
  };
  // (the rig's Filesystem keeps its files in `files`: handed in here so readdir can see them)
  const start = async (files, idb) => {
    const h = await boot({ files, before: (w) => { w.Capacitor.Plugins.Filesystem._files = files; more(w, idb); }, extra: ["app/www/photokeeper.js"] });
    return h;
  };

  // 1. a phone with photos from before this version (no photo files yet)
  const idb = fakeIDB(), files = {};
  let h = await start(files, idb);
  await seed(h);
  const P = h.w.ARC.photos;
  const tanks = h.recs("tanks");
  for (let i = 0; i < tanks.length; i++) await P.add(`tank:${tanks[i].d.id}`, photo(i + 1, 4000));
  // (the next start of the app is the first with photo files: they are made for the photos already there)
  h = await start(files, idb);
  assert.ok(h.w.SiphonPhotoFiles, "the photo files run on Android");
  await h.w.SiphonPhotoFiles.started; await h.w.SiphonPhotoFiles.sync();
  const pf = Object.keys(files).filter((k) => k.startsWith("photos/"));
  assert.strictEqual(pf.length, tanks.length, "a file for each photo already there");
  assert.ok(!h.$("bk_photos").classList.contains("hidden"), "Backup & Restore says what has the photos");
  assert.strictEqual(h.$("bk_photos").textContent, "Backup files and Cloud Backup include your photos. Google's own phone backup keeps your tanks and log but not your photos (setting up a new phone straight from the old one brings them too).");

  // 2. Export
  const card = h.card();
  Object.assign(card._state, { open: null, modal: "export" }); card._render();
  for (let i = 0; i < 100 && !h.R("#ex_json_sz").textContent; i++) await tick(30); // (sizes are filled in after)
  assert.ok(h.R("#ex_jsonnp"), "Backup Without Photos is offered");
  assert.match(h.R("#ex_json_sz").textContent, new RegExp(`^ · ${tanks.length} Photos · Under 1 MB$`));
  assert.strictEqual(h.R("#ex_jsonnp_sz").textContent, " · Under 1 MB");
  const full = await card._backupWithPhotos(card._exportData("json")), bare = card._exportData("json");
  const fd = JSON.parse(full.text);
  assert.strictEqual(fd.photos.length, tanks.length, "Full Backup has every photo");
  assert.ok(!JSON.parse(bare.text).photos, "Backup Without Photos has none");

  // 3. restore on a new, empty phone
  const files2 = {}, idb2 = fakeIDB();
  const n = await start(files2, idb2);
  await n.w.SiphonPhotoFiles.started;
  n.$("pasteopen").click(); n.$("pastetext").value = full.text; n.$("pastego").click(); await tick();
  assert.match(n.$("p_detail").textContent, new RegExp(`${tanks.length} photos \\(added to this phone's photos; none are removed\\)`));
  n.$("pgo").click(); await tick(300);
  assert.match(n.$("msg").textContent, new RegExp(`${tanks.length} photos restored`));
  const same = (l) => l.map((x) => `${x.key}|${x.at}|${x.data}`).sort();
  assert.deepStrictEqual(same(await n.w.ARC.photos.all()), same(await P.all()), "every photo, exactly");
  await n.w.SiphonPhotoFiles.sync();
  assert.strictEqual(Object.keys(files2).filter((k) => k.startsWith("photos/")).length, tanks.length, "and their files");
  for (const x of await P.all()) assert.strictEqual(JSON.parse(files2[`photos/${PK.nameOf(x)}`]).data, x.data);

  // 4. only real photos are read from a backup
  const bad = JSON.parse(full.text); bad.photos.push({ key: "tank:x", at: 1, data: "javascript:alert(1)" }, { key: "nope", at: 1, data: photo(3) });
  const parsed = n.w.FishStore.parseBackup(JSON.stringify(bad));
  assert.strictEqual(parsed.photos.length, tanks.length, "the two bad ones are left out");
  console.log("test772 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
