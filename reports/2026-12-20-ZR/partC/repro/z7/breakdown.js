// Z7: where the time of a step goes, split into the app's own JavaScript (what a phone runs about the same way) and
// jsdom's DOM work (much slower here than a real WebView, so an over-estimate), plus renders, model builds and bytes
// written. Run: REPO=<checkout> node --expose-gc --max-old-space-size=8000 breakdown.js
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick } = L;
const inspector = require("inspector");
const sess = new inspector.Session(); sess.connect();
const post = (m, p) => new Promise((res, rej) => sess.post(m, p || {}, (e, r) => (e ? rej(e) : res(r))));
async function split(fn) {
  await post("Profiler.enable"); await post("Profiler.setSamplingInterval", { interval: 250 }); await post("Profiler.start");
  const t = performance.now(); await fn(); const ms = performance.now() - t;
  const { profile: pr } = await post("Profiler.stop");
  const byId = new Map(pr.nodes.map((n) => [n.id, n])); const c = { app: 0, dom: 0, gc: 0, idle: 0, other: 0 }; const fns = new Map();
  pr.samples.forEach((id, i) => {
    const us = pr.timeDeltas[i] || 0, cf = byId.get(id).callFrame, u = String(cf.url || "");
    let k = "other";
    if (cf.functionName === "(garbage collector)") k = "gc"; else if (cf.functionName === "(idle)" || cf.functionName === "(program)" || /inspector/.test(u)) k = "idle";
    else if (/node_modules/.test(u)) k = "dom"; else if (!u || /^(\d+|VM)/.test(u)) k = "app"; else if (/^node:/.test(u) || /lib\.js|breakdown\.js/.test(u)) k = "other"; else k = "app";
    c[k] += us; if (k === "app") { const f = `${cf.functionName || "(anon)"}:${cf.lineNumber + 1}`; fns.set(f, (fns.get(f) || 0) + us); }
  });
  const tot = Object.values(c).reduce((a, b) => a + b, 0) || 1; const sc = ms / tot;
  const top = [...fns.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f, v]) => `${f} ${(v * sc).toFixed(0)}ms`).join(", ");
  return { ms, app: c.app * sc, dom: c.dom * sc, gc: c.gc * sc, rest: (c.idle + c.other) * sc, top };
}
(async () => {
  const data = L.bigData(), photos = L.photoRows(data);
  if (process.env.START) { // app start, split the same way (3 runs)
    for (let i = 0; i < 3; i++) { let g; const s = await split(async () => { g = await L.bootApp(data, { photos }); }); console.log(`App start → 200 tiles | ${s.ms.toFixed(0)} | ${s.app.toFixed(0)} | ${s.dom.toFixed(0)} | ${s.gc.toFixed(0)} | ${s.rest.toFixed(0)} | | ${s.top}`); g.w.close(); global.gc && global.gc(); }
    process.exit(0);
  }
  const h = await L.bootApp(data, { photos }); await tick(3000);
  const card = h.card(), R = h.R, FS = h.w.Capacitor.Plugins.Filesystem;
  // count renders, model builds and bytes written
  const cnt = { r: 0, m: 0, w: 0, wb: 0 }; const oR = card._render, oB = card._buildModel, oW = FS.writeFile;
  card._render = function (...a) { cnt.r++; return oR.apply(this, a); };
  card._buildModel = function (...a) { cnt.m++; return oB.apply(this, a); };
  FS.writeFile = async (o) => { cnt.w++; cnt.wb += String(o.data || "").length; return oW(o); };
  const steps = [
    ["Open a tank popup", async () => { h.openTank("Tank 100"); }],
    ["Close it", async () => { h.close(); }],
    ["Open Money", async () => { R().getElementById("moneyopen").click(); }],
    ["Close Money", async () => { h.close(); }],
    ["Quick 💧 water change → toast", async () => { h.openTank("Tank 100"); await tick(5); card._lastTap = null; const n0 = h.toasts.length; Object.assign(cnt, { r: 0, m: 0, w: 0, wb: 0 }); R().querySelector("[data-wc]").click(); await h.waitToast(n0); }],
    ["Edit Tank save (notes only) → toast", async () => { h.close(); h.openTank("Tank 100"); await tick(5); R().getElementById("editbtn").click(); await tick(5); const n = R().getElementById("ed_notes"); n.value = "x" + Math.random(); n.dispatchEvent(new h.w.Event("input", { bubbles: true })); const n0 = h.toasts.length; Object.assign(cnt, { r: 0, m: 0, w: 0, wb: 0 }); R().getElementById("edsave").click(); await h.waitToast(n0); }],
  ];
  console.log("step | total ms | app JS ms | jsdom DOM ms | GC ms | other | renders, model builds, file writes (MB) | top app functions");
  for (const [name, fn] of steps) {
    for (let rep = 0; rep < 3; rep++) {
      Object.assign(cnt, { r: 0, m: 0, w: 0, wb: 0 });
      const s = await split(fn);
      if (rep === 2 || /toast/.test(name)) console.log(`${name} | ${s.ms.toFixed(0)} | ${s.app.toFixed(0)} | ${s.dom.toFixed(0)} | ${s.gc.toFixed(0)} | ${s.rest.toFixed(0)} | ${cnt.r} renders, ${cnt.m} model builds, ${cnt.w} writes ${(cnt.wb / 1e6).toFixed(1)} MB | ${s.top}`);
      if (/toast/.test(name)) { await tick(100); h.close(); h.close(); await tick(50); }
      else if (/^Open/.test(name) && rep < 2) h.close();
      else if (/^Close/.test(name) && rep < 2) { if (/Money/.test(name)) R().getElementById("moneyopen").click(); else h.openTank("Tank 100"); }
    }
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
