// New Arrival Checklists in Siphon (test1363): a new livestock row typed in Edit Tank (with a count: its Added entry) gets
// the "Arrival Checklist" action on the save's toast and the offer on the tank's Overview, its steps from the guide when the
// row is linked (Cherry Shrimp: Drip Acclimate, About-free numbers from the entry). Words and targets: Title Case headings,
// labels and toast headlines, sentence-case notes, never "tick", every button at least 48px, data escaped, no Pro gate
// (Siphon Free sees it too), and it is app only: not in the dashboard bundle (test510 keeps the dashboard unchanged).
// Edge cases: the row renamed (the checklist follows it), removed or at 0 (hidden, back when the row is), the tank archived
// (hidden, back on Unarchive), two arrivals on one row (one checklist each).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot, seed } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/arrival.js"];
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

// Big text on a narrow phone, in Chromium (skipped without Playwright): 360 wide at font scale 2.0 (text-size-adjust, as
// test522's chip audit does it), the started checklist spills out nowhere, its step rows and buttons stay 48px or more to
// tap, the check box keeps its size, and long labels wrap.
async function bigText() {
  let chromium, S;
  try { ({ chromium } = require("playwright")); S = require("../scripts/store-shots.js"); } catch (e) { console.log("test1363: big text skipped (no Playwright)"); return; }
  const srv = await S.serve(), b = await chromium.launch();
  try {
    const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 }) }, `http://127.0.0.1:${srv.address().port}/`, { photos: false });
    const p = h.page;
    await p.evaluate(async () => {
      const st = document.createElement("style"); st.textContent = "html{-webkit-text-size-adjust:200%;text-size-adjust:200%}"; document.head.appendChild(st);
      const c = document.querySelector("fish-room-card"), t = c._model().tanks.find((x) => !x.archived && !x.planned && x.group === "Fish");
      c._state.open = t.uid; c._state.ttab = "overview"; c._render();
      await c._logVia("fish_log", { tank: t.id, type: "added", what: "Neon Tetras With A Very Long Row Name For Testing", count: 6 }, null, "todo.fish_log");
    });
    await h.wait(500);
    await h.R("[data-arrgo]").first().click(); await h.wait(500);
    await h.R('.arrst[data-arrstep="accl"]').click(); await h.wait(500);
    const m = await p.evaluate(() => {
      const R = document.querySelector("fish-room-card").shadowRoot, W = window.innerWidth, bad = [];
      const box = R.querySelector(".arr:not(.arroff)");
      for (const e of [box, ...box.querySelectorAll("*")]) { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 0.5 || r.left < -0.5)) bad.push(`${e.className || e.tagName}: ${Math.round(r.left)}-${Math.round(r.right)}`); }
      return { bad, fs: parseFloat(getComputedStyle(box.querySelector(".arrst b")).fontSize), rows: [...box.querySelectorAll(".arrst")].map((e) => ({ h: e.getBoundingClientRect().height, box: e.querySelector(".arrbox").getBoundingClientRect().width })), btns: [...box.querySelectorAll("button")].map((e) => e.getBoundingClientRect().height), head: box.querySelector(".arrh .muted").getBoundingClientRect().height };
    });
    assert.ok(m.fs >= 30, "the text is twice the size: " + m.fs);
    assert.deepStrictEqual(m.bad, [], "nothing spills out at 360 wide, font scale 2.0");
    assert.ok(m.rows.length >= 5 && m.rows.every((x) => x.h >= 48 && x.box >= 26), "step rows 48px or more, the check box not squeezed: " + JSON.stringify(m.rows));
    assert.ok(m.btns.every((x) => x >= 48), "every button 48px or more: " + m.btns);
    assert.ok(m.head > m.fs * 1.5, "the long row name wraps onto more lines");
  } finally { await b.close(); srv.close(); }
}

(async () => {
  const h = await boot({ extra: EXTRA, pro: false }); // (Siphon Free)
  await seed(h);
  const c = h.card(), R = h.R;
  const bowl = () => c._model().tanks.find((x) => x.id === "murder-bowl");
  c._state.open = bowl().uid; await h.render();
  await h.tap("#editbtn", 80);
  await h.tap("[data-addrow=ls]", 80);
  const lr = h.RA("#rows_ls .erow").pop();
  lr.querySelector(".r-name").value = "Cherry Shrimp <b>"; lr.querySelector(".r-count").value = "10";
  await h.tap("#edsave", 400);
  assert.ok(/^✅/.test(h.toast()), h.toast());
  assert.ok(!h.$("toastact2").classList.contains("hidden") && h.$("toastact2").textContent === "Arrival Checklist", "Edit Tank's toast offers it");
  // link the row to the guide, as Edit Tank's species link does
  const rawT = () => h.recs("tanks").find((x) => x.d.id === "murder-bowl").d;
  const row = rawT().livestock.find((x) => /Cherry Shrimp/.test(x.name));
  assert.ok(row && row.count === 10, JSON.stringify(rawT().livestock));
  await h.send("fish_tank_update", { tank: "murder-bowl", changes: { livestock: rawT().livestock.map((x) => (x === row || x.name === row.name ? { ...x, species: "neocaridina-shrimp" } : x)) } });
  await h.tick(80);
  Object.assign(c._state, { open: bowl().uid, editing: null, modal: null, ttab: "overview" }); await h.render();
  const off = h.R(".arroff");
  assert.ok(off, "offered on the Overview");
  assert.ok(off.innerHTML.includes("Cherry Shrimp &lt;b&gt;") && !off.querySelector("b"), "the row's name is escaped");
  await h.tap("[data-arrgo]", 150);
  const labs = h.RA(".arr .arrst b").map((b) => b.textContent);
  assert.deepStrictEqual(labs, ["Drip Acclimate", "Match Temp 65–78 °F", "Check pH 6.5–8", "Keep 10+ Together", "Lights Off First Day", "Feed Lightly From Day 2", "First Water Test In 3 Days"]);
  assert.ok(!/Quarantine/.test(labs.join()), "no quarantine tank: no quarantine step");


  // ---- edge cases ----
  const head = () => h.RA(".arr .arrh > .muted, .arr .arrdone").map((x) => h.sq(x.textContent));
  const page = async () => { Object.assign(c._state, { open: bowl().uid, editing: null, modal: null, ttab: "overview" }); await h.render(); };
  await page();
  await h.tap('.arrst[data-arrstep="accl"]', 150);
  const recs = () => rawT().arrivals;
  // the row renamed in Edit Tank: the checklist follows it (its base.rid), with its checked step
  await h.tap("#editbtn", 80);
  const er = h.RA("#rows_ls .erow").find((x) => /Cherry Shrimp/.test(x.querySelector(".r-name").value));
  er.querySelector(".r-name").value = "Red Cherry Shrimp"; await h.tap("#edsave", 400);
  await page();
  assert.ok(/^Red Cherry Shrimp · Added Dec 20 · 1 Of 7 Done$/.test(head()[0]), "follows the rename: " + head()[0]);
  assert.strictEqual(R('.arrst[data-arrstep="accl"]').getAttribute("aria-checked"), "true");
  assert.ok(!h.RA(".arroff").length, "not offered again for the renamed row");
  // the row removed: hidden (the record stays); put back: there again; a row at 0 (sold or lost): hidden too
  const ls0 = rawT().livestock;
  await h.send("fish_tank_update", { tank: "murder-bowl", changes: { livestock: ls0.filter((x) => !/Cherry/.test(x.name)) } }); await h.tick(80); await page();
  assert.ok(!R(".arr") && recs().length === 1, "row gone: no checklist, nothing lost");
  await h.send("fish_tank_update", { tank: "murder-bowl", changes: { livestock: ls0 } }); await h.tick(80); await page();
  assert.ok(R(".arr .arrst"), "row back: the checklist is back");
  await h.send("fish_tank_update", { tank: "murder-bowl", changes: { livestock: ls0.map((x) => (/Cherry/.test(x.name) ? { ...x, count: 0 } : x)) } }); await h.tick(80); await page();
  assert.ok(!R(".arr"), "a row at 0: hidden");
  await h.send("fish_tank_update", { tank: "murder-bowl", changes: { livestock: ls0 } }); await h.tick(80);
  // the tank archived: no checklist; unarchived: back with its steps
  await h.send("fish_tank_update", { tank: "murder-bowl", changes: { archived: true } }); await h.tick(80); await page();
  assert.ok(bowl().archived && !R(".arr"), "archived: hidden");
  await h.send("fish_tank_update", { tank: "murder-bowl", changes: { archived: false } }); await h.tick(80); await page();
  assert.ok(R(".arr .arrst") && R('.arrst[data-arrstep="accl"]').getAttribute("aria-checked") === "true", "unarchived: back");
  // two arrivals on one row: a second batch a few days later gets its own checklist; the first stays as it is (on the
  // same day as the first, the first checklist covers both)
  await c._logVia("fish_log", { tank: "murder-bowl", type: "added", what: "Red Cherry Shrimp", count: 2 }, null, "todo.fish_log"); await h.tick(80); await page();
  assert.strictEqual(h.RA(".arroff").length, 0, "same day: no second offer");
  await h.send("fish_tank_update", { tank: "murder-bowl", changes: { arrivals: [{ ...recs()[0], date: "2026-12-16" }] } }); await h.tick(80);
  assert.ok(await c._logVia("fish_log", { tank: "murder-bowl", type: "added", what: "Red Cherry Shrimp", count: 5, date: "2026-12-20" }, null, "todo.fish_log")); await h.tick(80);
  await page();
  assert.strictEqual(h.RA(".arroff").length, 1, "the second batch is offered");
  await h.tap("[data-arrgo]", 150);
  assert.strictEqual(recs().length, 2, "two records");
  assert.notStrictEqual(recs()[0].at, recs()[1].at);
  assert.strictEqual(h.RA(".arr .arrh").length, 2, head().join(" | "));
  assert.deepStrictEqual(h.RA(".arr").map((x) => x.querySelectorAll('.arrst[aria-checked="true"]').length), [1, 0], "each keeps its own steps");
  // step rows are named by their checklist (Added entry), so checking one doesn't check the other
  const second = recs()[1].at;
  await h.tap(`.arrst[data-arrk="${second}"][data-arrstep="lights"]`, 150);
  assert.strictEqual(recs()[1].done.lights, "2026-12-20"); assert.ok(!recs()[0].done.lights);
  // words on screen
  const text = h.sq(h.R(".arrs").textContent);
  assert.ok(!/tick/i.test(text), "never tick");
  for (const el of h.RA(".arr h2, .arr .arrst b, .arr button")) {
    const t = h.sq(el.querySelector ? (el.querySelector("b") || el).textContent : el.textContent);
    for (const wd of t.split(/\s+/)) if (/^[a-z]{3,}$/.test(wd)) assert.fail(`Title Case: "${t}"`);
  }
  for (const el of h.RA(".arr .arrst .muted")) assert.ok(/^[A-Z][^]*\.$/.test(el.textContent) && !/\s(The|And|Or|To|In|Of|A)\s/.test(el.textContent), `sentence case: ${el.textContent}`);
  // 48px targets: every button the card draws gets a min-height of 48px or more
  const css = h.w.ARC.ARRIVAL.CSS;
  const minH = (sel) => { const m = css.match(new RegExp(`${sel.replace(/[.[\]]/g, "\\$&")}[^{]*\\{[^}]*min-height:\\s*(\\d+)px`)); return m ? +m[1] : 0; };
  assert.ok(minH(".arr .arrst") >= 48 && minH(".arrfin .arrdone") >= 48, "step rows and the done line: 48px");
  assert.ok(/\.arr \.arrbtns > button, \.arr \.arrtest, \.arr \.arrdis \{ min-height: 48px; \}/.test(css), "Start / Dismiss / Log A Test: 48px");
  for (const b of h.RA(".arr button")) assert.ok(["arrst", "arrtest", "arrdis", "arrdone"].some((k) => b.classList.contains(k)) || b.closest(".arrbtns"), "every button is one of those: " + b.outerHTML.slice(0, 80));

  // the source: no external URLs, no "tick", Title Case toast headlines, esc() on data
  const src = read("app/www/arrival.js");
  assert.ok(!/https?:\/\//.test(src), "no external URLs");
  assert.ok(!/["`'][^"`']*\btick\b/i.test(src), "never tick in a string");
  for (const m of src.matchAll(/(?:_toast|undoToast)\((?:card, )?[`"]([^`"]+)[`"]/g)) {
    const head = m[1].split(":")[0].replace(/\$\{[^}]*\}/g, "X").replace(/^\S+\s/, "");
    for (const wd of head.split(/\s+/)) if (/^[a-z]{3,}$/.test(wd)) assert.fail(`toast headline in Title Case: ${m[1]}`);
  }
  assert.ok(/\$\{esc\(row\.name\)\}/.test(src) && /\$\{esc\(o\.row\)\}/.test(src) && /\$\{esc\(x\.label\)\}/.test(src), "data goes through esc()");
  assert.ok(!/SiphonPro|_pro\(\)|getPro/.test(src), "no Pro gate");

  // app only: loaded by the app's page after guide.js, never in the dashboard bundle
  const idx = read("app/www/index.html");
  assert.ok(idx.indexOf('<script src="arrival.js"></script>') > idx.indexOf('<script src="guide.js"></script>') && idx.indexOf('<script src="arrival.js"></script>') < idx.indexOf('<script src="app.js"></script>'));
  const dist = read("dist/ha-animal-room-cards.js");
  assert.ok(!/Arrival Checklist|ARRIVAL|arrivals/.test(dist), "not in the dashboard bundle");
  assert.ok(!/Arrival Checklist|ARC\.ARRIVAL/.test(read("cards/animal-room-cards.js") + read("cards/applayout.js")), "the cards themselves are unchanged for it");
  await bigText();
  console.log("test1363 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
