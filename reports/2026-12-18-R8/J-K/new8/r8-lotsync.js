// R8: "lots" rows judged by history position after a sync between the phone and the dashboard (planSync + recount).
// Run: node r8-lotsync.js (REPO env)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, clone, sync, runIn, tankOf } = R;
const out = [];
const cnt = (l, nm) => { const r = (tankOf(l, "t").livestock || []).find((x) => x.name === nm); return r ? r.count : "(no row)"; };
const say = (label, got, want) => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}`);
const lastId = (l) => P(l.log[l.log.length - 1].description).id;
const res = (l, r, nm) => (r.result.ok ? cnt(l, nm) : r.result.error);
const B0 = () => mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }, { name: "Neon", count: 30 }] }],
  [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "loss", "Cherry Shrimp", 3, "2025-02-01"), ent("t", "added", "Neon", 30, "2026-01-01")]);
const CS = { tank: "t", what: "Cherry Shrimp" };
for (const [who, other] of [["phone", "ha"], ["ha", "phone"]]) {
  const l = B0(), s = { phone: clone(l), ha: clone(l) }; const b = S.baseOf(s.phone);
  const r1 = runIn(s[who], L.fishLog, { ...CS, type: "sale", count: 30, price: 60, date: "2026-03-01" }); const sid = lastId(s[who]);
  runIn(s[other], L.fishLog, { ...CS, type: "count", count: 40, date: "2026-06-01" });
  const sy = sync(s.phone, s.ha, b);
  say(`L1 ${who} Sale 30 (2026-03-01) on history "lots"; ${other} Count 40 (2026-06-01) later; sync`, `${J(cnt(s.phone, "Cherry Shrimp"))} | ${J(cnt(s.ha, "Cherry Shrimp"))}`, "40 | 40");
  for (const side of ["phone", "ha"]) {
    const c = clone(s[side]); const r = runIn(c, L.fishEdit, { id: sid, changes: { count: 31 } });
    say(`L1   then ${side} Edit Entry that Sale 30 → 31`, res(c, r, "Cherry Shrimp"), 40);
    const c2 = clone(s[side]); const r2 = runIn(c2, L.fishLog, { ...CS, type: "sale", count: 50, price: 1, date: "2026-05-01" });
    say(`L1   then ${side} new Sale 50 dated 2026-05-01`, res(c2, r2, "Cherry Shrimp"), 40);
    const c3 = clone(s[side]); const r3 = runIn(c3, L.fishLog, { ...CS, type: "sale", count: 50, price: 1, date: "2026-06-02" });
    say(`L1   then ${side} new Sale 50 dated 2026-06-02`, res(c3, r3, "Cherry Shrimp"), "Only 40 Cherry Shrimp On 2026-06-02");
  }
}
// text typed today on one side + Sale 50 today there; the other side logs a Count 20 today later
for (const [who, other] of [["phone", "ha"], ["ha", "phone"]]) {
  const l = B0(), s = { phone: clone(l), ha: clone(l) }; const b = S.baseOf(s.phone);
  runIn(s[who], L.fishTankUpdate, { tank: "t", changes: { livestock: tankOf(s[who], "t").livestock.map((x) => (x.name === "Neon" ? { ...x, count: "lots" } : x)) } });
  runIn(s[who], L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 50, price: 1 }); const sid = lastId(s[who]);
  const sy1 = sync(s.phone, s.ha, b);
  runIn(s[other], L.fishLog, { tank: "t", what: "Neon", type: "count", count: 20 });
  runIn(s[who], L.fishLog, { tank: "t", what: "Cherry Shrimp", type: "loss", count: 1 });
  sync(s.phone, s.ha, sy1.base);
  say(`L2 ${who} 'lots' on Neon 30 + Sale 50 today, sync; ${other} Count 20; sync`, `${J(cnt(s.phone, "Neon"))} | ${J(cnt(s.ha, "Neon"))}`, "20 | 20");
  for (const side of ["phone", "ha"]) {
    const c = clone(s[side]); const r = runIn(c, L.fishEdit, { id: sid, changes: { count: 60 } });
    say(`L2   then ${side} Edit Entry that Sale 50 → 60`, res(c, r, "Neon"), 20);
  }
}
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r8-lotsync.txt"), out.join("\n") + "\n");
