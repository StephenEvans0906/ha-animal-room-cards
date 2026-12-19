// R8: the real phone app (jsdom) on J's upgraded data. Shrimp Rack 1 / Cherry Shrimp ("lots"): Sale 50 dated 2026-12-11,
// Count 60 today, then Edit Tank types "lots" again; then the card's own Edit Entry on that Sale.
// Run: node r8-jlots-retext-app.js   (needs out/ from build-old.js)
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
  const pc = app.card(); const tid = T["Shrimp Rack 1"], K = "Shrimp Rack 1 / Cherry Shrimp";
  const out = [];
  const r1 = await pc._script("fish_log", { tank: tid, type: "sale", what: "Cherry Shrimp", count: 50, price: 100, cat: "Shrimp", date: "2026-12-11" }); await tick(200);
  out.push(`phone Sale 50 ($100) dated Dec 11: ok ${r1.ok} · shows ${J(numbers(app.phone())[K])}`);
  const r2 = await pc._script("fish_log", { tank: tid, type: "count", what: "Cherry Shrimp", count: 60 }); await tick(200);
  out.push(`phone Count 60 today: ok ${r2.ok} · shows ${J(numbers(app.phone())[K])}`);
  const editE = async (label, ch) => {
    const it = app.phone().log.find((x) => P(x.description).id === r1.id), old = P(it.description), d = { ...old, ...ch };
    const r = await pc._commitEdit("todo.fish_log", it, old, d, pc._summaryFor(d, it.summary)); await tick(200);
    out.push(`  ${label} ${J(ch)}: ${r && r.error ? "REFUSED " + r.error : "saved"} · shows ${J(numbers(app.phone())[K])}`);
  };
  await editE("Edit Entry (after the Count)", { count: 45 });
  const tank = P(app.phone().tanks.find((x) => P(x.description).id === tid).description);
  const r3 = await pc._script("fish_tank_update", { tank: tid, changes: { livestock: tank.livestock.map((x) => (x.name === "Cherry Shrimp" ? { ...x, count: "lots" } : x)) } }); await tick(200);
  out.push(`phone Edit Tank: Cherry Shrimp "lots" again: ok ${r3.ok} · shows ${J(numbers(app.phone())[K])}`);
  await editE("Edit Entry", { count: 46 });
  await editE("Edit Entry", { count: 40 });
  await editE("Edit Entry", { date: "2026-12-12" });
  const r4 = await pc._script("fish_log", { tank: tid, type: "sale", what: "Cherry Shrimp", count: 50, price: 100, cat: "Shrimp", date: "2026-12-12" }); await tick(200);
  out.push(`phone new Sale 50 dated Dec 12 (the row showed "lots" then): ${r4.ok ? "saved" : "REFUSED " + r4.error}`);
  console.log(out.join("\n")); app.w.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
