// The release notes gate is wired into every store upload: Siphon's iPhone submit script and workflow, the room apps'
// iPhone submit, and both Play workflows (after the build, before the bundle is published; skip_notes_check off by
// default and loud). The coverage files: Siphon iPhone 1.0.2 accounts for every change (Add A Job included), the next
// Corkbark / Leaflitter updates (iPhone 1.0.1 and Play) account for every change, Siphon's next Play update is started. RELEASES.md has the step.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const S = require("../scripts/ios-submit-siphon.js");
const R = require("../scripts/roomapp-ios/submit.js");
const { check, notesFrom } = require("../scripts/notes-check.js");
const failing = () => ({ ok: false, lines: ["notes-check siphon ios 1.0.2: FAILED", "      1060ea5 Add A Job"] });

function fake() {
  const calls = [];
  const ok = (data) => ({ ok: true, status: 200, json: async () => ({ data }) });
  async function fetch(url, opt) {
    const method = (opt && opt.method) || "GET", bare = url.replace("https://api.appstoreconnect.apple.com/", "").split("?")[0];
    calls.push({ method, bare });
    if (bare === "v1/apps/6851736963") return ok({ id: "6851736963", attributes: { bundleId: "app.siphon.tanks" } });
    if (bare === "v1/apps/6851736963/appStoreVersions") return ok([{ id: "v101", attributes: { versionString: "1.0.1", appStoreState: "READY_FOR_SALE", releaseType: "AFTER_APPROVAL" } }]);
    if (bare === "v1/apps/6851736963/reviewSubmissions") return ok([]);
    if (bare === "v1/builds") return ok([{ id: "b1", attributes: { version: "5034", processingState: "VALID", uploadedDate: "2026-12-30T05:00" } }]);
    return { ok: false, status: 404, json: async () => ({}) };
  }
  return { calls, fetch };
}

(async () => {
  // Siphon iPhone: --apply with a failing gate stops before Apple is asked anything
  let F = fake(), out = [];
  await assert.rejects(S.run({ version: "1.0.2", token: () => "t", log: (s) => out.push(s), fetch: F.fetch, apply: true, gate: failing }), /refused: the release notes/);
  assert.strictEqual(F.calls.length, 0, "nothing read from or sent to Apple");
  assert.ok(out.some((l) => l.includes("1060ea5 Add A Job")), "the gaps are printed");
  // ... and --resubmit too (it would pull the version back first)
  F = fake();
  await assert.rejects(S.run({ version: "1.0.2", token: () => "t", log: () => {}, fetch: F.fetch, apply: true, resubmit: true, gate: failing }), /refused: the release notes/);
  assert.strictEqual(F.calls.length, 0, "no pull-back either");
  // a dry run reports it, shows the plan, then fails; writes nothing
  F = fake(); out = [];
  await assert.rejects(S.run({ version: "1.0.2", token: () => "t", log: (s) => out.push(s), fetch: F.fetch, gate: failing }), /notes check failed/);
  assert.ok(out.some((l) => /FAILED/.test(l)) && out.some((l) => /Would: /.test(l)), out.join("\n"));
  assert.ok(F.calls.every((c) => c.method === "GET"), "the dry run only reads");
  // the gate gets the exact text the script would send, and the build's commit
  let seen = null;
  F = fake();
  await S.run({ version: "1.0.2", token: () => "t", log: () => {}, fetch: F.fetch, commit: "7ea6f9c", gate: (x) => { seen = x; return { ok: true, lines: [] }; } });
  assert.ok(seen && seen.commit === "7ea6f9c" && seen.whatsNew === S.notes(read("store/ios/release-1.0.2.md")).whatsNew, "the gate checks the text that is sent");
  assert.ok(/--commit=/.test(read("scripts/ios-submit-siphon.js")), "the script takes --commit=");

  // the room apps' iPhone submit: the same
  F = fake();
  await assert.rejects(R.run({ app: "corkbark", token: () => "t", log: () => {}, fetch: F.fetch, apply: true, gate: failing }), /refused: the release notes/);
  assert.strictEqual(F.calls.length, 0, "Corkbark: nothing sent to Apple");
  // 1.0 is the first release in the App Store (recorded in releases.json): nothing to check, no history needed
  for (const app of ["corkbark", "leaflitter"]) { const r = check({ app, store: "ios", version: "1.0" }); assert.ok(r.ok && /already recorded/.test(r.lines[0]), app + " 1.0"); }

  // the workflows: the gate before the submit / publish, after the build; full history; skip only on purpose
  const ios = read(".github/workflows/siphon-ios-submit.yml");
  assert.ok(ios.indexOf('node scripts/notes-check.js siphon ios --version "$VERSION"') > 0 && ios.indexOf("node scripts/notes-check.js") < ios.indexOf("node scripts/ios-submit-siphon.js"), "Siphon iPhone: the gate runs before the submit");
  assert.ok(/fetch-depth: 0/.test(ios) && /"--commit=\$COMMIT"/.test(ios), "full history; the build's commit is passed on");
  const sub = read(".github/workflows/roomapps-submit.yml");
  assert.ok(sub.indexOf("scripts/notes-check.js") > 0 && sub.indexOf("scripts/notes-check.js") < sub.indexOf("node scripts/roomapp-ios/submit.js") && /fetch-depth: 0/.test(sub), "room apps iPhone: the gate first");
  for (const [f, app] of [[".github/workflows/play.yml", "siphon"], [".github/workflows/roomapps-play.yml", '"$APP"']]) {
    const y = read(f);
    const gate = y.indexOf(`node scripts/notes-check.js ${app} play`);
    assert.ok(gate > 0, f + ": the gate");
    assert.ok(gate > y.indexOf("gradlew --no-daemon bundleRelease"), f + ": the bundle is built first (the build is never blocked)");
    assert.ok(gate < y.indexOf("actions/upload-artifact") && gate < y.indexOf("gh release upload"), f + ": before the bundle is published");
    assert.ok(/skip_notes_check:\n\s+description: "EMERGENCY ONLY[^\n]*\n\s+type: boolean\n\s+default: false/.test(y), f + ": skip_notes_check, off by default");
    assert.ok(/::warning::\$msg/.test(y) && /GITHUB_STEP_SUMMARY/.test(y) && /NOTES CHECK SKIPPED \(emergency\)/.test(y), f + ": a skip is loud (warnings, summary, release notes)");
    assert.ok(/fetch-depth: 0/.test(y), f + ": full history");
    assert.ok(!/echo[^\n]*secrets\./.test(y) && !/set -x/.test(y), f + ": no secret printed");
  }

  // the coverage files
  const dir = path.join(root, "docs/launch/notes");
  const files = Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => [f, JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))]));
  for (const [f, c] of Object.entries(files)) {
    assert.ok(["siphon", "corkbark", "leaflitter"].includes(c.app) && ["play", "ios"].includes(c.store) && c.version && /^[0-9a-f]{7,40}$/.test(c.since) && c.commits && Array.isArray(c.notes), f + " is well formed");
    for (const [k, v] of Object.entries(c.commits)) assert.ok(/^[0-9a-f]{7,40}$/.test(k) && v && typeof v.covers === "string" && v.subject, `${f} ${k}`);
    assert.ok(!/owner/i.test(JSON.stringify(c)), f + ": no banned word");
  }
  const s = files["siphon-ios-1.0.2.json"];
  assert.ok(s && s.since === "42ce1fd" && s.version === "1.0.2", "Siphon iPhone 1.0.2 since 1.0.1");
  const wn = notesFrom(root, s.notes[0]);
  assert.strictEqual(wn, S.notes(read("store/ios/release-1.0.2.md")).whatsNew + "", "the same block the submit script sends");
  const norm = (t) => t.replace(/[‘’]/g, "'").replace(/\s+/g, " ").toLowerCase();
  for (const [k, v] of Object.entries(s.commits)) {
    assert.ok(!/^TODO/i.test(v.covers), "1.0.2 has no TODO: " + k);
    if (!/^skip:/.test(v.covers)) assert.ok(norm(wn).includes(norm(v.covers)), `1.0.2 ${k}: "${v.covers}" is in What's New`);
  }
  assert.ok(/^Your own jobs/.test(s.commits["1060ea59"].covers), "Add A Job (1060ea59) is covered by Your own jobs");
  assert.ok(/^Tap a reminder/.test(s.commits["1e4347a6"].covers), "reminder taps are covered");
  const rel = JSON.parse(read("docs/launch/releases.json"));
  for (const [f, app, store, since] of [["corkbark-play-next.json", "corkbark", "play", rel.corkbark.play.commit], ["leaflitter-play-next.json", "leaflitter", "play", rel.leaflitter.play.commit],
    ["corkbark-ios-1.0.1.json", "corkbark", "ios", rel.corkbark.ios.commit], ["leaflitter-ios-1.0.1.json", "leaflitter", "ios", rel.leaflitter.ios.commit]]) {
    const c = files[f];
    assert.ok(c && c.app === app && c.store === store && (c.since === since || (rel[app][store].version !== "1.0" && /^[0-9a-f]{7,8}$/.test(c.since))) && Object.keys(c.commits).length > 0, f + " started from the 1.0 build (or, once a later version is out, still names where it started)");
  }

  for (const app of ["corkbark", "leaflitter"]) {
    const c = files[`${app}-ios-1.0.2.json`];
    assert.ok(c && c.app === app && c.store === "ios" && c.version === "1.0.2" && c.since === "ab24e9ea", `${app}-ios-1.0.2.json starts from the 1.0.1 build (ab24e9ea)`);
  }
  assert.ok(/^Thanks for using Corkbark! New in this update:\s*\n\s*\n• Govee sensors \(Pro\): live temperature and humidity, and charts that fill in/.test(notesFrom(root, files["corkbark-ios-1.0.2.json"].notes[0])), "Corkbark 1.0.2 leads with Govee");

  // the room apps' notes: under each store's limit, plain words, nothing banned
  for (const f of ["corkbark-play-next.json", "leaflitter-play-next.json", "corkbark-ios-1.0.1.json", "leaflitter-ios-1.0.1.json", "corkbark-ios-1.0.2.json", "leaflitter-ios-1.0.2.json"]) {
    const c = files[f], t = c.notes.map((n) => notesFrom(root, n)).join("\n");
    assert.ok(c.notes.length === 1 && t.length > 100 && t.length <= (c.store === "play" ? 500 : 4000), `${f}: What's New under the ${c.store} limit (${t.length})`);
    assert.ok(!/owner|Home Assistant|\bWC\b|\btick/i.test(t), `${f}: no banned word in What's New`);
    if (c.store === "ios") assert.ok(!/Google Play|Android/.test(t), `${f}: no other platform named`);
    for (const [k, v] of Object.entries(c.commits)) assert.ok(!/^TODO/i.test(v.covers), `${f} ${k}: no TODO`);
  }

  // with full history (not GitHub's shallow test checkout): the real check passes for what was submitted (build 5034)
  let shallow = true;
  try { shallow = execFileSync("git", ["rev-parse", "--is-shallow-repository"], { cwd: root, encoding: "utf8" }).trim() !== "false"; execFileSync("git", ["cat-file", "-e", "42ce1fd^{commit}"], { cwd: root, stdio: "ignore" }); } catch (e) { shallow = true; }
  if (!shallow) {
    // (as releases.json stood then: 1.0.1 live; Siphon has since moved on to 1.0.4)
    const then = JSON.parse(JSON.stringify(rel)); then.siphon.ios = { ...then.siphon.ios, version: "1.0.1", commit: "42ce1fd" }; delete then.siphon.ios.pending;
    const r = check({ app: "siphon", store: "ios", version: "1.0.2", commit: "7ea6f9c", releases: then });
    assert.ok(r.ok, r.lines.join("\n"));
    // the room apps' next updates (iPhone 1.0.1, the next Play build) have their notes written: every change accounted for
    for (const [app, store, version] of [["corkbark", "play", null], ["leaflitter", "play", null], ["corkbark", "ios", "1.0.1"], ["leaflitter", "ios", "1.0.1"], ["corkbark", "ios", "1.0.2"], ["leaflitter", "ios", "1.0.2"]]) {
      // (a 1.0.1 already live is checked as releases.json stood when it was built: 1.0 from e22d587, up to ab24e9ea)
      const live = version === "1.0.1" && rel[app].ios.version === "1.0.1";
      const then = JSON.parse(JSON.stringify(rel)); if (live) { then[app].ios = { ...then[app].ios, version: "1.0", commit: "e22d587" }; delete then[app].ios.pending; }
      const c = check({ app, store, version, ...(live ? { commit: "ab24e9ea", releases: then } : {}) });
      assert.ok(c.ok, c.lines.join("\n"));
    }
  } else console.log("  (shallow checkout: the history checks of the real coverage files are skipped here; test5404 covers the logic)");

  // the checklist
  const md = read("docs/launch/RELEASES.md");
  assert.ok(/node scripts\/notes-check\.js/.test(md) && /docs\/launch\/notes\//.test(md), "RELEASES.md has the notes check step");
  console.log("ok - test5405 notes gate wiring and coverage files");
})().catch((e) => { console.error(e); process.exit(1); });
