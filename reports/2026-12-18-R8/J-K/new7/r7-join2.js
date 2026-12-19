// R7: joinGone text join on a row whose text came from its history ("lots" with old entries), the other side types a
// number in Edit Tank (logged as a Count, as the card does). Plus a case-only rename.
// Run: node r7-join2.js   (REPO env)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, clone, sync, runIn, tankOf } = R;
const out = [];
const view = (l) => (tankOf(l, "t").livestock || []).map((x) => `${x.name} ${J(x.count)}`).join(", ");
const say = (label, got, want, extra = "") => out.push(`${got === want ? "OK   " : "WRONG"} ${label}: ${got}${got === want ? "" : `   (want ${want})`}${extra ? "\n      " + extra : ""}`);
const L0 = () => mk([{ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count: "lots" }, { name: "Otto", count: 3 }] }],
  [ent("t", "added", "Cherry Shrimp", 20, "2025-01-01"), ent("t", "loss", "Cherry Shrimp", 3, "2025-02-01")]);
const type40 = (l) => { const rs = clone(tankOf(l, "t").livestock); rs[0].count = 40; runIn(l, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } });
  runIn(l, L.fishLog, { tank: "t", type: "count", what: "Cherry Shrimp", count: 40, note: "Changed in Edit Tank (was lots)", extra: { hand: true } }); };
for (const [label, first, second] of [["phone Sale 5, dashboard types 40 in Edit Tank later", "phone", "ha"], ["dashboard Sale 5, phone types 40 later", "ha", "phone"]]) {
  const l = L0(), phone = clone(l), ha = clone(l), b = S.baseOf(phone), side = { phone, ha };
  runIn(side[first], L.fishLog, { tank: "t", what: "Cherry Shrimp", type: "sale", count: 5, price: 1 });
  type40(side[second]);
  const s = sync(phone, ha, b);
  say(label, `${view(phone)} | ${view(ha)}`, 'Cherry Shrimp 40, Otto 3 | Cherry Shrimp 40, Otto 3', `notes ${J(s.recount.notes)}`);
}
{ const l = L0(), phone = clone(l), ha = clone(l), b = S.baseOf(phone);
  type40(ha); runIn(phone, L.fishLog, { tank: "t", what: "Cherry Shrimp", type: "sale", count: 5, price: 1 });
  runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("dashboard types 40, phone Sale 5 (later), dashboard Loss 1 Otto last", `${view(phone)} | ${view(ha)}`, 'Cherry Shrimp 35, Otto 2 | Cherry Shrimp 35, Otto 2', `notes ${J(s.recount.notes)}`); }
console.log(out.join("\n")); require("fs").writeFileSync(require("path").join(__dirname, "out/r7-join2" + (process.env.TAG || "") + ".txt"), out.join("\n") + "\n");
