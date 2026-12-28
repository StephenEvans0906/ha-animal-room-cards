// test1080: Siphon stays quick in a big room with photos (docs/launch/performance.md, "Taps In A Room With Photos"):
// 1. photos: a redraw doesn't check every photo's data again (validData once per photo read) and puts the same img
//    elements back (no photo decoded again);
// 2. the page under a tank page or the Log sheet is kept when a redraw would draw it the same: the same element, what is
//    on screen exactly what a fresh draw gives, its buttons work once per tap (no listener added twice), and a page
//    changed by hand is drawn again;
// 3. a tank page tab is shown without a redraw, and the screen is then exactly what a redraw draws (the + Log button too).
const assert = require("assert");
const { boot } = require("./app-boot.js");
const { fakeIDB, photo } = require("./photo-rig.js");
const { make } = require("./perf/bigroom.js");
const J = JSON.stringify;

(async () => {
  const L = make({ tanks: 10, log: 300, tests: 40, money: 30, rows: 30, plants: 12, supplies: 6 });
  const files = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) files[`fishroom/${n}.json`] = J(L[n] || []);
  const h = await boot({ files, before: (w) => { w.indexedDB = fakeIDB(); } });
  const c = h.card(), P = h.w.ARC.photos;
  assert.ok(P.available(), "photos on");
  const ids = L.tanks.map((r) => JSON.parse(r.description).id);
  for (let i = 0; i < 6; i++) await P.add(P.tankKey(ids[i]), photo(i + 1, 6000));
  P.rev = (P.rev || 0) + 1; c._render(); await h.tick(300); c._render(); await h.tick(200);
  const fresh = async () => { c._appDirty = true; c._render(); await h.tick(); return h.root().innerHTML; }; // a draw from scratch, for comparing (once the kit has gone over it: kitify and its <style>, as on screen)
  let renders = 0; const r0 = c._render; c._render = function () { renders++; return r0.apply(this, arguments); };

  // ---- 1. photos ----
  {
    const imgs = h.RA(".tcards img.phfg");
    assert.ok(imgs.length >= 6, `the tank cards show their photos (${imgs.length})`);
    let checks = 0; const v0 = P.validData; P.validData = function () { checks++; return v0.apply(this, arguments); };
    for (let i = 0; i < 5; i++) (await fresh());
    P.validData = v0;
    assert.strictEqual(checks, 0, "drawing again doesn't check the photos' data again");
    const after = h.RA(".tcards img.phfg");
    assert.ok(imgs.every((x) => after.includes(x)), "the same img elements are put back (nothing decoded again)");
    assert.ok(after.every((x) => x.getAttribute("src").startsWith("data:image/jpeg;base64,")), "photos drawn from their data here (no smaller copies in jsdom)");
    console.log("test1080 part 1 ok");
  }

  // ---- 2. the page under a popup ----
  {
    const page0 = h.R("ha-card.app"), k0 = c._appKept || 0;
    await h.tap("[data-open]");
    assert.ok(h.R("#ov .tpage"), "the tank page is open");
    assert.strictEqual(h.R("ha-card.app"), page0, "the Tanks page under it is the same element");
    assert.ok((c._appKept || 0) > k0, "kept, not drawn again");
    const shown = h.root().innerHTML;
    assert.strictEqual((await fresh()), shown, "what is on screen is exactly what a fresh draw gives");
    await h.tap("#close");
    assert.ok(!h.R("#ov"), "closed");
    assert.ok(h.R("ha-card.app") !== page0 || (c._appKept || 0) > k0 + 1, "drawn again or kept");
    const back = h.root().innerHTML;
    assert.strictEqual((await fresh()), back, "after closing, the page is exactly a fresh draw");
    // its buttons work once per tap: open a tank and close it (the page kept twice), then ⋮ opens the menu (twice: closed again)
    await h.tap("[data-open]"); await h.tap("#close");
    const kept = c._appKept;
    renders = 0; await h.tap("#appmenu");
    assert.ok(h.R(".amenu"), "⋮ opens the menu (its listener ran once, not twice)");
    assert.strictEqual(renders, 1, `one tap, one draw (${renders})`);
    await h.tap("#appmenu"); assert.ok(!h.R(".amenu"), "and closes it");
    renders = 0; await h.tap("#searchbtn");
    assert.ok(h.R("#sq"), "Search opens"); assert.strictEqual(renders, 1, `Search: one draw (${renders})`);
    await h.tap("#close");
    assert.ok(c._appKept >= kept, "kept");
    // the Log sheet over the page: the page is kept, closing it too
    const p1 = h.R("ha-card.app"); await h.tap("#appfab"); assert.ok(h.R("#sheetov"), "the Log sheet is open");
    assert.strictEqual(h.R("ha-card.app"), p1, "the page under the Log sheet is kept");
    assert.strictEqual((await fresh()), h.root().innerHTML, "and is what a fresh draw gives");
    await h.tap("#sheetclose"); assert.ok(!h.R("#sheetov"), "the sheet closed");
    // a page changed by hand (anything but a draw) is drawn again
    const p2 = h.R("ha-card.app"); p2.querySelector(".apage").setAttribute("data-hand", "1");
    await h.tap("[data-open]");
    assert.notStrictEqual(h.R("ha-card.app"), p2, "a page changed since it was drawn is drawn again");
    assert.ok(!h.R("[data-hand]"), "from scratch");
    await h.tap("#close");
    console.log("test1080 part 2 ok");
  }

  // ---- 3. tank page tabs ----
  {
    await h.tap("[data-open]");
    const q0 = c._appTabQuicks || 0;
    for (const [k, quick] of [["water", true], ["livestock", true], ["log", true], ["overview", false], ["log", true], ["water", false], ["overview", true]]) {
      renders = 0; await h.tap(`#tt-${k}`);
      assert.strictEqual(h.R(`#tt-${k}`).getAttribute("aria-selected"), "true", `${k}: its tab is picked`);
      assert.ok(!h.R(`#tp-${k}`).hidden && h.RA(".tpanel").filter((x) => !x.hidden).length === 1, `${k}: only its panel shows`);
      assert.strictEqual(renders, quick ? 0 : 1, `${k}: ${quick ? "shown without a redraw" : "a redraw (the + Log button comes back)"} (${renders})`);
      assert.strictEqual(!!h.R("#tpfab"), k !== "log", `${k}: + Log ${k === "log" ? "not " : ""}shown`);
      assert.strictEqual(h.root().activeElement, h.R(`#tt-${k}`), `${k}: focus on its tab`);
      const now = h.root().innerHTML;
      assert.strictEqual((await fresh()), now, `${k}: the screen is exactly what a redraw draws`);
    }
    assert.ok((c._appTabQuicks || 0) - q0 >= 5, "tabs shown without a redraw");
    // a tab with the menu open is a redraw (the menu closes as before)
    await h.tap("#tpmenu"); assert.ok(h.R(".amenu"), "menu open");
    renders = 0; await h.tap("#tt-livestock"); assert.ok(renders >= 1, "with the menu open: a redraw");
    await h.tap("#close");
    console.log("test1080 part 3 ok");
  }
  console.log("test1080 ok");
})().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
