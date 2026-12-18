// Siphon wording in backups, automatic weekly backup, Recalculate From Entries, Test / Dose reminders.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

function cardEnv() {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const mk = (tanks, log = [], supplies = []) => {
    const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ask: false });
    const lists = { "todo.fish_tanks": tanks, "todo.fish_log": log, "todo.fish_supplies": supplies };
    c.hass = { states: {}, callService: async () => ({}), connection: { subscribeMessage: async () => () => {}, sendMessagePromise: async () => ({}) } };
    c._items = (e) => lists[e] || []; c._state = c._state || {};
    return c;
  };
  return { w, mk };
}

async function boot(lists, files = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = J(lists[k] || []);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async () => { throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const shared = [];
  w.Capacitor = { isNativePlatform: () => false, Plugins: {} };
  // a memory backend through the localStorage-free path: store.js picks defaultBackend; give it files via Filesystem stub
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { if (files.__failAuto && /auto-backup/.test(p)) throw new Error("disk full"); files[p] = data; return { uri: `file:///${p}` }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return {}; }, async rename() {} },
    Share: { async share(o) { shared.push(o); return {}; } },
    App: { addListener(ev, cb) { (w.__ls = w.__ls || {})[ev] = cb; } },
  } };
  w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(300);
  return { w, files, shared, $: (id) => w.document.getElementById(id), msg: () => w.document.getElementById("msg").textContent };
}

(async () => {
  // ---- 1. Siphon wording ----
  {
    const FS = require("../app/www/store.js");
    for (const t of ["nope", "{}", J({ format: "other" })]) {
      const r = FS.parseBackup(t); assert.ok(!r.ok && /Siphon/.test(r.error) && !/Fish Room/.test(r.error), r.error);
    }
    assert.ok(/Full Backup/.test(FS.parseBackup("{}").error));
    assert.ok(FS.parseBackup(J({ format: "fish-room-backup", version: 1, lists: { tanks: [] } })).ok, "old files still accepted");
    assert.strictEqual(FS.BACKUP_FORMAT, "fish-room-backup");
    const { w, mk } = cardEnv();
    const c = mk([rec("T1", { id: "t1", name: "T1", group: "Fish" })]);
    const names = ["log", "money", "json"].map((k) => c._exportData(k, String(new Date().getFullYear())));
    assert.ok(names.every((x) => /^siphon-(log|money|backup)-/.test(x.name)), names.map((x) => x.name).join());
    assert.strictEqual(JSON.parse(names[2].text).format, "fish-room-backup");
    assert.ok(!/fish-room-(log|money|backup)-/.test(read("cards/animal-room-cards.js")));
  }

  // ---- 2. automatic weekly backup ----
  {
    const tank = rec("T1", { id: "t1", name: "T1", group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 5 }] });
    const lists = { tanks: [tank] };
    // empty phone: nothing written
    const e0 = await boot({});
    assert.ok(!("auto-backup.json" in e0.files) && !("fishroom/auto-backup.json" in e0.files), "no data, no backup");
    // data, no backup yet: written
    const e1 = await boot(lists);
    const key = Object.keys(e1.files).find((k) => /auto-backup\.json$/.test(k));
    assert.ok(key, "auto backup written: " + Object.keys(e1.files));
    const doc = JSON.parse(e1.files[key]);
    assert.strictEqual(doc.format, "fish-room-backup"); assert.strictEqual(doc.lists.tanks.length, 1);
    assert.ok(/^Automatic Backup: \w/.test(e1.$("auto_info").textContent) && !/None/.test(e1.$("auto_info").textContent), e1.$("auto_info").textContent);
    assert.ok(!e1.$("autorestore").classList.contains("hidden") && !e1.$("autoshare").classList.contains("hidden"));
    // fresh (under 7 days): left alone on resume
    const before = e1.files[key];
    await e1.w.__ls.resume(); await tick(100);
    assert.strictEqual(e1.files[key], before, "not rewritten within a week");
    // 8 days old: rewritten
    const old = { ...doc, exported: new Date(Date.now() - 8 * 86400000).toISOString() };
    const f2 = { [key]: J(old) };
    const e2 = await boot(lists, f2);
    assert.notStrictEqual(JSON.parse(e2.files[key]).exported, old.exported, "old one replaced");
    // restore: tap twice; changes are undone
    const f3 = { [key]: J({ ...doc, exported: new Date().toISOString() }) };
    const e3 = await boot({ tanks: [tank, rec("T2", { id: "t2", name: "T2", group: "Fish" })] }, f3);
    assert.strictEqual(JSON.parse(f3["fishroom/tanks.json"]).length, 2);
    e3.$("autorestore").click(); await tick(60);
    assert.strictEqual(e3.$("autorestore").textContent, "Tap Again To Restore");
    assert.ok(/Tap again/i.test(e3.msg()), e3.msg());
    assert.strictEqual(JSON.parse(f3["fishroom/tanks.json"]).length, 2, "first tap changes nothing");
    await tick(600);
    e3.$("autorestore").click(); await tick(600);
    assert.strictEqual(JSON.parse(f3["fishroom/tanks.json"]).length, 1, "restored");
    assert.ok(/Restored the automatic backup/.test(e3.msg()), e3.msg());
    // share
    e3.$("autoshare").click(); await tick(80);
    assert.strictEqual(e3.shared.length, 1); assert.ok(/siphon-auto-backup-\d{4}-\d\d-\d\d\.json/.test(e3.shared[0].title), e3.shared[0].title);
    // a failed write is noted once, not retried before a week
    const f4 = { __failAuto: true };
    const e4 = await boot(lists, f4);
    const probs = () => JSON.parse(e4.w.localStorage.getItem("fishroom/problems") || "[]").filter((x) => /Automatic backup failed/.test(x.m));
    assert.strictEqual(probs().length, 1, "failure noted");
    await e4.w.__ls.resume(); await tick(100);
    assert.strictEqual(probs().length, 1, "not again within a week");
    assert.ok(e4.$("autorestore").classList.contains("hidden"), "no backup to restore");
  }

  // ---- 3. Recalculate From Entries ----
  {
    const { w, mk } = cardEnv();
    const day = (n) => w.ARC.addDays(w.ARC.todayStr(), -n);
    let ts = 1000;
    const L = (type, what, count, date, extra = {}) => rec(type, { id: `l${ts}`, tankId: "t1", type, what, count, date, ts: ts++, sortKey: ts, ...extra });
    const tank = rec("T1", { id: "t1", name: "T1", group: "Fish", livestock: [{ name: "Neon Tetra", count: 99 }, { name: "Guppy", count: 3 }, { name: "Ghost", count: 4 }, { name: "Cory", count: 8 }, { name: "Pleco", count: 2 }] });
    const fx = (row, extra = {}) => ({ fx: { tank: "t1", row, ...extra } });
    // as real entries are stored: fx says which row each one changed (a loose name, "neon tetras", still changed Neon Tetra)
    const log = [L("added", "Neon Tetra", 10, day(20), fx("Neon Tetra", { to: 10, made: true })), L("loss", "neon tetras", 2, day(10), fx("Neon Tetra", { from: 10, to: 8 })),
      L("birth", "Neon Tetra", 3, day(8), fx("Neon Tetra", { from: 8, to: 11 })), L("sale", "Neon Tetra", 1, day(5), fx("Neon Tetra", { from: 11, to: 10 })),
      L("count", "Guppy", 7, day(6), fx("Guppy", { from: 3, to: 7 })), L("loss", "Guppy", 1, day(2), fx("Guppy", { from: 7, to: 6 })),
      // Cory: 10 typed in Edit Tank long ago, then a loss of 2 logged: the log starts from the 10 it found
      L("loss", "Cory", 2, day(4), fx("Cory", { from: 10, to: 8 })),
      // Pleco: the row was never counted before its first entry: the log can't say where it started
      L("loss", "Pleco", 1, day(4), fx("Pleco", { to: 2 }))];
    const c = mk([tank], log);
    const t = c._model().tanks[0];
    assert.strictEqual(c._replayRowCount(t, t.livestock[0]).n, 10, "10-2+3-1, the loose-name loss included");
    assert.strictEqual(c._replayRowCount(t, t.livestock[1]).n, 6, "count sets 7, loss 1");
    assert.strictEqual(c._replayRowCount(t, t.livestock[2]).n, null, "no entries");
    assert.strictEqual(c._replayRowCount(t, t.livestock[3]).n, 8, "starts from the number the first entry found");
    assert.strictEqual(J(c._replayRowCount(t, t.livestock[4])), J({ n: null, why: "start" }));
    // a loss dated before a later Count changed nothing (fx {tank}), so it isn't replayed
    const log2 = [L("count", "Guppy", 5, day(3), fx("Guppy", { from: 3, to: 5 })), L("loss", "Guppy", 2, day(9), { fx: { tank: "t1" } })];
    const c2 = mk([tank], log2); const t2 = c2._model().tanks[0];
    assert.strictEqual(c2._replayRowCount(t2, t2.livestock[1]).n, 5);
    // the button: tap twice, logs a Count with the note
    c._state.open = "u-t1"; c._render();
    const calls = []; c._logVia = async (svc, data, key, eid) => { calls.push([svc, data]); return true; };
    const btn = () => [...c.shadowRoot.querySelectorAll("[data-recalc]")];
    assert.strictEqual(btn().length, 5);
    btn()[0].click(); assert.strictEqual(calls.length, 0, "first tap logs nothing");
    assert.ok(/Set To 10/.test(btn()[0].textContent), btn()[0].textContent);
    btn()[0]._noop = 1; await tick(600);
    c._tapTrusted = false; btn()[0].click(); await tick(20);
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0][0], "fish_log");
    assert.strictEqual(J(calls[0][1]), J({ tank: "t1", type: "count", what: "Neon Tetra", count: 10, note: "Recalculated From Entries (was 99)" }));
    // no entries: says so, changes nothing
    c._render(); btn()[2].click(); await tick(20);
    assert.strictEqual(calls.length, 1);
    const toast = () => (c.shadowRoot.getElementById("toast") || {}).textContent || c._lastToast || "";
  }

  // ---- 4. Test / Dose reminders ----
  {
    const { w, mk } = cardEnv();
    const { todayStr, addDays } = w.ARC, today = todayStr();
    const T = (n, x = {}) => rec(`T${n}`, { id: `t${n}`, name: `T${n}`, group: "Fish", wcDays: 0, ...x });
    const lg = (id, type, date, what) => rec(type, { id: `l${id}${type}${date}`, tankId: id, type, date, what, sortKey: 1, ts: 1 });
    const c = mk([T(1, { testDays: 7 }), T(2, { testDays: 7 }), T(3), T(4, { testDays: 7, archived: true }), T(5, { testDays: 7, planned: true }),
      T(6, { doses: [{ what: "Easy Green", unit: "ml", every: 7 }, { what: "Other", unit: "ml" }] })],
      [lg("t1", "test", addDays(today, -7)), lg("t2", "test", addDays(today, -3)), lg("t6", "dose", addDays(today, -7), "easy green")]);
    const s = c.dueSchedule(7);
    assert.strictEqual(s[0].text, "1 Test Due · 1 Dose Due", J(s[0]));
    // t2's test is next due in 4 days, so the count goes to 2 on day 4; archived/planned never count
    const d4 = s.find((x) => x.date === addDays(today, 4)); assert.ok(/^2 Tests Due · 1 Dose Due/.test(d4.text), J(d4));
    // never-logged counts as due; tanks without testDays / doses without every do not
    const c2 = mk([T(1, { testDays: 5 }), T(2, { doses: [{ what: "Seachem Prime", every: 3 }] }), T(3, { testDays: "" })]);
    assert.strictEqual(c2.dueSchedule(1)[0].text, "1 Test Due · 1 Dose Due");
    const c3 = mk([T(1), T(2, { doses: [{ what: "X" }] })]);
    assert.strictEqual(c3.dueSchedule(3).length, 0);
    // badges and header
    c2.setConfig({ type: "custom:fish-room-card", ask: false }); c2._render();
    const html = c2.shadowRoot.innerHTML;
    assert.ok(html.includes("📊 Test Due") && html.includes("💊 Dose Due"), "badges");
    assert.ok(/1 Test Due · 1 Dose Due/.test(html), "header summary");
    // Edit Tank has the optional field, and the dose rows an Every column
    c2._state.open = "u-t1"; c2._state.editing = "u-t1"; c2._render();
    const r = c2.shadowRoot;
    assert.ok(r.getElementById("ed_testDays") && r.getElementById("ed_testDays").value === "5", "testDays field");
    c2._state.open = "u-t2"; c2._state.editing = "u-t2"; c2._render();
    assert.ok(r.querySelector("#rows_dose .r-every") && r.querySelector("#rows_dose .r-every").value === "3", "dose every field");
  }
  console.log("test69 passed"); process.exit(0);
})().catch((e) => { console.log("FAIL test69", e && e.stack || e); process.exit(1); });
