// Sample data for the Tank Journal tests (test410-419): the journal's own data shape (see the Fish card's _jnData),
// with tanks like the store screenshots' seed data (scripts/store-shots.js) and the store photos (store/photos).
const fs = require("fs"), path = require("path");
const photo = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "..", "store", "photos", f)).toString("base64");
const T0 = (s) => new Date(s + "T12:00:00").getTime();
const N3 = { nh3: [0, 0], no2: [0, 0] };
const params = (r) => Object.entries(r).map(([k, v]) => ({ k, name: { temp: "Temp", ph: "pH", nh3: "Ammonia", no2: "Nitrite", no3: "Nitrate", gh: "GH", kh: "KH" }[k], unit: { temp: "°F", ph: "", nh3: "ppm", no2: "ppm", no3: "ppm", gh: "dGH", kh: "dKH" }[k], lo: v[0], hi: v[1] }));
const day = (n) => { const d = new Date("2026-12-20T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const care = {
  "Female Bettas": { id: "betta", n: "Betta", sci: "Betta splendens", t: [76, 82], ph: [6, 7.5], sz: 2.5, temp: "semi-aggressive", school: 0, diet: "Carnivore" },
  "Ember Tetras": { id: "ember-tetra", n: "Ember Tetra", sci: "Hyphessobrycon amandae", t: [72, 82], ph: [5.5, 7], sz: 0.8, temp: "peaceful", school: 6, diet: "Omnivore" },
  "Pygmy Corydoras": { id: "pygmy-cory", n: "Pygmy Corydoras", sci: "Corydoras pygmaeus", t: [72, 79], ph: [6, 7.5], sz: 1, temp: "peaceful", school: 6, diet: "Omnivore" },
};
const bettaLogs = () => {
  const L = [];
  const add = (o) => L.push({ sortKey: L.length, ...o });
  add({ type: "added", what: "Female Bettas", count: 5, price: 60, seller: "Riverside Aquatics", date: "2026-03-20" });
  add({ type: "added", what: "Ember Tetras", count: 12, price: 30, platform: "Local Fish Club", date: "2026-04-11" });
  add({ type: "added", what: "Pygmy Corydoras", count: 8, price: 32, date: "2026-06-06" });
  add({ type: "added", what: "Otocinclus", count: 4, price: 16, date: "2026-07-02" });
  add({ type: "added", what: "Amano Shrimp", count: 6, price: 18, date: "2026-08-22" });
  add({ type: "added", what: "Nerite Snails", count: 3, price: 9, date: "2026-10-03" });
  add({ type: "added", what: "Last Year's Fish", count: 2, price: 10, date: "2025-06-01" });
  add({ type: "loss", what: "Ember Tetras", count: 1, date: "2026-09-03" });
  add({ type: "birth", what: "Pygmy Corydoras", count: 7, date: "2026-11-01" });
  for (let n = 350; n >= 6; n -= 7) add({ type: "wc", pct: n % 21 === 0 ? 50 : 30, date: day(n) });
  [[63, 8], [56, 10], [49, 18], [42, 26], [35, 34], [28, 40], [21, 22], [14, 14], [7, 10], [5, 7], [2, 11]].forEach(([n, no3], i) =>
    add({ type: "test", date: day(n), p_temp: 78 + (i % 2), p_ph: 6.8 + (i % 3) / 10, p_nh3: 0, p_no2: 0, p_no3: no3, p_gh: 6, p_kh: 5 - (i % 2) }));
  for (let n = 300; n > 70; n -= 30) add({ type: "test", date: day(n), p_temp: 77, p_ph: 7.0, p_no3: 12 });
  add({ type: "filter", what: "Canister Filter", act: "Cleaned", date: day(26) });
  add({ type: "filter", what: "Heater", act: "Checked", date: day(70) });
  add({ type: "trim", date: day(9) });
  add({ type: "treat", what: "Ich Medicine", days: 10, amount: 5, unit: "mL", date: "2026-05-02" });
  add({ type: "note", treatEnd: "x", note: "Finished Ich Medicine", date: "2026-05-12" });
  for (let n = 0; n < 6; n++) add({ type: "dose", what: "Easy Green", amount: 2, unit: "mL", date: day(n * 7) });
  add({ type: "feed", date: day(0) });
  add({ type: "note", note: "Moved the driftwood to the left and planted a carpet of monte carlo in the front.", date: "2026-07-19" });
  add({ type: "note", note: "Bettas are coloring up beautifully since the light change.", date: "2026-10-14" });
  return L;
};
const betta = () => ({
  id: "bs", name: "Betta Sorority", group: "Fish", style: "Planted Freshwater", size: "40 Gallons · 36 × 18 × 16 in", volGal: 40, started: "2025-03-15",
  livestock: [{ name: "Female Bettas", count: 5, care: care["Female Bettas"] }, { name: "Ember Tetras", count: 11, care: care["Ember Tetras"] }, { name: "Pygmy Corydoras", count: 15, care: care["Pygmy Corydoras"] }, { name: "Otocinclus", count: 4, care: null }, { name: "Amano Shrimp", count: 6, care: null }, { name: "Nerite Snails", count: 3, care: null }, { name: "Gone Row", count: 0 }],
  params: params({ temp: [72, 80], ph: [6.0, 7.2], ...N3, no3: [0, 20], gh: [3, 10], kh: [2, 6] }),
  logs: bettaLogs(),
  photos: [{ data: photo("1-betta-planted.jpg"), at: T0("2026-11-30") }],
  rowPhotos: [{ name: "Female Bettas", data: photo("3-guppy-driftwood.jpg"), at: T0("2026-10-02") }],
});
const axolotl = () => ({
  id: "ax", name: "Axolotl Tank", group: "Amphibian", style: "Amphibian", size: "40 Gallons", volGal: 40, started: "2025-11-02",
  livestock: [{ name: "Axolotl", count: 1 }], params: params({ temp: [60, 66], ph: [7.0, 8.0], ...N3 }),
  logs: [{ type: "added", what: "Axolotl", count: 1, price: 45, date: "2026-01-04" }, { type: "wc", pct: 30, date: day(2) }, { type: "wc", pct: 30, date: day(40) },
    { type: "test", date: day(2), p_temp: 63, p_ph: 7.4, p_nh3: 0 }, { type: "test", date: day(40), p_temp: 64, p_ph: 7.5, p_nh3: 0 }],
  photos: [{ data: photo("5-axolotl-ledges.jpg"), at: T0("2026-12-01") }],
});
const money = () => [
  { kind: "spend", date: "2026-07-19", price: 32, cat: "Plants", tankId: "bs", what: "Aquarium Plants" },
  { kind: "spend", date: "2026-09-05", price: 20, cat: "Equipment", tankId: "bs", what: "CO2 Refill" },
  { kind: "spend", date: "2026-03-20", price: 60, cat: "Fish", tankId: "bs", what: "Female Bettas" },
  { kind: "spend", date: "2026-04-11", price: 30, cat: "Fish", tankId: "bs", what: "Ember Tetras" },
  { kind: "spend", date: "2025-06-01", price: 10, cat: "Fish", tankId: "bs", what: "Last Year's Fish" },
  { kind: "spend", date: "2026-08-14", price: 35, cat: "Supplies", tankId: null, what: "Test Kit" },
  { kind: "spend", date: "2026-11-19", price: 24, cat: "Equipment", tankId: "ax", what: "Chiller Fan" },
  { kind: "sale", date: "2026-12-12", price: 30, cat: "Fish", tankId: "bs", what: "Ember Tetras" },
];
module.exports = { betta, axolotl, money, photo, day, today: "2026-12-23" };
