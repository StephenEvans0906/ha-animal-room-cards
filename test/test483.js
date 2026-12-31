// Smart Reminders (test483): the phone nudges (Siphon Pro, with Phone Reminders). card.habitSchedule(14) gives, per day,
// the tasks with no fixed schedule past their usual that day (first late day, then every few days, three at most);
// app.js remPlan puts them on that day's one reminder as lines (never a notification per nudge, never a task row), up
// to 3 then "+N More Past Their Usual". "🔁 Usual Rhythm" turns them off; a kind turned off (Water Changes) turns its
// nudges off too; a quiet day doesn't remind; Free sends nothing; a scheduled task never nudges (its schedule reminds).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const ymd = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
const dayOf = (n) => { const t = new Date(); t.setDate(t.getDate() + n); return ymd(t); };

async function boot(lists, { build = { number: 5, commit: "abcdef1234", date: "2026-12-17", store: "test" }, pref = { on: true, time: "23:59" }, opts = null, pro = null } = {}) {
  const files = {};
  for (const k of ["tanks", "log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = J(lists[k] || []);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const st = { plans: [] };
  const LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() { return {}; }, async cancel() {}, async getPending() { return { notifications: [] }; } };
  const SiphonReminders = {
    async set({ plan }) { const p = JSON.parse(plan); st.plans.push(p); return { ok: true, enabled: true, exact: false, next: 0 }; },
    async status() { return { ok: true, enabled: true, exact: false, next: 0 }; }, async openSettings() { return { ok: true }; }, async test() { return { ok: true }; }, addListener() { return { remove() {} }; },
  };
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } }, LocalNotifications, SiphonReminders } };
  if (pref) w.localStorage.setItem("fishroom/pref.reminders", J(pref));
  if (opts) w.localStorage.setItem("fishroom/pref.remopts", J(opts));
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  if (pro === false) w.localStorage.setItem("fishroom/pref.previewFree", "1");
  w.ARC_DEVICE_DATES = true;
  // as index.html loads them: the card first, habits.js after it (the card reads window.SiphonHabits when it draws)
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/habits.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  const card = () => [...w.document.querySelectorAll("*")].find((e) => e._state && e.widgetRows);
  return { w, st, card, $: (id) => w.document.getElementById(id), toastText: () => w.document.getElementById("toasttext").textContent, plan: () => st.plans[st.plans.length - 1] };
}
const click = async (el, ms = 520) => { el.click(); await tick(ms); };

(async () => {
  // index.html loads habits.js (and after the card, which only reads it when it draws)
  assert.ok(/<script src="habits\.js"><\/script>/.test(read("app/www/index.html")), "index.html loads habits.js");
  assert.ok(read("build/build.js").includes('"app/www/habits.js"'), "the dashboard bundle has it");
  assert.ok(read("dist/ha-animal-room-cards.js").includes("window.SiphonHabits") || read("dist/ha-animal-room-cards.js").includes("root.SiphonHabits"), "built into dist");

  // Black Rose: no schedule, a water change every 6 days, the last 5 days ago: late from day 8 = in 3 days, again on day 14
  // Nano: no schedule, its FX4 every 10 days, last 9 days ago: late from day 14 = in 5 days
  // Dutch: a 7-day schedule (its own reminders), changed every 5 days, last 9 days ago: never a nudge
  // Old: archived, long past its usual: never
  const L = []; let k = 0;
  const gaps = (tankId, type, gs, since, x = {}) => { const ds = [-since]; for (let i = gs.length - 1; i >= 0; i--) ds.unshift(ds[0] - gs[i]); ds.forEach((n) => L.push(rec(type, { id: `l${++k}`, tankId, type, date: dayOf(n), sortKey: k, ...x }))); };
  gaps("br", "wc", [6, 6, 6, 6], 5, { pct: 30 }); gaps("nano", "filter", [10, 10, 10], 9, { what: "FX4" }); gaps("du", "wc", [5, 5, 5, 5], 9); gaps("old", "wc", [4, 4, 4], 8);
  // a fourth and fifth tank late the same day as Black Rose: 3 lines, then "+1 More"
  gaps("t4", "wc", [6, 6, 6], 5); gaps("t5", "wc", [6, 6, 6], 5); gaps("t6", "wc", [6, 6, 6], 5);
  const tanks = [rec("Black Rose", { id: "br", name: "Black Rose", group: "Fish", wcDays: 0 }), rec("Nano", { id: "nano", name: "Nano", group: "Fish", wcDays: 0, equipmentList: [{ name: "FX4", kind: "canister" }] }),
    rec("Dutch", { id: "du", name: "Dutch", group: "Fish", wcDays: 7 }), rec("Old", { id: "old", name: "Old", group: "Fish", wcDays: 0, archived: true }),
    rec("Four", { id: "t4", name: "Four", group: "Fish", wcDays: 0 }), rec("Five", { id: "t5", name: "Five", group: "Fish", wcDays: 0 }), rec("Six", { id: "t6", name: "Six", group: "Fish", wcDays: 0 })];

  {
    const h = await boot({ tanks, log: L });
    await tick(2700); // remApply 2.5 s after start
    const c = h.card();
    const hs = c.habitSchedule(14);
    assert.strictEqual(J(hs.map((x) => x.date)), J([dayOf(3), dayOf(5), dayOf(9)]), J(hs));
    assert.strictEqual(J(hs[0].items.map((x) => x.text)), J(["Black Rose: Water Change usually every 6 days, it's been 8.", "Four: Water Change usually every 6 days, it's been 8.", "Five: Water Change usually every 6 days, it's been 8.", "Six: Water Change usually every 6 days, it's been 8."]), J(hs[0]));
    assert.strictEqual(J(hs[1].items.map((x) => [x.kind, x.tank, x.text])), J([["gear", "nano", "Nano: FX4 usually every 10 days, it's been 14."]]));
    assert.ok(hs[2].items.some((x) => x.text === "Black Rose: Water Change usually every 6 days, it's been 14."), "again on day 14");
    assert.ok(!hs.some((d) => d.items.some((x) => ["du", "old"].includes(x.tank))), "a scheduled or archived tank never nudges");

    const p = h.plan(); assert.ok(p && p.pro, J(p));
    const d3 = p.days.find((x) => x.date === dayOf(3));
    assert.ok(d3, `a reminder day made for the nudges: ${J(p.days.map((x) => x.date))}`);
    assert.strictEqual(J(d3.lines), J(["Water Change Due: Dutch", "Black Rose: Water Change usually every 6 days, it's been 8.", "Four: Water Change usually every 6 days, it's been 8.", "Five: Water Change usually every 6 days, it's been 8.", "+1 More Past Their Usual"]), J(d3));
    assert.strictEqual(d3.remind, true); assert.strictEqual(J(d3.tasks.map((r) => r.key)), J(["wc|du"]), "the nudges join the day's one reminder, never a task row of their own");
    assert.strictEqual(new Date(d3.at).getHours(), 23, "at the reminder time");
    const d5 = p.days.find((x) => x.date === dayOf(5));
    assert.ok(d5 && d5.lines.includes("Nano: FX4 usually every 10 days, it's been 14."), J(d5));
    // Dutch's own schedule reminds on its due day (already late): its usual isn't added to it
    assert.ok(!p.days.some((x) => x.lines.some((l) => /^Dutch: /.test(l))), "no nudge line for a scheduled tank");
    // the setting: a 7th chip, on by default
    const chip = h.$("remkinds").querySelector('[data-k="habit"]');
    assert.ok(chip && chip.textContent === "🔁 Usual Rhythm" && chip.getAttribute("aria-pressed") === "true", chip && chip.outerHTML);

    // Water Changes off: water change nudges go, the FX4 one stays
    await click(h.$("remkinds").querySelector('[data-k="wc"]')); await tick(2200);
    let q = h.plan();
    assert.ok(!q.days.some((x) => x.lines.some((l) => /Water Change Usually/.test(l))), "water change nudges follow Water Changes");
    assert.ok(q.days.find((x) => x.date === dayOf(5)).lines.includes("Nano: FX4 usually every 10 days, it's been 14."));
    await click(h.$("remkinds").querySelector('[data-k="wc"]')); await tick(2200);
    // Usual Rhythm off: none at all
    await click(h.$("remkinds").querySelector('[data-k="habit"]')); await tick(2200);
    assert.strictEqual(h.toastText(), "✅ Usual Rhythm: No Reminders");
    q = h.plan();
    assert.ok(!q.days.some((x) => x.lines.some((l) => /Usually|Past Their Usual/.test(l))), J(q.days));
    assert.strictEqual(J(q.days.find((x) => x.date === dayOf(3)).lines), J(["Water Change Due: Dutch"]), "only the schedule's line left");
    await click(h.$("remkinds").querySelector('[data-k="habit"]')); await tick(2200);
    // a quiet day: the nudge day doesn't remind
    const qd = new Date(); qd.setDate(qd.getDate() + 3);
    h.w.localStorage.setItem("fishroom/pref.remopts", J({ quiet: [qd.getDay()] }));
    await click(h.$("remkinds").querySelector('[data-k="habit"]')); await click(h.$("remkinds").querySelector('[data-k="habit"]')); await tick(2200);
    q = h.plan(); const dq = q.days.find((x) => x.date === dayOf(3));
    assert.ok(dq && dq.remind === false, `quiet day: ${J(dq)}`);
    // logging the water change takes Black Rose's nudges away (the plan is made again on every change)
    const res = await c._script("fish_log", { tank: "br", type: "wc", pct: 30 });
    assert.ok(res.ok, J(res)); await tick(2600);
    q = h.plan();
    assert.ok(!q.days.some((x) => x.date <= dayOf(6) && x.lines.some((l) => /^Black Rose/.test(l))), `logged: no nudge before day 8 again: ${J(q.days.map((x) => [x.date, x.lines]))}`);
  }
  // ---- Siphon Free: only the daily summary of tasks due (1.0.4), so no nudges in it; the in-app lines stay ----
  {
    const h = await boot({ tanks, log: L }, { build: { number: 5, commit: "abcdef1234", date: "2026-12-17", store: "play" } });
    await tick(2700);
    const p = h.plan();
    assert.ok(!p || p.pro === false || !(p.days || []).length || (p.free === true && p.days.every((d) => d.tasks.length === 0 && d.lines.every((l) => /^\d+ Jobs? Due Today: /.test(l)))), `free: no nudges scheduled: ${J(p)}`);
    const c = h.card(); c._state.open = "u-br"; c._render(); await tick(20);
    // in the app the card renders in the page (no shadow DOM in jsdom's rig? it has one)
    const root = c.shadowRoot || c;
    assert.ok((root.querySelector(".habs") || {}).textContent, "free: the in-app rhythm shows");
    assert.ok(!root.querySelector(".habs").textContent.includes("Pro"), "no Pro upsell or dead button in it");
  }
  console.log("test483 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
