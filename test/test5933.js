// A tank never logged reads as needing its first water change, not as the calmest one (test5933; s-parent, Dec 30 2026:
// the most neglected tank, never logged, read "Water Change Due (None Logged Yet)" on the Tanks list beside "Overdue 5d /
// 3d", so it looked the least urgent, while its own page said "Overdue 12d"). More than one interval late with none
// logged: "Water Change Never Logged" on the list (red, as Overdue), and "Never Logged" on its page's Water Change card;
// "Next Due First" puts it first. A newer tank, late by less than its interval, keeps "Overdue 3d".
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  const day = (n) => { const d = new Date("2026-12-20T12:00:00"); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const log = (id, d) => ({ uid: `l-${id}-${d.date}`, summary: d.type, status: "needs_action", description: J({ v: 1, updated: 1, tankId: id, ...d }) });
  const T = [tank("u-n", "Community 29", { started: day(60) }), tank("u-g", "Goldfish 20", {}), tank("u-r", "Recent", { started: day(10) })];
  const L = [log("g", { type: "wc", pct: 30, date: day(12), sortKey: 1 })];
  const R = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(L), }, true), h = R.h, c = R.c;
  const by = (n) => c()._model().tanks.find((t) => t.name === n);
  assert.strictEqual(by("Community 29").statusText, "Water Change Never Logged");
  assert.strictEqual(by("Community 29").status, "late");
  assert.strictEqual(by("Goldfish 20").statusText, "Water Change Overdue 5d");
  assert.strictEqual(by("Recent").statusText, "Water Change Overdue 3d", "late by less than one interval: the days");
  // the Tanks list: red, and its words say it needs a first log
  Object.assign(c()._state, { open: null, appTab: "tanks" }); await h.render();
  const row = h.R(`[data-open="u-n"]`), st = row && row.querySelector(".due");
  assert.ok(st && /Water Change Never Logged/.test(st.textContent) && /lv-late/.test(st.className), row && row.outerHTML.slice(0, 400));
  // its page's Water Change card
  const cards = c()._appStatusCards(by("Community 29"));
  const wc = cards.find((x) => x.label === "Water Change");
  assert.strictEqual(wc.value, "Never Logged"); assert.strictEqual(wc.level, "late");
  // Next Due First: the never-logged tank comes first
  h.w.localStorage.setItem("fishroom/pref.tankSort", J({ mode: "due", order: [] })); await h.render();
  const order = h.RA("[data-open]").map((b) => b.getAttribute("data-open")).filter((u) => /^u-/.test(u));
  assert.strictEqual(order[0], "u-n", J(order));
  console.log("ok - a never-logged tank reads Water Change Never Logged, red, first by Next Due");
  console.log("test5933 passed");
  process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
