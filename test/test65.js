// Phone Reminders (Siphon Pro): the card's dueSchedule(), and the app's Phone Data section that schedules local notifications.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

async function boot(lists, { build = { number: 5, commit: "abcdef1234", date: "2026-12-17", store: "test" }, perm = "granted", noPlugin = false, pref = null } = {}) {
  const files = {};
  for (const k of ["tanks", "log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = J(lists[k] || []);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const calls = { schedule: [], cancel: [], request: 0 };
  const LocalNotifications = {
    async requestPermissions() { calls.request++; return { display: perm }; },
    async checkPermissions() { return { display: perm }; },
    async schedule(o) { calls.schedule.push(o); return {}; },
    async cancel(o) { calls.cancel.push(o); },
    async getPending() { const last = calls.schedule.filter((o) => o.notifications.some((n) => n.id < 7014)).pop(); return { notifications: last ? last.notifications : [] }; },
    async checkExactNotificationSetting() { return { exact_alarm: "denied" }; },
  };
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } }, ...(noPlugin ? {} : { LocalNotifications }) } };
  if (pref) w.localStorage.setItem("fishroom/pref.reminders", J(pref));
  w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  return { w, calls, $: (id) => w.document.getElementById(id), toastText: () => w.document.getElementById("toasttext").textContent };
}
const now = () => new Date(), pad = (n) => String(n).padStart(2, "0");

(async () => {
  // ---- dueSchedule wording ----
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.ARC_DEVICE_DATES = true;
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
    w.customElements.define("ha-card", class extends w.HTMLElement {});
    const { todayStr, addDays } = w.ARC, today = todayStr();
    const mk = (tanks, log = [], supplies = []) => {
      const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ask: false });
      const lists = { "todo.fish_tanks": tanks, "todo.fish_log": log, "todo.fish_supplies": supplies };
      c.hass = { states: {}, callService: async () => ({}), connection: { subscribeMessage: async () => () => {}, sendMessagePromise: async () => ({}) } };
      c._items = (e) => lists[e] || []; c._state = c._state || {};
      return c;
    };
    const T = (n, x = {}) => rec(`T${n}`, { id: `t${n}`, name: `T${n}`, group: "Fish", wcDays: 30, ...x });
    const wc = (id, d) => rec("wc", { id: `l${id}${d}`, tankId: id, type: "wc", date: d, sortKey: 1 });
    const c = mk([T(1), T(2), T(3, { wcDays: 0 }), T(4, { archived: true }), T(5, { planned: true })],
      [wc("t1", addDays(today, -30)), wc("t2", addDays(today, -30)), wc("t3", addDays(today, -90)), wc("t4", addDays(today, -90)), wc("t5", addDays(today, -90))]);
    const s = c.dueSchedule(14).map(({ named, ...x }) => x);
    assert.strictEqual(s.length, 14, J(s));
    assert.strictEqual(J(s[0]), J({ date: today, text: "2 Water Changes Due" }), "plural; wcDays 0, archived and planned left out");
    const c1 = mk([T(1), T(2)], [wc("t1", addDays(today, -30)), wc("t2", addDays(today, -27))]);
    const s1 = c1.dueSchedule(14).map(({ named, ...x }) => x);
    assert.strictEqual(s1[0].text, "1 Water Change Due"); assert.strictEqual(s1[2].text, "1 Water Change Due");
    assert.strictEqual(J(s1[3]), J({ date: addDays(today, 3), text: "2 Water Changes Due" }));
    const c2 = mk([T(1, { wcDays: 0, equipmentList: [{ name: "Filter", kind: "filter", every: 30, last: addDays(today, -30) }, { name: "Pump", every: 30, last: addDays(today, -29) }], feedDays: 1 })], [], [rec("Food", { id: "s1", qty: 1, low: 2, unit: "bag" })]);
    const s2 = c2.dueSchedule(3);
    assert.strictEqual(s2[0].text, "1 Feeding Due · Gear Due On 1 Tank · 1 Supply Low", s2[0].text);
    assert.ok(!/Suppl/.test(s2[1].text), "supplies only on today's entry");
    assert.strictEqual(J(mk([T(1, { wcDays: 0 })]).dueSchedule(14)), "[]", "nothing due: no entries");
  }

  // ---- the app ----
  const Td = new JSDOM("").window; void Td;
  const probe = await boot({});
  const { todayStr, addDays } = probe.w.ARC, today = todayStr();
  const tanks = [rec("A", { id: "ta", name: "A", group: "Fish", wcDays: 30 }), rec("B", { id: "tb", name: "B", group: "Fish", wcDays: 30 })];
  const wc = (id, d) => rec("wc", { id: `l${id}`, tankId: id, type: "wc", date: d, sortKey: 1 });
  const log = [wc("ta", addDays(today, -30)), wc("tb", addDays(today, -27))];
  const lists = { tanks, log };

  // no plugin: section hidden
  { const h = await boot(lists, { noPlugin: true }); assert.ok(h.$("remcard").classList.contains("hidden"), "no plugin: hidden"); }

  // Pro: turn on at 23:59 (today's time has not passed)
  {
    const h = await boot(lists, { pref: { on: false, time: "23:59" } });
    assert.ok(!h.$("remcard").classList.contains("hidden")); assert.strictEqual(h.$("remtoggle").textContent, "Turn On Phone Reminders");
    h.$("remtoggle").click(); await tick(520);
    assert.strictEqual(h.calls.request, 1);
    assert.ok(/Phone Reminders On: 11:59 PM On Days Something Is Due/.test(h.toastText()), h.toastText());
    assert.strictEqual(h.w.localStorage.getItem("fishroom/pref.reminders"), J({ on: true, time: "23:59" }));
    const list = h.calls.schedule[h.calls.schedule.length - 1].notifications;
    assert.strictEqual(list.length, 14);
    assert.strictEqual(list.map((n) => n.id).join(), Array.from({ length: 14 }, (_, i) => 7000 + i).join());
    // the reminder names the tanks (W1 16), and largeBody carries it all
    assert.strictEqual(list[0].body, "Water Change Due: A"); assert.strictEqual(list[3].body, "Water Change Due: A, B"); assert.strictEqual(list[0].title, "Siphon");
    assert.strictEqual(list[3].largeBody, "Water Change Due: A, B");
    const d3 = list[3].schedule.at; assert.strictEqual(`${d3.getFullYear()}-${pad(d3.getMonth() + 1)}-${pad(d3.getDate())} ${pad(d3.getHours())}:${pad(d3.getMinutes())}`, `${addDays(today, 3)} 23:59`);
    assert.ok(h.calls.cancel.length && h.calls.cancel[0].notifications.length === 14, "cancels 7000-7013 first");
    // time change while on: reschedule + toast
    const n = h.calls.schedule.length;
    h.$("remtime").value = "07:30"; h.$("remtime").dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(300);
    assert.strictEqual(h.calls.schedule.length, n + 1); assert.ok(/7:30 AM On Days Something Is Due/.test(h.toastText()), h.toastText());
    const l2 = h.calls.schedule[n].notifications; assert.ok(l2.every((x) => x.schedule.at.getHours() === 7 && x.schedule.at.getMinutes() === 30));
    assert.ok(!l2.some((x) => x.id === 7000) || l2[0].schedule.at.getTime() > Date.now(), "a past today time is skipped");
    // turn off
    const c0 = h.calls.cancel.length;
    h.$("remtoggle").click(); await tick(520);
    assert.ok(h.calls.cancel.length > c0); assert.ok(/Phone Reminders Off/.test(h.toastText()));
    assert.strictEqual(JSON.parse(h.w.localStorage.getItem("fishroom/pref.reminders")).on, false);
  }
  // today's time already passed: today's entry skipped
  {
    const h = await boot(lists, { pref: { on: true, time: "00:00" } });
    h.$("remtoggle").click(); await tick(520); // off
    h.$("remtoggle").click(); await tick(520); // on again
    const list = h.calls.schedule[h.calls.schedule.length - 1].notifications;
    assert.strictEqual(list.length, 13); assert.strictEqual(list[0].id, 7001, "today skipped");
  }
  // permission denied: stays off
  {
    const h = await boot(lists, { perm: "denied" });
    h.$("remtoggle").click(); await tick(520);
    assert.ok(/Notifications are off for Siphon/i.test(h.toastText()), h.toastText());
    assert.strictEqual(h.calls.schedule.length, 0); assert.strictEqual(h.$("remtoggle").textContent, "Turn On Phone Reminders");
    assert.ok(!(h.w.localStorage.getItem("fishroom/pref.reminders") || "").includes('"on":true'));
  }
  // reminders on but Android blocks notifications: warned at start, button asks again, no test button
  {
    const h = await boot(lists, { perm: "denied", pref: { on: true, time: "23:59" } });
    await tick(3000);
    assert.ok(/Reminders Are On But Android Blocks Siphon/.test(h.toastText()), h.toastText());
    assert.strictEqual(h.$("remtoggle").textContent, "Allow Notifications");
    assert.ok(/Notifications are off for Siphon/.test(h.$("remstatus").textContent), h.$("remstatus").textContent);
    assert.ok(h.$("remtest").classList.contains("hidden"));
    const r0 = h.calls.request; h.$("remtoggle").click(); await tick(520);
    assert.strictEqual(h.calls.request, r0 + 1); assert.ok(/Android Still Blocks Them/.test(h.toastText()), h.toastText());
    assert.ok(JSON.parse(h.w.localStorage.getItem("fishroom/pref.reminders")).on, "still on: they come back once allowed");
    assert.ok(!h.$("remoff").classList.contains("hidden"), "blocked: can still turn them off");
    h.$("remoff").click(); await tick(520);
    assert.ok(/Phone Reminders Off/.test(h.toastText()), h.toastText()); assert.strictEqual(JSON.parse(h.w.localStorage.getItem("fishroom/pref.reminders")).on, false);
    assert.strictEqual(h.$("remtoggle").textContent, "Turn On Phone Reminders"); assert.ok(h.$("remoff").classList.contains("hidden"));
  }
  // allowed: the next reminder is shown, and a test reminder can be sent
  {
    const h = await boot(lists, { pref: { on: true, time: "23:59" } });
    await tick(3000);
    assert.ok(/^Next Reminder: .+ At 11:59 PM\.$/.test(h.$("remstatus").textContent), h.$("remstatus").textContent);
    assert.ok(!h.$("remtest").classList.contains("hidden"));
    h.$("remtest").click(); await tick(300);
    const t = h.calls.schedule[h.calls.schedule.length - 1].notifications[0];
    assert.strictEqual(t.id, 7099); assert.ok(/Test Reminder Coming In 5 Seconds/.test(h.toastText()), h.toastText());
  }
  // plugin error: one toast, no throw
  {
    const h = await boot(lists, {});
    h.w.Capacitor.Plugins.LocalNotifications.schedule = async () => { throw new Error("boom"); };
    h.$("remtoggle").click(); await tick(520);
    assert.ok(/Couldn't Set Phone Reminders: boom/.test(h.toastText()), h.toastText());
  }
  // free build (1.0.4): the daily summary is scheduled ("N Jobs Due Today: …"); Log It And Snooze opens the Pro sheet; Turn Off cancels
  {
    const h = await boot(lists, { build: { number: 5, commit: "abcdef1234", date: "2026-12-17", store: "play" }, pref: { on: true, time: "23:59" } });
    await tick(2800);
    assert.strictEqual(h.$("remtoggle").textContent, "Turn Off Phone Reminders");
    assert.ok(h.calls.schedule.length >= 1 && /^\d+ Jobs? Due Today: /.test(h.calls.schedule[h.calls.schedule.length - 1].notifications[0].body), JSON.stringify(h.calls.schedule));
    let asked = null; h.w.document.addEventListener("siphon-pro", (e) => { asked = e.detail; });
    h.$("remgopro").click(); await tick(100);
    assert.strictEqual(asked && asked.why, "reminders");
    const c0 = h.calls.cancel.length, s0 = h.calls.schedule.length;
    h.$("remtoggle").click(); await tick(520);
    assert.ok(h.calls.cancel.length > c0, "reminders cancelled"); assert.strictEqual(h.calls.schedule.length, s0);
    assert.strictEqual(h.calls.request, 0);
  }
  // app start: reminders already on are scheduled once the card has data
  {
    const h = await boot(lists, { pref: { on: true, time: "23:59" } });
    await tick(2800);
    assert.ok(h.calls.schedule.length >= 1 && h.calls.schedule[0].notifications[0].body === "Water Change Due: A");
  }
  console.log("test65 ok");
  process.exit(0);
})().catch((e) => { console.error("FAIL test65", e); process.exit(1); });
