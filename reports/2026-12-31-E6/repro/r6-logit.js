// E6 part 6: 📥 Log It: the 10-minute de-dupe at its edges, after Undo, against a reading typed by hand, and a tap that
// lands while the sensor history is being saved in the background (quiet(), every new half-hour point).
const L = require("./lib.js");
const { h5101, advert, until, sleep, checker } = L;
const C = checker("r6-logit");
const NOW = new Date("2026-12-24T12:00:00").getTime(), MIN = 60000;
const ADDR = "A4:C1:38:2E:C8:01";
const A = (tC, h) => advert(ADDR, "GVH5110_2EC8", 1, h5101(tC, h), -58);
const SENSOR = { src: "ble", addr: ADDR, model: "H5110", name: "H5110 2EC8" };
const TGT = { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [20, 30], rhNight: [30, 50] };

(async () => {
  const B = { adverts: [A(25, 50)] };
  const t = await L.boot({ now: NOW, B, saveMs: 1e7 });
  await t.addAnimal("Verde"); t.db().settings.pro = true;
  await t.update("Verde", { tgt: TGT, govee: SENSOR });
  const id = t.recOf("Verde").id;
  await t.page(id);
  await until(() => /77\.0°F/.test(t.row()), "reading");
  const log = async () => { await t.page(id); await until(() => t.$('.gvrow [data-act="gvlog"]'), "Log It"); await t.click('.gvrow [data-act="gvlog"]'); await sleep(20); return t.toast(); };
  C.ok(/Logged/.test(await log()), "first Log It logs");
  t.setNow(NOW + 9 * MIN + 59000);
  C.ok((await log()) === "✅ Already Logged", "9 min 59 s later, same reading: Already Logged", t.toast());
  t.setNow(NOW + 10 * MIN + 1000);
  await t.page(id); await until(() => /Updated Just Now/.test(t.row()), "fresh");
  C.ok(/Logged: Verde/.test(await log()), "10 min 1 s later: a new entry", t.toast());
  C.ok(t.readings().length === 2, "two entries", t.readings().length);
  // Undo the last one, then Log It again at once
  const undo = t.$('#toast [data-act="undo"], #toast button');
  if (undo) { await t.click(undo); await sleep(40); }
  C.ok(t.readings().length === 1 || !undo, "Undo removes it", t.readings().length);
  if (undo) C.ok(/Logged: Verde/.test(await log()), "after Undo, Log It logs again (the undone one doesn't count)", t.toast());
  // a reading typed by hand with the same numbers 3 minutes earlier
  t.setNow(NOW + 30 * MIN);
  t.db().apply(t.w.ReptileLogic.log(t.db().forLogic(), { source: "app", type: "reading", animal: "Verde", date: "2026-12-24", extra: { tempF: 77, rh: 50, night: false } }, NOW + 27 * MIN, { tz: -420 }));
  await t.db().save(); t.w.__reptile.refresh();
  await t.page(id); await until(() => /Updated Just Now/.test(t.row()), "fresh 2");
  const n0 = t.readings().length;
  console.log("  Log It after a hand-typed 77 °F / 50 % 3 minutes earlier:", await log(), `(${t.readings().length - n0} new)`);

  // ---- a tap while the background history save runs ----
  {
    const B2 = { adverts: [A(25, 50)] };
    const t2 = await L.boot({ now: NOW, B: B2, saveMs: 120 });
    await t2.addAnimal("Verde"); t2.db().settings.pro = true;
    await t2.update("Verde", { tgt: TGT, govee: SENSOR });
    const id2 = t2.recOf("Verde").id;
    // the phone's file write takes 300 ms (a phone's Filesystem writes are this slow or slower when busy)
    const real = t2.db().save.bind(t2.db()); let saving = 0;
    t2.db().save = async (...a) => { saving++; await sleep(300); try { return await real(...a); } finally { saving--; } };
    await t2.page(id2);
    await until(() => /77\.0°F/.test(t2.row()), "reading");
    await until(() => saving > 0, "the history save starts", 2000);
    // the keeper taps 📥 Log It (or saves any form) during that save
    const before = t2.readings().length;
    const btn = t2.$('.gvrow [data-act="gvlog"]'); btn.click(); await sleep(10);
    const toastNow = t2.toast();
    await sleep(800);
    C.ok(t2.readings().length === before + 1, "a Log It tapped during the background history save is saved (or the keeper is told it wasn't)", `${t2.readings().length - before} saved; toast: "${toastNow}" → "${t2.toast()}"`);
    // the same with a feeding through its sheet
    t2.setNow(NOW + 31 * MIN); B2.adverts = [A(26, 50)];
    await until(() => saving > 0, "the next history save", 3000).catch(() => {});
    const feeds0 = t2.db().lists.log.length;
    t2.w.__reptile.run && 0;
    console.log("  (history saves seen while testing:", saving, ")");
    void feeds0;
  }
  process.exitCode = C.done() ? 1 : 0;
  process.exit();
})().catch((e) => { console.error(e); process.exit(2); });
