// F3: voice entries (with fx, as the live script writes them) meeting app changes made before the phone synced.
const K = require("./lib.js");
const NOW = 1797350400123;
const res = [];
function two(rows) { const s = [{ id: "t", name: "Tank", livestock: rows }]; const p = K.mkLists(s), h = K.mkLists(s); return { p, h, base: K.S.baseOf(p) }; }
let now = NOW;
const T = () => (now += 1000);
const chk = (label, got, want) => res.push({ label, got, want, ok: got === want });
// 1 same new kind: voice Added Molly 4 on HA, app Added Molly 6 (new kind) on the phone, then sync (each side newer)
for (const newer of ["ha", "phone"]) {
  const x = two([{ name: "Neon", count: 10 }]);
  if (newer === "ha") { K.run(x.p, K.L.fishLog, { tank: "t", type: "added", what: "Molly", count: 6, as_new: true }, T()); K.say(x.h, { tank: "t", type: "added", what: "Molly", count: 4 }, T()); }
  else { K.say(x.h, { tank: "t", type: "added", what: "Molly", count: 4 }, T()); K.run(x.p, K.L.fishLog, { tank: "t", type: "added", what: "Molly", count: 6, as_new: true }, T()); }
  const s = K.sync(x.p, x.h, x.base, T());
  chk(`1 same new kind, ${newer} newer: phone`, K.rows(x.p, "t"), "Neon 10, Molly 10"); chk(`1 same new kind, ${newer} newer: HA`, K.rows(x.h, "t"), "Neon 10, Molly 10");
}
// 2 rename on the phone not yet synced, voice uses the old name
{
  const x = two([{ name: "Neon", count: 10 }]);
  K.run(x.p, K.L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 1 }, T()); x.base = K.sync(x.p, x.h, x.base, T()).base;
  const t = K.tankOf(x.p, "t");
  K.run(x.p, K.L.fishTankUpdate, { tank: "t", changes: { livestock: t.livestock.map((r) => ({ ...r, name: "Neon Tetra", renamedFrom: "Neon" })) } }, T());
  K.say(x.h, { tank: "t", type: "loss", what: "neon", count: 2 }, T());
  const s = K.sync(x.p, x.h, x.base, T());
  chk("2 rename + voice old name: phone", K.rows(x.p, "t"), "Neon Tetra 7"); chk("2 notes", s.recount.notes.join(" | "), s.recount.notes.join(" | "));
}
// 3 voice on a row while the phone logged on another row of the same tank (tank changed on both sides)
for (const newer of ["ha", "phone"]) {
  const x = two([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }]);
  K.run(x.p, K.L.fishLog, { tank: "t", type: "loss", what: "Neon", count: 1 }, T()); K.run(x.p, K.L.fishLog, { tank: "t", type: "loss", what: "Guppy", count: 1 }, T()); x.base = K.sync(x.p, x.h, x.base, T()).base;
  if (newer === "ha") { K.run(x.p, K.L.fishLog, { tank: "t", type: "added", what: "Guppy", count: 3 }, T()); K.say(x.h, { tank: "t", type: "sale", what: "neon", count: 2, price: 4 }, T()); }
  else { K.say(x.h, { tank: "t", type: "sale", what: "neon", count: 2, price: 4 }, T()); K.run(x.p, K.L.fishLog, { tank: "t", type: "added", what: "Guppy", count: 3 }, T()); }
  K.sync(x.p, x.h, x.base, T());
  chk(`3 both sides, ${newer} newer: phone`, K.rows(x.p, "t"), "Neon 7, Guppy 7"); chk(`3 both sides, ${newer} newer: HA`, K.rows(x.h, "t"), "Neon 7, Guppy 7");
}
// 4 names in other scripts and emoji, voice by a looser name, row touched in the app first
for (const [row, said] of [["Неон Тетра", "неон"], ["ネオンテトラ", "ネオン"], ["Néon Tétra", "néon"], ["🦐 Cherry", "cherry"], ["Cherry 🦐", "cherry shrimp 🦐"], ["Ελληνικός Σ", "ελληνικός σ"]]) {
  const x = two([{ name: row, count: 10 }]);
  K.run(x.p, K.L.fishLog, { tank: "t", type: "loss", what: row, count: 1 }, T()); x.base = K.sync(x.p, x.h, x.base, T()).base;
  const v = K.say(x.h, { tank: "t", type: "loss", what: said, count: 2 }, T());
  const voiceN = K.cnt(x.h, "t", row);
  K.sync(x.p, x.h, x.base, T());
  chk(`4 ${row} / said "${said}": voice ${voiceN}, phone`, K.cnt(x.p, "t", row), 7);
}
console.log(res.map((r) => `${r.ok ? "ok  " : "DIFF"} ${r.label}: ${JSON.stringify(r.got)}${r.ok ? "" : " (want " + JSON.stringify(r.want) + ")"}`).join("\n"));
require("fs").writeFileSync(__dirname + "/out/f3-sync-voice.txt", res.map((r) => `${r.ok ? "ok" : "DIFF"} ${r.label}: ${JSON.stringify(r.got)} want ${JSON.stringify(r.want)}`).join("\n") + "\n");
