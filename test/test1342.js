// Corkbark store build with Share Animal + Growth: scripts/roomapp-store.js passes on the web folder, rshare.js is in it
// and loaded by index.html, and the Share and Growth code survives the cut (none of it is test-only).
const assert = require("assert");
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cork-share-"));
const cork = path.join(tmp, "www");
fs.cpSync(path.join(ROOT, "apps/reptile/www"), cork, { recursive: true });
fs.rmSync(path.join(cork, "link.js"), { force: true });
fs.copyFileSync(path.join(ROOT, "app/www/reptilelogic.js"), path.join(cork, "reptilelogic.js"));
fs.writeFileSync(path.join(cork, "build.json"), JSON.stringify({ number: 1, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: false }));
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));
const r = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), cork, "--name", cfg.appName, "--id", cfg.appId], { encoding: "utf8" });
try {
  assert.strictEqual(r.status, 0, "store build passes: " + r.stderr + r.stdout);
  assert.ok(/<script src="rshare.js"><\/script>\s*<script src="rapp.js">/.test(fs.readFileSync(path.join(cork, "index.html"), "utf8")), "index.html loads rshare.js before rapp.js");
  const app = fs.readFileSync(path.join(cork, "rapp.js"), "utf8"), rs = fs.readFileSync(path.join(cork, "rshare.js"), "utf8");
  assert.ok(app.includes('case "sharea"') && app.includes("function growthHtml") && app.includes('["growth", "Growth"]'), "Share and Growth stay in the store build");
  assert.ok(rs.includes("Made With Corkbark") && !/@test/.test(rs), "rshare.js has no test-only code");
  console.log("test1342 ok");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
