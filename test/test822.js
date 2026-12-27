// Fold and tablet (test822): unfolding and folding with the app open. Scrolled down Tanks on the cover screen, then
// unfolded: the same tank card is still at the top (not the same pixel offset), the bar becomes the rail and --navh 0.
// A tank page with the Log sheet open survives unfolding (both still open, the sheet inside the screen, the tank beside
// the list) and folding again (full-screen tank page, the bar covered, the sheet on the bottom edge).
const assert = require("assert");
const { rig } = require("./fold-rig.js");
const COVER = { width: 370, height: 860 }, INNER = { width: 880, height: 720 };
rig("test822", COVER, async (open) => {
  const h = await open(COVER), p = h.page;
  await p.click("#nav_tanks"); await h.wait(300);
  // enough to scroll: the second tank card's top under the bar
  const y0 = await h.ev(() => { const R = document.querySelector("fish-room-card").shadowRoot, c = R.querySelectorAll(".tcw, .trw")[1]; window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 70); return scrollY; });
  assert.ok(y0 > 100, `Tanks scrolls on the cover screen (${y0})`);
  await h.wait(400); // (app.js notes what is at the top after the scroll settles)
  const pick = await h.ev(() => { const R = document.querySelector("fish-room-card").shadowRoot, c = R.querySelectorAll(".tcw, .trw")[1]; return { name: c.textContent.trim().slice(0, 30), top: c.getBoundingClientRect().top }; });
  await p.setViewportSize(INNER);
  await h.until(() => document.getElementById("appnav").getBoundingClientRect().height === innerHeight, null, "rail");
  await h.wait(300);
  const now = await h.ev((name) => { const R = document.querySelector("fish-room-card").shadowRoot, c = [...R.querySelectorAll(".tcw, .trw")].find((e) => e.textContent.trim().startsWith(name)); return c.getBoundingClientRect().top; }, pick.name);
  // (or as near as the page goes: unfolded, the shared kit's filter chips take one line instead of two, and the list may
  // end before that card can reach the top)
  const end = await h.ev(() => Math.abs(scrollY - (document.documentElement.scrollHeight - innerHeight)) <= 1);
  assert.ok(Math.abs(now - pick.top) < 30 || (end && now < pick.top), `the same card stays at the top after unfolding (${pick.top} → ${now}${end ? ", the page at its end" : ""})`);
  let n = await h.nav(); assert.ok(n.navh === 0 && n.w < 100, "unfolded: the rail");
  // a tank page and the Log sheet, then unfold
  await p.setViewportSize(COVER); await h.wait(300);
  n = await h.nav(); assert.ok(n.navh >= 64 && Math.abs(n.w - COVER.width) < 1, `folded: the bottom bar again (${JSON.stringify(n)})`);
  await h.R(".tc, .tr").first().click(); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#ov .tpage"), null, "tank page");
  await h.R("#tpfab").click(); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#sheetov .modal"), null, "sheet");
  await p.setViewportSize(INNER); await h.wait(400);
  const open1 = await h.ev(() => { const R = document.querySelector("fish-room-card").shadowRoot; return !!R.querySelector("#ov .tpage") && !!R.querySelector("#sheetov .modal"); });
  assert.ok(open1, "unfolded: the tank page and the sheet are still open");
  const sh = await h.box("#sheetov .modal"), ov = await h.box("#ov");
  assert.ok(sh.y >= 0 && sh.b <= INNER.height && ov.x > 300, `unfolded: the sheet in the screen, the tank beside the list (${JSON.stringify({ sh, ov })})`);
  await p.setViewportSize(COVER); await h.wait(400);
  const sh2 = await h.box("#sheetov .modal"), ov2 = await h.box("#ov");
  n = await h.nav();
  assert.ok(sh2 && Math.abs(sh2.b - COVER.height) < 1 && ov2.x === 0 && n.cover, `folded again: full-screen tank page, the sheet at the bottom (${JSON.stringify({ sh2, ov2, n })})`);
  await h.ctx.close();
  console.log("test822 ok");
}).catch((e) => { console.error(e); process.exit(1); });
