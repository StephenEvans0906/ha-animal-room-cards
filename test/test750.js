// Accessibility pass (test750): the app's screens for TalkBack and VoiceOver. Headings follow the screen (a section is one
// level under its screen's or sheet's title, no level skipped); every open dialog is modal and named by its title; every
// button has a name and every line icon is hidden; photos have alt text; a chart is a named image (or hidden, with its words
// beside it); the Log sheet's tank chips and Today's circles say what they do and their state; focus goes into a sheet and
// back to the button that opened it; small controls drawn under 48px get a 48px hit area (the look stays the same).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, seed } = require("./app-boot.js");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  await h.send("fish_log", { tank: "Black Rose", type: "test", date: "2026-12-10", extra: { p_temp: 78, p_ph: 6.8, p_no3: 15 } }); await h.tick(80); // (two tests: a chart)
  const { R, RA, $, card } = h;
  const APP = h.w.ARC.APP;
  const r = () => h.root();

  // headings in document order, from the screen's or dialog's title: never more than one level deeper than the last
  const lvl = (el) => { const m = /^H([1-6])$/.exec(el.tagName); return m ? +m[1] : +el.getAttribute("aria-level") || 2; };
  const heads = (box, where) => {
    const list = [...box.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')].filter((e) => !e.closest("[hidden], .hidden"));
    let prev = 0;
    for (const e of list) { const n = lvl(e); assert.ok(n <= prev + 1 || prev === 0, `${where}: heading "${h.sq(e.textContent)}" is level ${n} after level ${prev}`); prev = n; }
    return list.map(lvl);
  };
  // every open dialog: modal, named by an element that has words
  const dialogs = (where) => {
    for (const d of [...r().querySelectorAll('[role="dialog"]'), ...h.w.document.querySelectorAll('[role="dialog"]')]) {
      if (d.closest(".hidden")) continue;
      assert.strictEqual(d.getAttribute("aria-modal"), "true", `${where}: dialog is modal`);
      const id = d.getAttribute("aria-labelledby"), t = id && ((d.getRootNode().getElementById && d.getRootNode().getElementById(id)) || h.w.document.getElementById(id));
      assert.ok(t && h.sq(t.textContent), `${where}: dialog named by its title (${id})`);
    }
  };
  // names, icons, photos and charts
  const named = (box, where) => {
    box.querySelectorAll("button, [role=button], [role=tab], [role=radio], [role=checkbox], [role=menuitem]").forEach((b) => {
      const n = (b.getAttribute("aria-label") || (b.getAttribute("aria-labelledby") && "x") || b.textContent || b.getAttribute("title") || "").trim();
      assert.ok(n, `${where}: a control with no name: ${b.outerHTML.slice(0, 140)}`);
    });
    box.querySelectorAll("svg").forEach((s) => {
      if (s.closest('svg[aria-hidden="true"]')) return;
      const hidden = s.getAttribute("aria-hidden") === "true", img = s.getAttribute("role") === "img" && h.sq(s.getAttribute("aria-label"));
      assert.ok(hidden || img, `${where}: a picture a screen reader can't say: ${s.outerHTML.slice(0, 120)}`);
    });
    box.querySelectorAll("img").forEach((i) => assert.ok(i.hasAttribute("alt"), `${where}: photo without alt: ${i.outerHTML.slice(0, 120)}`));
    box.querySelectorAll("canvas").forEach((c) => assert.ok(c.getAttribute("aria-hidden") === "true" || (c.getAttribute("role") === "img" && c.getAttribute("aria-label")), `${where}: canvas named`));
  };
  const check = (where, box = R("ha-card")) => { named(box, where); dialogs(where); };

  // Today: the circles say what a tap does and the row's state
  await h.tap($("nav_today"));
  check("Today");
  heads(R("ha-card"), "Today");
  const cks = RA(".task .ck");
  assert.ok(cks.length, "Today has task circles");
  for (const c of cks) {
    if (c.tagName === "BUTTON") assert.ok(/^(Log|Mark Done|Log All|Tap Again To Log|Tap Again To Log All|Open [^:]+): \S/.test(c.getAttribute("aria-label")), `circle says what it does: ${c.getAttribute("aria-label")}`);
    else assert.strictEqual(c.getAttribute("aria-label"), "Done", "a done row's circle says Done");
  }
  const first = R("[data-todaycheck]");
  assert.ok(first, "Siphon Pro: a circle that logs");
  {
    await h.tap(first, 80);
    const armed = R(`[data-todaycheck="${first.dataset.todaycheck}"]`);
    assert.ok(/^Tap Again To Log/.test(armed.getAttribute("aria-label")), "armed: the circle says to tap again");
    assert.ok(/^Tap Again To Log/.test(h.toast()), "armed: announced in the live region too");
    card()._state.todayArm = null; await h.render();
  }

  // Tanks: the list's sections are level 2 under the screen's h1
  await h.tap($("nav_tanks"));
  check("Tanks"); heads(R("ha-card"), "Tanks");
  for (const s of RA('ha-card .sect2[role="heading"]')) assert.strictEqual(s.getAttribute("aria-level"), "2", "Tanks: section level 2");

  // a tank page (h1 title): its sections are level 2, on every tab
  const rose = card()._model().tanks.find((t) => t.name === "Black Rose");
  await h.tap(R(`[data-open="${rose.uid}"]`));
  for (const k of ["overview", "water", "livestock", "log"]) {
    await h.tap(`#tt-${k}`);
    const ov = R("#ov"); check(`tank ${k}`, ov); heads(ov, `tank ${k}`);
    assert.strictEqual(R("#mtitle").tagName, "H1");
    for (const s of R(`#tp-${k}`).querySelectorAll('.sect[role="heading"]')) assert.strictEqual(s.getAttribute("aria-level"), "2", `tank ${k}: "${h.sq(s.textContent)}" is level 2`);
  }
  // the water chart: a named picture
  const chart = R("#tp-water svg.wchart2");
  assert.ok(chart, "the water tab has a chart"); assert.ok(/Over Time, /.test(chart.getAttribute("aria-label")) && chart.getAttribute("role") === "img", "chart has a text summary");

  // the Log sheet from the tank page's button: focus goes in, the tank chips are radios with their state, and back out
  await h.tap("#tt-overview");
  R("#tpfab").focus(); await h.tap("#tpfab");
  check("Log sheet", R("#sheetov")); dialogs("Log sheet");
  assert.strictEqual(r().activeElement && r().activeElement.id, "logsheett", "focus moves to the sheet's title");
  const chips = RA("#sheetov [data-logtank]");
  assert.ok(chips.length && chips.every((c) => /^(true|false)$/.test(c.getAttribute("aria-checked"))), "tank chips say whether they're picked");
  assert.strictEqual(R("#sheetov .tanks").getAttribute("role"), "radiogroup");
  assert.ok(RA("#sheetov [data-logkind]").every((b) => h.sq(b.textContent)), "what you did: each has words");
  await h.tap("#sheetclose");
  assert.strictEqual(r().activeElement && r().activeElement.id, "tpfab", "closing gives focus back to the Log button");

  // Edit Tank: a dialog titled at level 2, its sections at 3
  await h.tap("#editbtn");
  check("Edit Tank", R("#ov")); heads(R("#ov"), "Edit Tank");
  for (const s of R("#ov").querySelectorAll('.sect[role="heading"]')) assert.ok(+s.getAttribute("aria-level") <= 3, "Edit Tank sections under the title");
  await h.tap("#close");

  // Share Tank: chips and buttons drawn 40-44px tall get a 48px hit area
  h.w.HTMLCanvasElement.prototype.getContext = () => null; h.w.eval(read("cards/share-card.js")); await h.render(); // (app-boot leaves Share Tank out)
  assert.ok(R("#sharebtn")); { await h.tap("#sharebtn"); check("Share Tank", R("#ov")); heads(R("#ov"), "Share Tank"); await h.tap("#close"); }
  await h.tap("#close");

  // the main Log button: focus in and back (on Tanks: Today has none, declutter Dec 29 2026)
  await h.tap($("nav_tanks"));
  R("#appfab").focus(); await h.tap("#appfab");
  assert.strictEqual(r().activeElement && r().activeElement.id, "logsheett");
  await h.tap("#sheetclose");
  assert.strictEqual(r().activeElement && r().activeElement.id, "appfab", "focus back on the main Log button");

  // Money, More, the Siphon Pro sheet
  await h.tap($("nav_money")); check("Money", r());
  await h.tap($("nav_more")); named($("dataview"), "More"); dialogs("More");
  for (const id of ["prosheet", "tips", "probsheet", "sheetimp"]) { const d = $(id).matches('[role="dialog"]') ? $(id) : $(id).querySelector('[role="dialog"]'); assert.ok(d && d.getAttribute("aria-modal") === "true" && $(d.getAttribute("aria-labelledby")), `${id}: modal and named`); }
  named($("prosheet"), "Siphon Pro sheet");

  // the hit areas (CSS only: jsdom has no layout)
  for (const sel of [".shmodal .shchips .segb::before", ".shmodal .shtheme::before", ".shmodal #shgo::before", ".spacts .qb.small::before", ".spacts .primary.small::before"]) assert.ok(APP.CSS.includes(sel), `hit area: ${sel}`);
  assert.ok(/\.shmodal \.shchips \.segb::before[^{]*\{ content: ""; position: absolute; top: -4px; right: 0; bottom: -4px; left: 0; \}/.test(APP.CSS), "4px above and below: 40px chips are 48px to tap");
  assert.ok(/\.spacts \.qb\.small \{ overflow: visible; \}/.test(APP.CSS), "Not This: its hit area isn't clipped");
  assert.ok(/#toastact::before \{ content: ""; position: absolute; top: -4px; right: 0; bottom: -4px; left: 0; \}/.test(read("app/www/index.html")), "snackbar Undo: 48px to tap");
  assert.ok(/\.trw \.addmini::before \{ content: ""; position: absolute; top: -4px; right: -4px; bottom: -4px; left: -4px; \}/.test(APP.CSS), "tank list camera: 48px to tap");

  // headLevels on its own: a dialog titled level 2, with and without major sections
  const d = h.w.document.createElement("div");
  d.innerHTML = '<div role="dialog" aria-labelledby="tt"><div id="tt" role="heading" aria-level="2">T</div><div class="sect" role="heading" aria-level="4">A</div></div><div role="dialog" aria-labelledby="t2"><h1 id="t2">P</h1><div class="sect2" role="heading" aria-level="3">B</div><div class="sect" role="heading" aria-level="4">C</div></div>';
  h.w.document.body.appendChild(d);
  APP.headLevels(h.w.document);
  assert.deepStrictEqual([...d.querySelectorAll(".sect, .sect2")].map((e) => e.getAttribute("aria-level")), ["3", "2", "3"]);
  d.remove();

  // the dashboard's temperature and humidity history: the picture is hidden, the words under it say it
  assert.ok(/<svg class="hist" viewBox="0 0 \$\{W\} \$\{H\}" preserveAspectRatio="none" aria-hidden="true" focusable="false">/.test(read("cards/shared.js")));
  console.log("test750 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
