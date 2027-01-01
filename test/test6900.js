// Corkbark Govee Cloud readings (Duet R13a #1 and #2, Dec 31 2026; test6900):
//  - #1: a reading is never guessed as °C from its value: a 28 °F reading from a sensor whose unit Govee doesn't name,
//    and one paired on an older build (its record has no `fahrenheit` flag), shows, judges and logs as 28.0 °F.
//  - #2: a reading over 150 °F is never dropped with the row judging humidity alone: the row says Sensor Error (keeping
//    the last good reading, Last Known, as Bluetooth does), Log It is gone, and no chart point is kept.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const until = async (fn, what, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(15); } };
const MIN = 60000, NOW = new Date("2026-12-24T12:00:00").getTime();
const KEY = "a1b2c3d4-govee-key", API = "https://openapi.api.govee.com/router/api/v1";

(async () => {
  const srv = { t: 28 };
  const devices = [{ sku: "H5179", device: "AA:BB:CC:DD:EE:FF:00:01", deviceName: "Gecko Tank", type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature" }, { instance: "sensorHumidity" }] }];
  const Http = { request: async (o) => {
    if (o.url === API + "/user/devices") return { status: 200, data: { code: 200, data: devices } };
    return { status: 200, data: { code: 200, payload: { capabilities: [{ instance: "online", state: { value: true } }, { instance: "sensorTemperature", state: { value: srv.t } }, { instance: "sensorHumidity", state: { value: 55 } }] } } };
  } };
  const secure = { "corkbark.govee.key": KEY }, SS = {
    get: async ({ key }) => { if (!(key in secure)) throw new Error("Item with given key does not exist"); return { value: secure[key] }; },
    set: async ({ key, value }) => { secure[key] = value; return { value: true }; }, remove: async ({ key }) => { delete secure[key]; return { value: true }; } };
  const t = await boot({}, NOW, (w) => { w.__goveeLoopMs = 120; w.__goveeSaveMs = 50; w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { CapacitorHttp: Http, SecureStoragePlugin: SS } }; });
  const { w, $, click, toast, addAnimal, setNow } = t;
  const db = () => w.__reptile.db, rec = () => JSON.parse(db().lists.animals.find((i) => i.summary === "Verde").description);
  const upd = async (changes) => { db().apply(w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes }, Date.now(), { tz: -420 })); await db().save(); w.__reptile.refresh(); };
  await addAnimal("Verde");
  db().settings.pro = true;
  await upd({ tgt: { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [40, 60], rhNight: [50, 70] } });
  const id = rec().id;
  const page = async (tab) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`); if (tab) await click(`[data-act="atab"][data-t="${tab}"]`); };
  const row = () => ($(".gvrow") ? $(".gvrow").textContent.replace(/\s+/g, " ") : "");
  const readings = () => db().lists.log.map((i) => JSON.parse(i.description)).filter((d) => d.type === "reading");

  // ---- #1: no unit named, 28 °F: 28.0 °F Too Cold, logged as 28 ----
  await page("details");
  await click('[data-act="gvadd"]'); await click('.sheet [data-act="gvcloud"]');
  await until(() => w.__reptile.ui.sheet && w.__reptile.ui.sheet.kind === "gvlist", "the list");
  await click('.sheet [data-act="gvcpick"][data-i="0"]'); await sleep(60);
  await page();
  await until(() => /28\.0°F/.test(row()), "28 °F shown as 28.0°F, not 82.4: " + row());
  assert.ok(/Too Cold/.test(row()) && !/In Range/.test(row()), row());
  await click('.gvrow [data-act="gvlog"]');
  await until(() => readings().length === 1, "logged");
  assert.strictEqual(readings()[0].tempF, 28, JSON.stringify(readings()[0]));
  assert.strictEqual(toast(), "✅ Logged: Verde 28.0°F · 55%");

  // ---- #1: a record paired on an older build (no `fahrenheit`), 45 °F later: still °F ----
  const g = { ...rec().govee }; delete g.fahrenheit; delete g.celsius; await upd({ govee: g });
  srv.t = 45; setNow(NOW + 6 * MIN);
  await page();
  await until(() => /45\.0°F/.test(row()), "45 °F on an older record: " + row());
  // (a record that says Celsius still turns: 26.5 °C → 79.7 °F)
  await upd({ govee: { ...g, celsius: true } }); srv.t = 26.5; setNow(NOW + 12 * MIN);
  await page();
  await until(() => /79\.7°F/.test(row()), "Celsius record: " + row());
  await upd({ govee: g });

  // ---- #2: 160 °F after a good reading: Sensor Error, Last Known, no Log It, no chart point at 160 ----
  srv.t = 84.2; setNow(NOW + 18 * MIN); await page();
  await until(() => /84\.2°F/.test(row()), "a good reading first");
  srv.t = 160; setNow(NOW + 24 * MIN); await page();
  await until(() => /Sensor Error/.test(row()), "160 °F: Sensor Error: " + row());
  assert.ok(!/In Range/.test(row()) && /Last Known/.test(row()) && /84\.2°F/.test(row()), row());
  assert.ok(!$('.gvrow [data-act="gvlog"]'), "no Log It on a sensor error");
  await click('.gvrow [data-act="gvrefresh"]');
  await until(() => toast() === "⚠️ The Sensor Reports An Error: Check The Sensor", "Refresh says so: " + toast());
  await sleep(200);
  assert.ok(!(rec().goveeHist || []).some((p) => p[1] > 150), "no chart point over 150");
  // ---- a good reading clears it ----
  srv.t = 85; setNow(NOW + 30 * MIN); await page();
  await until(() => /85\.0°F/.test(row()) && !/Sensor Error/.test(row()), "cleared: " + row());
  console.log("test6900 ok: Govee Cloud readings are never guessed as °C, and over 150 °F says Sensor Error");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
