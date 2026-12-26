// R5 part E (5): the D3 Away Dates / schedule / cycling harnesses (copied here) run with Maintenance Days off and with
// three settings on; a check that passes with the setting off and fails with it on is listed. Output: ../out/away-<zone>.txt
// Run: REPO=<checkout> [TZ=<zone>] node run-away-maint.js     (about 3 minutes a zone)
const { spawnSync } = require("child_process");
const fs = require("fs"), path = require("path");
const TZ = process.env.TZ || "America/Phoenix";
const SCRIPTS = ["siphon-away.js", "siphon-schedule.js", "siphon-cycling.js", "corkbark-away.js", "leaflitter-away.js"];
const SETS = [null, '{"days":[1],"mode":"closest"}', '{"days":[6],"mode":"earlier"}', '{"days":[1,4],"mode":"later"}'];
const out = path.join(__dirname, "../out"); fs.mkdirSync(out, { recursive: true });
const lines = [];
const norm = (l) => l.replace(/^(PASS|FAIL)\s+/, "").replace(/\s+->.*$/, "").replace(/\d{4}-\d{2}-\d{2}/g, "D").slice(0, 160);
for (const s of SCRIPTS) {
  const base = {};
  for (const m of SETS) {
    const env = { ...process.env, TZ }; if (m) env.MAINT = m; else delete env.MAINT;
    const r = spawnSync(process.execPath, [path.join(__dirname, s)], { env, encoding: "utf8", maxBuffer: 1 << 24, timeout: 300000 });
    const text = (r.stdout || "") + (r.stderr || "");
    // (each check keyed by its words with dates left out and how many times those words came before, so repeats don't collide)
    const seen = {}; const keyed = text.split("\n").filter((l) => /^(PASS|FAIL)/.test(l)).map((l) => { const k0 = norm(l); seen[k0] = (seen[k0] || 0) + 1; return [`${k0}#${seen[k0]}`, l]; });
    const res = keyed.map((x) => x[1]);
    const pass = res.filter((l) => l.startsWith("PASS")).length, fail = res.filter((l) => l.startsWith("FAIL"));
    lines.push(`${s} MAINT=${m || "off"}: ${pass} pass, ${fail.length} fail${r.status ? ` (exit ${r.status})` : ""}`);
    if (!m) { keyed.forEach(([k, l]) => { base[k] = l.slice(0, 4); }); fail.forEach((l) => lines.push(`   off FAIL ${l.slice(6, 400)}`)); }
    else for (const [k, l] of keyed.filter((x) => x[1].startsWith("FAIL"))) { lines.push(`   ${base[k] === "PASS" ? "NEW " : base[k] === "FAIL" ? "same" : "new?"} FAIL ${l.slice(6, 700)}`); }
    if (!res.length) lines.push(`   no results: ${text.slice(-600)}`);
  }
}
fs.writeFileSync(path.join(out, `away-${TZ.replace(/\//g, "_")}.txt`), lines.join("\n") + "\n");
console.log(lines.join("\n"));
