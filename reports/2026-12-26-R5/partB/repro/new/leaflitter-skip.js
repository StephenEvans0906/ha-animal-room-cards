// R5 shrink of D3 #9 (Leaflitter half): the Pet Sitter Sheet's dates on (Leave Dec 23, Back Dec 28) with Zebra unticked
// (skip). On Dec 25, is Zebra's due care on Today, in the reminder plan and in the widget? Corkbark now shows a skipped
// animal as usual (AGENTS.md); Siphon's chosen-tanks trip does the same.
// Run: REPO=<checkout> [TZ=...] node leaflitter-skip.js
const path = require("path");
const ROOT = process.env.REPO || "/root/w/r5wB";
const B = require(path.join(ROOT, "test/iso-boot.js"));
const { tick } = B;
const J = JSON.stringify;
const bin = (name, last, every = 3) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: J({ id: `bin-${name}`, added: "2026-11-01", last_care: last, protein: "2026-12-01", calcium: "2026-12-01", count: 20, v: 1, every: { mist: every, protein: 7, calcium: 14 } }) });
(async () => {
  const sitter = J({ v: 1, owner: { name: "Sam", phone: "" }, backup: { name: "", phone: "" }, vet: { name: "", phone: "" }, notes: "", itemNotes: {}, skip: ["bin-Zebra"], away: true, from: "2026-12-23", to: "2026-12-28" });
  const files = { "fishroom/tanks.json": J([bin("Rubber Ducky", "2026-12-20"), bin("Zebra", "2026-12-20")]), "fishroom/log.json": "[]", "fishroom/sitter.json": sitter };
  const h = await B.boot({ files, now: "2026-12-25T10:00:00" }); await tick(300);
  await h.tab("today");
  const t = String(h.sr().textContent || "").replace(/\s+/g, " ");
  const plan = h.w.IsoApp.remPlan().map((n) => [n.extra.wall, n.body || n.title]);
  await tick(700);
  const wj = h.widget[h.widget.length - 1] || {};
  console.log("Today has the Away card:", !!h.$(".iso-away"));
  console.log("Today mentions Zebra (after the Away card):", /Zebra/.test(t.replace(/.*Away Until/, "")));
  console.log("Zebra's tend button on Today:", !!h.$('[data-tend="Zebra"]'));
  console.log("reminder plan, first 3:", J(plan.slice(0, 3)));
  console.log("widget count today:", wj.count, "rows:", J((wj.rows || []).map((r) => r.name || r.bin)));
  const pass = /Zebra/.test(t.replace(/.*Away Until/, "")) || !!h.$('[data-tend="Zebra"]');
  console.log(pass ? "PASS  Zebra (left off the sheet) still shows" : "FAIL  Zebra (left off the sheet) is paused with the rest");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
