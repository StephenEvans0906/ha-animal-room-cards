// Z3 fixed cases, one per finding. Each prints FAILS (the bug shows) or passes.
//   REPO=<checkout> node z3-repros.js [case]
// Uses the real sync.js / store.js / fishlogic.js / localhass.js and the dashboard card's own _fishRun (see z3lib.js).
const path = require("path");
const fs = require("fs");
const L = require("./z3lib.js");
const { Phone, Dash } = require("./devices.js");
const { J, P, REAL, EID } = L;
const MIN = 60000;

function counters() { return { restarts: 0, syncs: 0, reviews: 0, kills: 0, followUps: 0, recountFails: 0, recountNotes: [], offlineTries: 0, syncErrors: {}, leftAfter: 0, lostReviews: 0, phoneWinsReviews: 0 }; }
async function world({ phones = 2, dash = true } = {}) {
  REAL.t = Date.UTC(2026, 11, 10, 17);
  const ha = L.makeHA(), out = counters();
  const ps = []; for (let i = 0; i < phones; i++) ps.push(await new Phone(i ? "phone2" : "phone", ha, L.rng(7 + i), 0, out).start());
  const d = dash ? new Dash("dash", ha, L.rng(9), 0, out) : null;
  const sync = async (ph) => { REAL.t += 5000; let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true }); return r; };
  return { ha, out, ps, d, sync };
}
const find = (lists, list, id) => lists[list].find((x) => (P(x.description) || {}).id === id);
const tankOf = (lists, id) => P(find(lists, "tanks", id).description);
let failed = 0;
const verdict = (name, bad, detail) => { if (bad) failed++; console.log(`${bad ? "FAILS" : "ok   "} ${name}\n      ${detail}`); };

const CASES = {
  // 1. An edit made after a delete is lost when the delete was made on a phone that was offline and the edit on
  //    another device: the phone's late marker is "new since the last sync" to the other phone, which deletes its copy.
  async editAfterDelete() {
    for (const editor of ["phone2", "dash"]) {
      const { ha, ps: [A, B], d, sync } = await world();
      const sup = { id: "sup-prime", qty: 2, unit: "bottles", updated: REAL.t, v: 1 };
      await A.todo("add_item", { entity_id: EID.supplies, item: "Prime", description: J(sup) });
      await sync(A); await sync(B);
      A.online = false; REAL.t += 10 * MIN;
      // A deletes Prime (the card: remove, then its deletion record)
      const it = find(A.lists(), "supplies", "sup-prime");
      await A.todo("remove_item", { entity_id: EID.supplies, item: it.uid });
      await A.todo("add_item", { entity_id: EID.deleted, item: "sup-prime", description: J({ id: "sup-prime", list: "supplies", deleted: Date.now(), summary: "Prime", v: 1 }) });
      REAL.t += 30 * MIN;
      // an hour later someone else changes Prime to 5 bottles
      if (editor === "phone2") { const b = find(B.lists(), "supplies", "sup-prime"); await B.todo("update_item", { entity_id: EID.supplies, item: b.uid, description: J({ ...sup, qty: 5, updated: REAL.t }) }); await sync(B); }
      else { const h = find(ha.view(), "supplies", "sup-prime"); await d.todo("update_item", { entity_id: EID.supplies, item: h.uid, description: J({ ...sup, qty: 5, updated: REAL.t }) }); await sync(B); }
      REAL.t += 30 * MIN; A.online = true;
      const r1 = await sync(A);
      const afterA = !!find(A.lists(), "supplies", "sup-prime");
      await sync(B); await sync(A); await sync(B);
      const left = { HA: !!find(ha.view(), "supplies", "sup-prime"), phone: !!find(A.lists(), "supplies", "sup-prime"), phone2: !!find(B.lists(), "supplies", "sup-prime") };
      verdict(`1 edit after delete (edit on ${editor}): kept`, !left.HA || !left.phone || !left.phone2, `after the offline phone's sync Prime ${afterA ? "came back on it (edit is newer: right)" : "was gone"}; after everyone synced: ${J(left)} (expected all true: the edit is 30 min newer than the delete, clocks agree)`);
      void r1;
    }
  },
  // 2. A tank setting changed on one device is lost when another device logs anything on that tank later
  //    (each livestock or filter entry rewrites the tank record; the newer tank record wins whole).
  async tankFieldLost() {
    const { ha, ps: [A], d, sync } = await world({ phones: 1 });
    await A.script("fish_tank_update", { tank: "Shrimp Rack", add: true, changes: { wcDays: 7, food: "flakes", equipmentList: [{ name: "Sponge", kind: "filter", every: 14, last: "2026-11-20" }] } });
    await A.script("fish_log", { tank: "shrimp-rack", type: "added", what: "Cherry Shrimp", count: 20, as_new: true, date: "2026-12-01" });
    await sync(A);
    A.online = false; REAL.t += 5 * MIN;
    await A.script("fish_tank_update", { tank: "shrimp-rack", changes: { wcDays: 3, food: "repashy" } }); // the phone changes the schedule and food
    REAL.t += 20 * MIN;
    const dr = await d.script("fish_log", { tank: "shrimp-rack", type: "birth", what: "Cherry Shrimp", count: 6 }); // the dashboard logs babies
    REAL.t += 20 * MIN; A.online = true;
    await sync(A); await sync(A);
    const t = tankOf(ha.view(), "shrimp-rack"), tp = tankOf(A.lists(), "shrimp-rack");
    verdict("2a Edit Tank change kept when the other device logs on the tank", t.wcDays !== 3 || t.food !== "repashy" || tp.wcDays !== 3, `dashboard logged: ${dr.ok}; after sync HA wcDays=${t.wcDays} food=${t.food}, phone wcDays=${tp.wcDays} food=${tp.food} (expected 3 / repashy); Cherry Shrimp ${t.livestock[0].count} (expected 26)`);
    // 2b: deleting a filter clean puts the filter's last-cleaned date back; the other device's later log undoes that
    const w = await world({ phones: 1 }); const B = w.ps[0];
    await B.script("fish_tank_update", { tank: "Tank A", add: true, changes: { equipmentList: [{ name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }] } });
    await B.script("fish_log", { tank: "tank-a", type: "added", what: "Neon", count: 10, as_new: true, date: "2026-12-01" });
    const fr = await B.script("fish_log", { tank: "tank-a", type: "filter", what: "Canister", date: "2026-12-09" });
    await w.sync(B);
    B.online = false; REAL.t += 5 * MIN;
    const clean = B.lists().log.map((x) => P(x.description)).find((e) => e.type === "filter");
    await B.script("fish_log_remove", { id: clean.id }); // logged by mistake: delete it
    const lastPhone = tankOf(B.lists(), "tank-a").equipmentList[0].last;
    REAL.t += 20 * MIN;
    await w.d.script("fish_log", { tank: "tank-a", type: "loss", what: "Neon", count: 1 });
    REAL.t += 20 * MIN; B.online = true;
    await w.sync(B); await w.sync(B);
    const ta = tankOf(w.ha.view(), "tank-a");
    const hasClean = w.ha.view().log.some((x) => (P(x.description) || {}).type === "filter");
    verdict("2b deleted filter clean: last-cleaned stays put back", ta.equipmentList[0].last !== "2026-11-01", `filter logged ${fr.ok}; after the delete the phone showed last cleaned ${lastPhone}; after sync the tank says ${ta.equipmentList[0].last} with ${hasClean ? "a" : "no"} filter entry left in the log (expected 2026-11-01)`);
  },
  // 3. Two phones that both recount a tank with a row kept after its removal sync back and forth forever:
  //    the recount takes the row's id out of `gone`, the sync's join (joinGone) puts it back from the other side.
  async endlessResync() {
    const fx = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "out", "loop-fixture.json"), "utf8"));
    const ha = L.makeHA(); ha.lists = fx.ha; REAL.t = fx.t; const out = counters();
    const ps = []; for (const p of fx.phones) { const ph = new Phone(p.name, ha, L.rng(1), p.skew, out); Object.assign(ph.files, p.files); await ph.start(); ps.push(ph); }
    let writes = 0, last = [];
    for (let i = 0; i < 12; i++) { const ph = ps[i % 2]; REAL.t += 5000; const n0 = out.recountNotes.length; const r = await ph.haSync({ manual: true }); writes += r.r ? r.r.plan.haOps.length : 0; if (i >= 10) last.push(`${ph.name}: toHA=${r.r.plan.haOps.length} toPhone=${r.r.plan.phoneOps.length} toast "↩️ After Sync: ${out.recountNotes.slice(n0).join(" · ")}"`); }
    verdict("3 two phones settle (no endless sync/recount loop)", out.followUps > 6 || last.some((x) => !/toHA=0 toPhone=0/.test(x)), `12 syncs alternating (as the 4-second timers after each recount do): ${writes} HA writes, ${out.followUps} follow-up syncs asked; the last two:\n      ${last.join("\n      ")}`);
  },
  // 4. The dashboard saves while a phone sync is between reading Home Assistant and writing: the phone's plan,
  //    made from the older read, writes its own copy over the newer dashboard edit.
  async raceOverwrite() {
    const { ha, ps: [A], d, sync } = await world({ phones: 1 });
    await A.script("fish_tank_update", { tank: "Tank A", add: true, changes: {} });
    await A.script("fish_log", { tank: "tank-a", type: "note", note: "first" });
    await sync(A);
    const id = P(A.lists().log[0].description).id;
    REAL.t += 5 * MIN;
    await A.script("fish_edit", { id, changes: { note: "phone wording" } }); // the phone edits the note (and will sync it)
    REAL.t += 2 * MIN;
    let fired = false;
    ha.hook = async (who, m) => { if (!fired && who === "phone" && m.type === "todo/item/list" && m.entity_id === EID.deleted) { fired = true; await d.script("fish_edit", { id, changes: { note: "dashboard wording (newer)" } }); } };
    await A.haSync({ manual: true }); ha.hook = null; await sync(A);
    const note = (ls) => P(find(ls, "log", id).description).note;
    verdict("4 a dashboard edit made during a phone sync is kept (it is newer)", note(ha.view()) !== "dashboard wording (newer)", `dashboard saved while the phone read its last list; after the sync HA note = "${note(ha.view())}", phone = "${note(A.lists())}" (expected the dashboard's newer wording)`);
  },
  // 5. The dashboard's supply save whose reply is lost says "Not Saved" though Home Assistant saved it.
  async supplyReplyLost() {
    const { ha, d } = await world({ phones: 0 });
    d.fault = { at: 1, mode: "after" };
    const r = await d.todo("add_item", { entity_id: EID.supplies, item: "Prime", description: J({ id: "sup-1", qty: 1, updated: REAL.t, v: 1 }) });
    const saved = ha.view().supplies.length;
    // what the card shows for that (cards/animal-room-cards.js _supSubmit catch): "⚠️ Not Saved: <error>"
    verdict("5 dashboard supply save with a lost reply", !r.ok && saved === 1, `card says "${r.ok ? "✅ Added Prime" : `⚠️ Not Saved: ${r.error}`}"; Home Assistant holds ${saved} supply`);
    // and a delete whose reply is lost: removed, the toast says Couldn't delete and no deletion record is written
    const w = await world({ phones: 1 }); const A = w.ps[0];
    await A.todo("add_item", { entity_id: EID.supplies, item: "Prime", description: J({ id: "sup-2", qty: 1, updated: REAL.t, v: 1 }) });
    await w.sync(A);
    const h = find(w.ha.view(), "supplies", "sup-2"); w.d.fault = { at: 1, mode: "after" };
    const rs = await w.d.todoSeq([["remove_item", { entity_id: EID.supplies, item: h.uid }]]);
    verdict("5b dashboard supply delete with a lost reply", !rs[0].ok && !find(w.ha.view(), "supplies", "sup-2") && !w.ha.view().deleted.length, `card says "${rs[0].ok ? "🗑️ Deleted" : `⚠️ Couldn't delete: ${rs[0].error}`}"; HA: supply ${find(w.ha.view(), "supplies", "sup-2") ? "still there" : "gone"}, ${w.ha.view().deleted.length} deletion records`);
  },
  // 7. After Replace Everything, two deletion records in Home Assistant for one record the phone has again leave the
  //    phone in "Home Assistant will be changed to match this phone" mode: only the newest record is removed (sync.js
  //    markers() keeps one per record), the sync ends with "1 deleted" still different, sync-state keeps phoneWins, and
  //    every later sync asks again and pushes the phone over Home Assistant, removing what was added there meanwhile.
  async phoneWinsStuck() {
    const { ha, ps: [A, B], d, sync } = await world();
    await A.script("fish_tank_update", { tank: "Tank A", add: true, changes: {} });
    await A.script("fish_log", { tank: "tank-a", type: "wc", pct: 25 });
    await sync(A); await sync(B);
    const backup = L.clone(A.lists()); // Phone Data → Export (a backup holding the water change)
    const wc = P(A.lists().log[0].description).id;
    REAL.t += 10 * MIN; A.online = false; B.online = false;
    await A.script("fish_log_remove", { id: wc }); REAL.t += MIN; await B.script("fish_log_remove", { id: wc }); // both delete it offline
    A.online = true; B.online = true; await sync(A); await sync(B);
    const marks = ha.view().deleted.filter((x) => (P(x.description) || {}).id === wc).length;
    // Replace Everything on A with the backup (app.js replaceEverything)
    const parsed = L.FS.parseBackup(J({ format: L.FS.BACKUP_FORMAT, version: L.FS.BACKUP_VERSION, lists: backup }));
    await L.as(A, () => A.local.run(async () => { await A.store.backend.write(L.S.IMPORT_FILE, J({ at: Date.now(), phone: A.store.lists, why: "import" })); await A.store.importBackup(parsed); await A.store.backend.write(L.S.STATE_FILE, J({ phoneWins: true, at: Date.now() })); await A.store.load(); }));
    REAL.t += MIN;
    const r1 = await A.haSync({ manual: true }); const r1b = await A.haSync({ manual: true, approve: true });
    const st1 = P(A.files[L.S.STATE_FILE]);
    REAL.t += 10 * MIN;
    await d.script("fish_log", { tank: "tank-a", type: "feed", note: "dashboard feed after the import" });
    const r2 = await A.haSync({}); // the next automatic sync
    const r2b = r2.status === "review" ? await A.haSync({ manual: true, approve: true }) : r2;
    const feedLeft = ha.view().log.some((x) => (P(x.description) || {}).note === "dashboard feed after the import");
    verdict("7 Replace Everything finishes in one approved sync", !!(st1 && st1.phoneWins) || !feedLeft, `HA held ${marks} deletion records for the water change; first sync: ${r1.status}${r1.r && r1.r.phoneWins ? " (match this phone)" : ""}, OK: ${r1b.status} left=${J(r1b.r && r1b.r.left)}; sync-state after it: ${J(st1 && { phoneWins: st1.phoneWins, base: !!st1.base })}; next automatic sync: ${r2.status}${r2.r && r2.r.phoneWins ? " (match this phone again)" : ""}; after OK the dashboard's later feed entry is ${feedLeft ? "kept" : "removed from Home Assistant"}`);
  },
  // 6. (Only if Home Assistant finishes a call after the phone gave up on it, 25 s.) A log entry the phone's sync added
  //    lands twice under one id: the sync leaves the copy alone for ever ("1 duplicate log item"), and the dashboard's
  //    rules count both, so its numbers and the phones' disagree after every dashboard save.
  async lateDuplicate() {
    const { ha, ps: [A], d, sync } = await world({ phones: 1 });
    await A.script("fish_tank_update", { tank: "Tank A", add: true, changes: {} });
    await sync(A);
    await A.script("fish_log", { tank: "tank-a", type: "added", what: "Neon", count: 5, as_new: true });
    const calls = []; ha.hook = async (who, m) => calls.push(m.type === "call_service" ? m.service : m.type);
    A.fault = { match: (m) => m.type === "call_service" && m.service === "add_item" && ((m.target && m.target.entity_id) || (m.service_data || {}).entity_id) === EID.log, mode: "timeout", eff: "late" }; // ZR: was at: 7 (call index); build 87 reads the lists again before writing, so the add_item of the entry is picked by kind
    const r1 = await A.haSync({ manual: true }); ha.hook = null;
    REAL.t += 60000; const r2 = await sync(A); // the retry adds it again
    ha.flushLate(); // Home Assistant finishes the first add now
    REAL.t += 60000; const r3 = await sync(A);
    const copies = ha.view().log.filter((x) => (P(x.description) || {}).type === "added").length;
    await d.script("fish_log", { tank: "tank-a", type: "loss", what: "Neon", count: 1 });
    const haN = tankOf(ha.view(), "tank-a").livestock[0].count;
    REAL.t += 60000; await sync(A); const phN = tankOf(A.lists(), "tank-a").livestock[0].count; const haN2 = tankOf(ha.view(), "tank-a").livestock[0].count;
    verdict("6 a timed-out add that HA finishes late is not doubled", copies !== 1 || haN !== 4, `fault hit: ${calls.join(",")}; first sync: ${r1.status} ${r1.err || ""}; retry ${r2.status}; HA now holds the Added entry ${copies} times (same id); notes on the next sync: ${J(r3.r && r3.r.plan.notes)}; after a dashboard Loss of 1 the dashboard says Neon ${haN} (expected 4); after the phone syncs: phone ${phN}, HA ${haN2}`);
  },
  // 6b. No late HA needed: a sync whose plan removes Home Assistant's old copy of a record (its deletion record says so)
  //     and adds the phone's newer copy of the same record is cut off between the two (applyHA does every add first and
  //     the removes last). The retry finds two items with that id, removes the first and adds the phone's copy again.
  async cutDuplicate() {
    const { ha, ps: [A, B], sync } = await world({ phones: 2, dash: false });
    const sup = { id: "sup-prime", qty: 2, unit: "bottles", updated: REAL.t, v: 1 };
    await A.todo("add_item", { entity_id: EID.supplies, item: "Prime", description: J(sup) });
    await sync(A); await sync(B);
    A.online = false; B.online = false; REAL.t += 10 * MIN;
    const b = find(B.lists(), "supplies", "sup-prime"); // phone2 deletes Prime offline
    await B.todo("remove_item", { entity_id: EID.supplies, item: b.uid });
    await B.todo("add_item", { entity_id: EID.deleted, item: "sup-prime", description: J({ id: "sup-prime", list: "supplies", deleted: Date.now(), summary: "Prime", v: 1 }) });
    REAL.t += 20 * MIN;
    const a = find(A.lists(), "supplies", "sup-prime"); // phone 1, later, changes it to 6 bottles
    await A.todo("update_item", { entity_id: EID.supplies, item: a.uid, description: J({ ...sup, qty: 6, updated: Date.now() }) });
    B.online = true; A.online = true;
    // phone2's sync is cut off after its adds (the deletion record reached HA) and before its removes
    let cut = true; ha.hook = async (who, m) => { if (cut && who === "phone2" && m.service === "remove_item") { cut = false; throw new Error("Connection lost"); } };
    const r0 = await B.haSync({ manual: true }); ha.hook = null;
    // phone 1's sync: HA's copy is older than the deletion record (remove it), the phone's is newer (add it): cut off again
    let cut2 = true; ha.hook = async (who, m) => { if (cut2 && who === "phone" && m.service === "remove_item") { cut2 = false; throw new Error("Connection lost"); } };
    const r1 = await A.haSync({ manual: true }); ha.hook = null;
    REAL.t += 60000; const r2 = await sync(A); await sync(B); await sync(A);
    const n = ha.view().supplies.filter((x) => (P(x.description) || {}).id === "sup-prime").length;
    verdict("6b a sync cut off between its adds and removes leaves no duplicate", n !== 1, `phone2's sync: ${r0.status} ${r0.err || ""}; phone's: ${r1.status} ${r1.err || ""}; its retry: ${r2.status}, notes ${J(r2.r && r2.r.plan.notes)}; Home Assistant now holds Prime ${n} times under one id (left alone by every later sync)`);
  },
};

(async () => {
  const only = process.argv[2];
  for (const [k, fn] of Object.entries(CASES)) if (!only || only === k) await fn();
  console.log(failed ? `${failed} case(s) FAIL` : "all pass");
})();
