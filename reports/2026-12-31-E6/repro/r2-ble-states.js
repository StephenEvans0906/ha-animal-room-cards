// E6 part 2: Bluetooth states in the app, with the plugin's own error words (Android and iPhone): permission denied at
// Add Sensor, permission revoked / Bluetooth off while a sensor is on the animal (what the page row says, how often the
// plugin is asked to start again), Bluetooth off on iPhone, the sensor out of range, an advert with the error bit, a low
// battery, and two sensors with the same name in the pairing list.
const L = require("./lib.js");
const { h5101, h5075, advert, until, sleep, checker } = L;
const C = checker("r2-ble-states");
const NOW = new Date("2026-12-24T12:00:00").getTime(), MIN = 60000;
const ADDR = "A4:C1:38:2E:C8:01";
const TGT = { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [20, 30], rhNight: [30, 50] };
const A = (tC, h, batt = 100, err = false) => advert(ADDR, "GVH5110_2EC8", 1, h5101(tC, h, batt, err), -58);

async function withSensor(o) {
  const t = await L.boot({ now: NOW, ...o });
  await t.addAnimal("Verde");
  t.db().settings.pro = true;
  await t.update("Verde", { tgt: TGT, ...(o.noSensor ? {} : { govee: { src: "ble", addr: ADDR, model: "H5110", name: "H5110 2EC8" } }) });
  return { ...t, id: t.recOf("Verde").id };
}

(async () => {
  // ---- A. Add Sensor, permission refused: Android ("Permission denied.") and iPhone ("BLE permission denied") ----
  for (const [plat, msg] of [["android", "Permission denied."], ["ios", "BLE permission denied"]]) {
    const t = await withSensor({ noSensor: true, platform: plat, B: { initErr: msg } });
    await t.page(t.id, "details"); await t.click('[data-act="gvadd"]'); await t.click('.sheet [data-act="gvble"]');
    await until(() => /⚠️/.test(t.toast()), "toast");
    C.ok(true, `${plat}: permission refused at Add Sensor → toast`, t.toast());
    if (plat === "ios") C.ok(!/Nearby Devices/.test(t.toast()), "iPhone: the refusal names the iPhone's own setting (Bluetooth), not Android's \"Nearby Devices\"", t.toast());
    C.ok(!t.w.__reptile.ui.sheet, `${plat}: the scan sheet closes`);
  }
  // ---- B. Bluetooth off: Android (isEnabled false), iPhone (initialize rejects "BLE powered off") ----
  {
    const t = await withSensor({ noSensor: true, platform: "android", B: { enabled: false } });
    await t.page(t.id, "details"); await t.click('[data-act="gvadd"]'); await t.click('.sheet [data-act="gvble"]');
    await until(() => /⚠️/.test(t.toast()), "toast");
    C.ok(t.toast() === "⚠️ Turn On Bluetooth, Then Try Again", "Android, Bluetooth off at Add Sensor", t.toast());
  }
  for (const msg of ["BLE powered off", "Bluetooth not enabled."]) {
    const t = await withSensor({ noSensor: true, platform: "ios", B: { initErr: msg } });
    await t.page(t.id, "details"); await t.click('[data-act="gvadd"]'); await t.click('.sheet [data-act="gvble"]');
    await until(() => /⚠️/.test(t.toast()), "toast");
    C.ok(t.toast() === "⚠️ Turn On Bluetooth, Then Try Again", `the plugin rejecting initialize with "${msg}" says Turn On Bluetooth`, t.toast());
  }
  // ---- C. a sensor on the animal, permission refused (revoked: Android restarts the app, so initialize runs again) ----
  {
    const t = await withSensor({ platform: "android", B: { initErr: "Permission denied." } });
    await t.page(t.id);
    await sleep(800); // about 5 loops at the test's 150 ms loop (a minute each on a phone)
    const inits = t.B.calls.filter((c) => c[0] === "initialize").length;
    C.ok(inits <= 1, "permission refused: the page doesn't ask Bluetooth to start (a permission prompt on Android) once a minute", `${inits} initialize calls in ~5 loops`);
    C.ok(!/Listening For The Sensor/.test(t.row()), "permission refused: the row says Bluetooth isn't allowed, not \"Listening For The Sensor… Keep The Phone Near The Sensor\"", t.row());
    await t.click('.gvrow [data-act="gvrefresh"]'); await until(() => /⚠️/.test(t.toast()), "refresh toast");
    C.ok(/Allow Nearby Devices/.test(t.toast()), "Refresh says why", t.toast());
    await sleep(100);
    C.ok(!/Listening For The Sensor/.test(t.row()), "…and after Refresh said why, the row still says Listening", t.row());
  }
  // ---- D. readings flowing, then Bluetooth turned off: the row after 11 minutes ----
  {
    const t = await withSensor({ platform: "android", B: { adverts: [A(25, 50)] } });
    await t.page(t.id);
    await until(() => /77\.0°F/.test(t.row()), "first reading");
    t.B.enabled = false; t.B.adverts = [];
    t.setNow(NOW + 11 * MIN); await sleep(400); await t.page(t.id);
    C.ok(!/Is The Phone Near It/.test(t.row()), "Bluetooth off: the row says Bluetooth is off, not \"Sensor Not Heard Lately: Is The Phone Near It?\"", t.row());
    await t.click('.gvrow [data-act="gvrefresh"]'); await until(() => /⚠️/.test(t.toast()), "refresh toast");
    C.ok(t.toast() === "⚠️ Turn On Bluetooth, Then Try Again", "Refresh says Bluetooth is off", t.toast());
  }
  // ---- E. out of range: no adverts at all; then far, then gone ----
  {
    const t = await withSensor({ platform: "android", B: { adverts: [] } });
    await t.page(t.id); await sleep(500);
    C.ok(/Listening For The Sensor…/.test(t.row()) && /Keep The Phone Near The Sensor/.test(t.row()), "never heard: Listening… Keep The Phone Near The Sensor", t.row());
    C.ok(!t.$('.gvrow [data-act="gvlog"]'), "never heard: no Log It");
    t.B.adverts = [A(25, 50)]; await until(() => /77\.0°F/.test(t.row()), "heard");
    t.B.adverts = [];
    t.setNow(NOW + 9 * MIN); await t.page(t.id);
    C.ok(/Updated 9 Min Ago/.test(t.row()) && !/Not Heard/.test(t.row()), "9 minutes: still judged, Updated 9 Min Ago", t.row());
    t.setNow(NOW + 10 * MIN + 1000); await t.page(t.id);
    C.ok(/Sensor Not Heard Lately/.test(t.row()) && t.$(".gvrow").classList.contains("s-soon"), "past 10 minutes: Not Heard Lately, no judgement color", t.row());
    // Log It on a reading 5 hours old (the app stayed open in the background overnight / the phone left the room)
    t.setNow(NOW + 7.5 * 60 * MIN); await t.page(t.id); // 7:30 pm: night by the animal's hours; the reading was taken at noon
    C.ok(/Updated 7 Hours Ago/.test(t.row()), "7.5 h later the row says 7 Hours Ago", t.row());
    const btn = t.$('.gvrow [data-act="gvlog"]');
    C.ok(!btn, "a reading 7 hours old: no 📥 Log It (it would be saved as a reading now)", btn ? "Log It shown" : "");
    if (btn) {
      await t.click(btn);
      const e = t.readings().slice(-1)[0];
      C.ok(e && e.night === false, "…and Log It saves the noon reading as a NIGHT reading of today", JSON.stringify(e && { date: e.date, night: e.night, tempF: e.tempF, rh: e.rh, ts: new Date(+e.ts).toString().slice(0, 24) }));
    }
  }
  // ---- F. the error bit and a low battery ----
  {
    const t = await withSensor({ platform: "android", B: { adverts: [A(25, 50, 12)] } });
    await t.page(t.id);
    await until(() => /77\.0°F/.test(t.row()), "reading");
    C.ok(/🔋 Battery 12%/.test(t.row()), "battery 12 %: said on the row", t.row());
    t.B.adverts = [A(25, 50, 12, true)]; t.setNow(NOW + 2 * MIN);
    await until(() => !/77\.0°F/.test(t.row()), "error advert", 2000).catch(() => {});
    C.ok(!/Couldn't Reach Govee/.test(t.row()), "a Bluetooth sensor's error bit isn't called \"Couldn't Reach Govee\"", t.row());
    C.ok(/77\.0°F/.test(t.row()), "one error advert keeps the last good reading on the row", t.row());
  }
  // ---- G. two sensors with the same name in the pairing list ----
  {
    const s1 = advert("A4:C1:38:00:00:01", "GVH5075_DBF8", 0xec88, h5075(25, 50), -80), s2 = advert("A4:C1:38:00:00:02", "GVH5075_DBF8", 0xec88, h5075(25.1, 50), -60);
    const t = await withSensor({ noSensor: true, platform: "android", B: { adverts: [s1, s2] } });
    await t.page(t.id, "details"); await t.click('[data-act="gvadd"]'); await t.click('.sheet [data-act="gvble"]');
    await until(() => t.$$("#gvlist .k-row").length === 2, "two rows");
    const rows = t.$$("#gvlist .k-row").map((r) => r.textContent.replace(/\s+/g, " "));
    C.ok(rows.length === 2, "both listed (by address), nearest first", rows);
    C.ok(rows[0] !== rows[1], "the two rows can be told apart", rows);
    await t.click(t.$$("#gvlist .k-row")[1]); await sleep(40);
    C.ok(t.recOf("Verde").govee.addr === "A4:C1:38:00:00:01", "the one tapped is the one saved", t.recOf("Verde").govee);
  }
  process.exitCode = C.done() ? 1 : 0;
  process.exit();
})().catch((e) => { console.error(e); process.exit(2); });
