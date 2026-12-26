// D8 made-up rooms. Siphon: the store-shot room (6 tanks) plus 6 more = a big keeper's 12 tanks.
const L = require("./lib.js");
const NOW = "2026-12-20T10:00:00";
const day = (n) => { const d = new Date(NOW); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function siphonKeeper() {
  const S = L.storeShots(), out = S.steps();
  const tank = (name, changes) => ["fish_tank_update", { add: true, tank: name, changes }];
  const log = (t, a) => ["fish_log", { tank: t, ...a }];
  for (const r of ["A1", "A2", "A3", "A4"]) {
    const n = `Shrimp Rack ${r}`;
    out.push(tank(n, { group: "Shrimp", started: "2025-09-01", size: "10 gal", volume: 10, volumeUnit: "gal", wcDays: 7, feedDays: 2, food: "Shrimp Pellets", livestock: [], equipmentList: [{ name: "Sponge Filter", kind: "sponge", every: 30 }] }));
    out.push(log(n, { type: "added", what: r === "A1" ? "Blue Dream Shrimp" : r === "A2" ? "Bloody Mary Shrimp" : r === "A3" ? "Orange Sakura Shrimp" : "Yellow Goldenback Shrimp", count: 30, price: 45, date: day(90), extra: { cat: "Shrimp" } }));
    out.push(log(n, { type: "wc", pct: 20, date: day(r === "A1" ? 9 : r === "A2" ? 8 : 3) }));
    out.push(log(n, { type: "test", date: day(12), extra: { p_temp: 72, p_ph: 7.2, p_gh: 7, p_kh: 3, p_tds: 180 } }));
  }
  out.push(tank("Quarantine 10g", { group: "Fish", started: "2026-12-10", size: "10 gal", volume: 10, volumeUnit: "gal", wcDays: 3, feedDays: 1, food: "Flakes", livestock: [], quarantine: true, qtDays: 30 }));
  out.push(log("Quarantine 10g", { type: "added", what: "Celestial Pearl Danio", count: 8, price: 32, date: day(10), extra: { cat: "Fish" } }));
  out.push(log("Quarantine 10g", { type: "wc", pct: 30, date: day(6) }));
  out.push(tank("Betta Cube", { group: "Fish", started: "2026-02-01", size: "5 gal", volume: 5, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Betta Pellets", livestock: [] }));
  out.push(log("Betta Cube", { type: "added", what: "Halfmoon Betta", count: 1, price: 25, date: day(300), extra: { cat: "Fish" } }));
  out.push(log("Betta Cube", { type: "wc", pct: 50, date: day(12) }));
  return out;
}
module.exports = { siphonKeeper, NOW, day };
