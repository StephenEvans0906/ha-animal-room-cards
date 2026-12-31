// R9 part U: Leaflitter bins with the dates R8 made strict ("Dec 99", "Feb 30", "2026-02-30", "13/45/2026", "Jun 31") and the
// schedule texts R8 capped ("1 year" 365, "100000 days" and "999 months" no value, "0.4" daily). Writes
// out/state-leaf-r9shapes.json for leaf-duefirst.js (STATE=…). Run: node data/leaf-r9-shapes.js
const fs = require("fs"), path = require("path"), J = JSON.stringify;
const bins = [
  { summary: "Bad Added", status: "completed", d: { id: "ba", species: "Porcellio scaber", kind: "isopod", count: 30, added: "Feb 30", last_care: "2026-12-22", every: { protein: 14, calcium: 30 } } },
  { summary: "Bad Care", status: "completed", d: { id: "bc", species: "Porcellio laevis", kind: "isopod", count: 30, added: "2026-11-01", last_care: "Dec 99", protein: "2026-02-30", calcium: "13/45/2026", every: { mist: 3 } } },
  { summary: "Jun Last", status: "completed", d: { id: "jl", species: "Armadillidium vulgare", kind: "isopod", count: 40, added: "2026-06-01", last_care: "Jun 31", protein: "Dec 0", every: { protein: "1 year", calcium: "100000 days", mist: "0.4", topup: "999 months" } } },
  { summary: "Spring Bad", status: "completed", d: { id: "sb", species: "Springtails", kind: "springtail", count: 100, added: "2026-12-01", topup: "Feb 30, 2026", every: { topup: "2 weeks" } } },
];
const files = { "fishroom/tanks.json": J(bins.map((b, i) => ({ uid: "r" + i, summary: b.summary, status: b.status, description: J(b.d) }))), "fishroom/log.json": "[]", "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" };
fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "..", "out", "state-leaf-r9shapes.json"), J({ files }));
