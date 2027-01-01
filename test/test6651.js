// Duet E8 #8, E13 #3, E13 #12 (test6651):
// - E8 #8: Today's round button that shows "Done" is named "Mark Done: …" (the word you see is in its name, for Voice
//   Access / Voice Control); the Pet Sitter Sheet's "‹ Back" is named "Back: Previous Page" (both copies of sitter.js).
// - E13 #3: the photo viewer's 🗑️ Delete: the second half of a double tap (within half a second of arming) is ignored; a
//   real second tap deletes.
// - E13 #12: Back on the Tanks tab's Supplies chip goes back to the tanks, not out of the app.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, seed } = require("./app-boot.js");
// apps/reptile/www/sitter.js is a copy configure.js makes (gitignored): make it first, as the Corkbark tests do
require("child_process").execFileSync(process.execPath, [path.join(__dirname, "../apps/reptile/scripts/configure.js")], { stdio: "ignore" });
(async () => {
  for (const f of ["app/www/sitter.js", "apps/reptile/www/sitter.js"]) {
    const t = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
    assert.ok(/aria-label="Back: Previous Page"[^>]*>‹ Back</.test(t), `${f}: Back's name has the word Back`);
  }
  const h = await boot({ pro: true }); await seed(h);
  const { card, RA, tick } = h;
  card()._state.appTab = "today"; await h.render();
  const cks = RA("button[data-todaycheck]");
  assert.ok(cks.some((b) => h.sq(b.textContent) === "Done"), "Today has Done buttons");
  for (const b of cks) {
    const seen = h.sq(b.textContent), name = b.getAttribute("aria-label");
    if (seen === "Done") assert.ok(/^Mark Done: /.test(name), `shows Done, named "${name}"`);
    if (seen) assert.ok(name.toLowerCase().includes(seen.toLowerCase()), `"${seen}" is in its name "${name}"`);
  }
  // E13 #12: Back on Supplies
  Object.assign(card()._state, { appTab: "tanks", open: null, modal: null, appGroup: "supplies" }); await h.render();
  const left0 = h.left.n;
  await h.back();
  assert.strictEqual(card()._state.appGroup, "all", "back to the tanks");
  assert.strictEqual(h.left.n, left0, "the app didn't leave");
  // E13 #3: the photo viewer's double tap
  const c = card(); let removed = 0;
  c._P = () => ({ remove: async () => { removed++; } }); c._phViewer = () => {}; c._phRefresh = async () => {};
  c._pv = { list: [{ id: "p1", at: 1 }, { id: "p2", at: 2 }], i: 0, key: "tank:x" };
  c._tapTrusted = true;
  await c._phDelete(); assert.strictEqual(c._pv.del, true, "the first tap arms it");
  await c._phDelete(); assert.strictEqual(removed, 0, "the second half of a double tap deletes nothing");
  await tick(600);
  await c._phDelete(); assert.strictEqual(removed, 1, "a real second tap deletes");
  assert.match(h.toast(), /Photo Deleted/);
  console.log("test6651 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
