// R3 regression: entries without a row id (old builds, pre-Dec-16 voice) matched to rows by loose name.
// Each case: old data (no base, no fx, no rid), then on the NEW code: delete / edit the loose-named entry, directly and
// after a first app log on the row. Expected numbers: what the old voice script really did to the rows.
// Run: node reg-loose.js   (REPO, REPO_OLD env)
const R = require("./rlib.js");
const { L, OL, ent, mk, rows, res, go, idOf } = R;
const out = [];
function check(label, lists, voiceId, act, want) {
  let l = lists, steps = [];
  if (act.touchFirst) { const g = go(l, L.fishLog, act.touchFirst); l = g.lists; steps.push(`app ${act.touchFirst.type} ${act.touchFirst.what} ${act.touchFirst.count}: ${res(g.r)} -> ${rows(l, "t")}`); }
  const g = act.edit ? go(l, L.fishEdit, { id: voiceId, changes: act.edit }) : go(l, L.fishLogRemove, { id: voiceId });
  steps.push(`${act.edit ? "edit " + JSON.stringify(act.edit) : "delete"} the loose entry: ${res(g.r)} -> ${rows(g.lists, "t")}`);
  const got = rows(g.lists, "t");
  out.push(`${got === want ? "OK   " : "WRONG"} ${label}\n      ${steps.join("\n      ")}${got === want ? "" : `\n      want: ${want}`}`);
}
const T = (ls) => [{ id: "t", name: "T", livestock: ls }];
// 1 plural
{ const log = [ent("t", "added", "Guppy", 10, "2026-10-01"), ent("t", "sale", "guppies", 3, "2026-11-01", { source: "ha" })];
  const l = mk(T([{ name: "Guppy", count: 7 }, { name: "Otto", count: 3 }]), log), v = log[1].id;
  check("plural 'guppies' -> Guppy: delete", l, v, {}, "Guppy 10, Otto 3");
  check("plural: edit count 3->4", l, v, { edit: { count: 4 } }, "Guppy 6, Otto 3");
  check("plural: app Loss 1 first, then delete", l, v, { touchFirst: { tank: "t", type: "loss", what: "Guppy", count: 1 } }, "Guppy 9, Otto 3"); }
// 2 renamed row (old build rename, no base.names)
{ const log = [ent("t", "added", "Cardinals", 10, "2026-10-01"), ent("t", "loss", "Cardinals", 1, "2026-11-01")];
  const l = mk(T([{ name: "Cardinal Tetra", count: 9 }, { name: "Otto", count: 3 }]), log), v = log[1].id;
  check("renamed 'Cardinals' -> Cardinal Tetra: delete", l, v, {}, "Cardinal Tetra 10, Otto 3");
  check("renamed: app Added 1 first, then delete", l, v, { touchFirst: { tank: "t", type: "added", what: "Cardinal Tetra", count: 1 } }, "Cardinal Tetra 11, Otto 3"); }
// 3 'neon' with two Neon rows. The old voice script took the FIRST row containing the word.
{ const log = [ent("t", "added", "Black Neon Tetra", 12, "2026-10-01"), ent("t", "added", "Neon Tetra", 20, "2026-10-01"), ent("t", "loss", "neon", 2, "2026-11-01", { source: "ha" })];
  const l = mk(T([{ name: "Black Neon Tetra", count: 10 }, { name: "Neon Tetra", count: 20 }]), log), v = log[2].id;
  check("'neon', Black Neon Tetra listed first (old voice took it from Black Neon): delete", l, v, {}, "Black Neon Tetra 12, Neon Tetra 20");
  check("same, app Loss 1 Neon Tetra first, then delete", l, v, { touchFirst: { tank: "t", type: "loss", what: "Neon Tetra", count: 1 } }, "Black Neon Tetra 12, Neon Tetra 19"); }
{ const log = [ent("t", "added", "Neon Tetra", 20, "2026-10-01"), ent("t", "added", "Black Neon Tetra", 12, "2026-10-01"), ent("t", "loss", "neon", 2, "2026-11-01", { source: "ha" })];
  const l = mk(T([{ name: "Neon Tetra", count: 18 }, { name: "Black Neon Tetra", count: 12 }]), log), v = log[2].id;
  check("'neon', Neon Tetra listed first (old voice took it from Neon Tetra): delete", l, v, {}, "Neon Tetra 20, Black Neon Tetra 12"); }
// 3b 'tetra' (both rows equally named)
{ const log = [ent("t", "added", "Neon Tetra", 20, "2026-10-01"), ent("t", "added", "Black Neon Tetra", 12, "2026-10-01"), ent("t", "loss", "tetra", 2, "2026-11-01", { source: "ha" })];
  const l = mk(T([{ name: "Neon Tetra", count: 18 }, { name: "Black Neon Tetra", count: 12 }]), log), v = log[2].id;
  check("'tetra' (old voice: first row, Neon Tetra): delete", l, v, {}, "Neon Tetra 20, Black Neon Tetra 12"); }
// 3c Cherry Shrimp / Cherry Barb, 'cherry' (old voice: first row)
{ const log = [ent("t", "added", "Cherry Shrimp", 32, "2026-10-01"), ent("t", "added", "Cherry Barb", 6, "2026-10-01"), ent("t", "loss", "cherry", 2, "2026-11-01", { source: "ha" })];
  const l = mk(T([{ name: "Cherry Shrimp", count: 30 }, { name: "Cherry Barb", count: 6 }]), log), v = log[2].id;
  check("'cherry' (old voice took it from Cherry Shrimp, listed first): delete", l, v, {}, "Cherry Shrimp 32, Cherry Barb 6"); }
// 4 non-Latin and emoji
for (const [row, said] of [["Неон Тетра", "неон"], ["ネオンテトラ", "ネオン"], ["🦐 Cherry", "cherry"], ["Cherry 🦐", "cherry shrimp"], ["🐟", "🐟"], ["Néon Tétra", "néons"]]) {
  const log = [ent("t", "added", row, 10, "2026-10-01"), ent("t", "loss", said, 2, "2026-11-01", { source: "ha" })];
  const l = mk(T([{ name: row, count: 8 }, { name: "Otto", count: 3 }]), log), v = log[1].id;
  check(`'${said}' -> ${row}: delete`, l, v, {}, `${row} 10, Otto 3`);
  check(`'${said}' -> ${row}: app Loss 1 first, then delete`, l, v, { touchFirst: { tank: "t", type: "loss", what: row, count: 1 } }, `${row} 9, Otto 3`);
}
// 5 which row a NEW spoken / typed 'neon' takes: new app port vs the old port (the copy the recorded Jinja proved)
for (const order of [["Black Neon Tetra", "Neon Tetra"], ["Neon Tetra", "Black Neon Tetra"]]) {
  const t = { id: "t", name: "T", livestock: order.map((n) => ({ name: n, count: 10 })) };
  const nw = L.tankEffect(t, "loss", "neon", 1, "2026-12-18", "neon", false, false).tank.livestock.map((x) => `${x.name} ${x.count}`).join(", ");
  const od = OL.tankEffect(t, "loss", "neon", 1, "2026-12-18", "neon", false, false).tank.livestock.map((x) => `${x.name} ${x.count}`).join(", ");
  out.push(`${nw === od ? "SAME " : "DIFF "} Loss 'neon' 1 on [${order.join(", ")}]: new port ${nw} | old port (voice script as recorded) ${od}`);
}
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/reg-loose.txt"), out.join("\n") + "\n");
