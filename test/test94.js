// Sync between devices (Duet Z3): an edit made after a delete survives two phones; a tank's settings survive the other
// device logging on the tank; Replace Everything finishes with two deletion records for one record; joinGone doesn't undo
// the recount on every sync; a record held twice in Home Assistant is cleaned up; a save made during a sync is not
// overwritten by a plan from the older read.
const assert = require("assert");
const S = require("../app/www/sync.js");
const FS = require("../app/www/store.js");
const J = JSON.stringify, clone = (x) => JSON.parse(J(x));
let n = 0;
const item = (summary, d, status) => ({ uid: `u${++n}`, summary, status: status || "needs_action", description: J(d) });
const mark = (list, id, deleted) => item(id, { id, list, deleted, summary: id, v: 1 });
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const desc = (it) => JSON.parse(it.description);
function fakeHA(lists) {
  const ha = { lists: {}, onList: null };
  for (const [name, eid] of Object.entries(S.ENTITY)) ha.lists[eid] = clone(lists[name] || []);
  ha.conn = { async call(m) {
    if (m.type === "todo/item/list") { const r = { items: clone(ha.lists[m.entity_id]) }; if (ha.onList) await ha.onList(m.entity_id); return r; }
    const L = ha.lists[m.target.entity_id], d = m.service_data;
    const find = (ref) => { const i = L.findIndex((x) => x.uid === ref); if (i < 0) throw new Error("not found"); return i; };
    if (m.service === "add_item") L.push({ uid: `ha${++n}`, summary: d.item, status: "needs_action", description: d.description });
    else if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
    else for (const r of d.item) L.splice(find(r), 1);
    return null;
  } };
  ha.view = () => Object.fromEntries(Object.entries(S.ENTITY).map(([k, e]) => [k, ha.lists[e]]));
  return ha;
}
const newPhone = async () => new FS.Store(FS.memoryBackend({})).load();
const find = (lists, list, id) => (lists[list] || []).find((x) => { try { return desc(x).id === id; } catch (e) { return false; } });

(async () => {
  // 1. Z3 #1: phone 1 deletes Prime offline; later phone 2 edits it and syncs; phone 1's late deletion record must not
  //    delete the newer edit on phone 2 (or anywhere)
  {
    const ha = fakeHA({}), A = await newPhone(), B = await newPhone();
    const sup = { id: "sup-prime", qty: 2, updated: 1000, v: 1 };
    await A.applyOps([{ op: "add", list: "supplies", summary: "Prime", description: J(sup) }]);
    await S.runSync({ conn: ha.conn, store: A, review: false, now: 1001 });
    await S.runSync({ conn: ha.conn, store: B, review: false, now: 1002 });
    // A deletes it (offline)
    await A.applyOps([{ op: "remove", list: "supplies", uid: find(A.lists, "supplies", "sup-prime").uid }, { op: "add", list: "deleted", summary: "sup-prime", description: J({ id: "sup-prime", list: "supplies", deleted: 2000, summary: "Prime", v: 1 }) }]);
    // B edits it 30 minutes later and syncs
    await B.applyOps([{ op: "update", list: "supplies", uid: find(B.lists, "supplies", "sup-prime").uid, description: J({ ...sup, qty: 5, updated: 3000 }) }]);
    await S.runSync({ conn: ha.conn, store: B, review: false, now: 3001 });
    for (const [st, t] of [[A, 4000], [B, 4001], [A, 4002], [B, 4003]]) { const r = await S.runSync({ conn: ha.conn, store: st, review: false, now: t }); assert.deepStrictEqual(r.left, []); }
    for (const [name, lists] of [["HA", ha.view()], ["phone", A.lists], ["phone 2", B.lists]]) {
      const it = find(lists, "supplies", "sup-prime");
      assert.ok(it, `${name} keeps Prime (edited after the delete)`);
      assert.strictEqual(desc(it).qty, 5, name);
    }
    assert.strictEqual(ha.view().deleted.length, 0, "the outlived deletion record never reaches Home Assistant");
    assert.strictEqual(A.lists.deleted.length, 0, "…and is removed on the phone that made it");
  }
  // 1b. a deletion record the record didn't outlive is still copied and deletes (unchanged since the last sync)
  {
    const rec = item("E", { id: "e", updated: 1000 }), base = S.baseOf({ ...empty(), log: [rec] });
    const p = S.planSync({ phone: { ...empty(), deleted: [mark("log", "e", 900)] }, ha: { ...empty(), log: [rec] }, base });
    assert.ok(p.haOps.some((o) => o.op === "remove" && o.list === "log"));
    assert.ok(p.haOps.some((o) => o.op === "add" && o.list === "deleted"));
  }

  // 2. Z3 #2a: the phone changes a tank's settings; the dashboard then logs on the tank (rewriting and stamping it):
  //    each side's own change is kept (each side stamps the settings it changed in `fat`, as fishlogic does; ZR: the
  //    stamps, not the values, say who changed a setting, so a change back to the old value counts too)
  {
    const t0 = { id: "t", name: "Shrimp Rack", wcDays: 7, food: "flakes", notes: "a", equipmentList: [{ name: "Sponge", kind: "filter", last: "2026-11-01" }, { name: "Heater", kind: "heater" }], livestock: [{ name: "Cherry", count: 20 }], updated: 100, v: 1 };
    const was = item("Shrimp Rack", t0), base = S.baseOf({ ...empty(), tanks: [was] });
    const ph = { ...t0, wcDays: 3, food: "repashy", equipmentList: [{ name: "Sponge", kind: "filter", last: "2026-11-01" }, { name: "Heater", kind: "heater", watts: 50 }], fat: { wcDays: 200, food: 200, equipmentList: 200, "equipmentList:Heater": 200 }, updated: 200 };
    const hs = { ...t0, notes: "b", equipmentList: [{ name: "Sponge", kind: "filter", last: "2026-12-09" }, { name: "Heater", kind: "heater" }, { name: "Light", kind: "light" }], livestock: [{ name: "Cherry", count: 26 }], fat: { notes: 300, equipmentList: 300, "equipmentList:Sponge": 300, "equipmentList:Light": 300 }, updated: 300 };
    const p = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J(ph) }] }, ha: { ...empty(), tanks: [{ ...was, uid: "h1", description: J(hs) }] }, base });
    const toHA = p.haOps.find((o) => o.list === "tanks"), toPh = p.phoneOps.find((o) => o.list === "tanks");
    assert.ok(toHA && toPh, "both sides get the joined tank");
    assert.strictEqual(toHA.description, toPh.description);
    const m = JSON.parse(toHA.description);
    assert.strictEqual(m.wcDays, 3); assert.strictEqual(m.food, "repashy"); assert.strictEqual(m.notes, "b");
    assert.strictEqual(m.livestock[0].count, 26); assert.strictEqual(m.updated, 300);
    assert.deepStrictEqual(m.equipmentList, [{ name: "Sponge", kind: "filter", last: "2026-12-09" }, { name: "Heater", kind: "heater", watts: 50 }, { name: "Light", kind: "light" }], "gear joined per name and per field");
    // 2b: a filter clean deleted on the phone (last-cleaned put back); the other side logs a Loss: the put-back date stays
    const ph2 = { ...t0, equipmentList: [{ name: "Sponge", kind: "filter", last: "2026-10-01" }, { name: "Heater", kind: "heater" }], fat: { equipmentList: 200, "equipmentList:Sponge": 200 }, updated: 200 };
    const hs2 = { ...t0, livestock: [{ name: "Cherry", count: 19 }], updated: 300 };
    const p2 = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J(ph2) }] }, ha: { ...empty(), tanks: [{ ...was, uid: "h1", description: J(hs2) }] }, base });
    const m2 = JSON.parse(p2.haOps.find((o) => o.list === "tanks").description);
    assert.strictEqual(m2.equipmentList[0].last, "2026-10-01"); assert.strictEqual(m2.livestock[0].count, 19);
    // both changed the same setting: the newer record's value
    const p3 = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J({ ...t0, wcDays: 3, updated: 200 }) }] }, ha: { ...empty(), tanks: [{ ...was, uid: "h1", description: J({ ...t0, wcDays: 5, updated: 300 }) }] }, base });
    assert.strictEqual(p3.haOps.length, 0); assert.strictEqual(JSON.parse(p3.phoneOps[0].description).wcDays, 5);
    // …unless each side's record says when the field changed (`fat`): the later change of it wins, whichever record is newer
    const p3b = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J({ ...t0, wcDays: 3, fat: { wcDays: 250 }, updated: 250 }) }] }, ha: { ...empty(), tanks: [{ ...was, uid: "h1", description: J({ ...t0, wcDays: 5, fat: { wcDays: 150 }, livestock: [{ name: "Cherry", count: 22 }], updated: 300 }) }] }, base });
    const m3b = JSON.parse(p3b.haOps[0].description);
    assert.strictEqual(m3b.wcDays, 3); assert.strictEqual(m3b.livestock[0].count, 22); assert.deepStrictEqual(m3b.fat, { wcDays: 250 });
    // fishlogic stamps `fat` for the settings a save changed (not for livestock)
    {
      const FL = require("../app/www/fishlogic.js");
      const L = { ...empty(), tanks: [item("Shrimp Rack", t0)] };
      const r = FL.SCRIPTS.fish_tank_update(L, { tank: "t", changes: { wcDays: 4 } }, { now: 777 });
      assert.ok(r.result.ok, J(r.result));
      assert.deepStrictEqual(JSON.parse(r.ops[0].description).fat, { wcDays: 777 });
    }
    // a rename on the older side survives the other side's later log
    const p4 = S.planSync({ phone: { ...empty(), tanks: [{ ...was, summary: "Rack 2", description: J({ ...t0, name: "Rack 2", fat: { name: 200 }, updated: 200 }) }] }, ha: { ...empty(), tanks: [{ ...was, uid: "h1", description: J({ ...t0, livestock: [{ name: "Cherry", count: 21 }], updated: 300 }) }] }, base });
    const r4 = p4.haOps.find((o) => o.list === "tanks");
    assert.strictEqual(r4.rename, "Rack 2"); assert.strictEqual(JSON.parse(r4.description).name, "Rack 2"); assert.strictEqual(JSON.parse(r4.description).livestock[0].count, 21);
  }

  // 3. Z3 #3: after Replace Everything, two deletion records in Home Assistant for one record the phone has again are
  //    both removed, and the sync leaves "match this phone" mode
  {
    const wc = item("WC", { id: "wc", type: "wc", updated: 100, v: 1 });
    const ha = fakeHA({ deleted: [mark("log", "wc", 200), mark("log", "wc", 260)] });
    const files = {}, st = await new FS.Store(FS.memoryBackend(files)).load();
    await st.applyOps([{ op: "add", list: "log", summary: wc.summary, description: wc.description }]);
    await st.backend.write(S.STATE_FILE, J({ phoneWins: true, at: 300 }));
    const r = await S.runSync({ conn: ha.conn, store: st, review: false, now: 400 });
    assert.deepStrictEqual(r.left, []);
    assert.strictEqual(ha.view().deleted.length, 0, "every deletion record for it is removed");
    const stt = JSON.parse(files[S.STATE_FILE] || (await st.backend.read(S.STATE_FILE)));
    assert.ok(stt.base && !stt.phoneWins, "back to normal syncs");
    // a later dashboard entry is not removed by the next sync
    ha.lists[S.ENTITY.log].push(item("Feed", { id: "feed", type: "feed", updated: 500, v: 1 }));
    const r2 = await S.runSync({ conn: ha.conn, store: st, review: true, now: 600 });
    assert.strictEqual(r2.status, "done"); assert.ok(find(ha.view(), "log", "feed") && find(st.lists, "log", "feed"));
  }

  // 4. Z3 #5: joinGone with the last sync known: a removal the winner's recount took back (kept, logged since) isn't
  //    put back, and a row the winner dropped (an entry-made row whose last entry went) isn't re-added; a row the other
  //    side really added still is
  {
    const row = (name, rid, extra = {}) => ({ name, count: 1, base: { rid, n: 0, ids: [], ...extra } });
    const t0 = { id: "t", name: "T", livestock: [row("Guppy", "r-t-guppy"), row("Made", "r-t-made", { made: true })], gone: ["r-t-guppy"], goneAt: { "r-t-guppy": 50 }, updated: 100, v: 1 };
    const was = item("T", t0), base = S.baseOf({ ...empty(), tanks: [was] });
    const win = { ...t0, livestock: [row("Guppy", "r-t-guppy", { made: true })], gone: [], updated: 300 }; // recount kept Guppy, dropped Made
    const lose = { ...t0, livestock: [...t0.livestock, row("Neon", "r-t-neon")], updated: 200 }; // added Neon
    const p = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J(lose) }] }, ha: { ...empty(), tanks: [{ ...was, uid: "h1", description: J(win) }] }, base });
    const m = JSON.parse((p.haOps.find((o) => o.list === "tanks") || p.phoneOps.find((o) => o.list === "tanks")).description);
    assert.deepStrictEqual(m.gone, [], "Guppy's removal stays taken back");
    assert.deepStrictEqual(m.livestock.map((x) => x.name), ["Guppy", "Neon"], "Made stays dropped, Neon (added there) is kept");
    // with no last sync known, the old union still applies
    const q = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J(lose) }] }, ha: { ...empty(), tanks: [{ ...was, uid: "h1", description: J(win) }] }, base: null });
    const mq = JSON.parse(q.phoneOps.find((o) => o.list === "tanks").description);
    assert.deepStrictEqual(mq.gone, ["r-t-guppy"]);
  }

  // 4b. Z3 #5 (rename kind): each phone renamed the row into the other's name; the recount after the sync doesn't put this
  //     phone's name back over the record that won (else the two phones rename it back and forth on every sync)
  {
    const FL = require("../app/www/fishlogic.js");
    const t = { id: "p1", name: "P1", livestock: [{ name: "Otocinclus", count: 7, base: { rid: "r-p1-neon", n: 7, ids: [], names: ["Neon"] } }], updated: 10, v: 1 };
    const mine = { name: "Neon", count: 7, base: { rid: "r-p1-neon", n: 7, ids: [], names: ["Otocinclus"] } };
    const r = FL.fishRecount({ ...empty(), tanks: [item("P1", t)] }, { rows: [{ tank: "p1", row: mine }], gone: {} }, { now: 20 });
    assert.deepStrictEqual(r.ops, [], J(r.result.notes));
    // a rename only this phone made (the sync's copy still has the old name, never renamed from this one) is applied again
    const t2 = { ...t, livestock: [{ name: "Otocinclus", count: 7, base: { rid: "r-p1-neon", n: 7, ids: [] } }] };
    const r2 = FL.fishRecount({ ...empty(), tanks: [item("P1", t2)] }, { rows: [{ tank: "p1", row: mine }], gone: {} }, { now: 20 });
    assert.strictEqual(JSON.parse(r2.ops[0].description).livestock[0].name, "Neon", J(r2.result.notes));
  }

  // 5. Z3 #6: a record Home Assistant holds twice under one id: the copy the phone has is kept, the other removed
  {
    const old = item("Prime", { id: "s", qty: 2, updated: 100, v: 1 }), neu = item("Prime", { id: "s", qty: 6, updated: 300, v: 1 });
    const ha = fakeHA({ supplies: [old, neu, { ...neu, uid: "dup2" }] });
    const st = await newPhone();
    await st.applyOps([{ op: "add", list: "supplies", summary: neu.summary, description: neu.description }]);
    await S.runSync({ conn: ha.conn, store: st, review: false, now: 400 });
    const r = await S.runSync({ conn: ha.conn, store: st, review: false, now: 500 });
    const copies = ha.view().supplies.filter((x) => desc(x).id === "s");
    assert.strictEqual(copies.length, 1); assert.strictEqual(desc(copies[0]).qty, 6);
    assert.deepStrictEqual(r.plan.notes, []); assert.deepStrictEqual(r.left, []);
  }

  // 6. Z3 #4: the dashboard saves while the phone's sync is reading Home Assistant: the plan is made again from a fresh read,
  //    so the newer dashboard edit is kept
  {
    const note = item("Note", { id: "n1", type: "note", note: "first", updated: 100, v: 1 });
    const ha = fakeHA({ log: [note] }), st = await newPhone();
    await S.runSync({ conn: ha.conn, store: st, review: false, now: 150 });
    await st.applyOps([{ op: "update", list: "log", uid: st.lists.log[0].uid, description: J({ id: "n1", type: "note", note: "phone wording", updated: 200, v: 1 }) }]);
    let fired = false;
    ha.onList = async (eid) => { if (!fired && eid === S.ENTITY.deleted) { fired = true; const L = ha.lists[S.ENTITY.log]; L[0] = { ...L[0], description: J({ id: "n1", type: "note", note: "dashboard wording", updated: 300, v: 1 }) }; } };
    await S.runSync({ conn: ha.conn, store: st, review: false, now: 400 });
    ha.onList = null;
    assert.strictEqual(desc(ha.view().log[0]).note, "dashboard wording");
    assert.strictEqual(desc(st.lists.log[0]).note, "dashboard wording");
  }
  console.log("test94 ok");
})().catch((e) => { console.error(e); process.exit(1); });
