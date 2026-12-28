// R9 part L: isopod_log copy (IsoScripts.runScript) on inputs R8 didn't cap: Category text and length, pair on a plain sale,
// note (not capped on purpose), and the What / Buyer caps R8 added (200 kept, 201 refused).
// Run: REPO=<checkout> node r9L-voice.js → out/r9L-voice.txt
const { app, tick, show } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
(async () => {
  const a = await app(); const W = a.w;
  const run = async (label, inp) => {
    await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: [], supplies: [] });
    const r = await W.IsoScripts.runScript(a.A.store, "isopod_log", inp); await tick(100); a.A.local.notify(); await tick(100);
    const e = a.lists().log[0]; const d = e ? P(e) : null;
    say(`${label} → ${r && r.ok ? "ok" : `refused ${show(r && r.error)}`}${d ? ` · stored cat ${show(d.cat && d.cat.length > 40 ? `${d.cat.slice(0, 10)}…(${d.cat.length})` : d.cat)} pair ${show(d.pair && d.pair.length > 40 ? `(${d.pair.length} chars)` : d.pair)} what ${show(d.what && d.what.length)} · count ${show(P(a.lists().tanks[0]).count)}` : ""}`);
  };
  await run("Bought, cat of 5000 characters", { species: "Dairy Cow", event: "Bought", quantity: "5", price: "10", what: "Starter Culture", cat: "C".repeat(5000) });
  await run("Sold, cat \"Isopods\"", { species: "Dairy Cow", event: "Sold", quantity: "5", price: "10", cat: "Isopods" });
  await run("Sold, cat \"Teleporters\"", { species: "Dairy Cow", event: "Sold", quantity: "5", price: "10", cat: "Teleporters" });
  await run("Sold, pair of 5000 characters", { species: "Dairy Cow", event: "Sold", quantity: "5", price: "10", pair: "p".repeat(5000) });
  await run("Protein, cat \"Food\"", { species: "Dairy Cow", event: "Protein", cat: "Food" });
  await run("Bought, cat \"isopods\", Starter Culture 10", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: "isopods" });
  await run("Bought, cat \"Isopods\", Starter Culture 10", { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: "Isopods" });
  await run("Protein, what of 200", { species: "Dairy Cow", event: "Protein", what: "W".repeat(200) });
  await run("Protein, what of 201", { species: "Dairy Cow", event: "Protein", what: "W".repeat(201) });
  await run("Protein, what of 200 + outer spaces", { species: "Dairy Cow", event: "Protein", what: `  ${"W".repeat(200)}  ` });
  await run("Sold, buyer of 100 emoji (200 UTF-16 units)", { species: "Dairy Cow", event: "Sold", quantity: "1", price: "5", buyer: "🐛".repeat(100) });
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r9L-voice.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
