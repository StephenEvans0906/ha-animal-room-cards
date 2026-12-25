// QA night (test1266), dates and widgets:
// 1. Corkbark: the widget data carries every due row (it stopped at 10), so the widgets' "N Late" and "+N More", counted
//    from the rows they get, are right with 60 animals late
// 2. Leaflitter: a colony whose quarantine is over shows on Today (and in its count), as the widget and reminders
//    already said "Quarantine Done"
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const { boot, tick, check, done } = require("./iso-boot.js");
(async () => {
  const item = (n, d) => ({ uid: "u-" + n, summary: n, status: "needs_action", description: JSON.stringify({ name: n, ...d }) });
  const names = Array.from({ length: 60 }, (_, i) => `Snake ${i + 1}`);
  const lists = { animals: names.map((n) => item(n, { id: n.toLowerCase().replace(/ /g, "-"), species: "Corn Snake", feedDays: 7, acquired: "2026-06-01" })), log: [] };
  const m0 = M.build(lists, { today: "2026-12-24" });
  const wd = M.widgetData(m0, []);
  const late = wd.rows.filter((r) => r.state === "late").length;
  check(wd.rows.length >= 60 && late === m0.todayRows.filter((r) => r.state === "late").length && /^60 Due Today$/.test(wd.header), `Corkbark: every due row is sent (${wd.rows.length} rows, ${late} late, ${wd.header})`);
  check(JSON.stringify(wd).length < 60000, "and the data stays small");

  // 2. Leaflitter
  const a = await boot({ freeColonies: 500 });
  await a.click("#addbtn", 60); a.type("#newname", "Quar Only"); a.type("#newcount", "10"); await a.click("#addgo", 300);
  const it = a.lists().tanks.find((x) => x.summary === "Quar Only");
  await a.card._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), quarantine: { since: "2026-11-01", days: 28 }, last_care: "2026-12-24", protein: "2026-12-24", calcium: "2026-12-24" }) });
  await a.card._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: it.uid, status: "completed" });
  await tick(150);
  a.card._state.modal = null; await a.tab("today");
  const page = a.$(".iso-wrap").textContent;
  check(/Quarantine Done \(1\)/.test(page) && /Quar Only/.test(page) && /Turn It Off In Edit Bin/.test(page), `Today lists the finished quarantine (${page.trim().replace(/\s+/g, " ").slice(0, 160)})`);
  check(!/All Caught Up/.test(page), "not All Caught Up");
  const sched = a.card.dueSchedule(1)[0].named.join(" · ");
  check(/Quarantine Done: Quar Only/.test(sched), `the widget / reminders agree (${sched})`);
  await a.click('.iso-wrap .go[data-open="Quar Only"]', 80);
  check(a.$(".modal") && /Quar Only/.test(a.$(".modal").textContent), "Open opens the colony");
  done("test1266");
})().catch((e) => { console.error(e); process.exit(1); });
