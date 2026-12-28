// test3650 (App Store pictures, Dec 28 2026): an animal's warning on its page (⚠️ Time To Size Up…) drew as a box with an
// empty band under its words: the line is a plain <div class="tt"> inside .trow, and `.trow .tt` keeps 48px of height for
// the tappable rows (a <button class="tt">). A plain line now takes only the height of its words; the tappable rows keep
// their 48px tap height.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed } = require("../scripts/reptile-store-shots.js");
(async () => {
  // the warning is drawn as a plain div.tt in a .trow (the made-up collection of the store pictures: Pip is due to size up)
  const T = await boot({}, Date.now());
  await T.w.eval(`(${seed.toString()})()`);
  T.R.refresh(); T.R.render(); await sleep(30);
  await T.click('[data-act="animal"][data-id="pip"]');
  const warn = T.$$(".trow.s-warn").find((r) => /Time To Size Up/.test(r.textContent));
  assert.ok(warn, "Pip's page shows the size-up warning");
  const tt = warn.querySelector(".tt");
  assert.ok(tt && tt.tagName === "DIV", "the warning's line is a plain div.tt");
  // the stylesheet: a plain div.tt has no minimum height, a button.tt keeps 48px
  const css = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/styles.css"), "utf8");
  const d = new JSDOM(`<style>${css}</style><div class="trow s-warn"><div class="tt" id="plain">x</div></div><div class="trow"><button class="tt" id="tap">x</button></div>`, { pretendToBeVisual: true });
  const cs = (id) => d.window.getComputedStyle(d.window.document.getElementById(id)).minHeight;
  assert.strictEqual(parseFloat(cs("plain")), 0, `a plain warning line: min-height ${cs("plain")}`);
  assert.strictEqual(parseFloat(cs("tap")), 48, `a tappable row keeps its tap height: min-height ${cs("tap")}`);
  console.log("test3650 ok: an animal's warning line takes only the height of its words");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
