// R9: R8 blocker 2 in the real phone app (jsdom, runSync + after-sync recount + follow-up sync) and the real dashboard card
// on one fake Home Assistant. Starts synced: T has Guppy 3, Otocinclus 2. One device removes Otocinclus in Edit Tank; the
// other then logs on Otocinclus; then the remover changes Guppy to 7 in Edit Tank (save + Count, as the card does), so the
// remover's tank record wins. Sync.
// Run: node r9-gone-app.js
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
async function run(remover, logType, want) {
  const l = lists(), files = {};
  for (const k of ["tanks", "log", "supplies", "deleted"]) files[`fishroom/${k}.json`] = J(l[k]);
  files["fishroom/sync-state.json"] = J({ base: S.baseOf(l), lastSync: Date.now() - 60000 });
  const ha = fakeHA(l);
  const app = await bootApp(files, ha); await app.idle(); await tick(300);
  const pc = app.card(), dash = await dashboard(L.NEW, ha);
  const sync = async () => { app.$("ha_check").click(); await app.idle(); await tick(4600); await app.idle(); return app.syncline(); };
  const t0 = app.toasts.length;
  const ed = remover === "dashboard" ? dash.c : pc, lg = remover === "dashboard" ? pc : dash.c;
  const lsOf = () => P((remover === "dashboard" ? ha.lists : app.phone()).tanks[0].description).livestock.map((x) => ({ ...x }));
  const r1 = await ed._script("fish_tank_update", { tank: "t", changes: { livestock: lsOf().filter((x) => x.name !== "Otocinclus") } }); await tick(300);
  const r2 = await lg._script("fish_log", { tank: "t", type: logType, what: "Otocinclus", count: logType === "count" ? 5 : 1, ...(logType === "sale" ? { price: 1 } : {}) }); await tick(300);
  const r3 = await ed._script("fish_tank_update", { tank: "t", changes: { livestock: lsOf().map((x) => (x.name === "Guppy" ? { ...x, count: 7 } : x)) } }); await tick(300);
  const r4 = await ed._script("fish_log", { tank: "t", type: "count", what: "Guppy", count: 7, note: "Changed in Edit Tank (was 3)", extra: { hand: true } }); await tick(300);
  const sl = await sync();
  const p = view(numbers(app.phone())), h = view(numbers(ha.lists)), ok = p === want && h === want;
  console.log(`${ok ? "OK   " : "WRONG"} ${remover} removes Otocinclus; ${remover === "dashboard" ? "phone" : "dashboard"} logs ${logType} on it; ${remover} Guppy = 7 (its record wins); sync: ${p} | ${h}${ok ? "" : `   (want ${want})`}\n      ok ${[r1, r2, r3, r4].map((r) => r.ok).join(",")} · ${sl} · toasts ${J(app.toasts.slice(t0))}`);
  app.w.close(); dash.w.close();
}
(async () => {
  for (const rem of ["phone", "dashboard"]) {
    await run(rem, "added", "Guppy 7, Otocinclus 1");
    await run(rem, "count", "Guppy 7, Otocinclus 5");
    await run(rem, "loss", "Guppy 7");
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
