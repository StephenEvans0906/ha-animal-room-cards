// E4 persona 8: a two-person household (Sam's phone A and Alex's phone B) sharing one collection by passing backup
// files, Free, 60 days (Nov 1 → Dec 31 2026). Day 0: A sets up 4 animals and the freezer and saves a backup; B restores
// it. Then both log on their own phones (A feeds the snakes, B the lizards, B buys mice and adds a 5th animal). Day 21:
// B sends A a backup and A restores it (what does A lose? does the sheet say?), then Undo Restore. Then the other way to
// combine: B's Animals and Log spreadsheets imported on A. Then 5 weeks of "A is the main phone, B restores A's backup
// every Sunday" and what B loses each week.
// Run: REPO=<checkout> node p8-household.js   (writes ../out/p8-household.txt)
const { keeper, sleep } = require("./keeper.js");
(async () => {
  const A = await keeper("p8-household", { start: "2026-11-01", hour: 18 });
  const { check, note } = A;
  note("— phone A (Sam) —");
  await A.more("freezer"); await A.tap("fzadd"); A.fill("z_name", "Small Mouse"); A.fill("z_qty", "30"); await A.save("add feeder");
  const four = [["Kernel", "Corn Snake", "7"], ["Bowie", "Ball Python", "10"], ["Freckles", "Leopard Gecko", "3"], ["Sunny", "Bearded Dragon", "2"]];
  for (const [n, sp, fd] of four) { const r = await A.addAnimal(n, { a_species: sp, a_feed: fd, a_lastfed: "2026-10-30", ...(/Snake|Python/.test(sp) ? { a_fzname: "Small Mouse" } : { a_prey: "Crickets" }) }); if (!r.ok) note("add " + n + " " + JSON.stringify(r)); }
  check("A: 4 animals", A.model().active.length === 4);
  const bk0 = await A.R.db.exportBackup(new Date(A.at(A.date, 18)));
  // phone B: a separate phone (its own storage), same clock
  const B = await keeper("p8-household-B", { start: "2026-11-01", hour: 18 });
  B.R.importText(bk0); await sleep(40); note("B's restore sheet: " + B.sheet().slice(0, 300)); await B.save("restore"); await sleep(100);
  check("B restored A's 4 animals and the freezer", B.model().active.length === 4 && B.fz()["Small Mouse"] === 30, `${B.model().active.length} ${JSON.stringify(B.fz())}`);
  // 3 weeks apart
  const feedOn = async (K, who) => { await K.tab("today"); for (const r of K.model().todayRows.filter((r) => r.kind === "feed" && who.includes(r.a.name))) await K.tap("quickfeed", { id: r.a.id }, "Fed"); };
  for (let d = 1; d <= 21; d++) {
    await A.day(1, 18); await B.day(1, 19);
    await feedOn(A, ["Kernel", "Bowie"]); await feedOn(B, ["Freckles", "Sunny"]);
    if (d === 9) { const r = await A.logSheet(A.idOf("Kernel"), "shed", {}, { pickq: "clean" }); note("A: Kernel shed " + r.toast); }
    if (d === 12) { await B.more("freezer"); const f = B.model().freezer[0]; await B.tap("fzbuy", { id: f.id }); const q = B.T.$$("#sheethost input").find((i) => /qty/.test(i.id)), pr = B.T.$$("#sheethost input").find((i) => /price|paid|cost/.test(i.id)); if (q) B.fill(q.id, "20"); if (pr) B.fill(pr.id, "24"); await B.save("bought"); note("B: bought 20 mice " + B.toast()); }
    if (d === 15) { const r = await B.addAnimal("Nugget", { a_species: "Crested Gecko", a_prey: "Fruit Diet", a_feed: "2" }); note("B: added Nugget " + r.toast); }
  }
  const aOwn = A.allLogs().filter((l) => l.d.date > "2026-11-01").length, bOwn = B.allLogs().filter((l) => l.d.date > "2026-11-01").length;
  note(`after 3 weeks: A has ${A.allLogs().length} entries (${aOwn} new), freezer ${JSON.stringify(A.fz())}; B has ${B.allLogs().length} (${bOwn} new), freezer ${JSON.stringify(B.fz())}, ${B.model().active.length} animals`);
  // B → A by backup
  const bkB = await B.R.db.exportBackup(new Date(B.at(B.date, 19)));
  A.R.importText(bkB); await sleep(40);
  const rs = A.sheet(); note("A's restore sheet for B's backup: " + rs.slice(0, 500));
  if (!/newer|since|lose|lost|would go|not in this backup/i.test(rs)) A.confused(`A's restore sheet for B's backup says only "Everything on this phone now is replaced": nothing tells Sam that ${aOwn} entries logged on this phone (Kernel's and Bowie's feeds, the shed) aren't in Alex's file and will go`);
  const aBefore = A.allLogs().map((l) => l.d.id);
  await A.save("restore"); await sleep(120);
  const lost = aBefore.filter((x) => !A.allLogs().some((l) => l.d.id === x));
  note(`A after restoring B's backup: ${A.allLogs().length} entries; ${lost.length} of A's entries gone (${A.allLogs().filter((l) => l.d.type === "shed").length} sheds left); freezer ${JSON.stringify(A.fz())}`);
  check("restoring the other phone's backup drops this phone's own entries (as the sheet warns)", lost.length > 0, String(lost.length));
  const u = await A.undo(); await sleep(150);
  check("Undo Restore brings A's own data back", u && A.allLogs().length === aBefore.length, `${u} ${A.allLogs().length} vs ${aBefore.length}`);
  // the other way: B's spreadsheets imported on A
  const animalsCsv = B.R.csvOf("animals"), logCsv = B.R.csvOf("log");
  note(`B's Animals CSV head: ${animalsCsv.split("\n")[0]}`); note(`B's Log CSV head: ${logCsv.split("\n")[0]}`);
  const imp = async (name, text) => { await A.R.addFileBytes(name, new TextEncoder().encode(text)); await sleep(200); const s = A.sheet(); await A.save("import " + name); await sleep(200); return { s, t: A.toast(), e: A.sherr() }; };
  const n0 = A.allLogs().length;
  const i1 = await imp("corkbark-animals.csv", animalsCsv); note(`A imports B's Animals CSV: ${i1.s.slice(0, 400)} → ${i1.t} ${i1.e}`);
  const i2 = await imp("corkbark-log.csv", logCsv); note(`A imports B's Log CSV: ${i2.s.slice(0, 400)} → ${i2.t} ${i2.e}`);
  await A.close();
  const bFeeds = B.allLogs().filter((l) => l.d.type === "feed" && l.d.date > "2026-11-01" && ["freckles", "sunny"].includes(l.d.animalId)).length;
  const aFeedsFromB = A.allLogs().filter((l) => l.d.type === "feed" && l.d.date > "2026-11-01" && ["freckles", "sunny"].includes(l.d.animalId)).length;
  note(`after the CSV imports: A has ${A.allLogs().length} entries (was ${n0}); Freckles + Sunny feeds on A ${aFeedsFromB} of B's ${bFeeds}; Nugget on A: ${!!A.idOf("Nugget")}; A's freezer ${JSON.stringify(A.fz())} (B bought 20)`);
  const dupFeeds = (() => { const seen = {}; let n = 0; A.allLogs().filter((l) => l.d.type === "feed").forEach((l) => { const k = l.d.animalId + l.d.date; if (seen[k]) n++; seen[k] = 1; }); return n; })();
  check("the CSV merge: B's lizard feeds land on A once each", aFeedsFromB === bFeeds && dupFeeds === 0, `${aFeedsFromB}/${bFeeds}, ${dupFeeds} doubled`);
  check("…and B's mouse purchase reaches A's freezer", A.fz()["Small Mouse"] === B.fz()["Small Mouse"], `A ${A.fz()["Small Mouse"]} vs B ${B.fz()["Small Mouse"]}`);
  // weekly: A is the main phone; every Sunday B restores A's backup; B logs midweek anyway
  let bLost = 0;
  for (let d = 22; d <= 60; d++) {
    await A.day(1, 18); await B.day(1, 19);
    await feedOn(A, ["Kernel", "Bowie", "Freckles"]); await feedOn(B, ["Sunny", "Nugget"]);
    if (new Date(Date.parse(A.date + "T12:00:00Z")).getUTCDay() === 0) {
      const bk = await A.R.db.exportBackup(new Date(A.at(A.date, 18)));
      const before = B.allLogs().map((l) => l.d.id);
      B.R.importText(bk); await sleep(30); await B.save("restore"); await sleep(80);
      const gone = before.filter((x) => !B.allLogs().some((l) => l.d.id === x)).length; bLost += gone;
      note(`Sunday ${A.date}: B restores A's backup, ${gone} of B's entries gone`);
    }
  }
  note(`5 weeks of Sunday restores: ${bLost} entries Alex logged on B are gone (Sunny's and Nugget's feeds were only on B)`);
  if (bLost) A.giveUp(`two people can't keep one collection: there's no merge or sync between phones; every restore replaces, so the other phone's entries are lost (${bLost} of Alex's in 5 weeks); the CSV import brings feeds back but not the freezer or money`);
  check("no thrown errors (A)", !A.errorsSeen.length, A.errorsSeen.slice(0, 3).join(" | "));
  check("no thrown errors (B)", !B.errorsSeen.length, B.errorsSeen.slice(0, 3).join(" | "));
  B.finish(); A.finish(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
