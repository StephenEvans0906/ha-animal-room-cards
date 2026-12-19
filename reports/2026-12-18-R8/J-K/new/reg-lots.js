// R3: a livestock count written as text ("lots") through sync cleaning, backup import, the fish scripts and the recount.
// Run: node reg-lots.js   (REPO env)
const R = require("./rlib.js");
const { L, S, ST, J, P, ent, mk, rows, res, go, clone, sync, runIn, item } = R;
const out = [];
const say = (ok, label, got, want) => out.push(`${ok ? "OK   " : "WRONG"} ${label}: ${got}${ok ? "" : `   (want ${want})`}`);
const tank = (count) => ({ id: "t", name: "T", livestock: [{ name: "Cherry Shrimp", count }, { name: "Otto", count: 3 }], v: 1, updated: 5 });
// 1 cleaning (sync from HA, and import) for several counts
for (const [c, want] of [["lots", "lots"], ["50+", "50+"], ["-3", 0], ["1e9", 0], ["12", "12"], [-2, 0], [12.5, 12.5], ["", ""], [null, null]]) {
  const it = item(tank(c), "T");
  const cl = ST.cleanItem("tanks", it); const got = P(cl.description).livestock[0].count;
  say(J(got) === J(want), `sync cleaning keeps/fixes count ${J(c)}`, `${J(got)} (changed: ${cl.changed})`, J(want));
  const doc = JSON.stringify({ format: ST.BACKUP_FORMAT, version: 1, lists: { tanks: [it], log: [], supplies: [], deleted: [] } });
  const pb = ST.parseBackup(doc); const gi = pb.ok ? P(pb.lists.tanks[0].description).livestock[0].count : `refused ${pb.error}`;
  say(J(gi) === J(want), `import keeps/fixes count ${J(c)}`, J(gi), J(want));
}
// 2 a sync where HA holds "lots" and the phone never saw it, and the other way round
{ const phone = mk([tank(30)], []), ha = mk([tank(30)], []); const b = S.baseOf(phone);
  const t = P(ha.tanks[0].description); t.livestock[0].count = "lots"; t.updated = 99; ha.tanks[0].description = J(t);
  const cl = S.cleanHA(ha); const plan = S.planSync({ phone, ha: cl.lists, base: b, now: R.tick(), skipIds: cl.skipIds, uncleaned: cl.uncleaned });
  R.apply(phone, plan.phoneOps); R.apply(ha, plan.haOps);
  say(rows(phone, "t") === 'Cherry Shrimp "lots", Otto 3', "sync: 'lots' set in HA reaches the phone", rows(phone, "t"), 'Cherry Shrimp "lots", Otto 3'); }
// 3 the scripts on a "lots" row
const base = mk([tank("lots")], [ent("t", "added", "Cherry Shrimp", 20, "2026-10-01")]);
for (const [label, fn, args, want] of [
  ["Sale 5 on 'lots'", L.fishLog, { tank: "t", type: "sale", what: "Cherry Shrimp", count: 5, price: 10 }, '"lots"'],
  ["Added 5 on 'lots'", L.fishLog, { tank: "t", type: "added", what: "Cherry Shrimp", count: 5 }, '"lots"'],
  ["Count 40 on 'lots'", L.fishLog, { tank: "t", type: "count", what: "Cherry Shrimp", count: 40 }, "40"],
  ["voice-style Loss 'cherry' on 'lots'", L.fishLog, { tank: "t", type: "loss", what: "cherry", count: 2 }, '"lots"'],
  ["recount (after a sync)", L.fishRecount, {}, '"lots"'],
]) {
  const g = go(base, fn, args); const r = P(g.lists.tanks[0].description).livestock[0];
  say(J(r.count) === want, label, `${J(r.count)} · ${res(g.r)}${g.r.result.notes && g.r.result.notes.length ? " · notes " + J(g.r.result.notes) : ""}`, want);
}
// Count then delete the Count: back to "lots"?
{ let g = go(base, L.fishLog, { tank: "t", type: "count", what: "Cherry Shrimp", count: 40 }); const id = P(g.lists.log[g.lists.log.length - 1].description).id;
  g = go(g.lists, L.fishLogRemove, { id }); const c = P(g.lists.tanks[0].description).livestock[0].count;
  say(J(c) === '"lots"', "Count 40, then delete that Count", `${J(c)} · ${res(g.r)}`, '"lots"'); }
// Edit Tank keeps it
{ const t = P(base.tanks[0].description); const g = go(base, L.fishTankUpdate, { tank: "t", changes: { livestock: t.livestock } });
  const c = P(g.lists.tanks[0].description).livestock[0].count; say(J(c) === '"lots"', "Edit Tank with no change keeps 'lots'", `${J(c)} · ${res(g.r)} · log entries added: ${g.lists.log.length - base.log.length}`, '"lots"'); }
// across a sync: phone Sale on "lots", dashboard Sale on "lots", sync + recount
{ const phone = clone(base), ha = clone(base); let b = S.baseOf(phone);
  runIn(phone, L.fishLog, { tank: "t", type: "sale", what: "Cherry Shrimp", count: 5, price: 10 }); runIn(ha, L.fishLog, { tank: "t", type: "sale", what: "Cherry Shrimp", count: 5, price: 10 });
  const s = sync(phone, ha, b); say(rows(phone, "t") === 'Cherry Shrimp "lots", Otto 3' && rows(ha, "t") === rows(phone, "t"), "both sides Sale 5 on 'lots', sync", `phone ${rows(phone, "t")} | HA ${rows(ha, "t")} · notes ${J(s.recount.notes)}`, "lots on both"); }
// the same two steps on the old code (main): what it did before
{ const g1 = R.OL.fishLog(clone(base), { tank: "t", type: "added", what: "Cherry Shrimp", count: 5 }, { now: R.tick(), tz: R.TZ }); const l1 = R.apply(clone(base), g1.ops);
  out.push(`INFO  old code (main): Added 5 on 'lots' -> ${J(P(l1.tanks[0].description).livestock[0].count)}`); }
console.log(out.join("\n"));
require("fs").writeFileSync(require("path").join(__dirname, "out/reg-lots.txt"), out.join("\n") + "\n");
