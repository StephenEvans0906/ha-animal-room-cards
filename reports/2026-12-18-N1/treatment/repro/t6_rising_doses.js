// Rising trend (Ammonia / Nitrite / Nitrate / Phosphate), water changes in between, same-day order, ties, a missing
// value in the middle, Temp / pH (must not warn), the alerts show-setting; then Dose History.
// Run: TZ=America/Phoenix node t6_rising_doses.js   (BOOT=dash for the dashboard)
const H = require("./h.js");
const { check, J, rec } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
let n = 1000;
// an entry at a given date and hour (sortKey = that day's start + hours, in the zone the page uses)
const at = (tankId, type, date, hour, x = {}) => { n++; const day = dash ? Date.parse(date + "T00:00:00Z") + 7 * 3600e3 : new Date(date + "T00:00:00").getTime(); return rec(`${date} · ${type}`, { id: `e${n}`, tankId, type, date, sortKey: day + hour * 3600e3, ts: n, ...x }); };
(async () => {
  if (dash) H.setNow(Date.UTC(2026, 11, 19, 19, 0)); else H.setNow(H.localMs("2026-12-19T12:00:00"));
  const T = dash ? "2026-12-19" : H.localToday();
  const D = (k) => H.addD(T, k);
  const all = { waterParams: [{ k: "temp" }, { k: "ph" }, { k: "nh3" }, { k: "no2" }, { k: "no3" }, { k: "po4" }, { k: "gh" }] };
  const tests3 = (tid, key, vals, days = [-6, -4, -2]) => days.map((d, i) => at(tid, "test", D(d), 9, { [`p_${key}`]: vals[i] }));
  const h = await boot({
    tanks: ["rise", "wcmid", "wcafter", "wcsamebefore", "tie1", "tie2", "gap", "gapwc", "temp", "ph", "po4", "nh3", "nokey", "zero", "str"].map((id) => H.tk(id, id === "nokey" ? {} : all)),
    log: [
      ...tests3("rise", "no3", [5, 10, 20]),
      ...tests3("wcmid", "no3", [5, 10, 20]), at("wcmid", "wc", D(-3), 9, { pct: 30 }),
      // WC the same day as the last reading, logged after it (18:00 > 09:00): not between, so still warns
      ...tests3("wcafter", "no3", [5, 10, 20]), at("wcafter", "wc", D(-2), 18, { pct: 30 }),
      // WC the same day as the last reading, before it (06:00): between, so no warning
      ...tests3("wcsamebefore", "no3", [5, 10, 20]), at("wcsamebefore", "wc", D(-2), 6, { pct: 30 }),
      ...tests3("tie1", "no3", [5, 10, 10]), ...tests3("tie2", "no3", [10, 10, 20]),
      // missing value in the middle: a pH-only test between Nitrate readings
      at("gap", "test", D(-8), 9, { p_no3: 5 }), at("gap", "test", D(-6), 9, { p_ph: 7 }), at("gap", "test", D(-4), 9, { p_no3: 10 }), at("gap", "test", D(-2), 9, { p_no3: 20 }),
      // a WC sits next to the reading with no Nitrate (between the 1st and 2nd Nitrate readings)
      at("gapwc", "test", D(-8), 9, { p_no3: 5 }), at("gapwc", "wc", D(-6), 9, { pct: 50 }), at("gapwc", "test", D(-4), 9, { p_no3: 10 }), at("gapwc", "test", D(-2), 9, { p_no3: 20 }),
      ...tests3("temp", "temp", [74, 76, 78]), ...tests3("ph", "ph", [6.8, 7.0, 7.4]),
      ...tests3("po4", "po4", [0.5, 1, 2]), ...tests3("nh3", "nh3", [0, 0.25, 0.5]),
      ...tests3("nokey", "no3", [5, 10, 20]), // tank with no water values picked (default preset)
      ...tests3("zero", "no2", [0, 0, 0.25]),
      ...tests3("str", "no3", ["5", "10", "20"]), // values stored as text (as an older script or import might)
    ],
  });
  const tile = (n) => h.txt(h.tile(n[0].toUpperCase() + n.slice(1)));
  check("3 rising Nitrate, no WC: warns", tile("rise").includes("📈 Nitrate Rising"), tile("rise"));
  check("WC between: no warning", !tile("wcmid").includes("Rising"), tile("wcmid"));
  check("WC same day as last reading, after it: warns", tile("wcafter").includes("📈 Nitrate Rising"), tile("wcafter"));
  check("WC same day as last reading, before it: no warning", !tile("wcsamebefore").includes("Rising"), tile("wcsamebefore"));
  check("tie 5,10,10: no warning", !tile("tie1").includes("Rising"), tile("tie1"));
  check("tie 10,10,20: no warning", !tile("tie2").includes("Rising"), tile("tie2"));
  check("missing value in the middle (pH-only test): last three Nitrate readings 5,10,20 warn", tile("gap").includes("📈 Nitrate Rising"), tile("gap"));
  check("WC between first and second Nitrate reading: no warning", !tile("gapwc").includes("Rising"), tile("gapwc"));
  check("Temp rising: no warning", !/Rising/.test(tile("temp")), tile("temp"));
  check("pH rising: no warning", !/Rising/.test(tile("ph")), tile("ph"));
  check("Phosphate rising warns", tile("po4").includes("📈 Phosphate Rising"), tile("po4"));
  check("Ammonia 0, 0.25, 0.5 warns", tile("nh3").includes("📈 Ammonia Rising"), tile("nh3"));
  check("Nitrite 0, 0, 0.25 (tie at 0): no warning", !tile("zero").includes("Rising"), tile("zero"));
  check("values stored as text still warn", tile("str").includes("📈 Nitrate Rising"), tile("str"));
  check("tank with no water values picked: does the default preset include Nitrate? (warns)", tile("nokey").includes("📈 Nitrate Rising"), tile("nokey"));
  await h.open("Rise");
  check("popup tests section shows it", h.txt(h.R.querySelector(".rising")).includes("📈 Nitrate Rising"));
  await h.close();
  // a WC logged now (today) after the three readings: no change (it's after the last one); a 4th reading lower clears it
  // alerts show-setting off: no tile badge (popup still shows)
  h.card._show = (k) => k !== "alerts"; h.render(); await H.tick();
  check("alerts hidden: no Rising badge on the tile", !tile("rise").includes("Rising"), tile("rise"));
  const cls = h.tile("Rise").className;
  check("alerts hidden: tile not coloured as due either (nothing on it says why)", !/st-due/.test(cls), cls + " · " + tile("rise"));
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
