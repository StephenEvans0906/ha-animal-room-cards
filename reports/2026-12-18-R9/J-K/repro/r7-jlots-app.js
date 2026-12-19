// R7 new finding 1 in the real phone app (jsdom, J's upgraded data): Sale 50 Cherry Shrimp on the "lots" row, Count 60,
// then the card's own Edit Entry save (_commitEdit, as upgrade-ops.js uses) changing only the price.
// Run: node r7-jlots-app.js   (needs out/ from build-old.js)
const L = require("./lib.js");
const { OUT, J, P, tick, numbers, fakeHA } = L;
const { bootApp } = require("./applib.js");
const fs = require("fs"), path = require("path");
const oldFiles = P(fs.readFileSync(path.join(OUT, "old-phone-files.json"), "utf8"));
const oldHA = P(fs.readFileSync(path.join(OUT, "old-ha.json"), "utf8"));
const T = P(fs.readFileSync(path.join(OUT, "old-meta.json"), "utf8")).tankId;
(async () => {
  const files = {}; for (const [k, v] of Object.entries(oldFiles)) files[`fishroom/${k}`] = v;
  const ha = fakeHA(oldHA); const app = await bootApp(files, ha); await app.idle(); await tick(300);
  const pc = app.card(); const tid = T["Shrimp Rack 1"];
  const out = [];
  const r1 = await pc._script("fish_log", { tank: tid, type: "sale", what: "Cherry Shrimp", count: 50, price: 100, cat: "Shrimp" }); await tick(200);
  out.push(`phone Sale 50 ($100): ${J(r1).slice(0, 160)} · shows ${J(numbers(app.phone())["Shrimp Rack 1 / Cherry Shrimp"])}`);
  const r2 = await pc._script("fish_log", { tank: tid, type: "count", what: "Cherry Shrimp", count: 60 }); await tick(200);
  out.push(`phone Count 60: ok ${r2.ok} · shows ${J(numbers(app.phone())["Shrimp Rack 1 / Cherry Shrimp"])}`);
  const it = app.phone().log.find((x) => P(x.description).id === r1.id), old = P(it.description), d = { ...old, price: 120 };
  const summary = pc._summaryFor(d, it.summary);
  const r = await pc._commitEdit("todo.fish_log", it, old, d, summary); await tick(200);
  out.push(`phone Edit Entry, price $100 → $120 only: ${r && r.error ? "REFUSED " + r.error : "saved " + J(r)}`);
  out.push(`the entry's price now: ${P(app.phone().log.find((x) => P(x.description).id === r1.id).description).price}`);
  for (const ch of [{ count: 45 }, { date: "2026-12-17" }]) {
    const it2 = app.phone().log.find((x) => P(x.description).id === r1.id), old2 = P(it2.description), d2 = { ...old2, ...ch };
    const rr = await pc._commitEdit("todo.fish_log", it2, old2, d2, pc._summaryFor(d2, it2.summary)); await tick(200);
    out.push(`phone Edit Entry ${J(ch)}: ${rr && rr.error ? "REFUSED " + rr.error : "saved " + J(rr)} · entry now ${J((({ count, date }) => ({ count, date }))(P(app.phone().log.find((x) => P(x.description).id === r1.id).description)))}`);
  }
  console.log(out.join("\n")); app.w.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
