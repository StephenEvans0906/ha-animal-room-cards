// F1: a voice entry whose animal name only loosely matches the row ("neon tetra" for "Neon Tetra (Paracheirodon)"),
// or names no animal on a one-row tank ("Count 25" on Blue Dreams), after the row has been touched in the app.
const K = require("./lib.js");
const NOW = 1797350400123; // 2026-12-15 09:00 Phoenix
function scenario(label, rowsStart, appArgs, voiceArgs, rowName, withFx) {
  const start = [{ id: "t", name: "Tank", livestock: rowsStart }];
  const phone = K.mkLists(start), ha = K.mkLists(start);
  let base = K.S.baseOf(phone), now = NOW;
  // 1. the app logs on the row (the row now has a base)
  K.run(phone, K.L.fishLog, appArgs, (now += 1000));
  base = K.sync(phone, ha, base, (now += 1000)).base;
  const before = K.cnt(ha, "t", rowName);
  // 2. voice on Home Assistant
  const v = K.say(ha, voiceArgs, (now += 60000), withFx);
  const voiceCount = K.cnt(ha, "t", rowName);
  // 3. the phone syncs and recounts
  const s = K.sync(phone, ha, base, (now += 60000));
  const out = { label, withFx, voice: v.summary, haBeforeVoice: before, voiceSays: voiceCount, phoneAfterSync: K.cnt(phone, "t", rowName), haAfterSync: K.cnt(ha, "t", rowName), recountNotes: s.recount.notes };
  // 4. one more app log on the row: does the voice entry count?
  const r = K.run(phone, K.L.fishLog, { ...appArgs, type: "loss", count: 1 }, (now += 60000));
  out.thenAppLoss1 = { result: r.summary || r.error, phone: K.cnt(phone, "t", rowName) };
  return out;
}
const res = [];
for (const withFx of [true, false]) {
  res.push(scenario("A loose name", [{ name: "Neon Tetra (Paracheirodon)", count: 12 }], { tank: "t", type: "loss", what: "Neon Tetra (Paracheirodon)", count: 1, date: "2026-12-14" },
    { tank: "t", type: "loss", what: "neon tetra", count: 2 }, "Neon Tetra (Paracheirodon)", withFx));
  res.push(scenario("B no animal named, one-row tank", [{ name: "Blue Dream Shrimp", count: 30 }], { tank: "t", type: "loss", what: "Blue Dream Shrimp", count: 1, date: "2026-12-14" },
    { tank: "t", type: "count", count: 25 }, "Blue Dream Shrimp", withFx));
  res.push(scenario("C singular/plural", [{ name: "Cherry Shrimp", count: 40 }, { name: "Otto", count: 3 }], { tank: "t", type: "loss", what: "Cherry Shrimp", count: 1, date: "2026-12-14" },
    { tank: "t", type: "loss", what: "cherry shrimps", count: 5 }, "Cherry Shrimp", withFx));
}
const txt = JSON.stringify(res, null, 1);
console.log(txt);
require("fs").mkdirSync(__dirname + "/out", { recursive: true });
require("fs").writeFileSync(__dirname + "/out/f1-loose-name.json", txt);
