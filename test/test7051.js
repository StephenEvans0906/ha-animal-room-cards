// test7051 (Stephen, Jan 1 2027; Duet E17 #5): on the dashboard Reptiles card, Corkbark's wording wins.
// Money: a total against a month that had $0 of it says the dollars ("↑ $59.61 vs Nov", not "None In Nov"); the sales'
// fees are their own "Fees" row in the Category breakdown (not inside the Animal row); there is no "Need A Look" line, and
// an unpriced entry is listed in Transactions instead, as Corkbark lists it. Feeding: "Feeding Not Tracked", "N Days Ago",
// and a never-fed animal's first feed date worked out as Corkbark does (rmodel.js: one schedule after it was added, on the
// Feeding Day for weekly-or-longer schedules; a new arrival on its first-feed step's day). Rule 0: Siphon's and
// Leaflitter's cards keep their own Money wording (the shared default is unchanged) and their short "3d Ago".
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const rig = require("./reptile-rig.js");
const RM = require("../apps/reptile/www/rmodel.js");
const J = JSON.stringify;
let uid = 1;
const item = (summary, d) => ({ uid: "x" + uid++, summary, status: "needs_action", description: J(d) });
const sk = (d, h = 9) => Date.parse(d + "T00:00:00-07:00") + h * 3600000;
const L = (id, type, date, more = {}) => item(`${id} ${type}`, { id: `l${uid}`, animalId: id, type, date, sortKey: sk(date), ts: sk(date), ...more });
const A = (name, d) => item(name, { species: "Ball Python", feedMode: "schedule", feedDays: 7, ...d });
const animals = [
  A("Newbie", { id: "newbie", added: "2026-12-26", acquired: "2026-12-26" }), // first feed Sat Jan 2
  A("Arrival", { id: "arr", added: "2026-12-28", acquired: "2026-12-28", arrival: { on: "2026-12-28", state: "open", steps: [{ k: "feed", t: "First Feeding After 7 Days", day: 7, log: "feed" }] } }),
  A("Frog", { id: "frog", species: "Pacman Frog", feedDays: 2, added: "2026-12-30", acquired: "2026-12-30" }), // every 2 days: no Saturday
  A("Old Timer", { id: "old", acquired: "2026-11-01" }), // never fed, added long ago: late, as Corkbark
  A("No Dates", { id: "nodates" }),
  A("Untracked", { id: "none", feedMode: "none" }),
  A("Basic", { id: "basic", added: "2026-10-01" }),
  A("Logger", { id: "logger", feedMode: "log", added: "2026-10-01" }),
];
const log = [
  L("basic", "feed", "2026-12-28"), L("logger", "feed", "2026-11-20"),
  item("2026-11-10 · General · Sale · Rex · $200", { id: "s0", type: "sale", what: "Rex", price: 200, cat: "Animal", count: 1, date: "2026-11-10", sortKey: sk("2026-11-10") }),
  item("2026-12-20 · General · Sale · Pip · $120", { id: "s1", type: "sale", what: "Pip", price: 120, fee: 9.61, cat: "Animal", count: 1, platform: "MorphMarket", date: "2026-12-20", sortKey: sk("2026-12-20") }),
  item("2026-12-12 · General · Expense · Substrate · $50", { id: "x1", type: "expense", what: "Substrate", price: 50, cat: "Supplies", date: "2026-12-12", sortKey: sk("2026-12-12") }),
  item("2026-12-14 · General · Expense · Tubs", { id: "x2", type: "expense", what: "Tubs", cat: "Supplies", date: "2026-12-14", sortKey: sk("2026-12-14") }),
];
(async () => {
  const app = RM.build({ animals, log: log.slice(0, 2), freezer: [] }, { today: "2026-12-31", settings: { feedDay: 6 } });
  const appBy = Object.fromEntries(app.animals.map((a) => [a.id, a]));
  const r = rig.make({ "todo.reptiles": animals.map((x) => ({ ...x })), "todo.reptile_log": log.map((x) => ({ ...x })) }, { now: Date.parse("2026-12-31T19:00:00Z") });
  await r.ready(); await r.tick(30);
  const m = r.card._model(), card = Object.fromEntries(m.animals.map((a) => [a.id, a]));
  // ---- feeding: the same first feed date as Corkbark, in its words
  for (const id of ["newbie", "arr", "frog", "old", "basic"]) assert.strictEqual(card[id].due, appBy[id].due, `${id}: the same due date (app "${appBy[id].statusText}", card "${card[id].statusText}")`);
  assert.strictEqual(card.newbie.due, "2027-01-02"); assert.strictEqual(card.newbie.statusText, "No Feeds Logged Yet · First Feed Sat, Jan 2");
  assert.strictEqual(card.arr.due, "2027-01-04", "a new arrival: its first-feed step's day"); assert.ok(/^No Feeds Logged Yet · First Feed /.test(card.arr.statusText), card.arr.statusText);
  assert.strictEqual(card.frog.due, "2027-01-01", "every 2 days isn't moved to Saturday");
  assert.strictEqual(card.old.status, "late", "added long ago and never fed: late, as Corkbark"); assert.strictEqual(card.old.status, appBy.old.status);
  assert.strictEqual(card.nodates.statusText, "No Feeds Logged Yet"); assert.strictEqual(card.nodates.statusText, appBy.nodates.statusText);
  assert.strictEqual(card.none.statusText, "Feeding Not Tracked"); assert.strictEqual(card.none.statusText, appBy.none.statusText);
  assert.ok(/Fed 3 Days Ago/.test(r.text()), "N Days Ago, as Corkbark");
  assert.strictEqual(card.logger.statusText, "Last Fed 6 Weeks Ago"); assert.strictEqual(card.logger.statusText, appBy.logger.statusText);
  // ---- Money
  await r.click("#moneyopen");
  const modal = () => r.card.shadowRoot.querySelector(".mmodal").textContent.replace(/\s+/g, " ");
  const cmp = [...r.card.shadowRoot.querySelectorAll(".mcmp")].map((x) => x.textContent.replace(/\s+/g, " ").trim());
  assert.ok(cmp.includes("↑ $59.61 vs Nov"), "Spent against a $0 November says the dollars: " + J(cmp));
  assert.ok(!/None In Nov/.test(modal()), modal());
  assert.ok(!/Needs? A Look/.test(modal()), "no Need A Look line");
  const rows = [...r.card.shadowRoot.querySelectorAll(".mtable .mrow:not(.mthead)")].map((x) => [x.querySelector(".mname").textContent.trim(), [...x.querySelectorAll(".mamt")].map((y) => (y.querySelector(".ma-x") || y).textContent.trim())]);
  const row = (n) => (rows.find((x) => x[0] === n) || [])[1];
  assert.deepStrictEqual(row("Animal"), ["$120", "—", "+$120"], "the Animal row has no fee in it: " + J(rows));
  assert.deepStrictEqual(row("Fees"), ["—", "$9.61", "−$9.61"], "Fees is its own row: " + J(rows));
  assert.ok(row("Supplies"), J(rows));
  // the Fees row lists the sale its fee came from
  await r.click('[data-mgrp="Fees"]');
  assert.ok(/Pip/.test(r.card.shadowRoot.querySelector('[data-mgrp="Fees"]').nextElementSibling.textContent), "the Fees row opens to its sale");
  // Transactions: the unpriced Tubs is listed with the rest
  await r.click("[data-mtab='txn']");
  assert.ok(/Tubs/.test(modal()) && /All \(3\)/.test(modal()), modal().slice(modal().indexOf("Transactions")));
  // ---- Rule 0: the shared Money default (Siphon's and Leaflitter's cards) is unchanged
  // (shared.js alone, in a page of its own: its MONEY, RoomCardBase and ago as the other cards get them)
  const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path");
  const w2 = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only" }).window; w2.Date.now = () => Date.parse("2026-12-31T19:00:00Z");
  w2.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
  const S = (expr) => JSON.parse(w2.eval(`(() => { const { MONEY, RoomCardBase, ago } = window.ARC; return JSON.stringify(${expr}); })()`));
  assert.strictEqual(S(`RoomCardBase.prototype.MONEY_CORK === undefined`), true, "only the Reptiles card sets MONEY_CORK");
  const bd = S(`MONEY.breakdown([{ date: "2026-12-20", price: 120, fee: 9.61, cat: "Animal", qty: 1 }], [], { k: "month", a: "2026-12" }, "cat")`);
  assert.strictEqual(bd.length, 1); assert.strictEqual(bd[0].key, "Animal"); assert.strictEqual(bd[0].fees, 9.61, "default: the fee stays inside its sale's row");
  assert.strictEqual(J(S(`MONEY.change(50, 0, "spent")`)), J({ text: "none", cls: "" }), "default: None In …");
  assert.strictEqual(S(`ago("2026-12-28")`), "3d ago", "the shared ago (Siphon's and Leaflitter's cards) is unchanged");
  console.log("test7051 ok: the Reptiles card says Money and feeding in Corkbark's words; the other cards keep theirs");
  process.exit(0);
})().catch((e) => { console.log("FAIL", (e && e.stack) || e); process.exit(1); });
