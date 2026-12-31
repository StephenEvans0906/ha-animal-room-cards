// The room apps' Play workflow (roomapps-play.yml) names the build's real versionName in its release notes line, the one
// scripts/roomapp-version.js gives the build, never a fixed "versionName 1.0" (Duet R13a #7, Dec 31 2026; test6904).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const y = fs.readFileSync(path.join(__dirname, "../.github/workflows/roomapps-play.yml"), "utf8");
assert.ok(!/versionName 1\.0\b/.test(y), "no fixed versionName 1.0");
const line = y.split("\n").find((l) => /notes="Play build/.test(l));
assert.ok(line && /versionName \$vn\)/.test(line), line);
const i = y.indexOf(line), before = y.slice(Math.max(0, i - 300), i);
assert.ok(/vn="\$\(node "\$GITHUB_WORKSPACE\/scripts\/roomapp-version\.js" "\$\{\{ inputs\.app \}\}"\)"/.test(before), "vn from roomapp-version.js in the same step");
console.log("test6904 ok: the Play workflow's notes name the real versionName");
