// R5 part E (7): the three app harnesses in four time zones, each fuzz starting near a clock change, a year end or
// Feb 29. Output: ../out/zones-<zone>-<script>.txt and a summary on stdout.
// Run: REPO=<checkout> node run-zones.js     (about 10 minutes)
const { spawnSync } = require("child_process");
const fs = require("fs"), path = require("path");
const out = path.join(__dirname, "../out"); fs.mkdirSync(out, { recursive: true });
const RUNS = [
  ["America/Phoenix", "2026-12-20"], // year end, no DST
  ["America/New_York", "2027-03-01"], // US spring change Mar 14 2027 (and Nov 7 with the longer runs)
  ["Europe/Berlin", "2027-10-20"], // EU Oct 31, US Nov 7 2027
  ["Asia/Tokyo", "2028-02-10"], // east of UTC; Feb 29 2028
  ["Pacific/Kiritimati", "2027-12-15"], // UTC+14; year end
];
const SCRIPTS = [["siphon-maint.js", { DAYS: "60", RUNS: "2" }], ["corkbark-maint.js", { DAYS: "120", RUNS: "4" }], ["leaflitter-maint.js", { DAYS: "60", RUNS: "2" }]];
const sum = [];
for (const [tz, start] of RUNS) for (const [s, extra] of SCRIPTS) {
  const r = spawnSync(process.execPath, [path.join(__dirname, s)], { env: { ...process.env, TZ: tz, START: start, SEED: String(start.replace(/-/g, "") % 1000), ...extra }, encoding: "utf8", maxBuffer: 1 << 24, timeout: 900000 });
  const text = (r.stdout || "") + (r.stderr || "");
  fs.writeFileSync(path.join(out, `zones-${tz.replace(/\//g, "_")}-${s.replace(/\.js$/, "")}.txt`), text);
  const fails = text.split("\n").filter((l) => l.startsWith("FAIL")).map((l) => "   " + l.slice(0, 220));
  sum.push(`${tz} from ${start} ${s}: ${text.split("\n").filter((l) => l.startsWith("PASS")).length} pass, ${fails.length} fail${r.status ? ` (exit ${r.status})` : ""}`, ...fails);
}
fs.writeFileSync(path.join(out, "zones-summary.txt"), sum.join("\n") + "\n");
console.log(sum.join("\n"));
