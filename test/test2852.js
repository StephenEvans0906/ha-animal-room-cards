// D8 #7 / #8 in Siphon (test2852): the full-screen Away Dates and Pet Sitter Sheet make everything behind them inert while
// open (TalkBack can't swipe off them into the More page) and give it back as it was on close; the toast stays outside.
// The Pro sheet and Quick Tips make the bottom bar inert too, not only the page.
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: true, extra: ["cards/journal.js", "app/www/away.js", "app/www/sitter.js", "app/www/sitter-siphon.js"] }); await seed(h);
  const D = h.w.document;
  const behindAll = (ov) => [...D.body.children].filter((el) => el !== ov && !/^(SCRIPT|STYLE|LINK)$/.test(el.tagName) && !el.matches('[aria-live]:not([aria-live="off"]), [role="status"]'));
  const wasInert = [...D.body.children].filter((el) => el.hasAttribute("inert"));
  for (const [k, id] of [["away", "awayov"], ["sitter", "sitterov"]]) {
    await h.tap(h.$("nav_more"), 150);
    await h.tap(h.$("morehome").querySelector(`[data-more="${k}"]`), 300);
    const ov = D.getElementById(id);
    assert.ok(ov, `${k} opened`);
    const open = behindAll(ov).filter((el) => !el.hasAttribute("inert"));
    assert.deepStrictEqual(open.map((el) => el.id || el.tagName), [], `${k}: nothing behind it can be reached`);
    assert.ok(!D.getElementById("toast").hasAttribute("inert"), `${k}: the toast is not inert`);
    // close: Android Back
    await h.back(); await tick(150);
    if (D.getElementById(id)) { const x = D.getElementById(id).querySelector('button[aria-label="Close"], button[aria-label="Back"]'); if (x) x.click(); await tick(150); }
    assert.ok(!D.getElementById(id), `${k} closed`);
    assert.deepStrictEqual([...D.body.children].filter((el) => el.hasAttribute("inert")).map((el) => el.id), wasInert.map((el) => el.id), `${k}: the page is back as it was`);
  }
  // Quick Tips (overlayInert, as the Pro sheet and Report A Problem): the bottom bar too
  h.$("tipsopen").click(); await tick(150);
  assert.ok(!h.$("tips").classList.contains("hidden"), "Quick Tips open");
  assert.ok(h.$("appnav").hasAttribute("inert") && h.$("cardview").hasAttribute("inert"), "Quick Tips: the page and the bottom bar are inert");
  await h.back(); await tick(150);
  assert.ok(h.$("tips").classList.contains("hidden"), "Quick Tips closed");
  assert.ok(!h.$("appnav").hasAttribute("inert"), "the bottom bar is back");
  console.log("test2852 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
