// R6: the two cases AGENTS.md now covers. (1) "When the number before the first Count could only be reached from a
// negative start, the Count is taken as having matched." (2) A row an entry made, given text in Edit Tank.
// Run: node r6-agents.js   (REPO env)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, go, clone, sync, runIn, tankOf } = R;
const out = [], out2 = [];
const row = (l, nm) => (tankOf(l, "t").livestock || []).find((x) => x.name === nm);
const cnt = (l, nm) => { const r = row(l, nm); return r ? r.count : "(no row)"; };
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
const res = (g) => R.res(g.r);
const W = { tank: "t", what: "Neon" };
// (1a) Neon 13; old log Added 10 (01-01), Count 8 "(was 4)" (02-01), Added 5 (03-01). Start from "(was 4)" = 4 - 10 < 0.
// "Count taken as having matched": the number before the Count was 8, so deleting the Count changes nothing (13).
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "count", "Neon", 8, "2026-02-01", { note: "Count (was 4)" }), ent("t", "added", "Neon", 5, "2026-03-01")];
  const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 13 }, { name: "Otto", count: 3 }] }], lg);
  let g = go(l, L.fishLog, { ...W, type: "added", count: 0 + 1 }); say("negative start: first touch Added 1", cnt(g.lists, "Neon"), 14, `base ${J(row(g.lists, "Neon").base)}`);
  g = go(l, L.fishLogRemove, { id: lg[1].id }); say("  delete the old Count 8 (taken as matched: no change)", cnt(g.lists, "Neon"), 13, res(g));
  g = go(l, L.fishLog, { ...W, type: "loss", count: 9, date: "2026-01-15" }); say("  Loss 9 dated 2026-01-15 (8 there if the Count matched)", g.r.result.ok ? "saved " + cnt(g.lists, "Neon") : g.r.result.error, "Only 8 Neon On 2026-01-15"); }
// (1b) Count 12 "(was 4)" after Added 10: "(was 4)" start -6, matched start 2 (>= 0)
{ const lg = [ent("t", "added", "Neon", 10, "2026-01-01"), ent("t", "count", "Neon", 12, "2026-02-01", { note: "Count (was 4)" }), ent("t", "added", "Neon", 5, "2026-03-01")];
  const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 17 }, { name: "Otto", count: 3 }] }], lg);
  let g = go(l, L.fishLog, { ...W, type: "added", count: 1 }); say("negative '(was)' start, matched start 2: base n", row(g.lists, "Neon").base.n, 2);
  g = go(l, L.fishLogRemove, { id: lg[1].id }); say("  delete the old Count 12", cnt(g.lists, "Neon"), 17, res(g)); }
// (2) a row an entry made, then given text in Edit Tank
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Otto", count: 3 }] }], []);
  let g = go(l, L.fishLog, { tank: "t", what: "Guppy", type: "added", count: 5 }); const aid = P(g.lists.log[g.lists.log.length - 1].description).id;
  say("made row: Added 5 Guppy makes the row", cnt(g.lists, "Guppy"), 5, `base ${J(row(g.lists, "Guppy").base)}`);
  const rs = tankOf(g.lists, "t").livestock.map((x) => ({ ...x })); rs.find((x) => x.name === "Guppy").count = "lots";
  g = go(g.lists, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } }); say("  Edit Tank 'lots'", cnt(g.lists, "Guppy"), "lots", `${res(g)} · base ${J(row(g.lists, "Guppy").base)}`);
  const G1 = g.lists;
  g = go(G1, L.fishLog, { tank: "t", what: "Guppy", type: "sale", count: 2, price: 1 }); say("  then Sale 2", cnt(g.lists, "Guppy"), "lots", res(g));
  g = go(G1, L.fishLog, { tank: "t", what: "Guppy", type: "sale", count: 9, price: 1 }); say("  then Sale 9 (more than the 5 logged)", g.r.result.ok ? cnt(g.lists, "Guppy") : g.r.result.error, "lots", res(g));
  g = go(G1, L.fishLog, { tank: "t", what: "Guppy", type: "count", count: 20 }); const cid = P(g.lists.log[g.lists.log.length - 1].description).id; say("  then Count 20", cnt(g.lists, "Guppy"), 20);
  let g2 = go(g.lists, L.fishLogRemove, { id: cid }); say("    then delete the Count", cnt(g2.lists, "Guppy"), "lots", res(g2));
  g2 = go(G1, L.fishLogRemove, { id: aid }); say("  delete the Added 5 that made the row (text typed after it)", cnt(g2.lists, "Guppy"), "lots", res(g2));
  g2 = go(G1, L.fishEdit, { id: aid, changes: { what: "Platy" } }); say("  move the Added 5 to Platy", `${J(cnt(g2.lists, "Guppy"))} / Platy ${J(cnt(g2.lists, "Platy"))}`, '"lots" / Platy 5', res(g2));
  // two devices: phone types the text, dashboard Sale 1 at the same time
  const phone = clone(go(l, L.fishLog, { tank: "t", what: "Guppy", type: "added", count: 5 }).lists), ha = clone(phone); let b = S.baseOf(phone); b = sync(phone, ha, b).base;
  const rs2 = tankOf(phone, "t").livestock.map((x) => ({ ...x })); rs2.find((x) => x.name === "Guppy").count = "lots"; runIn(phone, L.fishTankUpdate, { tank: "t", changes: { livestock: rs2 } });
  runIn(ha, L.fishLog, { tank: "t", what: "Guppy", type: "sale", count: 1, price: 1 });
  let s = sync(phone, ha, b); b = s.base;
  say("  two devices: phone Edit Tank 'lots', dashboard Sale 1 (later), sync", `${J(cnt(phone, "Guppy"))} | ${J(cnt(ha, "Guppy"))}`, '"lots" | "lots"', `notes ${J(s.recount.notes)}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r6-agents.txt"), out.join("\n") + "\n");
// (3) the same two-device case on a plain number row: phone Edit Tank text, dashboard Sale later (not a Count)
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 30 }, { name: "Otto", count: 3 }] }], [ent("t", "added", "Neon", 30, "2026-01-01")]);
  const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  const rs = tankOf(phone, "t").livestock.map((x) => ({ ...x })); rs[0].count = "lots"; runIn(phone, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } });
  runIn(ha, L.fishLog, { ...W, type: "sale", count: 1, price: 1 });
  const s = sync(phone, ha, b);
  out2.push(`${J(cnt(phone, "Neon")) === '"lots"' ? "OK   " : "WRONG"} number row: phone Edit Tank 'lots', dashboard Sale 1 (later), sync: ${J(cnt(phone, "Neon"))} | ${J(cnt(ha, "Neon"))}   (want "lots" | "lots")\n      notes ${J(s.recount.notes)}`); }
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 30 }, { name: "Otto", count: 3 }] }], [ent("t", "added", "Neon", 30, "2026-01-01")]);
  const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  const rs = tankOf(phone, "t").livestock.map((x) => ({ ...x })); rs[0].count = 25; runIn(phone, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } });
  runIn(phone, L.fishLog, { ...W, type: "count", count: 25, note: "Changed in Edit Tank (was 30)", extra: { hand: true } }); // as the card does
  runIn(ha, L.fishLog, { ...W, type: "sale", count: 1, price: 1 });
  const s = sync(phone, ha, b);
  out2.push(`${cnt(phone, "Neon") === 24 ? "OK   " : "WRONG"} number row: phone Edit Tank 25, dashboard Sale 1 (later), sync: ${J(cnt(phone, "Neon"))} | ${J(cnt(ha, "Neon"))}   (want 24 | 24)\n      notes ${J(s.recount.notes)}`); }
// text typed on the phone, the dashboard logs on ANOTHER row of the same tank later
{ const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 30 }, { name: "Otto", count: 3 }] }], [ent("t", "added", "Neon", 30, "2026-01-01")]);
  const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  const rs = tankOf(phone, "t").livestock.map((x) => ({ ...x })); rs[0].count = "lots"; runIn(phone, L.fishTankUpdate, { tank: "t", changes: { livestock: rs } });
  runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  out2.push(`${J(cnt(phone, "Neon")) === '"lots"' ? "OK   " : "WRONG"} number row: phone Edit Tank Neon 'lots', dashboard Loss 1 Otto (later), sync: ${J(cnt(phone, "Neon"))} | ${J(cnt(ha, "Neon"))}   (want "lots" | "lots")\n      notes ${J(s.recount.notes)}`); }
console.log(out2.join("\n"));
require("fs").appendFileSync(require("path").join(__dirname, "out/r6-agents.txt"), out2.join("\n") + "\n");
