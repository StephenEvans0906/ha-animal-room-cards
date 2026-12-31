// E4 persona 5: a free user at 5 animals on the Play store build (a pretend Google Play with nothing bought), 120 days
// (Sep 1 → Dec 29 2026). Tries the sample animals first, clears them, adds 5 real animals (the 5th with Add And Start
// Another), meets the limit with a 6th, looks at the Pro-only parts (Genetics Calculator, Govee, Cloud Backup), sells one
// and adds another, has a corn snake clutch hatch with no room, imports a spreadsheet of 3 more, keeps the weekly
// Automatic Backup and the daily reminder. Checks the store listing's Free promises against what the app does.
// Run: REPO=<checkout> node p5-free.js   (writes ../out/p5-free.txt)
const { keeper, sleep } = require("./keeper.js");
const { PLAY, setupWith } = require("./billing-mock.js");
(async () => {
  const play = {};
  const K = await keeper("p5-free", { start: "2026-09-01", hour: 19, build: PLAY, setup: setupWith(play) });
  const { check, note } = K;
  await sleep(50);
  check("Play build, nothing bought: Free", !K.R.Gate.isPro());
  // samples
  await K.tap("samples"); await sleep(50);
  note("samples: " + K.toast() + " · active " + K.model().active.length);
  await K.tab("today"); note("Today with samples: " + K.text().slice(0, 200));
  await K.tab("animals"); const clr = K.find("samplesclear"); if (clr) { await K.tap("samplesclear"); if (K.find("samplesclear")) await K.tap("samplesclear"); } note("samples cleared: " + K.lastToasts(2) + " · animals " + K.model().animals.length);
  check("samples gone", K.model().animals.length === 0, String(K.model().animals.length));
  // 5 real animals: 4 with Add, the 5th with Add And Start Another
  const A = [["Maize", "Corn Snake", "Female"], ["Spike", "Bearded Dragon", "Male"], ["Mango", "Crested Gecko", "Unknown"], ["Noodle", "Ball Python", "Male"], ["Pebble", "Leopard Gecko", "Female"]];
  for (const [i, [n, sp, sx]] of A.entries()) {
    await K.tab("animals"); await K.tap("addanimal");
    K.fill("a_name", n); K.fill("a_species", sp); await sleep(80); const u = K.T.$('#a_sugg [data-act="guse"]'); if (u) await K.click(u, "guse");
    await K.tap("picks", { v: sx }); K.fill("a_lastfed", K.addDays(K.date, -3));
    if (i === 4) { await K.tap("saveadd"); note("the 5th with Add And Start Another: " + K.toast() + " · then on screen: " + (K.has("a_name") ? "a new Add form" : K.sheet().slice(0, 300))); if (K.has("a_name")) K.confused("Add And Start Another on the 5th (the last free) animal opens another Add form; it only says Pro when Save is tapped"); if (K.has("a_name")) { K.fill("a_name", "Slinky"); await K.save("6th via the form"); note("…then Save on that form: " + K.toast() + " · " + K.sheet().slice(0, 300)); await K.close(); } }
    else await K.save("add animal");
  }
  check("5 active", K.model().active.length === 5, String(K.model().active.length));
  // the 6th: the Pro sheet
  await K.tab("animals"); await K.tap("addanimal"); await sleep(60);
  const ps = K.sheet(); note("➕ Animal at 5: " + ps.slice(0, 600));
  check("the Pro sheet opens and says why (the 5-animal limit)", /Pro/.test(ps) && /5/.test(ps), ps.slice(0, 200));
  check("the Pro sheet shows the store's prices", /\$3\.99/.test(ps) && /\$29\.99/.test(ps) && /\$69\.99/.test(ps), ps.slice(0, 300));
  check("…and the free trial", /7-Day|7 Day|Free Trial|Trial/i.test(ps));
  const proWords = ps; await K.close();
  // what the Pro sheet says Pro adds vs the listing ("Pro removes the limit and adds nothing else")
  note("Pro sheet names: " + ["Genetics", "Govee", "Cloud Backup", "Unlimited", "Limit"].filter((w) => new RegExp(w, "i").test(proWords)).join(", "));
  // the Pro-only parts as a free user sees them
  await K.more("genetics"); const gt = K.text(); note("Genetics Calculator (free): " + gt.slice(0, 220));
  check("Genetics Calculator is Pro: an example and Unlock", /Unlock With Corkbark Pro/.test(gt));
  const noodle = K.idOf("Noodle");
  await K.openAnimal(noodle); const ov = K.text();
  check("no Govee pitch on a free animal's Overview", !/Govee/i.test(ov), (ov.match(/.{40}Govee.{60}/i) || [""])[0]);
  await K.tap("atab", { t: "details" }); const dt = K.text();
  note("Details tab Govee card (free): " + ((dt.match(/Govee Sensor.{0,200}/) || [""])[0]));
  if (/Comes with Corkbark Pro/.test(dt)) K.confused("a free animal's Details tab carries a Govee card ('Comes with Corkbark Pro' + Add Sensor) on every animal, while the temp tile was made pitch-free on purpose");
  await K.more("backup"); const bk = K.text(); note("Backup & Restore (free): " + bk.slice(0, 600));
  // sell one, add another
  await K.tab("money"); await K.tap("sale"); K.fill("m_what", "Spike"); const an = K.T.$("#m_animal"); if (an) { an.value = K.idOf("Spike"); an.dispatchEvent(new K.w.Event("change", { bubbles: true })); await sleep(10); }
  K.fill("m_price", "120"); const ar = K.T.$("#m_arch"); if (ar) ar.checked = true; await K.save("sale");
  note("sold Spike: " + K.toast());
  const r6 = await K.addAnimal("Biscuit", { a_species: "Leopard Gecko" });
  check("after a sale archives one, a new 5th fits", r6.ok, JSON.stringify(r6));
  // reminders on (free: one summary a day)
  await K.more("settings"); note("Settings: " + K.text().slice(0, 500));
  const remOn = K.find("remon", { v: "1" }); if (remOn) { await K.tap("remon", { v: "1" }); note("reminders: " + K.toast()); } else K.note("no remon button on Settings");
  // the days
  let weeks = 0, abCards = [];
  for (let d = 1; d <= 120; d++) {
    await K.day(1, 19, d % 3 === 0);
    await K.tab("today");
    for (const r of K.model().todayRows.filter((r) => r.kind === "feed")) await K.tap("quickfeed", { id: r.a.id }, "Fed");
    for (const r of K.model().todayRows.filter((r) => r.kind === "care")) await K.tap("caredone", { id: r.a.id, care: r.care.k }, "care Done");
    if (d % 7 === 0) { await sleep(60); await K.more("backup"); const c = (K.T.$("#autocard") || { textContent: "" }).textContent.replace(/\s+/g, " "); abCards.push(`${K.date}: ${(c.match(/Automatic Backup: [^.]{0,80}/) || [c.slice(-120)])[0]}`); }
    // the corn snake lays (day 30) and the eggs hatch (day 90) with no room left
    if (d === 30) { const m = K.idOf("Maize"); await K.openAnimal(m); await K.tap("brclutchnew", { id: m }); K.fill("b_count", "12"); await K.save("clutch"); note("Maize clutch: " + K.toast() + " " + K.sherr()); }
    if (d === 90) {
      await K.more("breeding"); const b = K.T.$('[data-act="brclutch"]');
      if (b) { const cid = b.dataset.id; await K.click(b, "open clutch"); await K.tap("brhatch", { id: cid }); await K.save("hatch"); note("hatched: " + K.toast()); await K.tap("brhatchlings", { id: cid }); const s = K.sheet(); note("hatchlings sheet at 5 of 5: " + s.slice(0, 400)); const n0 = K.model().animals.length; const all = K.T.$('#sheethost [data-act="brmakeall"]'); if (all) { await K.click(all, "brmakeall", 60); } note("Add All at 5 of 5: " + K.toast() + " " + K.sherr() + " · animals " + n0 + " → " + K.model().animals.length + " · active " + K.model().active.length + " · " + K.sheet().slice(0, 200)); }
      else K.giveUp("no clutch on Breeding to hatch");
    }
    // a spreadsheet of 3 more (day 100)
    if (d === 100) {
      const csv = "Name,Species,Sex,Morph,Last Fed\nRio,Corn Snake,Male,Amel,2026-12-01\nSage,Kenyan Sand Boa,Female,,2026-12-02\nTaco,Crested Gecko,Unknown,Harlequin,2026-12-05\n";
      await K.R.addFileBytes("more.csv", new TextEncoder().encode(csv)); await sleep(150);
      note("import sheet (free at 5): " + K.sheet().slice(0, 500));
      await K.save("import"); await sleep(80);
      note("import: " + K.toast() + " · active " + K.model().active.length + " · archived " + K.model().animals.filter((a) => a.archived).length);
      check("Free import keeps 5 active, the rest archived with their rows", K.model().active.length === 5);
    }
  }
  note("Automatic Backup card weekly: " + abCards.slice(0, 4).join(" ‖ "));
  check("the weekly Automatic Backup ran (free)", abCards.some((c) => !/None Yet|Checking/.test(c)), abCards.slice(-1)[0]);
  const plan = K.R.reminderPlan ? K.R.reminderPlan() : null;
  note("reminder plan: " + JSON.stringify(plan).slice(0, 400));
  check("no thrown errors", !K.errorsSeen.length, K.errorsSeen.slice(0, 3).join(" | "));
  note("store calls: " + [...new Set(play.calls)].join(", "));
  K.finish(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
