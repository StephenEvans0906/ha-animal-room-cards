// Redesign B (test512): Today. Its rows are exactly the widget's (widgetRows), grouped Due Now / Feeding, with what was
// logged today under Done Today and a progress bar (N Of M Done); the next six days under Upcoming, each task once.
// Siphon Pro: a check circle logs on the second tap within 5 seconds (the widget's rule): the first tap only arms it
// ("Tap Again To Log", no entry), a tap right after the first (a double tap) doesn't count, the second logs the same
// entry the tank's button makes, with Undo, and Undo takes it out. A water test row has no circle: it opens the tank on
// the test form. Siphon Free: no circles (a row opens its tank) and the footer opens the Siphon Pro sheet.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  const { R, RA, card } = h;
  await h.tap(h.$("nav_today"));
  // the same task on several tanks is one group row; opened, it holds each tank's row
  for (const g of RA("[data-tgopen]")) await h.tap(`[data-tgopen="${g.dataset.tgopen}"]`);
  const rows = Array.from(card().widgetRows());
  const keys = RA("#today [data-taskkey]").map((e) => e.dataset.taskkey);
  assert.deepStrictEqual(keys.slice().sort(), rows.map((r) => r.key).sort(), "Today's rows are the widget's rows");
  const feedKeys = RA("#tfeed ~ [data-taskkey], section[aria-labelledby=tfeed] [data-taskkey]").map((e) => e.dataset.taskkey);
  assert.ok(feedKeys.length && feedKeys.every((k) => k.startsWith("feed|")), "Feeding holds the feedings");
  assert.ok(RA("section[aria-labelledby=tdue] [data-taskkey]").every((e) => !e.dataset.taskkey.startsWith("feed|")), "Due Now holds the rest");
  const done = RA("section[aria-labelledby=tdone] .task.done");
  assert.strictEqual(done.length, 1, "today's feeding is done");
  const bar = R('[role="progressbar"]');
  assert.strictEqual(bar.getAttribute("aria-valuenow"), "1"); assert.strictEqual(bar.getAttribute("aria-valuemax"), String(rows.length + 1));
  assert.ok(h.sq(R(".prog").textContent).endsWith(`1 Of ${rows.length + 1} Done`));
  // upcoming: never a task already listed today, never twice
  const up = RA("section[aria-labelledby=tup] [data-todayopen]").map((e) => e.dataset.todayopen);
  assert.ok(up.length && up.every((k) => !keys.includes(k)) && new Set(up).size === up.length, "Upcoming: each task once, none of today's");
  // two taps log a water change
  const wc = rows.find((r) => r.key.startsWith("wc|"));
  const nLog = () => h.list("log").length;
  const before = nLog();
  const ck = () => R(`[data-todaycheck="${wc.key}"]`);
  assert.ok(/^(Log|Mark Done): /.test(ck().getAttribute("aria-label")), "the circle says what it logs (Mark Done when it shows Done: Duet E8 #8)");
  await h.tap(ck());
  assert.strictEqual(nLog(), before, "one tap logs nothing");
  assert.ok(ck().classList.contains("armed") && /Tap Again To Log/.test(R(`[data-taskkey="${wc.key}"]`).textContent));
  assert.ok(/^Tap Again To Log: /.test(h.toast()), "the snackbar says so");
  await h.tap(ck(), 20);
  assert.strictEqual(nLog(), before, "a double tap doesn't count");
  await h.tick(400);
  await h.tap(ck(), 200);
  assert.strictEqual(nLog(), before + 1, "the second tap logs it");
  const e = h.recs("log").slice(-1)[0].d;
  assert.strictEqual(e.type, "wc"); assert.strictEqual(String(e.pct), String(wc.log.pct));
  assert.ok(/^✅ Logged: /.test(h.toast()) && !h.$("toastact").classList.contains("hidden"), "with Undo");
  assert.ok(!card().widgetRows().some((r) => r.key === wc.key), "off Today");
  h.$("toastact").click(); await h.tick(300);
  assert.strictEqual(nLog(), before, "Undo takes it out");
  // a test row opens the tank on the test form
  await h.send("fish_tank_update", { tank: "Black Rose", changes: { testDays: 1 } }); await h.tick(100); await h.render();
  const tr = card().widgetRows().find((r) => r.kind === "test");
  assert.ok(tr && !R(`[data-todaycheck="${tr.key}"]`), "a water test row has no circle");
  await h.tap(R(`.ck[data-todayopen="${tr.key}"]`));
  assert.ok(R("#ov .tpage") && card()._state.ev === "test" && card()._state.ttab === "log", "the tank's test form");
  assert.ok(!R("#tp-log").hidden && R("#tp-overview").hidden);
  // Siphon Free
  const f = await boot({ pro: false }); await seed(f);
  await f.tap(f.$("nav_today"));
  assert.ok(!f.R("[data-todaycheck]"), "Free: no circles");
  const pros = []; f.w.document.addEventListener("siphon-pro", (x) => pros.push(x.detail.why));
  assert.ok(/Log These From Here With Siphon Pro/.test(f.R("#todaypro").textContent));
  await f.tap("#todaypro");
  assert.deepStrictEqual(pros, ["widget"], "the footer opens the Pro sheet");
  assert.ok(!f.$("prosheet").classList.contains("hidden"));
  const fr = f.card().widgetRows()[0];
  await f.tap(f.R(`.trow[data-todayopen="${fr.key}"]`));
  assert.ok(f.R("#ov .tpage"), "Free: a row opens its tank");
  // the same task on several tanks: one group row ("Feed · N Tanks"), opened to each tank's row, its circle (tapped
  // twice, Pro) logs all of them with one toast and one Undo
  {
    const g = await boot({ pro: true }); await seed(g);
    await g.tap(g.$("nav_today"));
    const grp = g.RA("[data-tgopen]")[0];
    assert.ok(grp, "a group row");
    const gkey = grp.dataset.tgopen, A = g.w.ARC.APP, model = A.todayGroups(g.card()._appToday().due).find((x) => x.gkey === gkey);
    assert.ok(model && model.rows.length >= 2 && new RegExp(`· ${model.rows.length} Tanks( Overdue)?$`).test(model.title), model && model.title);
    assert.strictEqual(g.sq(grp.querySelector(".t").textContent), model.title, "the group says how many tanks");
    assert.strictEqual(grp.getAttribute("aria-expanded"), "false");
    await g.tap(`[data-tgopen="${gkey}"]`);
    assert.strictEqual(g.R(`[data-tgopen="${gkey}"]`).getAttribute("aria-expanded"), "true");
    assert.strictEqual(g.RA(".tgkids [data-taskkey]").length, model.rows.length, "opened: each tank's row");
    if (model.log) {
      const before = g.recs("log").length;
      await g.tap(`[data-todaygcheck="${gkey}"]`, 400);
      assert.ok(/Tap Again To Log/.test(g.toast()), "the first tap asks");
      assert.strictEqual(g.recs("log").length, before, "nothing logged yet");
      await g.tap(`[data-todaygcheck="${gkey}"]`, 400);
      assert.strictEqual(g.recs("log").length, before + model.rows.length, "one entry per tank");
      assert.ok(/^✅ Logged .+ For \d+ Tanks$/.test(g.toast().trim()), g.toast());
      await g.tap(g.$("toastact"), 300);
      assert.strictEqual(g.recs("log").length, before, "Undo takes all of them back");
    }
  }
  console.log("test512 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
