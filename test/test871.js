// Reminders you can trust (test871): the plan the native side posts from follows every change that matters, in the
// app harness: a log entry, a changed Water Change Every, an archived (frozen) tank, a deleted tank, a restored backup
// (the lists replaced: Store.load + notify), and 100 tanks due at once (one bundle: at most 20 tasks a day, the rest
// named in the day's lines). A change made just before Siphon goes to the background is handed over at once, not 2 s
// later (the app may be gone by then). The plan names its time zone, for the native side's time-zone trip rule.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const ymd = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;

async function boot(lists, { build = { number: 5, commit: "abcdef1234", date: "2026-12-17", store: "test" }, perm = "granted", pref = null, opts = null } = {}) {
  const files = {};
  for (const k of ["tanks", "log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = J(lists[k] || []);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const st = { perm, plans: [], cancel: [], schedule: [], request: 0, settings: 0, tests: 0, listeners: {} };
  const LocalNotifications = {
    async requestPermissions() { st.request++; return { display: st.perm }; },
    async checkPermissions() { return { display: st.perm }; },
    async schedule(o) { st.schedule.push(o); return {}; },
    async cancel(o) { st.cancel.push(o); },
    async getPending() { return { notifications: [] }; },
  };
  const nextOf = (p) => { const a = (p.days || []).filter((d) => p.pro && d.remind).map((d) => d.at).sort((x, y) => x - y); return a[0] || 0; };
  const SiphonReminders = {
    async set({ plan }) { const p = JSON.parse(plan); st.plans.push(p); return { ok: true, enabled: st.perm === "granted", exact: false, next: nextOf(p) }; },
    async status() { const p = st.plans[st.plans.length - 1] || {}; return { ok: true, enabled: st.perm === "granted", exact: false, next: nextOf(p) }; },
    async openSettings() { st.settings++; return { ok: true }; },
    async test() { st.tests++; return { ok: true }; },
    addListener(name, fn) { st.listeners[name] = fn; return { remove() {} }; },
  };
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } }, LocalNotifications, SiphonReminders } };
  if (pref) w.localStorage.setItem("fishroom/pref.reminders", J(pref));
  if (opts) w.localStorage.setItem("fishroom/pref.remopts", J(opts));
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  const card = () => [...w.document.querySelectorAll("*")].find((e) => e._state && e.widgetRows);
  return { w, st, card, $: (id) => w.document.getElementById(id), toastText: () => w.document.getElementById("toasttext").textContent, plan: () => st.plans[st.plans.length - 1] };
}

(async () => {
  const today = ymd(new Date()), ago = (n) => { const t = new Date(); t.setDate(t.getDate() - n); return ymd(t); };
  const tanks = [rec("A", { id: "ta", name: "A", group: "Fish", wcDays: 7 }), rec("B", { id: "tb", name: "B", group: "Fish", wcDays: 7 }), rec("C", { id: "tc", name: "C", group: "Fish", wcDays: 7 })];
  const log = [rec("wc", { id: "la", tankId: "ta", type: "wc", date: ago(8), pct: 25, sortKey: 1 }), rec("wc", { id: "lb", tankId: "tb", type: "wc", date: ago(8), pct: 25, sortKey: 1 }), rec("wc", { id: "lc", tankId: "tc", type: "wc", date: ago(8), pct: 25, sortKey: 1 })];
  const h = await boot({ tanks, log }, { pref: { on: true, time: "23:59" } });
  await tick(2700); // (the start's own remApply, 2.5 s in)
  const keysToday = () => { const d = h.plan().days.find((x) => x.date === today); return d ? d.tasks.map((r) => r.key).sort() : []; };
  assert.deepStrictEqual(keysToday(), ["wc|ta", "wc|tb", "wc|tc"], `all three due: ${J(h.plan())}`);
  assert.ok(typeof h.plan().zone === "string" && h.plan().zone.length > 0, `the plan names its time zone: ${J(h.plan().zone)}`);
  assert.strictEqual(h.plan().zone, Intl.DateTimeFormat().resolvedOptions().timeZone);
  const hass = () => h.card()._hass;
  const tankRec = (id) => h.card()._items("todo.fish_tanks").find((x) => JSON.parse(x.description).id === id);
  const upd = async (id, change) => { const r = tankRec(id); const d = { ...JSON.parse(r.description), ...change, updated: Date.now() }; await hass().callService("todo", "update_item", { entity_id: "todo.fish_tanks", item: r.uid, description: J(d) }); };
  let n = h.st.plans.length;
  const fresh = async (what) => { await tick(2300); assert.ok(h.st.plans.length > n, `${what}: a new plan was handed over`); n = h.st.plans.length; };

  // a log entry: A's water change done today, so A isn't due
  await hass().callService("todo", "add_item", { entity_id: "todo.fish_log", item: "wc", description: J({ id: "app-1", tankId: "ta", type: "wc", date: today, pct: 25, sortKey: Number(today.replace(/-/g, "")) * 1000, updated: Date.now(), v: 1 }) });
  await fresh("a log entry");
  assert.deepStrictEqual(keysToday(), ["wc|tb", "wc|tc"], "logged: A's task gone");

  // Water Change Every changed: B every 30 days, so not due
  await upd("tb", { wcDays: 30 }); await fresh("an edited interval");
  assert.deepStrictEqual(keysToday(), ["wc|tc"], "B every 30 days: not due");

  // C archived (frozen): nothing
  await upd("tc", { archived: true }); await fresh("an archived tank");
  assert.deepStrictEqual(keysToday(), [], "archived: no reminder");
  assert.ok(!h.plan().days.some((d) => d.tasks.some((r) => r.key === "wc|tc")), "and none on later days");
  await upd("tc", { archived: false }); await fresh("unarchived");
  assert.deepStrictEqual(keysToday(), ["wc|tc"], "back");

  // C deleted
  await hass().callService("todo", "remove_item", { entity_id: "todo.fish_tanks", item: tankRec("tc").uid }); await fresh("a deleted tank");
  assert.ok(!h.plan().days.some((d) => d.tasks.some((r) => r.key === "wc|tc")), "deleted: no reminder, any day");

  // a change just before Siphon goes to the background: handed over at once, not 2 s later
  await upd("tb", { wcDays: 7 });
  await tick(100);
  Object.defineProperty(h.w.document, "hidden", { value: true, configurable: true });
  h.w.document.dispatchEvent(new h.w.Event("visibilitychange"));
  await tick(150);
  assert.ok(h.st.plans.length > n, "handed over as Siphon went to the background");
  assert.deepStrictEqual(keysToday(), ["wc|tb"], "with the change in it");
  n = h.st.plans.length;
  await tick(2300);
  assert.strictEqual(h.st.plans.length, n, "and not a second time from the cancelled timer");
  Object.defineProperty(h.w.document, "hidden", { value: false, configurable: true });

  // the app's source: a restored backup and an import tell the card (local.notify), which hands over a new plan
  const app = read("app/www/app.js");
  assert.ok(/function changedOnPhone\(\) \{[\s\S]{0,200}remLater\(\)/.test(app), "every change on the phone reschedules");
  assert.ok(/createLocalHass\(store, FishLogic, \{ onChange: \(\) => changedOnPhone\(\) \}\)/.test(app), "local.notify → changedOnPhone");
  assert.ok((app.match(/if \(local\) local\.notify\(\);/g) || []).length >= 5, "restore / import / undo paths notify");
  assert.ok(/addListener\("resume", \(\) => \{[^\n]*remLater\(\)/.test(app), "a resume reschedules (iPhone: refills the 64)");
})().then(async () => {
  // ---- 100 tanks due on the same day: the 5 most overdue and one +95 More Due Today (more than 5 tasks, test5951; was the
  // day's summary only until Jan 1 2027), every tank
  // still named in the day's text ----
  const tanks = [], log = [];
  for (let i = 0; i < 100; i++) { tanks.push(rec(`T${i}`, { id: `t${i}`, name: `T${i}`, group: "Fish", wcDays: 7 })); log.push(rec("wc", { id: `l${i}`, tankId: `t${i}`, type: "wc", date: ago(7), pct: 25, sortKey: 1 })); }
  function ago(n) { const t = new Date(); t.setDate(t.getDate() - n); return ymd(t); }
  const h = await boot({ tanks, log }, { pref: { on: true, time: "23:59" } });
  await tick(2900);
  const p = h.plan(), today = ymd(new Date()), d0 = p.days.find((d) => d.date === today);
  assert.ok(d0 && d0.remind, "today reminds");
  assert.ok(d0.tasks.length === 5 && d0.more === 95, `5 tasks and +95 More, not 100 tasks: ${d0.tasks.length} +${d0.more}`);
  assert.ok(d0.lines.length <= 3 && /^Water Changes? Due: /.test(d0.lines[0]) && /\+\d+/.test(d0.lines[0]), `one line names them, with +N: ${J(d0.lines)}`);
  assert.ok(p.days.every((d) => d.tasks.length <= 5), "every day");
  assert.ok(p.days.length <= 14, "two weeks at most");
  console.log("test871 ok");
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
