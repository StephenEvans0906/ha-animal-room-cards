// Leaflitter New Arrival Checklist, data (test1369): Purchase → New Bin is offered it (its Undo toast gets the second
// action), a split into a new bin and the sample colonies are not; the checklist lives on the bin record (`arrival`), so
// a backup file keeps it and a restore brings it back exactly, while an older backup without it restores fine and shows no
// card; the Isopod Grove card on the dashboard (no app layout) never shows it, and the app's dashboard snapshot is
// test510's (not touched here).
const B = require("./iso-boot.js");
const { check, done, tick } = B;
if (!B.SCRIPTS.includes("apps/isopod/src/isoarrive.js")) B.SCRIPTS.splice(B.SCRIPTS.indexOf("apps/isopod/src/isoguide.js") + 1, 0, "apps/isopod/src/isoarrive.js");
(async () => {
  const a = await B.boot();
  const arr = (x, n) => (x.bins().find((y) => y.name === n) || { d: {} }).d.arrival;
  const act2 = (x) => x.w.document.getElementById("toastact2");

  // samples: not new arrivals
  await a.w.IsoApp.samples(); await tick(250);
  check(a.bins().length >= 3 && a.bins().every((x) => !x.d.arrival), "sample colonies carry no checklist");

  // Purchase → New Bin
  const ok = await a.card._buyNewBin({ what: "Zebra", price: 25, qty: 10 }); await tick(150);
  check(ok && arr(a, "Zebra") && arr(a, "Zebra").st === "offer", "Purchase → New Bin marks the new bin");
  check(/^✅ Added Zebra/.test(a.toast()) && !act2(a).classList.contains("hidden") && act2(a).textContent === "Arrival Checklist" && a.w.document.getElementById("toastact").textContent === "Undo", `its toast keeps Undo and offers Arrival Checklist (${a.toast()})`);

  // a split into a new bin: not an arrival
  const src = a.card._items("todo.isopods").find((x) => x.summary === "Zebra");
  const b0 = { ...src, _d: JSON.parse(src.description) };
  await a.card._split(b0, "3", "\u0001new", "Zebra Two", "", ""); await tick(200);
  check(a.bins().some((x) => x.name === "Zebra Two") && !arr(a, "Zebra Two"), "a split into a new bin isn't offered it");

  // start and check two steps, then back up
  await a.click('[data-open="Zebra"]', 80);
  await a.click('[data-nac="start"]', 150);
  await a.click(a.$$("#nac .nacrow")[0], 150);
  await a.click(a.$$("#nac .nacrow")[2], 150);
  const want = JSON.stringify(arr(a, "Zebra"));
  check(JSON.parse(want).steps.filter((x) => x.done).length === 2, "two steps done before the backup");
  await a.click("#close", 60);
  await a.tab("more"); await a.click('[data-app="backup"]', 120);
  const f = a.shared.filter((x) => x.name && /^leaflitter-backup-/.test(x.name)).pop();
  const doc = JSON.parse(f.data);
  const inFile = doc.lists.bins.map((x) => JSON.parse(x.description)).find((d) => d.arrival);
  check(inFile && JSON.stringify(inFile.arrival) === want, "the backup file has the checklist on its bin");

  // restore into a fresh phone: the same checklist, drawn
  const b = await B.boot();
  await b.w.IsoApp.restore(f.data); await tick(40);
  b.w.document.getElementById("rgo").click(); await tick(300);
  check(JSON.stringify(arr(b, "Zebra")) === want, "restore brings it back exactly (round trip)");
  await b.click('[data-open="Zebra"]', 80);
  check(b.$$("#nac .nacrow[aria-checked=true]").length === 2 && b.$$("#nac .nacrow").length === JSON.parse(want).steps.length, "and draws it with its checks");
  await b.click("#close", 60);

  // an older backup (no arrival anywhere) restores fine and shows no card
  const old = JSON.parse(f.data);
  old.lists.bins = old.lists.bins.map((x) => { const d = JSON.parse(x.description); delete d.arrival; return { ...x, description: JSON.stringify(d) }; });
  const c = await B.boot();
  await c.w.IsoApp.restore(JSON.stringify(old)); await tick(40);
  c.w.document.getElementById("rgo").click(); await tick(300);
  check(c.bins().length === old.lists.bins.length && c.bins().every((x) => !x.d.arrival) && /Restored/.test(c.toast()), "an older backup without it restores fine");
  await c.click('[data-open="Zebra"]', 80);
  check(c.$(".modal") && !c.$("#nac"), "and its colonies show no checklist");

  // the dashboard: the card without the app layout never calls the guide hooks
  const card = a.card, G = a.w.ARC.ISOGUIDE;
  const was = card._config.layout; card._config.layout = undefined;
  check(card._ig() === null, "the dashboard card has no guide hooks, so no checklist");
  card._config.layout = was;
  check(typeof G.binHtml === "function" && G.__nac === true, "the app wraps the guide's popup hook once");
  // ---- round 2: edge cases ----
  const binIt = (x, n) => x.card._items("todo.isopods").find((y) => y.summary === n);
  const write = async (x, n, arrival) => { const it = binIt(x, n), d = JSON.parse(it.description); if (arrival === undefined) delete d.arrival; else d.arrival = arrival; await x.card._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: it.uid, description: JSON.stringify(d) }); await tick(80); x.card._render(); };
  // archived: the card goes, and comes back on Unarchive as it was
  await a.tab("colonies");
  await a.click('[data-open="Zebra"]', 80);
  await a.click("#archbtn", 80); await a.click("#archbtn", 200);
  check(arr(a, "Zebra") && JSON.stringify(arr(a, "Zebra")) === want && a.bins().find((x) => x.name === "Zebra").d.archived, "archiving keeps the checklist on the bin");
  if (!a.$(".modal")) await a.click('[data-open="Zebra"]', 80);
  check(a.$(".modal") && !a.$("#nac"), "an archived colony's popup shows no checklist");
  check(a.card._logVia && a.w.ARC.ISOARRIVE.countStep(a.card, "Zebra") === -1, "and a Count Update on it checks nothing");
  await a.click("#archbtn", 200);
  if (!a.$("#nac")) { if (a.$("#close")) await a.click("#close", 60); await a.click('[data-open="Zebra"]', 80); }
  check(!a.bins().find((x) => x.name === "Zebra").d.archived && a.$$("#nac .nacrow[aria-checked=true]").length === 2, "Unarchive brings it back with its checks");
  // renamed in Edit Bin: the checklist goes with it
  await a.click("#editbtn", 100);
  a.type("#ed_name", "Zebra Isopods");
  await a.click("#edsave", 300);
  if (!a.$("#nac")) await a.click('[data-open="Zebra Isopods"]', 80);
  check(JSON.stringify(arr(a, "Zebra Isopods")) === want && a.$$("#nac .nacrow[aria-checked=true]").length === 2, `a renamed colony keeps its checklist (${a.toast()})`);
  await a.click(a.$$("#nac .nacrow")[1], 150);
  check(arr(a, "Zebra Isopods").steps[1].done && /^✅ Done: /.test(a.toast()), "and its steps still check under the new name");
  await a.click(a.$$("#nac .nacrow")[1], 150);
  await a.click("#close", 60);
  // gone: a step or Start on a colony that's gone says so
  const IA = a.w.ARC.ISOARRIVE;
  await IA.toggle(a.card, "Nobody Here", 0); await tick(40);
  check(/^⚠️ Not Saved: That Step Is Gone$/.test(a.toast()), "a step on a colony that's gone says so");
  await IA.start(a.card, "Nobody Here"); await tick(40);
  check(/^⚠️ Not Started: That Colony Is Gone$/.test(a.toast()), "Start on a colony that's gone says so");
  // two arrivals on one bin: a second offer, or adding the same name again, doesn't replace the first
  const w2 = JSON.stringify(arr(a, "Zebra Isopods"));
  await IA.offer(a.card, "Zebra Isopods"); await tick(60);
  check(JSON.stringify(arr(a, "Zebra Isopods")) === w2, "a second offer keeps the checklist it has");
  await a.click("#addbtn", 60);
  a.type("#newname", "Zebra Isopods");
  await a.click("#addgo", 300);
  check(/Already A Bin/.test(a.toast()) && JSON.stringify(arr(a, "Zebra Isopods")) === w2 && a.bins().filter((x) => x.name === "Zebra Isopods").length === 1, `adding the same name again leaves it (${a.toast()})`);
  if (a.$("#close")) await a.click("#close", 60);
  // a record from a newer build: fields this build doesn't know are kept through Start, a check, Dismiss and Undo
  await write(a, "Zebra Isopods", { on: "2026-12-24", st: "offer", future: { kind: "x" } });
  await a.click('[data-open="Zebra Isopods"]', 80);
  await a.click('[data-nac="start"]', 150);
  check(arr(a, "Zebra Isopods").future && arr(a, "Zebra Isopods").future.kind === "x" && arr(a, "Zebra Isopods").st === "on", "Start keeps a newer build's fields");
  const nb = arr(a, "Zebra Isopods"); nb.steps[0].extra = "keep"; nb.steps.push({ k: "newer", t: "A Newer Step", by2: 1 });
  await write(a, "Zebra Isopods", nb);
  await a.click(a.$$("#nac .nacrow")[0], 150);
  await a.click(a.$$("#nac .nacrow")[nb.steps.length - 1], 150);
  let z = arr(a, "Zebra Isopods");
  check(z.steps[0].extra === "keep" && z.steps[0].done && z.steps[z.steps.length - 1].done && z.steps[z.steps.length - 1].by2 === 1 && z.future.kind === "x", "checking keeps unknown step fields, and a step this build doesn't know checks too");
  await a.click('#nac [data-nac="dismiss"]', 150);
  check(arr(a, "Zebra Isopods").st === "off" && arr(a, "Zebra Isopods").future.kind === "x", "Dismiss keeps them");
  a.w.document.getElementById("toastact").click(); await tick(200);
  z = arr(a, "Zebra Isopods");
  check(z.st === "on" && z.future.kind === "x" && z.steps[0].extra === "keep" && a.$("#nac"), "Dismiss then Undo: back as it was");
  // a broken record never breaks the popup
  await write(a, "Zebra Isopods", { on: "2026-12-24", st: "on", steps: [null, 5] });
  check(a.$(".modal") && /Can't Show This One/.test(a.$("#nac").textContent) && /Care Card|Mixes Well With|Log/.test(a.$(".modal").textContent) && a.$("#logbtn"), "a broken checklist shows ⚠️ Can't Show This One, and the rest of the popup works");
  await write(a, "Zebra Isopods", "not a checklist");
  check(a.$(".modal") && !a.$("#nac") && a.$("#logbtn"), "a checklist that isn't one shows nothing");
  await write(a, "Zebra Isopods", { on: "bad", st: "on", steps: [{ k: "x", t: "Odd Step", day: "x", done: 7 }] });
  check(a.$("#nac") && /Odd Step/.test(a.$("#nac").textContent), "odd dates and days still draw the step");
  await a.click("#close", 60);
  // big text on a narrow phone (Chromium, 360 px wide, font scale 2.0 as text-size-adjust, like test522's chip audit):
  // nothing in the checklist spills out of it, every control stays a 48px target, long labels wrap, the box keeps its size
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) { console.log("ok - (big text check skipped: no Playwright)"); }
  if (chromium) {
    const os = require("os"), fs = require("fs"), path = require("path"), cp = require("child_process");
    const www = fs.mkdtempSync(path.join(os.tmpdir(), "leaf-nac-"));
    cp.spawnSync(process.execPath, [path.join(B.ROOT, "apps/isopod/scripts/build.js")], { cwd: B.ROOT, encoding: "utf8", env: { ...process.env, ISO_WWW: www, ISO_RELEASE: "" } });
    const br = await chromium.launch();
    try {
      const pg = await br.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      await pg.clock.setFixedTime(new Date("2026-12-24T10:00:00")); await pg.addInitScript(() => { window.__isoTapGuardMs = 0; });
      const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
      await pg.goto(`file://${www}/index.html`); await pg.waitForTimeout(1200);
      await pg.addStyleTag({ content: "html{-webkit-text-size-adjust:200%;text-size-adjust:200%}" }); await pg.waitForTimeout(200);
      const R = (sel) => pg.locator("isopod-room-card").locator(sel);
      await R("#addbtn").click(); await pg.waitForTimeout(250);
      await R("#newname").fill("Rubber Ducky"); await R("#newcount").fill("12");
      await R("#addgo").click(); await pg.waitForTimeout(700);
      await R('.iso-app [data-open="Rubber Ducky"]').first().click(); // (a tile, a row or a photo card: the shared kit's main list) await pg.waitForTimeout(500);
      const audit = () => pg.evaluate(() => {
        const nac = document.querySelector("isopod-room-card").shadowRoot.getElementById("nac"), bad = [];
        if (!nac) return ["no checklist"];
        const nr = nac.getBoundingClientRect();
        if (nr.right > innerWidth || nr.left < 0) bad.push("the card is wider than the screen");
        for (const el of nac.querySelectorAll("*")) {
          const r = el.getBoundingClientRect(); if (!r.width) continue;
          if (r.right > nr.right + 0.5 || r.left < nr.left - 0.5) bad.push(`${el.className || el.tagName} spills out`);
          if (el.matches("button") && (r.height < 48 || r.width < 48)) bad.push(`${el.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
          if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth) bad.push(`${el.className} cut off`);
        }
        const bx = nac.querySelector(".nacbox"); if (bx && bx.getBoundingClientRect().width < 26) bad.push("the check box shrank");
        return [parseFloat(getComputedStyle(nac).fontSize), ...bad];
      });
      const [fs1, ...b1] = await audit();
      await R('[data-nac="start"]').click(); await pg.waitForTimeout(400);
      await R(".nacrow").nth(0).click(); await pg.waitForTimeout(300);
      const [, ...b2] = await audit();
      const lines = await pg.evaluate(() => { const t = document.querySelector("isopod-room-card").shadowRoot.querySelector(".nacrow .nact"), r = t.getBoundingClientRect(); return Math.round(r.height / parseFloat(getComputedStyle(t).lineHeight || 20)); });
      check(fs1 >= 30 && !b1.length && !b2.length && !errs.length, `360 px at font scale 2.0: the offer and the steps fit, 48px targets (${[fs1, ...b1, ...b2, ...errs].join("; ")})`);
      check(lines >= 2, `a long step label wraps instead of being cut (${lines} lines)`);
    } finally { await br.close(); fs.rmSync(www, { recursive: true, force: true }); }
  }
  done("test1369");
})().catch((e) => { console.log("FAIL -", e.stack || e); process.exit(1); });
