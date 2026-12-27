// QA night (test1261), Corkbark seams after guide v2:
// 1. Android Back on a sheet with typing in it warns (as a tap outside does) instead of throwing the typing away;
//    a second Back closes it and says so; Back on an untouched sheet just closes it
// 2. the care sheet's "About" goes only before a number; an unconfirmed word value says "(Approximate)" after it
//    (no "About Not Needed", "About Daily", "About Worms And …")
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
(async () => {
  const t = await boot();
  const { w, $, click, fill, toast } = t;
  // 1. Back on a filled Add Animal sheet
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]');
  fill("a_name", "Noodle"); $("#a_name").dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.strictEqual(w.__reptileBack(), true);
  assert.ok($(".sheet"), "the sheet stays open after the first Back");
  assert.strictEqual($("#a_name").value, "Noodle", "and keeps the typing");
  assert.ok(/Press Back again to throw away what you typed/.test(toast()), toast());
  assert.strictEqual(w.__reptileBack(), true);
  assert.ok(!$(".sheet"), "a second Back closes it");
  assert.ok(/Threw Away What You Typed/.test(toast()), toast());
  // an untouched sheet closes on the first Back
  await click('[data-act="addanimal"]');
  assert.strictEqual(w.__reptileBack(), true); assert.ok(!$(".sheet"), "an untouched sheet closes on Back");

  // 2. "About" only before numbers, over every species
  const G = require("../apps/reptile/www/rguide.js"), list = G.data();
  assert.ok(list.length > 300, "the guide's species");
  let marked = 0;
  for (const e of list) for (const [k, v] of G.card(e)) {
    assert.ok(!/^About (?!\d|Every )/.test(v), `${e.id} ${k}: "${v}"`);
    if (/^About |\(Approximate\)$/.test(v)) marked++;
  }
  assert.ok(marked > 300, `unconfirmed values are still marked (${marked})`);
  console.log("test1261 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
