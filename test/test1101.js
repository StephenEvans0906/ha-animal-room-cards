// Lists that failed to load say so, today's real high and low and room names on a narrow screen. Sample names only.
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : ""), tick = (ms = 45) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const f of ["home-card.js", "year-review-card.js", "kid-lights-card.js"]) w.eval(fs.readFileSync(path.join(__dirname, "../cards", f), "utf8"));
  w.eval(fs.readFileSync(path.join(__dirname, "../dist/scene-cards.js"), "utf8"));
  await tick();
  const NOW = new w.Date(2026, 11, 24, 19).getTime();
  w.Date.now = () => NOW;
  let fail = true;
  const items = { "todo.a": [{ uid: "1", summary: "Water Plants", status: "needs_action" }], "todo.p": [] };
  const add = (tag, cfg, hass) => { const c = w.document.createElement(tag); c.setConfig(cfg); w.document.body.appendChild(c); c.hass = hass; return c; };
  const conn = { subscribeMessage: () => Promise.resolve(() => {}), addEventListener() {}, removeEventListener() {} };
  const base = { user: { id: "u" }, connection: conn, callService: () => Promise.resolve(), callWS: async (m) => { if (fail) throw new Error("x"); return { items: items[m.entity_id] || [] }; } };

  // ---- A list that failed says so and tries again; it never claims to be empty
  const later = [], real = w.setTimeout;
  w.setTimeout = (f, ms) => (ms === 30000 ? later.push(f) : real(f, ms));
  for (const [tag, extra] of [["home-card", {}], ["scene-home-card", { look: "ember", scene: {} }]]) {
    fail = true; later.length = 0;
    const c = add(tag, { templates: {}, ...extra, sections: [{ type: "todo", title: "Jobs", entity: "todo.a" }, { type: "packages", title: "Packages", entity: "todo.p" }] }, { ...base, states: { "todo.a": { state: "1", attributes: {} }, "todo.p": { state: "0", attributes: {} } } });
    await tick(90);
    let t = txt(c.shadowRoot.querySelector(".wrap") || c.shadowRoot);
    assert.strictEqual(t.match(/Couldn't Load/g).length, 2, tag + ": " + t); assert.ok(!/Loading|Nothing On The Way/.test(t));
    assert.strictEqual(later.length, 2, "one retry for each list");
    fail = false; later.splice(0).forEach((f) => f()); await tick(90);
    t = txt(c.shadowRoot.querySelector(".wrap") || c.shadowRoot);
    assert.ok(/Water Plants/.test(t) && /Nothing On The Way/.test(t) && !/Couldn't/.test(t), t);
  }
  w.setTimeout = real;

  // ---- The high for today comes from the sensor that remembers it, only on its own day
  const wx = (day) => {
    const c = add("home-card", { templates: {}, sections: [{ type: "weather", title: "Weather", entity: "weather.h", today: "sensor.t" }] }, { ...base, states: { "weather.h": { state: "sunny", attributes: {} }, "sensor.t": { state: "59", attributes: { day, high: 59, low: 43.6 } } } });
    c._forecasts["weather.h"] = [{ datetime: "2026-12-24", condition: "sunny", temperature: 52, templow: 44 }, { datetime: "2026-12-25", condition: "sunny", temperature: 69, templow: 40 }];
    c._requestRender(true); return [...c.shadowRoot.querySelectorAll(".days > div")].map(txt);
  };
  assert.deepStrictEqual(wx("2026-12-24"), ["Thu59°44°", "Fri69°40°"]);
  assert.deepStrictEqual(wx("2026-12-23"), ["Thu52°44°", "Fri69°40°"], "yesterday's numbers are not used");

  // ---- Year In Review: a failure is not an empty year
  const year = async (ws) => { const c = add("year-review-card", { store: "todo.y", visits: "todo.v", odometer: "sensor.o" }, { ...base, states: {}, callWS: ws }); await tick(60); return txt(c.shadowRoot.querySelector(".wrap")); };
  assert.ok(/Couldn't Load The Year/.test(await year(async () => { throw new Error("x"); })));
  assert.ok(/Nothing Saved For 2026 Yet/.test(await year(async (m) => (/todo/.test(m.type) ? { items: [] } : {}))));
  const some = await year(async (m) => { if (m.type.startsWith("todo")) throw new Error("x"); return { "sensor.o": [{ start: NOW, change: 40 }] }; });
  assert.ok(/40/.test(some) && /Some Numbers Didn't Load/.test(some), some);

  // ---- A long room name gets a smaller size instead of breaking
  const kid = add("kid-lights-card", { name: "Christopher's", light: "light.a", entity: "light.a" }, { ...base, states: { "light.a": { state: "on", attributes: {} } } });
  assert.strictEqual(kid.shadowRoot.querySelector("h1").style.getPropertyValue("--n"), "13");
  console.log("test1101 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
