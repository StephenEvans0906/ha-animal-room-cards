// E12 Siphon: a supply running low (Prime: 1 bottle left, warn at 2). The Phone Reminders card says reminders come when
// "a supply runs low". Does Siphon Free's daily summary say so, as Pro's reminder does?
//   TZ=America/Phoenix REPO=<checkout> node s-supply.js
const { Sim } = require("./s-sim");
const J = JSON.stringify;
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
(async () => {
  for (const pro of [false, true]) {
    const s = new Sim("sup", { start: "2027-01-04", build: { number: 1, store: "play", ...(pro ? { proForAll: true } : {}) }, daily: async () => {} });
    s.phone.files = { "fishroom/supplies.json": J([rec("Prime", { id: "s1", name: "Prime", qty: 1, low: 2, unit: "bottle" })]) };
    s.day = "2027-01-04"; await s.open("06:00", true); const h = s.H;
    await s.addTankForm({ name: "Reef", vol: 20, wc: 7, feed: 2 });
    await s.reminders(true, "07:30");
    const p = s.lastPlan(), card = h.sq(h.vis(h.$("remcard"))).slice(0, 140);
    const sup = p.days.filter((d) => d.lines.some((l) => /Suppl(y|ies) Low|Prime/.test(l)));
    console.log(`${pro ? "Pro" : "Free"}: the card says "${card}…"`);
    console.log(`  today's widget rows: ${J(h.card().widgetRows().map((r) => `${r.title} · ${r.sub || ""}`))}`);
    console.log(`  ${sup.length ? "✓" : "✗"} a reminder names the low supply: ${sup.map((d) => `${d.date} ${J(d.lines)}`).join(" ‖ ") || "none of the " + p.days.length + " days"}`);
    await s.quit();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
