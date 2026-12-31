// E6 part 4: Govee Cloud with a pretend Govee server: does the page read every 5 minutes while it is open? °C sensors
// (with and without the unit in Govee's device list), an offline sensor, no reading, bad values, rate limits, and where
// the API key ends up when the phone's encrypted store works, when it fails to save, and when it can't be read (a new
// phone): app data, backups (file / Automatic / Cloud Backup all use exportBackup), Hand Over, plain storage.
const L = require("./lib.js");
const { until, sleep, checker } = L;
const C = checker("r4-cloud");
const NOW = new Date("2026-12-24T12:00:00").getTime(), MIN = 60000;
const KEY = "a1b2c3d4-govee-key-E6";
const TGT = { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [40, 60], rhNight: [50, 70] };
const dev = (sku, device, name, extra = {}) => ({ sku, device, deviceName: name, type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature", ...(extra.tParams ? { parameters: extra.tParams } : {}) }, { instance: "sensorHumidity" }] });

async function setup(o = {}) {
  const S = { key: KEY, devices: o.devices || [dev("H5179", "D1", "Gecko Tank")], state: o.state || { D1: { t: 84.2, h: { currentHumidity: 41 } } } };
  const SS = o.SS || {};
  const t = await L.boot({ now: NOW, native: true, S, SS, appPlugin: true });
  await t.addAnimal("Verde"); t.db().settings.pro = true; await t.update("Verde", { tgt: TGT });
  const id = t.recOf("Verde").id;
  return { ...t, id };
}
async function pair(t, i = 0) {
  await t.page(t.id, "details"); await t.click('[data-act="gvadd"]'); await t.click('.sheet [data-act="gvcloud"]'); await sleep(30);
  if (t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind === "gvkey") { t.fill("gv_key", KEY); await t.click('.sheet [data-act="save"]'); }
  await until(() => t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind === "gvlist", "list");
  await t.click(`.sheet [data-act="gvcpick"][data-i="${i}"]`); await sleep(60);
}
const states = (t) => t.S.calls.filter((c) => /device\/state/.test(c.url)).length;

(async () => {
  // ---- every 5 minutes while the page is open (no taps) ----
  {
    const t = await setup();
    await pair(t); await t.page(t.id);
    await until(() => /84\.2°F/.test(t.row()), "first reading");
    const n0 = states(t);
    t.S.state.D1 = { t: 90.5, h: 45 };
    for (const k of [6, 12, 18]) { t.setNow(NOW + k * MIN); await sleep(300); }
    C.ok(states(t) > n0, "the animal page sitting open 18 minutes reads Govee Cloud again (AGENTS.md / rgovee.js: every 5 min while the page is open)", `${states(t) - n0} new reads; row: ${t.row()}`);
    C.ok(/90\.5°F/.test(t.row()), "…and the row shows the new reading", t.row());
    t.setNow(NOW + 3 * 60 * MIN + MIN); await sleep(300);
    C.ok(true, "3 hours on with no tap, the row still says", t.row());
    const hist = t.recOf("Verde").goveeHist || [];
    C.ok(hist.length >= 2, "the chart got a point each half hour the page was open", `${hist.length} points in 3 h`);
  }
  // ---- °C sensors ----
  for (const [label, tParams, sent, expectF] of [
    ["unit in the list (\"unit.temperature.celsius\")", { unit: "unit.temperature.celsius" }, 26.5, 79.7],
    ["no unit in the list, Govee sends Fahrenheit", null, 79.7, 79.7],
    ["no unit in the list, Govee sends Celsius (a °C account?)", null, 26.5, 79.7],
  ]) {
    const t = await setup({ devices: [dev("H5179", "D1", "Gecko Tank", { tParams })], state: { D1: { t: sent, h: 50 } } });
    await pair(t); await t.page(t.id);
    await until(() => /°F/.test(t.row()), "reading");
    C.ok(new RegExp(`${String(expectF).replace(".", "\\.")}°F`).test(t.row()), `°C sensor, ${label}: ${sent} → ${expectF}°F`, t.row());
  }
  // ---- offline, no reading, bad values, rate limit ----
  {
    const t = await setup({ state: { D1: { t: 84, h: 41, online: false } } });
    await pair(t); await t.page(t.id); await sleep(150);
    C.ok(/Sensor Not Reporting/.test(t.row()), "offline at Govee: Sensor Not Reporting", t.row());
    C.ok(!(t.recOf("Verde").goveeHist || []).length, "offline: no chart point");
  }
  {
    const t = await setup({ state: { D1: { t: undefined, h: undefined } } });
    await pair(t); await t.page(t.id); await sleep(150);
    C.ok(/The Sensor Sent No Reading/.test(t.row()), "online but no values: The Sensor Sent No Reading", t.row());
  }
  {
    const t = await setup({ state: { D1: { t: 250, h: 140 } } });
    await pair(t); await t.page(t.id); await sleep(150);
    C.ok(/The Sensor Sent No Reading/.test(t.row()), "250 °F / 140 %: dropped", t.row());
  }
  {
    const t = await setup({ state: { D1: { t: 140, h: 100 } } });
    await pair(t); await t.page(t.id); await sleep(150);
    C.ok(/140\.0°F/.test(t.row()) && /100%/.test(t.row()) && /Too Hot/.test(t.row()), "140 °F / 100 %: shown and judged", t.row());
    await t.click('.gvrow [data-act="gvlog"]');
    C.ok(/Logged/.test(t.toast()), "140 °F Log It", t.toast());
  }
  {
    const t = await setup({ state: { D1: { t: 160, h: 50 } } });
    await pair(t); await t.page(t.id); await sleep(150);
    C.ok(/160\.0°F/.test(t.row()), "160 °F (a probe on a basking spot) is shown", t.row());
    await t.click('.gvrow [data-act="gvlog"]');
    C.ok(/Logged/.test(t.toast()), "…and 📥 Log It saves what the row shows", t.toast());
  }
  {
    const t = await setup({ state: { D1: { t: 28, h: 0 } } });
    await pair(t); await t.page(t.id); await sleep(150);
    C.ok(/28\.0°F/.test(t.row()) && /💧 0%/.test(t.row()) && /Too Cold/.test(t.row()) && /Too Dry/.test(t.row()), "28 °F / 0 %: shown as 0 %, judged", t.row());
  }
  // ---- the key: the encrypted store works ----
  {
    const SS = {};
    const t = await setup({ SS });
    await pair(t);
    C.ok(SS.data["corkbark.govee.key"] === KEY && !Object.values(t.dump()).some((v) => String(v).includes(KEY)), "the key is in the encrypted store only, not the app's plain storage");
    const bk = await t.db().exportBackup(new Date(NOW));
    C.ok(!bk.includes(KEY), "not in a backup file (Automatic Backup and Cloud Backup make the same file)");
    const it = t.db().lists.animals.find((x) => x.summary === "Verde");
    const ho = t.w.CorkbarkImport.makeHandover(it, t.db().lists.log, { names: {}, appName: "Corkbark" });
    C.ok(!ho.includes(KEY) && !/"govee/.test(ho), "Hand Over carries neither the key nor the sensor (an address on the seller's phone)", /"govee/.test(ho) ? "has govee" : "");
    C.ok(!JSON.stringify(t.db().lists).includes(KEY), "not in any list (what a sync sends)");
    C.ok(t.S.calls.every((c) => c.url.startsWith("https://openapi.api.govee.com/") && !/Verde/.test(JSON.stringify(c))), "only Govee's API is called, with no animal name");
  }
  // ---- the encrypted store fails to save (a phone whose keystore misbehaves) ----
  {
    const SS = { setErr: "Keystore operation failed" };
    const t = await setup({ SS });
    await pair(t);
    const plain = Object.entries(t.dump()).filter(([k, v]) => String(v).includes(KEY)).map(([k]) => k);
    C.ok(!plain.length, "the encrypted store failed: the key is NOT then kept in plain storage, or the keeper is told", `kept in plain localStorage under ${JSON.stringify(plain)}; toast: ${t.toast()}`);
  }
  // ---- a new phone: the encrypted store has the old phone's item but can't read it ----
  {
    const SS = { getErr: "javax.crypto.AEADBadTagException", data: { "corkbark.govee.key": "ciphertext" } };
    const t = await setup({ SS });
    await t.page(t.id, "details"); await t.click('[data-act="gvadd"]'); await t.click('.sheet [data-act="gvcloud"]'); await sleep(40);
    C.ok(t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind === "gvkey", "a key the phone can't read: asks for it again", t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind);
  }
  process.exitCode = C.done() ? 1 : 0;
  process.exit();
})().catch((e) => { console.error(e); process.exit(2); });
