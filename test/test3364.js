// test3364 (R7 7, 29a): Import A Spreadsheet names every value it can't use instead of failing whole or dropping it
// silently. A log row with Temp 999 / -60 °F, Humidity 500, Prey Weight 200000 or -3, Count 0 / 2.5 / 1e9 or Length -40
// is listed under Rows Skipped by row and value; the rest of that row and every other row still import (before: one
// Temp 999 made the whole import fail with an unnamed toast). An entry the rules still refuse at Import is left out and
// named in the toast, never stops the others. A list of animals names an unreadable Sex, a Temp / Humidity out of range
// and a Hatched before 1900 ("Is Too Long Ago"), and doesn't store them.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const enc = (s) => new TextEncoder().encode(s);
const ann = { uid: "u-ann", summary: "Ann", status: "needs_action", description: J({ id: "ann", name: "Ann", species: "Ball Python", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 }) };
const setup = (w) => { if (!w.TextDecoder) w.TextDecoder = TextDecoder; if (!w.TextEncoder) w.TextEncoder = TextEncoder; };
const open = async (name, text, animals = [ann]) => { const T = await boot({ "reptileroom/animals.json": J(animals), "reptileroom/settings.json": J({ pro: true }) }, Date.parse("2026-12-21T19:00:00Z"), setup); await T.R.addFileBytes(name, enc(text)); await sleep(80); return T; };
const stored = (T) => T.R.db.lists.log.map((it) => JSON.parse(it.description));
(async () => {
  const csv = ["Animal,Date,Event,Weight,Prey,Prey Weight,Count,Shed,Length,Temp,Humidity", "Ann,2026-12-09,Fed,,Mouse,10,1,,,,",
    "Ann,2026-12-15,Temp,,,,,,,999,", "Ann,2026-12-15,Temp,,,,,,,,500", "Ann,2026-12-16,Temp,,,,,,,-60,55", "Ann,2026-12-13,Fed,,Mouse,200000,1,,,,",
    "Ann,2026-12-12,Fed,,Mouse,-3,2.5,,,,", "Ann,2026-12-11,Fed,,Mouse,12,1000000000,,,,", "Ann,2026-12-10,Weighed,500,,,,,-40,,"].join("\n");
  let T = await open("log.csv", csv);
  const sh = T.$("#sheethost").textContent;
  for (const w of ["Row 3: Temp 999 Out Of Range (-40 To 150°F): Not Used", "Row 4: Humidity 500 Out Of Range (0 To 100%): Not Used", "Row 5: Temp -60 Out Of Range", "Row 6: Prey Weight 200000 Not Read",
    "Row 7: Prey Weight -3 Not Read", "Row 7: Count 2.5 Not Read", "Row 8: Count 1000000000 Not Read", "Row 9: Length -40 Not Read"]) assert.ok(sh.includes(w), `preview names "${w}": ${sh.slice(0, 900)}`);
  T.$('#sheethost [data-act="save"]').click(); await sleep(250);
  const s = stored(T), by = (d, t) => s.find((e) => e.date === d && e.type === t);
  assert.ok(/^✅ Imported/.test(T.toast()), T.toast());
  assert.ok(by("2026-12-09", "feed") && by("2026-12-13", "feed") && !("preyG" in by("2026-12-13", "feed")) && by("2026-12-12", "feed") && !("count" in by("2026-12-12", "feed")), `feeds kept without the bad values: ${J(s)}`);
  assert.ok(by("2026-12-16", "reading") && by("2026-12-16", "reading").rh === 55 && !("tempF" in by("2026-12-16", "reading")), "a reading keeps its good Humidity");
  assert.ok(by("2026-12-10", "weight") && !("lengthIn" in by("2026-12-10", "weight")), "a weight keeps its grams, not the bad length");
  assert.ok(!s.some((e) => e.type === "note"), `no junk notes: ${J(s.filter((e) => e.type === "note"))}`);
  // an animals list
  T = await open("animals.csv", ["Name,Species,Sex,Hatched,Temp,Humidity", "Bo,Corn Snake,probably female,2026-12-01,999,500%", "Zed,Ball Python,F,1800-01-01,88-90°F,-5", "Ann2,Ball Python,Male,,85,55-65%"].join("\n"), []);
  const s2 = T.$("#sheethost").textContent;
  for (const w of ["Row 2: Sex probably female Not Read: Not Used", "Row 2: Temp 999 Out Of Range", "Row 2: Humidity 500% Out Of Range", "Row 3: Hatched 1800-01-01 Is Too Long Ago: Not Used", "Row 3: Humidity -5 Out Of Range"]) assert.ok(s2.includes(w), `animals preview names "${w}": ${s2.slice(0, 900)}`);
  T.$('#sheethost [data-act="save"]').click(); await sleep(250);
  const A = (n) => JSON.parse(T.R.db.lists.animals.find((x) => x.summary === n).description);
  assert.ok(!A("Bo").sex && !A("Bo").tempDay && !A("Bo").humidity && !A("Zed").hatched && A("Zed").tempDay === "88-90°F" && A("Ann2").humidity === "55-65%" && A("Zed").sex === "Female", `animals stored: ${J([A("Bo"), A("Zed"), A("Ann2")])}`);
  console.log("test3364 ok: Import A Spreadsheet names each value it can't use, and imports the rest");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
