// D5: the free limit of 5 active animals everywhere an animal can be created or brought back.
// Run: REPO=<checkout> node d5-limit.js   (writes ../out/d5-limit.txt)
const { boot, sleep, recorder } = require("./lib.js");
const { check, note, finish } = recorder("d5-limit");
const enc = (s) => new TextEncoder().encode(s);
(async () => {
  // a Pro phone with 8 animals, for the files
  const P = await boot({});
  P.R.db.settings.pro = true;
  for (let i = 1; i <= 8; i++) await P.addAnimal(`Snake ${i}`, { a_species: "Corn Snake" });
  check("Pro (test switch) phone has 8 active", P.active().length === 8, String(P.active().length));
  { const P2 = await boot({}); P2.R.db.settings.pro = true; await P2.addAnimal("X"); const b = await P2.R.db.exportBackup(new Date()); const P3 = await boot({}); P3.R.importText(b); await sleep(30); await P3.click('#sheethost [data-act="save"]', 120);
    note(`test-build note: a backup made with the test Pro switch on restores with Pro on (settings.pro=${JSON.parse(b).settings ? JSON.parse(b).settings.pro : "?"} in the file; after restore Gate.isPro()=${P3.R.Gate.isPro()}). Store builds ignore settings.pro.`); }
  P.R.db.settings.pro = false; // the test switch rides in backups (settings.pro); a store build ignores it, so leave it off here
  const backup8 = await P.R.db.exportBackup(new Date("2026-12-24T16:00:00Z"));
  const I = P.w.CorkbarkImport;
  const ho = (n) => { const it = P.R.db.lists.animals[n - 1]; return { name: "snake.corkbark.json", text: I.makeHandover(it, P.R.db.lists.log, { names: {}, appName: "Corkbark", made: "2026-12-20T10:00:00.000Z" }) }; };

  // 1. Add An Animal at 5
  let F = await boot({});
  for (let i = 1; i <= 5; i++) await F.addAnimal(`A${i}`);
  check("free phone: 5 added through Add An Animal", F.active().length === 5);
  await F.tab("animals"); await F.click('[data-act="addanimal"]');
  check("6th: ➕ Animal opens the Pro sheet, not the form", !F.$("#a_name") && /Corkbark Pro/.test(F.sheet()), F.sheet().slice(0, 140));
  await F.click('[data-act="close"]');

  // 2. Add And Start Another from 4
  F = await boot({});
  for (let i = 1; i <= 4; i++) await F.addAnimal(`A${i}`);
  await F.tab("animals"); await F.click('[data-act="addanimal"]'); F.fill("a_name", "Fifth"); await F.click('[data-act="saveadd"]', 80);
  check("Add And Start Another at 4 → 5 saved, no new form", F.active().length === 5 && !F.$("#a_name"), `${F.active().length} active, form open: ${!!F.$("#a_name")}, toasts ${JSON.stringify(F.toasts.slice(-2))}`);

  // 3. Restore From A File with 8 animals into a free phone
  F = await boot({});
  F.R.importText(backup8); await sleep(30);
  note("restore sheet: " + F.sheet().slice(0, 200));
  await F.click('#sheethost [data-act="save"]', 120);
  check("Restore of an 8-animal backup on Free keeps at most 5 active (or says why)", F.active().length <= 5, `${F.active().length} active after restore; toast "${F.toast()}"`);
  await F.tab("more"); note("More → Pro line after the restore: " + (F.$('[data-act="more:pro"]') || { textContent: "" }).textContent.replace(/\s+/g, " "));
  await F.tab("animals"); await F.click('[data-act="addanimal"]');
  check("…and then ➕ Animal opens the Pro sheet", !F.$("#a_name"), F.sheet().slice(0, 160));
  await F.click('[data-act="close"]');

  // 3a. the same in a Play build with the limit on (proForAll false, nothing bought)
  F = await boot({ build: { number: "30", store: "play", proForAll: false } });
  F.R.importText(backup8); await sleep(30); await F.click('#sheethost [data-act="save"]', 120);
  check("Play build (limit on): Restore of 8 keeps at most 5 active", F.active().length <= 5, `${F.active().length} active, Gate.isPro()=${F.R.Gate.isPro()}; toast "${F.toast()}"`);

  // 3b. restore onto a phone with 2 (free)
  F = await boot({});
  for (let i = 1; i <= 2; i++) await F.addAnimal(`Mine ${i}`);
  F.R.importText(backup8); await sleep(30); await F.click('#sheethost [data-act="save"]', 120);
  check("Restore onto a phone with 2: at most 5 active", F.active().length <= 5, `${F.active().length} active`);

  // 4. Import A Spreadsheet: 8 animals into an empty free phone
  F = await boot({});
  await F.more("backup");
  const csv = "Name,Species,Sex\n" + Array.from({ length: 8 }, (_, i) => `Gecko ${i + 1},Leopard Gecko,Female`).join("\n") + "\n";
  await F.R.addFileBytes("animals.csv", enc(csv)); await sleep(40);
  note("import sheet: " + F.sheet().slice(0, 300));
  await F.click('#sheethost [data-act="save"]', 120);
  check("Spreadsheet import of 8 on Free: 5 active, 3 archived", F.active().length === 5 && F.recs().filter((a) => a.archived).length === 3, `${F.active().length} active, toast "${F.toast()}"`);

  // 5. Hand Over Records at 5
  F = await boot({});
  for (let i = 1; i <= 5; i++) await F.addAnimal(`A${i}`);
  const hf = ho(1);
  await F.more("backup"); await F.R.addFileBytes(hf.name || "h.json", enc(hf.text)); await sleep(40);
  note("handover sheet: " + F.sheet().slice(0, 300));
  await F.click('#sheethost [data-act="save"]', 120);
  const got = F.recs().find((a) => /Snake 1/.test(a.name));
  check("Hand-over at 5 on Free: added archived", got && got.archived && F.active().length === 5, `${got ? "archived=" + got.archived : "not added"}, ${F.active().length} active, toast "${F.toast()}"`);
  // and through Restore From A File
  F = await boot({});
  for (let i = 1; i <= 5; i++) await F.addAnimal(`A${i}`);
  F.R.importText(hf.text); await sleep(30); await F.click('#sheethost [data-act="save"]', 120);
  check("Hand-over via Restore From A File at 5: archived too", F.active().length === 5, `${F.active().length} active`);

  // 6. Unarchive at 5 (archive one, add a fifth, bring the first back)
  F = await boot({});
  for (let i = 1; i <= 5; i++) await F.addAnimal(`A${i}`);
  await F.openAnimal("a1"); await F.click('[data-act="atab"][data-t="details"]').catch(() => {});
  if (!F.$('[data-act="archive"]')) { const b = F.$$('[data-act="atab"]').find((x) => /Details/.test(x.textContent)); if (b) await F.click(b); }
  await F.click('[data-act="archive"][data-id="a1"]'); await F.click('[data-act="archive"][data-id="a1"]', 80);
  note("archive toast: " + F.toast());
  await F.addAnimal("A6");
  check("after archiving one, a 5th can be added", F.active().length === 5, String(F.active().length));
  await F.more("archived"); const ub = F.$('[data-act="unarchive"]');
  if (ub) await F.click(ub); else { await F.openAnimal("a1"); const b = F.$$('[data-act="atab"]').find((x) => /Details/.test(x.textContent)); if (b) await F.click(b); await F.click('[data-act="unarchive"][data-id="a1"]'); }
  check("Bring Back at 5 → Pro sheet, stays archived", F.active().length === 5 && /Corkbark Pro/.test(F.sheet()), `${F.active().length} active; sheet "${F.sheet().slice(0, 60)}"`);
  await F.click('[data-act="close"]').catch(() => {});

  // 7. Keep sample animals at 3 real + 3 samples
  F = await boot({});
  await F.click('[data-act="samples"]', 80);
  note("samples toast: " + F.toast());
  for (let i = 1; i <= 3; i++) await F.addAnimal(`Real ${i}`);
  F.R.keepSamples(); await sleep(60);
  check("Keep The Samples with 3 real + 3 samples on Free → refused (6 > 5)", F.active().length <= 5, `${F.active().length} active, toast "${F.toast()}"`);

  // 8. Make Animals from a clutch while sample animals are on the phone: the Gate leaves samples out, Make Animals doesn't
  F = await boot({});
  await F.click('[data-act="samples"]', 80);
  for (let i = 1; i <= 2; i++) await F.addAnimal(`Real ${i}`);
  const BR = F.w.ReptileBreed;
  const gate = F.R.Gate.canAddActive(F.R.model);
  // the breeding UI's room
  const src = require("fs").readFileSync(require("path").join(F.REPO, "apps/reptile/www/rbreedui.js"), "utf8"); const leavesSamples = (src.match(/R\.Gate\.limit - R\.model\.active\.filter\(\(a\) => !a\.sample\)\.length/g) || []).length; // R5: read the app's own room formula (both places) instead of the repro's copy
  const room = leavesSamples >= 2 ? Math.max(0, F.R.Gate.limit - F.R.model.active.filter((a) => !a.sample).length) : Math.max(0, F.R.Gate.limit - F.R.model.active.length), roomGate = Math.max(0, F.R.Gate.limit - F.R.model.active.filter((a) => !a.sample).length);
  check("Make Animals room (rbreedui.js:247/378) agrees with the Gate when samples are on the phone", room === roomGate, `Gate: ${gate ? "can add" : "full"}, room by Gate ${roomGate}, room by Make Animals ${room} (samples: ${F.R.model.active.filter((a) => a.sample).length})`);

  // 9. Pro on → 7 → Pro off (a test build's switch): nothing hidden, adding stops
  F = await boot({ build: { number: "99", commit: "17b4bc7" } });
  await F.more("pro"); note("Pro sheet (test build, off): " + F.sheet().slice(0, 260));
  await F.click('#sheethost [data-act="protest"]', 60); note("after Unlock: toast " + F.toast());
  for (let i = 1; i <= 7; i++) await F.addAnimal(`A${i}`);
  check("Pro on: 7 added", F.active().length === 7, String(F.active().length));
  await F.more("pro"); note("Pro sheet (test build, on): " + F.sheet().slice(0, 220));
  await F.click('#sheethost [data-act="protest"]', 60); note("after Turn Off: toast " + F.toast());
  await F.tab("animals");
  check("Pro off with 7: all 7 still shown on Animals", F.$$('[data-act="animal"]').length === 7, String(F.$$('[data-act="animal"]').length));
  await F.click('[data-act="addanimal"]'); check("Pro off with 7: ➕ Animal opens the Pro sheet", !F.$("#a_name"));
  await F.click('[data-act="close"]');
  await F.more("pro"); note("Pro sheet (off, 7 active): " + F.sheet().slice(0, 260));

  check("no thrown errors (last phone)", !F.errors.length, F.errors.join(" | ").slice(0, 300));
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
