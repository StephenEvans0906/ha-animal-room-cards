// Fold and tablet (test821): expanded screens (840px+ wide and 500px+ tall: the Fold's inner screen and a tablet held
// sideways). The bottom bar becomes a rail on the left (--navh 0, the pages moved over by its width, never under it);
// Tanks gets more columns; Today's header lines up with its list; Money is at most 880 wide beside the rail; a tank opens
// as list + detail (the list on the left in one column, the tank on the right, the rail still there and working: Today
// closes the tank); the Log sheet and Add Tank are centered dialogs.
const assert = require("assert");
const { rig } = require("./fold-rig.js");
rig("test821", { width: 880, height: 720 }, async (open) => {
  for (const v of [{ width: 880, height: 720 }, { width: 1280, height: 800 }]) {
    const h = await open(v), tag = `${v.width}x${v.height}`;
    await h.page.click("#nav_tanks"); await h.wait(300);
    let n = await h.nav();
    assert.ok(n.x === 0 && n.y === 0 && Math.abs(n.h - n.vh) < 1 && n.w >= 80 && n.w <= 100 && n.navh === 0, `${tag}: a rail on the left (${JSON.stringify(n)})`);
    const host = await h.ev(() => document.getElementById("cardview").getBoundingClientRect().left);
    assert.ok(Math.abs(host - n.w) < 1, `${tag}: the page starts right of the rail (${host})`);
    const cols = await h.cols("#tanks .trows"); // (no photos here: the compact rows; with photos the cards, 4 across at 1280)
    assert.ok(cols >= (v.width >= 1200 ? 3 : 2), `${tag}: ${cols} columns of tanks`);
    const ib = await h.ev(() => getComputedStyle(document.querySelector("fish-room-card").shadowRoot.querySelector("ha-card.app")).paddingBottom);
    assert.ok(parseFloat(ib) < 140, `${tag}: no room kept for a bottom bar (${ib})`);
    // list + detail
    await h.R(".tc, .tr").filter({ hasText: "Cory Tank" }).first().click(); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#ov .tpage"), null, "tank page");
    const ov = await h.box("#ov"), list = await h.box("ha-card.app");
    n = await h.nav();
    assert.ok(!n.cover && !n.inert && n.vis === "visible", `${tag}: the rail stays with a tank open (${JSON.stringify(n)})`);
    assert.ok(Math.abs(list.x - n.w) < 1 && list.w >= 290 && list.w <= 410 && Math.abs(ov.x - list.r) < 1 && Math.abs(ov.r - v.width) < 1, `${tag}: list | tank (${JSON.stringify({ list, ov })})`);
    assert.strictEqual(await h.cols("#tanks .trows"), 1, `${tag}: the list is one column`);
    await h.ev(() => [...document.querySelector("fish-room-card").shadowRoot.querySelectorAll(".tc, .tr")].find((e) => /Guppy Tank/.test(e.textContent)).click());
    await h.until(() => /Guppy Tank/.test(document.querySelector("fish-room-card").shadowRoot.querySelector("#mtitle").textContent), null, "another tank from the list");
    await h.page.click("#nav_today"); await h.until(() => { const R = document.querySelector("fish-room-card").shadowRoot; return !R.querySelector("#ov .tpage") && !!R.querySelector("#today"); }, null, "rail → Today");
    // Today's header over its list
    const lt = await h.box(".lt h1, .lt.kdate .d"), pg = await h.box("#today"); // (the shared kit's header: Today's title is in the bar, its date over the list)
    assert.ok(lt.x - pg.x >= 0 && lt.x - pg.x <= 40, `${tag}: Today's title lines up with its list (${lt.x} vs ${pg.x})`);
    // the Log sheet: a centered dialog
    await h.page.click("#nav_tanks"); await h.wait(300); // (+ Log from Tanks: Today has none, declutter Dec 29 2026)
    await h.R("#appfab").click(); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#sheetov .modal"), null, "sheet");
    const sh = await h.box("#sheetov .modal");
    assert.ok(sh.w <= 561 && sh.y > 10 && sh.b < v.height - 10, `${tag}: the Log sheet is a dialog (${JSON.stringify(sh)})`);
    await h.R("#sheetclose").click(); await h.wait(300);
    // Money beside the rail
    await h.page.click("#nav_money"); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#ov.apptab .modal"), null, "Money");
    const mov = await h.box("#ov.apptab"), mo = await h.box("#ov.apptab > .modal");
    assert.ok(Math.abs(mov.x - n.w) < 1 && mo.w <= 881 && Math.abs(mov.b - v.height) < 1, `${tag}: Money beside the rail, to the bottom edge (${JSON.stringify({ mov, mo })})`);
    // Add Tank: a dialog
    await h.page.click("#nav_tanks"); await h.wait(300);
    await h.R("#addtankbtn").click(); await h.until(() => !!document.querySelector("fish-room-card").shadowRoot.querySelector("#ov .modal input"), null, "Add Tank");
    const m = await h.box("#ov > .modal");
    assert.ok(m.w <= 722 && m.x > 20, `${tag}: Add Tank is a dialog (${JSON.stringify(m)})`);
    await h.ctx.close();
  }
  console.log("test821 ok");
}).catch((e) => { console.error(e); process.exit(1); });
