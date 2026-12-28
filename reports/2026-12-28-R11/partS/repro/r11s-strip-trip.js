// R11 part S: the new Tanks header strip (Tanks · Due Today · Overdue · Livestock) against Today, the Today badge and the tank
// rows, without and during a Whole Room trip. REPO=<checkout> node r11s-strip-trip.js
const B = require("./s-boot");
(async () => {
  const h = await B.boot({});
  await B.seed(h); await h.render(); await h.tick(150);
  const show = async (lbl) => {
    await h.tap(h.$("nav_tanks"), 150);
    const strip = h.RA(".kmain .k-stat").map((e) => h.sq(e.textContent)).join(" · ");
    const rows = h.RA("[data-open]").map((b) => b.getAttribute("aria-label")).join(" | ");
    await h.tap(h.$("nav_today"), 200);
    const today = h.RA("[data-todaycheck], [data-todaygcheck]").map((b) => b.getAttribute("aria-label")).join(" | ");
    const sitter = h.sq(h.root().textContent).match(/With The Sitter|Away Now|On A Trip[^.]{0,60}/g) || [];
    console.log(`${lbl}\n  strip: ${strip}\n  tank rows: ${rows}\n  Today badge: ${h.$("nav_today").getAttribute("aria-label")}\n  Today rows: ${today || "(none)"}\n  Today mentions: ${[...new Set(sitter)].join(", ")}`);
  };
  await show("A: no trip");
  const c = h.card(), A = h.w.ARC.AWAY;
  await A.save(c, "", { from: "2026-12-27", to: "2027-01-02", room: true }); await h.tick(100); await h.render();
  await show("B: Whole Room trip Dec 27 - Jan 2 (today Dec 28)");
  process.exit(0);
})();
