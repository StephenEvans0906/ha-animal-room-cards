const { FL, mk, sync, P } = require("./p9lib.js");
const show = (k, v, want) => console.log(`${JSON.stringify(v) === JSON.stringify(want) ? "ok  " : "BAD "} ${k}: got ${JSON.stringify(v)} want ${JSON.stringify(want)}`);
const voice = (x, o) => { const id = "ha-" + (x.now += 7); x.L.log.push({ uid: "v" + id, summary: "voice", status: "needs_action", description: JSON.stringify({ id, tankId: o.tank, type: o.type, what: o.what, count: o.count, date: FL.localDate(x.now, -420), ts: x.now, source: "ha", updated: x.now }) });
  const t = x.tk(o.tank); let r = t.livestock.find((r) => r.name.toLowerCase() === o.what.toLowerCase());
  if (!r && o.type === "added") { r = { name: o.what, count: 0 }; t.livestock.push(r); }
  if (r) r.count = Math.max(0, r.count + (o.type === "loss" || o.type === "sale" ? -o.count : o.count)); t.updated = x.now; x.set(o.tank, t); return id; };
const rids = (x) => x.tk("a").livestock.map((r) => `${r.name}:${r.base ? r.base.rid : "-"}`).join(" ");
const T = (ls, extra = {}) => [{ id: "a", name: "A", livestock: ls, ...extra }];
const notes = (r) => JSON.stringify(r.notes || []);
// K1: a Loss logged on the dashboard BEFORE the phone's removal; the dashboard's tank record is newer for another reason
{ const ph = mk(T([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }])); const ha = ph.fork("h", 0);
  ha.log({ tank: "a", type: "loss", what: "Neon", count: 1 });           // dashboard 1st
  ph.now = ha.now + 60000; ph.etank("a", [{ orig: "Guppy", name: "Guppy", count: 5 }]); // phone removes Neon, later
  ha.now = ph.now + 60000; ha.go(FL.fishTankUpdate, { tank: "a", changes: { wcDays: 3 } }); // dashboard: water-change days, latest
  const r = sync(ph, ha); console.log("K1", rids(ph), notes(r)); show("K1 removal kept (the Loss was before it)", ph.rows("a"), "Guppy=5"); }
// K2: removal kept for activity since, then that activity is deleted (on the phone, and on the dashboard)
for (const where of ["phone", "dash"]) { const ph = mk(T([{ name: "Neon", count: 10 }])); const ha = ph.fork("h", 0); ph.etank("a", []);
  ha.now = ph.now + 60000; const v = voice(ha, { tank: "a", type: "added", what: "Neon", count: 3 });
  const r = sync(ph, ha); console.log(`K2 ${where} after sync:`, ph.rows("a"), notes(r), "gone", JSON.stringify(ph.tk("a").gone));
  if (where === "phone") { ph.go(FL.fishLogRemove, { id: v }); show("K2 phone deletes the voice Added", ph.rows("a"), ""); }
  else { ha.go(FL.fishLogRemove, { id: v }); const r2 = sync(ph, ha); console.log("   notes", notes(r2)); show("K2 dash deletes the voice Added", ph.rows("a"), ""); }
  ph.now += 60000; voice(ph, { tank: "a", type: "added", what: "Neon", count: 2 }); ph.go(FL.fishRecount, {}); show(`K2 ${where} a later Neon Added 2`, ph.rows("a"), "Neon=2"); }
// K3: kept row, then a second phone (still holding the removal) syncs
{ const ph = mk(T([{ name: "Neon", count: 10 }])); const ph2 = ph.fork("q", 0); const ha = ph.fork("h", 0);
  ph.etank("a", []); ph2.L = JSON.parse(JSON.stringify(ph.L)); ha.now = ph.now + 60000; voice(ha, { tank: "a", type: "added", what: "Neon", count: 3 });
  sync(ph, ha); const r = sync(ph2, ha); console.log("K3", ph2.rows("a"), notes(r)); show("K3 second phone keeps Neon 3", ph2.rows("a"), "Neon=3"); }
// L1: lost removal + lost rename on one row: phone renames Neon -> Neon Prime, then removes it; dashboard record wins
{ const ph = mk(T([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }])); const ha = ph.fork("h", 0);
  ph.etank("a", [{ orig: "Neon", name: "Neon Prime", count: 10 }, { orig: "Guppy", name: "Guppy", count: 5 }]); ph.etank("a", [{ orig: "Guppy", name: "Guppy", count: 5 }]);
  ha.now = ph.now + 60000; ha.log({ tank: "a", type: "loss", what: "Guppy", count: 1 });
  const r = sync(ph, ha); console.log("L1", rids(ph), notes(r)); show("L1", ph.rows("a"), "Guppy=4"); }
// L2: phone renames Neon -> Neon Prime; dashboard (wins) removes Neon
{ const ph = mk(T([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }])); const ha = ph.fork("h", 0);
  ph.etank("a", [{ orig: "Neon", name: "Neon Prime", count: 10 }, { orig: "Guppy", name: "Guppy", count: 5 }]);
  ha.now = ph.now + 60000; ha.etank("a", [{ orig: "Guppy", name: "Guppy", count: 5 }]);
  const r = sync(ph, ha); console.log("L2", rids(ph), notes(r)); show("L2 dashboard's newer removal stands", ph.rows("a"), "Guppy=5"); }
// L3: phone renames Neon -> Guppy Gold while the dashboard (wins) renames Neon -> Neon Blue and logs a Loss
{ const ph = mk(T([{ name: "Neon", count: 10 }])); const ha = ph.fork("h", 0);
  ph.etank("a", [{ orig: "Neon", name: "Neon Gold", count: 10 }]);
  ha.now = ph.now + 60000; ha.etank("a", [{ orig: "Neon", name: "Neon Blue", count: 10 }]); ha.log({ tank: "a", type: "loss", what: "Neon Blue", count: 1 });
  const r = sync(ph, ha); console.log("L3", rids(ph), notes(r)); show("L3 one row, 9", ph.rows("a").replace(/^[^=]+/, "X"), "X=9"); }
// L4: phone removes Neon and adds a new Neon in the same save (fresh); the dashboard's older-content record wins
{ const ph = mk(T([{ name: "Neon", count: 10 }])); ph.log({ tank: "a", type: "loss", what: "Neon", count: 2 }); const ha = ph.fork("h", 0);
  ph.etank("a", [{ orig: "", name: "Neon", count: 3 }]);
  ha.now = ph.now + 60000; ha.go(FL.fishTankUpdate, { tank: "a", changes: { wcDays: 3 } });
  const r = sync(ph, ha); console.log("L4", rids(ph), notes(r)); show("L4 new Neon 3 only", ph.rows("a"), "Neon=3"); }
// L5: rename refused because it would duplicate: phone renames Neon -> Guppy (old Guppy removed in the same save); dashboard (wins) still has both
{ const ph = mk(T([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }])); const ha = ph.fork("h", 0);
  ph.etank("a", [{ orig: "Neon", name: "Guppy", count: 10 }]);
  ha.now = ph.now + 60000; ha.log({ tank: "a", type: "loss", what: "Neon", count: 1 });
  const r = sync(ph, ha); console.log("L5", rids(ph), notes(r)); show("L5 phone's removal + rename both kept", ph.rows("a"), "Guppy=9"); }
// N1: -2 ids, devices with different gone lists: dashboard made and removed a Neon; phone made a Neon (both pick -2)
for (const win of ["dash", "phone"]) { const ph = mk(T([], { gone: ["r-a-neon"] })); const ha = ph.fork("h", 500);
  ha.log({ tank: "a", type: "added", what: "Neon", count: 4, as_new: true }); ha.etank("a", []);  // dashboard: Neon (-2) made then removed
  ph.log({ tank: "a", type: "added", what: "Neon", count: 6, as_new: true });                     // phone: its own Neon
  console.log(`N1 ${win} rids before: phone`, rids(ph), "| dash gone", JSON.stringify(ha.tk("a").gone));
  if (win === "dash") ha.now = ph.now + 60000; else ph.now = ha.now + 60000; ph.go(FL.fishRecount, {}); ha.go(FL.fishRecount, {});
  if (win === "dash") ha.go(FL.fishTankUpdate, { tank: "a", changes: { wcDays: 3 } }); else ph.go(FL.fishTankUpdate, { tank: "a", changes: { wcDays: 3 } });
  const r = sync(ph, ha); console.log(`N1 ${win} wins:`, rids(ph), notes(r)); show(`N1 ${win} record wins: phone's Neon 6`, ph.rows("a"), "Neon=6"); }
// N2: the same kind made again on both after different removals: phone gone has -2 too
{ const ph = mk(T([{ name: "Neon", count: 5 }])); ph.etank("a", []); ph.log({ tank: "a", type: "added", what: "Neon", count: 2, as_new: true }); ph.etank("a", []); const ha = ph.fork("h", 500);
  ha.log({ tank: "a", type: "added", what: "Neon", count: 4, as_new: true }); ph.log({ tank: "a", type: "added", what: "Neon", count: 6, as_new: true });
  console.log("N2 before:", rids(ph), "|", rids(ha)); sync(ph, ha); show("N2 one Neon 10", ph.rows("a"), "Neon=10"); }
// L5b: one device: Guppy has a voice Added; Edit Tank removes Guppy and renames Neon to Guppy in one save
{ const x = mk(T([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }])); voice(x, { tank: "a", type: "added", what: "Guppy", count: 2 });
  x.etank("a", [{ orig: "Neon", name: "Guppy", count: 10 }]); console.log("L5b after save:", x.rows("a"), rids(x), "gone", JSON.stringify(x.tk("a").gone));
  x.log({ tank: "a", type: "loss", what: "Guppy", count: 1 }); show("L5b old Neon now Guppy, after a Loss 1", x.rows("a"), "Guppy=9"); }
// L5c: L5 phone side before the sync
{ const ph = mk(T([{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }])); ph.etank("a", [{ orig: "Neon", name: "Guppy", count: 10 }]); console.log("L5c phone before sync:", ph.rows("a"), rids(ph), JSON.stringify(ph.rowsNow())); }
process.exit(0);
