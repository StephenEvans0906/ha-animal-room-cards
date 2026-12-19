// Z7: where it starts to hurt. The same few steps at smaller sizes than the 200-tank set, 3 runs each (median).
// Run: REPO=<checkout> node --expose-gc --max-old-space-size=8000 sizes.js
const L = require("./lib.js");
L.ensureFlags(__filename);
const { tick } = L;
const SIZES = (process.env.SIZES || "5x200,20x250,50x400,100x250").split(",").map((s) => s.split("x").map(Number));
(async () => {
  console.log(`load ${L.load()}, factor ×${L.FACTOR}`);
  console.log("tanks × entries | entries | start | popup open | quick WC save | Search keystroke | (×4 est. in brackets)");
  for (const [nt, per] of SIZES) {
    const data = L.bigData({ tanks: nt, per, years: 10 });
    const st = []; let h;
    for (let i = 0; i < 3; i++) { if (h) h.w.close(); global.gc && global.gc(); h = await L.bootApp(data); st.push(h.start); }
    await tick(2500);
    const T = `Tank ${String(Math.ceil(nt / 2)).padStart(3, "0")}`;
    const op = []; for (let i = 0; i < 3; i++) { const t = performance.now(); h.openTank(T); op.push(performance.now() - t); h.close(); }
    const wc = []; for (let i = 0; i < 3; i++) { h.openTank(T); await tick(5); h.card()._lastTap = null; const n0 = h.toasts.length; const t = performance.now(); h.R().querySelector("[data-wc]").click(); await h.waitToast(n0); wc.push(performance.now() - t); await tick(60); h.close(); await tick(30); }
    h.R().getElementById("searchbtn").click(); const q = h.R().getElementById("sq");
    const sr = []; for (let i = 0; i < (nt * per > 30000 ? 1 : 3); i++) { const t = performance.now(); q.value = "neon"; q.dispatchEvent(new h.w.Event("input", { bubbles: true })); sr.push(performance.now() - t); q.value = ""; q.dispatchEvent(new h.w.Event("input", { bubbles: true })); }
    h.close(); h.w.close();
    const f = (a) => { const m = L.med(a); return `${m.toFixed(0)} ms (${(m * L.FACTOR / 1000).toFixed(1)} s)`; };
    console.log(`${String(nt).padStart(3)} × ${String(per).padStart(3)} | ${String(nt * per).padStart(6)} | ${f(st)} | ${f(op)} | ${f(wc)} | ${f(sr)}`);
  }
  console.log(`load ${L.load()}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
