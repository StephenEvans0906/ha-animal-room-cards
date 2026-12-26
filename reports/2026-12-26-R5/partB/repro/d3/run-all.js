// Runs every D3 repro in America/Phoenix, America/New_York (DST), Europe/Berlin (east of UTC, DST) and Asia/Tokyo
// (east of UTC), one at a time, and writes each output to ../out/<script>-<zone>.txt.
// Run: REPO=<checkout> node run-all.js   (about 4 minutes). R5: also runs the -r5 copies (Back = first day home) and
// siphon-autodose-app.js; outputs go to ../../out/d3.
const { spawnSync } = require("child_process");
const fs = require("fs"), path = require("path");
const ZONES = ["America/Phoenix", "America/New_York", "Europe/Berlin", "Asia/Tokyo"];
const SCRIPTS = ["siphon-away.js", "siphon-away-r5.js", "siphon-schedule.js", "siphon-pure.js", "siphon-cycling.js", "corkbark-away.js", "leaflitter-away.js", "leaflitter-away-r5.js", "siphon-autodose-app.js"];
const out = path.join(__dirname, "../../out/d3"); fs.mkdirSync(out, { recursive: true });
for (const s of SCRIPTS) for (const tz of ZONES) {
  const r = spawnSync(process.execPath, [path.join(__dirname, s)], { env: { ...process.env, TZ: tz }, encoding: "utf8", maxBuffer: 1 << 24 });
  const text = (r.stdout || "") + (r.stderr || "");
  fs.writeFileSync(path.join(out, `${s.replace(/\.js$/, "")}-${tz.replace(/\//g, "_")}.txt`), text);
  console.log(`${s} ${tz}: ${text.trim().split("\n").pop()}`);
}
