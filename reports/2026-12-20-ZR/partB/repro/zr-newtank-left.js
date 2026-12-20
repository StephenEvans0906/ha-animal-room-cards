// ZR new finding: a tank setting is still lost (Z3 finding 2) when the phone first got that tank in a sync that
// didn't finish cleanly (something "left": another device saved during it), so the tank isn't in the phone's last-sync
// copy and the three-way join (mergeTankFields) has nothing to compare with: the newer tank record wins whole.
//   REPO=<checkout> node zr-newtank-left.js
const L = require("./z3lib.js"); const { Phone, Dash } = require("./devices.js"); const { J, P, REAL, S } = L; const MIN = 60000;
const find = (lists, list, id) => lists[list].find((x) => (P(x.description) || {}).id === id);
(async () => {
  let failed = 0;
  for (const change of [{ archived: true }, { wcDays: 3, food: "repashy" }]) {
    for (const leftover of ["save", "cut", null]) {
      REAL.t = Date.UTC(2026, 11, 10, 17);
      const ha = L.makeHA(), out = { syncErrors: {}, recountNotes: [] };
      const A = await new Phone("phone", ha, L.rng(7), 0, out).start(), d = new Dash("dash", ha, L.rng(9), 0, out);
      const sync = async (ph) => { REAL.t += 5000; let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true }); return r; };
      await A.script("fish_tank_update", { tank: "Rack", add: true, changes: { wcDays: 7 } });
      await sync(A);
      // 1. the dashboard adds a new tank, Shelf, with fish
      REAL.t += MIN;
      await d.script("fish_tank_update", { tank: "Shelf", add: true, changes: { wcDays: 7, food: "flakes" } });
      await d.script("fish_log", { tank: "shelf", type: "added", what: "Neon", count: 5, as_new: true, date: "2026-12-10" });
      // 2. the phone syncs and gets Shelf; while it does, the dashboard logs a feed on Rack (after the phone's last read)
      let n = 0;
      if (leftover === "cut") { let k = 0; A.fault = { match: (m) => m.type === "todo/item/list" && ++k === 9, mode: "before" }; } // the connection drops on the read after the writes
      if (leftover === "save") ha.hook = async (who, m) => { if (who === "phone" && m.type === "todo/item/list" && ++n === 9) { ha.hook = null; await d.script("fish_log", { tank: "rack", type: "feed", date: "2026-12-10" }); } };
      REAL.t += MIN; const r1 = await sync(A); ha.hook = null;
      const st = P(A.files[S.STATE_FILE]) || {}, inBase = !!(st.base && st.base.lists && st.base.lists.tanks && st.base.lists.tanks["shelf"]);
      // 3. the phone goes offline and changes Shelf; 20 minutes later the dashboard logs on Shelf; the phone syncs
      A.online = false; REAL.t += 5 * MIN;
      const ra = await A.script("fish_tank_update", { tank: "shelf", changes: change });
      REAL.t += 20 * MIN;
      await d.script("fish_log", { tank: "shelf", type: "added", what: "Neon", count: 1, date: "2026-12-10" });
      A.online = true; REAL.t += 5 * MIN; const r2 = await sync(A); await sync(A);
      const x = P(find(ha.view(), "tanks", "shelf").description), y = P(find(A.lists(), "tanks", "shelf").description);
      const kept = Object.entries(change).every(([k, v]) => x[k] === v && y[k] === v);
      if (!kept) failed++;
      console.log(`${kept ? "ok   " : "FAILS"} ${J(change)} kept, first sync ${leftover === "save" ? "with another device saving during it" : leftover === "cut" ? "cut off after its writes (connection lost)" : "plain"}\n      first sync: ${r1.status}${r1.err ? " (" + r1.err + ")" : ""}; Shelf in the phone's last-sync copy: ${inBase}; change saved: ${ra.ok}; last sync: ${r2.status}\n      after: HA ${Object.keys(change).map((k) => `${k}=${x[k]}`).join(" ")}, phone ${Object.keys(change).map((k) => `${k}=${y[k]}`).join(" ")}; Neon ${x.livestock[0].count} (expected 6)`);
    }
  }
  console.log(failed ? `${failed} case(s) FAIL` : "all pass");
})();
