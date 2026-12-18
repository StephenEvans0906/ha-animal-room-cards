// Repro for the findings about old entries after the upgrade, through the NEW phone app (card + app, real files):
//  1. which rows get a frozen baseline on their first touch (history doesn't add up under the new name matching)
//  2. deleting a two-year-old entry on a frozen row, though later Counts set the number since
//  3. deleting the old build's Edit Tank Count ("Changed in Edit Tank (was N)")
//  4. Edit Entry on an entry of a renamed row ("Cardinals") and on a voice entry ("guppies"): count, then date only
// Run: node repro-old-entries.js   (needs out/ from build-old.js)
const L = require("./lib.js");
const { OUT, J, P, tick, req, numbers, diffNumbers, fakeHA } = L;
const { bootApp } = require("./applib.js");
const fs = require("fs"), path = require("path");
const NFL = req(L.NEW, "app/www/fishlogic.js");
const oldFiles = P(fs.readFileSync(path.join(OUT, "old-phone-files.json"), "utf8"));
const oldHA = P(fs.readFileSync(path.join(OUT, "old-ha.json"), "utf8"));

(async () => {
  const out = {};
  // 1. frozen rows: log Added 1 on each row (nothing saved) and look at the baseline it makes
  const lists = { tanks: P(oldFiles["tanks.json"]), log: P(oldFiles["log.json"]), supplies: [], deleted: [] };
  out.frozenRows = [];
  for (const it of lists.tanks) { const t = P(it.description); for (const row of t.livestock || []) {
    const r = NFL.fishLog(lists, { tank: t.id, type: "added", what: row.name, count: 1 }, { now: Date.now() });
    const up = r.ops.find((o) => o.op === "update"); if (!up) continue;
    const b = (P(up.description).livestock.find((x) => x.name === row.name) || {}).base || {};
    if (Array.isArray(b.ids) && b.ids.length) out.frozenRows.push(`${it.summary} / ${row.name}: ${b.ids.length} old entries frozen into a baseline of ${J(b.n)}`);
  } }
  // boot the new app on the old files (it syncs once on start)
  const files = {}; for (const [k, v] of Object.entries(oldFiles)) files[`fishroom/${k}`] = v;
  const ha = fakeHA(oldHA);
  const app = await bootApp(files, ha); await app.idle(); await tick(300);
  const pc = app.card();
  const entries = () => app.phone().log.map((x) => ({ x, d: P(x.description) }));
  const run = async (label, fn) => { const t0 = app.toasts.length, n0 = numbers(app.phone()); const r = await fn(); await tick(300); return { step: label, entry: r, moved: diffNumbers(n0, numbers(app.phone())), toasts: app.toasts.slice(t0) }; };
  const steps = [];
  // 2. the first Added on Shrimp Rack 2 (Jan 2025); Counts on Jan 19 and Apr 19 2026 set the number since
  steps.push(await run("Delete the Jan 2025 Added 15 Blue Dream Shrimp (Shrimp Rack 2)", async () => {
    const o = entries().find(({ d }) => d.tankId === "shrimp-rack-2" && d.type === "added" && d.what === "Blue Dream Shrimp");
    const counts = entries().filter(({ d }) => d.tankId === "shrimp-rack-2" && d.type === "count").map(({ d }) => `${d.date} Count ${d.count}`);
    await pc._removeLog("todo.fish_log", o.x.uid, "Added"); return `${o.x.summary}; later: ${counts.join(", ")}`;
  }));
  // 3. the old build's Edit Tank Count on Guppy Grow-out
  steps.push(await run("Delete the old build's Edit Tank Count (Guppy Grow-out)", async () => {
    const o = entries().find(({ d }) => d.tankId === "guppy-grow-out" && d.type === "count" && /Changed in Edit Tank/.test(d.note || ""));
    await pc._removeLog("todo.fish_log", o.x.uid, "Count"); return `${o.x.summary} · note: ${o.d.note}`;
  }));
  // 4. Edit Entry: an entry of the renamed row, and a voice entry with a spoken name (the card's own commit path; UI where visible)
  const editVia = async (o, changes) => { const it = o.x, old = P(it.description), d = { ...old, ...changes }; const summary = pc._summaryFor(d, it.summary); const r = await pc._commitEdit("todo.fish_log", it, old, d, summary); pc._toast(r && r.error ? r.error : `✅ Saved: ${summary}${(r && r.note) || ""}`); return it.summary; };
  const card = entries().filter(({ d }) => d.what === "Cardinals" && d.type === "loss").pop();
  steps.push(await run("Edit Entry: a 'Cardinals' Loss (row renamed to Cardinal Tetra in the old build), count +1", () => editVia(card, { count: card.d.count + 1 })));
  steps.push(await run("Edit Entry: the same 'Cardinals' Loss, date one day earlier only", () => editVia(card, { date: new Date(Date.parse(card.d.date) - 864e5).toISOString().slice(0, 10) })));
  const gv = entries().filter(({ d }) => d.what === "guppies" && d.type === "sale").pop();
  steps.push(await run("Edit Entry: a voice Sale 'guppies' (Guppy Grow-out), price only", () => editVia(gv, { price: (gv.d.price || 0) + 1 })));
  steps.push(await run("Edit Entry: the same voice Sale 'guppies', date one day earlier only", () => editVia(gv, { date: new Date(Date.parse(gv.d.date) - 864e5).toISOString().slice(0, 10) })));
  out.steps = steps;
  console.log(J(out, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
