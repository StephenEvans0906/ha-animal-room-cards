// test3666: the listing workflows in codemagic.yaml. corkbark-listing and leaflitter-listing come after the TestFlight ones,
// run on a Linux machine (no Mac minutes) with the same Apple key group, run the listing tests first, and hand listing.js the
// same three key variables the TestFlight workflows hand testflight.sh (no team id needed). DRY_RUN "true" leaves --apply off;
// ONLY picks half. Nothing starts them by itself, and neither touches a build, TestFlight or another app.
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const cm = fs.readFileSync(path.join(ROOT, "codemagic.yaml"), "utf8"), lines = cm.split("\n");
const blocks = {}, order = []; let cur = null;
for (const l of lines.slice(lines.indexOf("workflows:") + 1)) {
  const m = /^  ([a-z][a-z0-9-]*):\s*$/.exec(l);
  if (m) { cur = m[1]; order.push(cur); blocks[cur] = []; continue; }
  if (/^\S/.test(l)) cur = null;
  if (cur && !/^\s*#/.test(l)) blocks[cur].push(l.replace(/\s+#.*$/, "").replace(/\s+$/, ""));
}
const tfEnv = /KEY_ID="\$APP_STORE_CONNECT_KEY_ID" ISSUER="\$APP_STORE_CONNECT_ISSUER_ID" KEY_P8="\$APP_STORE_CONNECT_KEY_P8"/;
assert.ok(tfEnv.test(blocks["corkbark-testflight"].join("\n")), "the TestFlight workflow hands over the same names");
for (const app of ["corkbark", "leaflitter"]) {
  const w = app + "-listing", b = blocks[w], t = (b || []).join("\n");
  assert.ok(b, w + " is there");
  assert.ok(order.indexOf(w) > order.indexOf(app + "-testflight"), w + " after the TestFlight workflows");
  assert.ok(/instance_type: mac_mini_m2/.test(t) && !/xcode:/.test(t), w + ": a Mac (the free Codemagic plan has no Linux machines), no Xcode needed");
  assert.ok(/^\s*groups:\n\s*- apple$/m.test(t) && /node: 24/.test(t), w + ": the apple key group, Node 24");
  assert.ok(/DRY_RUN: "false"/.test(t) && /ONLY: ""/.test(t), w + ": DRY_RUN and ONLY, writing by default when started");
  const run = (b.find((l) => /listing\.js/.test(l)) || "").replace(/^\s*script:\s*/, "");
  assert.ok(tfEnv.test(run) && !/TEAM=/.test(run), w + ": the three key variables");
  assert.ok(run.endsWith(`node scripts/roomapp-ios/listing.js ${app} $([ "$DRY_RUN" = "true" ] || echo --apply) $ONLY`), w + ": --apply unless DRY_RUN: " + run);
  assert.ok(!/testflight\.sh|web\.sh|apple\.js|xcodebuild|altool/.test(t), w + ": no build or TestFlight step");
  assert.ok(b.some((l) => /^\s*- (&|\*)listingchecks$/.test(l)), w + ": the listing tests first");
}
const checks = (cm.match(/&listingchecks[\s\S]*?script: (.*)/) || [])[1] || "";
const named = checks.match(/test\/test\d+\.js/g) || [];
assert.deepStrictEqual(named, ["test/test3660.js", "test/test3661.js", "test/test3662.js", "test/test3663.js", "test/test3664.js", "test/test3665.js"]);
assert.ok(named.every((f) => fs.existsSync(path.join(ROOT, f))));
assert.ok(!/^\s*triggering:/m.test(cm), "nothing starts a build by itself");
const js = fs.readFileSync(path.join(ROOT, "scripts/roomapp-ios/listing.js"), "utf8");
assert.ok(!/console\.log\([^)]*(token|KEY_P8|bearer)/i.test(js), "listing.js logs no key or token");
assert.ok(!/reviewSubmission|appStoreVersionSubmission|inAppPurchase|appPrice|subscription|\bbuilds\b/i.test(js.replace(/^\/\/.*$/gm, "")), "listing.js names no submission, purchase, price or build request");
console.log("ok test3666");
