// Widget sizes, photos and wording (test153). Defaults fill a 4-column grid: Today 4x2 (3x2 at the least, taller for
// more rows), Next Up 2x1 (1x1 allowed), Tank 4x2 with the tank's own photo on the left (2x2: the photo behind under a
// dark gradient; no photo: the plain card), Water a 4x1 strip of values (4x2 adds warnings and the Pro insight, 2x2
// tiles). The app copies each tank's newest photo, smaller, to widget/photo_<id>.jpg. No widget says "tick".
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const A = "app/android/app/src/main/";

(async () => {
  // 1. default and allowed sizes (Android 12+ cells; older Android: 70n - 30 dp)
  const info = (f) => { const x = read(`${A}res/xml/${f}.xml`); const g = (k) => (x.match(new RegExp(`android:${k}="([^"]+)"`)) || [])[1]; return { tw: g("targetCellWidth"), th: g("targetCellHeight"), mw: g("minWidth"), mh: g("minHeight"), rw: g("minResizeWidth"), rh: g("minResizeHeight"), mode: g("resizeMode") }; };
  const T = info("siphon_widget_info"), N = info("siphon_nextup_info"), K = info("siphon_tank_info"), W = info("siphon_water_info");
  assert.deepStrictEqual([T.tw, T.th, T.mw, T.mh, T.rw, T.rh], ["4", "2", "250dp", "110dp", "180dp", "110dp"], `Today 4x2, at least 3x2: ${J(T)}`);
  assert.deepStrictEqual([N.tw, N.th, N.mw, N.mh, N.rw, N.rh], ["2", "1", "110dp", "40dp", "40dp", "40dp"], `Next Up 2x1, 1x1 allowed: ${J(N)}`);
  assert.deepStrictEqual([K.tw, K.th, K.mw, K.mh, K.rw, K.rh], ["4", "2", "250dp", "110dp", "110dp", "110dp"], `Tank 4x2, 2x2 allowed: ${J(K)}`);
  assert.deepStrictEqual([W.tw, W.th, W.mw, W.mh, W.rw, W.rh], ["4", "1", "250dp", "40dp", "110dp", "40dp"], `Water 4x1, 2x2 allowed: ${J(W)}`);
  for (const x of [T, N, K, W]) assert.strictEqual(x.mode, "horizontal|vertical");

  // 2. layouts per size: the Tank's photo layouts and the Water strip carry every id the plain ones have
  const ids = (f) => new Set([...read(`${A}res/layout/${f}.xml`).matchAll(/@\+id\/(\w+)/g)].map((m) => m[1]));
  const plain = ids("widget_tank");
  for (const f of ["widget_tank_wide", "widget_tank_photo"]) { const x = ids(f); for (const id of plain) assert.ok(x.has(id), `${f} has ${id}`); assert.ok(x.has("t_photo"), `${f} has the photo`); }
  const water = ids("widget_water"), strip = ids("widget_water_strip");
  for (const id of water) assert.ok(strip.has(id), `the strip has ${id} (the shared code sets it)`);
  const tk = read(`${A}java/io/github/stephenevans0906/fishroom/SiphonTankWidget.java`), ww = read(`${A}java/io/github/stephenevans0906/fishroom/SiphonWaterWidget.java`), kit = read(`${A}java/io/github/stephenevans0906/fishroom/WidgetKit.java`);
  assert.ok(/w >= 250/.test(tk) && /R\.layout\.widget_tank_wide/.test(tk) && /R\.layout\.widget_tank_photo/.test(tk) && /setImageViewBitmap\(R\.id\.t_photo/.test(tk), "Tank: photo on the left at 4x2+, behind at 2x2, plain without one");
  assert.ok(/boolean strip = h < 120/.test(ww) && /R\.layout\.widget_water_strip/.test(ww), "Water: a one-row widget is the strip");
  assert.ok(/static android\.graphics\.Bitmap photo\(/.test(kit) && /inSampleSize/.test(kit) && /drawRoundRect/.test(kit) && /startsWith\("widget\/photo_"\)/.test(kit) && /catch \(Throwable e\) \{ return null; \}/.test(kit), "the photo: only widget/photo_*, sampled down, centre-cropped and rounded, never a crash");
  assert.ok(/widget_photo_scrim/.test(read(`${A}res/layout/widget_tank_photo.xml`)) && /<gradient/.test(read(`${A}res/drawable/widget_photo_scrim.xml`)), "a dark gradient over a photo behind the text");

  // 3. no "tick" in anything a widget says (code comments and names may keep it)
  const javaDir = `${A}java/io/github/stephenevans0906/fishroom`;
  for (const f of fs.readdirSync(path.join(__dirname, "..", javaDir)).filter((f) => /Widget|WidgetKit/.test(f))) {
    const x = read(`${javaDir}/${f}`).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "");
    for (const m of x.matchAll(/"([^"\\]*(?:\\.[^"\\]*)*)"/g)) assert.ok(!/\btick/i.test(m[1]), `${f} says "${m[1]}"`);
  }
  const strings = read(`${A}res/values/strings.xml`).replace(/<!--[\s\S]*?-->/g, "");
  assert.ok(!/\btick/i.test(strings), "strings.xml: no tick");
  for (const f of fs.readdirSync(path.join(__dirname, "..", `${A}res/layout`)).filter((f) => /^widget_/.test(f))) assert.ok(!/android:text="[^"]*\btick/i.test(read(`${A}res/layout/${f}`)), `${f}: no tick`);
  assert.ok(/"Log these from here with Siphon Pro"/.test(tk) && /"Log these from here with Siphon Pro"/.test(read(`${javaDir}/SiphonWidget.java`)), "the Free footer says log");

  // 4. previews and descriptions follow the defaults; the recreation draws every allowed size
  const pv = read("app/scripts/widget-previews.js");
  assert.ok(/today: today\([^)]*\], 372, 196\)/.test(pv) && /nextup: nextUp\(ROWS\[0\], "due", 180, 96/.test(pv) && /tank: tank\(TANKS\.ar, \[\], 372, 196/.test(pv) && /water: water\(TANKS\.bd, \[\], 372, 96/.test(pv), "previews at the default sizes");
  for (const k of ['"4x1"', '"4x2"', '"4x3"', '"3x2"', '"2x2"', '"1x1"', '"2x1"']) assert.ok(pv.includes(k), `the recreation draws ${k}`);
  assert.ok(/photo/i.test(strings.match(/widget_tank_desc">([^<]*)/)[1]) && /strip/.test(strings.match(/widget_water_desc">([^<]*)/)[1]), "descriptions say what the defaults show");
  for (const f of ["4-column", "5-column"]) assert.ok(fs.existsSync(path.join(__dirname, "..", `docs/playbook/widget-sizes/${f}.jpg`)), `docs/playbook/widget-sizes/${f}.jpg`);
  assert.ok(/\| Widget \| Size \|/.test(read("docs/playbook/DECISIONS.md")), "the size table");

  // 5. the app copies each tank's newest photo for the widget (and only again when it changes)
  const files = {}, writes = [];
  const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
  files["fishroom/tanks.json"] = J([rec("Blue Dreams", { id: "bd", name: "Blue Dreams", wcDays: 7, livestock: [], updated: 1, v: 1 }), rec("Dutch", { id: "du", name: "Dutch", wcDays: 7, livestock: [], updated: 1, v: 1 })]);
  for (const n of ["log", "supplies", "deleted"]) files[`fishroom/${n}.json`] = "[]";
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => ({ number: 1 }) }; throw new Error("x"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  try { w.localStorage.setItem("fishroom/pref.tipsSeen", "1"); } catch (e) {}
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; writes.push(p); return { uri: p }; } },
    Share: {}, Browser: { async open() {}, async close() {} }, App: { addListener() {}, async getLaunchUrl() {}, async minimizeApp() {}, async exitApp() {} },
    CapacitorHttp: { async request() { throw new Error("offline"); } },
    SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(200);
  let photos = { "tank:bd": [{ data: "data:image/jpeg;base64,AAAA", at: 5 }, { data: "data:image/jpeg;base64,BBBB", at: 9 }] };
  w.ARC.photos.available = () => true; w.ARC.photos.list = async (k) => photos[k] || [];
  assert.strictEqual(await w.SiphonWidgetWrite(), true);
  let j = JSON.parse(files["widget/widget.json"]);
  const bd = j.tanks.find((t) => t.id === "bd"), du = j.tanks.find((t) => t.id === "du");
  assert.ok(bd.photo === "widget/photo_bd.jpg" && bd.photoAt === 9, `the newest photo: ${J(bd)}`);
  assert.strictEqual(files["widget/photo_bd.jpg"], "BBBB", "written as the image's bytes (base64, no data: prefix)");
  assert.ok(!("photo" in du), "a tank without a photo has none");
  writes.length = 0; await w.SiphonWidgetWrite();
  assert.ok(!writes.includes("widget/photo_bd.jpg"), "the same photo isn't written again");
  photos["tank:bd"].push({ data: "data:image/png;base64,CCCC", at: 12 });
  writes.length = 0; await w.SiphonWidgetWrite();
  assert.ok(writes.includes("widget/photo_bd.jpg") && files["widget/photo_bd.jpg"] === "CCCC", "a newer photo is written");
  photos["tank:bd"] = [{ data: "javascript:alert(1)", at: 20 }];
  await w.SiphonWidgetWrite(); j = JSON.parse(files["widget/widget.json"]);
  assert.ok(!("photo" in j.tanks.find((t) => t.id === "bd")), "only an image data: URL is ever copied");
  console.log("test153 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
