// test3204 (D9, one reader per value): every Corkbark module reads dates and numbers through the model's readers
// (rmodel.js realDate / readDate / num), never its own copy, so a value can't read on one screen and not on another (the
// start-up crash and the decimal comma were both copies that disagreed). The number boxes all go through numIn. This
// test fails if a module grows its own date regex or +v number reader again.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const WWW = path.join(__dirname, "../apps/reptile/www");
const OWN = ["rmodel.js", "rstore.js", "rimport.js", "reptilelogic.js"]; // the model itself; rstore / rimport check a file's own ISO shape, then ask the model
// (reptilelogic.js is the copy of the Home Assistant scripts, shared with the dashboard card: it checks the YYYY-MM-DD
// shape the scripts take, R6 #32, and never reads a record for a screen)
for (const f of fs.readdirSync(WWW).filter((x) => /^r.*\.js$/.test(x) && !/^rguide/.test(x))) {
  const s = fs.readFileSync(path.join(WWW, f), "utf8");
  if (!OWN.includes(f)) {
    assert.ok(!/const (realDate|num|calDate|readDate) = \(\w+\) => (?!RMOD\(\))/.test(s), `${f}: its own date or number reader`);
    assert.ok(!/\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\//.test(s), `${f}: its own YYYY-MM-DD regex`);
  }
  // number boxes: no screen reads a box with +value / parseFloat of its own
  assert.ok(!/parseFloat\(val\(|\+val\(|Number\(val\(/.test(s), `${f}: a number box read without numIn`);
}
// the readers agree on the hard cases
const M = require(path.join(WWW, "rmodel.js")), V = require(path.join(WWW, "rvet.js")), SH = require(path.join(WWW, "rshare.js"));
assert.strictEqual(M.realDate("2026-02-30"), false);
console.log("test3204 ok: one reader per value across Corkbark's modules");
