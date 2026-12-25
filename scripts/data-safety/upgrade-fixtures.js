#!/usr/bin/env node
// Data safety, updating over real data: makes test/fixtures/upgrade/<app>-<commit>.json, the phone storage an older build
// of each app leaves behind after a long, real-looking use (several animals / colonies / tanks, two years of log, photos,
// reminders on, Pro on, Pet Sitter Sheet details where that build has it, settings). Each older build runs from its own
// commit (git archive into a scratch folder) with that commit's own jsdom rig, so the storage is exactly what it wrote.
// test1800-test1802 load these into the current code and check that everything survives and still works.
//   node scripts/data-safety/upgrade-fixtures.js [corkbark|leaflitter|siphon ...]
// Needs the full git history (not CI's shallow clone), so the fixtures are committed and CI only reads them.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "../..");
const OUT = path.join(ROOT, "test/fixtures/upgrade");
// older builds where the storage or the backup changed (see docs/playbook/data-safety.md)
const BUILDS = {
  corkbark: [
    ["3d902a2", "first app storage (single photo file per animal, no samples)"],
    ["42ed69f", "first five minutes: samples, still one photo per animal"],
    ["89b0110", "photo timeline (photo-<id>.<at>.txt + photos-<id>.json)"],
    ["5fb4285", "Pet Sitter Sheet (db.settings.sitter)"],
  ],
  leaflitter: [
    ["a56859d", "first version"],
    ["17c0162", "photos in the backup file"],
    ["89b0110", "photo timeline"],
    ["5fb4285", "Pet Sitter Sheet"],
  ],
  siphon: [
    ["3f33c12", "Dec 24 build (first with the app rig)"],
    ["94727f5", "Stocking Planner"],
    ["974b0a3", "Pet Sitter Sheet (fishroom/sitter.json)"],
  ],
};
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(BUILDS);
fs.mkdirSync(OUT, { recursive: true });
for (const app of want) for (const [sha, why] of BUILDS[app]) {
  const tree = fs.mkdtempSync(path.join(os.tmpdir(), `upg-${app}-${sha}-`));
  const top = new Set(cp.execSync(`git ls-tree --name-only ${sha}`, { cwd: ROOT, encoding: "utf8" }).split("\n"));
  const parts = ["app", "cards", "apps", "test", "build"].filter((p) => top.has(p)).map((p) => (p === "app" ? "app/www" : p)).join(" ");
  cp.execSync(`git archive ${sha} ${parts} | tar -x -C ${JSON.stringify(tree)}`, { cwd: ROOT, shell: "/bin/bash" });
  fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(tree, "node_modules"));
  fs.mkdirSync(path.join(tree, "test"), { recursive: true });
  fs.copyFileSync(path.join(__dirname, "upgrade-fill.js"), path.join(tree, "test", "__fill.js"));
  const out = path.join(OUT, `${app}-${sha}.json`);
  const r = cp.spawnSync(process.execPath, [path.join(tree, "test", "__fill.js"), app, sha, why, out], { cwd: tree, encoding: "utf8", timeout: 240000 });
  if (r.status !== 0) { console.error(`FAIL ${app} ${sha}\n${(r.stdout || "").slice(-3000)}\n${(r.stderr || "").slice(-3000)}`); process.exitCode = 1; }
  else console.log(`ok   ${app} ${sha}: ${r.stdout.trim().split("\n").pop()}`);
  fs.rmSync(tree, { recursive: true, force: true });
}
