// E11 Corkbark data: N animals with YEARS years of feedings (each on its own species' schedule), sheds, weights, the odd
// refusal, cleaning and vet visit, ending 2026-12-30; 6 freezer items; and SENSORS Govee sensors (Bluetooth, H5075) on as
// many animals, each with 90 days of saved history (goveeHist as rgovee.js keeps it: one point an hour before the last 7
// days, one per 30 minutes in them). Entries are written in the shape app/www/reptilelogic.js log() writes (made directly:
// log() reads the whole log per entry, E4 #6, so 100k entries through it would take hours). Cached in the temp folder.
//   const { data, store } = require("./c-data"); store(data({ animals: 500, years: 5, sensors: 10 }))
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const REPO = path.resolve(process.env.REPO || "/root/w/e11w");
const RL = require(path.join(REPO, "app/www/reptilelogic.js"));
const J = JSON.stringify;
const END = Date.parse("2026-12-30T19:00:00Z"), DAY = 864e5, TZ = -420;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// species, feed every (days), prey, freezer item, shed every, weight g
const SP = [["Ball Python", 10, "Small Rat", "rat-s", 45, 1500], ["Ball Python", 14, "Medium Rat", "rat-m", 45, 2000], ["Corn Snake", 10, "Adult Mouse", "mouse-a", 40, 600], ["California Kingsnake", 9, "Adult Mouse", "mouse-a", 40, 700],
  ["Western Hognose", 7, "Hopper Mouse", "mouse-h", 35, 250], ["Boa Constrictor", 21, "Large Rat", "rat-l", 60, 9000], ["Leopard Gecko", 5, "Dubia Roaches", null, 30, 70], ["Crested Gecko", 7, "Crested Gecko Diet", null, 35, 45],
  ["Bearded Dragon", 3, "Dubia Roaches", null, 60, 450], ["Carpet Python", 14, "Medium Rat", "rat-m", 50, 3000]];
const FZ = [["rat-s", "Small Rat", 120], ["rat-m", "Medium Rat", 80], ["rat-l", "Large Rat", 30], ["mouse-a", "Adult Mouse", 200], ["mouse-h", "Hopper Mouse", 150], ["mouse-p", "Pinky Mouse", 100]];
const MORPH = ["Normal", "Pastel", "Spider", "Clown", "Banana", "Mojave", "Lesser", "Piebald", "Albino", "Anery", "Tremper", "Harlequin"];
function build({ animals: NA = 500, years = 5, sensors = 10, seed = 5 } = {}) {
  const R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)];
  const day0 = Math.floor(END / DAY) - Math.round(years * 365.25), endDay = Math.floor(END / DAY);
  const ds = (d) => new Date(d * DAY).toISOString().slice(0, 10);
  const animals = [], log = [];
  let ts = END - 400 * DAY * years; let n = 0;
  const add = (a, ev, d, extra = {}, sumBits = []) => {
    const t = Date.parse(ds(d) + "T19:00:00Z") + (n % 600) * 1000; n++;
    const e = { id: `app-${t}-${n}`, animalId: a.id, type: ev, date: ds(d), sortKey: RL.sortKeyOf(ds(d), t, TZ), ts: t, source: "app", ...extra, updated: t, v: 1 };
    log.push({ uid: `l${n}`, summary: [ds(d), a.name, RL.LABELS[ev] || ev, ...sumBits].filter(Boolean).join(" · "), status: "needs_action", description: J(e) });
  };
  for (let i = 0; i < NA; i++) {
    const s = SP[i % SP.length], name = `${s[0].split(" ").pop()} ${String(i + 1).padStart(3, "0")} ${pick(MORPH)}`;
    const start = day0 + Math.floor(R() * 60);
    const a = { archived: false, acquired: ds(start), added: ds(start), id: `a${i + 1}`, name, species: s[0], sex: R() < 0.5 ? "Male" : "Female", morph: pick(MORPH), feedDays: s[1], prey: s[2], ...(s[3] ? { freezerItem: s[3] } : {}), stage: "adult", trackWeight: true, rack: `Rack ${1 + (i % 12)}`, updated: 1, v: 1 };
    let wt = s[5] * 0.4;
    for (let d = start; d <= endDay - 1; ) {
      if (R() < 0.06) add(a, "refuse", d, { prey: s[2], ...(s[3] ? { freezerItem: s[3] } : {}) }, [s[2]]);
      else add(a, "feed", d, { prey: s[2], ...(s[3] ? { freezerItem: s[3] } : {}) }, [s[2]]);
      d += s[1] + Math.floor(R() * 3) - 1;
    }
    for (let d = start + 20; d <= endDay - 1; d += s[4] + Math.floor(R() * 10)) add(a, "shed", d, R() < 0.1 ? { quality: "Partial" } : {}, []);
    for (let d = start + 5; d <= endDay - 1; d += 30 + Math.floor(R() * 10)) { wt = Math.min(s[5], wt * (1 + 0.04 * R())); add(a, "weight", d, { grams: Math.round(wt) }, [`${Math.round(wt)} g`]); }
    for (let d = start + 15; d <= endDay - 1; d += 60) add(a, "clean", d, {}, []);
    if (i % 25 === 0) add(a, "vet", start + 200, { note: "Annual check, all good" }, []);
    if (i % 40 === 0) add(a, "sale", endDay - 100, { price: 150, cat: "Animals", buyer: "Priya" }, ["$150", "→ Priya"]);
    animals.push(a);
  }
  // Govee: a sensor on each of the first SENSORS animals (one per enclosure), 90 days of saved history
  const nowMin = Math.floor(END / 60000);
  for (let k = 0; k < sensors && k < animals.length; k++) {
    const a = animals[k * Math.floor(animals.length / Math.max(1, sensors))];
    const addr = `A4:C1:38:00:00:${String(k).padStart(2, "0")}`;
    a.govee = { src: "ble", addr, model: "H5075", name: `GVH5075_${1000 + k}` };
    a.tgt = { tDay: [78, 88], tNight: [72, 80], rhDay: [50, 70], rhNight: [55, 75], dayStart: 8, dayEnd: 20 };
    const h = [];
    for (let m = nowMin - 90 * 1440 + 30; m <= nowMin; m += 30) {
      if (m < nowMin - 7 * 1440 && m % 60 !== 0) continue;
      const hr = new Date(m * 60000 + TZ * 60000).getUTCHours(), day = hr >= 8 && hr < 20;
      h.push([m, Math.round(((day ? 84 : 76) + (R() - 0.5) * 4) * 10) / 10, Math.round((day ? 58 : 66) + (R() - 0.5) * 8)]);
    }
    a.goveeHist = h;
  }
  const item = (summary, d, uid) => ({ uid, summary, status: "needs_action", description: J(d) });
  return {
    animals: animals.map((a, i) => item(a.name, a, `ua${i + 1}`)),
    log,
    freezer: FZ.map(([id, nm, q], i) => item(nm, { id, name: nm, count: q, low: 20, unitCost: 1.5, updated: 1, v: 1 }, `uf${i}`)),
    supplies: [], deleted: [], settings: { pro: true },
  };
}
function data(opts = {}) {
  const key = J(opts) + fs.readFileSync(__filename, "utf8");
  const f = path.join(os.tmpdir(), `e11-cork-${crypto.createHash("md5").update(key).digest("hex").slice(0, 10)}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  const d = build(opts); fs.writeFileSync(f, J(d)); return d;
}
// the phone's files (Capacitor Filesystem paths, as rstore.js capBackend names them)
const files = (d) => ({ "reptileroom/animals.json": J(d.animals), "reptileroom/log.json": J(d.log), "reptileroom/freezer.json": J(d.freezer), "reptileroom/supplies.json": "[]", "reptileroom/deleted.json": "[]", "reptileroom/settings.json": J(d.settings) });
module.exports = { data, files, build, END };
if (require.main === module) { const t = Date.now(); const d = data({ animals: +(process.argv[2] || 500), years: +(process.argv[3] || 5), sensors: +(process.argv[4] || 10) }); const f = files(d); const by = {}; d.log.forEach((x) => { const k = JSON.parse(x.description).type; by[k] = (by[k] || 0) + 1; }); console.log(`${d.animals.length} animals, ${d.log.length} entries, log.json ${(f["reptileroom/log.json"].length / 1048576).toFixed(1)} MB, animals.json ${(f["reptileroom/animals.json"].length / 1048576).toFixed(2)} MB, ${Date.now() - t} ms`, J(by)); }
