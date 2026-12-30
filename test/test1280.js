// test1280: the Corkbark and Leaflitter websites (site/corkbark/, site/leaflitter/): a landing page, Help And FAQ and a
// Press Kit each, built like Siphon's pages. Checks: every page's meta tags, one h1 and no skipped heading levels, skip
// link, named navs, Title Case headings and buttons, alt text and sizes on every image, nothing loaded from another site,
// every internal link and image resolves (in the published build), no placeholder text; prices match the Play Console
// products (and Leaflitter's own Pro sheet), free limits match each app's app.config.json, guide counts match the app's
// guide data; the press kit's descriptions are the store listing's (with the guide's current counts); the Google Play
// button is "Coming Soon" and driven by stores.js (data-play-app); studio.html, Siphon's footers and the sitemap link them.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { JSDOM } = require("jsdom");
const { build } = require("../scripts/site-build.js");
const ROOT = path.join(__dirname, "..");
const SITE = path.join(ROOT, "site");
const BASE = "https://stephenevans0906.github.io/ha-animal-room-cards/";
const RAW = "https://raw.githubusercontent.com/StephenEvans0906/ha-animal-room-cards/main/"; // full-size press screenshots, straight from the repo
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

// ---- the facts the pages must match ----
global.window = global;
eval(read("apps/reptile/www/rguide-data.js"));
eval(read("apps/isopod/src/isoguide-data.js"));
const R_N = window.REPTILE_GUIDE.length;
const I_ALL = window.ISOPOD_GUIDE_DATA.length, I_SPR = window.ISOPOD_GUIDE_DATA.filter((e) => e.kind === "springtail").length, I_ISO = I_ALL - I_SPR;
assert.ok(R_N > 100 && I_ALL > 50 && I_SPR > 0, "guide data loaded");
const prices = (file) => {
  const md = read(file), cell = (name) => (md.match(new RegExp(`^\\| ${name} \\|[^\\n]*\\| \\$(\\d+\\.\\d\\d)`, "m")) || [])[1];
  return { month: "$" + cell("Monthly"), year: "$" + cell("Yearly"), lifetime: "$" + cell("Lifetime") };
};
const rcfg = JSON.parse(read("apps/reptile/app.config.json")), icfg = JSON.parse(read("apps/isopod/app.config.json"));
const APPS = {
  corkbark: { name: "Corkbark", pkg: rcfg.appId, free: rcfg.freeAnimalLimit, unit: "animals", price: prices("store/reptile/play-console.md"), privacy: "reptile-privacy.html", listing: "store/reptile/listing.md", shots: "store/reptile/screenshots-v2", icon: "store/reptile/icon-512.png" },
  leaflitter: { name: "Leaflitter", pkg: icfg.appId, free: icfg.freeColonies, unit: "colonies", price: prices("apps/isopod/store/play-console.md"), privacy: "isopod/privacy.html", listing: "apps/isopod/store/listing.md", shots: "apps/isopod/store/screenshots-v2", icon: "apps/isopod/store/icon-512.png" },
};
assert.deepStrictEqual(APPS.corkbark.price, { month: "$3.99", year: "$29.99", lifetime: "$69.99" }, "Corkbark's Play prices");
assert.deepStrictEqual(APPS.leaflitter.price, { month: "$2.99", year: "$19.99", lifetime: "$44.99" }, "Leaflitter's Play prices");
// Leaflitter's own Pro sheet shows prices as fallbacks: the site agrees with it too
const isoPlans = read("apps/isopod/src/isoapp.js");
for (const [k, v] of Object.entries(APPS.leaflitter.price)) assert.ok(isoPlans.includes(`"${v} `), `Leaflitter's Pro sheet has ${k} ${v}`);
assert.strictEqual(APPS.corkbark.free, 5); assert.strictEqual(APPS.leaflitter.free, 5); // (3 → 5, Stephen Dec 30 2026)

const PAGES = (slug) => [`${slug}/index.html`, `${slug}/help/index.html`, `${slug}/press/index.html`];
const listingText = (file) => { const md = read(file), b = (h) => md.split(`## ${h}`)[1].split("\n---\n")[1].trim(); return { short: b("Short Description"), long: b("Full Description") }; };

for (const [slug, A] of Object.entries(APPS)) {
  for (const f of PAGES(slug)) {
    const html = fs.readFileSync(path.join(SITE, f), "utf8");
    const d = new JSDOM(html).window.document;
    const meta = (sel) => { const m = d.querySelector(sel); return m && m.getAttribute("content"); };
    // meta (as test172 for Siphon's pages)
    assert.strictEqual(d.documentElement.getAttribute("lang"), "en", `${f}: lang`);
    assert.ok(d.documentElement.classList.contains(`theme-${slug}`), `${f}: the app's theme`);
    assert.ok(d.title.includes(A.name), `${f}: title names the app`);
    const desc = meta('meta[name="description"]');
    assert.ok(desc && desc.length >= 20 && desc.length <= 170, `${f}: description 20-170 chars (${desc && desc.length})`);
    for (const p of ["og:title", "og:description", "og:image", "og:url", "og:type"]) assert.ok(meta(`meta[property="${p}"]`), `${f}: ${p}`);
    assert.strictEqual(meta('meta[name="twitter:card"]'), "summary_large_image", `${f}: twitter card`);
    const og = meta('meta[property="og:image"]');
    assert.ok(og.startsWith(BASE) && fs.existsSync(path.join(SITE, og.slice(BASE.length))), `${f}: og:image exists`);
    assert.strictEqual(d.querySelector('link[rel="canonical"]').getAttribute("href"), BASE + f.replace(/index\.html$/, ""), `${f}: canonical`);
    assert.ok(d.querySelector('link[rel="icon"]') && d.querySelector('link[rel="apple-touch-icon"]'), `${f}: favicon`);
    // structure
    assert.strictEqual(d.querySelectorAll("h1").length, 1, `${f}: one h1`);
    let last = 1;
    for (const h of d.querySelectorAll("main h1, main h2, main h3, main h4")) { const n = +h.tagName[1]; assert.ok(n <= last + 1, `${f}: "${sq(h.textContent)}" skips a level`); last = n; }
    assert.ok(d.querySelector('a.skip[href="#main"]') && d.getElementById("main"), `${f}: skip link`);
    assert.ok(d.querySelector("header nav[aria-label]") && d.querySelector("footer nav[aria-label]"), `${f}: named navs`);
    for (const b of d.querySelectorAll("button")) assert.ok(sq(b.getAttribute("aria-label") || b.textContent), `${f}: button has a name`);
    for (const a of d.querySelectorAll("a")) assert.ok(sq(a.getAttribute("aria-label") || a.textContent) || a.querySelector("img[alt]:not([alt=''])"), `${f}: link has a name`);
    for (const img of d.querySelectorAll("img")) {
      assert.ok(img.hasAttribute("alt") && img.getAttribute("width") && img.getAttribute("height"), `${f}: ${img.getAttribute("src")} has alt, width and height`);
      if (img.getAttribute("alt") === "") assert.ok(!img.closest("a") || sq(img.closest("a").textContent), `${f}: a link's only image has alt text`);
      else assert.ok(img.getAttribute("alt").length > 12, `${f}: real alt text (${img.getAttribute("alt")})`);
      assert.ok(fs.existsSync(path.join(SITE, path.posix.join(path.posix.dirname(f), img.getAttribute("src")))), `${f}: ${img.getAttribute("src")} exists`);
    }
    // ids unique
    const ids = [...d.querySelectorAll("[id]")].map((e) => e.id);
    assert.strictEqual(new Set(ids).size, ids.length, `${f}: ids are unique`);
    // nothing from another site
    for (const el of d.querySelectorAll("script[src], img[src], link[rel='stylesheet'], link[rel='preload'], link[rel='preconnect']")) assert.ok(!/^(https?:)?\/\//.test(el.getAttribute("src") || el.getAttribute("href")), `${f}: self-hosted`);
    assert.ok(!d.querySelector("iframe") && !/google-analytics|googletagmanager|gtag\(|plausible|matomo|facebook\.net|hotjar|fonts\.googleapis|@import/i.test(html), `${f}: no trackers or web fonts`);
    // no placeholder text, no Siphon leftovers
    assert.ok(!/lorem|ipsum|\bTODO\b|\bTBD\b|FIXME|XXX|placeholder text/i.test(html), `${f}: no placeholder text`);
    const words = d.body.textContent + [...d.querySelectorAll("[alt]")].map((e) => " " + e.getAttribute("alt")).join("");
    assert.ok(!/\b(tank|aquarium|water change)s?\b/i.test(words.replace(/One More Tank Studio|Siphon for fish keepers/g, "")), `${f}: no fish-app wording (${(words.match(/.{0,30}\b(tank|aquarium)s?\b.{0,20}/i) || [""])[0]})`);
    assert.ok(!/\btick/i.test(words), `${f}: no "tick" wording`);
    assert.ok(!/iPhone|App Store/.test(words), `${f}: no iPhone claims (the apps aren't on the App Store yet)`);
    // Title Case (AGENTS.md)
    for (const el of d.querySelectorAll("h1, h2, h3, summary, .nav a, .site-foot nav a, button, .btn, thead th, .eyebrow, .trust li, .plan h3, .promise h3")) {
      if (el.closest(".copy-block")) continue;
      const text = sq(el.getAttribute("aria-label") && !sq(el.textContent) ? el.getAttribute("aria-label") : el.textContent).replace(/\S+@\S+/g, "");
      for (const w of text.split(/[\s/(–-]+/)) if (/^[a-z]/.test(w)) assert.fail(`${f}: "${text}" isn't Title Case ("${w}")`);
    }
    // header and footer: the app's pages, its privacy policy, the studio and the other apps
    const up = "../".repeat(f.split("/").length - 1);
    for (const href of [`${up}${slug}/`, `${up}${slug}/help/`, `${up}${slug}/press/`, `${up}${A.privacy}`]) {
      assert.ok(d.querySelector(`header nav a[href="${href}"]`), `${f}: header links ${href}`);
      assert.ok(d.querySelector(`footer nav a[href="${href}"]`), `${f}: footer links ${href}`);
    }
    for (const href of [`${up}studio.html`, `${up}./`]) assert.ok(d.querySelector(`footer nav a[href="${href}"]`), `${f}: footer links ${href}`);
    assert.ok(d.querySelectorAll("header nav a[aria-current='page']").length <= 1, `${f}: one current page`);
    assert.ok(d.querySelector(`script[src="${up}assets/stores.js"]`) && d.querySelector(`script[src="${up}assets/site.js"]`), `${f}: site.js and stores.js`);
    // prices anywhere on the page are this app's
    for (const m of d.body.textContent.matchAll(/\$\d+\.\d\d/g)) assert.ok(Object.values(A.price).includes(m[0]), `${f}: ${m[0]} is one of ${A.name}'s prices`);
    for (const el of d.querySelectorAll("[data-price]")) assert.strictEqual(sq(el.textContent).split(" ")[0], A.price[el.getAttribute("data-price")], `${f}: ${el.getAttribute("data-price")} price`);
    // the Play button: Coming Soon, swapped by stores.js, never a Play link in the HTML until it's live
    for (const p of d.querySelectorAll("[data-play-app]")) {
      assert.strictEqual(p.getAttribute("data-play-app"), slug, `${f}: its own app's button`);
      assert.ok(p.matches("span.play.soon") && /^Coming Soon To ?Google Play$/.test(sq(p.textContent)), `${f}: Coming Soon To Google Play`);
    }
    assert.ok(!/play\.google\.com|apps\.apple\.com/.test(html), `${f}: no store links yet`);
  }

  // ---- landing page ----
  const ld = new JSDOM(fs.readFileSync(path.join(SITE, slug, "index.html"), "utf8")).window.document;
  const ltext = sq(ld.body.textContent);
  assert.strictEqual(ld.querySelectorAll("[data-play-app]").length, 2, `${slug}: Play button in the hero and at the end`);
  assert.ok(ld.querySelector(".hero img.hero-icon").getAttribute("alt").startsWith(`${A.name} app icon`), `${slug}: hero icon`);
  const feats = ld.querySelectorAll("#features .feature");
  assert.ok(feats.length >= 3 && feats.length <= 6, `${slug}: 3-6 feature sections (${feats.length})`);
  const shots = fs.readdirSync(path.join(ROOT, A.shots)).filter((x) => /^[1-8]-.*\.png$/.test(x)).map((x) => x.replace(/\.png$/, "")).sort();
  assert.deepStrictEqual([...ld.querySelectorAll("#screens .track img")].map((i) => i.getAttribute("src")), shots.map((s) => `img/shots/${s}.webp`), `${slug}: every store screenshot, in order`);
  for (const fig of ld.querySelectorAll("#screens figure")) assert.ok(fig.querySelector("img").getAttribute("alt").startsWith(sq(fig.querySelector("figcaption").textContent) + ": "), `${slug}: alt text starts with the caption`);
  // pricing: free limit and all three prices, the trial, renewal
  const pricing = sq(ld.getElementById("pricing").textContent);
  assert.ok(pricing.includes(`up to ${A.free} active ${A.unit}`) && ld.querySelector("#pricing tbody td").textContent === `Up to ${A.free}`, `${slug}: free limit ${A.free}`);
  for (const v of Object.values(A.price)) assert.ok(pricing.includes(v), `${slug}: price ${v}`);
  assert.ok(/7-day free trial for new subscribers/.test(pricing) && /Subscriptions renew until you cancel, anytime in Google Play/.test(pricing), `${slug}: trial and renewal`);
  assert.ok(ld.querySelector(`#privacy a[href="../${A.privacy}"]`), `${slug}: privacy policy link`);
  // guide counts are the app's
  if (slug === "corkbark") {
    assert.ok(ltext.includes(`Care Guide For ${R_N} Species`) && ld.querySelector("meta[name=description]").content.includes(`${R_N} species`), `Corkbark: ${R_N} species`);
  } else {
    assert.ok(ltext.includes(`Care Guide For ${I_ALL} Species, Morphs And Springtails`) && ltext.includes(`${I_ISO} isopod species and morphs`) && ltext.includes(`plus ${I_SPR} springtail cultures`), `Leaflitter: ${I_ALL} = ${I_ISO} + ${I_SPR}`);
  }
  for (const m of ltext.matchAll(/(\d+) (?:species|commonly kept|isopod species)/g)) assert.ok([R_N, I_ALL, I_ISO].includes(+m[1]), `${slug}: count ${m[0]} matches the guide data`);

  // ---- help ----
  const hd = new JSDOM(fs.readFileSync(path.join(SITE, slug, "help/index.html"), "utf8")).window.document;
  const qs = [...hd.querySelectorAll("details.faq")];
  assert.ok(qs.length >= 8, `${slug}: FAQ has questions (${qs.length})`);
  for (const q of qs) { assert.ok(/\?$/.test(sq(q.querySelector("summary").textContent)), `${slug}: question ends with ?`); assert.ok(sq(q.querySelector("div").textContent).length > 30, `${slug}: answered`); }
  const htext = sq(hd.body.textContent);
  for (const v of Object.values(A.price)) assert.ok(htext.includes(v), `${slug} help: price ${v}`);
  assert.ok(htext.includes(`up to ${A.free} active ${A.unit}`), `${slug} help: free limit`);
  assert.ok(hd.querySelector('a[href^="mailto:siphon.app.help@gmail.com"]'), `${slug} help: contact`);

  // ---- press ----
  const pd = new JSDOM(fs.readFileSync(path.join(SITE, slug, "press/index.html"), "utf8")).window.document;
  const L = listingText(A.listing);
  const norm = (s) => s.replace(/\b\d{1,4}\b/g, "N"); // (counts aside: any count)
  const pShort = pd.getElementById("short-text").textContent, pLong = pd.getElementById("long-text").textContent;
  assert.strictEqual(norm(pShort), norm(L.short), `${slug} press: short description is the listing's`);
  assert.strictEqual(norm(pLong), norm(L.long), `${slug} press: long description is the listing's (counts aside)`);
  assert.ok(pLong.includes(slug === "corkbark" ? `${R_N} Species` : `${I_ISO} Species And Morphs`) && !/\b(144|82)\b/.test(pLong), `${slug} press: the guide's current count`);
  for (const v of Object.values(A.price)) assert.ok(pLong.includes(v) && sq(pd.querySelector(".facts").textContent).includes(v), `${slug} press: price ${v}`);
  assert.ok(sq(pd.querySelector(".facts").textContent).includes(A.pkg), `${slug} press: package`);
  assert.ok(pd.querySelector(`[data-play-text="${slug}"]`), `${slug} press: Play text driven by stores.js`);
  for (const [href, from] of [["icon-512.png", A.icon], ["feature-graphic.png", A.icon.replace("icon-512", "feature-graphic")]]) {
    assert.ok(pd.querySelector(`a[href="${href}"][download]`), `${slug} press: download ${href}`);
    const size = (p) => { const b = fs.readFileSync(p); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
    assert.deepStrictEqual(size(path.join(SITE, slug, "press", href)), size(path.join(ROOT, from)), `${slug} press: ${href} is full size`);
  }
  const links = [...pd.querySelectorAll(".press-grid a")].map((a) => a.getAttribute("href"));
  // the full-size PNGs aren't copied into the site (it stays light): each opens the store file in the repo, as Siphon's iPhone set does
  assert.deepStrictEqual(links, shots.map((s) => `${RAW}${A.shots}/${s}.png`), `${slug} press: every screenshot to download`);
  for (const s of shots) {
    const b = fs.readFileSync(path.join(ROOT, A.shots, `${s}.png`));
    assert.deepStrictEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [1080, 1920], `${slug} press: ${s}.png is the full 1080 × 1920`);
  }
}

// ---- linked from the studio, Siphon's footers and the sitemap ----
const studio = new JSDOM(fs.readFileSync(path.join(SITE, "studio.html"), "utf8")).window.document;
for (const slug of Object.keys(APPS)) {
  assert.ok(studio.querySelector(`#apps .app-card a[href="${slug}/"]`) && studio.querySelector(`footer nav a[href="${slug}/"]`), `studio links ${slug}`);
}
for (const [f, pre] of [["index.html", ""], ["help/index.html", "../"], ["press/index.html", "../"], ["changelog/index.html", "../"], ["privacy.html", ""], ["terms.html", ""], ["404.html", "/ha-animal-room-cards/"]]) {
  const foot = new JSDOM(fs.readFileSync(path.join(SITE, f), "utf8")).window.document.querySelector('footer nav[aria-label="Footer"]');
  for (const [slug, A] of Object.entries(APPS)) assert.ok([...foot.querySelectorAll("a")].some((a) => a.getAttribute("href") === `${pre}${slug}/` && sq(a.textContent) === A.name), `Siphon's ${f} footer links ${A.name}`);
}
const sm = fs.readFileSync(path.join(SITE, "sitemap.xml"), "utf8");
for (const slug of Object.keys(APPS)) for (const p of ["", "help/", "press/"]) assert.ok(sm.includes(`<loc>${BASE}${slug}/${p}</loc>`), `sitemap has ${slug}/${p}`);

// ---- in the published build: every link and image inside these pages resolves ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "roomapps-site-"));
try {
  build(SITE, tmp, { playLive: false });
  let n = 0;
  for (const slug of Object.keys(APPS)) for (const f of PAGES(slug)) {
    const d = new JSDOM(fs.readFileSync(path.join(tmp, f), "utf8")).window.document;
    for (const el of d.querySelectorAll("[href],[src]")) {
      if (el.tagName === "LINK" && el.getAttribute("rel") === "canonical") continue;
      let href = el.getAttribute(el.hasAttribute("src") ? "src" : "href");
      if (href.startsWith(RAW)) { assert.ok(el.tagName === "A" && fs.existsSync(path.join(ROOT, href.slice(RAW.length))), `${f}: ${href} is a repo file`); continue; }
      if (/^(mailto:|https?:)/.test(href)) { assert.ok(/^mailto:siphon\.app\.help@gmail\.com$/.test(href), `${f}: no outside links (${href})`); continue; }
      const [p, hash] = href.split("#");
      let abs = p ? path.posix.normalize(path.posix.join(path.posix.dirname(f), p)) : f;
      if (abs.endsWith("/") || abs === ".") abs = path.posix.join(abs, "index.html");
      assert.ok(fs.existsSync(path.join(tmp, abs)), `${f}: ${href} → ${abs} exists`);
      if (hash) assert.ok(new JSDOM(fs.readFileSync(path.join(tmp, abs), "utf8")).window.document.getElementById(hash), `${f}: #${hash} exists in ${abs}`);
      n++;
    }
  }
  assert.ok(n > 150, `checked a real number of links (${n})`);
  console.log(`test1280 ok: ${n} links; Corkbark ${R_N} species, Leaflitter ${I_ISO} + ${I_SPR} springtails`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
