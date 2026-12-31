// E6 part 8: Govee Cloud with two sensors of the same name (two "Gecko Tank" H5179s on one account): can the keeper
// tell them apart in Pick Your Sensor, and does each animal read its own?
const L = require("./lib.js");
const { until, sleep, checker } = L;
const C = checker("r8-cloud-same-name");
const NOW = new Date("2026-12-24T12:00:00").getTime();
const KEY = "k-e6-same-name";
const dev = (device) => ({ sku: "H5179", device, deviceName: "Gecko Tank", type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature" }, { instance: "sensorHumidity" }] });
(async () => {
  const S = { key: KEY, devices: [dev("AA:01"), dev("AA:02")], state: { "AA:01": { t: 80, h: 40 }, "AA:02": { t: 90, h: 60 } } };
  const t = await L.boot({ now: NOW, native: true, S, SS: {} });
  for (const n of ["Verde", "Rojo"]) { await t.addAnimal(n); }
  t.db().settings.pro = true; await t.db().save(); t.w.__reptile.refresh();
  const pick = async (name, i) => {
    const id = t.recOf(name).id;
    await t.page(id, "details"); await t.click('[data-act="gvadd"]'); await t.click('.sheet [data-act="gvcloud"]'); await sleep(30);
    if (t.w.__reptile.ui.sheet.kind === "gvkey") { t.fill("gv_key", KEY); await t.click('.sheet [data-act="save"]'); }
    await until(() => t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind === "gvlist", "list");
    const rows = t.$$('.sheet [data-act="gvcpick"]').map((b) => b.textContent.replace(/\s+/g, " "));
    await t.click(`.sheet [data-act="gvcpick"][data-i="${i}"]`); await sleep(60);
    return rows;
  };
  const rows = await pick("Verde", 0); await pick("Rojo", 1);
  C.ok(rows.length === 2 && rows[0] !== rows[1], "Pick Your Sensor: two sensors with the same name can be told apart", rows);
  await t.page(t.recOf("Verde").id); await until(() => /°F/.test(t.row()), "Verde");
  const rv = t.row();
  await t.page(t.recOf("Rojo").id); await until(() => /°F/.test(t.row()), "Rojo");
  const rr = t.row();
  C.ok(/80\.0°F/.test(rv) && /90\.0°F/.test(rr), "each animal reads its own device (by Govee's device id)", [rv, rr]);
  process.exitCode = C.done() ? 1 : 0; process.exit();
})().catch((e) => { console.error(e); process.exit(2); });
