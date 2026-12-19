// F7: no phone involved. The dashboard card (which runs fishlogic.js on Home Assistant's lists) logs on a row right after
// a voice entry that voice applied differently. The card's save replays the row, so the number jumps, with no word on it.
const K = require("./lib.js");
const NOW = 1797350400123;
const out = [];
function go(label, history, voiceArgs, cardArgs) {
  const h = K.mkLists([{ id: "t", name: "Tank", livestock: [] }]); let now = NOW;
  for (const a of history) K.run(h, (l, x, o) => K.L.fishLog(l, x, { ...o, source: "ha" }), a, (now += 1000)); // logged on the dashboard
  const before = K.cnt(h, "t", "Neon");
  K.say(h, voiceArgs, (now += 60000));
  const afterVoice = K.cnt(h, "t", "Neon");
  const r = K.L.fishLog(h, cardArgs, { now: (now += 60000), tz: K.TZ, source: "ha" }); if (r.result.ok) K.apply(h, r.ops);
  out.push({ label, before, voice: voiceArgs, afterVoice, card: cardArgs, cardSays: r.result.ok ? `${r.result.summary}${r.result.note ? " | note: " + r.result.note : ""}` : r.result.error, afterCard: K.cnt(h, "t", "Neon"), plainSum: afterVoice + (cardArgs.type === "added" ? cardArgs.count : -cardArgs.count) });
}
go("backdated voice Count", [{ tank: "t", type: "added", what: "Neon", count: 25, as_new: true, date: "2026-12-01" }, { tank: "t", type: "loss", what: "Neon", count: 2, date: "2026-12-12" }],
  { tank: "t", type: "count", what: "Neon", count: 20, date: "2026-12-10" }, { tank: "t", type: "added", what: "Neon", count: 1 });
go("voice Sale dated before the fish", [{ tank: "t", type: "added", what: "Neon", count: 10, as_new: true, date: "2026-12-05" }],
  { tank: "t", type: "sale", what: "Neon", count: 3, price: 15, date: "2026-12-01" }, { tank: "t", type: "loss", what: "Neon", count: 1 });
const txt = JSON.stringify(out, null, 1); console.log(txt); require("fs").writeFileSync(__dirname + "/out/f7-dashboard-after-voice.json", txt);
