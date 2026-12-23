// Play review wiring (test421): the native plugin (Play In-App Review, com.google.android.play:review) is in the gradle
// dependencies and registered; only Play builds (play.yml stamps store "play") can ask, GitHub test APKs (apk.yml) and the
// Home Assistant dashboard never; no "Rate us?" question anywhere; Settings → About "Rate Siphon On Google Play" opens the
// listing (market:// in the plugin, https otherwise) and never calls the review card.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const tank = (id, name, x = {}) => rec(name, { id, name, group: "Fish", ...x });
const DAY = 86400000;
const NOW = "2026-12-20T15:00:00";
const T0 = new Date(NOW).getTime();

async function boot({ log = [], build = { number: 9, commit: "abcdef1234", date: "2026-12-20", store: "play", proForAll: true }, review = { first: T0 - 30 * DAY, days: 8, lastDay: "2026-12-19", asks: [] }, install = T0 - 30 * DAY, plugin = true, problems = null } = {}) {
  const files = { "fishroom/tanks.json": J([tank("t1", "Planted 29", { wcDays: 7 })]), "fishroom/log.json": J(log), "fishroom/deleted.json": "[]", "fishroom/supplies.json": "[]" };
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  // the clock pinned, with a shift the test moves forward (the first minute after opening)
  const clock = { shift: 0 };
  const RD = w.Date, t0 = RD.now();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(T0 + clock.shift + RD.now() - t0); } static now() { return T0 + clock.shift + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(T0 + clock.shift + ND.now() - n0); } static now() { return T0 + clock.shift + ND.now() - n0; } };
  w.fetch = async (u) => { if (String(u) === "build.json" && build) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const calls = { review: [], listing: 0, opened: [], shared: 0 };
  const Plugins = {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return {}; }, async rename() {} },
    Share: { async share() { calls.shared++; return {}; } },
    Browser: { async open(o) { calls.opened.push(o.url); } },
    App: { addListener() { return { remove() {} }; }, async getLaunchUrl() { return null; } },
  };
  if (plugin) Plugins.SiphonReview = { async installedAt() { return { firstInstall: install }; }, async requestReview(o) { calls.review.push(o); return { launched: true }; }, async openListing() { calls.listing++; return { via: "market" }; } };
  w.Capacitor = { isNativePlatform: () => true, Plugins };
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  if (review) w.localStorage.setItem("siphon/review", J(review));
  if (problems) w.localStorage.setItem("fishroom/problems", J(problems));
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(350);
  const SR = w.SiphonReview;
  SR.rules.retryMs = 40; SR.rules.firstMs = 60; // quicker than on a phone (5 s and 2.5 s)
  const $ = (id) => w.document.getElementById(id);
  const card = () => w.document.querySelector("fish-room-card");
  const logWc = () => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: "t1", type: "wc", pct: 25 }, return_response: true });
  const pastMinute = () => { clock.shift += 61000; };
  const saved = () => JSON.parse(w.localStorage.getItem("siphon/review"));
  return { w, $, card, calls, clock, SR, logWc, pastMinute, saved, files };
}

(async () => {
  // ---- 1. the native side: dependency, registration, plugin methods ----
  {
    const gradle = read("app/android/app/build.gradle");
    assert.ok(/implementation "com\.google\.android\.play:review:2\.\d+\.\d+"/.test(gradle), "review dependency");
    const main = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/MainActivity.java");
    const reg = main.indexOf("registerPlugin(SiphonReviewPlugin.class)");
    assert.ok(reg > 0 && reg < main.indexOf("super.onCreate"), "registered before super.onCreate");
    const pl = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/SiphonReviewPlugin.java");
    assert.ok(/@CapacitorPlugin\(name = "SiphonReview"\)/.test(pl));
    for (const m of ["installedAt", "requestReview", "openListing"]) assert.ok(new RegExp(`@PluginMethod\\s+public void ${m}\\(PluginCall call\\)`).test(pl), m);
    assert.ok(/ReviewManagerFactory\.create\(/.test(pl) && /requestReviewFlow\(\)/.test(pl) && /launchReviewFlow\(a, info\)/.test(pl), "Play's flow, card as-is");
    assert.ok(/"market:\/\/details\?id=" \+ LISTING_ID/.test(pl) && /setPackage\("com\.android\.vending"\)/.test(pl), "market:// in the Play Store app");
    assert.ok(/"https:\/\/play\.google\.com\/store\/apps\/details\?id=" \+ LISTING_ID/.test(pl), "https fallback");
    assert.ok(/LISTING_ID = "app\.siphon\.tanks"/.test(pl), "the Play listing, also from the test build");
    assert.ok(!/review/i.test(read("app/android/app/src/main/AndroidManifest.xml")), "no manifest entry needed");
  }
  // ---- 2. who can ask: Play builds only ----
  {
    assert.ok(/"store": "play"/.test(read(".github/workflows/play.yml")), "play.yml stamps store play");
    assert.ok(!/store/.test((/printf '[^']*' [^\n]*> www\/build\.json/.exec(read(".github/workflows/apk.yml")) || [""])[0]), "apk.yml (GitHub test APKs) has no store");
    const app = read("app/www/app.js");
    const block = app.slice(app.indexOf("// ---- Play review (test420"), app.indexOf("window.SiphonReview = {"));
    assert.ok(block.length > 1000, "the review block");
    assert.ok(/if \(!x\.play\) return/.test(block) && /play: !!playBuild/.test(block) && /if \(!playBuild \|\| rvAsking\) return;/.test(block), "gated on the Play build flag");
    assert.ok(!/confirm\(|prompt\(|Do You Like|Enjoying|Rate Us|stars/i.test(block.replace(/\/\/[^\n]*/g, "")), "no pre-prompt question in code");
    // the Rate row's handler never calls the review card
    const rate = block.slice(block.indexOf('$("rateplay")'));
    assert.ok(rate.length > 100 && !/requestReview/.test(rate), "the row opens the listing only");
    // the HA dashboard never has it
    const dist = read("dist/ha-animal-room-cards.js");
    assert.ok(!/SiphonReview|requestReview|rateplay/.test(dist), "not in the dashboard bundle");
    assert.ok(!/SiphonReview|requestReview/.test(read("cards/animal-room-cards.js") + read("cards/shared.js")), "not in the card");
  }
  // ---- 3. Settings → About: the row, its text, what it opens ----
  {
    const e = await boot({ build: { number: 9, commit: "abcdef1234", date: "2026-12-20" } }); // a test build: the row is there too
    const sec = e.$("ratecard");
    assert.ok(sec && !sec.classList.contains("hidden"), "always shown");
    assert.strictEqual(sec.querySelector("h2").textContent, "About");
    assert.strictEqual(e.$("rateplay").textContent, "Rate Siphon On Google Play");
    assert.ok(!/\?/.test(sec.textContent), "no question");
    assert.ok(sec.compareDocumentPosition(e.w.document.querySelector("#dataview footer")) & 4, "above the Privacy Policy footer");
    e.$("rateplay").click(); await tick(60);
    assert.strictEqual(e.calls.listing, 1, "opens the listing");
    assert.strictEqual(e.calls.review.length, 0, "never the review card");
    assert.strictEqual(e.$("toasttext").textContent, "⭐ Opening Siphon On Google Play…");
    e.$("rateplay").click(); await tick(60);
    assert.strictEqual(e.calls.listing, 1, "a double tap opens it once");
    // an error says so
    await tick(600);
    e.w.Capacitor.Plugins.SiphonReview.openListing = async () => { throw new Error("No app can open Google Play or a web page"); };
    e.$("rateplay").click(); await tick(60);
    assert.strictEqual(e.$("toasttext").textContent, "⚠️ Couldn't Open Google Play: No app can open Google Play or a web page");
    // without the plugin (an older build's web layer): the https listing in the browser
    const e2 = await boot({ plugin: false });
    e2.$("rateplay").click(); await tick(60);
    assert.strictEqual(J(e2.calls.opened), J(["https://play.google.com/store/apps/details?id=app.siphon.tanks"]));
    assert.strictEqual(e2.$("toasttext").textContent, "⭐ Opening Siphon On Google Play…");
  }
  // ---- 4. a GitHub test build with every rule met still never asks ----
  {
    const e = await boot({ build: { number: 9, commit: "abcdef1234", date: "2026-12-20" } });
    e.clock.shift += 61000;
    await e.w.ARC.sharePng({ name: "x.png", base64: "AAAA", title: "Planted 29" }); await tick(300);
    e.w.SiphonReview.happy("wc"); await tick(300);
    assert.strictEqual(e.calls.review.length, 0, "test build: no review call");
    assert.strictEqual(e.saved().asks.length, 0);
  }
  console.log("test421 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
