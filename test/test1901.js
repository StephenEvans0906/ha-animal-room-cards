// Data safety, Leaflitter photo files (test1901): every photo also has a file of its own (Siphon's app/www/photokeeper.js,
// lib/photokeeper.js in Leaflitter's build), so photos outlive the page's storage (IndexedDB: iOS may clear it, an iPhone
// backup may leave it out). Over an older build's phone (test/fixtures/upgrade/leaflitter-5fb4285.json) with photos in
// the page's storage: the one-time move gives each its file (byte for byte, the page's storage untouched); a new photo
// gets its file; with the page's storage cleared every photo comes back from the files; a backup file still has every
// photo and restores whole on a fresh phone (files written too); Undo Restore takes exactly the restored photos and their
// files away again; it starts on iPhone too; Android's cloud backup leaves the files out, phone-to-phone keeps them.
const fs = require("fs"), path = require("path");
const B = require("./iso-boot.js");
const { check, done, tick } = B;
const { fakeIDB, photosWindow, photo } = require("./photo-rig.js");
const PK = require("../app/www/photokeeper.js");
const F = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/upgrade/leaflitter-5fb4285.json"), "utf8"));
// the boot's phone files, with what photokeeper.js needs (folder list, delete)
const fuller = (files, idb, more = {}) => (w) => {
  w.indexedDB = idb;
  Object.assign(w.Capacitor.Plugins.Filesystem, {
    async readdir({ path: p }) { const pre = `${p}/`, l = Object.keys(files).filter((k) => k.startsWith(pre) && !k.slice(pre.length).includes("/")).map((k) => k.slice(pre.length)); if (!l.length) throw new Error("Directory does not exist"); return { files: l.map((name) => ({ name, type: "file" })) }; },
    async deleteFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); delete files[p]; },
  });
  Object.assign(w.Capacitor, more);
};
const photoFiles = (files) => Object.keys(files).filter((k) => /^photos\/p_.+\.json$/.test(k));
const settle = async (h) => { const k = h.w.IsoApp.photoFiles; if (!k) return; await k.started; await k.sync(); await tick(30); };

(async () => {
  // ---- an older build's phone, with 5 photos on two colonies in the page's storage ----
  const idb = fakeIDB(), pre = photosWindow(idb).P;
  const ids = JSON.parse(F.storage.files["fishroom/tanks.json"] || "[]").map((x) => JSON.parse(x.description).id);
  const keyOf = (i) => `tank:iso-${ids[i]}`;
  for (let i = 0; i < 5; i++) await pre.add(keyOf(i % 2), photo(i + 1, 3000));
  const before = (await pre.all()).map((x) => `${x.key}|${x.at}|${x.data}`).sort();
  check(ids.length >= 2 && before.length === 5, `the older phone: ${ids.length} colonies, 5 photos`);
  const files = { ...F.storage.files };
  const h = await B.boot({ files, ls: F.storage.localStorage, setup: fuller(files, idb) });
  check(!!h.w.IsoApp.photoFiles, "Leaflitter keeps photo files on a phone");
  await settle(h);
  const pf = photoFiles(files);
  check(pf.length === 5, `the one-time move: a file for every photo (${pf.length})`);
  const inFiles = pf.map((k) => JSON.parse(files[k])).map((x) => `${x.key}|${x.at}|${x.data}`).sort();
  check(JSON.stringify(inFiles) === JSON.stringify(before), "each file holds its photo byte for byte");
  check(JSON.stringify((await h.w.ARC.photos.all()).map((x) => `${x.key}|${x.at}|${x.data}`).sort()) === JSON.stringify(before), "the page's storage is untouched");
  check(Object.keys(F.storage.files).every((k) => files[k] === F.storage.files[k] || /^fishroom\//.test(k)), "the lists are where they were");
  // a new photo: its file right away
  const at = await h.w.ARC.photos.add(keyOf(0), photo(42, 3000)); await tick(60);
  check(files[`photos/${PK.nameOf({ key: keyOf(0), at })}`] && JSON.parse(files[`photos/${PK.nameOf({ key: keyOf(0), at })}`]).data === photo(42, 3000), "a new photo gets its file at once");
  const six = (await h.w.ARC.photos.all()).map((x) => `${x.key}|${x.at}|${x.data}`).sort();
  // a second start changes nothing
  const snap = JSON.stringify(files);
  const h1 = await B.boot({ files, ls: F.storage.localStorage, setup: fuller(files, idb) }); await settle(h1);
  check(JSON.stringify(files) === snap, "a second start writes nothing again");

  // ---- the page's storage cleared (iOS cleared the web view, or a phone moved without it): every photo comes back ----
  const empty = fakeIDB();
  const h2 = await B.boot({ files, ls: F.storage.localStorage, setup: fuller(files, empty) });
  await h2.w.IsoApp.photoFiles.started; await tick(60);
  const back = (await h2.w.ARC.photos.all()).map((x) => `${x.key}|${x.at}|${x.data}`).sort();
  check(JSON.stringify(back) === JSON.stringify(six), `the page's storage cleared: all ${six.length} photos put back from the files (${back.length})`);
  check(/Put Back From This Phone's Photo Files/.test(h2.toast()), `and it says so ("${h2.toast()}")`);

  // ---- the backup file keeps every photo; a fresh phone restores them (files too); Undo Restore takes them away ----
  const doc = await h2.w.IsoApp.backupFile(), text = JSON.stringify(doc);
  check(doc.photos && doc.photos.length === 6, `the backup file has every photo (${doc.photos && doc.photos.length})`);
  const ffiles = {}, fidb = fakeIDB();
  const fr = await B.boot({ files: ffiles, setup: fuller(ffiles, fidb) }); await settle(fr);
  const own = await fr.w.ARC.photos.add("tank:iso-mine", photo(77, 3000)); await tick(60); // (a photo already on the new phone)
  await fr.w.IsoApp.restore(text); await tick(50);
  fr.w.document.getElementById("rgo").click(); await tick(700);
  await settle(fr);
  const fl = (await fr.w.ARC.photos.all());
  check(fl.length === 7 && fr.lists().tanks.length === F.expect.colonies, `restored on a fresh phone: the colonies and all 6 photos, its own kept (${fl.length})`);
  check(photoFiles(ffiles).length === 7, `and each restored photo has its file (${photoFiles(ffiles).length})`);
  const undo = fr.w.document.getElementById("toastact");
  check(undo && /Undo Restore/.test(undo.textContent), "the toast offers Undo Restore");
  undo.click(); await tick(400); await settle(fr);
  const ul = await fr.w.ARC.photos.all();
  check(ul.length === 1 && ul[0].at === own, `Undo Restore: the restored photos are gone, the phone's own stays (${ul.length})`);
  check(photoFiles(ffiles).length === 1 && ffiles[`photos/${PK.nameOf({ key: "tank:iso-mine", at: own })}`], `and so are their files (${photoFiles(ffiles).length} left)`);
  check(fr.lists().tanks.length === 0, "and the lists are back as they were");

  // ---- iPhone: the same files ----
  const ifiles = {}, iidb = fakeIDB();
  const ip = await B.boot({ files: ifiles, setup: fuller(ifiles, iidb, { getPlatform: () => "ios" }) }); await settle(ip);
  await ip.w.ARC.photos.add("tank:iso-x", photo(5, 3000)); await tick(60);
  check(!!ip.w.IsoApp.photoFiles && photoFiles(ifiles).length === 1, "iPhone: photo files too");
  // ---- a browser (not a phone): no files, nothing breaks ----
  const web = await B.boot({ native: false, setup: (w) => { w.indexedDB = fakeIDB(); } });
  check(!web.w.IsoApp.photoFiles, "in a browser there are no photo files");

  // ---- the build and the rules ----
  const R = (p) => fs.readFileSync(path.join(B.ROOT, p), "utf8");
  check(/"app\/www\/photokeeper\.js": "lib\/photokeeper\.js"/.test(R("apps/isopod/scripts/build.js")), "build.js copies photokeeper.js into lib/");
  const html = R("apps/isopod/src/index.html");
  check(html.indexOf('src="lib/photokeeper.js"') > 0 && html.indexOf('src="lib/photokeeper.js"') < html.indexOf('src="isoapp.js"'), "index.html loads it before isoapp.js");
  const ex = (x) => [...x.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<exclude domain="(\w+)" path="([^"]+)"/g)].map((m) => `${m[1]}:${m[2]}`);
  const dx = R("apps/isopod/native/android/res/xml/data_extraction_rules.xml"), bx = R("apps/isopod/native/android/res/xml/backup_rules.xml");
  const cloud = (dx.match(/<cloud-backup>([\s\S]*?)<\/cloud-backup>/) || [])[1] || "", move = (dx.match(/<device-transfer>([\s\S]*?)<\/device-transfer>/) || [])[1] || "";
  check(ex(cloud).includes("file:photos") && ex(bx).includes("file:photos"), "Android's cloud backup leaves the photo files out (Android 12+ and older)");
  check(!ex(move).includes("file:photos") && !ex(cloud).some((x) => x === "file:fishroom"), "phone-to-phone transfer keeps them; the lists stay in the cloud backup");
  check(PK.DIR === "photos", "the folder photokeeper.js writes is the one the rule names");
  done("test1901");
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
