// E5 finding (slow): where a tap's time goes at a breeder's scale. 60 bins, N log entries (scale.js's seed). Counts the calls
// to the card's _model() during one Today chip tap and one tab draw, and times one _model() call that is a cache hit: the
// cache key is every bin's and every log entry's full text joined into one string (cards/isopod-room-card.js:1188), so even a
// hit costs a pass over the whole log. Run: REPO=<checkout> node f8-model-cost.js [N]
const L = require("./lib.js"); const { tick } = L;
const src = require("fs").readFileSync(__dirname + "/scale.js", "utf8");
const mod = {}; new Function("require", "module", src.replace(/\(async \(\) => \{[^]*$/, "module.exports = state;"))(require, mod);
(async () => {
  const N = +process.argv[2] || 8000;
  const a = await L.boot({ files: mod.exports(N), now: "2027-12-28T19:00:00" });
  const C = a.card(), proto = Object.getPrototypeOf(C); let calls = 0, spent = 0; const orig = proto._model;
  proto._model = function () { calls++; const t = performance.now(); try { return orig.call(this); } finally { spent += performance.now() - t; } };
  const hit = () => { const t = performance.now(); orig.call(C); return Math.round(performance.now() - t); };
  hit(); console.log(`N=${N}: one _model() cache hit takes ${hit()} ms, ${hit()} ms, ${hit()} ms`);
  const run = async (label, fn) => { calls = 0; spent = 0; const t = performance.now(); await fn(); console.log(`${label}: ${Math.round(performance.now() - t)} ms in all, _model() called ${calls} times (${Math.round(spent)} ms inside it)`); };
  await run("Today tab draw", async () => { await L.closeAll(a); a.$('.iso-nav [data-tab="today"]').click(); });
  await L.today(a); const v = a.$('[data-tview="bin"]'); if (v) { v.click(); await tick(40); }
  const c = L.chips(a).find((x) => !x.done);
  await run(`one chip tap (${c.bin}: ${c.k}) until it shows done`, async () => { c.el.click(); for (let i = 0; i < 4000 && !L.chips(a).some((x) => x.bin === c.bin && x.k === c.k && x.done); i++) await tick(5); });
  await run("Colonies tab draw", async () => { await L.closeAll(a); a.$('.iso-nav [data-tab="colonies"]').click(); });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
