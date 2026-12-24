// Photos on iPhone, and big backups:
//  1. iPhone (app/www/ios.js + photokeeper.js, the same app/www): the photo files still run (ios.js hands its photoKeeper
//     to photokeeper.js), the Android-only line about Google's backup stays hidden (the iCloud Backup card says it there)
//  2. a Full Backup over 50 MB asks first, with its size; saying no makes it without photos and says so; the Export popup
//     shows the size before anything is tapped
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
const { fakeIDB, photo } = require("./photo-rig.js");
const IOS = require("../app/www/ios.js");
const PK = require("../app/www/photokeeper.js");

(async () => {
  assert.strictEqual(typeof IOS.photoKeeper, "function", "ios.js still offers photoKeeper (node: through require)");
  const setup = (files, platform) => (w) => {
    w.indexedDB = fakeIDB();
    if (platform) w.Capacitor.getPlatform = () => platform;
    const F = w.Capacitor.Plugins.Filesystem;
    F.readdir = async ({ path: p }) => { const pre = `${p}/`; const l = Object.keys(files).filter((k) => k.startsWith(pre)).map((k) => k.slice(pre.length)); if (!l.length) throw new Error("Directory does not exist"); return { files: l.map((name) => ({ name })) }; };
    F.deleteFile = async ({ path: p }) => { delete files[p]; };
  };

  // 1. iPhone
  {
    const files = {};
    const h = await boot({ files, before: setup(files, "ios"), extra: ["app/www/photokeeper.js", "app/www/ios.js"] });
    assert.ok(h.w.SiphonIOS, "the iPhone build");
    assert.ok(h.w.SiphonIOS.keeper && h.w.SiphonIOS.keeper === h.w.SiphonPhotoFiles, "the photo files run on iPhone");
    assert.ok(h.$("bk_photos").classList.contains("hidden"), "no Android-only line on an iPhone");
    await h.w.SiphonPhotoFiles.started;
    const at = await h.w.ARC.photos.add("tank:t1", photo(5));
    await tick(80);
    assert.ok(files[`photos/${PK.nameOf({ key: "tank:t1", at })}`], "a new photo's file, on iPhone too");
    // ios.js's own photoKeeper is the shared one in the page too
    const k = h.w.SiphonIOS.photoKeeper({ fs: h.w.Capacitor.Plugins.Filesystem, photos: { all: async () => [], count: async () => 0, restore: async () => 0 } });
    assert.strictEqual(typeof k.start, "function");
  }

  // 2. over 50 MB
  {
    const files = {};
    const h = await boot({ files, before: setup(files, null), extra: ["app/www/photokeeper.js"] });
    await seed(h);
    const P = h.w.ARC.photos;
    for (let i = 0; i < 56; i++) await P.add(`tank:big${i % 13}`, photo(i, 1000000));
    const card = h.card();
    Object.assign(card._state, { open: null, modal: "export" }); card._render();
    for (let i = 0; i < 100 && !h.R("#ex_json_sz").textContent; i++) await tick(30); // (sizes are filled in after)
    assert.match(h.R("#ex_json_sz").textContent, /^ · 56 Photos · About 5[34] MB$/);
    let asked = "";
    h.w.confirm = (q) => { asked = q; return false; };
    const toasts = []; h.w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
    const f = await card._backupWithPhotos(card._exportData("json"));
    assert.match(asked, /^Include Photos\? With them this backup is about 5[34] MB\.$/);
    assert.ok(!JSON.parse(f.text).photos, "said no: no photos");
    assert.ok(toasts.includes("Backup Made Without Photos"), "and it says so");
    h.w.confirm = () => true;
    assert.strictEqual(JSON.parse((await card._backupWithPhotos(card._exportData("json"))).text).photos.length, 56, "said yes: every photo");
  }
  console.log("test773 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
