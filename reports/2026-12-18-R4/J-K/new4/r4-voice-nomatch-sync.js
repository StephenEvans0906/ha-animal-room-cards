// R4: today's voice says "Loss neons 2" on [Neon Tetra 20, Otto 3]. The voice script changes nothing (no row contains
// "neons") and writes fx {tank} ("changed nothing"). After the sync, does the phone's recount take 2 off Neon Tetra?
// Run: node r4-voice-nomatch-sync.js   (REPO env, default /root/w/c2-J)
process.env.REPO = process.env.REPO || "/root/w/c2-J";
const K = require("../K/repro/lib.js");
const out = [];
for (const [label, first] of [["row already has a base (app logged on it)", true], ["old row, no base yet", false]]) {
  for (const withFx of [true, false]) {
    const start = [{ id: "t", name: "T", livestock: [{ name: "Neon Tetra", count: 20 }, { name: "Otto", count: 3 }] }];
    const phone = K.mkLists(start), ha = K.mkLists(start);
    let now = 1797350400123, base = K.S.baseOf(phone);
    if (first) { K.run(phone, K.L.fishLog, { tank: "t", type: "added", what: "Neon Tetra", count: 2 }, (now += 1000)); base = K.sync(phone, ha, base, (now += 1000)).base; }
    const before = K.rows(ha, "t");
    K.say(ha, { tank: "t", type: "loss", what: "neons", count: 2 }, (now += 1000), withFx);
    const afterVoice = K.rows(ha, "t");
    const s = K.sync(phone, ha, base, (now += 1000));
    out.push(`${K.rows(phone, "t") === afterVoice ? "OK   " : "WRONG"} ${label}, ${withFx ? "voice with fx" : "voice without fx"}: HA before ${before} · after voice ${afterVoice} · after sync phone ${K.rows(phone, "t")} | HA ${K.rows(ha, "t")} · notes ${JSON.stringify(s.recount.notes)}`);
  }
}
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r4-voice-nomatch-sync.txt"), out.join("\n") + "\n");
