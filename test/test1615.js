// Cats on the wall map: they stay where they may be, use the doors, keep out of the rain and off a truck that left, never jump, and stop when nobody could see them. Sample house only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom"), tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true }).window; let strokes = 0;
  w.ImageData = class { constructor(d, a, b) { if (b === undefined) { b = a; a = d; d = new Uint8ClampedArray(a * b * 4); } this.data = d; this.width = a; this.height = b; } };
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.HTMLCanvasElement.prototype.getContext = function () { const cat = this.className === "cats"; return new Proxy({}, { get: (t, k) => k in t ? t[k] : k === "getImageData" ? (x, y, a, b) => ({ data: new Uint8ClampedArray(a * b * 4).fill(90) }) : k === "stroke" ? () => { if (cat) strokes++; } : () => {}, set: (t, k, v) => { t[k] = v; return true; } }); };
  w.Image = class { set src(p) { setTimeout(() => this.onload(), 1); } };
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  await tick();
  const N = 300, c = w.document.createElement("wall-home-card"), cats = { list: [{ coat: "tabby", out: true }, { coat: "plain", fluff: 1 }, { coat: "patch", fluff: 0.5 }],
    nodes: { a: [60, 60], b: [140, 60], c: [140, 140], doorin: [60, 140], doorout: [20, 140, "out"], y1: [20, 240, "out"], y2: [200, 260, "out"] }, links: ["a b", "b c", "c doorin", "a doorin", "doorin doorout", "doorout y1", "y1 y2"], doors: ["doorin doorout"],
    spots: [{ at: "b", xy: [180, 60], do: ["sleep", "knead"] }, { at: "a", do: ["sleep", "wash", "play"] }, { at: "c", do: ["watch", "loaf", "roll"] }, { at: "y1", xy: [70, 230], do: ["sleep"], truck: true, dry: true }, { at: "y2", do: ["sit", "play"] }, { at: "y1", do: ["loaf"], dry: true }] };
  c.setConfig({ hero: { weather: "weather.a" }, sections: [], templates: { gone: "{{ g }}" }, sheets: {}, wall: { idle: 60, map: { dir: "/media/local/x", size: [N, N], away_t: "gone", cats, sky: { house: [[40, 40], [200, 40], [200, 200], [40, 200]] }, layers: [{ file: "a.jpg", at: [0, 0, N, N], max: 1, base: 0 }] }, modes: [{ name: "Lights", icon: "mdi:a", items: [{ name: "Den", entity: "light.den", area: [[40, 40], [90, 40], [90, 90]], tap: {} }] }] } });
  w.document.body.appendChild(c);
  const hear = {}, conn = { subscribeMessage: (f, m) => { if (m.type === "render_template") { (hear[m.template] = hear[m.template] || []).push(f); setTimeout(() => f({ result: "False" }), 1); } return Promise.resolve(() => {}); } };
  const put = async (state) => { c.hass = { user: { id: "u" }, states: { "light.den": { state: "off", attributes: {} }, "weather.a": { state, last_updated: String(Math.random()), attributes: { temperature: 57 } }, "sun.sun": { state: "above_horizon", attributes: { elevation: 30, azimuth: 180 } } }, callService: () => Promise.resolve(), callWS: (m) => Promise.resolve({ path: m.path }), connection: conn }; await tick(60); };
  await put("sunny"); for (let i = 0; i < 40 && !c._map.ready; i++) await tick(20); await tick(200); const L = c._map.life; assert.ok(L, "the cats are there"); assert.strictEqual(L.cats.length, 3); assert.ok(strokes > 60, "and drawn");
  assert.deepStrictEqual([...c.shadowRoot.querySelectorAll(".hm .fit canvas")].map((x) => x.className), ["", "cats", "fx"], "rain falls over them"); assert.strictEqual(c._map.fxEl.className, "fx");
  // six hours, quickly
  const out = (q) => cats.nodes[q.at][2] === "out", seen = new Set(), acts = new Set(); let was = L.cats.map((q) => [q.x, q.y]), far = 0, faint = 1;
  const run = (hours, each) => { for (let i = 0; i < hours * 3600 * 15; i++) { L.tick(1 / 15); L.cats.forEach((q, n) => { far = Math.max(far, Math.hypot(q.x - was[n][0], q.y - was[n][1])); was[n] = [q.x, q.y]; acts.add(q.act); if (out(q)) seen.add(n); if (n === 0) { seen.add(out(q) ? "yard" : "home"); faint = Math.min(faint, q.fade); } const p = L.pose(q); assert.ok([p.x, p.y, p.a, p.len === undefined ? 1 : p.len].every(Number.isFinite), q.act); }); if (each) each(i); } };
  run(6); assert.ok(!seen.has(1) && !seen.has(2), "two of them never go outside"); assert.ok(seen.has("yard") && seen.has("home"), "one comes and goes"); assert.ok(faint < 0.1, "through the door"); assert.ok(far < 20, `no jumps ${far}`);
  for (const a of ["walk", "sleep", "stretch", "sit", "wash", "play", "watch", "loaf"]) assert.ok(acts.has(a), a);
  await put("rainy"); assert.strictEqual(L.world.rain, true); let wet = 0; run(1, (i) => { const q = L.cats[0]; if (i > 1500 && out(q) && !["walk", "stretch"].includes(q.act) && !q.hop && !(q.want && q.want.dry)) wet++; }); assert.strictEqual(wet, 0, "not in the rain");
  (hear["{{ g }}"] || []).forEach((f) => f({ result: "True" })); await tick(80); assert.strictEqual(L.world.away, true); let ghost = 0; run(2, (i) => { if (i > 900 && L.cats[0].spot && L.cats[0].spot.truck) ghost++; }); assert.strictEqual(ghost, 0, "not on a truck that left");
  // gone from the page: no more drawing
  c.remove(); await tick(400); const s = strokes; await tick(500); assert.strictEqual(strokes, s, "stops when it is gone");
  console.log("test1615 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
