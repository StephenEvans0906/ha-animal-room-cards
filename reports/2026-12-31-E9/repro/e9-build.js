// E9: builds every app's Google Play and iPhone web folder the way the store workflows do, in a throwaway copy of the repo
// (nothing in REPO is written), and returns the folders. Used by e9-words-static.js and e9-proforall.js.
//   Siphon   Play: .github/workflows/play.yml (build.json store play, proForAll false; npm run card)
//            iPhone: app/ios/scripts/web.sh (store ios; npm run card; cap sync copies www; strip-ha.js on the copy)
//   Corkbark Play: roomapps-play.yml (REPTILE_RELEASE? no: configure.js, build.json store play, roomapp-store.js)
//            iPhone: scripts/roomapp-ios/web.sh corkbark (REPTILE_RELEASE=1 configure.js, store ios, roomapp-store.js)
//   Leaflitter Play: roomapps-play.yml (build.js ISO_RELEASE=1 ISO_PRO_FOR_ALL=0, roomapp-store.js)
//            iPhone: scripts/roomapp-ios/web.sh leaflitter (ISO_STORE=ios too; roomapp-store.js; ios.js deletes link.js)
// `cap sync` and Xcode / Gradle can't run here; what they add to the web folder is nothing (they copy it as it is).
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const REPO = path.resolve(process.env.REPO || "/root/w/e9w");
const TMP = process.env.E9_TMP || path.join(os.tmpdir(), "e9-builds");

function copyRepo(dest) {
  const copy = (p) => { const from = path.join(REPO, p); if (fs.existsSync(from)) fs.cpSync(from, path.join(dest, p), { recursive: true, filter: (s) => !/node_modules|\/android\/|\/ios\//.test(s.slice(REPO.length)) || /app\/ios\/scripts/.test(s) }); };
  ["app/www", "app/scripts", "app/ios/scripts", "cards", "apps/shared", "scripts/roomapp-store.js",
    "apps/reptile/www", "apps/reptile/scripts", "apps/reptile/link", "apps/reptile/app.config.json",
    "apps/isopod/src", "apps/isopod/scripts", "apps/isopod/link", "apps/isopod/app.config.json"].forEach(copy);
  ["app/www/card", "app/www/build.json", "apps/reptile/www/build.json", "apps/reptile/www/link.js"].forEach((p) => fs.rmSync(path.join(dest, p), { recursive: true, force: true }));
}
const stampOf = (store, pro = false) => JSON.stringify({ number: 41, commit: "9be7746", date: "2026-12-31", store, proForAll: pro }) + "\n";

function build(app, store, { pro = false } = {}) {
  const repo = path.join(TMP, `${app}-${store}${pro ? "-pro" : ""}`);
  fs.rmSync(repo, { recursive: true, force: true });
  copyRepo(repo);
  const run = (args, cwd, env = {}) => cp.execFileSync(process.execPath, args, { cwd: path.join(repo, cwd), env: { ...process.env, ISO_RELEASE: "", ISO_WWW: "", ISO_PRO_FOR_ALL: "", ISO_STORE: "", REPTILE_RELEASE: "", ...env }, stdio: ["ignore", "pipe", "pipe"] });
  const cfg = (d) => JSON.parse(fs.readFileSync(path.join(repo, d, "app.config.json"), "utf8"));
  if (app === "siphon") {
    fs.writeFileSync(path.join(repo, "app/www/build.json"), stampOf(store, pro));
    run(["scripts/copy-card.js"], "app");
    if (store === "ios") {
      // cap sync ios copies www to ios/App/App/public; web.sh then strips the Home Assistant link from that copy
      const pub = path.join(repo, "ios-public");
      fs.cpSync(path.join(repo, "app/www"), pub, { recursive: true });
      run(["app/ios/scripts/strip-ha.js", pub], ".");
      return pub;
    }
    return path.join(repo, "app/www");
  }
  if (app === "corkbark") {
    // roomapps-play.yml runs `node scripts/configure.js` with REPTILE_RELEASE in its env (line 93); the iPhone's web.sh too
    run(["scripts/configure.js"], "apps/reptile", { REPTILE_RELEASE: "1" });
    fs.writeFileSync(path.join(repo, "apps/reptile/www/build.json"), stampOf(store, pro));
    const c = cfg("apps/reptile");
    run(["../../scripts/roomapp-store.js", "www", "--name", c.appName, "--id", c.appId], "apps/reptile");
    return path.join(repo, "apps/reptile/www");
  }
  const www = path.join(repo, "isowww");
  run(["apps/isopod/scripts/build.js"], ".", { ISO_WWW: www, BUILD_NUMBER: "41", GITHUB_SHA: "9be7746", ISO_RELEASE: "1", ISO_PRO_FOR_ALL: pro ? "1" : "0", ...(store === "ios" ? { ISO_STORE: "ios" } : {}) });
  const c = cfg("apps/isopod");
  run(["scripts/roomapp-store.js", www, "--name", c.appName, "--id", c.appId], ".");
  if (store === "ios") fs.rmSync(path.join(www, "link.js"), { force: true }); // (scripts/ios.js line 59)
  return www;
}
function all() {
  const out = {};
  for (const app of ["siphon", "corkbark", "leaflitter"]) for (const store of ["play", "ios"]) out[`${app}-${store}`] = build(app, store);
  return out;
}
module.exports = { build, all, REPO, TMP };
if (require.main === module) { const o = all(); for (const [k, v] of Object.entries(o)) console.log(k, v); }
