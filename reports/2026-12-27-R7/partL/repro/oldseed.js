// The old shapes (shared by d9L-old.js and d9L-dash-old.js): older builds, HA's scripts (docs/playbook/backups) and the HA chat.
// ---- the old bins: [name, description, what a person means] ----
const BINS = [
  // script.isopod_add before 2026-12-23: added "%b %-d, %Y", count as typed text, starterSize / starterPrice float or text
  ["HA Add Text", { id: "bin-ha-1", added: "Dec 7, 2026", count: "40 adults", starterSize: "10 adults", starterPrice: "25 each" }, { n: 40, size: 10, price: 25 }],
  // the first dashboard card (2c1e5e3): no id, no v, starter fields as numbers, keepMin, the old "Dec 7" Added
  ["First Card", { added: "Dec 7", count: "about 40", starterPrice: 25, starterSize: 10, keepMin: 10, last_care: "Dec 10", protein: "Dec 3" }, { n: 40, added: "2026-12-07" }],
  ["Count Approx", { id: "o3", added: "2026-12-01", count: "approx. 40" }, { n: 40 }],
  ["Count Ish", { id: "o4", added: "2026-12-01", count: "40ish" }, { n: 40 }],
  ["Count Range Adults", { id: "o5", added: "2026-12-01", count: "20-30 adults" }, { n: 25 }],
  ["Count Spaced Thousands", { id: "o6", added: "2026-12-01", count: "1 500" }, { n: 1500 }],
  ["Count Plus", { id: "o7", added: "2026-12-01", count: "50+" }, { n: 50 }],
  ["Count Null", { id: "o8", added: "2026-12-01", count: null }, { n: null }],
  ["Count Number String", { id: "o9", added: "2026-12-01", count: "40" }, { n: 40 }],
  ["Count Comma Wrong", { id: "o10", added: "2026-12-01", count: "1,5" }, { n: null }],
  ["Count Lots", { id: "o11", added: "2026-12-01", count: "lots" }, { n: null }],
  ["Count Tilde K", { id: "o12", added: "2026-12-01", count: "~1.5K" }, { n: 1500 }],
  // dates in other formats (HA chat, hand edits)
  ["Dates US", { id: "o13", added: "12/01/2026", count: 30, last_care: "12/20/2026", protein: "2026-12-7", calcium: "Dec 1, 2026", mancae: "December 15" }, { added: "2026-12-01", last_care: "2026-12-20", protein: "2026-12-07", calcium: "2026-12-01", mancae: "2026-12-15" }],
  ["Dates Slash", { id: "o14", added: "2026/12/01", count: 30, last_care: "2026/12/20" }, { added: "2026-12-01", last_care: "2026-12-20" }],
  // schedules
  ["Every Null", { id: "o15", added: "2026-12-01", count: 30, every: null }, {}],
  ["Every Text", { id: "o16", added: "2026-12-01", count: 30, every: { mist: "3", protein: "14 days", calcium: null, topup: "" } }, { mist: 3, protein: 14 }],
  ["Every Number", { id: "o17", added: "2026-12-01", count: 30, every: "7" }, {}],
  // care targets as the HA chat wrote them, and as strings
  ["Tgt Strings", { id: "o18", added: "2026-12-01", count: 30, tgt: { moist: "humid", t: ["70", "80"] } }, { t: [70, 80] }],
  ["Tgt Text Range", { id: "o19", added: "2026-12-01", count: 30, tgt: { t: "70-80" } }, { t: [70, 80] }],
  ["Care Text Only", { id: "o20", added: "2026-12-01", count: 30, care: { name: "Porcellio laevis", temperature: "72-80°F is ideal; a 72-78°F room is fine.", moisture: "55-65% humidity, keep a third damp" } }, { t: [72, 80] }],
  // quarantine shapes
  ["Quarantine Old", { id: "o21", added: "2026-12-01", count: 30, quarantine: { since: "Dec 1", days: "28" } }, { q: true }],
  ["Quarantine True", { id: "o22", added: "2026-12-01", count: 30, quarantine: true }, { q: true }],
  // a problem as script.isopod_log wrote it, and the old Line shapes
  ["Old Problem", { id: "o23", added: "2026-12-01", count: 30, problem: "Dec 7: mites on the lid" }, {}],
  ["Line Lower", { id: "o24", added: "2026-12-01", count: 30, line: "line a", gen: "f2" }, {}],
  ["Kind Caps", { id: "o25", added: "2026-12-01", count: "", kind: "Springtails" }, {}],
  ["Numbers As Strings", { id: "o26", added: "2026-12-01", count: "30", starterSize: "10", starterPrice: "25.00", updated: "1796100000000", v: "1" }, { n: 30, size: 10, price: 25 }],
];
const LOG = [
  { summary: "Dec 7 · First Card · Added · ~about 40" }, // a summary-only line (the oldest script)
  { summary: "Dec 8 · HA Add Text · Sold 5 · $25 · → Kim", d: { type: "event", id: "ha-1", date: "2026-12-08", sortKey: "1796713200000", species: "HA Add Text", event: "Sold", qty: "5", price: "25", buyer: "Kim" } },
  { summary: "Dec 9 · Numbers As Strings · Sold 1,500", d: { type: "event", id: "ha-2", date: "2026-12-09", sortKey: 1796799600000, species: "Numbers As Strings", event: "Sold", qty: "1,500", price: "$1,250.50" } },
  { summary: "Dec 10 · General · Bought · $12.99 each · Leaf Litter", d: { type: "event", id: "ha-3", date: "2026-12-10", species: "", event: "Bought", price: "12.99 each", what: "Leaf Litter", cat: "Supplies" } },
  { summary: "Dec 11 · Count Approx · Loss 3 adults", d: { type: "event", id: "ha-4", date: "2026-12-11", species: "Count Approx", event: "Loss", qty: "3 adults" } },
  { summary: "12/12 · Count Approx · Protein", d: { type: "event", id: "ha-5", date: "12/12/2026", species: "Count Approx", event: "Protein" } },
  { summary: "Dec 13 · Count Approx · Treatment 14 days", d: { type: "event", id: "ha-6", date: "2026-12-13", species: "Count Approx", event: "Treatment", qty: "14 days", note: "predatory mites" } },
  { summary: "Dec 14 · Count Approx · Misted & Fed", d: { type: "event", date: "2026-12-14", species: "Count Approx", event: "Misted & Fed" } }, // no id
  { summary: "Week of Dec 7", d: { type: "week", week: "2026-12-07", done: ["Count Approx"], missed: ["First Card"] } },
];
const SUP = [
  { summary: "Leaf Litter", d: { id: "s1", qty: "2 bags", unit: "", low: "1", expires: "Jan 2027" } },
  { summary: "Springtail Food", d: { id: "s2", qty: null, low: null } },
  { summary: "Coco Fiber", d: { qty: 3, low: 1 } }, // no id
];

module.exports = { BINS, LOG, SUP };
