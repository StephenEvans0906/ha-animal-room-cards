// ZR finding: gear is joined per name and field, but its "when changed" stamp (`fat.equipmentList`) is one for the whole
// equipment list. When both sides cleaned the same filter, a later change to ANOTHER piece of gear on one side makes that
// side's older clean date win: the tank's last-cleaned date no longer matches the newest Filter Clean in the log.
//   REPO=<checkout> node zr-gear-stamp.js
const L = require("./z3lib.js"); const { Phone, Dash } = require("./devices.js"); const { J, P, REAL } = L; const MIN = 60000;
const find = (lists, list, id) => lists[list].find((x) => (P(x.description) || {}).id === id);
(async () => {
  let failed = 0;
  for (const other of [false, true]) {
    REAL.t = Date.UTC(2026, 11, 10, 17);
    const ha = L.makeHA(), out = { syncErrors: {}, recountNotes: [] };
    const A = await new Phone("phone", ha, L.rng(7), 0, out).start(), d = new Dash("dash", ha, L.rng(9), 0, out);
    const sync = async (ph) => { REAL.t += 5000; let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true }); return r; };
    await A.script("fish_tank_update", { tank: "Rack", add: true, changes: { wcDays: 7, equipmentList: [{ name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }, { name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }] } });
    await sync(A);
    A.online = false; REAL.t += 5 * MIN;
    await d.script("fish_log", { tank: "rack", type: "filter", what: "Sponge", date: "2026-12-08" });   // 1. dashboard: Sponge cleaned Dec 8
    REAL.t += 20 * MIN;
    await A.script("fish_log", { tank: "rack", type: "filter", what: "Sponge", date: "2026-12-09" });   // 2. phone (offline): Sponge cleaned Dec 9
    REAL.t += 20 * MIN;
    if (other) await d.script("fish_log", { tank: "rack", type: "filter", what: "Canister", date: "2026-12-10" }); // 3. dashboard: Canister cleaned
    A.online = true; REAL.t += 5 * MIN; const r = await sync(A); await sync(A);
    const g = (ls, n) => (P(find(ls, "tanks", "rack").description).equipmentList || []).find((x) => x.name === n).last;
    const ok = g(ha.view(), "Sponge") === "2026-12-09" && g(A.lists(), "Sponge") === "2026-12-09" && g(ha.view(), "Canister") === (other ? "2026-12-10" : "2026-11-01");
    if (!ok) failed++;
    console.log(`${ok ? "ok   " : "FAILS"} both cleaned the Sponge (dashboard Dec 8, then the offline phone Dec 9)${other ? ", then the dashboard cleaned the Canister" : ""}\n      sync ${r.status}; Sponge last: HA ${g(ha.view(), "Sponge")}, phone ${g(A.lists(), "Sponge")} (expected 2026-12-09, the newest Sponge clean in the log); Canister: HA ${g(ha.view(), "Canister")}; fat: ${J(P(find(ha.view(), "tanks", "rack").description).fat)}`);
  }
  console.log(failed ? `${failed} case(s) FAIL` : "all pass");
})();
