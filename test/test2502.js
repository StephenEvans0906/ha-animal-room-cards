// Sync (test2502, D1 #3): two devices that changed the same tank, log entry or supply while out of sync keep both changes.
//  - a tank's Away Dates trips (`away`) and Automatic Doses versions (`autoDoses`) are joined trip by trip and version by
//    version (by id): a trip added on each side, a pump line changed on one and added on the other, all kept; a trip deleted
//    on one side (and left alone on the other) stays deleted.
//  - a log entry or supply: the newer record wins, with each field only the other side changed since the last sync kept (a
//    Health case closed Recovered on one phone and noted on the other stays closed, with the note; a Room Equipment
//    piece keeps one side's Every and the other's note). A field both sides changed keeps the newer side's.
//  (Siphon only: Leaflitter and Corkbark, with no mergeTanks, keep the newer record whole, as before.)
const assert = require("assert");
const S = require("../app/www/sync.js");
const J = JSON.stringify;
const item = (uid, summary, d, status = "needs_action") => ({ uid, summary, status, description: J(d) });
const lists = (tanks, log, supplies) => ({ tanks, log, supplies, deleted: [] });
const edit = (it, ch, summary = it.summary) => ({ ...it, summary, description: J({ ...JSON.parse(it.description), ...ch }) });
const desc = (plan, side, list, uid) => { const o = plan[side].find((x) => x.list === list && x.op === "update" && x.uid === uid); return o ? JSON.parse(o.description) : null; };

const tank0 = item("t1", "Reef 40", { id: "reef-40", name: "Reef 40", updated: 100, v: 1,
  away: [{ id: "aw-1", from: "2026-12-02", to: "2026-12-04" }, { id: "aw-0", from: "2026-11-01", to: "2026-11-03" }],
  autoDoses: [{ id: "ad1", sid: "ad1", what: "Easy Green", ml: 3, per: 1, from: "2026-12-01" }] });
const case0 = item("l1", "Health", { id: "hc1", tankId: "reef-40", type: "health", date: "2026-12-15", note: "scratching", updated: 100, v: 1 });
const gear0 = item("s1", "RO/DI", { id: "g1", kind: "gear", every: 6, note: "5-stage", updated: 100, v: 1 });
const start = lists([tank0], [case0], [gear0]);
const base = S.baseOf(start);
// phone A (newer for the case: it wins the record) and Home Assistant (B's edits, newer for the tank and the gear)
const phone = lists(
  [edit(tank0, { updated: 200, away: [...JSON.parse(tank0.description).away, { id: "aw-a", from: "2027-01-05", to: "2027-01-07" }], autoDoses: [{ id: "ad1", sid: "ad1", what: "Easy Green", ml: 3, per: 1, from: "2026-12-01", to: "2026-12-19" }, { id: "ad4", sid: "ad1", what: "Easy Green", ml: 4, per: 1, from: "2026-12-20" }] })],
  [edit(case0, { outcome: "recovered", closed: "2026-12-20", updated: 400 })],
  [edit(gear0, { note: "5-stage, new membrane", updated: 200 })]);
const ha = lists(
  [edit(tank0, { updated: 300, away: [{ id: "aw-1", from: "2026-12-02", to: "2026-12-04" }, { id: "aw-b", from: "2027-01-10", to: "2027-01-12", room: true }], autoDoses: [{ id: "ad1", sid: "ad1", what: "Easy Green", ml: 3, per: 1, from: "2026-12-01" }, { id: "ad5", sid: "ad5", what: "Iron", ml: 1, per: 1, from: "2026-12-20" }] })],
  [edit(case0, { note: "scratching; B: dosed salt", updated: 300 })],
  [edit(gear0, { every: 4, updated: 300 })]);
const plan = S.planSync({ phone, ha, base, now: 500 });

// the tank: the joined record goes to both sides
const tP = desc(plan, "phoneOps", "tanks", "t1"), tH = desc(plan, "haOps", "tanks", "t1");
assert.ok(tP && tH, "the joined tank goes both ways");
assert.deepStrictEqual(tP.away.map((x) => x.id).sort(), ["aw-1", "aw-a", "aw-b"], "both new trips kept, the one B deleted (aw-0) stays deleted");
assert.deepStrictEqual(tP.autoDoses.map((x) => `${x.id}:${x.to || ""}`).sort(), ["ad1:2026-12-19", "ad4:", "ad5:"], "A's change (ad1 ended, ad4 from today) and B's Iron line, all kept");
assert.strictEqual(J(tP.away), J(tH.away)); assert.strictEqual(J(tP.autoDoses), J(tH.autoDoses));
// the Health case: A's Recovered and B's note
const cH = desc(plan, "haOps", "log", "l1");
assert.ok(cH, "the joined case goes to Home Assistant");
assert.deepStrictEqual([cH.outcome, cH.closed, cH.note], ["recovered", "2026-12-20", "scratching; B: dosed salt"]);
const cP = desc(plan, "phoneOps", "log", "l1");
assert.ok(cP && cP.note === cH.note && cP.outcome === "recovered", "and to the phone");
// the gear: B's Every and A's note
const gP = desc(plan, "phoneOps", "supplies", "s1"), gH = desc(plan, "haOps", "supplies", "s1");
assert.deepStrictEqual([gP.every, gP.note], [4, "5-stage, new membrane"]); assert.deepStrictEqual([gH.every, gH.note], [4, "5-stage, new membrane"]);
// a field both sides changed: the newer side's
{
  const p2 = lists([], [edit(case0, { note: "A's note", updated: 200 })], []), h2 = lists([], [edit(case0, { note: "B's note", outcome: "lost", updated: 300 })], []);
  const pl = S.planSync({ phone: p2, ha: h2, base: S.baseOf(lists([], [case0], [])), now: 500 });
  const d = desc(pl, "phoneOps", "log", "l1");
  assert.deepStrictEqual([d.note, d.outcome], ["B's note", "lost"], "the newer side's note, and its outcome");
  assert.ok(!desc(pl, "haOps", "log", "l1"), "Home Assistant already holds it");
}
// the second sync after both sides hold the joined records finds nothing to do
{
  const apply = (L, ops) => { const out = { ...L }; for (const n of ["tanks", "log", "supplies"]) out[n] = L[n].map((it) => { const o = ops.find((x) => x.list === n && x.op === "update" && x.uid === it.uid); return o ? { ...it, ...(o.rename != null ? { summary: o.rename } : {}), description: o.description } : it; }); return out; };
  const P2 = apply(phone, plan.phoneOps), H2 = apply(ha, plan.haOps);
  const again = S.planSync({ phone: P2, ha: H2, base: S.baseOf(H2), now: 600 });
  assert.strictEqual(again.haOps.length + again.phoneOps.length, 0, J([again.haOps, again.phoneOps]));
}
console.log("test2502 ok");
