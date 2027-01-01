// test6806 (E14 #10, E8 #2):
// - Corkbark: an animal added with Last Fed or Last Shed and no Acquired date ("Moving in an animal you already keep?")
//   isn't a new arrival: no New Arrival Checklist offer on Today or in the toast. One with neither, or with a recent
//   Acquired date, still gets it (Rule 0: Siphon only offers it as the toast's button; Leaflitter's colony card is listed
//   for Stephen).
// - Siphon / Leaflitter (cards/shared.js): Log → Edit → Save puts focus back on that entry's Edit, as Cancel does, and the
//   second Delete tap puts it on the next entry's Delete, so a screen reader keeps its place.
const assert = require("assert"), fs = require("fs"), path = require("path");
const { boot } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({});
  await T.addAnimal("Kernel", { a_lastfed: "2026-12-20" });
  await T.addAnimal("Pepper", { a_lastshed: "2026-12-01" });
  await T.addAnimal("Mango");
  await T.click('[data-act="tab"][data-t="today"]');
  const txt = T.w.document.body.textContent;
  assert.ok(/MangoNew Arrival Checklist/.test(txt), "a new animal still gets it: " + txt.slice(0, 300));
  assert.ok(!/KernelNew Arrival|PepperNew Arrival/.test(txt), "Today: no checklist for the kept animals");
  const sh = fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8");
  assert.ok((sh.match(/this\._wantFocus = \{ sel: `\[data-editlog="\$\{String\(s\.editLog\)/g) || []).length === 2, "Edit → Save (and No Changes) refocus the entry's Edit");
  assert.ok(/all\[k \+ 1\] \|\| all\[k - 1\]/.test(sh) && /\[data-del="\$\{q\(nb\.dataset\.del\)\}"\]/.test(sh), "Delete: focus on the next entry");
  console.log("ok test6806");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
