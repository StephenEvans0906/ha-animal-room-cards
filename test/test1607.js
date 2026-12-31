// Wall page: who is home, packages due, someone at a camera, the order and number of notes, tomorrow in the calendar, and undo for All Off. Sample names only.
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
    wall: { tomorrow: { text_t: "soon", from: 16 }, rain: { entity: "weather.y" }, notes: [{ text_t: "bad", icon: "mdi:a" }, { cams: true }, { text_t: "door", icon: "mdi:b" }, { arriving: "todo.box" }, { rain: true }, { text_t: "low", icon: "mdi:c" }], go: [{ name: "All Off", icon: "mdi:x", tap: { action: "perform", service: "script.lights", data: { do: "off" }, confirm: "All?", yes: "Turn Off", undo } }],
      map: { dir: "/media/local/x", size: [4, 2], layers: [{ file: "a.jpg", at: [0, 0, 4, 2], max: 1, base: 0 }], cams: [{ name: "Yard", where: "In The Yard", entity: "camera.y", sees: "binary_sensor.y", timer: "timer.y", at: [1, 1], look: 0 }, { name: "Gate", entity: "camera.g", sees: "binary_sensor.g", timer: "timer.g", at: [2, 1], look: 0 }] }, modes: [{ name: "Lights", icon: "mdi:a", items: [] }] } });
  w.document.body.appendChild(c);
  const val = { bad: "", door: "", low: "", lit: "True", soon: "No School" }, old = new Date(w.Date.now() - 9e6).toISOString(), st = { "weather.x": { state: "sunny", attributes: { temperature: 60 } }, "person.a": { state: "home" }, "person.b": { state: "Work" }, "person.c": { state: "unavailable" }, "binary_sensor.y": { state: "off", last_changed: old }, "binary_sensor.g": { state: "off", last_changed: old } };
  const connection = { subscribeMessage: (cb, m) => { if (m.type === "render_template") { const k = Object.keys(T).find((x) => m.template === T[x]); if (k) { tpl[k] = cb; cb({ result: val[k] }); } } else sub[m.entity_id] = cb; return Promise.resolve(() => {}); } };
  const put = async (x = {}) => { for (const [k, v] of Object.entries(x)) if (k in val) { val[k] = v; if (tpl[k]) tpl[k]({ result: v }); } else st[k] = { ...st[k], ...v }; c.hass = { user: { id: "u" }, states: { ...st }, callService: (...a) => { calls.push(`${a[0]}.${a[1]} ${(a[2] || {}).do || ""}`.trim()); return Promise.resolve(); }, callWS: (m) => Promise.resolve({ path: m.path }), callApi: () => Promise.resolve([]), connection }; await tick(); };
  await put(); await tick(200);
  const $ = (x) => c.shadowRoot.querySelector(x), $$ = (x) => [...c.shadowRoot.querySelectorAll(x)], click = (el) => { for (const n of ["pointerdown", "pointerup", "click"]) el.dispatchEvent(new w.Event(n, { bubbles: true, composed: true })); }, notes = () => $$(".tell > div").map((e) => e.textContent);
  // home or away, never where
  assert.deepStrictEqual($$(".ppl > div").map((e) => e.textContent), ["AnnHome", "BenAway", "CyUnknown"]); assert.ok(!c.shadowRoot.innerHTML.includes("Work")); assert.strictEqual($$(".ppl .home").length, 1);
  // packages: a number, never what is in them; only today's, only open ones
  const day = (n) => { const d = new Date(w.Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  assert.deepStrictEqual(notes(), []); const box = (due, status = "needs_action") => ({ summary: "Secret Present", status, due });
  sub["todo.box"]({ items: [box(day(0)), box(day(1)), box(day(0), "completed"), box(null)] }); await tick(); assert.deepStrictEqual(notes(), ["1 Package Due Today"]); assert.ok(!$(".tell").classList.contains("two")); assert.ok(!c.shadowRoot.innerHTML.includes("Secret"));
  sub["todo.box"]({ items: [box(day(0)), box(day(0))] }); await tick(); assert.deepStrictEqual(notes(), ["2 Packages Due Today"]);
  // someone at a camera: a tap opens it; the note goes a minute after they left
  await put({ "binary_sensor.y": { state: "on", last_changed: new Date(w.Date.now()).toISOString() } }); assert.deepStrictEqual(notes(), ["Person In The Yard", "2 Packages Due Today"]); assert.ok($(".tell").classList.contains("two")); click($(".tell > div")); await tick(); assert.match($(".live h2").textContent, /^Yard/); click($(".live .shut")); await tick(80); assert.ok(!$(".live"));
  // the most urgent first, four at most, and two on a low screen
  sub["weather.y"]({ forecast: [{ datetime: new Date(w.Date.now() + 72e5).toISOString(), precipitation_probability: 70 }] }); await put({ bad: "Internet Is Down", door: "Door Open", low: "Peak" }); assert.deepStrictEqual(notes(), ["Internet Is Down", "Person In The Yard", "Door Open", "2 Packages Due Today", "+2More"]);
  const real = w.getComputedStyle; w.getComputedStyle = (e) => (e === c ? { display: "grid" } : real.call(w, e)); let high = 500; Object.defineProperty(c._pageEl, "scrollHeight", { configurable: true, get: () => high }); Object.defineProperty(c._pageEl, "clientHeight", { configurable: true, get: () => 400 });
  c._tellKey = null; await put({ low: "Peak 2" }); await tick(80); assert.deepStrictEqual(notes(), ["Internet Is Down", "Person In The Yard", "+4More"]); click($(".tell .rest")); await tick(); assert.strictEqual($$(".pops .sr > div").length, 6, "all of them in a pop-up"); click($(".pops .sx")); await tick(80); high = 300; await put({ low: "" }); await tick(80); assert.strictEqual($$(".tell > div:not(.rest)").length, 4, "room again");
  // everything fits: what comes in after the first look is noticed too, a step at a time, and the room is given back when there is less to say
  c._roomKey = null; high = 300; c._tock(); await tick(120); assert.ok(!$("month-card").hasAttribute("tight"), "it fits"); high = 500; c._tock(); await tick(200); assert.ok($("month-card").hasAttribute("tight")); assert.strictEqual(c.getAttribute("data-snug"), "2", "late text is noticed"); high = 300; await put({ low: "Peak 3" }); c._tock(); await tick(120); assert.ok(!c.hasAttribute("data-snug"), "large again"); await put({ low: "" });
  // one screen: nothing to drag, unless a list is too long; the page behind is let go again when this one leaves
  const root = w.document.documentElement.style; c._tock(); assert.strictEqual(root.touchAction, "none"); assert.ok(c.hasAttribute("data-whole"), "it fits: it stays put"); high = 900; c._tock(); assert.ok(!c.hasAttribute("data-whole"), "too long: it scrolls"); high = 300; c._tock();
  { const p = c.parentNode; c.remove(); assert.strictEqual(root.touchAction, ""); p.appendChild(c); await tick(60); c._tock(); assert.strictEqual(root.touchAction, "none"); }
  await put({ bad: "", door: "", "binary_sensor.y": { state: "off", last_changed: new Date(w.Date.now()).toISOString() } }); assert.strictEqual(notes()[0], "Person In The Yard"); skew += 61000; c._requestRender(true); await tick(); assert.ok(!notes().includes("Person In The Yard"));
  // tomorrow: its weather and the text, from 4 PM only
  sub["weather.x"]({ forecast: [0, 1].map((n) => ({ datetime: new Date(w.Date.now() + n * 864e5).toISOString(), condition: "sunny", temperature: 70 + n, templow: 50, precipitation: 0 })) }); await tick();
  const m = $("month-card"); c._tellSoon(); assert.strictEqual(m.soon || m._soon || "", ""); skew += 5 * 3600000; c._tock(); assert.strictEqual(m._soon, "No School · 71° / 50° · Sunny"); val.soon = ""; await put({ soon: "" }); c._tock(); assert.strictEqual(m._soon, "71° / 50° · Sunny");
  // All Off: a cancelled question offers nothing; a yes offers it back for a moment; many quick taps put it back once
  const gb = () => $(".go .gb"), off = async () => { click(gb()); await tick(); click($(".mbtn.confirm")); await tick(60); };
  click(gb()); await tick(); click($(".mbtn.cancel")); await tick(60); assert.strictEqual(gb().textContent, "All Off"); assert.strictEqual(calls.length, 0);
  await off(); assert.deepStrictEqual(calls, ["script.lights off"]); await put({ lit: "False" }); assert.strictEqual(gb().textContent, "Put Them Back"); for (let i = 0; i < 2; i++) click(gb()); await tick(); assert.deepStrictEqual(calls, ["script.lights off", "script.lights back"]); assert.strictEqual(gb().textContent, "All Off"); if ($(".mbtn.cancel")) click($(".mbtn.cancel")); await tick(60);
  calls.length = 0; await put({ lit: "True" }); await off(); assert.strictEqual(gb().textContent, "Put Them Back"); await tick(1100); assert.strictEqual(gb().textContent, "All Off", "the offer ends"); await put({ lit: "False" }); await off(); assert.strictEqual(gb().textContent, "All Off", "nothing was on, nothing to put back"); assert.deepStrictEqual(calls, ["script.lights off", "script.lights off"]);
  c.remove(); console.log("test1607 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
