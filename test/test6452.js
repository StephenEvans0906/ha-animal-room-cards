// Corkbark restore and import at the Free limit (test6452, Duet E4 #8, #12, #14).
// #14: Restore This Backup? says what this phone has that the file doesn't ("2 log entries on this phone aren't in this
// backup and would be lost"), and nothing when the file has it all. #8: a restore on a Free phone parks the animals past
// the limit as "Over The Free Limit" (archivedWhy "limit"), so Pro brings them back. #12: the import
// sheet at 5 of 5 never says "pick the 0 … 0 Of 0 Free".
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal, entry } = require("./breed-rig.js");
(async () => {
  const eight = ["Taz", "Moss", "Jinx", "Kiwi", "Olive", "Pico", "Rango", "Sunny"].map((n) => animal(n, { species: "Leopard Gecko", group: "lizard", stage: "adult" }));
  const A = await boot(seed({ animals: eight, log: [entry("f", { id: "app-a1", animalId: "taz", type: "feed", date: "2026-12-20", prey: "Crickets" })] })); // (a test build keeps its Pro switch in the backup: Free here, as the Play build has it from the store)
  const file = await A.R.db.exportBackup(new Date(Date.parse("2026-12-24T15:00:00")));
  const text = typeof file === "string" ? file : file.text || JSON.stringify(file);

  // ---- a Free phone with its own two entries not in the file
  const B = await boot(seed({ animals: [animal("Taz", { species: "Leopard Gecko", group: "lizard" })], log: [entry("f", { id: "app-b1", animalId: "taz", type: "feed", date: "2026-12-22", prey: "Crickets" }), entry("w", { id: "app-b2", animalId: "taz", type: "weight", date: "2026-12-22", grams: 60 })] }), Date.parse("2026-12-24T15:00:00"), (w) => { w.TextDecoder = TextDecoder; });
  B.R.importText(text); await sleep(40);
  let sh = B.$("#sheethost").textContent;
  assert.ok(/Restore This Backup\?/.test(sh), sh);
  assert.ok(/2 log entries on this phone aren't in this backup and would be lost \(Undo Restore brings them back\)\./.test(sh), sh);
  assert.ok(/3 of these go to Archived Animals/.test(sh), sh);
  await B.click('#sheethost [data-act="save"]'); for (let i = 0; i < 40 && !B.R.model.archived.length; i++) await sleep(50);
  assert.ok(/Kept In Archived Animals/.test(B.toast()), B.toast());
  const parked = B.R.model.archived.map((a) => [a.name, a.archivedWhy]);
  assert.strictEqual(JSON.stringify(parked.slice().sort()), JSON.stringify([["Pico", "limit"], ["Rango", "limit"], ["Sunny", "limit"]]), JSON.stringify(parked));
  // the Archived screen names them, and Pro turning on brings them back by itself, in one save (Stephen, Jan 1 2027)
  await B.click('[data-act="tab"][data-t="more"]'); await B.click('[data-act="more:archived"]');
  assert.ok(/3 animals an import or a restore put here at the free limit/.test(B.$("main").textContent), B.$("main").textContent);
  assert.ok(/Over The Free Limit/.test(B.$("main").textContent));
  B.R.db.settings.pro = true; B.R.refresh(); B.R.render();
  for (let i = 0; i < 50 && B.R.model.archived.length; i++) await sleep(20);
  assert.strictEqual(B.R.model.archived.length, 0, "all three back");
  assert.ok(/Brought Back 3 Animals From Archived/.test(B.toast()), B.toast());
  assert.strictEqual(B.R.model.active.length, 8);
  // the same file on a phone that has nothing more: no loss line
  B.R.importText(text); await sleep(40);
  sh = B.$("#sheethost").textContent;
  assert.ok(/Everything on this phone now is replaced\./.test(sh) && !/would be lost/.test(sh), sh);
  await B.click('[data-act="close"]');

  // ---- #12: Free at 5 of 5, an animals file with two more: nothing to pick
  const C = await boot(seed({ animals: eight.slice(0, 5) }), Date.parse("2026-12-24T15:00:00"), (w) => { w.TextDecoder = TextDecoder; });
  await C.R.addFileBytes("more.csv", new TextEncoder().encode("Name,Species\nNova,Corn Snake\nBlue,Corn Snake\n")); await sleep(60);
  sh = C.$("#sheethost").textContent;
  assert.ok(!/pick the 0|0 Of 0/.test(sh), sh);
  assert.ok(/Free keeps 5 active animals, and 5 are active: these 2 go to Archived Animals with their history/.test(sh), sh);
  assert.ok(!C.$("#sheethost [data-impick]"), "no boxes to pick");
  await C.click('#sheethost [data-act="save"]'); await sleep(80);
  assert.deepStrictEqual(C.R.model.archived.map((a) => a.archivedWhy).join(), "limit,limit");
  // one place left: "pick the one"
  const D = await boot(seed({ animals: eight.slice(0, 4) }), Date.parse("2026-12-24T15:00:00"), (w) => { w.TextDecoder = TextDecoder; });
  await D.R.addFileBytes("more.csv", new TextEncoder().encode("Name,Species\nNova,Corn Snake\nBlue,Corn Snake\n")); await sleep(60);
  assert.ok(/pick the one to keep active/.test(D.$("#sheethost").textContent), D.$("#sheethost").textContent);
  console.log("test6452: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
