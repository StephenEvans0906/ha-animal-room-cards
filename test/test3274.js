// test3274 (R6 #27): Hand Over Records checks a file's values like the forms do: a weight of -5 or 99999999 g, a feed dated
// 2099, a reading of 999°F / 500%, a course of -4 days, a dose of 1e9 mL, targets [500, -40] / [-5, 900], care every -2 or
// 99999 days, an emoji sex and a Hatched in 2099 are left out and named on the Add sheet ("Left Out"); a weight or reading
// with nothing left isn't added. Good values in the same file arrive as before ("1,250" g, "male" → Male).
const assert = require("assert");
const IM = require("../apps/reptile/www/rimport.js");
const { boot, sleep } = require("./reptile-app-rig.js");
const FILE = { format: "corkbark-handover", version: 1, made: "2026-12-20T10:00:00", id: "pip", animal: { name: "Pip", species: "Leopard Gecko", sex: "🐍🐍", feedDays: "-3", tgt: { tDay: [500, -40], rhDay: [-5, 900], tNight: [70, 75] }, care: { mist: -2, water: 99999, spot: 2 }, checkup: 6, hatched: "2099-01-01", trackWeight: true },
  log: [{ id: "1", type: "weight", date: "2026-12-10", grams: -5 }, { id: "2", type: "weight", date: "2026-12-11", grams: 99999999 }, { id: "3", type: "weight", date: "2026-12-12", grams: "1,250" }, { id: "4", type: "feed", date: "2099-01-01", preyG: 3 }, { id: "5", type: "reading", date: "2026-12-13", tempF: 999, rh: 500 }, { id: "6", type: "med", date: "2026-12-14", what: "Baytril", days: -4, doseMl: 1e9 }, { id: "7", type: "shed", date: "2026-02-30", quality: "<b>bad</b>" }, { id: "8", type: "feed", date: "12/15/2026", prey: "Cricket", preyG: 0.4, count: 3 }] };
(async () => {
  const h = IM.readHandover(JSON.stringify(FILE), { today: "2026-12-21" });
  assert.ok(h.ok);
  const want = ["Feeds Every -3 Not Used", "Sex 🐍🐍 Not Used", "Hatched 2099-01-01 Is In The Future: Not Used", "Day Temp [500,-40] Not Used", "Day Humidity [-5,900] Not Used", "Care Every -2 Days Not Used", "Care Every 99999 Days Not Used", "Weighed Dec 10, 2026: Weight -5 g · Entry Not Used", "Weighed Dec 11, 2026: Weight 99999999 g · Entry Not Used", "Fed Jan 1, 2099: Date Is In The Future, Not Used", "Temp / Humidity Dec 13, 2026: Temp 999°F · Humidity 500% · Entry Not Used", "Medication Dec 14, 2026: Course -4 Days Not Used", "Medication Dec 14, 2026: Dose 1000000000 mL Not Used", "Shed 2026-02-30: Date Not Read, Kept Without A Date", "Shed 2026-02-30: Shed Quality <b>bad</b> Not Used"];
  assert.deepStrictEqual(h.skipped, want);
  assert.deepStrictEqual(h.animal.tgt, { tNight: [70, 75] }); assert.deepStrictEqual(h.animal.care, { spot: 2 });
  assert.ok(!("sex" in h.animal) && !("hatched" in h.animal) && !("feedDays" in h.animal));
  assert.deepStrictEqual(h.log.map((e) => e.id), ["3", "6", "7", "8"]);
  assert.strictEqual(h.log.find((e) => e.id === "8").date, "2026-12-15");
  // a good sex is read the app's way
  assert.strictEqual(IM.readHandover(JSON.stringify({ ...FILE, animal: { name: "Moe", sex: "male" }, log: [] }), { today: "2026-12-21" }).animal.sex, "Male");
  // in the app: the sheet names them; Add stores only the good values
  const T = await boot({ "reptileroom/settings.json": JSON.stringify({ pro: true }) }, Date.parse("2026-12-21T19:00:00Z"));
  T.R.importText(JSON.stringify(FILE)); await sleep(40);
  const s = T.$("#sheethost").textContent;
  assert.ok(/Left Out/.test(s) && /Weight 99999999 g · Entry Not Used/.test(s), s.slice(0, 300));
  T.$('#sheethost [data-act="save"]').click(); await sleep(120);
  const pip = T.R.model.animals.find((a) => a.name === "Pip");
  assert.ok(pip && !pip.sex && pip.feedDays !== -3, "Pip added without the junk");
  assert.strictEqual(T.R.db.lists.log.filter((x) => JSON.parse(x.description).animalId === pip.id).length, 4);
  console.log("test3274 ok: Hand Over Records leaves out and names the values the forms would refuse");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
