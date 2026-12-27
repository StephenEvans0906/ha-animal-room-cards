// R8 part U: Corkbark animals with the schedule texts R7 taught readDays ("6 months", "quarterly", "every other day",
// "3 wks", "1 year", "2 mos"), one over 3,650 days, and Maintenance-free dates in older shapes. Writes
// out/state-cork-r8shapes.json for cork-duefirst.js (STATE=…). Run: node data/cork-r8-shapes.js
const fs = require("fs"), path = require("path"), J = JSON.stringify;
let n = 1; const item = (summary, d) => ({ uid: "s" + n++, summary, status: "needs_action", description: J(d) });
const sk = (d, h = 9) => Date.parse(d + "T00:00:00-07:00") + h * 3600000;
const animals = [
  item("Nova", { id: "nova", species: "Bearded Dragon", feedDays: "every other day", care: { substrate: "quarterly", spot: "every other day", soak: "3 wks", water: "2 mos" }, careSet: { substrate: "2026-10-01", spot: "12/18/2026", soak: "Dec 1, 2026", water: "2026-11-01" },
    gear: [{ name: "UVB Tube", kind: "uvb", every: "6 months", last: "06/20/2026" }, { name: "Thermostat Probe", kind: "other", every: "1 year", last: "2026-01-02" }, { name: "Basking Bulb", kind: "heat", every: "3 wks", last: "Dec 1, 2026" }, { name: "Rock", every: "3651", last: "2026-12-01" }] }),
  item("Pip", { id: "pip", species: "Leopard Gecko", feedDays: "2-3", care: { water: "every other day", mist: "3651" }, careSet: { water: "2026-12-19" } }),
];
const log = [
  item("Nova spot", { id: "n1", animalId: "nova", type: "care", care: "spot", date: "12/20/2026", sortKey: sk("2026-12-20"), ts: sk("2026-12-20") }),
  item("Nova bulb", { id: "n2", animalId: "nova", type: "gear", what: "basking bulb", date: "Dec 10, 2026", sortKey: sk("2026-12-10"), ts: sk("2026-12-10") }),
];
fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "..", "out", "state-cork-r8shapes.json"), J({ "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log) }));
