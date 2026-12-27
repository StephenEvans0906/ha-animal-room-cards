// Leaflitter owner sync joins a record changed on both sides field by field (Duet D1 #4; sync.js `mergeFields`, set for
// Leaflitter's lists in apps/shared/roomlink.js): phone 1's Edit Bin Line / Generation / Selected For and phone 2's later
// note both survive; a sale's DOA report from one phone and its tracking number from the other both survive; a field
// changed on both sides takes the newer record's value. Siphon's own tank join is unchanged (its tests cover it).
const path = require("path");
const ROOT = path.join(__dirname, "..");
const FS = require(path.join(ROOT, "app/www/store.js")), SY = require(path.join(ROOT, "app/www/sync.js")), RL = require(path.join(ROOT, "apps/shared/roomlink.js"));
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const P = JSON.parse, J = JSON.stringify;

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
// one phone: its files in memory (the sync memory, sync-state.json, kept between syncs as on a real phone)
const phone = (files) => ({ files });
async function sync(ph, conn) {
  const E = SY.make(RL.APPS.leaflitter.sync);
  const store = await new FS.Store(FS.memoryBackend(ph.files)).load();
  const r = await E.runSync({ conn, store, review: false });
  return r.status;
}
const list = (ph, l) => P(ph.files[`${l}.json`] || "[]");
const rec = (ph, l, id) => { const it = list(ph, l).find((x) => P(x.description).id === id); return it ? P(it.description) : null; };
const edit = (ph, l, id, fn, at) => { const items = list(ph, l); const it = items.find((x) => P(x.description).id === id); const d = fn(P(it.description)); d.updated = at; it.description = J(d); ph.files[`${l}.json`] = J(items); };

(async () => {
  check(Array.isArray(RL.APPS.leaflitter.sync.mergeFields) && ["tanks", "log", "supplies"].every((l) => RL.APPS.leaflitter.sync.mergeFields.includes(l)), "Leaflitter's lists are joined field by field");
  const conn = fakeConn();
  const t0 = Date.parse("2026-12-24T10:00:00");
  const bin = { uid: "b1", summary: "Dairy Cow #1", status: "needs_action", description: J({ id: "bin-1", added: "Dec 24, 2026", count: "60", updated: t0, v: 1 }) };
  const sale = { uid: "l1", summary: "Dec 20 · Rubber Ducky · Sold 10 · $60", status: "needs_action", description: J({ type: "event", id: "e1", date: "2026-12-20", sortKey: 1, species: "Rubber Ducky", event: "Sold", qty: 10, price: 60, buyer: "Sam", doa: { date: "2026-12-23", n: 2, refund: 12 }, updated: t0, v: 1 }) };
  const p1 = phone({ "tanks.json": J([bin]), "log.json": J([sale]), "supplies.json": "[]", "deleted.json": "[]" }), p2 = phone({});
  check((await sync(p1, conn)) === "done" && (await sync(p2, conn)) === "done", "both phones' first syncs");
  check(rec(p2, "tanks", "bin-1") && rec(p2, "log", "e1"), "phone 2 has the bin and the sale");
  // phone 1: Edit Bin sets the Line; a DOA report updated. Phone 2, 5 minutes later: a note; the tracking number.
  edit(p1, "tanks", "bin-1", (d) => ({ ...d, line: "Line A", gen: "F2", selFor: "High White" }), t0 + 60000);
  edit(p1, "log", "e1", (d) => ({ ...d, doa: { date: "2026-12-23", n: 3, refund: 18 } }), t0 + 60000);
  edit(p2, "tanks", "bin-1", (d) => ({ ...d, notes: "moved to the top shelf" }), t0 + 300000);
  edit(p2, "log", "e1", (d) => ({ ...d, ship: { date: "2026-12-20", pack: "heat", carrier: "USPS", track: "94002222" } }), t0 + 300000);
  const st = [await sync(p1, conn), await sync(p2, conn), await sync(p1, conn), await sync(p2, conn)];
  check(st.every((x) => x === "done"), `the syncs (${st.join(", ")})`);
  for (const [nm, ph] of [["phone 1", p1], ["phone 2", p2]]) {
    const b = rec(ph, "tanks", "bin-1"), e = rec(ph, "log", "e1");
    check(b.line === "Line A" && b.gen === "F2" && b.selFor === "High White" && b.notes === "moved to the top shelf", `${nm}: phone 1's Line fields and phone 2's note are both kept (${J(b)})`);
    check(e.doa && e.doa.n === 3 && e.doa.refund === 18 && e.ship && e.ship.track === "94002222", `${nm}: phone 1's DOA report and phone 2's tracking number are both kept`);
  }
  const ha = P(conn.L["todo.isopods"][0].description);
  check(ha.line === "Line A" && ha.notes === "moved to the top shelf", "Home Assistant has the joined bin too");
  // the same field changed on both: the newer change wins
  edit(p1, "tanks", "bin-1", (d) => ({ ...d, notes: "phone 1's note" }), t0 + 400000);
  edit(p2, "tanks", "bin-1", (d) => ({ ...d, notes: "phone 2's newer note", gen: "F3" }), t0 + 500000);
  edit(p1, "tanks", "bin-1", (d) => ({ ...d, selFor: "Orange" }), t0 + 450000);
  await sync(p1, conn); await sync(p2, conn); await sync(p1, conn);
  const b1 = rec(p1, "tanks", "bin-1"), b2 = rec(p2, "tanks", "bin-1");
  check(b1.notes === "phone 2's newer note" && b1.gen === "F3" && b1.selFor === "Orange" && J(b1) === J(b2), `changed on both: the newer note; each side's other change kept (${J(b1)})`);
  // a field removed on one side stays removed
  edit(p2, "tanks", "bin-1", (d) => { const o = { ...d }; delete o.selFor; return o; }, t0 + 600000);
  edit(p1, "tanks", "bin-1", (d) => ({ ...d, count: "55" }), t0 + 610000);
  await sync(p1, conn); await sync(p2, conn); await sync(p1, conn);
  const b3 = rec(p1, "tanks", "bin-1");
  check(!("selFor" in b3) && b3.count === "55" && J(b3) === J(rec(p2, "tanks", "bin-1")), `a field taken out on one phone stays out; the other's count kept (${J(b3)})`);
  if (failed) { console.log(`test2750: ${failed} failed`); process.exit(1); }
  console.log("test2750: all passed");
})().catch((e) => { console.error(e); process.exit(1); });
