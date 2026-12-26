// R5 re-check of D3 #12 in the card (not the bare SUPRUN.forecast, which the fix left as it was: the fix is at the call
// site, cards/animal-room-cards.js _supRun with the pump's own mL a day). Same steps as D3 #12: 7 mL Mon/Wed/Fri with
// 120 mL left on Sun Dec 20, and a pump that starts in 2 days. Uses the repo's own test/suprun-rig.js.
// Run: REPO=<checkout> [TZ=...] node siphon-autodose-app.js
const path = require("path");
const ROOT = process.env.REPO || "/root/w/r5wB";
const { boot } = require(path.join(ROOT, "test/suprun-rig.js"));
const J = JSON.stringify, TZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
const res = []; let fails = 0;
const ok = (n, c, d = "") => { res.push(`${c ? "PASS" : "FAIL"}  ${n}${c ? "" : `  -> ${String(d).slice(0, 400)}`}`); if (!c) fails++; };
(async () => {
  const b = await boot({ now: "2026-12-20T10:00:00", layout: "app" });
  const at = new Date("2026-12-20T08:00:00").getTime();
  await b.addSup("Trace A", { qty: 1, unit: "bottles", size: 500, sizeU: "mL", ml0: 120, mlAt: at, mlDay: "2026-12-20" });
  await b.addSup("Trace B", { qty: 1, unit: "bottles", size: 500, sizeU: "mL", ml0: 100, mlAt: at, mlDay: "2026-12-20" });
  await b.tank("Reef 25", { wcDays: 7, autoDoses: [{ id: "a1", sid: "a1", what: "Trace A", ml: 7, per: 1, from: "2026-12-07", wd: [1, 3, 5] }, { id: "b1", sid: "b1", what: "Trace B", ml: 4, per: 1, from: "2026-12-22" }] });
  const A = b.sup("Trace A"), B = b.sup("Trace B");
  ok(`${TZ} uneven week: forecast at the pump's 3 mL a day, 40 days (Jan 29)`, A.fc && Math.abs(A.fc.perDay - 3) < 1e-9 && A.fc.days === 40 && A.fc.date === "2027-01-29", J(A.fc));
  ok(`${TZ} a pump that starts in 2 days has a forecast (25 days, Jan 14)`, B.fc && B.fc.days === 25 && B.fc.date === "2027-01-14", J(B.fc));
  console.log(res.join("\n")); console.log(`\n${TZ}: ${res.length - fails} passed, ${fails} failed`); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
