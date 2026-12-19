// R6: an old entry with no animal named counts on the only row of a one-row tank (not an Added), and on no row once the
// tank has two rows (AGENTS.md). Old voice entries without a word and without fx, as the pre-Dec-16 voice script wrote them.
// Run: node r6-noname.js   (REPO env)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, go, clone, sync, runIn, tankOf } = R;
const out = [];
const cnt = (l, nm) => { const r = (tankOf(l, "t").livestock || []).find((x) => x.name === nm); return r ? r.count : "(no row)"; };
const all = (l) => (tankOf(l, "t").livestock || []).map((x) => `${x.name} ${J(x.count)}`).join(", ");
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
const res = (g) => R.res(g.r);
const BD = "Blue Dream Shrimp", W = { tank: "t", what: BD };
const noName = (type, count, date) => { const e = ent("t", type, "", count, date, { source: "ha" }); delete e.what; return e; };
// one-row tank: [Blue Dream 28], old log Added 30 (named), Sale 2 (no name)
const one = () => { const lg = [ent("t", "added", BD, 30, "2026-01-01"), noName("sale", 2, "2026-02-01")]; return { lg, l: mk([{ id: "t", name: "T", livestock: [{ name: BD, count: 28 }] }], lg) }; };
{ const { lg, l } = one(); const s = lg[1].id;
  let g = go(l, L.fishLogRemove, { id: s }); say("one row: delete the no-name Sale 2", cnt(g.lists, BD), 30, res(g));
  g = go(l, L.fishEdit, { id: s, changes: { count: 5 } }); say("one row: edit it 2 -> 5", cnt(g.lists, BD), 25, res(g));
  g = go(l, L.fishLog, { ...W, type: "count", count: 40, date: "2026-01-15" }); say("one row: Count 40 dated before it", cnt(g.lists, BD), 38, res(g));
  g = go(l, L.fishLog, { ...W, type: "sale", count: 29, price: 1, date: "2026-02-15" }); say("one row: Sale 29 dated after it (28 there)", g.r.result.ok ? "saved" : g.r.result.error, "Only 28 Blue Dream Shrimp On 2026-02-15");
  g = go(l, L.fishLog, { ...W, type: "loss", count: 1 }); g = go(g.lists, L.fishLogRemove, { id: s }); say("one row: app Loss 1, then delete it", cnt(g.lists, BD), 29, res(g)); }
// a no-name Added on a one-row tank changed no row
{ const lg = [ent("t", "added", BD, 28, "2026-01-01"), noName("added", 3, "2026-02-01")]; const l = mk([{ id: "t", name: "T", livestock: [{ name: BD, count: 28 }] }], lg);
  const g = go(l, L.fishLogRemove, { id: lg[1].id }); say("one row: delete a no-name Added 3 (changed no row)", cnt(g.lists, BD), 28, res(g)); }
// a no-name Count
{ const lg = [noName("count", 30, "2026-01-01"), ent("t", "loss", BD, 2, "2026-02-01")]; const l = mk([{ id: "t", name: "T", livestock: [{ name: BD, count: 28 }] }], lg);
  let g = go(l, L.fishLog, { ...W, type: "loss", count: 1 }); say("one row: no-name Count 30, Loss 2; app Loss 1", cnt(g.lists, BD), 27, `base ${J(tankOf(g.lists, "t").livestock[0].base)}`);
  g = go(l, L.fishLog, { ...W, type: "added", count: 5, date: "2025-12-01" }); say("  Added 5 dated before the no-name Count", cnt(g.lists, BD), 28, res(g)); }
// two rows: no row
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), noName("loss", 2, "2026-02-01")]; const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 10 }, { name: "Otto", count: 3 }] }], lg);
  const g = go(l, L.fishLogRemove, { id: lg[1].id }); say("two rows: delete a no-name Loss 2", all(g.lists), "Neon 10, Otto 3", res(g)); }
// one row, then a second row is added in Edit Tank: before or after the first row got its base
for (const order of ["touched first", "row added first"]) {
  const { lg, l } = one(); let g = { lists: l };
  const addOtto = (lists) => { const rs = tankOf(lists, "t").livestock.map((x) => ({ ...x })); rs.push({ name: "Otto", count: 3, fresh: true }); return go(lists, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } }); };
  if (order === "touched first") { g = go(g.lists, L.fishLog, { ...W, type: "loss", count: 1 }); g = addOtto(g.lists); }
  else { g = addOtto(g.lists); g = go(g.lists, L.fishLog, { ...W, type: "loss", count: 1 }); }
  const before = all(g.lists);
  const g2 = go(g.lists, L.fishLogRemove, { id: lg[1].id });
  const want = order === "touched first" ? `${BD} 29, Otto 3` : `${BD} 27, Otto 3`;
  say(`one row -> two rows (${order}): numbers before the delete`, before, `${BD} 27, Otto 3`);
  say(`  then delete the no-name Sale 2`, all(g2.lists), want, res(g2));
}
// two devices on a one-row tank
{ const { lg, l } = one(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLogRemove, { id: lg[1].id }); runIn(ha, L.fishLog, { ...W, type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("two devices: phone deletes the no-name Sale 2, dashboard Loss 1, sync", `${cnt(phone, BD)} | ${cnt(ha, BD)}`, "29 | 29", `notes ${J(s.recount.notes)}`); }
// Edit Entry giving the no-name entry an animal
{ const { lg, l } = one();
  let g = go(l, L.fishEdit, { id: lg[1].id, changes: { what: BD } }); say("one row: Edit Entry gives the no-name Sale the row's animal", cnt(g.lists, BD), 28, res(g));
  g = go(l, L.fishEdit, { id: lg[1].id, changes: { what: "Otto" } }); say("one row: Edit Entry gives it another animal (Otto)", all(g.lists), `${BD} 30`, res(g)); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r6-noname.txt"), out.join("\n") + "\n");
