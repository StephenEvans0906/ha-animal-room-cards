// R7 part U (2): more "two readers for one value", Corkbark vs the Reptiles dashboard card, after the R6 fixes.
//  a) Day Temps / Humidity typed in the card's own text boxes ("88-90°F", "50-60%") and no tgt: Corkbark reads them as the
//     targets (rmodel.js tgtFromText, on purpose: AGENTS.md "Read From …"), the card shows text and has no target.
//  b) gear Replace Every as text ("2 weeks", "6 months") vs care every as text, in both apps.
//  c) a gear entry whose name differs only by an accent ("Cafe Bulb" for gear "Café Bulb").
// Run: REPO=<checkout> node cork-two-readers2.js
const path = require("path");
const C = require("./cork-lib.js");
const rig = require("./card-rig.js");
const REPO = C.REPO, J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z");
let uid = 1;
const item = (summary, d) => ({ uid: "y" + uid++, summary, status: "needs_action", description: J(d) });
const sk = (d, h = 9) => Date.parse(d + "T00:00:00-07:00") + h * 3600000;
const animals = [
  item("Tex", { id: "tex", species: "Bearded Dragon", feedDays: 2, tempDay: "88-90°F", humidity: "30-40%", haTemp: "sensor.tex_t", haRh: "sensor.tex_h" }),
  item("Gil", { id: "gil", species: "Bearded Dragon", feedDays: 2, care: { substrate: "2 weeks", soak: "6 months" }, careSet: { substrate: "2026-12-01", soak: "2026-12-01" }, gear: [{ name: "Screen Clean", kind: "other", every: "2 weeks", last: "2026-12-01" }, { name: "UVB", kind: "uvb", every: "6 months", last: "2026-12-01" }] }),
  item("Kai", { id: "kai", species: "Crested Gecko", feedDays: 3, gear: [{ name: "Café Bulb", kind: "heat", every: 30, last: "2026-11-01" }] }),
];
const log = [
  item("Tex reading", { id: "r1", animalId: "tex", type: "reading", tempF: 95, rh: 70, date: "2026-12-21", sortKey: sk("2026-12-21", 8), ts: sk("2026-12-21", 8) }),
  item("Kai bulb", { id: "r2", animalId: "kai", type: "gear", what: "Cafe Bulb", date: "2026-12-05", sortKey: sk("2026-12-05"), ts: sk("2026-12-05") }),
];
(async () => {
  const store = { "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]" };
  const h = await C.boot(REPO, store, Date.parse("2026-12-21T12:00:00"));
  const m = h.R.model, A = (id) => m.animals.find((a) => a.id === id);
  const r = rig.make({ "todo.reptiles": animals.map((x) => ({ ...x })), "todo.reptile_log": log.map((x) => ({ ...x })) }, { now: NOW });
  r.hass.states = { "sensor.tex_t": { state: "95", attributes: { unit_of_measurement: "°F" }, last_updated: new Date(NOW - 600000).toISOString() }, "sensor.tex_h": { state: "70", attributes: { unit_of_measurement: "%" }, last_updated: new Date(NOW - 600000).toISOString() } };
  await r.ready();
  const cm = r.card._model(), K = (id) => cm.animals.find((a) => a.id === id);
  console.log(`# Corkbark vs Reptiles card, more two readers; ${REPO}`);
  // a)
  const tex = A("tex"), ctex = K("tex"), sens = r.card._sensor(ctex);
  console.log(`a) Tex (tempDay "88-90°F", humidity "30-40%", no tgt), a 95°F / 70% reading or sensor:`);
  console.log(`   Corkbark targets: ${J((tex.targets || []).map((t) => `${t.k} ${t.min}-${t.max}`))}; alerts: ${J((tex.alerts || []).map((x) => x.text))}`);
  console.log(`   card tgt: ${J(ctex.tgt || null)}; sensor chip inT=${sens && sens.inT} inH=${sens && sens.inH} (null = no target to check)`);
  // the card's Off Target list on the main page (only animals with inT/inH false are listed)
  const offList = r.card.shadowRoot ? /Off Target|Target \d/.test(r.card.shadowRoot.textContent) : false;
  console.log(`   card main page says anything about Tex being off target: ${offList}`);
  // (R8: the card now reads the text boxes as targets when none is set, without writing tgt (AGENTS.md "Corkbark R7"), so the
  // check is the sensor chip: a 95°F / 70% reading against 88-90°F / 30-40% must read off target in both)
  console.log(`   ${(tex.targets || []).length && !(sens && sens.inT === false && sens.inH === false) ? "DIFF" : "SAME"}`);
  // b)
  const gil = A("gil"), cgil = K("gil");
  console.log(`b) Gil: care substrate "2 weeks" / soak "6 months", gear Screen Clean "2 weeks" / UVB "6 months" (all from Dec 1):`);
  console.log(`   Corkbark care: ${J(gil.careDue.map((c) => `${c.k} every ${c.every} due ${c.due}`))}; gear: ${J(gil.gearList.map((g) => `${g.name} every ${g.every} due ${g.due}`))}`);
  console.log(`   card care: ${J(cgil.careDue.map((c) => `${c.k} every ${c.every} due ${c.due}`))}; gear: ${J(cgil.gearList.map((g) => `${g.name} every ${g.every} due ${g.due}`))}`);
  const g2 = gil.gearList.find((g) => g.name === "Screen Clean"), c2 = gil.careDue.find((c) => c.k === "substrate");
  console.log(`   ${g2.every !== c2.every ? "DIFF" : "SAME"} the same "2 weeks" is ${c2.every} days for care and ${g2.every} for gear (both apps)`);
  // c)
  const kai = A("kai"), ckai = K("kai");
  console.log(`c) Kai: gear "Café Bulb", entry "Cafe Bulb" Dec 5: Corkbark last ${kai.gearList[0].last} due ${kai.gearList[0].due} | card last ${ckai.gearList[0].last} due ${ckai.gearList[0].due} ${kai.gearList[0].due === ckai.gearList[0].due ? "SAME" : "DIFF"}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
