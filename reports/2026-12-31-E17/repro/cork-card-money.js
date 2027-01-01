// E17 part A3: Money, Corkbark's Money tab (kit tiles, December 2026) vs the Reptiles dashboard card's Money tile and its
// Money popup (This Month / This Year), on the SAME todo items: a sale with a fee, a $0 trade, a counted Supplies purchase,
// a priced freezer Buy, an open online order, a cancelled one, an unpriced sale, last month's sale and last year's buy.
// Prints each side's words and the In / Spent / Net amounts. Run: REPO=<checkout> node repro/cork-card-money.js
process.env.TZ = "America/Phoenix";
const fs = require("fs"), path = require("path");
const C = require("./cork-lib.js");
const rig = require("./card-rig.js");
const J = JSON.stringify;
const NOW = Date.parse("2026-12-31T19:00:00Z");
let uid = 1;
const item = (summary, d) => ({ uid: "m" + uid++, summary, status: "needs_action", description: J(d) });
const sk = (d, h = 9) => Date.parse(d + "T00:00:00-07:00") + h * 3600000;
const E = (type, date, more) => item(`${date} ${type}`, { id: `e${uid}`, type, date, sortKey: sk(date), ts: sk(date), animalId: null, ...more });
const animals = [item("Rex", { id: "rex", species: "Ball Python", feedMode: "schedule", feedDays: 7, added: "2026-10-01" })];
const freezer = [item("Small Mice", { id: "small_mice", name: "Small Mice" })];
const log = [
  E("sale", "2026-12-10", { what: "Hatchling", price: 120, fee: 9.61, count: 1, cat: "Animal", buyer: "Sam", platform: "MorphMarket" }),
  E("sale", "2026-12-11", { what: "Trade For Tubs", price: 0, count: 1, cat: "Animal", trade: true }),
  E("expense", "2026-12-12", { what: "Tubs", price: 45.5, count: 2, cat: "Supplies" }),
  { ...E("freezer", "2026-12-13", { item: "small_mice", kind: "buy", qty: 20, price: 60 }) },
  E("freezer", "2026-12-14", { item: "small_mice", kind: "buy", qty: 10, price: 30, order: "open" }),
  E("freezer", "2026-12-15", { item: "small_mice", kind: "buy", qty: 10, price: 25, order: "cancelled" }),
  E("sale", "2026-12-16", { what: "Shed Skin", count: 1, cat: "Other" }), // no price
  E("sale", "2026-11-20", { what: "Adult Male", price: 200, count: 1, cat: "Animal" }),
  E("expense", "2025-12-05", { what: "Rack", price: 100, count: 1, cat: "Supplies" }),
];
const amounts = (s) => (s.match(/[−+-]?\$[\d,]+(?:\.\d+)?/g) || []).join(" ");
(async () => {
  const out = []; const p = (s) => { out.push(s); console.log(s); };
  p(`# E17 A3: Money, Corkbark vs the Reptiles card, the same items, Dec 31 2026 (${C.REPO})`);
  const h = await C.boot({ store: C.seedStore({ animals, log, freezer, settings: { feedDay: 6 } }), now: Date.parse("2026-12-31T12:00:00") });
  await h.tab("money"); await C.sleep(50);
  const appText = h.text("#app");
  const tiles = h.$(".k-tiles, .k-mtiles, [class*=tile]");
  p(`Corkbark errors: ${h.errors.length ? h.errors.slice(0, 2).join(" | ") : "none"}`);
  p(`Corkbark Money tab (December): ${J(appText.slice(0, 400))}`);
  p(`Corkbark model.money month ${J(h.R.model.money.month)} year ${J(h.R.model.money.year)} all ${J(h.R.model.money.all)}`);
  const r = rig.make({ "todo.reptiles": animals.map((x) => ({ ...x })), "todo.reptile_log": log.map((x) => ({ ...x })), "todo.reptile_freezer": freezer.map((x) => ({ ...x })) }, { now: NOW });
  await r.ready(); await r.tick(50);
  const tile = r.q(".mt-grid") || r.q("[data-fit]");
  p(`card Money tile: ${J(tile ? r.text(tile.closest("button") || tile) : "(no tile)")}`);
  const MONEY = r.w.ARC.MONEY, sp = r.card._model().spend;
  const tot = (pre) => { const S = sp.moneySales.filter((e) => String(e.date).startsWith(pre)), B = sp.moneySpends.filter((e) => String(e.date).startsWith(pre)); const i = S.reduce((t, e) => t + e.price, 0), o = B.reduce((t, e) => t + e.price, 0) + S.reduce((t, e) => t + (e.fee || 0), 0); return { in: i, spent: o, net: i - o }; };
  p(`card MONEY.totals month ${J(tot("2026-12"))} year ${J(tot("2026"))} all ${J(tot(""))}`);
  const mb = r.q('[data-sect="spending"] button, #moneybtn, button.mtile, [data-act="money"]');
  r.card._state.modal = "money"; r.card._render(); await r.tick(40);
  const pop = r.modal();
  p(`card Money popup (This Month): ${J(pop.slice(0, 500))}`);
  // the words for the same month on each side
  const mA = h.R.model.money.month, mC = tot("2026-12");
  const same = (a, b) => Math.abs(a - b) < 0.005;
  p(`${same(mA.in, mC.in) ? "SAME" : "DIFF"} December In: app ${mA.in} | card ${mC.in}`);
  p(`${same(mA.out, mC.spent) ? "SAME" : "DIFF"} December Spent: app ${mA.out} | card ${mC.spent}`);
  p(`${same(mA.net, mC.net) ? "SAME" : "DIFF"} December Net: app ${mA.net} | card ${mC.net}`);
  p(`amounts on Corkbark's Money tab: ${amounts(appText.slice(0, 600))}`);
  p(`amounts on the card's popup: ${amounts(pop.slice(0, 600))}`);
  fs.writeFileSync(path.join(__dirname, "../out/cork-card-money.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
