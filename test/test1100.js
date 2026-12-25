// What a page says: one count of what needs a person, named holidays, real camera times, no dead buttons, asking before a package is checked off. Sample names only.
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : ""), tick = (ms = 45) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  const NOW = new w.Date(2026, 11, 24, 19).getTime();
  w.Date.now = () => NOW;
  const calls = [], items = [
    { uid: "1", summary: "Mystery Box", status: "needs_action" }, { uid: "2", summary: "Mystery Box", status: "needs_action" },
    { uid: "3", summary: "Lamp", status: "needs_action", due: "2026-12-27", description: "Shipped · Shop\nStatus: Shipped\nCarrier: USPS" }];
  const mk = (tag, cfg, states = {}, extra = {}) => {
    const c = w.document.createElement(tag);
    c.setConfig(cfg);
    w.document.body.appendChild(c);
    c.hass = { user: { id: "u1" }, states, callService: (...a) => { calls.push(a); return Promise.resolve(); }, callWS: () => Promise.resolve({ items }), callApi: () => Promise.resolve([]),
      connection: { subscribeMessage: () => Promise.resolve(() => {}), addEventListener() {}, removeEventListener() {} }, ...extra };
    return c;
  };
  const set = (c, v) => { Object.assign(c._tplVals, v); c._requestRender(true); };

  // ---- One count: alert lines plus rows marked as needing someone
  const home = mk("scene-home-card", {
    templates: { at: "a", t: "b", n: "c", who: "d", feed: "e", step: "f", big: "g" }, look: "ember", scene: {},
    hero: { attention_t: "at" }, sheets: { heat: { title: "Heat", step_t: "step", big_t: "big", minus: { action: "perform", service: "x.y" }, plus: { action: "perform", service: "x.y" } } },
    sections: [
      { type: "rows", now: true, title: "Now", skip: "Tanks Off", rows: [{ big: "1", text: "Tanks Off", sub_t: "who" }, { big: "46%", text: "Car Needs Plugging In", show_t: "t", need_t: "n" }] },
      { type: "animals", title: "Animals", summary_t: "who", tag_t: "feed" }],
  });
  const r = home.shadowRoot, rows = () => [...r.querySelectorAll(".nw")].map(txt), animals = () => txt(r.querySelector(".li"));
  set(home, { at: "1 Of 9 Tanks Off", t: "True", n: "True", who: "Rex", feed: "Next Feeding Sat" });
  assert.strictEqual(txt(r.querySelector("h1")), "2 Things Need You");
  assert.deepStrictEqual(rows(), ["1Tanks OffRex", "46%Car Needs Plugging In"]);
  assert.strictEqual(animals(), "Next Feeding Sat", "the name is not said twice");
  set(home, { n: "False" }); // charging: worth showing, nothing to do
  assert.strictEqual(txt(r.querySelector("h1")), "1 Of 9 Tanks Off");
  assert.deepStrictEqual(rows(), ["46%Car Needs Plugging In"]); assert.strictEqual(animals(), "RexNext Feeding Sat");
  set(home, { at: "", n: "True" });
  assert.strictEqual(txt(r.querySelector("h1")), "Car Needs Plugging In"); assert.deepStrictEqual(rows(), ["1Tanks OffRex"], "the headline says it");
  set(home, { t: "False" }); assert.strictEqual(txt(r.querySelector("h1")), "All Good");

  // ---- No up and down buttons while they would do nothing
  set(home, { big: "Off", step: "False" }); home._executeTap({ action: "sheet", sheet: "heat" }); await tick();
  assert.strictEqual(r.querySelectorAll(".sv .so").length, 0);
  set(home, { step: "True" }); await tick(); assert.strictEqual(r.querySelectorAll(".sv .so").length, 2);

  // ---- Named days are listed, once, and never as a dot
  const cal = async (events) => {
    const c = w.document.createElement("month-card"); c.setConfig({ calendars: [{ entity: "calendar.a", name: "House" }], marks: [{ date: "12-25", text: "*", name: "Christmas" }, { date: "12-31", text: "!" }] });
    w.document.body.appendChild(c); c.hass = { callApi: async () => events }; await tick(); return c.shadowRoot;
  };
  const day = (title) => ({ summary: title, start: { date: "2026-12-25" }, end: { date: "2026-12-26" } });
  let k = await cal([day("Pay Day")]);
  const soon = (x) => [...x.querySelectorAll("section")].pop();
  assert.ok(/Christmas.*Pay Day/.test(txt(soon(k)))); assert.strictEqual(k.querySelectorAll('[data-day="2026-12-25"] .dots u').length, 1);
  assert.ok(k.querySelector('[data-day="2026-12-25"]').getAttribute("aria-label").includes("Christmas"));
  assert.strictEqual(txt(soon(await cal([day("Christmas Day")]))).match(/Christmas/g).length, 1);

  // ---- A camera that only reconnected keeps the time of its last real picture
  w.Image = class { set src(v) { this._s = v; setTimeout(() => this.onload(), 0); } get src() { return this._s; } };
  const back = NOW - 9e5, shot = NOW - 3 * 36e5, camSt = { state: "idle", last_changed: new Date(back).toISOString(), attributes: { entity_picture: "/p" } };
  const cams = async (history) => {
    const c = w.document.createElement("swipe-cams-card"); c.setConfig({ items: [{ name: "Gate", entity: "camera.g", fallback: "image.g" }] }); w.document.body.appendChild(c);
    c.hass = { states: { "camera.g": camSt }, callWS: async (m) => { assert.strictEqual(m.type, "history/history_during_period"); return history; } }; await tick(); return txt(c.shadowRoot.querySelector("em"));
  };
  const gone = [{ s: "idle", lu: (NOW - 9e6) / 1000 }, { s: "unavailable", lu: back / 1000 - 2 }, { s: "idle", lu: back / 1000 }];
  assert.ok((await cams({ "camera.g": gone, "image.g": [{ s: new Date(shot).toISOString(), lu: shot / 1000 }, { s: "unknown", lu: back / 1000 }] })).includes("4:00 PM"));
  assert.strictEqual(await cams({ "camera.g": gone }), "Last Picture", "no known time: none is made up");
  assert.ok((await cams({ "camera.g": [{ s: "streaming", lu: back / 1000 - 9 }, { s: "idle", lu: back / 1000 }] })).includes("6:45 PM"), "a live view leaves a real picture");

  // ---- Plain home card: same-name packages share a line; a tap asks first
  const plain = mk("home-card", { templates: {}, sections: [{ type: "packages", title: "Packages", entity: "todo.p" }] }, { "todo.p": { state: "3", attributes: {} } });
  await tick(80);
  const li = () => [...plain.shadowRoot.querySelectorAll(".li")];
  assert.deepStrictEqual(li().map(txt), ["SundayLampUSPS", "Mystery Box2 ›"]);
  li()[0].click(); assert.strictEqual(calls.length, 0, "asks first");
  const q = plain.shadowRoot.querySelector(".modal-q").textContent;
  assert.ok(q.includes("Lamp") && q.includes("Expected Sunday, Dec 27 · USPS") && q.includes("Did it arrive?"));
  plain.shadowRoot.querySelector('[data-modal="cancel"]').click(); await tick(); assert.strictEqual(calls.length, 0);
  li()[0].click(); plain.shadowRoot.querySelector('[data-modal="confirm"]').click(); await tick();
  assert.strictEqual(calls[0][1], "update_item"); assert.strictEqual(calls[0][2].item, "3"); assert.strictEqual(calls[0][2].status, "completed");
  assert.strictEqual(calls[0][2].description, "Delivered · Shop\nStatus: Delivered\nCarrier: USPS");
  console.log("test1100 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
