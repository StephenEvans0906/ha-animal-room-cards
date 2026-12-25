// Device checks (test1851): older and slower phones. Siphon, Corkbark and Leaflitter run on Android 8+ (minSdk 26), in
// the phone's Android System WebView. Their code is not transpiled, so it must stay inside what Chrome 80 runs
// (ES2020: optional chaining and ?? are the newest syntax used), with no newer built-ins (Array.at, structuredClone,
// replaceAll, Object.hasOwn, findLast, ??=); requestIdleCallback only behind a check. Below Chrome 80 Capacitor shows the
// plain webview-update.html (ES5) instead of a blank screen. CSS: no `inset:` (Chrome 87) in what the apps load, and the
// picture boxes have a height when aspect-ratio (Chrome 88) is missing.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const acorn = require("acorn");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const ls = (d, re) => fs.readdirSync(path.join(ROOT, d)).filter((f) => re.test(f)).map((f) => `${d}/${f}`);
// what the three apps load (Siphon's card is shared.js + animal-room-cards.js; Leaflitter copies the isopod card)
const js = [...ls("app/www", /\.js$/), ...ls("apps/reptile/www", /\.js$/), ...ls("apps/isopod/src", /\.js$/), "cards/shared.js", "cards/animal-room-cards.js", "cards/applayout.js", "cards/calculators.js", "cards/share-card.js", "cards/isopod-room-card.js", "cards/phototimeline.js", "cards/journal.js"]
  .filter((f) => !/\/(link|config)\.js$/.test(f) || fs.existsSync(path.join(ROOT, f)));
for (const f of js) {
  const src = read(f);
  try { acorn.parse(src, { ecmaVersion: 2020, sourceType: "script", allowHashBang: true }); } catch (e) { assert.fail(`${f}: syntax newer than Chrome 80 runs (${e.message})`); }
  for (const [re, what] of [[/\.at\(-?\d/, "Array/String .at()"], [/\bstructuredClone\(/, "structuredClone (Chrome 98)"], [/\.replaceAll\(/, "replaceAll (Chrome 85)"], [/Object\.hasOwn\(/, "Object.hasOwn (Chrome 93)"], [/\.findLast(Index)?\(/, "findLast (Chrome 97)"], [/\.toSorted\(|\.toReversed\(|\.toSpliced\(/, "change-array-by-copy (Chrome 110)"], [/Object\.groupBy|Map\.groupBy/, "groupBy (Chrome 117)"], [/\bcrypto\.randomUUID\(/, "randomUUID (Chrome 92)"], [/AbortSignal\.timeout/, "AbortSignal.timeout (Chrome 103)"]]) {
    assert.ok(!re.test(src), `${f}: uses ${what}, which older Android WebViews lack`);
  }
  for (const m of src.matchAll(/requestIdleCallback\(/g)) {
    const before = src.slice(Math.max(0, m.index - 1500), m.index);
    assert.ok(/typeof requestIdleCallback !== "function"|typeof requestIdleCallback === "function"|window\.requestIdleCallback/.test(before), `${f}: requestIdleCallback without a check`);
  }
}
// CSS the apps load: no inset shorthand
const css = ["app/www/index.html", "apps/reptile/www/styles.css", "apps/reptile/www/index.html", "apps/isopod/src/index.html", ...js];
for (const f of css) assert.ok(!/(^|[^-a-z])inset:\s*-?\d/m.test(read(f)), `${f}: inset: shorthand (Chrome 87): write top/right/bottom/left`);
// aspect-ratio boxes have a fallback height
assert.ok(/@supports not \(aspect-ratio: 1\) \{[\s\S]*\.ph \{ height: 200px; \}[\s\S]*\.pth \{ height: 150px; \}/.test(read("apps/reptile/www/styles.css")), "Corkbark photo boxes: fallback height");
assert.ok(/@supports not \(aspect-ratio: 1\) \{ \.tc \.fr \{ height: 0; padding-top: 62\.5%; \}/.test(read("cards/applayout.js")), "Siphon tank cards: fallback height");
assert.ok(/@supports not \(aspect-ratio: 1\) \{ \.ptl-ph \{ height: 0; padding-top: 100%; \} \}/.test(read("cards/phototimeline.js")), "photo timeline: fallback height");
// the WebView floor: Capacitor's minWebViewVersion with the plain page
const capS = JSON.parse(read("app/capacitor.config.json")), capR = JSON.parse(read("apps/reptile/capacitor.config.json"));
for (const [n, c] of [["Siphon", capS], ["Corkbark", capR]]) assert.ok(c.android.minWebViewVersion === 80 && c.server && c.server.errorPath === "webview-update.html", n + ": minWebViewVersion 80 + errorPath");
assert.ok(/minWebViewVersion: 80/.test(read("apps/reptile/scripts/configure.js")) && /errorPath: 'webview-update\.html'/.test(read("apps/reptile/scripts/configure.js")), "Corkbark's configure.js writes it");
assert.ok(/minWebViewVersion: 80/.test(read("apps/isopod/scripts/build.js")) && /errorPath: "webview-update\.html"/.test(read("apps/isopod/scripts/build.js")), "Leaflitter's build.js writes it");
for (const [f, name] of [["app/www/webview-update.html", "Siphon"], ["apps/reptile/www/webview-update.html", "Corkbark"], ["apps/isopod/src/webview-update.html", "Leaflitter"]]) {
  const h = read(f);
  const scr = /<script>([\s\S]*?)<\/script>/.exec(h)[1];
  acorn.parse(scr, { ecmaVersion: 5 }); // runs on any WebView
  assert.ok(h.includes(`${name} Needs A Newer Android System WebView`) && /market:\/\/details\?id=com\.google\.android\.webview/.test(h) && /Your data stays on the phone/.test(h), f);
  // a new WebView that got here from a loading error is told so instead
  const { JSDOM } = require("jsdom");
  const d = new JSDOM(h, { runScripts: "dangerously" });
  assert.ok(new RegExp(`${name} Couldn't Open This Screen`).test(d.window.document.getElementById("t").textContent) && d.window.document.getElementById("up").style.display === "none", f + ": modern WebView wording");
}
console.log(`test1851 ok: ${js.length} app files inside Chrome 80, no inset shorthand, aspect-ratio fallbacks, WebView floor page`);
