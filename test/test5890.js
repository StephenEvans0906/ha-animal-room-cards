// Siphon's phone reminders follow every change at once (test5890; sim users s-betta, s-fishroom, s-planted, Dec 30 2026).
// The plan the native SiphonReminders gets is worked out again right after a log, an Undo and on open, with no timer in
// between (a phone that locks or kills Siphon a second after a log, or a harness whose page timers run late, still gets the
// new plan); nothing is planned before the phone's data is read (an empty plan would cancel every reminder). A day's
// "Overdue Nd" is that day's own words (worked out per day), and a task that's logged leaves every day of the plan.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const plans = [];
  const stubs = (w) => {
    w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "23:59" }));
    w.SIPHON_REM_GROUP_MAX = 99; // (per-task days are checked here; more than 5 at once is the 5 most overdue plus +N More: test5951)
    w.Capacitor.Plugins.LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } };
    w.Capacitor.Plugins.SiphonReminders = { async set({ plan }) { plans.push(JSON.parse(plan)); return { ok: true, next: 0 }; }, async status() { return { ok: true, enabled: true, next: 0 }; }, async openSettings() {}, async test() {}, addListener() { return { remove() {} }; } };
  };
  const h = await boot({ before: stubs });
  // no plan from empty data: every plan sent is a Pro one or none at all before the data is read
  assert.ok(plans.every((p) => p.pro === true || p.days.length === 0), "no Free plan while Pro was still unknown");
  await seed(h);
  await h.tick(120); // (well under the old 2 s wait: no timer stands between a change and the new plan)
  const last = () => plans[plans.length - 1];
  const dayOf = (p, date) => p.days.find((d) => d.date === date);
  const ymd = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  const today = ymd(new Date()), later = (n) => { const t = new Date(); t.setDate(t.getDate() + n); return ymd(t); };
  assert.ok(last() && last().pro === true, `a Pro plan right after the seed's logs: ${plans.length}`);
  const keyIn = (p, key) => p.days.filter((d) => d.tasks.some((r) => r.key === key)).map((d) => d.date);
  // Murder Bowl's water change (last Dec 1, every 10 days): overdue today and on every later day of the plan, each day
  // with its own count ("Overdue Nd" grows by one a day: never one day's words copied onto the next)
  const t = h.card()._model().tanks.find((x) => x.name === "Murder Bowl");
  const wcKey = `wc|${t.id}`;
  const before = keyIn(last(), wcKey);
  assert.ok(before.includes(today) && before.includes(later(3)), `the overdue water change is on today's and later days' reminders: ${J(before)}`);
  const late = (date) => (dayOf(last(), date).tasks.find((r) => r.key === wcKey) || {}).late;
  assert.strictEqual(late(later(3)) - late(today), 3, "each day says its own Overdue count");
  // ---- a log: the new plan comes at once and the task is gone from every day ----
  const n0 = plans.length;
  const r = await h.send("fish_log", { tank: "Murder Bowl", type: "wc", pct: 50 });
  assert.ok(r && r.ok !== false, J(r));
  await h.tick(120);
  assert.ok(plans.length > n0, "a new plan right after the log");
  // (every 10 days: next due 10 days from today, and only from then on)
  assert.ok(keyIn(last(), wcKey).every((d) => d >= later(10)) && !keyIn(last(), wcKey).includes(today), `logged: no day before it's due again still asks for it: ${J(keyIn(last(), wcKey))}`);
  assert.ok(!last().days.some((d) => d.date < later(11) && d.tasks.some((x) => x.key === wcKey && x.late > 0)), "no Overdue for the logged task");
  // ---- Undo: back on today's reminder at once ----
  const id = r.id || (h.recs("log").filter((x) => x.d.type === "wc" && x.d.date === today).pop() || {}).uid;
  assert.ok(id, "the new entry's id");
  const n1 = plans.length;
  await h.card()._undo("todo.fish_log", id);
  await h.tick(120);
  assert.ok(plans.length > n1, "a new plan right after Undo");
  assert.ok(keyIn(last(), wcKey).includes(today), `undone: due again today: ${J(keyIn(last(), wcKey))}`);
  // ---- several changes in a row: one plan for them, not one each (one is queued at a time) ----
  const n2 = plans.length;
  for (const tk of ["Black Rose", "Lotl Lounge", "Murder Bowl"]) h.send("fish_log", { tank: tk, type: "feed" });
  await h.tick(200);
  assert.ok(plans.length - n2 >= 1 && plans.length - n2 <= 3, `a few plans for 3 quick logs: ${plans.length - n2}`);
  // ---- open: a second start with the same phone data plans at once (well before the 2.5 s start timer) ----
  const files = { ...h.files };
  plans.length = 0;
  const g = await boot({ files, before: stubs });
  await g.tick(100);
  // (app-boot's build.json can't be read, so Pro is "no" until the test sets it: the open's plan is a Free one, but it
  // came at once, not 2.5 s later)
  assert.ok(plans.length >= 1, `planned on open: ${plans.length}`);
  plans.length = 0; g.w.SiphonPro.active = true; g.w.dispatchEvent(new g.w.Event("online")); // (any change: here a log)
  await g.send("fish_log", { tank: "Black Rose", type: "feed" }); await g.tick(120);
  assert.ok(plans.some((p) => p.pro === true && p.days.length), "Pro: the next change plans again at once");
  console.log("test5890 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
