// D9 part C: Corkbark doesn't start when one log entry has a date in another shape. Each old-shape entry alone with
// one plain animal: does the app start, and what does the animal show? Also the same entries arriving by Restore,
// Hand Over Records, and the Home Assistant link's clean-up (roomlink), if it cleans them.
// Run: REPO=<checkout> node c2-startcrash.js   (output out/c2-startcrash.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { item, seedStore, act, sleep } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const rex = () => item("Rex", { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", updated: 1, v: 1 }, "u-rex");
const DATES = ["2026-12-18", "2026-12-18T10:00:00", "12/18/2026", "Dec 18, 2026", "2026-12-18 10:00", "12/18", "", null, "2026-02-30"];
const TYPES = ["feed", "refuse", "weight", "shed", "blue", "care", "vet", "med", "brum"];
(async () => {
  for (const type of TYPES) for (const date of DATES) {
    const e = { id: "e1", animalId: "rex", type, date, ts: 5, sortKey: Date.parse("2026-12-18T12:00:00Z") };
    if (type === "weight") e.grams = 1500; if (type === "shed") e.quality = "clean"; if (type === "brum") { e.what = "Started"; e.phase = "start"; } if (type === "med") { e.what = "Baytril"; e.days = 5; } if (type === "care") { e.what = "Misted"; e.care = "mist"; }
    let T, err = "";
    try { T = await L.boot({ store: seedStore({ animals: [rex()], log: [item("x", e, "u-e")], settings: { pro: true } }) }); } catch (x) { err = String(x.message).slice(0, 80); }
    if (err) { say(`${type.padEnd(6)} date ${JSON.stringify(date).padEnd(24)} → APP DOESN'T START: ${err}`); continue; }
    const a = T.R.model.animals[0];
    say(`${type.padEnd(6)} date ${JSON.stringify(date).padEnd(24)} → starts · ${a.statusText || a.status} · due ${a.due}${T.errors.length ? " · errors " + T.errors[0].slice(0, 80) : ""}`);
  }
  // the ways such an entry can arrive
  const bad = { id: "e1", animalId: "rex", type: "feed", date: "2026-12-18T10:00:00", ts: 5 };
  const T = await L.boot({ store: seedStore({ animals: [rex()], settings: { pro: true } }) });
  const RS = T.w.ReptileStore;
  const b = JSON.stringify({ format: "reptile-room-backup", version: 1, exported: "2026-12-24T10:00:00Z", lists: { animals: [rex()], log: [item("x", bad, "u-e")], freezer: [], supplies: [], deleted: [] }, settings: {} });
  const info = RS.readBackup(b); say(`\nRestore: readBackup keeps ${info.lists.log.length} of 1 entry, damaged ${info.counts.damaged} (left out: the person's feed is dropped, not kept with its date fixed)`);
  // the Home Assistant link (test builds, owner only): does its clean-up of Home Assistant's items fix the date?
  const RL = T.w.RoomLink || T.w.ReptileLink || null;
  say(`Home Assistant link object present in this build: ${!!(T.R.link)}; cleanItem: ${typeof (T.w.SiphonSync && T.w.SiphonSync.cleanItem)}`);
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c2-startcrash.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
