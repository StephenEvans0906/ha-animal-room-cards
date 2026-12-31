// Corkbark Govee over Bluetooth in the app, Duet's campaign 4 findings (Dec 31 2026; test6501):
//  - E6 #4 / E4 #4: from a cold start Corkbark listens (and keeps chart points) with only Today open.
//  - E6 #1 / E4 #3: at 11 pm an animal with app-made targets (no Lights On / Off) is judged against its night targets.
//  - E6 #12: the row ages with no tap (Not Heard Lately), and E6 #3 / E4 #7: an old reading has no 📥 Log It.
//  - E6 #11: one advert with Govee's error bit says Sensor Error and keeps the last good reading.
//  - E6 #8 / #9: permission refused or Bluetooth off is said on the row in the phone's own words, and after a refusal the
//    loop stops starting Bluetooth until the keeper taps.
//  - E4 #10: a sensor already on another animal asks first: Move It, or Use It On Both.
//  - E6 #15: the sensor heard under a new id with its own Govee name (a restore onto a new iPhone): the row offers it.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const until = async (fn, what, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(15); } };
const MIN = 60000, NOW = new Date("2026-12-24T23:00:00").getTime();
const ADDR = "A4:C1:38:2E:C8:01", ADDR2 = "11:22:33:44:55:66";
const enc3 = (tC, h) => { let n = Math.round(Math.abs(tC) * 10) * 1000 + Math.round(h * 10); if (tC < 0) n |= 0x800000; return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]; };
const hex = (a) => a.map((b) => b.toString(16).padStart(2, "0")).join("");
const adv = (addr, f, h, err) => ({ device: { deviceId: addr, name: "GVH5110_2EC8" }, localName: "GVH5110_2EC8", rssi: -58, manufacturerData: { 1: hex([1, 1, ...enc3((f - 32) * 5 / 9, h), 80 | (err ? 0x80 : 0)]) } });
const APP_TGT = { tDay: [78, 88], tNight: [68, 75], rhDay: [20, 30], rhNight: [30, 50] }; // (as the app's form saves: no hours)

(async () => {
  const B = { adverts: [adv(ADDR, 72, 40)], calls: [], initErr: null, enabled: true, cb: null, platform: "web" };
  const plugin = {
    initialize: async () => { B.calls.push("initialize"); if (B.initErr) throw new Error(B.initErr); },
    isEnabled: async () => ({ value: B.enabled }),
    addListener: async (ev, cb) => { B.cb = cb; return { remove: async () => {} }; },
    requestLEScan: async () => { B.calls.push("scan"); if (B.scanErr) throw new Error(B.scanErr); setTimeout(() => B.adverts.forEach((a) => B.cb(JSON.parse(JSON.stringify(a)))), 5); },
    stopLEScan: async () => {},
  };
  const setup = (w) => { w.__goveeScanMs = 40; w.__goveeLoopMs = 120; w.__goveeSaveMs = 200; w.Capacitor = { isNativePlatform: () => false, getPlatform: () => B.platform, Plugins: { BluetoothLe: plugin } }; };
  // a first run sets the keeper up: Pro, Verde with app-made targets and a Bluetooth sensor
  let t = await boot({}, NOW, setup);
  await t.addAnimal("Verde"); await t.addAnimal("Kyle");
  let db = t.w.__reptile.db;
  db.settings.pro = true;
  db.apply(t.w.ReptileLogic.update(db.forLogic(), { animal: "Verde", changes: { tgt: APP_TGT, govee: { src: "ble", addr: ADDR, model: "H5110", name: "H5110 2EC8" } } }, NOW, { tz: -420 }));
  await db.save();
  const store = t.dump(); t.w.close();

  // ---- a cold start, Today only: it listens and keeps points ----
  B.calls = [];
  t = await boot(store, NOW, setup);
  const { w, $, click, toast, setNow } = t;
  db = w.__reptile.db;
  const rec = (n) => JSON.parse(db.lists.animals.find((i) => i.summary === n).description);
  await until(() => B.calls.includes("scan"), "a scan with only Today open");
  await until(() => rec("Verde").goveeHist, "a chart point saved with only Today open");
  assert.strictEqual(w.__reptile.ui.animal || null, null, "still on Today");

  // ---- 11 pm: the night targets ----
  const id = rec("Verde").id, kid = rec("Kyle").id;
  const page = async (aid, tab) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${aid}"]`); if (tab) await click(`[data-act="atab"][data-t="${tab}"]`); };
  const row = () => ($(".gvrow") ? $(".gvrow").textContent.replace(/\s+/g, " ") : "");
  await page(id);
  await until(() => /72\.0°F/.test(row()), "the reading");
  assert.ok(/In Range/.test(row()) && /Night Target 68–75°F, 30–50%/.test(row()) && $(".gvrow").classList.contains("s-ok"), row());
  await click('.gvrow [data-act="gvlog"]'); await sleep(30);
  assert.strictEqual(toast(), "✅ Logged: Verde 72.0°F · 40%");

  // ---- the row ages with no tap; an old reading has no Log It ----
  B.adverts = [];
  setNow(NOW + 15 * MIN);
  await until(() => /Sensor Not Heard Lately/.test(row()), "the row ages by itself", 2000);
  assert.ok(/Updated 15 Min Ago/.test(row()) && !$('.gvrow [data-act="gvlog"]'), row());

  // ---- the error bit: Sensor Error, the last good reading kept ----
  B.adverts = [adv(ADDR, 77, 50)];
  setNow(NOW + 16 * MIN);
  await until(() => /77\.0°F/.test(row()) && /Updated Just Now/.test(row()), "a good reading");
  B.adverts = [adv(ADDR, 77, 50, true)];
  setNow(NOW + 17 * MIN);
  await until(() => /Sensor Error/.test(row()), "Sensor Error");
  assert.ok(/77\.0°F/.test(row()) && /Last Known/.test(row()) && !/Couldn't Reach Govee/.test(row()), row());

  // ---- permission refused: said on the row; the loop stops starting Bluetooth ----
  B.adverts = [];
  B.scanErr = "Permission denied."; // (a revoke: the scan is refused)
  setNow(NOW + 40 * MIN);
  await until(() => /Allow Nearby Devices For Corkbark/.test(row()), "the refusal on the row");
  assert.ok(!/Is The Phone Near It/.test(row()) && /Try Again/.test(row()), row());
  const n0 = B.calls.length;
  await sleep(600);
  assert.strictEqual(B.calls.length, n0, `no restarts after a refusal: ${B.calls.slice(n0)}`);
  await click('.gvrow [data-act="gvrefresh"]');
  await until(() => /Allow Nearby Devices For Corkbark/.test(toast()), "Try Again asks again, and says why");
  // iPhone calls it Bluetooth; "BLE powered off" is Bluetooth off
  B.platform = "ios"; B.scanErr = null; B.initErr = "BLE permission denied";
  await click('.gvrow [data-act="gvrefresh"]');
  await until(() => /Allow Bluetooth For Corkbark In Settings/.test(toast()), "the iPhone's words");
  B.initErr = "BLE powered off";
  await click('.gvrow [data-act="gvrefresh"]');
  await until(() => /Turn On Bluetooth/.test(toast()), "Bluetooth off on iPhone");
  assert.ok(/Turn On Bluetooth/.test(row()), row());
  B.platform = "web"; B.initErr = null;

  // ---- the same sensor on a second animal: asked first ----
  B.adverts = [adv(ADDR, 76, 45)];
  await page(kid, "details");
  await click('[data-act="gvadd"]'); await click('.sheet [data-act="gvble"]');
  await until(() => $('.sheet [data-act="gvpick"]'), "the scan list");
  await click('.sheet [data-act="gvpick"]');
  assert.strictEqual(w.__reptile.ui.sheet && w.__reptile.ui.sheet.kind, "gvmove", "asked first");
  assert.ok(/H5110 2EC8 is on Verde/.test($(".sheet").textContent), $(".sheet").textContent);
  await click('.sheet [data-act="gvmove"]'); await sleep(40);
  assert.strictEqual(toast(), "✅ Sensor Moved To Kyle: H5110 2EC8");
  assert.ok(!rec("Verde").govee && rec("Kyle").govee && rec("Kyle").govee.addr === ADDR, "moved");
  assert.ok(rec("Verde").goveeHist, "Verde's saved readings stay");
  // …or used on both
  await page(id, "details");
  await click('[data-act="gvadd"]'); await click('.sheet [data-act="gvble"]');
  await until(() => $('.sheet [data-act="gvpick"]'), "the scan list 2");
  await click('.sheet [data-act="gvpick"]');
  await click('.sheet [data-act="gvboth"]'); await sleep(40);
  assert.ok(rec("Verde").govee && rec("Kyle").govee, "on both");

  // ---- a new iPhone: the same sensor under a new id ----
  db.apply(w.ReptileLogic.update(db.forLogic(), { animal: "Kyle", changes: { govee: { src: "ble", addr: "OLD-PHONE-UUID", model: "H5110", name: "H5110 2EC8" } } }, NOW, { tz: -420 }));
  db.apply(w.ReptileLogic.update(db.forLogic(), { animal: "Verde", changes: { govee: null } }, NOW, { tz: -420 }));
  await db.save(); w.__reptile.refresh();
  B.adverts = [adv(ADDR2, 76, 45)];
  setNow(NOW + 60 * MIN);
  await page(kid);
  await until(() => /Heard Under A New Bluetooth ID/.test(row()), "the new id offered", 3000);
  await click('.gvrow [data-act="gvadopt"]'); await sleep(40);
  assert.strictEqual(toast(), "✅ Sensor Updated On Kyle: H5110 2EC8");
  assert.strictEqual(rec("Kyle").govee.addr, ADDR2);
  await until(() => /75\.9°F/.test(row()), "read under its new id");

  console.log("test6501 ok: Govee Bluetooth: cold start, night targets, aging, old readings, Sensor Error, refusals, one sensor on two animals, a new iPhone");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
