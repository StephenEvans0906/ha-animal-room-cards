// E5: CPU profile of two Today chip taps with 60 bins and 8,000 log entries (inspector, no files written): the top functions by self time. Run: REPO=<checkout> node f8-profile.js
const L = require("./lib.js"); const { tick } = L;
const src = require("fs").readFileSync(__dirname + "/scale.js", "utf8"); const mod = {}; new Function("require", "module", src.replace(/\(async \(\) => \{[^]*$/, "module.exports = state;"))(require, mod);
(async () => { const a = await L.boot({ files: mod.exports(8000), now: "2027-12-28T19:00:00" }); await L.today(a); const v = a.$('[data-tview="bin"]'); if (v) { v.click(); await tick(40); }
 const { Session } = require("inspector"); const s = new Session(); s.connect(); const post = (m, p) => new Promise((r, j) => s.post(m, p || {}, (e, x) => (e ? j(e) : r(x))));
 await post("Profiler.enable"); await post("Profiler.start");
 for (let k = 0; k < 2; k++) { const c = L.chips(a).find((x) => !x.done); c.el.click(); for (let i = 0; i < 4000 && !L.chips(a).some((x) => x.bin === c.bin && x.k === c.k && x.done); i++) await tick(5); }
 const { profile } = await post("Profiler.stop");
 const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n])); const dt = profile.timeDeltas; const tot = new Map();
 profile.samples.forEach((id, i) => { const n = byId.get(id); const k = `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.split("/").slice(-1)[0]}:${n.callFrame.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (dt[i] || 0)); });
 const all = [...self.values()].reduce((p, q) => p + q, 0);
 console.log("total sampled ms", Math.round(all / 1000)); [...self.entries()].sort((p, q) => q[1] - p[1]).slice(0, 25).forEach(([k, v]) => console.log(String(Math.round(v / 1000)).padStart(6), "ms ", k));
 process.exit(0); })();
