// First five minutes in store builds (test1385): scripts/roomapp-store.js still passes for Corkbark and Leaflitter with the
// new first-run screens, and the cut keeps them (welcome, Try With Sample Animals / Colonies, Remove Samples, Keep Them,
// the first-animal / first-colony card) while the Home Assistant refusal for samples (test-only) is cut out. The sample
// sync guard is in the owner link only (test builds). The Home Assistant dashboard cards are untouched by this work.
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const R = require("../scripts/roomapp-store.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "first5-store-"));
const all = (dir) => R.files(dir).map((f) => fs.readFileSync(f, "utf8")).join("\n");
const cli = (dir, name, id) => cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), dir, "--name", name, "--id", id], { encoding: "utf8" });
try {
  cp.spawnSync(process.execPath, [path.join(ROOT, "apps/reptile/scripts/configure.js")], { cwd: ROOT, env: { ...process.env, REPTILE_RELEASE: "" } });
  const cork = path.join(tmp, "corkbark");
  fs.cpSync(path.join(ROOT, "apps/reptile/www"), cork, { recursive: true });
  fs.rmSync(path.join(cork, "link.js"), { force: true });
  fs.copyFileSync(path.join(ROOT, "app/www/reptilelogic.js"), path.join(cork, "reptilelogic.js"));
  fs.writeFileSync(path.join(cork, "build.json"), JSON.stringify({ number: 41, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: false }));
  const cc = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));
  const rc = cli(cork, cc.appName, cc.appId);
  check(rc.status === 0, "Corkbark store build passes" + (rc.status ? `: ${rc.stderr}` : ""));
  const ct = all(cork);
  check(["Add Your First Animal", "Try With Sample Animals", "You're Looking At Sample Animals", "Remove Samples", "Keep Them", "Is In</div>", "Sample Animals Left Out"].every((s) => ct.includes(s)), "Corkbark store build keeps the first-run screens and samples");
  check(!/Linked To Home Assistant/.test(ct), "Corkbark store build: the Home Assistant sample refusal is cut");

  const leaf = path.join(tmp, "leaflitter");
  const lb = cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { cwd: ROOT, encoding: "utf8", env: { ...process.env, ISO_WWW: leaf, ISO_RELEASE: "1", BUILD_NUMBER: "41", GITHUB_SHA: "abc1234def" } });
  check(lb.status === 0, "Leaflitter store build made");
  const lc = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/isopod/app.config.json"), "utf8"));
  const rl = cli(leaf, lc.appName, lc.appId);
  check(rl.status === 0, "Leaflitter store build passes" + (rl.status ? `: ${rl.stderr}` : ""));
  const lt = all(leaf);
  check(["Add Your First Colony", "Try With Sample Colonies", "You're Looking At Sample Colonies", "samplesclear", "sampleskeep", "Is In</h2>"].every((s) => lt.includes(s)), "Leaflitter store build keeps the first-run screens and samples");
  check(!/Linked To Home Assistant/.test(lt), "Leaflitter store build: the Home Assistant sample refusal is cut");

  // limits unchanged
  check(cc.freeAnimalLimit === 5 && lc.freeColonies === 3, `free limits unchanged (Corkbark ${cc.freeAnimalLimit}, Leaflitter ${lc.freeColonies})`);
  // the dashboard cards: this work never touches them
  const diff = cp.spawnSync("git", ["diff", "--name-only", "origin/main...HEAD", "--", "cards", "dist"], { cwd: ROOT, encoding: "utf8" });
  const wt = cp.spawnSync("git", ["diff", "--name-only", "--", "cards"], { cwd: ROOT, encoding: "utf8" });
  if (diff.status === 0) check(!/cards\/(isopod|reptile)-room-card\.js/.test(diff.stdout + wt.stdout), "the Isopod Grove and Reptile Room dashboard cards are unchanged on this branch");
  else console.log("ok - (no origin/main to compare: the dashboard snapshot test510 covers it)");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`test1385: ${failed} failed`); process.exit(1); }
console.log("test1385: all passed");
