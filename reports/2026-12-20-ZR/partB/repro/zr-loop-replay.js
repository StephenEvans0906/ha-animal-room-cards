// ZR: replay a saved state (z3.js SAVEFIX, taken just before the settle) and sync the two phones alternately, as the
// 4-second follow-up timers do; prints what changes each round. Finding 5 (endless sync/recount) still happens here.
//   REPO=<checkout> node zr-loop-replay.js [fixture.json, default ../out/loop-fixture-race-254.json] [tank id]
const path = require("path"), fs = require("fs");
const L = require("./z3lib.js"); const { Phone } = require("./devices.js"); const { J, P, REAL } = L;
(async () => {
  const file = process.argv[2] || path.join(__dirname, "..", "out", "loop-fixture-race-254.json"), tid = process.argv[3] || "p2-tank";
  const fx = JSON.parse(fs.readFileSync(file, "utf8"));
  const ha = L.makeHA(); ha.lists = fx.ha; REAL.t = fx.t;
  const out = { syncErrors: {}, recountNotes: [], followUps: 0 };
  const ps = []; for (const p of fx.phones) { const ph = new Phone(p.name, ha, L.rng(1), p.skew, out); Object.assign(ph.files, p.files); await ph.start(); ps.push(ph); }
  const rows = (ls) => { const it = ls.tanks.find((x) => (P(x.description) || {}).id === tid); const t = P(it.description); return `${(t.livestock || []).map((x) => `${x.name} ${x.count}`).join(", ")} | gone ${J(t.gone || [])} goneAt ${J(t.goneAt || {})}`; };
  let writes = 0;
  for (let i = 0; i < 14; i++) {
    const ph = ps[i % 2]; REAL.t += 5000; const n0 = out.recountNotes.length;
    let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true });
    const h = r.r ? r.r.plan.haOps.length : 0, p = r.r ? r.r.plan.phoneOps.length : 0; writes += h;
    console.log(`${String(i + 1).padStart(2)} ${ph.name.padEnd(6)} ${r.status} toHA=${h} toPhone=${p}  toast "${out.recountNotes.slice(n0).join(" · ")}"\n      HA ${tid}: ${rows(ha.view())}`);
  }
  console.log(`${writes} HA writes in 14 syncs; ${writes > 2 ? "STILL LOOPS" : "settled"}`);
})();
