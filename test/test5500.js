// QA sweep (qa30) 1, Leaflitter: a colony's Weekly Tending "This Wk" box is checked only when it was tended this week. On
// the phone a colony's checked-off status can still be last week's (nothing unchecks it on Monday when it has a misting
// date), so a colony misted last week showed "✓ This Wk" beside "Misted + Fed Overdue". One misted this week, and a new
// colony never misted (checked off until Monday, as isopod_add leaves it), still show ✓.
const { app, check, done } = require("./iso-kit.js");
(async () => {
  const a = await app({ freeColonies: 99 }); // (Thu Dec 24 2026: the week starts Mon Dec 21)
  await a.seed({ tanks: [
    { summary: "Rubber Ducky", status: "completed", d: { id: "b1", added: "2026-08-02", count: 14, last_care: "2026-12-15" } },
    { summary: "Dairy Cow", status: "completed", d: { id: "b2", added: "2026-08-02", count: 40, last_care: "2026-12-22" } },
    { summary: "Zebra", status: "completed", d: { id: "b3", added: "2026-12-22", count: 30 } },
  ], log: [] });
  const wk = async (n) => { await a.open(n); const c = a.$(".wk .wkc"); return c ? `${c.className} ${c.textContent}` : "(no Weekly Tending)"; };
  const rd = await wk("Rubber Ducky");
  check(/\bu\b/.test(rd) && !/✓/.test(rd), `misted last week (Dec 15): This Wk not checked: ${rd}`);
  const dc = await wk("Dairy Cow");
  check(/\by\b/.test(dc) && /✓/.test(dc), `misted this week (Dec 22): This Wk checked: ${dc}`);
  const z = await wk("Zebra");
  // (Dec 30 2026, Leaflitter review: a colony added this week and never misted isn't shown as tended: no ✓ This Wk)
  check(!/✓/.test(z), `a new colony never misted, added this week: This Wk not checked: ${z}`);
  done("test5500");
})().catch((e) => { console.error(e); process.exit(1); });
