// P / airplane mode and pause/resume during a sync, and the recount after a sync.
// 1. network drops in the middle of writing to Home Assistant, then comes back
// 2. network drops after the phone took Home Assistant's changes, before the sync finished (the recount is skipped)
// 3. the recount after a sync fails: the toast says "Tap Sync Now To Try Again"; does Sync Now recount?
// 4. the app resumes in the middle of a sync
const path = require("path");
const { boot, fakeHA, rec, tick, J, authFile, REPO } = require("./harness");
const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
const FishLogic = require(path.join(REPO, "app/www/fishlogic.js"));
const P = JSON.parse;
const today = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const tankOf = (items, id) => P(items.find((x) => P(x.description).id === id).description);

async function linked(extra = {}) {
  const ha = fakeHA({});
  const h = await boot({ owner: true, ha, files: { "fishroom/ha-auth.json": authFile(), "fishroom/tanks.json": J([rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [] })]) }, ...extra });
  h.$("syncline").click(); h.$("sp_go").click(); await tick(500); // first sync, OK'd
  return { h, ha };
}
// what Home Assistant's dashboard would do: run the same rules on HA's lists
async function haScript(ha, svc, data, now) {
  const st = await new Store(memoryBackend({})).load();
  for (const [n, eid] of Object.entries(ha.E)) { st.lists[n] = ha.lists[eid].map((x) => ({ ...x })); await st.saveList(n); }
  const r = await FishLogic.runScript(st, svc, data, { source: "ha", tz: -420, now });
  for (const [n, eid] of Object.entries(ha.E)) ha.lists[eid] = st.lists[n].map((x) => ({ uid: x.uid, summary: x.summary, status: x.status || "needs_action", description: x.description }));
  return r;
}
const dropOn = (ha, pred) => { ha.hooks.beforeCall = async (m) => { if (pred(m)) { ha.hooks.beforeCall = null; ha.sockets[ha.sockets.length - 1].drop(); const e = new Error("dropped"); e.silent = true; throw e; } }; };

(async () => {
  const out = [];
  // ---- 1. drop in the middle of writing to Home Assistant ----
  {
    const { h, ha } = await linked();
    const card = h.card();
    for (let i = 0; i < 3; i++) await card._script("fish_log", { tank: "p29", type: "wc", pct: 10 + i });
    let adds = 0; dropOn(ha, (m) => m.service === "add_item" && ++adds === 2);
    h.$("dataopen").click(); h.$("ha_check").click(); await tick(500);
    out.push(`1. drop mid-write: phone log ${h.lists("log").length}, HA log ${ha.lists["todo.fish_log"].length} · status "${h.$("ha_status").textContent}" · msg "${h.msg()}"`);
    h.$("ha_check").click(); await tick(600);
    const ids = ha.lists["todo.fish_log"].map((x) => P(x.description).id);
    out.push(`   network back, Sync Now: phone log ${h.lists("log").length}, HA log ${ha.lists["todo.fish_log"].length} (distinct ids ${new Set(ids).size}) · msg "${h.msg()}"`);
    h.w.close();
  }
  // ---- 2. drop after the phone took Home Assistant's changes ----
  for (const drop of [false, true]) {
    const { h, ha } = await linked();
    const card = h.card(), calls = [];
    const real = h.w.FishLogic.runScript; h.w.FishLogic.runScript = (s, svc, d, o) => { calls.push(svc); return real(s, svc, d, o); };
    // 10 Neon added on the phone, synced to both sides
    await card._script("fish_log", { tank: "p29", type: "added", what: "Neon", count: 10, as_new: true, date: today() });
    h.$("dataopen").click(); h.$("ha_check").click(); await tick(5500); // sync, plus any follow-up after the recount
    // both sides log a loss on the same row before the next sync
    await card._script("fish_log", { tank: "p29", type: "loss", what: "Neon", count: 1, date: today() });
    const r = await haScript(ha, "fish_log", { tank: "p29", type: "loss", what: "Neon", count: 2, date: today() }, Date.now() + 1000);
    if (!r.ok) throw new Error(J(r));
    calls.length = 0;
    if (drop) { let wrote = false; dropOn(ha, (m) => { if (m.type === "call_service") wrote = true; return wrote && m.type === "todo/item/list"; }); }
    h.$("ha_check").click(); await tick(800);
    const first = `phone Neon ${tankOf(h.lists("tanks"), "p29").livestock[0].count} · recount ran: ${calls.includes("fish_recount")} · msg "${h.msg()}"`;
    calls.length = 0;
    h.$("ha_check").click(); await tick(5500); h.$("ha_check").click(); await tick(800);
    const logN = h.lists("log").map((x) => P(x.description)).filter((d) => d.what === "Neon");
    const replay = logN.reduce((n, d) => (d.type === "added" ? n + d.count : d.type === "loss" ? n - d.count : n), 0);
    out.push(`2. ${drop ? "drop after phone took HA's changes" : "control, no drop"}: first sync: ${first}`);
    out.push(`   network back, Sync Now x2: phone Neon ${tankOf(h.lists("tanks"), "p29").livestock[0].count}, HA Neon ${tankOf(ha.lists["todo.fish_tanks"], "p29").livestock[0].count}, log says ${replay} · recount ran: ${calls.includes("fish_recount")}`);
    h.w.close();
  }
  // ---- 3. the recount fails once; the toast says to tap Sync Now ----
  {
    const { h, ha } = await linked();
    const card = h.card(), calls = [];
    const real = h.w.FishLogic.runScript; let fail = true;
    h.w.FishLogic.runScript = (s, svc, d, o) => { calls.push(svc); if (svc === "fish_recount" && fail) { fail = false; return Promise.resolve({ ok: false, error: "storage busy" }); } return real(s, svc, d, o); };
    await card._script("fish_log", { tank: "p29", type: "added", what: "Neon", count: 10, as_new: true, date: today() });
    h.$("dataopen").click(); calls.length = 0; h.$("ha_check").click(); await tick(600);
    const t1 = h.toast();
    calls.length = 0; h.$("ha_check").click(); await tick(600);
    out.push(`3. recount failed: toast "${t1}" -> tapped Sync Now: recount ran again: ${calls.includes("fish_recount")} · msg "${h.msg()}"`);
    h.w.close();
  }
  // ---- 4. resume in the middle of a sync ----
  {
    const { h, ha } = await linked();
    await h.card()._script("fish_log", { tank: "p29", type: "wc", pct: 25 });
    ha.hooks.beforeCall = async (m) => { if (m.type === "todo/item/list") await tick(120); };
    ha.log.length = 0;
    h.$("dataopen").click(); h.$("ha_check").click(); await tick(60);
    await h.fire("resume", null, 10); await h.fire("resume", null, 10);
    await tick(2500); ha.hooks.beforeCall = null;
    out.push(`4. resume x2 mid-sync: syncs started ${ha.log.filter((x) => x === "auth/current_user").length}, HA log ${ha.lists["todo.fish_log"].length}, phone log ${h.lists("log").length} · line "${h.$("syncline").textContent}"`);
    h.w.close();
  }
  console.log(out.join("\n"));
  require("fs").mkdirSync(__dirname + "/out", { recursive: true });
  require("fs").writeFileSync(__dirname + "/out/lifecycle-sync.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
