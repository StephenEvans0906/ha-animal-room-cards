// Corkbark Import A Spreadsheet, the same name twice (test6450, Duet E4 #1, a release blocker): two rows of an animals file
// with the same name (another app's "Unnamed" placeholders) are two animals, the second "Unnamed 2" (as Hand Over names a
// second "Pumpkin"), and nothing is called "Already On This Phone" on an empty phone; a history file with the same feed
// twice on one day (a hatchling fed morning and evening) keeps both; the same files again add nothing. And the save is
// quick (E4 #6): L.log is handed only the animal's own entries with long text, never the whole log for each row.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({ "reptileroom/settings.json": JSON.stringify({ pro: true }) }, Date.parse("2026-10-01T18:00:00"), (w) => { w.TextDecoder = TextDecoder; });
  const { $, R } = T;
  const sheet = () => $("#sheethost").textContent;
  const imp = async (name, text) => { await R.addFileBytes(name, new TextEncoder().encode(text)); await sleep(60); const s = sheet(); const go = $('#sheethost [data-act="save"]'); if (go) { go.click(); await sleep(80); } return s; };
  const animals = () => JSON.parse(JSON.stringify(R.db.lists.animals)).map((it) => JSON.parse(it.description));
  const logs = () => JSON.parse(JSON.stringify(R.db.lists.log)).map((it) => JSON.parse(it.description));

  const csv = "Name,Species,Sex,Hatch Date,Morph\nUnnamed,Ball Python,Female,2024-05-01,Clown\nUnnamed,Leopard Gecko,Male,2025-07-10,Tremper\nBiscuit,Corn Snake,Male,2023-01-01,Amel\n";
  let s = await imp("export.csv", csv);
  assert.ok(/3 New Animals: Unnamed, Unnamed 2, Biscuit/.test(s), s);
  assert.ok(!/Already On This Phone/.test(s), "nothing is on an empty phone already: " + s);
  assert.deepStrictEqual(animals().map((a) => `${a.name} (${a.species})`), ["Unnamed (Ball Python)", "Unnamed 2 (Leopard Gecko)", "Biscuit (Corn Snake)"]);
  assert.strictEqual(T.toast(), "✅ Imported 3 Animals");
  // the same file again: nothing new (the second "Unnamed" is "Unnamed 2" every time)
  s = await imp("export.csv", csv);
  assert.strictEqual(T.toast(), "Nothing New: Everything In The File Is Already Here");
  assert.strictEqual(animals().length, 3);

  // a repeat that agrees with the first (the same animal listed twice) is skipped, named as a repeat in the file
  s = await imp("again.csv", "Name,Species,Sex\nPepper,Corn Snake,Female\nPepper,,\n");
  assert.ok(/1 New Animal: Pepper/.test(s) && /1 Row Repeats An Animal Above In The File \(Skipped\)/.test(s) && !/Already On This Phone/.test(s), s);
  assert.strictEqual(animals().length, 4);

  // a history file with one feed twice on Sep 1
  const h = "Date,Animal,Event,Prey\n2026-09-01,Biscuit,Fed,Pinky\n2026-09-01,Biscuit,Fed,Pinky\n2026-09-02,Biscuit,Fed,Pinky\n";
  s = await imp("twice.csv", h);
  assert.ok(/3 Feeds/.test(s) && !/Already On This Phone/.test(s), s);
  const bf = () => logs().filter((d) => d.animalId === "biscuit" && d.type === "feed").map((d) => d.date).sort();
  assert.deepStrictEqual(bf(), ["2026-09-01", "2026-09-01", "2026-09-02"], "both Sep 1 feeds");
  s = await imp("twice.csv", h);
  assert.strictEqual(T.toast(), "Nothing New: Everything In The File Is Already Here");
  assert.deepStrictEqual(bf(), ["2026-09-01", "2026-09-01", "2026-09-02"], "the same file again adds nothing");
  // three times in the file now: only the third is new
  s = await imp("thrice.csv", h + "2026-09-01,Biscuit,Fed,Pinky\n");
  assert.ok(/📓 1 Feed(?!s)/.test(s) && /3 Rows Already On This Phone/.test(s), s);
  assert.strictEqual(bf().filter((d) => d === "2026-09-01").length, 3);

  // E4 #6: a long history: L.log sees only the animal's entries with long text (none here), never the growing log
  let most = 0; const RL = T.w.ReptileLogic, L0 = RL.log;
  RL.log = (lists, x, ...rest) => { most = Math.max(most, (lists["todo.reptile_log"] || []).length); return L0(lists, x, ...rest); };
  const rows = ["Date,Animal,Event,Prey"]; for (let i = 0; i < 600; i++) rows.push(`${new Date(Date.parse("2025-01-01") + Math.floor(i / 3) * 86400000).toISOString().slice(0, 10)},${["Unnamed", "Unnamed 2", "Biscuit"][i % 3]},Fed,Small Mouse`);
  const t0 = Date.now(); await imp("year.csv", rows.join("\n") + "\n");
  RL.log = L0;
  assert.strictEqual(T.toast(), "✅ Imported 600 Entries");
  assert.strictEqual(most, 0, `L.log was handed ${most} log entries for one row`);
  assert.ok(Date.now() - t0 < 20000, "600 rows in well under 20 s");
  console.log("test6450: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
