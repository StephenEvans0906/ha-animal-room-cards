// App kit step 12 (test3482): the cleanup. (1) The kit's CSS is written only against --k-* custom properties (no app's own
// --a-* / --w-* / --sand / --soft palette), and the per-app CSS the kit replaced is gone (Siphon's .tempty / .nexts / .nc and
// unkitted .tph / .tpname; Corkbark's photo-less hero, first-run logo and segmented tabs; Leaflitter's old empty state).
// (2) metrics.js as a strict test: the shared parts measure the same in all three apps (±2px) on the main list: the bar,
// its logo, title and buttons, the tab bar, its pill and labels, the + Log button, the stat tiles, the first row, the
// section heading, and a filter chip on the Log.
const assert = require("assert"), fs = require("fs"), path = require("path");
(async () => {
  const ROOT = path.join(__dirname, "..");
  global.window = { document: null }; require(ROOT + "/apps/shared/appkit.js");
  const css = window.APPKIT.css;
  const vars = [...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]).filter((v) => !/^--k-/.test(v));
  assert.deepStrictEqual([...new Set(vars)].filter((v) => !["--it", "--ib", "--il", "--ir", "--toastlift"].includes(v)), [], "the kit reads only --k-* tokens (and the app's insets)");
  const siphon = fs.readFileSync(ROOT + "/cards/applayout.js", "utf8"), cork = fs.readFileSync(ROOT + "/apps/reptile/www/styles.css", "utf8"), leaf = fs.readFileSync(ROOT + "/apps/isopod/src/isolayout.js", "utf8");
  for (const [app, src, gone] of [["Siphon", siphon, [/^\.tempty\b/m, /^\.nexts\b/m, /^\.nc\b/m, /^\.tph:not\(\.k-hero\)/m, /^\.tpbar \.tpname:not/m, /^\.tpanel \.lcard:not/m]],
    ["Corkbark", cork, [/\.hero\.nophoto/, /\.empty \.hero-logo/, /^\.tabs:not\(\.k-tabs\)/m, /^\.k-row\.k-card \.k-row-av/m]],
    ["Leaflitter", leaf, [/^\.iso-empty:not\(\.k-empty\)/m, /^\.iso-first\b/m]]]) for (const re of gone) assert.ok(!re.test(src), `${app}: no dead CSS left (${re})`);
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  try {
    const all = await R.openAll(b, { photos: false }), g = {};
    for (const [app, h] of Object.entries(all)) {
      await h.page.evaluate(() => { const v = window.__deep('[data-kview="list"]').find(window.__vis); if (v && v.getAttribute("aria-pressed") !== "true") v.click(); });
      await h.wait(500);
      const m = (g[app] = {});
      for (const [k, sel] of Object.entries({ bar: ".k-bar", logo: ".k-bar .k-bar-logo", title: ".k-bar .k-title", hbtn: ".k-bar .k-hbtn", nav: ".k-nav", tab: ".k-nav .k-tab", pill: ".k-nav .k-tab .k-tab-ic", label: ".k-nav .k-tab .k-tab-l", fab: ".k-fab", stat: ".k-stats .k-stat", row: ".k-row.k-card", sect: ".k-listhead .k-sect" })) {
        m[k] = await h.k(sel); assert.ok(m[k], `${app}: ${sel}`);
      }
      await h.tab("log"); m.chip = await h.k(".k-chip"); assert.ok(m.chip, `${app}: the Log's chips`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    const v = (f) => ({ s: f(g.siphon), c: f(g.corkbark), l: f(g.leaflitter) });
    R.same("bar height", v((x) => x.bar.h)); R.same("logo size", v((x) => x.logo.w)); R.same("logo left", v((x) => x.logo.x)); R.same("logo radius", v((x) => x.logo.radius), 0);
    R.same("title size", v((x) => x.title.fontSize), 0); R.same("title left", v((x) => x.title.x));
    R.same("header button", v((x) => x.hbtn.w), 0); R.same("header button radius", v((x) => x.hbtn.radius), 0); R.same("header buttons top", v((x) => x.hbtn.y));
    R.same("tab bar height", v((x) => x.nav.h)); R.same("tab width", v((x) => x.tab.w)); R.same("pill width", v((x) => x.pill.w)); R.same("pill height", v((x) => x.pill.h)); R.same("label size", v((x) => x.label.fontSize), 0);
    R.same("+ Log height", v((x) => x.fab.h), 0); R.same("+ Log radius", v((x) => x.fab.radius), 0); R.same("+ Log right", v((x) => x.fab.right)); R.same("+ Log bottom", v((x) => x.fab.bottom));
    R.same("tile width", v((x) => x.stat.w)); R.same("tile height", v((x) => x.stat.h)); R.same("tile radius", v((x) => x.stat.radius), 0);
    R.same("row left", v((x) => x.row.x)); R.same("row width", v((x) => x.row.w)); R.same("row radius", v((x) => x.row.radius), 0);
    R.same("heading size", v((x) => x.sect.fontSize), 0); R.same("chip height", v((x) => x.chip.h), 0); R.same("chip radius", v((x) => x.chip.radius), 0);
    await R.closeAll(all);
  } finally { await b.close(); }
  console.log("ok test3482");
})().catch((e) => { console.error(e); process.exit(1); });
