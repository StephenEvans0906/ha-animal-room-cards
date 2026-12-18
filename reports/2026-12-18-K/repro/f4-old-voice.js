// F4: voice entries from before fx (Home Assistant's script wrote fx from Dec 16, commit 1db2db5) that named the animal
// loosely ("neon tetra" for "Neon Tetra (Paracheirodon)") or not at all (one-row tank). The count already includes them.
// After the row is first touched in the app (it gets its base), deleting or editing such an entry should recount the row.
const K = require("./lib.js");
const NOW = 1797350400123;
const res = [];
function one(label, rowName, startCount, old, del) {
  const lists = K.mkLists([{ id: "t", name: "Tank", livestock: [{ name: rowName, count: startCount }] }], old.map((o, k) => ({ id: `ha-old-${k}`, tankId: "t", source: "ha", ts: 1797000000000 + k, ...o })));
  let now = NOW;
  const r0 = K.run(lists, K.L.fishLog, { tank: "t", type: "loss", what: rowName, count: 1 }, (now += 1000)); // first touch in the app
  const after1 = K.cnt(lists, "t", rowName);
  const d = K.run(lists, K.L.fishLogRemove, { id: del }, (now += 1000));
  const after2 = K.cnt(lists, "t", rowName);
  const rc = K.run(lists, K.L.fishRecount, {}, (now += 1000));
  res.push({ label, startCount, afterAppLoss1: after1, deleteResult: d.summary || d.error || JSON.stringify(d), afterDeleteOldVoice: after2, afterRecount: K.cnt(lists, "t", rowName) });
}
one("exact name (control)", "Neon Tetra (Paracheirodon)", 10, [{ type: "loss", what: "Neon Tetra (Paracheirodon)", count: 2, date: "2026-12-10" }], "ha-old-0");
one("loose name", "Neon Tetra (Paracheirodon)", 10, [{ type: "loss", what: "neon tetra", count: 2, date: "2026-12-10" }], "ha-old-0");
one("no name, one-row tank", "Blue Dream Shrimp", 28, [{ type: "sale", count: 2, price: 6, cat: "Other", date: "2026-12-10" }], "ha-old-0");
const txt = JSON.stringify(res, null, 1); console.log(txt); require("fs").writeFileSync(__dirname + "/out/f4-old-voice.json", txt);
