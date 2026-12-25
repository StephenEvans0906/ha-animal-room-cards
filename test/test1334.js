// test1334: the Photo Timeline stays out of Home Assistant's dashboard and passes the store builds. The dashboard bundle
// doesn't carry cards/phototimeline.js (nothing defines ARC.photoTL there, so the Fish card draws no Photos tab and the
// Isopod card no timeline: test510's snapshot covers the screens) and keeps its 12-photos-a-key rule; the Siphon app
// copies and loads it; a Leaflitter store build (scripts/build.js with ISO_RELEASE=1, then scripts/roomapp-store.js)
// carries it and passes its checks; its words are none a store build forbids.
const assert = require("assert");
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const dist = read("dist/ha-animal-room-cards.js");
assert.ok(!/ARC\.photoTL\s*=|photoTL=/.test(dist), "the dashboard bundle doesn't define the timeline");
assert.ok(!/ptl-grid|Before &amp; After/.test(dist), "nor carry its markup");
assert.ok(!read("build/build.js").includes("phototimeline"), "build.js leaves it out");
assert.ok(/keepAll/.test(dist) && !/keepAll\s*=\s*(!0|true)/.test(dist), "the dashboard keeps its 12 limit (keepAll is only set by the timeline)");
// the Fish card only fills a timeline in the app layout; the Isopod card only draws one in the app layout
const fish = read("cards/animal-room-cards.js"), isoc = read("cards/isopod-room-card.js"), lay = read("cards/applayout.js");
assert.ok(/if \(window\.ARC\.photoTL && this\._app && this\._app\(\)\) window\.ARC\.photoTL\.fill\(this\)/.test(fish), "Fish card: app only");
assert.ok(/_ptlHtml\(key, name, d\) \{\n\s+if \(!\(this\._config && this\._config\.layout === "app" && window\.ARC\.photoTL/.test(isoc), "Isopod card: app only");
assert.ok(/const ptlOn = !!\(W\.ARC\.photoTL/.test(lay), "the Photos tab only where the timeline is loaded");
// the Siphon app loads it
assert.ok(read("app/scripts/copy-card.js").includes('"phototimeline.js"'), "copy-card.js copies it");
assert.ok(read("app/www/index.html").includes('<script src="card/phototimeline.js"></script>'), "index.html loads it");
console.log("test1334 part 1 ok (dashboard, Siphon)");

// a Leaflitter store build
const R = require("../scripts/roomapp-store.js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ptl-store-"));
try {
  const leaf = path.join(tmp, "leaflitter");
  const b = cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { encoding: "utf8", env: { ...process.env, ISO_RELEASE: "1", ISO_WWW: leaf } });
  assert.strictEqual(b.status, 0, b.stderr);
  assert.ok(fs.existsSync(path.join(leaf, "lib/phototimeline.js")), "the store build carries the timeline");
  const cfg = JSON.parse(read("apps/isopod/app.config.json"));
  const rc = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), leaf, "--name", cfg.appName, "--id", cfg.appId], { encoding: "utf8" });
  assert.strictEqual(rc.status, 0, `Leaflitter store build passes: ${rc.stderr}${rc.stdout}`);
  const left = R.check(leaf, { name: cfg.appName, id: cfg.appId });
  assert.deepStrictEqual(left, [], "nothing left to fix");
  console.log("test1334 part 2 ok (Leaflitter store build)");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log("test1334 ok");
