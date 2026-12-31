// Room apps sync (test1202): only test builds carry the owner-only Home Assistant link. A store build of Corkbark
// (REPTILE_RELEASE=1 node scripts/configure.js) and of Leaflitter (ISO_RELEASE=1 node scripts/build.js), and Leaflitter's
// iPhone project step, leave out www/link.js, so no sign-in or sync code or text is in them; test builds have it. The
// deep link back from Home Assistant's sign-in is only in the Android debug (test) manifests. Built in a scratch copy of
// the repo's parts, so the real www folders are never touched while other tests read them.
const assert = require("assert");
const fs = require("fs"), path = require("path"), os = require("os");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const S = require("../app/www/sync.js");
const RL = require("../apps/shared/roomlink.js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "roomlink-"));
const cp = (rel) => { const to = path.join(tmp, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.cpSync(path.join(ROOT, rel), to, { recursive: true }); };
for (const p of ["app/www/haauth.js", "app/www/sync.js", "app/www/store.js", "app/www/isopodlogic.js", "app/www/reptilelogic.js", "app/www/sitter.js", "app/www/importer.js", "app/www/photokeeper.js", "app/www/appupdate.js", "app/www/carejobs.js", "app/www/drivebackup.js", "cards/shared.js", "cards/journal.js", "cards/isopod-room-card.js", "cards/phototimeline.js", "apps/shared", "apps/isopod/scripts", "apps/isopod/src", "apps/isopod/link", "apps/isopod/app.config.json", "apps/reptile/scripts", "apps/reptile/www", "apps/reptile/link", "apps/reptile/app.config.json"]) cp(p);
const HA_CODE = /auth\/authorize|auth-callback|api\/websocket|HAAuth|RoomLink|FishSync|SecureStoragePlugin|ha-auth|refresh_token|Sign Out Of Home Assistant|Undo Last Sync/;
// (Corkbark's Govee Sensors, www/rgovee.js, keep the keeper's Govee API key in the same encrypted store in store builds
// too: that file may name SecureStoragePlugin, and is checked for everything else; test6113)
const HA_CODE_GOVEE = new RegExp(HA_CODE.source.replace("|SecureStoragePlugin", ""));
const scan = (dir) => { const hits = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|html|json|css)$/.test(e.name) && (e.name === "rgovee.js" ? HA_CODE_GOVEE : HA_CODE).test(fs.readFileSync(p, "utf8"))) hits.push(path.relative(dir, p)); } })(dir); return hits; };
const run = (script, env) => execFileSync(process.execPath, [script], { cwd: path.dirname(path.dirname(script)), env: { ...process.env, ...env }, stdio: "pipe" }).toString();
try {
  // ---- Leaflitter ----
  const iso = path.join(tmp, "apps/isopod");
  run(path.join(iso, "scripts/build.js"), { ISO_RELEASE: "1" });
  assert.ok(!fs.existsSync(path.join(iso, "www/link.js")), "Leaflitter store build: no link.js");
  assert.deepStrictEqual(scan(path.join(iso, "www")), [], "Leaflitter store build: no Home Assistant link code or text");
  run(path.join(iso, "scripts/build.js"), { ISO_RELEASE: "" });
  const ilink = fs.readFileSync(path.join(iso, "www/link.js"), "utf8");
  assert.ok(/RoomLink/.test(ilink) && /LeaflitterLink/.test(ilink) && /HAAuth/.test(ilink), "Leaflitter test build: link.js has the link");
  assert.deepStrictEqual(scan(path.join(iso, "www")), ["link.js"], "only link.js has it");
  // the iPhone step removes it before cap sync (the rest of ios.js needs Xcode: only its first lines are checked)
  assert.ok(/fs\.rmSync\(path\.join\(here, "www", "link\.js"\)[^\n]*\nrun\("npx cap sync ios"\)/.test(fs.readFileSync(path.join(ROOT, "apps/isopod/scripts/ios.js"), "utf8")), "Leaflitter's iPhone project never gets link.js");
  // isoapp.js loads link.js only on a test build and never on an iPhone
  assert.ok(/function loadLink\(\) \{\n\s+if \(LINK \|\| !TEST \|\| IOS\) return;/.test(fs.readFileSync(path.join(ROOT, "apps/isopod/src/isoapp.js"), "utf8")));
  // the deep link is written only to the debug source set
  const andjs = fs.readFileSync(path.join(ROOT, "apps/isopod/scripts/android.js"), "utf8");
  const step = andjs.slice(andjs.indexOf("// 3b."), andjs.indexOf("// 4."));
  assert.ok(/write\(path\.join\(APP, 'src', 'debug', 'AndroidManifest\.xml'\)/.test(step) && /android:host="auth-callback"/.test(step), "Leaflitter: the debug manifest gets the deep link");
  assert.strictEqual(andjs.split('android:host="auth-callback"').length - 1, 1, "Leaflitter: and nothing else does");

  // ---- Corkbark ----
  const rep = path.join(tmp, "apps/reptile");
  run(path.join(rep, "scripts/configure.js"), { REPTILE_RELEASE: "1" });
  assert.ok(!fs.existsSync(path.join(rep, "www/link.js")), "Corkbark store build: no link.js");
  assert.deepStrictEqual(scan(path.join(rep, "www")), [], "Corkbark store build: no Home Assistant link code or text");
  run(path.join(rep, "scripts/configure.js"), { REPTILE_RELEASE: "" });
  assert.ok(/CorkbarkLink/.test(fs.readFileSync(path.join(rep, "www/link.js"), "utf8")), "Corkbark test build: link.js has the link");
  assert.deepStrictEqual(scan(path.join(rep, "www")), ["link.js"], "only link.js has it");
  assert.ok(/www\/link\.js/.test(fs.readFileSync(path.join(ROOT, "apps/reptile/.gitignore"), "utf8")), "link.js is never committed");
  const rapp = fs.readFileSync(path.join(ROOT, "apps/reptile/www/rapp.js"), "utf8");
  assert.ok(/if \(LINK \|\| storeBuild\(\) \|\| \(C && C\.getPlatform && C\.getPlatform\(\) === "ios"\)\) return;/.test(rapp), "rapp.js never loads it on a store build or an iPhone");
  assert.ok(/REPTILE_RELEASE=1 node scripts\/configure\.js/.test(fs.readFileSync(path.join(ROOT, "apps/reptile/ios/README.md"), "utf8")), "the iPhone steps build without the link");
  const mainM = fs.readFileSync(path.join(ROOT, "apps/reptile/android/app/src/main/AndroidManifest.xml"), "utf8");
  const dbgM = fs.readFileSync(path.join(ROOT, "apps/reptile/android/app/src/debug/AndroidManifest.xml"), "utf8");
  assert.ok(!/auth-callback/.test(mainM) && /android:scheme="\$\{authScheme\}" android:host="auth-callback"/.test(dbgM) && /manifestPlaceholders = \[authScheme: appConfig\.appId\]/.test(fs.readFileSync(path.join(ROOT, "apps/reptile/android/app/build.gradle"), "utf8")), "Corkbark: the deep link is in the debug manifest only");

  // ---- the Google Play cut (scripts/roomapp-store.js, as roomapps-play.yml runs it) on both store builds: it passes its
  // own check (no "Home Assistant", no owner unlock) and leaves no sync hook, loader or link file behind ----
  run(path.join(iso, "scripts/build.js"), { ISO_RELEASE: "1" });
  run(path.join(rep, "scripts/configure.js"), { REPTILE_RELEASE: "1" });
  fs.writeFileSync(path.join(rep, "www/build.json"), JSON.stringify({ number: 9, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: false }));
  for (const [dir, cfgFile] of [[path.join(iso, "www"), "apps/isopod/app.config.json"], [path.join(rep, "www"), "apps/reptile/app.config.json"]]) {
    const c = JSON.parse(fs.readFileSync(path.join(ROOT, cfgFile), "utf8"));
    const out = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), dir, "--name", c.appName, "--id", c.appId], { encoding: "utf8" });
    assert.strictEqual(out.status, 0, `${c.appName} store cut: ${out.stdout}${out.stderr}`);
    const all = require("../scripts/roomapp-store.js").files(dir).map((f) => fs.readFileSync(f, "utf8")).join("\n");
    assert.ok(!/loadLink|LINK\.|link\.js|linkHtml|linkTap|RoomLink|CorkbarkLink|LeaflitterLink/.test(all), `${c.appName} store cut: no sync hooks left`);
    assert.deepStrictEqual(scan(dir), [], `${c.appName} store cut: no Home Assistant link code or text`);
  }
  assert.ok(/working-directory: apps\/reptile\n\s+env:\n\s+REPTILE_RELEASE: "1"/.test(fs.readFileSync(path.join(ROOT, ".github/workflows/roomapps-play.yml"), "utf8")), "roomapps-play.yml builds Corkbark without link.js");

  // ---- the sign-in pages list exactly the redirect each app uses ----
  for (const [k, a] of Object.entries(RL.APPS)) {
    const page = fs.readFileSync(path.join(ROOT, `site/link/${k}/index.html`), "utf8");
    assert.deepStrictEqual([...page.matchAll(/rel="redirect_uri" href="([^"]+)"/g)].map((m) => m[1]), [a.redirect], `${k}: one redirect, the app's`);
    assert.ok(a.clientId.endsWith(`/${RL.PIN}/site/link/${k}/index.html`) && a.pagesClientId.endsWith(`/link/${k}/`), `${k}: client ids`);
    assert.ok(a.redirect.startsWith(JSON.parse(fs.readFileSync(path.join(ROOT, `apps/${k === "corkbark" ? "reptile" : "isopod"}/app.config.json`), "utf8")).appId + "://"), `${k}: the redirect is the app id`);
  }

  // ---- Siphon's engine is unchanged, and the room apps get their own lists ----
  assert.deepStrictEqual(S.LISTS, ["tanks", "log", "supplies"]);
  assert.strictEqual(S.ENTITY.deleted, "todo.fish_deleted");
  const cork = S.make(RL.APPS.corkbark.sync), leaf = S.make(RL.APPS.leaflitter.sync);
  assert.deepStrictEqual(cork.LISTS, ["animals", "log", "freezer", "supplies"]);
  assert.strictEqual(cork.ENTITY.animals, "todo.reptiles"); assert.strictEqual(leaf.ENTITY.tanks, "todo.isopods");
  // the card's deletion record for a bin says "bins": Leaflitter reads it for its "tanks" list, and writes "bins" back
  const J = JSON.stringify, it = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J(d) });
  const bin = it("p1", "Dairy Cow", { id: "b1", updated: 10 });
  const plan = leaf.planSync({ phone: { tanks: [bin], log: [], supplies: [], deleted: [] }, ha: { tanks: [], log: [], supplies: [], deleted: [it("h9", "b1", { id: "b1", list: "bins", deleted: 20, summary: "Dairy Cow", v: 1 })] }, base: { lists: { tanks: { b1: leaf.canon(bin) }, log: {}, supplies: {} }, markers: {} } });
  assert.ok(plan.phoneOps.some((o) => o.op === "remove" && o.list === "tanks" && o.uid === "p1"), "a bins record removes the colony");
  const p2 = leaf.planSync({ phone: { tanks: [], log: [], supplies: [], deleted: [] }, ha: { tanks: [bin], log: [], supplies: [], deleted: [] }, base: { lists: { tanks: { b1: leaf.canon(bin) }, log: {}, supplies: {} }, markers: {} }, phoneWins: true });
  const mk = p2.haOps.find((o) => o.op === "add" && o.list === "deleted");
  assert.ok(mk && JSON.parse(mk.description).list === "bins", "a record the phone deleted goes to Home Assistant as \"bins\"");
  // a sync that would remove many records with no deletion record waits for OK (Siphon's rule)
  const many = Array.from({ length: 8 }, (_, i) => it(`a${i}`, `Animal ${i}`, { id: `x${i}`, updated: 1 }));
  const base = cork.baseOf({ animals: many, log: [], freezer: [], supplies: [], deleted: [] });
  const p3 = cork.planSync({ phone: { animals: [], log: [], freezer: [], supplies: [], deleted: [] }, ha: { animals: many, log: [], freezer: [], supplies: [], deleted: [] }, base });
  assert.ok(cork.needsReview(p3, { animals: [] }, { animals: many }), "8 silent removals ask first");
  assert.strictEqual(cork.describeLists(p3.counts.byList.toHA), "8 animals removed");
  console.log("test1202 ok");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
