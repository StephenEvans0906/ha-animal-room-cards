// R11 part L: test/iso-boot.js, but with every script the built app loads, in index.html's order (so the shared app kit,
// apps/shared/appkit.js, the photo timeline and appupdate.js are in, as on the phone). Same API as iso-boot.js.
// Used by lib.js when KIT=1, and by the r11L-*.js repros. REPO=<checkout>.
const fs = require("fs"), path = require("path"), Module = require("module");
const REPO = process.env.REPO || "/root/w/r11wL";
const MAP = { "lib/shared.js": "cards/shared.js", "lib/isopodlogic.js": "app/www/isopodlogic.js", "lib/isopod-room-card.js": "cards/isopod-room-card.js", "lib/phototimeline.js": "cards/phototimeline.js", "lib/store.js": "app/www/store.js", "lib/journal.js": "cards/journal.js", "lib/sitter.js": "app/www/sitter.js", "lib/photokeeper.js": "app/www/photokeeper.js", "lib/appupdate.js": "app/www/appupdate.js", "lib/appkit.js": "apps/shared/appkit.js" };
const html = fs.readFileSync(path.join(REPO, "apps/isopod/src/index.html"), "utf8");
const order = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]).filter((s) => s !== "appconfig.js" && s !== "link.js")
  .map((s) => MAP[s] || (fs.existsSync(path.join(REPO, "apps/isopod/src", s)) ? `apps/isopod/src/${s}` : null)).filter(Boolean)
  // (isoguide.js loads isoguide-data.js by a <script> the first time it's needed; jsdom here runs no fetched scripts, so it
  // goes in up front, as iso-boot.js does)
  .flatMap((s) => (s === "apps/isopod/src/isoguide.js" && fs.existsSync(path.join(REPO, "apps/isopod/src/isoguide-data.js")) ? ["apps/isopod/src/isoguide-data.js", s] : [s]));
let src = fs.readFileSync(path.join(REPO, "test/iso-boot.js"), "utf8");
src = src.replace(/const ROOT = path\.join\(__dirname, "\.\."\);/, `const ROOT = ${JSON.stringify(REPO)};`)
  .replace(/const SCRIPTS = \[[^\]]*\];/, `const SCRIPTS = ${JSON.stringify(order)};`);
const fn = path.join(REPO, "test/iso-boot.kit.js");
const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(path.join(REPO, "test"));
m._compile(src, fn);
module.exports = { ...m.exports, ORDER: order, KIT: true };
