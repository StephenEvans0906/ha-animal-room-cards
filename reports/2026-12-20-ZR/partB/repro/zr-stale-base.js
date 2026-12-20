// ZR finding: after a phone sync that wrote its changes but didn't finish (connection lost on the read after the writes,
// or another device saved during it), the phone's last-sync copy is the older one. The next sync then takes what the
// phone just received as a change made on the phone, and it overwrites a newer change made on another device in
// between, whenever that newer value equals the old last-sync value (a setting changed and changed back, a Filter
// Clean deleted and logged again). Also covers a tank first received in such a sync (no last-sync copy at all).
//   REPO=<checkout> node zr-stale-base.js
const L = require("./z3lib.js"); const { Phone, Dash } = require("./devices.js"); const { J, P, REAL, S } = L; const MIN = 60000;
const find = (lists, list, id) => lists[list].find((x) => (P(x.description) || {}).id === id);
(async () => {
  let failed = 0;
  const cases = [
    { name: "water-change days 7 → 5 → 7 on the dashboard", first: (d) => d.script("fish_tank_update", { tank: "rack", changes: { wcDays: 5 } }), second: (d) => d.script("fish_tank_update", { tank: "rack", changes: { wcDays: 7 } }), get: (t) => t.wcDays, want: 7 },
    { name: "a Filter Clean deleted on the dashboard, then logged again", first: async (d, ha) => { const id = ha.view().log.map((x) => P(x.description)).find((x) => x.type === "filter").id; return d.script("fish_log_remove", { id }); }, second: (d) => d.script("fish_log", { tank: "rack", type: "filter", what: "Sponge", date: "2026-12-09" }), get: (t) => t.equipmentList.find((g) => g.name === "Sponge").last, want: "2026-12-09" },
  ];
  for (const c of cases) for (const how of ["cut", null]) {
    REAL.t = Date.UTC(2026, 11, 10, 17);
    const ha = L.makeHA(), out = { syncErrors: {}, recountNotes: [] };
    const A = await new Phone("phone", ha, L.rng(7), 0, out).start(), d = new Dash("dash", ha, L.rng(9), 0, out);
    const sync = async (ph) => { REAL.t += 5000; let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true }); return r; };
    await A.script("fish_tank_update", { tank: "Rack", add: true, changes: { wcDays: 7, equipmentList: [{ name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }] } });
    await A.script("fish_log", { tank: "rack", type: "filter", what: "Sponge", date: "2026-12-09" });
    await sync(A);
    REAL.t += 10 * MIN; await c.first(d, ha);                               // 1. the dashboard changes the tank
    if (how === "cut") { let k = 0; A.fault = { match: (m) => m.type === "todo/item/list" && ++k === 9, mode: "before" }; }
    REAL.t += MIN; const r1 = await sync(A);                                 // 2. the phone gets it (cut off after its writes)
    REAL.t += 10 * MIN; await c.second(d, ha);                              // 3. the dashboard changes it back
    REAL.t += 10 * MIN; const r2 = await sync(A); await sync(A);             // 4. the phone syncs normally
    const x = c.get(P(find(ha.view(), "tanks", "rack").description)), y = c.get(P(find(A.lists(), "tanks", "rack").description));
    const ok = x === c.want && y === c.want; if (!ok) failed++;
    console.log(`${ok ? "ok   " : "FAILS"} ${c.name}, the phone's sync in between ${how ? "cut off after its writes" : "plain"}\n      that sync: ${r1.status}${r1.err ? " (" + r1.err + ")" : ""}; last sync: ${r2.status}; HA ${J(x)}, phone ${J(y)} (expected ${J(c.want)}, the dashboard's latest)`);
  }
  // No cut-off sync at all: the offline phone changes a setting; later the dashboard changes the same setting and then
  // changes it back to what it was at the phone's last sync (A → B → A). The phone's older change wins.
  for (const [k, mine, mid] of [["wcDays", 3, 5], ["food", "pellets", "pellets"]]) {
    REAL.t = Date.UTC(2026, 11, 10, 17);
    const ha = L.makeHA(), out = { syncErrors: {}, recountNotes: [] };
    const A = await new Phone("phone", ha, L.rng(7), 0, out).start(), d = new Dash("dash", ha, L.rng(9), 0, out);
    const sync = async (ph) => { REAL.t += 5000; let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true }); return r; };
    await A.script("fish_tank_update", { tank: "Rack", add: true, changes: { wcDays: 7, food: "flakes" } });
    await sync(A);
    const was = k === "wcDays" ? 7 : "flakes";
    A.online = false; REAL.t += 10 * MIN;
    await A.script("fish_tank_update", { tank: "rack", changes: { [k]: mine } });          // 1. the offline phone: k = mine
    REAL.t += 10 * MIN; await d.script("fish_tank_update", { tank: "rack", changes: { [k]: mid } }); // 2. the dashboard: k = mid
    REAL.t += 10 * MIN; await d.script("fish_tank_update", { tank: "rack", changes: { [k]: was } }); // 3. the dashboard: back to `was`
    A.online = true; REAL.t += 10 * MIN; const r = await sync(A); await sync(A);
    const x = P(find(ha.view(), "tanks", "rack").description)[k], y = P(find(A.lists(), "tanks", "rack").description)[k];
    const ok = x === was && y === was; if (!ok) failed++;
    console.log(`${ok ? "ok   " : "FAILS"} ${k}: offline phone sets ${J(mine)}; 10 and 20 min later the dashboard sets ${J(mid)}, then ${J(was)} again; the phone syncs (${r.status})\n      HA ${J(x)}, phone ${J(y)} (expected ${J(was)}, the latest change)`);
  }
  console.log(failed ? `${failed} case(s) FAIL` : "all pass");
})();
