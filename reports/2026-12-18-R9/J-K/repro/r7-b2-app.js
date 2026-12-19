// R7: R6 blocker 2 end to end: the NEW phone app (app.js in jsdom, runSync, its after-sync recount and follow-up sync)
// and the NEW dashboard Fish Room card, on one fake Home Assistant. Starts already synced.
// A: dashboard Delete of an old Added 5 on Neon (its first touch), then phone Added 2 Otto; Sync. Want Neon 5 both sides.
// B: the reverse (phone deletes, dashboard logs on Otto later). Want Neon 5.
// Run: node r7-b2-app.js   (REPO_NEW env; REPO_NEW=/root/w/r7-J/cae2d884app for the R6 code)
const L = require("./lib.js");
const { J, P, tick, numbers, fakeHA, dashboard } = L;
const { bootApp } = require("./applib.js");
const path = require("path");
const S = L.req(L.NEW, "app/www/sync.js");
const day = (d) => Date.parse(d + "T12:00:00-07:00");
let n = 0;
const ent = (type, what, count, date) => ({ id: `old-${++n}`, tankId: "t", type, what, count, date, sortKey: day(date), ts: day(date), source: "app", updated: day(date), v: 1 });
const item = (d, s) => ({ uid: `x${++n}`, summary: s, status: "needs_action", description: J(d) });
function lists() {
  n = 0;
  const lg = [ent("added", "Neon", 5, "2026-01-01"), ent("added", "Neon", 5, "2026-02-01"), ent("added", "Otto", 3, "2026-01-01")];
  return { tanks: [item({ id: "t", name: "T", livestock: [{ name: "Neon", count: 10 }, { name: "Otto", count: 3 }], updated: day("2026-02-01"), v: 1 }, "T")],
    log: lg.map((e) => item(e, `${e.date} · T · Added · ${e.what} · ${e.count}`)), supplies: [], deleted: [] };
}
async function run(label, dashFirst) {
  const l = lists(), files = {};
  for (const k of ["tanks", "log", "supplies", "deleted"]) files[`fishroom/${k}.json`] = J(l[k]);
  files["fishroom/sync-state.json"] = J({ base: S.baseOf(l), lastSync: Date.now() - 60000 });
  const ha = fakeHA(l);
  const app = await bootApp(files, ha); await app.idle(); await tick(300);
  const pc = app.card(), dash = await dashboard(L.NEW, ha);
  const sync = async () => { app.$("ha_check").click(); await app.idle(); await tick(4600); await app.idle(); return app.syncline(); };
  const oldNeon = ha.lists.log.find((x) => P(x.description).id === "old-2");
  const t0 = app.toasts.length;
  if (dashFirst) {
    await dash.c._removeItem("todo.fish_log", oldNeon); await tick(300);
    const afterDel = numbers(ha.lists)["T / Neon"];
    await tick(50);
    await pc._script("fish_log", { tank: "t", type: "added", what: "Otto", count: 2 }); await tick(300);
    var mid = `HA Neon after the dashboard delete: ${afterDel}; phone Neon before sync: ${numbers(app.phone())["T / Neon"]}`;
  } else {
    const pit = app.phone().log.find((x) => P(x.description).id === "old-2");
    await pc._removeItem("todo.fish_log", pit); await tick(300);
    const afterDel = numbers(app.phone())["T / Neon"];
    await tick(50);
    await dash.c._script("fish_log", { tank: "t", type: "added", what: "Otto", count: 2 }); await tick(300);
    var mid = `phone Neon after the phone delete: ${afterDel}; HA Neon before sync: ${numbers(ha.lists)["T / Neon"]}`;
  }
  const sl = await sync();
  const p = numbers(app.phone()), h = numbers(ha.lists);
  const got = `Neon ${J(p["T / Neon"])} | ${J(h["T / Neon"])} · Otto ${J(p["T / Otto"])} | ${J(h["T / Otto"])}`, want = "Neon 5 | 5 · Otto 5 | 5";
  console.log(`${got === want ? "OK   " : "WRONG"} ${label}: ${got}${got === want ? "" : `   (want ${want})`}\n      ${mid}\n      ${sl} · toasts ${J(app.toasts.slice(t0))}`);
  // a second sync changes nothing
  await sync(); const p2 = numbers(app.phone()), h2 = numbers(ha.lists);
  console.log(`      second sync: Neon ${J(p2["T / Neon"])} | ${J(h2["T / Neon"])}`);
  app.w.close(); dash.w.close();
}
(async () => {
  await run("A app: dashboard Delete old Added 5 Neon, phone Added 2 Otto later, Sync", true);
  await run("B app: phone Delete old Added 5 Neon, dashboard Added 2 Otto later, Sync", false);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
