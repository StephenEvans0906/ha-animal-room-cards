// D5: care schedules (the six and Your Own Care Items), Done For All on care, quarantine, brumation.
// Run: REPO=<checkout> node d5-care.js   (writes ../out/d5-care.txt)
const { boot, sleep, recorder } = require("./lib.js");
const { check, note, finish } = recorder("d5-care");
const day = (d) => Date.parse(d + "T15:00:00");
const rows = (T, re) => T.$$(".trow").map((x) => x.textContent.replace(/\s+/g, " ")).filter((x) => !re || re.test(x));
(async () => {
  const T = await boot({ now: day("2026-12-01") });
  const { R } = T;
  const go = async (d) => { T.setNow(day(d)); R.refresh(); R.render(); await T.tab("today"); };
  // two frogs, mist every 1 day, an own item "Leaf Litter Top-Up" every 14 on both; a tortoise with Outdoor Time
  for (const n of ["Blue", "Azure"]) await T.addAnimal(n, { a_species: "Dyeing Poison Dart Frog", a_care_mist: "1", a_own_n0: "Leaf Litter Top-Up", a_own_e0: "14" });
  await T.addAnimal("Shelly", { a_species: "Russian Tortoise", a_own_n0: "outdoor time", a_own_e0: "1" });
  check("own items saved Title Case", R.model.byId.shelly.careOwn[0].name === "Outdoor Time" && R.model.byId.blue.careOwn[0].name === "Leaf Litter Top-Up", JSON.stringify(R.model.byId.shelly.careOwn));
  await go("2026-12-02");
  note("Today Dec 2: " + rows(T).join(" | "));
  const bulkBtns = T.$$('[data-act="bulk"]').map((b) => b.textContent);
  check("Done For All: Misting (2) offered", bulkBtns.some((b) => /Misting \(2\)/.test(b)), bulkBtns.join());
  // Done for one: Shelly Outdoor Time
  await T.click('[data-act="caredone"][data-id="shelly"][data-care^="own_"]', 60);
  check("Done on an own item toasts with its name", /Shelly Outdoor Time Done/.test(T.toast()), T.toast());
  // Done For All misting
  await T.click(T.$$('[data-act="bulk"]').find((b) => /Misting/.test(b.textContent)));
  note("bulk misting sheet: " + T.sheet().slice(0, 200));
  await T.click('#sheethost [data-act="save"]', 80);
  check("Done For All Misting: both frogs logged, one toast", ["blue", "azure"].every((id) => R.model.byId[id].logs.some((l) => l.d.type === "care" && l.d.date === "2026-12-02")), T.toast());
  check("…no misting rows left today", !rows(T, /Misting/).length, rows(T).join(" | "));
  // own item for 2 animals → its own Done For All by name
  await go("2026-12-15");
  const bb = T.$$('[data-act="bulk"]').map((b) => b.textContent);
  note("Today Dec 15 bulk buttons: " + bb.join(" , ") + " | rows: " + rows(T).join(" | "));
  check("Done For All: Leaf Litter Top-Up (2) offered (own item on 2 animals)", bb.some((b) => /Leaf Litter Top-Up \(2\)/.test(b)), bb.join());
  // late wording
  await go("2026-12-18");
  note("Dec 18 rows: " + rows(T).join(" | "));
  // rename an own item → history?
  await T.openAnimal("shelly"); await T.click('[data-act="editanimal"][data-id="shelly"]');
  T.fill("a_own_n0", "Outdoor Pen Time"); await T.click('#sheethost [data-act="save"]', 60);
  note("rename own item toast: " + T.toast() + " · careOwn " + JSON.stringify(R.model.byId.shelly.careOwn));
  const ov = R.model.byId.shelly.careDue.map((c) => `${c.name} due ${c.due} last ${c.last || ""}`);
  note("after rename, Shelly careDue: " + ov.join(" ; "));
  check("rename keeps the item's history (last done Dec 2, not 'never')", R.model.byId.shelly.careDue.some((c) => /Outdoor Pen Time/.test(c.name) && c.due !== "2026-12-18" && c.due > "2026-12-02"), ov.join(" ; "));
  // clearing the name removes it
  await T.openAnimal("shelly"); await T.click('[data-act="editanimal"][data-id="shelly"]');
  T.fill("a_own_n0", ""); T.fill("a_own_e0", ""); await T.click('#sheethost [data-act="save"]', 60);
  check("clearing the name (and days) removes the own item", !R.model.byId.shelly.careOwn.length, JSON.stringify(R.model.byId.shelly.careOwn));
  note("past Outdoor Time entries still in the log: " + R.model.byId.shelly.logs.filter((l) => l.d.type === "care").map((l) => l.d.what).join());
  // 9 own items
  await T.openAnimal("blue"); await T.click('[data-act="editanimal"][data-id="blue"]');
  for (let i = 1; i < 9; i++) { if (!T.$(`#a_own_n${i}`)) { note(`own row ${i} not offered (max reached at ${i})`); break; } }
  await T.click('[data-act="close"]');

  // quarantine: since today for 30 days on a new animal, then Today row and End Quarantine
  await go("2026-12-20");
  await T.addAnimal("Newbie", { a_species: "Corn Snake", a_qsince: "2026-12-20", a_qdays: "30" });
  await T.openAnimal("newbie"); note("quarantine on the page: " + T.text("main").match(/[^.]*Quarantin[^.]*/gi));
  await go("2027-01-19");
  note("Jan 19 quarantine rows: " + rows(T, /Quarant/i).join(" | "));
  const qb = T.$('[data-act="qend"][data-id="newbie"]');
  check("quarantine end shows End Quarantine on Today on day 30", !!qb, rows(T).join(" | "));
  if (qb) { await T.click(qb, 60); note("End Quarantine toast: " + T.toast()); check("End Quarantine clears the row", !T.$('[data-act="qend"][data-id="newbie"]')); }
  // quarantine with For left blank
  await T.addAnimal("NoDays", { a_species: "Corn Snake", a_qsince: "2027-01-19" });
  await T.openAnimal("nodays"); note("quarantine with no days: " + (T.text("main").match(/[^.]{0,60}Quarantin[^.]{0,80}/gi) || []).join(" | "));

  // brumation: start for the tortoise plus another, weigh-in reminders, end
  await T.openAnimal("shelly");
  const det = T.$$('[data-act="atab"]').find((b) => /Details/.test(b.textContent)); await T.click(det);
  const bs = T.$('[data-act="brumstart"]'); check("Details has a brumation button", !!bs, T.acts().filter((x) => /brum/.test(x)).join());
  if (bs) {
    await T.click(bs); note("brumation sheet: " + T.sheet().slice(0, 300));
    T.fill("b_start", "2027-01-25"); await T.click('#sheethost [data-act="save"]', 40); note("future start: " + (T.$("#sherr") || {}).textContent);
    T.fill("b_start", "2027-01-19"); await T.click('#sheethost [data-act="save"]', 60); note("start toast: " + T.toast());
    await go("2027-02-10"); note("Feb 10 rows: " + rows(T).join(" | "));
    check("no feeding row for Shelly while brumating", !rows(T, /Shelly/).some((x) => /Feed/.test(x)), rows(T, /Shelly/).join(" | "));
    await T.openAnimal("shelly");
    const be = T.$('[data-act="brumend"]'); note("Overview brum: " + T.acts().filter((x) => /brum/.test(x)).join());
    check("Overview has End Brumation while brumating", !!be);
    if (be) { await T.click(be); note("end sheet: " + T.sheet().slice(0, 200)); T.fill("b_end", "2027-01-10"); await T.click('#sheethost [data-act="save"]', 40); note("end before start: " + (T.$("#sherr") || {}).textContent);
      T.fill("b_end", "2027-02-10"); await T.click('#sheethost [data-act="save"]', 60); note("end toast: " + T.toast()); }
    await go("2027-02-11"); note("Feb 11 Shelly rows: " + rows(T, /Shelly/).join(" | "));
  }
  check("no thrown errors", !T.errors.length, T.errors.join(" | ").slice(0, 400));
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
