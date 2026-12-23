// Wording Sweep (test503): Remove Sample Tank stays one tap while the sample holds only its made-up entries; once the
// person has logged entries of their own on it, it asks first and names how many (Keep It changes nothing). The app's
// toast confirms the removal either way (app.js, with Undo).
const assert = require("assert");
const { boot, rec, tick, read } = require("./wording-boot.js");
(async () => {
  const kit = (extra) => rec("Sample: Planted 20", { id: "kit", name: "Sample: Planted 20", group: "Fish", wcDays: 7, sample: true, sampleKit: "planted-v1", livestock: [{ name: "Neon", count: 8 }], ...extra });
  const made = rec("Made", { id: "m1", type: "wc", tankId: "kit", pct: 30, date: "2026-12-01", sortKey: 1, sample: true, sampleKit: "planted-v1" });
  const removals = (h) => { let n = 0; h.w.document.addEventListener("siphon-sample-remove", () => n++); return () => n; };
  // only made-up entries: one tap
  {
    const h = await boot({ tanks: [kit()], log: [made] }); const n = removals(h);
    h.$("removesample").click(); await tick();
    assert.strictEqual(n(), 1, "one tap removes it");
  }
  // two entries of their own: asks, names 2, Keep It cancels, Remove removes
  {
    const own = (id) => rec("Mine", { id, type: "feed", tankId: "kit", date: "2026-12-02", sortKey: 2 });
    const h = await boot({ tanks: [kit()], log: [made, own("o1"), own("o2")] }); const n = removals(h);
    h.$("removesample").click(); await tick();
    assert.strictEqual(n(), 0, "not removed on the first tap");
    const ask = h.R.querySelector(".onbsample").textContent;
    assert.ok(/Remove the sample tank and the 2 entries you logged on it\?/.test(ask), ask);
    h.$("keepsample").click(); await tick();
    assert.strictEqual(n(), 0); assert.ok(/Remove Sample Tank/.test(h.$("removesample").textContent), "Keep It goes back to the banner");
    h.$("removesample").click(); await tick(); h.$("removesample").click(); await tick();
    assert.strictEqual(n(), 1, "Remove after the question removes it");
  }
  // the app says so in a toast either way, counting the person's entries, with Undo
  const app = read("app/www/app.js");
  assert.ok(/✅ Sample Tank Removed\$\{mine \?/.test(app) && /action: \{ text: "Undo", action: \(\) => kitPutBack\(undo\) \}/.test(app), "the removal toast with Undo");
  console.log("test503 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
