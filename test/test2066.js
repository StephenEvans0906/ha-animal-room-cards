// Seasonal Schedules (test2066): the pure month rules in window.ARC.SEASON, and a pond whose feeding runs Apr-Oct and whose
// water changes come every 7 days in Jun-Aug: Today / Late, the tile status, phone reminders (dueSchedule) and the widget
// rows follow it, and the screen saves with Undo.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  let b = await boot({ now: "2027-01-15T10:00:00", layout: "app" });
  const S = b.w.ARC.SEASON;
  // words
  assert.strictEqual(S.monthsTxt([4, 5, 6, 7, 8, 9, 10]), "Apr–Oct");
  assert.strictEqual(S.monthsTxt([12, 1, 2]), "Dec–Feb");
  assert.strictEqual(S.monthsTxt([1, 3, 11, 12]), "Mar, Nov–Jan");
  assert.strictEqual(S.monthsTxt([5]), "May");
  assert.strictEqual(S.txt({ on: [4, 5, 6, 7, 8, 9, 10] }), "Runs Apr–Oct");
  assert.strictEqual(S.txt({ alt: { m: [6, 7, 8], every: 7 } }), "Every 7 Days In Jun–Aug");
  assert.strictEqual(S.clean({ on: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }), null, "all year is no rule");
  assert.strictEqual(S.clean({ on: [13, 0, "x"] }), null);
  // next due: off in winter -> its first day back; back in season after a winter off -> due the season's first day, not
  // overdue since October; in season -> as before; the interval of the months it is in
  const feed = { on: [4, 5, 6, 7, 8, 9, 10] };
  assert.strictEqual(S.next(feed, 1, "2026-10-31", "2026-01-01", "2027-01-15"), "2027-04-01");
  assert.strictEqual(S.next(feed, 1, "2026-10-31", "2026-01-01", "2027-04-03"), "2027-04-01", "2 days late, not 5 months");
  assert.strictEqual(S.next(feed, 1, "2027-05-02", "2026-01-01", "2027-05-03"), "2027-05-03");
  assert.strictEqual(S.next(feed, 3, "2026-10-30", "2026-01-01", "2026-10-30"), "2027-04-01", "due in an off month: moved to the first day back");
  const wc = { alt: { m: [6, 7, 8], every: 7 } };
  assert.strictEqual(S.next(wc, 14, "2027-06-01", "2026-01-01", "2027-06-03"), "2027-06-08");
  assert.strictEqual(S.next(wc, 14, "2027-03-01", "2026-01-01", "2027-03-03"), "2027-03-15");
  assert.strictEqual(S.next(null, 14, "2027-03-01", "2026-01-01", "2027-03-03"), "2027-03-15", "no rule: as always");
  assert.strictEqual(S.offTxt(feed, "2027-01-15"), "Off Season · Back In April");

  // a pond fed every day, last fed Oct 31; a water change every 14 days, last Dec 20 (late in January)
  await b.tank("Patio Pond", { wcDays: 14, feedDays: 1, started: "2026-03-01" });
  await b.log("Patio Pond", { type: "feed", date: "2026-10-31" });
  await b.log("Patio Pond", { type: "wc", pct: 20, date: "2026-12-20" });
  let t = b.card._model().tanks[0];
  assert.strictEqual(t.feedStatus, "late", "without a season, feeding is overdue");
  b.s.open = b.tankUid("Patio Pond"); await b.draw();
  const btn = b.R.querySelector("[data-seopen]"); assert.ok(btn, "the tank page has 🍂 Seasonal Schedules");
  btn.click(); await b.tick();
  assert.strictEqual(b.s.modal, "seasons");
  assert.ok(/Water Changes.*Every 14 Days · All Year/.test(b.txt(b.R.querySelector(".modal"))));
  [...b.R.querySelectorAll("[data-sekey]")].find((x) => x.dataset.sekey === "feed").click(); await b.tick();
  [...b.R.querySelectorAll("[data-sepre]")].find((x) => x.textContent === "Apr–Oct").click();
  assert.strictEqual(b.R.querySelectorAll('[data-sem][aria-pressed="true"]').length, 7);
  b.R.getElementById("sesave").click(); await b.tick(120);
  assert.strictEqual(b.last().message, "✅ Feeding: Runs Apr–Oct"); assert.ok(b.last().action);
  t = b.card._model().tanks[0];
  assert.strictEqual(t.feedStatus, "ok"); assert.strictEqual(t.feedText, "Feeding Off Season · Back In April"); assert.strictEqual(t.nextFeed, "2027-04-01");
  // no feeding on the reminders or the widget, now or in the next 14 days
  assert.ok(!b.card.dueSchedule(14).some((d) => /Feeding/.test(d.text)), JSON.stringify(b.card.dueSchedule(14)));
  assert.ok(!b.card.widgetRows().some((r) => r.kind === "feed"));
  assert.ok(!b.card.widgetRows("2027-01-20").some((r) => r.kind === "feed"));
  // the water change is still due (no rule)
  assert.ok(b.card.widgetRows().some((r) => r.kind === "wc"));
  // Undo
  await b.undo(); assert.strictEqual(b.last().message, "↩️ Undone: Feeding Back As It Was");
  assert.strictEqual(b.card._model().tanks[0].feedStatus, "late");
  // water changes only Mar-Nov: off in January ("Water Change Off Season · Back In March", status ok)
  b.s.open = b.tankUid("Patio Pond"); b.s.modal = "seasons"; b.s.seKey = "wc"; await b.draw();
  b.R.querySelectorAll("[data-sem]").forEach((el) => { if ([12, 1, 2].includes(+el.dataset.sem)) el.click(); });
  b.R.querySelectorAll("[data-sea]").forEach((el) => { if ([6, 7, 8].includes(+el.dataset.sea)) el.click(); });
  b.R.getElementById("se_every").value = "7";
  b.R.getElementById("sesave").click(); await b.tick(120);
  assert.strictEqual(b.last().message, "✅ Water Changes: Runs Mar–Nov · Every 7 Days In Jun–Aug", b.last().message);
  t = b.card._model().tanks[0];
  assert.strictEqual(t.status, "ok"); assert.strictEqual(t.statusText, "Water Change Off Season · Back In March"); assert.strictEqual(t.nextWc, "2027-03-01");
  const raw = JSON.parse(b.card._items("todo.fish_tanks")[0].description);
  assert.strictEqual(JSON.stringify(raw.seasons), JSON.stringify({ wc: { on: [3, 4, 5, 6, 7, 8, 9, 10, 11], alt: { m: [6, 7, 8], every: 7 } } }));
  assert.strictEqual(raw.wcDays, 14, "the schedule itself is unchanged");
  // the tank page lists the rule
  b.s.modal = null; await b.draw();
  assert.ok(/🍂 Water Changes ?Runs Mar–Nov · Every 7 Days In Jun–Aug/.test(b.txt(b.R.querySelector(".modal") || b.R)), "rule shown on the tank");
  // refused: no month at all; an interval with no months
  b.s.modal = "seasons"; b.s.seKey = "test"; await b.draw();
  assert.ok(!b.R.getElementById("sesave"), "no test schedule: no such key");
  b.s.seKey = "feed"; await b.draw();
  b.R.querySelectorAll('[data-sem][aria-pressed="true"]').forEach((el) => el.click());
  b.R.getElementById("sesave").click(); await b.tick();
  assert.strictEqual(b.last().message, "⚠️ Pick At Least One Month It Runs");
  [...b.R.querySelectorAll("[data-sepre]")].find((x) => x.textContent === "All Year").click();
  b.R.getElementById("se_every").value = "3"; b.R.getElementById("sesave").click(); await b.tick();
  assert.strictEqual(b.last().message, "⚠️ Pick The Months For That Interval");

  // back in season (a new day in April): feeding is due from Apr 1, not overdue since October; the water change every 7 in summer
  const lists = { tanks: b.st.lists.tanks, log: b.st.lists.log };
  b = await boot({ now: "2027-04-03T10:00:00", lists });
  // (feeding rule saved again on this phone)
  let tk = b.card._model().tanks[0];
  await b.call("fish_tank_update", { tank: tk.id, changes: { seasons: { ...JSON.parse(b.card._items("todo.fish_tanks")[0].description).seasons, feed: { on: [4, 5, 6, 7, 8, 9, 10] } } } });
  tk = b.card._model().tanks[0];
  assert.strictEqual(tk.feedStatus, "late"); assert.strictEqual(tk.feedText, "Feed Overdue 2d");
  assert.strictEqual(tk.nextWc, "2027-03-01", "the water change came back Mar 1: late since then");
  console.log("test2066 ok: seasonal schedules");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
