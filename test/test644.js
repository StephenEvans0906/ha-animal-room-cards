// Kid lights page: order, which light button is on, the big countdown, and one list when both days match. Sample names only.
const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path"), assert = require("assert");
const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", pretendToBeVisual: true }).window;
w.eval(fs.readFileSync(path.join(__dirname, "../dist/ha-animal-room-cards.js"), "utf8"));
const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
let now = Date.now();
w.Date.now = () => now;
const $ = (el, s) => el.shadowRoot.querySelector(s), $$ = (el, s) => [...el.shadowRoot.querySelectorAll(s)];
const make = async (cfg, hass) => {
  const el = w.document.createElement("kid-lights-card");
  el.setConfig(cfg); w.document.body.append(el); el.hass = hass; await wait(); return el;
};
(async () => {
  let fail = false, party = "off";
  const H = (state, attributes = {}, extra = {}) => ({ states: { "light.k": { state, attributes }, "script.loop": { state: party, attributes: {} } },
    callService: async () => { if (fail) throw new Error("No Reply"); }, ...extra });
  const pressed = (k) => $$(k, "[data-scene]").map((b) => b.getAttribute("aria-pressed")).join();
  const is = (k, at, why) => assert.strictEqual(pressed(k), [0, 1, 2, 3].map((i) => String(i === at)).join(), why);
  const cfg = { name: "Ann", entity: "light.k", party: "script.loop", theme: "dino", scenes: [
    { name: "Bright", service: "script.bright" }, { name: "Dim", service: "script.dim" }, { name: "Night Light", service: "script.night" }, { name: "Party", service: "script.start" }] };
  const warm = (brightness, k = 3000) => ({ brightness, color_mode: "color_temp", color_temp_kelvin: k, rgb_color: [255, 180, 100] });

  // Script buttons: the card learns what the tap led to and keeps the mark only while the light still shows it
  const k = await make(cfg, H("off"));
  is(k, -1, "off: nothing");
  $(k, "[data-scene='1']").click(); k.hass = H("on", warm(255)); k.hass = H("on", warm(80));
  is(k, 1, "the tapped button");
  assert.strictEqual($(k, "[data-scene='1'] .chk").getAttribute("icon"), "mdi:check-bold");
  now += 10000; k.hass = H("on", warm(83, 3050)); is(k, 1, "small differences still match");
  k.hass = H("on", warm(200)); is(k, -1, "changed at the switch");
  k.hass = H("on", warm(80)); is(k, -1, "and the old tap is forgotten");
  $(k, "[data-scene='0']").click(); k.hass = H("on", warm(255)); now += 10000; k.hass = H("off"); is(k, -1, "off");
  k.hass = H("on", warm(255)); is(k, -1, "back on later: not guessed");
  party = "on"; k.hass = H("on", warm(255)); is(k, 3, "party while its script runs");
  party = "off"; k.hass = H("on", warm(255)); is(k, -1, "party over");
  $(k, "[data-scene='0']").click(); await wait(); $(k, "[data-color='0']").click(); await wait(); is(k, 0, "the mark waits for the light");
  k.hass = H("on", { brightness: 255, color_mode: "hs", rgb_color: [255, 40, 30] }); is(k, -1, "a picked color is not a scene");
  fail = true; $(k, "[data-scene='0']").click(); await wait(); is(k, -1, "a failed tap marks nothing"); fail = false;

  // Buttons that say what they set are read straight from the light, no tap needed
  const d = await make({ ...cfg, scenes: [{ name: "Bright", service: "light.turn_on", data: { brightness_pct: 100, color_temp_kelvin: 4000 } },
    { name: "Dim", service: "script.dim", match: { brightness_pct: 30 } }, { name: "Night Light", service: "light.turn_on", data: { rgb_color: [255, 120, 0] } }, cfg.scenes[3]] }, H("on", warm(255, 4050)));
  is(d, 0, "brightness and warmth"); d.hass = H("on", warm(77)); is(d, 1, "match on a script button");
  d.hass = H("on", { brightness: 10, color_mode: "rgb", rgb_color: [250, 130, 5] }); is(d, 2, "color");
  d.hass = H("on", warm(160)); is(d, -1, "nothing matches"); d.hass = H("off", warm(77)); is(d, -1, "off");

  // Order, the big countdown and the one list for two matching days
  const day = (n) => { const t = new Date(); const x = new Date(t.getFullYear(), t.getMonth(), t.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const ev = (summary, a, b) => ({ summary, start: { date: day(a) }, end: { date: day(b) } });
  const cal = (events) => ({ callApi: async () => events, callWS: async () => ({ items: [{ uid: "a", summary: "Laundry", status: "needs_action" }] }) });
  const page = { ...cfg, kid: "Ben", calendar: "calendar.x", chores: "todo.c" };
  const p = await make(page, H("off", {}, cal([ev("Ben - Art Camp", 0, 2), ev("Countdown: Museum", 9, 10), ev("Countdown: Zoo <b>", 1, 2)]))); await wait();
  assert.deepStrictEqual($$(p, ".art, .status, .scenes, section, [data-bri], .sws").map((e) => (e.querySelector("h2") ? e.querySelector("h2").firstChild.textContent : e.getAttribute("class") || "slider")),
    ["art", "status", "scenes", "Counting Down", "My Day", "This Week's Chores", "Brightness", "slider", "Pick A Color", "sws"]);
  assert.deepStrictEqual($$(p, ".cd").map((e) => e.classList.contains("hero")), [true, false]);
  assert.strictEqual($(p, ".cd.hero b").textContent, "1 Sleep"); assert.strictEqual($(p, ".cd.hero span").textContent, "Zoo <b>");
  assert.deepStrictEqual($$(p, "[data-day] .lbl").map((e) => e.textContent), ["Today And Tomorrow"]);
  assert.strictEqual($$(p, "[data-day] .ev").length, 1);
  const q = await make(page, H("off", {}, cal([ev("Ben - Art Camp", 0, 1), ev("Ben - Swim", 1, 2)]))); await wait();
  assert.deepStrictEqual($$(q, "[data-day] .lbl").map((e) => e.textContent), ["Tomorrow"]);
  assert.strictEqual($$(q, "[data-day] .ev").length, 2); assert.ok(!$(q, ".cd"));
  console.log("ok kid lights page");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
