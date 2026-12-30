// test3005 (Duet R5 finding 11, D3 #9 Leaflitter half): a colony left off the Pet Sitter Sheet (sitter.json `skip`) isn't
// with the sitter, so a trip doesn't pause it: its care shows on Today (with the Away card), in the Today badge, in the
// reminder plan on trip days and in the widget, as Corkbark does. The colonies on the sheet still wait for the day back.
// Built on Duet's repro (reports/2026-12-26-R5/partB/repro/new/leaflitter-skip.js).
const B = require("./iso-boot.js");
const { tick, check, done } = B;
const J = JSON.stringify;
const bin = (name, last, every = 3) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: J({ id: `bin-${name}`, added: "2026-11-01", last_care: last, protein: "2026-12-01", calcium: "2026-12-01", count: 20, v: 1, every: { mist: every, protein: 7, calcium: 14 } }) });
const sitter = (skip) => J({ v: 1, owner: { name: "Sam", phone: "" }, backup: { name: "", phone: "" }, vet: { name: "", phone: "" }, notes: "", itemNotes: {}, skip, away: true, from: "2026-12-23", to: "2026-12-28" });
(async () => {
  for (const skip of [["bin-Zebra"], []]) {
    const files = { "fishroom/tanks.json": J([bin("Rubber Ducky", "2026-12-20"), bin("Zebra", "2026-12-20")]), "fishroom/log.json": "[]", "fishroom/sitter.json": sitter(skip) };
    const h = await B.boot({ files, now: "2026-12-25T10:00:00" }); await tick(300);
    await h.tab("today");
    const t = String(h.sr().textContent || "").replace(/\s+/g, " "), after = t.replace(/.*Away Until/, "");
    const plan = h.w.IsoApp.remPlan().map((n) => [n.extra.wall, n.body || n.title]);
    await tick(700);
    const wj = h.widget[h.widget.length - 1] || {}, rows = (wj.rows || []).map((r) => r.name || r.bin);
    const badge = (h.$('[data-tab="today"] .nb') || { textContent: "" }).textContent.trim();
    if (skip.length) {
      check(!!h.$(".iso-away") && !!h.$('[data-tjob="mist"][data-bin="Zebra"]') && !h.$('[data-tjob="mist"][data-bin="Rubber Ducky"]'), "on a trip: the Away card, and Zebra (left off the sheet) still on Today; Rubber Ducky waits");
      check(/Only colonies left off the Pet Sitter Sheet \(Zebra\) show as due while you're away/.test(after), `the Away card says which (${after.slice(0, 200)})`);
      check(plan.length && /Zebra/.test(plan[0][1]) && !/Rubber Ducky/.test(plan[0][1]) && /Rubber Ducky/.test((plan.find((p) => p[0].startsWith("2026-12-28")) || [, ""])[1]), `reminders: Zebra on trip days, Rubber Ducky from the day back (${J(plan.slice(0, 4))})`);
      check(J(rows) === J(["Zebra"]), `the widget lists Zebra only (${J(rows)})`);
      check(+badge > 0, `the Today badge counts Zebra's care (${badge})`);
    } else {
      check(!!h.$(".iso-away") && !h.$('[data-tjob="mist"][data-bin="Zebra"]') && !h.$('[data-tjob="mist"][data-bin="Rubber Ducky"]') && /Nothing shows as late while you're away/.test(after), "everyone on the sheet: nothing shows as late, as before");
      check(!plan.length || !/Zebra|Rubber Ducky/.test(plan[0][1]) || plan[0][0] >= "2026-12-28", `no reminders on trip days (${J(plan.slice(0, 2))})`);
      check(!badge, "no Today badge while away");
    }
    h.dom && h.dom.window && h.dom.window.close && h.dom.window.close();
  }
  done("test3005");
})().catch((e) => { console.log("FAIL", e && e.stack); process.exit(1); });
