#!/usr/bin/env node
// The release notes gate: a store upload can't go out with a user-facing change its notes don't account for.
//   node scripts/notes-check.js <siphon|corkbark|leaflitter> <play|ios> [--commit <sha>] [--version <x.y.z>]
// It lists the user-facing commits (scripts/since-release.js) from the store's last recorded build (docs/launch/releases.json)
// up to the build's commit (default HEAD), and reads the coverage file for this upload, docs/launch/notes/<app>-<store>-<version>.json:
// each commit's short sha → the notes line that covers it, "skip: <reason>", or "TODO". It fails (exit 1) when
//   - a commit in the range has no entry (a change nobody decided about),
//   - an entry is still TODO, or a skip gives no reason,
//   - a covering line isn't in the notes text (the fenced block under the coverage file's section heading),
//   - an entry names a commit outside the range (a stale file; commits after --commit, still on this branch, are fine),
//   - the coverage file starts from a different commit than the store's last build (releases.json moved on).
// Which file: with --version, the one for that version (a version already recorded in releases.json with no file is a
// resubmission of that build: nothing new to check). Without it (Play: the version comes from the run number), the one
// whose "since" is the store's newest recorded build (pending, else live). The workflows need full history (fetch-depth: 0).
const fs = require("fs");
const path = require("path");
const { userFacing, readReleases } = require("./since-release.js");
const ROOT = path.join(__dirname, "..");
const DIR = "docs/launch/notes";

const vnum = (v) => String(v || "").split(".").map((x) => parseInt(x, 10) || 0);
const vcmp = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
const sameSha = (a, b) => !!a && !!b && (String(a).startsWith(String(b)) || String(b).startsWith(String(a)));
const norm = (s) => String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();

// the builds recorded for this app and store, newest last: [{ version, commit, pending }]
function recorded(rec, store) {
  if (!rec) return [];
  const ver = (r) => (store === "play" ? r.versionName : r.version);
  const out = [{ version: ver(rec), commit: rec.commit, pending: false }];
  if (rec.pending) out.push({ version: ver(rec.pending), commit: rec.pending.commit, pending: true });
  return out;
}

// the What's New text: the first fenced block under "## <section>" of a notes file
function notesFrom(root, src) {
  const f = path.join(root, src.file);
  if (!fs.existsSync(f)) throw new Error(`the notes file ${src.file} doesn't exist yet`);
  const text = "\n" + fs.readFileSync(f, "utf8");
  if (!src.section) return text;
  const i = text.indexOf("\n## " + src.section);
  if (i < 0) throw new Error(`${src.file} has no "## ${src.section}" section`);
  let sec = text.slice(i + 4 + src.section.length); const j = sec.indexOf("\n## "); if (j >= 0) sec = sec.slice(0, j);
  const m = /```[^\n]*\n([\s\S]*?)\n```/.exec(sec);
  if (!m || !m[1].trim()) throw new Error(`${src.file} "## ${src.section}" has no fenced What's New block`);
  return m[1];
}

function coverageFiles(root) {
  const d = path.join(root, DIR);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => f.endsWith(".json")).sort().map((f) => {
    const rel = `${DIR}/${f}`;
    try { return { rel, cov: JSON.parse(fs.readFileSync(path.join(d, f), "utf8")) }; }
    catch (e) { return { rel, error: `${rel} isn't valid JSON: ${e.message}` }; }
  });
}

// Returns { ok, lines: [plain text], ... }; never throws for a gate failure (only for a bad call).
function check({ app, store, version = null, commit = "HEAD", root = ROOT, releases = readReleases(root), notesText = null }) {
  const lines = [], fail = (s) => { lines.push("  ✗ " + s); res.ok = false; };
  const res = { ok: true, lines, file: null, commits: [], missing: [], todo: [], notInNotes: [], stale: [], later: [], covered: 0, skipped: 0 };
  const cfg = releases[app];
  if (!cfg || app.startsWith("_")) { lines.push(`notes-check: no app "${app}" in docs/launch/releases.json`); res.ok = false; return res; }
  if (!["play", "ios"].includes(store)) { lines.push(`notes-check: store must be play or ios, not "${store}"`); res.ok = false; return res; }
  const recs = recorded(cfg[store], store);
  const head = `notes-check ${app} ${store}${version ? " " + version : ""}`;
  const all = coverageFiles(root);
  for (const f of all.filter((x) => x.error)) lines.push(`  (${f.error})`);
  const mine = all.filter((x) => x.cov && x.cov.app === app && x.cov.store === store);

  // which coverage file, and the build it starts from
  let pick, base;
  if (version) {
    const older = recs.filter((r) => vcmp(r.version, version) < 0);
    base = older.length ? older[older.length - 1].commit : null;
    pick = mine.filter((x) => x.cov.version === version);
    if (!pick.length && recs.some((r) => vcmp(r.version, version) >= 0)) {
      lines.push(`${head}: ${version} is already recorded in docs/launch/releases.json (a resubmission of that build, or the first release): nothing new to check.`);
      return res;
    }
  } else {
    base = recs.length ? recs[recs.length - 1].commit : null;
    pick = mine.filter((x) => sameSha(x.cov.since, base));
  }
  if (!recs.length || !base) { lines.push(`${head}: FAILED`); fail(`no earlier ${store} build of ${app} in docs/launch/releases.json to compare with`); return res; }
  if (pick.length !== 1) {
    lines.push(`${head}: FAILED`);
    if (!pick.length) fail(`no coverage file for this upload: make ${DIR}/${app}-${store}-${version || "<version>"}.json with "since": "${base}" (the last ${store} build in docs/launch/releases.json)` +
      (mine.length ? `. Found ${mine.map((x) => `${x.rel} (version ${x.cov.version}, since ${x.cov.since})`).join(", ")}: a stale one starts from an older build` : ""));
    else fail(`more than one coverage file fits: ${pick.map((x) => x.rel).join(", ")}; keep one`);
    return res;
  }
  const { rel, cov } = pick[0];
  res.file = rel;
  if (!sameSha(cov.since, base)) { lines.push(`${head} (${rel}): FAILED`); fail(`the file starts from ${cov.since}, but the last ${store} build before ${version} is ${base} (docs/launch/releases.json): a stale file`); return res; }

  // the commits in this upload, and the ones after it still on this branch
  try {
    res.commits = userFacing({ app, store, from: cov.since, to: commit, root, releases });
    res.laterCommits = commit === "HEAD" ? [] : userFacing({ app, store, from: commit, to: "HEAD", root, releases });
  } catch (e) {
    lines.push(`${head} (${rel}): FAILED`);
    fail(`couldn't read the history from ${cov.since} to ${commit}: ${String(e.message).split("\n").find((l) => /fatal|error/i.test(l)) || String(e.message).split("\n")[0]} (a shallow checkout needs fetch-depth: 0)`);
    return res;
  }

  // the notes text
  let text = notesText, textErr = null;
  if (text == null) {
    try { text = (cov.notes || []).map((s) => notesFrom(root, s)).join("\n"); if (!(cov.notes || []).length) textErr = "the coverage file names no notes file yet"; }
    catch (e) { textErr = e.message; text = ""; }
  }
  const body = norm(text);

  const entries = Object.entries(cov.commits || {}).map(([k, v]) => ({ key: k, covers: typeof v === "string" ? v : v && v.covers, subject: v && v.subject }));
  const bad = entries.filter((e) => !/^[0-9a-f]{7,40}$/.test(e.key));
  const used = new Set();

  for (const c of res.commits) {
    const e = entries.find((x) => sameSha(c.sha, x.key) && x.key.length >= 7);
    if (!e) { res.missing.push(c); continue; }
    used.add(e.key);
    const cv = String(e.covers || "").trim();
    if (!cv || /^TODO\b/i.test(cv)) { res.todo.push(c); }
    else if (/^skip\b/i.test(cv)) { if (!/^skip:\s*\S/i.test(cv)) { res.todo.push({ ...c, noReason: true }); } else res.skipped++; }
    else if (textErr || !body.includes(norm(cv))) { res.notInNotes.push({ ...c, covers: cv }); }
    else res.covered++;
  }
  for (const e of entries.filter((x) => !used.has(x.key) && !bad.includes(x))) {
    const l = (res.laterCommits || []).find((c) => sameSha(c.sha, e.key));
    if (l) res.later.push(l); else res.stale.push(e);
  }

  const ok = !res.missing.length && !res.todo.length && !res.notInNotes.length && !res.stale.length && !bad.length;
  const range = `${res.commits.length} user-facing commit${res.commits.length === 1 ? "" : "s"} from ${cov.since} up to ${commit === "HEAD" ? "HEAD" : commit}`;
  if (ok) {
    lines.push(`${head} (${rel}): OK. ${range}, all accounted for (${res.covered} in the notes, ${res.skipped} skipped with a reason).`);
    if (res.later.length) lines.push(`  (${res.later.length} entr${res.later.length === 1 ? "y is" : "ies are"} for commits after ${commit}, not in this build: fine)`);
    return res;
  }
  res.ok = false;
  lines.push(`${head} (${rel}): FAILED. ${range}.`);
  if (textErr && res.notInNotes.length) lines.push(`  ✗ no notes text to check against: ${textErr}`);
  if (res.missing.length) lines.push(`  ✗ ${res.missing.length} commit${res.missing.length === 1 ? " isn't" : "s aren't"} in the coverage file (add each with the notes line that covers it, or "skip: <reason>"):`);
  for (const c of res.missing) lines.push(`      ${c.short} ${c.subject}`);
  if (res.todo.length) { lines.push(`  ✗ ${res.todo.length} still TODO (write the notes line, or "skip: <reason>"):`); for (const c of res.todo) lines.push(`      ${c.short} ${c.subject}${c.noReason ? " (a skip with no reason)" : ""}`); }
  if (res.notInNotes.length) { lines.push(`  ✗ ${res.notInNotes.length} covering line${res.notInNotes.length === 1 ? " isn't" : "s aren't"} in the notes text:`); for (const c of res.notInNotes) lines.push(`      ${c.short} "${c.covers}"`); }
  if (res.stale.length) { lines.push(`  ✗ ${res.stale.length} entr${res.stale.length === 1 ? "y names a commit" : "ies name commits"} outside ${cov.since}..${commit} (a stale file):`); for (const e of res.stale) lines.push(`      ${e.key} ${e.subject || ""}`.trimEnd()); }
  if (bad.length) { lines.push(`  ✗ entries that aren't short shas: ${bad.map((e) => e.key).join(", ")}`); }
  return res;
}

module.exports = { check, notesFrom, vcmp, DIR };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (n) => { const i = a.findIndex((x) => x === n || x.startsWith(n + "=")); if (i < 0) return null; const x = a[i]; return x.includes("=") ? x.slice(n.length + 1) : a[i + 1]; };
  const pos = a.filter((x, i) => !x.startsWith("--") && !["--commit", "--version"].includes(a[i - 1]));
  if (pos.length !== 2) { console.log("usage: node scripts/notes-check.js <siphon|corkbark|leaflitter> <play|ios> [--commit <sha>] [--version <x.y.z>]"); process.exit(1); }
  const r = check({ app: pos[0], store: pos[1], commit: opt("--commit") || "HEAD", version: opt("--version") || null });
  console.log(r.lines.join("\n"));
  process.exit(r.ok ? 0 : 1);
}
