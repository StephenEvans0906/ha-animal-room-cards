// Smart Reminders (test484): edges. Without habits.js nothing shows and nothing breaks; the tile line follows the
// Status show-setting; logging the task takes the nudge away at once; the rhythm is worked out once per model; the
// widget rows, dueSchedule and the header are unchanged by it (a nudge is never a due item); a log with junk records,
// dates in the future, entries with no date and a tank with no id still draw.
const assert = require("assert");
const { boot, txt, tick, openTank, J } = require("./habits-boot");

const fixture = ({ T, L, gaps, d }) => ({
  tanks: [
    T("br", "Black Rose"),
    T("nid", "No Id Tank", { id: "" }),
    { uid: "junk", summary: "Junk", status: "needs_action", description: "{not json" },
  ],
  log: [
    ...gaps("br", "wc", [6, 6, 6, 6], 9, { pct: 30 }),
    L("br", "wc", d(5), { pct: 30 }), // a future date: left out
    { uid: "nodate", summary: "x", status: "needs_action", description: J({ id: "nd", tankId: "br", type: "wc" }) },
    { uid: "bad", summary: "x", status: "needs_action", description: "nope" },
    ...gaps("", "wc", [3, 3, 3, 3], 9),
  ],
});

(async () => {
  // ---- without habits.js (an older app shell, or a bundle without it): no lines, no errors ----
  {
    const { F } = await boot(fixture, { noHabits: true });
    assert.strictEqual(J(F._habOf(F._model().tanks.find((t) => t.id === "br"))), "[]");
    assert.strictEqual(J(F.habitSchedule(14)), "[]");
    assert.ok(!F.shadowRoot.querySelector(".badge.hab"));
    const ov = await openTank(F, "u-br"); assert.ok(!ov.querySelector(".habs"));
  }
  const { F, w, d } = await boot(fixture);
  const br = () => F._model().tanks.find((t) => t.id === "br");
  assert.strictEqual(J(F._habOf(br()).map((x) => [x.key, x.h.every, x.h.since])), J([["wc", 6, 9]]), "the future and undated entries left out");
  assert.ok(F.shadowRoot.querySelector('[data-open="u-br"] .badge.hab'));
  // a tank with no id, a junk record: nothing learned, the page still draws
  assert.ok(txt(F.shadowRoot).includes("No Id Tank"));
  // worked out once per model
  const a1 = F._habOf(br()); assert.strictEqual(F._habOf(br()), a1, "cached");
  // a nudge is never a due item: the widget, the reminders' schedule and the header don't change
  assert.strictEqual(J(F.widgetRows()), "[]"); assert.strictEqual(J(F.dueSchedule(14)), "[]");
  assert.ok(!/Due|Overdue/.test(txt(F.shadowRoot.querySelector(".head"))), txt(F.shadowRoot.querySelector(".head")));

  // ---- logged: the nudge goes at once (a new log list is a new model) ----
  const it = F._data["todo.fish_log"];
  F._data["todo.fish_log"] = [...it, { uid: "now", summary: "wc", status: "needs_action", description: J({ id: "now", tankId: "br", type: "wc", date: w.ARC.todayStr(), sortKey: Date.now(), pct: 30 }) }];
  F._render(); await tick(10);
  assert.notStrictEqual(F._habOf(br()), a1, "worked out again");
  assert.strictEqual(F._habOf(br())[0].h.state, "ontrack");
  assert.ok(!F.shadowRoot.querySelector(".badge.hab"), "the tile line is gone");
  const ov = await openTank(F, "u-br");
  assert.ok(/^💧 Water Change: Every 6 Days · Next Around \w{3} \d+$/.test(txt(ov.querySelector(".habl"))), txt(ov.querySelector(".habs")));
  F._state.open = null; F._render();

  // ---- the Status show-setting (page settings: tile list without "status") hides the tile line with the status ----
  {
    const { F: G } = await boot(fixture);
    G._st = () => ({ tile: ["size", "count"] }); G._render(); await tick(10);
    assert.ok(!G.shadowRoot.querySelector(".badge.hab"), "hidden with the status line");
    G._st = () => ({}); G._render(); await tick(10);
    assert.ok(G.shadowRoot.querySelector(".badge.hab"), "shown by default");
  }
  console.log("test484 ok");
})().catch((e) => { console.error(e); process.exit(1); });
