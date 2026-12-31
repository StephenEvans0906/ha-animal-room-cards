// Reminders you can act on (test311): the app hands the native SiphonReminders plugin a plan (one task per thing due,
// the day's summary lines, the reminder time), from the Phone Reminders settings: which kinds remind, quiet days, one
// per task or one summary; Free sends none; the Android notification permission is asked when they're turned on, a
// refusal is explained with a button to Android's settings, and they turn on once it's allowed there.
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
const click = async (el, ms = 520) => { el.click(); await tick(ms); };

(async () => {
  const today = ymd(new Date()), ago = (n) => { const t = new Date(); t.setDate(t.getDate() - n); return ymd(t); };
  const tanks = [rec("A", { id: "ta", name: "A", group: "Fish", wcDays: 30, feedDays: 1 }), rec("B", { id: "tb", name: "B", group: "Fish", wcDays: 30, testDays: 7 })];
  const log = [rec("wc", { id: "la", tankId: "ta", type: "wc", date: ago(30), pct: 25, sortKey: 1 }), rec("wc", { id: "lb", tankId: "tb", type: "wc", date: ago(27), sortKey: 1 })];
  const supplies = [rec("Flakes", { id: "s1", name: "Flakes", qty: 1, low: 2, unit: "jar" })];
  const lists = { tanks, log, supplies };
  const wd = new Date().getDay();

  // ---- turned on (Pro): one task per thing due, the same rows as the widget, the old daily ones cancelled ----
  {
    const h = await boot(lists, { pref: { on: false, time: "23:59" } });
    assert.ok(h.$("remopts").classList.contains("hidden"), "settings hidden while off");
    await click(h.$("remtoggle"));
    assert.strictEqual(h.st.request, 1, "asked for the notification permission when turned on");
    assert.ok(/✅ Phone Reminders On: 11:59 PM/.test(h.toastText()), h.toastText());
    const p = h.plan();
    assert.ok(p && p.pro === true && p.single === false && p.time === "23:59" && p.v === 1, J(p));
    const d0 = p.days.find((d) => d.date === today);
    assert.ok(d0 && d0.remind === true, `today reminds: ${J(d0)}`);
    const at = new Date(d0.at); assert.ok(at.getHours() === 23 && at.getMinutes() === 59, "at the reminder time");
    assert.strictEqual(J(d0.tasks.map(({ due, ...r }) => r)), J(h.card().widgetRows()), "today's tasks are exactly the widget's rows"); // (each also says the day it became due: a Log It since then covers it)
    assert.ok(d0.tasks.every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.due) && r.due <= today), "each task says when it became due");
    assert.ok(d0.tasks.some((r) => r.key === "wc|ta" && r.log.type === "wc" && r.log.pct === 25), "the usual %");
    assert.ok(d0.tasks.some((r) => r.key === "feed|ta"), "feeding");
    assert.ok(d0.lines.includes("Water Change Due: A") && d0.lines.some((l) => /^Supply Low: Flakes/.test(l)), `summary lines: ${J(d0.lines)}`);
    const d3 = p.days.find((d) => d.date === ymd(new Date(Date.now() + 3 * 864e5)));
    assert.ok(d3 && d3.tasks.some((r) => r.key === "wc|tb"), "a later day's water change is a task that day");
    assert.ok(h.st.cancel.some((o) => o.notifications.length === 14 && o.notifications[0].id === 7000), "the old daily reminders are cancelled");
    assert.ok(!h.st.schedule.some((o) => o.notifications.some((n) => n.id >= 7000 && n.id < 7014)), "no old daily ones scheduled");
    assert.ok(/^Next Reminder: .+ At 11:59 PM\.$/.test(h.$("remstatus").textContent), h.$("remstatus").textContent);
    // the settings
    assert.ok(!h.$("remopts").classList.contains("hidden"), "settings shown");
    const kinds = [...h.$("remkinds").querySelectorAll("button")];
    assert.strictEqual(kinds.map((b) => b.textContent).join("|"), "💧 Water Changes|🚰 Top Offs|🍤 Feeding|🧽 Gear|💊 Doses|🧪 Tests|🩹 Treatments|🔁 Usual Rhythm"); // (Usual Rhythm: Smart Reminders, test483)
    assert.ok(kinds.every((b) => b.getAttribute("aria-pressed") === "true"), "every kind on by default");
    assert.ok([...h.$("remquiet").querySelectorAll("button")].every((b) => b.getAttribute("aria-pressed") === "false"), "no quiet days by default");
    assert.strictEqual(h.$("remstyle").querySelector('[aria-pressed="true"]').dataset.v, "each", "one per task by default");

    // a kind off: no tasks and no line for it; back on
    await click(h.$("remkinds").querySelector('[data-k="feed"]'));
    assert.strictEqual(h.toastText(), "✅ Feeding: No Reminders");
    assert.strictEqual(JSON.parse(h.w.localStorage.getItem("fishroom/pref.remopts")).kinds.feed, false);
    await tick(2200);
    let q = h.plan().days.find((d) => d.date === today);
    assert.ok(!q.tasks.some((r) => r.key.startsWith("feed|")) && !q.lines.some((l) => /^Feeding/.test(l)), `feeding left out: ${J(q)}`);
    assert.ok(q.tasks.some((r) => r.key === "wc|ta"), "the rest stay");
    assert.strictEqual(h.$("remkinds").querySelector('[data-k="feed"]').getAttribute("aria-pressed"), "false");
    await click(h.$("remkinds").querySelector('[data-k="feed"]')); await tick(2200);
    assert.strictEqual(h.toastText(), "✅ Feeding: Reminders On");
    assert.ok(h.plan().days.find((d) => d.date === today).tasks.some((r) => r.key === "feed|ta"));

    // today a quiet day: no reminder today, its tasks kept (a snooze checks them), Supplies Low moves to the next reminder
    await click(h.$("remquiet").querySelector(`[data-d="${wd}"]`)); await tick(2200);
    assert.ok(/^✅ No Reminders On \w+days$/.test(h.toastText()), h.toastText());
    q = h.plan().days.find((d) => d.date === today);
    assert.ok(q.remind === false && q.tasks.length > 0, `quiet today: ${J(q)}`);
    const tom = ymd(new Date(Date.now() + 864e5)), nx = h.plan().days.find((d) => d.date === tom);
    assert.ok(nx && nx.remind && nx.lines.some((l) => /^Supply Low: Flakes/.test(l)), `supplies on tomorrow's reminder: ${J(nx)}`);
    assert.ok(/^No Reminders On \w{3}: /.test(h.$("remquiethint").textContent), h.$("remquiethint").textContent);
    // every day quiet is refused
    for (let i = 0; i < 7; i++) if (i !== wd) await click(h.$("remquiet").querySelector(`[data-d="${i}"]`), 30);
    await tick(600);
    assert.strictEqual(h.toastText(), "⚠️ Leave At Least One Day For Reminders, Or Turn Them Off");
    assert.strictEqual(JSON.parse(h.w.localStorage.getItem("fishroom/pref.remopts")).quiet.length, 6);
    h.w.localStorage.setItem("fishroom/pref.remopts", J({ quiet: [] }));

    // one summary instead of one per task
    await click(h.$("remstyle").querySelector('[data-v="single"]')); await tick(2200);
    assert.strictEqual(h.toastText(), "✅ One Summary Notification A Day");
    assert.strictEqual(h.plan().single, true);
    assert.strictEqual(h.$("remstyle").querySelector('[aria-pressed="true"]').dataset.v, "single");
    await click(h.$("remstyle").querySelector('[data-v="single"]'), 200);
    assert.strictEqual(h.toastText(), "✅ Already One Summary Notification A Day", "a tap on the chosen one still answers");

    // Send A Test Reminder goes through the native side (the reminders' own channel)
    await click(h.$("remtest"), 200);
    assert.strictEqual(h.st.tests, 1); assert.ok(/Test Reminder Coming In 5 Seconds/.test(h.toastText()));
    assert.ok(!h.st.schedule.some((o) => o.notifications.some((n) => n.id === 7099)), "not the old test notification");

    // turned off: an empty plan (nothing posts), settings hidden
    await click(h.$("remtoggle"));
    assert.ok(/Phone Reminders Off/.test(h.toastText()));
    assert.ok(h.plan().pro === false && h.plan().days.length === 0, J(h.plan()));
    assert.ok(h.$("remopts").classList.contains("hidden"));
  }

  // ---- Siphon Free: the daily summary only (no tasks: no Log It or Snooze); settings never shown (1.0.4, test5950) ----
  {
    const h = await boot(lists, { pref: { on: true, time: "23:59" } });
    await click(h.$("propreview")); await tick(2300); // Preview Free (a test build)
    assert.ok(h.w.SiphonPro.active === false);
    assert.ok(/Turn Off Phone Reminders/.test(h.$("remtoggle").textContent), h.$("remtoggle").textContent);
    assert.ok(h.plan().pro === true && h.plan().free === true && h.plan().single === true && h.plan().days.every((d) => d.tasks.length === 0 && d.lines.filter((l) => !/^Suppl(y|ies) /.test(l)).length === 1), "Free: the summary (and a low supply: Duet E12 #4): " + J(h.plan()));
    assert.ok(h.$("remopts").classList.contains("hidden"));
    assert.ok(!h.$("remfree").classList.contains("hidden"), "what Free gets");
    await click(h.$("remtoggle"));
    assert.ok(/Phone Reminders Off/.test(h.toastText()), h.toastText());
    assert.ok(h.plan().pro === false && h.plan().days.length === 0, "off: nothing planned");
  }

  // ---- refused: explained, a button to Android's settings, and on once allowed there ----
  {
    const h = await boot(lists, { perm: "denied", pref: { on: false, time: "23:59" } });
    await click(h.$("remtoggle"));
    assert.ok(/Android blocked notifications for Siphon/i.test(h.toastText()), h.toastText());
    assert.strictEqual(JSON.parse(h.w.localStorage.getItem("fishroom/pref.reminders")).on, false, "still off");
    assert.ok(/Open Notification Settings/.test(h.$("remstatus").textContent), h.$("remstatus").textContent);
    assert.ok(!h.$("remsettings").classList.contains("hidden"), "the settings button");
    await click(h.$("remsettings"));
    assert.strictEqual(h.st.settings, 1); assert.ok(/Opening Android's Notification Settings/.test(h.toastText()));
    // allowed in Android settings, then back in Siphon
    h.st.perm = "granted";
    h.w.dispatchEvent(new h.w.Event("focus")); await tick(500);
    assert.strictEqual(JSON.parse(h.w.localStorage.getItem("fishroom/pref.reminders")).on, true, "turned on");
    assert.ok(h.plan() && h.plan().pro === true, "planned");
    assert.ok(/Phone Reminders On/.test(h.toastText()), h.toastText());
    assert.ok(h.$("remsettings").classList.contains("hidden"));
    // on, then blocked by Android: Allow Notifications, the settings button, settings hidden
    h.st.perm = "denied";
    h.w.dispatchEvent(new h.w.Event("focus")); await tick(200);
    assert.strictEqual(h.$("remtoggle").textContent, "Allow Notifications");
    assert.ok(!h.$("remsettings").classList.contains("hidden") && h.$("remopts").classList.contains("hidden"));
  }

  // ---- the wiring: the plugin is used whenever it's there; the plan comes from card.widgetRows(date) ----
  const app = read("app/www/app.js");
  assert.ok(/card\.widgetRows\(date\)/.test(app), "rows for each day from the card");
  assert.ok(/RN\.set\(\{ plan: JSON\.stringify/.test(app));
  console.log("test311 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
