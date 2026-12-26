// R5: after a Whole Room trip (Leave Dec 28, Back Jan 4: away Dec 28 - Jan 3), does the reminder plan made on the last
// day away (Jan 3) give Jan 4 the same rows and late counts as Today / the widget on Jan 4? (D3 #3 was this disagreeing.)
// Same room as D3's siphon-away.js section 2. Run: REPO=<checkout> [TZ=...] node siphon-trip-plan-vs-today.js
const path = require("path");
const { boot, seed, rec, J } = require(path.join(__dirname, "../d3/lib-siphon.js"));
const TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
(async () => {
  const files = {};
  files["fishroom/supplies.json"] = J([rec("RO/DI Unit", { id: "rg-1", kind: "gear", gk: "rodi", every: 30, everyU: "d", last: "2026-11-10", added: "2026-11-01" })]);
  const h = await boot({ files, now: "2026-12-20T10:00:00" }); await seed(h);
  const logs = [["Black Rose", { type: "wc", pct: 30, date: "2026-12-20" }], ["Murder Bowl", { type: "wc", pct: 30, date: "2026-12-20" }], ["Lotl Lounge", { type: "wc", pct: 30, date: "2026-12-20" }], ["Black Rose", { type: "test", date: "2026-12-20", extra: { p_ph: 7 } }],
    ["Black Rose", { type: "filter", what: "Canister Filter", date: "2026-11-15", extra: { act: "Cleaned" } }], ["Murder Bowl", { type: "filter", what: "HOB Filter", date: "2026-11-10", extra: { act: "Cleaned" } }]];
  for (const [tank, a] of logs) await h.send("fish_log", { tank, ...a });
  await h.w.ARC.AWAY.save(h.card(), "", { from: "2026-12-28", to: "2027-01-04", room: true }); await h.tick(80);
  const h3 = await boot({ files, now: "2027-01-03T10:00:00" });
  const p = await h3.plan(); const d4 = (p.days || []).find((d) => d.date === "2027-01-04") || { tasks: [] };
  const planRows = d4.tasks.map((r) => [r.key, r.late || 0]).sort();
  const h4 = await boot({ files, now: "2027-01-04T10:00:00" });
  const todayRows = h4.card().widgetRows().map((r) => [r.key, r.late || 0]).sort();
  console.log(`${TZ} plan made Jan 3 for Jan 4: ${J(planRows)}`);
  console.log(`${TZ} Today / widget on Jan 4:     ${J(todayRows)}`);
  console.log(J(planRows) === J(todayRows) ? "PASS  they agree" : "FAIL  they disagree");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
