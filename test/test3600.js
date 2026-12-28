// test3600 (R11 blocker 1): Siphon's Today with the shared look kit loaded (apps/shared/appkit.js, as the real app) when
// nothing is due today and nothing was logged today: it draws the kit's empty state (no "K.empty is not a function"), and
// Tanks and Log still open afterwards. Three cases: no schedule (Nothing Scheduled Yet / All Caught Up), a schedule due
// later than a week (All Caught Up), and one due within the week (Nothing Due Today, with Coming Up below).
const assert = require("assert");
const { boot } = require("./app-boot.js");
(async () => {
  for (const [name, changes, wc, want] of [
    ["No Schedule", { size: "10 gal", livestock: [] }, null, /All Caught Up|Nothing Scheduled Yet/],
    ["Monthly", { size: "20 gal", wcDays: 30, livestock: [] }, "2026-12-18", /All Caught Up/],
    ["Weekly", { size: "20 gal", wcDays: 7, livestock: [] }, "2026-12-18", /Nothing Due Today/],
  ]) {
    const errs = [];
    const h = await boot({ before: (w) => { w.addEventListener("error", (e) => errs.push(String(e.message))); const ce = w.console.error.bind(w.console); w.console.error = (...a) => { errs.push(a.map(String).join(" ")); ce(...a); }; } });
    assert.ok(h.w.APPKIT && typeof h.w.APPKIT.empty === "function", "the kit is loaded, as on a phone");
    const r = await h.send("fish_tank_update", { add: true, tank: name, changes }); assert.ok(r && r.ok !== false, JSON.stringify(r));
    if (wc) await h.send("fish_log", { tank: name, type: "wc", pct: 30, date: wc });
    await h.tick(80);
    assert.strictEqual(h.card().widgetRows().length, 0, `${name}: nothing due today`);
    await h.tap(h.$("nav_today"), 120);
    assert.strictEqual(h.card()._state.appTab, "today", `${name}: Today opens`);
    const em = h.R(".k-empty");
    assert.ok(em && want.test(em.textContent), `${name}: the kit's empty state (${em && h.sq(em.textContent)})`);
    assert.ok(!errs.some((e) => /K\.empty|not a function/.test(e)), `${name}: no error (${errs.join(" | ")})`);
    await h.tap(h.$("nav_log"), 120);
    assert.strictEqual(h.card()._state.appTab, "log", `${name}: the Log tab opens after Today`);
    await h.tap(h.$("nav_tanks"), 120);
    assert.ok(h.R("#tanks [data-open]"), `${name}: Tanks shows the tank`);
    await h.tap(h.R("#tanks [data-open]"), 150);
    assert.ok(h.R("#ov .tpage"), `${name}: a tap on the tank opens its page`);
    console.log(`ok - ${name}`);
  }
  console.log("test3600 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
