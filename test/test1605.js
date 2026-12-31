// Cameras on the wall page's house map: icons, glow, the live view window, waking up, pausing, not answering, closing. Sample names only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom"), tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true }).window;
  w.ImageData = class { constructor(d, a, b) { if (b === undefined) { b = a; a = d; d = new Uint8ClampedArray(a * b * 4); } this.data = d; this.width = a; this.height = b; } };
  w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {}, getImageData: (x, y, a, b) => ({ data: new Uint8ClampedArray(a * b * 4).fill(90) }), putImageData() {} });
  w.Image = class { set src(p) { setTimeout(() => this.onload(), 1); } };
  const films = []; let airs = false; w.loadCardHelpers = async () => ({ createCardElement: (c) => { const e = w.document.createElement("div"); e.className = "film-card"; e.setConfig = () => {}; e.cfg = c; const video = w.document.createElement("video"); Object.defineProperty(video, "readyState", { get: () => (airs ? 4 : 0) }); e.attachShadow({ mode: "open" }).append(video); films.push(e); return e; } });
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  let skew = 0; const now = w.Date.now.bind(w.Date); w.Date.now = () => now() + skew;
  const calls = [], c = w.document.createElement("wall-home-card"), all = [0, 0, 4, 2], cam = (n, at) => ({ name: n, entity: `camera.${n.toLowerCase()}`, fallback: `image.${n.toLowerCase()}`, sees: `binary_sensor.${n.toLowerCase()}`, timer: `timer.${n.toLowerCase()}`, at });
  c.setConfig({ hero: {}, sections: [], wall: { map: { dir: "/media/local/x", size: [4, 2], cam_service: "script.look", cam_lead: 150, cams: [cam("Gate", [1, 1]), cam("Yard", [3, 1])], layers: [{ file: "a.jpg", at: all, max: 1, base: 0 }] }, modes: [{ name: "Lights", icon: "mdi:a", items: [{ name: "Den", entity: "light.den", area: [[0, 0], [4, 0], [4, 2]], tap: { action: "perform", service: "light.toggle", data: { entity_id: "light.den" }, quiet: true } }] }] } });
  w.document.body.appendChild(c);
  const at = new Date(Date.now() - 6e5).toISOString(), pic = (p) => ({ entity_picture: p }), st = { "light.den": { state: "off", attributes: {} } };
  for (const n of ["gate", "yard"]) Object.assign(st, { [`camera.${n}`]: { state: "idle", last_changed: new Date(Date.now() - 9e6).toISOString(), attributes: pic("/cam-" + n) }, [`image.${n}`]: { state: at, attributes: pic("/snap-" + n) }, [`binary_sensor.${n}`]: { state: "off", last_changed: at, attributes: {} }, [`timer.${n}`]: { state: "idle", attributes: {} } });
  let fail = false;
  const put = async (x = {}) => { for (const [k, v] of Object.entries(x)) st[k] = { ...st[k], ...v }; c.hass = { user: { id: "u" }, states: { ...st }, callService: (...a) => { calls.push([a[0], a[1], a[2].cam || a[2].entity_id, a[2].action]); return fail ? Promise.reject(new Error("no")) : Promise.resolve(); }, callWS: (m) => Promise.resolve({ path: m.path }), connection: { subscribeMessage: () => Promise.resolve(() => {}) } }; await tick(); };
  await put(); for (let i = 0; i < 40 && c._map.busy; i++) await tick(20); await tick();
  const $ = (x) => c.shadowRoot.querySelector(x), $$ = (x) => [...c.shadowRoot.querySelectorAll(x)], fire = (el, n) => el.dispatchEvent(new w.Event(n, { bubbles: true, composed: true })), click = (el) => { for (const n of ["pointerdown", "pointerup", "click"]) fire(el, n); }, say = () => $(".live small").textContent;
  assert.strictEqual($$(".hm .cam").length, 2); assert.ok(!$(".cam.on")); assert.match($(".cam").getAttribute("aria-label"), /Gate Camera$/);
  // glows while someone is seen, and for a minute after
  const t0 = () => new Date(w.Date.now()).toISOString();
  await put({ "binary_sensor.yard": { state: "on", last_changed: t0() } }); assert.strictEqual($$(".cam.on").length, 1); assert.match($(".cam.on").getAttribute("aria-label"), /Yard Camera, Someone There/);
  await put({ "binary_sensor.yard": { state: "off", last_changed: t0() } }); assert.ok($(".cam.on")); skew += 61000; await put({ "light.den": { state: "on" } }); assert.ok(!$(".cam.on"), "a minute later it is dark again");
  // twelve quick taps: one window, one request, and no light is touched
  for (let i = 0; i < 12; i++) click($(".cam .shell")); await tick();
  assert.strictEqual($$(".live").length, 1); assert.deepStrictEqual(calls, [["script", "look", "camera.gate", "open"]]); assert.match(say(), /^Waking Up The Camera · Last Picture · /); assert.match($(".live img").src, /snap-gate$/, "the newer picture first"); assert.strictEqual($(".stage, .spot").inert, true);
  await put({ "timer.gate": { state: "active" } }); assert.strictEqual(films.length, 0);
  await put({ "camera.gate": { state: "streaming" } }); await tick(); assert.strictEqual(films.length, 0, "the camera gets a moment before its video is asked for"); assert.match(say(), /^Starting The Video/); await tick(300); assert.strictEqual(films.length, 1); assert.strictEqual(films[0].cfg.entity, "camera.gate"); assert.strictEqual(films[0].cfg.camera_view, "live"); assert.match(say(), /^Starting The Video · Last Picture/, "not live before the video is on the screen"); assert.strictEqual($(".live").className, "live"); airs = true; await tick(450); assert.match(say(), /^Live/); assert.ok($(".again").hidden);
  await put({ "light.den": { state: "off" } }); assert.strictEqual(films.length, 1, "the video is not started again by other changes"); assert.ok(films[0].isConnected); assert.strictEqual(films[0].hass, c._hass);
  // the window's own class names never meet the page's (".go" is the button row: the title once sat beside the video)
  assert.strictEqual($(".live").className, "live airing"); assert.ok(!/(^|\})\s*\.airing\b/m.test($("style").textContent));
  // it drops while its time still runs: it is being started again, not paused
  await put({ "camera.gate": { state: "idle" } }); assert.match(say(), /^Waking Up/); assert.ok($(".again").hidden); await put({ "camera.gate": { state: "streaming" } }); await tick(900); assert.match(say(), /^Live/); films.shift();
  assert.strictEqual($(".cam .body").getAttribute("transform"), "scale(.9)", "never upside down"); assert.ok(!/NaN|undefined/.test($(".cam").outerHTML)); assert.strictEqual($$("#camLens").length, 1, "one set of paints"); assert.strictEqual($(".cam .hit").getAttribute("r"), "58", "a small camera is still easy to tap");
  // its time is up
  await put({ "timer.gate": { state: "idle" } }); assert.match(say(), /Paused/); assert.ok(!$(".film-card")); assert.strictEqual($(".again").textContent, "Keep Watching"); assert.ok(!$(".again").hidden);
  click($(".again")); await tick(); assert.match(say(), /^Getting Ready · Up To 2 Minutes/, "still ending the last time"); assert.strictEqual(calls.length, 2);
  await put({ "camera.gate": { state: "idle" } }); assert.match(say(), /^Getting Ready/);
  await put({ "timer.gate": { state: "active" }, "camera.gate": { state: "streaming" } }); await tick(300); assert.strictEqual(films.length, 2);
  click($(".shut")); await tick(); assert.ok(!$(".live")); assert.strictEqual($(".spot").inert, false); assert.deepStrictEqual(calls.pop(), ["script", "look", "camera.gate", "close"]);
  // no answer, then a request that fails outright
  click($$(".cam")[1]); await tick(); assert.match($(".live img").src, /snap-yard$/); skew += 86000; await put({ "light.den": { state: "on" } }); assert.match(say(), /Didn't Answer/); assert.strictEqual($(".again").textContent, "Try Again");
  fail = true; click($(".again")); await tick(); assert.match(say(), /Didn't Answer/); fail = false; click($(".again")); await tick(); assert.match(say(), /^Waking/);
  $(".live").dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); assert.ok(!$(".live"));
  // the device's Back closes the camera and stays on this page; closing it any other way leaves no extra step behind
  await tick(80); const H = w.history, back = async () => { H.back(); await tick(80); }, cams = () => $$(".cam");
  H.replaceState({ page: "before" }, "", "/before"); H.pushState({ page: "wall" }, "", "/wall"); const steps = H.length;
  calls.length = 0; click(cams()[0]); await tick(); assert.strictEqual(H.length, steps + 1); assert.strictEqual(w.location.pathname, "/wall");
  await back(); assert.ok(!$(".live")); assert.strictEqual(w.location.pathname, "/wall", "still on the wall"); assert.strictEqual(H.state.page, "wall"); assert.strictEqual($(".spot").inert, false); assert.deepStrictEqual(calls.map((x) => x[3]), ["open", "close"]);
  for (let i = 0; i < 6; i++) { click(cams()[0]); await tick(); click($(".shut")); await tick(80); assert.strictEqual(H.state.page, "wall"); } assert.strictEqual(H.length, steps + 1, "no steps pile up");
  // closed and opened again before the browser has gone back: the new window stays, and Back still closes it
  click(cams()[0]); await tick(); click($(".shut")); click(cams()[1]); await tick(80); assert.ok($(".live")); assert.strictEqual(H.state.wallPop, true); await back(); assert.ok(!$(".live")); assert.strictEqual(w.location.pathname, "/wall");
  // something opened over the camera closes first
  click(cams()[0]); await tick(); H.pushState({ dialog: "x" }, ""); await back(); assert.ok($(".live")); await back(); assert.ok(!$(".live")); assert.strictEqual(w.location.pathname, "/wall");
  await back(); assert.strictEqual(w.location.pathname, "/before", "with no camera open Back leaves as before"); H.forward(); await tick(80);
  // leaving the page ends it
  await tick(); calls.length = 0; click($(".cam")); await tick(); assert.strictEqual(calls.length, 1); calls.length = 0; H.pushState({ page: "other" }, "", "/other"); c.remove(); await tick(80); assert.deepStrictEqual(calls, [["script", "look", "camera.gate", "close"]]); assert.strictEqual(w.location.pathname, "/other", "going somewhere else is not undone");
  console.log("test1605 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
