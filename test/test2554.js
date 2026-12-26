// Automatic Doses forecast (test2554; D3 #12): a bottle a pump doses from forecasts at the pump's own mL a day (what the
// Supplies row's "Auto N mL A Day" says), not from the last few days of its runs: an uneven week (7 mL Mon/Wed/Fri = 3 mL
// a day) with 120 mL left on Sun Dec 20 runs out around Jan 29 (40 days, not 34), and a pump that starts in 2 days already
// has a forecast. Doses logged by hand from the same bottle add their own rate.
const assert = require("assert");
const { boot } = require("./suprun-rig.js");
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00", layout: "app" });
  const at = new Date("2026-12-20T08:00:00").getTime();
  await b.addSup("Trace A", { qty: 1, unit: "bottles", size: 500, sizeU: "mL", ml0: 120, mlAt: at, mlDay: "2026-12-20" });
  await b.addSup("Trace B", { qty: 1, unit: "bottles", size: 500, sizeU: "mL", ml0: 100, mlAt: at, mlDay: "2026-12-20" });
  await b.tank("Reef 25", { wcDays: 7, autoDoses: [{ id: "a1", sid: "a1", what: "Trace A", ml: 7, per: 1, from: "2026-12-07", wd: [1, 3, 5] }, { id: "b1", sid: "b1", what: "Trace B", ml: 4, per: 1, from: "2026-12-22" }] });
  const A = b.sup("Trace A"), B = b.sup("Trace B");
  assert.ok(A.auto && Math.abs(A.auto.perDay - 3) < 1e-9, "the pump: 3 mL a day");
  assert.ok(A.fc && Math.abs(A.fc.perDay - 3) < 1e-9, `the forecast uses it (${JSON.stringify(A.fc)})`);
  assert.strictEqual(A.fc.days, 40); assert.strictEqual(A.fc.date, "2027-01-29");
  assert.ok(B.fc && B.fc.days === 25 && B.fc.date === "2027-01-14", `a pump not started yet: 100 mL at 4 mL a day (${JSON.stringify(B.fc)})`);
  // a hand dose of 10 mL every other day from Trace B adds 5 mL a day to the pump's 4
  for (const d of ["2026-12-14", "2026-12-16", "2026-12-18"]) await b.dose("Reef 25", "Trace B", 10, "mL", d);
  const B2 = b.sup("Trace B");
  assert.ok(B2.fc && Math.abs(B2.fc.perDay - 9) < 1e-9, `the pump plus doses by hand (${JSON.stringify(B2.fc)})`);
  console.log("test2554 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
