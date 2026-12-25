// test1281: the Corkbark and Leaflitter websites look right and read well.
// - Contrast: each app's colors (:root.theme-corkbark / :root.theme-leaflitter in site/assets/site.css) pass WCAG AA
//   (4.5:1) for text, muted text, links and the accent on every background, and button text on the accent. The
//   backgrounds are the apps' own (#06140a / #140b06) and the accents too (#f0a344 / #b9eaa0, from app.config.json).
// - In a browser at 320, 412 and 1280px wide, for every page: nothing wider than the screen, every image loads, no
//   script errors, every tap target at least 44px tall, and the page really uses the app's colors (not Siphon's, even
//   when the phone prefers light).
// - stores.js: with no Play link set, the button stays "Coming Soon To Google Play"; with the app's own listing link
//   it becomes "Get It On Google Play" (and the press kit's line links there); another app's link is ignored.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { build } = require("../scripts/site-build.js");
const ROOT = path.join(__dirname, "..");
const SITE = path.join(ROOT, "site");
const css = fs.readFileSync(path.join(SITE, "assets/site.css"), "utf8");

function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const vars = (sel) => {
  const block = css.split(`${sel} {`)[1];
  assert.ok(block, `site.css has ${sel}`);
  const o = {}; for (const m of block.split("}")[0].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) o[m[1]] = m[2].toLowerCase(); return o;
};
const rcfg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));
const icfg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/isopod/app.config.json"), "utf8"));
const THEMES = { corkbark: vars(":root.theme-corkbark"), leaflitter: vars(":root.theme-leaflitter") };
assert.strictEqual(THEMES.corkbark.bg, rcfg.background.toLowerCase(), "Corkbark: the app's background");
assert.strictEqual(THEMES.corkbark.accent, rcfg.accent.toLowerCase(), "Corkbark: the app's orange");
assert.strictEqual(THEMES.corkbark["bg-3"], "#1f4a2a", "Corkbark: the deep green");
assert.strictEqual(THEMES.leaflitter.bg, icfg.colors.bg.toLowerCase(), "Leaflitter: the app's background");
assert.strictEqual(THEMES.leaflitter.accent, icfg.colors.leaf.toLowerCase(), "Leaflitter: the app's leaf green");
assert.strictEqual(THEMES.leaflitter["bg-3"], "#4a3020", "Leaflitter: the bark brown");
for (const [name, t] of Object.entries(THEMES)) {
  for (const fg of ["text", "muted", "link", "accent"]) for (const bg of ["bg", "bg-2", "bg-3", "card"]) {
    const r = ratio(t[fg], t[bg]);
    assert.ok(r >= 4.5, `${name}: --${fg} on --${bg} is ${r.toFixed(2)}:1 (needs 4.5)`);
  }
  assert.ok(ratio(t["accent-ink"], t.accent) >= 4.5, `${name}: button text on the accent`);
}
// the app themes come after the light theme in the stylesheet, so a phone that prefers light still gets them
assert.ok(css.indexOf(":root.theme-corkbark {") > css.lastIndexOf(':root[data-theme="light"] {'), "app themes come last");

const PAGES = ["corkbark/index.html", "corkbark/help/index.html", "corkbark/press/index.html", "leaflitter/index.html", "leaflitter/help/index.html", "leaflitter/press/index.html"];
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { console.log("FAIL: Playwright is not installed (CI installs it)"); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "roomapps-look-"));
const hex = (rgb) => "#" + rgb.match(/\d+/g).slice(0, 3).map((n) => (+n).toString(16).padStart(2, "0")).join("");
(async () => {
  const browser = await chromium.launch();
  try {
    build(SITE, path.join(tmp, "soon"), { playLive: false });
    for (const f of PAGES) for (const w of [320, 412, 1280]) {
      const slug = f.split("/")[0];
      const page = await browser.newPage({ viewport: { width: w, height: 900 }, colorScheme: w === 412 ? "light" : "dark" });
      const errs = []; page.on("pageerror", (e) => errs.push(e.message));
      await page.goto("file://" + path.join(tmp, "soon", f));
      await page.evaluate(() => Promise.all([...document.images].map((i) => { i.loading = "eager"; return i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }); })));
      const r = await page.evaluate(() => {
        const small = [];
        for (const el of document.querySelectorAll("main a, main button, header a, footer a")) {
          const b = el.getBoundingClientRect(), cs = getComputedStyle(el);
          if (cs.display === "none" || cs.visibility === "hidden" || !b.width) continue;
          if (el.closest("p, li, dd, details > div") && !el.matches(".btn, .more-link, .play")) continue; // links inside a sentence
          if (b.height < 43.5) small.push(`${el.textContent.trim().slice(0, 30)} ${Math.round(b.height)}px`);
        }
        return {
          wide: document.documentElement.scrollWidth - window.innerWidth,
          imgs: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src),
          small, bg: getComputedStyle(document.body).backgroundColor, accent: getComputedStyle(document.querySelector(".nav a[aria-current], .nav a")).color,
          play: [...document.querySelectorAll("[data-play-app]")].map((e) => e.textContent.replace(/\s+/g, " ").trim()),
        };
      });
      assert.ok(r.wide <= 1, `${f} ${w}px: nothing wider than the screen (${r.wide}px over)`);
      assert.deepStrictEqual(r.imgs, [], `${f} ${w}px: every image loads`);
      assert.deepStrictEqual(r.small, [], `${f} ${w}px: tap targets at least 44px`);
      assert.deepStrictEqual(errs, [], `${f} ${w}px: no script errors`);
      assert.strictEqual(hex(r.bg), THEMES[slug].bg, `${f} ${w}px: the app's background${w === 412 ? " (phone prefers light)" : ""}`);
      if (f.endsWith(`${slug}/index.html`)) assert.ok(r.play.length === 2 && r.play.every((t) => /Coming Soon To ?Google Play/.test(t)), `${f}: Coming Soon`);
      await page.close();
    }

    // stores.js: drop a Play link in and the buttons flip; a wrong app's link is ignored
    const js = fs.readFileSync(path.join(SITE, "assets/stores.js"), "utf8");
    assert.ok(/corkbark: "",/.test(js) && /leaflitter: ""/.test(js), "no Play links yet in stores.js");
    const LIVE = { corkbark: "https://play.google.com/store/apps/details?id=app.onemoretank.reptiles", leaflitter: "https://play.google.com/store/apps/details?id=app.onemoretank.isopods" };
    const live = path.join(tmp, "live");
    build(SITE, live, { playLive: false });
    fs.writeFileSync(path.join(live, "assets/stores.js"), js.replace('corkbark: "",', `corkbark: "${LIVE.corkbark}",`).replace('leaflitter: ""', `leaflitter: "${LIVE.leaflitter.replace("isopods", "reptiles")}"`));
    for (const [f, want] of [["corkbark/index.html", LIVE.corkbark], ["corkbark/press/index.html", LIVE.corkbark], ["leaflitter/index.html", null], ["index.html", null]]) {
      const page = await browser.newPage({ viewport: { width: 412, height: 900 } });
      const errs = []; page.on("pageerror", (e) => errs.push(e.message));
      await page.goto("file://" + path.join(live, f)); await page.waitForTimeout(100);
      const r = await page.evaluate(() => ({ links: [...document.querySelectorAll('a[href*="play.google.com"]')].map((a) => [a.href, a.textContent.replace(/\s+/g, " ").trim()]), soon: document.querySelectorAll("[data-play-app], [data-play-text]").length }));
      assert.deepStrictEqual(errs, [], `${f}: no script errors with a Play link set`);
      if (want) {
        assert.ok(r.links.length >= (f.includes("press") ? 1 : 2) && r.links.every(([h]) => h === want), `${f}: links to its own listing`);
        if (!f.includes("press")) assert.ok(r.links.every(([, t]) => /Get It On ?Google Play/.test(t)) && r.soon === 0, `${f}: Get It On Google Play`);
        else assert.ok(r.links.some(([, t]) => t === "on Google Play") && r.soon === 0, `${f}: the press line links the listing`);
      } else assert.deepStrictEqual(r.links, [], `${f}: no Play link (another app's link, or Siphon's page)`);
      await page.close();
    }
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log("test1281 ok");
})().catch((e) => { console.error(e); process.exit(1); });
