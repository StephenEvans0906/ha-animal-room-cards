// ZR2 part B: a Home Assistant script change that wins a sync is saved with the losing side's older stamp, so a third
// device's change made between the two looks newer than the script change.
//   1. Rack (stamped: a setting was edited once in build 88) synced on HA, the phone and phone2; water change 7 days.
//   2. Both phones go offline. 10 min: the phone sets 3 days. 20 min: phone2 sets 9 days. 30 min: HA's own script
//      (dashboard with use_scripts: true, the Ask box, an automation) sets 5 days.
//   3. 40 min: the phone syncs (5 wins: the script change is the latest). 50 min: phone2 syncs.
//   Expected: 5 everywhere (the latest change). The script edit is modelled as test98 does: dict(old, **changes), fat kept.
//   REPO=<checkout> node zr2-script-stamp-3dev.js
const L = require("./z3lib.js"); const { Phone } = require("./devices.js"); const { J, P, REAL } = L; const MIN = 60000;
const findIt = (lists, id) => lists.tanks.find((x) => (P(x.description) || {}).id === id);
(async () => {
  REAL.t = Date.UTC(2026, 11, 10, 17);
  const ha = L.makeHA(), out = { syncErrors: {}, recountNotes: [] };
  const A = await new Phone("phone", ha, L.rng(7), 0, out).start(), B = await new Phone("phone2", ha, L.rng(8), 0, out).start();
  const sync = async (ph) => { REAL.t += 5000; let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true }); return r; };
  await A.script("fish_tank_update", { tank: "Rack", add: true, changes: { wcDays: 7 } });
  await A.script("fish_tank_update", { tank: "rack", changes: { notes: "set up" } });
  await sync(A); await sync(B); await sync(A);
  const t0 = REAL.t;
  REAL.t = t0 + 10 * MIN; await A.script("fish_tank_update", { tank: "rack", changes: { wcDays: 3 } });
  REAL.t = t0 + 20 * MIN; await B.script("fish_tank_update", { tank: "rack", changes: { wcDays: 9 } });
  REAL.t = t0 + 30 * MIN; { const Lt = ha.lists[L.EID.tanks], i = Lt.findIndex((x) => P(x.description).id === "rack"); const d = P(Lt[i].description); Lt[i] = { ...Lt[i], description: J({ ...d, wcDays: 5, updated: Date.now() }) }; }
  REAL.t = t0 + 40 * MIN; const r1 = await sync(A);
  const mid = P(findIt(ha.view(), "rack").description);
  console.log(`after the phone's sync: HA wcDays ${mid.wcDays}, fat.wcDays ${mid.fat.wcDays - t0} ms after start (the script change was at ${30 * MIN}, the phone's at ${10 * MIN})`);
  REAL.t = t0 + 50 * MIN; await sync(B); await sync(A); await sync(B);
  const v = [ha.view(), A.lists(), B.lists()].map((ls) => P(findIt(ls, "rack").description).wcDays);
  const ok = v.every((x) => x === 5);
  console.log(`${ok ? "ok   " : "FAILS"} HA ${v[0]}, phone ${v[1]}, phone2 ${v[2]} (expected 5: HA's script change at 30 min is the latest; phone2's 9 was at 20 min)`);
})().catch((e) => { console.error(e); process.exit(2); });
