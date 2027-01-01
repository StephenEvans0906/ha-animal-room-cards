// One daily summary in Corkbark and Leaflitter (test5952; 1.0.4; sims l-weekly25, l-seller, l-collector, c-breeder: one
// notification per colony / animal was 9-137 a night, and keepers turned reminders off; c-mixed15: Corkbark planned only 7
// days, so a keeper who opens it once a week had nothing for next week). By default each day with something due gets ONE
// notification at the chosen time ("🪲 4 Colonies To Tend: Misting 4 · …"; "6 Animals Due Today"), planned 14 days
// ahead and planned again after each log, so the next due day stays scheduled. One Per Colony / One Per Animal (off by
// default) brings back the per-colony / per-animal ones with their buttons (test4530, test4510).
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const iso = require("./iso-boot.js");
const ymd = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
(async () => {
  // ---- Corkbark: a weekly keeper (Sunday Dec 20 2026, 3 PM): 6 snakes fed every 7 days, all fed today ----
  const ln = { pending: new Map() };
  ln.requestPermissions = async () => ({ display: "granted" }); ln.registerActionTypes = async () => {};
  ln.getPending = async () => ({ notifications: [...ln.pending.values()] });
  ln.cancel = async ({ notifications }) => { notifications.forEach((n) => ln.pending.delete(n.id)); };
  ln.schedule = async ({ notifications }) => { for (const n of JSON.parse(JSON.stringify(notifications))) ln.pending.set(n.id, n); };
  ln.addListener = () => {};
  const t = await boot({}, new Date(2026, 11, 20, 15, 0).getTime(), (w) => { w.Capacitor = { isNativePlatform: () => false, Plugins: { LocalNotifications: ln } }; });
  t.R.db.settings.pro = true;
  const names = ["Ash", "Bo", "Cy", "Dot", "Eve", "Fig"];
  for (const n of names) await t.addAnimal(n, { a_feed: "7" });
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]'); await t.click('[data-act="remon"][data-v="1"]'); await t.sleep(80);
  assert.ok(!(t.R.db.settings.remind || {}).each, "One Per Animal is off by default");
  await t.click('[data-act="tab"][data-t="animals"]');
  for (const n of names) { await t.click(t.$$('[data-act="animal"]').find((b) => b.textContent.includes(n))); await t.click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]'); await t.click('[data-act="back"]'); }
  await t.sleep(80);
  const cb = () => [...ln.pending.values()].filter((n) => n.extra && n.extra.rem === "cb" && !n.extra.nudge); // (the last one, 14 days on, is test6605's)
  const byDay = (list) => { const m = new Map(); list.forEach((n) => { const d = n.extra.wall.slice(0, 10); m.set(d, (m.get(d) || 0) + 1); }); return m; };
  // after the last feed is logged: next Sunday is still scheduled, as one notification naming all six
  const sun = cb().filter((n) => n.extra.wall.slice(0, 10) === "2026-12-27");
  assert.strictEqual(sun.length, 1, `next Sunday: one notification: ${JSON.stringify(cb().map((n) => [n.extra.wall, n.title]))}`);
  assert.strictEqual(sun[0].title, "6 Animals Due Today");
  assert.ok(names.every((n) => sun[0].body.includes(n)) && !sun[0].actionTypeId && !sun[0].groupSummary, sun[0].body);
  assert.ok([...byDay(cb()).values()].every((k) => k === 1), "never more than one a day");
  // 14 days ahead: the Sunday after that too (still due, unfed) and nothing past day 14
  const last = cb().map((n) => n.extra.wall.slice(0, 10)).sort().pop();
  assert.ok(last >= "2027-01-02" && last <= "2027-01-02", `planned to day 14 (Jan 2): ${last}`);
  // One Per Animal: one per animal (with Fed / Refused) under a summary again
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]'); await t.click('[data-act="remeach"][data-v="1"]'); await t.sleep(80);
  assert.strictEqual(t.toast(), "✅ One Reminder Per Animal");
  assert.ok(cb().filter((n) => n.extra.wall.slice(0, 10) === "2026-12-27" && n.extra.animal).length === 5, "One Per Animal: the 5 most overdue of six");
  assert.ok(cb().some((n) => n.extra.wall.slice(0, 10) === "2026-12-27" && n.title === "+1 More Due Today"), "and +1 More Due Today (Stephen, Jan 1 2027: more than 5 due)");
  await t.click('[data-act="remeach"][data-v="0"]'); await t.sleep(80);
  assert.ok(byDay(cb()).get("2026-12-27") === 1, "back to one");

  // ---- Leaflitter: the sample colonies, all due: one notification a day, 14 days ahead ----
  const a = await iso.boot();
  await a.w.IsoApp.samples(); await iso.tick(250);
  a.w.localStorage.setItem("isopod/remind", "on");
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Rubber Ducky", event: "Note", note: "x" } });
  await iso.tick(1500);
  const lf = () => [...a.pending.values()].filter((n) => n.extra && n.extra.rem === "lf" && !n.extra.nudge);
  const lm = byDay(lf());
  assert.ok(lf().length >= 1 && [...lm.values()].every((k) => k === 1), `Leaflitter: one a day: ${JSON.stringify([...lm])}`);
  const first = lf().sort((x, y) => (x.extra.wall < y.extra.wall ? -1 : 1))[0];
  assert.ok(/^🪲 \d+ Colon(y|ies) To Tend: (Misting|Protein|Calcium|Top-Up) \d+( · (Misting|Protein|Calcium|Top-Up) \d+)*$/.test(first.title) && /^(Misting|Protein|Calcium|Top-Up): \S/.test(first.body), `${first.title} / ${first.body}`);
  assert.ok(!first.actionTypeId && !first.extra.bin && !first.group, "no buttons, no colony: a tap opens Today");
  const dayN = (d) => Math.round((new Date(`${d}T00:00:00`) - new Date("2026-12-24T00:00:00")) / 864e5);
  // every day of the next 14 with something due has its notification (to each colony's next due day), none past them
  const want = a.w.IsoApp.card.dueSchedule(14).filter((d, i) => i > 0 && d.items.length).map((d) => d.date);
  assert.ok(want.length && want.every((d) => lm.get(d) === 1) && [...lm.keys()].every((d) => dayN(d) <= 13), `14 days ahead: ${JSON.stringify([...lm.keys()])} vs ${JSON.stringify(want)}`);
  // the sheet says one summary and offers One Per Colony (off)
  a.w.IsoApp.sheet && void 0;
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "apps/isopod/src/isoapp.js"), "utf8");
  assert.ok(src.includes("with one summary of every colony to tend") && src.includes('id="remeach"') && src.includes("One Per Colony"), "the sheet's words and its One Per Colony switch");
  // One Per Colony on: per colony again
  a.w.localStorage.setItem("isopod/remEach", "1");
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Rubber Ducky", event: "Note", note: "y" } });
  await iso.tick(1500);
  assert.ok([...byDay(lf()).values()].some((k) => k > 1), "One Per Colony: several a day");
  void ymd;
  console.log("test5952 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
