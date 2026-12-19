// R8: renames on one device, a log on the other, through the real phone app (jsdom, runSync + after-sync recount +
// follow-up sync) and the real dashboard card on one fake Home Assistant. Starts synced; rows Neon 10, Guppy 5, Otto 3.
// Run: node r8-rename-app.js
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
  const lg = [ent("added", "Neon", 5, "2026-01-01"), ent("added", "Neon", 5, "2026-02-01"), ent("added", "Guppy", 5, "2026-01-01"), ent("added", "Otto", 3, "2026-01-01")];
  return { tanks: [item({ id: "t", name: "T", livestock: [{ name: "Neon", count: 10 }, { name: "Guppy", count: 5 }, { name: "Otto", count: 3 }], updated: day("2026-02-01"), v: 1 }, "T")],
    log: lg.map((e) => item(e, `${e.date} · T · Added · ${e.what} · ${e.count}`)), supplies: [], deleted: [] };
}
const view = (nums) => Object.entries(nums).filter(([k]) => k.startsWith("T / ")).map(([k, v]) => `${k.slice(4)} ${J(v)}`).sort().join(", ");
async function run(label, editor, change, logWhat, want) {
  const l = lists(), files = {};
  for (const k of ["tanks", "log", "supplies", "deleted"]) files[`fishroom/${k}.json`] = J(l[k]);
  files["fishroom/sync-state.json"] = J({ base: S.baseOf(l), lastSync: Date.now() - 60000 });
  const ha = fakeHA(l);
  const app = await bootApp(files, ha); await app.idle(); await tick(300);
  const pc = app.card(), dash = await dashboard(L.NEW, ha);
  const sync = async () => { app.$("ha_check").click(); await app.idle(); await tick(4600); await app.idle(); return app.syncline(); };
  const t0 = app.toasts.length;
  const ed = editor === "dashboard" ? dash.c : pc, lg = editor === "dashboard" ? pc : dash.c;
  const tk = P((editor === "dashboard" ? ha.lists : app.phone()).tanks[0].description);
  const r1 = await ed._script("fish_tank_update", { tank: "t", changes: { livestock: change(tk.livestock.map((x) => ({ ...x }))) } }); await tick(300);
  const r2 = await lg._script("fish_log", { tank: "t", type: "loss", what: logWhat, count: 1 }); await tick(300);
  const sl = await sync();
  const p = view(numbers(app.phone())), h = view(numbers(ha.lists));
  const ok = p === want && h === want;
  console.log(`${ok ? "OK   " : "WRONG"} ${label}: ${p} | ${h}${ok ? "" : `   (want ${want})`}\n      edit ok ${r1.ok} · log ok ${r2.ok} · ${sl} · toasts ${J(app.toasts.slice(t0))}`);
  app.w.close(); dash.w.close();
}
const swap = (rs) => rs.map((x) => (x.name === "Neon" ? { ...x, name: "Guppy", renamedFrom: "Neon" } : x.name === "Guppy" ? { ...x, name: "Neon", renamedFrom: "Guppy" } : x));
const remRen = (rs) => rs.filter((x) => x.name !== "Guppy").map((x) => (x.name === "Neon" ? { ...x, name: "Guppy", renamedFrom: "Neon" } : x));
(async () => {
  await run("dashboard swaps Neon ↔ Guppy, phone Loss 1 Guppy later (phone record wins)", "dashboard", swap, "Guppy", "Guppy 10, Neon 4, Otto 3");
  await run("phone swaps Neon ↔ Guppy, dashboard Loss 1 Guppy later (dashboard record wins)", "phone", swap, "Guppy", "Guppy 10, Neon 4, Otto 3");
  await run("dashboard removes Guppy + renames Neon → Guppy, phone Loss 1 Neon later (phone record wins)", "dashboard", remRen, "Neon", "Guppy 9, Otto 3");
  await run("phone removes Guppy + renames Neon → Guppy, dashboard Loss 1 Neon later (dashboard record wins)", "phone", remRen, "Neon", "Guppy 9, Otto 3");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
