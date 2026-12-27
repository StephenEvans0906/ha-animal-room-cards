// Corkbark breeding in a store build (test1436): scripts/roomapp-store.js cuts the test-only code out of a copy of
// apps/reptile/www and checks what's left (no test unlock, no "Test Build", no owner unlock, no Home Assistant). The
// breeding files are in the store build whole (they carry no test-only code), load before rapp.js, compile, and their
// words pass the check; the Pro gate they use is the app's one gate (Gate), never a test switch of their own.
const assert = require("assert");
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const R = require("../scripts/roomapp-store.js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "corkbark-breed-store-"));
try {
  const dir = path.join(tmp, "www");
  fs.cpSync(path.join(ROOT, "apps/reptile/www"), dir, { recursive: true });
  fs.rmSync(path.join(dir, "link.js"), { force: true }); // (a test build's owner-only link: a store build has none)
  fs.copyFileSync(path.join(ROOT, "app/www/reptilelogic.js"), path.join(dir, "reptilelogic.js"));
  fs.writeFileSync(path.join(dir, "build.json"), JSON.stringify({ store: "play", number: 1, commit: "abc1234" }));
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), dir, "--name", cfg.appName, "--id", cfg.appId], { encoding: "utf8" });
  assert.strictEqual(r.status, 0, "the store build passes: " + r.stdout + r.stderr);
  assert.deepStrictEqual(R.check(dir, { name: cfg.appName, id: cfg.appId }), [], "nothing wrong with it");
  for (const f of ["rbreed.js", "rbreedui.js"]) {
    const src = fs.readFileSync(path.join(ROOT, "apps/reptile/www", f), "utf8"), out = fs.readFileSync(path.join(dir, f), "utf8");
    assert.strictEqual(out, src, `${f} is in the store build whole`);
    assert.ok(!/@test|@end-test/.test(src), `${f} has no test-only code`);
    assert.ok(!/db\.settings\.pro|protest|betaBuild|storeBuild/.test(src), `${f} asks only the app's Gate about Pro`);
    for (const w of R.literals(src)) assert.ok(!/test build|home assistant|\bowner\b/i.test(w), `${f}: "${w}"`);
  }
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8"), srcs = [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(srcs.indexOf("rbreed.js") >= 0 && srcs.indexOf("rbreed.js") < srcs.indexOf("rbreedui.js") && srcs.indexOf("rbreedui.js") < srcs.indexOf("rapp.js"), srcs.join(", "));
  // the cut rapp.js still attaches breeding and gates hatchlings through Gate
  const app = fs.readFileSync(path.join(dir, "rapp.js"), "utf8");
  assert.ok(/W\.ReptileBreedUI\.attach\(\{[^)]*Gate/.test(app), "rapp.js hands breeding its Gate");
  const ui = fs.readFileSync(path.join(dir, "rbreedui.js"), "utf8");
  assert.ok(/R\.Gate\.isPro\(\) \? Infinity : Math\.max\(0, R\.Gate\.limit - R\.model\.active\.filter\(\(a\) => !a\.sample\)\.length\)/.test(ui), "the room for hatchlings comes from the gate's limit and the active animals");
  console.log("test1436 ok");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
