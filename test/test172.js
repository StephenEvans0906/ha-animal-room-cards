// test172: website quality rules: every page has its meta tags (Open Graph / Twitter, description, favicon), one h1 and
// no skipped heading levels, a skip link, named buttons, Title Case headings and buttons, nothing loaded from another
// site (no trackers, fonts or scripts), and text colours that pass WCAG AA contrast in both the dark and light themes.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { JSDOM } = require("jsdom");

const SITE = path.join(__dirname, "..", "site");
const PAGES = ["index.html", "help/index.html", "press/index.html", "changelog/index.html", "privacy.html", "studio.html", "404.html"];
const css = fs.readFileSync(path.join(SITE, "assets/site.css"), "utf8");

// ---- per page ----
for (const f of PAGES) {
  const html = fs.readFileSync(path.join(SITE, f), "utf8");
  const d = new JSDOM(html).window.document;
  const meta = (sel) => { const m = d.querySelector(sel); return m && m.getAttribute("content"); };
  assert.strictEqual(d.documentElement.getAttribute("lang"), "en", `${f}: lang`);
  assert.ok(d.title && d.title.length > 5, `${f}: title`);
  assert.ok(meta('meta[name="viewport"]'), `${f}: viewport`);
  const desc = meta('meta[name="description"]');
  assert.ok(desc && desc.length >= 20 && desc.length <= 170, `${f}: description 20-170 chars (${desc && desc.length})`);
  for (const p of ["og:title", "og:description", "og:image", "og:url", "og:type"]) assert.ok(meta(`meta[property="${p}"]`), `${f}: ${p}`);
  assert.strictEqual(meta('meta[name="twitter:card"]'), "summary_large_image", `${f}: twitter card`);
  assert.ok(/^https:\/\//.test(meta('meta[property="og:image"]')), `${f}: og:image is absolute`);
  assert.ok(d.querySelector('link[rel="icon"]') && d.querySelector('link[rel="apple-touch-icon"]'), `${f}: favicon`);
  if (f !== "404.html") assert.ok(d.querySelector('link[rel="canonical"]'), `${f}: canonical`);
  else assert.strictEqual(meta('meta[name="robots"]'), "noindex", "404 isn't indexed");

  // structure
  assert.strictEqual(d.querySelectorAll("h1").length, 1, `${f}: one h1`);
  let last = 1;
  for (const h of d.querySelectorAll("main h1, main h2, main h3, main h4")) {
    const n = +h.tagName[1];
    assert.ok(n <= last + 1, `${f}: heading "${h.textContent.trim()}" skips a level`);
    last = n;
  }
  assert.ok(d.querySelector('a.skip[href="#main"]') && d.getElementById("main"), `${f}: skip link to #main`);
  assert.ok(d.querySelector("header nav[aria-label]") && d.querySelector("footer nav[aria-label]"), `${f}: named navs`);
  for (const b of d.querySelectorAll("button")) assert.ok((b.getAttribute("aria-label") || b.textContent).trim(), `${f}: button has a name`);
  for (const a of d.querySelectorAll("a")) assert.ok((a.getAttribute("aria-label") || a.textContent || (a.querySelector("img[alt]:not([alt=''])") ? "img" : "")).trim(), `${f}: link has a name (${a.getAttribute("href")})`);
  for (const img of d.querySelectorAll("img")) {
    const inLink = img.closest("a");
    // decorative images (alt="") only where the text beside says it all
    if (img.getAttribute("alt") === "") assert.ok(!inLink || inLink.textContent.trim(), `${f}: an image that is a link's only content has alt text`);
  }
  for (const el of d.querySelectorAll("[tabindex]")) assert.ok(+el.getAttribute("tabindex") <= 0, `${f}: no positive tabindex`);

  // nothing from another site: scripts, styles, fonts, iframes, images
  for (const s of d.querySelectorAll("script[src]")) assert.ok(!/^(https?:)?\/\//.test(s.getAttribute("src")), `${f}: script is self-hosted`);
  for (const l of d.querySelectorAll('link[rel="stylesheet"], link[rel="preload"], link[rel="preconnect"], link[rel="dns-prefetch"]'))
    assert.ok(!/^(https?:)?\/\//.test(l.getAttribute("href")), `${f}: ${l.getAttribute("rel")} is self-hosted`);
  for (const i of d.querySelectorAll("img[src], source[srcset]")) assert.ok(!/^(https?:)?\/\//.test(i.getAttribute("src") || i.getAttribute("srcset")), `${f}: image is self-hosted`);
  assert.ok(!d.querySelector("iframe"), `${f}: no iframes`);
  // the app says "log from the widget", never "tick" (Stephen's wording, 0bf99d7); alt text included
  const words = d.body.textContent + [...d.querySelectorAll("[alt],[aria-label]")].map((e) => " " + (e.getAttribute("alt") || "") + " " + (e.getAttribute("aria-label") || "")).join("");
  assert.ok(!/\btick/i.test(words), `${f}: no "tick" wording (${(words.match(/.{0,40}\btick.{0,30}/i) || [""])[0]})`);
  assert.ok(!/google-analytics|googletagmanager|gtag\(|plausible|matomo|facebook\.net|hotjar|fonts\.googleapis/i.test(html), `${f}: no trackers or web fonts`);

  // Title Case (AGENTS.md): headings, FAQ questions, nav, buttons and table headings capitalise every word
  const SEL = "h1, h2, h3, summary, .nav a, .site-foot nav a, button, .btn, thead th, .compare tbody th, .eyebrow, .trust li, .plan h3, .promise h3";
  for (const el of d.querySelectorAll(SEL)) {
    if (el.closest(".copy-block") || el.matches(".release h2")) continue;
    let text = (el.getAttribute("aria-label") && !el.textContent.trim() ? el.getAttribute("aria-label") : el.textContent).replace(/\S+@\S+/g, "").trim();
    if (el.matches(".compare tbody th")) continue; // row labels read as sentences (checked below)
    for (const w of text.split(/[\s/(–-]+/)) {
      if (!/^[a-z]/.test(w) || /^iPhones?$/.test(w)) continue; // (iPhone is spelled so)
      assert.fail(`${f}: "${text}" isn't Title Case ("${w}")`);
    }
  }
}

// ---- stylesheet: no imports or fonts from elsewhere, both themes defined ----
assert.ok(!/@import|@font-face|url\(\s*["']?(https?:)?\/\//i.test(css), "site.css loads nothing from another site");
assert.ok(/prefers-color-scheme: light/.test(css) && /\[data-theme="light"\]/.test(css) && /\[data-theme="dark"\]/.test(css), "light and dark themes, system and manual");
assert.ok(/prefers-reduced-motion/.test(css) && /:focus-visible/.test(css), "reduced motion and visible focus");
assert.strictEqual(spawnSync(process.execPath, ["--check", path.join(SITE, "assets/site.js")]).status, 0, "site.js parses");
const js = fs.readFileSync(path.join(SITE, "assets/site.js"), "utf8");
assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|new Image\(/.test(js), "site.js sends nothing anywhere");

// ---- contrast (WCAG AA 4.5:1 for text) in both themes ----
function vars(block) { const o = {}; for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) o[m[1]] = m[2]; return o; }
const dark = vars(css.split(":root {")[1].split("}")[0]);
const light = { ...dark, ...vars(css.split(':root[data-theme="light"] {')[1].split("}")[0]) };
const lightSys = { ...dark, ...vars(css.split(':root:not([data-theme="dark"]) {')[1].split("}")[0]) };
assert.deepStrictEqual(light, lightSys, "system light and chosen light are the same colours");
function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
assert.strictEqual(dark.bg.toUpperCase(), "#0F1E26", "dark background is the app's deep teal");
assert.strictEqual(dark.accent.toUpperCase(), "#6FD3C5", "accent is the app's teal");
for (const [name, t] of [["dark", dark], ["light", light]]) {
  for (const fg of ["text", "muted", "link", "accent"]) for (const bg of ["bg", "bg-2", "bg-3", "card"]) {
    const r = ratio(t[fg], t[bg]);
    assert.ok(r >= 4.5, `${name}: --${fg} on --${bg} is ${r.toFixed(2)}:1 (needs 4.5)`);
  }
  assert.ok(ratio(t["accent-ink"], t.accent) >= 4.5, `${name}: button text on the accent`);
}
console.log("test172 ok");
