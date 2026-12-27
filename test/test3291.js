// R6 #13, #14, #22, #26 (Reptiles card): the card reads the records the HA chat and older builds wrote the way Corkbark
// does: log dates "12/18/2026" / "Dec 18, 2026" / with a time, Feeds Every "every 10 days" / "10-14" / "2 weeks", care
// "every 3 days", a care set with no start (due today), a care start "12/01/2026", gear Last "06/01/2026", Quarantine Since
// "12/01/2026", a medication course from a text date, money dated "12/20/2026", Prey % "10-15%", targets "84-88" and
// ["84°F", "88°F"] (Targets row, and the shared sensor chip says in range at 86°F). A Prey "[object Object]" (an older
// Corkbark's Edit) is never shown or copied into a quick Fed, the Fed list's Fed or Details.
const R = require("./reptile-rig.js");
const J = JSON.stringify;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const A = (uid, name, d) => ({ uid, summary: name, description: { id: name.toLowerCase(), name, species: "Ball Python", ...d } });
const L = (uid, d) => ({ uid, summary: `${d.date} · ${d.type}`, description: { id: uid, ...d } });
(async () => {
  const h = R.make({
    "todo.reptiles": [
      A("a1", "Rex", { feedDays: "every 10 days", prey: "Small Rat", care: { water: "every 3 days" }, careSet: { water: "12/01/2026" }, gear: [{ name: "Thermostat", every: 180, last: "06/01/2026" }], qSince: "12/01/2026", qDays: "60 days", preyPct: "10-15%", tgt: { tDay: "84-88" } }),
      A("a2", "Mo", { feedDays: "10-14", prey: "[object Object]", care: { mist: 2 }, tgt: { tDay: ["84°F", "88°F"], rhDay: ["55%", "65%"] }, haTemp: "sensor.mo_t" }),
      A("a3", "Cy", { feedDays: "2 weeks" }),
      A("a4", "Zed", { feedDays: 7, prey: "[object Object]" }),
    ],
    "todo.reptile_log": [
      L("l1", { type: "feed", animalId: "rex", date: "12/18/2026", prey: "Small Rat", preyG: 40 }),
      L("l2", { type: "feed", animalId: "mo", date: "Dec 18, 2026", prey: "[object Object]" }),
      L("l3", { type: "feed", animalId: "cy", date: "2026-12-18T10:00:00" }),
      L("l8", { type: "feed", animalId: "zed", date: "11/01/2026" }),
      L("l4", { type: "weight", animalId: "rex", date: "12/15/2026", grams: 1500 }),
      L("l5", { type: "med", animalId: "rex", date: "12/18/2026", what: "Baytril", days: "7 days" }),
      L("l6", { type: "expense", date: "12/20/2026", what: "Hide", price: "1,250.50" }),
      L("l7", { type: "sale", date: "Dec 20, 2026", what: "Hatchling", price: "$120", count: 1 }),
    ],
  });
  h.hass.states["sensor.mo_t"] = { state: "86", attributes: { unit_of_measurement: "°F" } };
  await h.ready();
  const m = h.card._model(), an = (n) => m.animals.find((a) => a.realName === n);
  const rex = an("Rex"), mo = an("Mo"), cy = an("Cy");
  ok(rex.feedDays === 10 && mo.feedDays === 10 && cy.feedDays === 14, `Feeds Every read: ${rex.feedDays} / ${mo.feedDays} / ${cy.feedDays}`);
  ok(rex.lastFeed && rex.lastFeed._d.date === "2026-12-18" && mo.lastFeed && mo.lastFeed._d.date === "2026-12-18" && cy.lastFeed && cy.lastFeed._d.date === "2026-12-18", "fed dates in other shapes are read");
  ok(!/No Feeds Logged/.test(rex.statusText + mo.statusText + cy.statusText), `feed status: ${rex.statusText} / ${mo.statusText} / ${cy.statusText}`);
  ok(J(rex.weights.map((w) => w.date)) === J(["2026-12-15"]), `weight date read: ${J(rex.weights)}`);
  ok(rex.preyChk && rex.preyChk.stepUp, `Prey % "10-15%" gives the prey check: ${J(rex.preyChk)}`);
  const w = rex.careDue.find((c) => c.k === "water");
  ok(w && w.every === 3 && w.due === "2026-12-04", `care "every 3 days" from "12/01/2026": ${J(w)}`);
  const mist = mo.careDue.find((c) => c.k === "mist");
  ok(mist && mist.due === h.today() && mist.isDue, `a care never done with no start is due today, as in Corkbark: ${J(mist)}`);
  const g = rex.gearList[0];
  ok(g && g.last === "2026-06-01" && g.due === "2026-11-28" && g.isDue, `gear Last "06/01/2026" read: ${J(g)}`);
  const q = h.card._quar(rex);
  ok(q && q.since === "2026-12-01" && q.days === 60, `quarantine from "12/01/2026": ${J(q)}`);
  const cs = h.card._courses(rex);
  ok(cs.length === 1 && cs[0].day === 4 && cs[0].running, `course from "12/18/2026": ${J(cs)}`);
  ok(J(rex.tgt.tDay) === "[84,88]" && J(mo.tgt.tDay) === "[84,88]" && J(mo.tgt.rhDay) === "[55,65]", `targets read: ${J(rex.tgt)} ${J(mo.tgt)}`);
  const rs = h.w.ARC.readSensor(h.hass, { haTemp: "sensor.mo_t", tgt: { tDay: ["84°F", "88°F"] } });
  ok(rs && rs.inT === true, `shared sensor chip: 86°F in "84°F"-"88°F": ${J(rs)}`);
  const rsBad = h.w.ARC.readSensor(h.hass, { haTemp: "sensor.mo_t", tgt: { tDay: ["hot", "88"] } });
  ok(rsBad && rsBad.inT === null, `a target that can't be read gives no check: ${J(rsBad && rsBad.inT)}`);
  ok(mo.prey === "" && mo.lastFeed._d.prey === "", `Prey "[object Object]" reads as nothing: ${J(mo.prey)}`);
  // money dated in other shapes counts in This Year
  const sp = m.spend;
  ok(sp.moneySpends.some((e) => e.price === 1250.5 && e.date === "2026-12-20") && sp.moneySales.some((e) => e.price === 120 && e.date === "2026-12-20"), `money read: ${J(sp.moneySpends.map((e) => [e.date, e.price]))} ${J(sp.moneySales.map((e) => [e.date, e.price]))}`);
  // the popup: Targets row, Details without the junk prey
  await h.click("[data-open='a2']");
  const pop = h.modal();
  ok(/Day Target\s*84–88°F/.test(pop), "Mo's popup shows the Day Target read from text");
  ok(!/object Object/.test(pop), "Details never shows [object Object]");
  // quick Fed from the popup and Fed from the Fed list: no junk prey copied
  const n0 = h.logs().length;
  await h.click("[data-q='feed']", 60);
  const f1 = h.logs().slice(n0).find((x) => x.type === "feed");
  ok(f1 && !("prey" in f1), `quick Fed saved prey ${J(f1 && f1.prey)}`);
  if (h.q("#close")) await h.click("#close");
  h.advance(3000);
  const fl = h.q("[data-flfed='a4']");
  if (fl) { const n1 = h.logs().length; await h.click("[data-flfed='a4']", 60); const f2 = h.logs().slice(n1).find((x) => x.type === "feed"); ok(f2 && !("prey" in f2), `Fed list saved prey ${J(f2 && f2.prey)}`); }
  else ok(false, "no Fed list Fed button for Zed (overdue)");
  ok(!/object Object/.test(h.text()), "the page never shows [object Object]");
  console.log(fails ? `test3291: ${fails} FAILED` : "test3291: all passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
