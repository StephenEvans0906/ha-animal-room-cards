// Z3: timings with a 5,000-entry log (Node on this machine; a phone is slower, see the report).
//   REPO=<checkout> node z3-big.js [entries]
const L = require("./z3lib.js");
const { Phone, Dash } = require("./devices.js");
const { J, P, REAL, FL } = L;
const N = +(process.argv[2] || 5000);
const ms = (t0) => Math.round(Number(process.hrtime.bigint() - t0) / 1e6);
(async () => {
  REAL.t = Date.UTC(2026, 11, 10, 17);
  const ha = L.makeHA(), out = { restarts: 0, syncs: 0, reviews: 0, kills: 0, followUps: 0, recountFails: 0, recountNotes: [], offlineTries: 0, syncErrors: {}, leftAfter: 0, lostReviews: 0, phoneWinsReviews: 0 };
  const A = await new Phone("phone", ha, L.rng(1), 0, out).start(), B = await new Phone("phone2", ha, L.rng(2), 0, out).start(), d = new Dash("dash", ha, L.rng(3), 0, out);
  for (const nm of ["Tank A", "Tank B", "Shrimp Rack"]) await A.script("fish_tank_update", { tank: nm, add: true, changes: { equipmentList: [{ name: "Sponge", kind: "filter", every: 14, last: "2026-11-01" }] } });
  const tanks = A.lists().tanks.map((x) => P(x.description));
  let t0 = process.hrtime.bigint();
  const ops = [];
  for (let i = 0; i < N; i++) {
    const t = tanks[i % 3], date = FL.localDate(Date.UTC(2023, 0, 1) + Math.floor((i / N) * 1400) * 864e5), type = ["wc", "feed", "test", "note", "dose"][i % 5];
    ops.push({ op: "add", list: "log", summary: `${date} · ${t.name} · ${type}`, description: J({ id: `old-${i}`, type, date, tankId: t.id, sortKey: i, note: `old entry ${i}`, fx: { tank: t.id }, updated: Date.UTC(2023, 0, 1) + i * 1000, v: 1 }) });
  }
  await A.store.applyOps(ops);
  console.log(`one save of ${N} entries: ${ms(t0)} ms; log.json ${(A.files["log.json"].length / 1e6).toFixed(2)} MB`);
  const live = [];
  t0 = process.hrtime.bigint();
  for (let i = 0; i < 200; i++) { const t0b = process.hrtime.bigint(); await A.script("fish_log", { tank: tanks[i % 3].id, type: ["added", "loss", "count", "birth"][i % 4], what: ["Neon", "Guppy"][i % 2], count: 1 + (i % 4), date: FL.localDate(Date.UTC(2026, 6, 1) + i * 864e5 / 2), ...(i < 2 ? { as_new: true } : {}) }); live.push(ms(t0b)); }
  live.sort((a, b) => a - b);
  console.log(`200 livestock entries on top: ${ms(t0)} ms in all, each ${live[0]}-${live[live.length - 1]} ms (median ${live[100]})`);
  const sync = async (ph, label) => { const t = process.hrtime.bigint(); let r = await ph.haSync({ manual: true }); if (r.status === "review") r = await ph.haSync({ manual: true, approve: true }); console.log(`${label}: ${r.status}, ${ms(t)} ms (to HA ${r.r.plan.haOps.length}, to phone ${r.r.plan.phoneOps.length})`); return r; };
  await sync(A, `first sync of ${A.lists().log.length} entries, phone → HA`);
  await sync(B, "second phone's first sync (all of it comes down)");
  REAL.t += 60000;
  t0 = process.hrtime.bigint(); const r = await A.script("fish_log", { tank: tanks[0].id, type: "wc", pct: 30 }); console.log(`phone: one water change on a ${A.lists().log.length}-entry log: ${ms(t0)} ms (${r.ok})`);
  t0 = process.hrtime.bigint(); const e = A.lists().log.map((x) => P(x.description)).find((x) => x.type === "added" && x.what === "Neon"); const re = await A.script("fish_edit", { id: e.id, changes: { count: 9 } }); console.log(`phone: Edit Entry on an old Added (recount): ${ms(t0)} ms (${re.ok})`);
  t0 = process.hrtime.bigint(); const rd = await d.script("fish_log", { tank: tanks[1].id, type: "loss", what: "Guppy", count: 1 }); console.log(`dashboard: one Loss (reads all four lists, works it out, saves): ${ms(t0)} ms (${rd.ok ? "ok" : rd.error})`);
  await sync(A, "phone sync after a few changes"); await sync(B, "phone2 sync after a few changes");
  t0 = process.hrtime.bigint(); const rc = FL.fishRecount(ha.view(), { rows: [], gone: {}, goneAt: {} }, { now: REAL.t }); console.log(`fish_recount over the whole log: ${ms(t0)} ms (${rc.ops.length} changes)`);
  REAL.t += 60000; await sync(A, "a sync with nothing to do");
  const same = L.S.differences(A.lists(), ha.view()).length + L.S.differences(B.lists(), ha.view()).length;
  console.log(`after: phone, phone2 and HA ${same ? "DIFFER" : "match"}; journal empty: ${!A.files["save-journal.json"] && !(A.files[L.FS.JOURNAL]) ? "yes" : "no"}; before-last-sync.json ${((A.files["before-last-sync.json"] || "").length / 1e6).toFixed(2)} MB, before-ha-change.json ${((A.files["before-ha-change.json"] || "").length / 1e6).toFixed(2)} MB`);
})();
