// R4: a voice entry whose word fits no row by the voice script's rule (first row containing the word, or contained in it).
// The voice script changed no number for it (multi-row tank). Deleting or editing it later must not change a number either.
// Voice = K's model of script.fish_log (L.tankEffect, proved against the recorded Jinja by K/repro/check-model.js).
// Run: node r4-voice-nomatch.js   (REPO env, default /root/w/c2-J)
process.env.REPO = process.env.REPO || "/root/w/c2-J";
const R = require("../new/rlib.js");
const K = require("../K/repro/lib.js");
const { L, J, P, ent, mk, rows, res, go, clone } = R;
const out = [];
const T = (ls) => [{ id: "t", name: "T", livestock: ls }];
let now = Date.parse("2026-11-01T12:00:00-07:00");
function check(label, startRows, startLog, spoken, withFx, act, wantVoice) {
  const l = mk(T(startRows), startLog);
  const v = K.say(l, { tank: "t", ...spoken }, (now += 1000), withFx);
  const afterVoice = rows(l, "t");
  const e = P(l.log[l.log.length - 1].description);
  const g = act.edit ? go(l, L.fishEdit, { id: e.id, changes: act.edit }) : go(l, L.fishLogRemove, { id: e.id });
  const got = rows(g.lists, "t");
  const want = act.want || afterVoice;
  out.push(`${got === want ? "OK   " : "WRONG"} ${label} (${withFx ? "voice with fx" : "old voice, no fx"}): voice "${spoken.type} ${spoken.what} ${spoken.count}" -> ${afterVoice}${afterVoice === wantVoice ? "" : " (voice changed it!)"} · fx ${J(e.fx || null)}\n      ${act.edit ? "edit " + J(act.edit) : "delete"}: ${res(g.r)} -> ${got}${got === want ? "" : `   (want ${want})`}`);
}
for (const fx of [false, true]) {
  const base = [ent("t", "added", "Neon Tetra", 20, "2026-10-01"), ent("t", "added", "Otto", 3, "2026-10-01")];
  check("plural 'neons', two rows", [{ name: "Neon Tetra", count: 20 }, { name: "Otto", count: 3 }], base, { type: "loss", what: "neons", count: 2 }, fx, {}, "Neon Tetra 20, Otto 3");
  check("plural 'neons', two rows", [{ name: "Neon Tetra", count: 20 }, { name: "Otto", count: 3 }], base, { type: "loss", what: "neons", count: 2 }, fx, { edit: { count: 3 } }, "Neon Tetra 20, Otto 3");
  const gb = [ent("t", "added", "Guppy", 10, "2026-10-01"), ent("t", "added", "Otto", 3, "2026-10-01")];
  check("plural 'guppies', two rows", [{ name: "Guppy", count: 10 }, { name: "Otto", count: 3 }], gb, { type: "sale", what: "guppies", count: 3, price: 9 }, fx, {}, "Guppy 10, Otto 3");
  check("misheard 'nylon tetra', two rows", [{ name: "Neon Tetra", count: 20 }, { name: "Otto", count: 3 }], base, { type: "loss", what: "nylon tetra", count: 1 }, fx, {}, "Neon Tetra 20, Otto 3");
  // one-row tank: voice falls back to the only row for anything but Added, so deleting it must give the animals back
  const one = [ent("t", "added", "Blue Dream Shrimp", 30, "2026-10-01")];
  check("one-row tank, 'guppies' (voice uses the only row)", [{ name: "Blue Dream Shrimp", count: 30 }], one, { type: "loss", what: "guppies", count: 2 }, fx, { want: "Blue Dream Shrimp 30" }, "Blue Dream Shrimp 28");
}
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/r4-voice-nomatch.txt"), out.join("\n") + "\n");
