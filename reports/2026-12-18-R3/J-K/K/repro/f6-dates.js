// F6: dates voice can write. Voice (and fishLog) check only the YYYY-MM-DD shape, so "2026-02-30" or "2026-13-45" are taken.
// What the app then does with such an entry after the sync: recount, Edit Entry, delete.
const K = require("./lib.js");
const NOW = 1797350400123;
const out = [];
for (const date of ["2026-02-30", "2026-13-45", "2026-12-15", "2027-01-05"]) {
  const s = [{ id: "t", name: "Tank", livestock: [{ name: "Neon", count: 10 }] }];
  const p = K.mkLists(s), h = K.mkLists(s); let base = K.S.baseOf(p), now = NOW;
  K.run(p, K.L.fishLog, { tank: "t", type: "added", what: "Neon", count: 2, date: "2026-12-01" }, (now += 1000)); base = K.sync(p, h, base, (now += 1000)).base;
  const appSays = K.L.fishLog(K.clone(p), { tank: "t", type: "loss", what: "Neon", count: 3, date }, { now: now + 500, tz: K.TZ }).result;
  const v = K.say(h, { tank: "t", type: "loss", what: "Neon", count: 3, date }, (now += 1000));
  const voiceN = K.cnt(h, "t", "Neon");
  K.sync(p, h, base, (now += 1000));
  const id = K.logOf(p).find((o) => o.source === "ha").id;
  const ed = K.L.fishEdit(K.clone(p), { id, changes: { count: 4 } }, { now: now + 1000, tz: K.TZ }).result;
  out.push({ date, appSays: appSays.ok ? appSays.summary : appSays.error, voiceSays: v.summary, voiceCount: voiceN, phoneAfterSync: K.cnt(p, "t", "Neon"), editCountTo4: ed.ok ? ed.summary : ed.error, validDate: K.L.validDate(date) });
}
const txt = JSON.stringify(out, null, 1); console.log(txt); require("fs").writeFileSync(__dirname + "/out/f6-dates.json", txt);
