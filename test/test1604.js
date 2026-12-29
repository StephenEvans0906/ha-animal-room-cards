// wall-frame-card: shows another dashboard's first card, puts the side menu away once, and tries again after a failure. Sample names only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window, tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  const later = [], real = w.setTimeout.bind(w); w.setTimeout = (f, ms = 0) => (ms === 10000 ? later.push(f) : real(f, ms));
  w.eval(`customElements.define("fake-card", class extends HTMLElement { setConfig(c) { this.c = c; } set hass(h) { this.n = (this.n || 0) + 1; this.h = h; } })`);
  const asked = [], docks = []; let fail = false;
  w.document.body.addEventListener("hass-dock-sidebar", (e) => docks.push(e.detail.dock));
  const hass = (dock) => ({ dockedSidebar: dock, callWS: (m) => { asked.push(m); return fail ? Promise.reject(new Error("no")) : Promise.resolve({ views: [{ cards: [{ type: "custom:fake-card", x: 1 }] }] }); } });
  const make = (dock) => { const c = w.document.createElement("wall-frame-card"); c.setConfig({ from: "den-wall", hide_menu: true }); c.hass = hass(dock); w.document.body.appendChild(c); return c; };
  assert.throws(() => w.document.createElement("wall-frame-card").setConfig({}));
  const c = make("docked"); c.hass = hass("docked"); await tick();
  assert.strictEqual(asked.length, 1); assert.strictEqual(asked[0].url_path, "den-wall"); assert.strictEqual(asked[0].type, "lovelace/config");
  const k = c.firstElementChild; assert.strictEqual(k.localName, "fake-card"); assert.strictEqual(k.c.x, 1); assert.deepStrictEqual(docks, ["always_hidden"], "once, even when set before it is on the page");
  for (let i = 0; i < 5; i++) c.hass = hass("docked"); assert.strictEqual(k.n, 6); assert.strictEqual(c.firstElementChild, k); assert.strictEqual(docks.length, 1, "opening the menu again is left alone"); assert.strictEqual(asked.length, 1);
  make("always_hidden"); await tick(); assert.strictEqual(docks.length, 1);
  // a failure says so and tries again by itself
  fail = true; const b = make("always_hidden"); await tick(); assert.match(b.textContent, /Trying Again/); const n = asked.length; b.hass = hass("always_hidden"); await tick(); assert.strictEqual(asked.length, n, "no hammering");
  fail = false; b.hass = hass("always_hidden"); later.pop()(); await tick(); assert.strictEqual(b.firstElementChild.localName, "fake-card");
  console.log("test1604 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
