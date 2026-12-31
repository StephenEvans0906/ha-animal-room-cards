// E4 persona 1: a leopard gecko first-timer. 200 days (Jun 15 2026 → Jan 1 2027) on one phone, Free.
// Gizmo, a juvenile leopard gecko from the care guide; crickets every 2 days dusted with calcium, a weekly weigh,
// a shed about every 4-5 weeks, a cheap thermometer read now and then. Mistakes: a double tap on Fed, a weight typed
// 450 for 45.0 (fixed with Edit), a feed logged for the wrong day, a deleted entry and Undo; 2 weeks away in September
// with nobody feeding (the gecko is fine; a first-timer just comes back); stage moves to Adult at 6 months.
// Run: REPO=<checkout> node p1-leopard.js   (writes ../out/p1-leopard.txt)
const { keeper, sleep } = require("./keeper.js");
(async () => {
  const K = await keeper("p1-leopard", { start: "2026-06-15", hour: 18 });
  const { check, note } = K;
  // day 0: the first screen, the care guide, Add
  check("first screen offers Add Your First Animal", /Add Your First Animal/.test(K.text()));
  await K.tap("addanimal");
  K.fill("a_name", "Gizmo"); K.fill("a_species", "Leopard Gecko"); await sleep(150);
  const use = K.T.$('#a_sugg [data-act="guse"][data-id="leopard-gecko"]');
  check("typing Leopard Gecko offers its care info", !!use);
  if (use) await K.click(use, "guse");
  await K.tap("pickst", { v: "juv" });
  note("after the guide + Juvenile: Feeds Every " + K.T.$("#a_feed").value + ", Prey '" + K.T.$("#a_prey").value + "'");
  const feedAfterGuide = K.T.$("#a_feed").value;
  if (!K.T.$("#a_prey").value) K.confused("the care guide filled no prey for a leopard gecko (insects): the Prey box stays empty, so the Log sheet guesses food from the diet");
  K.fill("a_prey", "Crickets"); K.fill("a_feed", "2"); K.fill("a_paid", "45"); K.fill("a_acq", "2026-06-15");
  await K.save("add animal");
  check("Gizmo added", /Added Gizmo/.test(K.toast()), K.toast());
  const id = K.idOf("Gizmo");
  const g = K.A(id);
  note(`stored: stage ${g.stage}, feed every ${g.feedDays}, prey ${g.prey}, targets ${g.targets.map((t) => t.label + " " + t.min + "-" + t.max).join(", ")}`);
  check("juvenile kept", g.stage === "juv", g.stage);
  if (feedAfterGuide && +feedAfterGuide !== 1 && +feedAfterGuide !== 2) note(`the guide's juvenile leopard gecko rate was every ${feedAfterGuide} days`);
  // the money: Paid $45 shows in Money
  await K.tab("money"); check("Paid $45 is in Money as spent", /\$45/.test(K.text()), K.text().slice(0, 200));
  // supplies: calcium powder
  await K.more("supplies");
  await K.tap("supadd");
  const supFields = K.T.$$("#sheethost input, #sheethost select").map((i) => i.id);
  note("supply sheet fields: " + supFields.join(","));
  K.fill("u_name", "Calcium Powder");
  await K.save("add supply");
  note("supply toast: " + K.toast());
  // the arrival checklist on Today
  await K.tab("today");
  note("Today day 0: " + K.text().slice(0, 300));
  if (K.find("arrstart", { id })) { await K.tap("arrstart", { id }); note("arrival steps: " + K.T.$$('[data-act="arrstep"]').map((b) => b.dataset.k).join(",")); }
  // the run
  const plan = { lastWeigh: null, shedEvery: 33, nextShed: "2026-07-10", awayFrom: "2026-09-05", awayTo: "2026-09-19" };
  let weighN = 0, weightG = 22, fedCount = 0, errorsAtStart = K.errorsSeen.length, dupFeeds = 0;
  const todayRows = () => K.model().todayRows.filter((r) => r.a && r.a.id === id).map((r) => r.kind + ":" + r.state);
  for (let d = 1; d <= 200; d++) {
    const cold = d % 3 === 0; // the app is swiped away and reopened every few days
    await K.day(1, 18, cold);
    const date = K.date;
    const away = date >= plan.awayFrom && date < plan.awayTo;
    if (away) continue;
    if (date === plan.awayTo) {
      await K.tab("today");
      const t = K.text();
      note("back after 2 weeks away: " + t.slice(0, 400));
      check("back: Today says the feed is overdue", /Overdue|Late|Missed/i.test(t), t.slice(0, 200));
      if (/Fed While You Were Away/.test(t)) { note("the Fed While You Were Away? card shows; nobody fed, so Not Now"); await K.tap("catchupno"); }
    }
    // stage up at 6 months
    if (date === "2026-12-15") {
      await K.openAnimal(id); await K.tap("editanimal", { id });
      await K.tap("pickst", { v: "adult" }); K.fill("a_feed", "4"); await K.save("edit animal");
      check("stage → Adult, every 4 days", K.A(id).stage === "adult" && K.A(id).feedDays === 4, K.toast());
    }
    const rows = todayRows();
    // feeding: Today's Fed menu, or the Log sheet with calcium (most days), Refused now and then
    if (rows.some((r) => /^feed:/.test(r))) {
      await K.tab("today");
      if (d % 5 === 0) {
        // Fed With… → calcium, 6 crickets
        const r = await K.logSheet(id, "feed", { f_cnt: "6" }, { pickdust: "cal", pickprey: "Crickets" });
        check("Fed With… calcium saved", /Logged|Saved|Fed/.test(r.toast) && !r.err, r.toast + " " + r.err);
      } else if (d % 17 === 0) {
        await K.tab("today"); await K.tap("quickrefuse", { id });
        check("Refused from Today", /Refused/.test(K.toast()), K.toast());
      } else {
        await K.tab("today");
        const before = K.logsOf(id, "feed").length;
        await K.tap("quickfeed", { id }, "Fed (Today)");
        if (d === 11) { await K.tap("quickfeed", { id }, "Fed (double tap)"); }
        const after = K.logsOf(id, "feed").length;
        if (after - before > 1) { dupFeeds++; K.note("double tap on Fed logged two feeds: " + K.lastToasts(2)); }
        if (d === 11) check("a double tap on Fed logs one feed", after - before === 1, `${after - before} feeds, toasts ${K.lastToasts(2)}`);
        fedCount++;
      }
    }
    // a care job on Today (calcium etc.)
    for (const r of K.model().todayRows.filter((r) => r.a && r.a.id === id && r.kind === "care")) await K.tap("caredone", { id, care: r.care.k }, "care Done");
    // weekly weigh on Sundays
    if (new Date(Date.parse(date + "T12:00:00Z")).getUTCDay() === 0) {
      weightG += 1.6;
      weighN++; const typo = weighN === 6; const typed = typo ? "450" : String(weightG.toFixed(1));
      const r = await K.logSheet(id, "weight", { f_g: typed });
      if (typo) {
        note("typo 450 g saved? toast: " + r.toast + " err: " + r.err + " sheet open: " + K.sheetOpen());
        if (K.sheetOpen()) { check("a 450 g leopard gecko gets a question before it saves", true, r.err || K.sheet().slice(0, 120)); await K.close(); }
        else {
          K.confused("a 450 g weight for a 37 g leopard gecko saved with no question (10x the last weight)");
          // fix it: Log tab → the entry's ✏️ → 45.0
          await K.tab("log");
          const w = K.logsOf(id, "weight").sort((a, b) => b.d.sortKey - a.d.sortKey)[0];
          const e = K.T.$$('[data-act="editlog"]').find((b) => b.dataset.uid === (w && (w.uid || (w.it && w.it.uid))));
          if (e) { await K.click(e, "editlog"); note("edit fields: " + K.T.$$("#sheethost input").map((i) => i.id + "=" + i.value).join(" ")); const gf = K.T.$$("#sheethost input").find((i) => i.value === "450"); if (gf) K.fill(gf.id, String(weightG.toFixed(1))); await K.save("edit weight"); }
          check("the typo is fixed with Edit", K.A(id).lastW && Math.abs(K.A(id).lastW.g - weightG) < 0.2, JSON.stringify(K.A(id).lastW && K.A(id).lastW.g));
        }
      }
    }
    // sheds
    if (date === plan.nextShed) {
      const q = d > 100 && d < 140 ? "stuck" : "clean";
      const r = await K.logSheet(id, "shed", {}, { pickq: q });
      note("shed logged: " + r.toast);
      plan.nextShed = K.addDays(date, plan.shedEvery + (d % 7));
    }
    // a reading on the cheap thermometer every 10 days (the cool side reads low once)
    if (d % 10 === 0) {
      const r = await K.logSheet(id, "reading", { f_tf: d === 60 ? "68" : "86", f_rh: "35" });
      if (d === 60) { await K.tab("today"); check("a 68 °F day reading shows Out Of Range on Today", /Out Of Range/.test(K.text()), K.text().slice(0, 200)); }
    }
    // a feed logged for the wrong day, then fixed (backdate by editing)
    if (d === 30) {
      const r = await K.logSheet(id, "feed", { f_date: K.addDays(date, -1) }, { pickdust: "plain" });
      note("backdated feed: " + r.toast);
    }
    // delete an entry, then Undo
    if (d === 75) {
      await K.tab("log");
      const n0 = K.allLogs().length;
      const del = K.T.$('[data-act="dellog"]');
      if (!del) { const e = K.T.$('[data-act="editlog"]'); if (e) await K.click(e, "editlog"); }
      const del2 = K.T.$('#sheethost [data-act="dellog"]') || K.T.$('[data-act="dellog"]');
      if (del2) { await K.click(del2, "dellog"); const del3 = K.T.$('#sheethost [data-act="dellog"]') || K.T.$('[data-act="dellog"]'); if (del3 && K.allLogs().length === n0) await K.click(del3, "dellog 2"); }
      const n1 = K.allLogs().length;
      note("delete: " + K.toast());
      const undone = await K.undo();
      check("deleting a log entry and Undo brings it back", n1 === n0 - 1 && undone && K.allLogs().length === n0, `${n0} → ${n1} → ${K.allLogs().length}, undo shown ${undone}`);
    }
    // the Growth tab every month: charts and tips
    if (d % 30 === 0) {
      await K.openAnimal(id);
      await K.tap("atab", { t: "growth" });
      const t = K.text();
      const ms = K.timeRender("growth");
      note(`Growth day ${d}: ${t.slice(0, 260)} (${ms.toFixed(0)} ms)`);
    }
  }
  // end checks
  K.collect();
  const a = K.A(id);
  note(`end: ${a.logs.length} log entries, ${K.logsOf(id, "feed").length} feeds, ${K.logsOf(id, "refuse").length} refusals, ${K.logsOf(id, "shed").length} sheds, ${a.weights.length} weights, status ${a.statusText}`);
  check("no thrown errors over 200 days", !K.errorsSeen.length, K.errorsSeen.slice(0, 3).join(" | "));
  check("no double-tap duplicate feeds", dupFeeds === 0, String(dupFeeds));
  await K.openAnimal(id); const ov = K.text();
  check("the animal page has no undefined / NaN", !/undefined|NaN|null/.test(ov), ov.slice(0, 200));
  await K.tap("atab", { t: "growth" }); const gr = K.text();
  check("Growth: weight chart and the temp / humidity charts are there", /Weight/i.test(gr) && /Temperature|Humidity/i.test(gr), gr.slice(0, 300));
  check("Growth has no undefined / NaN", !/undefined|NaN/.test(gr));
  await K.tab("log"); K.timeRender("log tab");
  await K.tab("money"); const mt = K.text(); note("Money at the end: " + mt.slice(0, 200));
  K.finish(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
