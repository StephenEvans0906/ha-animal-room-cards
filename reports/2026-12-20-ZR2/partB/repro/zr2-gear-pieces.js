// ZR2 part B: gear joined piece by piece (fat["equipmentList:<name>"]), edge cases, at sync.planSync level with records
// made by the real fishlogic (phone side) and fishlogic run as the dashboard does (HA side).
//   REPO=<checkout> node zr2-gear-pieces.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/zr2wB";
const S = require(path.join(REPO, "app/www/sync.js")), FL = require(path.join(REPO, "app/www/fishlogic.js"));
const J = JSON.stringify, P = JSON.parse;
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const G = (sp, ca) => [{ name: "Sponge", kind: "filter", every: 14, last: sp }, { name: "Canister", kind: "filter", every: 30, last: ca }];
let bad = 0;
function run(name, phoneSteps, haSteps, check, want) {
  // a synced tank, stamped (one settings edit)
  let lists = empty(), now = Date.UTC(2026, 11, 1, 17);
  const apply = (ls, ops) => { for (const o of ops) { if (o.op === "add") ls[o.list].push({ uid: `u${ls[o.list].length}-${Math.random().toString(36).slice(2, 6)}`, summary: o.summary, status: o.status || "needs_action", description: o.description }); else if (o.op === "update") { const i = ls[o.list].findIndex((x) => x.uid === o.uid); ls[o.list][i] = { ...ls[o.list][i], ...(o.rename != null ? { summary: o.rename } : {}), ...(o.description != null ? { description: o.description } : {}), ...(o.status ? { status: o.status } : {}) }; } else if (o.op === "remove") ls[o.list] = ls[o.list].filter((x) => x.uid !== o.uid); } };
  const call = (ls, svc, a, t) => { const { result, ops } = FL.SCRIPTS[svc](ls, a, { now: t, tz: -420 }); if (!result.ok) throw new Error(`${svc}: ${result.error}`); apply(ls, ops); };
  call(lists, "fish_tank_update", { tank: "Rack", add: true, changes: { wcDays: 7, equipmentList: G("2026-11-10", "2026-11-01") } }, now);
  call(lists, "fish_tank_update", { tank: "rack", changes: { notes: "x" } }, now + 1000);
  const base = S.baseOf(lists);
  const ph = P(J(lists)), ha = P(J(lists));
  let t = now + 60000;
  for (const s of haSteps) call(ha, s[0], s[1], (t += 60000) + (s[2] || 0));
  for (const s of phoneSteps) call(ph, s[0], s[1], (t += 60000) + (s[2] || 0));
  const p = S.planSync({ phone: ph, ha, base });
  const hOp = p.haOps.find((o) => o.list === "tanks"), pOp = p.phoneOps.find((o) => o.list === "tanks");
  const hv = P(hOp ? hOp.description : ha.tanks[0].description), pv = P(pOp ? pOp.description : ph.tanks[0].description);
  const got = check(hv), got2 = check(pv), ok = J(got) === J(want) && J(got2) === J(want);
  if (!ok) bad++;
  console.log(`${ok ? "ok   " : "FAILS"} ${name}\n      HA ${J(got)}, phone ${J(got2)} (expected ${J(want)})`);
}
const gear = (t) => (t.equipmentList || []).map((g) => `${g.name}:${g.last}`);
const edit = (list) => ["fish_tank_update", { tank: "rack", changes: { equipmentList: list } }];
const clean = (what, date, late = 0) => ["fish_log", { tank: "rack", type: "filter", what, date }, late];
run("HA cleans the Sponge (Dec 8); later the phone renames Sponge to Sponge A", [edit([{ name: "Sponge A", kind: "filter", every: 14, last: "2026-11-10" }, G()[1]].map((g) => ({ ...g, last: g.last || "2026-11-01" })))], [clean("Sponge", "2026-12-08")], gear, ["Sponge A:2026-11-10", "Canister:2026-11-01"]);
run("the phone removes the Canister; later HA cleans it", [edit([{ name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }])], [clean("Canister", "2026-12-08", 3600000)], gear, ["Sponge:2026-11-10", "Canister:2026-12-08"]);
run("HA cleans the Canister; later the phone removes it", [edit([{ name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }])], [clean("Canister", "2026-12-08")], gear, ["Sponge:2026-11-10"]);
run("both add a Heater (HA first, every 90; phone later, every 60)", [edit([...G("2026-11-10", "2026-11-01"), { name: "Heater", kind: "other", every: 60, last: "2026-12-01" }])], [edit([...G("2026-11-10", "2026-11-01"), { name: "Heater", kind: "other", every: 90, last: "2026-12-01" }])], (t) => t.equipmentList.map((g) => `${g.name}:${g.every}`), ["Sponge:14", "Canister:30", "Heater:60"]);
run("HA reorders gear (Canister first); the phone cleans the Sponge later", [clean("Sponge", "2026-12-09")], [edit([{ name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }, { name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }])], gear, ["Canister:2026-11-01", "Sponge:2026-12-09"]);
run("HA changes the Sponge's interval to 7; the phone cleans the Sponge later", [clean("Sponge", "2026-12-09")], [edit([{ name: "Sponge", kind: "filter", every: 7, last: "2026-11-10" }, G("", "2026-11-01")[1]])], (t) => t.equipmentList.map((g) => `${g.name}:${g.every}:${g.last}`), ["Sponge:7:2026-12-09", "Canister:30:2026-11-01"]);
// (steps carry an extra delay in ms as their third item: HA's steps run first unless delayed past the phone's)
// a piece changed and changed back (the ZR blocker 2 pattern, inside one piece of gear): both sides changed the Sponge,
// the later side's Sponge equals the last sync's, and the pieces are then joined key by key by value (merge3)
const sponge = (every, last = "2026-11-10") => edit([{ name: "Sponge", kind: "filter", every, last }, { name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }]);
run("the offline phone sets the Sponge every 7 days; later HA sets it to 10, then back to 14", [sponge(7)], [sponge(10, "2026-11-10"), sponge(14)].map((x, i) => [x[0], x[1], 3600000 * (i + 1)]), (t) => t.equipmentList.map((g) => `${g.name}:${g.every}`), ["Sponge:14", "Canister:30"]);
run("HA sets the Sponge every 7 days; later the offline phone sets it to 10, then back to 14", [sponge(10), sponge(14)].map((x, i) => [x[0], x[1], 600000 * (i + 1)]), [sponge(7)], (t) => t.equipmentList.map((g) => `${g.name}:${g.every}`), ["Sponge:14", "Canister:30"]);
console.log(bad ? `${bad} FAIL` : "all pass");
