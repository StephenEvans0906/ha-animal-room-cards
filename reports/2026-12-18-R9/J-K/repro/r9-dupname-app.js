// R9: the real phone app (jsdom, runSync + after-sync recount + follow-up sync) and the real dashboard card on one fake Home
// Assistant. Starts synced: T has Guppy 3, Otocinclus 2. One device removes Otocinclus in Edit Tank, then adds a new
// Otocinclus 4 in Edit Tank (as the card saves it: fish_tank_update with fresh, then a Count "Set in Edit Tank"); the other
// device then logs Added 1 Otocinclus (on its old row). Sync. Then the dashboard logs Sale 1 Otocinclus and the app syncs.
// Run: node r9-dupname-app.js
const L = require("./lib.js");
const { J, P, tick, numbers, fakeHA, dashboard } = L;
const { bootApp } = require("./applib.js");
const S = L.req(L.NEW, "app/www/sync.js");
const day = (d) => Date.parse(d + "T12:00:00-07:00");
let n = 0;
const ent = (type, what, count, date) => ({ id: `old-${++n}`, tankId: "t", type, what, count, date, sortKey: day(date), ts: day(date), source: "app", updated: day(date), v: 1 });
const item = (d, s) => ({ uid: `x${++n}`, summary: s, status: "needs_action", description: J(d) });
function lists() {
  n = 0;
  const lg = [ent("added", "Guppy", 3, "2026-11-01"), ent("added", "Otocinclus", 2, "2026-11-01")];
  return { tanks: [item({ id: "t", name: "T", livestock: [{ name: "Guppy", count: 3 }, { name: "Otocinclus", count: 2 }], updated: day("2026-11-01"), v: 1 }, "T")],
    log: lg.map((e) => item(e, `${e.date} · T · Added · ${e.what} · ${e.count}`)), supplies: [], deleted: [] };
}
const view = (nums) => Object.entries(nums).filter(([k]) => k.startsWith("T / ")).map(([k, v]) => `${k.slice(4)} ${J(v)}`).sort().join(", ");
const rowsRaw = (lists) => P(lists.tanks[0].description).livestock.map((x) => `${x.name} ${J(x.count)}`).join(", ");
async function run(editor) {
  const l = lists(), files = {};
  for (const k of ["tanks", "log", "supplies", "deleted"]) files[`fishroom/${k}.json`] = J(l[k]);
  files["fishroom/sync-state.json"] = J({ base: S.baseOf(l), lastSync: Date.now() - 60000 });
  const ha = fakeHA(l);
  const app = await bootApp(files, ha); await app.idle(); await tick(300);
  const pc = app.card(), dash = await dashboard(L.NEW, ha);
  const sync = async () => { app.$("ha_check").click(); await app.idle(); await tick(4600); await app.idle(); return app.syncline(); };
  const t0 = app.toasts.length;
  const ed = editor === "dashboard" ? dash.c : pc, lg = editor === "dashboard" ? pc : dash.c;
  const lsOf = () => P((editor === "dashboard" ? ha.lists : app.phone()).tanks[0].description).livestock.map((x) => ({ ...x }));
  const r1 = await ed._script("fish_tank_update", { tank: "t", changes: { livestock: lsOf().filter((x) => x.name !== "Otocinclus") } }); await tick(300);
  const r2 = await ed._script("fish_tank_update", { tank: "t", changes: { livestock: lsOf().concat([{ name: "Otocinclus", count: 4, fresh: true }]) } }); await tick(300);
  const r3 = await ed._script("fish_log", { tank: "t", type: "count", what: "Otocinclus", count: 4, note: "Set in Edit Tank", extra: { hand: true } }); await tick(300);
  const r4 = await lg._script("fish_log", { tank: "t", type: "added", what: "Otocinclus", count: 1 }); await tick(300);
  const sl = await sync();
  console.log(`${editor} removes Otocinclus, adds a new Otocinclus 4; ${editor === "dashboard" ? "phone" : "dashboard"} logs Added 1 Otocinclus; sync\n  phone: ${view(numbers(app.phone()))} | dashboard: ${view(numbers(ha.lists))}   (want Guppy 3, Otocinclus 4, Otocinclus 2 1 or similar: 5 Otocinclus in all)\n  saved rows: ${rowsRaw(app.phone())}\n  ok ${[r1, r2, r3, r4].map((r) => r.ok).join(",")} · ${sl} · toasts ${J(app.toasts.slice(t0))}`);
  const r5 = await dash.c._script("fish_log", { tank: "t", type: "sale", what: "Otocinclus", count: 1, price: 2 }); await tick(300);
  const sl2 = await sync();
  console.log(`  then dashboard Sale 1 Otocinclus (ok ${r5.ok}), sync: phone: ${view(numbers(app.phone()))} | dashboard: ${view(numbers(ha.lists))} · saved rows ${rowsRaw(ha.lists)}`);
  app.w.close(); dash.w.close();
}
(async () => { await run("phone"); await run("dashboard"); process.exit(0); })().catch((e) => { console.error(e); process.exit(1); });
