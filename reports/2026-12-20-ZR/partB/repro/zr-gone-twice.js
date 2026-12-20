// ZR finding (Z3 finding 5, third trigger): a row removed on phone 2, kept because phone 1 logged an Added on it after
// that (before it heard of the removal), then removed again on phone 1. Phone 2 still holds the first removal's time
// (goneAt) and judges the second removal by it: "Kept Neon (Logged Since It Was Removed)". The two phones then undo each
// other on every sync, for ever.   REPO=<checkout> node zr-gone-twice.js
const L = require("./z3lib.js"); const { Phone } = require("./devices.js"); const { J, P, REAL } = L; const MIN = 60000;
const find = (lists, list, id) => lists[list].find((x) => (P(x.description) || {}).id === id);
const tank = (ls) => P(find(ls, "tanks", "rack").description);
const rowsOf = (ls) => tank(ls).livestock;
(async () => {
  REAL.t = Date.UTC(2026, 11, 10, 17);
  const ha = L.makeHA(), out = { syncErrors: {}, recountNotes: [], followUps: 0 };
  const A = await new Phone("phone", ha, L.rng(7), 0, out).start(), B = await new Phone("phone2", ha, L.rng(8), 0, out).start();
  const sync = async (ph) => { REAL.t += 5000; let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true }); return r; };
  const show = (w, ls) => { const t = tank(ls); return `${w}: ${t.livestock.map((x) => `${x.name} ${x.count}`).join(", ")} gone ${J((t.gone || []).filter((x) => /^r-/.test(x)))} goneAt ${J(t.goneAt || {})}`; };
  const step = (m) => console.log(`- ${m}`);
  await A.script("fish_tank_update", { tank: "Rack", add: true, changes: { wcDays: 7 } });
  await A.script("fish_log", { tank: "rack", type: "added", what: "Neon", count: 5, as_new: true, date: "2026-12-01" });
  await A.script("fish_log", { tank: "rack", type: "added", what: "Guppy", count: 4, as_new: true, date: "2026-12-01" });
  await sync(A); await sync(B); step("1. Rack has Neon 5 and Guppy 4; both phones synced");
  REAL.t += 10 * MIN;
  await B.script("fish_tank_update", { tank: "rack", changes: { livestock: rowsOf(B.lists()).filter((x) => x.name !== "Neon") } });
  step("2. phone 2 removes Neon in Edit Tank (not synced yet)");
  REAL.t += 10 * MIN;
  await A.script("fish_log", { tank: "rack", type: "added", what: "Neon", count: 2, date: "2026-12-10" });
  step("3. 10 min later phone 1 logs Added Neon 2 (it hasn't heard of the removal)");
  await sync(A); await sync(B); await sync(A); await sync(B);
  step(`4. both sync: Neon is kept (logged since it was removed)\n     ${show("HA", ha.view())}\n     ${show("phone2", B.lists())}`);
  REAL.t += 10 * MIN;
  await A.script("fish_tank_update", { tank: "rack", changes: { livestock: rowsOf(A.lists()).filter((x) => x.name !== "Neon") } });
  step("5. phone 1 removes Neon again in Edit Tank");
  REAL.t += MIN;
  const V = process.argv[2] || "rename";
  if (V === "loss") { await B.script("fish_log", { tank: "rack", type: "loss", what: "Guppy", count: 1, date: "2026-12-10" }); step("6. phone 2 logs a Loss of 1 Guppy"); }
  else { await B.script("fish_tank_update", { tank: "rack", changes: { livestock: rowsOf(B.lists()).filter((x) => x.name !== "Neon").map((x) => ({ ...x, name: "Neon", renamedFrom: x.name })) } }); step("6. phone 2 (still showing Neon) removes Neon and renames Guppy to Neon in Edit Tank"); }
  let writes = 0, late = 0;
  for (let i = 0; i < 12; i++) { const ph = i % 2 ? B : A; const n0 = out.recountNotes.length; const r = await sync(ph); writes += r.r ? r.r.plan.haOps.length : 0; if (i >= 8) late += r.r ? r.r.plan.haOps.length + r.r.plan.phoneOps.length : 0; console.log(`  sync ${String(i + 1).padStart(2)} ${ph.name.padEnd(6)} toHA=${r.r ? r.r.plan.haOps.length : "?"} toPhone=${r.r ? r.r.plan.phoneOps.length : "?"} ${out.recountNotes.slice(n0).length ? `toast "↩️ After Sync: ${out.recountNotes.slice(n0).join(" · ")}"` : ""}\n     ${show("HA", ha.view())}`); }
  console.log(`${late ? "FAILS" : "ok   "} two phones settle after a row is removed twice: ${writes} HA writes in 12 syncs, ${late} changes in the last 4`);
})();
