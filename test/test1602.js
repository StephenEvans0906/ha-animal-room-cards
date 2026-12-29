// Wall page for a tablet (wall-home-card in cards/scene-cards.js): light tiles, vacuum plan, thermostat, big buttons, and going back by itself. Sample names only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window;
const tick = (ms = 45) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  let now = new Date(2026, 5, 3, 18, 5).getTime(), id = 0; const q = new Map(), real = w.setTimeout.bind(w), rc = w.clearTimeout.bind(w);
  w.Date.now = () => now; w.setTimeout = (f, ms = 0) => { if (ms < 450) return real(f, ms); q.set(++id + 1e6, { f, at: now + ms }); return id + 1e6; }; w.clearTimeout = (i) => { q.delete(i) || rc(i); };
  const pass = async (ms) => { now += ms; for (const [i, t] of [...q]) if (t.at <= now) { q.delete(i); t.f(); } await tick(); };
  const calls = [], toasts = []; let fail = false;
  const quiet = (e) => ({ action: "perform", service: "light.toggle", data: { entity_id: e }, quiet: true });
  const c = w.document.createElement("wall-home-card");
  c.setConfig({
    templates: { go: "a", none: "b", line: "c", step: "d", fan: "e", hi: "f", truck: "g" }, hero: { weather: "weather.x", hi_t: "hi" },
    sections: [{ type: "rows", line: true, title: "Car", big_t: "line", show_t: "truck" }],
    sheets: { robot: { title: "Robot", line_t: "line", items: [{ name: "Dock", icon: "mdi:home", tap: { action: "perform", service: "vacuum.return_to_base", data: {}, toast: "Dock Sent" } }], plan: { view: [0, 0, 100, 100], go_t: "go", service: "script.rooms", all: { name: "Clean It All", tap: { action: "perform", service: "script.all", data: {}, confirm: "Clean everything?", toast: "Sent" } }, rooms: [{ name: "Den", clean: "Den", at: [20, 20], points: [[0, 0], [50, 0], [50, 50]] }, { name: "Loft", at: [80, 80], points: [[50, 50], [99, 50], [99, 99]] }] } }, heat: { title: "Heat", items: [] } },
    wall: {
      idle: 60, modes: [{ name: "Lights", icon: "mdi:a", items: [{ name: "Den <b>", entity: "light.den", tap: quiet("light.den"), hold: { action: "sheet", light: "light.den", name: "Den" } }, { name: "Loft", entity: "light.loft", tap: quiet("light.loft") }, { name: "Shed", entity: "light.shed", tap: quiet("light.shed") }] }, { name: "Vacuum", icon: "mdi:b", sheet: "robot" }],
      dial: { entity: "climate.t", service: "script.set", limits: { heat: [64, 76] }, now_t: "line", line_t: "line", step_t: "step", tap: { action: "sheet", sheet: "heat" }, buttons: [{ name: "Fan", icon: "mdi:fan", on_t: "fan", tap: { action: "sheet", sheet: "heat" } }] },
      go: [{ name: "All Off", icon: "mdi:off", tap: { action: "perform", service: "light.turn_off", data: { entity_id: ["light.den"] }, confirm: "All off?", toast: "Off Sent" } }, { name: "Hidden", icon: "mdi:x", show_t: "none", tap: quiet("light.den") }],
    },
  });
  w.document.body.appendChild(c); c.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const st = { "light.den": { state: "on", attributes: { brightness: 128, color_mode: "color_temp", supported_color_modes: ["color_temp"] } }, "light.loft": { state: "off", attributes: {} }, "light.shed": { state: "unavailable", attributes: {} }, "climate.t": { state: "heat", attributes: { temperature: 68 } }, "weather.x": { state: "clear-night", attributes: { temperature: 64.6 } } };
  const put = async (x = {}, t = {}) => { Object.assign(st, x); c.hass = { user: { id: "u" }, states: { ...st }, callService: (...a) => { calls.push(a.slice(0, 3)); return fail ? Promise.reject(new Error("no")) : Promise.resolve(); }, callWS: () => Promise.resolve({ items: [] }) }; Object.assign(c._tplVals, { go: "True", none: "False", line: "70\u00b0", step: "True", fan: "False", hi: "74\u00b0 / 47\u00b0", truck: "True" }, t); c._requestRender(true); await tick(); };
  await put();
  const $ = (x) => c.shadowRoot.querySelector(x), $$ = (x) => [...c.shadowRoot.querySelectorAll(x)], click = (el) => { for (const n of ["pointerdown", "pointerup", "click"]) el.dispatchEvent(new w.Event(n, { bubbles: true, composed: true })); };
  const plainCalls = () => JSON.parse(JSON.stringify(calls));
  // clock, weather
  assert.strictEqual($(".clk").textContent, "6:05"); assert.match($(".when1").textContent, /Wednesday, June 3/); assert.match($(".sky").textContent, /65\u00b0.*Clear \u00b7 74\u00b0 \/ 47\u00b0/s);
  now += 60000; c._tock(); assert.strictEqual($(".clk").textContent, "6:06");
  // tiles: level, off, offline, and names are text
  assert.deepStrictEqual($$(".lt small").map((x) => x.textContent), ["50%", "Off", "Offline"]); assert.strictEqual($$(".lt.lit").length, 1); assert.ok($(".lt.gone")); assert.ok(!$(".lt b")); assert.match($(".lt").textContent, /Den <b>/);
  // twelve quick taps: every one is sent, none says anything, and the tile stays the same element
  const tile = $$(".lt")[1]; for (let i = 0; i < 12; i++) { click($$(".lt")[1]); if (i % 3 === 0) await put(); }
  await tick(); assert.strictEqual(calls.length, 12); assert.ok(calls.every((x) => x[0] === "light" && x[1] === "toggle" && x[2].entity_id === "light.loft")); assert.deepStrictEqual(toasts, []); assert.strictEqual($$(".lt")[1], tile, "a tap under way is not lost to a redraw");
  fail = true; click(tile); await tick(); assert.deepStrictEqual(toasts, ["Failed: no"], "a failure says so"); fail = false; toasts.length = 0; calls.length = 0;
  // holding a tile opens its level instead of switching it
  $$(".lt")[0].dispatchEvent(new w.Event("pointerdown", { bubbles: true, composed: true })); await pass(600); $$(".lt")[0].dispatchEvent(new w.Event("click", { bubbles: true, composed: true })); await tick();
  assert.ok($(".sheet input[type=range]")); assert.strictEqual(calls.length, 0); assert.strictEqual($(".spot").inert, true, "nothing behind the pop-up can be reached");
  // left open: it closes by itself
  await pass(61000); assert.ok(!$(".sheet")); assert.strictEqual($(".spot").inert, false);
  // thermostat: quick taps, one command; the same buttons stay
  const up = $$(".stp")[1]; for (let i = 0; i < 4; i++) click(up); assert.strictEqual($(".set b").textContent, "72\u00b0"); assert.strictEqual($$(".stp")[1], up); assert.strictEqual(calls.length, 0);
  await pass(1000); assert.deepStrictEqual(plainCalls(), [["script", "set", { temperature: 72 }]]); await put({ "climate.t": { state: "heat", attributes: { temperature: 72 } } }); assert.strictEqual($(".set b").textContent, "72\u00b0"); calls.length = 0;
  await put({}, { step: "False", fan: "True" }); assert.strictEqual($$(".stp").length, 0); assert.ok($(".dial .gb.on")); await put();
  // vacuum: choosing rooms sends nothing; only the button does
  click($$(".tab")[1]); await tick(); assert.strictEqual($$(".tab")[1].getAttribute("aria-pressed"), "true"); assert.ok(!$(".lt"));
  click($(".rp")); await tick(); assert.strictEqual(calls.length, 0); assert.match($(".vac .so.on").textContent, /Clean Den/);
  click($$(".rp")[1]); await tick(); assert.match($(".vac .sl").textContent, /Loft: Not Mapped Yet/); assert.strictEqual(calls.length, 0);
  click($(".vac .so.on")); click($(".vac .so")); await tick(); assert.deepStrictEqual(plainCalls(), [["script", "rooms", { room: "Den" }]], "a double tap sends once"); calls.length = 0; await pass(5100);
  // the whole house asks first
  click($(".vac .so.on")); await tick(); assert.strictEqual(calls.length, 0); assert.match($(".modal-q").textContent, /Clean everything/); click($("[data-modal=cancel]")); await tick(); assert.strictEqual(calls.length, 0);
  click($(".vac .so.on")); click($("[data-modal=confirm]")); await tick(); assert.deepStrictEqual(plainCalls(), [["script", "all", {}]]); calls.length = 0;
  // a room picked and forgotten: back to the lights with nothing chosen and nothing sent
  click($(".rp")); await tick(); await pass(61000); assert.ok($(".lt")); assert.strictEqual(c._picked.size, 0); assert.strictEqual(calls.length, 0);
  // a question left open goes away without doing it
  assert.strictEqual($$(".go .gb").length, 1); click($(".go .gb")); await tick(); assert.ok($(".modal-q")); await pass(61000); assert.ok(!$(".modal-q")); assert.strictEqual(calls.length, 0);
  click($(".go .gb")); click($("[data-modal=confirm]")); await tick(); assert.deepStrictEqual(plainCalls(), [["light", "turn_off", { entity_id: ["light.den"] }]]);
  // sections come and go
  assert.match($(".cols").textContent, /Car/); await put({}, { truck: "False" }); assert.doesNotMatch($(".cols").textContent, /Car/);
  // setting it up again does not double anything; taking it off the page stops its timers
  c.setConfig(c._config); await put(); assert.strictEqual($$(".spot").length, 1); assert.strictEqual($$(".go").length, 1); assert.strictEqual($$(".dial").length, 1);
  c._awake(); c.remove(); assert.strictEqual(c._clockT, null); assert.strictEqual(c._idleT, null);
  console.log("test1602 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
