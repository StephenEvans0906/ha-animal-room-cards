// Corkbark Pro live readings from a Govee sensor on the Animals list, Today and the Growth charts (test7101), in a build
// with no Home Assistant link at all (as a store build: no link.js): the row shows the reading colored by its status and
// says it came from Govee; Today's Off Target Now names the animal and what is off, and a tap opens it; back in range it
// is gone; a reading gone old says Sensor Not Reporting on the list, never In Range, and leaves Today; under the charts,
// the Low, High and % of readings in the target band. Free (Pro off): none of it, and no empty line.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const until = async (fn, what, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(15); } };
const NOW = new Date("2026-12-24T12:00:00").getTime(), MIN = 60000;
const ADDR = "A4:C1:38:2E:C8:01";
const H5110_A = { device: { deviceId: ADDR, name: "GVH5110_2EC8" }, localName: "GVH5110_2EC8", rssi: -58, manufacturerData: { 1: "01 01 03 8e fe 64" } }; // 73.9 °F, 21 %
const H5110_B = { ...H5110_A, manufacturerData: { 1: "010103d28464" } }; // 77.0 °F, 50 %
const TGT = { dayStart: 7, dayEnd: 19, tDay: [76, 88], tNight: [68, 75], rhDay: [40, 60], rhNight: [40, 60] };

(async () => {
  const B = { adverts: [H5110_A], cb: null };
  const plugin = {
    initialize: async () => {}, isEnabled: async () => ({ value: true }),
    addListener: async (ev, cb) => { B.cb = cb; return { remove: async () => {} }; },
    requestLEScan: async () => { setTimeout(() => B.adverts.forEach((a) => B.cb(JSON.parse(JSON.stringify(a)))), 5); },
    stopLEScan: async () => {},
  };
  const t = await boot({}, NOW, (w) => { w.__noLinkFile = true; w.__goveeScanMs = 40; w.__goveeLoopMs = 120; w.__goveeSaveMs = 100; w.__goveeTickMs = 100; w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "web", Plugins: { BluetoothLe: plugin } }; });
  const { w, $, click, addAnimal, setNow } = t;
  assert.ok(!w.CorkbarkLive && !w.CorkbarkLink, "no link in this build");
  const db = () => w.__reptile.db, rec = (n) => JSON.parse(db().lists.animals.find((i) => i.summary === n).description);
  await addAnimal("Verde"); await addAnimal("Gus");
  db().settings.pro = true;
  db().apply(w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes: { tgt: TGT, govee: { src: "ble", addr: ADDR, model: "H5110", name: "H5110 2EC8" } } }, NOW, { tz: -420 }));
  await db().save(); w.__reptile.refresh();
  const id = rec("Verde").id, gid = rec("Gus").id;
  const tab = async (k) => { if (w.__reptile.ui.animal) await click('[data-act="back"]').catch(() => {}); await click(`[data-act="tab"][data-t="${k}"]`); };
  const line = () => { const el = $(`[data-clim="${id}"]`); return el ? el.textContent.replace(/\s+/g, " ").trim() : null; };

  // ---- the list: the reading, colored, with its source; Gus (no sensor) has no line ----
  await tab("animals");
  await until(() => /73\.9°F/.test(line() || ""), "the list's reading", 4000);
  assert.strictEqual(line(), "🌡️ 73.9°F · 💧 21% · A Bit Cool · Too Dry · Govee Bluetooth");
  assert.ok($(`[data-clim="${id}"] b.late`) && $(`[data-clim="${id}"] span.warn`), "the colors: too dry clearly off, the temperature a bit");
  assert.ok($(`[data-clim="${id}"]`).closest('[data-act="animal"]'), "inside the animal's row (the row's tap opens it)");
  assert.ok(!$(`[data-clim="${gid}"]`), "an animal with no sensor: no line");

  // ---- Today: Off Target Now, first; a tap opens Verde ----
  await tab("today");
  const today = () => ($("#tclim") ? $("#tclim").textContent.replace(/\s+/g, " ").trim() : "");
  assert.ok(/Off Target Now/.test(today()) && /Verde/.test(today()) && /A Bit Cool · 73\.9°F \(Target \d+–\d+°F\) · Too Dry · 21% \(Target \d+–\d+%\)/.test(today()), today());
  assert.ok($("main .sect").closest("#tclim"), "the card is at the top of Today: its heading is the first");
  await click('#tclim [data-act="animal"]');
  assert.strictEqual(w.__reptile.ui.animal, id, "the tap opens the animal");

  // ---- back in range: gone from Today, In Range on the list ----
  B.adverts = [H5110_B]; setNow(NOW + 31 * MIN);
  await until(() => /77\.0°F/.test($(".gvrow") ? $(".gvrow").textContent : ""), "the second reading", 4000);
  await tab("today");
  assert.strictEqual(today(), "", "all in range: nothing shown");
  await tab("animals");
  assert.strictEqual(line(), "🌡️ 77.0°F · 💧 50% · In Range · Govee Bluetooth");

  // ---- the charts: Low, High and % in the band (two half-hour points) ----
  await until(() => (rec("Verde").goveeHist || []).length === 2, "two points saved", 3000);
  await click(`[data-act="animal"][data-id="${id}"]`); await click('[data-act="atab"][data-t="growth"]');
  const stats = [...w.document.querySelectorAll(".ghourc .gstat")] /* (the one chart for each, Last 24 Hours: test7300) */.map((x) => x.textContent);
  assert.deepStrictEqual(stats, ["Low 73.9°F · High 77.0°F · 50% Of Readings In The Target Band · Govee", "Low 21% · High 50% · 50% Of Readings In The Target Band · Govee"], stats.join(" | "));

  // ---- old: Sensor Not Reporting on the list, never In Range; not on Today ----
  B.adverts = []; setNow(NOW + 31 * MIN + 11 * MIN);
  await tab("animals");
  await until(() => /Sensor Not Reporting/.test(line() || ""), "the old reading said", 3000);
  assert.ok(!/In Range/.test(line()), line());
  // (a reading shown off target, then gone old while the screen is open: drawn again in place, off Today)
  B.adverts = [H5110_A]; setNow(NOW + 70 * MIN);
  await tab("today");
  await until(() => /Verde/.test(today()), "off target again", 3000);
  B.adverts = []; setNow(NOW + 90 * MIN);
  await until(() => today() === "", "gone old: off Today without a tap", 3000);

  // ---- Free: nothing at all ----
  db().settings.pro = false; await db().save(); w.__reptile.refresh();
  await tab("animals");
  assert.ok(!$("[data-clim]"), "Free: no reading line");
  await tab("today");
  assert.ok(!$("#tclim"), "Free: no Off Target Now, no holder");
  await click(`[data-act="tab"][data-t="animals"]`); await click(`[data-act="animal"][data-id="${id}"]`); await click('[data-act="atab"][data-t="growth"]');
  assert.ok(!$(".gstat"), "Free: no chart stats");
  console.log("test7101 ok: Govee readings on the list, Today's Off Target Now and under the charts; Pro only");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
