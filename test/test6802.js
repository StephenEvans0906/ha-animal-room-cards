// test6802 (E10 #2, E10 #5):
// - the CSV exports put ' before a cell starting = + - @ (a spreadsheet would run it); Siphon's shared reader
//   (app/www/importer.js parseDelimited, also Corkbark's and Leaflitter's) takes that ' off again, so "@bugco", "- eats well",
//   "=PVC 4x2" and Leaflitter's Count "+50" come back as typed (one round trip or two); a ' before anything else stays;
// - Cloud Backup → Restore From Backup File: a newer version's backup says Update The App First, a cut-off one says Damaged
//   Or Cut Off, and only another file is "not a backup" (apps/shared/cloudui.js, Siphon's app.js the same); a file has no
//   older copies to try; Leaflitter's reader names a cut-off backup.
const assert = require("assert"), fs = require("fs"), path = require("path");
const X = require("../app/www/importer.js");
const rows = X.parseDelimited("Name,From,Count,Notes\nDairy Cow,'@bugco,'+50,\"'- 3 gravid\n- springs\"\nB,'=Shop,'-,'-\nC,'hello,'5,O'Brien\n").rows;
assert.deepStrictEqual(rows[1], ["Dairy Cow", "@bugco", "+50", "- 3 gravid\n- springs"], "the guard comes off");
assert.deepStrictEqual(rows[2], ["B", "=Shop", "-", "-"]);
assert.deepStrictEqual(rows[3], ["C", "'hello", "'5", "O'Brien"], "any other ' stays");
// as the exporters write it, twice
const guard = (t) => (/^[=+\-@]/.test(t) ? "'" + t : t);
for (const t of ["@geckoguy", "-Pastel", "+50% Het Clown", "-", "=PVC 4x2"]) {
  let v = t; for (let i = 0; i < 2; i++) v = X.parseDelimited("a\n" + guard(v) + "\n").rows[1][0];
  assert.strictEqual(v, t, "two round trips: " + t);
}

const C = require("../apps/shared/cloudui.js");
assert.strictEqual(C.notBackup({ ok: false, error: "This Backup Is From A Newer Version: Update The App First" }, "Corkbark"), "⚠️ This Backup Is From A Newer Version: Update The App First, Then Restore It");
assert.strictEqual(C.notBackup({ ok: false, error: "This backup was made by a newer version. Update the app first." }, "Leaflitter"), "⚠️ This Backup Is From A Newer Version: Update The App First, Then Restore It");
assert.strictEqual(C.notBackup({ ok: false, error: "This Backup File Is Damaged Or Cut Off: Nothing Was Changed" }, "Corkbark"), "⚠️ This Backup File Is Damaged Or Cut Off, So It Wasn't Used: Pick Another Copy");
assert.strictEqual(C.notBackup({ ok: false, error: "This Isn't A Corkbark Backup File" }, "Corkbark"), "⚠️ That File Isn't A Corkbark Backup, So It Wasn't Used: Pick Another, Or Tap Back Up To Google Drive");
assert.strictEqual(C.notBackup(null, "Leaflitter"), "⚠️ That File Isn't A Leaflitter Backup, So It Wasn't Used: Pick Another, Or Tap Back Up To Google Drive");
assert.strictEqual(C.whyNot({ ok: false, error: "x" }, true), "⚠️ Damaged: Can't Be Restored.", "a single file: no older copies");
assert.strictEqual(C.whyNot({ ok: false, error: "x" }, false), "⚠️ Damaged: Can't Be Restored. Try An Older Copy.");
assert.strictEqual(C.whyNot({ ok: false, error: "This Backup Is From A Newer Version: Update The App First" }, false), "⚠️ From A Newer Version: Update The App First");
const app = fs.readFileSync(path.join(__dirname, "../app/www/app.js"), "utf8");
assert.ok(app.includes("⚠️ This Backup Is From A Newer Version: Update The App First, Then Restore It") && app.includes("⚠️ This Backup File Is Damaged Or Cut Off, So It Wasn't Used: Pick Another Copy"), "Siphon's copy says the same");
const iso = fs.readFileSync(path.join(__dirname, "../apps/isopod/src/isoapp.js"), "utf8");
assert.ok(/damaged: true, error: "This Backup File Is Damaged Or Cut Off: Nothing Was Changed"/.test(iso), "Leaflitter names a cut-off backup");
console.log("ok test6802");
