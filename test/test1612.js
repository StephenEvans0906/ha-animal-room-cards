// The wall page's camera window opens on the last sighting and wakes the camera only when asked (map.cam_still). Sample names only.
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
  const calls = [], c = w.document.createElement("wall-home-card"), all = [0, 0, 4, 2], cam = (n, at) => ({ name: n, entity: `camera.${n.toLowerCase()}`, fallback: `image.${n.toLowerCase()}`, sees: `binary_sensor.${n.toLowerCase()}`, timer: `timer.${n.toLowerCase()}`, seen: { photo: `camera.good_${n.toLowerCase()}`, text: `input_text.${n.toLowerCase()}` }, at });
  c.setConfig({ hero: {}, sections: [], wall: { map: { dir: "/media/local/x", size: [4, 2], cam_service: "script.look", cam_lead: 150, cam_still: true, cams: [cam("Gate", [1, 1]), cam("Yard", [3, 1])], layers: [{ file: "a.jpg", at: all, max: 1, base: 0 }] }, modes: [{ name: "Lights", icon: "mdi:a", items: [{ name: "Den", entity: "light.den", area: [[0, 0], [4, 0], [4, 2]], tap: { action: "perform", service: "light.toggle", data: { entity_id: "light.den" }, quiet: true } }] }] } });
  w.document.body.appendChild(c);
  const at = new Date(Date.now() - 6e5).toISOString(), pic = (p) => ({ entity_picture: p }), st = { "light.den": { state: "off", attributes: {} } };
  for (const n of ["gate", "yard"]) Object.assign(st, { [`camera.${n}`]: { state: "idle", last_changed: new Date(Date.now() - 9e6).toISOString(), attributes: pic("/cam-" + n) }, [`image.${n}`]: { state: at, attributes: pic("/snap-" + n) }, [`binary_sensor.${n}`]: { state: "off", last_changed: at, attributes: {} }, [`timer.${n}`]: { state: "idle", attributes: {} } });
  let fail = false;
  const put = async (x = {}) => { for (const [k, v] of Object.entries(x)) st[k] = { ...st[k], ...v }; c.hass = { user: { id: "u" }, states: { ...st }, callService: (...a) => { calls.push([a[0], a[1], a[2].cam || a[2].entity_id, a[2].action]); return fail ? Promise.reject(new Error("no")) : Promise.resolve(); }, callWS: (m) => Promise.resolve({ path: m.path }), connection: { subscribeMessage: () => Promise.resolve(() => {}) } }; await tick(); };
  await put(); for (let i = 0; i < 40 && c._map.busy; i++) await tick(20); await tick();
  const $ = (x) => c.shadowRoot.querySelector(x), $$ = (x) => [...c.shadowRoot.querySelectorAll(x)], fire = (el, n) => el.dispatchEvent(new w.Event(n, { bubbles: true, composed: true })), click = (el) => { for (const n of ["pointerdown", "pointerup", "click"]) fire(el, n); }, say = () => $(".live small").textContent;
  const secs = Math.floor(Date.now() / 1000) - 7200, src = () => $(".live img").getAttribute("src");
  await put({ "camera.good_gate": { state: "idle", attributes: pic("/good-gate?token=a") }, "input_text.gate": { state: `${secs}|Driver leaving a box | at the door.`, attributes: {} } });
  // twelve quick taps: one window, the saved photo with what it was and when, and the camera sleeps on
  for (let i = 0; i < 12; i++) click($(".cam .shell")); await tick();
  assert.strictEqual($$(".live").length, 1); assert.deepStrictEqual(calls, []); assert.strictEqual(src(), `/good-gate?token=a&v=${secs}`); assert.match(say(), /^Driver leaving a box \| at the door · .*\d:\d\d [AP]M$/); assert.strictEqual($(".again").textContent, "Watch Live"); assert.ok(!$(".again").hidden); assert.ok($(".live").classList.contains("still"));
  // someone new while it is open: the new photo comes in by itself; other changes don't load it again
  const img = $(".live img"); let loads = 0; new w.MutationObserver((m) => { loads += m.length; }).observe(img, { attributes: true, attributeFilter: ["src"] });
  await put({ "light.den": { state: "on" } }); assert.strictEqual(loads, 0);
  await put({ "input_text.gate": { state: `${secs + 60}|Cat on the hood` } }); assert.strictEqual(loads, 1); assert.strictEqual(src(), `/good-gate?token=a&v=${secs + 60}`); assert.match(say(), /^Cat on the hood · /); assert.deepStrictEqual(calls, []);
  // Watch Live: twelve quick taps, one request, then as before
  for (let i = 0; i < 12; i++) click($(".again")); await tick(); assert.deepStrictEqual(calls, [["script", "look", "camera.gate", "open"]]); assert.match(say(), /^Waking Up The Camera · Last Picture · /); assert.ok(!$(".live").classList.contains("still")); assert.ok($(".again").hidden);
  await put({ "timer.gate": { state: "active" }, "camera.gate": { state: "streaming" } }); airs = true; await tick(900); assert.match(say(), /^Live/); assert.strictEqual(films.length, 1);
  // another camera while this one is live: the first is ended, the second shows its last picture (nothing saved yet: the camera's own) and sleeps on
  calls.length = 0; click($$(".live [data-cam]")[1]); await tick(900); assert.deepStrictEqual(calls, [["script", "look", "camera.gate", "close"]]); assert.strictEqual(src(), "/snap-yard"); assert.match(say(), /^Last Seen · /); assert.ok(!$(".film-card"));
  calls.length = 0; click($(".shut")); await tick(80); assert.ok(!$(".live")); assert.deepStrictEqual(calls, [], "nothing was started, so nothing is ended");
  // after a restart the camera knows no picture time, and a saved text that isn't one is ignored
  await put({ "image.yard": { state: "unknown" }, "input_text.yard": { state: "unknown", attributes: {} } }); click($$(".cam")[1]); await tick(); assert.strictEqual(src(), "/cam-yard"); assert.strictEqual(say(), "Last Picture");
  // Watch Live, then closed: the camera is ended
  click($(".again")); await tick(); click($(".shut")); await tick(80); assert.deepStrictEqual(calls, [["script", "look", "camera.yard", "open"], ["script", "look", "camera.yard", "close"]]);
  // an earlier day keeps its time
  for (const [days, want] of [[2, /^Cat · (Sun|Mon|Tue|Wed|Thu|Fri|Sat) \d+:\d\d [AP]M$/], [20, /^Cat · [A-Z][a-z]{2} \d+, \d+:\d\d [AP]M$/]]) { await put({ "input_text.gate": { state: `${secs - days * 86400}|Cat.` } }); click($(".cam")); await tick(); assert.match(say(), want); click($(".shut")); await tick(80); }
  // what it says is text, never page code
  await put({ "input_text.gate": { state: `${secs}|<b>x</b>` } }); click($(".cam")); await tick(); assert.ok(!$(".live small b")); assert.match(say(), /^<b>x<\/b> · /); c.remove();
  console.log("test1612 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
