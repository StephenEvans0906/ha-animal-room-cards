// test1240: Siphon's quicker tab switches and tank opens (docs/launch/performance.md, "Opening A Tank And Today → Tanks"):
// 1. Today → Tanks puts the Tanks page that was set aside back (the same element, nothing parsed again), and the screen is
//    exactly what a fresh draw gives; its buttons run once per tap; a page changed while it was away, or a page whose
//    tanks changed, is drawn from scratch;
// 2. the card's styles (~120 KB) are kept across draws from scratch (one <style>, the same element);
// 3. the + Log button shrinking while the page scrolls is no change by hand: the page under a tank page is still kept,
//    and back at full size as a fresh draw has it;
// 4. widgetRows (Today's 8 days, the bottom bar's count) is worked out once per model and gives each caller its own
//    copy: the same rows as before, and a caller changing its rows doesn't change the next caller's;
// 5. the tank cards carry content-visibility (off-screen cards skip layout) with the focus ring kept visible.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const { make } = require("./perf/bigroom.js");
const J = JSON.stringify;

(async () => {
  const L = make({ tanks: 10, log: 300, tests: 40, money: 30, rows: 30, plants: 12, supplies: 6 });
  const files = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) files[`fishroom/${n}.json`] = J(L[n] || []);
  const h = await boot({ files });
  const c = h.card(), nav = (k) => h.tap(h.$(`nav_${k}`));
  const fresh = async () => { c._appDirty = true; c._render(); await h.tick(); return h.root().innerHTML; }; // a draw from scratch, for comparing (once the kit has gone over it: kitify and its <style>, as on screen)
  let renders = 0; const r0 = c._render; c._render = function () { renders++; return r0.apply(this, arguments); };
  assert.ok(h.R("[data-open]"), "Tanks shows tank cards");

  // ---- 1. Today → Tanks ----
  {
    const tanks0 = h.R("ha-card.app"), b0 = c._appBackN || 0;
    await nav("today");
    assert.ok(h.R("#today"), "Today is shown");
    assert.notStrictEqual(h.R("ha-card.app"), tanks0, "Today is its own page");
    const today0 = h.R("ha-card.app");
    await nav("tanks");
    assert.ok(h.R("#tanks [data-open]"), "Tanks is back");
    assert.strictEqual(h.R("ha-card.app"), tanks0, "the same Tanks page element is put back");
    assert.ok((c._appBackN || 0) > b0, "put back, not drawn again");
    const shown = h.root().innerHTML;
    assert.strictEqual((await fresh()), shown, "what is on screen is exactly what a fresh draw gives");
    // and Today comes back the same way
    const tanks1 = h.R("ha-card.app");
    await nav("today"); assert.strictEqual(h.R("ha-card.app"), today0, "Today's page is put back too");
    assert.strictEqual((await fresh()), h.root().innerHTML, "and is a fresh draw");
    await nav("tanks"); assert.strictEqual(h.R("ha-card.app"), tanks1, "Tanks again");
    // its buttons work once per tap (the listeners the last draw added came off first)
    renders = 0; await h.tap("#appmenu");
    assert.ok(h.R(".amenu"), "⋮ opens the menu (once, not twice)");
    assert.strictEqual(renders, 1, `one tap, one draw (${renders})`);
    await h.tap("#appmenu"); assert.ok(!h.R(".amenu"), "and closes it");
    renders = 0; await h.tap("[data-open]"); assert.ok(h.R("#ov .tpage"), "a tank opens from the page put back");
    assert.strictEqual(renders, 1, `open: one draw (${renders})`);
    await h.tap("#close"); assert.ok(!h.R("#ov"), "closed");
    // a page changed while away is drawn from scratch
    const p2 = h.R("ha-card.app");
    await nav("today");
    p2.querySelector(".apage").setAttribute("data-hand", "1");
    await nav("tanks");
    assert.notStrictEqual(h.R("ha-card.app"), p2, "a page changed while it was away is drawn again");
    assert.ok(!h.R("[data-hand]"), "from scratch");
    // a tank changed while Tanks was away: drawn from scratch, with the change
    const p3 = h.R("ha-card.app");
    await nav("today");
    // (Today's own rows open tanks too: Health, and Out Of Range since 05bc03b7; those aren't tank cards)
    const first = h.R("[data-open]:not(.trow)") || null; assert.ok(!first, "(Today has no tank cards)");
    const t0 = L.tanks.map((r) => JSON.parse(r.description))[0];
    const r = await h.send("fish_log", { tank: t0.name, type: "wc", pct: 20, date: "2026-12-20" });
    assert.ok(r && r.ok !== false, `logged: ${J(r)}`);
    await h.tick(80);
    await nav("tanks");
    assert.notStrictEqual(h.R("ha-card.app"), p3, "the tanks changed: drawn again");
    assert.strictEqual((await fresh()), h.root().innerHTML, "and it's what a fresh draw gives");
    console.log("test1240 part 1 ok");
  }

  // ---- 2. the styles stay ----
  {
    const st = h.root().firstChild;
    assert.strictEqual(st.nodeName, "STYLE", "the styles come first");
    for (let i = 0; i < 3; i++) (await fresh());
    await nav("today"); await nav("tanks");
    assert.strictEqual(h.root().firstChild, st, "the same <style> after draws from scratch and tab switches");
    assert.strictEqual([...h.root().childNodes].filter((n) => n.nodeName === "STYLE" && !n.hasAttribute("data-appkit")).length, 1, "only one of the card's own (the kit's <style data-appkit> is beside it where the WebView has no adoptedStyleSheets)");
    console.log("test1240 part 2 ok");
  }

  // ---- 3. the + Log button shrinking while scrolling ----
  {
    const fab = h.R("#appfab"); assert.ok(fab, "+ Log on Tanks");
    const page = h.R("ha-card.app"), k0 = c._appKept || 0;
    // (what the scroll watcher does: shrink, then the rest timer brings the word back)
    h.w.scrollY = 400; h.w.dispatchEvent(new h.w.Event("scroll")); h.w.scrollY = 900; h.w.dispatchEvent(new h.w.Event("scroll"));
    await h.tick(20);
    assert.ok(h.R("#appfab").classList.contains("mini"), "the button shrank while scrolling down");
    await h.tap("[data-open]");
    assert.strictEqual(h.R("ha-card.app"), page, "the page under the tank page is still kept (the shrink isn't a change by hand)");
    assert.ok((c._appKept || 0) > k0, "kept");
    assert.ok(!h.R("#appfab").classList.contains("mini"), "and its button is full size, as a fresh draw has it");
    assert.strictEqual((await fresh()), h.root().innerHTML, "exactly a fresh draw");
    await h.tap("#close");
    h.w.scrollY = 0;
    console.log("test1240 part 3 ok");
  }

  // ---- 4. widgetRows ----
  {
    const today = h.w.ARC.todayStr(), days = [undefined, ...Array.from({ length: 7 }, (_, i) => h.w.ARC.addDays(today, i + 1))];
    for (const kit of [false, true]) for (const d of days) {
      const o = kit ? { kit: true } : undefined;
      c._wrMemo = null; const calc = c._widgetRowsCalc(d, o);
      const a = c.widgetRows(d, o), b = c.widgetRows(d, o);
      assert.strictEqual(J(a), J(calc), `${d || "today"}${kit ? " (kit)" : ""}: the same rows as working them out`);
      assert.strictEqual(J(b), J(calc), "and again from the saved rows");
      if (a.length) { assert.notStrictEqual(a[0], b[0], "each caller gets its own rows"); a[0].title = "changed"; if (a[0].log) a[0].log.type = "changed"; }
      assert.strictEqual(J(c.widgetRows(d, o)), J(calc), "a caller changing its rows changes nobody else's");
    }
    assert.ok(c.widgetRows().length > 0, "(something is due today in this room)");
    await nav("today"); await nav("tanks"); // (the loop above emptied the saved rows: Today saves them again)
    let calcs = 0; const w0 = c._widgetRowsCalc; c._widgetRowsCalc = function () { calcs++; return w0.apply(this, arguments); };
    await nav("today"); await nav("tanks"); await nav("today");
    assert.strictEqual(calcs, 0, `Today and the bottom bar use the saved rows while nothing changed (${calcs})`);
    // a change: worked out again (once per day asked), and Today shows it
    const t1 = L.tanks.map((r) => JSON.parse(r.description))[1];
    await h.send("fish_log", { tank: t1.name, type: "wc", pct: 25, date: "2026-12-20" }); await h.tick(80);
    c._render();
    assert.ok(calcs >= 1 && calcs <= 16, `worked out again after a change (${calcs})`);
    c._widgetRowsCalc = w0;
    c._wrMemo = null; const want = c.widgetRows(undefined, { kit: true });
    assert.strictEqual(J(c._appToday().due), J(want), "Today's rows are what working them out gives");
    await nav("tanks");
    console.log("test1240 part 4 ok");
  }

  // ---- 5. content-visibility on the tank cards ----
  {
    const css = h.root().firstChild.textContent;
    assert.ok(/@supports \(content-visibility: auto\) and \(overflow-clip-margin: 6px\)/.test(css), "only where the focus ring can stay visible");
    assert.ok(/\.tcw, \.trw \{ content-visibility: auto; contain-intrinsic-size: auto 420px; overflow-clip-margin: 6px; \}/.test(css), "tank cards and rows skip layout off screen");
    assert.ok(!/\.tpage:has\(\.phhero \.phfg\)/.test(css), "no :has() on the whole tank page for its photo");
    assert.ok(/\.tpage > \.phhero:not\(:empty\) ~ \.tpanel \.addphoto \{ display: none; \}/.test(css), "Add Photo hides while the tank has a photo");
    console.log("test1240 part 5 ok");
  }
  console.log("test1240 ok");
})().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
