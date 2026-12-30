// The release notes gate (scripts/notes-check.js) on a small made-up repository: every user-facing commit since the
// store's last build must be in the coverage file, covered by a line that is really in the notes, or skipped with a reason.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { check, vcmp } = require("../scripts/notes-check.js");
const { userFacing } = require("../scripts/since-release.js");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "notes5404-"));
const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...a], { cwd: root, encoding: "utf8" }).trim();
const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); };
const commit = (f, msg) => { put(f, msg + Math.random()); git("add", "-A"); git("commit", "-q", "-m", msg); return git("rev-parse", "--short=8", "HEAD"); };
try {
  git("init", "-q");
  const base = commit("app/www/a.js", "First store build");
  const rel = (pending) => ({ siphon: { paths: ["app/"], ios: { version: "1.0.1", build: 1, commit: base, date: "2026-12-27", status: "x", exclude: ["app/android/"] }, play: { versionName: "1.0.9", versionCode: 9, commit: base, date: "2026-12-27", status: "x", ...(pending ? { pending } : {}) } } });
  put("docs/launch/releases.json", JSON.stringify(rel()));
  const jobs = commit("app/www/jobs.js", "Add A Job: your own jobs");
  const tap = commit("app/www/rem.js", "Reminders: a tap opens the tank");
  commit("app/www/x.test.js", "Tests: more checks"); // quiet: never needs an entry
  const droid = commit("app/android/y.kt", "Android only"); // excluded for iPhone, in Play
  commit("docs/z.md", "Outside the app's folders");
  const dash = commit("app/www/dash.js", "Dashboard only tweak");
  const notes = "# 1.0.2\n\n## What's New (Paste Into App Store Connect)\n\n```\n• Your own jobs: add any job to a tank.\n• Tap a reminder to open that tank’s page.\n```\n\n## Other\n\n```\n• A line from another section\n```\n";
  put("store/ios/release-1.0.2.md", notes);
  const cov = (commits, extra = {}) => put("docs/launch/notes/siphon-ios-1.0.2.json", JSON.stringify({ app: "siphon", store: "ios", version: "1.0.2", since: base, notes: [{ file: "store/ios/release-1.0.2.md", section: "What's New (Paste Into App Store Connect)" }], commits, ...extra }));
  const good = { [jobs]: { subject: "Add A Job", covers: "Your own jobs: add any job to a tank" }, [tap]: "Tap a reminder to open that tank's page.", [dash]: "skip: dashboard only" };
  const run = (o = {}) => check({ app: "siphon", store: "ios", version: "1.0.2", root, ...o });

  // the range: quiet, excluded and outside commits are left out
  assert.deepStrictEqual(userFacing({ app: "siphon", store: "ios", root }).map((c) => c.sha.slice(0, 8)), [dash, tap, jobs], "since-release's list, as a function");

  cov(good);
  let r = run();
  assert.ok(r.ok, r.lines.join("\n"));
  assert.ok(/OK\. 3 user-facing commits/.test(r.lines[0]) && r.covered === 2 && r.skipped === 1, r.lines.join("\n"));

  // a change nobody decided about: named with its sha and subject
  const { [jobs]: _j, ...noJobs } = good;
  cov(noJobs); r = run();
  assert.ok(!r.ok && r.missing.length === 1 && r.missing[0].sha.startsWith(jobs) && r.lines.some((l) => l.includes(jobs.slice(0, 7)) && l.includes("Add A Job: your own jobs")), r.lines.join("\n"));

  // TODO, and a skip with no reason
  cov({ ...good, [jobs]: "TODO" }); r = run(); assert.ok(!r.ok && r.todo.length === 1, "TODO fails");
  cov({ ...good, [dash]: "skip:" }); r = run(); assert.ok(!r.ok && r.todo.length === 1 && r.lines.some((l) => /skip with no reason/.test(l)), "skip needs a reason");

  // a covering line that isn't in the notes (or only in another section)
  cov({ ...good, [jobs]: "A line from another section" }); r = run();
  assert.ok(!r.ok && r.notInNotes.length === 1 && r.lines.some((l) => l.includes("not in the notes text") || l.includes("aren't in the notes") || l.includes("isn't in the notes")), r.lines.join("\n"));
  // the text the submit script would send wins over the file
  cov(good); r = run({ notesText: "• Tap a reminder to open that tank's page." });
  assert.ok(!r.ok && r.notInNotes.length === 1 && r.notInNotes[0].sha.startsWith(jobs), "checked against the text given");

  // a stale entry (a commit from before the range), and one after the build's commit (fine)
  cov({ ...good, [base]: "skip: old" }); r = run(); assert.ok(!r.ok && r.stale.length === 1, "stale entry fails");
  cov(good); r = run({ commit: tap });
  assert.ok(r.ok && r.later.length === 1 && r.commits.length === 2, "an entry for a commit after the build is fine: " + r.lines.join("\n"));

  // the file starts from the wrong build; no file; a version already recorded (a resubmission, or a first release)
  cov(good, { since: jobs }); r = run(); assert.ok(!r.ok && r.lines.some((l) => /stale file/.test(l)), r.lines.join("\n"));
  cov(good); r = run({ version: "1.0.3" }); assert.ok(!r.ok && r.lines.some((l) => /no coverage file/.test(l)), "no file fails");
  r = run({ version: "1.0.1" }); assert.ok(r.ok && /already recorded/.test(r.lines[0]), "a recorded version passes");

  // Play: no version; the file whose since is the newest recorded build (pending, else live)
  put("docs/launch/notes/siphon-play-next.json", JSON.stringify({ app: "siphon", store: "play", version: "next", since: base, notes: [{ file: "store/ios/release-1.0.2.md", section: "What's New (Paste Into App Store Connect)" }], commits: { ...good, [droid]: "skip: an Android line" } }));
  r = check({ app: "siphon", store: "play", root }); assert.ok(r.ok, r.lines.join("\n"));
  r = check({ app: "siphon", store: "play", root, releases: rel({ versionName: "1.0.10", commit: tap }) });
  assert.ok(!r.ok && r.lines.some((l) => /no coverage file/.test(l) && l.includes(tap)), "a pending build moves the start: " + r.lines.join("\n"));

  // no notes file yet: covered lines fail
  put("docs/launch/notes/siphon-play-next.json", JSON.stringify({ app: "siphon", store: "play", version: "next", since: base, notes: [], commits: { ...good, [droid]: "skip: an Android line" } }));
  r = check({ app: "siphon", store: "play", root }); assert.ok(!r.ok && r.lines.some((l) => /no notes/.test(l)), r.lines.join("\n"));

  // history that isn't there (a shallow checkout): a plain failure, never a pass
  cov(good, { since: base }); r = run({ commit: "0123456789abcdef0123456789abcdef01234567" });
  assert.ok(!r.ok && r.lines.some((l) => /couldn't read the history/.test(l)), r.lines.join("\n"));

  assert.ok(vcmp("1.0.10", "1.0.9") > 0 && vcmp("1.0", "1.0.0") === 0 && vcmp("1.0.1", "1.0.2") < 0, "version order");

  // the command: exit 1 on a bad call, 0 for a recorded first release (no history needed)
  const cli = (...a) => { try { execFileSync(process.execPath, [path.join(__dirname, "../scripts/notes-check.js"), ...a], { encoding: "utf8", stdio: "pipe" }); return 0; } catch (e) { return e.status; } };
  assert.strictEqual(cli("nosuchapp", "ios"), 1, "unknown app fails");
  assert.strictEqual(cli("corkbark"), 1, "usage fails");
  assert.strictEqual(cli("corkbark", "ios", "--version", "1.0"), 0, "Corkbark 1.0 is the first release: nothing to check");
  console.log("ok - test5404 release notes gate");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
