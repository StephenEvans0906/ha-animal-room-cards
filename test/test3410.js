// App kit step 1 (test3410; docs/design/ecosystem/AUDIT.md "Migration Plan" step 1): apps/shared/appkit.js is copied by all
// three builders and loaded by all three index.html files before the layout file; in each app (booted in Chromium with
// samples) window.APPKIT is mounted exactly once into the document and once into the card's shadow root (Siphon,
// Leaflitter), and every --k-* token resolves to a value; the fixed kit values are the same in all three. The dashboard
// bundle holds none of it (no APPKIT, no .k- rules), so test890's budget can't creep.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

// 1. the files: the kit, the three builders, the three index.html files (the kit before the layout file)
const kit = read("apps/shared/appkit.js");
assert.ok(/window\.APPKIT|W\.APPKIT = /.test(kit) && /function mount\(root\)/.test(kit), "appkit.js defines APPKIT.mount");
assert.ok(/apps", "shared", "appkit\.js"/.test(read("app/scripts/copy-card.js")), "Siphon's builder copies the kit");
assert.ok(/'apps\/shared\/appkit\.js', 'appkit\.js'/.test(read("apps/reptile/scripts/configure.js")), "Corkbark's builder copies the kit");
assert.ok(/"apps\/shared\/appkit\.js": "lib\/appkit\.js"/.test(read("apps/isopod/scripts/build.js")), "Leaflitter's builder copies the kit");
const before = (html, kitSrc, layoutSrc) => { const a = html.indexOf(`<script src="${kitSrc}"></script>`), b = html.indexOf(`<script src="${layoutSrc}"></script>`); return a > 0 && b > a; };
assert.ok(before(read("app/www/index.html"), "card/appkit.js", "card/applayout.js"), "Siphon loads the kit before applayout.js");
assert.ok(before(read("apps/reptile/www/index.html"), "appkit.js", "rapp.js"), "Corkbark loads the kit before rapp.js");
assert.ok(before(read("apps/isopod/src/index.html"), "lib/appkit.js", "isolayout.js"), "Leaflitter loads the kit before isolayout.js");

// 2. never in the dashboard bundle
const dist = read("dist/ha-animal-room-cards.js");
assert.ok(!/APPKIT/.test(dist), "the dashboard bundle has no APPKIT");
assert.ok(!/\.k-(bar|nav|tab|toast|btn|ibtn|hbtn|fab|title)\b/.test(dist), "the dashboard bundle has no .k- rules");
for (const f of fs.readdirSync(path.join(ROOT, "cards"))) assert.ok(!/APPKIT|\.k-toast|--k-accent/.test(read("cards/" + f)) || f === "applayout.js", `cards/${f}: no kit (only the app-only applayout.js may use it)`);

// 3. booted: mounted once per root, every token resolves
const TOKENS = ["--k-bg", "--k-surface", "--k-surface-2", "--k-surface-3", "--k-line", "--k-ink", "--k-muted", "--k-accent", "--k-on-accent", "--k-accent-soft", "--k-title", "--k-warn", "--k-late", "--k-ok", "--k-font-display", "--k-display-weight",
  "--k-sp1", "--k-sp4", "--k-r1", "--k-r2", "--k-r3", "--k-r4", "--k-fs-l", "--k-fs-b", "--k-fs-t", "--k-tap", "--k-barh", "--k-navh", "--k-fabh", "--k-font-body"];
const FIXED = ["--k-sp1", "--k-sp4", "--k-r1", "--k-r2", "--k-r3", "--k-r4", "--k-fs-l", "--k-fs-b", "--k-fs-t", "--k-tap", "--k-barh", "--k-navh", "--k-fabh", "--k-font-body"];
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const got = {};
  try {
    const all = await R.openAll(b);
    for (const [app, h] of Object.entries(all)) {
      got[app] = await h.page.evaluate(([TOKENS, host]) => {
        const kitSheets = (root) => [...(root.adoptedStyleSheets || [])].filter((s) => [...s.cssRules].some((r) => r.cssText.includes("--k-tap"))).length + root.querySelectorAll("style[data-appkit]").length;
        const card = host ? document.querySelector(host) : null;
        const el = card && card.shadowRoot ? (card.shadowRoot.querySelector("ha-card") || card) : document.body;
        const cs = getComputedStyle(el);
        return { has: !!window.APPKIT, doc: kitSheets(document), shadow: card && card.shadowRoot ? kitSheets(card.shadowRoot) : null, vals: Object.fromEntries(TOKENS.map((t) => [t, cs.getPropertyValue(t).trim()])) };
      }, [TOKENS, app === "siphon" ? "fish-room-card" : app === "leaflitter" ? "isopod-room-card" : null]);
      assert.ok(got[app].has, `${app}: window.APPKIT`);
      assert.strictEqual(got[app].doc, 1, `${app}: the kit is mounted once in the document`);
      if (app !== "corkbark") assert.strictEqual(got[app].shadow, 1, `${app}: the kit is mounted once in the card's shadow root`);
      for (const t of TOKENS) assert.ok(got[app].vals[t], `${app}: ${t} resolves (got ${JSON.stringify(got[app].vals[t])})`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    for (const t of FIXED) assert.ok(R.APPS.every((a) => got[a].vals[t] === got.siphon.vals[t]), `${t} is the same in all three apps: ${R.APPS.map((a) => got[a].vals[t]).join(" / ")}`);
    // the palettes differ (each app its own accent and display font)
    assert.strictEqual(new Set(R.APPS.map((a) => got[a].vals["--k-accent"])).size, 3, "each app sets its own accent");
    assert.strictEqual(new Set(R.APPS.map((a) => got[a].vals["--k-font-display"])).size, 3, "each app sets its own display font");
    await R.closeAll(all);
  } finally { await b.close(); }
  console.log("test3410 passed: the kit is in all three apps, mounted once, every token resolves, none of it in the dashboard bundle");
})().catch((e) => { console.error(e); process.exit(1); });
