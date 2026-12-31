// E15: Leaflitter's 14-day reminder plan for the sample colonies (and one more job-free colony), old against new: what
// each day's notifications say. E2 #1 rewrote dueByDay (carry), E3 #1 added the last one. REPO=<checkout> node leaf-remplan.js
const B = require("./e15-boot"), { tick } = B;
(async () => {
  const h = await B.BOOT.leaflitter({});
  const A = h.w.IsoApp;
  const plan = A.remPlan().map((n) => `${new Date(n.schedule.at).toISOString().slice(0, 10)} ${n.title} | ${String(n.body || "").slice(0, 140)}`);
  console.log(`${B.REPO}: ${plan.length} notifications\n` + plan.join("\n"));
  process.exit(0);
})();
