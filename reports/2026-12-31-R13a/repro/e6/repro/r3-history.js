// E6 part 3: the sensor history (goveeHist) in the app: does Corkbark listen from a cold start (before an animal page is
// opened)? The 30-minute point rule at the edges, saving at most every 5 minutes and on pause, a save that finds the app
// busy, a reading stamped in the future (a phone clock that was wrong), two animals on one sensor, a Pro that lapsed.
const L = require("./lib.js");
const { G, h5101, advert, until, sleep, checker } = L;
const C = checker("r3-history");
const NOW = new Date("2026-12-24T12:00:00").getTime(), MIN = 60000;
const ADDR = "A4:C1:38:2E:C8:01";
const TGT = { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [20, 30], rhNight: [30, 50] };
const A = (tC, h) => advert(ADDR, "GVH5110_2EC8", 1, h5101(tC, h), -58);
const SENSOR = { src: "ble", addr: ADDR, model: "H5110", name: "H5110 2EC8" };

(async () => {
  // ---- pure: the 30-minute rule ----
  const m = (hh, mm) => Math.floor(new Date(`2026-12-24T${hh}:${mm}:00`).getTime() / MIN);
  let h = G.addHist([], new Date("2026-12-24T12:29:59").getTime(), 80, 50);
  C.ok(G.addHist(h, new Date("2026-12-24T12:30:00").getTime(), 81, 51) !== null, "12:29:59 then 12:30:00: a new half hour, a new point (clock-aligned half hours)");
  h = G.addHist([], new Date("2026-12-24T12:00:00").getTime(), 80, 50);
  C.ok(G.addHist(h, new Date("2026-12-24T12:29:00").getTime(), 81, 51) === null, "12:00 then 12:29: one point");
  // only temperature, only humidity
  C.ok(JSON.stringify(G.addHist([], NOW, 80.04, null)) === JSON.stringify([[Math.floor(NOW / MIN), 80, null]]), "temperature alone is a point", G.addHist([], NOW, 80.04, null));
  C.ok(JSON.stringify(G.addHist([], NOW, null, 99.5)) === JSON.stringify([[Math.floor(NOW / MIN), null, 100]]), "humidity alone is a point (whole %)", G.addHist([], NOW, null, 99.5));
  // a point from the future (a phone clock that was a day ahead, then corrected): does recording go on?
  const fut = [[Math.floor((NOW + 1440 * MIN) / MIN), 80, 50]];
  const after = G.addHist(fut, NOW, 81, 51);
  C.ok(after !== null, "a stray point a day ahead doesn't stop new points being kept", after);
  let stalled = 0; let hh = fut;
  for (let k = 1; k <= 48; k++) { const x = G.addHist(hh, NOW + k * 30 * MIN, 80, 50); if (x === null) stalled++; else hh = x; }
  C.ok(stalled === 0, "…for the next 24 hours of half hours", `${stalled} of 48 half hours dropped`);

  // ---- in the app: a cold start with a sensor on the animal ----
  const t1 = await L.boot({ now: NOW, B: { adverts: [A(25, 50)] } });
  await t1.addAnimal("Verde"); t1.db().settings.pro = true;
  await t1.update("Verde", { tgt: TGT, govee: SENSOR });
  const store = t1.dump();
  const B = { adverts: [A(25, 50)] };
  const t = await L.boot({ now: NOW + 60 * MIN, store, B, saveMs: 200, appPlugin: true });
  const id = t.recOf("Verde").id;
  await sleep(700);
  const scans0 = B.calls.filter((c) => c[0] === "requestLEScan").length;
  C.ok(scans0 > 0, "cold start on the Today tab (no animal page opened): Corkbark listens (the note says it reads while the app is open)", `${scans0} scans in ~4 loops`);
  C.ok(!!t.recOf("Verde").goveeHist, "…and keeps points for the chart", t.recOf("Verde").goveeHist || "no goveeHist");
  // after a background / foreground it does listen
  Object.defineProperty(t.w.document, "hidden", { configurable: true, get: () => true }); t.w.document.dispatchEvent(new t.w.Event("visibilitychange"));
  Object.defineProperty(t.w.document, "hidden", { configurable: true, get: () => false }); t.w.document.dispatchEvent(new t.w.Event("visibilitychange"));
  await sleep(500);
  const scans1 = B.calls.filter((c) => c[0] === "requestLEScan").length;
  C.ok(scans1 > scans0, "after going to the background and back it listens (without opening the page)", `${scans1 - scans0} scans`);
  await until(() => t.recOf("Verde").goveeHist, "saved", 2000).catch(() => {});
  C.ok(!!t.recOf("Verde").goveeHist, "…and saves", t.recOf("Verde").goveeHist);

  // ---- saves: at most every 5 minutes (test: 200 ms), and how many saves a day of listening makes ----
  {
    const B2 = { adverts: [A(25, 50)] };
    const t2 = await L.boot({ now: NOW, B: B2, saveMs: 200 });
    await t2.addAnimal("Verde"); t2.db().settings.pro = true;
    await t2.update("Verde", { tgt: TGT, govee: SENSOR });
    let saves = 0; const orig = t2.db().save.bind(t2.db()); t2.db().save = async (...a) => { saves++; return orig(...a); };
    await t2.page(t2.recOf("Verde").id);
    await until(() => /77\.0°F/.test(t2.row()), "reading");
    // 10 half hours pass in 10 steps
    for (let k = 1; k <= 10; k++) { t2.setNow(NOW + k * 30 * MIN); await sleep(260); }
    const hist = t2.recOf("Verde").goveeHist || [];
    C.ok(hist.length >= 10, "10 half hours heard → 10+ points saved", hist.length);
    C.ok(saves <= 12, "saves: about one per new point (never one per advertisement)", `${saves} saves`);
    // the save finds the app busy (a keeper's save running): tried again, nothing lost
    let realRun = t2.w.__reptile.db; // (busy is internal: make quiet() see it by holding a save open)
    const B2n = B2.calls.length;
    t2.setNow(NOW + 11 * 30 * MIN);
    const hold = t2.db().save; let release; const gate = new Promise((r) => { release = r; });
    t2.db().save = async (...a) => { await gate; return hold(...a); };
    // a keeper's own save (Log It) holds `busy` while the history batch comes due
    t2.click('.gvrow [data-act="gvlog"]');
    await sleep(400);
    t2.db().save = hold; release();
    await sleep(700);
    const h2 = t2.recOf("Verde").goveeHist || [];
    C.ok(h2.length >= 11, "a batch that found the app busy is saved on the next try", h2.length);
    void realRun; void B2n;
  }

  // ---- two animals in one enclosure on one sensor; a Pro that lapsed ----
  {
    const B3 = { adverts: [A(25, 50)] };
    const t3 = await L.boot({ now: NOW, B: B3, saveMs: 150 });
    await t3.addAnimal("Verde"); await t3.addAnimal("Rojo"); t3.db().settings.pro = true;
    await t3.update("Verde", { tgt: TGT, govee: SENSOR }); await t3.update("Rojo", { tgt: TGT, govee: SENSOR });
    await t3.page(t3.recOf("Verde").id);
    await until(() => t3.recOf("Verde").goveeHist && t3.recOf("Rojo").goveeHist, "both saved", 2000).catch(() => {});
    C.ok(!!(t3.recOf("Verde").goveeHist && t3.recOf("Rojo").goveeHist), "one sensor on two animals: both keep the points");
    // lapse: Pro off → no more points, no Bluetooth
    t3.db().settings.pro = false; await t3.db().save(); t3.w.__reptile.refresh();
    const n0 = B3.calls.filter((c) => c[0] === "requestLEScan").length;
    t3.setNow(NOW + 40 * MIN); await t3.page(t3.recOf("Verde").id); await sleep(500);
    const n1 = B3.calls.filter((c) => c[0] === "requestLEScan").length;
    C.ok(n1 - n0 <= 1, "Pro lapsed: Bluetooth stops (at most the listen already running ends)", `${n1 - n0} scans after the lapse`);
    C.ok(/Live readings come with Corkbark Pro/.test(t3.row()), "Pro lapsed: the row asks to upgrade (a Govee pitch to a Free keeper who had a sensor)", t3.row());
    await t3.page(t3.recOf("Verde").id, "growth");
    C.ok(!/Includes your Govee sensor/.test(t3.$(".apage").textContent), "Pro lapsed: the charts leave the sensor's points out (kept on the record)");
  }
  process.exitCode = C.done() ? 1 : 0;
  process.exit();
})().catch((e) => { console.error(e); process.exit(2); });
