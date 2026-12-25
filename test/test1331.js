// test1331: Siphon's Photos tab (Photo Timeline, app layout): a tank's existing photo is in the timeline as its cover (no
// migration needed: the photos were always kept one record each), photos newest first with date and Tank Age, the viewer
// shows the photo whole with Set As Cover (the tank page's photo follows, Undo), Caption (escaped, Undo) and Delete (tap
// twice, Undo puts it back), Before & After picks two and compares them (side by side and slider, "N Months Apart"),
// Share goes through ARC.sharePng with a toast. Rows with photos get their own group. Android Back closes the viewer.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
const { fakeIDB, photo } = require("./photo-rig.js");

(async () => {
  const h = await boot({ before: (w) => { w.indexedDB = fakeIDB(); }, extra: ["cards/phototimeline.js"] });
  await seed(h);
  const c = h.card(), P = h.w.ARC.photos, T = h.w.ARC.photoTL;
  assert.ok(T && P.keepAll, "the app loads the timeline and keeps every photo");
  const t = c._model().tanks.find((x) => x.name === "Black Rose"), k = P.tankKey(t.id);
  // an existing photo from before this version (an older build kept one)
  const D = (s) => new h.w.Date(`${s}T12:00:00`).getTime();
  const add = async (data, when) => { const at = await P.add(k, data); const l = await P.list(k); const x = l.find((y) => y.at === at); await P.removeMany([x.id]); await P.restore([{ key: k, at: when, data }]); };
  await add(photo(1), D("2025-04-01"));
  P.rev = (P.rev || 0) + 1;
  await h.tap(`[data-open="${t.uid}"]`) .catch(async () => { c._state.open = t.uid; await h.render(); });
  if (!h.R("#ov .tpage")) { c._state.open = t.uid; await h.render(); }
  assert.ok(h.R("#tt-photos"), "the tank page has a Photos tab");
  await h.tap("#tt-photos", 200);
  assert.strictEqual(h.R("#tt-photos").getAttribute("aria-selected"), "true");
  let tiles = h.RA("#tp-photos .ptl-it");
  assert.strictEqual(tiles.length, 1, "the existing photo is in the timeline");
  assert.ok(h.R("#tp-photos .ptl-badge") && /Cover/.test(h.R("#tp-photos .ptl-badge").textContent), "and is the cover");
  assert.ok(/Apr 1, 2025/.test(tiles[0].textContent) && /Tank Age 2 Wk|Tank Age 17 Days/.test(tiles[0].textContent), `date and age (${h.sq(tiles[0].textContent)})`);
  assert.ok(h.R('#tp-photos .phbtn[data-photo]'), "Add Photo is there (the app's own picker)");
  // it opens the camera helper's Take Photo / Choose From Photos sheet, like every other Add Photo
  await h.tap('#tp-photos .phbtn[data-photo]');
  assert.ok(h.R("#phsrccam") && h.R("#phsrclib"), "the Photos tab's Add Photo opens Take Photo / Choose From Photos");
  await h.tap("#phsrcx");
  assert.ok(!h.R("#phsrccam") || !h.R("#phsrccam").isConnected, "Cancel closes it");
  assert.ok(!h.R("#tp-photos [data-ptl-ba]"), "Before & After needs two photos");
  // more photos (as the picker adds them: the newest becomes the cover, the old ones stay)
  for (const [i, d] of [[2, "2025-09-15"], [3, "2026-06-20"]]) { await P.restore([{ key: k, at: D(d), data: photo(i) }]); }
  await P.restore([{ key: P.rowKey(t.id, c._phRid(t, t.livestock[0])), at: D("2026-11-02"), data: photo(9) }]);
  P.rev++; await h.render(); await h.tick(200);
  tiles = h.RA('#tp-photos [data-ptl-g] .ptl-it');
  const dates = tiles.map((x) => x.querySelector(".ptl-m b").textContent);
  assert.deepStrictEqual(dates.slice(0, 3), ["Jun 20, 2026", "Sep 15, 2025", "Apr 1, 2025"], "newest first");
  assert.ok(/Tank Age 1 Yr 3 Mo/.test(tiles[0].textContent), "age at that date");
  const groups = h.RA("#tp-photos [data-ptl-g]");
  assert.strictEqual(groups.length, 2, "the tank, then the livestock row that has a photo (rows without photos are left out)");
  assert.ok(/Ember Tetras/.test(groups[1].textContent));
  // the viewer: whole photo, Set As Cover
  await h.tap(tiles[2], 120);
  const v = () => h.R(".ptlv");
  assert.ok(v(), "the viewer opens");
  const img = v().querySelector(".vi img");
  assert.strictEqual(img.getAttribute("src"), photo(1), "the full photo");
  assert.ok(/object-fit: contain/.test(T.CSS.match(/\.ptlv \.vi > img[^}]*/)[0]), "drawn whole (contain), never cropped");
  await h.tap(v().querySelector('[data-v="cover"]'), 200);
  assert.ok(/Cover Photo Set/.test(h.toast()), h.toast());
  let l = await P.list(k);
  assert.strictEqual(P.cover(l).data, photo(1), "the old photo is the cover now");
  assert.strictEqual(c._phNewest[k] && c._phNewest[k].data, photo(1), "the tank page shows the cover");
  assert.ok(/Cover Photo/.test(v().querySelector('[data-v="cover"]').textContent) && v().querySelector('[data-v="cover"]').disabled);
  // Undo of the cover
  // caption with HTML
  await h.tap(v().querySelector('[data-v="cap"]'));
  const inp = v().querySelector("#ptlcap"); inp.value = "<img src=x onerror=alert(1)> First Week"; inp.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  await h.tap(v().querySelector('[data-v="capsave"]'), 200);
  assert.ok(/Caption Saved/.test(h.toast()), h.toast());
  assert.ok(!v().querySelector(".cap img") && /First Week/.test(v().querySelector(".cap").textContent), "caption shown as text");
  assert.ok(!h.R("#tp-photos .ptl-m img") && /First Week/.test(h.R("#tp-photos").textContent), "and in the grid, as text");
  // swipe / next
  await h.tap(v().querySelector('[data-v="prev"]'));
  assert.strictEqual(v().querySelector(".vi img").getAttribute("src"), photo(2), "‹ goes to the newer photo");
  // delete: tap twice, then Undo
  await h.tap(v().querySelector('[data-v="del"]'));
  assert.ok(/Tap Again/.test(v().querySelector('[data-v="del"]').textContent));
  await h.tap(v().querySelector('[data-v="del"]'), 200);
  assert.ok(/Photo Deleted/.test(h.toast()), h.toast());
  assert.strictEqual((await P.list(k)).length, 2, "deleted");
  // the toast's Undo (app.js keeps the action on the toast)
  console.log("test1331 part 1 ok");
  // Undo: run the last toast action the card dispatched
  let last = null; c.addEventListener("hass-notification", (e) => { if (e.detail && e.detail.action) last = e.detail.action; });
  await h.tap(v().querySelector('[data-v="del"]'));
  await h.tap(v().querySelector('[data-v="del"]'), 200);
  assert.strictEqual((await P.list(k)).length, 1);
  assert.ok(last, "the delete toast has Undo");
  await last.action(); await h.tick(200);
  l = await P.list(k);
  assert.strictEqual(l.length, 2, "Undo puts the photo back");
  assert.ok(/Photo Put Back/.test(h.toast()), h.toast());
  // Android Back closes the viewer, not the tank page
  assert.ok(v(), "viewer still open");
  await h.back();
  assert.ok(!v(), "Back closes the viewer");
  assert.ok(h.R("#ov .tpage"), "the tank page stays");
  console.log("test1331 part 2 ok");
  // Before & After
  await P.restore([{ key: k, at: D("2026-12-10"), data: photo(5) }]); P.rev++; await h.render(); await h.tick(200);
  await h.tap('#tp-photos [data-ptl-ba]');
  assert.ok(/Pick 2 photos/.test(h.R("#tp-photos .ptl-tip").textContent));
  assert.ok(h.R("#tp-photos [data-ptl-cmp]").disabled, "Compare waits for two picks");
  tiles = h.RA('#tp-photos [data-ptl-g] .ptl-it');
  await h.tap(tiles[0]); await h.tap(h.RA('#tp-photos [data-ptl-g] .ptl-it')[tiles.length - 1 > 2 ? 2 : 1]);
  assert.strictEqual(h.RA('#tp-photos .ptl-it[aria-pressed="true"]').length, 2, "two picked");
  await h.tap('#tp-photos [data-ptl-cmp]', 120);
  assert.ok(v() && /Before & After/.test(v().textContent), "the comparison opens");
  const sides = v().querySelectorAll(".cmp .side img");
  assert.strictEqual(sides.length, 2);
  assert.ok(/Before/.test(v().querySelectorAll(".cmp .lb")[0].textContent) && /After/.test(v().querySelectorAll(".cmp .lb")[1].textContent));
  assert.ok(/Months? Apart|Yr .*Apart/.test(v().querySelector(".apart").textContent), v().querySelector(".apart").textContent);
  await h.tap(v().querySelector('[data-v="slider"]'));
  assert.ok(v().querySelector(".sl input[type=range]") && v().querySelectorAll(".sl .box img").length === 2, "the slider view: both photos");
  // Share: ARC.sharePng gets a PNG (canvas is stubbed in jsdom)
  let sent = null; h.w.ARC.sharePng = async (o) => { sent = o; return `Shared ${o.title}`; };
  h.w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (o, p) => (p === "measureText" ? () => ({ width: 10 }) : (typeof o[p] !== "undefined" ? o[p] : () => {})), set: (o, p, val) => { o[p] = val; return true; } });
  h.w.HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,iVBORw0KGgo=";
  const RI = h.w.Image; h.w.Image = class { constructor() { this.naturalWidth = 800; this.naturalHeight = 600; } set src(v) { setTimeout(() => this.onload && this.onload(), 1); } };
  await h.tap(v().querySelector('[data-v="share"]'), 300);
  h.w.Image = RI;
  assert.ok(sent && sent.base64 === "iVBORw0KGgo=" && /^siphon-before-after-\d{4}-\d\d-\d\d\.png$/.test(sent.name), JSON.stringify(sent && { name: sent.name }));
  assert.ok(/Black Rose/.test(sent.title));
  assert.ok(/✅ Shared/.test(h.toast()), h.toast());
  await h.back();
  assert.ok(!v(), "Back closes the comparison");
  console.log("test1331 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
