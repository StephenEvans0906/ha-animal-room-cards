#!/usr/bin/env node
// What testers and customers don't have yet: for each app and store, the commits on this branch since the last store build
// (docs/launch/releases.json), limited to that app's folders. Writes docs/launch/SINCE-RELEASE.md and prints it.
// Usage: node scripts/since-release.js [--stdout]
// Also a module: userFacing({ app, store, from, to }) is the same list for one app and store (scripts/notes-check.js uses it).
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const readReleases = (root = ROOT) => JSON.parse(fs.readFileSync(path.join(root, "docs/launch/releases.json"), "utf8"));
const gitIn = (root) => (args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const NAMES = { siphon: "Siphon", corkbark: "Corkbark", leaflitter: "Leaflitter" };
const STORES = { play: "Google Play", ios: "App Store" };
// commits that never change what a user sees
const QUIET = /\[skip ci\]|^(Merge |Tests?:|Test |CI:|Docs?:|ESTIMATES|test\d)/i;

// The user-facing commits of one app in one store between two commits (from excluded, to included), newest first:
// [{ sha (full), short, date, subject }]. from defaults to that store's release commit in releases.json, to to HEAD.
function userFacing({ app, store, from, to = "HEAD", root = ROOT, releases = readReleases(root) }) {
  const cfg = releases[app];
  if (!cfg || app.startsWith("_")) throw new Error(`no app "${app}" in docs/launch/releases.json`);
  const r = cfg[store];
  if (!STORES[store]) throw new Error(`store must be play or ios, not "${store}"`);
  const base = from || (r && r.commit);
  if (!base) throw new Error(`${app} has no ${store} release in docs/launch/releases.json`);
  const out = gitIn(root)(["log", "--no-merges", "--format=%H\t%h\t%cs\t%s", `${base}..${to}`, "--", ...cfg.paths, ...((r && r.exclude) || []).map((x) => `:!${x}`)]);
  return out.split("\n").filter(Boolean).map((l) => l.split("\t")).filter(([, , , s]) => !QUIET.test(s))
    .map(([sha, short, date, subject]) => ({ sha, short, date, subject }));
}

function report(root = ROOT) {
  const R = readReleases(root), git = gitIn(root);
  const out = ["# Since The Last Store Release", "", `Made by \`node scripts/since-release.js\` on ${new Date().toISOString().slice(0, 10)} at \`${git(["rev-parse", "--short", "HEAD"])}\`. Each list is what that store's users don't have yet. Commits that only touch tests, docs or CI, and merges, are left out.`, ""];
  for (const [app, cfg] of Object.entries(R)) {
    if (app.startsWith("_")) continue;
    out.push(`## ${NAMES[app] || app}`, "");
    for (const [store, rel] of Object.entries(STORES)) {
      if (!cfg[store]) { out.push(`### ${rel}`, "", "Not released yet: everything is new.", ""); continue; }
      const r = cfg[store];
      let log = [];
      try { log = userFacing({ app, store, root, releases: R }); }
      catch (e) { out.push(`### ${rel}`, "", `⚠️ Couldn't read history from ${r.commit}: ${String(e.message).split("\n")[0]}`, ""); continue; }
      const label = store === "play" ? `${r.versionName} (versionCode ${r.versionCode}), ${r.track}` : `${r.version} (build ${r.build})`;
      out.push(`### ${rel}: last ${label}, from \`${r.commit}\` on ${r.date} (${r.status})`, "");
      out.push(log.length ? `${log.length} user-facing commit${log.length === 1 ? "" : "s"} since:` : "Nothing new since then.", "");
      for (const c of log) out.push(`- ${c.date} \`${c.short}\` ${c.subject}`);
      out.push("");
    }
  }
  return out.join("\n");
}
module.exports = { userFacing, report, readReleases, QUIET, NAMES, STORES };

if (require.main === module) {
  const text = report();
  if (!process.argv.includes("--stdout")) fs.writeFileSync(path.join(ROOT, "docs/launch/SINCE-RELEASE.md"), text + "\n");
  console.log(text);
}
