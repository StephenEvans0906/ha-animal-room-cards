// Stephen's real tanks (as in scripts/store-shots.js, plus the Murder Bowl), for the Check Before You Buy tests 470-479.
// Rows carry species links as the tank popup's ✓ Yes would set them. Rules form: {gal, targets, w, rows}.
const T = {
  sorority: { name: "Betta Sorority", gal: 40, w: "", targets: { t: [72, 80], ph: [6.0, 7.2], gh: [3, 10], kh: [2, 6] },
    rows: [{ name: "Female Bettas", count: 5, sp: "betta" }, { name: "Ember Tetras", count: 11, sp: "ember-tetra" }, { name: "Pygmy Corydoras", count: 8, sp: "pygmy-cory" }, { name: "Otocinclus", count: 4, sp: "otocinclus" }, { name: "Amano Shrimp", count: 6, sp: "amano-shrimp" }, { name: "Nerite Snails", count: 3, sp: "nerite-snail" }] },
  crayfish: { name: "Blue Crayfish", gal: 29, w: "", targets: { t: [75, 80], ph: [6.5, 7.5], gh: [4, 12], kh: [3, 8] },
    rows: [{ name: "Blue Crayfish", count: 1, sp: "electric-blue-crayfish" }, { name: "White Cloud Minnows", count: 10, sp: "white-cloud-mountain-minnow" }] },
  guppy: { name: "Guppy Tank", gal: 40, w: "", targets: { t: [72, 80], ph: [7.0, 8.2], gh: [10, 20], kh: [6, 12] },
    rows: [{ name: "Endler Guppies", count: 45, sp: "endlers-livebearer" }, { name: "Fancy Guppies", count: 8, sp: "guppy" }, { name: "Bristlenose Pleco", count: 1, sp: "bristlenose-pleco" }] },
  bichir: { name: "Bichir Planted", gal: 55, w: "", targets: { t: [75, 80], ph: [6.5, 7.5], gh: [4, 12], kh: [3, 8] },
    rows: [{ name: "Albino Senegal Bichir", count: 1, sp: "senegal-bichir" }, { name: "Black Ghost Knife", count: 1, sp: "black-ghost-knifefish" }, { name: "Rainbow Shark", count: 1, sp: "rainbow-shark" }] },
  axolotl: { name: "Axolotl Tank", gal: 40, w: "", targets: { t: [60, 66], ph: [7.0, 8.0], gh: [7, 14], kh: [3, 8] }, rows: [{ name: "Axolotl", count: 1, sp: "axolotl" }] },
  cory: { name: "Cory Tank", gal: 40, w: "", targets: { t: [75, 80], ph: [6.5, 7.5], gh: [4, 12], kh: [3, 8] },
    rows: [{ name: "Albino Corydoras", count: 8, sp: "bronze-cory" }, { name: "Panda Corydoras", count: 6, sp: "panda-cory" }, { name: "Kuhli Loaches", count: 5, sp: "kuhli-loach" }] },
  murder: { name: "Murder Bowl 75g", gal: 75, w: "", targets: { t: [76, 80] }, rows: [{ name: "Exodon Juveniles", count: 23, sp: "exodon" }, { name: "Feeder Guppies", count: null, sp: "guppy" }] },
};
module.exports = T;
// the same tanks as phone records for the card tests (species-boot.js): rec(summary, data)
const KEY = { t: "temp", ph: "ph", gh: "gh", kh: "kh", sg: "sg" };
module.exports.records = (rec, pick, extra = {}) => (pick || Object.keys(T)).map((k, i) => {
  const t = T[k];
  return rec(t.name, { id: k, name: t.name, group: "Fish", wcDays: 7, volume: t.gal, volumeUnit: "gal", waterParams: Object.entries(t.targets).map(([kk, r]) => ({ k: KEY[kk], lo: r[0], hi: r[1] })),
    livestock: t.rows.map((r) => ({ name: r.name, count: r.count, species: r.sp })), ...(extra[k] || {}) });
});
