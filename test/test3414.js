// App kit step 5 (test3414): the tab bar is the kit's in all three apps: a .k-nav 64 high (+ the gesture bar) with the same
// 5 tabs (main list, Today, Log, Money, More), line icons (no emoji), a 56 × 32 pill behind the active icon, 12px labels,
// Today's badge at the same spot; + Log sits 16 above the bar and the toast just above + Log, never over it. Siphon's new
// Log tab: every entry in the room under day headings, filter chips, Edit (inline) and Delete (tap twice, with a toast).
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  const MAIN = { siphon: "Tanks", corkbark: "Animals", leaflitter: "Colonies" };
  try {
    const all = await R.openAll(b);
    const g = {};
    for (const [app, h] of Object.entries(all)) {
      const nav = await h.k(".k-nav"), tabs = await h.kAll(".k-nav .k-tab");
      assert.ok(nav, `${app}: the tab bar is a .k-nav`);
      assert.deepStrictEqual(tabs.map((t) => t.text.replace(/,.*$/, "").replace(/\d+$/, "").trim()), [MAIN[app], "Today", "Log", "Money", "More"], `${app}: the same 5 tabs`);
      const on = await h.k(".k-nav .k-tab[aria-selected=true] .k-tab-ic, .k-nav .k-tab[aria-current] .k-tab-ic");
      assert.ok(on && on.w === 56 && on.h === 32 && on.radius === "16px" && on.bg !== "rgba(0, 0, 0, 0)", `${app}: a 56×32 pill behind the active icon (${JSON.stringify(on)})`);
      const icons = await h.page.evaluate(() => window.__deep(".k-nav .k-tab-ic").map((e) => !!e.querySelector("svg") && !/\p{Extended_Pictographic}/u.test(e.textContent)));
      assert.ok(icons.length === 5 && icons.every(Boolean), `${app}: line icons in every tab, no emoji`);
      const label = await h.k(".k-nav .k-tab .k-tab-l"), today = tabs[1];
      // (Leaflitter's samples have nothing due on the rig's day: a badge as its nav() draws one, to compare where it sits)
      if (app === "leaflitter" && !(await h.k(".k-nav .k-badge"))) await h.page.evaluate(() => { const t = window.__deep(".k-nav .k-tab")[1]; t.insertAdjacentHTML("beforeend", '<span class="nb k-badge" aria-hidden="true">2</span>'); });
      const badge = await h.k(".k-nav .k-badge");
      assert.ok(badge, `${app}: Today's badge`);
      const fab = await h.k(".k-fab");
      assert.ok(fab, `${app}: + Log on the main list`);
      assert.strictEqual(nav.y - (fab.y + fab.h), 16, `${app}: + Log sits 16 above the tab bar`);
      await h.toast("✅ Saved: Test", true);
      const t = await h.k(".k-toast");
      assert.ok(t.y + t.h <= fab.y && fab.y - (t.y + t.h) <= 16, `${app}: the toast sits just above + Log, never over it (toast ends ${t.y + t.h}, + Log starts ${fab.y})`);
      g[app] = { nav, on, label, badge, today, fab, t, tab0: tabs[0] };
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    const v = (f) => ({ s: f(g.siphon), c: f(g.corkbark), l: f(g.leaflitter) });
    R.same("tab bar height", v((x) => x.nav.h), 0);
    assert.strictEqual(g.siphon.nav.h, 64 + R.INSETS.b, "64 + the gesture bar");
    R.same("tab width", v((x) => x.tab0.w), 1);
    R.same("pill top", v((x) => x.on.y));
    R.same("label size", v((x) => x.label.fontSize), 0);
    assert.strictEqual(g.siphon.label.fontSize, "12px");
    R.same("badge size", v((x) => x.badge.h));
    R.same("badge spot (from its tab)", v((x) => x.badge.x - x.today.x));
    R.same("badge top", v((x) => x.badge.y));
    R.same("+ Log bottom", v((x) => x.fab.bottom));
    R.same("+ Log right", v((x) => x.fab.right));
    R.same("toast bottom", v((x) => x.t.bottom));
    await R.closeAll(all);

    // Siphon's Log tab
    const h = await R.open(b, "siphon");
    await h.tab("log");
    const title = await h.k(".k-bar .k-title");
    assert.strictEqual(title.text, "Log", "Siphon: the Log tab's title");
    assert.ok(await h.k(".k-nav .k-tab[aria-selected=true]").then((x) => x.text === "Log"), "Siphon: the Log tab is the active one");
    const heads = await h.page.evaluate(() => window.__deep("#applog .sect").map((e) => e.textContent.trim()));
    assert.ok(heads.length >= 2 && heads.every((x) => /^(Today|Yesterday|[A-Z][a-z]{2} \d{1,2}(, \d{4})?)$/.test(x)), `Siphon: day headings (${heads.join(" | ")})`);
    const chips = await h.page.evaluate(() => window.__deep("#applog [data-alogf]").map((e) => e.textContent.trim()));
    assert.strictEqual(chips[0], "All", "Siphon: the chips start with All");
    assert.ok(chips.length >= 3, `Siphon: filter chips (${chips.join(", ")})`);
    const rows = () => h.page.evaluate(() => window.__deep("#applog .logline").length);
    const n0 = await rows();
    assert.ok(n0 > 0, "Siphon: the Log lists the room's entries");
    // a chip filters
    await h.click('#applog [data-alogf="water"]', 600);
    const nW = await rows();
    assert.ok(nW > 0 && nW < n0, `Siphon: Water shows only water entries (${nW} of ${n0})`);
    assert.ok(await h.deep('#applog [data-alogf="water"]', "return e.getAttribute('aria-pressed') === 'true'"), "Siphon: the chip shows it's on");
    await h.click('#applog [data-alogf="all"]', 600);
    // Edit opens inline, Cancel closes it
    await h.click("#applog .k-ibtn[data-editlog]", 700);
    assert.ok(await h.k("#lesave"), "Siphon: Edit opens the entry's form");
    await h.click("#lecancel", 600);
    // Delete: tap twice, a toast says so
    const uid = await h.deep("#applog .k-ibtn[data-del]", "return e.dataset.del");
    await h.click("#applog .k-ibtn[data-del]", 500);
    const armed = await h.k("#applog [data-del].on");
    assert.ok(armed && armed.h >= 48 && armed.w > 48 && /Tap Again/.test(armed.text), `Siphon: the first tap asks again, in words (${JSON.stringify(armed)})`);
    await h.click("#applog [data-del].on", 900);
    assert.ok(await h.page.evaluate((u) => !window.__deep("#applog [data-del]").some((e) => e.dataset.del === u), uid), "Siphon: Delete takes the entry off the Log");
    const toast = await h.page.evaluate(() => document.getElementById("toasttext").textContent);
    assert.ok(/^(✅|🗑️) .*Deleted|^🗑️ Deleted/.test(toast), `Siphon: a toast confirms the delete (${toast})`);
    assert.ok(await h.k(".k-fab"), "Siphon: + Log on the Log tab too");
    // Android Back from Log goes to Tanks
    await h.page.evaluate(() => { const c = document.querySelector("fish-room-card"); c._appBackTab(); });
    await h.wait(600);
    assert.strictEqual((await h.k(".k-nav .k-tab[aria-selected=true]")).text.replace(/\d+$/, ""), "Tanks", "Siphon: Back on Log goes to Tanks");
    assert.deepStrictEqual(h.errors, [], "Siphon: no page errors");
    await h.close();
  } finally { await b.close(); }
  console.log("test3414 passed: one tab bar (5 tabs, pill, line icons) in all three apps; + Log and the toast stack above it; Siphon's Log tab");
})().catch((e) => { console.error(e); process.exit(1); });
