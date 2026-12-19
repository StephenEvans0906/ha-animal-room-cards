// Step 1 of J: build a realistic two-year data set with the OLD code (main, 52c4488): its real fishlogic for every
// entry, its sync to put the same data in a fake Home Assistant, its dashboard card for one dashboard log, and its phone
// card (Edit Tank, Edit Entry, Delete) for the last few steps. Writes out/old-phone-files.json (the phone's files, as the
// old app left them), out/old-ha.json (Home Assistant's lists) and out/old-numbers.json.
// Run: node build-old.js
const L = require("./lib.js");
const { OLD, OUT, J, P, tick, req, read, applyOps, numbers, fakeHA, dashboard } = L;
const fs = require("fs"), path = require("path");
const FL = req(OLD, "app/www/fishlogic.js");
const { Store, memoryBackend } = req(OLD, "app/www/store.js");
const Sync = req(OLD, "app/www/sync.js");
const LocalHass = req(OLD, "app/www/localhass.js");

// deterministic randomness
let seed = 20261218; const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

const DAY = 864e5;
const pad = (n) => String(n).padStart(2, "0");
const dstr = (ms) => { const t = new Date(ms); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
const midnight = (ms) => { const t = new Date(ms); t.setHours(0, 0, 0, 0); return t.getTime(); };
const TODAY = midnight(Date.now());
const START = TODAY - 730 * DAY;
const FX_START = TODAY - 30 * DAY; // fx (undo data) only exists on entries from the last month; older builds didn't write it

const lists = { tanks: [], log: [], supplies: [], deleted: [] };
const stats = { entries: 0, voice: 0, deletes: 0, removeNoRevert: 0, edits: 0, handCounts: 0, refused: 0 };
const tankId = {}; // name -> id
function run(svc, args, now, { voice = false, keepFx = false } = {}) {
  const opts = voice ? { now, source: "ha", tz: -420 } : { now };
  const { result, ops } = FL.SCRIPTS[svc](lists, args, opts);
  if (!result.ok) { stats.refused++; return result; }
  for (const op of ops) if (op.op === "add" && op.list === "log") {
    const d = P(op.description);
    // voice (the Home Assistant script) and entries older than fx: no fx
    if ((voice || now < FX_START) && !keepFx) { delete d.fx; op.description = J(d); }
    stats.entries++; if (voice) stats.voice++;
  }
  applyOps(lists, ops, "p");
  return result;
}
const tank = (name) => P(lists.tanks.find((x) => x.summary === name).description);
const rowCount = (name, row) => { const r = (tank(name).livestock || []).find((x) => x.name === row); return r ? r.count : undefined; };

// ---- the tanks ----
const GEAR = {
  "Community 75g": [{ name: "Fluval 407", kind: "canister", every: 60 }, { name: "Air Sponge", kind: "sponge", every: 30 }, { name: "Heater", kind: "heater" }],
  "Shrimp Rack 1": [{ name: "Sponge Filter", kind: "sponge", every: 30 }],
  "Shrimp Rack 2": [{ name: "Sponge Filter", kind: "sponge", every: 30 }],
  "Guppy Grow-out": [{ name: "AquaClear 50", kind: "hob", every: 30 }],
  "Betta 5g": [{ name: "Nano Sponge", kind: "sponge", every: 45 }],
  "Planted 40B": [{ name: "Oase 350", kind: "canister", every: 90 }, { name: "CO2 Diffuser", kind: "other" }],
  "Quarantine 10g": [{ name: "Sponge", kind: "sponge" }],
  "Pond Tub": [],
  "Axolotl 40": [{ name: "Fluval 307", kind: "canister", every: 60 }],
  "Cichlid 55": [{ name: "FX4", kind: "canister", every: 90 }],
  "Old 29g": [{ name: "HOB 30", kind: "hob", every: 30 }],
};
const STOCK = {
  "Community 75g": [["Neon Tetra", 25, 50], ["Cardinals", 12, 36], ["Corydoras", 6, 30], ["Otocinclus", 4, 16]],
  "Shrimp Rack 1": [["Cherry Shrimp", 20, 40]],
  "Shrimp Rack 2": [["Blue Dream Shrimp", 15, 45], ["Amano Shrimp", 5, 15]],
  "Guppy Grow-out": [["Guppy", 6, 24]],
  "Betta 5g": [["Betta", 1, 18], ["Nerite Snail", 2, 6]],
  "Planted 40B": [["Harlequin Rasbora", 12, 30], ["Nerite Snail", 4, 12]],
  "Quarantine 10g": [],
  "Pond Tub": [["Ricefish", 10, 20]],
  "Axolotl 40": [],
  "Cichlid 55": [["Apistogramma", 2, 60]],
  "Old 29g": [["Platy", 8, 20], ["Zebra Danio", 6, 12]],
};
const WC = { "Community 75g": 7, "Shrimp Rack 1": 14, "Shrimp Rack 2": 14, "Guppy Grow-out": 7, "Betta 5g": 7, "Planted 40B": 7, "Quarantine 10g": 3, "Pond Tub": 0, "Axolotl 40": 7, "Cichlid 55": 7, "Old 29g": 7 };
const STARTDAY = { "Community 75g": 0, "Shrimp Rack 1": 3, "Shrimp Rack 2": 20, "Guppy Grow-out": 40, "Betta 5g": 60, "Planted 40B": 90, "Quarantine 10g": 120, "Pond Tub": 150, "Axolotl 40": 200, "Cichlid 55": 260, "Old 29g": 1 };
const ARCHIVE_DAY = 365; // Old 29g
const LOOSE = { "Neon Tetra": ["neon", "Neon tetra", "neons"], "Cherry Shrimp": ["cherry", "cherry shrimp"], "Guppy": ["guppy", "guppies"], "Blue Dream Shrimp": ["blue dream"], "Ricefish": ["rice fish", "ricefish"], "Apistogramma": ["apisto", "apistos"], "Corydoras": ["cory", "corys"], "Harlequin Rasbora": ["rasbora", "harlequins"] };
const at = (day, h = 18) => START + day * DAY + h * 3600e3 + ri(0, 3599) * 1000;

const order = Object.keys(STARTDAY).sort((a, b) => STARTDAY[a] - STARTDAY[b]);
const lastWc = {}, lastTest = {}, lastClean = {};
const voiceNames = {}; // row -> current name (after renames)
const renamed = { "Community 75g": { day: 330, from: "Cardinals", to: "Cardinal Tetra" }, "Planted 40B": { day: 500, from: "Nerite Snail", to: "Nerites" } };
const deletable = []; // [{id, day}] entries to delete later

for (let day = 0; day <= 726; day++) {
  for (const name of order) {
    if (day === STARTDAY[name]) {
      run("fish_tank_update", { tank: name, add: true, changes: { group: /Shrimp/.test(name) ? "Shrimp" : "Fish", wcDays: WC[name], size: name.match(/\d+g|40B|10g/) ? name.match(/\d+g|40B|10g/)[0] : "", equipmentList: GEAR[name].map((g) => ({ ...g, last: dstr(START + day * DAY) })), livestock: name === "Axolotl 40" ? [{ name: "Axolotl", count: null }] : [] } }, at(day, 10));
      tankId[name] = tank(name).id;
      for (const [what, n, price] of STOCK[name]) run("fish_log", { tank: tankId[name], type: "added", what, count: n, price, as_new: true }, at(day, 11));
    }
    if (day < STARTDAY[name]) continue;
    if (name === "Old 29g" && day >= ARCHIVE_DAY) continue;
    const id = tankId[name], t0 = tank(name), ls = (t0.livestock || []).filter((r) => typeof r.count === "number" || r.count === "lots");
    const now = at(day);
    // routine care
    if (WC[name] && (lastWc[name] == null || day - lastWc[name] >= WC[name] + ri(-1, 1))) { run("fish_log", { tank: id, type: "wc", pct: pick([20, 25, 30, 40, 50]) }, now, { voice: rnd() < 0.15 }); lastWc[name] = day; }
    if (lastTest[name] == null || day - lastTest[name] >= 14 + ri(0, 4)) { run("fish_log", { tank: id, type: "test", extra: { p_ph: pick([6.6, 6.8, 7.0, 7.2, 7.4]), p_no3: pick([5, 10, 20, 40]), p_temp: pick([74, 76, 78, 80]) } }, now + 60e3); lastTest[name] = day; }
    if ((GEAR[name] || []).some((g) => g.every) && (lastClean[name] == null || day - lastClean[name] >= 30 + ri(0, 20))) { const g = pick(GEAR[name].filter((x) => x.every)); run("fish_log", { tank: id, type: "filter", what: g.name }, now + 120e3, { voice: rnd() < 0.2 }); lastClean[name] = day; }
    if (name === "Axolotl 40" && rnd() < 0.05) run("fish_log", { tank: id, type: "feed", what: "worms", amount: 3, extra: { amount: 3, unit: "worms" } }, now + 30e3, { voice: true });
    // renames (Edit Tank, old build: the whole livestock list is sent)
    if (renamed[name] && renamed[name].day === day) {
      const r = renamed[name];
      run("fish_tank_update", { tank: id, changes: { livestock: tank(name).livestock.map((x) => (x.name === r.from ? { ...x, name: r.to } : x)) } }, now + 300e3);
    }
    // livestock events: breeders breed and are sold; other fish are lost now and then and restocked
    for (const row of ls) {
      const breeder = /Cherry|Blue Dream|Guppy|Ricefish|Apistogramma/.test(row.name), lots = row.count === "lots";
      if (rnd() > (breeder ? 0.05 : 0.012)) continue;
      const cur = typeof row.count === "number" ? row.count : 0, r = rnd(), voice = rnd() < 0.14;
      const what = voice && LOOSE[row.name] ? pick(LOOSE[row.name]) : row.name;
      const date = rnd() < 0.15 ? dstr(now - ri(1, 6) * DAY) : undefined; // some backdated
      let res;
      if (breeder && r < 0.45) res = run("fish_log", { tank: id, type: "birth", what, count: ri(2, 12), date }, now + 200e3, { voice });
      else if (breeder && r < 0.8 && (cur > 12 || lots)) res = run("fish_log", { tank: id, type: "sale", what, count: ri(3, Math.min(10, Math.max(3, Math.floor(cur / 3)))), price: ri(10, 60), buyer: pick(["Club auction", "Marketplace", "Dan", "LFS trade"]), cat: /Shrimp/.test(row.name) ? "Shrimp" : "Fish", date }, now + 200e3, { voice });
      else if (!breeder && r < 0.3 && cur < 6) res = run("fish_log", { tank: id, type: "added", what, count: ri(3, 8), price: ri(10, 40), date }, now + 200e3, { voice });
      else if (r < 0.9 || lots) { if (cur > 0 || lots) res = run("fish_log", { tank: id, type: "loss", what, count: 1, date }, now + 200e3, { voice }); }
      else res = run("fish_log", { tank: id, type: "count", what, count: Math.max(0, cur + ri(-2, 2)), date }, now + 200e3, { voice });
      if (res && res.ok && rnd() < 0.08) deletable.push({ id: res.id, day: day + ri(0, 40) });
    }
    // purchases (expenses)
    if (rnd() < 0.02) run("fish_log", { tank: rnd() < 0.5 ? id : undefined, type: "expense", what: pick(["Fish food", "Filter media", "Test kit", "Plants", "Dechlorinator"]), price: ri(6, 45), cat: pick(["Food", "Supplies", "Plants"]) }, now + 400e3);
  }
  // one-off history
  if (day === 120) run("fish_log", { tank: tankId["Quarantine 10g"], type: "added", what: "Neon Tetra", count: 10, price: 20, as_new: true }, at(day, 12));
  if (day === 150) run("fish_move", { from: tankId["Quarantine 10g"], to: tankId["Community 75g"], what: "Neon Tetra", count: 9 }, at(day, 12));
  if (day === 151) run("fish_log", { tank: tankId["Quarantine 10g"], type: "loss", what: "Neon Tetra", count: 1 }, at(day, 12));
  if (day === 300) { run("fish_tank_update", { tank: tankId["Community 75g"], changes: { livestock: tank("Community 75g").livestock.map((x) => (x.name === "Corydoras" ? { ...x, count: (typeof x.count === "number" ? x.count : 0) + 2 } : x)) } }, at(day, 20)); stats.handCounts++; } // Ask box: a count changed with no log entry
  if (day === 360) run("fish_move", { from: tankId["Old 29g"], to: tankId["Community 75g"], what: "Platy", count: Math.max(1, rowCount("Old 29g", "Platy") || 1) }, at(day, 12));
  if (day === ARCHIVE_DAY) run("fish_tank_update", { tank: tankId["Old 29g"], changes: { archived: true } }, at(day, 13));
  if (day === 400) { run("fish_tank_update", { tank: tankId["Shrimp Rack 1"], changes: { livestock: tank("Shrimp Rack 1").livestock.map((x) => (x.name === "Cherry Shrimp" ? { ...x, count: "lots" } : x)) } }, at(day, 20)); stats.handCounts++; }
  if (day === 450) { run("fish_tank_update", { tank: tankId["Pond Tub"], changes: { livestock: tank("Pond Tub").livestock.map((x) => (x.name === "Ricefish" ? { ...x, count: 25 } : x)) } }, at(day, 20)); stats.handCounts++; }
  if (day === 480) run("fish_log", { tank: tankId["Betta 5g"], type: "loss", what: "Nerite Snail", count: 5 }, at(day, 19)); // more than there were: the old rules stop at 0
  if (day === 520) run("fish_log", { tank: tankId["Community 75g"], type: "loss", what: "neons", count: 2 }, at(day, 19), { voice: true }); // a spoken name no row matches: logged, no count changed
  if (day === 700) { run("fish_tank_update", { tank: "Planned 125", add: true, changes: { group: "Fish", wcDays: 7, planned: true, livestock: [{ name: "Rummynose Tetra", count: 0 }, { name: "Bristlenose Pleco", count: null }] } }, at(day, 21)); tankId["Planned 125"] = tank("Planned 125").id; }
  if (day === 705) run("fish_log", { tank: tankId["Axolotl 40"], type: "count", what: "Axolotl", count: 2 }, at(day, 19), { voice: true });
  // deletes due today: most through the old script (puts the tank back, leaves a marker); a few the way older builds did (marker only)
  for (const d of deletable.filter((x) => x.day === day)) {
    if (!lists.log.some((x) => P(x.description).id === d.id)) continue;
    if (rnd() < 0.25) { const it = lists.log.find((x) => P(x.description).id === d.id); applyOps(lists, FL.removeRecord(lists, "log", it.uid, { now: at(day, 21) }).ops, "p"); stats.removeNoRevert++; }
    else { const r = FL.SCRIPTS.fish_log_remove(lists, { id: d.id }, { now: at(day, 21) }); if (r.result.ok) applyOps(lists, r.ops, "p"); }
    stats.deletes++;
  }
  // old Edit Entry: the entry's count changed, the tank left as it was (old builds)
  if (day === 610 || day === 640) {
    const cands = lists.log.filter((x) => { const d = P(x.description); return ["loss", "added", "birth"].includes(d.type) && d.count > 1 && d.date < dstr(START + day * DAY); });
    const it = cands[Math.floor(cands.length * 0.7)]; const d = P(it.description);
    applyOps(lists, [{ op: "update", list: "log", uid: it.uid, description: J({ ...d, count: d.count - 1, updated: at(day, 21) }) }], "p"); stats.edits++;
  }
}
// supplies
const sup = (name, d) => lists.supplies.push({ uid: `s-${name}`, summary: name, status: "needs_action", description: J({ id: `sup-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, ...d, updated: TODAY - 20 * DAY, v: 1 }) });
sup("Prime", { qty: 1, unit: "bottle", low: 1, note: "500 mL" }); sup("Repashy", { qty: 3, unit: "packs", low: 1, expires: "2027-03-01" });
sup("Bacter AE", { qty: 0, unit: "jar", low: 1 }); sup("Filter Floss", { qty: 6, unit: "sheets", low: 2 }); sup("Shrimp King", { qty: 2, unit: "tins", low: 1, expires: "2026-12-30" });

(async () => {
  const counts = { tanks: lists.tanks.length, log: lists.log.length, deleted: lists.deleted.length, supplies: lists.supplies.length };
  // the phone (old Store, memory backend)
  const files = {};
  const st = await new Store(memoryBackend(files)).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = lists[n]; await st.saveList(n); }
  // 1. the old app syncs it to an empty Home Assistant (as when the phone was first linked)
  const ha = fakeHA({ notes: [{ uid: "n1", summary: "Page Settings", status: "needs_action", description: "{}" }] });
  let r = await Sync.runSync({ conn: ha.conn, store: st, review: false });
  if (r.status !== "done" || r.left.length) throw new Error("old sync 1: " + J(r.left || r.status));
  // 2. on the dashboard (old card, old fishlogic): one Loss; and a voice entry (Home Assistant script, no fx)
  const dash = await dashboard(OLD, ha);
  let d1 = await dash.c._script("fish_log", { tank: tankId["Community 75g"], type: "loss", what: "Corydoras", count: 1 });
  if (!d1.ok) throw new Error("old dashboard log: " + J(d1));
  { const res = FL.SCRIPTS.fish_log({ tanks: ha.lists.tanks, log: ha.lists.log }, { tank: "Guppy", type: "birth", what: "guppies", count: 7 }, { now: Date.now(), source: "ha", tz: -420 });
    for (const op of res.ops) { if (op.op === "add") { const d = P(op.description); delete d.fx; op.description = J(d); } }
    for (const op of res.ops) await ha.hass.callService("todo", op.op === "add" ? "add_item" : "update_item", op.op === "add" ? { entity_id: L.EID_OF[op.list], item: op.summary, description: op.description } : { entity_id: L.EID_OF[op.list], item: op.uid, description: op.description }); }
  r = await Sync.runSync({ conn: ha.conn, store: st, review: false });
  if (r.status !== "done" || r.left.length) throw new Error("old sync 2: " + J(r.left || r.status));
  // 3. the old phone card: Edit Tank (a count changed by hand: logs a Count), Edit Entry (old: count only), Delete
  const { JSDOM } = require(path.join(L.NEW, "node_modules/jsdom"));
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(OLD, f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const local = LocalHass.createLocalHass(st, FL);
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const card = w.document.createElement("fish-room-card"); card.setConfig({ type: "custom:fish-room-card", ask: false, title: "Siphon" });
  w.document.body.appendChild(card); card.hass = local.hass; await tick(200);
  const R = card.shadowRoot, $ = (id) => R.getElementById(id);
  const open = async (n) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(n)).click(); await tick(); };
  await open("Guppy Grow-out"); $("editbtn").click(); await tick();
  const grow = [...R.querySelectorAll("#rows_ls .erow")].find((x) => x.querySelector(".r-name") && x.querySelector(".r-name").value === "Guppy");
  if (!grow) { console.log("rows:", [...R.querySelectorAll(".erow")].map((x) => x.dataset.row + ":" + x.dataset.orig), J(tank("Guppy Grow-out").livestock), J(P(st.lists.tanks.find((x) => x.summary === "Guppy Grow-out").description).livestock), R.innerHTML.slice(0, 300)); }
  const was = grow.querySelector(".r-count").value; grow.querySelector(".r-count").value = String(Number(was) + 3);
  $("edsave").click(); await tick(400);
  const editTankToast = toasts[toasts.length - 1];
  $("close") && $("close").click(); await tick();
  // Edit Entry on an older Shrimp Rack 2 Loss: count + 1 (old builds change only the entry)
  await open("Shrimp Rack 2");
  const vis = [...R.querySelectorAll("[data-editlog]")].map((b) => b.dataset.editlog);
  const old1 = st.lists.log.find((x) => vis.includes(x.uid) && ["loss", "birth", "sale", "added"].includes(P(x.description).type) && P(x.description).count > 1);
  if (!old1) throw new Error("no livestock entry in Shrimp Rack 2's recent list");
  R.querySelector(`[data-editlog="${old1.uid}"]`).click(); await tick();
  const lc = $("le_count"); lc.value = String(P(old1.description).count + 1); lc.dispatchEvent(new w.Event("input", { bubbles: true }));
  $("lesave").click(); await tick(300);
  const editEntryToast = toasts[toasts.length - 1];
  $("close") && $("close").click(); await tick();
  // Delete a recent Planted 40B water change (no tank effect) and an older Pond Tub Birth
  const wcIt = st.lists.log.filter((x) => { const d = P(x.description); return d.tankId === tankId["Planted 40B"] && d.type === "wc"; }).pop();
  await card._removeLog("todo.fish_log", wcIt.uid, "Water Change"); await tick(200);
  const birthIt = st.lists.log.filter((x) => { const d = P(x.description); return d.tankId === tankId["Pond Tub"] && d.type === "birth"; }).slice(-2)[0];
  await card._removeLog("todo.fish_log", birthIt.uid, "Birth"); await tick(200);
  const deleteToast = toasts[toasts.length - 1];
  // 4. the old app syncs once more: both sides hold the same data, and the old sync state is saved
  r = await Sync.runSync({ conn: ha.conn, store: st, review: false });
  if (r.status !== "done" || r.left.length) throw new Error("old sync 3: " + J(r.left || r.status));
  const phoneNums = numbers(st.lists), haNums = numbers(ha.lists);
  if (J(phoneNums) !== J(haNums)) throw new Error("phone and HA differ after the old sync");
  fs.writeFileSync(path.join(OUT, "old-phone-files.json"), J(files));
  fs.writeFileSync(path.join(OUT, "old-ha.json"), J(ha.lists));
  fs.writeFileSync(path.join(OUT, "old-numbers.json"), J(phoneNums, null, 1));
  fs.writeFileSync(path.join(OUT, "old-meta.json"), J({ tankId, deletedEntry: P(birthIt.description).id, editedEntry: P(old1.description).id, removedWc: P(wcIt.description).id }, null, 1));
  // how the data adds up: rows whose entries (old rules, by name) don't give the stored count
  const logs = st.lists.log.map((x) => P(x.description));
  const off = [];
  for (const it of st.lists.tanks) { const t = P(it.description); for (const row of t.livestock || []) {
    const mine = logs.filter((o) => o.tankId === t.id && ["added", "birth", "loss", "sale", "count"].includes(o.type) && String(o.what || "").toLowerCase() === row.name.toLowerCase()).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ts - b.ts));
    let n = 0; for (const o of mine) n = o.type === "count" ? o.count : o.type === "added" || o.type === "birth" ? n + o.count : Math.max(0, n - o.count);
    if (n !== row.count) off.push(`${it.summary} / ${row.name}: stored ${J(row.count)}, its entries by exact name give ${n}`);
  } }
  console.log(J({ counts, phone: { tanks: st.lists.tanks.length, log: st.lists.log.length, deleted: st.lists.deleted.length, supplies: st.lists.supplies.length }, stats,
    voiceNoFx: logs.filter((o) => o.source === "ha" && !o.fx).length, noFx: logs.filter((o) => !o.fx).length, archived: Object.keys(phoneNums).filter((k) => k.startsWith("Old 29g")).length,
    toasts: { editTankToast, editEntryToast, deleteToast }, offRows: off }, null, 1));
  console.log("numbers:", J(phoneNums, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
