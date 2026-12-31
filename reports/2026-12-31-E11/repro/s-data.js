// E11 Siphon data: TANKS tanks with YEARS years of history ending 2026-12-30, every entry made by the real fish_log rules
// (app/www/fishlogic.js, as Z7's generator did), each tank's own lists run separately so making it stays fast.
// Per tank and week: a water test with 7 values and a time of day, a water change; every 2 weeks a dose; every month a
// filter clean and a feeding; every quarter a purchase; a few losses, births, sales and notes; 3 livestock rows, 6 plants,
// equipment. Cached in the system temp folder (not in OUT): 50 tanks × 10 years is about 25 MB.
//   const { data } = require("./s-data"); data({ tanks: 50, years: 10 })
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const REPO = path.resolve(process.env.REPO || "/root/w/e11w");
const FL = require(path.join(REPO, "app/www/fishlogic.js"));
const J = JSON.stringify, P = JSON.parse;
const END = Date.parse("2026-12-30T19:00:00Z"); // noon in Phoenix
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SPECIES = ["Neon Tetra", "Cherry Shrimp", "Corydoras", "Guppy", "Otocinclus", "Amano Shrimp", "Endler", "Ember Tetra", "Nerite Snail", "Kuhli Loach", "Harlequin Rasbora", "Bristlenose Pleco"];
const PLANTS = ["Java Fern", "Anubias Nana", "Rotala Rotundifolia", "Cryptocoryne Wendtii", "Amazon Sword", "Monte Carlo", "Vallisneria", "Java Moss", "Bucephalandra", "Ludwigia Repens"];
function build({ tanks: NT = 50, years = 10, seed = 11 } = {}) {
  const R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)];
  let uidN = 0;
  const apply = (lists, ops) => { for (const o of ops) { const L = lists[o.list]; if (o.op === "add") L.push({ uid: `u${++uidN}`, summary: o.summary, status: "needs_action", description: o.description }); else if (o.op === "update") { const i = L.findIndex((x) => x.uid === o.uid); L[i] = { ...L[i], ...(o.rename != null ? { summary: o.rename } : {}), ...(o.description != null ? { description: o.description } : {}), ...(o.status ? { status: o.status } : {}) }; } else if (o.op === "remove") { const i = L.findIndex((x) => x.uid === o.uid); L.splice(i, 1); } } };
  const all = { tanks: [], log: [], supplies: [], deleted: [] };
  const endDay = Math.floor(END / 864e5), day0 = endDay - Math.round(years * 365.25);
  const ds = (d) => new Date(d * 864e5).toISOString().slice(0, 10);
  const start = ds(day0);
  let failed = 0;
  for (let t = 0; t < NT; t++) {
    const id = `t${t + 1}`, name = `Tank ${String(t + 1).padStart(2, "0")} ${pick(["Planted", "Shrimp", "Community", "Reef-Safe", "Grow Out", "Nano"])}`;
    const sp = [...new Set([pick(SPECIES), pick(SPECIES), pick(SPECIES)])];
    const p2 = Array.from({ length: 6 }, (_, i) => ({ id: `p${i + 1}`, name: PLANTS[(t + i) % PLANTS.length], cells: ["mc"], tags: [], added: start, upd: 1 }));
    const wp = [{ k: "temp", lo: 74, hi: 80 }, { k: "ph", lo: 6.5, hi: 7.5 }, { k: "nh3", lo: 0, hi: 0 }, { k: "no2", lo: 0, hi: 0 }, { k: "no3", lo: 0, hi: 40 }, { k: "gh", lo: 4, hi: 8 }, { k: "kh", lo: 2, hi: 6 }];
    const lists = { tanks: [{ uid: `ut${t}`, summary: name, status: "needs_action", description: J({ id, name, group: sp.some((s) => /Shrimp/.test(s)) ? "Shrimp" : "Fish", style: "Planted Freshwater", size: "20 gal", volume: 20, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Micro Pellets", started: start, livestock: [], equipmentList: [{ name: "Canister Filter", kind: "canister", every: 30 }, { name: "Heater", every: 90 }], waterPreset: "planted", waterParams: wp, plants2: p2, testDays: 7, updated: 1, v: 1 }) }], log: [], supplies: [], deleted: [] };
    const run = (args, date) => { const { result, ops } = FL.SCRIPTS.fish_log(lists, { tank: id, ...args, date }, { now: END, tz: -420, source: "app" }); if (result.ok) apply(lists, ops); else failed++; return result.ok; };
    for (const s of sp) run({ type: "added", what: s, count: 20 + Math.floor(R() * 30), price: 20, extra: { cat: "Fish" } }, start);
    for (let d = day0 + 1, w = 0; d <= endDay; d++) {
      const dd = ds(d), dow = (d - day0) % 7;
      if (dow === 0) {
        w++;
        const no3 = Math.round(5 + R() * 35);
        run({ type: "test", extra: { p_temp: 76 + Math.round(R() * 4), p_ph: Math.round((6.6 + R() * 0.8) * 10) / 10, p_nh3: R() < 0.03 ? 0.25 : 0, p_no2: 0, p_no3: no3, p_gh: 5 + Math.round(R() * 3), p_kh: 3 + Math.round(R() * 2), time: `${String(18 + Math.floor(R() * 3)).padStart(2, "0")}:${String(Math.floor(R() * 60)).padStart(2, "0")}` } }, dd);
        run({ type: "wc", pct: pick([20, 25, 30, 50]) }, dd);
        if (w % 2 === 0) run({ type: "dose", what: "Easy Green", amount: 2, unit: "mL" }, dd);
        if (w % 4 === 0) run({ type: "filter", what: "Canister Filter", extra: { act: "Cleaned" } }, dd);
        if (w % 4 === 1) run({ type: "feed", what: "Micro Pellets" }, dd);
        if (w % 13 === 0) run({ type: "expense", what: pick(["Food", "Filter Media", "Test Kit", "Plants", "Dechlorinator"]), price: 5 + Math.floor(R() * 40), extra: { cat: "Supplies" } }, dd);
        if (w % 9 === 0) { const s = pick(sp); run({ type: "loss", what: s, count: 1 }, dd) || run({ type: "added", what: s, count: 10, price: 15, extra: { cat: "Fish" } }, dd); }
        if (w % 17 === 0) run({ type: "birth", what: pick(sp), count: 1 + Math.floor(R() * 5) }, dd);
        if (w % 21 === 0) run({ type: "sale", what: pick(sp), count: 2, price: 6 + Math.floor(R() * 20), buyer: pick(["Club Auction", "LFS", "Facebook"]), extra: { cat: "Fish" } }, dd) || 0;
        if (w % 11 === 0) run({ type: "note", note: `Week ${w} on ${name}: trimmed the stems, a little algae on the glass, cleaned` }, dd);
        if (w % 26 === 0) { const pl = pick(p2); run({ type: "trim", what: pl.name, extra: { plantIds: [pl.id] } }, dd); }
      }
    }
    for (const it of lists.log) { const d = P(it.description); d.id = `${d.id}-${id}`; it.description = J(d); it.uid = `${it.uid}-${id}`; }
    all.tanks.push(...lists.tanks); all.log.push(...lists.log);
  }
  for (let i = 0; i < 40; i++) all.supplies.push({ uid: `us${i}`, summary: `Supply ${i + 1}`, status: "needs_action", description: J({ id: `sup-${i + 1}`, qty: 1 + (i % 9), unit: pick(["bottle", "bag", "pack"]), low: 2, updated: 1, v: 1 }) });
  all.failed = failed;
  return all;
}
function data(opts = {}) {
  const key = J(opts) + fs.readFileSync(path.join(REPO, "app/www/fishlogic.js"), "utf8");
  const f = path.join(os.tmpdir(), `e11-siphon-${crypto.createHash("md5").update(key).digest("hex").slice(0, 10)}.json`);
  if (fs.existsSync(f)) return P(fs.readFileSync(f, "utf8"));
  const d = build(opts); fs.writeFileSync(f, J(d)); return d;
}
// the phone's files for a data set
const files = (d) => ({ "fishroom/tanks.json": J(d.tanks), "fishroom/log.json": J(d.log), "fishroom/supplies.json": J(d.supplies), "fishroom/deleted.json": J(d.deleted) });
module.exports = { data, files, build, END };
if (require.main === module) { const t = Date.now(); const d = data({ tanks: +(process.argv[2] || 50), years: +(process.argv[3] || 10) }); const f = files(d); console.log(`${d.tanks.length} tanks, ${d.log.length} entries (${d.failed} refused), log.json ${(f["fishroom/log.json"].length / 1048576).toFixed(1)} MB, ${Date.now() - t} ms`); const by = {}; d.log.forEach((x) => { const k = P(x.description).type; by[k] = (by[k] || 0) + 1; }); console.log(J(by)); }
