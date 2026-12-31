// Pop-up buttons answer a tap at once: a script says "done" only when it is finished, which can take many seconds.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom"), tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true }).window;
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  const fan = (name, minutes) => ({ name, tap: { action: "perform", service: "script.fan", data: { minutes }, toast: `Fan Sent ${name}`, wait: "Starting The Fan…" } });
  const c = w.document.createElement("scene-home-card"), said = [], calls = []; let buzz = 0;
  w.addEventListener("haptic", () => buzz++); c.addEventListener("hass-notification", (e) => said.push(e.detail.message));
  c.setConfig({ hero: { weather: "weather.a" }, templates: { line: "{{ x }}" }, sections: [], sheets: { fan: { title: "Fan", line_t: "line", items: [fan("1 Hour", 60), fan("8 Hours", 480)] } } });
  w.document.body.appendChild(c);
  c.hass = { user: { id: "u" }, states: { "weather.a": { state: "sunny", attributes: { temperature: 60 } } }, callWS: () => Promise.resolve({}), callService: (d, s, data) => new Promise((ok, no) => calls.push({ d, s, data, ok, no })), connection: { subscribeMessage: (f, m) => { if (m.type === "render_template") setTimeout(() => f({ result: "Back To Normal After" }), 1); return Promise.resolve(() => {}); } } };
  await tick(60);
  const all = () => [...c.shadowRoot.querySelectorAll(".sheet .sg .so")], line = () => c.shadowRoot.querySelector(".sheet .sl").textContent, cls = () => all().map((b) => (b.classList.contains("going") ? "going" : b.classList.contains("sent") ? "sent" : "-")).join(" "), press = (n) => all()[n].click();
  c._executeTap({ action: "sheet", sheet: "fan" }); await tick(); assert.strictEqual(all().length, 2); assert.strictEqual(cls(), "- -"); assert.strictEqual(line(), "Back To Normal After");
  // at once, long before the script is finished
  press(1); await tick(); assert.strictEqual(cls(), "- going"); assert.strictEqual(all()[1].getAttribute("aria-busy"), "true"); assert.strictEqual(line(), "Starting The Fan…"); assert.strictEqual(buzz, 1); assert.deepStrictEqual([calls.length, calls[0].d, calls[0].s, calls[0].data.minutes], [1, "script", "fan", 480]);
  await tick(800); assert.deepStrictEqual(said, [], "the pop-up says it, no message on top"); assert.strictEqual(cls(), "- going");
  calls[0].ok(); await tick(); assert.strictEqual(cls(), "- sent"); assert.strictEqual(line(), "Back To Normal After"); assert.deepStrictEqual(said, ["Fan Sent 8 Hours"]);
  await tick(2600); assert.strictEqual(cls(), "- -");
  // changed your mind: the last one counts, and the first finishing does not clear it
  press(0); await tick(); press(1); await tick(); assert.strictEqual(cls(), "- going"); calls[1].ok(); await tick(); assert.strictEqual(cls(), "- going"); calls[2].ok(); await tick(); assert.strictEqual(cls(), "- sent");
  // many quick taps: all are sent, one button is lit
  await tick(2600); const n = calls.length; for (let i = 0; i < 6; i++) { press(0); await tick(5); } assert.strictEqual(calls.length, n + 6); await tick(); assert.strictEqual(cls(), "going -");
  // it failed
  calls[calls.length - 1].no(new Error("No Answer")); await tick(); assert.strictEqual(cls(), "- -"); assert.strictEqual(said.pop(), "Failed: No Answer");
  // closed while it runs, and outside a pop-up a slow one says so
  press(1); await tick(); c._closeSheet(); calls[calls.length - 1].ok(); await tick(); assert.strictEqual(said.pop(), "Fan Sent 8 Hours");
  said.length = 0; c._executeTap(fan("1 Hour", 60).tap); await tick(300); assert.deepStrictEqual(said, []); await tick(500); assert.deepStrictEqual(said, ["Starting The Fan…"]); calls[calls.length - 1].ok(); await tick(); assert.strictEqual(said.pop(), "Fan Sent 1 Hour");
  console.log("test1616 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
