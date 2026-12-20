// ZR2 part B: tank settings changed through Home Assistant's own scripts (the dashboard with `use_scripts: true`, the
// Ask box, automations, voice), which keep the old `fat` (AGENTS.md: "Home Assistant's own scripts keep the old fat;
// such a change is timed by that record's `updated`"). The YAML scripts aren't in the repo, so their edit is modelled as
// test98 does: dict(old, **changes) with a new `updated`, fat untouched. Livestock logs on the dashboard use the card's
// own save path (fishlogic), which stamps no setting for a livestock entry (only `updated`).
//   REPO=<checkout> node zr2-ha-scripts.js        (DROPFAT=1: the YAML script drops `fat` instead of keeping it)
const L = require("./z3lib.js"); const { Phone, Dash } = require("./devices.js"); const { J, P, REAL } = L; const MIN = 60000;
const findIt = (lists, id) => lists.tanks.find((x) => (P(x.description) || {}).id === id);
// script.fish_tank_update / script.fish_log in Home Assistant, as test98 models them
function haScript(ha, id, changes) {
  const L0 = ha.lists[L.EID.tanks], i = L0.findIndex((x) => (P(x.description) || {}).id === id);
  const d = P(L0[i].description); if (process.env.DROPFAT) delete d.fat; // DROPFAT=1: a script that rebuilds the record without `fat`
  L0[i] = { ...L0[i], description: J({ ...d, ...changes, updated: Date.now() }) };
}
(async () => {
  let bad = 0;
  const run = async (name, { stamped, steps, get, want, why }) => {
    REAL.t = Date.UTC(2026, 11, 10, 17);
    const ha = L.makeHA(), out = { syncErrors: {}, recountNotes: [] };
    const A = await new Phone("phone", ha, L.rng(7), 0, out).start(), d = new Dash("dash", ha, L.rng(9), 0, out);
    const sync = async () => { REAL.t += 5000; let r = await A.haSync({ manual: true }); if (r.status === "review") r = await A.haSync({ manual: true, approve: true }); return r; };
    const gear = [{ name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }, { name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }];
    if (stamped === "added") await A.script("fish_tank_update", { tank: "Rack", add: true, changes: { wcDays: 7, food: "flakes", equipmentList: gear } });
    else if (stamped) { // build 88 stamps no setting when a tank is added (fishlogic.js:424 stamps edits only): one settings edit stamps it
      await A.script("fish_tank_update", { tank: "Rack", add: true, changes: { wcDays: 7, food: "flakes", equipmentList: gear } });
      await A.script("fish_tank_update", { tank: "rack", changes: { notes: "set up" } });
    }
    else { // a tank from before build 87 (or made by the HA script): no fat
      const t0 = Date.now() - 86400000;
      await A.store.applyOps([{ op: "add", list: "tanks", summary: "Rack", status: "needs_action", description: J({ id: "rack", name: "Rack", group: "Fish", wcDays: 7, food: "flakes", equipmentList: gear, livestock: [], updated: t0, v: 1 }) }]);
    }
    await sync();
    const ctx = { A, d, ha, haScript: (ch) => haScript(ha, "rack", ch), sync, MIN };
    for (const s of steps) { REAL.t += 10 * MIN; await s(ctx); }
    REAL.t += 10 * MIN; const r = await sync(); await sync();
    const hv = P(findIt(ha.view(), "rack").description), pv = P(findIt(A.lists(), "rack").description);
    const x = get(hv), y = get(pv), ok = J(x) === J(want) && J(y) === J(want);
    if (!ok) bad++;
    console.log(`${ok ? "ok   " : "FAILS"} ${name}\n      sync ${r.status}; HA ${J(x)}, phone ${J(y)} (expected ${J(want)}: ${why}); HA fat ${J(hv.fat || null)}`);
  };
  const offline = (c) => { c.A.online = false; }, online = (c) => { c.A.online = true; };
  // 1. never-stamped tank: the dashboard's script edit, then the offline phone logs on the tank (Z3 #2's case)
  await run("1  never-stamped tank: HA script sets water change 5 days; later the offline phone logs Added Neon 3", {
    stamped: false, get: (t) => t.wcDays, want: 5, why: "the only settings change (Z3 #2)",
    steps: [offline, (c) => c.haScript({ wcDays: 5 }), (c) => c.A.script("fish_log", { tank: "rack", type: "added", what: "Neon", count: 3 }), online] });
  await run("1b never-stamped tank: HA voice cleans the Sponge (script.fish_log); later the offline phone logs Added Neon 3", {
    stamped: false, get: (t) => t.equipmentList.find((g) => g.name === "Sponge").last, want: "2026-12-10", why: "the only gear change",
    steps: [offline, (c) => c.haScript({ equipmentList: [{ name: "Sponge", kind: "filter", every: 14, last: "2026-12-10" }, { name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }] }), (c) => c.A.script("fish_log", { tank: "rack", type: "added", what: "Neon", count: 3 }), online] });
  await run("1c never-stamped tank: HA script archives it; later the offline phone logs a Count", {
    stamped: false, get: (t) => !!t.archived, want: true, why: "the only settings change",
    steps: [offline, (c) => c.haScript({ archived: true }), (c) => c.A.script("fish_log", { tank: "rack", type: "count", what: "Neon", count: 3 }), online] });
  await run("1d never-stamped tank: HA script sets water change 5; the offline phone later sets food pellets (stamped)", {
    stamped: false, get: (t) => [t.wcDays, t.food], want: [5, "pellets"], why: "each side's own change",
    steps: [offline, (c) => c.haScript({ wcDays: 5 }), (c) => c.A.script("fish_tank_update", { tank: "rack", changes: { food: "pellets" } }), online] });
  // 2. stamped tank (a setting edited once in build 88): the same through scripts
  await run("2  stamped tank: HA script sets water change 5; later the offline phone logs Added Neon 3", {
    stamped: true, get: (t) => t.wcDays, want: 5, why: "the only settings change",
    steps: [offline, (c) => c.haScript({ wcDays: 5 }), (c) => c.A.script("fish_log", { tank: "rack", type: "added", what: "Neon", count: 3 }), online] });
  await run("2b stamped tank: HA script sets 5; later the dashboard card (fishlogic) logs Added; then the offline phone sets food", {
    stamped: true, get: (t) => [t.wcDays, t.food], want: [5, "pellets"], why: "each side's own change",
    steps: [offline, (c) => c.haScript({ wcDays: 5 }), (c) => c.d.script("fish_log", { tank: "rack", type: "added", what: "Neon", count: 3 }), (c) => c.A.script("fish_tank_update", { tank: "rack", changes: { food: "pellets" } }), online] });
  // 3. ZR blocker 2 through the scripts: the offline phone sets 3, then HA's script sets 5 and back to 7
  await run("3  stamped tank: offline phone sets water change 3; later HA script sets 5, then 7 again", {
    stamped: true, get: (t) => t.wcDays, want: 7, why: "the latest change (ZR blocker 2 through the scripts)",
    steps: [offline, (c) => c.A.script("fish_tank_update", { tank: "rack", changes: { wcDays: 3 } }), (c) => c.haScript({ wcDays: 5 }), (c) => c.haScript({ wcDays: 7 }), online] });
  await run("3b stamped tank: offline phone archives; later HA script archives and unarchives", {
    stamped: true, get: (t) => !!t.archived, want: false, why: "the latest change",
    steps: [offline, (c) => c.A.script("fish_tank_update", { tank: "rack", changes: { archived: true } }), (c) => c.haScript({ archived: true }), (c) => c.haScript({ archived: false }), online] });
  // 4. timed by the record's `updated`: a later unrelated save on the dashboard makes HA's older script change look newer
  await run("4  stamped tank: HA script sets 5; later the offline phone sets 3; later still the dashboard logs Added on the tank", {
    stamped: true, get: (t) => t.wcDays, want: 3, why: "the phone's change is later than the script's",
    steps: [offline, (c) => c.haScript({ wcDays: 5 }), (c) => c.A.script("fish_tank_update", { tank: "rack", changes: { wcDays: 3 } }), (c) => c.d.script("fish_log", { tank: "rack", type: "added", what: "Neon", count: 3 }), online] });
  // 5. gear piece by piece with a script clean
  await run("5  stamped tank: HA voice cleans the Sponge; later the offline phone cleans the Canister", {
    stamped: true, get: (t) => t.equipmentList.map((g) => g.last), want: ["2026-12-10", "2026-12-10"], why: "both cleans",
    steps: [offline, (c) => c.haScript({ equipmentList: [{ name: "Sponge", kind: "filter", every: 14, last: "2026-12-10" }, { name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }] }), (c) => c.A.script("fish_log", { tank: "rack", type: "filter", what: "Canister", date: "2026-12-10" }), online] });
  // 6. the card's default path (fishlogic stamps) for comparison: 5 then 7
  await run("6  stamped tank, dashboard card default path: offline phone sets 3; later the card sets 5, then 7", {
    stamped: true, get: (t) => t.wcDays, want: 7, why: "the latest change",
    steps: [offline, (c) => c.A.script("fish_tank_update", { tank: "rack", changes: { wcDays: 3 } }), (c) => c.d.script("fish_tank_update", { tank: "rack", changes: { wcDays: 5 } }), (c) => c.d.script("fish_tank_update", { tank: "rack", changes: { wcDays: 7 } }), online] });
  await run("6b never-stamped tank, dashboard card default path: the card sets 5; later the offline phone logs Added", {
    stamped: false, get: (t) => t.wcDays, want: 5, why: "the only settings change",
    steps: [offline, (c) => c.d.script("fish_tank_update", { tank: "rack", changes: { wcDays: 5 } }), (c) => c.A.script("fish_log", { tank: "rack", type: "added", what: "Neon", count: 3 }), online] });
  // 7. a tank just added in build 88 (Add Tank with its settings, no edit since): is it stamped?
  await run("7  tank just added on the phone in build 88 (no edit since): HA script sets 5; later the offline phone logs Added", {
    stamped: "added", get: (t) => t.wcDays, want: 5, why: "the only settings change (Z3 #2)",
    steps: [offline, (c) => c.haScript({ wcDays: 5 }), (c) => c.A.script("fish_log", { tank: "rack", type: "added", what: "Neon", count: 3 }), online] });
  // 8. the phone's earlier stamped change of another setting, then HA's script edit (only matters if the script drops fat)
  await run("8  stamped tank: the offline phone sets food pellets; later HA script sets water change 5", {
    stamped: true, get: (t) => [t.wcDays, t.food], want: [5, "pellets"], why: "each side's own change",
    steps: [offline, (c) => c.A.script("fish_tank_update", { tank: "rack", changes: { food: "pellets" } }), (c) => c.haScript({ wcDays: 5 }), online] });
  console.log(bad ? `${bad} FAIL` : "all pass");
})().catch((e) => { console.error(e); process.exit(2); });
