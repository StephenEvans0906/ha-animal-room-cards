// R8 finding 11 (Leaflitter Restore From A Backup): dates that are no real day ("Dec 99", "Feb 30", "Jun 31", "Dec 0",
// "13/45/2026") are named on the sheet and left out (a colony keeps the rest; a log entry is left out whole, as "2026-02-30"
// already was), never stored to put a sale in no month or in Dec 2025; a no-letter name put right onto a name the file
// already has ("🐛" next to "Colony 🐛") takes a free name ("Colony 🐛 2") instead of refusing the whole file; older
// lower-case "sold" / "bought" / "loss" lines stay history as written (they moved nothing on the phone they came from) and
// the sheet says so, so neither Money nor a later backdated Count Update moves on them. Also: a live log line dated
// "2026-02-30" is undated in Money, not Mar 2. From Duet's r8L-hunt.js sections 2-4.
const { app, tick, check, done, P } = require("./r6leaf.js");
const rec = (summary, d) => ({ summary, status: "needs_action", description: JSON.stringify(d) });
const ev = (id, date, sp, event, extra = {}, summary) => rec(summary || `${date} · ${sp} · ${event}`, { type: "event", id, date, sortKey: Date.parse("2026-12-20T12:00:00Z"), species: sp, event, ...extra });
const doc = (bins, log) => ({ format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z", lists: { bins, log, supplies: [], deleted: [], notes: [] } });
(async () => {
  const a = await app({ freeColonies: 99 });
  const W = a.w;
  const restore = async (d) => { const r = a.A.readBackup(JSON.stringify(d)); if (!r.ok) return r; await a.A.restore(JSON.stringify(d)); await tick(80); W.document.getElementById("rgo").click(); await tick(400); return r; };
  const money = () => { const m = a.card._model(); return { sales: m.money.sales.map((e) => [e.date, e.price]), spends: (m.money.spends || []).map((e) => [e.date, e.price]) }; };
  // 1. impossible dates
  const r1 = await restore(doc([rec("Dairy Cow", { id: "d1", added: "2026-12-01", count: 40, last_care: "Dec 99", protein: "Feb 30", calcium: "Jun 31", mancae: "Dec 0" })], [
    ev("x1", "13/45/2026", "Dairy Cow", "Sold", { qty: 2, price: 50 }, "Dec 21 · Dairy Cow · Sold 2 · $50"),
    ev("x2", "Dec 99", "Dairy Cow", "Sold", { qty: 1, price: 70 }),
    ev("x3", "Feb 30", "Dairy Cow", "Bought", { qty: 4, price: 9, what: "Dairy Cow" }),
    ev("x4", "2026-12-23", "Dairy Cow", "Sold", { qty: 1, price: 5 }),
  ]));
  const w1 = (r1.warn || []).join(" ");
  check(r1.ok && /Misted & Fed Dec 99/.test(w1) && /Protein Feb 30/.test(w1) && /Calcium Jun 31/.test(w1) && /Mancae Spotted Dec 0/.test(w1) && /Date 13\/45\/2026/.test(w1) && /Date Dec 99/.test(w1) && /Date Feb 30/.test(w1), `the sheet names every one: ${w1}`);
  const bin = P(a.lists().tanks[0]);
  check(!("last_care" in bin) && !("protein" in bin) && !("calcium" in bin) && !("mancae" in bin) && bin.count === 40, `the colony keeps the rest: ${JSON.stringify(bin)}`);
  check(JSON.stringify(money()) === JSON.stringify({ sales: [["2026-12-23", 5]], spends: [] }), `Money has only the real-dated sale: ${JSON.stringify(money())}`);
  // 2. a rename onto a name the file has
  const r2 = await restore(doc([rec("🐛", { id: "c1", added: "2026-12-01", count: 10 }), rec("Colony 🐛", { id: "c2", added: "2026-12-01", count: 20 }), rec("0", { id: "c3", added: "2026-12-01", count: 5 }), rec("Colony 0", { id: "c4", added: "2026-12-01", count: 6 })], [
    ev("w1", "2026-12-20", "🐛", "Sold", { qty: 2, price: 4 }, "Dec 20 · 🐛 · Sold 2 · $4"),
    ev("w2", "2026-12-20", "Colony 🐛", "Sold", { qty: 3, price: 6 }, "Dec 20 · Colony 🐛 · Sold 3 · $6"),
  ]));
  check(r2.ok && /🐛: Renamed Colony 🐛 2/.test((r2.warn || []).join(" ")) && /0: Renamed Colony 0 2/.test((r2.warn || []).join(" ")), `the file restores, the rename named: ${r2.error || (r2.warn || []).join(" ")}`);
  const names = a.lists().tanks.map((x) => x.summary).sort();
  check(JSON.stringify(names) === JSON.stringify(["Colony 0", "Colony 0 2", "Colony 🐛", "Colony 🐛 2"]), `four colonies, four names: ${JSON.stringify(names)}`);
  const lg = Object.fromEntries(a.lists().log.map((x) => [P(x).id, P(x).species]));
  check(lg.w1 === "Colony 🐛 2" && lg.w2 === "Colony 🐛", `each log goes with its colony: ${JSON.stringify(lg)}`);
  // 3. older lower-case lines
  const r3 = await restore(doc([rec("Dairy Cow", { id: "b1", added: "2026-12-01", count: 40 })], [
    ev("v1", "2026-12-20", "Dairy Cow", "sold", { qty: 5, price: 10, fx: { bin: "Dairy Cow", at: 1 } }, "Dec 20 · Dairy Cow · sold 5 · $10"),
    ev("v2", "2026-12-21", "Dairy Cow", "bought", { qty: 10, price: 30, what: "Orange Dairy Cow", fx: { bin: "Dairy Cow", at: 2 } }),
    ev("v3", "2026-12-22", "Dairy Cow", "loss", { qty: 3, fx: { bin: "Dairy Cow", at: 3 } }),
    ev("v5", "2026-12-22", "Dairy Cow", "protein", {}),
  ]));
  const w3 = (r3.warn || []).join(" ");
  check(r3.ok && /3 Older Lines \("sold", "bought", "loss"\) Kept As History: They Don't Change A Count Or Money/.test(w3), `the sheet says so: ${w3}`);
  const ev3 = Object.fromEntries(a.lists().log.map((x) => [P(x).id, P(x).event]));
  check(ev3.v1 === "sold" && ev3.v2 === "bought" && ev3.v3 === "loss" && ev3.v5 === "Protein", `counting lines kept as written, a protein put right: ${JSON.stringify(ev3)}`);
  check(JSON.stringify(money()) === JSON.stringify({ sales: [], spends: [] }), `Money doesn't move: ${JSON.stringify(money())}`);
  const rc = await W.IsoScripts.runScript(a.A.store, "isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "40", date: "2026-12-19" }); await tick(150);
  check(rc && rc.ok && P(a.lists().tanks[0]).count === 40, `a backdated Count Update 40 leaves 40: ${P(a.lists().tanks[0]).count}`);
  // 4. a live log line dated "2026-02-30" (Home Assistant, a hand edit): undated in Money, never Mar 2
  await a.seed({ tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: [{ summary: "Feb 30 · Dairy Cow · Sold 1 · $7", d: { type: "event", id: "z1", date: "2026-02-30", species: "Dairy Cow", event: "Sold", qty: 1, price: 7 } }], supplies: [] });
  const p = a.card._model().parsed.find((x) => x.item && x.item._d && x.item._d.id === "z1");
  check(p && p.date === "" && p.badDate === "2026-02-30", `the line is undated, its date kept as badDate: ${p && JSON.stringify([p.date, p.badDate])}`);
  done("test3401");
})();
