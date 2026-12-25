// Store builds (test1830): the three apps' test and Google Play builds, booted in Chromium and put through the same flows
// (scripts/data-safety/store-builds.js, about 80 s). Needs Playwright with its Chromium; without them it says so and passes
// (the CI test job installs neither).
const cp = require("child_process"), fs = require("fs"), path = require("path");
let ok = false;
try { ok = fs.existsSync(require("playwright").chromium.executablePath()); } catch (e) { /* not installed */ }
if (!ok) { console.log("test1830: skipped (no Playwright Chromium here)"); process.exit(0); }
const r = cp.spawnSync(process.execPath, [path.join(__dirname, "../scripts/data-safety/store-builds.js")], { stdio: "inherit", timeout: 300000 });
if (r.status !== 0) { console.log("test1830: failed"); process.exit(1); }
console.log("test1830: all passed");
