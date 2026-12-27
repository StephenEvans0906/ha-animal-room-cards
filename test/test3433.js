// test3433 (R9 finding 18): Corkbark Import A Spreadsheet cuts text longer than the app's boxes and names it in the preview
// (Name 60, Species 80, Morph / Hets 120, Notes 2,000, Temp 60; a log's Note 500 and Prey 60) under "✂️ N Values Cut To Fit" (not counted as rows skipped), and a Vet row whose note is
// over 120 characters is imported (What "Vet Visit", the note kept) instead of left out.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const enc = (s) => new TextEncoder().encode(s);
const store = (animals = []) => ({ "reptileroom/animals.json": J(animals), "reptileroom/log.json": "[]", "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]", "reptileroom/deleted.json": "[]", "reptileroom/settings.json": J({ pro: true }) });
const sheet = (T) => (T.$("#sheethost") ? T.$("#sheethost").textContent.replace(/\s+/g, " ") : "");
(async () => {
  const head = "Name,Species,Morph,Hets,Sex,Hatched,Enclosure,Prey,Notes,Temp,Humidity";
  for (const [label, row, re, check] of [
    ["Name", `${"A".repeat(70)},Ball Python,,,,,,,,,`, /Name Is Longer Than 60 Characters: Cut To Fit/, (a) => a.name.length === 60],
    ["Species", `Ann,${"Ball Python ".repeat(9)},,,,,,,,,`, /Species Is Longer Than 80 Characters: Cut To Fit/, (a) => a.species.length <= 80],
    ["Morph", `Ann,Ball Python,${"Pastel ".repeat(22)},,,,,,,,`, /Morph Is Longer Than 120 Characters: Cut To Fit/, (a) => a.morph.length <= 120],
    ["Notes", `Ann,Ball Python,,,,,,,${"n".repeat(2500)},,`, /Notes Is Longer Than 2,000 Characters: Cut To Fit/, (a) => a.notes.length === 2000],
  ]) {
    const T = await boot(store());
    await T.R.addFileBytes("animals.csv", enc([head, row, "Bob,Corn Snake,,,,,,,,,"].join("\n"))); await T.sleep(80);
    assert.ok(re.test(sheet(T)) && /✂️ 1 Value Cut To Fit/.test(sheet(T)) && !/Row Skipped/.test(sheet(T)), `${label}: ${sheet(T).slice(0, 300)}`);
    T.$('#sheethost [data-act="save"]').click(); await T.sleep(200);
    const got = T.R.db.lists.animals.map((it) => JSON.parse(it.description));
    assert.strictEqual(got.length, 2, `${label}: ${T.toast()}`); assert.ok(check(got.find((x) => x.name !== "Bob")), `${label}: ${J(got[0]).slice(0, 200)}`);
  }
  const ann = { uid: "u-ann", summary: "Ann", status: "needs_action", description: J({ id: "ann", name: "Ann", species: "Ball Python", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 }) };
  const lh = "Animal,Date,Event,Prey,Notes";
  for (const [label, row, re, check] of [
    ["log Note", `Ann,2026-12-10,Note,,${"n".repeat(600)}`, /Note Is Longer Than 500 Characters: Cut To Fit/, (d) => d.type === "note" && d.note.length === 500],
    ["log Prey", `Ann,2026-12-10,Fed,${"Mouse ".repeat(34)},`, /Prey Is Longer Than 60 Characters: Cut To Fit/, (d) => d.type === "feed" && d.prey.length <= 60],
    ["log Vet", `Ann,2026-12-10,Vet,,${"v".repeat(200)}`, null, (d) => d.type === "vet" && d.what === "Vet Visit" && d.note.length === 200],
  ]) {
    const T = await boot(store([ann]));
    await T.R.addFileBytes("log.csv", enc([lh, row, "Ann,2026-12-11,Shed,,"].join("\n"))); await T.sleep(80);
    if (re) assert.ok(re.test(sheet(T)), `${label}: ${sheet(T).slice(0, 300)}`);
    T.$('#sheethost [data-act="save"]').click(); await T.sleep(200);
    const st = T.R.db.lists.log.map((it) => JSON.parse(it.description));
    assert.strictEqual(st.length, 2, `${label}: ${T.toast()}`); assert.ok(check(st.find((d) => d.type !== "shed")), `${label}: ${J(st).slice(0, 300)}`);
  }
  console.log("test3433 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
