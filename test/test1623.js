// Wall page: with no room left, the small line (peak power) goes beside the one note as a second box, and back when there is room. Sample names only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom"), tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true }).window;
  w.ImageData = class { constructor(d, a, b) { if (b === undefined) { b = a; a = d; d = new Uint8ClampedArray(a * b * 4); } this.data = d; this.width = a; this.height = b; } };
  w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {}, getImageData: (x, y, a, b) => ({ data: new Uint8ClampedArray(a * b * 4).fill(90) }), putImageData() {} });
  w.Image = class { set src(p) { setTimeout(() => this.onload(), 1); } };
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  let skew = new Date().setHours(12, 0, 0, 0) - Date.now(); const now = w.Date.now.bind(w.Date); w.Date.now = () => now() + skew;
  const T = {}, tpl = {}, sub = {}, calls = [], c = w.document.createElement("wall-home-card");
  for (const k of ["bad", "door", "low", "lit", "soon"]) T[k] = `{{ ${k} }}`;
  const undo = { name: "Put Them Back", when_t: "lit", seconds: 1, tap: { action: "perform", service: "script.lights", data: { do: "back" } } };
  c.setConfig({ hero: { weather: "weather.x", days: "weather.x", people: [{ entity: "person.a", name: "Ann" }, { entity: "person.b", name: "Ben" }, { entity: "person.c", name: "Cy" }] }, templates: T, sheets: {}, sections: [{ type: "card", card: { type: "custom:month-card", brief: true, calendars: [{ entity: "calendar.x", name: "X" }] } }],
    wall: { music: { entity: "media_player.k", name: "Kitchen" }, tomorrow: { text_t: "soon", from: 16 }, rain: { entity: "weather.y" }, notes: [{ text_t: "bad", icon: "mdi:a" }, { cams: true }, { text_t: "door", icon: "mdi:b" }, { arriving: "todo.box" }, { rain: true }, { text_t: "low", icon: "mdi:c", small: true }], go: [{ name: "All Off", icon: "mdi:x", tap: { action: "perform", service: "script.lights", data: { do: "off" }, confirm: "All?", yes: "Turn Off", undo } }],
      map: { dir: "/media/local/x", size: [4, 2], layers: [{ file: "a.jpg", at: [0, 0, 4, 2], max: 1, base: 0 }], cams: [{ name: "Yard", where: "In The Yard", entity: "camera.y", sees: "binary_sensor.y", timer: "timer.y", at: [1, 1], look: 0 }, { name: "Gate", entity: "camera.g", sees: "binary_sensor.g", timer: "timer.g", at: [2, 1], look: 0 }] }, modes: [{ name: "Lights", icon: "mdi:a", items: [] }] } });
  w.document.body.appendChild(c);
  const val = { bad: "", door: "", low: "", lit: "True", soon: "No School" }, old = new Date(w.Date.now() - 9e6).toISOString(), st = { "weather.x": { state: "sunny", attributes: { temperature: 60 } }, "person.a": { state: "home" }, "person.b": { state: "Work" }, "person.c": { state: "unavailable" }, "binary_sensor.y": { state: "off", last_changed: old }, "binary_sensor.g": { state: "off", last_changed: old } };
  const connection = { subscribeMessage: (cb, m) => { if (m.type === "render_template") { const k = Object.keys(T).find((x) => m.template === T[x]); if (k) { tpl[k] = cb; cb({ result: val[k] }); } } else sub[m.entity_id] = cb; return Promise.resolve(() => {}); } };
  const put = async (x = {}) => { for (const [k, v] of Object.entries(x)) if (k in val) { val[k] = v; if (tpl[k]) tpl[k]({ result: v }); } else st[k] = { ...st[k], ...v }; c.hass = { user: { id: "u" }, states: { ...st }, callService: (...a) => { calls.push(`${a[0]}.${a[1]} ${(a[2] || {}).do || ""}`.trim()); return Promise.resolve(); }, callWS: (m) => Promise.resolve({ path: m.path }), callApi: () => Promise.resolve([]), connection }; await tick(); };
  await put(); await tick(200);
  const $ = (x) => c.shadowRoot.querySelector(x), $$ = (x) => [...c.shadowRoot.querySelectorAll(x)], click = (el) => { for (const n of ["pointerdown", "pointerup", "click"]) el.dispatchEvent(new w.Event(n, { bubbles: true, composed: true })); }, notes = () => $$(".tell > div").map((e) => e.textContent);
  const real = w.getComputedStyle; w.getComputedStyle = (e) => (e === c ? { display: "grid" } : real.call(w, e)); let high = 300; Object.defineProperty(c._pageEl, "scrollHeight", { configurable: true, get: () => high }); Object.defineProperty(c._pageEl, "clientHeight", { configurable: true, get: () => 400 });
  const refit = async (h) => { high = h; c._roomKey = null; c._tock(); await tick(300); };
  await put({ door: "Print Done", low: "Peak" }); await refit(300); assert.deepStrictEqual(notes(), ["Print Done"]); assert.strictEqual($(".thin").textContent, "Peak", "room: a line of its own");
  await refit(500); assert.deepStrictEqual(notes(), ["Print Done", "Peak"]); assert.ok(!$(".thin")); assert.ok($(".tell").classList.contains("pk") && $(".tell").classList.contains("two"));
  await put({ bad: "Internet Is Down" }); await refit(500); assert.deepStrictEqual(notes(), ["Internet Is Down", "Print Done", "+1More"], "two notes: the line waits under More");
  await put({ bad: "", door: "" }); await refit(500); assert.deepStrictEqual(notes(), []); assert.strictEqual($(".thin").textContent, "Peak", "by itself it stays a line");
  await put({ door: "Print Done" }); await refit(300); assert.strictEqual($(".thin").textContent, "Peak", "room again"); assert.ok(!$(".tell").classList.contains("pk"));
  // between two songs the speaker has no title for a moment: the music box stays. Longer than a commercial: it goes
  const sp = (state, title) => put({ "media_player.k": { state, last_changed: new Date(w.Date.now()).toISOString(), attributes: title ? { media_title: title } : {} } }), song = () => ($(".song > span") || {}).textContent || "";
  await sp("playing", "One"); assert.match(song(), /^One/); await sp("paused"); assert.match(song(), /^One/, "the gap isn't shown"); assert.ok($('.song [aria-label="Pause"]')); await sp("playing", "Two"); assert.match(song(), /^Two/);
  await sp("paused"); skew += 41000; c._drawTell(); assert.strictEqual(song(), "", "gone for good"); await sp("playing", "Three"); await sp("idle"); assert.strictEqual(song(), "", "turned off: gone at once");
  // the size is settled before the next picture: nobody sees it large and then small
  await sp("playing", "Four"); await refit(500); const seen = new Set(); const look = () => seen.add([c.getAttribute("data-snug"), $("month-card").hasAttribute("tight"), $(".tell").classList.contains("pk")].join()); let run = true; const loop = () => { look(); if (run) w.requestAnimationFrame(loop); }; loop();
  await sp("playing", "Five"); c._tock(); await tick(150); await put({ door: "Print Done 2" }); c._tock(); await tick(150); c._roomAt -= 9000; c._tock(); await tick(150); run = false; assert.deepStrictEqual([...seen], ["4,true,true"], [...seen].join(" / "));
  c.remove(); console.log("test1623 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
