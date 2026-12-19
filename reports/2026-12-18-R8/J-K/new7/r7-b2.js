// R7: R6 blocker 2 through the real sync.js (planSync) and the app's after-sync recount (fishRecount), as new/rlib.js
// sync() does it (the same steps as app.js: planSync, apply both sides, fish_recount with the phone's rows from before,
// a follow-up sync when the recount changed something).
// Run: node r7-b2.js   (REPO env; REPO=/root/w/r7-J/cae2d884 for the R6 code)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, go, clone, sync, runIn, tankOf } = R;
const out = [];
const row = (l, nm) => (tankOf(l, "t").livestock || []).find((x) => x.name === nm);
const cnt = (l, nm) => { const r = row(l, nm); return r ? r.count : "(no row)"; };
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
const both = (p, h, nm) => `${J(cnt(p, nm))} | ${J(cnt(h, nm))}`;
const start = () => {
  const lg = [ent("t", "added", "Neon", 5, "2026-01-01"), ent("t", "added", "Neon", 5, "2026-02-01"), ent("t", "added", "Otto", 3, "2026-01-01")];
  const l = mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 10 }, { name: "Otto", count: 3 }] }], lg);
  return { l, lg };
};
// A: the R6 blocker. Dashboard deletes the old Added 5 (Neon's first touch there): Neon 5. Then the phone logs Added 2
// Otto (its tank record is newer). Sync: Neon 5, Otto 5.
{ const { l, lg } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  const rd = runIn(ha, L.fishLogRemove, { id: lg[1].id }); runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "added", count: 2 });
  const s = sync(phone, ha, b);
  say("A dashboard deletes old Added 5 on Neon (first touch), phone Added 2 Otto later; sync", both(phone, ha, "Neon") + " · Otto " + both(phone, ha, "Otto"), "5 | 5 · Otto 5 | 5", `delete: ${R.res(rd)} · notes ${J(s.recount.notes)} · HA Neon base ${J(row(ha, "Neon").base)}`);
  const s2 = sync(phone, ha, s.base); say("A  second sync, nothing new", both(phone, ha, "Neon"), "5 | 5", `notes ${J(s2.recount.notes)}`); }
// B: the reverse. Phone deletes the old Added 5; the dashboard then logs Added 2 Otto (HA's tank record is newer).
{ const { l, lg } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLogRemove, { id: lg[1].id }); runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "added", count: 2 });
  const s = sync(phone, ha, b);
  say("B phone deletes old Added 5 on Neon, dashboard Added 2 Otto later; sync", both(phone, ha, "Neon") + " · Otto " + both(phone, ha, "Otto"), "5 | 5 · Otto 5 | 5", `notes ${J(s.recount.notes)}`); }
// C: the dashboard's delete, the phone changes the tank by Edit Tank (wcDays) instead of a log
{ const { l, lg } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(ha, L.fishLogRemove, { id: lg[1].id });
  runIn(phone, L.fishTankUpdate, { tank: "t", changes: { wcDays: 3, livestock: tankOf(phone, "t").livestock } });
  const s = sync(phone, ha, b);
  say("C dashboard deletes old Added 5 on Neon, phone Edit Tank (water change days) later; sync", both(phone, ha, "Neon"), "5 | 5", `wcDays ${tankOf(ha, "t").wcDays} · notes ${J(s.recount.notes)}`); }
// D: the dashboard edits the old Added 5 to 1 (first touch: Neon 6), phone Added 2 Otto later
{ const { l, lg } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(ha, L.fishEdit, { id: lg[1].id, changes: { count: 1 } }); runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "added", count: 2 });
  const s = sync(phone, ha, b);
  say("D dashboard edits old Added 5 → 1 on Neon (first touch), phone Added 2 Otto later; sync", both(phone, ha, "Neon"), "6 | 6", `notes ${J(s.recount.notes)}`); }
// E: dashboard backdates an old entry (date edit) - no number change - and Sale 3 Neon; phone logs on Otto later
{ const { l, lg } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(ha, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 3, price: 1 }); runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("E dashboard Sale 3 Neon (first touch), phone Loss 1 Otto later; sync", both(phone, ha, "Neon") + " · Otto " + both(phone, ha, "Otto"), "7 | 7 · Otto 2 | 2", `notes ${J(s.recount.notes)}`); }
// F: both touch Neon: dashboard deletes the old Added 5, phone Sale 1 Neon later
{ const { l, lg } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(ha, L.fishLogRemove, { id: lg[1].id }); runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  const s = sync(phone, ha, b);
  say("F dashboard deletes old Added 5, phone Sale 1 Neon later (both touch); sync", both(phone, ha, "Neon"), "4 | 4", `notes ${J(s.recount.notes)}`); }
// G: the dashboard deletes the old Added on Neon, the phone deletes the old Added on Otto later (both first touches)
{ const { l, lg } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(ha, L.fishLogRemove, { id: lg[1].id }); runIn(phone, L.fishLogRemove, { id: lg[2].id });
  const s = sync(phone, ha, b);
  say("G dashboard deletes Neon's old Added 5, phone deletes Otto's old Added 3 later; sync", both(phone, ha, "Neon") + " · Otto " + both(phone, ha, "Otto"), "5 | 5 · Otto 0 | 0", `notes ${J(s.recount.notes)}`); }
// H: two sync rounds. Round 1 as A; round 2: dashboard deletes the other old Added 5, phone Added 1 Otto later
{ const { l, lg } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(ha, L.fishLogRemove, { id: lg[1].id }); runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "added", count: 2 });
  let s = sync(phone, ha, b);
  runIn(ha, L.fishLogRemove, { id: lg[0].id }); runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "added", count: 1 });
  s = sync(phone, ha, s.base);
  say("H two rounds of A (second: the other old Added 5 deleted on the dashboard)", both(phone, ha, "Neon") + " · Otto " + both(phone, ha, "Otto"), "0 | 0 · Otto 6 | 6", `notes ${J(s.recount.notes)}`); }
// I: a voice entry on HA (incremental, no base) after the phone's touch, HA newer
{ const { l, lg } = start(); const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  runIn(phone, L.fishLogRemove, { id: lg[1].id });
  // the voice script: fishLog without fx-row rules is the app port; HA's Jinja is incremental. Here as the dashboard does (fishLog).
  runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "sale", count: 1, price: 1 });
  const s = sync(phone, ha, b);
  say("I phone deletes old Added 5 on Neon, dashboard Sale 1 Otto later; sync", both(phone, ha, "Neon") + " · Otto " + both(phone, ha, "Otto"), "5 | 5 · Otto 2 | 2", `notes ${J(s.recount.notes)}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r7-b2" + (process.env.TAG || "") + ".txt"), out.join("\n") + "\n");
