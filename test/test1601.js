// Thermostat pop-up: the number follows the finger, one command goes out, no message for each tap (cards/scene-cards.js). Sample names only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window;
const tick = (ms = 45) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  // timers on a hand-wound clock
  let now = 1e6, id = 0; const q = new Map(), real = w.setTimeout.bind(w);
  w.Date.now = () => now; w.setTimeout = (f, ms = 0) => { if (ms < 500) return real(f, ms); q.set(++id + 1e6, { f, at: now + ms }); return id + 1e6; }; const rc = w.clearTimeout.bind(w); w.clearTimeout = (i) => { q.delete(i) || rc(i); };
  const pass = async (ms) => { now += ms; for (const [i, t] of [...q]) if (t.at <= now) { q.delete(i); t.f(); } await tick(); };
  const calls = [], toasts = []; let fail = false;
  const c = w.document.createElement("scene-home-card"), dial = { entity: "climate.t", service: "script.set", limits: { heat: [64, 76] } };
  c.setConfig({ templates: { big: "a", step: "b", line: "c" }, look: "ember", scene: {}, hero: {}, sections: [], sheets: { heat: { title: "Heat", big_t: "big", line_t: "line", step_t: "step", dial, items: [{ name: "Off", tap: { action: "perform", service: "x.y" } }] } } });
  w.document.body.appendChild(c); c.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const hass = (t, state = "heat") => ({ user: { id: "u" }, states: { "climate.t": { state, attributes: { temperature: t } } }, callService: (...a) => { calls.push(a); return fail ? Promise.reject(new Error("no")) : Promise.resolve(); }, callWS: () => Promise.resolve({ items: [] }), callApi: () => Promise.resolve([]), connection: { subscribeMessage: () => Promise.resolve(() => {}), addEventListener() {}, removeEventListener() {} } });
  const report = async (t, state) => { c.hass = hass(t, state); Object.assign(c._tplVals, { big: t === null ? "Off" : t + "\u00b0", step: t === null ? "False" : "True", line: "70\u00b0 Now" }); c._requestRender(true); await tick(); };
  const r = { querySelector: (x) => c.shadowRoot.querySelector(x), querySelectorAll: (x) => c.shadowRoot.querySelectorAll(x) }, num = () => r.querySelector(".sv b").textContent, line = () => r.querySelector(".sl").textContent, press = (up) => r.querySelector(`.sv [aria-label=${up ? "Up" : "Down"}]`).click();
  await report(68); c._executeTap({ action: "sheet", sheet: "heat" }); await tick();
  assert.strictEqual(num(), "68\u00b0");
  // five quick taps: shown at once, one command with the last number, nothing on screen about it
  for (let i = 1; i <= 5; i++) { press(true); assert.strictEqual(num(), `${68 + i}\u00b0`); }
  assert.strictEqual(line(), "Setting\u2026"); assert.strictEqual(calls.length, 0, "waits until the taps stop");
  await pass(1000); assert.deepStrictEqual(JSON.parse(JSON.stringify(calls)), [["script", "set", { temperature: 73 }]]);
  await report(68); assert.strictEqual(num(), "73\u00b0", "an old reading does not pull the number back");
  await report(73); assert.strictEqual(num(), "73\u00b0"); assert.strictEqual(line(), "70\u00b0 Now"); assert.deepStrictEqual(toasts, []);
  // more taps while the first change is on its way: the last one wins
  press(false); await pass(1000); press(false); await pass(1000); await report(72); assert.strictEqual(num(), "71\u00b0"); await report(71); assert.strictEqual(line(), "70\u00b0 Now");
  assert.deepStrictEqual(calls.slice(1).map((x) => x[2].temperature), [72, 71]);
  // up and back down is not left hanging
  press(true); press(false); await pass(1000); assert.strictEqual(line(), "70\u00b0 Now"); await pass(31000); assert.deepStrictEqual(toasts, []);
  // limits
  for (let i = 0; i < 12; i++) press(true); assert.strictEqual(num(), "76\u00b0"); for (let i = 0; i < 20; i++) press(false); assert.strictEqual(num(), "64\u00b0"); await pass(1000); assert.strictEqual(calls.at(-1)[2].temperature, 64); await report(64);
  // a page update between finger down and up must not replace the button
  const b = r.querySelector(".sv .so"); await report(64); assert.strictEqual(r.querySelector(".sv .so"), b);
  // no answer, or a failure: says so once and shows the true number
  press(true); await pass(1000); await pass(31000); assert.deepStrictEqual(toasts, ["The Thermostat Didn't Answer"]); assert.strictEqual(num(), "64\u00b0");
  fail = true; press(true); await pass(1000); assert.strictEqual(toasts.length, 2); assert.strictEqual(num(), "64\u00b0"); fail = false;
  // closing the pop-up right after a tap still sends it
  const n = calls.length; press(true); c._closeSheet(); await pass(1000); assert.strictEqual(calls.length, n + 1);
  await report(null, "off"); c._executeTap({ action: "sheet", sheet: "heat" }); await tick(); assert.strictEqual(r.querySelectorAll(".sv .so").length, 0);
  console.log("test1601 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
