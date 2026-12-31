// E4 persona 4: a dart frog keeper with live cultures and dusting, Free, 150 days (Aug 1 → Dec 29 2026).
// Four vivariums kept as four "animals" (a trio, a pair, a group and a horned frog), two fruit fly cultures restarted
// every 2 weeks (one crashes), springtails and isopods fed weekly, dusting rotated (calcium most feeds, a multivitamin
// on Sundays, plain now and then), daily misting with Done For All, humidity readings, supplies with expiry dates.
// Mistakes: a feed logged on the wrong vivarium (deleted), quick Fed on a busy night (no powder), a culture marked
// Crashed by mistake and set back to Plenty.
// Run: REPO=<checkout> node p4-frogs.js   (writes ../out/p4-frogs.txt)
const { keeper, sleep } = require("./keeper.js");
(async () => {
  const K = await keeper("p4-frogs", { start: "2026-08-01", hour: 18 });
  const { check, note } = K;
  const add = async (name, sp, feed, prey, mode) => {
    await K.tab("animals"); await K.tap("addanimal");
    K.fill("a_name", name); K.fill("a_species", sp); await sleep(120);
    const u = K.T.$('#a_sugg [data-act="guse"]'); if (u) await K.click(u, "guse"); else note("no guide match for " + sp);
    if (mode) await K.tap("pickf", { v: mode });
    K.fill("a_feed", String(feed)); K.fill("a_prey", prey); K.fill("a_care_mist", "1");
    await K.save("add animal");
    const a = K.A(K.idOf(name));
    return `${K.toast()} · ${a ? `${a.species}, ${a.group}, feed ${a.feedMode} every ${a.feedDays}, weight tracked ${a.trackWeight}, care ${JSON.stringify(a.care)}, targets ${a.targets.map((t) => t.label + " " + t.min + "-" + t.max).join(", ")}` : "not added"}`;
  };
  note(await add("Azureus Trio", "Dyeing Poison Frog", 2, "Fruit Flies"));
  note(await add("Leucs", "Yellow-banded Poison Dart Frog", 2, "Fruit Flies"));
  note(await add("Vents Group", "Amazonian Poison Frog", 1, "Fruit Flies"));
  note(await add("Chonk", "Ornate Horned Frog", 7, "Nightcrawlers"));
  const ids = ["Azureus Trio", "Leucs", "Vents Group", "Chonk"].map((n) => K.idOf(n));
  check("4 frogs added", ids.every(Boolean), ids.join());
  // cultures on Freezer & Feeders
  const culture = async (kind, name, started, restart, care) => {
    await K.more("freezer"); await K.tap("cfadd"); await K.tap("cfkind", { v: kind });
    K.fill("cf_name", name); if (started) K.fill("cf_start", started); if (restart != null) K.fill("cf_restart", String(restart)); if (care != null) K.fill("cf_care", String(care));
    await K.save("add culture"); return K.toast();
  };
  note(await culture("ff", "Melanogaster #1", "2026-07-25", 14, null));
  note(await culture("ff", "Hydei #2", "2026-07-31", 14, null));
  note(await culture("spring", "Springtails", "2026-07-01", null, 7));
  note(await culture("iso", "Dwarf Whites", "2026-06-15", null, 7));
  check("4 cultures", (K.R.db.settings.cultures || []).length === 4, JSON.stringify((K.R.db.settings.cultures || []).map((c) => c.name)));
  // supplies with expiry
  await K.more("supplies");
  for (const [n, exp] of [["Repashy Calcium Plus", "2027-03-01"], ["Repashy Supervite", "2026-10-15"]]) { await K.tap("supadd"); K.fill("u_name", n); K.fill("u_exp", exp); await K.save("add supply"); note(K.toast()); }
  let quick = 0, fedWith = 0, wrong = false, crashed = false, frictions = { feedSheets: 0, bulkNoDust: 0 };
  for (let d = 1; d <= 150; d++) {
    await K.day(1, 18, d % 6 === 0);
    const date = K.date, wd = new Date(Date.parse(date + "T12:00:00Z")).getUTCDay();
    await K.tab("today");
    // misting: Done For All
    const mb = K.T.$$('[data-act="bulk"]').find((b) => b.dataset.k !== "feed");
    if (mb) { await K.click(mb, "open Done For All care"); await K.save("Done For All care"); }
    // feeding: each vivarium that's due gets Fed With… (dusted); on busy Fridays the bulk / quick Fed
    // (the guide makes frogs Log Only: no feed comes due on Today, so the keeper feeds on their own rhythm)
    const every = { [ids[0]]: 2, [ids[1]]: 2, [ids[2]]: 1, [ids[3]]: 7 };
    const dueRows = K.model().todayRows.filter((r) => r.kind === "feed" && r.a).map((r) => r.a.id);
    if (d === 1) note("feed rows on Today with Log Only frogs: " + dueRows.length);
    const due = ids.filter((i) => { const lf = K.A(i).lastFeed; return !lf || K.addDays(lf.d.date, every[i]) <= date; });
    if (due.length) {
      if (wd === 5) {
        const fb = K.find("bulk", { k: "feed" });
        if (fb) { await K.tap("bulk", { k: "feed" }); const s = K.sheet(); if (!/Dust|Calcium/i.test(s)) frictions.bulkNoDust++; await K.save("Done For All feed"); quick += due.length; }
        else { if (d < 8) note("no Done For All: Feeding with Log Only frogs; quick Fed on each page"); for (const id of due) { await K.openAnimal(id); await K.tap("quickfeed", { id }, "quick Fed (animal page)"); quick++; } }
      } else {
        const dust = wd === 0 ? "multi" : d % 5 === 0 ? "plain" : "cal";
        for (const id of due) {
          const prey = K.A(id).prey;
          const r = await K.logSheet(id, "feed", { f_cnt: id === ids[3] ? "2" : "30" }, { pickdust: dust });
          frictions.feedSheets++; fedWith++;
          if (!/Fed/.test(r.toast) || r.err) note(`Fed With… on ${K.A(id).name}: ${r.toast} ${r.err}`);
        }
      }
    }
    // a feed logged on the wrong vivarium (Chonk instead of Leucs), then deleted from History
    if (d === 12) {
      await K.openAnimal(ids[1]); await K.tap("log", { id: ids[1] });
      await K.tap("pickk", { v: "feed" });
      const sel = K.T.$("#f_animal"); if (sel) { sel.value = ids[3]; sel.dispatchEvent(new K.w.Event("change", { bubbles: true })); await sleep(20); }
      note("Log sheet after switching the animal to Chonk: " + K.sheet().slice(0, 200));
      await K.save("log feed (wrong animal)"); note("wrong-animal feed: " + K.toast());
      await K.openAnimal(ids[3]); await K.tap("atab", { t: "history" });
      const f = K.logsOf(ids[3], "feed").sort((a, b) => b.d.sortKey - a.d.sortKey)[0];
      note("Chonk's newest feed: " + (f ? f.d.date + " " + f.d.prey : "none"));
      const e = f && K.T.$(`[data-act="editlog"][data-uid="${f.uid}"]`);
      if (e) { await K.click(e, "editlog"); await K.tap("dellog"); await K.tap("dellog"); }
      note("deleted: " + K.toast());
      check("the wrong feed is gone from Chonk", !K.logsOf(ids[3], "feed").some((l) => l.d.date === date), K.logsOf(ids[3], "feed").map((l) => l.d.date).slice(-2).join());
    }
    // cultures from Today
    await K.tab("today");
    for (const r of K.model().todayRows.filter((r) => r.kind === "culture")) {
      const btns = K.T.$$(`[data-act^="cf"][data-id="${r.cult.id}"]`);
      if (!btns.length) { K.giveUp("a culture row on Today has no button: " + r.text); continue; }
      await K.click(btns[0], "culture " + btns[0].dataset.act);
    }
    // day 40: Hydei #2 crashes (mold): Freezer & Feeders → its level → Crashed; restarted 2 days later
    if (d === 40 || d === 55) {
      await K.more("freezer");
      const c = (K.R.db.settings.cultures || []).find((x) => /Hydei/.test(x.name));
      const b = K.T.$(`[data-act="cflevel"][data-id="${c.id}"][data-v="crashed"]`);
      if (!b) { const e = K.T.$(`[data-act="cfedit"][data-id="${c.id}"]`); note("no Crashed button on the Freezer page; culture card: " + K.text().slice(K.text().indexOf("Hydei"), K.text().indexOf("Hydei") + 200)); if (e) K.confused("marking a culture Crashed isn't on its row; looking in Edit"); }
      else { await K.click(b, "cflevel crashed"); note("crashed: " + K.toast()); crashed = true; }
      if (d === 55) { // by mistake on the wrong culture → back to Plenty
        const m1 = (K.R.db.settings.cultures || []).find((x) => /Melanogaster/.test(x.name));
        const b2 = K.T.$(`[data-act="cflevel"][data-id="${m1.id}"][data-v="crashed"]`); if (b2) { await K.click(b2, "cflevel crashed (mistake)"); const u = await K.undo(); note("Crashed by mistake on Melanogaster, then Undo: " + (u ? K.toast() : "no Undo on the toast")); if (!u) { const ok = K.T.$(`[data-act="cflevel"][data-id="${m1.id}"][data-v="ok"]`); if (ok) await K.click(ok, "cflevel ok"); } check("the mistaken Crashed is undone", (K.R.db.settings.cultures || []).find((x) => x.id === m1.id).level === "ok"); }
      }
    }
    // supplies: Supervite runs low on day 60, restocked day 64 (a new tub with a new date)
    if (d === 60) { await K.more("supplies"); const s = K.model().supplies.find((x) => /Supervite/.test(x.name)); const b = K.T.$(`[data-act="suplevel"][data-id="${s.id}"][data-v="low"]`); if (b) await K.click(b, "supply low"); note("Supervite low: " + K.toast()); }
    if (d === 64) { await K.tab("today"); const s = K.model().supplies.find((x) => /Supervite/.test(x.name)); await K.tap("suplevel", { id: s.id, v: "ok" }, "restocked"); note("restocked from Today: " + K.toast()); await K.more("supplies"); await K.tap("supedit", { id: s.id }); K.fill("u_exp", "2027-08-01"); await K.save("edit supply"); note("new expiry: " + K.toast()); }
    if (date === "2026-10-16") { await K.tab("today"); note("Today the day after Supervite's first expiry date: " + K.text().slice(0, 300)); }
    // humidity readings every 3 days (the trio's viv runs dry in October)
    if (d % 3 === 0) {
      const rh = d > 60 && d < 80 ? "62" : "88";
      const r = await K.logSheet(ids[0], "reading", { f_rh: rh, f_tf: "74" }, { pickn: "0" });
      if (d === 63) { await K.tab("today"); check("a 62% reading in a dart frog viv shows Out Of Range", /Out Of Range/.test(K.text()) && /Dry|Low|Humid/i.test(K.text()), K.text().slice(0, 240)); }
    }
    if (d % 30 === 0) {
      await K.openAnimal(ids[0]); const ov = K.text(); K.timeRender("frog overview");
      note(`Azureus overview day ${d}: ${ov.slice(ov.indexOf("Overview"), ov.indexOf("Overview") + 50)} … dust facts: ${(ov.match(/(Dusted[^·]{0,60}|Last Dust[^·]{0,40}|Calcium[^·]{0,40})/g) || []).slice(0, 4).join(" | ")}`);
      await K.tap("atab", { t: "growth" }); const g = K.text(); note(`Azureus Growth day ${d}: ${g.slice(g.indexOf("Growth") + 6, g.indexOf("Growth") + 220)}`);
    }
  }
  // ---------- the end ----------
  const a = K.A(ids[0]);
  const feeds = K.logsOf(ids[0], "feed"), dusts = {}; feeds.forEach((l) => { const k = (l.d.extra && l.d.extra.dust) || l.d.dust || "none"; dusts[k] = (dusts[k] || 0) + 1; });
  note(`Azureus: ${feeds.length} feeds, dust ${JSON.stringify(dusts)}; care due ${JSON.stringify(a.careDue)}`);
  check("dusting saved on Fed With… feeds", (dusts.cal || 0) + (dusts.multi || 0) > 0, JSON.stringify(dusts));
  note(`feed sheets opened by hand: ${frictions.feedSheets} over 150 days (Fed With… for each vivarium); Done For All Feeding had no dusting choice on ${frictions.bulkNoDust} Fridays`);
  if (frictions.bulkNoDust) K.confused("Done For All Feeding has no dusting choice: a frog keeper who dusts every feed has to open Fed With… for each vivarium every feeding day (" + frictions.feedSheets + " sheets in 150 days for 4 vivariums)");
  // the Calcium job: dusted feeds mark it
  const calRows = K.model().todayRows.filter((r) => r.kind === "care" && /cal/i.test(r.care.k));
  note("Calcium / vitamin care rows on Today at the end: " + calRows.length);
  await K.more("freezer"); note("Freezer & Feeders at the end: " + K.text().slice(0, 500));
  const cs = K.R.db.settings.cultures || [];
  check("cultures still 4, none lost", cs.length === 4, cs.map((c) => `${c.name} ${c.level} started ${c.started}`).join("; "));
  note(cs.map((c) => `${c.name}: ${c.level}, started ${c.started}, last care ${c.lastCare}`).join(" · "));
  // the backup carries the cultures (they live in settings)
  const text = await K.R.db.exportBackup(new Date(K.at(K.date, 12)));
  check("the backup carries the cultures", /Melanogaster/.test(text) && /Dwarf Whites/.test(text));
  check("no thrown errors", !K.errorsSeen.length, K.errorsSeen.slice(0, 3).join(" | "));
  K.finish(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
