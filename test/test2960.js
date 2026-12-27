// Leaflitter Maintenance Days, the pure rule (test2960): IsopodLogic.maintSnap(due, set, ctx) moves a real due date onto
// the keeper's care weekdays. The spec's vectors exactly, then the edges: no days, all 7 days, Keep Exact Date, short jobs,
// odd stored values, the gap between days and the label the toast uses.
const L = require("../app/www/isopodlogic.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const C = { today: "2026-12-26", lastDone: "2026-12-21", every: 10 };
const eq = (set, due, want, ctx = C, msg = "") => { const got = L.maintSnap(due, set, ctx); check(got === want, `${JSON.stringify(set)} due ${due} → ${want}${msg ? ` (${msg})` : ""}: got ${got}`); };
// ---- the vectors ----
eq({ days: [1], mode: "closest" }, "2026-12-31", "2026-12-28", C, "Thu: Mon 3 back vs 4 ahead");
eq({ days: [1], mode: "closest" }, "2027-01-01", "2027-01-04", C, "Fri: 4 back vs 3 ahead");
eq({ days: [1, 5], mode: "earlier" }, "2026-12-31", "2026-12-28");
eq({ days: [1, 5], mode: "later" }, "2026-12-29", "2027-01-01");
const C6 = { today: "2026-12-30", lastDone: "2026-12-24", every: 8 };
eq({ days: [6], mode: "earlier" }, "2027-01-01", "2027-01-02", C6, "prev Sat Dec 26 is past while the job isn't late");
eq({ days: [6], mode: "earlier" }, "2027-01-01", "2027-01-01", { ...C6, every: 1 }, "every 1: unchanged");
eq({ days: [6], mode: "earlier" }, "2027-01-01", "2027-01-01", { ...C6, exact: true }, "exact: unchanged");
// ---- nothing moves ----
eq(null, "2026-12-31", "2026-12-31", C, "no setting");
eq({ days: [], mode: "earlier" }, "2026-12-31", "2026-12-31", C, "no days on");
eq({ days: [1, 2, 3, 4, 5, 6, 7], mode: "earlier" }, "2026-12-31", "2026-12-31", C, "all 7 on");
eq({ days: [1, 5], mode: "earlier" }, "2026-12-31", "2026-12-31", { ...C, every: 3 }, "every 3 < gap 4");
eq({ days: [1, 5], mode: "earlier" }, "2026-12-31", "2026-12-28", { ...C, every: 4 }, "every 4 = gap 4: moves");
eq({ days: [1], mode: "later" }, "2026-12-28", "2026-12-28", C, "due on a maintenance day stays");
// ---- guards ----
eq({ days: [1], mode: "earlier" }, "2026-12-27", "2026-12-28", { today: "2026-12-20", lastDone: "2026-12-21", every: 7 }, "prev Mon Dec 21 is the day it was done → next");
eq({ days: [1], mode: "closest" }, "2026-12-22", "2026-12-28", { today: "2026-12-24", lastDone: "2026-12-15", every: 7 }, "real date passed, Mon Dec 21 passed: rolls on to Mon Dec 28 (R5 blocker 6)");
eq({ days: [1], mode: "closest" }, "2026-12-17", "2026-12-21", { today: "2026-12-26", lastDone: "2026-12-07", every: 10 }, "late: counts from the first Mon on or after the real date");
eq({ days: [4], mode: "closest" }, "2026-12-26", "2026-12-24", { today: "2026-12-24", lastDone: "2026-12-19", every: 7 }, "closest can land today");
// ---- the helpers ----
check(JSON.stringify(L.maintNorm({ days: [5, "1", 9, 1, 0, 2.5], mode: "sideways" })) === JSON.stringify({ days: [1, 5], mode: "closest" }), "maintNorm: weekdays 1-7, sorted, no repeats; an unknown mode is Closest");
check(JSON.stringify(L.maintNorm("junk")) === JSON.stringify({ days: [], mode: "closest" }), "maintNorm: junk is off");
check(L.maintGap([1]) === 7 && L.maintGap([1, 5]) === 4 && L.maintGap([6, 7]) === 6 && L.maintGap([]) === 0, "maintGap: Mon 7, Mon + Fri 4, Sat + Sun 6");
check(L.maintOn({ days: [1] }) && !L.maintOn({ days: [] }) && !L.maintOn({ days: [1, 2, 3, 4, 5, 6, 7] }), "maintOn: some days, not none or all");
check(L.maintLabel({ days: [5, 1], mode: "closest" }) === "Mon, Fri · Closest" && L.maintLabel({ days: [6], mode: "later" }) === "Sat · Later" && L.maintLabel({}) === "Off", "maintLabel: \"Mon, Fri · Closest\", \"Off\"");
check(L.maintSnap("", { days: [1] }, C) === "" && L.maintSnap(null, { days: [1] }, C) === null, "no due date: given back as it is");
if (failed) { console.log(`test2960: ${failed} failed`); process.exit(1); }
console.log("test2960: all passed");
