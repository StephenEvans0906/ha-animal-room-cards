// E11 shared timing helpers for the three apps: a ms clock that ignores the apps' fake Date, a settle (two animation
// frames and a timer turn), wait-until, a step recorder and an optional per-step CPU profile (PROF=1: inspector, the top
// functions by self time, so a profile names where a step's time goes without writing a .cpuprofile).
const fs = require("fs"), path = require("path");
const OUT = path.join(__dirname, "..", "out");
const hr = () => Number(process.hrtime.bigint()) / 1e6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function settle(w, n = 2) { for (let i = 0; i < n; i++) { await new Promise((r) => (w.requestAnimationFrame ? w.requestAnimationFrame(() => setTimeout(r, 0)) : setTimeout(r, 16))); } }
async function until(fn, max = 120000, every = 2) { const t = hr(); while (hr() - t < max) { let v; try { v = fn(); } catch (e) { v = false; } if (v) return v; await sleep(every); } return false; }
let session = null;
const post = (m, p) => new Promise((r, j) => session.post(m, p || {}, (e, x) => (e ? j(e) : r(x))));
async function profStart() { if (!process.env.PROF) return; if (!session) { const { Session } = require("inspector"); session = new Session(); session.connect(); await post("Profiler.enable"); await post("Profiler.setSamplingInterval", { interval: 500 }); } await post("Profiler.start"); }
async function profStop(n = 8) {
  if (!process.env.PROF || !session) return "";
  const { profile } = await post("Profiler.stop");
  const self = new Map(), byId = new Map(profile.nodes.map((x) => [x.id, x])), dt = profile.timeDeltas;
  profile.samples.forEach((id, i) => { const x = byId.get(id); const f = x.callFrame; const k = `${f.functionName || "(anon)"} ${String(f.url).split("/").slice(-2).join("/") || "(native)"}:${f.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (dt[i] || 0)); });
  const tot = [...self.values()].reduce((a, b) => a + b, 0) || 1;
  return [...self.entries()].filter(([k]) => !/^\(idle\)|^\(program\)|^\(garbage/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v / 1000)}ms ${Math.round((100 * v) / tot)}% ${k}`).join(" | ");
}
function recorder(name) {
  const rows = [], notes = [];
  const rec = (label, ms, extra = {}) => { const r = { label, ms: Math.round(ms), ...extra }; rows.push(r); console.log(`${label.padEnd(46)} ${String(Math.round(ms)).padStart(7)} ms ${Object.entries(extra).filter(([k]) => k !== "prof").map(([k, v]) => `${k}=${v}`).join(" ")}`); if (extra.prof) console.log("      prof: " + extra.prof); return r; };
  const note = (s) => { notes.push(s); console.log("  · " + s); };
  // time fn(), then wait for done() (if given) and a settle; PROF=1 adds the top functions of that step
  const step = async (label, w, fn, done, extra = {}) => {
    await profStart();
    const t0 = hr(); let err = "";
    try { await fn(); } catch (e) { err = String(e && e.message || e).slice(0, 160); }
    const sync = hr() - t0;
    let ok = true; if (done) ok = !!(await until(done));
    await settle(w);
    const ms = hr() - t0;
    const prof = await profStop();
    return rec(label, ms, { sync: Math.round(sync), ...(done && !ok ? { waited: "TIMEOUT" } : {}), ...(err ? { err } : {}), ...(typeof extra === "function" ? extra() : extra), ...(prof ? { prof } : {}) });
  };
  const save = (extra = {}) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name + ".json"), JSON.stringify({ rows, notes, ...extra, load: require("os").loadavg().map((x) => x.toFixed(2)).join(" ") }, null, 1)); };
  return { rows, notes, rec, note, step, save };
}
const mb = (n) => `${(n / 1048576).toFixed(2)} MB`;
module.exports = { hr, sleep, settle, until, recorder, profStart, profStop, mb, OUT };
