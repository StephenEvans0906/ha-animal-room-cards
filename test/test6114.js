// Corkbark Pro Govee sensor history (test6114): readings heard while the app is open are kept on the animal's record as
// goveeHist ([[epochMinutes, °F, %]], one point per 30 minutes, 90 days at most, hourly past 7 days), saved in a batch
// (never as History entries) and when the app goes to the background; the Growth tab's Temperature and Humidity charts
// draw them with the logged readings (day / night by the animal's own hours) and say gaps mean the phone was away.
// Also: 📥 Log It twice with the same reading within 10 minutes logs once ("✅ Already Logged"), and the Overview's
// temperature tile reads temperature before humidity ("Last 73.9°F · 21% Humidity").
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const G = require("../apps/reptile/www/rgovee.js");
const until = async (fn, what, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(15); } };
const NOW = new Date("2026-12-24T12:00:00").getTime(), MIN = 60000;
const ADDR = "A4:C1:38:2E:C8:01";
const H5110_A = { device: { deviceId: ADDR, name: "GVH5110_2EC8" }, localName: "GVH5110_2EC8", rssi: -58, manufacturerData: { 1: "01 01 03 8e fe 64" } }; // 73.9 °F, 21 %
const H5110_B = { ...H5110_A, manufacturerData: { 1: "010103d28464" } }; // 77.0 °F, 50 %
const TGT = { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [20, 30], rhNight: [30, 50] };

(async () => {
  // ---- the pure parts ----
  const m0 = Math.floor(NOW / MIN);
  let h = G.addHist([], NOW, 73.94, 21.4);
  assert.deepStrictEqual(h, [[m0, 73.9, 21]], "a point: minutes, °F to a tenth, whole %");
  assert.strictEqual(G.addHist(h, NOW + 20 * MIN, 75, 30), null, "the same half hour adds nothing");
  h = G.addHist(h, NOW + 31 * MIN, 75, 30); assert.strictEqual(h.length, 2, "the next half hour adds one");
  assert.strictEqual(G.addHist(h, NOW + 90 * MIN, null, null), null, "no reading, no point");
  // 100 days of a point every 30 minutes → 90 days kept, hourly past 7 days, under the cap
  let big = [];
  for (let ms = NOW - 100 * 1440 * MIN; ms <= NOW; ms += 30 * MIN) big.push([Math.floor(ms / MIN), 80.1, 55]);
  big = G.thinHist(big, m0);
  assert.ok(big[0][0] >= m0 - 90 * 1440, "nothing older than 90 days");
  assert.ok(big.length <= 4300 && big.length > 2300 && big.length < 2400, `about 7 × 48 + 83 × 24 points, got ${big.length}`);
  const recent = big.filter((p) => p[0] >= m0 - 7 * 1440).length; assert.ok(recent >= 335 && recent <= 337, `every half hour this week: ${recent}`);
  const bytes = JSON.stringify(big).length;
  assert.ok(bytes < 60000, `90 days of points stay small in a backup: ${bytes} bytes`);
  // day / night by the animal's own hours (as Log It judges)
  assert.strictEqual(G.isNight(TGT, new Date("2026-12-24T06:30:00").getTime()), true);
  assert.strictEqual(G.isNight(TGT, new Date("2026-12-24T18:59:00").getTime()), false);
  assert.strictEqual(G.isNight({ dayStart: 9, dayEnd: 17, tDay: [80, 85] }, new Date("2026-12-24T08:00:00").getTime()), true);
  // a couple of points on one day: each as read (with its time); several days: a day and a night average per date
  const s1 = G.histSeries(h, TGT, "2026-09-25", "2026-12-24");
  assert.ok(s1.fine && s1.t.day.length === 2 && s1.t.day[1].x > s1.t.day[0].x && s1.t.night.length === 0, JSON.stringify(s1));
  const days = [];
  for (const d of ["2026-12-20", "2026-12-21", "2026-12-22"]) for (const [hh, tf] of [["10", 80], ["14", 84], ["23", 70]]) days.push([Math.floor(new Date(`${d}T${hh}:00:00`).getTime() / MIN), tf, 40]);
  const s2 = G.histSeries(days, TGT, "2026-09-25", "2026-12-24");
  assert.ok(!s2.fine, "three dates: daily");
  assert.deepStrictEqual(s2.t.day, [{ date: "2026-12-20", v: 82 }, { date: "2026-12-21", v: 82 }, { date: "2026-12-22", v: 82 }]);
  assert.deepStrictEqual(s2.t.night.map((p) => p.v), [70, 70, 70]);

  // ---- in the app ----
  const B = { adverts: [H5110_A], cb: null };
  const plugin = {
    initialize: async () => {}, isEnabled: async () => ({ value: true }),
    addListener: async (ev, cb) => { B.cb = cb; return { remove: async () => {} }; },
    requestLEScan: async () => { setTimeout(() => B.adverts.forEach((a) => B.cb(JSON.parse(JSON.stringify(a)))), 5); },
    stopLEScan: async () => {},
  };
  const t = await boot({}, NOW, (w) => { w.__goveeScanMs = 40; w.__goveeLoopMs = 120; w.__goveeSaveMs = 250; w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "web", Plugins: { BluetoothLe: plugin } }; });
  const { w, $, click, toast, addAnimal, setNow } = t;
  const db = () => w.__reptile.db, rec = () => JSON.parse(db().lists.animals.find((i) => i.summary === "Verde").description);
  const readings = () => db().lists.log.map((i) => JSON.parse(i.description)).filter((d) => d.type === "reading");
  await addAnimal("Verde");
  db().settings.pro = true;
  db().apply(w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes: { tgt: TGT, govee: { src: "ble", addr: ADDR, model: "H5110", name: "H5110 2EC8" } } }, NOW, { tz: -420 }));
  await db().save(); w.__reptile.refresh();
  const id = rec().id;
  const page = async (tab) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`); if (tab) await click(`[data-act="atab"][data-t="${tab}"]`); };
  const row = () => ($(".gvrow") ? $(".gvrow").textContent.replace(/\s+/g, " ") : "");

  // a reading arrives: one point, saved in a batch, never a History entry
  await page();
  await until(() => /73\.9°F/.test(row()), "the first reading");
  assert.ok(!rec().goveeHist, "not saved at once (batched)");
  await until(() => rec().goveeHist, "the batch saved", 3000);
  assert.deepStrictEqual(rec().goveeHist, [[m0, 73.9, 21]], JSON.stringify(rec().goveeHist));
  await sleep(400);
  assert.strictEqual(rec().goveeHist.length, 1, "the same half hour: still one point, however many adverts");
  assert.strictEqual(readings().length, 0, "History stays empty");

  // Growth: one point is no chart yet; a second (31 minutes on) draws both charts with the note
  await page("growth");
  assert.ok(!/Temperature/.test($(".apage").textContent), "one point: no chart");
  B.adverts = [H5110_B]; setNow(NOW + 31 * MIN);
  await page();
  await until(() => /77\.0°F/.test(row()), "the second reading");
  await page("growth");
  const g = () => $(".apage").textContent.replace(/\s+/g, " ");
  // (the 90-day charts: the hour-by-hour line above each one is test7300's)
  const d90 = ".apage .gsvg:not(.ghour)";
  assert.ok(/Temperature/.test(g()) && /Humidity/.test(g()) && $(d90), g());
  assert.ok(/2 day and 0 night readings/.test($(d90).getAttribute("aria-label")), $(d90).getAttribute("aria-label"));
  assert.ok(/📡 Includes your Govee sensor\. Bluetooth reads only while Corkbark is open near the sensor, so gaps mean the phone was away\./.test($(".card:not(.ghourc) .gvnote").textContent), $(".card:not(.ghourc) .gvnote").textContent);
  assert.ok(/^📡 Bluetooth reads only while Corkbark is open near the sensor, so gaps mean the phone was away\.$/.test($(".ghourc .gvnote").textContent), "the hourly line's Govee note: " + $(".ghourc .gvnote").textContent);
  // the app goes to the background: what is waiting is saved then
  w.__goveeSaveMs = 1e7;
  B.adverts = [H5110_A]; setNow(NOW + 62 * MIN);
  await page();
  await until(() => /73\.9°F/.test(row()), "the third reading");
  const before = rec().goveeHist.length;
  Object.defineProperty(w.document, "hidden", { configurable: true, get: () => true });
  w.document.dispatchEvent(new w.Event("visibilitychange"));
  await until(() => rec().goveeHist.length > before, "saved on pause");
  Object.defineProperty(w.document, "hidden", { configurable: true, get: () => false });
  w.document.dispatchEvent(new w.Event("visibilitychange"));
  assert.strictEqual(readings().length, 0, "still no History entries");

  // ---- 📥 Log It: the same reading twice in 10 minutes logs once ----
  await page();
  await until(() => $('.gvrow [data-act="gvlog"]'), "Log It");
  await click('.gvrow [data-act="gvlog"]'); await sleep(30);
  assert.strictEqual(toast(), "✅ Logged: Verde 73.9°F · 21%");
  await page();
  await click('.gvrow [data-act="gvlog"]'); await sleep(30);
  assert.strictEqual(toast(), "✅ Already Logged");
  await click('.gvrow [data-act="gvlog"]'); await sleep(30);
  assert.strictEqual(readings().length, 1, "one entry, not three");
  // the Overview's temperature tile: temperature first
  await page();
  assert.ok(/Last 73\.9°F · 21% Humidity/.test($(".apage").textContent.replace(/\s+/g, " ")), $(".apage").textContent.replace(/\s+/g, " ").slice(0, 600));
  // 11 minutes on, the same reading is a new entry
  setNow(NOW + 74 * MIN);
  B.adverts = [H5110_A];
  await page();
  await until(() => /Updated Just Now/.test(row()), "a fresh reading");
  await click('.gvrow [data-act="gvlog"]'); await sleep(30);
  assert.strictEqual(toast(), "✅ Logged: Verde 73.9°F · 21%");
  assert.strictEqual(readings().length, 2);

  // ---- the history outlives removing the sensor, and is in a backup ----
  const nHist = rec().goveeHist.length;
  db().apply(w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes: { govee: null } }, NOW + 75 * MIN, { tz: -420 })); await db().save(); w.__reptile.refresh();
  assert.strictEqual(rec().goveeHist.length, nHist);
  assert.ok(db().snapshot().includes('"goveeHist'), "the record (and its history) goes in backups");
  console.log("test6114 ok: Govee history on the record (batched, 30 min points, thinned), Growth charts draw it, Log It de-dupes, temp tile temp first");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
