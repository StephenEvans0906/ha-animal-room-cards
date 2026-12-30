// test5700: the website's photo-led store look (Dec 30 2026). The three landing pages show each app's v2 store screenshots
// (store/screenshots-v2, store/reptile/screenshots-v2, apps/isopod/store/screenshots-v2) as light, lazy-loaded WebP copies,
// and each app's promo video as a click-to-load poster: nothing loads from YouTube until it's tapped, then the
// privacy-enhanced youtube-nocookie.com player takes its place. The press kits show the v2 sets and open the full-size store
// files (no 1080 × 1920 PNG copies in site/). Every image on these pages has alt text, every web image is under 250 KB.
// Siphon's facts match its listing (prices, quick menus, Add A Job, the iPhone widget names). In a browser at 390 × 844 and
// 1440 × 900: nothing wider than the screen, no script errors, no request to another site before the video is tapped.
const assert = require("assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { JSDOM } = require("jsdom");
const { build } = require("../scripts/site-build.js");

const ROOT = path.join(__dirname, ".."), SITE = path.join(ROOT, "site");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const RAW = "https://raw.githubusercontent.com/StephenEvans0906/ha-animal-room-cards/main/";
const APPS = [
  { name: "Siphon", page: "index.html", press: "press/index.html", img: "img", v2: "store/screenshots-v2", yt: "khixb_noZkQ" },
  { name: "Corkbark", page: "corkbark/index.html", press: "corkbark/press/index.html", img: "corkbark/img", v2: "store/reptile/screenshots-v2", yt: "1pnOAKFzufU" },
  { name: "Leaflitter", page: "leaflitter/index.html", press: "leaflitter/press/index.html", img: "leaflitter/img", v2: "apps/isopod/store/screenshots-v2", yt: "rEh05oxkXyc" },
];
const dom = (f) => new JSDOM(fs.readFileSync(path.join(SITE, f), "utf8")).window.document;
const v2 = (dir) => fs.readdirSync(path.join(ROOT, dir)).filter((x) => /^[1-8]-.*\.png$/.test(x)).sort().map((x) => x.replace(/\.png$/, ""));
const webpSize = (p) => { const b = fs.readFileSync(p); assert.strictEqual(b.toString("ascii", 8, 12), "WEBP", `${p} is WebP`); return b.length; };

// the YouTube ids are the ones the release log records
const rel = read("docs/launch/RELEASES.md");
for (const A of APPS) assert.ok(rel.includes(`${A.name} https://www.youtube.com/watch?v=${A.yt}`), `${A.name}'s video id is the release log's`);

for (const A of APPS) {
  const d = dom(A.page), html = fs.readFileSync(path.join(SITE, A.page), "utf8");
  const shots = v2(A.v2);
  assert.strictEqual(shots.length, 8, `${A.name}: 8 v2 store screenshots`);
  // the carousel is the v2 set, in order, lazy, with sizes and alt text
  const imgs = [...d.querySelectorAll("#screens .track img")];
  assert.deepStrictEqual(imgs.map((i) => i.getAttribute("src")), shots.map((s) => `img/shots/${s}.webp`), `${A.name}: the v2 screenshots, in order`);
  for (const i of imgs) {
    assert.ok(i.getAttribute("loading") === "lazy" && i.getAttribute("width") === "540" && i.getAttribute("height") === "960", `${A.name}: ${i.getAttribute("src")} lazy, 540 × 960`);
    assert.ok((i.getAttribute("alt") || "").length > 40, `${A.name}: ${i.getAttribute("src")} described`);
  }
  // only screenshots of this set in the app's shots folder (the old ones are gone)
  assert.deepStrictEqual(fs.readdirSync(path.join(SITE, A.img, "shots")).sort(), shots.map((s) => `${s}.webp`), `${A.name}: no old screenshots left in site/${A.img}/shots`);
  // the hero is the first v2 shot, loaded first
  const hero = d.querySelector(".hero img.hero-shot");
  assert.ok(hero.getAttribute("src") === `img/shots/${shots[0]}.webp` && hero.getAttribute("fetchpriority") === "high", `${A.name}: hero is ${shots[0]}`);
  // every image: alt, width and height; everything below the hero lazy
  for (const i of d.querySelectorAll("main img")) {
    assert.ok(i.hasAttribute("alt") && i.getAttribute("width") && i.getAttribute("height"), `${A.name}: ${i.getAttribute("src")} has alt and size`);
    if (!i.closest(".hero")) assert.strictEqual(i.getAttribute("loading"), "lazy", `${A.name}: ${i.getAttribute("src")} is lazy`);
  }
  // the video: a hidden section (shown by site.js), a poster button, no player and nothing from YouTube in the page itself
  const sec = d.getElementById("video");
  assert.ok(sec && sec.hasAttribute("hidden") && sec.hasAttribute("data-video-section"), `${A.name}: video section, hidden until site.js runs`);
  const box = sec.querySelector(".video[data-yt]");
  assert.strictEqual(box.getAttribute("data-yt"), A.yt, `${A.name}: video id`);
  const btn = box.querySelector("button.video-play");
  assert.ok(btn && /^Play The \w+ Video$/.test(btn.getAttribute("aria-label")), `${A.name}: a named play button`);
  const poster = btn.querySelector("img");
  assert.ok(poster.getAttribute("src") === "img/video-poster.webp" && poster.getAttribute("loading") === "lazy" && poster.getAttribute("alt").length > 40, `${A.name}: poster`);
  assert.ok(!d.querySelector("iframe") && !/youtube/i.test([...d.querySelectorAll("[src],[href]")].map((e) => e.getAttribute("src") || e.getAttribute("href")).join(" ")), `${A.name}: no player or YouTube address until tapped`);
  assert.ok(/privacy-enhanced mode once you tap it/.test(sec.textContent), `${A.name}: says when YouTube loads`);
  assert.ok(html.indexOf('id="video"') > html.indexOf('id="screens"') && html.indexOf('id="video"') < html.indexOf('id="features"'), `${A.name}: video after the screenshots`);
  // web copies stay light
  for (const f of [...shots.map((s) => `${A.img}/shots/${s}.webp`), `${A.img}/video-poster.webp`]) assert.ok(webpSize(path.join(SITE, f)) < 250 * 1024, `${f} under 250 KB`);
  const og = fs.statSync(path.join(SITE, A.img, "og-image.jpg")).size;
  assert.ok(og < 250 * 1024, `${A.name}: og-image under 250 KB`);

  // press kit: the v2 set, opening the full-size files in the repo; the feature graphic shown as a small WebP
  const pd = dom(A.press);
  const grid = pd.querySelectorAll(".press-grid")[0];
  assert.deepStrictEqual([...grid.querySelectorAll("a")].map((a) => a.getAttribute("href")), shots.map((s) => `${RAW}${A.v2}/${s}.png`), `${A.name} press: v2 downloads`);
  assert.deepStrictEqual([...grid.querySelectorAll("img")].map((i) => i.getAttribute("src")), shots.map((s) => `../img/shots/${s}.webp`), `${A.name} press: v2 thumbnails`);
  const fg = pd.querySelector('.asset img[src^="feature-graphic"]');
  assert.ok(fg.getAttribute("src") === "feature-graphic.webp" && fs.existsSync(path.join(SITE, path.dirname(A.press), "feature-graphic.webp")), `${A.name} press: feature graphic thumbnail`);
  const pressDir = path.join(SITE, path.dirname(A.press));
  assert.ok(!fs.readdirSync(pressDir).some((x) => /^[1-8]-.*\.png$/.test(x)), `${A.name} press: no full-size screenshot copies in site/`);
  const fgPng = fs.readFileSync(path.join(pressDir, "feature-graphic.png")), store = fs.readFileSync(path.join(ROOT, A.v2.replace("screenshots-v2", "feature-graphic-v2.png")));
  assert.deepStrictEqual([fgPng.readUInt32BE(16), fgPng.readUInt32BE(20)], [store.readUInt32BE(16), store.readUInt32BE(20)], `${A.name} press: the v2 feature graphic, full size`);
}
// Siphon's iPhone press set is the v2 iPhone set
{
  const grid = dom("press/index.html").querySelectorAll(".press-grid")[1], shots = fs.readdirSync(path.join(ROOT, "store/ios/screenshots-v2/6.9")).filter((x) => /^[1-8]-/.test(x)).sort();
  assert.deepStrictEqual([...grid.querySelectorAll("a")].map((a) => a.getAttribute("href")), shots.map((s) => `${RAW}store/ios/screenshots-v2/6.9/${s}`), "Siphon press: v2 iPhone downloads");
  for (const s of shots) assert.ok(webpSize(path.join(SITE, "img/shots-iphone", s.replace(".png", ".webp"))) < 250 * 1024, `iPhone ${s} copy under 250 KB`);
}
// real animal photos: light and described
for (const dir of ["corkbark/img/photos", "leaflitter/img/photos"]) for (const f of fs.readdirSync(path.join(SITE, dir))) assert.ok(webpSize(path.join(SITE, dir, f)) < 250 * 1024, `${dir}/${f} under 250 KB`);
// no big images anywhere a page loads them from (press downloads aside)
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const f of walk(SITE).filter((f) => /\.(webp|jpg|jpeg)$/.test(f))) assert.ok(fs.statSync(f).size < 250 * 1024, `${path.relative(SITE, f)} under 250 KB`);

// Siphon's facts are its listing's
{
  const home = dom("index.html"), t = home.body.textContent.replace(/\s+/g, " "), md = read("store/listing.md");
  for (const p of ["$4.99", "$39.99", "$99.99"]) assert.ok(t.includes(p) && md.includes(p), `Siphon price ${p}`);
  assert.ok(/7-day free trial/.test(t) && /Up to 3 active tanks/.test(t), "Siphon trial and free limit");
  assert.ok(t.includes("Quick menus: tap Water Change and pick 10%, 30% or 50%") && md.includes("Quick menus: tap Water Change, pick 10%, 30% or 50%"), "Siphon quick menus");
  assert.ok(t.includes("Add A Job: your own jobs for any tank") && md.includes("Add A Job: your own jobs for any tank"), "Siphon Add A Job");
  assert.ok(!/coming in Update 2/i.test(t), "the guide is out (iPhone 1.0.2, Play 1.0.9 onward), not coming");
  assert.ok(/Due Today, Next Up, Tank and Water Tests widgets/.test(home.getElementById("iphone").textContent) && /configurationDisplayName\("Due Today"\)/.test(read("app/ios/App/Widgets/SiphonWidgets.swift")), "iPhone widget names");
  const press = dom("press/index.html").getElementById("long-text").textContent.trim(), full = md.split("## Full Description (Max 4000)\n")[1].split("\n## ")[0].trim();
  assert.strictEqual(press, full, "Siphon press: the long description is the Play listing's");
}

// in a browser
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { console.log("FAIL: Playwright is not installed (CI installs it)"); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "site-v2-"));
(async () => {
  const browser = await chromium.launch();
  try {
    build(SITE, tmp, { playLive: false });
    for (const A of APPS) for (const [w, h] of [[390, 844], [1440, 900]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      const errs = [], outside = [];
      page.on("pageerror", (e) => errs.push(e.message));
      page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
      await page.route(/^https?:\/\//, (r) => { outside.push(r.request().url()); r.fulfill({ status: 200, contentType: "text/html", body: "<p>stub</p>" }); });
      await page.goto("file://" + path.join(tmp, A.page));
      await page.evaluate(() => Promise.all([...document.images].map((i) => { i.loading = "eager"; return i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }); })));
      const r = await page.evaluate(() => ({
        wide: document.documentElement.scrollWidth > innerWidth + 1,
        broken: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute("src")),
        shown: !document.getElementById("video").hidden,
      }));
      assert.ok(!r.wide, `${A.page} ${w}px: nothing wider than the screen`);
      assert.deepStrictEqual(r.broken, [], `${A.page} ${w}px: every image loads`);
      assert.ok(r.shown, `${A.page} ${w}px: site.js shows the video`);
      // stores.js turns Siphon's App Store button into a link: that is an <a>, not a request
      assert.deepStrictEqual(outside, [], `${A.page} ${w}px: nothing requested from another site before the video is tapped`);
      const btn = page.locator(".video-play"), bb = await btn.boundingBox();
      assert.ok(bb.height >= 44 && bb.width <= w, `${A.page} ${w}px: play button tap target`);
      await btn.click();
      const src = await page.locator(".video iframe").getAttribute("src");
      assert.strictEqual(src, `https://www.youtube-nocookie.com/embed/${A.yt}?autoplay=1&rel=0&playsinline=1`, `${A.page}: the privacy-enhanced player after the tap`);
      assert.ok(outside.length >= 1 && outside.every((u) => u.startsWith("https://www.youtube-nocookie.com/")), `${A.page}: only youtube-nocookie.com after the tap (${outside})`);
      assert.ok(await page.locator(".video iframe").getAttribute("title"), `${A.page}: the player has a title`);
      assert.deepStrictEqual(errs, [], `${A.page} ${w}px: no script errors`);
      await page.close();
    }
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log("test5700 ok");
})().catch((e) => { console.error(e); process.exit(1); });
