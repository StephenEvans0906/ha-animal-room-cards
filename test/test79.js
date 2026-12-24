// test79 (Duet J, P, Q): data-layer and app-shell fixes.
//   J1  a livestock count of "lots" (text) is kept as written by cleaning; only bad numbers are fixed
//   J7  "changed on both sides" ignores differences that are only cleaning; "Cleaned:" names the records, also after a normal sync
//   Q1  repairing a torn main file from the good ".new" copy never writes over ".new"
//   Q2  Clear Samples: a kept tank's livestock rows become plain rows that keep their number
//   Q3  a Home Assistant item with an id and a blank name is left alone on both sides
//   P1/P3 a recount owed is remembered in a file before a sync writes, and is done at the next sync even when nothing changed
//   P2  a double tap on Sign Out is not the confirmation      P4 automatic syncs leave a plan that waits for OK
//   P5  a new sign-in where none was saved clears the sync memory     P6 native requests carry a timeout
//   P8  a double tap on the °F/°C toggle flips once
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const S = require("../app/www/sync.js");
const FS = require("../app/www/store.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const clone = (x) => JSON.parse(J(x));
let uidN = 0;
const item = (summary, d, status) => ({ uid: `u${++uidN}`, summary, status: status || "needs_action", description: J(d) });
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const livestock = (it) => JSON.parse(it.description).livestock;

function fakeHA(lists) {
  const ha = { lists: {}, calls: [], listCalls: 0, failListAt: null };
  for (const [name, eid] of Object.entries(S.ENTITY)) ha.lists[eid] = clone(lists[name] || []).map((x) => ({ ...x, uid: `ha-${x.uid}` }));
  ha.conn = {
    ha_version: "2026.12.1",
    async call(m) {
      if (m.type === "auth/current_user") return { name: "Stephen" };
      if (m.type === "todo/item/list") {
        if (ha.failListAt != null && ++ha.listCalls === ha.failListAt) throw new Error("The connection to Home Assistant closed.");
        return { items: clone(ha.lists[m.entity_id]) };
      }
      if (m.type === "call_service" && m.domain === "todo") {
        ha.calls.push(m);
        const L = ha.lists[m.target.entity_id], d = m.service_data;
        if (m.service === "add_item") { L.push({ uid: `ha-new-${++uidN}`, summary: d.item, status: "needs_action", description: d.description }); return null; }
        const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
        if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; return null; }
        if (m.service === "remove_item") { for (const r of d.item) L.splice(find(r), 1); return null; }
      }
      throw new Error(`Unknown command ${m.type}`);
    },
    close() {},
  };
  ha.view = () => Object.fromEntries(Object.entries(S.ENTITY).map(([n, eid]) => [n, ha.lists[eid]]));
  return ha;
}

(async () => {
  // ================= J1: "lots" stays "lots" =================
  {
    const row = (count) => item("Rack", { id: "t1", name: "Rack", livestock: [{ name: "Cherry Shrimp", count }], updated: 5, v: 1 });
    const c = FS.cleanItem("tanks", row("lots"));
    assert.strictEqual(c.changed, false, "text count: nothing to clean");
    assert.strictEqual(livestock({ description: c.description })[0].count, "lots");
    for (const [bad, want] of [[-3, 0], ["-3", 0], [1e9, 0]]) {
      const x = FS.cleanItem("tanks", row(bad));
      assert.strictEqual(x.changed, true, `${bad} is fixed`); assert.strictEqual(livestock({ description: x.description })[0].count, want);
    }
    assert.strictEqual(FS.cleanItem("tanks", row(12)).changed, false);
    // an import keeps it too
    const p = FS.parseBackup(J({ format: "fish-room-backup", version: 1, lists: { tanks: [row("lots")], log: [], supplies: [], deleted: [] } }));
    assert.strictEqual(livestock(p.lists.tanks[0])[0].count, "lots");
    // the first sync after the upgrade changes nothing for such a tank
    const lists = { ...empty(), tanks: [row("lots")] };
    const ha = fakeHA(lists);
    const st = await new FS.Store(FS.memoryBackend({})).load();
    st.lists.tanks = clone(lists.tanks); await st.saveList("tanks");
    const r = await S.runSync({ conn: ha.conn, store: st, review: true });
    assert.ok(r.status === "done" && !r.plan.phoneOps.length && !r.plan.haOps.length, "same record on both sides: no changes");
    assert.strictEqual(livestock(st.lists.tanks[0])[0].count, "lots");
  }

  // ================= J7: conflicts, "Cleaned:" names, grammar =================
  {
    const mk = (count, name) => item(name, { id: "t9", name, livestock: [{ name: "Neon", count }], updated: 7, v: 1 });
    const phone = { ...empty(), tanks: [mk(-2, "Neg Tank")] }, haL = { ...empty(), tanks: [mk(-2, "Neg Tank")] };
    const ha = fakeHA(haL);
    const st = await new FS.Store(FS.memoryBackend({})).load();
    st.lists.tanks = clone(phone.tanks); await st.saveList("tanks");
    const r = await S.runSync({ conn: ha.conn, store: st, review: true });
    assert.strictEqual(r.status, "review");
    assert.strictEqual(r.counts.conflicts, 0, "same record on both sides, only cleaning differs: not a conflict");
    assert.strictEqual(r.plan.cleaned.length, 1);
    assert.ok(/^1 tank from Home Assistant \(Neg Tank\)/.test(r.plan.cleaned[0]), r.plan.cleaned[0]);
    // a real change on both sides still counts
    const phone2 = clone(phone.tanks); phone2[0].description = J({ ...JSON.parse(phone2[0].description), note: "x", updated: 9 });
    const st2 = await new FS.Store(FS.memoryBackend({})).load(); st2.lists.tanks = phone2; await st2.saveList("tanks");
    const r2 = await S.runSync({ conn: fakeHA(haL).conn, store: st2, review: true });
    assert.strictEqual(r2.counts.conflicts, 1, "a real change on both sides is still a conflict");
    // notes: grammar and no repeated "(left alone)"
    const p = S.planSync({ phone: empty(), ha: { ...empty(), tanks: [{ uid: "a", summary: "x", description: "{}" }], log: [{ uid: "b", summary: "y", description: "{}" }] }, base: null });
    assert.deepStrictEqual(p.notes, ["1 tank in Home Assistant without an id", "1 log item in Home Assistant without an id"]);
  }

  // ================= Q3: blank name with an id is left alone on both sides =================
  {
    const rec = { id: "app-1", type: "sale", what: "Fish", price: 20, date: "2026-12-01", updated: 5, v: 1 };
    const phoneIt = item("2026-12-01 · Sale", rec), haIt = { ...clone(phoneIt), summary: "   ", uid: "h1" };
    const base = S.baseOf({ ...empty(), log: [phoneIt] });
    const p = S.planSync({ phone: { ...empty(), log: [phoneIt] }, ha: { ...empty(), log: [haIt] }, base });
    assert.strictEqual(p.phoneOps.length, 0, "the phone's copy is not removed");
    assert.strictEqual(p.haOps.length, 0);
    assert.ok(p.notes.some((n) => /no name/.test(n)));
  }

  // ================= Q1: repairing main never writes over the good ".new" copy =================
  {
    const good = J(Array.from({ length: 40 }, (_, i) => item(`entry ${i}`, { id: `l${i}`, type: "note", date: "2026-12-01", updated: 1, v: 1 })));
    const files = { "log.json": '[{"torn', "log.json.new": good };
    const writes = [];
    const be = FS.memoryBackend(files), realWrite = be.write;
    be.write = async (name, text) => { writes.push(name); if (name === "log.json") throw new Error("cut off"); return realWrite(name, text); };
    const st = await new FS.Store(be).load();
    assert.strictEqual(st.lists.log.length, 40, "opens with the spare copy");
    assert.ok(!writes.includes("log.json.new"), "the repair did not touch .new: " + writes);
    assert.strictEqual(files["log.json.new"], good, ".new is still the good copy");
    // the main write that was cut off: the next start still has the 40 entries
    const st2 = await new FS.Store(FS.memoryBackend(files)).load();
    assert.strictEqual(st2.lists.log.length, 40);
    assert.strictEqual(JSON.parse(files["log.json"]).length, 40, "main repaired on the next start");
    assert.strictEqual(JSON.parse(files["log.json.new"]).length, 40);
  }

  // ================= P1: "recount owed" is noted before a sync writes =================
  {
    const ha = fakeHA({ ...empty(), tanks: [item("From HA", { id: "h", name: "From HA", updated: 3, v: 1 })] });
    const st = await new FS.Store(FS.memoryBackend({})).load();
    let seen = null;
    await S.runSync({ conn: ha.conn, store: st, review: false, beforeWrite: async () => { seen = { haWrites: ha.calls.length, phoneTanks: st.lists.tanks.length }; } });
    assert.deepStrictEqual(seen, { haWrites: 0, phoneTanks: 0 }, "noted before anything is written");
    let called = false;
    await S.runSync({ conn: ha.conn, store: st, review: false, beforeWrite: async () => { called = true; } });
    assert.ok(!called, "nothing to write: nothing owed");
  }

  // ================= in the app =================
  const base = "https://abc.ui.nabu.casa";
  async function boot({ haLists, files, tokens }) {
    const ha = fakeHA(haLists || empty());
    class WS {
      constructor() { setTimeout(() => this.onmessage({ data: J({ type: "auth_required" }) }), 1); }
      send(t) {
        const m = JSON.parse(t), out = (x) => setTimeout(() => this.onmessage({ data: J(x) }), 1);
        if (m.type === "auth") return out({ type: "auth_ok", ha_version: "2026.12.1" });
        ha.conn.call(m).then((result) => out({ id: m.id, type: "result", success: true, result }), (e) => out({ id: m.id, type: "result", success: false, error: { code: "x", message: e.message } }));
      }
      close() {}
    }
    const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
    const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window, listeners = {}, httpCalls = [];
    w.fetch = async () => { throw new Error("no build.json"); };
    w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    w.Capacitor = {
      isNativePlatform: () => true,
      Plugins: {
        Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
        Share: {}, Browser: { async open() {}, async close() {} },
        App: { addListener(ev, cb) { listeners[ev] = cb; }, async getLaunchUrl() {} },
        CapacitorHttp: { async request(o) { httpCalls.push(o); if (tokens) return { status: 200, data: tokens }; throw new Error("not needed"); } },
      },
    };
    w.WebSocket = WS; w.ARC_DEVICE_DATES = true;
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
    const $ = (id) => w.document.getElementById(id), t = (id) => $(id).textContent.replace(/\s+/g, " ").trim(), shown = (id) => !$(id).classList.contains("hidden");
    return { w, ha, $, t, shown, listeners, httpCalls };
  }
  const signedIn = () => ({ "fishroom/ha-auth.json": J({ base, clientId: "x", access: "A", refresh: "R", expiresAt: Date.now() + 3600e3 }) });

  // ---- P4, J7 (Cleaned after a sync), P1/P3, P2, P8 ----
  {
    const haL = { ...empty(), tanks: [item("Neg Tank", { id: "neg", name: "Neg Tank", livestock: [{ name: "Neon", count: -2 }], updated: 1, v: 1 })] };
    const files = signedIn();
    const phoneTank = item("Phone Tank", { id: "pt", name: "Phone Tank", group: "Fish", size: "10g", wcDays: 7, updated: 1, v: 1 });
    files["fishroom/tanks.json"] = J([phoneTank]);
    const { w, ha, $, t, shown, listeners } = await boot({ haLists: haL, files });
    let recounts = 0, failRecount = 0;
    const realRun = w.FishLogic.runScript;
    w.FishLogic.runScript = async (store, svc, data) => { if (svc === "fish_recount") { recounts++; if (failRecount > 0) { failRecount--; return { ok: false, error: "recount failed" }; } } return realRun.call(w.FishLogic, store, svc, data); };
    await tick(200); for (let i = 0; i < 120 && /Syncing/.test(t("syncline")); i++) await tick(); // up to 5 s on a busy machine
    assert.strictEqual(t("syncline"), "⚠️ Sync Is Waiting For Your OK (Tap Here)");
    $("syncline").click();
    const planBefore = t("sp_text");
    assert.ok(/Cleaned: 1 tank from Home Assistant \(Neg Tank\)/.test(planBefore), planBefore);
    assert.ok(!/changed on both sides/.test(planBefore), planBefore);
    // P4: HA changes and the app resumes (and a change in the card): the plan on screen stays
    ha.lists["todo.fish_tanks"].push({ uid: "ha-x", summary: "Another", status: "needs_action", description: J({ id: "an", name: "Another", updated: 2, v: 1 }) });
    listeners.resume(); await tick(150);
    assert.strictEqual(t("sp_text"), planBefore, "an automatic sync does not replace the plan on screen");
    assert.strictEqual(ha.calls.length, 0);
    // OK: the new plan (it changed) is shown with the warning, then OK again applies it
    $("sp_go").click(); await tick(250);
    if (shown("sync_plan")) { $("sp_go").click(); await tick(250); }
    assert.ok(!shown("sync_plan"));
    assert.ok(/Cleaned: 1 tank from Home Assistant \(Neg Tank\)/.test(t("ha_detail")), "Cleaned shown after the sync: " + t("ha_detail"));
    assert.ok(t("syncline").startsWith("✅ Synced With Home Assistant"), t("syncline"));
    assert.strictEqual(files["fishroom/recount-owed.json"] || "", "", "recount done: nothing owed");

    // P1: the connection drops when Home Assistant is read again after the phone took its changes
    ha.lists["todo.fish_log"].push({ uid: "ha-l", summary: "2026-12-01 · Phone Tank · Note", status: "needs_action", description: J({ id: "hl1", type: "note", tankId: "pt", date: "2026-12-01", sortKey: 1, updated: Date.now(), v: 1 }) });
    ha.listCalls = 0; ha.failListAt = 9; recounts = 0; // (reads 1-4: the plan, 5-8: the check just before writing)
    $("ha_check").click(); await tick(300);
    ha.failListAt = null;
    assert.ok(t("syncline").startsWith("⚠️ Not Synced"), t("syncline"));
    assert.strictEqual(recounts, 0, "the recount did not run (the sync threw)");
    assert.ok(files["fishroom/recount-owed.json"], "…but it is remembered as owed");
    // P3: the next sync has nothing to change, and still does the recount; the first try fails: still owed, then retried
    failRecount = 1;
    $("ha_check").click(); await tick(300);
    assert.strictEqual(recounts, 1, "recount ran although nothing changed");
    assert.ok(files["fishroom/recount-owed.json"], "failed: still owed");
    assert.ok(/Counts Not Rechecked After Sync/.test(w.document.body.textContent));
    $("ha_check").click(); await tick(300);
    assert.strictEqual(recounts, 2, "Tap Sync Now To Try Again really retries");
    assert.strictEqual(files["fishroom/recount-owed.json"], "", "worked: nothing owed any more");
    $("ha_check").click(); await tick(300);
    assert.strictEqual(recounts, 2, "nothing owed, nothing changed: no recount");

    // P8: the old temperature toggle (hidden) does nothing: °F only (US units only, Stephen 24 Dec 2026)
    $("tempunit").click(); $("tempunit").click(); await tick(600);
    assert.strictEqual(t("tempunit"), "Temperature: °F"); assert.strictEqual(w.localStorage.getItem("fishroom/pref.tempUnit"), null);

    // P2: a double tap on Sign Out is not the confirmation
    $("ha_signout").click(); $("ha_signout").click(); await tick(100);
    assert.strictEqual(t("ha_signout"), "Tap Again To Sign Out");
    assert.ok(files["fishroom/ha-auth.json"], "still signed in after a double tap");
    await tick(600); $("ha_signout").click(); await tick(150);
    assert.strictEqual(files["fishroom/ha-auth.json"], "", "signed out by the real second tap");
  }

  // ---- P5 and P6: a new sign-in where none was saved starts with a plan; the token request has a timeout ----
  {
    const files = {
      "fishroom/owner.json": J({ unlocked: true }),
      "fishroom/ha-auth-pending.json": J({ state: "S1", base, clientId: "x", at: Date.now() }),
      "fishroom/sync-state.json": J({ base: S.baseOf({ ...empty(), tanks: [item("Old Tank", { id: "pt", name: "Old Tank", updated: 1, v: 1 })] }), lastSync: 1 }),
      "fishroom/tanks.json": J([item("Old Tank", { id: "pt", name: "Old Tank", updated: 1, v: 1 })]),
    };
    const { ha, $, t, shown, listeners, httpCalls } = await boot({ haLists: empty(), files, tokens: { access_token: "A2", refresh_token: "R2", expires_in: 1800 } });
    await tick(200);
    listeners.appUrlOpen({ url: "app.siphon.tanks://auth-callback?code=C&state=S1" }); await tick(400);
    assert.ok(httpCalls.length && httpCalls.every((c) => c.connectTimeout > 0 && c.readTimeout > 0), "native requests carry a timeout: " + J(httpCalls));
    assert.ok(shown("sync_plan"), "first-sync plan shown: " + t("msg") + " | " + t("syncline"));
    assert.strictEqual(ha.calls.length, 0);
    assert.strictEqual(JSON.parse(files["fishroom/tanks.json"]).length, 1, "the phone's tank is not removed");
    void $;
  }
  // the Android backup leaves the sync memory out
  for (const f of ["data_extraction_rules.xml", "backup_rules.xml"]) assert.ok(read(`app/android/app/src/main/res/xml/${f}`).includes("fishroom/sync-state.json"), f);

  // ---- Q2: Clear Samples keeps a used tank's numbers ----
  {
    const sTank = item("Sample: Betta 5", { id: "b1", name: "Sample: Betta 5", sample: true, livestock: [{ name: "Betta", count: 1, base: { n: null, ids: [], made: true } }], updated: 1, v: 1 });
    const sLog = item("2026-12-01 · Added", { id: "e1", type: "added", what: "Betta", count: 1, tankId: "b1", date: "2026-12-01", sample: true, updated: 1, v: 1 });
    const mine = item("2026-12-17 · Water Change", { id: "e2", type: "wc", pct: 30, tankId: "b1", date: "2026-12-17", sortKey: 1, updated: 2, v: 1 });
    const files = { "fishroom/tanks.json": J([sTank]), "fishroom/log.json": J([sLog, mine]) };
    const { w, t } = await boot({ files });
    await tick(150);
    w.document.dispatchEvent(new w.CustomEvent("siphon-samples-clear")); await tick(200);
    const tanks = JSON.parse(files["fishroom/tanks.json"]);
    assert.strictEqual(tanks.length, 1); assert.strictEqual(tanks[0].summary, "Betta 5");
    const row = JSON.parse(tanks[0].description).livestock[0];
    assert.deepStrictEqual(row, { name: "Betta", count: 1 }, "plain row, number kept: " + J(row));
    assert.ok(/Kept Betta 5/.test(w.document.body.textContent), "toast says what was kept");
    void t;
    // and the numbers work: a Loss of 1 is allowed, Added 2 gives 3
    const st = await new FS.Store(FS.memoryBackend({ ...Object.fromEntries(Object.entries(files).map(([k, v]) => [k.replace("fishroom/", ""), v])) })).load();
    let r = await FishLogic.runScript(st, "fish_log", { tank: "Betta 5", type: "loss", what: "Betta", count: 1, date: "2026-12-18" });
    assert.ok(r.ok, J(r));
    r = await FishLogic.runScript(st, "fish_log", { tank: "Betta 5", type: "added", what: "Betta", count: 2, date: "2026-12-18" });
    assert.ok(r.ok, J(r));
    assert.strictEqual(JSON.parse(st.lists.tanks[0].description).livestock[0].count, 2, "1 - 1 + 2");
  }

  console.log("test79 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
