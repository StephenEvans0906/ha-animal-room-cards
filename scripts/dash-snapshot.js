// Writes test/fixtures/dash-snapshot.json: a fingerprint of every Home Assistant dashboard Fish Room screen that test510
// renders (test/dash-render.js), made from the card files of a git ref (default origin/next: the code before the app
// redesign). test510 renders today's cards the same way and fails if any dashboard screen differs, so the layout: "app"
// redesign can't change the dashboard card. Re-run after rebasing onto a newer base: node scripts/dash-snapshot.js [ref]
const fs = require("fs"), path = require("path"), os = require("os");
const { execFileSync } = require("child_process");
const D = require("../test/dash-render.js");
const ref = process.argv[2] || "origin/next";
const ROOT = path.join(__dirname, "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dash-"));
for (const f of ["shared.js", "calculators.js", "animal-room-cards.js"]) {
  try { fs.writeFileSync(path.join(dir, f), execFileSync("git", ["show", `${ref}:cards/${f}`], { cwd: ROOT, maxBuffer: 64 << 20 })); } catch (e) { if (f !== "calculators.js") throw e; }
}
D.render(dir).then((out) => {
  const sha = execFileSync("git", ["rev-parse", ref], { cwd: ROOT, encoding: "utf8" }).trim();
  fs.writeFileSync(path.join(ROOT, "test/fixtures/dash-snapshot.json"), JSON.stringify({ ref, sha, screens: D.hash(out) }, null, 1) + "\n");
  console.log(`dash-snapshot: ${Object.keys(out).length} screens from ${ref} (${sha.slice(0, 7)})`);
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
