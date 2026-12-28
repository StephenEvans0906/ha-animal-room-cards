// Redesign B (test523), in Chromium at 360 wide: chip rows keep their place, the Log sheet shows which tank it logs
// for, the app's "Logged:" toast says each thing once, and Tanks wears the Siphon brand.
// - Log sheet (from Tanks): tapping the 5th tank keeps the chip row scrolled and that chip fully in view; the hint
//   line becomes "Logging for <tank> · <size>". The Tanks filter chips keep where they were scrolled to when one is tapped.
// - Toasts (app only): today's date left out, the kind first, the tank left out when the item has its name, a count
//   in front of its item ("Sale · 8 Blue Dreams · $20"); another day's date stays; Expense reads Purchase.
// - The status line by urgency: overdue red, due today or tomorrow amber, anything else muted with a hollow dot; as
//   needed (no schedule): "Last Water Change 5d Ago" or "No Water Changes Logged".
// - Tanks' title: the Siphon mark (an image a screen reader skips) and wordmark, heard as "Siphon: Tanks".
// - 🔎 Find Species: an unlinked row (also after Not This) opens a species search under it; a pick links it, with Undo.
// - Overview (full details / bare tank, 1.0 and 1.3): Tank Details never empty, equal 48px action buttons, 88px end, Add Date.
// - Chips at font scale 1.3 (test/chip-audit.js; 2.0 runs in test522): every chip group sized to its text, none overlapping, none cut.
const assert = require("assert");
let S, chromium;
try { ({ chromium } = require("playwright")); S = require("../scripts/store-shots.js"); } catch (e) { console.log("test523 skipped: no Playwright"); process.exit(0); }
(async () => {
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  try {
    const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 }) }, url, { photos: false });
    const p = h.page, R = (sel) => p.locator("fish-room-card").locator(sel);
    await p.click("#nav_tanks"); await h.wait(500);
    // the brand
    // (the shared app kit's header, test3413: the mark is the bar's 36px logo, beside the title)
    const brand = await p.evaluate(() => { const t = document.querySelector("fish-room-card").shadowRoot.getElementById("apptitle"), m = t.closest(".appbar").querySelector("svg.mark"); return { text: t.textContent, mark: !!(m && m.getAttribute("aria-hidden") === "true"), w: m.getBoundingClientRect().width }; });
    assert.strictEqual(brand.text, "Siphon: Tanks"); assert.ok(brand.mark && brand.w >= 28 && brand.w <= 36, `the mark, 30-36px (${brand.w})`);
    // filter chips: the shared kit's chips wrap onto more lines (apps/shared/appkit.js .k-chips), so every one shows at 360 wide
    const f = await p.evaluate(async () => {
      const R = document.querySelector("fish-room-card").shadowRoot, row = R.querySelector(".filters");
      const chips = [...row.querySelectorAll("[data-appgroup]")], rr = row.getBoundingClientRect();
      return { fits: row.scrollWidth <= row.clientWidth + 1, inside: chips.every((c) => { const b = c.getBoundingClientRect(); return b.left >= rr.left - 1 && b.right <= rr.right + 1; }), lines: new Set(chips.map((c) => Math.round(c.getBoundingClientRect().top))).size };
    });
    assert.ok(f.fits && f.inside && f.lines >= 2, `the filter row wraps at 360 wide, every chip in view (${JSON.stringify(f)})`);
    await p.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelector('[data-appgroup="all"]').click()); await h.wait(300);
    // the Log sheet's tank chips
    await R("#appfab").click(); await h.wait(500);
    let v = await p.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot, row = R.querySelector("#sheetov .tanks"); return { w: row.clientWidth, sw: row.scrollWidth, hint: R.querySelector("#sheetov .bsm").textContent }; });
    assert.ok(v.sw > v.w + 40, "the tank chips scroll at 360 wide");
    assert.ok(/^Logging for .+/.test(v.hint), `with a tank picked, the sheet says which (${v.hint})`);
    const fifth = await p.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot, row = R.querySelector("#sheetov .tanks"), c = row.querySelectorAll("[data-logtank]")[4]; row.scrollLeft = c.offsetLeft - row.offsetLeft - 20; return { uid: c.dataset.logtank, name: c.textContent.trim(), at: row.scrollLeft }; });
    await R(`[data-logtank="${fifth.uid}"]`).click(); await h.wait(700);
    v = await p.evaluate((uid) => {
      const c = document.querySelector("fish-room-card"), R = c.shadowRoot, row = R.querySelector("#sheetov .tanks"), chip = row.querySelector(`[data-logtank="${uid}"]`);
      const rr = row.getBoundingClientRect(), cr = chip.getBoundingClientRect(), t = c._model().tanks.find((x) => x.uid === uid);
      return { left: row.scrollLeft, inView: cr.left >= rr.left - 1 && cr.right <= rr.right + 1, checked: chip.getAttribute("aria-checked"), hint: R.querySelector("#sheetov .bsm").textContent, size: c._appCardFacts(t).size, name: t.name };
    }, fifth.uid);
    assert.ok(v.left > 0, `the chip row isn't thrown back to the start (${v.left})`);
    assert.ok(v.inView && v.checked === "true", "the picked tank's chip is in view and checked");
    assert.strictEqual(v.hint, `Logging for ${v.name}${v.size ? ` · ${v.size}` : ""}`);
    // a picked tank out of view (the sheet opened with it preselected) is brought into view
    await p.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; R.querySelector("#sheetov .tanks").scrollLeft = 0; document.querySelector("fish-room-card")._render(); });
    await h.wait(700);
    v = await p.evaluate((uid) => { const R = document.querySelector("fish-room-card").shadowRoot, row = R.querySelector("#sheetov .tanks"), chip = row.querySelector(`[data-logtank="${uid}"]`); const rr = row.getBoundingClientRect(), cr = chip.getBoundingClientRect(); return cr.left >= rr.left - 1 && cr.right <= rr.right + 1; }, fifth.uid);
    assert.ok(v, "a picked tank out of view is scrolled into view");
    // the app's toast wording
    const t = await p.evaluate(() => {
      const c = document.querySelector("fish-room-card"), d = new Date(), iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
      const y = new Date(d); y.setDate(d.getDate() - 1);
      return [c._nice(`✅ Logged: ${iso(d)} · Blue Dreams · Sale · Blue Dreams · 8 · $20`), c._nice(`✅ Logged: ${iso(d)} · Blue Dreams · Sale · Cherry Shrimp · 8 · $20`), c._nice(`✅ Logged: ${iso(y)} · Guppy Tank · Water Change · 30%`), c._nice(`✅ Logged: ${iso(d)} · General · Expense · Heater · 1 · $30`), c._nice(`✅ Logged: ${iso(d)} · Guppy Tank · Dosed · Prime`), c._nice(`✅ Logged: ${iso(d)} · Guppy Tank · Added · Guppy Tank · 3`)];
    });
    assert.strictEqual(t[0], "✅ Logged: Sale · 8 Blue Dreams · $20");
    assert.strictEqual(t[1], "✅ Logged: Sale · Blue Dreams · 8 Cherry Shrimp · $20");
    assert.ok(/^✅ Logged: \w{3}, \w{3} \d{1,2} · Water Change · Guppy Tank · 30%$/.test(t[2]), `another day keeps its date (${t[2]})`);
    assert.strictEqual(t[3], "✅ Logged: Purchase · 1 Heater · $30");
    assert.strictEqual(t[4], "✅ Logged: Dosed · Guppy Tank · Prime");
    assert.strictEqual(t[5], "✅ Logged: Added · 3 Guppy Tank");
    // the status line by urgency: overdue red, today or tomorrow amber, anything else muted with a hollow dot; a tank
    // with no water change schedule says when its last one was (never the warning color)
    const st = await p.evaluate(() => {
      const c = document.querySelector("fish-room-card"), T = c._model().tanks, f = (t) => c._appCardFacts(t);
      const by = (n) => T.find((t) => t.name === n);
      const asNeeded = { ...by("Axolotl Tank"), wcDays: "0", nextWc: null, testInfo: null };
      return { guppy: f(by("Guppy Tank")), betta: f(by("Planted Community")), axo: f(by("Axolotl Tank")), need: f(asNeeded), never: f({ ...asNeeded, lastWc: null }) };
    });
    assert.strictEqual(st.guppy.level, "late", JSON.stringify(st.guppy)); assert.ok(/Overdue/.test(st.guppy.status));
    assert.strictEqual(st.betta.level, "due", `due in 1 day is amber (${st.betta.status})`);
    assert.strictEqual(st.axo.level, "muted", `due later is quiet (${st.axo.status})`);
    assert.ok(/^Last Water Change (\d+d Ago|Today)$/.test(st.need.status) && st.need.level === "muted", `as needed: the last water change, quiet (${st.need.status})`);
    assert.ok(st.never.status === "No Water Changes Logged" && st.never.level === "muted");
    await p.keyboard.press("Escape"); await h.wait(300);
    const css = await p.evaluate(() => {
      const R = document.querySelector("fish-room-card").shadowRoot, out = {};
      for (const k of ["late", "due", "muted"]) { const e = R.querySelector(`.due.lv-${k}`); if (!e) continue; const i = e.querySelector("i"); out[k] = { color: getComputedStyle(e).color, dot: getComputedStyle(i).backgroundColor }; }
      const v = (n) => getComputedStyle(R.querySelector("ha-card.app")).getPropertyValue(n).trim();
      return { out, mu: v("--a-mu"), warn: v("--a-warn"), late: v("--a-late") };
    });
    const rgb = (hex) => { const m = /^#(..)(..)(..)$/.exec(hex); return m ? `rgb(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)})` : hex; };
    assert.ok(css.out.muted && css.out.muted.color === rgb(css.mu) && /rgba\(0, 0, 0, 0\)|transparent/.test(css.out.muted.dot), `quiet: muted text, a hollow dot ${JSON.stringify(css)}`);
    if (css.out.due) assert.strictEqual(css.out.due.color, rgb(css.warn), "due soon: amber");
    if (css.out.late) assert.strictEqual(css.out.late.color, rgb(css.late), "overdue: the late color");
    assert.ok(css.out.late && css.out.muted, "both an overdue and a quiet line on Tanks");
    // 🔎 Find Species on the tank page's Livestock tab: an unlinked row (even one whose suggestion was answered Not This)
    // can still be linked by hand: the chip opens a species search under the row, a pick links it (with Undo)
    await p.click("#nav_tanks"); await h.wait(300);
    await R(".tr, .tc").filter({ hasText: "Bichir Planted" }).first().click(); await h.wait(500);
    await R("#tt-livestock").click(); await h.wait(300);
    const firstRow = (await R(".lsrow .lsn").first().textContent()).replace(/🔎 Find Species|ⓘ.*/g, "").trim();
    await R("#spreview").click(); await h.wait(300);
    const no = R(`[data-spno="${firstRow}"]`); assert.ok(await no.count(), `${firstRow} has a suggestion to answer`);
    await no.click(); await h.wait(300);
    const chip = R(`[data-spfind="${firstRow}"]`);
    assert.ok(await chip.count(), "Not This leaves 🔎 Find Species on the row");
    await chip.click(); await h.wait(300);
    assert.ok(await R("#spfq").count() && (await R("#spfres [data-spfset]").count()) > 0, "the species search opens under the row, with results");
    await R("#spfq").fill("senegal bichir"); await h.wait(250);
    await R("#spfres [data-spfset]").first().click(); await h.wait(900);
    const toast = await p.locator("#toast").textContent();
    assert.ok(/Linked To The Species Guide/.test(toast) && /Undo/.test(toast), `linked, with Undo (${toast})`);
    assert.ok((await R(".lsrow").filter({ hasText: firstRow }).first().locator("[data-spinfo]").count()) === 1, "the row now has its ⓘ chip");
    await p.keyboard.press("Escape"); await h.wait(300);
    // the tank page's Overview, a tank with full details and a bare one, at font scale 1.0 and 1.3: Tank Details is never
    // an empty heading, Edit Tank / Move Livestock are equal 48px buttons inside the side padding, the page ends just past
    // the floating + Log (88px), and a bare tank's Started is an "Add Date" that opens Edit Tank at its Started box
    const A = require("./chip-audit.js");
    await p.evaluate(() => document.querySelector("fish-room-card")._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_tank_update", service_data: { add: true, tank: "Bare Tank", changes: { group: "Fish" } }, return_response: true }));
    for (const k of [1, 1.3]) for (const name of ["Bichir Planted", "Bare Tank"]) {
      await p.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.open = null; c._state.editing = null; c._render(); });
      await p.click("#nav_tanks"); await h.wait(250);
      await p.evaluate((n) => [...document.querySelector("fish-room-card").shadowRoot.querySelectorAll("[data-open]")].find((x) => x.textContent.includes(n)).click(), name); await h.wait(400);
      await A.scaleText(p, k);
      const o = await p.evaluate(() => {
        const R = document.querySelector("fish-room-card").shadowRoot, pg = R.querySelector("#tp-overview");
        const head = [...pg.querySelectorAll(".sect")].find((e) => e.textContent.trim() === "Tank Details"), after = head && head.nextElementSibling;
        const bs = [...pg.querySelectorAll(".tpacts > button")].map((b) => b.getBoundingClientRect());
        return { head: !!head, body: after ? after.getBoundingClientRect().height : 0, bodyText: after ? after.textContent.trim().length : 0, bs: bs.map((r) => [r.left, r.right, r.width, r.height]), vw: innerWidth, pad: getComputedStyle(R.querySelector(".tpage")).paddingBottom, add: !!R.getElementById("startadd") };
      });
      const where = `${name} at ${k}×`;
      assert.ok(o.head && o.body > 30 && o.bodyText > 0, `${where}: Tank Details has something under it ${JSON.stringify(o)}`);
      assert.strictEqual(o.bs.length, 2, `${where}: Edit Tank and Move Livestock`);
      assert.ok(Math.abs(o.bs[0][2] - o.bs[1][2]) <= 1 && o.bs.every((b) => b[3] >= 48 && b[0] >= 12 && b[1] <= o.vw - 12), `${where}: equal 48px buttons inside the side padding ${JSON.stringify(o.bs)}`);
      const toastUp = await p.evaluate(() => !document.getElementById("toast").classList.contains("hidden") && !document.getElementById("toast").classList.contains("k-low"));
      if (toastUp) assert.ok(parseFloat(o.pad) >= 88, `${where}: with a toast up, the page ends past it (${o.pad})`); // (--k-toastclear: kit polish, test3541)
      else assert.strictEqual(o.pad, "88px", `${where}: the page ends just past the floating + Log`);
      assert.strictEqual(o.add, name === "Bare Tank", `${where}: Started not recorded is an Add Date`);
      if (name === "Bare Tank" && k === 1) {
        await R("#startadd").click(); await h.wait(400);
        assert.ok(await p.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; return !!R.getElementById("ed_started") && R.activeElement === R.getElementById("ed_started"); }), "Add Date opens Edit Tank at its Started box");
        await p.keyboard.press("Escape"); await h.wait(300);
      }
    }
    await A.scaleText(p, 1);
    await p.evaluate(() => { const c = document.querySelector("fish-room-card"); c._state.open = null; c._state.editing = null; c._render(); });
    // chips at 360 wide with the phone's text 1.3× (test/chip-audit.js): each sized to its text, none overlapping or cut
    const chips = await require("./chip-audit.js").audit(S, b, url, 1.3);
    assert.deepStrictEqual(chips, [], "chips at font scale 1.3:\n" + chips.join("\n"));
    console.log("test523 ok");
  } finally { await b.close(); srv.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
