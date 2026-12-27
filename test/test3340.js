// R7 finding 1 (test3340): the Due First line's color and size must win the cascade. The label rule `.kv span:first-child`
// (specificity 0,2,1) also matches the due span (the first child of the row's value span), so a single-class color rule
// (0,1,0) lost and every due line was muted gray. jsdom ignores specificity, so this reads the CSS text of each card (and
// Corkbark's styles.css): every urgency color for `.duebig` must be at least as specific as the label rule and come after
// it, and a `.duebig` size/weight rule must exist. When Playwright's Chromium is there it also renders the rows and reads
// the computed colors (deviceScaleFactor 1).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
// specificity of one simple selector list item: [ids, classes + attributes + pseudo-classes, elements + pseudo-elements]
const spec = (sel) => {
  let s = sel.replace(/::?[a-z-]+\([^)]*\)/g, (m) => (m.startsWith("::") ? " E" : " C")); // (:not()/:nth-child() count as one, close enough here)
  const ids = (s.match(/#[\w-]+/g) || []).length;
  const cls = (s.match(/\.[\w-]+/g) || []).length + (s.match(/\[[^\]]*\]/g) || []).length + (s.match(/(^|[^:]):(?!:)[\w-]+/g) || []).length + (s.match(/ C/g) || []).length;
  const el = (s.replace(/[.#:][\w-]+|\[[^\]]*\]| C| E/g, " ").match(/(^|[\s>+~])[a-z][\w-]*/gi) || []).length + (s.match(/ E/g) || []).length;
  return [ids, cls, el];
};
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
// every rule in the CSS text in order: [{sel, body, at}]
const rules = (css) => { const out = []; const re = /([^{}]+)\{([^{}]*)\}/g; let m; while ((m = re.exec(css))) for (const sel of m[1].split(",")) out.push({ sel: sel.trim().replace(/^.*\*\/\s*/s, ""), body: m[2], at: m.index }); return out; };
const colorOf = (r) => (/(^|;)\s*color\s*:/.test(r.body) ? r.body.match(/(?:^|;)\s*color\s*:\s*([^;]+)/)[1].trim() : null);
assert.deepStrictEqual(spec(".kv span:first-child"), [0, 2, 1]);
assert.deepStrictEqual(spec(".kv span.duebig.neg"), [0, 3, 1]);
const CARDS = [["cards/animal-room-cards.js", ["warnc", "neg"]], ["cards/reptile-room-card.js", ["warnc", "late"]], ["cards/isopod-room-card.js", ["bad", "neg"]]];
for (const [file, urg] of CARDS) {
  const R = rules(read(file)), label = R.find((r) => r.sel === ".kv span:first-child" && colorOf(r));
  assert.ok(label, `${file}: the label rule is there`);
  const big = R.filter((r) => /\.duebig\b/.test(r.sel) && !/\.duebig\.[\w-]/.test(r.sel));
  assert.ok(big.some((r) => /font-weight\s*:\s*(700|bold)/.test(r.body) && /font-size/.test(r.body)), `${file}: a .duebig rule makes it the bigger, bold line`);
  assert.ok(big.some((r) => /^\.kv\b/.test(r.sel) && cmp(spec(r.sel), spec(label.sel)) >= 0 && r.at > label.at && colorOf(r)), `${file}: the plain due line isn't muted by the label rule`);
  for (const u of urg) {
    const win = R.filter((r) => new RegExp(`\\.duebig\\.${u}\\b`).test(r.sel) && colorOf(r) && /^\.kv\b/.test(r.sel) && (cmp(spec(r.sel), spec(label.sel)) > 0 || (cmp(spec(r.sel), spec(label.sel)) === 0 && r.at > label.at)));
    assert.ok(win.length, `${file}: .duebig.${u} has a color rule that beats .kv span:first-child`);
  }
}
// the Siphon app (R8 finding 21): its style is the card's STYLE + theme, then APP.CSS (cards/applayout.js), then the extras
// (animal-room-cards.js `_appPut`). APP.CSS re-declares `.kv span:first-child`, so in the combined style a plain `.duebig`
// color rule must still come after the LAST label rule with at least its specificity, and each urgency color must beat it
{
  const card = read("cards/animal-room-cards.js"), lay = read("cards/applayout.js");
  const put = card.match(/this\._appPut\(`\$\{STYLE\}\$\{this\.THEME \|\| ""\}\$\{APP\.CSS\}/);
  assert.ok(put, "the app's style order is STYLE, theme, APP.CSS (animal-room-cards.js _appPut)");
  const appCss = lay.slice(lay.indexOf("const CSS = `"));
  const css = `${card}\n/*APP*/\n${appCss.slice(0, appCss.indexOf("`;"))}`;
  const R = rules(css), labels = R.filter((r) => r.sel === ".kv span:first-child" && colorOf(r));
  const label = labels[labels.length - 1];
  assert.ok(label && label.at > css.indexOf("/*APP*/"), "the app re-declares the label rule (the case this checks)");
  assert.ok(R.some((r) => /^\.kv span\.duebig$/.test(r.sel) && colorOf(r) && cmp(spec(r.sel), spec(label.sel)) >= 0 && r.at > label.at), "app: the plain due line isn't muted by APP.CSS's label rule");
  for (const u of ["warnc", "neg"]) assert.ok(R.some((r) => new RegExp(`^\\.kv span\\.duebig\\.${u}$`).test(r.sel) && colorOf(r) && cmp(spec(r.sel), spec(label.sel)) > 0), `app: .duebig.${u} still beats the label rule`);
  // and nothing later in APP.CSS sets a color on the plain due line that would mute it again
  assert.ok(!R.some((r) => r.at > label.at && /duebig/.test(r.sel) && colorOf(r) && !/inherit/.test(colorOf(r)) && !/\.duebig\.[\w-]/.test(r.sel)), "app: no later rule colors the plain due line");
}
// Corkbark app: .tdue sits in its own div (no muting rule over it); bigger and bold, and the colors are the plain classes
{
  const R = rules(read("apps/reptile/www/styles.css"));
  const t = R.find((r) => r.sel === ".trow .tdue");
  assert.ok(t && /font-weight\s*:\s*700/.test(t.body) && /font-size/.test(t.body), "Corkbark: .tdue is the bigger, bold line");
  assert.ok(!R.some((r) => /\.tdue/.test(r.sel) && colorOf(r) && !/\.(late|warn)\b/.test(r.sel)), "Corkbark: nothing sets a color on .tdue that would beat .late / .warn");
}
// rendered, when Chromium is there (it is in the cloud sessions; CI skips this part)
(async () => {
  let pw = null; try { pw = require("playwright"); } catch (e) { pw = null; }
  if (pw) {
    let browser = null;
    try { browser = await pw.chromium.launch(); } catch (e) { browser = null; }
    if (browser) {
      const page = await browser.newPage({ deviceScaleFactor: 1 });
      for (const [file, urg] of CARDS) {
        const css = read(file).match(/\.muted, \.tsub, \.kv span:first-child[\s\S]*?\n[^\n]*duebig[^\n]*\n/)[0];
        await page.setContent(`<style>:root{--t-soft:rgb(1,1,1);--w-soft:rgb(1,1,1);--t-warn:rgb(2,2,2);--t-late:rgb(3,3,3)}body{color:rgb(9,9,9)} ${urg.map((u) => `.${u}{color:rgb(5,5,5)}`).join("")} ${css}</style>
          <div class="kv"><span id="lab">Name</span><span><span id="d0" class="duebig">Due In 9d</span><br><span class="muted small">x</span></span></div>
          ${urg.map((u, i) => `<div class="kv"><span>N</span><span><span id="d${i + 1}" class="duebig ${u}">x</span></span></div>`).join("")}`);
        const c = await page.evaluate(() => ["lab", "d0", "d1", "d2"].map((id) => { const s = getComputedStyle(document.getElementById(id)); return [s.color, s.fontWeight, s.fontSize]; }));
        assert.strictEqual(c[0][0], "rgb(1, 1, 1)", `${file}: the label is muted`);
        assert.strictEqual(c[1][0], "rgb(9, 9, 9)", `${file}: the plain due line has the text color, not muted: ${c[1][0]}`);
        assert.ok(c[1][1] === "700" && parseFloat(c[1][2]) > 16, `${file}: the due line is bold and bigger: ${c[1]}`);
        for (const i of [1, 2]) assert.ok(!["rgb(1, 1, 1)", "rgb(9, 9, 9)"].includes(c[i + 1][0]), `${file}: .${urg[i - 1]} is colored: ${c[i + 1][0]}`);
      }
      await browser.close();
      console.log("test3340: rendered in Chromium too");
    }
  }
  console.log("test3340: due line colors win the cascade");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
