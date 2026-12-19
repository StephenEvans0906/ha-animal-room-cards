// R3 / "recount owed" after a cut-off sync (new in 634cdd0: recount-owed.json).
// Both sides log a Neon loss; the next sync is cut off right after the phone took Home Assistant's changes.
// A. network back, Sync Now x3: how many recounts run, and do the numbers end right?
// B. the app is killed at that point and opened again, still signed in
// C. killed, and opened again signed out (owedRecount at start)
// D. owed, but the next sync is refused while a review plan waits; then OK'd
const path = require("path");
const { boot, fakeHA, rec, tick, J, authFile, REPO } = require("./harness");
const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
const FishLogic = require(path.join(REPO, "app/www/fishlogic.js"));
const P = JSON.parse;
const today = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const tankOf = (items, id) => P(items.find((x) => P(x.description).id === id).description);
const neon = (items) => { const r = tankOf(items, "p29").livestock.find((x) => x.name === "Neon"); return r ? r.count : "(no row)"; };
async function haScript(ha, svc, data, now) {
  const st = await new Store(memoryBackend({})).load();
  for (const [n, eid] of Object.entries(ha.E)) { st.lists[n] = ha.lists[eid].map((x) => ({ ...x })); await st.saveList(n); }
  const r = await FishLogic.runScript(st, svc, data, { source: "ha", tz: -420, now });
  for (const [n, eid] of Object.entries(ha.E)) ha.lists[eid] = st.lists[n].map((x) => ({ uid: x.uid, summary: x.summary, status: x.status || "needs_action", description: x.description }));
  return r;
}
const dropOn = (ha, pred) => { ha.hooks.beforeCall = async (m) => { if (pred(m)) { ha.hooks.beforeCall = null; ha.sockets[ha.sockets.length - 1].drop(); const e = new Error("dropped"); e.silent = true; throw e; } }; };
const spy = (calls) => (w) => { const real = w.FishLogic.runScript; w.FishLogic.runScript = (s, svc, d, o) => { calls.push(svc); return real(s, svc, d, o); }; };
const nRe = (calls) => calls.filter((x) => x === "fish_recount").length;

// set up: linked, 10 Neon synced, a loss of 1 on the phone and 2 in HA, then a sync cut off after the phone took HA's changes
async function cutOff(calls) {
  const ha = fakeHA({});
  const h = await boot({ owner: true, ha, afterModules: spy(calls), files: { "fishroom/ha-auth.json": authFile(), "fishroom/tanks.json": J([rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [] })]) } });
  h.$("syncline").click(); h.$("sp_go").click(); await tick(500);
  await h.card()._script("fish_log", { tank: "p29", type: "added", what: "Neon", count: 10, as_new: true, date: today() });
  h.$("dataopen").click(); h.$("ha_check").click(); await tick(5500);
  await h.card()._script("fish_log", { tank: "p29", type: "loss", what: "Neon", count: 1, date: today() });
  const r = await haScript(ha, "fish_log", { tank: "p29", type: "loss", what: "Neon", count: 2, date: today() }, Date.now() + 1000);
  if (!r.ok) throw new Error(J(r));
  let wrote = false; dropOn(ha, (m) => { if (m.type === "call_service") wrote = true; return wrote && m.type === "todo/item/list"; });
  calls.length = 0;
  h.$("ha_check").click(); await tick(800);
  return { h, ha };
}

(async () => {
  const out = [];
  {
    const calls = []; const { h, ha } = await cutOff(calls);
    out.push(`A. cut off: phone Neon ${neon(h.lists("tanks"))} · recount-owed.json ${h.files["fishroom/recount-owed.json"] ? "written" : "empty"} · recounts so far ${nRe(calls)}`);
    calls.length = 0;
    h.$("ha_check").click(); await tick(6000);
    const a1 = nRe(calls);
    h.$("ha_check").click(); await tick(1500); h.$("ha_check").click(); await tick(1500);
    out.push(`   network back, Sync Now, wait 6 s, Sync Now x2: recounts ${a1} then ${nRe(calls) - a1} more · phone Neon ${neon(h.lists("tanks"))} · HA Neon ${neon(ha.lists["todo.fish_tanks"])} · owed file now ${J(h.files["fishroom/recount-owed.json"] || "")}`);
    h.w.close();
  }
  {
    // control: the same sync with no drop, to compare the number of recounts
    const calls = []; const ha = fakeHA({});
    const h = await boot({ owner: true, ha, afterModules: spy(calls), files: { "fishroom/ha-auth.json": authFile(), "fishroom/tanks.json": J([rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [] })]) } });
    h.$("syncline").click(); h.$("sp_go").click(); await tick(500);
    await h.card()._script("fish_log", { tank: "p29", type: "added", what: "Neon", count: 10, as_new: true, date: today() });
    h.$("dataopen").click(); h.$("ha_check").click(); await tick(5500);
    await h.card()._script("fish_log", { tank: "p29", type: "loss", what: "Neon", count: 1, date: today() });
    await haScript(ha, "fish_log", { tank: "p29", type: "loss", what: "Neon", count: 2, date: today() }, Date.now() + 1000);
    calls.length = 0; h.$("ha_check").click(); await tick(6000);
    out.push(`control (no drop): one Sync Now, wait 6 s: recounts ${nRe(calls)} · phone Neon ${neon(h.lists("tanks"))} · HA Neon ${neon(ha.lists["todo.fish_tanks"])}`);
    h.w.close();
  }
  for (const signedIn of [true, false]) {
    const calls = []; const { h, ha } = await cutOff(calls);
    const files = { ...h.files }; h.w.close();
    if (!signedIn) files["fishroom/ha-auth.json"] = "";
    const calls2 = [];
    const h2 = await boot({ owner: true, ha, files, afterModules: spy(calls2), settle: 6000 });
    out.push(`${signedIn ? "B" : "C"}. killed after the cut-off, opened again ${signedIn ? "signed in" : "signed out"}: recounts at start ${nRe(calls2)} · phone Neon ${neon(h2.lists("tanks"))} · HA Neon ${neon(ha.lists["todo.fish_tanks"])} · owed file ${J(h2.files["fishroom/recount-owed.json"] || "")} · toast "${h2.toast()}"`);
    if (signedIn) { calls2.length = 0; h2.$("dataopen").click(); h2.$("ha_check").click(); await tick(1500); out.push(`   then Sync Now: recounts ${nRe(calls2)} · phone Neon ${neon(h2.lists("tanks"))} · HA Neon ${neon(ha.lists["todo.fish_tanks"])}`); }
    h2.w.close();
  }
  console.log(out.join("\n"));
  require("fs").writeFileSync(__dirname + "/out/recount-owed.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
