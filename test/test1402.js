// Top Off's own schedule (test1402): Edit Tank → Schedules → Top Off Every (Days) saves `topDays` (blank = none, and a
// tank that never had one gets no field). A tank with one is due by its own last top off (never by a water change):
// a "Top Off" row on Today / the widget (kind topoff, its own icon), a "Top Off Due" chip and status card, the
// reminders' "Top Off Due: <tank>" line (its own Phone Reminders kind, "Top Offs"). Ticking it on Today logs a top off
// (with the last one's gallons), moves only the Top Off date, and leaves the Water Change status alone. The widget and
// notification path (widgetLog) accepts a topoff row.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  const { R, card } = h;
  const tank = (n = "Black Rose") => card()._model().tanks.find((t) => t.name === n);
  const rec = (n) => h.recs("tanks").find((x) => x.d.name === n).d;
  const editSave = async (n, v) => {
    Object.assign(card()._state, { open: tank(n).uid, editing: tank(n).uid, modal: null }); await h.render();
    const box = R("#ed_topDays"); assert.ok(box, "Edit Tank has Top Off Every (Days)");
    assert.ok(/Top Off Every \(Days\)/.test(box.closest("label").textContent));
    box.value = v; await h.tap("#edsave", 300);
  };
  // blank on a tank that never had one: no field written
  await editSave("Lotl Lounge", "");
  assert.ok(!("topDays" in rec("Lotl Lounge")), `no topDays written: ${JSON.stringify(rec("Lotl Lounge"))}`);
  assert.ok(!card().widgetRows().some((r) => r.kind === "topoff"), "no schedule: no Top Off row");
  // Black Rose: every 2 days
  await editSave("Black Rose", "2");
  assert.strictEqual(rec("Black Rose").topDays, 2, "saved topDays: 2");
  const wc0 = JSON.stringify({ s: tank().status, n: tank().nextWc, t: tank().statusText });
  let row = card().widgetRows().find((r) => r.kind === "topoff");
  assert.ok(row && row.key === `topoff|${tank().id}` && row.title === "Top Off" && row.late > 0 && row.log.type === "topoff", `due row: ${JSON.stringify(row)}`);
  assert.ok(row.short === "Top Off" && row.kindLabel === "Top Off", "widget short forms");
  assert.ok(card()._appCardFacts(tank()).chips.some((c) => c.icon === "topoff" && c.text === "Top Off Due"), "Top Off Due chip");
  assert.ok(card()._appStatusCards(tank()).some((c) => c.label === "Top Off" && /Overdue/.test(c.value)), "Top Off status card");
  { // the dashboard's summary line counts it on its own
    const d = await boot({ layout: false }); await seed(d);
    await d.send("fish_tank_update", { tank: "Murder Bowl", changes: { topDays: 3 } }); await d.tick(100); await d.render();
    const txt = d.sq(d.card().shadowRoot.textContent);
    assert.ok(/1 Top Off Due/.test(txt) && /Water Change/.test(txt), `dashboard summary: ${txt.slice(0, 200)}`);
  }
  const ds = card().dueSchedule(1)[0];
  assert.ok(/1 Top Off Due/.test(ds.text) && ds.named.includes("Top Off Due: Black Rose"), `reminder lines: ${ds.text} | ${ds.named}`);
  // Today: the row with its check circle; two taps log it
  await h.tap(h.$("nav_today"));
  assert.ok(R(`[data-todaycheck="${row.key}"]`), "Today has the Top Off row with a circle");
  assert.ok(R(`[data-taskkey="${row.key}"] svg.ktop`), "drawn with the Top Off icon");
  const n0 = h.list("log").length;
  await card()._appCheck(row.key); await h.tick(400); await card()._appCheck(row.key); await h.tick(300);
  assert.strictEqual(h.list("log").length, n0 + 1, "logged once");
  const e = h.recs("log").slice(-1)[0].d;
  assert.ok(e.type === "topoff" && e.tankId === tank().id && e.pct == null, `a top off: ${JSON.stringify(e)}`);
  assert.ok(!card().widgetRows().some((r) => r.key === row.key), "off Today");
  assert.strictEqual(tank().topInfo.next, "2026-12-22", "next top off in 2 days");
  assert.strictEqual(JSON.stringify({ s: tank().status, n: tank().nextWc, t: tank().statusText }), wc0, "the Water Change status didn't move");
  // two days on: due again, with the last one's gallons
  await h.send("fish_log", { tank: "Black Rose", type: "topoff", date: "2026-12-20", extra: { gal: 3 } }); await h.tick(100);
  const later = card().widgetRows("2026-12-22").find((r) => r.kind === "topoff");
  assert.ok(later && later.title === "Top Off · 3 gal" && later.name === "Top Off" && later.amt === "3 gal" && later.log.extra.gal === 3, `Dec 22 row: ${JSON.stringify(later)}`);
  // the widget / notification path logs it
  // (Dec 22's row logged two days early: without its key, so the "still on today's list" check (Duet E12 #3) doesn't apply)
  const r2 = await card().widgetLog({ ...later, key: "" }, "2026-12-20");
  assert.ok(r2 && r2.ok, `widgetLog: ${JSON.stringify(r2)}`);
  assert.ok(h.recs("log").slice(-1)[0].d.gal === 3, "with its gallons");
  // the tank widget's next thing due
  const wt = card().widgetTanks().find((x) => x.name === "Black Rose");
  assert.ok(wt && wt.lastTop === "2026-12-20" && wt.nextTop === "2026-12-22", `widget tank data: ${wt.lastTop} ${wt.nextTop}`);
  // Phone Reminders: Top Offs is its own kind, its lines and tasks follow it
  const app = fs.readFileSync(path.join(__dirname, "../app/www/app.js"), "utf8");
  assert.ok(/\["topoff", "🚰", "Top Offs"\]/.test(app) && /\/\^Top Offs\? Due\/\.test\(l\) \? "topoff"/.test(app) && /\["wc", "topoff", "feed"/.test(app), "Phone Reminders kind");
  // the native widgets draw it with its own icon
  const java = fs.readFileSync(path.join(__dirname, "../app/android/app/src/main/java/io/github/stephenevans0906/fishroom/WidgetKit.java"), "utf8");
  assert.ok(/case "topoff": return R\.drawable\.ic_w_topoff;/.test(java) && fs.existsSync(path.join(__dirname, "../app/android/app/src/main/res/drawable/ic_w_topoff.xml")), "Android widget icon");
  const swift = fs.readFileSync(path.join(__dirname, "../app/ios/App/Shared/SiphonLook.swift"), "utf8");
  assert.ok(/case "topoff": return \.topoff/.test(swift) && /case topoff = "/.test(swift), "iPhone widget icon");
  // turning it off (blank) clears the schedule
  await editSave("Black Rose", "");
  assert.strictEqual(rec("Black Rose").topDays, "", "blank: no schedule");
  assert.ok(!card().widgetRows("2026-12-25").some((r) => r.kind === "topoff"), "no Top Off row any more");
  console.log("test1402 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
