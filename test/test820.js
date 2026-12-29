// Fold and tablet (test820): phone sizes keep the phone layout exactly (the Fold's cover screen, a 360 phone, and a phone
// held sideways, which is wide but under 500px tall): the bottom bar, the Log sheet at the bottom, full-screen forms and a
// full-screen tank page. A tablet upright (800x1280, "medium") keeps the bottom bar, but the Log sheet and full-screen
// forms become centered dialogs with a readable width, and Money is no wider than 880px.
const assert = require("assert");
const { rig } = require("./fold-rig.js");
rig("test820", { width: 370, height: 860 }, async (open) => {
  for (const v of [{ width: 370, height: 860 }, { width: 360, height: 740 }, { width: 860, height: 400 }]) {
    const h = await open(v), tag = `${v.width}x${v.height}`;
    await h.page.click("#nav_tanks"); await h.wait(300);
    let n = await h.nav();
    assert.ok(Math.abs(n.y + n.h - n.vh) < 1 && Math.abs(n.w - n.vw) < 1 && n.navh >= 64, `${tag}: the bottom bar (${JSON.stringify(n)})`);
    await h.R(".tc, .tr").first().click(); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#ov .tpage"), null, "tank page");
    const ov = await h.box("#ov");
    assert.ok(ov.x === 0 && Math.abs(ov.w - v.width) < 1, `${tag}: the tank page fills the screen (${JSON.stringify(ov)})`);
    n = await h.nav(); assert.ok(!n.cover && !n.inert && n.vis !== "hidden", `${tag}: the tab bar stays under the tank page (kit polish, test3540: as in Corkbark and Leaflitter)`);
    assert.ok(Math.abs(ov.y + ov.h - (n.vh - n.navh)) < 2, `${tag}: the tank page ends above the tab bar (${JSON.stringify(ov)}, ${JSON.stringify(n)})`);
    await h.R("#tpfab").click(); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#sheetov .modal"), null, "sheet");
    const sh = await h.box("#sheetov .modal");
    assert.ok(Math.abs(sh.b - v.height) < 1, `${tag}: the Log sheet sits on the bottom edge (${JSON.stringify(sh)})`);
    await h.ctx.close();
  }
  // a tablet upright: medium
  const v = { width: 800, height: 1280 }, h = await open(v);
  await h.page.click("#nav_tanks"); await h.wait(300);
  const n = await h.nav();
  assert.ok(Math.abs(n.y + n.h - n.vh) < 1 && n.navh >= 64, "800x1280: still the bottom bar");
  await h.R("#addtankbtn").click(); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#ov .modal #ed_name, #ov .modal input"), null, "Add Tank");
  const m = await h.box("#ov > .modal");
  assert.ok(m.w <= 722 && m.x > 30 && Math.abs((m.x + m.r) / 2 - v.width / 2) < 2, `800x1280: Add Tank is a centered dialog (${JSON.stringify(m)})`);
  await h.R("#close").first().click(); await h.wait(300);
  await h.page.click("#nav_money"); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#ov.apptab .modal"), null, "Money");
  const mo = await h.box("#ov.apptab > .modal");
  assert.ok(mo.w <= 881, `800x1280: Money at most 880 wide (${mo.w})`);
  await h.page.click("#nav_tanks"); await h.wait(300); // (+ Log from Tanks: Today has none, declutter Dec 29 2026)
  await h.R("#appfab").click(); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#sheetov .modal"), null, "sheet");
  const sh = await h.box("#sheetov .modal");
  assert.ok(sh.w <= 561 && sh.b < v.height - 20 && sh.y > 20 && Math.abs((sh.x + sh.r) / 2 - v.width / 2) < 2, `800x1280: the Log sheet is a centered dialog (${JSON.stringify(sh)})`);
  await h.ctx.close();
  console.log("test820 ok");
}).catch((e) => { console.error(e); process.exit(1); });
