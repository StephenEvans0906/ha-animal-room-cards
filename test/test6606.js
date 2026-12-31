// test6606 (E1 #4): Corkbark's and Leaflitter's Google Play builds were always versionName "1.0", so after an update the
// What's New card never showed (a running 1.0 is never newer than a seen 1.0, and the 1.0.1 / 1.0.2 notes were "newer"
// than it) and More's footer said Version 1.0. Their Play workflow now takes versionName from the app's newest "play"
// entry in whatsnew.json (scripts/roomapp-version.js), and checks the built APK has it. With that version, a phone that
// had seen 1.0 gets the card once.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const V = require("../scripts/roomapp-version.js");
const AU = require("../app/www/appupdate.js");
(async () => {
  // the rule
  assert.strictEqual(V.playVersion({ notes: [{ play: "1.0.1", lines: ["a"] }, { play: "1.0.10", lines: ["b"] }, { version: "1.0", lines: ["c"] }] }), "1.0.10", "the newest, compared as numbers");
  assert.strictEqual(V.playVersion({ notes: [{ ios: "1.0.3", lines: ["a"] }, { version: "1.0", lines: ["b"] }] }), "1.0", "only Play entries (or a shared version) count");
  assert.strictEqual(V.playVersion({ notes: [] }), "1.0", "no notes: 1.0");
  for (const app of ["corkbark", "leaflitter"]) {
    const notes = JSON.parse(fs.readFileSync(path.join(ROOT, V.FILES[app]), "utf8"));
    const v = V.forApp(app);
    assert.ok(/^\d+\.\d+\.\d+$/.test(v) && v !== "1.0", `${app}: a real version (${v})`);
    // a phone on Play build 5 / 6 (seen 1.0) updated to this one: the card, once
    const dom = new JSDOM("<!doctype html><body></body>", { url: "https://localhost/" });
    const mem = new Map([[`${app}/update.seenVersion`, "1.0"]]);
    const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, x) => mem.set(k, String(x)) };
    const u = AU.create({ app, name: app, store: () => "play", version: async () => v, notes: async () => notes, storage, doc: dom.window.document, hasData: () => true, toast: () => {} });
    const n = await u.whatsNew();
    assert.ok(n && n.version === v, `${app}: What's New In ${v} (${JSON.stringify(n)})`);
    assert.ok(/What's New In/.test(dom.window.document.body.textContent), `${app}: the card shows`);
    assert.strictEqual(mem.get(`${app}/update.seenVersion`), v, `${app}: once`);
    assert.strictEqual(await AU.create({ app, name: app, store: () => "play", version: async () => v, notes: async () => notes, storage, doc: dom.window.document, hasData: () => true }).whatsNew(), null, `${app}: not again`);
  }
  // the workflow uses it, for the build and its check
  const wf = fs.readFileSync(path.join(ROOT, ".github/workflows/roomapps-play.yml"), "utf8");
  assert.ok(!/VERSION_NAME: "1\.0"/.test(wf), "no fixed 1.0");
  assert.ok(/export VERSION_NAME="\$\(node "\$GITHUB_WORKSPACE\/scripts\/roomapp-version\.js" "\$\{\{ inputs\.app \}\}"\)"/.test(wf), "versionName from roomapp-version.js");
  assert.ok(/versionName='\$VN'/.test(wf), "the APK check expects that versionName");
  console.log("test6606 ok: Corkbark and Leaflitter Play builds take their version from whatsnew.json, and the What's New card shows after an update");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
