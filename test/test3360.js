// test3360 (R7 5, 24, 29c): one schedule reader for care and gear, in Corkbark (rmodel.js) and the Reptiles card (RR):
// "2 weeks" is 14, "6 months" 180, "monthly" 30, "every other day" 2, "quarterly" 90, for care and for a gear Replace
// Every alike (gear was read as a bare number: "2 weeks" every 2 days, "monthly" no schedule). A gear entry "Cafe Bulb"
// counts for gear "Café Bulb" in both (names matched without case, accents or outer spaces). A care or gear schedule over
// 3,650 days (the forms' limit) is no schedule, never "Every 99999 Days".
const M = require("../apps/reptile/www/rmodel.js");
const R = require("./reptile-rig.js");
const J = JSON.stringify;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const want = { "2 weeks": 14, "6 months": 180, "monthly": 30, "Every Other Day": 2, "quarterly": 90, "every 2 weeks": 14, "1 year": 365, "10-14": 10, "3 wks": 21 };
for (const [v, n] of Object.entries(want)) ok(M.readDays(v) === n, `Corkbark readDays(${J(v)}) = ${M.readDays(v)}, want ${n}`);
const gil = { id: "gil", name: "Gil", species: "Leopard Gecko", feedDays: 7, acquired: "2026-01-01", added: "2026-01-01",
  care: { substrate: "2 weeks", soak: "6 months", spot: "99999" }, careSet: { substrate: "2026-12-01", soak: "2026-12-01", spot: "2026-12-01" },
  gear: [{ name: "Screen Clean", every: "2 weeks", last: "2026-12-01" }, { name: "UVB", every: "6 months", last: "2026-12-01" }, { name: "Heat Mat", every: "monthly", last: "2026-12-01" }] };
const kai = { id: "kai", name: "Kai", species: "Leopard Gecko", feedDays: 7, acquired: "2026-01-01", added: "2026-01-01", gear: [{ name: "Café Bulb", every: 30, last: "2026-11-01" }, { name: "Huge", every: 99999, last: "2026-11-01" }] };
const logE = { id: "e1", animalId: "kai", type: "gear", what: "Cafe Bulb ", date: "2026-12-05", sortKey: Date.parse("2026-12-05T15:00:00Z") };
const m = M.build({ animals: [{ uid: "u-gil", summary: "Gil", description: J(gil) }, { uid: "u-kai", summary: "Kai", description: J(kai) }], log: [{ uid: "l1", summary: "x", description: J(logE) }] }, { today: "2026-12-24" });
const a = m.animals[0], gC = Object.fromEntries(a.gearList.concat(m.animals[1].gearList).map((g) => [g.name, [g.every, g.due]])), cC = Object.fromEntries(a.careDue.map((c) => [c.k, [c.every, c.due]]));
ok(J(gC) === J({ "Screen Clean": [14, "2026-12-15"], UVB: [180, "2027-05-30"], "Heat Mat": [30, "2026-12-31"], "Café Bulb": [30, "2027-01-04"], Huge: [0, ""] }), `Corkbark gear: ${J(gC)}`);
ok(J(cC) === J({ substrate: [14, "2026-12-15"], soak: [180, "2027-05-30"] }), `Corkbark care (no "Every 99999 Days"): ${J(cC)}`);
(async () => {
  const h = R.make({ "todo.reptiles": [{ uid: "u-gil", summary: "Gil", description: gil }, { uid: "u-kai", summary: "Kai", description: kai }], "todo.reptile_log": [{ uid: "l1", summary: "x", description: logE }] });
  await h.ready();
  const an = h.card._model().animals, c = an.find((x) => x.id === "gil");
  const gK = Object.fromEntries(c.gearList.concat(an.find((x) => x.id === "kai").gearList).map((g) => [g.name, [g.every, g.due]])), cK = Object.fromEntries(c.careDue.map((x) => [x.k, [x.every, x.due]]));
  ok(J(gK) === J(gC), `card gear = Corkbark gear: ${J(gK)}`);
  ok(J(cK) === J(cC), `card care = Corkbark care: ${J(cK)}`);
  console.log(fails ? `test3360: ${fails} FAILED` : "test3360 ok: care and gear schedules read one way in Corkbark and the card; accents fold; over 3,650 days is no schedule");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
