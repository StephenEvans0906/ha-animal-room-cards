// test170: the Siphon website (site/) builds, and every internal link and image in the published copy exists.
// Builds both ways (Coming Soon and the live Google Play link) into temp folders and checks every page.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { JSDOM } = require("jsdom");
const { build } = require("../scripts/site-build.js");

const ROOT = path.join(__dirname, "..");
const SITE = path.join(ROOT, "site");
const PREFIX = "/ha-animal-room-cards/"; // GitHub Pages project path (the 404 page uses absolute links)
const BASE = "https://stephenevans0906.github.io" + PREFIX;

function files(dir, rel = "") {
  let out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = path.posix.join(rel, e.name);
    out = e.isDirectory() ? out.concat(files(dir, r)) : out.concat(r);
  }
  return out;
}

// where a link inside page `from` (a path relative to the site root) lands; null for external / mailto / pure anchors
function resolve(from, href) {
  if (!href || /^(mailto:|tel:|data:|javascript:)/i.test(href)) return null;
  if (href.startsWith(BASE)) href = PREFIX + href.slice(BASE.length);
  else if (/^[a-z]+:\/\//i.test(href) || href.startsWith("//")) return null;
  const [p, hash] = href.split("#");
  if (!p) return { file: from, hash };
  let abs;
  if (p.startsWith("/")) {
    assert.ok(p.startsWith(PREFIX), `${from}: absolute link ${href} must start with ${PREFIX}`);
    abs = p.slice(PREFIX.length);
  } else abs = path.posix.normalize(path.posix.join(path.posix.dirname(from), p));
  if (abs === "." || abs === "" || abs.endsWith("/")) abs = path.posix.join(abs, "index.html");
  return { file: abs.replace(/^\.\//, ""), hash };
}

function checkSite(out, live) {
  const all = files(out);
  const set = new Set(all);
  const pages = all.filter((f) => f.endsWith(".html"));
  assert.ok(!set.has("config.json"), "config.json isn't published");
  for (const need of ["index.html", "help/index.html", "press/index.html", "changelog/index.html", "privacy.html", "404.html", "app/index.html", "robots.txt", "sitemap.xml", "favicon.ico"])
    assert.ok(set.has(need), `published site has ${need}`);
  const docs = {};
  for (const f of pages) docs[f] = new JSDOM(fs.readFileSync(path.join(out, f), "utf8")).window.document;
  let links = 0, imgs = 0;
  for (const f of pages) {
    const d = docs[f];
    for (const el of d.querySelectorAll("[href],[src]")) {
      if (el.tagName === "LINK" && /canonical|redirect_uri/.test(el.getAttribute("rel") || "")) continue;
      const attr = el.hasAttribute("src") ? "src" : "href";
      const r = resolve(f, el.getAttribute(attr));
      if (!r) continue;
      links++;
      assert.ok(set.has(r.file), `${f}: ${attr}="${el.getAttribute(attr)}" points to ${r.file}, which doesn't exist`);
      if (r.hash && r.file.endsWith(".html")) {
        const target = docs[r.file];
        assert.ok(target && target.getElementById(r.hash), `${f}: link to #${r.hash} in ${r.file}, no element has that id`);
      }
    }
    for (const img of d.querySelectorAll("img")) {
      imgs++;
      assert.ok(img.hasAttribute("alt"), `${f}: every image has alt text (${img.getAttribute("src")})`);
      if (!f.startsWith("app/")) assert.ok(img.getAttribute("width") && img.getAttribute("height"), `${f}: ${img.getAttribute("src")} has width and height (no layout jump)`);
    }
    // content="..." image urls (Open Graph / Twitter) point at real files
    for (const m of d.querySelectorAll('meta[property="og:image"], meta[name="twitter:image"]')) {
      const r = resolve(f, m.getAttribute("content"));
      assert.ok(r && set.has(r.file), `${f}: ${m.getAttribute("content")} exists`);
    }
    // no leftover Play markers or templates after the build
    const raw = fs.readFileSync(path.join(out, f), "utf8");
    assert.ok(!/<!--\/?play-->|data-play-live/.test(raw), `${f}: Play markers are resolved by the build`);
  }
  assert.ok(links > 100 && imgs > 20, `checked a real number of links (${links}) and images (${imgs})`);
  // every id on a page is unique (anchor links land on one place)
  for (const f of pages) {
    const ids = [...docs[f].querySelectorAll("[id]")].map((e) => e.id);
    assert.strictEqual(new Set(ids).size, ids.length, `${f}: ids are unique`);
  }
  // sitemap: only pages that exist, every public page listed
  const sm = fs.readFileSync(path.join(out, "sitemap.xml"), "utf8");
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 5, "sitemap lists the pages");
  for (const l of locs) { const r = resolve("index.html", l); assert.ok(r && set.has(r.file), `sitemap entry ${l} exists`); }
  for (const pg of ["", "help/", "press/", "changelog/", "privacy.html"]) assert.ok(locs.includes(BASE + pg), `sitemap has ${pg || "home"}`);
  assert.ok(/Sitemap: https:\/\/stephenevans0906\.github\.io\/ha-animal-room-cards\/sitemap\.xml/.test(fs.readFileSync(path.join(out, "robots.txt"), "utf8")), "robots.txt names the sitemap");
  // the Play button: live builds link to the store, Coming Soon builds don't
  const home = fs.readFileSync(path.join(out, "index.html"), "utf8");
  if (live) {
    assert.ok(/<a class="play" href="https:\/\/play\.google\.com\/store\/apps\/details\?id=app\.siphon\.tanks">/.test(home), "live: Get It On Google Play links to the listing");
    assert.ok(!/Coming Soon To/.test(home), "live: no Coming Soon");
  } else {
    assert.ok(/Coming Soon To<\/small><strong>Google Play/.test(home), "default: Coming Soon To Google Play");
    for (const f of pages) assert.ok(!/<a [^>]*href="https:\/\/play\.google\.com/.test(fs.readFileSync(path.join(out, f), "utf8")), `${f}: no store link while the listing isn't public`);
  }
  return { pages: pages.length, links, imgs };
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "siphon-site-"));
try {
  // the committed config keeps Coming Soon until Stephen flips it
  const cfg = JSON.parse(fs.readFileSync(path.join(SITE, "config.json"), "utf8"));
  assert.strictEqual(typeof cfg.playLive, "boolean", "site/config.json has playLive");
  const a = checkSite((build(SITE, path.join(tmp, "soon"), { playLive: false }), path.join(tmp, "soon")), false);
  checkSite((build(SITE, path.join(tmp, "live"), { playLive: true }), path.join(tmp, "live")), true);
  // the build of the committed config works too, and picks what the config says
  const c = build(SITE, path.join(tmp, "cfg"));
  assert.strictEqual(c.playLive, cfg.playLive);
  // a broken link is caught (the checker isn't blind)
  fs.appendFileSync(path.join(tmp, "soon", "help/index.html"), '<a href="../nowhere.html">x</a>');
  assert.throws(() => checkSite(path.join(tmp, "soon"), false), /nowhere\.html/);
  console.log(`test170 ok: ${a.pages} pages, ${a.links} links, ${a.imgs} images`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
