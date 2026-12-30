// QA sweep (qa30) 3, Siphon: a page opened from More (Maintenance Days, Calculators, Tank Journal, and Export under
// Backup & Restore) closed with its own ✕, Cancel or Save goes back to where it was opened, as Android's Back already
// did. It landed on Tanks (an iPhone has no Back button, so there was no way back to More but the tab bar).
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
(async () => {
  const h = await boot({ extra: ["app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"] });
  await seed(h);
  const { $ } = h, c = h.card(), R = () => c.shadowRoot;
  const tab = () => { const b = $("appnav").querySelector('[data-nav][aria-selected="true"]'); return b ? b.dataset.nav : "?"; };
  const onMore = () => tab() === "more" && h.shown($("morehome"));
  const open = async (k) => { await h.tap($("nav_more")); await tick(60); $("morehome").querySelector(`[data-more="${k}"]`).click(); await tick(150); };
  const cases = [["maint", "maintdays", "close"], ["maint", "maintdays", "mdcancel"], ["maint", "maintdays", "mdsave"], ["calc", "calc", "close"]];
  for (const [k, modal, btn] of cases) {
    await open(k);
    assert.strictEqual(c._state.modal, modal, `${k}: its page is open`);
    const b = R().getElementById(btn); assert.ok(b, `${k}: #${btn}`);
    b.click(); await tick(150);
    assert.ok(!c._state.modal, `${k}: closed by #${btn}`);
    assert.ok(onMore(), `${k}: #${btn} goes back to More (on ${tab()})`);
    console.log(`ok - ${k} · #${btn} → More`);
  }
  // Export under Backup & Restore: back to that screen
  await h.tap($("nav_more")); await tick(60);
  $("moreexport").click(); await tick(150);
  assert.strictEqual(c._state.modal, "export");
  R().getElementById("close").click(); await tick(150);
  assert.ok(tab() === "more" && h.shown($("moreexport")), `Export's ✕ goes back to Backup & Restore (on ${tab()})`);
  console.log("ok - Export · ✕ → Backup & Restore");
  // a tank opened from Tanks still closes onto Tanks
  await h.tap($("nav_tanks")); await tick(60);
  const t = R().querySelector("[data-open]"); t.click(); await tick(120);
  (R().getElementById("close") || R().getElementById("tpback")).click(); await tick(150);
  assert.strictEqual(tab(), "tanks", "a tank page closes onto Tanks");
  // Android's Back still goes to More once
  await open("calc"); assert.ok(h.back(), "Back handled"); await tick(150);
  assert.ok(onMore(), `Back from Calculators → More (on ${tab()})`);
  console.log("test5502: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
