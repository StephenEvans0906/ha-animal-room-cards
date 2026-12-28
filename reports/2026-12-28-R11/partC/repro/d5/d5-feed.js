// D5: feeding with the freezer count; sheds and weights; Done For All Due.
// Run: REPO=<checkout> node d5-feed.js   (writes ../out/d5-feed.txt)
const { boot, sleep, recorder } = require("./lib.js");
const { check, note, finish } = recorder("d5-feed");
const day = (d) => Date.parse(d + "T15:00:00");
(async () => {
  const T = await boot({ now: day("2026-12-01") });
  const { R } = T;
  const fz = () => Object.fromEntries(R.model.freezer.map((f) => [f.name, f.count]));
  await T.addFeeder("Small Rat", 3, { z_g: "45" }).catch(async () => { await T.addFeeder("Small Rat", 3); });
  note("freezer sheet fields: " + Object.keys(fz()).join());
  check("freezer has 3 Small Rat", fz()["Small Rat"] === 3, JSON.stringify(fz()));
  await T.addFeeder("Fuzzy Mouse", 1);
  const ids = [];
  for (const n of ["Luna", "Atlas", "Nova"]) {
    await T.tab("animals"); await T.click('[data-act="addanimal"]'); T.fill("a_name", n); T.fill("a_species", "Ball Python"); T.fill("a_feed", "7");
    const sel = T.$("#a_fz"); const o = [...sel.options].find((x) => /Small Rat/.test(x.textContent)); sel.value = o.value;
    await T.click('[data-act="save"]', 60);
    ids.push(R.model.animals.find((a) => a.name === n).id);
  }
  check("3 animals on Small Rat", ids.every((id) => R.model.byId[id].freezerItem), ids.join());
  // a feed logged at add time? none; the first feed is due 7 days after acquired
  T.setNow(day("2026-12-08")); R.refresh(); R.render(); await T.tab("today");
  note("Today Dec 8: " + T.text().slice(0, 300));
  check("Today lists 3 feeds due", T.$$('[data-act="quickfeed"]').length === 3, String(T.$$('[data-act="quickfeed"]').length));
  // 1. Fed on Today: 3 → 2; Undo → 3
  await T.click(`[data-act="quickfeed"][data-id="${ids[0]}"]`, 60);
  check("Fed on Today: freezer 3 → 2, toast says so", fz()["Small Rat"] === 2 && /Taken From The Freezer \(2 Left\)/.test(T.toast()), T.toast());
  await T.click("#toastact", 80);
  check("Undo: freezer back to 3 and the feed gone", fz()["Small Rat"] === 3 && !R.model.byId[ids[0]].lastFeed, `${fz()["Small Rat"]} ${JSON.stringify(R.model.byId[ids[0]].lastFeed || null)}`);
  // 2. Done For All Due: 3 animals, 3 rats → 0
  const bulk = T.$('[data-act="bulk"][data-k="feed"]') || T.$('[data-act="bulk"]');
  check("Done For All: Feeding (3) shown", !!bulk && /\(3\)/.test(bulk.textContent), bulk ? bulk.textContent : "none");
  await T.click(bulk, 60);
  note("bulk sheet: " + T.sheet().slice(0, 400));
  await T.click('#sheethost [data-act="save"]', 100);
  check("Done For All: freezer 3 → 0, one toast", fz()["Small Rat"] === 0, `${fz()["Small Rat"]} :: ${T.toast()}`);
  check("Done For All: all 3 fed", ids.every((id) => R.model.byId[id].logs.some((l) => l.d.type === "feed")));
  await T.click("#toastact", 100);
  check("Done For All Undo: freezer 3 again, no feeds", fz()["Small Rat"] === 3 && ids.every((id) => !R.model.byId[id].logs.some((l) => l.d.type === "feed")), `${fz()["Small Rat"]} :: ${T.toast()}`);
  // 3. Freezer short: 2 rats left, 3 due
  await T.click(`[data-act="quickfeed"][data-id="${ids[0]}"]`, 60);
  await T.click('[data-act="bulk"]', 60); note("bulk sheet with 2 rats for 2 snakes: " + T.sheet().slice(0, 300));
  await T.click('#sheethost [data-act="save"]', 100);
  check("then Done For All for the other 2: freezer 0", fz()["Small Rat"] === 0, `${fz()["Small Rat"]} :: ${T.toast()}`);
  // 4. a feed at 0: logged, freezer stays 0, toast says Recount Or Log A Purchase
  T.setNow(day("2026-12-15")); R.refresh(); R.render(); await T.tab("today");
  await T.click(`[data-act="quickfeed"][data-id="${ids[0]}"]`, 60);
  check("feed with 0 left: never below 0, toast explains", fz()["Small Rat"] === 0 && /No Small Rat Left/.test(T.toast()), T.toast());
  note("Today freezer row at 0: " + (T.$$(".trow").map((x) => x.textContent.replace(/\s+/g, " ")).filter((x) => /Freezer/.test(x)).join(" | ") || "none"));
  // 5. Bought 10 with a price → freezer 10, Money
  await T.more("freezer");
  note("freezer screen acts: " + T.acts().filter((x) => /^fz/.test(x)).join(" | "));
  const buy = T.$('[data-act="fzbuy"]'); await T.click(buy, 40);
  note("buy sheet: " + T.sheet().slice(0, 200) + " fields " + T.$$("#sheethost input").map((i) => i.id).join());
  const q = T.$$("#sheethost input").find((i) => /qty/.test(i.id)); const pr = T.$$("#sheethost input").find((i) => /price|paid|cost/.test(i.id));
  T.fill(q.id, "10"); if (pr) T.fill(pr.id, "25");
  await T.click('#sheethost [data-act="save"]', 60);
  check("Bought 10 Small Rat: 10 in the freezer", fz()["Small Rat"] === 10, `${JSON.stringify(fz())} :: ${T.toast()}`);
  await T.tab("money"); check("…and $25 shows in Money as spent", /\$25/.test(T.text()), T.text().slice(0, 200));
  // 6. Log sheet feed with the freezer box ticked, then delete the entry: the pull goes with it
  await T.openAnimal(ids[1]); await T.click(`[data-act="log"][data-id="${ids[1]}"]`);
  if (T.$('[data-act="pickk"][data-v="feed"]')) await T.click('[data-act="pickk"][data-v="feed"]');
  check("Log sheet Feed: Take One Out ticked by default for an animal with a feeder", T.$("#f_pull") && T.$("#f_pull").checked);
  T.fill("f_date", "2026-12-14");
  await T.click('#sheethost [data-act="save"]', 60);
  check("Log sheet feed (backdated a day): 10 → 9", fz()["Small Rat"] === 9, `${fz()["Small Rat"]} :: ${T.toast()}`);
  // edit its date: the pull follows; delete: the pull goes
  const fe = R.model.byId[ids[1]].logs.filter((l) => l.d.type === "feed").sort((a, b) => b.d.sortKey - a.d.sortKey)[0];
  await T.tab("log"); const eb = T.$(`[data-act="editlog"][data-uid="${fe.uid || fe.it && fe.it.uid}"]`) || T.$$('[data-act="editlog"]')[0];
  note("log acts sample: " + T.acts().filter((x) => /log/.test(x)).slice(0, 6).join(" | "));
  if (eb) { await T.click(eb); T.fill("e_date", "2026-12-12"); await T.click('#sheethost [data-act="save"]', 60); }
  const pulls = R.model.logs.filter((l) => l.d.type === "freezer" && l.d.kind === "pull" && l.d.animalId === ids[1]).map((l) => l.d.date);
  note("pull dates for " + ids[1] + " after date edit: " + pulls.join());
  check("still 9 after the date edit", fz()["Small Rat"] === 9, String(fz()["Small Rat"]));
  // refused with the box: counted down (the thawed rat is used)
  await T.openAnimal(ids[2]); await T.click(`[data-act="log"][data-id="${ids[2]}"]`); await T.click('[data-act="pickk"][data-v="refuse"]').catch(() => {});
  note("Refused form: pull box " + (T.$("#f_pull") ? (T.$("#f_pull").checked ? "ticked" : "unticked") : "absent") + "; labels: " + T.sheet().slice(0, 250));
  await T.click('#sheethost [data-act="save"]', 60);
  note("after Refused: freezer " + fz()["Small Rat"] + " :: " + T.toast());
  // 7. Weights and sheds
  await T.openAnimal(ids[0]); await T.click(`[data-act="log"][data-id="${ids[0]}"]`); await T.click('[data-act="pickk"][data-v="weight"]').catch(() => {});
  T.fill("f_g", "1,250"); await T.click('#sheethost [data-act="save"]', 60);
  check("weight 1,250 g saved as 1250", R.model.byId[ids[0]].logs.some((l) => l.d.type === "weight" && l.d.grams === 1250), T.toast());
  await T.click(`[data-act="log"][data-id="${ids[0]}"]`); await T.click('[data-act="pickk"][data-v="weight"]').catch(() => {});
  T.fill("f_g", "0"); await T.click('#sheethost [data-act="save"]', 40); note("weight 0: " + (T.$("#sherr") || {}).textContent);
  T.fill("f_g", "abc"); await T.click('#sheethost [data-act="save"]', 40); note("weight abc: " + (T.$("#sherr") || {}).textContent);
  await T.click('[data-act="close"]');
  T.setNow(day("2026-12-16")); R.refresh(); R.render();
  await T.openAnimal(ids[0]); await T.click(`[data-act="log"][data-id="${ids[0]}"]`); await T.click('[data-act="pickk"][data-v="weight"]').catch(() => {});
  T.fill("f_g", "1190"); await T.click('#sheethost [data-act="save"]', 60);
  note("2nd weight toast: " + T.toast());
  // sheds: In Blue pauses feeding, Shed clears it
  await T.click(`[data-act="log"][data-id="${ids[0]}"]`); await T.click('[data-act="pickk"][data-v="blue"]').catch(() => {});
  note("In Blue sheet: " + T.sheet().slice(0, 160)); await T.click('#sheethost [data-act="save"]', 60); note("In Blue toast: " + T.toast());
  T.setNow(day("2026-12-22")); R.refresh(); R.render(); await T.tab("today");
  const lunaRow = T.$$(".trow").map((x) => x.textContent.replace(/\s+/g, " ")).filter((x) => /Luna/.test(x));
  check("In Blue: no Feed Late row for Luna on Today", !lunaRow.some((x) => /Feed|Late/.test(x)), lunaRow.join(" | "));
  await T.openAnimal(ids[0]); await T.click(`[data-act="log"][data-id="${ids[0]}"]`); await T.click('[data-act="pickk"][data-v="shed"]').catch(() => {});
  note("Shed sheet: " + T.sheet().slice(0, 240));
  const stuck = T.$$('#sheethost [data-act="pickq"]').find((b) => /Stuck/.test(b.textContent)); if (stuck) await T.click(stuck);
  await T.click('#sheethost [data-act="save"]', 60); note("Shed toast: " + T.toast());
  R.refresh(); R.render(); await T.tab("today");
  note("Today after the shed: " + T.$$(".trow").map((x) => x.textContent.replace(/\s+/g, " ")).filter((x) => /Luna/.test(x)).join(" | "));
  await T.openAnimal(ids[0]); note("Luna overview: " + T.text("main").slice(0, 700));
  const gb = T.$$('[data-act="atab"]').find((b) => /Growth/.test(b.textContent)); if (gb) { await T.click(gb); note("Growth tab: " + T.text("main").slice(0, 400)); }
  check("no thrown errors", !T.errors.length, T.errors.join(" | ").slice(0, 400));
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
