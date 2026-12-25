// Store releases: docs/launch/releases.json is well formed and scripts/since-release.js runs on it.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const root = path.join(__dirname, "..");
const R = JSON.parse(fs.readFileSync(path.join(root, "docs/launch/releases.json"), "utf8"));
for (const app of ["siphon", "corkbark", "leaflitter"]) {
  assert.ok(R[app] && Array.isArray(R[app].paths) && R[app].paths.length, `${app} has paths`);
  for (const s of ["play", "ios"]) {
    const r = R[app][s];
    if (r === null) continue;
    assert.ok(/^[0-9a-f]{7,40}$/.test(r.commit) && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.status, `${app} ${s} record has commit, date, status`);
  }
}
let out = "";
try { out = execFileSync(process.execPath, [path.join(root, "scripts/since-release.js"), "--stdout"], { cwd: root, encoding: "utf8" }); }
catch (e) { out = String(e.stdout || e.message); }
assert.ok(/^# Since The Last Store Release/.test(out) && /## Siphon/.test(out) && /## Corkbark/.test(out), "since-release.js prints every app");
assert.ok(fs.readFileSync(path.join(root, "docs/launch/RELEASES.md"), "utf8").includes("since-release.js"), "the checklist points at the script");
console.log("ok - releases record and since-release script");
