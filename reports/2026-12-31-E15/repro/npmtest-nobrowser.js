// E15: run test/run.js's list one at a time (JOBS=1), and sort out the browser tests (need Playwright: covered by the build session).
// Usage: REPO=<checkout> node npmtest-nobrowser.js [startIndex]
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/e15w";
const src = fs.readFileSync(path.join(REPO, "test/run.js"), "utf8");
const tests = JSON.parse("[" + src.match(/const tests = \[(.*?)\];/)[1] + "]");
const uses = (f, seen = new Set()) => { // does the test (or a local file it requires) load Playwright?
  if (seen.has(f) || !fs.existsSync(f)) return false; seen.add(f);
  const s = fs.readFileSync(f, "utf8"); if (/require\(["']playwright["']\)/.test(s)) return true;
  for (const m of s.matchAll(/require\(["'](\.{1,2}\/[^"']+)["']\)/g)) { let p = path.resolve(path.dirname(f), m[1]); if (!p.endsWith(".js")) p += ".js"; if (uses(p, seen)) return true; }
  return false;
};
let ok = 0, fail = [], browser = [];
const t0 = Date.now();
for (const t of tests.slice(Number(process.argv[2] || 0))) {
  const f = path.join(REPO, "test", t + ".js");
  if (uses(f)) { browser.push(t); continue; }
  const r = spawnSync(process.execPath, [f], { cwd: REPO, encoding: "utf8", timeout: 180000, maxBuffer: 64 << 20 });
  const out = (r.stdout || "") + (r.stderr || "");
  const err = r.status !== 0 || /\b(TypeError|ReferenceError|SyntaxError|Uncaught|is not a function|Cannot read prop)/.test(out);
  if (err) { fail.push(t); console.log("FAIL " + t + (r.error ? " (" + r.error.code + ")" : "") + "\n" + out.split("\n").slice(-25).join("\n")); } else ok++;
}
console.log(`\nDONE ${ok} ok, ${fail.length} failed: ${fail.join(" ")}\nbrowser (skipped, build session): ${browser.length}: ${browser.join(" ")}\n${Math.round((Date.now() - t0) / 1000)} s`);
