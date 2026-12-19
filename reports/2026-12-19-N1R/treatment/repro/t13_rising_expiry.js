// N1R: rising warning: a WC after the last reading clears it (decision); the last reading older than 30 days clears it
// (exactly 30 warns, 31 doesn't); the change happens on a page left open across midnight; a WC arriving by sync
// (another device's record) clears it; a backdated WC (dated before the readings, logged now) doesn't.
// Run: TZ=America/Phoenix BOOT=app node t13_rising_expiry.js   (BOOT=dash)
const H = require("./h.js"), X = require("./hx.js");
const { check, J, rec } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
let n = 5000;
const dayStart = (date) => (dash ? Date.parse(date + "T00:00:00Z") + 7 * 3600e3 : new Date(date + "T00:00:00").getTime());
const at = (tankId, type, date, hour, x = {}) => { n++; return rec(`${date} · ${type}`, { id: `e${n}`, tankId, type, date, sortKey: dayStart(date) + hour * 3600e3, ts: n, ...x }); };
(async () => {
  const noon = (d) => (dash ? Date.parse(d + "T19:00:00Z") : H.localMs(d + "T12:00:00"));
  const T = "2026-12-19";
  H.setNow(noon(T));
  const D = (k) => H.addD(T, k);
  const all = { waterParams: [{ k: "no3" }] };
  const tests3 = (tid, days) => days.map((d, i) => at(tid, "test", D(d), 9, { p_no3: [5, 10, 20][i] }));
  const h = await boot({
    tanks: ["wcafter", "d30", "d31", "back", "sync", "mid"].map((id) => H.tk(id, all)),
    log: [
      ...tests3("wcafter", [-6, -4, -2]), at("wcafter", "wc", D(-2), 18, { pct: 30 }),
      ...tests3("d30", [-34, -32, -30]),
      ...tests3("d31", [-35, -33, -31]),
      ...tests3("back", [-6, -4, -2]),
      ...tests3("sync", [-6, -4, -2]),
      ...tests3("mid", [-34, -32, -30]),
    ],
  });
  const tile = (x) => h.txt(h.tile(x[0].toUpperCase() + x.slice(1)));
  const R = (x) => tile(x).includes("📈 Nitrate Rising");
  check("WC after the last reading (same day, later): cleared (decision)", !R("wcafter"), tile("wcafter"));
  check("last reading exactly 30 days old: still warns", R("d30"), tile("d30"));
  check("last reading 31 days old: no warning", !R("d31"), tile("d31"));
  // a backdated WC logged now, dated before the first reading (sortKey from its date, as the Log form gives it)
  await X.addLog(h, at("back", "wc", D(-10), 12, { pct: 25 }));
  check("WC backdated to before the readings: still warns", R("back"), tile("back"));
  // a WC done on the other device after the last reading, arriving by sync
  await X.addLog(h, { ...at("sync", "wc", D(-1), 10, { pct: 40 }), uid: "other-dev-wc" });
  check("WC synced in from the other device after the last reading: cleared", !R("sync"), tile("sync"));
  // page left open across midnight: Day 30 -> Day 31 for "mid"
  H.setNow(noon(T) + 11.9 * 3600e3); h.render(); await H.tick();
  check("23:54: mid still warns (30 days)", R("mid"), tile("mid"));
  H.setNow(noon(T) + 12.2 * 3600e3);
  if (dash) { for (let i = 0; i < 2; i++) { h.card.hass = { ...h.hass }; await H.tick(30); } }
  else { h.w.document.dispatchEvent(new h.w.Event("visibilitychange")); h.local.notify(); await H.tick(80); }
  check("00:12 next day, no tap: mid's warning is gone (31 days)", !R("mid"), tile("mid"));
  // popup tests section agrees
  await h.open("Back");
  check("popup of Back (still warning) shows the rising line", h.txt(h.R.querySelector(".rising")).includes("Nitrate Rising"), h.txt(h.R.querySelector(".rising")));
  await h.close(); await h.open("Sync");
  check("popup of Sync (cleared) shows no rising line", !h.txt(h.R.querySelector(".rising")).includes("Rising"), h.txt(h.R.querySelector(".rising")));
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
