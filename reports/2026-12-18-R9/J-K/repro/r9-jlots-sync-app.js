// R9: R8 blocker 1 across a sync, on J's upgraded data, with the real phone app (jsdom) and the real dashboard card on one
// fake Home Assistant. Shrimp Rack 1 / Cherry Shrimp ("lots"): the phone logs Sale 50 dated Dec 11 and Count 60, syncs;
// then the phone types "lots" again in Edit Tank and, before the next sync, the dashboard logs Loss 1 Cherry Shrimp (so its
// tank record is the newer one). Sync. Then Edit Entry on the Dec 11 Sale on each side, and a new Sale dated Dec 12.
// Variant B: the same, but no dashboard write (the phone's record wins) — the control.
// Run: node r9-jlots-sync-app.js   (needs out/ from build-old.js)
const L = require("./lib.js");
const { OUT, J, P, tick, numbers, fakeHA, dashboard } = L;
const { bootApp } = require("./applib.js");
const fs = require("fs"), path = require("path");
const oldFiles = P(fs.readFileSync(path.join(OUT, "old-phone-files.json"), "utf8"));
const oldHA = P(fs.readFileSync(path.join(OUT, "old-ha.json"), "utf8"));
const T = P(fs.readFileSync(path.join(OUT, "old-meta.json"), "utf8")).tankId;
async function run(dashWrites) {
  const files = {}; for (const [k, v] of Object.entries(oldFiles)) files[`fishroom/${k}`] = v;
  const ha = fakeHA(JSON.parse(JSON.stringify(oldHA))); const app = await bootApp(files, ha); await app.idle(); await tick(300);
  const pc = app.card(), dash = await dashboard(L.NEW, ha); const tid = T["Shrimp Rack 1"], K = "Shrimp Rack 1 / Cherry Shrimp";
  const sync = async () => { app.$("ha_check").click(); await app.idle(); await tick(4600); await app.idle(); return app.syncline(); };
  const out = [`== ${dashWrites ? "A: dashboard logs Loss 1 after the phone's text (dashboard record wins)" : "B: control, no dashboard write (phone record wins)"}`];
  const r1 = await pc._script("fish_log", { tank: tid, type: "sale", what: "Cherry Shrimp", count: 50, price: 100, cat: "Shrimp", date: "2026-12-11" }); await tick(200);
  await pc._script("fish_log", { tank: tid, type: "count", what: "Cherry Shrimp", count: 60 }); await tick(200);
  out.push(`phone Sale 50 dated Dec 11, Count 60; sync: ${await sync()} · phone ${J(numbers(app.phone())[K])} · dashboard ${J(numbers(ha.lists)[K])}`);
  const tank = P(app.phone().tanks.find((x) => P(x.description).id === tid).description);
  await pc._script("fish_tank_update", { tank: tid, changes: { livestock: tank.livestock.map((x) => (x.name === "Cherry Shrimp" ? { ...x, count: "lots" } : x)) } }); await tick(300);
  out.push(`phone Edit Tank "lots" again: shows ${J(numbers(app.phone())[K])} · textHist ${J(P(app.phone().tanks.find((x) => P(x.description).id === tid).description).livestock[0].base.textHist)}`);
  if (dashWrites) { const r = await dash.c._script("fish_log", { tank: tid, type: "loss", what: "Cherry Shrimp", count: 1 }); await tick(300); out.push(`dashboard Loss 1 Cherry Shrimp: ok ${r.ok}`); }
  const sl = await sync(); const row = (l) => P(l.tanks.find((x) => P(x.description).id === tid).description).livestock[0];
  out.push(`sync: ${sl} · phone ${J(numbers(app.phone())[K])} · dashboard ${J(numbers(ha.lists)[K])} · textHist phone ${J(row(app.phone()).base.textHist)} dashboard ${J(row(ha.lists).base.textHist)} · toasts ${J(app.toasts.slice(-1))}`);
  for (const [who, c, lists] of [["phone", pc, () => app.phone()], ["dashboard", dash.c, () => ha.lists]]) {
    const it = lists().log.find((x) => P(x.description).id === r1.id), old = P(it.description), d = { ...old, count: 46 };
    const r = await c._commitEdit("todo.fish_log", it, old, d, c._summaryFor(d, it.summary)); await tick(300);
    out.push(`  ${who} Edit Entry on the Dec 11 Sale 50 → 46: ${r && r.error ? "REFUSED " + r.error : "saved"}`);
  }
  const r4 = await pc._script("fish_log", { tank: tid, type: "sale", what: "Cherry Shrimp", count: 50, price: 100, cat: "Shrimp", date: "2026-12-12" }); await tick(200);
  out.push(`  phone new Sale 50 dated Dec 12 (the row showed "lots" then): ${r4.ok ? "saved" : "REFUSED " + r4.error}`);
  console.log(out.join("\n")); app.w.close(); dash.w.close();
}
(async () => { await run(true); await run(false); process.exit(0); })().catch((e) => { console.error(e); process.exit(1); });
