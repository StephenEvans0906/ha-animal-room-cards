// App step 6: two-way sync between the phone and Home Assistant (app/www/sync.js) and its place in the app.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const S = require("../app/www/sync.js");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

let uidN = 0;
const item = (summary, d, status) => ({ uid: `u${++uidN}`, summary, status: status || "needs_action", description: J(d) });
const mark = (list, id, deleted, summary) => item(id, { id, list, deleted, summary: summary || id, v: 1 });
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const clone = (x) => JSON.parse(J(x));
const ops = (arr) => arr.map((o) => `${o.op}:${o.list}:${o.summary || o.rename || o.uid}`).sort();

// ---- a pretend Home Assistant holding the four lists ----
function fakeHA(lists) {
  const E = S.ENTITY, ha = { lists: {}, calls: [], failAfter: null };
  for (const [name, eid] of Object.entries(E)) ha.lists[eid] = clone(lists[name] || []).map((x) => ({ ...x, uid: `ha-${x.uid}` }));
  ha.conn = {
    ha_version: "2026.12.1",
    async call(m) {
      if (m.type === "auth/current_user") return { name: "Stephen" };
      if (m.type === "todo/item/list") { if (!ha.lists[m.entity_id]) throw new Error("Entity not found"); return { items: clone(ha.lists[m.entity_id]) }; }
      if (m.type === "call_service" && m.domain === "todo") {
        ha.calls.push(m);
        if (ha.failAfter != null && ha.calls.length > ha.failAfter) throw new Error("Connection lost");
        const L = ha.lists[m.target.entity_id], d = m.service_data;
        if (m.service === "add_item") { L.push({ uid: `ha-new-${++uidN}`, summary: d.item, status: "needs_action", description: d.description }); return null; }
        const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
        if (m.service === "update_item") {
          const i = find(d.item);
          L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) };
          return null;
        }
        if (m.service === "remove_item") { for (const r of d.item) L.splice(find(r), 1); return null; }
      }
      throw new Error(`Unknown command ${m.type}`);
    },
    close() {},
  };
  ha.view = () => Object.fromEntries(Object.entries(E).map(([n, eid]) => [n, ha.lists[eid]]));
  return ha;
}
async function phoneStore(lists, files = {}) {
  const st = await new Store(memoryBackend(files)).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = clone(lists[n] || []); await st.saveList(n); }
  return st;
}
const summaries = (arr) => arr.map((x) => x.summary).sort();

(async () => {
  // ================= the rules =================
  // first sync: no memory of a last sync
  {
    const phone = empty(), ha = empty();
    phone.log.push(item("A phone-only", { id: "a", updated: 5 }));
    ha.log.push(item("B ha-only", { id: "b", updated: 5 }));
    const c = { id: "c", updated: 1, x: 1 };
    phone.log.push(item("C same", c)); ha.log.push(item("C same", { x: 1, updated: 1, id: "c" })); // key order doesn't matter
    phone.log.push(item("D phone newer", { id: "d", updated: 20 })); ha.log.push(item("D ha older", { id: "d", updated: 10 }));
    const p = S.planSync({ phone, ha, base: null });
    assert.deepStrictEqual(ops(p.haOps), ["add:log:A phone-only", "update:log:D phone newer"]);
    assert.deepStrictEqual(ops(p.phoneOps), ["add:log:B ha-only"]);
    assert.strictEqual(p.counts.conflicts, 1);
    assert.deepStrictEqual(p.counts.toHA, { add: 1, update: 1, remove: 0 });
  }
  // a tank changed on both sides: the newer record wins, with the other side's removed livestock rows (gone) joined in
  {
    const was = { tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }], updated: 1 })] };
    const phone = { ...empty(), tanks: [item("A", { id: "a", name: "A", livestock: [], gone: ["r-a-neon"], goneAt: { "r-a-neon": 5 }, updated: 5 })] };
    const ha = { ...empty(), tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }], wcDays: 3, updated: 9 })] };
    const p = S.planSync({ phone, ha, base: S.baseOf(was) });
    const toPhone = JSON.parse(p.phoneOps[0].description), toHA = JSON.parse(p.haOps[0].description);
    assert.strictEqual(toPhone.wcDays, 3, "the newer record wins"); assert.deepStrictEqual(toPhone.gone, ["r-a-neon"]); assert.deepStrictEqual(toPhone.goneAt, { "r-a-neon": 5 });
    assert.deepStrictEqual(toHA, toPhone, "both sides get the joined record");
  }
  // a tank changed on both sides: a row the winner has without a base gets the other side's (Duet R6: a delete made on the
  // dashboard, the row's first touch there, then undone by the phone's newer tank record), and text typed there later stays
  {
    const was = { tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }, { name: "Cherry", count: 30 }], updated: 1 })] };
    const nb = { rid: "r-a-neon", n: 5, ids: [], own: [] }, cb = { rid: "r-a-cherry", n: 30, ids: [], own: [], text: "lots", textAt: 50 };
    const ha = { ...empty(), tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Neon", count: 5, base: nb }, { name: "Cherry", count: "lots", base: cb }], updated: 5 })] };
    const phone = { ...empty(), tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }, { name: "Cherry", count: 29, base: { rid: "r-a-cherry", n: 30, ids: [], own: [] } }], wcDays: 3, updated: 9 })] };
    const p = S.planSync({ phone, ha, base: S.baseOf(was) });
    const toHA = JSON.parse(p.haOps[0].description);
    assert.strictEqual(toHA.wcDays, 3, "the phone's newer record wins");
    assert.deepStrictEqual(toHA.livestock[0].base, nb, "Neon gets the dashboard's base: the recount then gives 5");
    assert.strictEqual(toHA.livestock[1].count, "lots", "text typed on the dashboard after the phone's touch stays");
    const L = { tanks: [{ uid: "t", summary: "A", status: "needs_action", description: J(toHA) }], log: [], supplies: [], deleted: [] };
    const r = FishLogic.fishRecount(L, {}, { now: 100 });
    assert.strictEqual(JSON.parse(r.ops[0].description).livestock[0].count, 5, "recount: Neon 5");
  }
  // Duet R7: rows are joined by id (a rename or swap on one side doesn't give two rows one id), and a row added on the
  // losing side without a number is kept
  {
    const was = { tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }], updated: 1 })] };
    // the phone swapped the names; the dashboard logged on Guppy later, so its record wins
    const ha = { ...empty(), tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Neon", count: 10 }, { name: "Guppy", count: 4, base: { rid: "r-a-guppy", n: 5, ids: [], own: [] } }], updated: 9 })] };
    const phone = { ...empty(), tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Guppy", count: 10, base: { rid: "r-a-neon", n: 10, ids: [], own: [], names: ["Neon"] } }, { name: "Neon", count: 5, base: { rid: "r-a-guppy", n: 5, ids: [], own: [], names: ["Guppy"] } }, { name: "Platy", count: "lots", base: { rid: "r-a-platy", n: null, ids: [], not: [] } }], updated: 5 })] };
    const p = S.planSync({ phone, ha, base: S.baseOf(was) });
    const toPh = JSON.parse(p.phoneOps[0].description), rids = toPh.livestock.map((r) => r.base && r.base.rid).filter(Boolean);
    assert.strictEqual(new Set(rids).size, rids.length, "no two rows share an id: " + J(toPh.livestock));
    assert.ok(toPh.livestock.some((r) => r.name === "Platy" && r.count === "lots"), "the row the phone added is kept");
  }
  // Duet R9: every time either side set a text count is kept through the join (textHist)
  {
    const was = { tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Cherry", count: 60 }], updated: 1 })] };
    const ha = { ...empty(), tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Cherry", count: 59, base: { rid: "r-a-cherry", n: 0, ids: [], own: [], text: "lots", textAt: 10 } }], updated: 9 })] };
    const phone = { ...empty(), tanks: [item("A", { id: "a", name: "A", livestock: [{ name: "Cherry", count: "lots", base: { rid: "r-a-cherry", n: 0, ids: [], own: [], text: "lots", textAt: 50, textHist: [10] } }], updated: 5 })] };
    const toPh = JSON.parse(S.planSync({ phone, ha, base: S.baseOf(was) }).phoneOps[0].description).livestock[0];
    assert.strictEqual(toPh.count, "lots"); assert.strictEqual(toPh.base.textAt, 50); assert.deepStrictEqual(toPh.base.textHist, [10]);
  }
  // later syncs: whichever side changed wins; both changed -> newer; tie -> Home Assistant
  {
    const was = { log: [item("X", { id: "x", updated: 1 }), item("Y", { id: "y", updated: 1 }), item("Z", { id: "z", updated: 1 }), item("T", { id: "t", updated: 1 })] };
    const base = S.baseOf(was);
    const phone = { ...empty(), log: [item("X phone edit", { id: "x", updated: 2 }), item("Y", { id: "y", updated: 1 }), item("Z phone", { id: "z", updated: 9 }), item("T phone", { id: "t", updated: 3 })] };
    const ha = { ...empty(), log: [item("X", { id: "x", updated: 1 }), item("Y ha edit", { id: "y", updated: 2 }), item("Z ha", { id: "z", updated: 4 }), item("T ha", { id: "t", updated: 3 })] };
    const p = S.planSync({ phone, ha, base });
    assert.deepStrictEqual(ops(p.haOps), ["update:log:X phone edit", "update:log:Z phone"]);
    assert.deepStrictEqual(ops(p.phoneOps), ["update:log:T ha", "update:log:Y ha edit"]);
    assert.strictEqual(p.counts.conflicts, 2);
    // a change that's only done/not done also syncs
    const ph2 = { ...empty(), log: [{ ...was.log[0], status: "completed" }] };
    assert.deepStrictEqual(S.planSync({ phone: ph2, ha: { ...empty(), log: [was.log[0]] }, base: S.baseOf({ log: [was.log[0]] }) }).haOps[0].status, "completed");
  }
  // deletes
  {
    const e1 = item("E1", { id: "e1", updated: 1 }), e2 = item("E2", { id: "e2", updated: 1 }), e3 = item("E3", { id: "e3", updated: 1 }), e4 = item("E4", { id: "e4", updated: 1 }), e5 = item("E5", { id: "e5", updated: 1 });
    const base = S.baseOf({ log: [e1, e2, e3, e4, e5] });
    // phone deleted e1 (marker); HA's card deleted e2 (marker); HA lost e3 without a marker; HA lost e4 but the phone edited it; e5 deleted on phone but edited in HA afterwards
    const phone = { ...empty(), log: [e2, e3, item("E4 edited", { id: "e4", updated: 50 })], deleted: [mark("log", "e1", 10), mark("log", "e5", 10)] };
    const ha = { ...empty(), log: [e1, item("E5 edited later", { id: "e5", updated: 20 })], deleted: [mark("log", "e2", 10)] };
    const p = S.planSync({ phone, ha, base });
    // (e5's deletion record is outlived by the later edit: removed here instead of copied, so no other device deletes the edit)
    assert.deepStrictEqual(ops(p.haOps), ["add:deleted:e1", "add:log:E4 edited", `remove:log:${e1.uid}`]);
    assert.deepStrictEqual(ops(p.phoneOps), ["add:deleted:e2", "add:log:E5 edited later", `remove:deleted:${phone.deleted[1].uid}`, `remove:log:${e2.uid}`, `remove:log:${e3.uid}`]);
    assert.strictEqual(p.counts.markers, 2);
  }
  // records without an id are left alone and reported
  {
    const phone = { ...empty(), log: [{ uid: "q", summary: "old", status: "needs_action", description: "not json" }] };
    const p = S.planSync({ phone, ha: empty(), base: null });
    assert.strictEqual(p.haOps.length, 0);
    assert.ok(p.notes[0].includes("1 log item in the phone without an id"));
  }
  // a sync that would delete a lot waits for review
  {
    const many = Array.from({ length: 20 }, (_, i) => item(`L${i}`, { id: `l${i}`, updated: 1 }));
    const base = S.baseOf({ log: many });
    const p = S.planSync({ phone: { ...empty(), log: many }, ha: empty(), base }); // HA's list emptied
    assert.strictEqual(p.counts.toPhone.remove, 20);
    assert.ok(S.needsReview(p, { log: many }, { log: [] }));
    assert.ok(!S.needsReview(S.planSync({ phone: { ...empty(), log: many }, ha: { ...empty(), log: many.slice(2) }, base }), { log: many }, { log: many.slice(2) }), "a couple of deletes go through");
  }
  assert.strictEqual(S.describe({ add: 2, update: 1, remove: 0 }), "2 added, 1 changed");
  assert.strictEqual(S.describeLists({ tanks: { add: 1, update: 0, remove: 0 }, log: { add: 2, update: 1, remove: 3 } }), "1 tank added, 2 log entries added, 1 log entry changed, 3 log entries removed");

  // ================= a full sync =================
  {
    const phone = empty(), haL = empty();
    haL.tanks.push(item("Blue Dreams", { id: "bd", name: "Blue Dreams", updated: 1, v: 1 }));
    haL.tanks.push(item("Guppery", { id: "gup", name: "Guppery", archived: true, updated: 1, v: 1 }, "completed"));
    haL.log.push(item("HA entry", { id: "ha-1", tankId: "bd", type: "wc", updated: 1, v: 1 }));
    phone.log.push(item("Phone entry", { id: "app-1", tankId: "bd", type: "feed", updated: 2, v: 1 }));
    phone.supplies.push(item("Prime", { id: "sup-1", name: "Prime", qty: 1, updated: 2, v: 1 }, "completed"));
    const ha = fakeHA(haL), files = {};
    const st = await phoneStore(phone, files);
    // first sync waits for an OK and changes nothing
    let r = await S.runSync({ conn: ha.conn, store: st });
    assert.strictEqual(r.status, "review"); assert.ok(r.first);
    assert.strictEqual(ha.calls.length, 0); assert.strictEqual(st.lists.tanks.length, 0);
    // approved
    r = await S.runSync({ conn: ha.conn, store: st, review: false, now: 1000 });
    assert.strictEqual(r.status, "done"); assert.deepStrictEqual(r.left, []);
    assert.deepStrictEqual(summaries(st.lists.tanks), ["Blue Dreams", "Guppery"]);
    assert.deepStrictEqual(summaries(st.lists.log), ["HA entry", "Phone entry"]);
    assert.deepStrictEqual(summaries(ha.view().log), ["HA entry", "Phone entry"]);
    assert.strictEqual(ha.view().supplies[0].status, "completed", "done-ness fixed after HA's add");
    assert.strictEqual(st.lists.tanks.find((x) => x.summary === "Guppery").status, "completed");
    const saved = JSON.parse(files["sync-state.json"]);
    assert.strictEqual(saved.lastSync, 1000); assert.ok(saved.base.lists.log["app-1"]);
    assert.ok(!files["before-last-sync.json"], "nothing on the phone changed or was removed, so no copy needed");
    // reloads from disk the same
    assert.deepStrictEqual(summaries((await new Store(memoryBackend(files)).load()).lists.log), ["HA entry", "Phone entry"]);
    // nothing to do the second time
    const n = ha.calls.length;
    r = await S.runSync({ conn: ha.conn, store: st });
    assert.strictEqual(r.status, "done"); assert.strictEqual(ha.calls.length, n, "no writes when already in sync");
    assert.ok(!r.changedPhone);

    // everyday changes go both ways without asking
    const L = LocalHass.createLocalHass(st, FishLogic);
    await L.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: "Blue Dreams", type: "wc", pct: 25 } });
    const haLog = ha.lists["todo.fish_log"];
    const he = haLog.find((x) => x.summary === "HA entry");
    he.description = J({ ...JSON.parse(he.description), note: "edited in HA", updated: Date.now() });
    r = await S.runSync({ conn: ha.conn, store: st });
    assert.strictEqual(r.status, "done", "small changes don't ask");
    assert.strictEqual(ha.view().log.length, 3, "phone's water change reached HA");
    assert.ok(st.lists.log.some((x) => x.description.includes("edited in HA")), "HA's edit reached the phone");
    assert.ok(!JSON.parse(files["before-last-sync.json"]).phone.log.some((x) => x.description.includes("edited in HA")), "phone saved before a sync changed one of its records");
    // delete on the phone (card leaves a marker) -> gone in HA too, marker copied
    const target = st.lists.log.find((x) => x.summary === "Phone entry");
    await L.hass.callService("todo", "remove_item", { entity_id: "todo.fish_log", item: target.uid });
    await L.hass.callService("todo", "add_item", { entity_id: "todo.fish_deleted", item: "app-1", description: J({ id: "app-1", list: "log", deleted: Date.now(), summary: "Phone entry", v: 1 }) });
    r = await S.runSync({ conn: ha.conn, store: st });
    assert.ok(!ha.view().log.some((x) => x.summary === "Phone entry"), "removed in HA");
    assert.strictEqual(ha.view().deleted.length, 1, "marker copied to HA");
    assert.deepStrictEqual(r.left, []);

    // a connection lost halfway: nothing remembered, the next sync finishes without duplicates
    await L.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { type: "note", note: "one" } });
    await L.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { type: "note", note: "two" } });
    const stateBefore = files["sync-state.json"];
    ha.failAfter = ha.calls.length + 1;
    await assert.rejects(S.runSync({ conn: ha.conn, store: st }), /Connection lost/);
    // (ZR2: the one write Home Assistant confirmed is remembered for that record only; the rest of the memory is as before)
    { const b0 = JSON.parse(stateBefore).base, b1 = JSON.parse(files["sync-state.json"]).base;
      assert.deepStrictEqual(b1.markers, b0.markers, "deletion records as before");
      for (const l of ["tanks", "supplies"]) assert.deepStrictEqual(b1.lists[l], b0.lists[l], `${l} as before`);
      const added = Object.keys(b1.lists.log).filter((id) => !(id in b0.lists.log));
      assert.strictEqual(added.length, 1, "only the note that got through is remembered"); assert.ok(b1.lists.log[added[0]].includes('"one"'));
      for (const id of Object.keys(b0.lists.log)) assert.strictEqual(b1.lists.log[id], b0.lists.log[id]); }
    assert.strictEqual(ha.view().log.length, 3, "one of two notes got through");
    ha.failAfter = null;
    r = await S.runSync({ conn: ha.conn, store: st });
    assert.strictEqual(ha.view().log.length, 4); assert.strictEqual(st.lists.log.length, 4);
    assert.deepStrictEqual(r.left, []);

    // card writes wait while a sync is changing things
    let order = [];
    const slow = { ...ha.conn, async call(m) { if (m.type === "call_service") { order.push("sync-write"); await tick(40); } return ha.conn.call(m); } };
    await L.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { type: "note", note: "three" } });
    const syncP = S.runSync({ conn: slow, store: st, lock: L.run });
    await tick(5);
    const cardP = L.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { type: "note", note: "four" } }).then(() => order.push("card-write"));
    await Promise.all([syncP, cardP]);
    assert.deepStrictEqual(order, ["sync-write", "card-write"], "card write waited for the sync");
    r = await S.runSync({ conn: ha.conn, store: st });
    assert.strictEqual(ha.view().log.length, 6); assert.deepStrictEqual(r.left, []);
    // a sync that would remove a lot stops and asks, even after the first
    ha.lists["todo.fish_log"].splice(0);
    r = await S.runSync({ conn: ha.conn, store: st });
    assert.strictEqual(r.status, "review"); assert.ok(!r.first);
    assert.strictEqual(st.lists.log.length, 6, "phone untouched until approved");
  }

  // ================= in the app =================
  {
    const base = "https://abc.ui.nabu.casa";
    const haL = empty();
    haL.tanks.push(item("From HA Tank", { id: "fh", name: "From HA Tank", group: "Fish", size: "20g", wcDays: 7, updated: 1, v: 1 }));
    haL.log.push(item("2026-12-01 · From HA Tank · Water Change · 30%", { id: "ha-9", tankId: "fh", type: "wc", pct: 30, date: "2026-12-01", sortKey: 1, updated: 1, v: 1 }));
    const ha = fakeHA(haL);
    class WS {
      constructor() { setTimeout(() => this.onmessage({ data: J({ type: "auth_required" }) }), 1); }
      send(t) {
        const m = JSON.parse(t);
        const out = (x) => setTimeout(() => this.onmessage({ data: J(x) }), 1);
        if (m.type === "auth") return out({ type: "auth_ok", ha_version: "2026.12.1" });
        ha.conn.call(m).then((result) => out({ id: m.id, type: "result", success: true, result }), (e) => out({ id: m.id, type: "result", success: false, error: { code: "x", message: e.message } }));
      }
      close() {}
    }
    const files = { "fishroom/ha-auth.json": J({ base, clientId: "x", access: "A", refresh: "R", expiresAt: Date.now() + 3600e3 }) };
    const tank = item("Phone Tank", { id: "pt", name: "Phone Tank", group: "Fish", size: "10g", wcDays: 7, updated: 1, v: 1 });
    for (const [n, v] of Object.entries({ tanks: [tank], log: [], supplies: [], deleted: [] })) files[`fishroom/${n}.json`] = J(v);
    const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
    const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window;
    w.fetch = async () => { throw new Error("no build.json"); };
    w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    const listeners = {};
    w.Capacitor = {
      isNativePlatform: () => true,
      Plugins: {
        Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
        Share: {}, Browser: { async open() {}, async close() {} },
        App: { addListener(ev, cb) { listeners[ev] = cb; }, async getLaunchUrl() {} },
        CapacitorHttp: { async request() { throw new Error("not needed"); } },
      },
    };
    w.WebSocket = WS;
    w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
    const $ = (id) => w.document.getElementById(id), t = (id) => $(id).textContent.replace(/\s+/g, " ").trim(), shown = (id) => !$(id).classList.contains("hidden");
    await tick(1500);
    // opens on the card; the first sync is waiting for an OK
    assert.ok(shown("cardview"));
    assert.strictEqual(t("syncline"), "⚠️ Sync Is Waiting For Your OK (Tap Here)");
    assert.strictEqual(ha.calls.length, 0, "nothing written before the OK");
    $("syncline").click();
    assert.ok(shown("dataview") && shown("sync_plan"));
    assert.ok(t("sp_text").includes("Home Assistant: 1 tank added") && t("sp_text").includes("This phone: 1 tank added, 1 log entry added"), t("sp_text"));
    $("sp_go").click(); await tick(200);
    assert.ok(t("msg").startsWith("✅ Synced."), t("msg"));
    assert.ok(!shown("sync_plan"));
    assert.ok(t("syncline").startsWith("✅ Synced With Home Assistant"), t("syncline"));
    assert.deepStrictEqual(summaries(ha.view().tanks), ["From HA Tank", "Phone Tank"]);
    assert.strictEqual(t("c_tanks"), "2"); assert.strictEqual(t("h_tanks"), "2");
    // the card shows HA's tank, and a change in the card reaches HA a few seconds later
    $("back").click(); await tick(60);
    const card = w.document.querySelector("fish-room-card");
    assert.ok(card.shadowRoot.textContent.includes("From HA Tank"), "card shows what came from HA");
    const uid = JSON.parse(files["fishroom/tanks.json"]).find((x) => x.summary === "From HA Tank").uid;
    card.shadowRoot.querySelector(`[data-open="${uid}"]`).click(); await tick();
    card.shadowRoot.querySelector('[data-wc="50"]').click(); await tick(100);
    assert.strictEqual(ha.view().log.length, 1, "not yet");
    await tick(4400);
    assert.strictEqual(ha.view().log.length, 2, "water change synced to HA");
    assert.ok(ha.view().log.some((x) => x.summary.includes("Water Change · 50%")));
    // coming back to the app picks up changes made in HA
    ha.lists["todo.fish_supplies"].push({ uid: "ha-s", summary: "Prime", status: "needs_action", description: J({ id: "sup-9", name: "Prime", qty: 2, updated: Date.now(), v: 1 }) });
    listeners.resume(); await tick(200);
    assert.strictEqual(JSON.parse(files["fishroom/supplies.json"]).length, 1, "HA's new supply on the phone");
    assert.ok(card.shadowRoot.textContent.includes("Prime"), "card updated");
    // offline: says so, keeps working
    w.WebSocket = class { constructor() { setTimeout(() => { this.onerror(); this.onclose(); }, 1); } send() {} close() {} };
    $("dataopen").click(); $("ha_check").click(); await tick(100);
    assert.ok(t("msg").startsWith("⚠️ Couldn't sync"), t("msg"));
    assert.ok(t("syncline").startsWith("⚠️ Not Synced Since"), t("syncline"));
    // a new import makes the next sync start over (asks first)
    assert.ok(files["fishroom/sync-state.json"]);
    $("pasteopen").click();
    $("pastetext").value = J({ format: "fish-room-backup", version: 1, lists: { tanks: [{ summary: "Only", status: "needs_action", description: J({ id: "only", name: "Only" }) }], log: [], supplies: [], deleted: [] } });
    $("pastego").click(); $("pgo").click(); await tick(60);
    assert.strictEqual(JSON.parse(files["fishroom/sync-state.json"]).phoneWins, true, "sync memory reset by import: the phone wins the next sync");
    assert.ok(!JSON.parse(files["fishroom/sync-state.json"]).base, "no base");
    console.log("test38 ok");
    process.exit(0);
  }
})().catch((e) => { console.error(e); process.exit(1); });
