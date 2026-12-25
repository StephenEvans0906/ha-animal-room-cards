// Corkbark New Arrival Checklist, saving: it lives on the animal record (`arrival` in todo.reptiles' JSON), so a backup
// carries it and a round trip (Export → Restore) keeps every step and check; an old backup with no `arrival` imports
// fine and shows no checklist; a broken `arrival` is ignored, not an error. Then the store build of Corkbark still
// passes scripts/roomapp-store.js, and the Reptile dashboard card holds no checklist code (app only).
const assert = require("assert");
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const { boot, sleep } = require("./reptile-app-rig.js");
const ROOT = path.join(__dirname, ".."), WWW = path.join(ROOT, "apps/reptile/www");
const S = require("../apps/reptile/www/rstore.js");
(async () => {
  const T = await boot({});
  const { w, $, click, fill, toast, R } = T;
  await T.addAnimal("Pebble"); await T.addAnimal("Mango");
  const id = R.model.animals.find((a) => a.name === "Mango").id;
  await click(`[data-act="animal"][data-id="${id}"]`); await click('main [data-act="arrstart"]');
  assert.strictEqual(toast(), "✅ Arrival Checklist Started");
  await click('main [data-act="arrstep"][data-k="heat"]'); await click('main [data-act="arrstep"][data-k="leave"]');
  const arrOf = (db, n) => JSON.parse(db.lists.animals.find((it) => it.summary === n).description).arrival;
  const saved = arrOf(R.db, "Mango");
  assert.ok(saved && saved.state === "open" && saved.done.heat === "2026-12-24" && saved.done.leave === "2026-12-24" && saved.steps.length >= 5);
  // backup round trip
  const text = await R.db.exportBackup(new Date("2026-12-24T16:00:00Z"));
  const info = S.readBackup(text); assert.ok(info.ok);
  assert.deepStrictEqual(JSON.parse(info.lists.animals.find((it) => it.summary === "Mango").description).arrival, saved, "the backup keeps it");
  const T2 = await boot({});
  T2.R.importText(text); await sleep(20); await T2.click('#sheethost [data-act="save"]'); await sleep(30);
  assert.ok(/^✅ Restored 2 Animals/.test(T2.toast()), T2.toast());
  assert.deepStrictEqual(arrOf(T2.R.db, "Mango"), saved, "restored as it was");
  await T2.click(`[data-act="animal"][data-id="${id}"]`);
  assert.strictEqual(T2.$('main [data-act="arrstep"][data-k="heat"]').getAttribute("aria-pressed"), "true");
  assert.ok(/2 Of \d Done/.test(T2.$("main section.arr").textContent));
  // an old backup (before the checklist): no `arrival` at all, plus one broken value → imports, no card, no error
  const old = { format: "reptile-room-backup", version: 1, exported: "2026-06-01T00:00:00Z", settings: {}, photos: {}, lists: { animals: [
    { uid: "u1", summary: "Rex", status: "needs_action", description: JSON.stringify({ id: "rex", species: "Leopard Gecko", group: "lizard", feedDays: 7, updated: 1, v: 1 }) },
    { uid: "u2", summary: "Odd", status: "needs_action", description: JSON.stringify({ id: "odd", group: "snake", arrival: { on: "soon", steps: "x" }, updated: 1, v: 1 }) }], log: [], freezer: [] } };
  const T3 = await boot({});
  T3.R.importText(JSON.stringify(old)); await sleep(20); await T3.click('#sheethost [data-act="save"]'); await sleep(30);
  assert.ok(/^✅ Restored 2 Animals/.test(T3.toast()), T3.toast());
  for (const aid of ["rex", "odd"]) { await T3.click('[data-act="tab"][data-t="animals"]'); await T3.click(`[data-act="animal"][data-id="${aid}"]`); assert.ok(T3.$(".apage"), aid); assert.ok(!T3.$("main section.arr"), `${aid}: no checklist`); assert.strictEqual(T3.R.model.byId[aid].arrival, null); }
  // and adding a new animal there still offers it (free: no Pro gate)
  await T3.addAnimal("Newbie"); assert.strictEqual(T3.toast(), "✅ Added Newbie"); assert.strictEqual(T3.$("#toastgo").textContent, "Arrival Checklist");
  assert.ok(!/isPro|Gate\./.test(fs.readFileSync(path.join(WWW, "rapp.js"), "utf8").match(/function arrival[\s\S]*?\n  }/g).join("")), "no Pro gate");
  // an arrival saved by a newer build, with fields this one doesn't know: checking a step, Dismiss and Edit keep them
  const newer = { format: "reptile-room-backup", version: 1, exported: "2026-12-24T00:00:00Z", settings: {}, photos: {}, lists: { animals: [
    { uid: "n1", summary: "Fig", status: "needs_action", description: JSON.stringify({ id: "fig", group: "lizard", acquired: "2026-12-23", updated: 1, v: 1, arrival: { on: "2026-12-23", state: "open", v2: { theme: "x" }, steps: [{ k: "heat", t: "Check Warm And Cool Sides", n: "", day: 0, log: "", photo: true }, { k: "new", t: "A Step From Later", n: "", day: 1, log: "count", ask: 3 }], done: {}, notes: ["kept"] } }) }], log: [], freezer: [] } };
  const T4 = await boot({});
  T4.R.importText(JSON.stringify(newer)); await sleep(20); await T4.click('#sheethost [data-act="save"]'); await sleep(30);
  await T4.click('[data-act="tab"][data-t="animals"]'); await T4.click('[data-act="animal"][data-id="fig"]');
  await T4.click('main [data-act="arrstep"][data-k="new"]'); assert.strictEqual(T4.toast(), "✅ Done: A Step From Later");
  await T4.click('.appbar [data-act="editanimal"]'); T4.fill("a_name", "Figgy"); await T4.click('#sheethost [data-act="save"]'); assert.strictEqual(T4.toast(), "✅ Saved Figgy");
  await T4.click('main [data-act="arrdismiss"]'); await T4.click("#toastact"); await sleep(30);
  const fig = arrOf(T4.R.db, "Figgy");
  assert.deepStrictEqual(fig.v2, { theme: "x" }); assert.deepStrictEqual(fig.notes, ["kept"]);
  assert.deepStrictEqual(fig.steps[1], { k: "new", t: "A Step From Later", n: "", day: 1, log: "count", ask: 3 }, "steps kept as saved");
  assert.strictEqual(fig.steps[0].photo, true); assert.strictEqual(fig.done.new, "2026-12-24"); assert.strictEqual(fig.state, "open");
  // a broken arrival (steps not a list, done a string) beside a good record: both pages open, the broken one has no card
  const bad = { ...newer, lists: { ...newer.lists, animals: [{ uid: "b1", summary: "Bad", status: "needs_action", description: JSON.stringify({ id: "bad", group: "snake", arrival: { on: "2026-12-23", state: "open", steps: [{ k: "heat", t: "Heat" }, 7, null], done: "2026-12-23", by: [1] }, updated: 1, v: 1 }) }] } };
  const T5 = await boot({});
  T5.R.importText(JSON.stringify(bad)); await sleep(20); await T5.click('#sheethost [data-act="save"]'); await sleep(30);
  await T5.click('[data-act="tab"][data-t="animals"]'); await T5.click('[data-act="animal"][data-id="bad"]');
  assert.ok(T5.$("main section.arr"), "the readable part shows (one step)");
  await T5.click('main [data-act="arrstep"][data-k="heat"]'); assert.strictEqual(T5.toast(), "✅ Done: Heat");
  assert.deepStrictEqual(arrOf(T5.R.db, "Bad").done, { heat: "2026-12-24" }, "a done that wasn't a list of dates starts over");
  // the store build check still passes for Corkbark
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cork-arr-")), cork = path.join(tmp, "www");
  fs.cpSync(WWW, cork, { recursive: true }); fs.rmSync(path.join(cork, "link.js"), { force: true });
  fs.copyFileSync(path.join(ROOT, "app/www/reptilelogic.js"), path.join(cork, "reptilelogic.js"));
  fs.writeFileSync(path.join(cork, "build.json"), JSON.stringify({ number: 41, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: false }));
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), cork, "--name", cfg.appName, "--id", cfg.appId], { encoding: "utf8" });
  fs.rmSync(tmp, { recursive: true, force: true });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  // app only: the dashboard card has none of it
  assert.ok(!/arrivalSteps|arrivalView|Arrival Checklist|arrstep/.test(fs.readFileSync(path.join(ROOT, "cards/reptile-room-card.js"), "utf8")), "dashboard card untouched");
  // big text on a narrow phone (360 px, the phone's text 2×, as test522's chip audit does it): the checklist stays inside
  // the screen, long labels wrap, every row and button is at least 48 px tall and the check box keeps its size
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) { console.log("test1366: big-text check skipped (no Playwright)"); }
  if (chromium) {
    const b = await chromium.launch();
    try {
      const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
      await p.goto("file://" + path.join(WWW, "index.html")); await p.waitForTimeout(500);
      const tap = async (sel) => { await p.click(sel); await p.waitForTimeout(550); };
      await tap('[data-act="addanimal"]'); await p.fill("#a_name", "Pebble"); await tap('[data-act="save"]');
      await tap('[data-act="tab"][data-t="animals"]'); await tap('[data-act="addanimal"]'); await p.fill("#a_name", "Sir Hissington The Magnificent"); await tap('[data-act="pickst"][data-v="juv"]');
      await tap('[data-act="save"]');
      await p.evaluate(() => { const st = document.createElement("style"); st.textContent = "html{-webkit-text-size-adjust:200%;text-size-adjust:200%}"; document.head.appendChild(st); window.dispatchEvent(new Event("resize")); });
      await tap("#toastgo"); await tap('main [data-act="arrstep"]');
      const out = await p.evaluate(() => {
        const bad = [], W = document.documentElement.clientWidth, sec = document.querySelector("section.arr");
        if (!sec) return ["no checklist"];
        for (const e of [sec, ...sec.querySelectorAll("*:not(.vh)")]) { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 0.5 || r.left < -0.5)) bad.push(`sticks out: ${e.className || e.tagName}`); }
        for (const bt of sec.querySelectorAll("button")) if (bt.getBoundingClientRect().height < 48) bad.push(`under 48 px: ${bt.textContent}`);
        for (const bx of sec.querySelectorAll(".arrbox")) { const r = bx.getBoundingClientRect(); if (r.width < 28 || r.height < 28) bad.push(`box shrank to ${r.width}`); }
        const lbl = sec.querySelector(".arrstep b"); if (lbl.getBoundingClientRect().height < 2 * parseFloat(getComputedStyle(lbl).fontSize)) bad.push("a long label didn't wrap");
        if (document.documentElement.scrollWidth > W) bad.push("page wider than the screen");
        return bad;
      });
      assert.deepStrictEqual(out.concat(errs), [], "big text at 360 px");
      // the bottom bar at 200%: every label fits its fifth of the screen (they used to run into each other)
      const nav = await p.evaluate(() => [...document.querySelectorAll(".nav button")].map((bt) => { const sp = bt.querySelector("span:not(.ni):not(.badge)"), r = sp.getBoundingClientRect(), b = bt.getBoundingClientRect(); return r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && sp.scrollWidth <= sp.clientWidth + 1 ? "" : `${sp.textContent} doesn't fit`; }).filter(Boolean));
      assert.deepStrictEqual(nav, [], "bottom bar labels fit at 200%");
    } finally { await b.close(); }
  }
  console.log("test1366 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
