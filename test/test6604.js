// test6604 (E3 #9, all three apps): More From One More Tank Studio links each sister app's store page (both are on the App
// Store and Google Play since Dec 30 2026) instead of "Coming Soon", with the same ids as site/app-versions.json. The taps
// themselves: test1090 (Siphon), test1001 / test3532 (Corkbark), test1041 / test3533 (Leaflitter).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const V = JSON.parse(read("site/app-versions.json"));
const want = {}; for (const a of ["siphon", "corkbark", "leaflitter"]) want[a] = { play: V[a].play.url, ios: `https://apps.apple.com/app/id${V[a].ios.id}` };
const FILES = { siphon: "app/www/app.js", corkbark: "apps/reptile/www/rapp.js", leaflitter: "apps/isopod/src/isolayout.js" };
for (const [app, f] of Object.entries(FILES)) {
  const src = read(f);
  for (const other of Object.keys(want).filter((x) => x !== app)) {
    assert.ok(src.includes(want[other].play), `${app} links ${other}'s Google Play page (${want[other].play})`);
    assert.ok(src.includes(want[other].ios), `${app} links ${other}'s App Store page (${want[other].ios})`);
  }
  if (app === "corkbark") assert.ok(!/\b(url|iosUrl): ""/.test(src.slice(src.indexOf("const STUDIO = ["), src.indexOf("function openStudio"))), "corkbark: every sister app has both links (its Coming Soon is only for an app with none)");
  else assert.ok(!/Coming Soon/.test(src.slice(src.indexOf("More From One More Tank Studio") - 2000, src.indexOf("More From One More Tank Studio") + 4000)), `${app}: no sister app is Coming Soon`);
}
console.log("test6604 ok: each app links its sister apps' store pages (Siphon, Corkbark, Leaflitter)");
