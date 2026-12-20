// Sync between devices (Duet ZR): a tank setting changed and changed back is still the newest change (`fat` stamps decide,
// not values); a sync cut off after its writes still saves the copy of the last sync for what both sides now agree on;
// gear has a stamp per piece; a record id like "constructor" is kept in the sync memory; a row removed twice (the first
// removal undone in between) doesn't make two phones undo each other; same-millisecond entries count in one order.
const assert = require("assert");
const S = require("../app/www/sync.js");
const FS = require("../app/www/store.js");
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify, clone = (x) => JSON.parse(J(x));
let n = 0;
const item = (summary, d, status) => ({ uid: `u${++n}`, summary, status: status || "needs_action", description: J(d) });
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const desc = (it) => JSON.parse(it.description);
const find = (lists, list, id) => (lists[list] || []).find((x) => { try { return desc(x).id === id; } catch (e) { return false; } });
function fakeHA() {
  // cut: list reads after the first 8 of a sync fail (a sync reads the 4 lists, again just before writing, then after)
  const ha = { lists: {}, cut: false, reads: 0, wrote: false, afterWrite: null };
  for (const eid of Object.values(S.ENTITY)) ha.lists[eid] = [];
  ha.conn = { async call(m) {
    if (m.type === "todo/item/list") {
      if (ha.cut && ++ha.reads > 8) throw new Error("Connection lost");
      if (ha.wrote && ha.afterWrite) { const f = ha.afterWrite; ha.afterWrite = null; f(); }
      return { items: clone(ha.lists[m.entity_id]) };
    }
    ha.wrote = true;
    const L = ha.lists[m.target.entity_id], d = m.service_data;
    const at = (ref) => { const i = L.findIndex((x) => x.uid === ref); if (i < 0) throw new Error("not found"); return i; };
    if (m.service === "add_item") L.push({ uid: `ha${++n}`, summary: d.item, status: "needs_action", description: d.description });
    else if (m.service === "update_item") { const i = at(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
    else for (const r of d.item) L.splice(at(r), 1);
    return null;
  } };
  ha.view = () => Object.fromEntries(Object.entries(S.ENTITY).map(([k, e]) => [k, ha.lists[e]]));
  // a save on the dashboard: the same fish rules, written straight into Home Assistant's lists
  ha.save = (ops) => { for (const o of ops) { const L = ha.lists[S.ENTITY[o.list]]; if (o.op === "add") L.push({ uid: `ha${++n}`, summary: o.summary, status: "needs_action", description: o.description }); else if (o.op === "update") { const i = L.findIndex((x) => x.uid === o.uid); L[i] = { ...L[i], ...(o.rename != null ? { summary: o.rename } : {}), ...(o.description != null ? { description: o.description } : {}) }; } } };
  return ha;
}
const sync = async (ha, st, now) => { ha.wrote = false; ha.reads = 0; try { return await S.runSync({ conn: ha.conn, store: st, review: false, now }); } finally { ha.wrote = false; } };
const dash = (ha, args, now) => { const r = FL.fishTankUpdate(ha.view(), args, { now }); assert.ok(r.result.ok, J(r.result)); ha.save(r.ops); };
const phone = async (st, args, now) => { const r = FL.fishTankUpdate(st.lists, args, { now }); assert.ok(r.result.ok, J(r.result)); await st.applyOps(r.ops); };

(async () => {
  // 1. BLOCKER: the offline phone sets water changes to 3 days; later the dashboard sets 5, then 7 again. 7 is the newest
  //    change, so it stays, though the phone's record is the one that differs from the last sync's value
  for (const [k, mine, mid, was] of [["wcDays", 3, 5, 7], ["food", "pellets", "pellets", "flakes"], ["archived", true, true, false]]) {
    const ha = fakeHA(), st = await new FS.Store(FS.memoryBackend({})).load();
    await phone(st, { tank: "Rack", add: true, changes: { wcDays: 7, food: "flakes", archived: false } }, 1000);
    await sync(ha, st, 1001);
    await phone(st, { tank: "rack", changes: { [k]: mine } }, 2000);
    dash(ha, { tank: "rack", changes: { [k]: mid } }, 3000);
    dash(ha, { tank: "rack", changes: { [k]: was } }, 4000);
    for (const t of [5000, 5001]) { const r = await sync(ha, st, t); assert.deepStrictEqual(r.left, []); }
    assert.strictEqual(desc(find(ha.view(), "tanks", "rack"))[k], was, `${k}: HA keeps the newest change`);
    assert.strictEqual(desc(find(st.lists, "tanks", "rack"))[k], was, `${k}: the phone gets it`);
  }
  // …and the other way round: the phone changed it and back after the dashboard's change
  {
    const t0 = { id: "t", name: "T", wcDays: 7, livestock: [], updated: 100, v: 1 }, was = item("T", t0), base = S.baseOf({ ...empty(), tanks: [was] });
    const p = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J({ ...t0, fat: { wcDays: 400 }, updated: 400 }) }] },
      ha: { ...empty(), tanks: [{ ...was, uid: "h", description: J({ ...t0, wcDays: 5, fat: { wcDays: 300 }, livestock: [{ name: "Neon", count: 2 }], updated: 500 }) }] }, base });
    const m = desc(p.haOps.find((o) => o.list === "tanks"));
    assert.strictEqual(m.wcDays, 7, "the phone's later change back wins over the dashboard's earlier change"); assert.strictEqual(m.livestock[0].count, 2);
    // a setting only one side stamped is that side's, the other side's later record (a log) doesn't undo it
    const p2 = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J({ ...t0, wcDays: 3, fat: { wcDays: 200 }, updated: 200 }) }] },
      ha: { ...empty(), tanks: [{ ...was, uid: "h", description: J({ ...t0, livestock: [{ name: "Neon", count: 2 }], updated: 500 }) }] }, base });
    assert.strictEqual(desc(p2.haOps.find((o) => o.list === "tanks")).wcDays, 3);
    // no stamps on either side (not written by Siphon): still joined by value (ZR2 blocker 1): each side's change is kept
    const p3 = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J({ ...t0, archived: true, updated: 200 }) }] },
      ha: { ...empty(), tanks: [{ ...was, uid: "h", description: J({ ...t0, notes: "x", updated: 500 }) }] }, base });
    const m3 = desc(p3.phoneOps[0]); assert.strictEqual(m3.archived, true); assert.strictEqual(m3.notes, "x"); assert.ok(!m3.fat, "an unstamped tank stays unstamped");
    assert.deepStrictEqual(desc(p3.haOps[0]), m3);
    // no copy of the last sync (a tank first received in a sync that didn't finish): the newer stamp of each setting
    const p4 = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J({ ...t0, archived: true, fat: { archived: 200 }, updated: 200 }) }] },
      ha: { ...empty(), tanks: [{ ...was, uid: "h", description: J({ ...t0, livestock: [{ name: "Neon", count: 2 }], updated: 500 }) }] }, base: { lists: { tanks: {}, log: {}, supplies: {} }, markers: {} } });
    const m4 = desc(p4.haOps.find((o) => o.list === "tanks"));
    assert.strictEqual(m4.archived, true); assert.strictEqual(m4.livestock[0].count, 2);
  }

  // 1b. Home Assistant's own scripts (script.fish_tank_update, script.fish_log) save without stamping: they keep the old
  //     `fat`. Their change is seen by its value (timed by the record's `updated`) against the phone's stamped changes
  {
    const g0 = [{ name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }, { name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }];
    const t0 = { id: "t", name: "T", wcDays: 7, food: "flakes", equipmentList: g0, livestock: [], fat: { wcDays: 50, "equipmentList:Sponge": 50 }, updated: 50, v: 1 };
    const was = item("T", t0), base = S.baseOf({ ...empty(), tanks: [was] });
    const haScript = (changes, at) => ({ ...t0, ...changes, updated: at }); // dict(old, **changes): fat unchanged
    const gear = (sponge, canister) => [{ ...g0[0], last: sponge }, { ...g0[1], last: canister }];
    const phoneEdit = (changes, fat, at) => ({ ...t0, ...changes, fat: { ...t0.fat, ...fat }, updated: at });
    const join = (ph, hs) => {
      const p = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J(ph) }] }, ha: { ...empty(), tanks: [{ ...was, uid: "h", description: J(hs) }] }, base });
      const ha = p.haOps.find((o) => o.list === "tanks"), pp = p.phoneOps.find((o) => o.list === "tanks");
      const hv = ha ? desc(ha) : hs, pv = pp ? desc(pp) : ph;
      assert.deepStrictEqual(hv, pv, "both sides end the same");
      return hv;
    };
    // a dashboard edit of one setting, the phone's later stamped edit of another: both kept
    let m = join(phoneEdit({ food: "pellets" }, { food: 400 }, 400), haScript({ wcDays: 5 }, 300));
    assert.strictEqual(m.wcDays, 5, "the dashboard's unstamped change kept though the phone's record is newer"); assert.strictEqual(m.food, "pellets");
    // the same setting: the later change wins, stamped or not
    m = join(phoneEdit({ wcDays: 3 }, { wcDays: 200 }, 200), haScript({ wcDays: 5 }, 300)); assert.strictEqual(m.wcDays, 5, "the dashboard's later change");
    m = join(phoneEdit({ wcDays: 3 }, { wcDays: 400 }, 400), haScript({ wcDays: 5 }, 300)); assert.strictEqual(m.wcDays, 3, "the phone's later change");
    // …and a change back to the old value on the phone (stamped) is still later than the dashboard's
    m = join(phoneEdit({}, { wcDays: 400 }, 400), haScript({ wcDays: 5 }, 300)); assert.strictEqual(m.wcDays, 7);
    // gear: the dashboard's unstamped Sponge clean (script.fish_log) and the phone's stamped Canister clean: both kept
    m = join(phoneEdit({ equipmentList: gear("2026-11-10", "2026-12-10") }, { equipmentList: 400, "equipmentList:Canister": 400 }, 400), haScript({ equipmentList: gear("2026-12-08", "2026-11-01") }, 300));
    assert.deepStrictEqual(m.equipmentList.map((x) => x.last), ["2026-12-08", "2026-12-10"]);
    // both cleaned the Sponge: the later clean wins, whichever side stamped it
    m = join(phoneEdit({ equipmentList: gear("2026-12-09", "2026-11-01") }, { equipmentList: 400, "equipmentList:Sponge": 400 }, 400), haScript({ equipmentList: gear("2026-12-08", "2026-11-01") }, 300));
    assert.strictEqual(m.equipmentList[0].last, "2026-12-09");
    m = join(phoneEdit({ equipmentList: gear("2026-12-09", "2026-11-01") }, { equipmentList: 200, "equipmentList:Sponge": 200 }, 200), haScript({ equipmentList: gear("2026-12-08", "2026-11-01"), notes: "x" }, 300));
    assert.strictEqual(m.equipmentList[0].last, "2026-12-08"); assert.strictEqual(m.notes, "x");
  }

  // 2. Finding 3: a sync cut off after its writes (the read back fails) still saves the copy of the last sync, so a record
  //    the dashboard then drops without a deletion record isn't put back by the phone as "edited on the phone"
  {
    const ha = fakeHA(), files = {}, st = await new FS.Store(FS.memoryBackend(files)).load();
    await st.applyOps([{ op: "add", list: "log", summary: "Note", description: J({ id: "e", type: "note", note: "v1", date: "2026-12-01", updated: 100, v: 1 }) }]);
    await sync(ha, st, 101);
    const L = ha.lists[S.ENTITY.log]; L[0] = { ...L[0], description: J({ id: "e", type: "note", note: "v2", date: "2026-12-01", updated: 200, v: 1 }) };
    ha.cut = true; await assert.rejects(sync(ha, st, 300), /Connection lost/); ha.cut = false;
    assert.strictEqual(desc(find(st.lists, "log", "e")).note, "v2", "the phone got the edit");
    const stt = JSON.parse(files[S.STATE_FILE]);
    assert.ok(stt.base.lists.log.e && stt.base.lists.log.e.includes("v2"), "the copy of the last sync has what both sides now hold");
    ha.lists[S.ENTITY.log].length = 0; // dropped on the dashboard (no deletion record)
    const r = await sync(ha, st, 400);
    assert.deepStrictEqual(r.left, []);
    assert.ok(!find(st.lists, "log", "e") && !find(ha.view(), "log", "e"), "the drop wins: the phone didn't change it");
  }
  // …and a sync that another device saved during (something left over) saves it too
  {
    const ha = fakeHA(), files = {}, st = await new FS.Store(FS.memoryBackend(files)).load();
    await st.applyOps([{ op: "add", list: "log", summary: "Note", description: J({ id: "e", type: "note", note: "v1", date: "2026-12-01", updated: 100, v: 1 }) }]);
    ha.afterWrite = () => ha.lists[S.ENTITY.log].push(item("Feed", { id: "f", type: "feed", date: "2026-12-02", updated: 150, v: 1 }));
    const r = await sync(ha, st, 101);
    assert.strictEqual(r.left.length, 1, J(r.left));
    const stt = JSON.parse(files[S.STATE_FILE]);
    assert.ok(stt.base && stt.base.lists.log.e, "the record this sync copied is in the copy of the last sync");
    assert.ok(!stt.base.lists.log.f, "the one saved during it isn't (it isn't on the phone yet)");
  }

  // 3. Finding 4: each piece of gear has its own stamp; the phone's newer Sponge clean survives the dashboard's later
  //    Canister clean
  {
    const gear = [{ name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }, { name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }];
    const ha = fakeHA(), st = await new FS.Store(FS.memoryBackend({})).load();
    await phone(st, { tank: "Rack", add: true, changes: { equipmentList: gear } }, 1000);
    await sync(ha, st, 1001);
    const clean = (lists, what, date, now) => FL.fishLog(lists, { tank: "rack", type: "filter", what, date }, { now });
    let r = clean(ha.view(), "Sponge", "2026-12-08", 2000); assert.ok(r.result.ok); ha.save(r.ops);
    r = clean(st.lists, "Sponge", "2026-12-09", 3000); assert.ok(r.result.ok); await st.applyOps(r.ops);
    const f = desc(find(st.lists, "tanks", "rack")).fat;
    assert.strictEqual(f["equipmentList:Sponge"], 3000, "a clean stamps that piece"); assert.notStrictEqual(f["equipmentList:Canister"], 3000, "…not the others");
    r = clean(ha.view(), "Canister", "2026-12-10", 4000); assert.ok(r.result.ok); ha.save(r.ops);
    for (const t of [5000, 5001]) assert.deepStrictEqual((await sync(ha, st, t)).left, []);
    for (const lists of [ha.view(), st.lists]) {
      const eq = desc(find(lists, "tanks", "rack")).equipmentList;
      assert.strictEqual(eq.find((g) => g.name === "Sponge").last, "2026-12-09", "the newest Sponge clean");
      assert.strictEqual(eq.find((g) => g.name === "Canister").last, "2026-12-10", "the newest Canister clean");
    }
  }

  // 4. Finding 9: ids that are names of built-in object keys are kept in the sync memory
  {
    const recs = ["constructor", "toString", "plain"].map((id) => item(id, { id, name: id, updated: 100, v: 1 }));
    const base = S.baseOf({ ...empty(), tanks: recs });
    assert.deepStrictEqual(Object.keys(base.lists.tanks).sort(), ["constructor", "plain", "toString"]);
    const back = JSON.parse(J(base)); // as saved in sync-state.json
    // Home Assistant dropped them (no deletion record); the phone didn't touch them: dropped on the phone too
    const p = S.planSync({ phone: { ...empty(), tanks: recs }, ha: empty(), base: back });
    assert.strictEqual(p.haOps.length, 0, J(p.haOps));
    assert.strictEqual(p.phoneOps.filter((o) => o.op === "remove").length, 3);
    // a record held twice in Home Assistant under the id "constructor" is cleaned up
    const p2 = S.planSync({ phone: { ...empty(), tanks: [recs[0]] }, ha: { ...empty(), tanks: [recs[0], { ...recs[0], uid: "dup" }] }, base: back });
    assert.ok(p2.haOps.some((o) => o.op === "remove" && o.dup));
  }

  // 5. Finding 10: a row removed twice, the first removal undone in between (kept: logged since), syncs to a stop
  {
    // joinGone: a removal brought over from the other side keeps its own time, not the winner's left-over one
    const row = (name, rid) => ({ name, count: 3, base: { rid, n: 0, ids: [] } });
    const t0 = { id: "t", name: "T", livestock: [row("Neon", "r-t-neon")], goneAt: { "r-t-neon": 50 }, updated: 100, v: 1 };
    const was = item("T", t0), base = S.baseOf({ ...empty(), tanks: [was] });
    const p = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J({ ...t0, livestock: [], gone: ["r-t-neon"], goneAt: { "r-t-neon": 500 }, updated: 500 }) }] },
      ha: { ...empty(), tanks: [{ ...was, uid: "h", description: J({ ...t0, notes: "x", updated: 600 }) }] }, base });
    const m = desc(p.haOps.find((o) => o.list === "tanks"));
    assert.deepStrictEqual(m.gone, ["r-t-neon"]); assert.strictEqual(m.goneAt["r-t-neon"], 500, "the newer removal's time");
    // the recount: the phone's old removal time for a row it no longer had removed doesn't judge the newer removal
    const tank = { id: "t", name: "T", livestock: [{ name: "Neon", count: 5, base: { rid: "r-t-neon", n: 0, ids: [] } }], gone: ["r-t-neon"], goneAt: { "r-t-neon": 500 }, updated: 600, v: 1 };
    const lists = { ...empty(), tanks: [item("T", tank)], log: [item("Added", { id: "a1", tankId: "t", type: "added", what: "Neon", rid: "r-t-neon", count: 5, date: "2026-12-01", ts: 100, updated: 100, v: 1 })] };
    const r = FL.fishRecount(lists, { rows: [], gone: {}, goneAt: { t: { "r-t-neon": 50 } } }, { now: 700 });
    assert.ok(r.result.ok, J(r.result));
    const after = desc(r.ops.find((o) => o.list === "tanks") || { description: lists.tanks[0].description });
    assert.ok(!after.livestock.some((x) => x.name === "Neon"), `the removal stands: ${J(r.result)}`);
  }
  // same date and same ts on two devices (logged in the same millisecond): every device counts them in one order
  {
    const tank = { id: "t", name: "T", livestock: [{ name: "Guppy", count: null, base: { rid: "r-t-guppy", n: null, ids: [], made: true } }], updated: 100, v: 1 };
    const e1 = item("Added", { id: "app-1", tankId: "t", type: "added", what: "Guppy", rid: "r-t-guppy", count: 5, date: "2026-12-01", ts: 900, updated: 900, v: 1 });
    const e2 = item("Count", { id: "ha-1", tankId: "t", type: "count", what: "Guppy", rid: "r-t-guppy", count: 6, date: "2026-12-01", ts: 900, updated: 900, v: 1 });
    const count = (log) => { const lists = { ...empty(), tanks: [item("T", tank)], log }; const r = FL.fishRecount(lists, {}, { now: 1000 }); const t = r.ops.length ? desc(r.ops.find((o) => o.list === "tanks")) : tank; return t.livestock[0].count; };
    assert.strictEqual(count([e1, e2]), count([e2, e1]), "one order whatever order the lists hold them in");
  }
  console.log("test98 ok");
})().catch((e) => { console.error(e); process.exit(1); });
