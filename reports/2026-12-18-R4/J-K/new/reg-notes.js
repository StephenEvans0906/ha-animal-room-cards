// R3: recount notes after a sync ("Recounted Neon In A: 7 → 10"). Run: node reg-notes.js   (REPO env)
const R = require("./rlib.js");
const { L, S, J, P, ent, mk, rows, clone, sync, runIn } = R;
const out = [];
const start = () => mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }, { name: "Cherry Shrimp", count: "lots" }, { name: "Otto", count: 3 }] }], [ent("a", "added", "Neon", 10, "2026-10-01")]);
function scen(label, phoneSteps, haSteps, want) {
  const phone = start(), ha = clone(phone); let b = S.baseOf(phone);
  // both start with bases (one touch on each row, synced)
  runIn(phone, L.fishLog, { tank: "a", type: "added", what: "Neon", count: 1 }); b = sync(phone, ha, b).base;
  if (label.startsWith("4")) { for (const s of phoneSteps) runIn(phone, ...s); for (const s of haSteps) runIn(ha, ...s); }
  else { for (const s of haSteps) runIn(ha, ...s); for (const s of phoneSteps) runIn(phone, ...s); }
  const shown = rows(phone, "a"), haShown = rows(ha, "a");
  const r = sync(phone, ha, b);
  out.push(`${label}\n      phone showed ${shown} | dashboard showed ${haShown}\n      after sync: phone ${rows(phone, "a")} | HA ${rows(ha, "a")}\n      toast: ${r.recount.notes.length ? "↩️ After Sync: " + r.recount.notes.join(" · ") : "(none)"}${want ? `\n      ${want(r.recount.notes, rows(phone, "a")) ? "OK" : "WRONG"}` : ""}`);
}
scen("1 both sides log on Neon (phone +3, dashboard -1)", [[L.fishLog, { tank: "a", type: "added", what: "Neon", count: 3 }]], [[L.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 }]],
  (n, r) => /Neon 13/.test(r) && n.length === 1);
scen("2 dashboard Count 40 on 'lots'; phone renames Otto later (phone's tank newer)", [[L.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Neon", count: 11 }, { name: "Cherry Shrimp", count: "lots" }, { name: "Oto Cats", count: 3, renamedFrom: "Otto" }] } }]],
  [[L.fishLog, { tank: "a", type: "count", what: "Cherry Shrimp", count: 40 }]], (n, r) => /Cherry Shrimp 40/.test(r));
scen("3 dashboard logs Loss 2 on Neon; phone renames Neon -> Neon Tetra (one row, two changes)", [[L.fishTankUpdate, { tank: "a", changes: { livestock: [{ name: "Neon Tetra", count: 11, renamedFrom: "Neon" }, { name: "Cherry Shrimp", count: "lots" }, { name: "Otto", count: 3 }] } }]],
  [[L.fishLog, { tank: "a", type: "loss", what: "Neon", count: 2 }]], (n, r) => /Neon Tetra 9/.test(r));
scen("4 as 1, but the dashboard logs last (Home Assistant's tank record is newer)", [[L.fishLog, { tank: "a", type: "added", what: "Neon", count: 3 }]], [[L.fishLog, { tank: "a", type: "loss", what: "Neon", count: 1 }]],
  (n, r) => /Neon 13/.test(r) && n.length === 1 && /14 → 13/.test(n[0]));
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/reg-notes.txt"), out.join("\n") + "\n");
