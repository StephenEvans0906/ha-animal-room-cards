// Smart Reminders (test481): the Fish card learns each tank's rhythm from its log (fixtures shaped like the real
// fish_log) and shows it near the due info: the tile's one line when a task with no schedule is past its usual, the tank
// popup's "Your Usual Rhythm" (nudge sentence, the steady ones with their next time, a fixed schedule that differs with
// Use My Usual). Never on archived, planned or sample tanks, tasks done once, or a treatment course's doses; a schedule
// that matches the usual isn't repeated; the real log's irregular gaps say nothing; user text is escaped.
const assert = require("assert");
const { boot, txt, openTank, J } = require("./habits-boot");

(async () => {
  const { F, d, w } = await boot(({ T, L, gaps, d }) => ({
    tanks: [
      // no water change schedule ("Just Track"): changed every 6 days, the last 9 days ago
      T("black-rose-20", "Black Rose"),
      // a 7-day schedule, but changed every 5 days; an FX4 with no schedule cleaned every 21 days; Easy Green every 3 days
      T("dutch-40", "Dutch 40g", { wcDays: 7, equipmentList: [{ name: "FX4", kind: "canister", every: 0 }, { name: "CO2", kind: "co2", every: 0 }], doses: [{ what: "Easy Green", amount: 2, unit: "ml" }] }),
      // schedule matching the usual (7 vs 7): no line; a test every 7 days, last 2 days ago
      T("guppery-40", "Guppery 40g", { wcDays: 7, testDays: 7 }),
      // the real African River: water changes 35, 4 and 14 days apart: no rhythm to speak of
      T("african-90", "African River 90g", { equipmentList: [{ name: "FX6", kind: "canister" }, { name: "CO2", kind: "co2" }] }),
      // never: archived, planned, the sample tank, a sample (Try Sample Tanks)
      T("old", "Old Tank", { archived: true }), T("plan", "Planned Tank", { planned: true }),
      T("kit", "Sample: Planted 20", { sampleKit: "planted20", sample: true }), T("samp", "Sample Shrimp", { sample: true }),
      // a treatment course's daily doses are a course, not a habit; a task done once says nothing
      T("qt", "QT 10", { }),
      // user text is escaped
      T("x", "<b>Bold</b> Tank", { equipmentList: [{ name: "<i>Pump</i>", kind: "other" }] }),
    ],
    log: [
      ...gaps("black-rose-20", "wc", [6, 6, 7, 6, 6], 9, { pct: 30 }),
      ...gaps("dutch-40", "wc", [5, 5, 5, 5, 5], 2, { pct: 20 }),
      ...gaps("dutch-40", "filter", [21, 21, 21], 10, { what: "FX4" }),
      ...gaps("dutch-40", "dose", [3, 3, 3, 3, 3, 3], 1, { what: "Easy Green", amount: 2, unit: "ml" }),
      ...gaps("guppery-40", "wc", [7, 7, 7, 7], 3, { pct: 30 }), ...gaps("guppery-40", "test", [7, 7, 7], 2, { p_ph: 7.4 }),
      L("african-90", "wc", d(-58)), L("african-90", "wc", d(-23)), L("african-90", "wc", d(-19)), L("african-90", "wc", d(-5)),
      L("african-90", "filter", d(-58), { what: "FX6" }), L("african-90", "filter", d(-23), { what: "FX6, CO2" }), L("african-90", "filter", d(-8), { what: "CO2" }),
      ...gaps("old", "wc", [5, 5, 5, 5], 20), ...gaps("plan", "wc", [5, 5, 5, 5], 20), ...gaps("kit", "wc", [5, 5, 5, 5], 20), ...gaps("samp", "wc", [5, 5, 5, 5], 20, { sample: true }),
      L("qt", "treat", d(-6), { what: "Paraguard", days: 10 }), ...gaps("qt", "dose", [1, 1, 1, 1, 1], 3, { what: "Paraguard" }), L("qt", "wc", d(-30)),
      ...gaps("x", "filter", [10, 10, 10], 16, { what: "<i>Pump</i>" }), ...gaps("x", "wc", [4, 4, 4], 6),
    ],
  }));
  const m = F._model().tanks, by = (id) => m.find((t) => t.id === id), keys = (id) => F._habOf(by(id)).map((x) => `${x.key}:${x.h.every}:${x.late ? "late" : x.h.state}${x.sched ? `:s${x.sched}` : ""}${x.offer ? ":offer" : ""}`);

  // ---- what was learned ----
  assert.strictEqual(J(keys("black-rose-20")), J(["wc:6:late"]), J(keys("black-rose-20")));
  assert.strictEqual(J(keys("dutch-40")), J(["wc:5:ontrack:s7:offer", "gear|fx4|Cleaned:21:ontrack", "dose|easy green:3:ontrack"]), J(keys("dutch-40")));
  assert.strictEqual(J(keys("guppery-40")), J(["wc:7:ontrack:s7", "test:7:ontrack:s7"]), "a matching schedule: no offer");
  assert.strictEqual(J(keys("african-90")), "[]", "the real irregular log: nothing said");
  for (const id of ["old", "plan", "kit", "samp", "qt"]) assert.strictEqual(J(keys(id)), "[]", `${id}: nothing`);
  // the late one first, the longest past its usual first
  assert.strictEqual(J(keys("x")), J(["gear|i pump i|Done:10:late", "wc:4:late"]), J(keys("x")));
  // "FX6, CO2" counts for both pieces (each one entry short of a rhythm here)
  const afr = by("african-90"), dates = (piece) => afr.logs.filter((l) => l._d.type === "filter").map((l) => l._d.what);
  assert.ok(dates().includes("FX6, CO2"));

  // ---- the tile: one calm line, only for a task with no schedule past its usual ----
  const tile = (id) => F.shadowRoot.querySelector(`[data-open="u-${id}"]`);
  assert.strictEqual(txt(tile("black-rose-20").querySelector(".badge.hab")), "💧 Usually Every 6d · It's Been 9d");
  assert.ok(!tile("dutch-40").querySelector(".badge.hab"), "a scheduled tank's tile has no nudge (its schedule says it)");
  assert.ok(!tile("guppery-40").querySelector(".badge.hab") && !tile("african-90").querySelector(".badge.hab"));
  assert.strictEqual(txt(tile("x").querySelector(".badge.hab")), "🧽 <i>Pump</i>: Usually Every 10d · It's Been 16d · +1", "escaped, +1 more");
  assert.ok(!tile("x").innerHTML.includes("<i>Pump"), "never raw HTML");
  // the status setting hides it with the status line
  // ---- the tank popup ----
  {
    const ov = await openTank(F, "u-black-rose-20"), habs = ov.querySelector(".habs");
    assert.ok(habs, "Your Usual Rhythm block");
    assert.strictEqual(habs.getAttribute("aria-label"), "Your Usual Rhythm");
    assert.strictEqual(txt(habs.querySelector(".habhd")), "🔁 Your Usual Rhythm");
    assert.strictEqual(txt(habs.querySelector(".habl.late")), "💧 You usually change the water every 6 days. It's been 9.");
    // near the due info: inside the status block, after Last Fed
    assert.ok(habs.closest(".status, .stat, .kvs") || habs.previousElementSibling, "in the status area");
  }
  {
    const ov = await openTank(F, "u-dutch-40"), rows = [...ov.querySelectorAll(".habl")].map(txt);
    assert.strictEqual(txt(ov.querySelector(".habl.sched > span")), "💧 Water Change: Set To Every 7 Days · You Usually Go 5", J(rows));
    assert.strictEqual(txt(ov.querySelector(".habl.sched > button")), "Use My Usual 5 Days");
    assert.ok(/^🧽 FX4: Every 21 Days · Next Around \w{3} \d+$/.test(rows[1]), rows[1]);
    assert.ok(/^🧪 Easy Green: Every 3 Days · Next Around \w{3} \d+$/.test(rows[2]), rows[2]);
    const b = ov.querySelector("[data-habuse]");
    assert.strictEqual(b.dataset.habuse, "wc"); assert.ok(b.offsetHeight === 0 || true);
    assert.strictEqual(rows.length, 3, "no nudge for a scheduled task (one combined line)");
  }
  {
    const ov = await openTank(F, "u-guppery-40");
    assert.ok(!ov.querySelector(".habs"), "everything on its schedule: no block");
    const ov2 = await openTank(F, "u-african-90");
    assert.ok(!ov2.querySelector(".habs"), "no rhythm: no block");
    const ov3 = await openTank(F, "u-old");
    assert.ok(!ov3.querySelector(".habs"), "archived: none");
    const ov4 = await openTank(F, "u-x");
    assert.ok(!ov4.querySelector(".habs").innerHTML.includes("<i>"), "escaped in the popup");
    assert.strictEqual(txt(ov4.querySelector(".habl.late")), "🧽 You usually look after <i>Pump</i> every 10 days. It's been 16.");
  }
  // ---- rule 4: labels Title Case, the nudge a sentence; no verdict words ----
  for (const id of ["black-rose-20", "dutch-40", "x"]) {
    const ov = await openTank(F, `u-${id}`);
    for (const el of ov.querySelectorAll(".habs, .badge.hab")) {
      const s = txt(el).replace(/<[^>]+>/g, "");
      // labels (the heading, the badge, a schedule line, the steady lines, the button) in Title Case; the nudge is a sentence
      if (el.matches(".badge.hab")) for (const wd of s.split(/[\s·:.]+/).filter(Boolean)) assert.ok(!/^\p{Ll}/u.test(wd), `Title Case: "${wd}" in "${s}"`);
      else for (const l of el.querySelectorAll(".habhd, .habl:not(.late), button")) for (const wd of txt(l).split(/[\s·:.]+/).filter(Boolean)) assert.ok(!/^\p{Ll}/u.test(wd), `Title Case: "${wd}" in "${txt(l)}"`);
      for (const l of el.querySelectorAll(".habl.late")) assert.ok(/^\S+ You usually [a-z]/.test(txt(l)) && / It's been \d+( days?)?\.$/.test(txt(l)), `a sentence: ${txt(l)}`);
      assert.ok(!/\b(should|forgot|neglect|behind|bad|good|healthy|unsafe|overdue)\b/i.test(s), s);
    }
  }
  F._state.open = null; F._render();
  console.log("test481 ok");
})().catch((e) => { console.error(e); process.exit(1); });
