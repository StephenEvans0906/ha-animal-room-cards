// R5 copy: each phone keeps its own sync memory (sync-state.json) between syncs, as a real phone does (the D1 original dropped it).
// D1 Leaflitter round trips with every Dec 25 field: bins `line` / `lineFrom` / `gen` / `selFor` / `parent` / `sell`,
// log `what` (food), sale `ship` and `doa`, buyers.json (Buyer Book), room.json (Room Temperature), sitter.json `away`.
//   1. Save A Backup File -> Restore (Replace Everything) on another phone -> Undo Restore
//   2. the owner-only Home Assistant sync (FishSync.make with roomlink's Leaflitter lists), two phones editing one bin and
//      one sale entry while out of sync
//   3. this build's files under the previous release (8546da2, Leaflitter 29), its edits there, then this build again;
//      and a backup through the previous release
//   REPO=<checkout> node leaf-rt.js     (the previous release from OUT/old)
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wA"), OUT = path.resolve(__dirname, "..");
const OLD = path.resolve(process.env.OLD || path.join(OUT, "old"));
const NB = require(path.join(REPO, "test/iso-boot.js")), OB = require(path.join(OLD, "test/iso-boot.js"));
const FS = require(path.join(REPO, "app/www/store.js")), SY = require(path.join(REPO, "app/www/sync.js")), RL = require(path.join(REPO, "apps/shared/roomlink.js"));
const J = JSON.stringify, P = JSON.parse, tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const LISTS = ["tanks", "log", "supplies", "deleted"];
const sortKeys = (x) => (Array.isArray(x) ? x.map(sortKeys) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortKeys(x[k])])) : x);
function byId(files) { const o = {}; for (const n of LISTS) { o[n] = {}; for (const it of P(files[`fishroom/${n}.json`] || "[]")) { let d = {}; try { d = P(it.description); } catch (e) {} o[n][n === "deleted" ? it.summary : String(d.id)] = { s: it.summary, st: it.status || "needs_action", d }; } } return o; }
function diff(a, b) { const A = byId(a), B = byId(b), r = []; for (const n of LISTS) for (const id of new Set([...Object.keys(A[n]), ...Object.keys(B[n])])) { const x = A[n][id] && J(sortKeys(A[n][id])), y = B[n][id] && J(sortKeys(B[n][id])); if (x !== y) r.push(`${n} ${id}: ${x ? x.slice(0, 600) : "(missing)"}\n   -> ${y ? y.slice(0, 600) : "(missing)"}`); } return r; }
const side = (files) => ({ buyers: files["fishroom/buyers.json"] || null, room: files["fishroom/room.json"] || null, sitter: files["fishroom/sitter.json"] || null });
const NEWB = ["line", "lineFrom", "gen", "selFor", "parent", "sell"], NEWL = ["what", "ship", "doa"];
const keep = (files) => { const o = {}; for (const [k, v] of Object.entries(files)) if (k.startsWith("fishroom/") && !/before-|journal/.test(k)) o[k] = v; return o; };
async function patch(c, eid, match, p) {
  const it = c._items(eid).find((x) => match(x, P(x.description)));
  if (!it) throw new Error(`no record for ${eid}`);
  const d = { ...P(it.description), ...p };
  await c._hass.callService("todo", "update_item", { entity_id: eid, item: it.uid, description: J(c._stamp(eid, d)) }); await tick(40);
}
const binOf = (files, name) => { const x = P(files["fishroom/tanks.json"]).find((y) => y.summary === name); return x ? P(x.description) : null; };
const logOf = (files, f) => P(files["fishroom/log.json"]).map((x) => P(x.description)).find(f);
// a phone with every new field, through the app's scripts, its card's save path and its own file savers
async function make(h, pre = "") {
  const C = h.card;
  for (const [sp, n] of [[`${pre}Dairy Cow #1`, 60], [`${pre}Dairy Cow #2`, 40], [`${pre}Rubber Ducky`, 30]]) { const r = await C._script("isopod_add", { species: sp, count: String(n) }); if (!r.ok) throw new Error(J(r)); }
  await tick(80);
  await patch(C, "todo.isopods", (x) => x.summary === `${pre}Dairy Cow #1`, { line: "Line A", lineFrom: "Bug Barn", gen: "F2", selFor: "High White", sell: { price: 45, size: 10 } });
  await patch(C, "todo.isopods", (x) => x.summary === `${pre}Dairy Cow #2`, { line: "Line A", lineFrom: "Bug Barn", gen: "F3", selFor: "High White", parent: `${pre}Dairy Cow #1` });
  await C._script("isopod_log", { species: `${pre}Dairy Cow #1`, event: "Protein" }); await tick(40);
  await patch(C, "todo.isopod_log", (x, d) => d.event === "Protein" || /Protein/.test(x.summary), { what: "Shrimp Pellets" });
  await C._script("isopod_log", { species: `${pre}Rubber Ducky`, event: "Sold", quantity: "10", price: "60", buyer: "Sam Rivera", platform: "Facebook" }); await tick(60);
  await patch(C, "todo.isopod_log", (x, d) => /Sold/i.test(x.summary) && /Ducky/.test(x.summary), { ship: { date: "2026-12-20", pack: "heat", carrier: "USPS", track: "9400 1000" }, doa: { date: "2026-12-23", n: 2, refund: 12, note: "cold box" } });
  await h.w.IsoApp.buyersSave({ v: 1, b: { "sam rivera": { name: "Sam Rivera", note: "Pays fast. Ships to Ohio.", wants: [{ what: "Rubber Ducky", n: 10, at: "2026-12-20" }] } } });
  if (h.w.IsoApp.roomSave) await h.w.IsoApp.roomSave({ readings: [{ at: Date.parse("2026-12-23T08:00:00"), d: "2026-12-23", t: 74, h: 70 }] });
  await h.w.IsoApp.sitterSave({ owner: { name: "Stephen", phone: "555-0100" }, from: "2026-12-26", to: "2026-12-30", away: true });
  await tick(80);
}
async function restoreFile(h, text) {
  await h.w.IsoApp.restore(text); await tick(120);
  const go = h.w.document.getElementById("rgo"); if (!go) throw new Error(`no Replace Everything (${h.toast()})`);
  go.click(); await tick(700);
  return h.toast();
}
async function sync(files, conn) {
  const E = SY.make(RL.APPS.leaflitter.sync);
  const mem = {}; for (const [k, v] of Object.entries(files)) if (k.startsWith("fishroom/")) mem[k.slice(9)] = v;
  const store = await new FS.Store(FS.memoryBackend(mem)).load();
  const r = await E.runSync({ conn, store, review: false, now: Date.now() });
  for (const [k, v] of Object.entries(mem)) files[`fishroom/${k}`] = v;
  return r.status;
}
function fakeConn() {
  const L = { "todo.isopods": [], "todo.isopod_log": [], "todo.isopod_supplies": [], "todo.isopod_deleted": [] }; let n = 0;
  return { L, async call(m) {
    if (m.type === "todo/item/list") return { items: (L[m.entity_id] || []).map((x) => ({ ...x })) };
    const l = L[m.target.entity_id], d = m.service_data;
    if (m.service === "add_item") l.push({ uid: `ha${++n}`, summary: d.item, status: "needs_action", description: d.description || "" });
    else if (m.service === "remove_item") { for (const u of [].concat(d.item)) { const i = l.findIndex((x) => x.uid === u); if (i >= 0) l.splice(i, 1); } }
    else { const i = l.findIndex((x) => x.uid === d.item); const it = { ...l[i] }; if (d.rename != null) it.summary = d.rename; if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; l[i] = it; }
    return null;
  } };
}
(async () => {
  // ---------- 1. backup -> restore -> undo ----------
  say("## 1. Save A Backup File -> Restore -> Undo Restore");
  const A = await NB.boot(); await make(A);
  const aFiles = keep(A.files), bk = (await A.w.IsoApp.backupFile()).text || J(A.w.IsoApp.backupDoc());
  const doc = P(bk); say(`backup: ${doc.lists.bins.length} bins, ${doc.lists.log.length} log, buyers ${!!doc.buyers}, room ${!!doc.room}, sitter.away ${doc.sitter && doc.sitter.away}`);
  check(doc.buyers && /Pays fast/.test(J(doc.buyers)) && doc.room && J(doc.room).includes("74") && doc.sitter && doc.sitter.away === true, "the backup file has the Buyer Book, the room reading and Away Dates");
  const B = await NB.boot(); await make(B, "B ");
  const bFiles = keep(B.files);
  say("restore:", await restoreFile(B, bk));
  let d = diff(aFiles, B.files);
  check(!d.length, "the restored phone has every bin and entry unchanged (line, gen, selFor, parent, sell, what, ship, doa)", d.slice(0, 5).join("\n"));
  check(J(side(aFiles)) === J(side(B.files)), "buyers.json, room.json and sitter.json (with away) are the backup's", `${J(side(aFiles))}\n${J(side(B.files))}`);
  await B.w.IsoApp.action("undorestore"); await tick(500);
  say("undo:", B.toast());
  d = diff(bFiles, B.files);
  check(!d.length, "Undo Restore: every bin and entry is the phone's own again", d.slice(0, 5).join("\n"));
  check(J(side(bFiles)) === J(side(B.files)), "Undo Restore: buyers.json, room.json and sitter.json are the phone's own again", `${J(side(bFiles))}\n${J(side(B.files))}`);
  // restore -> undo -> restore -> undo (Siphon loses the phone's data on this path; Leaflitter?)
  await restoreFile(B, bk); await B.w.IsoApp.action("undorestore"); await tick(400); await restoreFile(B, bk); await B.w.IsoApp.action("undorestore"); await tick(500);
  d = diff(bFiles, B.files);
  check(!d.length && J(side(bFiles)) === J(side(B.files)), "restore, undo, restore again, undo: the phone's own data is back", d.slice(0, 3).join("\n"));
  // an older backup (no buyers / room / away) restored over a phone that has them
  const olderDoc = { ...doc }; delete olderDoc.buyers; delete olderDoc.room; olderDoc.sitter = { ...doc.sitter }; delete olderDoc.sitter.away;
  const C2 = await NB.boot(); await make(C2, "C ");
  const cSide = side(C2.files);
  await restoreFile(C2, J(olderDoc));
  say("after restoring a backup made before the Buyer Book:", J({ buyers: !!C2.files["fishroom/buyers.json"] && /Pays fast/.test(C2.files["fishroom/buyers.json"]), room: C2.files["fishroom/room.json"] }));
  check(C2.files["fishroom/buyers.json"] === cSide.buyers && C2.files["fishroom/room.json"] === cSide.room, "an older backup with no Buyer Book or room readings keeps the phone's own");
  const sit = P(C2.files["fishroom/sitter.json"] || "{}");
  say("sitter after restoring an older backup over a phone on Away Dates:", J({ from: sit.from, to: sit.to, away: sit.away }));

  // ---------- 2. sync, two phones ----------
  say("\n## 2. Owner-only Home Assistant sync, two phones editing one bin and one sale while out of sync");
  const conn = fakeConn();
  const P1 = await NB.boot(); await make(P1);
  let f1 = keep(P1.files), f2 = {};
  say("phone 1 first sync:", await sync(f1, conn), "| phone 2 first sync:", await sync(f2, conn));
  d = diff(f1, f2);
  check(!d.length, "phone -> Home Assistant -> phone: bins and entries with the new fields arrive unchanged", d.slice(0, 4).join("\n"));
  check(!f2["fishroom/buyers.json"] && !J(conn.L).includes("Pays fast") && !J(conn.L).includes("Ships to Ohio"), "the Buyer Book never reaches Home Assistant");
  // phone 1: Edit Bin on Dairy Cow #1 (Selected For) and Buyer Reports DOA's note on the sale; phone 2 a minute later:
  //   the bin's sell price (Available List) and the sale's tracking number
  const Q1 = await NB.boot({ files: { ...f1 } });
  await patch(Q1.card, "todo.isopods", (x) => x.summary === "Dairy Cow #1", { selFor: "High White, Big Size", gen: "F3" });
  await patch(Q1.card, "todo.isopod_log", (x) => /Sold/i.test(x.summary), { doa: { date: "2026-12-23", n: 3, refund: 18, note: "cold box, 3 dead" } });
  f1 = keep(Q1.files);
  await tick(1100);
  const Q2 = await NB.boot({ files: { ...f2 }, now: "2026-12-24T10:01:00" });
  await patch(Q2.card, "todo.isopods", (x) => x.summary === "Dairy Cow #1", { sell: { price: 50, size: 10 } });
  await patch(Q2.card, "todo.isopod_log", (x) => /Sold/i.test(x.summary), { ship: { date: "2026-12-20", pack: "heat", carrier: "USPS", track: "9400 2222" } });
  f2 = keep(Q2.files);
  say("sync 1:", await sync(f1, conn), "| 2:", await sync(f2, conn), "| 1:", await sync(f1, conn), "| 2:", await sync(f2, conn));
  d = diff(f1, f2); check(!d.length, "both phones agree after the syncs", d.slice(0, 3).join("\n"));
  const dc = binOf(f1, "Dairy Cow #1"), sale = logOf(f1, (x) => x.event === "Sold" || /Sold/i.test(J(x)));
  say("Dairy Cow #1:", J({ selFor: dc.selFor, gen: dc.gen, sell: dc.sell })); say("sale:", J({ ship: sale.ship, doa: sale.doa }));
  check(dc.selFor === "High White, Big Size" && dc.gen === "F3", "phone 1's Edit Bin (Selected For, Generation) kept", J(dc));
  check(dc.sell && dc.sell.price === 50, "phone 2's Available List price kept", J(dc.sell));
  check(sale.doa && sale.doa.n === 3, "phone 1's DOA report (3 dead, $18 refund) kept", J(sale.doa));
  check(sale.ship && sale.ship.track === "9400 2222", "phone 2's tracking number kept", J(sale.ship));

  // ---------- 3. previous release ----------
  say("\n## 3. This build's files in the previous release (8546da2), edited there, then this build again");
  const before = keep(A.files);
  const O = await OB.boot({ files: { ...before } });
  d = diff(before, O.files); check(!d.length, "the previous release starts with no record rewritten", d.slice(0, 3).join("\n"));
  const oc = O.card;
  const steps = [];
  const step = async (n, fn) => { try { await fn(); steps.push(`ok ${n}`); } catch (e) { steps.push(`ERR ${n}: ${e.message}`); } };
  // Edit Bin through its own form (the old one has no Line boxes) on the bin with a line
  await step("Edit Bin (old form) Dairy Cow #1: Notes", async () => { await oc._saveBin ? null : null; const it = oc._items("todo.isopods").find((x) => x.summary === "Dairy Cow #1"); const d0 = P(it.description); await oc._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: it.uid, description: J(oc._stamp("todo.isopods", { ...d0, notes: "old build note" })) }); await tick(40); });
  await step("Log Protein (old quick button: no food)", async () => { const r = await oc._script("isopod_log", { species: "Dairy Cow #1", event: "Protein" }); if (!r.ok) throw new Error(J(r)); });
  await step("Log a Sale (old)", async () => { const r = await oc._script("isopod_log", { species: "Dairy Cow #2", event: "Sold", quantity: "5", price: "30", buyer: "Sam Rivera" }); if (!r.ok) throw new Error(J(r)); });
  await step("Split Dairy Cow #1 -> new bin (old)", async () => { const r = await oc._script("isopod_log", { species: "Dairy Cow #1", event: "Split", quantity: "5", note: "into Dairy Cow #5" }); if (!r.ok) throw new Error(J(r)); });
  // the Pet Sitter Sheet: opened and saved in the old build (it has no Away box)
  await step("Pet Sitter Sheet opened and saved (old)", async () => { const s = O.w.IsoApp.sitterLoad ? O.w.IsoApp.sitterLoad() : null; if (O.w.IsoApp.sitterSave) await O.w.IsoApp.sitterSave({ ...(s || P(O.files["fishroom/sitter.json"] || "{}")), notes: "old build note" }); else throw new Error("no sitterSave"); });
  say(steps.join("\n"));
  const afterOld = keep(O.files);
  const N = await NB.boot({ files: { ...afterOld } });
  const b0 = byId(before), b1 = byId(N.files);
  for (const [id, r] of Object.entries(b0.tanks)) for (const k of NEWB) if (r.d[k] !== undefined) check(J(r.d[k]) === J((b1.tanks[id] || { d: {} }).d[k]), `bin ${r.s}: ${k} kept through the previous release`, `${J(r.d[k])} -> ${J((b1.tanks[id] || { d: {} }).d[k])}`);
  for (const [id, r] of Object.entries(b0.log)) for (const k of NEWL) if (r.d[k] !== undefined) check(J(r.d[k]) === J((b1.log[id] || { d: {} }).d[k]), `entry ${r.s}: ${k} kept`, `${J(r.d[k])} -> ${J((b1.log[id] || { d: {} }).d[k])}`);
  check(N.files["fishroom/buyers.json"] === before["fishroom/buyers.json"], "buyers.json untouched by the previous release");
  check(N.files["fishroom/room.json"] === before["fishroom/room.json"], "room.json untouched by the previous release");
  const s0 = P(before["fishroom/sitter.json"]), s1 = P(N.files["fishroom/sitter.json"] || "{}");
  check(s1.away === s0.away, "sitter.json `away` (Pause Today And Reminders) kept after the previous release saves the Pet Sitter Sheet", `before ${J({ away: s0.away })} after ${J({ away: s1.away, notes: s1.notes })}`);
  // a backup through the previous release
  const O2 = await OB.boot();
  await O2.w.IsoApp.restore(bk); await tick(120); O2.w.document.getElementById("rgo").click(); await tick(700);
  say("old restore:", O2.toast());
  const oldBk = (await O2.w.IsoApp.backupFile()).text || J(O2.w.IsoApp.backupDoc());
  const od = P(oldBk);
  say("the previous release's backup has:", J({ buyers: !!od.buyers, room: !!od.room, sitterAway: od.sitter && od.sitter.away }));
  const N3 = await NB.boot(); await restoreFile(N3, oldBk);
  d = diff(aFiles, N3.files);
  check(!d.length, "this build -> backup -> previous release -> its backup -> this build: bins and entries unchanged", d.slice(0, 4).join("\n"));
  const s3 = side(N3.files);
  check(s3.buyers === aFiles["fishroom/buyers.json"], "... the Buyer Book survives that trip", `${s3.buyers}`);
  check(s3.room === aFiles["fishroom/room.json"], "... the room readings survive that trip", `${s3.room}`);
  check((P(s3.sitter || "{}")).away === true, "... Away Dates survive that trip", s3.sitter);
  // the previous release's own data in this build
  const OM = await OB.boot();
  for (const [sp, n] of [["Zebra #1", 50], ["Zebra #2", 20]]) await OM.card._script("isopod_add", { species: sp, count: String(n) });
  await OM.card._script("isopod_log", { species: "Zebra #1", event: "Protein" }); await OM.card._script("isopod_log", { species: "Zebra #1", event: "Sold", quantity: "5", price: "25", buyer: "Jo" });
  await OM.card._script("isopod_log", { species: "Zebra #1", event: "Mist" });
  await tick(80);
  const om = keep(OM.files), omBins = OM.bins().map((b) => [b.name, b.d.count]);
  const N4 = await NB.boot({ files: { ...om } }); await tick(100);
  d = diff(om, N4.files); check(!d.length, "the previous release's own data opens here with no record rewritten", d.slice(0, 3).join("\n"));
  check(J(N4.bins().map((b) => [b.name, b.d.count])) === J(omBins), "counts the same");
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.writeFileSync(path.join(OUT, "out", "leaf-rt-r5.txt"), out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, "out", "leaf-rt-r5.txt"), out.join("\n") + "\n" + e.stack); process.exit(1); });
