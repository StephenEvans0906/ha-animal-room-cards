// Data safety (test2501, D1 #2): Restore → Undo Last Import → Restore the same backup → Undo Last Import gives the phone's
// own data back. The undo's safety copy held the backup's data, and the second restore kept that copy (the phone was "what
// the last restore made"), so the phone's own data was gone. Restoring twice in a row still keeps the real data (test782),
// and Put Back Before Undo still gives the imported data back.
const assert = require("assert");
const A = require("./ds-app.js");
const G = require("./ds-gen.js");
const J = JSON.stringify;
const same = (a, b, what) => assert.ok(J(a) === J(b), what);
const undoCopy = (h) => { const t = h.files["fishroom/before-import.json"]; return t ? JSON.parse(t) : null; };
const undo = async (h) => { h.$("restore").click(); await A.tick(700); h.$("restore").click(); await A.tick(500); };
(async () => {
  const mine = G.dataSet(21, 1), theirs = G.dataSet(23, 1), backup = G.exportDoc(theirs);
  const own = G.shape(mine), imp = G.shape(theirs);
  const h = await A.boot({ lists: mine });
  same(h.shape(), own, "the phone's own data to start");
  await h.restore(backup); same(h.shape(), imp, "1. restored");
  await undo(h); same(h.shape(), own, "2. Undo Last Import: the phone's own data");
  assert.ok(/Put Back Before Undo/.test(h.$("restore").textContent), h.$("restore").textContent);
  await h.restore(backup); same(h.shape(), imp, "3. restored again");
  assert.ok(/Undo Last Import/.test(h.$("restore").textContent), `the button undoes the import: ${h.$("restore").textContent}`);
  same(G.shape(undoCopy(h).phone), own, "the copy is the phone's own data");
  await undo(h); same(h.shape(), own, "4. Undo Last Import: the phone's own data again");
  // the other order still keeps the phone's own copy: restore, undo, Put Back Before Undo, restore again → the copy is the
  // phone's own data (the imported data is what the restore brings anyway)
  const k = await A.boot({ lists: mine });
  await k.restore(backup); await undo(k); await undo(k);
  same(k.shape(), imp, "Put Back Before Undo gave the imported data back");
  await k.restore(backup);
  same(G.shape(undoCopy(k).phone), own, "and the copy kept is the phone's own data");
  await undo(k); same(k.shape(), own, "Undo Last Import puts it back");
  console.log("test2501 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
