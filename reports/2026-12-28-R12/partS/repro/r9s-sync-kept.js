// R9 part S (classes: junk that gets through; two readers for one value). R8 made Siphon's sync cleaner (app/www/store.js
// cleanItem / cleanRecord) keep text the card reads (finding 3): "2 weeks", "12/01/2026", "$12.50", "30%", "12/19/2026".
// Part 1: the cleaner, run inside the booted app (window.ARC loaded, as on the phone), on text the card reads but that is out
//   of the range the cleaner holds plain numbers to (pct 0-100, price 0-10,000,000, count 0-1,000,000, days 0-3,650).
// Part 2: records in the shapes the sync now keeps, put on the phone, and what each screen shows (Money, Today, the tank page,
//   Search, the Full Log CSV) and whether Edit Entry / Edit Tank save them with nothing changed.
// Run: REPO=<checkout> node repro/r9s-sync-kept.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const out = []; const say = (s) => { out.push(s); };
const T = [tank("u-pl", "Planted", { size: "20 gal", volume: 20, wcDays: "every 7 days", livestock: [{ name: "Neons", count: 10 }],
  equipmentList: [{ name: "Sponge", kind: "sponge", every: "2 weeks", last: "12/01/2026" }, { name: "Hob", kind: "hob", every: "5000 days", last: "2026-12-01" }] })];
const L = [
  mk("l1", "Planted · Water Change", { id: "l1", tankId: "pl", type: "wc", date: "12/19/2026", pct: "30%" }),
  mk("l2", "Planted · Sale", { id: "l2", tankId: "pl", type: "sale", date: "12/18/2026", what: "Neons", count: 2, price: "$12.50" }),
  mk("l3", "Planted · Water Change", { id: "l3", tankId: "pl", type: "wc", date: "Dec 17, 2026", pct: "150%" }),
  mk("l4", "Planted · Sale", { id: "l4", tankId: "pl", type: "sale", date: "2026-12-16", what: "Neons", count: 1, price: "-$5" }),
  mk("l5", "Planted · Purchase", { id: "l5", tankId: "pl", type: "expense", date: "2026-12-15", what: "Big Light", cat: "Equipment", price: "$20,000,000" }),
  mk("l6", "Planted · Water Change", { id: "l6", tankId: "pl", type: "wc", date: "2026-12-14", pct: "-30%" }),
];
(async () => {
  const { h, c, rec, type, editLog, editTank } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(L) });
  const FS = h.w.FishStore;
  say("# Part 1: the sync's cleaner in the app (window.ARC loaded). value → kept as / dropped; what the card reads it as");
  const clean = (list, d) => { const r = FS.cleanItem(list, { uid: "u", summary: "x", status: "needs_action", description: J(d) }); return r.bad ? { bad: r.bad } : JSON.parse(r.description); };
  const base = { id: "pl", name: "Planted", group: "Fish", wcDays: 7, livestock: [], equipmentList: [] };
  for (const v of ["30%", "150%", "-30%", "100.5%", "30"]) { const r = clean("log", { id: "x", type: "wc", tankId: "pl", date: "2026-12-19", pct: v }); say(`log pct ${J(v)} → ${r.bad ? "skipped: " + r.bad : "pct " + J(r.pct)} | card reads ${J(h.w.ARC.oldNum(v))}`); }
  for (const v of ["$12.50", "-$5", "$-5", "$20,000,000", "20000000", "$1e3"]) { const r = clean("log", { id: "x", type: "sale", tankId: "pl", date: "2026-12-19", what: "Neons", count: 1, price: v }); say(`sale price ${J(v)} → ${r.bad ? "skipped: " + r.bad : "price " + J(r.price)} | card reads ${J(h.w.ARC.oldNum(v))}`); }
  for (const v of ["5 fish", "2,000,000 fish", "2000000", "-3 fish"]) { const r = clean("log", { id: "x", type: "added", tankId: "pl", date: "2026-12-19", what: "Neons", count: v }); say(`added count ${J(v)} → ${r.bad ? "skipped: " + r.bad : "count " + J(r.count)} | card reads ${J(h.w.ARC.oldNum(v))}`); }
  for (const v of ["2 weeks", "5000 days", "500 weeks", "3650", "4000"]) { const r = clean("tanks", { ...base, equipmentList: [{ name: "Sponge", kind: "sponge", every: v, last: "2026-12-01" }] }); say(`gear every ${J(v)} → ${r.bad ? "skipped" : "every " + J(r.equipmentList[0] && r.equipmentList[0].every)} | card reads ${J(h.w.ARC.oldDays(v))}`); }
  for (const v of ["every 7 days", "5000 days", "4000"]) { const r = clean("tanks", { ...base, wcDays: v }); say(`wcDays ${J(v)} → ${r.bad ? "skipped" : "wcDays " + J(r.wcDays)} | card reads ${J(h.w.ARC.oldDays(v))}`); }
  for (const v of ["12/01/2026", "12/01/2030", "02/30/2026", "Dec 1, 2026"]) { const r = clean("tanks", { ...base, equipmentList: [{ name: "Sponge", kind: "sponge", every: 14, last: v }] }); say(`gear last ${J(v)} → ${r.bad ? "skipped" : "last " + J(r.equipmentList[0] && r.equipmentList[0].last)} | card reads ${J(h.w.ARC.oldDate(v))}`); }
  for (const v of ["12/19/2026", "12/19/2030", "02/30/2026", "Dec 19, 2026"]) { const r = clean("log", { id: "x", type: "wc", tankId: "pl", date: v, pct: 30 }); say(`log date ${J(v)} → ${r.bad ? "entry left alone: " + r.bad : "date " + J(r.date)} | card reads ${J(h.w.ARC.oldDate(v))}`); }

  say("\n# Part 2: those shapes on the phone (today Sun Dec 20 2026)");
  const m = c()._model(), t = m.tanks.find((x) => x.uid === "u-pl");
  say(`tank model: wcEvery ${J(t.wcDays)} | lastWc ${J(t.lastWc || (t.wc && t.wc.last))} | gear: ${J(t.gear.map((g) => [g.name, g.every, g.next, g.left]))}`);
  const logs = (m.logs || []).filter((l) => l._d.tankId === "pl").map((l) => [l.uid, l._d.date, l._d.type, l._d.pct, l._d.price]);
  say(`card log model (cleanLog): ${J(logs)}`);
  Object.assign(c()._state, { open: "u-pl", ttab: "overview", modal: null, editing: null }); await h.render();
  say(`tank page rows: ${h.RA(".kv").map((x) => h.sq(x.textContent)).filter((x) => /Water Change|Sponge|Hob/i.test(x)).map((x) => x.replace(/✓ \w+/g, "").slice(0, 110)).join(" / ")}`);
  Object.assign(c()._state, { ttab: "log" }); await h.render();
  say(`tank Log tab: ${h.RA(".kv, .logrow, li").map((x) => h.sq(x.textContent)).filter((x) => /Water Change|Sale|Purchase/i.test(x)).slice(0, 8).map((x) => x.slice(0, 90)).join(" / ")}`);
  Object.assign(c()._state, { open: null, ttab: null, modal: "money" }); await h.render();
  say(`Money (This Month): ${h.sq((h.R(".msum") || {}).textContent).slice(0, 200)}`);
  Object.assign(c()._state, { modal: null }); await h.render();
  const csv = c()._exportRows ? null : null;
  // the Full Log CSV rows as the export builds them
  try { const txt = c()._csvFull ? c()._csvFull() : null; if (txt) say(`Full Log CSV: ${txt.split("\n").filter((x) => /Water Change|Sale|Purchase/.test(x)).join(" / ")}`); } catch (e) { say(`(Full Log CSV: ${e.message})`); }
  // Edit Entry with nothing changed, on each kept shape
  for (const uid of ["l1", "l2", "l3", "l4", "l5"]) { const r = await editLog(uid); say(`Edit Entry ${uid} (${J(L.find((x) => x.uid === uid).description).slice(0, 0)}${J(JSON.parse(L.find((x) => x.uid === uid).description).date)} ${["pct", "price"].map((k) => JSON.parse(L.find((x) => x.uid === uid).description)[k]).filter((x) => x != null).map(J).join(" ")}), Save with nothing changed: ${J(r.toast)} | changed: ${r.changed.length ? r.changed.map((k) => `${k}: ${J(r.after[k])}`).join("; ") : "(nothing)"}`); }
  // Edit Tank with nothing changed
  const b = rec("tanks", "u-pl"), r = await editTank("u-pl");
  say(`Edit Tank Planted, Save with nothing changed: ${J(r.toast)} | changed: ${r.changed.length ? r.changed.map((k) => `${k}: ${J(b[k])} → ${J(r.after[k])}`).join("; ") : "(nothing)"}`);
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
