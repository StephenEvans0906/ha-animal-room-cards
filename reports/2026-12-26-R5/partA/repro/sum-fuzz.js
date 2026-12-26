// Sums the R5 fuzz outputs (../out/fuzz/<app>-*.txt): steps, sessions, stops, known counters, action counts.
const fs = require("fs"), path = require("path"); const D = path.resolve(process.argv[2] || path.join(__dirname, "../out/fuzz"));
// node sum-fuzz.js [folder]
for (const app of ["siphon", "corkbark", "leaflitter"]) {
  const files = fs.readdirSync(D).filter((f) => f.startsWith(app + "-") && f.endsWith(".txt")).sort();
  let steps = 0, sess = 0; const stops = [], known = {}, acts = {};
  for (const f of files) {
    const t = fs.readFileSync(path.join(D, f), "utf8");
    for (const m of t.matchAll(/^TOTAL (\d+) steps in (\d+) sessions/gm)) { steps += +m[1]; sess += +m[2]; }
    for (const m of t.matchAll(/^seed (\d+): (\d+) steps, \d+ s, FAIL (.*)$/gm)) stops.push(`${f}: seed ${m[1]} at ${m[2]}: ${m[3].slice(0, 160)}`);
    for (const m of t.matchAll(/^known findings hit: (\{.*\})$/gm)) for (const [k, v] of Object.entries(JSON.parse(m[1]))) known[k] = (known[k] || 0) + v;
    for (const m of t.matchAll(/^   known: (\{.*\})$/gm)) if (app === "siphon") for (const [k, v] of Object.entries(JSON.parse(m[1]))) known[k] = (known[k] || 0) + v;
    const a = t.match(/^actions: (\{.*\})$/m); if (a) for (const [k, v] of Object.entries(JSON.parse(a[1]))) { acts[k] = acts[k] || { n: 0, skip: 0 }; acts[k].n += v.n; acts[k].skip += v.skip; }
    const b = t.match(/^actions \(done\/tried\): (.*)$/m); if (b) for (const p of b[1].split(", ")) { const [k, v] = p.split(" "); const [d, tr] = v.split("/").map(Number); acts[k] = acts[k] || { n: 0, skip: 0 }; acts[k].n += d; acts[k].skip += tr - d; }
  }
  console.log(`== ${app}: ${files.length} files, ${sess} sessions, ${steps} steps`);
  console.log(`   stops: ${stops.length ? "\n     " + stops.join("\n     ") : "none"}`);
  console.log(`   known counters: ${JSON.stringify(known)}`);
  console.log(`   actions done (skipped): ${Object.entries(acts).map(([k, v]) => `${k} ${v.n}${v.skip ? ` (${v.skip})` : ""}`).join(", ")}`);
}
