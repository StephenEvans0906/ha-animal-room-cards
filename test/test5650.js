// test5650 (accessibility audit, Dec 30 2026; docs/launch/notes/a11y.md): a keyboard (an iPad's, a Chromebook's, a Bluetooth
// one) in a popup, in all three apps (apps/shared/appkit.js a11yKeys, booted with samples by test/kit-rig.js):
// - Tab and Shift+Tab stay inside the open popup (the last control wraps to the first; Siphon's tank page owns its + Log);
// - Escape closes it as Back does (Siphon: app.js ARC.appEscape → goBack, so a More page goes back to More; Leaflitter:
//   isoapp.js ARC.appEscape, its sheets and the card's popups one layer at a time; Corkbark: rapp.js back());
// - once it has closed, focus is on a control again (what opened it), not lost on the page, after Escape and after
//   Android Back (APPKIT.closing()), so TalkBack and VoiceOver carry on from there.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const R = require("./kit-rig");
const PS = fs.readFileSync(path.join(R.ROOT, "scripts/phone-sweep-page.js"), "utf8");

// in the page: the open popup and where focus is
const STATE = () => {
  let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
  const d = window.APPKIT.topModal();
  const within = (x, b) => { for (let n = x; n; n = n.parentNode || n.host) if (n === b) return true; return false; };
  const owns = d ? (d.getAttribute("aria-owns") || "").split(/\s+/).filter(Boolean).map((id) => d.getRootNode().getElementById(id)).filter(Boolean) : [];
  const toast = !!(a && a.closest && a.closest("#toast, .k-toast"));
  const lost = !a || a === document.body || a === document.documentElement || !a.getClientRects().length;
  const name = a ? `${a.tagName.toLowerCase()}${a.id ? "#" + a.id : ""} "${((a.getAttribute && a.getAttribute("aria-label")) || a.textContent || "").trim().slice(0, 30)}"` : "none";
  if (d && !d.__t5650) d.__t5650 = Math.random().toString(36).slice(2);
  return { open: d ? d.__t5650 : null, title: d ? (d.getAttribute("aria-label") || (d.getRootNode().getElementById(d.getAttribute("aria-labelledby") || "") || {}).textContent || "").trim().slice(0, 40) : "", inside: !!(d && a && (within(a, d) || owns.some((o) => within(a, o)))), toast, lost, name };
};
const tapDeep = (page, sel) => page.evaluate((sel) => { const e = window.__deep(sel).find(window.__vis); if (!e) return false; e.scrollIntoView({ block: "center" }); e.click(); return true; }, sel);

async function keys(h, label) {
  const st = () => h.page.evaluate(STATE);
  const s0 = await st();
  assert.ok(s0.open, `${label}: a popup is open`);
  for (let i = 1; i <= 30; i++) {
    await h.page.keyboard.press("Tab");
    const s = await st();
    assert.strictEqual(s.open, s0.open, `${label}: Tab ${i} kept the popup open`);
    assert.ok(s.inside || s.toast, `${label}: Tab ${i} stays inside the popup (focus on ${s.name})`);
  }
  for (let i = 1; i <= 4; i++) { await h.page.keyboard.press("Shift+Tab"); const s = await st(); assert.ok(s.inside || s.toast, `${label}: Shift+Tab ${i} stays inside (on ${s.name})`); }
  await h.page.keyboard.press("Escape"); await h.wait(800);
  const s1 = await st();
  assert.notStrictEqual(s1.open, s0.open, `${label}: Escape closed "${s0.title}"`);
  assert.ok(!s1.lost, `${label}: after Escape focus is on a control again, not lost on the page (${s1.name})`);
  return s1;
}

(async () => {
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  try {
    // ---- Siphon: a More page (Calculators), the Pet Sitter Sheet, a tank page (it owns its + Log button)
    {
      const h = await R.open(browser, "siphon");
      await h.page.addScriptTag({ content: PS });
      for (const scene of ["calculators", "pet-sitter", "tank-overview"]) {
        if (scene === "calculators") { await tapDeep(h.page, "#nav_more"); await h.wait(500); assert.ok(await tapDeep(h.page, '[data-more="calc"]'), "siphon: More → Calculators"); await h.wait(900); }
        else { const r = await h.page.evaluate((n) => window.__PS.run(n), scene); assert.ok(!r.error, `siphon ${scene}: ${r.error}`); }
        await h.wait(500);
        if (scene === "tank-overview") { // the tank page leaves the tab bar usable beside it: Tab reaches + Log, then goes on
          let fab = false; for (let i = 0; i < 40 && !fab; i++) { await h.page.keyboard.press("Tab"); fab = await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; return R.activeElement && R.activeElement.id === "tpfab"; }); }
          assert.ok(fab, "siphon: Tab on a tank page reaches its + Log button");
          await h.page.keyboard.press("Escape"); await h.wait(700);
          assert.ok(await h.page.evaluate(() => !document.querySelector("fish-room-card").shadowRoot.querySelector(".tpage")), "siphon: Escape closes the tank page (Back)");
          continue;
        }
        const s = await keys(h, `siphon ${scene}`);
        if (scene === "calculators") assert.ok(await h.page.evaluate(() => !document.getElementById("dataview").classList.contains("hidden")), `siphon: Escape on Calculators goes back to More, as Back does (focus on ${s.name})`);
      }
      assert.deepStrictEqual(h.errors, [], "siphon: no page errors");
      await h.close();
    }
    // ---- Corkbark: More → Siphon Pro, More → Supplies → Add
    {
      const h = await R.open(browser, "corkbark");
      await tapDeep(h.page, "[data-act=tab][data-t=more]"); await h.wait(400);
      assert.ok(await tapDeep(h.page, '[data-act="more:pro"]'), "corkbark: More → Pro"); await h.wait(600);
      await keys(h, "corkbark pro");
      await tapDeep(h.page, "[data-act=tab][data-t=more]"); await h.wait(400);
      assert.ok(await tapDeep(h.page, '[data-act="more:supplies"]'), "corkbark: More → Supplies"); await h.wait(500);
      assert.ok(await tapDeep(h.page, "[data-act=supadd]"), "corkbark: Add A Supply"); await h.wait(600);
      await keys(h, "corkbark supplies add");
      assert.deepStrictEqual(h.errors, [], "corkbark: no page errors");
      await h.close();
    }
    // ---- Leaflitter: the Tools sheet, Money → Log A Purchase (Escape), Money → All (Android Back), a colony page
    {
      const h = await R.open(browser, "leaflitter");
      await h.page.evaluate(() => { window.__isoTapGuardMs = 0; });
      assert.ok(await tapDeep(h.page, "[data-isotool=tools]"), "leaflitter: Tools"); await h.wait(600);
      await keys(h, "leaflitter tools");
      await tapDeep(h.page, ".iso-nav [data-tab=money]"); await h.wait(500);
      assert.ok(await tapDeep(h.page, "#buyopen"), "leaflitter: Log A Purchase"); await h.wait(600);
      await keys(h, "leaflitter purchase");
      assert.ok(await tapDeep(h.page, "#moneyopen2"), "leaflitter: Money → All"); await h.wait(600);
      const o = await h.page.evaluate(STATE); assert.ok(o.open, "leaflitter: Money → All is open");
      await h.page.evaluate(() => window.__sweepBacks.forEach((f) => f({ canGoBack: false }))); await h.wait(800);
      const b = await h.page.evaluate(STATE);
      assert.ok(b.open !== o.open && !b.lost, `leaflitter: after Android Back focus is back on a control (${b.name})`);
      assert.deepStrictEqual(h.errors, [], "leaflitter: no page errors");
      await h.close();
    }
  } finally { await browser.close(); }
  console.log("test5650 ok");
})().catch((e) => { console.error(e); process.exit(1); });
