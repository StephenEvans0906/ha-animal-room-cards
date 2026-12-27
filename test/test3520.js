// The room apps' Codemagic workflows (test3520): corkbark-testflight and leaflitter-testflight mirror siphon-testflight (same Mac,
// time limit, Xcode, Node, Apple key group, Pro For Everyone off, build number scheme, the same key variables handed to the
// signing script), the cheap corkbark-check / leaflitter-check need no Apple key, and the Siphon workflows are all still there,
// first, as they were. No push or schedule starts any of them (Codemagic runs only what someone starts by hand).
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const cm = fs.readFileSync(path.join(ROOT, "codemagic.yaml"), "utf8");
const lines = cm.split("\n");
// each workflow's lines (2-space key under "workflows:")
const start = lines.indexOf("workflows:");
assert.ok(start > 0, "codemagic.yaml has workflows:");
const blocks = {}, order = [];
let cur = null;
for (const l of lines.slice(start + 1)) {
  const m = /^  ([a-z][a-z0-9-]*):\s*$/.exec(l);
  if (m) { cur = m[1]; order.push(cur); blocks[cur] = []; continue; }
  if (/^\S/.test(l)) cur = null;
  if (cur && !/^\s*#/.test(l)) blocks[cur].push(l.replace(/\s+#.*$/, "").replace(/\s+$/, ""));
}
const SIPHON = ["siphon-check", "siphon-store-pictures", "siphon-store-preview", "siphon-testflight", "siphon-sweep"];
assert.deepStrictEqual(order.slice(0, SIPHON.length), SIPHON, "Siphon's workflows first, in their order");
for (const w of ["corkbark-check", "corkbark-testflight", "leaflitter-check", "leaflitter-testflight"]) assert.ok(order.includes(w), w + " is there");
assert.strictEqual(new Set(order).size, order.length, "no workflow name twice");
assert.ok(!/^\s*triggering:/m.test(cm), "nothing triggers a build by itself");
// Siphon's TestFlight workflow, as the room apps copy it
const sip = blocks["siphon-testflight"].join("\n");
for (const s of ["instance_type: mac_mini_m2", "max_build_duration: 60", "xcode: latest", "node: 24", "- apple", 'PRO_FOR_ALL: "false"', "BUILD_BASE: 5000", 'app/ios/scripts/web.sh "$((BUILD_BASE + PROJECT_BUILD_NUMBER))" "$CM_COMMIT" "$PRO_FOR_ALL"'])
  assert.ok(sip.includes(s), "siphon-testflight still has " + s);
const keyOf = (l) => (/^\s*(?:- )?([A-Za-z_]+):/.exec(l) || [])[1];
const shape = (b) => b.map(keyOf).filter(Boolean);
const val = (b, k) => (b.find((l) => keyOf(l) === k) || "").replace(/^[^:]*:\s*/, "");
const sign = (b) => (b.find((l) => /testflight\.sh/.test(l)) || "").replace(/^\s*script:\s*/, "");
const sipSign = sign(blocks["siphon-testflight"]);
const envPart = (s) => s.slice(0, s.search(/\S+testflight\.sh/));
for (const app of ["corkbark", "leaflitter"]) {
  const b = blocks[app + "-testflight"], t = b.join("\n");
  assert.deepStrictEqual(shape(b), shape(blocks["siphon-testflight"]), app + "-testflight has siphon-testflight's keys, in its order");
  for (const k of ["instance_type", "max_build_duration", "xcode", "node", "PRO_FOR_ALL", "BUILD_BASE"]) assert.strictEqual(val(b, k), val(blocks["siphon-testflight"], k), `${app}-testflight ${k} as Siphon's`);
  assert.ok(/^\s*groups:\n\s*- apple$/m.test(t), app + ": the same Apple key group (apple)");
  assert.ok(t.includes(`scripts/roomapp-ios/web.sh ${app} "$((BUILD_BASE + PROJECT_BUILD_NUMBER))" "$CM_COMMIT" "$PRO_FOR_ALL"`), app + ": web files with Siphon's build number and Pro For Everyone switch");
  const s = sign(b);
  assert.strictEqual(envPart(s), envPart(sipSign), app + ": the same four key variables (and RUNNER_TEMP) handed to the signing script");
  assert.ok(s.endsWith(`scripts/roomapp-ios/testflight.sh ${app} "$((BUILD_BASE + PROJECT_BUILD_NUMBER))"`), app + ": signs the same build number");
  assert.ok(b.some((l) => /^\s*- \*roomchecks$|^\s*- &roomchecks$/.test(l)), app + ": the room apps' checks run first");
  const c = blocks[app + "-check"].join("\n");
  assert.ok(!/groups:|APP_STORE_CONNECT|testflight\.sh/.test(c), app + "-check needs no Apple key");
  assert.ok(c.includes(`scripts/roomapp-ios/web.sh ${app} "$PROJECT_BUILD_NUMBER" "$CM_COMMIT" true`) && c.includes(`scripts/roomapp-ios/check.sh ${app}`), app + "-check builds and starts the app on the simulator");
  assert.ok(/xcode: latest/.test(c) && /instance_type: mac_mini_m2/.test(c), app + "-check on the same Mac");
}
// the room checks name tests that exist, this one included
const rc = (cm.match(/&roomchecks[\s\S]*?script: (.*)/) || [])[1] || "";
const named = rc.match(/test\/test\d+\.js/g) || [];
assert.ok(named.includes("test/test3520.js") && named.every((f) => fs.existsSync(path.join(ROOT, f))), "the room checks run real tests: " + named.join(", "));
// the scripts the workflows call are there and executable
for (const f of ["web.sh", "testflight.sh", "check.sh", "apple.js"]) {
  const p = path.join(ROOT, "scripts/roomapp-ios", f);
  assert.ok(fs.existsSync(p), f + " exists");
  if (f.endsWith(".sh")) assert.ok(fs.statSync(p).mode & 0o111, f + " is executable");
}
console.log("ok test3520");
