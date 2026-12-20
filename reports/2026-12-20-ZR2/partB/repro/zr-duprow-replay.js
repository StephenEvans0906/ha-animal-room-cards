// ZR: replay the state of z3.js race seed 70038 just before the settle (phone 2 offline for hours with the rows
// Neon, Guppy, Platy(new); meanwhile the other side renamed Guppy → Cherry Shrimp → Platy and Neon → Guppy), sync both
// phones until quiet, and check the rows: no two rows may share a name (KNOWN_ISSUES: the kept row becomes "Name 2").
//   REPO=<checkout> node zr-duprow-replay.js [fixture, default ../out/fixture-race-70038.json] [tank id]
const path = require("path"), fs = require("fs");
const L = require("./z3lib.js"); const { Phone } = require("./devices.js"); const { J, P, REAL } = L;
(async () => {
  const file = process.argv[2] || path.join(__dirname, "..", "out", "fixture-race-70038.json"), tid = process.argv[3] || "p2-tank";
  const fx = JSON.parse(fs.readFileSync(file, "utf8"));
  const ha = L.makeHA(); ha.lists = fx.ha; REAL.t = fx.t;
  const out = { syncErrors: {}, recountNotes: [], followUps: 0 };
  const ps = []; for (const p of fx.phones) { const ph = new Phone(p.name, ha, L.rng(1), p.skew, out); Object.assign(ph.files, p.files); await ph.start(); ps.push(ph); }
  const rows = (ls) => { const it = ls.tanks.find((x) => (P(x.description) || {}).id === tid); return (P(it.description).livestock || []).map((x) => ({ name: x.name, count: x.count, rid: x.base && x.base.rid })); };
  const fmt = (r) => r.map((x) => `${x.name} ${x.count} [${x.rid}]`).join(", ");
  console.log(`before: HA ${fmt(rows(ha.view()))}\n        ${ps.map((p) => `${p.name} ${fmt(rows(p.lists()))}`).join("\n        ")}`);
  for (let i = 0; i < 8; i++) { const ph = ps[i % 2]; REAL.t += 5000; const n0 = out.recountNotes.length; let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true }); if (out.recountNotes.length > n0) console.log(`  ${ph.name} sync: toast "↩️ After Sync: ${out.recountNotes.slice(n0).join(" · ")}"`); }
  const H = rows(ha.view()), names = H.map((x) => x.name.toLowerCase()), dup = names.filter((x, i) => names.indexOf(x) !== i);
  const log = ha.view().log.map((x) => P(x.description)).filter((d) => d.tankId === tid && ["added", "loss", "sale", "count", "birth"].includes(d.type));
  console.log(`after:  HA ${fmt(H)}\n        ${ps.map((p) => `${p.name} ${fmt(rows(p.lists()))}`).join("\n        ")}\n        livestock entries on the tank by row id: ${J(log.reduce((m, d) => ((m[d.rid || "(none)"] = (m[d.rid || "(none)"] || 0) + 1), m), {}))}`);
  console.log(dup.length ? `FAILS two rows named ${dup.join(", ")} after the sync` : "ok    no two rows share a name");
})();
