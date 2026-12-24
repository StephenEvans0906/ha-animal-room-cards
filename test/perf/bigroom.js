// A big fish room for performance checks (made-up data, no real names): racks of shrimp tubs plus display tanks,
// years of log, water tests, livestock rows, plants, money and supplies, as the app stores them (fishroom/*.json).
// make({ tanks: 100, log: 20000, ... }) -> { tanks, log, supplies, deleted } (lists of to-do records). Same seed, same data.
// Not a test itself: test790 and test/perf/measure.js use it.
const J = JSON.stringify;
function make(opt = {}) {
  const o = { tanks: 100, log: 20000, tests: 3000, rows: 500, plants: 300, money: 2000, supplies: 40, years: 3, now: "2026-12-20T10:00:00", seed: 7, ...opt };
  let s = o.seed >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const DAY = 86400000, now = new Date(o.now).getTime(), start = now - o.years * 365 * DAY;
  const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const slug = (x) => String(x).toLowerCase().replace(/[^a-z0-9]+/g, "");
  const rec = (summary, d) => ({ uid: `u-${d.id}`, summary, status: "needs_action", description: J(d) });
  const SHRIMP = ["Cherry Shrimp", "Blue Dream Shrimp", "Orange Sakura Shrimp", "Yellow Goldenback Shrimp", "Crystal Red Shrimp", "Black Rose Shrimp", "Green Jade Shrimp", "Carbon Rili Shrimp", "Snowball Shrimp", "Amano Shrimp", "Bloody Mary Shrimp", "Chocolate Shrimp"];
  const FISH = ["Ember Tetra", "Neon Tetra", "Harlequin Rasbora", "Celestial Pearl Danio", "Otocinclus", "Bristlenose Pleco", "Panda Cory", "Albino Cory", "Kuhli Loach", "Honey Gourami", "Endler Guppy", "Pygmy Cory", "Chili Rasbora", "Zebra Danio", "Rummynose Tetra"];
  const SNAILS = ["Nerite Snail", "Mystery Snail", "Ramshorn Snail", "Bladder Snail"];
  const PLANTS = ["Java Fern", "Anubias Nana", "Java Moss", "Christmas Moss", "Amazon Sword", "Cryptocoryne Wendtii", "Vallisneria", "Rotala Rotundifolia", "Hornwort", "Water Wisteria", "Monte Carlo", "Dwarf Sagittaria", "Bucephalandra", "Guppy Grass", "Red Root Floater", "Salvinia", "Pogostemon Helferi", "Ludwigia Repens"];
  const FOODS = ["Shrimp Pellets", "Bacter AE", "Blanched Spinach", "Micro Pellets", "Flakes", "Frozen Bloodworms", "Snowflake Food", "Indian Almond Leaf"];
  const DOSES = [["Seachem Prime", 5, "mL"], ["Easy Green", 3, "mL"], ["Salty Shrimp GH+", 2, "g"], ["Bacter AE", 0.1, "g"], ["Excel", 4, "mL"]];
  const BUYERS = ["Pat", "Sam", "Jordan", "Alex", "Taylor", "Morgan", "Local Fish Store", "Riley", "Casey", "Drew", "Jamie", "Quinn"];
  const PLATFORMS = ["Facebook", "AquaBid", "eBay", "Auction", "", "", ""];
  const EXP = [["Shrimp Pellets", "Food"], ["Bacter AE", "Food"], ["Sponge Filter", "Equipment"], ["Heater", "Equipment"], ["Test Strips", "Supplies"], ["Seachem Prime", "Supplies"], ["Shipping Box", "Shipping"], ["Heat Packs", "Shipping"], ["Driftwood", "Hardscape"], ["Dragon Stone", "Hardscape"], ["LED Light", "Equipment"], ["Air Pump", "Equipment"], ["Salty Shrimp GH+", "Supplies"]];
  const PRESET = { planted: [["temp", 72, 80], ["ph", 6.0, 7.2], ["nh3", 0, 0], ["no2", 0, 0], ["no3", 0, 20], ["gh", 3, 10], ["kh", 2, 6]], shrimp: [["temp", 68, 76], ["ph", 6.5, 7.8], ["nh3", 0, 0], ["no2", 0, 0], ["no3", 0, 20], ["gh", 6, 9], ["kh", 1, 4], ["tds", 150, 250]] };

  // ---- tanks: racks of tubs (Rack A-H, 10 each, minus what the display tanks take) and display tanks ----
  const tanks = [], nDisplay = Math.max(1, Math.round(o.tanks * 0.2)), nTubs = o.tanks - nDisplay;
  for (let i = 0; i < o.tanks; i++) {
    const tub = i < nTubs, rack = String.fromCharCode(65 + Math.floor(i / 10)), id = `t${i + 1}`;
    const name = tub ? `Rack ${rack} Tub ${(i % 10) + 1}` : `${pick(["Planted", "Community", "Nano", "Iwagumi", "Blackwater", "Riparium"])} ${[10, 20, 29, 40, 55, 75][i % 6]}g ${i + 1}`;
    const preset = tub ? "shrimp" : "planted";
    tanks.push({ id, name, group: tub ? `Rack ${rack}` : "Display", size: tub ? "10 gal" : `${[10, 20, 29, 40, 55, 75][i % 6]} gal`, volume: tub ? 10 : [10, 20, 29, 40, 55, 75][i % 6], volumeUnit: "gal",
      started: ymd(start + int(0, 200) * DAY), wcDays: tub ? 14 : 7, feedDays: tub ? 2 : 1, food: pick(FOODS), order: i + 1,
      waterPreset: preset, waterParams: PRESET[preset].map(([k, lo, hi]) => ({ k, lo, hi })),
      equipmentList: tub ? [{ name: "Sponge Filter", kind: "sponge", every: 60 }] : [{ name: "Canister Filter", kind: "canister", every: 45 }, { name: "Heater", kind: "heater", every: 90 }, { name: "LED Light", kind: "light", every: 0 }],
      doses: tub ? [] : [{ what: "Easy Green", amount: 3, unit: "mL" }], livestock: [], plants2: [], updated: 1, v: 1 });
  }
  // ---- livestock rows (o.rows), each started by an Added entry; plants (o.plants) ----
  const rows = [];
  for (let i = 0; i < o.rows; i++) {
    const t = tanks[i % tanks.length], tub = t.group !== "Display";
    let name = tub ? (t.livestock.length ? pick(SNAILS) : pick(SHRIMP)) : pick(t.livestock.length > 2 ? SNAILS : FISH);
    let k = 2; while (t.livestock.some((r) => r.name === name)) name = `${name.replace(/ \d+$/, "")} ${k++}`;
    const rid = `r-${t.id}-${slug(name)}`;
    const row = { name, count: 0, base: { rid, n: null, ids: [], not: [], made: true } };
    t.livestock.push(row); rows.push({ t, row, rid, n: 0, cat: tub && SHRIMP.includes(name.replace(/ \d+$/, "")) ? "Shrimp" : SNAILS.includes(name.replace(/ \d+$/, "")) ? "Snail" : "Fish" });
  }
  for (let i = 0; i < o.plants; i++) { const t = tanks[(i * 7) % tanks.length]; let name = pick(PLANTS); let k = 2; while (t.plants2.some((p) => p.name === name)) name = `${PLANTS[(PLANTS.indexOf(name.replace(/ \d+$/, "")) + k++) % PLANTS.length]}`; if (t.plants2.some((p) => p.name === name)) continue; t.plants2.push({ id: `p${i + 1}`, name, added: t.started }); }

  // ---- log: entries spread over the years, recent ones on every tank so the due dates look real ----
  const plan = [];
  const add = (type, n) => { for (let i = 0; i < n; i++) plan.push(type); };
  const nAdded = o.rows, nSale = Math.round(o.money * 0.55), nExp = o.money - nSale;
  const rest = Math.max(0, o.log - o.tests - nAdded - o.money);
  add("test", o.tests); add("sale", nSale); add("expense", nExp);
  const share = [["wc", 0.36], ["feed", 0.3], ["dose", 0.1], ["loss", 0.07], ["birth", 0.04], ["count", 0.04], ["filter", 0.05], ["note", 0.04]];
  let used = 0; share.forEach(([k, f], i) => { const n = i === share.length - 1 ? rest - used : Math.round(rest * f); used += n; add(k, n); });
  const entries = [];
  let seq = 0;
  const base = (type, t, when) => { const id = `g${++seq}`, ts = when + (seq % 1000); return { id, tankId: t.id, type, date: ymd(when), sortKey: ts, ts, source: "app", updated: ts, v: 1 }; };
  // the Added entries first (in each row's tank's early days), so every later count has a row to count on
  for (const r of rows) { const when = new Date(r.t.started).getTime() + int(0, 120) * DAY + 36e6; const n = r.cat === "Shrimp" ? int(10, 40) : int(3, 12); r.n = n;
    const d = { ...base("added", r.t, when), cat: r.cat, what: r.row.name, count: n, price: int(0, 1) ? int(10, 90) : 0, fx: { row: r.row.name, to: n, made: true, tank: r.t.id }, row: r.row.name, rid: r.rid }; entries.push(d); }
  // the rest at random times, then in date order with counts carried along each row
  const later = plan.map((type) => { const t = pick(tanks); const recent = rnd() < 0.12; const when = recent ? now - int(0, 20) * DAY - int(1, 8) * 3600e3 : start + 150 * DAY + rnd() * (now - start - 150 * DAY - DAY); return { type, t, when }; }).sort((a, b) => a.when - b.when);
  for (const { type, t, when } of later) {
    const d = base(type, t, when), tr = rows.filter((r) => r.t === t);
    if (type === "test") { for (const [k, lo, hi] of PRESET[t.group === "Display" ? "planted" : "shrimp"]) if (k !== "nh3" && k !== "no2" || rnd() < 0.3) d[`p_${k}`] = Math.round((lo + (hi - lo + (k === "no3" ? 15 : 1)) * rnd()) * 10) / 10; }
    else if (type === "wc") d.pct = pick([10, 20, 25, 30, 50]);
    else if (type === "feed") d.what = t.food;
    else if (type === "dose") { const [w, a, u] = pick(DOSES); Object.assign(d, { what: w, amount: a, unit: u }); }
    else if (type === "filter") d.what = t.equipmentList[0].name, d.fx = { gear: { [t.equipmentList[0].name]: "" }, on: d.date, tank: t.id };
    else if (type === "note") d.note = pick(["Looks good", "Berried females spotted", "Topped off with RO", "Trimmed the plants", "Moved some shrimp to another tub", "Cloudy water, skipped feeding", "Lights on a new timer"]);
    else if (type === "expense") { const [w, c] = pick(EXP); Object.assign(d, { what: w, price: Math.round((3 + rnd() * 60) * 100) / 100, cat: c }); if (rnd() < 0.3) d.seller = pick(BUYERS); }
    else if (["sale", "loss", "birth", "count"].includes(type)) {
      const r = tr.length ? pick(tr) : null;
      if (!r) { d.type = "wc"; d.pct = 25; }
      else {
        const from = r.n; let n;
        if (type === "sale") { n = Math.min(from, int(1, 10)); if (!n) { d.type = "birth"; n = int(5, 20); } }
        else if (type === "loss") { n = Math.min(from, int(1, 3)); if (!n) { d.type = "birth"; n = int(5, 20); } }
        else if (type === "birth") n = int(5, 25);
        else n = Math.max(0, from + int(-5, 15));
        const to = d.type === "count" ? n : d.type === "birth" ? from + n : from - n; r.n = to;
        Object.assign(d, { what: r.row.name, count: n, fx: { row: r.row.name, to, from, made: true, tank: t.id }, row: r.row.name, rid: r.rid });
        if (d.type === "sale") { Object.assign(d, { price: n * pick([3, 4, 5, 6, 8, 10]), cat: r.cat, buyer: pick(BUYERS) }); const pf = pick(PLATFORMS); if (pf) { d.platform = pf; d.fee = Math.round(d.price * 0.1 * 100) / 100; } }
      }
    }
    entries.push(d);
  }
  for (const r of rows) r.row.count = r.n;
  // the last equipment clean on each tank
  for (const t of tanks) { const last = entries.filter((d) => d.tankId === t.id && d.type === "filter").pop(); if (last) t.equipmentList[0].last = last.date; }
  const TITLE = { wc: "Water Change", feed: "Fed", test: "Test", sale: "Sale", expense: "Expense", added: "Added", loss: "Loss", birth: "Birth", count: "Count", dose: "Dose", filter: "Filter Clean", note: "Note" };
  const byId = Object.fromEntries(tanks.map((t) => [t.id, t]));
  const log = entries.sort((a, b) => a.sortKey - b.sortKey).map((d) => rec([d.date, byId[d.tankId].name, TITLE[d.type], d.what, d.count, d.price != null ? `$${d.price}` : null, d.pct != null ? `${d.pct}%` : null].filter((x) => x != null && x !== "").join(" · "), d));
  const supplies = [];
  for (let i = 0; i < o.supplies; i++) { const [w, c] = EXP[i % EXP.length]; supplies.push(rec(`${w} ${i + 1}`, { id: `s${i + 1}`, name: `${w} ${i + 1}`, cat: c, have: int(0, 6), low: int(0, 2), unit: "", updated: 1, v: 1 })); }
  return { tanks: tanks.map((t) => rec(t.name, t)), log, supplies, deleted: [] };
}
// what the app's phone files would hold for those lists
const files = (lists) => { const f = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) { const t = J(lists[n] || []); f[`fishroom/${n}.json`] = t; f[`fishroom/${n}.json.new`] = t; } return f; };
module.exports = { make, files };
if (require.main === module) { const t0 = Date.now(), L = make(); console.log(Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v.length])), `${(J(L).length / 1e6).toFixed(1)} MB`, `${Date.now() - t0} ms`); }
