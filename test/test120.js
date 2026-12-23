// Final pre-Play fixes, app shell (test120): Phone Reminders are inexact and carry Supplies Low to a reminder still to come;
// the weekly automatic backup keeps two copies and never replaces a good one with damaged data; restoring twice keeps the
// first undo copy; Undo Last Import keeps a safety copy; Android Back closes Quick Tips, the Pro sheet and Money's period
// sheet first; Privacy Policy link; Quick Tips after Try Sample Tanks and never over a popup; the hidden Home Assistant
// link is off in Play builds; small wording; doubled order arrivals after a two-phone sync.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const tank = (id, name, x = {}) => rec(name, { id, name, group: "Fish", ...x });

async function boot(lists, { now = "2026-12-20T15:00:00", build = { number: 9, commit: "abcdef1234", date: "2026-12-20", store: "test" }, files = {}, tipsSeen = true, pref = null } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = J(lists[k] || []);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  // the clock pinned (as test102-115 do), in the page and in Node
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  w.fetch = async (u) => { if (String(u) === "build.json" && build) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const calls = { schedule: [], opened: [], ls: {} };
  const LocalNotifications = {
    async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; },
    async schedule(o) { calls.schedule.push(o); return {}; }, async cancel() {},
    async getPending() { const last = calls.schedule.filter((o) => o.notifications.some((n) => n.id < 7014)).pop(); return { notifications: last ? last.notifications : [] }; },
  };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return {}; }, async rename() {} },
    Share: { async share() { return {}; } },
    Browser: { async open(o) { calls.opened.push(o.url); } },
    App: { addListener(ev, cb) { calls.ls[ev] = cb; return { remove() {} }; }, async getLaunchUrl() { return null; }, async minimizeApp() { calls.minimized = true; } },
    LocalNotifications,
  } };
  if (tipsSeen) w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  if (pref) w.localStorage.setItem("fishroom/pref.reminders", J(pref));
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(350);
  const $ = (id) => w.document.getElementById(id);
  const card = () => w.document.querySelector("fish-room-card");
  return { w, files, calls, $, card, back: () => calls.ls.backButton(), msg: () => $("msg").textContent, toast: () => $("toasttext").textContent, hidden: (id) => $(id).classList.contains("hidden") };
}
const recs = (files, n) => JSON.parse(files[`fishroom/${n}.json`] || "[]");
const backup = (tanks, exported, log = []) => J({ format: "fish-room-backup", version: 1, exported, lists: { tanks, log, supplies: [], notes: [], deleted: [] } });

(async () => {
  // ---- 1. Phone Reminders: never exact alarms; Supplies Low reaches tomorrow's reminder once today's time has passed ----
  {
    const manifest = read("app/android/app/src/main/AndroidManifest.xml");
    assert.ok(/xmlns:tools="http:\/\/schemas.android.com\/tools"/.test(manifest) && /<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove"\s*\/>/.test(manifest), "exact-alarm permission removed");
    const T = tank("t1", "Planted 29", { wcDays: 7 });
    const wc = rec("wc", { id: "w1", tankId: "t1", type: "wc", date: "2026-12-16", sortKey: 1 }); // next WC Dec 23
    const sup = rec("Prime", { id: "s1", name: "Prime", qty: 1, low: 2 });
    const e = await boot({ tanks: [T], log: [wc], supplies: [sup] }, { pref: { on: true, time: "09:00" } }); // 3 PM: today's 9 AM is past
    await tick(2600);
    const last = e.calls.schedule.filter((o) => o.notifications.some((n) => n.id < 7014)).pop();
    assert.ok(last, "scheduled");
    const list = last.notifications;
    assert.ok(list.every((n) => n.isExactNotification === false), "inexact: " + J(list));
    const day = (n) => { const d = n.schedule.at; return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    const tom = list.find((n) => day(n) === "2026-12-21");
    assert.ok(tom && /Supply Low: Prime/.test(tom.body) && tom.id === 7001, "supplies low on tomorrow's reminder: " + J(list.map((n) => [day(n), n.id, n.body])));
    const wcDay = list.find((n) => day(n) === "2026-12-23");
    assert.ok(wcDay && /Water Change Due: Planted 29/.test(wcDay.body) && !/Supply/.test(wcDay.body) && wcDay.id === 7003, J(wcDay));
    assert.strictEqual(new Set(list.map((n) => n.id)).size, list.length, "ids unique");
    // before today's time: today's reminder has it, tomorrow gets nothing extra
    const e2 = await boot({ tanks: [T], log: [wc], supplies: [sup] }, { now: "2026-12-20T07:00:00", pref: { on: true, time: "09:00" } });
    await tick(2600);
    const l2 = e2.calls.schedule.filter((o) => o.notifications.some((n) => n.id < 7014)).pop().notifications;
    assert.ok(/Supply Low: Prime/.test(l2.find((n) => day(n) === "2026-12-20").body) && !l2.some((n) => day(n) === "2026-12-21"), J(l2.map((n) => [day(n), n.body])));
    // the test reminder is inexact too
    e2.$("remtest").click(); await tick(60);
    assert.strictEqual(e2.calls.schedule.pop().notifications[0].isExactNotification, false);
    // the card says what reminders cover, as the Pro sheet does
    assert.ok(/test, dose or gear clean is due, or a supply runs low/.test(e2.w.document.querySelector("#remcard .muted").textContent));
    assert.ok(/test, dose or gear clean is due, or a supply runs low/.test(e2.$("profeats").textContent));
  }

  // ---- 2. automatic backup: two copies; damaged data never replaces the good one ----
  {
    const A = tank("ta", "Alpha"), B = tank("tb", "Beta");
    const old = backup([A], "2026-12-01T09:00:00.000Z");
    const e = await boot({ tanks: [A, B] }, { files: { "fishroom/auto-backup.json": old } });
    assert.strictEqual(e.files["fishroom/auto-backup.prev.json"], old, "the last copy is kept as the older one");
    assert.strictEqual(JSON.parse(e.files["fishroom/auto-backup.json"]).lists.tanks.length, 2, "new copy written");
    assert.ok(/^Automatic Backup: Dec 20, 2026.* · No Photos · Older: Dec 1, 2026/.test(e.$("auto_info").textContent), e.$("auto_info").textContent);
    assert.ok(!e.hidden("autoprev") && e.$("autoprev").textContent === "↩️ Restore Older Automatic Backup");
    // the older copy restores (tap twice), with an undo copy
    e.$("autoprev").click(); await tick(100);
    assert.strictEqual(e.$("autoprev").textContent, "Tap Again To Restore");
    await tick(600); e.$("autoprev").click(); await tick(500);
    assert.deepStrictEqual(recs(e.files, "tanks").map((x) => x.summary), ["Alpha"], "older copy restored: " + e.msg());
    assert.ok(/Dec 1, 2026/.test(e.msg()), e.msg());

    // damaged at start-up (a list file unreadable): the week-old good copy stays as it is, and so does the older one
    const files = { "fishroom/auto-backup.json": old, "fishroom/auto-backup.prev.json": "keep", "fishroom/log.json": "{not json" };
    const d = await boot({ tanks: [A, B] }, { files });
    assert.strictEqual(files["fishroom/auto-backup.json"], old, "good copy not replaced by damaged data");
    assert.strictEqual(files["fishroom/auto-backup.prev.json"], "keep");
    // every tank gone while the copy had some: not taken as a copy worth keeping
    const files2 = { "fishroom/auto-backup.json": old };
    await boot({ tanks: [], log: [rec("x", { id: "l1", type: "wc", date: "2026-12-01" })] }, { files: files2 });
    assert.strictEqual(files2["fishroom/auto-backup.json"], old, "wiped tanks not backed up over the good copy");
  }

  // ---- 3. restoring twice keeps the first undo copy; 4. Undo Last Import keeps a safety copy and counts what goes ----
  {
    const Mine = tank("tm", "Mine"), A = tank("ta", "Alpha");
    const myLog = [rec("wc", { id: "l1", tankId: "tm", type: "wc", date: "2026-12-10" })];
    const files = { "fishroom/auto-backup.json": backup([A], "2026-12-19T09:00:00.000Z") };
    const e = await boot({ tanks: [Mine], log: myLog }, { files });
    const restoreAuto = async () => { e.$("autorestore").click(); await tick(100); await tick(600); e.$("autorestore").click(); await tick(500); };
    await restoreAuto();
    assert.deepStrictEqual(recs(e.files, "tanks").map((x) => x.summary), ["Alpha"], "first restore");
    const undo1 = JSON.parse(files["fishroom/before-import.json"]);
    assert.deepStrictEqual(undo1.phone.tanks.map((x) => x.summary), ["Mine"]);
    assert.ok(undo1.result, "the undo copy knows what the restore made");
    await restoreAuto(); // the same again: nothing was logged in between
    assert.deepStrictEqual(JSON.parse(files["fishroom/before-import.json"]).phone.tanks.map((x) => x.summary), ["Mine"], "the real data is still the undo copy");
    assert.ok(/Undo Last Import is on this page|Restored the automatic backup/.test(e.msg()), e.msg());
    assert.strictEqual(e.$("restore").textContent, "↩️ Undo Last Import");
    // log two entries on the restored phone, then Undo Last Import: the confirm counts them, a safety copy is kept
    const L = e.card()._hass;
    for (const d of ["2026-12-18", "2026-12-19"]) await L.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: "Alpha", type: "wc", pct: 20, date: d }, return_response: true });
    await tick(100);
    e.$("restore").click(); await tick(150);
    assert.ok(/^2 log entries added since then will go \(a safety copy is kept: ↩️ Put Back Before Undo\)\. Tap again to restore\.$/.test(e.msg()), e.msg());
    await tick(600); e.$("restore").click(); await tick(500);
    assert.deepStrictEqual(recs(e.files, "tanks").map((x) => x.summary), ["Mine"], "undone");
    const safety = JSON.parse(files["fishroom/before-import.json"]);
    assert.strictEqual(safety.why, "undo");
    assert.strictEqual(safety.phone.log.length, 2, "the entries logged since are in the safety copy");
    assert.strictEqual(e.$("restore").textContent, "↩️ Put Back Before Undo");
    // and it puts them back
    e.$("restore").click(); await tick(150); await tick(600); e.$("restore").click(); await tick(500);
    assert.deepStrictEqual(recs(e.files, "tanks").map((x) => x.summary), ["Alpha"]);
    assert.strictEqual(recs(e.files, "log").length, 2, "logged entries back");
  }

  // ---- 6. Android Back: Quick Tips, then the Pro sheet, then Money's period sheet, then the card ----
  {
    const e = await boot({ tanks: [tank("t1", "Planted 29")] });
    const c = e.card();
    e.$("tipsopen").click(); await tick(60);
    e.w.document.dispatchEvent(new e.w.CustomEvent("siphon-pro", { detail: { why: "tanks" } })); await tick(60);
    assert.ok(!e.hidden("tips") && !e.hidden("prosheet"));
    assert.ok(e.$("cardview").hasAttribute("inert") && e.$("dataview").hasAttribute("inert") && e.$("tips").hasAttribute("inert"), "behind the sheet is inert");
    e.back(); await tick(40);
    assert.ok(e.hidden("prosheet") && !e.hidden("tips"), "Pro sheet (on top) first");
    assert.ok(e.$("cardview").hasAttribute("inert") && !e.$("tips").hasAttribute("inert"), "behind Quick Tips is inert");
    e.back(); await tick(40);
    assert.ok(e.hidden("tips") && !e.$("cardview").hasAttribute("inert"), "then Quick Tips");
    e.w.document.dispatchEvent(new e.w.CustomEvent("siphon-pro", { detail: { why: "tanks" } })); await tick(60);
    e.back(); await tick(40);
    assert.ok(e.hidden("prosheet") && !e.$("cardview").hasAttribute("inert"), "Pro sheet alone");
    Object.assign(c._state, { modal: "money", moneySheet: true }); c._render(); await tick(40);
    assert.ok(!c.shadowRoot.getElementById("msheet").hidden, "period sheet open");
    e.back(); await tick(40);
    assert.strictEqual(c._state.modal, "money", "Money stays open");
    assert.ok(c.shadowRoot.getElementById("msheet").hidden, "period sheet closed first");
    e.back(); await tick(40);
    assert.ok(!c._state.modal, "then Money closes");
    // Phone Data: focus goes to its title, and back to the opener after
    e.$("dataopen").focus(); e.$("dataopen").click(); await tick(40);
    assert.strictEqual(e.w.document.activeElement, e.$("datatitle"), "focus on the page title");
    e.back(); await tick(40);
    assert.ok(e.hidden("dataview"));
    assert.strictEqual(e.w.document.activeElement, e.$("dataopen"), "focus back on the opener");
  }

  // ---- 7. Privacy Policy, 10. feedback plural and build date ----
  {
    const e = await boot({ tanks: [tank("t1", "Planted 29")], log: [rec("wc", { id: "l1", tankId: "t1", type: "wc", date: "2026-12-10" })] });
    assert.strictEqual(e.$("privacy").textContent, "🔒 Privacy Policy");
    e.$("privacy").click(); await tick(40);
    assert.deepStrictEqual(e.calls.opened, ["https://stephenevans0906.github.io/ha-animal-room-cards/privacy.html"]);
    assert.ok(/Privacy Policy/.test(e.toast()), e.toast());
    assert.ok(read("store/listing.md").includes("https://stephenevans0906.github.io/ha-animal-room-cards/privacy.html"), "same URL as the Play listing");
    assert.strictEqual(e.$("build").textContent, "Build 9 · abcdef1 · Dec 20, 2026");
    let url = ""; e.w.__openUrl = (u) => { url = u; };
    e.$("feedback").click(); await tick(20);
    const body = decodeURIComponent(url.split("body=")[1]);
    assert.ok(/1 tank · 1 log entry\b/.test(body), body);
    const css = read("app/www/index.html");
    assert.ok(/\.stats \{ display: grid; grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/.test(css), "three count tiles in one row");
  }

  // ---- 8. Quick Tips: right after Try Sample Tanks; never over a card popup ----
  {
    const e = await boot({}, { tipsSeen: false });
    assert.ok(e.hidden("tips"), "no tanks, no tips");
    e.w.document.dispatchEvent(new e.w.CustomEvent("siphon-samples")); await tick(900);
    assert.ok(/Sample Tanks Added/.test(e.toast()), e.toast());
    assert.ok(!e.hidden("tips"), "tips right after samples");
    const e2 = await boot({ tanks: [tank("t1", "Planted 29")] }, { tipsSeen: false });
    e2.$("tipnext"); e2.$("tipskip").click(); await tick(20); // seen once at start-up: close it
    e2.w.localStorage.removeItem("fishroom/pref.tipsSeen");
    const c = e2.card();
    c.shadowRoot.querySelector("[data-open]").click(); await tick(60);
    assert.ok(c._popupOpen, "tank popup open");
    e2.w.document.dispatchEvent(new e2.w.CustomEvent("hass-notification", { detail: { message: "✅ Logged" } })); await tick(500);
    assert.ok(e2.hidden("tips"), "not over the popup");
    Object.assign(c._state, { open: null }); c._render(); await tick(500);
    assert.ok(!e2.hidden("tips"), "shown once the popup closed");
  }

  // ---- 9. the hidden Home Assistant link: off in Play builds, kept in test builds and on a Play phone already linked ----
  {
    const tap = async (e) => { for (let i = 0; i < 7; i++) e.$("build").click(); await tick(60); };
    const play = await boot({}, { build: { number: 9, commit: "abcdef1234", date: "2026-12-20", store: "play" } });
    await tap(play);
    assert.ok(play.hidden("hacard") && !("fishroom/owner.json" in play.files && play.files["fishroom/owner.json"]), "Play: no hidden link");
    const test = await boot({});
    await tap(test);
    assert.ok(!test.hidden("hacard"), "test build: 7 taps show it");
    const linked = await boot({}, { build: { number: 9, commit: "abcdef1234", date: "2026-12-20", store: "play" }, files: { "fishroom/owner.json": J({ unlocked: true }) } });
    assert.ok(!linked.hidden("hacard"), "Play phone already linked: kept");
    const pc = read("store/PLAY_CONSOLE.md");
    assert.ok(!/mention (it )?if Google asks/i.test(pc), "PLAY_CONSOLE.md no longer says mention it if Google asks");
  }

  // ---- 11. an order marked Arrived on two phones: after the sync, one Added (the earliest) and one DOA loss stay ----
  {
    const FS = require("../app/www/store.js"), FY = require("../app/www/sync.js");
    const st = new FS.Store(FS.memoryBackend({}));
    await st.load();
    const L = (id, x) => rec(`e ${id}`, { id, tankId: "t1", what: "Neon", orderId: "o1", ...x });
    st.lists.log = [L("a2", { type: "added", count: 10, date: "2026-12-12", ts: 5 }), L("a1", { type: "added", count: 10, date: "2026-12-11", ts: 9 }),
      L("d1", { type: "loss", count: 1, date: "2026-12-11", ts: 9 }), L("d2", { type: "loss", count: 1, date: "2026-12-12", ts: 5 }),
      L("x1", { type: "added", count: 3, date: "2026-12-11", orderId: "o2" }), rec("m", { id: "m1", type: "added", what: "Neon", count: 2, orderId: "o3", move: "in", date: "2026-12-11" }), rec("m", { id: "m2", type: "added", what: "Neon", count: 2, orderId: "o3", move: "in", date: "2026-12-11" })];
    await st.saveList("log");
    const gone = await FY.dedupeOrders(st, 1234);
    assert.deepStrictEqual(gone.map((x) => x.type).sort(), ["added", "loss"]);
    const ids = st.lists.log.map((x) => JSON.parse(x.description).id).sort();
    assert.deepStrictEqual(ids, ["a1", "d1", "m1", "m2", "x1"], "earliest kept, others removed; moves left alone");
    assert.deepStrictEqual(st.lists.deleted.map((x) => JSON.parse(x.description).id).sort(), ["a2", "d2"], "deletion records, so the next sync removes them in Home Assistant");
    assert.ok(/deduped = await dedupeOrders/.test(read("app/www/sync.js")) && /Marked Arrived On Two Phones/.test(read("app/www/app.js")), "runs after a sync and is said");
  }

  global.Date = global.__realDate;
  console.log("test120 ok");
  process.exit(0);
})().catch((e) => { console.error("FAIL test120", e); process.exit(1); });
