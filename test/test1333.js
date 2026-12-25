// test1333: Leaflitter's colony page has the Photo Timeline (app layout only): the colony's photos newest first with date
// and Colony Age (from its Added date), the viewer (Set As Cover, Delete with Undo), Before & After with "Made With
// Leaflitter" on the share image (the phone's Share plugin), Android Back closes the viewer first; the app keeps every
// photo; the dashboard card (no app layout) draws no timeline.
const assert = require("assert");
const { boot, tick, read } = require("./iso-boot.js");
const { fakeIDB, photo } = require("./photo-rig.js");

(async () => {
  const a = await boot();
  const w = a.w;
  // IndexedDB and the timeline (iso-boot's script list predates it: loaded as the app's index.html does, after the card)
  assert.ok(/lib\/phototimeline\.js/.test(read("apps/isopod/src/index.html")), "Leaflitter's index.html loads the timeline");
  assert.ok(/"cards\/phototimeline\.js": "lib\/phototimeline\.js"/.test(read("apps/isopod/scripts/build.js")), "and its build copies it");
  w.indexedDB = fakeIDB(); if (w.ARC.photos._reset) w.ARC.photos._reset();
  w.eval(read("cards/phototimeline.js"));
  assert.ok(w.ARC.photos.keepAll, "every photo kept");
  await w.IsoApp.samples(); await tick(300);
  const c = a.card, P = w.ARC.photos;
  const rec = a.lists().tanks.find((x) => x.summary === "Dairy Cow");
  const key = c._binKey(rec);
  assert.ok(/^tank:iso-/.test(key), key);
  const D = (s) => new w.Date(`${s}T12:00:00`).getTime();
  const added = JSON.parse(rec.description).added;
  await P.restore([{ key, at: D("2027-01-01"), data: photo(1) }, { key, at: D("2027-03-15"), data: photo(2) }, { key, at: D("2027-07-02"), data: photo(3) }]);
  await a.click(a.$('[data-open="Dairy Cow"]'), 300);
  assert.strictEqual(c._state.open, "Dairy Cow");
  assert.ok(a.$(".ptl[data-ptl]"), "the colony page has the timeline");
  assert.ok(/Photo Timeline/.test(c.shadowRoot.textContent));
  await tick(200);
  let tiles = a.$$(".ptl-it");
  assert.strictEqual(tiles.length, 3);
  assert.deepStrictEqual(tiles.map((x) => x.querySelector(".ptl-m b").textContent), ["Jul 2, 2027", "Mar 15, 2027", "Jan 1, 2027"], "newest first");
  assert.ok(/Colony Age 6 Mo/.test(tiles[0].textContent), `colony age from Added ${added}: ${tiles[0].textContent}`);
  // viewer + cover
  await a.click(tiles[2], 120);
  const v = () => c.shadowRoot.querySelector(".ptlv");
  assert.ok(v() && v().querySelector(".vi img").getAttribute("src") === photo(1));
  await a.click(v().querySelector('[data-v="cover"]'), 200);
  assert.ok(/Cover Photo Set/.test(a.toast()), a.toast());
  assert.strictEqual(P.cover(await P.list(key)).data, photo(1));
  // delete with Undo
  let last = null; c.addEventListener("hass-notification", (e) => { if (e.detail && e.detail.action) last = e.detail.action; });
  await a.click(v().querySelector('[data-v="del"]')); await a.click(v().querySelector('[data-v="del"]'), 200);
  assert.strictEqual((await P.list(key)).length, 2);
  assert.ok(/Photo Deleted/.test(a.toast()) && last, "toast with Undo");
  await last.action(); await tick(200);
  assert.strictEqual((await P.list(key)).length, 3, "Undo puts it back");
  // Back closes the viewer, the colony stays open
  await a.back();
  assert.ok(!v(), "Back closes the viewer");
  assert.strictEqual(c._state.open, "Dairy Cow", "the colony stays open");
  // Before & After + Share through the phone's Share plugin
  await a.click(a.$("[data-ptl-ba]"));
  await a.click(a.$$(".ptl-it")[0]); await a.click(a.$$(".ptl-it")[2]);
  await a.click(a.$("[data-ptl-cmp]"), 120);
  assert.ok(v() && /6 Months Apart/.test(v().querySelector(".apart").textContent), v() && v().textContent);
  w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (o, p) => (p === "measureText" ? () => ({ width: 10 }) : (typeof o[p] !== "undefined" ? o[p] : () => {})), set: (o, p, val) => { o[p] = val; return true; } });
  w.HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,iVBORw0KGgo=";
  w.Image = class { constructor() { this.naturalWidth = 600; this.naturalHeight = 800; } set src(x) { setTimeout(() => this.onload && this.onload(), 1); } };
  await a.click(v().querySelector('[data-v="share"]'), 300);
  const sh = a.shared.find((x) => x.name && /leaflitter-before-after-.*\.png$/.test(x.name));
  assert.ok(sh && sh.data === "iVBORw0KGgo=", "the PNG goes to the share sheet");
  assert.ok(/✅ Shared/.test(a.toast()), a.toast());
  const L = w.ARC.photoTL.layout({ name: "Dairy Cow", brand: "Leaflitter", apart: "6 Months Apart", a: { w: 1, h: 1 }, b: { w: 1, h: 1 } });
  assert.ok(L.items.some((x) => x.s === "Made With Leaflitter"), "Leaflitter branding");
  console.log("test1333 part 1 ok");
  // the dashboard card (no app layout): no timeline
  const cfg = c._config; c._config = { ...cfg, layout: undefined };
  assert.strictEqual(c._ptlHtml(key, "Dairy Cow", {}), "", "no app layout: nothing drawn");
  c._config = cfg;
  console.log("test1333 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
