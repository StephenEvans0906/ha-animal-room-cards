// Regressions found by the test sweep: sync renames, repeated deletes, clock skew, the ask-first limits,
// damaged storage, dropped connections, sign-in answers, and card editor wiring.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const S = require("../app/www/sync.js");
const FS = require("../app/www/store.js");
const HAAuth = require("../app/www/haauth.js");
const J = JSON.stringify, clone = (x) => JSON.parse(J(x));
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const item = (summary, d, status) => ({ uid: `u${++n}`, summary, status: status || "needs_action", description: J(d) });
const mark = (list, id, deleted) => item(`del ${id}`, { id, list, deleted, summary: id, v: 1 });
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
function fakeHA(lists) {
  const ha = { lists: {}, calls: [] };
  for (const [name, eid] of Object.entries(S.ENTITY)) ha.lists[eid] = clone(lists[name] || []);
  ha.conn = { async call(m) {
    if (m.type === "todo/item/list") return { items: clone(ha.lists[m.entity_id]) };
    ha.calls.push(m);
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
async function phone(lists, files = {}) { const st = await new FS.Store(FS.memoryBackend(files)).load(); for (const k of FS.LISTS) { st.lists[k] = clone(lists[k] || []); await st.saveList(k); } return st; }

(async () => {
  // a new name on the phone reaches Home Assistant (it used to be dropped, and sync never finished)
  {
    const t = item("Old Name", { id: "t1", name: "Old Name", updated: 1 });
    const ha = fakeHA({ tanks: [t] }), files = {}, st = await phone({ tanks: [t] }, files);
    await S.runSync({ conn: ha.conn, store: st, review: false });
    await st.applyOps([{ op: "update", list: "tanks", uid: st.lists.tanks[0].uid, rename: "New Name", description: J({ id: "t1", name: "New Name", updated: 2 }) }]);
    const r = await S.runSync({ conn: ha.conn, store: st });
    assert.deepStrictEqual(r.left, []); assert.strictEqual(ha.view().tanks[0].summary, "New Name");
  }
  // deleted, came back (edited elsewhere), deleted again: the newest deletion record counts and is copied across
  {
    const rec = item("E", { id: "e", updated: 19 });
    const p = S.planSync({ phone: { ...empty(), deleted: [mark("log", "e", 7), mark("log", "e", 20)] }, ha: { ...empty(), log: [rec], deleted: [mark("log", "e", 7)] }, base: null });
    assert.ok(p.haOps.some((o) => o.op === "remove" && o.list === "log" && o.marked), "second delete sticks");
    assert.ok(p.haOps.some((o) => o.op === "add" && o.list === "deleted" && o.description.includes('"deleted":20')), "newer deletion record copied to HA");
  }
  // phone clock slow: its delete is stamped earlier than HA's last edit, but the record hasn't changed since the last sync
  {
    const rec = item("E", { id: "e", updated: 1000 });
    const base = S.baseOf({ ...empty(), log: [rec] });
    const p = S.planSync({ phone: { ...empty(), deleted: [mark("log", "e", 900)] }, ha: { ...empty(), log: [rec] }, base });
    assert.ok(p.haOps.some((o) => o.op === "remove" && o.list === "log"), "delete wins when the record is unchanged since the last sync");
    // ...but an old deletion record known at the last sync doesn't kill a record that came back
    const base2 = S.baseOf({ ...empty(), log: [rec], deleted: [mark("log", "e", 900)] });
    const p2 = S.planSync({ phone: { ...empty(), log: [rec], deleted: [mark("log", "e", 900)] }, ha: { ...empty(), log: [rec], deleted: [mark("log", "e", 900)] }, base: base2 });
    // (the record outlived it: the deletion records are removed on both sides, nothing else changes)
    assert.deepStrictEqual([...p2.haOps, ...p2.phoneOps].map((o) => `${o.op}:${o.list}`), ["remove:deleted", "remove:deleted"]);
  }
  // an add to HA cut off before "done" could be set: done wins on the retry
  {
    const d = { id: "s", updated: 5 };
    const p = S.planSync({ phone: { ...empty(), supplies: [item("S", d, "completed")] }, ha: { ...empty(), supplies: [item("S", d)] }, base: null });
    assert.strictEqual(p.haOps[0].status, "completed"); assert.strictEqual(p.phoneOps.length, 0);
  }
  // the ask-first limits
  {
    const logs = Array.from({ length: 100 }, (_, i) => item(`L${i}`, { id: `l${i}`, updated: 1 }));
    const base = S.baseOf({ ...empty(), log: logs });
    const gone = (k) => S.planSync({ phone: { ...empty(), log: logs }, ha: { ...empty(), log: logs.slice(k) }, base });
    const rev = (plan, ph, ha) => S.needsReview(plan, ph, ha);
    assert.ok(!rev(gone(5), { log: logs }, { log: logs.slice(5) }), "5 of 100 missing without deletion records: goes through");
    assert.ok(rev(gone(6), { log: logs }, { log: logs.slice(6) }), "6 missing without deletion records: asks");
    const tanks = [1, 2, 3, 4].map((i) => item(`T${i}`, { id: `t${i}`, updated: 1 }));
    const tb = S.baseOf({ ...empty(), tanks });
    const one = S.planSync({ phone: { ...empty(), tanks }, ha: { ...empty(), tanks: tanks.slice(1) }, base: tb });
    const two = S.planSync({ phone: { ...empty(), tanks }, ha: { ...empty(), tanks: tanks.slice(2) }, base: tb });
    assert.ok(!rev(one, { tanks }, { tanks: tanks.slice(1) }), "one of four gone: goes through");
    assert.ok(rev(two, { tanks }, { tanks: tanks.slice(2) }), "two of four gone with no deletion records: asks");
    const marked = S.planSync({ phone: { ...empty(), tanks }, ha: { ...empty(), tanks: tanks.slice(2), deleted: [mark("tanks", "t1", 9), mark("tanks", "t2", 9)] }, base: tb });
    assert.ok(!rev(marked, { tanks }, { tanks: tanks.slice(2) }), "two deleted properly (with deletion records): goes through");
  }
  // a list that vanished from the phone's storage isn't "the phone deleted everything"
  {
    const tanks = [1, 2, 3].map((i) => item(`T${i}`, { id: `t${i}`, updated: 1 }));
    const ha = fakeHA({ tanks }), files = {}, st = await phone({ tanks }, files);
    await S.runSync({ conn: ha.conn, store: st, review: false });
    st.lists.tanks = []; // damaged or wiped
    const r = await S.runSync({ conn: ha.conn, store: st });
    assert.strictEqual(r.status, "review"); assert.ok(r.lost && r.first);
    assert.strictEqual(ha.view().tanks.length, 3, "nothing removed from Home Assistant");
    // OK applies the plan that was shown; a different plan is shown again
    ha.lists[S.ENTITY.tanks].push(item("T9", { id: "t9", updated: 1 }));
    const r2 = await S.runSync({ conn: ha.conn, store: st, review: false, approved: r.sig });
    assert.strictEqual(r2.status, "review", "plan changed since it was shown");
    const r3 = await S.runSync({ conn: ha.conn, store: st, review: false, approved: r2.sig });
    assert.strictEqual(r3.status, "done"); assert.strictEqual(st.lists.tanks.length, 4);
  }
  // an import or restore that resets the sync memory while a sync is waiting for the lock is respected
  {
    const t = item("T", { id: "t", updated: 1 });
    const ha = fakeHA({ tanks: [t] }), files = {}, st = await phone({ tanks: [t] }, files);
    await S.runSync({ conn: ha.conn, store: st, review: false });
    let release; const gate = new Promise((r) => { release = r; });
    const lock = async (fn) => { await gate; return fn(); };
    const p = S.runSync({ conn: ha.conn, store: st, lock });
    await tick(10);
    await st.backend.write(S.STATE_FILE, ""); await st.restoreLists({ ...empty(), tanks: [item("T old", { id: "t", updated: 0 })] });
    release();
    assert.strictEqual((await p).status, "review", "sync after a restore asks first");
    assert.strictEqual(ha.view().tanks[0].summary, "T");
  }
  // an item with no name on one side is left alone instead of breaking every sync
  {
    const p = S.planSync({ phone: empty(), ha: { ...empty(), log: [item("  ", { id: "x", updated: 1 })] }, base: null });
    assert.strictEqual(p.phoneOps.length, 0); assert.ok(p.notes.some((t) => t.includes("no name")));
    assert.deepStrictEqual(S.differences(empty(), { ...empty(), log: [item(" ", { id: "x" })] }), []);
  }

  // ---- storage ----
  {
    const files = {}; let failClear = false;
    const be = { ...FS.memoryBackend(files), async write(name, text) { if (failClear && name === FS.JOURNAL && text === "") throw new Error("disk"); files[name] = text; } };
    const st = await new FS.Store(be).load();
    failClear = true;
    await st.applyOps([{ op: "add", list: "tanks", summary: "A", description: J({ id: "a" }) }, { op: "add", list: "log", summary: "L", description: J({ id: "l" }) }]); // saved even though the journal wouldn't clear
    failClear = false;
    await st.applyOps([{ op: "add", list: "log", summary: "L2", description: J({ id: "l2" }) }]);
    assert.strictEqual(files[FS.JOURNAL], "", "stuck journal cleared before the next save");
    assert.strictEqual((await new FS.Store(FS.memoryBackend(files)).load()).lists.log.length, 2, "a restart doesn't replay the old journal over newer data");
    // main copy damaged: the spare is used and the main copy repaired straight away
    files["log.json"] = "[{";
    const again = await new FS.Store(FS.memoryBackend(files)).load();
    assert.strictEqual(again.lists.log.length, 2); assert.ok(Array.isArray(JSON.parse(files["log.json"])), "main copy repaired");
    // a read error on a file that exists is reported, not treated as an empty list
    const fsys = { async readFile() { throw new Error("I/O error"); }, async stat() { return { size: 10 }; }, async writeFile() {} };
    await assert.rejects(new FS.Store(FS.capacitorBackend(fsys)).load(), /Couldn't read/);
    const missing = { async readFile() { throw new Error("File does not exist"); }, async stat() { throw new Error("File does not exist"); }, async writeFile() {} };
    assert.strictEqual((await new FS.Store(FS.capacitorBackend(missing)).load()).lists.tanks.length, 0);
  }

  // ---- connection and sign-in ----
  {
    // a socket that has closed rejects straight away; one that goes quiet times out
    class WS { constructor() { this.readyState = 1; setTimeout(() => this.onmessage({ data: J({ type: "auth_required" }) }), 1); } send(t) { const m = JSON.parse(t); if (m.type === "auth") setTimeout(() => this.onmessage({ data: J({ type: "auth_ok" }) }), 1); } close() { this.readyState = 3; } }
    const conn = await HAAuth.connect(WS, "https://x.ui.nabu.casa", "tok", { callTimeoutMs: 60 });
    await assert.rejects(conn.call({ type: "todo/item/list" }), /stopped answering/);
    await assert.rejects(conn.call({ type: "todo/item/list" }), /closed/);
    // only Home Assistant's own "no" ends a sign-in; a 403 page from something in between doesn't
    const auth = { base: "https://x.ui.nabu.casa", clientId: "c", refresh: "r" };
    await assert.rejects(HAAuth.refresh(async () => ({ status: 403, data: "<html>Forbidden</html>" }), auth), (e) => e.code === "server");
    await assert.rejects(HAAuth.refresh(async () => ({ status: 400, data: { error: "invalid_grant" } }), auth), (e) => e.code === "rejected");
    await assert.rejects(HAAuth.refresh(async () => { throw new Error("offline"); }, auth), (e) => e.code === "network");
  }

  // ---- the card ----
  {
    const html = read("app/www/index.html");
    assert.ok(/<main id="dataview" class="hidden">/.test(html), "Phone Data isn't shown before the data has loaded (no flash at start)");
    const files = {};
    const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
    files["fishroom/tanks.json"] = J([rec("Blue Dreams", { id: "bd", name: "Blue Dreams", group: "Shrimp", wcDays: 7, updated: 1, v: 1 })]);
    files["fishroom/supplies.json"] = J([rec("Prime", { id: "s1", name: "Prime", qty: 1, low: 2, updated: 1, v: 1 }), rec("Food", { id: "s2", name: "Food", qty: 3, updated: 1, v: 1 })]);
    for (const k of ["log", "deleted"]) files[`fishroom/${k}.json`] = "[]";
    const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() {}, async getLaunchUrl() {} }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
    w.ARC_DEVICE_DATES = true;
    w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
    await tick(150);
    const R = w.document.querySelector("fish-room-card").shadowRoot;
    let toast = ""; w.document.addEventListener("hass-notification", (e) => { toast = e.detail.message; });
    // Add Tank: the row buttons and the preset work (they were only wired for an existing tank)
    R.getElementById("addtankbtn").click(); await tick();
    for (const k of ["ls", "gear", "wp", "dose"]) { R.querySelector(`[data-addrow=${k}]`).click(); assert.strictEqual(R.querySelectorAll(`#rows_${k} .erow`).length, 1, `Add Tank: + row for ${k}`); }
    R.querySelector("#rows_ls [data-rx]").click(); assert.strictEqual(R.querySelectorAll("#rows_ls .erow").length, 0, "row ✕ works");
    const preset = R.getElementById("ed_waterPreset"); preset.value = [...preset.options].find((o) => o.value).value; preset.dispatchEvent(new w.Event("change", { bubbles: true }));
    assert.ok(R.querySelectorAll("#rows_wp .erow").length > 1, "preset fills the water values");
    R.getElementById("edcancel").click(); await tick();
    // Edit Supply: the Low field shows the number (it showed true/false, and Save refused)
    for (const [name, low] of [["Prime", "2"], ["Food", ""]]) {
      [...R.querySelectorAll("[data-supopen]")].find((b) => b.textContent.includes(name)).click(); await tick();
      assert.strictEqual(R.getElementById("sp_low").value, low, `${name}: low field`);
      R.getElementById("spsave").click(); await tick(60);
      assert.strictEqual(toast, "No Changes", `${name} saves as is: ${toast}`);
    }
    // dates follow the phone's clock in the app, Phoenix on the dashboard
    const local = (() => { const t = new Date(), p = (x) => String(x).padStart(2, "0"); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; })();
    R.querySelector("[data-open]").click(); await tick();
    assert.strictEqual(R.getElementById("fdate").value, local, "the log form's date is the phone's date");
  }
  console.log("test41 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
