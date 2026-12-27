// App kit step 11 (test3481): every empty page is the kit's empty state in all three apps (apps/shared/appkit.js .k-empty):
// one card with a 72px picture, a title in the display font (18px), one line of help and one primary 48px pill (more buttons
// tonal). Checked on the main list, Today, Log and Money with no data (Siphon's welcome stands on every tab until a tank is
// added), and on Search with no results; the parts measure the same in the three apps, and Clear Search empties the box.
const assert = require("assert");
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  // (Siphon's Money and the Search popups sit over the page, whose own empty state stays drawn under them)
  const look = async (h, where, sc = "") => {
    const e = await h.k(`${sc}.k-empty`), pic = await h.k(`${sc}.k-empty .k-empty-pic`), t = await h.k(`${sc}.k-empty .k-empty-t`), p = await h.k(`${sc}.k-empty .k-empty-p`);
    const pri = await h.kAll(`${sc}.k-empty .k-empty-acts .k-btn.pri`);
    assert.ok(e && pic && t && p, `${h.app} ${where}: the kit's empty state (${JSON.stringify({ e: !!e, pic: !!pic, t: !!t, p: !!p })})`);
    assert.ok(pic.w === 72 && pic.h === 72, `${h.app} ${where}: a 72px picture`);
    assert.ok(t.fontSize === "18px" && t.text.length > 2, `${h.app} ${where}: an 18px title (${t.fontSize})`);
    assert.ok(pri.length === 1 && pri[0].h >= 48 && pri[0].radius === `${pri[0].h / 2}px`, `${h.app} ${where}: one primary pill (${JSON.stringify(pri)})`);
    return { e, pic, t, p, pri: pri[0] };
  };
  try {
    const all = await R.openAll(b, { samples: false, photos: false }), g = {};
    for (const [app, h] of Object.entries(all)) {
      g[app] = {};
      for (const tab of ["main", "today", "log", "money"]) { await h.tab(tab); const sc = app === "siphon" && tab === "money" ? ".overlay.apptab " : ""; g[app][tab] = await look(h, tab, sc); const bar = await h.k(`${sc}.k-bar`); g[app][tab].gap = g[app][tab].e.y - (bar.y + bar.h); }
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    for (const tab of ["main", "today", "log", "money"]) {
      const v = (f) => ({ s: f(g.siphon[tab]), c: f(g.corkbark[tab]), l: f(g.leaflitter[tab]) });
      R.same(`${tab}: card left`, v((x) => x.e.x)); R.same(`${tab}: card width`, v((x) => x.e.w));
      R.same(`${tab}: picture left`, v((x) => x.pic.x)); R.same(`${tab}: title size`, v((x) => x.t.fontSize), 0);
      R.same(`${tab}: help size`, v((x) => x.p.fontSize), 0); R.same(`${tab}: button height`, v((x) => x.pri.h), 0); R.same(`${tab}: button width`, v((x) => x.pri.w));
      R.same(`${tab}: picture below the title bar`, v((x) => x.pic.y - x.e.y), 2);
      if (tab === "main" || tab === "today") R.same(`${tab}: 12 under the bar`, { ...v((x) => x.gap), want: 12 });
    }
    await R.closeAll(all);
    // Search with no results (sample data)
    const all2 = await R.openAll(b, { photos: false });
    const OPEN = { siphon: "#searchbtn", corkbark: "[data-act=search]", leaflitter: "#searchbtn" }, BOX = { siphon: "#sq", corkbark: "#q_text", leaflitter: "#sq" };
    for (const [app, h] of Object.entries(all2)) {
      await h.click(OPEN[app], 700);
      await h.page.evaluate((sel) => { const i = window.__deep(sel)[0]; i.value = "zzqqxx"; i.dispatchEvent(new Event("input", { bubbles: true })); }, BOX[app]);
      await h.wait(700);
      const x = await look(h, "search", app === "corkbark" ? "#sheethost " : "#ov ");
      assert.ok(/No Matches/.test(x.t.text) && /Clear Search/.test(x.pri.text), `${app}: No Matches with Clear Search (${x.t.text} / ${x.pri.text})`);
      await h.click(`${app === "corkbark" ? "#sheethost" : "#ov"} .k-empty .k-btn.pri`, 700);
      const v = await h.page.evaluate((sel) => window.__deep(sel)[0].value, BOX[app]);
      assert.strictEqual(v, "", `${app}: Clear Search empties the box`);
      const left = await h.k(`${app === "corkbark" ? "#sheethost" : "#ov"} .k-empty .k-empty-t`);
      assert.ok(!left || !/No Matches/.test(left.text), `${app}: the empty state goes`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
    }
    await R.closeAll(all2);
  } finally { await b.close(); }
  console.log("ok test3481");
})().catch((e) => { console.error(e); process.exit(1); });
