// Data safety rig (tests 780-789): random but valid phone data, made through the app's own scripts (FishLogic) plus the odd
// fields real records carry, and helpers to export it the way Export → Full Backup does, restore it into a fresh phone and
// compare. Not a test itself. FUZZ=<n> sets how many data sets the fuzz tests make (default keeps each test under ~60 s).
const FishStore = require("../app/www/store.js");
const FishLogic = require("../app/www/fishlogic.js");

// a small seeded random (mulberry32), so a failure names a seed that makes it again
function rng(seed) {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  return r;
}
const ODD = ["🐟", "🦐", "🌿", "🐌", "💧", "👨‍👩‍👧", "🏳️‍🌈", "é", "ñ", "ü", "日本", "中文", "한국", "עברית", "العربية", "Ω", "™", "½", "°", "\"", "'", "\\", "/", "<b>", "&amp;", "${x}", "`", "{", "}", "[", "]", ",", ";", "\t", "\n", "\r\n", "\u200B", "\u00A0", "\uFEFF", "%", "#", "?", "=", "+", "·", " · "];
const WORDS = ["Neon", "Tetra", "Cherry", "Shrimp", "Betta", "Pleco", "Planted", "Reef", "Bowl", "Nano", "Big", "Blue", "Tank", "Guppy", "Moss", "Java", "Fern", "Corydoras", "Snail", "Axolotl", "Discus", "Angel", "Straße", "Ünder", "Éclair"];
// (no "ß" at the start of a word: Title Case makes it "SS", one character longer, so a 200-character name would grow past the cap)
// a name: mostly ordinary words, sometimes odd characters or emoji, sometimes very long (the card keeps up to 200)
function name(r, max = 200) {
  let s = "";
  const n = r.chance(0.1) ? r.int(20, 60) : r.int(1, 4);
  for (let i = 0; i < n; i++) { s += (i ? " " : "") + (r.chance(0.25) ? r.pick(ODD) + r.pick(WORDS) : r.pick(WORDS)); }
  if (r.chance(0.05)) s = r.pick(["🐟🐟🐟", "Tank #1", "\"Quoted\" Tank", "Back\\slash", "A, B; C", "=SUM(A1)", "<script>x</script>"]);
  s = s.slice(0, max);
  return s.trim() ? s : "Tank";
}
const pad = (n) => String(n).padStart(2, "0");
const date = (r) => `${r.int(2019, 2027)}-${pad(r.int(1, 12))}-${pad(r.int(1, 28))}`;
const KINDS = ["wc", "test", "loss", "birth", "filter", "dose", "sale", "count", "added", "note", "trim", "molt", "berried", "expense", "feed", "treat"];

// apply FishLogic ops to plain lists (what the Store does, without saving)
function apply(lists, ops) {
  let n = 0;
  for (const op of ops) {
    const l = lists[op.list];
    if (op.op === "add") l.push({ uid: `u${Date.now().toString(36)}-${++apply.seq}`, summary: op.summary, status: op.status === "completed" ? "completed" : "needs_action", description: op.description == null ? "" : String(op.description) });
    else { const i = l.findIndex((x) => x.uid === op.uid); if (i < 0) continue; if (op.op === "remove") l.splice(i, 1); else l[i] = { ...l[i], ...(op.rename != null ? { summary: String(op.rename) } : {}), ...(op.description != null ? { description: String(op.description) } : {}), ...(op.status ? { status: op.status } : {}) }; }
    n++;
  }
  return n;
}
apply.seq = 0;

// one random data set: tanks (some archived, some with plants, gear, doses, water values, custom fields), log entries of every
// kind through fishLog, some removed (deletion records), supplies, money, settings-like extras
function dataSet(seed, size = 1, FishLogic = require("../app/www/fishlogic.js")) {
  const r = rng(seed);
  const lists = { tanks: [], log: [], supplies: [], deleted: [] };
  let now = Date.UTC(2026, 0, 1) + r.int(0, 300) * 864e5;
  const run = (fn, args) => { now += r.int(1, 5000); const { result, ops } = fn(lists, args, { now, tz: r.pick(["America/Phoenix", "America/New_York", "Pacific/Honolulu", "UTC", undefined]) }); if (result.ok) apply(lists, ops); return result; };
  const nt = r.int(0, Math.max(1, Math.round(6 * size)));
  const tankNames = [];
  for (let i = 0; i < nt; i++) {
    const nm = name(r);
    const ch = {
      group: r.pick(["Fish", "Shrimp", "Invert", "Amphibian", "Plants"]), size: `${r.int(1, 300)} gal`, volume: r.int(1, 300), volumeUnit: "gal",
      wcDays: r.pick([0, 7, 10, 14, 30]), feedDays: r.pick([0, 1, 2]), food: r.chance(0.5) ? name(r) : "", started: r.chance(0.7) ? date(r) : "",
      waterPreset: r.pick(["planted", "community", "shrimp", "custom"]),
      waterParams: [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6, hi: 7.6 }, ...(r.chance(0.3) ? [{ k: "c_" + r.int(1, 99), name: name(r, 40), unit: r.pick(["ppm", "mg/L", ""]), lo: 0, hi: r.int(1, 50) }] : [])],
      livestock: [],
      equipmentList: r.chance(0.6) ? [{ name: name(r, 60), kind: r.pick(["canister", "hob", "sponge"]), every: r.pick([14, 30, 60]), ...(r.chance(0.5) ? { last: date(r) } : {}) }] : [],
      doses: r.chance(0.3) ? [{ what: name(r, 60), amt: r.int(1, 20), unit: "mL", every: r.pick([1, 7]) }] : [],
      notes: r.chance(0.4) ? name(r, 400) + "\nline two" : "",
    };
    if (r.chance(0.3)) ch.plants2 = [{ id: `p${i}`, name: name(r, 80), cells: ["fl", "mc"], tags: r.chance(0.5) ? ["wood"] : [], added: date(r), ...(r.chance(0.3) ? { gone: date(r) } : {}) }];
    if (r.chance(0.15)) ch.archived = true;
    if (r.chance(0.1)) { ch.archived = true; ch.archivedWhy = "limit"; }
    if (r.chance(0.1)) ch.paused = true; // a frozen / paused tank
    const res = run(FishLogic.fishTankUpdate, { add: true, tank: nm, changes: ch });
    if (res.ok) tankNames.push(nm);
  }
  const ne = r.int(0, Math.round(40 * size));
  for (let i = 0; i < ne; i++) {
    const ev = r.pick(KINDS);
    const a = { type: ev, date: date(r) };
    if (tankNames.length && r.chance(0.9)) a.tank = r.pick(tankNames);
    if (["added", "loss", "sale", "count", "birth", "molt", "berried"].includes(ev)) { a.what = r.chance(0.7) ? r.pick(["Neon Tetra", "Cherry Shrimp", "Otocinclus", "Mystery Snail"]) : name(r, 200); if (r.chance(0.9)) a.count = r.int(0, 50); }
    if (ev === "wc") a.pct = r.int(5, 100);
    if (ev === "sale" || ev === "expense" || (ev === "added" && r.chance(0.5))) { a.price = r.chance(0.5) ? r.int(0, 500) : Math.round(r() * 100000) / 100; a.cat = r.pick(["Fish", "Shrimp", "Plants", "Food", "Equipment", "Other"]); }
    if (ev === "sale" && r.chance(0.6)) a.buyer = name(r, 60);
    if (ev === "test") a.extra = { p_ph: Math.round(r() * 80) / 10, p_temp: r.int(60, 90), ...(r.chance(0.3) ? { p_no3: r.int(0, 80) } : {}) };
    if (ev === "dose") a.extra = { amount: r.int(1, 30), unit: "mL" };
    if (ev === "expense" && r.chance(0.3)) a.extra = { ...(a.extra || {}), order: r.pick(["open", "arrived", "cancelled"]), seller: name(r, 40), fee: r.int(0, 20) };
    if (r.chance(0.4)) a.note = name(r, 600);
    if (r.chance(0.1)) a.what = ((a.what || "") + r.pick(ODD)).slice(0, 200);
    run(FishLogic.fishLog, a);
  }
  // some deletes (deletion records), some edits of a tank (rename everywhere)
  const nd = r.int(0, Math.min(5, lists.log.length));
  for (let i = 0; i < nd; i++) { const it = r.pick(lists.log); const d = JSON.parse(it.description); run(FishLogic.fishLogRemove, { id: d.id }); }
  if (tankNames.length && r.chance(0.3)) { const from = r.pick(tankNames); const to = name(r); const res = run(FishLogic.fishTankUpdate, { tank: from, changes: { name: to } }); if (res.ok) tankNames[tankNames.indexOf(from)] = to; }
  // supplies (the card writes these straight to the list)
  const ns = r.int(0, Math.round(4 * size));
  for (let i = 0; i < ns; i++) { now += 1000; lists.supplies.push({ uid: `s${seed}-${i}`, summary: name(r), status: r.chance(0.2) ? "completed" : "needs_action", description: JSON.stringify({ id: `sup-${now}-${i}`, name: name(r), kind: r.pick(["food", "med", "test"]), qty: r.int(0, 9), low: r.int(0, 3), price: r.int(0, 60), updated: now, v: 1 }) }); }
  return lists;
}

// Export → Full Backup, as the card writes it (cards/animal-room-cards.js `_exportFile`): summary, status, description of every item
const exportDoc = (lists, exported = new Date().toISOString()) => JSON.stringify({ format: "fish-room-backup", version: 1, exported, lists: { tanks: raw(lists.tanks), log: raw(lists.log), supplies: raw(lists.supplies), notes: [], deleted: raw(lists.deleted) } }, null, 2);
const raw = (l) => l.map((x) => ({ summary: x.summary, status: x.status, description: x.description }));
// what a list holds, without the phone-only uid
const shape = (lists) => FishStore.LISTS.map((n) => raw(lists[n] || []));

// a phone whose files live in memory; fail(name, text) may throw to make a write fail
function phone(files = {}, fail = null) {
  const b = FishStore.memoryBackend(files);
  const w = b.write;
  b.write = async (name, text) => { if (fail) fail(name, text); return w(name, text); };
  return b;
}
async function fresh(files = {}, fail = null) { return new FishStore.Store(phone(files, fail)).load(); }

const FUZZ = Number(process.env.FUZZ) || 0;
module.exports = { rng, name, date, dataSet, exportDoc, raw, shape, phone, fresh, FishStore, FishLogic, FUZZ, ODD };
