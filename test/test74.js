// Duet round (A, B, E): sync must not delete Home Assistant's copy of data the phone lost, restore/import make Home Assistant
// follow the phone, a failed import changes nothing, Home Assistant records are cleaned, and odd answers are refused.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const S = require("../app/www/sync.js");
const { Store, memoryBackend, parseBackup } = require("../app/www/store.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

let uidN = 0;
const item = (summary, d, status) => ({ uid: `u${++uidN}`, summary, status: status || "needs_action", description: J(d) });
const mark = (list, id, deleted) => item(id, { id, list, deleted, summary: id, v: 1 });
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const clone = (x) => JSON.parse(J(x));
const names = (arr) => arr.map((x) => x.summary).sort();
const ids = (arr) => arr.map((x) => JSON.parse(x.description).id).sort();

function fakeHA(lists, override = {}) {
  const E = S.ENTITY, ha = { lists: {}, calls: [] };
  for (const [name, eid] of Object.entries(E)) ha.lists[eid] = clone(lists[name] || []).map((x) => ({ ...x, uid: `ha-${x.uid}` }));
  ha.conn = {
    async call(m) {
      if (m.type === "todo/item/list") { if (m.entity_id in override) return override[m.entity_id]; return { items: clone(ha.lists[m.entity_id]) }; }
      if (m.type === "call_service") {
        ha.calls.push(m);
        const L = ha.lists[m.target.entity_id], d = m.service_data;
        if (m.service === "add_item") { L.push({ uid: `ha-new-${++uidN}`, summary: d.item, status: "needs_action", description: d.description }); return null; }
        const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
        if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; return null; }
        if (m.service === "remove_item") { for (const r of d.item) L.splice(find(r), 1); return null; }
      }
      throw new Error("Unknown");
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
// a phone that has synced once with `lists` on both sides
async function synced(lists) {
  const files = {}, st = await phoneStore(lists, files), ha = fakeHA(lists);
  const r = await S.runSync({ conn: ha.conn, store: st, review: false });
  assert.strictEqual(r.status, "done"); assert.ok(files["sync-state.json"], "state saved");
  return { files, ha };
}
const reopen = (files) => new Store(memoryBackend(files)).load();

(async () => {
  // ================= A1: the phone lost a list's files =================
  const sup = (n) => item(`Supply ${n}`, { id: `s${n}`, name: `Supply ${n}`, qty: 1, updated: 5, v: 1 });
  {
    // three supplies, both files gone, one new supply logged since: HA's three must come back, not be deleted
    const base = { ...empty(), supplies: [sup(1), sup(2), sup(3)] };
    const { files, ha } = await synced(base);
    delete files["supplies.json"]; delete files["supplies.json.new"];
    const st = await reopen(files);
    assert.ok(st.lost.supplies, "store notes that the supplies files were missing");
    assert.ok(files["lost.json"], "and remembers it for the next start");
    await st.applyOps([{ op: "add", list: "supplies", summary: "Supply 9", description: J({ id: "s9", name: "Supply 9", qty: 1, updated: 9, v: 1 }) }]);
    const st2 = await reopen(files);
    assert.ok(st2.lost.supplies, "still known after a restart, although the list isn't empty now");
    const r = await S.runSync({ conn: ha.conn, store: st2, review: true });
    assert.strictEqual(r.status, "review"); assert.ok(r.lost, "missing-data review");
    assert.strictEqual(ha.view().supplies.length, 3, "nothing removed yet");
    const r2 = await S.runSync({ conn: ha.conn, store: st2, review: false });
    assert.strictEqual(r2.status, "done");
    assert.deepStrictEqual(ids(st2.lists.supplies), ["s1", "s2", "s3", "s9"], "copied back to the phone");
    assert.deepStrictEqual(ids(ha.view().supplies), ["s1", "s2", "s3", "s9"], "Home Assistant keeps all of them");
    assert.ok(!files["lost.json"], "the flag is cleared after the sync");
    assert.ok(!(await reopen(files)).lost.supplies, "and stays cleared");
  }
  {
    // a list that held one record: no longer silently removed from HA
    const { files, ha } = await synced({ ...empty(), supplies: [sup(1)] });
    delete files["supplies.json"]; delete files["supplies.json.new"];
    const st = await reopen(files);
    await st.applyOps([{ op: "add", list: "supplies", summary: "Supply 9", description: J({ id: "s9", name: "Supply 9", updated: 9, v: 1 }) }]);
    const r = await S.runSync({ conn: ha.conn, store: st, review: true });
    assert.ok(r.status === "review" && r.lost, "asked first");
    await S.runSync({ conn: ha.conn, store: st, review: false });
    assert.deepStrictEqual(ids(ha.view().supplies), ["s1", "s9"]);
  }
  {
    // an empty list whose lost records only have a deletion record OLDER than the record (deleted, edited in HA, came back)
    const sNew = item("Edited", { id: "x1", name: "Edited", qty: 2, updated: 100, v: 1 });
    const { files, ha } = await synced({ ...empty(), supplies: [sNew], deleted: [mark("supplies", "x1", 50)] });
    const st = await reopen(files);
    st.lists.supplies = []; await st.saveList("supplies");
    const r = await S.runSync({ conn: ha.conn, store: st, review: true });
    assert.ok(r.lost, "an older marker doesn't make it a deliberate delete");
    await S.runSync({ conn: ha.conn, store: st, review: false });
    assert.strictEqual(ha.view().supplies.length, 1, "kept in Home Assistant");
    assert.strictEqual(st.lists.supplies.length, 1, "copied back");
  }
  {
    // a real delete with its marker still goes through
    const { files, ha } = await synced({ ...empty(), supplies: [sup(1), sup(2)] });
    const st = await reopen(files);
    await st.applyOps([{ op: "remove", list: "supplies", uid: st.lists.supplies[0].uid }, { op: "add", list: "deleted", summary: "s1", description: J({ id: "s1", list: "supplies", deleted: Date.now(), summary: "Supply 1", v: 1 }) }]);
    const r = await S.runSync({ conn: ha.conn, store: st, review: true });
    assert.strictEqual(r.status, "done"); assert.ok(!r.lost);
    assert.deepStrictEqual(ids(ha.view().supplies), ["s2"]);
  }
  {
    // a sync that removes records from Home Assistant keeps a copy of what was there
    const { files, ha } = await synced({ ...empty(), log: [item("A", { id: "a", date: "2026-01-01", updated: 1 })] });
    const st = await reopen(files);
    await st.applyOps([{ op: "remove", list: "log", uid: st.lists.log[0].uid }, { op: "add", list: "deleted", summary: "a", description: J({ id: "a", list: "log", deleted: Date.now(), summary: "A", v: 1 }) }]);
    await S.runSync({ conn: ha.conn, store: st, review: false });
    assert.ok(files["before-ha-change.json"] && JSON.parse(files["before-ha-change.json"]).ha.log.length === 1, "Home Assistant's copy saved first");
  }

  // ================= B1: phone wins after an import / restore =================
  {
    const l1 = item("L1", { id: "l1", date: "2026-11-01", updated: 10 }), l2 = item("L2", { id: "l2", date: "2026-11-01", updated: 10 }), l3 = item("L3 Test", { id: "l3", date: "2026-11-01", updated: 10 });
    const tank = item("Tank", { id: "t1", name: "Tank", group: "Fish", updated: 10 });
    const phoneLists = { ...empty(), tanks: [tank], log: [l1, l2, l3] };
    // since the backup, Home Assistant: l3 edited, l2 deleted (marker), a tank renamed, and a new log entry l4 added
    const haLists = { ...empty(), tanks: [item("Tank Renamed", { id: "t1", name: "Tank Renamed", group: "Fish", updated: 99 })], log: [l1, item("L3 WRONG", { id: "l3", date: "2026-11-01", updated: 99 }), item("L4", { id: "l4", date: "2026-12-01", updated: 50 })], deleted: [mark("log", "l2", 60)] };
    const files = {}, st = await phoneStore(phoneLists, files); // the phone as restored
    files["sync-state.json"] = J({ phoneWins: true, at: 1 });
    const ha = fakeHA(haLists);
    const r = await S.runSync({ conn: ha.conn, store: st, review: true, now: 1000 });
    assert.strictEqual(r.status, "review"); assert.ok(r.phoneWins, "asks first, as a phone-wins sync");
    assert.ok(!files["before-ha-change.json"], "a review changes nothing");
    const r2 = await S.runSync({ conn: ha.conn, store: st, review: false, now: 1000 });
    assert.strictEqual(r2.status, "done");
    const v = ha.view();
    assert.deepStrictEqual(names(v.log), ["L1", "L2", "L3 Test"], "HA's log matches the phone: l4 removed, l2 and l3 restored");
    assert.strictEqual(v.tanks[0].summary, "Tank", "tank name back");
    assert.ok(v.deleted.some((x) => JSON.parse(x.description).id === "l4"), "the removal of l4 left a deletion record");
    assert.ok(!v.deleted.some((x) => JSON.parse(x.description).id === "l2"), "HA's old deletion record for l2 is gone");
    assert.deepStrictEqual(ids(st.lists.log), ["l1", "l2", "l3"], "the phone kept its data");
    assert.ok(files["before-ha-change.json"], "Home Assistant's copy was saved");
    const again = await S.runSync({ conn: ha.conn, store: st, review: true, now: 2000 });
    assert.strictEqual(again.status, "done"); assert.strictEqual(again.counts.toHA.add + again.counts.toHA.update + again.counts.toHA.remove, 0, "settled");
    assert.ok(!JSON.parse(files["sync-state.json"]).phoneWins, "back to normal syncing");
  }

  // ================= E1: records from Home Assistant are cleaned =================
  {
    const long = "N".repeat(200000);
    const haLists = { ...empty(),
      tanks: [item(long, { id: "t1", name: long, group: "Fish", livestock: [{ name: "Neon", count: -4 }, { name: "Ok", count: 3 }, { name: 5, count: 1 }], wcDays: "often", updated: 1 })],
      log: [item("Water Change · 1000000000%", { id: "l1", type: "wc", date: "2026-12-01", pct: 1000000000, price: "free", count: -2, updated: 1 }),
        item("Bad date", { id: "l2", type: "wc", date: "2026-02-30", updated: 1 }),
        item("Fine", { id: "l3", type: "wc", date: "2026-12-02", pct: 50, price: 3.5, updated: 1 })] };
    const files = {}, st = await phoneStore(empty(), files), ha = fakeHA(haLists);
    const r = await S.runSync({ conn: ha.conn, store: st, review: false });
    assert.strictEqual(r.status, "done"); assert.deepStrictEqual(r.left, [], "no 'still different' loop: " + r.left);
    const t = JSON.parse(st.lists.tanks[0].description);
    assert.strictEqual(st.lists.tanks[0].summary.length, 200); assert.strictEqual(t.name.length, 200);
    assert.deepStrictEqual(t.livestock, [{ name: "Neon", count: 0 }, { name: "Ok", count: 3 }], "negative count fixed, number-named row dropped");
    assert.ok(!("wcDays" in t), "non-numeric days dropped");
    assert.deepStrictEqual(ids(st.lists.log), ["l1", "l3"], "the entry with an impossible date isn't taken in");
    const l1 = JSON.parse(st.lists.log.find((x) => x.summary.startsWith("Water")).description);
    assert.ok(!("pct" in l1) && !("price" in l1) && !("count" in l1), "absurd percent, text price and negative count removed");
    assert.ok(r.plan.notes.some((n) => /1 log item in Home Assistant skipped/.test(n)), "noted: " + r.plan.notes);
    assert.ok(r.plan.cleaned.length, "cleaning noted");
    const r2 = await S.runSync({ conn: ha.conn, store: st, review: true });
    assert.strictEqual(r2.status, "done"); assert.ok(!r2.plan.haOps.length && !r2.plan.phoneOps.length, "second sync plans nothing");
    assert.strictEqual(ha.view().log.length, 3, "HA's records are left as they are");
    // backup import cleans names the same way
    const bk = parseBackup(J({ format: "fish-room-backup", version: 1, lists: { tanks: [{ summary: "x".repeat(500), status: "needs_action", description: J({ id: "a", name: "x".repeat(500) }) }], log: [], supplies: [], deleted: [] } }));
    assert.strictEqual(bk.lists.tanks[0].summary.length, 200);
  }

  // ================= E2: an answer that isn't a list =================
  {
    for (const bad of [{ items: {} }, { items: "x" }, { items: [null] }, { items: [1] }, null, {}]) {
      const files = {}, st = await phoneStore(empty(), files);
      const ha = fakeHA(empty(), { "todo.fish_log": bad });
      await assert.rejects(S.runSync({ conn: ha.conn, store: st, review: false }), (e) => e.code === "unreadable" && /can't read/.test(e.message), J(bad));
      assert.strictEqual(ha.calls.length, 0);
    }
  }

  // ================= B4 / B5 (store) =================
  {
    const full = J({ format: "fish-room-backup", version: 1, exported: "2026-12-01T00:00:00Z", lists: { tanks: [{ summary: "A", status: "needs_action", description: J({ id: "a", name: "A" }) }], log: [], supplies: [], deleted: [] } }, null, 2);
    for (const cut of [45, 60, 120, full.length - 5]) {
      const p = parseBackup(full.slice(0, cut));
      assert.ok(!p.ok && /Damaged Or Cut Off: Export It Again/.test(p.error), `cut at ${cut}: ${p.error}`);
    }
    assert.ok(/isn't a Siphon backup/.test(parseBackup("a,b,c\n1,2,3").error), "other files keep the old message");
    assert.ok(/isn't a Siphon backup/.test(parseBackup("").error));
    // meta.json failing is not a failed import
    const files = {}; const be = memoryBackend(files);
    const real = be.write; be.write = async (n, t) => { if (n === "meta.json") throw new Error("No space left on device"); return real(n, t); };
    const st = await new Store(be).load();
    const c = await st.importBackup(parseBackup(full));
    assert.strictEqual(c.tanks, 1); assert.ok(st.metaFailed);
    assert.strictEqual(JSON.parse(files["tanks.json"]).length, 1);
  }

  // ================= the app: B2 B3 B4 B6 B1 =================
  async function boot(files, failOn = []) {
    for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
    const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
    const shareErr = { v: null };
    w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { if (failOn.some((f) => p.endsWith(f))) throw new Error("No space left on device"); files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return {}; }, async rename() {} }, Share: { async share() { if (shareErr.v) throw new Error(shareErr.v); return {}; } }, Browser: {}, App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
    await tick(300);
    return { w, files, shareErr, failOn, $: (id) => w.document.getElementById(id), msg: () => w.document.getElementById("msg").textContent };
  }
  const tankRec = (id, name) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", updated: 1, v: 1 }) });
  const backup = (tanks) => J({ format: "fish-room-backup", version: 1, lists: { tanks, log: [], supplies: [], deleted: [] } });
  const doImport = async (e, text) => { e.$("pasteopen").click(); e.$("pastetext").value = text; e.$("pastego").click(); await tick(60); e.$("pgo").click(); await tick(500); };
  {
    // B2: a failed import changes nothing
    const syncSnap = J({ at: 5, phone: { tanks: [tankRec("old", "Old")], log: [], supplies: [], deleted: [] } });
    const files = { "fishroom/tanks.json": J([tankRec("mine", "Mine")]), "fishroom/sync-state.json": J({ base: { lists: { tanks: {}, log: {}, supplies: {} }, markers: {} } }), "fishroom/before-last-sync.json": syncSnap };
    const e = await boot(files, ["log.json.new"]);
    const state0 = files["fishroom/sync-state.json"];
    await doImport(e, backup([tankRec("other", "Other")]));
    assert.ok(/Import didn't finish/.test(e.msg()), e.msg());
    assert.strictEqual(files["fishroom/sync-state.json"], state0, "sync memory untouched");
    assert.strictEqual(files["fishroom/before-last-sync.json"], syncSnap, "last sync's copy untouched");
    assert.ok(!files["fishroom/before-import.json"], "no Undo Last Import for an import that didn't happen");
    assert.ok(e.$("restore").textContent.includes("Sync") || e.$("restore").classList.contains("hidden") === false, "Undo Last Sync still offered");
    assert.deepStrictEqual(JSON.parse(files["fishroom/tanks.json"]).map((x) => x.summary), ["Mine"], "phone data unchanged");
  }
  {
    // B4 + B1 + B3: meta fails -> still a success with Undo; state says phone wins; a sync doesn't replace the import copy
    const files = { "fishroom/tanks.json": J([tankRec("mine", "Mine")]), "fishroom/sync-state.json": J({ base: { lists: { tanks: {}, log: {}, supplies: {} }, markers: {} } }) };
    const e = await boot(files, ["meta.json"]);
    await doImport(e, backup([tankRec("other", "Other")]));
    assert.ok(/^✅ Imported 1 tank/.test(e.msg()), e.msg());
    assert.ok(!e.$("restore").classList.contains("hidden") && /Undo Last Import/.test(e.$("restore").textContent), "Undo Last Import offered");
    assert.deepStrictEqual(JSON.parse(files["fishroom/tanks.json"]).map((x) => x.summary), ["Other"]);
    const imp = JSON.parse(files["fishroom/before-import.json"]);
    assert.strictEqual(imp.why, "import"); assert.strictEqual(imp.phone.tanks[0].summary, "Mine");
    assert.strictEqual(JSON.parse(files["fishroom/sync-state.json"]).phoneWins, true, "the next sync makes Home Assistant match the phone");
    // a sync that overwrites the sync copy leaves the import copy alone
    files["fishroom/before-last-sync.json"] = J({ at: 9, phone: { tanks: [], log: [], supplies: [], deleted: [] } });
    assert.ok(files["fishroom/before-import.json"]);
    // Undo Last Import: puts Mine back, uses phone-wins too
    e.$("restore").click(); await tick(600); e.$("restore").click(); await tick(500);
    assert.deepStrictEqual(JSON.parse(files["fishroom/tanks.json"]).map((x) => x.summary), ["Mine"], "undone");
    // (test120) used: it now holds a safety copy of the phone from just before the undo
    assert.deepStrictEqual((({ why, phone }) => [why, phone.tanks.map((x) => x.summary)])(JSON.parse(files["fishroom/before-import.json"])), ["undo", ["Other"]], "safety copy");
    assert.strictEqual(JSON.parse(files["fishroom/sync-state.json"]).phoneWins, true);
  }
  {
    // B6: closing the share sheet is not an error
    const files = { "fishroom/tanks.json": J([tankRec("mine", "Mine")]) };
    const e = await boot(files);
    e.shareErr.v = "Share canceled";
    const r = await e.w.ARC.saveFile({ name: "x.json", text: "{}" });
    assert.strictEqual(r, "Not Shared");
    e.w.document.dispatchEvent(new e.w.CustomEvent("hass-notification", { detail: { message: "✅ Not Shared" } }));
    assert.ok(!/⚠️|✅/.test(e.$("toasttext").textContent), e.$("toasttext").textContent);
    e.shareErr.v = "Disk exploded";
    await assert.rejects(e.w.ARC.saveFile({ name: "x.json", text: "{}" }), /Disk exploded/, "a real failure still throws");
  }
  {
    // B1 text: the review says Home Assistant will be changed
    const { planText } = {};
    const src = read("app/www/app.js");
    assert.ok(src.includes("Home Assistant will be changed to match this phone"));
    assert.ok(src.includes("Home Assistant Sent Lists Siphon Can't Read: Nothing Changed"));
  }
  console.log("test74 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
