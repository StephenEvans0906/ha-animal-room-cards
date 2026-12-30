// Kit polish (test3543): + Log on a detail page logs for that item, and the tab bar under the page works. Siphon: the Log
// sheet opens with the tank picked; while it's open it covers the bar (navcover, the tank page reaches the bottom) and
// closing it brings the bar back. Corkbark: the Log sheet opens for the animal. Leaflitter: the colony page's own Log
// form gets focus. In all three a tab tapped under a detail page goes to that tab and closes the page; on Leaflitter
// the list behind the colony page stays inert while the bar and + Log don't.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig"), O = require("./overlap-rig");
  const b = await chromium.launch();
  const fab = (h) => h.page.evaluate(() => window.__deep(".k-fab").filter(window.__vis).pop().click());
  try {
    // Siphon
    let h = await R.open(b, "siphon", { photos: false });
    await h.click(O.OPEN.siphon, 900);
    const open = await h.page.evaluate(() => document.querySelector("fish-room-card")._state.open);
    assert.ok(open, "siphon: a tank page is open");
    assert.ok(!(await h.page.evaluate(() => document.body.classList.contains("navcover"))), "siphon: the tank page doesn't cover the bar");
    await fab(h); await h.wait(700);
    let st = await h.page.evaluate(() => { const c = document.querySelector("fish-room-card"), ov = c.shadowRoot.getElementById("ov"); return { sheet: !!c._state.logSheet, tank: c._state.logTank, open: c._state.open, cover: document.body.classList.contains("navcover"), ovb: Math.round(innerHeight - ov.getBoundingClientRect().bottom) }; });
    assert.ok(st.sheet && st.tank === open && st.open === open, `siphon: + Log opens the Log sheet with this tank picked (${JSON.stringify(st)})`);
    assert.ok(st.cover && st.ovb === 0, `siphon: the sheet covers the bar and the tank page reaches the bottom under it (${JSON.stringify(st)})`);
    await h.page.evaluate(() => { const c = document.querySelector("fish-room-card"); c._appBack ? c._appBack() : null; }); await h.wait(600);
    st = await h.page.evaluate(() => { const c = document.querySelector("fish-room-card"); return { sheet: !!c._state.logSheet, cover: document.body.classList.contains("navcover"), inert: document.getElementById("appnav").hasAttribute("inert") }; });
    if (st.sheet) { await h.page.evaluate(() => { const r = document.querySelector("fish-room-card").shadowRoot; (r.querySelector(".bsheet .x, .bsheet [aria-label=Close], #logsheetx") || {}).click?.(); }); await h.wait(600); st = await h.page.evaluate(() => ({ sheet: !!document.querySelector("fish-room-card")._state.logSheet, cover: document.body.classList.contains("navcover"), inert: document.getElementById("appnav").hasAttribute("inert") })); }
    assert.ok(!st.sheet && !st.cover && !st.inert, `siphon: closing the sheet brings the bar back (${JSON.stringify(st)})`);
    await h.tab("today");
    assert.ok(!(await h.page.evaluate(() => document.querySelector("fish-room-card")._state.open)), "siphon: a tab tapped under the tank page closes it");
    assert.deepStrictEqual(h.errors, [], "siphon: no page errors"); await h.close();
    // Corkbark
    h = await R.open(b, "corkbark", { photos: false });
    await h.click(O.OPEN.corkbark, 900);
    const aid = await h.page.evaluate(() => window.__reptile.ui.animal);
    assert.ok(aid, "corkbark: an animal page is open");
    await fab(h); await h.wait(700);
    const sh = await h.page.evaluate(() => window.__reptile.ui.sheet);
    assert.ok(sh && sh.kind === "log" && sh.id === aid, `corkbark: + Log opens the Log sheet for this animal (${JSON.stringify(sh)})`);
    await h.page.evaluate(() => { const x = document.querySelector("#sheethost [data-act=closesheet], #sheethost .k-x, #sheethost [aria-label=Close]"); if (x) x.click(); }); await h.wait(600);
    await h.tab("today");
    assert.ok(!(await h.page.evaluate(() => window.__reptile.ui.animal)), "corkbark: a tab tapped under the animal page closes it");
    assert.deepStrictEqual(h.errors, [], "corkbark: no page errors"); await h.close();
    // Leaflitter
    h = await R.open(b, "leaflitter", { photos: false });
    await h.click(O.OPEN.leaflitter, 900);
    const inert = await h.page.evaluate(() => { const r = document.querySelector("isopod-room-card").shadowRoot; return { list: !!r.querySelector(".iso-app").inert, nav: !!r.querySelector(".k-nav").closest("[inert]"), fab: !!r.querySelector(".k-dfab").closest("[inert]"), band: !!r.querySelector(".k-dband") }; });
    assert.deepStrictEqual(inert, { list: true, nav: false, fab: false, band: false }, "leaflitter: the list behind the colony page is inert, the bar and + Log aren't, and + Log floats with no band behind it (test5100)");
    await fab(h); await h.wait(900);
    // (Dec 30 2026: + Log on a colony's page opens the Log sheet for that colony, over the page, as Siphon's and Corkbark's;
    // the page's own form is under its History tab, where + Log isn't drawn)
    const foc = await h.page.evaluate(() => { const r = document.querySelector("isopod-room-card").shadowRoot, a = r.activeElement, p = r.querySelector("#isosheetov .bpick"); return { id: a && a.id, sheet: !!r.getElementById("isosheetov"), for: p ? p.textContent.trim() : "", open: document.querySelector("isopod-room-card")._state.open }; });
    assert.ok(foc.id === "isosheett" && foc.sheet && foc.open && foc.for.includes(foc.open), `leaflitter: + Log opens the Log sheet for this colony (${JSON.stringify(foc)})`);
    await h.page.evaluate(() => document.querySelector("isopod-room-card").shadowRoot.getElementById("isosheetx").click()); await h.wait(400);
    await h.page.evaluate(() => document.querySelector("isopod-room-card").shadowRoot.querySelector("[data-kdtab=details]").click()); await h.wait(300);
    const det = await h.page.evaluate(() => { const r = document.querySelector("isopod-room-card").shadowRoot; return { foot: !!r.querySelector("#kdp-details .foot") && !r.getElementById("kdp-details").hidden, logHidden: r.getElementById("kdp-log").hidden }; });
    assert.deepStrictEqual(det, { foot: true, logHidden: true }, "leaflitter: Details shows the colony's footer, the Log tab hides");
    await h.wait(700); // (a bar tap within 600 ms of a tap in the page is the same double tap: isolayout.js TAP_THROUGH_MS)
    await h.tab("today");
    assert.ok(!(await h.page.evaluate(() => document.querySelector("isopod-room-card")._state.open)), "leaflitter: a tab tapped under the colony page closes it");
    assert.deepStrictEqual(h.errors, [], "leaflitter: no page errors"); await h.close();
  } finally { await b.close(); }
  console.log("ok test3543");
})().catch((e) => { console.error(e); process.exit(1); });
