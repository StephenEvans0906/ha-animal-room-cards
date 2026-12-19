// Siphon wording in backups, automatic weekly backup, Test / Dose reminders.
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
    // never-logged is due `every` days after the tank's start (W1 8: here today, no start); tanks without testDays / doses without every never are
    let c2 = mk([T(1, { testDays: 5 }), T(2, { doses: [{ what: "Seachem Prime", every: 3 }] }), T(3, { testDays: "" })]);
    const s2 = c2.dueSchedule(6);
    assert.strictEqual(s2[0].date, addDays(today, 3)); assert.strictEqual(s2[0].text, "1 Dose Due");
    assert.strictEqual(s2.find((x) => x.date === addDays(today, 5)).text, "1 Test Due · 1 Dose Due");
    const c3 = mk([T(1), T(2, { doses: [{ what: "X" }] })]);
    assert.strictEqual(c3.dueSchedule(3).length, 0);
    // badges and header (started 5 / 3 days ago: due today)
    const c2s = mk([T(1, { testDays: 5, started: addDays(today, -5) }), T(2, { doses: [{ what: "Seachem Prime", every: 3 }], started: addDays(today, -3) }), T(3, { testDays: "" })]);
    assert.strictEqual(c2s.dueSchedule(1)[0].text, "1 Test Due · 1 Dose Due");
    c2 = c2s;
    c2.setConfig({ type: "custom:fish-room-card", ask: false }); c2._render();
    const html = c2.shadowRoot.innerHTML;
    assert.ok(html.includes("📊 Test Due") && html.includes("🧪 Dose Due"), "badges");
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
