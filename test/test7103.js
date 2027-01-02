// Corkbark store builds and the live readings (test7103): the Home Assistant source lives only in the link's files
// (apps/reptile/link/rlive.js, put in www/link.js by configure.js for test builds only). A store build
// (REPTILE_RELEASE=1: no link.js; scripts/roomapp-store.js cuts the test-only code) has no Home Assistant reading code
// or words in any of its files, and its readings display (rclimate.js) still works from Govee alone: the store build's
// own cut files boot, a Pro animal's Govee reading is on the Animals list and Today's Off Target Now. iPhone builds:
// rapp.js never loads a link there.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const fs = require("fs"), path = require("path"), cp = require("child_process");
const S = require("../scripts/roomapp-store.js");
const ROOT = path.join(__dirname, ".."), WWW = path.join(ROOT, "apps/reptile/www");
const until = async (fn, what, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await new Promise((r) => setTimeout(r, 15)); } };
const CONF = path.join(ROOT, "apps/reptile/scripts/configure.js");

(async () => {
  // ---- REPTILE_RELEASE=1: no link.js (then a test build again, as it was) ----
  cp.execFileSync(process.execPath, [CONF], { env: { ...process.env, REPTILE_RELEASE: "1" }, stdio: "ignore" });
  const storeFiles = fs.readdirSync(WWW).filter((f) => f.endsWith(".js"));
  assert.ok(!storeFiles.includes("link.js"), "a store build has no link.js");
  const cut = {};
  for (const f of storeFiles) cut[f] = S.strip(fs.readFileSync(path.join(WWW, f), "utf8"), f);
  cp.execFileSync(process.execPath, [CONF], { stdio: "ignore" });
  assert.ok(fs.existsSync(path.join(WWW, "link.js")), "a test build has it again");
  const link = fs.readFileSync(path.join(WWW, "link.js"), "utf8");
  assert.ok(/source = \{\s*id: "ha"/.test(link) && /subscribe_entities/.test(link), "the Home Assistant source is in the link");

  // ---- no Home Assistant reading code or words in any store file ----
  const CODE = [/CorkbarkLive/, /subscribe_entities/, /statistics_during_period/, /history_during_period/, /reptile_habitat_data/, /id: "ha"/, /LINK\.live/];
  for (const [f, src] of Object.entries(cut)) {
    for (const re of CODE) assert.ok(!re.test(src), `${f} (store build) has ${re}`);
    for (const s of S.literals(src)) assert.ok(!/home assistant|\bowner\b/i.test(s), `${f} (store build): "${s}"`);
  }
  assert.ok(cut["rclimate.js"] && cut["rgovee.js"] && /CorkbarkClimate/.test(cut["rapp.js"]), "the display and Govee are in the store build");
  assert.ok(/getPlatform\(\) === "ios"\)\) return;/.test(fs.readFileSync(path.join(WWW, "rapp.js"), "utf8").match(/function loadLink\(\) \{[\s\S]*?\n  \}/)[0]), "an iPhone never loads a link");

  // ---- the store build's own files boot, and Part A works with Govee alone ----
  const read = fs.readFileSync;
  fs.readFileSync = function (p, ...rest) { const f = String(p); if (f.startsWith(WWW) && f.endsWith(".js") && cut[path.basename(f)] != null && path.dirname(f) === WWW) return cut[path.basename(f)]; return read.call(fs, p, ...rest); };
  const { boot, sleep } = require("./reptile-app-rig.js");
  const NOW = new Date("2026-12-24T12:00:00").getTime();
  const ADDR = "A4:C1:38:2E:C8:01";
  const adv = { device: { deviceId: ADDR, name: "GVH5110_2EC8" }, localName: "GVH5110_2EC8", rssi: -58, manufacturerData: { 1: "01 01 03 8e fe 64" } }; // 73.9 °F, 21 %
  const B = { cb: null };
  const plugin = { initialize: async () => {}, isEnabled: async () => ({ value: true }), addListener: async (ev, cb) => { B.cb = cb; return { remove: async () => {} }; }, requestLEScan: async () => { setTimeout(() => B.cb(JSON.parse(JSON.stringify(adv))), 5); }, stopLEScan: async () => {} };
  const t = await boot({}, NOW, (w) => { w.__goveeScanMs = 40; w.__goveeLoopMs = 120; w.__goveeTickMs = 100; w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "web", Plugins: { BluetoothLe: plugin } }; });
  fs.readFileSync = read;
  const { w, $, click, addAnimal } = t;
  assert.ok(!("link" in w.__reptile) && !w.CorkbarkLive && !w.CorkbarkLink, "no link in the store build");
  assert.strictEqual(w.__reptile.climate.sources.map((s) => s.id).join(), "govee", "Govee is the one source");
  const db = () => w.__reptile.db;
  await addAnimal("Verde");
  w.__reptile.Gate.isPro = () => true; // (Pro as a store build has it: bought. The test switch is cut from store builds)
  db().apply(w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes: { tgt: { dayStart: 7, dayEnd: 19, tDay: [78, 88], rhDay: [20, 30] }, govee: { src: "ble", addr: ADDR, model: "H5110", name: "H5110 2EC8" } } }, NOW, { tz: -420 }));
  await db().save(); w.__reptile.refresh();
  await click('[data-act="tab"][data-t="animals"]');
  const id = JSON.parse(db().lists.animals[0].description).id;
  await until(() => $(`[data-clim="${id}"]`) && /73\.9°F/.test($(`[data-clim="${id}"]`).textContent), "the list's Govee reading");
  assert.strictEqual($(`[data-clim="${id}"]`).textContent, "🌡️ 73.9°F · 💧 21% · Too Cold · Govee Bluetooth");
  await click('[data-act="tab"][data-t="today"]'); await sleep(20);
  assert.ok(/Off Target Now/.test($("#tclim").textContent) && /Too Cold · 73\.9°F/.test($("#tclim").textContent), $("#tclim").textContent);
  assert.ok(!/home assistant/i.test(w.document.body.textContent), "no Home Assistant words on the screen");
  console.log("test7103 ok: store builds carry no Home Assistant reading code or words; Govee readings work without the link");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
