// F2: backdated voice entries. Voice adds/subtracts from today's number; the app replays the log by date.
// a) a Sale dated before the animals were there: the app refuses it ("Only 0 …"), voice takes it, and after the sync the
//    phone's recount quietly gives the animals back.
// b) a Loss dated before a later Count: voice takes 2 off; the app (and AGENTS.md) say the Count already includes it.
// c) a Count dated before later entries: voice sets the number; the app applies the later entries on top.
const K = require("./lib.js");
const NOW = 1797350400123; // 2026-12-15 09:00 Phoenix
const out = [];
function setup(appSteps) {
  const start = [{ id: "t", name: "Tank", livestock: [] }];
  const phone = K.mkLists(start), ha = K.mkLists(start);
  let base = K.S.baseOf(phone), now = NOW;
  for (const a of appSteps) { const r = K.run(phone, K.L.fishLog, a, (now += 1000)); if (!r.ok) throw new Error(r.error); }
  base = K.sync(phone, ha, base, (now += 1000)).base;
  return { phone, ha, base, now };
}
function go(label, appSteps, voiceArgs, withFx = true) {
  const x = setup(appSteps);
  const app = K.L.fishLog(K.clone(x.phone), voiceArgs, { now: x.now + 30000, tz: K.TZ }).result; // what the app says to the same input
  const before = K.cnt(x.ha, "t", "Neon");
  const v = K.say(x.ha, voiceArgs, x.now + 60000, withFx);
  const voiceN = K.cnt(x.ha, "t", "Neon");
  const s = K.sync(x.phone, x.ha, x.base, x.now + 120000);
  out.push({ label, withFx, input: voiceArgs, appWouldSay: app.ok ? `${app.summary}${app.note ? " | note: " + app.note : ""}` : app.error, before, voiceSays: v.summary, voiceCount: voiceN, phoneAfterSync: K.cnt(x.phone, "t", "Neon"), haAfterSync: K.cnt(x.ha, "t", "Neon"), recountNotes: s.recount.notes, recountChanged: s.recount.changed });
}
go("a sale dated before the fish were added", [{ tank: "t", type: "added", what: "Neon", count: 10, as_new: true, date: "2026-12-05" }],
  { tank: "t", type: "sale", what: "Neon", count: 3, price: 15, date: "2026-12-01" });
go("a sale of more than were there on that date", [{ tank: "t", type: "added", what: "Neon", count: 2, as_new: true, date: "2026-12-01" }, { tank: "t", type: "added", what: "Neon", count: 8, date: "2026-12-10" }],
  { tank: "t", type: "sale", what: "Neon", count: 5, price: 25, date: "2026-12-05" });
go("b loss dated before a later count", [{ tank: "t", type: "added", what: "Neon", count: 25, as_new: true, date: "2026-12-01" }, { tank: "t", type: "count", what: "Neon", count: 20, date: "2026-12-12" }],
  { tank: "t", type: "loss", what: "Neon", count: 2, date: "2026-12-10" });
go("c count dated before later entries", [{ tank: "t", type: "added", what: "Neon", count: 25, as_new: true, date: "2026-12-01" }, { tank: "t", type: "loss", what: "Neon", count: 2, date: "2026-12-12" }],
  { tank: "t", type: "count", what: "Neon", count: 20, date: "2026-12-10" });
const txt = JSON.stringify(out, null, 1); console.log(txt);
require("fs").writeFileSync(__dirname + "/out/f2-backdated.json", txt);
