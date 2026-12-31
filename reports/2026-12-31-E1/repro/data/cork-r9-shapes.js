// R9 part U: Corkbark animals with the shapes the R8 fixes read: gear Every 0 / "0" / "" / null / missing (No Schedule),
// gear kinds none / other / heat / uvb (the verb), a gear piece renamed with its ✓ logged under the old name, a fourth gear
// piece (past the three shown), Day Temps in °C, a care set as "0", and a care / gear due on a Maintenance-free day.
// Writes out/state-cork-r9shapes.json for cork-duefirst.js (STATE=…). Run: node data/cork-r9-shapes.js
const fs = require("fs"), path = require("path"), J = JSON.stringify;
let n = 1; const item = (summary, d) => ({ uid: "r" + n++, summary, status: "needs_action", description: J(d) });
const sk = (d, h = 9) => Date.parse(d + "T00:00:00-07:00") + h * 3600000;
const animals = [
  item("Hal", { id: "hal", species: "Leopard Gecko", feedDays: 7, gear: [{ name: "Cork Hide", every: 0, last: "2026-11-01", note: "cork round" }, { name: "Water Dish", every: "0", last: "2026-12-01" }, { name: "Heat Mat", kind: "heat", every: "", last: "2026-12-05" }, { name: "Spare Lamp", every: 30, last: "2026-11-01" }] }),
  item("Ivy", { id: "ivy", species: "Crested Gecko", feedDays: 3, tempDay: "24-27°C", humidity: "60-80%", care: { mist: 1, spot: "0", water: 0 }, careSet: { mist: "2026-12-20" },
    gear: [{ name: "Mister Nozzle", kind: "other", every: 14, last: "2026-12-01" }, { name: "Basking Bulb", every: 30, last: "2026-11-25" }, { name: "UVB", kind: "uvb", every: null, last: "2026-06-01" }] }),
  item("Jax", { id: "jax", species: "Ball Python", feedDays: 10, gear: [{ name: "Thermostat 2", kind: "heat", every: 180, last: "2026-06-01" }, { name: "Hide", last: "2026-12-10" }] }),
];
const log = [
  // a ✓ logged under the old name before the rename ("Thermostat" → "Thermostat 2"): neither page counts it now
  item("Jax thermo", { id: "j1", animalId: "jax", type: "gear", what: "Thermostat", date: "2026-12-01", sortKey: sk("2026-12-01"), ts: sk("2026-12-01") }),
  item("Ivy nozzle", { id: "i1", animalId: "ivy", type: "gear", what: "mister nozzle", date: "12/15/2026", sortKey: sk("2026-12-15"), ts: sk("2026-12-15") }),
];
fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "..", "out", "state-cork-r9shapes.json"), J({ "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log) }));
