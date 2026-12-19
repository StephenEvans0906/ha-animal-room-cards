const { FL, mk, sync, P } = require("./p9lib.js");
const show = (k, v, want) => console.log(`${JSON.stringify(v) === JSON.stringify(want) ? "ok  " : "BAD "} ${k}: got ${JSON.stringify(v)} want ${JSON.stringify(want)}`);
const voice = (x, o) => { const id = "ha-" + (x.now += 7); x.L.log.push({ uid: "v" + id, summary: "voice", status: "needs_action", description: JSON.stringify({ id, tankId: o.tank, type: o.type, what: o.what, count: o.count, date: FL.localDate(x.now, -420), ts: x.now, source: "ha", updated: x.now }) });
  const t = x.tk(o.tank); let r = t.livestock.find((r) => r.name.toLowerCase() === o.what.toLowerCase());
  if (!r && o.type === "added") { r = { name: o.what, count: 0 }; t.livestock.push(r); }
  if (r) r.count = Math.max(0, r.count + (o.type === "loss" || o.type === "sale" ? -o.count : o.count)); t.updated = x.now; x.set(o.tank, t); return id; };
const rids = (x) => x.tk("a").livestock.map((r) => `${r.name}:${r.base ? r.base.rid : "-"}`).join(" ");
// A1: after a removal, the same new kind made on both devices (Added, made row)
{ const ph = mk(); ph.log({ tank: "a", type: "added", what: "Neon", count: 5, as_new: true }); ph.etank("a", []); const ha = ph.fork("h", 0);
  ph.log({ tank: "a", type: "added", what: "Neon", count: 6 }); ha.now += 3000; ha.log({ tank: "a", type: "added", what: "Neon", count: 4 });
  console.log("A1 before sync:", rids(ph), "|", rids(ha)); sync(ph, ha); console.log("A1 after:", ph.rows("a"), rids(ph)); show("A1 one Neon row", ph.rows("a"), "Neon=10"); }
// A2: after a removal, Edit Tank re-adds the name on both devices (fresh rows)
{ const ph = mk(); ph.log({ tank: "a", type: "added", what: "Neon", count: 5, as_new: true }); ph.etank("a", []); const ha = ph.fork("h", 0);
  ph.etank("a", [{ orig: "", name: "Neon", count: 6 }]); ha.now += 3000; ha.etank("a", [{ orig: "", name: "Neon", count: 4 }]);
  sync(ph, ha); console.log("A2 after:", ph.rows("a"), rids(ph)); }
// A3: after a removal, voice makes a plain row; both devices then touch it before a sync
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }] }]); ph.log({ tank: "a", type: "loss", what: "Neon", count: 1 }); ph.etank("a", []);
  voice(ph, { tank: "a", type: "added", what: "Neon", count: 6 }); const ha = ph.fork("h", 0);
  ph.log({ tank: "a", type: "loss", what: "Neon", count: 1 }); ha.now += 3000; ha.log({ tank: "a", type: "sale", what: "Neon", count: 2 });
  console.log("A3 before sync:", rids(ph), "|", rids(ha)); sync(ph, ha); console.log("A3 after:", ph.rows("a"), rids(ph)); show("A3 Neon", ph.rows("a"), "Neon=3"); }
// A3b: same but the phone's tank wins (phone touched later)
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }] }]); ph.log({ tank: "a", type: "loss", what: "Neon", count: 1 }); ph.etank("a", []);
  voice(ph, { tank: "a", type: "added", what: "Neon", count: 6 }); const ha = ph.fork("h", 0);
  ha.log({ tank: "a", type: "sale", what: "Neon", count: 2 }); ph.now += 3000; ph.log({ tank: "a", type: "loss", what: "Neon", count: 1 });
  sync(ph, ha); console.log("A3b after:", ph.rows("a"), rids(ph)); show("A3b Neon", ph.rows("a"), "Neon=3"); }
// B1: names that differ only in punctuation, made on two devices
{ const ph = mk(); const ha = ph.fork("h", 0); ph.log({ tank: "a", type: "added", what: "Neon Tetra", count: 6 }); ha.now += 3000; ha.log({ tank: "a", type: "added", what: "Neon-Tetra", count: 4 });
  sync(ph, ha); console.log("B1 after:", ph.rows("a"), rids(ph)); }
// B2: two different non-Latin names made on two devices
{ const ph = mk(); const ha = ph.fork("h", 0); ph.log({ tank: "a", type: "added", what: "ネオン", count: 6 }); ha.now += 3000; ha.log({ tank: "a", type: "added", what: "グッピー", count: 4 });
  console.log("B2 rids:", rids(ph), "|", rids(ha)); sync(ph, ha); console.log("B2 after:", ph.rows("a"), rids(ph)); show("B2 both kinds", ph.rows("a"), "ネオン=6, グッピー=4"); }
// B3: emoji-only names on one device, then a Loss on the second
{ const x = mk(); x.log({ tank: "a", type: "added", what: "🐟", count: 6 }); x.log({ tank: "a", type: "added", what: "🦐", count: 4 }); console.log("B3:", x.rows("a"), rids(x));
  console.log(" B3 loss 🦐 1:", JSON.stringify(x.log({ tank: "a", type: "loss", what: "🦐", count: 1 })), x.rows("a")); x.go(FL.fishRecount, {}); console.log(" B3 recount:", x.rows("a")); }
// B4: two old plain rows with non-Latin names, touched on two devices
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "ネオン", count: 10 }, { name: "グッピー", count: 5 }] }]); const ha = ph.fork("h", 0);
  ph.log({ tank: "a", type: "loss", what: "ネオン", count: 1 }); ha.now += 3000; ha.log({ tank: "a", type: "loss", what: "グッピー", count: 2 });
  console.log("B4 rids:", rids(ph), "|", rids(ha)); sync(ph, ha); console.log("B4 after:", ph.rows("a"), rids(ph)); show("B4", ph.rows("a"), "ネオン=9, グッピー=3"); }
// B5: same as B4, phone wins
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "ネオン", count: 10 }, { name: "グッピー", count: 5 }] }]); const ha = ph.fork("h", 0);
  ha.log({ tank: "a", type: "loss", what: "グッピー", count: 2 }); ph.now += 3000; ph.log({ tank: "a", type: "loss", what: "ネオン", count: 1 });
  sync(ph, ha); console.log("B5 after:", ph.rows("a"), rids(ph)); show("B5", ph.rows("a"), "ネオン=9, グッピー=3"); }
// C1: swap two old rows' names on the phone; dashboard touches one before the sync and wins
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }] }]); const ha = ph.fork("h", 0);
  ph.etank("a", [{ orig: "Neon", name: "Guppy", count: 10 }, { orig: "Guppy", name: "Neon", count: 5 }]); console.log("C1 phone:", ph.rows("a"), rids(ph));
  ha.now = ph.now + 5000; ha.log({ tank: "a", type: "loss", what: "Guppy", count: 1 }); console.log("C1 dash:", ha.rows("a"), rids(ha));
  sync(ph, ha); console.log("C1 after:", ph.rows("a"), rids(ph)); show("C1", ph.rows("a"), "Guppy=10, Neon=4"); }
// C2: rename Guppy to Neon after the old Neon row was removed; other device makes Neon by voice
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }] }]);
  ph.etank("a", [{ orig: "Guppy", name: "Guppy", count: 5 }]); ph.etank("a", [{ orig: "Guppy", name: "Neon", count: 5 }]); console.log("C2:", ph.rows("a"), rids(ph), JSON.stringify(ph.tk("a").gone));
  ph.log({ tank: "a", type: "added", what: "Guppy", count: 3 }); console.log(" C2 new Guppy:", ph.rows("a"), rids(ph)); ph.go(FL.fishRecount, {}); console.log(" C2 recount:", ph.rows("a")); }
// C3: rename a row to a name whose stable id is another row's (old plain row Tetra untouched; rename Neon->X then X->... ) 
{ const x = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }, { name: "Tetra", count: 4 }] }]);
  x.log({ tank: "a", type: "loss", what: "Neon", count: 1 }); // Neon r-a-neon
  x.etank("a", [{ orig: "Neon", name: "Neon Prime", count: 9 }, { orig: "Tetra", name: "Neon", count: 4 }]); console.log("C3:", x.rows("a"), rids(x));
  x.log({ tank: "a", type: "loss", what: "Neon", count: 1 }); console.log(" C3 loss Neon 1:", x.rows("a"), rids(x)); x.go(FL.fishRecount, {}); show("C3 recount", x.rows("a"), "Neon Prime=9, Neon=3"); }
// C4: C3 across devices: the dashboard logs on the old Tetra row before the sync, phone wins
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }, { name: "Tetra", count: 4 }] }]); ph.log({ tank: "a", type: "loss", what: "Neon", count: 1 }); const ha = ph.fork("h", 0);
  ha.log({ tank: "a", type: "loss", what: "Tetra", count: 1 }); console.log("C4 dash:", rids(ha));
  ph.now = ha.now + 5000; ph.etank("a", [{ orig: "Neon", name: "Neon Prime", count: 9 }, { orig: "Tetra", name: "Neon", count: 4 }]); console.log("C4 phone:", rids(ph));
  sync(ph, ha); console.log("C4 after:", ph.rows("a"), rids(ph)); show("C4", ph.rows("a"), "Neon Prime=9, Neon=3"); }
// E1: phone removes Neon; dashboard (not synced) changes Neon's number in Edit Tank afterwards
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }] }]); ph.log({ tank: "a", type: "loss", what: "Neon", count: 1 }); const ha = ph.fork("h", 0);
  ph.etank("a", []); ha.now = ph.now + 60000; ha.etank("a", [{ orig: "Neon", name: "Neon", count: 12 }]);
  const r = sync(ph, ha); console.log("E1 after:", JSON.stringify(ph.rows("a")), JSON.stringify(r.restored)); }
// E2: phone removes Neon; dashboard removes and re-adds Neon in Edit Tank (deliberate) before the sync
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }] }]); ph.log({ tank: "a", type: "loss", what: "Neon", count: 1 }); const ha = ph.fork("h", 0);
  ph.etank("a", []); ha.now = ph.now + 60000; ha.etank("a", []); ha.etank("a", [{ orig: "", name: "Neon", count: 3 }]);
  sync(ph, ha); show("E2 re-added row kept", ph.rows("a"), "Neon=3"); }
// E3: E2 with the re-add in one save (rename-free fresh row)
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }] }]); const ha = ph.fork("h", 0);
  ph.etank("a", []); ha.now = ph.now + 60000; ha.etank("a", [{ orig: "", name: "Neon", count: 3 }]);
  sync(ph, ha); show("E3 one save re-add (old plain row)", ph.rows("a"), "Neon=3"); }
// E4: phone removes a plain row; voice on HA adds to Neon afterwards (bumps the plain row)
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }] }]); const ha = ph.fork("h", 0);
  ph.etank("a", []); ha.now = ph.now + 60000; voice(ha, { tank: "a", type: "added", what: "Neon", count: 3 });
  const r = sync(ph, ha); console.log("E4 after:", JSON.stringify(ph.rows("a")), "voice entry still in log:", ph.L.log.length); }
// E5: phone removes Neon; after a full sync, voice makes a new Neon; phone (stale pre-sync copy) syncs again
{ const ph = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }] }]); const ha = ph.fork("h", 0);
  ph.etank("a", []); sync(ph, ha); ha.now = ph.now + 60000; voice(ha, { tank: "a", type: "added", what: "Neon", count: 3 });
  sync(ph, ha); show("E5 voice re-add after a full sync", ph.rows("a"), "Neon=3"); }
// E6: phone removes Neon and syncs; a second phone (never synced since) then syncs
{ const p1 = mk([{ id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }] }]); const ha = p1.fork("h", 0); const p2 = p1.fork("q", 0);
  p1.etank("a", []); sync(p1, ha); ha.now += 60000; voice(ha, { tank: "a", type: "added", what: "Neon", count: 3 });
  sync(p2, ha); show("E6 second phone after voice re-add", ha.rows("a"), "Neon=3"); }
