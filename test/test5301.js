// Care based on close relatives (test5301, Corkbark): a care guide entry with `est: true` (its care was copied from the
// nearest relative in the guide, data/species-staging/corkbark.json) shows one line near the top of its page, "⚠️ Care
// Based On Close Relatives, Check Before Buying", with that aria-label; the guide's list marks it "Estimated". Entries
// without `est` show neither. The line wraps (no nowrap), so it reads at 320px and 200% text.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
const LINE = "Care Based On Close Relatives, Check Before Buying";
const staged = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/species-staging/corkbark.json"), "utf8"));
(async () => {
  assert.ok(staged.length > 1000 && staged.every((e) => e.est === true || (e.src || []).some((k) => /^(rf|rm|jf|tt|rc|bw|aw|la|ca|cc|atp|an):/.test(k))), "every staged Corkbark entry is marked (care from a relative) or cites its own care page");
  const E = staged.find((e) => e.id === "rough-snouted-giant-gecko" && e.est) || staged.find((e) => e.est); // (an entry still estimated: batches upgrade some)
  const T = await boot({}, undefined, (w) => { w.__guideLoader = async () => { w.eval(fs.readFileSync(path.join(WWW, "rguide-data.js"), "utf8")); w.REPTILE_GUIDE.push(E); w.eval(fs.readFileSync(path.join(WWW, "rguide.js"), "utf8")); }; });
  const { w, $, $$, click, fill } = T;
  const D = w.document;
  const type = async (id, v) => { fill(id, v); D.getElementById(id).dispatchEvent(new w.Event("input", { bubbles: true })); await sleep(30); };
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:guide"]'); await sleep(30);
  // the list: Estimated on its line, not on a checked entry
  await type("g_q", E.n);
  const row = $(`#glist [data-act="gshow"][data-id="${E.id}"]`);
  assert.ok(row && /Estimated/.test(row.textContent), "the list says Estimated: " + (row && row.textContent));
  await type("g_q", "ball python");
  const bp = $('#glist [data-act="gshow"][data-id="ball-python"]');
  assert.ok(bp && !/Estimated/.test(bp.textContent), "a checked entry isn't marked");
  // the entry's page: the line under the name, before the buttons and the care values
  await type("g_q", E.n); await click(`#glist [data-act="gshow"][data-id="${E.id}"]`); await sleep(20);
  const ln = $("#sheethost .estline");
  assert.ok(ln, "the line is on the page");
  assert.strictEqual(ln.getAttribute("aria-label"), LINE);
  assert.strictEqual(ln.textContent.trim(), "⚠️ " + LINE);
  assert.ok(ln.compareDocumentPosition($("#sheethost .kv")) & w.Node.DOCUMENT_POSITION_FOLLOWING, "above the care values");
  assert.ok(ln.compareDocumentPosition($('#sheethost [data-act="gapply"]')) & w.Node.DOCUMENT_POSITION_FOLLOWING, "above the buttons");
  await click('#sheethost [data-act="close"]'); await sleep(20);
  await type("g_q", "ball python"); await click('#glist [data-act="gshow"][data-id="ball-python"]'); await sleep(20);
  assert.ok(!$("#sheethost .estline"), "a checked entry has no line");
  const css = fs.readFileSync(path.join(WWW, "styles.css"), "utf8").match(/\.estline \{[^}]*\}/);
  assert.ok(css && /overflow-wrap: anywhere/.test(css[0]) && !/nowrap|ellipsis|[{;] *(max-)?height:/.test(css[0]), "the line wraps at any width or text size");
  console.log("test5301: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
