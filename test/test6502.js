// Corkbark Govee Cloud and the app around it, Duet's campaign 4 findings (Dec 31 2026; test6502):
//  - E6 #5: Govee Cloud is read again every 5 minutes while the app is open, with no tap.
//  - E6 #14: two Cloud sensors with the same name are told apart in Pick Your Sensor.
//  - E6 #7: the API key is never kept in plain storage: if the encrypted store fails, the key isn't saved and the sheet
//    says so; a key an older version left in plain storage moves into the encrypted store.
//  - E6 #6: a tap during the background history save waits for it, it isn't dropped.
//  - E4 #9: when Pro ends, the readings already saved stay in the Temperature / Humidity charts.
//  - E4 #19: the Humidity chart's top label never reads past 100 %.
//  - E6 #13: What's New tells only Pro keepers to tap the temperature tile for a sensor.
//  - E6 #17: the reading form picks Day / Night by the animal's own Lights On / Off.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const until = async (fn, what, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(15); } };
const MIN = 60000, NOW = new Date("2026-12-24T12:00:00").getTime();
const KEY = "a1b2c3d4-govee-key", API = "https://openapi.api.govee.com/router/api/v1", KEY_LS = "reptileroom/govee.key";

(async () => {
  const srv = { calls: [], t: 84.2 };
  const devices = [
    { sku: "H5179", device: "AA:BB:CC:DD:EE:FF:00:01", deviceName: "Gecko Tank", type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature", parameters: { unit: "unit.temperature.fahrenheit" } }, { instance: "sensorHumidity" }] },
    { sku: "H5179", device: "AA:BB:CC:DD:EE:FF:00:02", deviceName: "Gecko Tank", type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature", parameters: { unit: "unit.temperature.fahrenheit" } }, { instance: "sensorHumidity" }] },
  ];
  const Http = { request: async (o) => {
    srv.calls.push(o.url);
    if (o.headers["Govee-API-Key"] !== KEY) return { status: 401, data: { code: 401 } };
    if (o.url === API + "/user/devices") return { status: 200, data: { code: 200, data: devices } };
    return { status: 200, data: { code: 200, payload: { capabilities: [{ instance: "online", state: { value: true } }, { instance: "sensorTemperature", state: { value: srv.t } }, { instance: "sensorHumidity", state: { value: 41 } }] } } };
  } };
  const secure = {}, SS = { failSet: false,
    get: async ({ key }) => { if (!(key in secure)) throw new Error("Item with given key does not exist"); return { value: secure[key] }; },
    set: async ({ key, value }) => { if (SS.failSet) throw new Error("Keystore operation failed"); secure[key] = value; return { value: true }; },
    remove: async ({ key }) => { delete secure[key]; return { value: true }; } };
  const t = await boot({ [KEY_LS]: KEY }, NOW, (w) => { w.__goveeLoopMs = 120; w.__goveeSaveMs = 1e7; w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { CapacitorHttp: Http, SecureStoragePlugin: SS } }; });
  const { w, $, $$, click, fill, toast, addAnimal, setNow } = t;
  const db = () => w.__reptile.db, rec = () => JSON.parse(db().lists.animals.find((i) => i.summary === "Verde").description);
  await addAnimal("Verde");
  db().settings.pro = true;
  db().apply(w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes: { tgt: { dayStart: 9, dayEnd: 21, tDay: [78, 88], tNight: [68, 75], rhDay: [80, 100], rhNight: [80, 100] } } }, NOW, { tz: -420 }));
  await db().save(); w.__reptile.refresh();
  const id = rec().id;
  const page = async (tab) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`); if (tab) await click(`[data-act="atab"][data-t="${tab}"]`); };
  const row = () => ($(".gvrow") ? $(".gvrow").textContent.replace(/\s+/g, " ") : "");
  const states = () => srv.calls.filter((u) => /device\/state/.test(u)).length;
  const err = () => ($("#sherr") && !$("#sherr").classList.contains("hidden") ? $("#sherr").textContent : "");

  // ---- an older version's key in plain storage: moved into the encrypted store ----
  await page("details");
  await click('[data-act="gvadd"]'); await click('.sheet [data-act="gvcloud"]');
  await until(() => w.__reptile.ui.sheet && w.__reptile.ui.sheet.kind === "gvlist", "the list with the old key");
  assert.strictEqual(w.localStorage.getItem(KEY_LS), null, "gone from plain storage");
  assert.deepStrictEqual(secure, { "corkbark.govee.key": KEY }, "kept in the encrypted store");
  // ---- same names told apart ----
  const subs = $$('.sheet [data-act="gvcpick"] .k-row-sub').map((e) => e.textContent);
  assert.deepStrictEqual(subs, ["H5179 · ID Ending 0001", "H5179 · ID Ending 0002"], subs.join(" | "));
  await click('.sheet [data-act="gvcpick"][data-i="1"]'); await sleep(60);
  assert.strictEqual(rec().govee.device, devices[1].device);

  // ---- read again every 5 minutes with no tap ----
  await page();
  await until(() => /84\.2°F/.test(row()), "the first reading");
  const n0 = states();
  srv.t = 86.5;
  setNow(NOW + 3 * MIN); await sleep(400);
  assert.strictEqual(states(), n0, "not before 5 minutes");
  setNow(NOW + 6 * MIN);
  await until(() => /86\.5°F/.test(row()), "read again at 6 minutes, the row drawn again");
  assert.strictEqual(states(), n0 + 1, "once");
  setNow(NOW + 12 * MIN); srv.t = 87;
  await until(() => /87\.0°F/.test(row()), "and again at 12 minutes");
  // (each read 5+ minutes apart: one point a half hour for the charts, kept until the batch save)
  setNow(NOW + 40 * MIN); srv.t = 85;
  await until(() => /85\.0°F/.test(row()), "40 minutes");

  // ---- a tap during the background save waits for it ----
  const save0 = db().save.bind(db());
  db().save = async (...a) => { await sleep(300); return save0(...a); };
  Object.defineProperty(w.document, "hidden", { configurable: true, get: () => true });
  w.document.dispatchEvent(new w.Event("visibilitychange")); // (the app paused: the history batch saves now)
  Object.defineProperty(w.document, "hidden", { configurable: true, get: () => false });
  await sleep(40);
  const readings = () => db().lists.log.map((i) => JSON.parse(i.description)).filter((d) => d.type === "reading");
  await click('.gvrow [data-act="gvlog"]');
  await until(() => readings().length === 1, "the Log It tapped during the background save is saved", 3000);
  await until(() => toast() === "✅ Logged: Verde 85.0°F · 41%", "and said", 3000);
  db().save = save0;
  await until(() => (rec().goveeHist || []).length >= 2, "the history batch saved too");
  w.document.dispatchEvent(new w.Event("visibilitychange"));

  // ---- the encrypted store fails: the key isn't kept, and the sheet says so ----
  await page("details");
  await click('[data-act="gvadd"]'); await click('.sheet [data-act="gvcloud"]'); await sleep(60);
  await click('.sheet [data-act="gvforget"]'); await sleep(40);
  assert.deepStrictEqual(secure, {});
  SS.failSet = true;
  await click('[data-act="gvadd"]'); await click('.sheet [data-act="gvcloud"]'); await sleep(60);
  assert.strictEqual(w.__reptile.ui.sheet.kind, "gvkey");
  fill("gv_key", KEY); await click('.sheet [data-act="save"]'); await sleep(80);
  assert.ok(/Secure Storage Didn't Work, So The Key Wasn't Saved/.test(err()), err());
  assert.strictEqual(w.__reptile.ui.sheet.kind, "gvkey", "still asking");
  const plain = JSON.stringify(t.dump());
  assert.ok(!plain.includes(KEY), "never in plain storage");
  assert.deepStrictEqual(secure, {});
  await click('.sheet [data-act="close"]');
  SS.failSet = false;

  // ---- Pro ends: the readings already saved stay in the charts; Humidity's label stops at 100 % ----
  db().apply(w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes: { goveeHist: [[Math.floor(NOW / MIN) - 600, 80, 96], [Math.floor(NOW / MIN) - 300, 82, 100]] } }, NOW, { tz: -420 }));
  db().settings.pro = false; await db().save(); w.__reptile.refresh();
  await page("growth");
  const g = $(".apage").textContent.replace(/\s+/g, " ");
  assert.ok(/Includes your Govee sensor/.test(g) && /Humidity/.test(g), g.slice(0, 500));
  const labels = $$(".apage .gsvg .gtxt").map((e) => e.textContent).filter((x) => /%$/.test(x));
  assert.ok(labels.length && labels.every((x) => parseFloat(x) <= 100), labels.join(" "));
  db().settings.pro = true; await db().save(); w.__reptile.refresh();

  // ---- the reading form: the animal's own hours (9 to 9) ----
  setNow(new Date("2026-12-24T20:00:00").getTime());
  await page();
  const b = w.document.createElement("button"); b.dataset.act = "log"; b.dataset.id = id; b.dataset.kind = "reading"; $("#app").appendChild(b); b.click(); await sleep(40); b.remove();
  const pressed = $('.sheet [data-act="pickn"][aria-pressed="true"]');
  assert.ok(pressed && pressed.textContent === "Day", `8 pm with lights 9 to 9 is Day: ${pressed && pressed.textContent}`);
  await click('.sheet [data-act="close"]');

  // ---- What's New: the tile hint is for Pro ----
  const wn = JSON.parse(fs.readFileSync(path.join(__dirname, "../apps/reptile/www/whatsnew.json"), "utf8")).notes.find((n) => n.ios === "1.0.2");
  const tile = wn.lines.find((l) => /temperature tile/.test(l));
  assert.ok(/^Pro\b/.test(tile), tile);

  console.log("test6502 ok: Govee Cloud every 5 minutes, same names, the key never in plain storage, a tap during the background save, charts after Pro, 100 %, the form's hours");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
