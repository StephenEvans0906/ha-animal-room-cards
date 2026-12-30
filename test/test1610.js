// Wall page: map.view shows a part of the house picture; the picture, the taps and the shape of the map move together. Sample names only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom"), tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true }).window;
  w.ImageData = class { constructor(d, a, b) { if (b === undefined) { b = a; a = d; d = new Uint8ClampedArray(a * b * 4); } this.data = d; this.width = a; this.height = b; } };
  w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {}, getImageData: (x, y, a, b) => ({ data: new Uint8ClampedArray(a * b * 4).fill(90) }), putImageData() {} });
  w.Image = class { set src(p) { setTimeout(() => this.onload(), 1); } };
  w.loadCardHelpers = async () => ({ createCardElement: () => w.document.createElement("div") });
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  const make = async (extra) => {
    const c = w.document.createElement("wall-home-card");
    c.setConfig({ hero: {}, sections: [], wall: { map: { dir: "/media/local/x", size: [10, 20], ...extra, layers: [{ file: "a.jpg", at: [0, 0, 10, 20], max: 1, base: 0 }] }, modes: [{ name: "Lights", icon: "mdi:a", items: [{ name: "Den", entity: "light.den", area: [[0, 5], [4, 5], [4, 9]], tap: { action: "none" } }] }] } });
    w.document.body.appendChild(c);
    c.hass = { user: { id: "u" }, states: { "light.den": { state: "off", attributes: {} } }, callService: async () => {}, callWS: async (m) => ({ path: m.path }), connection: { connected: true, subscribeMessage: async () => () => {}, addEventListener() {}, removeEventListener() {} } };
    for (let i = 0; i < 40 && (!c._map || c._map.busy); i++) await tick(20);
    await tick();
    const hm = c.shadowRoot.querySelector(".hm"), out = { box: hm.querySelector(".fit svg").getAttribute("viewBox"), v: Object.fromEntries(["--ar", "--cx", "--cy", "--cw", "--ch"].map((k) => [k, hm.style.getPropertyValue(k).trim()])), canvas: hm.querySelectorAll(".fit canvas").length };
    c.remove(); return out;
  };
  assert.deepStrictEqual(await make({}), { box: "0 0 10 20", v: { "--ar": "0.5", "--cx": "0%", "--cy": "0%", "--cw": "100%", "--ch": "100%" }, canvas: 1 }, "without view: the whole picture");
  // 16 of the 20 high, from 2 down: the picture is 125% as high as the window and starts 12.5% above it
  assert.deepStrictEqual(await make({ view: [0, 2, 10, 16] }), { box: "0 2 10 16", v: { "--ar": "0.625", "--cx": "0%", "--cy": "-12.5%", "--cw": "100%", "--ch": "125%" }, canvas: 1 });
  console.log("test1610 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
