// R10 part S (classes: junk that gets through; two readers for one value). R9 gave the sync cleaner (store.js) and the card's
// cleanLog the same ranges for pct, price, count and Every (finding 14). Which other numbers on a log entry or tank are still
// kept out of any range, by the sync and by the card? Part 1: the cleaner inside the booted app. Part 2: those entries on the
// phone, and what the Log tab, the tank page and Money show.
// Run: REPO=<checkout> node repro/r10s-sync-ranges.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { rig, tank, mk, J } = require(path.join(REPO, "test/r6s-rig.js"));
const out = []; const say = (s) => out.push(s);
const T = [tank("u-pl", "Planted", { size: "20 gal", volume: 20, livestock: [{ name: "Neons", count: 10 }], equipmentList: [{ name: "Sponge", kind: "sponge", every: 14, last: "2099-12-01" }, { name: "Hob", kind: "hob", every: 14, last: "12/01/2099" }] })];
const L = [
  mk("t1", "Planted · Top Off", { id: "t1", tankId: "pl", type: "topoff", date: "2026-12-19", gal: -5 }),
  mk("t2", "Planted · Top Off", { id: "t2", tankId: "pl", type: "topoff", date: "2026-12-18", in: "500 in" }),
  mk("t3", "Planted · Water Change", { id: "t3", tankId: "pl", type: "wc", date: "2026-12-17", gal: 99999999 }),
  mk("t4", "Planted · Dose · Prime", { id: "t4", tankId: "pl", type: "dose", date: "2026-12-16", what: "Prime", amount: -40, unit: "mL" }),
  mk("t5", "Planted · Treatment", { id: "t5", tankId: "pl", type: "treat", date: "2026-12-15", what: "Paraguard", amount: 5, unit: "mL", days: "-7 days" }),
  mk("t6", "Planted · Sale · Neons", { id: "t6", tankId: "pl", type: "sale", date: "2026-12-14", what: "Neons", count: 2.5, price: 10 }),
  mk("t7", "Planted · Test", { id: "t7", tankId: "pl", type: "test", date: "2026-12-13", p_ph: "-3", p_temp: "500°F", p_ammonia: -2 }),
  mk("t8", "Planted · Loss · Neons", { id: "t8", tankId: "pl", type: "loss", date: "2026-12-12", what: "Neons", count: "0.5 fish" }),
];
(async () => {
  const { h, c } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(L) });
  const FS = h.w.FishStore;
  const clean = (list, d) => { const r = FS.cleanItem(list, { uid: "u", summary: "x", status: "needs_action", description: J(d) }); return r.bad ? { bad: r.bad } : JSON.parse(r.description); };
  say("# Part 1: the sync's cleaner (store.js) on each entry: what it keeps; the card's cleanLog on the same entry");
  const m = c()._model();
  for (const it of L) {
    const d = JSON.parse(it.description), r = clean("log", d), cl = (m.logs || []).find((l) => l.uid === it.uid);
    const ks = Object.keys(d).filter((k) => !["id", "tankId", "type", "date", "what", "unit", "v", "updated"].includes(k));
    say(`${it.uid} ${d.type}: stored ${J(Object.fromEntries(ks.map((k) => [k, d[k]])))} → sync keeps ${J(Object.fromEntries(ks.map((k) => [k, r[k]])))} | card reads ${J(Object.fromEntries(ks.map((k) => [k, cl ? cl._d[k] : "(not in model)"])))}`);
  }
  const tc = clean("tanks", JSON.parse(T[0].description));
  say(`tank gear last: stored ${J(JSON.parse(T[0].description).equipmentList.map((g) => g.last))} → sync keeps ${J(tc.equipmentList.map((g) => g.last))}`);
  say("\n# Part 2: on the phone (today Sun Dec 20 2026)");
  Object.assign(c()._state, { open: "u-pl", ttab: "log", modal: null, editing: null }); await h.render();
  say(`Log tab: ${h.RA(".kv, .logrow, li").map((x) => h.sq(x.textContent)).filter((x) => /Top Off|Water Change|Prime|Paraguard|Sale|Test|Lost|Loss|pH/i.test(x)).slice(0, 12).map((x) => x.slice(0, 100)).join(" / ")}`);
  Object.assign(c()._state, { ttab: "overview" }); await h.render();
  const t = c()._model().tanks.find((x) => x.uid === "u-pl");
  say(`tank: livestock Neons est ${J((t.livestock || []).map((x) => [x.name, x.est != null ? x.est : x.count]))} | gear ${J((t.gear || []).map((g) => [g.name, g.last, g.next, g.left]))}`);
  say(`tank page rows: ${h.RA(".kv").map((x) => h.sq(x.textContent)).filter((x) => /Sponge|Hob|Neons|Top Off|pH|Temp|Ammonia/i.test(x)).map((x) => x.replace(/✓ \w+/g, "").slice(0, 100)).join(" / ")}`);
  Object.assign(c()._state, { open: null, ttab: null, modal: "money" }); await h.render();
  say(`Money: ${h.sq((h.R(".msum") || {}).textContent).slice(0, 200)}`);
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
