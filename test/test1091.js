// test1091: the One More Tank Studio page (site/studio.html): Siphon, Corkbark and Leaflitter as one family, each a
// card with its icon (alt text, a real file), a pitch, who it's for, store buttons (Siphon: the same Play / App Store
// buttons as the home page, so they flip live with site/config.json and stores.js) or Coming Soon, and its privacy
// policy (Siphon's; the others say it comes before launch). Siphon's own pages keep their URLs and link the studio from
// the footer. In a browser (412×915 and desktop): nothing wider than the screen and every tap target in the page ≥ 44px
// (the app cards' and contact buttons ≥ 48px), in the dark and light themes.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { JSDOM } = require("jsdom");
const { build } = require("../scripts/site-build.js");
const ROOT = path.join(__dirname, "..");
const SITE = path.join(ROOT, "site");
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();

// ---- structure ----
const html = fs.readFileSync(path.join(SITE, "studio.html"), "utf8");
const d = new JSDOM(html).window.document;
assert.strictEqual(sq(d.querySelector("h1").textContent), "One More Tank Studio");
const cards = [...d.querySelectorAll("#apps .app-card")];
assert.deepStrictEqual(cards.map((c) => sq(c.querySelector("h3").textContent)), ["Siphon", "Corkbark", "Leaflitter"], "three apps, Siphon first");
for (const c of cards) {
  const name = sq(c.querySelector("h3").textContent), img = c.querySelector("img.app-icon");
  assert.ok(img && img.getAttribute("alt").includes(name) && img.getAttribute("alt").length > name.length + 10, `${name}: icon with real alt text`);
  assert.ok(fs.existsSync(path.join(SITE, img.getAttribute("src"))), `${name}: icon file exists`);
  assert.ok(sq(c.querySelector(".pitch").textContent).length > 30, `${name}: a pitch`);
  assert.ok(/^Who it's for:/.test(sq(c.querySelector(".who").textContent)), `${name}: who it's for`);
  assert.ok(c.querySelector(".cta-row .play"), `${name}: a store button or Coming Soon`);
}
const [siphon, cork, leaf] = cards;
assert.ok(siphon.querySelector('a[href="privacy.html"]'), "Siphon links its privacy policy");
assert.ok(siphon.querySelector('a[href="./"]'), "Siphon links its site");
assert.ok(siphon.innerHTML.includes("<!--play-->") && siphon.querySelector('[data-store="app-store"]'), "Siphon has the same flip-live store buttons");
assert.ok(/closed testing on Google Play and in review for the App Store/.test(siphon.textContent), "Siphon's status");
for (const c of [cork, leaf]) {
  assert.strictEqual(sq(c.querySelector(".status").textContent), "Coming Soon");
  assert.ok(!c.querySelector('a[href*="play.google"], a[href*="apps.apple"], [data-store]'), "no store links yet");
}
// each room app links its own privacy policy, and the page exists in the site
for (const [c, href] of [[cork, "reptile-privacy.html"], [leaf, "isopod/privacy.html"]]) {
  assert.ok(c.querySelector(`a[href="${href}"]`), `privacy link ${href}`);
  assert.ok(fs.existsSync(path.join(SITE, href)), `privacy page ${href} exists`);
}
// the matched icons are the approved ones (docs/design/icons), Siphon's from store/
for (const n of ["siphon", "corkbark", "leaflitter"]) assert.ok(fs.statSync(path.join(SITE, `assets/studio/${n}-256.png`)).size > 5000, `${n} icon`);
// Siphon's URLs stay where the stores have them, and every Siphon page links the studio from its footer
for (const f of ["index.html", "privacy.html", "terms.html", "help/index.html", "press/index.html", "changelog/index.html", "404.html", "app/index.html"])
  assert.ok(fs.existsSync(path.join(SITE, f)), `${f} still there`);
for (const f of ["index.html", "privacy.html", "terms.html", "help/index.html", "press/index.html", "changelog/index.html", "404.html"]) {
  const foot = new JSDOM(fs.readFileSync(path.join(SITE, f), "utf8")).window.document.querySelector('footer nav[aria-label="Footer"]');
  assert.ok([...foot.querySelectorAll("a")].some((a) => /studio\.html$/.test(a.getAttribute("href")) && sq(a.textContent) === "One More Tank Studio"), `${f}: footer links the studio`);
}
assert.ok(/<link rel="canonical" href="https:\/\/stephenevans0906\.github\.io\/ha-animal-room-cards\/studio\.html">/.test(html));
assert.ok(/studio\.html<\/loc>/.test(fs.readFileSync(path.join(SITE, "sitemap.xml"), "utf8")), "in the sitemap");
// the live Play build turns Siphon's button into the store link here too
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "studio-site-"));
build(SITE, path.join(tmp, "live"), { playLive: true });
assert.ok(/<a class="play" href="https:\/\/play\.google\.com\/store\/apps\/details\?id=app\.siphon\.tanks">/.test(fs.readFileSync(path.join(tmp, "live", "studio.html"), "utf8")), "live: Get It On Google Play");
build(SITE, path.join(tmp, "soon"), { playLive: false });

// ---- in a browser ----
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { console.log("FAIL: Playwright is not installed (CI installs it)"); process.exit(1); }
(async () => {
  const browser = await chromium.launch();
  try {
    for (const [w, h] of [[412, 915], [1280, 900]]) for (const scheme of ["dark", "light"]) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: scheme });
      const errs = []; page.on("pageerror", (e) => errs.push(e.message));
      await page.goto("file://" + path.join(tmp, "soon", "studio.html"));
      await page.waitForTimeout(150);
      const r = await page.evaluate(() => {
        const wide = document.documentElement.scrollWidth > window.innerWidth + 1;
        const small = [];
        for (const el of document.querySelectorAll("main a, main button, header a, header button, footer a")) {
          const b = el.getBoundingClientRect(), cs = getComputedStyle(el);
          if (cs.display === "none" || cs.visibility === "hidden" || !b.width) continue;
          const need = el.closest(".app-card, #contact") ? 48 : 44;
          if (b.height < need - 0.5) small.push(`${el.textContent.trim().slice(0, 30)} ${Math.round(b.height)}px (needs ${need})`);
        }
        const imgs = [...document.querySelectorAll("img")].filter((i) => !i.complete || !i.naturalWidth).map((i) => i.src);
        return { wide, small, imgs };
      });
      assert.ok(!r.wide, `${w}px ${scheme}: nothing wider than the screen`);
      assert.deepStrictEqual(r.small, [], `${w}px ${scheme}: tap targets`);
      assert.deepStrictEqual(r.imgs, [], `${w}px ${scheme}: every image loads`);
      assert.deepStrictEqual(errs, [], `${w}px ${scheme}: no script errors`);
      await page.close();
    }
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log("test1091 ok");
})().catch((e) => { console.error(e); process.exit(1); });
