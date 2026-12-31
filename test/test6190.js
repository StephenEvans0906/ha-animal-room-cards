// test6190: Corkbark's Overview temp tile is the way in to Add A Govee Sensor (Dec 31 2026: the Details tab's card was
// too hidden). With no reading and no sensor it is a button ("Tap To Add A Sensor") that opens the Add A Sensor sheet;
// once a sensor is on the animal it logs a Temp / RH reading again, as before.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const NOW = new Date("2026-12-24T12:00:00").getTime();
(async () => {
  const t = await boot({}, NOW, (w) => { w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "web", Plugins: {} }; });
  const { w, $, click, addAnimal } = t;
  const db = () => w.__reptile.db, rec = () => JSON.parse(db().lists.animals.find((i) => i.summary === "Verde").description);
  // free: the tile still logs a reading (no sales pitch on a tap)
  await addAnimal("Verde");
  const plan = w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes: { tgt: { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75] } } }, NOW, { tz: -420 });
  db().apply(plan); await db().save(); w.__reptile.refresh();
  const id = rec().id;
  await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`);
  const tile = () => $(`button.k-tile[data-act="gvadd"][data-id="${id}"]`);
  assert.ok(!tile() && $(`button.k-tile[data-act="log"][data-kind="reading"][data-id="${id}"]`), "free: the temp tile logs a reading");
  // Pro: the tile opens Add A Sensor
  db().settings.pro = true; await db().save(); w.__reptile.refresh();
  await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`);
  assert.ok(tile(), "the temp tile is a button");
  assert.ok(/Tap To Add A Sensor/.test(tile().textContent) && /Add A Govee Sensor/.test(tile().getAttribute("aria-label")), tile().outerHTML);
  await click(`button.k-tile[data-act="gvadd"][data-id="${id}"]`);
  await sleep(20);
  assert.ok(/Add A Sensor To Verde/.test($(".sheet").textContent), $(".sheet").textContent);
  // a sensor on the animal: the tile logs a reading again
  await click('[data-act="close"]');
  const r = rec(); r.govee = { src: "ble", addr: "A4:C1:38:2E:C8:01", model: "H5110", name: "Govee H5110" };
  const it = db().lists.animals.find((i) => i.summary === "Verde"); it.description = JSON.stringify(r); await db().save();
  w.__reptile.refresh(); await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`);
  assert.ok(!tile(), "no Add tile once a sensor is attached");
  assert.ok($(`button.k-tile[data-act="log"][data-kind="reading"][data-id="${id}"]`), "the temp tile logs a reading again");
  console.log("test6190 passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
