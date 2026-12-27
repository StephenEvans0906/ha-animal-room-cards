// R6 finding 28 (Leaflitter Restore From A Backup): what no form or isopod_log would take is never stored. A colony keeps
// everything else with those values left out (count -40, a $5,000,000 starter price, every 99999 / -3 days, a 150-200°F
// target, moisture "soaking", 2099 dates, a 99999-day quarantine, kind "beetle", mixed "yes", sell size "abc"); a log entry
// (Sold 999,999,999, a 2099 date, Treatment 99999 days) or supply (On Hand -4, Expires "2026-02-30") holding one is left
// out whole; the Restore sheet names them. Old text that isn't wrong ("lots", "12.99 each", "Dec 7", "70-80") is kept.
// From Duet's r6L-junk.js section 1.
const { app, tick, check, done, P } = require("./r6leaf.js");
const rec = (summary, d) => ({ summary, status: "needs_action", description: JSON.stringify(d) });
const doc = { format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z", lists: {
  bins: [
    rec("Junk Count", { id: "j1", added: "2026-12-01", count: -40, starterPrice: 5000000, starterSize: -10, every: { mist: 99999, protein: -3, calcium: 30 } }),
    rec("Junk Temps", { id: "j2", added: "2026-12-01", count: 30, tgt: { moist: "soaking", t: [150, 200] } }),
    rec("Junk Dates", { id: "j3", added: "2099-01-01", count: 30, last_care: "2099-01-01", quarantine: { since: "2099-01-01", days: 99999 } }),
    rec("Junk Kind", { id: "j4", added: "2026-12-01", count: 30, kind: "beetle", mixed: "yes", sell: { size: "abc", price: -12 } }),
    rec("Old Text", { id: "j5", added: "Dec 7", count: "lots", starterPrice: "12.99 each", tgt: { moist: "Humid", t: "70-80" }, every: { mist: "14 days" }, quarantine: { since: "Dec 20", days: "28" } }),
  ],
  log: [
    rec("Dec 20 · Junk Count · Sold 999999999", { type: "event", id: "jl1", date: "2026-12-20", species: "Junk Count", event: "Sold", qty: "999999999", buyer: "Kim" }),
    rec("Dec 21 · Junk Temps · Sold 5 · $5000000", { type: "event", id: "jl2", date: "2026-12-21", species: "Junk Temps", event: "Sold", qty: 5, price: 5000000 }),
    rec("Jan 1 · Junk Dates · Protein", { type: "event", id: "jl3", date: "2099-01-01", species: "Junk Dates", event: "Protein" }),
    rec("Dec 22 · Junk Kind · Treatment 99999 days", { type: "event", id: "jl5", date: "2026-12-22", species: "Junk Kind", event: "Treatment", qty: 99999 }),
    rec("Dec 23 · Old Text · Sold 5 · 12.99 each", { type: "event", id: "jl6", date: "12/23/2026", species: "Old Text", event: "Sold", qty: "5", price: "12.99 each" }),
  ],
  supplies: [rec("Junk Supply", { id: "js1", qty: -4, low: "lots", expires: "2026-02-30" }), rec("Leaf Mix", { id: "js2", qty: "2 bags", expires: "Jan 2027" })],
  deleted: [], notes: [] } };
(async () => {
  const a = await app({ freeColonies: 99 });
  const W = a.w;
  const r = a.A.readBackup(JSON.stringify(doc));
  check(r.ok && r.parsed.counts.tanks === 5 && r.parsed.counts.log === 1 && r.parsed.counts.supplies === 1, `colonies kept, bad entries and supplies left out: ${JSON.stringify(r.parsed && r.parsed.counts)}`);
  const w = (r.warn || []).join(" ");
  check(/Records Had Values No Form Takes/.test(w) && /Junk Count: Count -40/.test(w) && /Junk Temps: Moisture soaking, Temperature 150-200/.test(w), `the sheet names them: ${w.slice(0, 400)}`);
  await W.IsoApp.restore(JSON.stringify(doc)); await tick(80);
  check(/Values No Form Takes/.test(W.document.getElementById("sheetbody").textContent), "the Restore sheet says so before Replace Everything");
  W.document.getElementById("rgo").click(); await tick(400);
  check(/✅ Restored/.test(a.toast()), `restored: ${a.toast()}`);
  const bin = (n) => (a.bins().find((b) => b.name === n) || {}).d || null;
  check(JSON.stringify(bin("Junk Count")) === '{"id":"j1","added":"2026-12-01","every":{"calcium":30}}', `Junk Count keeps the rest: ${JSON.stringify(bin("Junk Count"))}`);
  check(JSON.stringify(bin("Junk Temps")) === '{"id":"j2","added":"2026-12-01","count":30}', `Junk Temps: ${JSON.stringify(bin("Junk Temps"))}`);
  check(JSON.stringify(bin("Junk Dates")) === '{"id":"j3","count":30}', `Junk Dates: ${JSON.stringify(bin("Junk Dates"))}`);
  check(JSON.stringify(bin("Junk Kind")) === '{"id":"j4","added":"2026-12-01","count":30}', `Junk Kind: ${JSON.stringify(bin("Junk Kind"))}`);
  const old = bin("Old Text");
  check(old && old.count === "lots" && old.starterPrice === "12.99 each" && old.tgt.t === "70-80" && old.tgt.moist === "Humid" && old.every.mist === "14 days" && old.quarantine.since === "Dec 20", `old text that isn't wrong is kept: ${JSON.stringify(old)}`);
  const logIds = a.lists().log.map((x) => P(x).id), supN = a.lists().supplies.map((x) => x.summary);
  check(JSON.stringify(logIds) === '["jl6"]' && JSON.stringify(supN) === '["Leaf Mix"]', `log ${JSON.stringify(logIds)} · supplies ${JSON.stringify(supN)}`);
  // the checker itself, as isoLog's limits
  const J = W.IsopodLogic.restoreJunk;
  check(!J("log", { type: "event", event: "Count Update", qty: "20-30", date: "2026-12-01", price: "$1,250.50" }, "2026-12-24").length && J("log", { type: "event", event: "Sold", qty: 5, date: "2026-12-25" }, "2026-12-24").length === 1, "a range count and a text price pass; tomorrow's date doesn't");
  done("test3316");
})().catch((e) => { console.error(e); process.exit(1); });
