// Corkbark Govee sensors in the app, Bluetooth (test6112), with a pretend Bluetooth plugin (Capacitor.Plugins.BluetoothLe):
// Free sees the feature on Details with an Upgrade prompt and the Pro sheet says why; Pro → Add Sensor → 📶 Bluetooth
// scans (duplicates allowed, no connection, neverForLocation), lists the Govee sensors found with their reading now (other
// devices left out), and a tap saves the sensor on the animal ("✅ Sensor Added To …"). The Overview row then shows the
// reading judged against the animal's targets as the live row does; new advertisements update it; Refresh says how it
// went; an old reading says the phone may be too far; 📥 Log It makes a Temp / RH entry; Bluetooth off or refused says
// so; Remove Sensor asks Tap Again, then removes it with Undo. Readings themselves are never saved.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const until = async (fn, what, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(15); } };
const NOW = new Date("2026-12-24T12:00:00").getTime();
const ADDR = "A4:C1:38:2E:C8:01";
// govee-ble's H5110 sample (23.3 °C, 21.4 %, battery 100) and one made the same way (25.0 °C, 50.0 %)
const H5110_A = { device: { deviceId: ADDR, name: "GVH5110_2EC8" }, localName: "GVH5110_2EC8", rssi: -58, manufacturerData: { 1: "01 01 03 8e fe 64" } };
const H5110_B = { ...H5110_A, manufacturerData: { 1: "010103d28464" } };
const OTHER = { device: { deviceId: "11:22:33:44:55:66", name: "Pixel Buds" }, localName: "Pixel Buds", rssi: -40, manufacturerData: { 224: "0102030405" } };

(async () => {
  const B = { calls: [], adverts: [H5110_A, OTHER], enabled: true, initErr: null, cb: null };
  const plugin = {
    initialize: async (o) => { B.calls.push(["initialize", JSON.parse(JSON.stringify(o))]); if (B.initErr) throw new Error(B.initErr); },
    isEnabled: async () => ({ value: B.enabled }),
    addListener: async (ev, cb) => { assert.strictEqual(ev, "onScanResult"); B.cb = cb; return { remove: async () => {} }; },
    requestLEScan: async (o) => { B.calls.push(["requestLEScan", JSON.parse(JSON.stringify(o))]); setTimeout(() => B.adverts.forEach((a) => B.cb(JSON.parse(JSON.stringify(a)))), 5); },
    stopLEScan: async () => { B.calls.push(["stopLEScan"]); },
  };
  for (const m of ["connect", "read", "write", "startNotifications", "requestDevice"]) plugin[m] = async () => { throw new Error(`${m}: the app must never connect`); };
  const t = await boot({}, NOW, (w) => { w.__goveeScanMs = 40; w.__goveeLoopMs = 150; w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "web", Plugins: { BluetoothLe: plugin } }; });
  const { w, $, click, toast, addAnimal, setNow } = t;
  const db = () => w.__reptile.db, rec = () => JSON.parse(db().lists.animals.find((i) => i.summary === "Verde").description);
  await addAnimal("Verde");
  // the animal's own targets: day 7 am to 7 pm, 78-88 °F, 20-30 %
  const plan = w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes: { tgt: { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [20, 30], rhNight: [30, 50] } } }, NOW, { tz: -420 });
  db().apply(plan); await db().save();
  const id = rec().id;
  const page = async (tab) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`); if (tab) await click(`[data-act="atab"][data-t="${tab}"]`); };

  // ---- Free: the feature shows, with an Upgrade ----
  await page("details");
  assert.ok(/Govee Sensor/.test($(".apage").textContent) && $('[data-act="gvadd"]'), "Details has the Govee Sensor card");
  await click('[data-act="gvadd"]');
  assert.ok(/Govee Sensors come with Corkbark Pro/.test($(".sheet").textContent), $(".sheet").textContent);
  await click('.sheet [data-act="gvpro"]');
  assert.strictEqual(w.__reptile.ui.sheet.kind, "pro", "Upgrade opens the Pro sheet");
  assert.ok(/Govee Sensors comes with Corkbark Pro/.test($("#prowhy").textContent) && /Govee Sensors/.test($(".proadds").textContent), "the Pro sheet says why and lists it");
  await click('.sheet [data-act="close"]');
  assert.ok(!B.calls.length, "Free never starts Bluetooth");

  // ---- Pro: scan, pick, saved on the animal ----
  db().settings.pro = true; await db().save();
  await page("details");
  await click('[data-act="gvadd"]');
  assert.ok(/Bluetooth/.test($(".sheet").textContent) && /must be near the sensor/.test($(".sheet").textContent) && /Govee Cloud/.test($(".sheet").textContent), "both ways, the near-the-sensor note");
  await click('.sheet [data-act="gvble"]');
  await until(() => $("#gvlist .k-row"), "the sensor found");
  assert.deepStrictEqual(B.calls[0], ["initialize", { androidNeverForLocation: true }], "Bluetooth starts without location");
  assert.deepStrictEqual(B.calls[1], ["requestLEScan", { allowDuplicates: true, scanMode: 2 }], "a scan with duplicates (each advertisement is a reading)");
  const rows = [...w.document.querySelectorAll('#gvlist [data-act="gvpick"]')];
  assert.strictEqual(rows.length, 1, "only the Govee sensor is listed");
  assert.ok(/H5110 2EC8/.test(rows[0].textContent) && /🌡️ 73\.9°F · 💧 21% · Close By/.test(rows[0].textContent), rows[0].textContent);
  await until(() => /Found 1 Govee Sensor/.test(toast()), "the scan's toast");
  assert.strictEqual(toast(), "📡 Found 1 Govee Sensor");
  await click("#gvlist [data-act=\"gvpick\"]"); await sleep(30);
  assert.strictEqual(toast(), "✅ Sensor Added To Verde: H5110 2EC8");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(rec().govee)), { src: "ble", addr: ADDR, model: "H5110", name: "H5110 2EC8" }, "the address saved on the record");
  assert.ok(!/tempF|73\.9/.test(JSON.stringify(db().lists.log)), "no reading saved");

  // ---- the Overview row: as the live row ----
  await page();
  const row = () => ($(".gvrow") ? $(".gvrow").textContent.replace(/\s+/g, " ") : "");
  assert.ok(/🌡️ 73\.9°F · 💧 21% · Too Cold/.test(row()) && /Day Target 78–88°F, 20–30% · Updated Just Now · 📡 Bluetooth/.test(row()), row());
  assert.ok($(".gvrow").classList.contains("s-late") && $(".gvrow .late") && $(".gvrow .ok"), "too cold in the clearly-off color, humidity fine");
  // the foreground loop hears a new advertisement: the row follows
  B.adverts = [H5110_B];
  setNow(NOW + 90000);
  await until(() => /77\.0°F/.test(row()), "the next reading", 3000);
  assert.ok(/🌡️ 77\.0°F · 💧 50% · A Bit Cool · Too Humid/.test(row()), row());
  // Refresh: says it worked, or that nothing was heard
  await click('.gvrow [data-act="gvrefresh"]');
  await until(() => /Reading Updated|No Reading/.test(toast()), "refresh toast");
  assert.strictEqual(toast(), "✅ Reading Updated");
  B.adverts = [];
  await sleep(200);
  await click('.gvrow [data-act="gvrefresh"]');
  await until(() => /Reading Updated|No Reading/.test(toast()), "refresh toast 2");
  assert.strictEqual(toast(), "⚠️ No Reading From The Sensor: Is The Phone Near It?");
  // 11 minutes without a word: the last value, and why it may be old
  setNow(NOW + 90000 + 11 * 60000); await page();
  assert.ok(/77\.0°F/.test(row()) && /Sensor Not Heard Lately: Is The Phone Near It\?/.test(row()) && $(".gvrow").classList.contains("s-soon"), row());
  // an old reading has no 📥 Log It (it would be saved as a reading taken now: Duet E6 #3, test6501)
  assert.ok(!$('.gvrow [data-act="gvlog"]'), "no Log It on a reading 11 minutes old");
  setNow(NOW + 90000 + 5 * 60000); await page();
  // 📥 Log It: an ordinary Temp / RH entry (day: noon is inside 7-19)
  await click('.gvrow [data-act="gvlog"]');
  assert.strictEqual(toast(), "✅ Logged: Verde 77.0°F · 50%");
  const e = db().lists.log.map((i) => JSON.parse(i.description)).find((d) => d.type === "reading");
  assert.ok(e && e.tempF === 77 && e.rh === 50 && e.night === false, JSON.stringify(e));
  assert.ok(B.calls.every((c) => ["initialize", "requestLEScan", "stopLEScan"].includes(c[0])), "never a connection");

  // ---- Bluetooth off / refused: said plainly ----
  await page("details");
  B.enabled = false;
  await click('[data-act="gvadd"]'); await click('.sheet [data-act="gvble"]');
  await until(() => /Bluetooth/.test(toast()), "off toast");
  assert.strictEqual(toast(), "⚠️ Turn On Bluetooth, Then Try Again");
  assert.ok(!w.__reptile.ui.sheet, "the scan sheet closes");
  B.enabled = true;

  // ---- Remove: Tap Again, then removed with Undo ----
  await page("details");
  assert.ok(/H5110 2EC8/.test($(".gvcard").textContent) && /Bluetooth, While The App Is Open/.test($(".gvcard").textContent));
  await click('[data-act="gvdel"]');
  assert.strictEqual($('[data-act="gvdel"]').textContent, "Tap Again To Remove");
  assert.ok(rec().govee, "not yet");
  await click('[data-act="gvdel"]');
  assert.strictEqual(toast(), "✅ Sensor Removed From Verde");
  assert.strictEqual(rec().govee, null);
  await page();
  assert.ok(!$(".gvrow"), "no row without a sensor");
  console.log("test6112 ok: Govee over Bluetooth: Free sees Upgrade, Pro pairs, the row reads and judges, refresh, log, remove");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
