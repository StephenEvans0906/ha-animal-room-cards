// The "ember" look and pop-ups (dist/scene-cards.js). Sample names only.
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : ""), tick = () => new Promise((r) => setTimeout(r, 45));
(async () => {
  w.eval(read("dist/scene-cards.js"));
  w.eval(read("cards/home-card.js"));
  await tick();
  const calls = [], info = [], st = (state, attributes = {}) => ({ state, attributes });
  const cfg = {
    look: "ember", templates: { big: "a", line: "b", set: "c", heat: "d" }, scene: {}, hero: { weather: "weather.x" },
    sheets: { house: { title: "House", big_t: "set", line_t: "line", minus: { action: "perform", service: "script.n", data: { d: -1 } }, plus: { action: "perform", service: "script.n", data: { d: 1 } }, items: [{ name: "Heat", on_t: "heat", tap: { action: "perform", service: "script.m" } }, { name: "Off", tap: { action: "perform", service: "script.off", confirm: "Turn it off?" } }], link: { name: "Details", path: "/x/heat" } } },
    sections: [{ type: "rows", line: true, title: "House <b>", sub_t: "line", big_t: "big", tap: { action: "sheet", sheet: "house" } },
      { type: "tiles", plan: true, title: "Lights", items: [{ name: "Den", entity: "light.a", tap: { action: "toggle", entity: "light.a" } }, { name: "Gone", entity: "light.g", tap: { action: "sheet", light: "light.g", name: "Gone" } }] }],
    dock: [{ name: "Home", icon: "mdi:home", current: true }],
  };
  const c = w.document.createElement("scene-home-card");
  c.setConfig(cfg);
  w.document.body.appendChild(c);
  let states = { "weather.x": st("sunny", { temperature: 57.6 }), "light.a": st("on", { brightness: 128, supported_color_modes: ["color_temp", "xy"] }), "light.g": st("unavailable") };
  const push = () => { c.hass = { user: { id: "u" }, states, callService: async (d, s, data) => { calls.push([d, s, data]); }, connection: { subscribeMessage: async () => () => {}, addEventListener() {}, removeEventListener() {} } }; };
  push();
  c.addEventListener("hass-more-info", (e) => info.push(e.detail.entityId));
  Object.assign(c._tplVals, { big: "69°", line: "Heat · Set To 68°", set: "68°", heat: "True" });
  c._requestRender(true);
  const r = c.shadowRoot, $ = (q) => r.querySelector(q), so = (t) => [...r.querySelectorAll(".so")].find((x) => txt(x) === t);
  assert.strictEqual(c.dataset.look, "ember");
  assert.ok(!$(".stage svg") && txt($(".top")).includes("58° Sunny"), "no drawing, weather as text");
  assert.ok(txt($(".ln")).includes("House <b>") && !$(".ln h2 b") && txt($(".ln")).includes("69°"));
  // House pop-up
  $(".ln").click();
  assert.ok($('.sheet[role="dialog"]') && txt($(".sv b")) === "68°" && so("Heat").classList.contains("on"));
  so("+").click();
  so("−").click();
  await tick();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(calls.splice(0))), [["script", "n", { d: 1 }], ["script", "n", { d: -1 }]]);
  assert.ok($(".sheet"), "stays open while adjusting");
  c._tplVals.set = "69°";
  c._requestRender(true);
  assert.strictEqual(txt($(".sv b")), "69°", "follows the new temperature");
  so("Off").click();
  assert.ok(txt($(".modal-q")).includes("Turn it off?") && !calls.length, "still asks first");
  $('[data-modal="cancel"]').click();
  await tick();
  assert.ok(!calls.length && $(".sheet"));
  $(".sheet").click();
  assert.ok($(".sheet"), "a tap inside does not close it");
  $(".sheet").dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
  assert.ok(!$(".sheet"));
  $(".ln").click();
  so("Details").click();
  assert.ok(!$(".sheet") && w.location.pathname === "/x/heat");
  // Light pop-up
  c._runTap({ action: "sheet", light: "light.a", name: "Den" });
  assert.strictEqual(txt($(".sv b")), "50%");
  const bar = $("input[type=range]");
  bar.value = "80";
  bar.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.strictEqual(txt($(".sv b")), "80%");
  states = { ...states, "light.a": st("on", { brightness: 26, supported_color_modes: ["color_temp", "xy"] }) };
  push();
  c._requestRender(true);
  assert.strictEqual(txt($(".sv b")), "80%", "an update does not fight the slider");
  bar.dispatchEvent(new w.Event("change", { bubbles: true }));
  const said = [], hear = (e) => said.push(e.detail.message);
  w.addEventListener("hass-notification", hear);
  for (const v of ["60", "70", "80"]) { const b = $("input[type=range]"); b.value = v; b.dispatchEvent(new w.Event("change", { bubbles: true })); }
  await tick();
  assert.deepStrictEqual(said, [], "dialing in the brightness shows no messages");
  assert.deepStrictEqual(calls.splice(1).map((x) => x[2].brightness_pct), [60, 70, 80]);
  const service = c._hass.callService;
  c._hass.callService = () => Promise.reject(new Error("No Answer"));
  $("input[type=range]").dispatchEvent(new w.Event("change", { bubbles: true }));
  await tick();
  assert.deepStrictEqual(said.splice(0), ["Failed: No Answer"], "a failed change still says so");
  c._hass.callService = service;
  w.removeEventListener("hass-notification", hear);
  so("Warm").click();
  so("Turn Off").click();
  await tick();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(calls.splice(0))), [["light", "turn_on", { entity_id: "light.a", brightness_pct: 80 }], ["light", "turn_on", { entity_id: "light.a", color_temp_kelvin: 2700 }], ["light", "turn_off", { entity_id: "light.a" }]]);
  so("More Colors").click();
  assert.deepStrictEqual(info, ["light.a"]);
  assert.ok(!$(".sheet"));
  c._runTap({ action: "sheet", light: "light.g", name: "Gone" });
  assert.ok(txt($(".sheet")).includes("Offline") && !$(".sheet input"));
  $(".sx").click();
  assert.ok(!$(".sheet"));
  // Without the look nothing changes
  const o = w.document.createElement("scene-home-card");
  o.setConfig({ ...cfg, look: undefined });
  assert.strictEqual(o.dataset.look, undefined);
  // sections sit in one box beside the dock; hiding and showing one keeps the order and a rebuild leaves one dock
  {
    const k = w.document.createElement("scene-home-card"), sec = (title, x) => ({ type: "rows", span: 6, now: true, title, rows: [{ lines_t: "l" }], ...x });
    k.setConfig({ look: "ember", templates: { l: "x", s: "y" }, sections: [sec("One"), sec("Two", { show_t: "s" }), sec("Three", { more: "Room <i>" })], dock: [{ name: "Home", icon: "mdi:home", current: true }] });
    w.document.body.appendChild(k);
    k.hass = { user: { id: "u" }, states: {}, callService: async () => {}, connection: { subscribeMessage: async () => () => {}, addEventListener() {}, removeEventListener() {} } };
    const heads = () => [...k.shadowRoot.querySelectorAll(".cols h2")].map((x) => x.firstChild.textContent).join();
    Object.assign(k._tplVals, { l: "64°|Ann|Too Cold\n70°|Ben|OK||calm", s: "False" }); k._render();
    assert.strictEqual(heads(), "One,Three");
    k._tplVals.s = "True"; k._render();
    assert.strictEqual(heads(), "One,Two,Three");
    assert.strictEqual([...k.shadowRoot.querySelectorAll(".cols .card")[0].querySelectorAll(".nw > b")].map((x) => x.className).join(), ",calm");
    assert.ok(txt(k.shadowRoot).includes("Room <i>") && k.shadowRoot.querySelector(".wrap > .dock:last-child"));
    k._buildStructure(); k._render();
    assert.strictEqual(k.shadowRoot.querySelectorAll(".dock").length + "," + k.shadowRoot.querySelectorAll(".cols").length + "," + heads(), "1,1,One,Two,Three");
  }
  // An offline lamp never looks like one that is off
  assert.ok($(".rm.gone ha-icon") && txt($(".rm.gone")).includes("Offline"));
  // Page headline from the config, urgency colors, and embedded cards restyled once
  {
    w.CSSStyleSheet = class { constructor() { this.cssRules = []; } replaceSync(t) { this.cssRules = [t]; } };
    w.eval(`customElements.define("budget-card", class extends HTMLElement { setConfig() { this.attachShadow({ mode: "open" }).adoptedStyleSheets = []; } })`);
    const k = w.document.createElement("scene-home-card"), cfg2 = { look: "ember", wide: true, scene: { short: true }, hero: { title_t: "t" }, templates: { t: "x", l: "y" }, sections: [{ type: "card", card: { type: "custom:budget-card" } }, { type: "rows", now: true, rows: [{ lines_t: "l" }] }], dock: [] };
    k.setConfig(cfg2); w.document.body.appendChild(k);
    const h = { user: { id: "u" }, states: {}, callService: async () => {}, connection: { subscribeMessage: async () => () => {}, addEventListener() {}, removeEventListener() {} } };
    k.hass = h; k.hass = { ...h }; await tick();
    const b = k.shadowRoot.querySelector("budget-card");
    assert.strictEqual(b.shadowRoot.adoptedStyleSheets.length, 1); assert.ok(b.shadowRoot.adoptedStyleSheets[0].cssRules[0].includes("--hf"));
    Object.assign(k._tplVals, { t: "Plugged <i>|Waiting", l: "60°|Ann|Too Cold||bad\n70°|Ben|OK||\"x" }); k._render();
    assert.strictEqual(k.shadowRoot.querySelector("h1").innerHTML, "Plugged &lt;i&gt;<br>Waiting"); assert.ok(k.hasAttribute("data-wide"));
    assert.strictEqual([...k.shadowRoot.querySelectorAll(".nw > b")].map((x) => x.className).join(), "bad,calm");
  }
  console.log("test643 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
