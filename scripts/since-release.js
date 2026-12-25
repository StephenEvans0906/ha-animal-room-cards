#!/usr/bin/env node
// What testers and customers don't have yet: for each app and store, the commits on this branch since the last store build
// (docs/launch/releases.json), limited to that app's folders. Writes docs/launch/SINCE-RELEASE.md and prints it.
// Usage: node scripts/since-release.js [--stdout]
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const R = JSON.parse(fs.readFileSync(path.join(root, "docs/launch/releases.json"), "utf8"));
const git = (args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const NAMES = { siphon: "Siphon", corkbark: "Corkbark", leaflitter: "Leaflitter" };
const STORES = { play: "Google Play", ios: "App Store" };
// commits that never change what a user sees
const QUIET = /\[skip ci\]|^(Merge |Tests?:|Test |CI:|Docs?:|ESTIMATES|test\d)/i;
const out = ["# Since The Last Store Release", "", `Made by \`node scripts/since-release.js\` on ${new Date().toISOString().slice(0, 10)} at \`${git(["rev-parse", "--short", "HEAD"])}\`. Each list is what that store's users don't have yet. Commits that only touch tests, docs or CI, and merges, are left out.`, ""];
for (const [app, cfg] of Object.entries(R)) {
  if (app.startsWith("_")) continue;
  out.push(`## ${NAMES[app] || app}`, "");
  for (const [store, rel] of Object.entries(STORES)) {
    if (!cfg[store]) { out.push(`### ${rel}`, "", "Not released yet: everything is new.", ""); continue; }
    const r = cfg[store];
    let log = [];
    try {
      log = git(["log", "--no-merges", "--format=%h\t%cs\t%s", `${r.commit}..HEAD`, "--", ...cfg.paths, ...(r.exclude || []).map((x) => `:!${x}`)]).split("\n").filter(Boolean)
        .map((l) => l.split("\t")).filter(([, , s]) => !QUIET.test(s));
    } catch (e) { out.push(`### ${rel}`, "", `⚠️ Couldn't read history from ${r.commit}: ${String(e.message).split("\n")[0]}`, ""); continue; }
    const label = store === "play" ? `${r.versionName} (versionCode ${r.versionCode}), ${r.track}` : `${r.version} (build ${r.build})`;
    out.push(`### ${rel}: last ${label}, from \`${r.commit}\` on ${r.date} (${r.status})`, "");
    out.push(log.length ? `${log.length} user-facing commit${log.length === 1 ? "" : "s"} since:` : "Nothing new since then.", "");
    for (const [h, d, s] of log) out.push(`- ${d} \`${h}\` ${s}`);
    out.push("");
  }
}
const text = out.join("\n");
if (!process.argv.includes("--stdout")) fs.writeFileSync(path.join(root, "docs/launch/SINCE-RELEASE.md"), text + "\n");
console.log(text);
