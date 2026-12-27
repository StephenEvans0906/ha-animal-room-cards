// Redesign B (test522), in Chromium: Tanks puts photo tanks first and sorts them. With the shared app kit (round B) every
// tank is a big card in Photo Cards (where Tanks opens once a tank has a photo) or a row in List (where it opens with no
// photos at all); either way the tanks with a photo come first. Sort Tanks (⋮) offers Photos First (default), Name A–Z, Next Due First, Biggest First,
// Newest First and Custom Order (Move Up / Move Down, kept on this phone), each with a toast, and every one keeps the
// split. A row opens its tank; a row's Add Photo opens the photo picker for that tank, not the tank.
// - Equipment saved with lower-case names is renamed once on start (Title Case, acronyms such as CO2 / HOB in capitals).
// - Chips at font scale 2.0 (test/chip-audit.js; 1.3 runs in test523).
const assert = require("assert");
let S, chromium;
try { ({ chromium } = require("playwright")); S = require("../scripts/store-shots.js"); } catch (e) { console.log("test522 skipped: no Playwright"); process.exit(0); }
const PHOTO_TANKS = ["Guppy Tank", "Cory Tank"];
(async () => {
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  try {
    const h = await S.openApp({ newContext: (o) => b.newContext({ ...o, viewport: { width: 412, height: 900 }, deviceScaleFactor: 1 }) }, url, { photos: false });
    const p = h.page;
    const R = (sel) => p.locator("fish-room-card").locator(sel);
    await p.click("#nav_tanks"); await h.wait(500);
    // with no photos: only rows, no label
    let v = await p.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; return { cards: R.querySelectorAll(".tcards .tc").length, rows: R.querySelectorAll(".trows .tr").length, head: !!R.querySelector(".trhead") }; });
    assert.deepStrictEqual(v, { cards: 0, rows: 6, head: false }, "no photos: only compact rows");
    // two tanks get a photo
    await p.evaluate(async (names) => {
      const c = document.querySelector("fish-room-card"), P = window.ARC.photos;
      const cv = document.createElement("canvas"); cv.width = 160; cv.height = 100; const g = cv.getContext("2d"); g.fillStyle = "#3a7"; g.fillRect(0, 0, 160, 100);
      for (const t of c._model().tanks.filter((x) => names.includes(x.name))) await P.add(P.tankKey(t.id), cv.toDataURL("image/jpeg", 0.8));
      P.rev = (P.rev || 0) + 1; c._render();
    }, PHOTO_TANKS);
    await h.wait(800);
    // (the photo tanks are "cards" and the rest "rows" here: in Photo Cards all are cards, the photo ones first)
    const look = () => p.evaluate((photo) => { const R = document.querySelector("fish-room-card").shadowRoot, nm = (e) => e.getAttribute("aria-label").split(",")[0];
      const all = [...R.querySelectorAll(".tcards .tc, .trows .tr")].map(nm), first = all.findIndex((n) => !photo.includes(n));
      return { cards: all.filter((n) => photo.includes(n)), rows: all.filter((n) => !photo.includes(n)), head: first < 0 || all.slice(first).every((n) => !photo.includes(n)) ? "Photo Tanks First" : "Mixed", view: R.querySelector(".tcards .tc") ? "cards" : "list" }; }, PHOTO_TANKS);
    const want = (mode) => p.evaluate(([mode, photo]) => {
      const c = document.querySelector("fish-room-card"), A = window.ARC.APP;
      const live = c._model().tanks.filter((x) => !x.archived && !x.planned && !x.broken && !/^Sample: /.test(x.name));
      const L = A.sortTanks(live, { mode, order: A.sortPref().order }).map((t) => t.name);
      return { cards: L.filter((n) => photo.includes(n)), rows: L.filter((n) => !photo.includes(n)) };
    }, [mode, PHOTO_TANKS]);
    v = await look();
    assert.deepStrictEqual(v.cards, ["Cory Tank", "Guppy Tank"], "Photos First: the photo tanks as cards, A–Z");
    assert.deepStrictEqual(v.rows, [...v.rows].sort((a, c) => a.localeCompare(c)), "then the rest A–Z");
    assert.strictEqual(v.rows.length, 4); assert.strictEqual(v.head, "Photo Tanks First"); assert.strictEqual(v.view, "cards", "a tank with a photo: Photo Cards");
    const toast = () => p.evaluate(() => (document.getElementById("toast") || {}).textContent || "");
    const sortBy = async (k) => {
      await R("#appmenu").click(); await h.wait(200);
      await R("#sortopen").click(); await h.wait(300);
      assert.ok(await R("#sortov").count(), "the Sort Tanks sheet opens");
      await R(`[data-sort="${k}"]`).click(); await h.wait(300);
      const t = await toast();
      await p.keyboard.press("Escape"); await h.wait(300);
      assert.strictEqual(await R("#sortov").count(), 0, "Escape closes the sheet");
      return t;
    };
    // a sort that changes the order on this data
    const sorted = {};
    for (const [k, msg] of [["due", "Sorted By Next Due"], ["size", "Sorted By Size"], ["new", "Sorted By Newest"], ["name", "Sorted By Name"], ["photos", "Sorted: Photos First"]]) {
      const t = await sortBy(k);
      assert.ok(t.includes(msg), `${k}: the toast says ${msg} (${t})`);
      const got = await look(), exp = await want(k);
      assert.deepStrictEqual(got.cards, exp.cards, `${k}: the cards in order`);
      assert.deepStrictEqual(got.rows, exp.rows, `${k}: the rows in order, still split from the cards`);
      sorted[k] = got;
    }
    assert.notDeepStrictEqual(sorted.due.rows, sorted.name.rows, "Next Due First really reorders");
    // Custom Order: starts from the order shown, Move Up / Move Down, kept on this phone, read again when Tanks draws
    await R("#appmenu").click(); await h.wait(200); await R("#sortopen").click(); await h.wait(300);
    await R('[data-sort="custom"]').click(); await h.wait(300);
    const before = await p.evaluate(() => [...document.querySelector("fish-room-card").shadowRoot.querySelectorAll("[data-cuid] .con")].map((e) => e.textContent));
    assert.strictEqual(before.length, 6, "Custom Order lists every tank");
    await R(`[data-cuid]:nth-child(3) [data-cmove="-1"]`).click(); await h.wait(300);
    assert.ok((await toast()).includes(`Moved ${before[2]} Up`), "a move says so");
    const after = await p.evaluate(() => [...document.querySelector("fish-room-card").shadowRoot.querySelectorAll("[data-cuid] .con")].map((e) => e.textContent));
    assert.deepStrictEqual(after, [before[0], before[2], before[1], ...before.slice(3)], "Move Up swaps with the one above");
    await p.keyboard.press("Escape"); await h.wait(300);
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("fishroom/pref.tankSort")));
    assert.strictEqual(saved.mode, "custom"); assert.strictEqual(saved.order.length, 6);
    await p.evaluate(() => { const c = document.querySelector("fish-room-card"); c._render(); });
    v = await look();
    assert.deepStrictEqual([...v.cards, ...v.rows].sort(), [...after].sort());
    assert.deepStrictEqual(v.cards, after.filter((n) => PHOTO_TANKS.includes(n)), "Custom: the cards in the custom order");
    assert.deepStrictEqual(v.rows, after.filter((n) => !PHOTO_TANKS.includes(n)), "Custom: the rows in the custom order");
    // a row opens its tank; its Add Photo opens the picker for that tank (not the tank) (List)
    await R('[data-kview="list"]').click(); await h.wait(400);
    const r = await p.evaluate(() => {
      const c = document.querySelector("fish-room-card"), R = c.shadowRoot, row = R.querySelector(".trows .trw.hasadd"), uid = row.querySelector(".tr").dataset.open;
      const t = c._model().tanks.find((x) => x.uid === uid), P = window.ARC.photos; let key = null; const pick = c._phPick; c._phPick = (k) => { key = k; };
      const add = row.querySelector(".addmini"); const label = add.getAttribute("aria-label"); add.click();
      const opened = c._state.open; c._phPick = pick;
      const box = add.getBoundingClientRect();
      return { key, want: P.tankKey(t.id), label, name: t.name, opened, w: box.width, uid };
    });
    assert.strictEqual(r.key, r.want, "Add Photo on a row opens the picker for that tank");
    assert.ok(!r.opened, "and doesn't open the tank");
    assert.strictEqual(r.label, `Add Photo For ${r.name}`);
    await R(`.tr[data-open="${r.uid}"]`).click(); await h.wait(500);
    assert.strictEqual(await p.evaluate(() => document.querySelector("fish-room-card")._state.open), r.uid, "a row opens its tank");
    // equipment saved before names were Title Cased: renamed once on start ("sponge filter" → "Sponge Filter", acronyms in
    // capitals, "HOB Filter" kept), its Filter Clean entry following
    const gt = await p.evaluate(async () => {
      const c = document.querySelector("fish-room-card"), call = (service, data) => c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
      c._gearTitled = true; // (held back while the old names are written)
      await call("fish_tank_update", { add: true, tank: "Old Names", changes: { group: "Fish", volume: 20, volumeUnit: "gal", equipmentList: [{ name: "sponge filter", kind: "sponge", every: 30 }, { name: "co2 diffuser", kind: "co2", every: 60 }, { name: "HOB Filter", kind: "hob", every: 30 }] } });
      const raw0 = c._items("todo.fish_tanks").map((it) => ({ n: it.summary, d: JSON.parse(it.description) })).find((x) => x.n === "Old Names");
      await call("fish_tank_update", { tank: raw0.d.id, changes: { equipmentList: raw0.d.equipmentList.map((g) => ({ ...g })) } }); // (as saved by an older build: no renaming on the way in)
      await call("fish_log", { tank: "Old Names", type: "filter", what: "sponge filter", extra: { act: "Cleaned" } });
      const before = c._items("todo.fish_tanks").map((it) => ({ n: it.summary, d: JSON.parse(it.description) })).find((x) => x.n === "Old Names").d.equipmentList.map((g) => g.name);
      c._gearTitled = false; await window.ARC.APP.gearTitleOnce(c);
      const after = c._items("todo.fish_tanks").map((it) => ({ n: it.summary, d: JSON.parse(it.description) })).find((x) => x.n === "Old Names").d.equipmentList.map((g) => g.name);
      const log = c._items("todo.fish_log").map((it) => JSON.parse(it.description || "{}")).filter((e) => e.type === "filter").map((e) => e.what);
      return { before, after, log };
    });
    assert.deepStrictEqual(gt.before, ["sponge filter", "co2 diffuser", "HOB Filter"], "the old names are in place first: " + JSON.stringify(gt));
    assert.deepStrictEqual(gt.after, ["Sponge Filter", "CO2 Diffuser", "HOB Filter"], JSON.stringify(gt));
    assert.ok(gt.log.includes("Sponge Filter") && !gt.log.includes("sponge filter"), `its Filter Clean entry follows: ${JSON.stringify(gt)}`);
    // chips at 360 wide with the phone's text 2× (test/chip-audit.js): each sized to its text, none overlapping or cut
    const chips = await require("./chip-audit.js").audit(S, b, url, 2);
    assert.deepStrictEqual(chips, [], "chips at font scale 2:\n" + chips.join("\n"));
    console.log("test522 ok");
  } finally { await b.close(); srv.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
