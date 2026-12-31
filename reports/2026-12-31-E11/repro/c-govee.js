// E11 Corkbark: 10 Govee sensors heard live (a pretend Bluetooth plugin, as E6's; H5075 adverts for each sensor's address)
// on a big collection: how long the main thread is held while listening, and what one history save (rgovee.js flush:
// R.quiet → updateAnimal for each sensor animal, at most every 5 minutes on a phone, shortened here) costs: model builds,
// bytes written, time. The loop / scan / save timers are shortened (the test hooks rgovee.js reads); the work per event
// is the app's own.   REPO=<checkout> node c-govee.js <animals> <years> <sensors>     e.g. 50 1 10 · 500 1 10
const L = require("./c-boot.js"); const C = require("./c-data.js");
const { hr, settle, until, recorder, mb, sleep } = require("./s-lib.js");
const NA = +(process.argv[2] || 50), YR = +(process.argv[3] || 1), NS = +(process.argv[4] || 10);
const R = recorder(`c-govee-${NA}x${YR}`);
const NOW = Date.parse("2026-12-30T18:30:00");
const be3 = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
const advert = (addr, name, tC, h) => ({ device: { deviceId: addr, name }, localName: name, rssi: -60, manufacturerData: { "60552": [0, ...be3(Math.round(tC * 10) * 1000 + Math.round(h * 10)), 88, 0].map((b) => b.toString(16).padStart(2, "0")).join("") } });
(async () => {
  const d = C.data({ animals: NA, years: YR, sensors: NS });
  const sens = d.animals.map((it) => JSON.parse(it.description)).filter((a) => a.govee);
  const B = { cb: null, scans: 0 };
  let clock = NOW;
  const T = await L.boot({ store: C.files(d), now: NOW, setup: (w) => {
    w.__goveeScanMs = 30; w.__goveeLoopMs = 250; w.__goveeSaveMs = 1500;
    w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "web", Plugins: { BluetoothLe: {
      initialize: async () => ({}), isEnabled: async () => ({ value: true }), addListener: async (ev, cb) => { B.cb = cb; return { remove: async () => {} }; },
      requestLEScan: async () => { B.scans++; setTimeout(() => sens.forEach((a, i) => B.cb && B.cb(advert(a.govee.addr, a.govee.name, 28 + (i % 3) * 0.3, 60 + (B.scans % 5)))), 3); },
      stopLEScan: async () => ({}), connect: async () => { throw new Error("never"); } } } };
  } });
  const { w } = T, RR = T.R;
  R.note(`${d.animals.length} animals, ${d.log.length} entries; ${sens.length} sensor animals; errors ${T.errors.length}`);
  const M = w.ReptileModel, ob = M.build; let nb = 0, bms = 0; M.build = function (...a) { const t = hr(); const r = ob.apply(this, a); bms += hr() - t; nb++; return r; };
  const be = RR.db.backend, owr = be.write.bind(be); let wc = 0, wn = 0, names = []; be.write = async (n, t) => { wc += String(t).length; wn++; names.push(n); return owr(n, t); };
  // event-loop lag: a 10 ms timer, how late it fires
  let lagMax = 0, lagSum = 0, ticks = 0, last = hr(); const iv = setInterval(() => { const n = hr(), lag = Math.max(0, n - last - 10); lagMax = Math.max(lagMax, lag); lagSum += lag; ticks++; last = n; }, 10);
  // open a sensor animal's page (the live row shows), then let the minutes pass: the clock moves 30 min per loop so each
  // reading makes a new history point (one per half hour)
  RR.ui.tab = "animals"; RR.render(); await settle(w);
  const a0 = RR.model.active.find((a) => a.govee); w.document.querySelector(`[data-act="animal"][data-id="${a0.id}"]`).click(); await settle(w);
  const h0 = a0.goveeHist.length;
  nb = 0; bms = 0; wc = 0; wn = 0; names = []; lagMax = 0; lagSum = 0; ticks = 0;
  const t0 = hr();
  for (let i = 0; i < 12; i++) { clock += 30 * 60000; T.setNow(clock); await sleep(260); }
  await sleep(2500);
  const ms = hr() - t0; clearInterval(iv);
  const a1 = RR.model.byId[a0.id];
  R.rec(`listening 12 loops (${sens.length} sensors, history saved every 1.5 s here, 5 min on a phone)`, ms, { scans: B.scans, models: nb, modelMs: Math.round(bms), writes: wn, written: mb(wc), files: [...new Set(names)].join("+"), lagMax: Math.round(lagMax), heldMs: Math.round(lagSum), hist: `${h0}→${a1.goveeHist ? a1.goveeHist.length : "?"}` });
  R.note(`live row: ${(w.document.querySelector(".gvrow") || { textContent: "none" }).textContent.replace(/\s+/g, " ").trim().slice(0, 120)}`);
  T.errors.length && R.note("errors: " + T.errors.slice(0, 4).join(" | "));
  R.save({ animals: NA, years: YR, sensors: NS });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
