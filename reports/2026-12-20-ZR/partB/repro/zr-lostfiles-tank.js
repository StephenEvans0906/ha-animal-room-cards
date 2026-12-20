// ZR finding: while a phone is recovering a list whose files were lost (the "missing data" sync), a tank setting changed
// on that phone is lost when another device changed the tank later: the three-way join isn't used in that sync.
//   REPO=<checkout> node zr-lostfiles-tank.js
const L = require("./z3lib.js"); const { Phone, Dash } = require("./devices.js"); const { J, P, REAL } = L; const MIN = 60000;
const find = (lists, list, id) => lists[list].find((x) => (P(x.description) || {}).id === id);
(async () => {
  let failed = 0;
  for (const lost of [null, "log", "supplies"]) {
    REAL.t = Date.UTC(2026, 11, 10, 17);
    const ha = L.makeHA(), out = { syncErrors: {}, recountNotes: [] };
    const A = await new Phone("phone", ha, L.rng(7), 0, out).start(), d = new Dash("dash", ha, L.rng(9), 0, out);
    const sync = async (ph) => { REAL.t += 5000; let r = await ph.haSync({ manual: true }); const shown = r.status; if (r.status === "review") r = await ph.haSync({ manual: true, approve: true }); return { ...r, shown }; };
    await A.script("fish_tank_update", { tank: "Rack", add: true, changes: { wcDays: 7, food: "flakes", equipmentList: [{ name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }] } });
    await A.script("fish_log", { tank: "rack", type: "added", what: "Neon", count: 10, as_new: true, date: "2026-12-01" });
    await A.script("fish_log", { tank: "rack", type: "feed", date: "2026-12-01" });
    await A.todo("add_item", { entity_id: L.EID.supplies, item: "Prime", description: J({ id: "sup-prime", qty: 2, updated: Date.now(), v: 1 }) });
    await sync(A);
    A.online = false; REAL.t += 5 * MIN;
    // the phone loses one list's files (both copies) and restarts: its next sync is the "missing data" one
    if (lost) { delete A.files[`${lost}.json`]; delete A.files[`${lost}.json.new`]; await A.restart({ sync: false }); }
    REAL.t += MIN;
    await A.script("fish_tank_update", { tank: "rack", changes: { wcDays: 3, food: "repashy" } }); // Edit Tank on the phone
    REAL.t += 20 * MIN;
    await d.script("fish_log", { tank: "rack", type: "loss", what: "Neon", count: 1, date: "2026-12-10" }); // the dashboard logs on the tank
    A.online = true; REAL.t += 5 * MIN; const r = await sync(A); await sync(A);
    const x = P(find(ha.view(), "tanks", "rack").description), y = P(find(A.lists(), "tanks", "rack").description);
    const ok = x.wcDays === 3 && x.food === "repashy" && y.wcDays === 3 && y.food === "repashy";
    if (!ok) failed++;
    console.log(`${ok ? "ok   " : "FAILS"} ${lost ? `phone lost its ${lost} files, then` : "plain:"} Edit Tank on the phone kept after the dashboard logs on the tank\n      sync: ${r.shown}${r.shown === "review" ? " (OK given)" : ""} → ${r.status}; HA wcDays=${x.wcDays} food=${x.food}; phone wcDays=${y.wcDays} food=${y.food} (expected 3 / repashy); Neon ${x.livestock[0].count} (expected 9)`);
  }
  console.log(failed ? `${failed} case(s) FAIL` : "all pass");
})();
