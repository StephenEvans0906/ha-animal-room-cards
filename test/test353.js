// Share Tank in the phone app (jsdom, app.js with the phone's plugins faked): 📤 Share writes the PNG to the cache
// (share/<name>, base64) and opens Android's share sheet with it; closing the sheet says "Not Shared"; Save To Photos goes
// to the SiphonPhotos plugin (Pictures/Siphon); a missing plugin, a failed write or an empty image each say why.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

async function boot({ photos = true } = {}) {
  const files = { "fishroom/tanks.json": J([rec("The Jungle", { id: "j", name: "The Jungle", group: "Fish", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 12 }] })]), "fishroom/log.json": "[]", "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" };
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.HTMLCanvasElement.prototype.getContext = () => null;
  w.fetch = async () => { throw new Error("offline"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder;
  const calls = { shared: [], saved: [], writes: [], ls: {} };
  const h = { w, files, calls, fail: {} };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: {
      async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
      async writeFile(o) { calls.writes.push(o); if (h.fail.write && /^share\//.test(o.path)) throw new Error("No space left on device"); files[o.path] = o.data; return { uri: "file:///cache/" + o.path }; },
      async deleteFile({ path: p }) { delete files[p]; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; },
    },
    Share: { async share(o) { calls.shared.push(o); if (h.fail.cancel) throw new Error("Share canceled"); } },
    Browser: { async open() {} },
    App: { addListener(ev, cb) { calls.ls[ev] = cb; return { remove() {} }; }, async getLaunchUrl() { return null; } },
    ...(photos ? { SiphonPhotos: { async save(o) { calls.saved.push(o); if (h.fail.photos) throw new Error("Saving to photos needs Android 10 or newer. Use Share instead"); return { uri: "content://media/1" }; } } } : {}),
  } };
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  for (const f of ["cards/shared.js", "cards/share-card.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  // jsdom can't draw: the image maker is stood in for (test352 makes real ones)
  w.ARC.shareCard.png = async (data, opts) => { if (h.fail.png) throw new Error("Out Of Memory"); return { name: `siphon-the-jungle-${opts.layout}.png`, base64: "iVBORw0KGgoAAAANSUhEUg==", dataUrl: "", list: {} }; };
  await tick(350);
  h.card = () => w.document.querySelector("fish-room-card");
  h.R = () => h.card().shadowRoot;
  h.toast = () => w.document.getElementById("toasttext").textContent;
  return h;
}

(async () => {
  const h = await boot();
  const { w, calls } = h;
  assert.strictEqual(typeof w.ARC.sharePng, "function", "the app offers sharePng");
  h.R().querySelector('[data-open]').click(); await tick();
  h.R().getElementById("sharebtn").click(); await tick();
  assert.ok(h.R().getElementById("shgo") && h.R().getElementById("shsave"), "the app's popup: Share and Save To Photos");

  // 📤 Share: written to the cache as base64 (no text encoding), then the share sheet with that file
  h.R().getElementById("shgo").click(); await tick(80);
  const wr = calls.writes.find((o) => /^share\//.test(o.path));
  assert.ok(wr && wr.path === "share/siphon-the-jungle-square.png" && wr.directory === "CACHE" && !wr.encoding && wr.data === "iVBORw0KGgoAAAANSUhEUg==", "PNG written to the cache as base64: " + J({ ...wr, data: undefined }));
  assert.deepStrictEqual(JSON.parse(J(calls.shared[0])), { title: "The Jungle", files: ["file:///cache/share/siphon-the-jungle-square.png"], dialogTitle: "Share Tank" });
  assert.strictEqual(h.toast(), "✅ Shared The Jungle");
  // closing the share sheet
  h.fail.cancel = true; h.R().getElementById("shgo").click(); await tick(80);
  assert.strictEqual(h.toast(), "Not Shared"); h.fail.cancel = false;
  // a failed write
  h.fail.write = true; h.R().getElementById("shgo").click(); await tick(80);
  assert.strictEqual(h.toast(), "⚠️ Couldn't Share: No space left on device"); h.fail.write = false;
  // 🖼️ Save To Photos
  h.R().getElementById("shsave").click(); await tick(80);
  assert.deepStrictEqual(JSON.parse(J(calls.saved[0])), { data: "iVBORw0KGgoAAAANSUhEUg==", name: "siphon-the-jungle-square.png" });
  assert.strictEqual(h.toast(), "✅ Saved To Photos (Pictures/Siphon)");
  h.fail.photos = true; h.R().getElementById("shsave").click(); await tick(80);
  assert.strictEqual(h.toast(), "⚠️ Couldn't Save To Photos: Saving to photos needs Android 10 or newer. Use Share instead"); h.fail.photos = false;
  // the image couldn't be made
  h.fail.png = true; h.R().getElementById("shgo").click(); await tick(80);
  assert.strictEqual(h.toast(), "⚠️ Couldn't Make The Image: Out Of Memory"); h.fail.png = false;
  // sharePng refuses an empty image and a file name that isn't a plain .png
  await assert.rejects(w.ARC.sharePng({ name: "x.png", base64: "", mode: "share" }), /Empty/);
  await assert.rejects(w.ARC.sharePng({ name: "x.png", base64: "<svg>", mode: "share" }), /Empty/);
  const n = calls.writes.length;
  await w.ARC.sharePng({ name: "../../evil.png", base64: "AAAA", title: "T", mode: "share" });
  assert.strictEqual(calls.writes[n].path, "share/siphon-tank.png", "a strange name becomes siphon-tank.png");

  // an app build without the photos plugin: Save says to use Share
  const old = await boot({ photos: false });
  old.R().querySelector('[data-open]').click(); await tick(); old.R().getElementById("sharebtn").click(); await tick();
  old.R().getElementById("shsave").click(); await tick(80);
  assert.strictEqual(old.toast(), "⚠️ Couldn't Save To Photos: This version can't save to the phone's photos. Use Share instead");
  console.log("test353 ok");
  process.exit(0); // the app keeps timers running
})().catch((e) => { console.error(e); process.exit(1); });
