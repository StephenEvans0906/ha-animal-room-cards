// test5100 (Dec 29 2026, Stephen on his phone): the detail page's status tiles do something when tapped, and + Log is a
// true floating button. In a real browser, in Siphon, Corkbark and Leaflitter:
//  1. every status tile is a <button> (≥44px, a name that reads the tile and then what a tap does), and a tap on each kind
//     opens the right form: Siphon's Water Change / Top Off / Feeding / Last Test open the tank's Log tab on that form with
//     its first box focused, a filter's Gear tile opens Filter Clean with the filter named (other gear: its own ✓ button);
//     Corkbark's open the log sheet on Fed / Shed / Weight / Temp / Humidity / Care (Gear: the piece's button); Leaflitter's
//     Misted + Fed saves as its pill does (a toast with Undo), Protein / Calcium / Litter / Substrate / Count open the Log tab
//     on that entry. Nothing is saved by a tap except Misted + Fed (with Undo, as its pill).
//  2. no full-width band behind + Log (no .k-fabband, nothing fixed and screen-wide at + Log's height but the tab bar),
//     + Log keeps its shadow, and at 360 and 412 wide, with the text at 100% and 200%, every page that shows + Log
//     scrolls its last row fully clear of it (and of the tab bar).
//  3. quick actions: at most 6 tiles (≥44px), one per job; Siphon's Water Change opens a pop-up menu (role="menu", first
//     choice focused, on screen, over + Log, 48px choices: 10 / 30 / 50% and Other Amount…); a tap outside or Escape closes
//     it and logs nothing; 30% logs one Water Change with an Undo toast; More opens the Log tab with every option. Corkbark's
//     Feeding tile and its Today row: Fed / Refused / Fed With…, Fed saving with Undo.
//  4. Photo Cards at 360 / 880 / 1100: a card without a photo has a 64-88px strip, clearly shorter than a photo; cards in a
//     row are one height with their names level; Siphon's Add Photo For <name> still picks a photo, toasts, and the card
//     grows to a full photo card.
// (in two runs, each well inside the runner's 3 minutes: test5100 parts 1 and 3, test5101 parts 2 and 4)
const assert = require("assert");
const PARTS = (globalThis.T5100_PARTS || [1, 3]), PART = (n) => PARTS.includes(n), NAME = globalThis.T5100_NAME || "test5100";
(async () => {
  const { chromium } = require("playwright");
  const R = require("./kit-rig"), O = require("./overlap-rig");
  const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
  const DEEP_ACTIVE = `(() => { let x = document.activeElement; while (x && x.shadowRoot && x.shadowRoot.activeElement) x = x.shadowRoot.activeElement; return x; })()`;
  const b = await chromium.launch();
  try {
    // ---- 1. the tiles
    const need = { siphon: ["wc", "feed", "test", "gear:filter"], corkbark: ["feed", "shed", "weight", "reading"], leaflitter: ["Misted + Fed", "Protein", "Calcium", "Count"] };
    if (PART(1)) for (const app of R.APPS) {
      const h = await R.open(b, app);
      await h.page.setViewportSize({ width: 360, height: 800 }); await h.wait(300);
      const seen = new Set();
      const pages = await h.page.evaluate((s) => window.__deep(s).filter(window.__vis).length, OPEN[app]);
      for (let i = 0; i < pages; i++) {
        await h.tab("main");
        await h.page.evaluate(([s, i]) => window.__deep(s).filter(window.__vis)[i].click(), [OPEN[app], i]); await h.wait(900);
        const tiles = await h.page.evaluate(() => window.__deep(".k-tiles > .k-tile").filter(window.__vis).map((e) => ({ tag: e.tagName, h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width, aria: e.getAttribute("aria-label") || "", d: { ...e.dataset }, type: e.getAttribute("type") })));
        for (const [j, t] of tiles.entries()) {
          assert.strictEqual(t.tag, "BUTTON", `${app} page ${i}: tile ${j} is a button`);
          assert.ok(t.type === "button" && t.h >= 44 && t.w >= 44, `${app}: tile ${t.aria} is at least 44px`);
          assert.ok(/^[^:]+: .+\. (Log|Go To) \S/.test(t.aria) && !/\bWC\b|tick|owner/i.test(t.aria), `${app}: the tile's name reads it and what a tap does (${t.aria})`);
          const kind = app === "siphon" ? (t.d.tlog === "gear" ? (/Filter Clean/.test(t.aria) ? "gear:filter" : "gear:other") : t.d.tlog) : app === "corkbark" ? (t.d.act === "geargo" ? "gear" : t.d.kind) : t.d.ktile;
          if (seen.has(kind)) continue; seen.add(kind);
          await h.page.evaluate((j) => window.__deep(".k-tiles > .k-tile").filter(window.__vis)[j].click(), j); await h.wait(700);
          const st = await h.page.evaluate((A) => {
            const a = eval(A), ev = window.__deep("#ev").filter((e) => !e.closest("[hidden]"))[0];
            const sheet = window.__deep(".k-sheet, .sheet").filter(window.__vis).pop();
            return { focus: a ? a.id || a.getAttribute("data-act") || a.getAttribute("data-gear") && "gear" || a.tagName : "", fval: a && a.value, gear: a && a.dataset && a.dataset.gear, ev: ev ? ev.value : null, evShown: !!(ev && window.__vis(ev)),
              logTab: (window.__deep("#tt-log, [data-kdtab=log]")[0] || { getAttribute: () => "" }).getAttribute("aria-selected"),
              pressed: sheet ? [...sheet.querySelectorAll("[aria-pressed=true]")].map((e) => e.textContent.trim()) : [], sheet: !!sheet,
              toast: window.__deep(".k-toast, #toast").filter(window.__vis).map((e) => e.textContent.trim()).join(" ") };
          }, DEEP_ACTIVE);
          const where = `${app} page ${i}, ${t.aria}`;
          if (app === "siphon") {
            if (kind === "gear:other") assert.ok(st.focus === "gear" || st.gear, `${where}: its ✓ button (${JSON.stringify(st)})`);
            else {
              const ev = kind === "gear:filter" ? "filter" : kind, box = { wc: /^f_pct$/, topoff: /^f_gal$/, feed: /^f_what$/, test: /^f_p_/, filter: /^f_what$/ }[ev];
              assert.ok(st.logTab === "true" && st.ev === ev && st.evShown, `${where}: the Log tab on ${ev} (${JSON.stringify(st)})`);
              assert.ok(box.test(st.focus), `${where}: its first box is ready (${st.focus})`);
              if (ev === "filter") assert.ok(st.fval && t.aria.includes(st.fval), `${where}: the filter is named (${st.fval})`);
            }
            await h.click("#tt-overview", 400);
          } else if (app === "corkbark") {
            if (kind === "gear") { assert.strictEqual(st.focus, "gearrep", `${where}: its button`); continue; }
            const word = { feed: "Fed", shed: "Shed", weight: "Weight", reading: "Temp / Humidity", care: "Care" }[kind];
            assert.ok(st.sheet && st.pressed.includes(word), `${where}: the log sheet on ${word} (${JSON.stringify(st)})`);
            if (kind === "feed") assert.ok(st.pressed.length && (await h.page.evaluate(() => window.__deep(".k-sheet [data-v=refuse], .sheet [data-v=refuse], .k-sheet button, .sheet button").some((e) => e.textContent.trim() === "Refused"))), `${where}: Fed / Refused`);
            assert.ok(!st.toast || !/Logged|Saved/.test(st.toast), `${where}: nothing saved by the tap`);
            await h.page.evaluate(() => { const x = window.__deep(".k-sheet [aria-label=Close], .sheet [aria-label=Close], [data-act=close]").find(window.__vis); if (x) x.click(); }); await h.wait(400);
          } else {
            if (kind === "Misted + Fed") assert.ok(/Misted & Fed/.test(st.toast) && /Undo/.test(st.toast), `${where}: saved as its pill does, with Undo (${st.toast})`);
            else {
              const ev = { Protein: "Protein", Calcium: "Calcium", "Litter / Substrate": "Litter / Substrate Top-Up", Count: "Count Update" }[kind];
              assert.ok(st.logTab === "true" && st.ev === ev && st.evShown, `${where}: the Log tab on ${ev} (${JSON.stringify(st)})`);
              assert.ok(/^(qty|ffood)$/.test(st.focus), `${where}: its first box is ready (${st.focus})`);
              await h.click("[data-kdtab=overview]", 400);
            }
          }
        }
        await h.page.evaluate(() => { const x = window.__deep("[aria-label=Back]").filter(window.__vis).pop(); if (x) x.click(); }); await h.wait(600);
      }
      for (const k of need[app]) assert.ok(seen.has(k), `${app}: a ${k} tile was tapped (seen: ${[...seen].join(", ")})`);
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
    // ---- 2. + Log floats, and every page clears it at its end
    const band = (h) => h.page.evaluate(() => {
      const f = window.__deep(".k-fab").filter(window.__vis).pop(); if (!f) return null;
      const r = f.getBoundingClientRect(), y = r.top + r.height / 2, out = [];
      if (window.__deep(".k-fabband").length) out.push(".k-fabband");
      for (const e of window.__deep("*")) {
        if (e === f || e.contains(f) || e.closest(".k-nav, .k-toast") || !window.__vis(e)) continue;
        const c = getComputedStyle(e); if (c.position !== "fixed") continue;
        const q = e.getBoundingClientRect();
        if (q.width >= innerWidth - 2 && q.height < 200 && q.top <= y && q.bottom >= y) out.push(`${e.tagName.toLowerCase()}.${e.className}`);
      }
      return { band: out, shadow: getComputedStyle(f).boxShadow };
    });
    if (PART(2)) for (const app of R.APPS) {
      const h = await R.open(b, app);
      for (const width of [360, 412]) for (const Z of [100, 200]) {
        await h.page.setViewportSize({ width, height: 780 });
        await h.page.evaluate((Z) => { let st = document.getElementById("t5100z"); if (!st) { st = document.createElement("style"); st.id = "t5100z"; document.head.appendChild(st); } st.textContent = `html{-webkit-text-size-adjust:${Z}%;text-size-adjust:${Z}%}`; }, Z);
        await h.wait(300);
        const check = async (where) => {
          const w = `${app} ${where} at ${width}, text ${Z}%`;
          const bd = await band(h); if (!bd) return; // (no + Log on this page)
          assert.deepStrictEqual(bd.band, [], `${w}: no band behind + Log`);
          assert.ok(bd.shadow && bd.shadow !== "none", `${w}: + Log keeps its shadow`);
          assert.deepStrictEqual(await O.under(h), [], `${w}: the last row scrolls clear of + Log and the tab bar`);
        };
        for (const t of ["main", "today", "log", "money", "more"]) { await h.tab(t); await check(t); }
        await h.tab("main"); await h.click(OPEN[app], 900); await check("detail page");
        await h.page.evaluate(() => { const x = window.__deep("[aria-label=Back]").filter(window.__vis).pop(); if (x) x.click(); }); await h.wait(500);
      }
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
    // ---- 3. quick actions: at most 6 tiles, one per job; presets in a pop-up menu (Siphon's Water Change: 30% logs one entry
    // with Undo; a tap outside closes it and logs nothing); More opens the Log tab; Corkbark's Feeding: Fed / Refused / Fed With…
    const DA = DEEP_ACTIVE;
    if (PART(3)) for (const app of R.APPS) {
      const h = await R.open(b, app);
      await h.page.setViewportSize({ width: 360, height: 780 }); await h.wait(300);
      const pages = await h.page.evaluate((s) => window.__deep(s).filter(window.__vis).length, OPEN[app]);
      for (let i = 0; i < pages; i++) {
        await h.tab("main"); await h.page.evaluate(([s, i]) => window.__deep(s).filter(window.__vis)[i].click(), [OPEN[app], i]); await h.wait(900);
        const q = await h.page.evaluate(() => window.__deep(".k-pills > button").filter(window.__vis).map((e) => ({ t: e.textContent.trim(), w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
        assert.ok(q.length <= 6, `${app} page ${i}: at most 6 quick tiles (${q.map((x) => x.t).join(", ")})`);
        for (const x of q) assert.ok(x.h >= 44 && x.w >= 44, `${app}: quick tile ${x.t} is at least 44px`);
        await h.page.evaluate(() => { const x = window.__deep("[aria-label=Back]").filter(window.__vis).pop(); if (x) x.click(); }); await h.wait(500);
      }
      await h.tab("main"); await h.click(OPEN[app], 900);
      const openMenu = async (sel) => { const t = await h.page.evaluateHandle((s) => window.__deep(s).find(window.__vis), sel); await t.asElement().click(); await h.wait(300);
        return h.page.evaluate((A) => { const m = window.__deep(".k-qmenu").find((x) => !x.hidden), a = eval(A), o = window.__deep('.k-qopen[aria-expanded="true"]')[0];
          if (!m) return null; const r = m.getBoundingClientRect(), f = window.__deep(".k-fab").filter(window.__vis).pop();
          return { role: m.getAttribute("role"), items: [...m.querySelectorAll('[role="menuitem"]')].map((e) => ({ t: e.textContent.trim(), h: e.getBoundingClientRect().height })), focusFirst: a === m.querySelector('[role="menuitem"]'),
            fits: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, expanded: !!o, overFab: !f || +getComputedStyle(m).zIndex > +(getComputedStyle(f).zIndex || 0) || getComputedStyle(f).zIndex === "auto" }; }, DA); };
      const toast = () => h.page.evaluate(() => window.__deep(".k-toast, #toast").filter(window.__vis).map((e) => e.textContent.trim()).join(" "));
      if (app === "siphon") {
        const count = () => h.page.evaluate(() => { const c = window.__deep("fish-room-card")[0]; return c._model().tanks.reduce((n, t) => n + (t.logs || []).filter((l) => l._d && l._d.type === "wc").length, 0); });
        const n0 = await count();
        let m = await openMenu('[data-qjob="wc"]');
        assert.ok(m && m.role === "menu" && m.expanded && m.focusFirst && m.fits && m.overFab, `Siphon: Water Change opens its menu, the first choice focused, on screen, over + Log (${JSON.stringify(m)})`);
        assert.deepStrictEqual(m.items.map((x) => x.t.replace(/\s+/g, " ")), ["10% Water Change", "30% Water Change", "50% Water Change", "Other Amount…"], "Siphon: the presets and Other Amount…");
        m.items.forEach((x) => assert.ok(x.h >= 48, `Siphon: ${x.t} is 48px`));
        await h.page.mouse.click(20, 140); await h.wait(300);
        assert.ok(!(await h.page.evaluate(() => window.__deep(".k-qmenu").some((x) => !x.hidden))), "Siphon: a tap outside closes the menu");
        assert.strictEqual(await count(), n0, "Siphon: and logs nothing");
        await openMenu('[data-qjob="wc"]'); await h.page.keyboard.press("Escape"); await h.wait(200);
        assert.ok(!(await h.page.evaluate(() => window.__deep(".k-qmenu").some((x) => !x.hidden))), "Siphon: Escape closes it");
        await openMenu('[data-qjob="wc"]');
        await (await h.page.evaluateHandle(() => window.__deep('.k-qmenu [data-wc="30"]')[0])).asElement().click(); await h.wait(700);
        assert.strictEqual(await count(), n0 + 1, "Siphon: 30% logs one Water Change");
        assert.ok(/Water Change.*30%/.test(await toast()) && /Undo/.test(await toast()), `Siphon: with a toast and Undo (${await toast()})`);
        if (await h.page.evaluate(() => !!window.__deep('[data-tlog="more"]').find(window.__vis))) {
          await h.click('[data-tlog="more"]', 600);
          assert.strictEqual(await h.page.evaluate(() => window.__deep("#tt-log")[0].getAttribute("aria-selected")), "true", "Siphon: More opens the Log tab");
          assert.ok(await h.page.evaluate(() => window.__deep("#ev option").length >= 10), "Siphon: with every option");
        }
      } else if (app === "corkbark") {
        const m = await openMenu(".k-pills .k-qopen");
        assert.ok(m && m.role === "menu" && m.focusFirst && m.fits, `Corkbark: Feeding opens its menu (${JSON.stringify(m)})`);
        assert.deepStrictEqual(m.items.map((x) => x.t), ["Fed", "Refused", "Fed With…", "Regurgitated"], "Corkbark: Fed / Refused / Fed With… / Regurgitated (corkfix)");
        await (await h.page.$('.k-qmenu:not([hidden]) [data-act="quickfeed"]')).click(); await h.wait(700);
        assert.ok(/Fed/.test(await toast()) && /Undo/.test(await toast()), `Corkbark: Fed saves with Undo (${await toast()})`);
        await h.page.evaluate(() => { const x = window.__deep("[aria-label=Back]").filter(window.__vis).pop(); if (x) x.click(); }); await h.wait(500);
        await h.tab("today");
        const t = await openMenu(".k-qopen");
        assert.ok(t && t.items.map((x) => x.t).join() === "Fed,Refused,Fed With…,Regurgitated", `Corkbark Today: one Fed button with its menu (${JSON.stringify(t)})`);
        await h.page.keyboard.press("Escape"); await h.wait(200);
      }
      assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
      await h.close();
    }
    // ---- 4. Photo Cards: a card without a photo is a short strip (Add Photo still works and toasts); cards in a row are one
    // height, the names level, at an unfolded phone (880) and a tablet (1100)
    if (PART(4)) {
      const fs = require("fs"), path = require("path");
      const JPG = path.join(__dirname, "..", "store", "photos", fs.readdirSync(path.join(__dirname, "..", "store", "photos")).find((f) => /\.jpe?g$/i.test(f)));
      for (const app of R.APPS) {
        const h = await R.open(b, app, app === "siphon" ? { photos: true, noPhoto: ["Bichir Planted", "Cory Tank"] } : {});
        for (const width of [360, 880, 1100]) {
          await h.page.setViewportSize({ width, height: 900 }); await h.wait(300);
          await h.page.evaluate(() => { const x = window.__deep("[data-kview=cards]")[0]; if (x && x.getAttribute("aria-pressed") !== "true") x.click(); }); await h.wait(1200);
          const c = await h.page.evaluate(() => window.__deep(".k-pcard").filter(window.__vis).map((e) => { const r = e.getBoundingClientRect(), nm = e.querySelector("b, .k-row-t"); const ph = e.querySelector(".k-pcard-ph, .fr");
            return { noph: e.classList.contains("k-pcard-noph"), top: Math.round(r.top), h: r.height, ph: ph.getBoundingClientRect().height, name: nm.getBoundingClientRect().top - r.top, w: r.width }; }));
          assert.ok(c.length, `${app} ${width}: photo cards`);
          for (const x of c.filter((x) => x.noph)) assert.ok(x.ph >= 64 && x.ph <= 88, `${app} ${width}: a card without a photo has a short strip (${x.ph})`);
          const withPh = c.filter((x) => !x.noph);
          if (withPh.length && c.some((x) => x.noph)) assert.ok(Math.max(...c.filter((x) => x.noph).map((x) => x.ph)) < Math.min(...withPh.map((x) => x.ph)) - 60, `${app} ${width}: clearly shorter than a photo`);
          const rows = {}; c.forEach((x) => (rows[x.top] = rows[x.top] || []).push(x));
          for (const r of Object.values(rows)) {
            assert.ok(Math.max(...r.map((x) => x.h)) - Math.min(...r.map((x) => x.h)) <= 1, `${app} ${width}: cards in a row are one height (${r.map((x) => Math.round(x.h))})`);
            for (const kind of [true, false]) { const same = r.filter((x) => x.noph === kind); if (same.length > 1) assert.ok(Math.max(...same.map((x) => x.name)) - Math.min(...same.map((x) => x.name)) <= 2, `${app} ${width}: names level across the row`); }
          }
        }
        if (app === "siphon") {
          await h.page.setViewportSize({ width: 412, height: 900 }); await h.wait(400);
          const add = await h.page.evaluateHandle(() => window.__deep(".addph").find(window.__vis));
          assert.ok(await add.evaluate((e) => /^Add Photo For /.test(e.getAttribute("aria-label")) && e.closest(".tcw").querySelector(".tc.k-pcard-noph")), "Siphon: Add Photo For <name>, in the short strip");
          await add.evaluate((e) => e.scrollIntoView({ block: "center" })); await add.asElement().click(); await h.wait(400);
          const fc = h.page.waitForEvent("filechooser", { timeout: 4000 });
          await (await h.page.evaluateHandle(() => window.__deep("#phsrclib")[0])).asElement().click();
          await (await fc).setFiles(JPG);
          await h.page.waitForFunction(() => window.__deep(".k-toast, #toast").some((e) => /Photo Saved/.test(e.textContent)), null, { timeout: 8000 });
          await h.wait(1200);
          assert.strictEqual(await h.page.evaluate(() => window.__deep(".tc.k-pcard-noph").length), 1, "Siphon: the tank with its new photo has a full card");
        }
        assert.deepStrictEqual(h.errors, [], `${app}: no page errors`);
        await h.close();
      }
    }
  } finally { await b.close(); }
  console.log(NAME === "test5100" ? "test5100 ok: status tiles open their forms; quick actions ≤6 with pop-up menus" : `${NAME} ok: + Log floats, every page clears it; short no-photo cards, rows one height`);
})().catch((e) => { console.error(e); process.exit(1); });
