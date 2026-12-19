// R7: regression checks on sync.js joinGone joining livestock rows (bcb6573), through planSync + the app's after-sync
// recount (new/rlib.js sync). "phone"/"ha" are two copies of the lists; each step runs the shared fishlogic as the app
// or the dashboard card does. The later change makes that side's tank record win.
// Run: node r7-join.js   (REPO env; REPO=/root/w/r7-J/cae2d884 for the R6 code; TAG names the output file)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, clone, sync, runIn, tankOf } = R;
const out = [];
const rowOf = (l, nm) => (tankOf(l, "t").livestock || []).find((x) => x.name === nm);
const cnt = (l, nm) => { const r = rowOf(l, nm); return r ? r.count : "(no row)"; };
const say = (label, got, want, extra = "") => out.push(`${J(got) === J(want) ? "OK   " : "WRONG"} ${label}: ${J(got)}${J(got) === J(want) ? "" : `   (want ${J(want)})`}${extra ? "\n      " + extra : ""}`);
const view = (l) => (tankOf(l, "t").livestock || []).map((x) => `${x.name} ${J(x.count)}`).join(", ");
const both = (p, h) => `${view(p)} | ${view(h)}`;
// Edit Tank as the card sends it: rows with base kept; a changed number also logged as a Count (hand)
function editTank(l, fn, { counts = [] } = {}) {
  const rs = clone(tankOf(l, "t").livestock || []); const nrs = fn(rs) || rs;
  const r = runIn(l, L.fishTankUpdate, { tank: "t", changes: { livestock: nrs } });
  for (const c of counts) runIn(l, L.fishLog, { tank: "t", type: "count", what: c.name, count: c.count, note: c.from == null ? "Set in Edit Tank" : `Changed in Edit Tank (was ${c.from})`, extra: { hand: true } });
  return r;
}
// voice on Home Assistant (Jinja, incremental): the entry has source "ha", no fx/rid; the number changes in place, no base
function voice(l, type, what, count, rowName) {
  const t = tankOf(l, "t"); const row = t.livestock.find((x) => x.name === rowName);
  row.count = Math.max(0, Number(row.count) + (type === "added" || type === "birth" ? count : -count));
  const it = l.tanks.find((x) => P(x.description).id === "t"); it.description = J({ ...t, updated: R.tick() });
  const e = { id: `ha-v${R.tick()}`, tankId: "t", type, what, count, date: "2026-12-18", sortKey: R.NOW, ts: R.NOW, source: "ha", updated: R.NOW, v: 1 };
  l.log.push({ uid: `v${R.NOW}`, summary: `voice ${type} ${what} ${count}`, status: "needs_action", description: J(e) });
}
const base0 = () => mk([{ id: "t", name: "T", livestock: [{ name: "Neon", count: 10 }, { name: "Otto", count: 3 }] }],
  [ent("t", "added", "Neon", 5, "2026-01-01"), ent("t", "added", "Neon", 5, "2026-02-01"), ent("t", "added", "Otto", 3, "2026-01-01")]);
const pair = (l = base0()) => { const phone = clone(l), ha = clone(l); return { phone, ha, b: S.baseOf(phone) }; };

// 1 different bases on the two sides: a voice Added 3 on HA (incremental), then each side's first touch of Neon on its own history
{ const { phone, ha, b } = pair();
  voice(ha, "added", "neon", 3, "Neon"); runIn(ha, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  const hb = J(rowOf(ha, "Neon").base), pb = J(rowOf(phone, "Neon").base);
  const s = sync(phone, ha, b);
  say("1a different bases (HA voice +3, both Sale 1 on Neon; phone newer)", both(phone, ha), "Neon 11, Otto 3 | Neon 11, Otto 3", `HA base ${hb} · phone base ${pb} · notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  voice(ha, "added", "neon", 3, "Neon"); runIn(ha, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  const s = sync(phone, ha, b);
  say("1b the same, HA newer", both(phone, ha), "Neon 11, Otto 3 | Neon 11, Otto 3", `notes ${J(s.recount.notes)}`); }
// 1c a kept difference: Neon shows 12, entries give 10 (typed by hand in an old build)
{ const l = base0(); const it = l.tanks[0]; const t = P(it.description); t.livestock[0].count = 12; it.description = J(t);
  const { phone, ha, b } = pair(l);
  voice(ha, "added", "neon", 3, "Neon"); runIn(ha, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  const hb = J(rowOf(ha, "Neon").base), pb = J(rowOf(phone, "Neon").base);
  const s = sync(phone, ha, b);
  say("1c kept difference +2, HA voice +3, both Sale 1; phone newer", both(phone, ha), "Neon 13, Otto 3 | Neon 13, Otto 3", `HA base ${hb} · phone base ${pb} · notes ${J(s.recount.notes)}`); }
// 1d only HA touched (voice + dashboard delete of an old Added 5), phone newer on Otto
{ const { phone, ha, b } = pair();
  voice(ha, "added", "neon", 3, "Neon"); runIn(ha, L.fishLogRemove, { id: P(ha.log[1].description).id });
  runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "added", count: 1 });
  const s = sync(phone, ha, b);
  say("1d HA voice +3 and dashboard delete of old Added 5 (Neon 8), phone Added 1 Otto later", both(phone, ha), "Neon 8, Otto 4 | Neon 8, Otto 4", `notes ${J(s.recount.notes)}`); }

// 2 a row only on the loser
{ const { phone, ha, b } = pair();
  editTank(phone, (rs) => rs.concat([{ name: "Platy", count: 4, fresh: true }]), { counts: [{ name: "Platy", count: 4, from: null }] });
  runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("2a phone Edit Tank adds Platy 4, dashboard Loss 1 Otto later", both(phone, ha), "Neon 10, Otto 2, Platy 4 | Neon 10, Otto 2, Platy 4", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(phone, (rs) => rs.concat([{ name: "Platy", count: "lots", fresh: true }]));
  runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("2b phone Edit Tank adds Platy 'lots', dashboard Loss 1 Otto later", both(phone, ha), 'Neon 10, Otto 2, Platy "lots" | Neon 10, Otto 2, Platy "lots"', `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(ha, (rs) => rs.concat([{ name: "Platy", count: 4, fresh: true }]), { counts: [{ name: "Platy", count: 4, from: null }] });
  runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("2c dashboard Edit Tank adds Platy 4, phone Loss 1 Otto later", both(phone, ha), "Neon 10, Otto 2, Platy 4 | Neon 10, Otto 2, Platy 4", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(ha, (rs) => rs.concat([{ name: "Platy", count: "lots", fresh: true }]));
  runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("2d dashboard Edit Tank adds Platy 'lots', phone Loss 1 Otto later", both(phone, ha), 'Neon 10, Otto 2, Platy "lots" | Neon 10, Otto 2, Platy "lots"', `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  runIn(ha, L.fishLog, { tank: "t", what: "Guppy", type: "added", count: 6 });
  runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("2e dashboard Added 6 Guppy (makes the row), phone Loss 1 Otto later", both(phone, ha), "Neon 10, Otto 2, Guppy 6 | Neon 10, Otto 2, Guppy 6", `notes ${J(s.recount.notes)}`); }

// 3 renamed on one side
{ const { phone, ha, b } = pair();
  editTank(phone, (rs) => { rs[1] = { ...rs[1], name: "Oto Cats", renamedFrom: "Otto" }; return rs; });
  runIn(ha, L.fishLog, { tank: "t", what: "Neon", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("3a phone renames Otto → Oto Cats, dashboard Loss 1 Neon later", both(phone, ha), "Neon 9, Oto Cats 3 | Neon 9, Oto Cats 3", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(ha, (rs) => { rs[1] = { ...rs[1], name: "Oto Cats", renamedFrom: "Otto" }; return rs; });
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("3b dashboard renames Otto → Oto Cats, phone Loss 1 Neon later", both(phone, ha), "Neon 9, Oto Cats 3 | Neon 9, Oto Cats 3", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(ha, (rs) => { rs[1] = { ...rs[1], name: "Oto Cats", renamedFrom: "Otto" }; return rs; });
  runIn(ha, L.fishLog, { tank: "t", what: "Oto Cats", type: "loss", count: 1 });
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("3c dashboard renames Otto → Oto Cats and Loss 1 Oto Cats, phone Loss 1 Neon later", both(phone, ha), "Neon 9, Oto Cats 2 | Neon 9, Oto Cats 2", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  editTank(ha, (rs) => { rs[1] = { ...rs[1], name: "Oto Cats", renamedFrom: "Otto" }; return rs; });
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("3d phone Loss 1 Otto, dashboard renames Otto → Oto Cats, phone Loss 1 Neon later", both(phone, ha), "Neon 9, Oto Cats 2 | Neon 9, Oto Cats 2", `notes ${J(s.recount.notes)}`); }

// 4 removed on one side, edited on the other
{ const { phone, ha, b } = pair();
  editTank(phone, (rs) => rs.filter((x) => x.name !== "Otto"));
  runIn(ha, L.fishLog, { tank: "t", what: "Neon", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("4a phone removes Otto, dashboard Loss 1 Neon later", both(phone, ha), "Neon 9 | Neon 9", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(ha, (rs) => rs.filter((x) => x.name !== "Otto"));
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("4b dashboard removes Otto, phone Loss 1 Neon later", both(phone, ha), "Neon 9 | Neon 9", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  editTank(ha, (rs) => rs.filter((x) => x.name !== "Otto"));
  const s = sync(phone, ha, b);
  say("4c phone Loss 1 Otto, dashboard removes Otto later", both(phone, ha), "Neon 10 | Neon 10", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(ha, (rs) => rs.filter((x) => x.name !== "Otto"));
  runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("4d dashboard removes Otto, phone Loss 1 Otto later (logged after the removal)", both(phone, ha), "Neon 10, Otto 2 | Neon 10, Otto 2", `notes ${J(s.recount.notes)} (AGENTS: stays, counted from those entries alone; accepted)`); }
// 4e the winner removed Neon and added a new row named Neon; the loser had touched the old Neon first
{ const { phone, ha, b } = pair();
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  editTank(ha, (rs) => rs.filter((x) => x.name !== "Neon").concat([{ name: "Neon", count: 4, fresh: true }]), { counts: [{ name: "Neon", count: 4, from: null }] });
  const s = sync(phone, ha, b);
  say("4e phone Sale 1 old Neon, dashboard removes Neon and adds a new Neon 4 later", both(phone, ha), "Otto 3, Neon 4 | Otto 3, Neon 4", `notes ${J(s.recount.notes)} · HA new Neon base ${J((rowOf(ha, "Neon") || {}).base)}`); }
{ const { phone, ha, b } = pair();
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  editTank(ha, (rs) => rs.filter((x) => x.name !== "Neon").concat([{ name: "Neon", count: "lots", fresh: true }]));
  const s = sync(phone, ha, b);
  say("4f phone Sale 1 old Neon, dashboard removes Neon and adds a new Neon 'lots' later", both(phone, ha), 'Otto 3, Neon "lots" | Otto 3, Neon "lots"', `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  editTank(ha, (rs) => rs.filter((x) => x.name !== "Neon").concat([{ name: "Neon", fresh: true }]));
  const s = sync(phone, ha, b);
  say("4g phone Sale 1 old Neon, dashboard removes Neon and adds a new Neon (no count) later", both(phone, ha), "Otto 3, Neon undefined | Otto 3, Neon undefined", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  runIn(ha, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 1, price: 1 });
  editTank(phone, (rs) => rs.filter((x) => x.name !== "Neon").concat([{ name: "Neon", fresh: true }]));
  runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  editTank(ha, (rs) => { rs[1] = { ...rs[1] }; return rs; }); runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "added", count: 1 });
  const s = sync(phone, ha, b);
  say("4h dashboard Sale 1 old Neon; phone removes Neon, adds a new Neon (no count), Loss 1 Otto; dashboard Added 1 Otto later", both(phone, ha), "Otto 3, Neon undefined | Otto 3, Neon undefined", `notes ${J(s.recount.notes)}`); }

// 5 text on one side, a number on the other
{ const { phone, ha, b } = pair();
  editTank(phone, (rs) => { rs[0].count = "lots"; return rs; });
  editTank(ha, (rs) => { rs[0].count = 25; return rs; }, { counts: [{ name: "Neon", count: 25, from: 10 }] });
  const s = sync(phone, ha, b);
  say("5a phone types 'lots' on Neon, dashboard types 25 later", both(phone, ha), "Neon 25, Otto 3 | Neon 25, Otto 3", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(ha, (rs) => { rs[0].count = 25; return rs; }, { counts: [{ name: "Neon", count: 25, from: 10 }] });
  editTank(phone, (rs) => { rs[0].count = "lots"; return rs; });
  const s = sync(phone, ha, b);
  say("5b dashboard types 25, phone types 'lots' later", both(phone, ha), 'Neon "lots", Otto 3 | Neon "lots", Otto 3', `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(ha, (rs) => { rs[0].count = 25; return rs; }, { counts: [{ name: "Neon", count: 25, from: 10 }] });
  editTank(phone, (rs) => { rs[0].count = "lots"; return rs; });
  runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("5c dashboard types 25, phone types 'lots' later, dashboard Loss 1 Otto last (HA record newer)", both(phone, ha), 'Neon "lots", Otto 2 | Neon "lots", Otto 2', `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(phone, (rs) => { rs[0].count = "lots"; return rs; });
  editTank(ha, (rs) => { rs[0].count = "many"; return rs; });
  const s = sync(phone, ha, b);
  say("5d phone types 'lots', dashboard types 'many' later", both(phone, ha), 'Neon "many", Otto 3 | Neon "many", Otto 3', `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(ha, (rs) => { rs[0].count = "many"; return rs; });
  editTank(phone, (rs) => { rs[0].count = "lots"; return rs; });
  runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("5e dashboard 'many', phone 'lots' later, dashboard Loss 1 Otto last", both(phone, ha), 'Neon "lots", Otto 2 | Neon "lots", Otto 2', `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(phone, (rs) => { rs[0].count = "lots"; return rs; });
  runIn(ha, L.fishLog, { tank: "t", what: "Neon", type: "count", count: 40 });
  const s = sync(phone, ha, b);
  say("5f phone 'lots', dashboard logs Count 40 later", both(phone, ha), "Neon 40, Otto 3 | Neon 40, Otto 3", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  runIn(ha, L.fishLog, { tank: "t", what: "Neon", type: "count", count: 40 });
  editTank(phone, (rs) => { rs[0].count = "lots"; return rs; });
  runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("5g dashboard Count 40, phone 'lots' later, dashboard Loss 1 Otto last", both(phone, ha), 'Neon "lots", Otto 2 | Neon "lots", Otto 2', `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(phone, (rs) => { rs[0].count = "lots"; return rs; });
  runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "count", count: 12 });
  runIn(ha, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  const s = sync(phone, ha, b);
  say("5h phone 'lots' then Count 12 (text ended), dashboard Loss 1 Otto later", both(phone, ha), "Neon 12, Otto 2 | Neon 12, Otto 2", `notes ${J(s.recount.notes)}`); }
{ const { phone, ha, b } = pair();
  editTank(phone, (rs) => { rs[0].count = "lots"; return rs; });
  const c = runIn(phone, L.fishLog, { tank: "t", what: "Neon", type: "count", count: 12 });
  let s = sync(phone, ha, b);
  const cid = P(phone.log[phone.log.length - 1].description).id;
  runIn(ha, L.fishLogRemove, { id: P(ha.log.find((x) => P(x.description).type === "count").description).id });
  runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  s = sync(phone, ha, s.base);
  say("5i (two rounds) phone 'lots' + Count 12, sync; dashboard deletes the Count, phone Loss 1 Otto later", both(phone, ha), 'Neon "lots", Otto 2 | Neon "lots", Otto 2', `notes ${J(s.recount.notes)}`); }

// 6 two sync rounds
{ const { phone, ha, b } = pair();
  runIn(ha, L.fishLogRemove, { id: P(ha.log[1].description).id }); runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "added", count: 2 });
  let s = sync(phone, ha, b);
  editTank(ha, (rs) => { rs[0].count = "lots"; return rs; }); runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  s = sync(phone, ha, s.base);
  const r2 = both(phone, ha);
  runIn(ha, L.fishLog, { tank: "t", what: "Neon", type: "sale", count: 100, price: 1 }); runIn(phone, L.fishLog, { tank: "t", what: "Otto", type: "loss", count: 1 });
  s = sync(phone, ha, s.base);
  say("6 three rounds: A; dashboard 'lots' on Neon + phone Loss Otto; dashboard Sale 100 Neon + phone Loss Otto", both(phone, ha), 'Neon "lots", Otto 3 | Neon "lots", Otto 3', `after round 2: ${r2} · notes ${J(s.recount.notes)}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r7-join" + (process.env.TAG || "") + ".txt"), out.join("\n") + "\n");
