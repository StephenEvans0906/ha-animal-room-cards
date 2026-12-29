// House map on the wall page (HouseMap in cards/scene-cards.js): layers mixed by real lights, tap areas, the part that changes, and what happens without pictures. Sample names only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const quiet = (e) => ({ action: "perform", service: "light.toggle", data: { entity_id: e }, quiet: true });
const make = async (broken) => {
  const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true }).window;
  // a 4 x 2 house: every pixel of a layer has the same value, given by its file name
  const level = { "/base0.jpg": 40, "/base1.jpg": 60, "/den.jpg": 200, "/loft.jpg": 150, "/gone.jpg": 5 }, drawn = [], signed = [];
  w.ImageData = class { constructor(d, a, b) { this.data = d; this.width = a; this.height = b; } };
  w.HTMLCanvasElement.prototype.getContext = function () { const cv = this; return { drawImage: (img) => { cv._v = level[String(img._p || "").replace(/^.*\//, "/")]; }, getImageData: (x, y, a, b) => ({ data: new Uint8ClampedArray(a * b * 4).fill(cv._v) }), putImageData: (d, x, y) => drawn.push({ d, x, y }) }; };
  w.Image = class { set src(p) { this._p = p; setTimeout(() => (broken ? this.onerror() : this.onload()), 1); } };
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  const calls = [], c = w.document.createElement("wall-home-card"), all = [0, 0, 4, 2];
  c.setConfig({
    templates: { go: "a", away: "b" }, hero: {}, sections: [],
    sheets: { robot: { title: "Robot", line_t: "go", items: [], plan: { on_map: true, view: [0, 0, 4, 2], go_t: "go", service: "script.rooms", all: { name: "Everything", tap: { action: "perform", service: "script.all", data: {} } }, rooms: [{ name: "Den", clean: "Den", at: [1, 1], points: [[0, 0], [2, 0], [2, 2]], map: { points: [[0, 0], [2, 0], [2, 1]], at: [1, 1], text: ["DEN"] } }] } } },
    wall: {
      map: { dir: "/media/local/x", size: [4, 2], away_t: "away", awayAt: [2, 0, 2, 2], words: [{ text: ["Hall"], at: [3, 1] }], outside: ["shed"], layers: [{ file: "base0.jpg", at: all, max: 1, base: 0 }, { file: "base1.jpg", at: all, max: 1, base: 1 }, { file: "den.jpg", at: [0, 0, 2, 2], max: 2, lamp: "den" }, { file: "loft.jpg", at: all, max: 1, lamp: "loft" }], away: [{ file: "gone.jpg", at: [2, 0, 2, 2], max: 1, base: 0 }] },
      go: [{ name: "All Dark", icon: "mdi:off", tap: quiet("light.den") }],
      modes: [{ name: "Lights", icon: "mdi:a", items: [
        { name: "Den <b>", entity: "light.den", lamp: "den", at: [1, 1], area: [[0, 0], [2, 0], [2, 2]], tap: quiet("light.den"), hold: { action: "sheet", light: "light.den", name: "Den" } },
        { name: "Loft", entity: "light.loft", lamp: "loft", at: [3, 1], spot: [3, 1, 1], tap: quiet("light.loft") }, { name: "Shed", entity: "light.shed", lamp: "shed", at: [3, 2], spot: [3, 2], tap: quiet("light.shed") }, { name: "Extra", entity: "light.extra", tap: quiet("light.extra") }] },
      { name: "Vacuum", icon: "mdi:b", sheet: "robot" }],
    },
  });
  w.document.body.appendChild(c);
  const st = { "light.den": { state: "off", attributes: {} }, "light.loft": { state: "off", attributes: {} }, "light.shed": { state: "unavailable", attributes: {} }, "light.extra": { state: "on", attributes: {} } };
  const t = { go: "True", away: "False" };
  const put = async (x = {}, y = {}) => { Object.assign(st, x); Object.assign(t, y); c.hass = { user: { id: "u" }, states: { ...st }, callService: (...a) => { calls.push(a.slice(0, 3)); return Promise.resolve(); }, callWS: (m) => { signed.push(m); return Promise.resolve({ path: m.path }); }, connection: { subscribeMessage: () => Promise.resolve(() => {}) } }; c._tplValues = { ...(c._tplValues || {}), ...t }; if (c._tv) c._tv = (k) => t[k] ?? ""; c._requestRender(true); await tick(260); };
  await put();
  for (let i = 0; i < 40 && c._map.busy; i++) await tick(20);
  await tick();
  const $ = (x) => c.shadowRoot.querySelector(x), $$ = (x) => [...c.shadowRoot.querySelectorAll(x)], fire = (el, n) => el.dispatchEvent(new w.Event(n, { bubbles: true, composed: true })), click = (el) => { for (const n of ["pointerdown", "pointerup", "click"]) fire(el, n); };
  return { w, c, $, $$, click, fire, put, calls, drawn, signed };
};
(async () => {
  const { w, c, $, $$, click, fire, put, calls, drawn, signed } = await make(false);
  assert.strictEqual(signed.length, 5); assert.ok(signed.every((m) => m.type === "auth/sign_path" && m.path.startsWith("/media/local/x/")), "every picture is asked for with a sign-in");
  assert.ok($(".hm canvas")); assert.ok(!$(".lt")); assert.strictEqual($$(".hm .rp").length, 3); assert.strictEqual($$(".ex div").length, 1); assert.ok($(".ex .lit")); assert.match($("svg").textContent, /Hall.*Den <b>/); assert.match($("svg").textContent, /Offline/);
  const last = () => drawn[drawn.length - 1].d.data, px = (x, y = 0) => last()[(y * 4 + x) * 4], n0 = drawn.length, dark = px(0);
  assert.ok(dark > 0 && dark < 120); assert.strictEqual(px(3), dark);
  // a lamp lights its own part, more when brighter, and the change follows the real light
  await put({ "light.den": { state: "on", attributes: { brightness: 60 } } }); const dim = px(0), far = px(3); assert.ok(dim > dark && far < dim);
  assert.match($("svg").textContent, /24%/);
  await put({ "light.den": { state: "on", attributes: { brightness: 255 } } }); assert.ok(px(0) > dim);
  await put({ "light.den": { state: "on", attributes: { brightness: 255, color_mode: "hs", rgb_color: [0, 0, 255] } } }); assert.ok(last()[2] > last()[0] + 40, "a blue lamp looks blue");
  const n1 = drawn.length; await put({ "light.extra": { state: "off", attributes: {} } }); assert.strictEqual(drawn.length, n1, "nothing is drawn again when no lamp on the map changed"); assert.ok(n1 > n0);
  // switching one room leaves the others exactly as they were
  await put({ "light.loft": { state: "off", attributes: {} }, "light.shed": { state: "off", attributes: {} }, "light.den": { state: "off", attributes: {} } });
  await put({ "light.loft": { state: "on", attributes: {} } }); const other = px(3); await put({ "light.den": { state: "on", attributes: {} } }); assert.strictEqual(px(3), other, "the other room does not change"); await put({ "light.den": { state: "off", attributes: {} } }); assert.strictEqual(px(3), other);
  // bulbs reporting one after another: one drawing, and the picture never leaves the page
  const n2 = drawn.length; let gone = 0; const mo = new w.MutationObserver((l) => { for (const r of l) for (const x of r.removedNodes) if (x.localName === "canvas" || (x.querySelector && x.querySelector("canvas"))) gone++; }); mo.observe(c.shadowRoot, { childList: true, subtree: true });
  const poly = $(".hm polygon"); for (const b of [60, 120, 200, 255]) { put({ "light.den": { state: "on", attributes: { brightness: b } } }); await tick(30); } await tick(400);
  assert.strictEqual(drawn.length, n2 + 1, "one drawing for four reports"); assert.strictEqual(gone, 0, "the picture stays on the page"); assert.strictEqual($(".hm polygon"), poly, "a tap under way keeps its room"); mo.disconnect(); await put({ "light.loft": { state: "off", attributes: {} }, "light.shed": { state: "unavailable", attributes: {} } });
  // the part that changes
  await put({}, { away: "True" }); assert.strictEqual(drawn[drawn.length - 1].x, 2); assert.strictEqual(drawn[drawn.length - 1].d.width, 2); await put({}, { away: "False" }); assert.strictEqual(drawn[drawn.length - 1].x, 0);
  // twelve quick taps on a room, while the light changes underneath
  const canvas = $(".hm canvas"); for (let i = 0; i < 12; i++) { click($(".hm polygon")); if (i % 3 === 0) await put({ "light.den": { state: i % 2 ? "on" : "off", attributes: {} } }); }
  await tick(); assert.strictEqual(calls.length, 12); assert.ok(calls.every((x) => x[1] === "toggle" && x[2].entity_id === "light.den")); assert.strictEqual($(".hm canvas"), canvas, "the picture stays"); calls.length = 0;
  click($$(".hm circle")[0]); click($(".ex div")); await tick(); assert.deepStrictEqual(calls.map((x) => x[2].entity_id), ["light.loft", "light.extra"]); calls.length = 0;
  // the vacuum uses the same picture
  const fit = $(".hm"), big = $(".go").textContent; click($$(".tab")[1]); await tick(); assert.strictEqual($(".hm"), fit, "the picture is the same one, in the same place"); assert.ok($(".box > .hm canvas")); assert.ok(!$(".pl")); assert.ok(!$(".spot .vac"));
  assert.ok($(".go.vac .sl")); assert.doesNotMatch($(".go").textContent, /All Dark/); click($(".hm .rp")); await tick(); assert.ok($(".hm .rp.on")); assert.match($(".go .so.on").textContent, /Clean Den/); assert.strictEqual(calls.length, 0);
  click($(".go .so.on")); await tick(); assert.strictEqual(calls.length, 1); assert.strictEqual(calls[0][2].room, "Den"); click($$(".tab")[0]); await tick(); assert.strictEqual($(".hm"), fit); assert.strictEqual($(".go").textContent, big); assert.match(big, /All Dark/); assert.ok(!$(".go.vac")); calls.length = 0;
  // without labels: names only on a chosen room and an offline lamp; every room can still be tapped and has its name for screen readers
  c._config.wall.map.labels = false; await put(); assert.strictEqual($(".hm svg").textContent.replace(/\s/g, ""), "ShedOffline"); assert.strictEqual($$(".hm .rp").length, 3); assert.match($(".hm .rp").getAttribute("aria-label"), /Den/);
  click($$(".tab")[1]); await tick(); assert.strictEqual($(".hm svg").textContent, ""); click($(".hm .rp")); await tick(); assert.strictEqual($(".hm svg").textContent, "DEN"); click($(".hm .rp")); click($$(".tab")[0]); c._config.wall.map.labels = true; await put(); assert.match($(".hm svg").textContent, /Hall/); calls.length = 0;
  // holding a room opens its level
  fire($(".hm polygon"), "pointerdown"); await tick(700); fire($(".hm polygon"), "click"); await tick(); assert.ok($(".sheet")); assert.strictEqual(calls.length, 0);
  // the held room is drawn again before the finger lifts: still not a tap; the next real tap works
  c._closeSheet(); await tick(); const held = $(".hm polygon"); fire(held, "pointerdown"); await tick(700); const twin = held.cloneNode(true); held.replaceWith(twin); fire(twin, "click"); await tick(); assert.ok($(".sheet")); assert.strictEqual(calls.length, 0, "the light is left alone");
  c._closeSheet(); await tick(); fire(twin, "pointerdown"); fire(twin, "pointerup"); fire(twin, "click"); await tick(); assert.strictEqual(calls.length, 1); calls.length = 0;
  // no pictures: the plain tiles and the drawn plan
  const b = await make(true); assert.strictEqual(b.$$(".lt").length, 4); assert.ok(!b.$(".hm")); b.click(b.$(".lt")); await tick(); assert.strictEqual(b.calls.length, 1); b.click(b.$$(".tab")[1]); await tick(); assert.ok(b.$(".pl"));
  console.log("test1603 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
