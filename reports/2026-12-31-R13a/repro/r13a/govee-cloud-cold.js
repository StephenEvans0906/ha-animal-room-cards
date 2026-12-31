// R13a: Corkbark Govee Cloud after the E6 fixes (commit 5c304b35). Uses E6's harness (../e6/repro/lib.js: a pretend Govee
// server, no network). Checks: (1) a Fahrenheit sensor reading under 50 °F with no unit in Govee's device list (a cold
// room, a brumation fridge, a heater that died) is shown as what it read, not turned into °C → °F; (2) the same with the
// unit named ("unit.temperature.fahrenheit"); (3) 160 °F: the row doesn't say In Range with the temperature hidden;
// (4) Cloud points reach the chart (history save timer shortened through the app's own __goveeSaveMs test hook).
// Run: REPO=<checkout> node govee-cloud-cold.js   (works on 9be7746 and main)
const L = require("../e6/repro/lib.js");
const { until, sleep, checker } = L;
const C = checker("govee-cloud-cold");
const NOW = new Date("2026-12-24T12:00:00").getTime(), MIN = 60000;
const KEY = "a1b2c3d4-govee-key-R13a";
const TGT = { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [40, 60], rhNight: [50, 70] };
const BRUM = { dayStart: 7, dayEnd: 19, tDay: [45, 55], tNight: [45, 55], rhDay: [40, 70], rhNight: [40, 70] };
const dev = (sku, device, name, tParams) => ({ sku, device, deviceName: name, type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature", ...(tParams ? { parameters: tParams } : {}) }, { instance: "sensorHumidity" }] });
async function setup(o = {}) {
  const S = { key: KEY, devices: o.devices || [dev("H5179", "D1", "Gecko Tank")], state: o.state };
  const t = await L.boot({ now: NOW, native: true, S, SS: {}, appPlugin: true });
  await t.addAnimal("Verde"); t.db().settings.pro = true; await t.update("Verde", { tgt: o.tgt || TGT });
  return { ...t, id: t.recOf("Verde").id };
}
async function pair(t) {
  await t.page(t.id, "details"); await t.click('[data-act="gvadd"]'); await t.click('.sheet [data-act="gvcloud"]'); await sleep(30);
  if (t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind === "gvkey") { t.fill("gv_key", KEY); await t.click('.sheet [data-act="save"]'); }
  await until(() => t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind === "gvlist", "list");
  await t.click('.sheet [data-act="gvcpick"][data-i="0"]'); await sleep(60);
}
(async () => {
  setTimeout(() => { console.log("HARD TIMEOUT"); process.exit(3); }, 240000);
  for (const [label, tf, tgt, params] of [
    ["no unit in Govee's list, 45 °F (a brumation fridge)", 45, BRUM, null],
    ["no unit in Govee's list, 28 °F (a heater died)", 28, TGT, null],
    ["unit named Fahrenheit, 28 °F", 28, TGT, { unit: "unit.temperature.fahrenheit" }],
  ]) {
    const t = await setup({ state: { D1: { t: tf, h: 55 } }, tgt, devices: [dev("H5179", "D1", "Gecko Tank", params)] });
    await pair(t); await t.page(t.id); await sleep(200);
    C.ok(new RegExp(`${tf}\\.0°F`).test(t.row()), `${label}: the row shows ${tf}.0°F`, t.row());
    await t.click('.gvrow [data-act="gvlog"]'); await sleep(60);
    const e = t.db().lists.log.map((x) => JSON.parse(x.description)).filter((x) => x.type === "reading").pop();
    C.ok(e && e.tempF === tf, `${label}: Log It saves ${tf} °F`, JSON.stringify(e && { tempF: e.tempF }) + " · " + t.toast());
  }
  {
    // a sensor paired on an older build (9be7746 and every store build saved only `celsius`, never `fahrenheit`), Govee's
    // list naming Fahrenheit: the record as an older build left it, then main reads it
    const t = await setup({ state: { D1: { t: 28, h: 55 } }, devices: [dev("H5179", "D1", "Gecko Tank", { unit: "unit.temperature.fahrenheit" })] });
    await pair(t); const g = { ...t.recOf("Verde").govee }; delete g.fahrenheit; await t.update("Verde", { govee: g });
    t.w.__reptile.refresh && t.w.__reptile.refresh(); await t.page(t.id, "details"); await t.page(t.id); t.setNow(NOW + 6 * MIN); await sleep(500);
    C.ok(/28\.0°F/.test(t.row()), "paired on an older build (no fahrenheit flag), Govee names Fahrenheit, 28 °F: the row shows 28.0°F", `record ${JSON.stringify(g)} · row ${t.row()}`);
  }
  {
    const t = await setup({ state: { D1: { t: 160, h: 50 } } });
    await pair(t); await t.page(t.id); await sleep(200);
    C.ok(/160\.0°F|Sensor Error|Too Hot/.test(t.row()) || !/In Range/.test(t.row()), "160 °F: the row doesn't say In Range with the temperature left out", t.row());
  }
  {
    const t = await setup({ state: { D1: { t: 84.2, h: 41 } } });
    t.w.__goveeSaveMs = 50;
    await pair(t); await t.page(t.id); await until(() => /84\.2°F/.test(t.row()), "first reading");
    for (let k = 1; k <= 7; k++) { t.S.state.D1 = { t: 84 + k / 10, h: 45 }; t.setNow(NOW + k * 31 * MIN); await sleep(400); }
    const hist = t.recOf("Verde").goveeHist || [];
    C.ok(hist.length >= 2, "Cloud: 3.5 hours with the page open (save timer 50 ms) keeps chart points", `${hist.length} points; row ${t.row()}`);
  }
  process.exitCode = C.done() ? 1 : 0; process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
