// The house map's sun, trees and holidays: shadows as long as the hour asks, shade under roofs, walls lit from the right side, a dark coat in a dark room, holidays by date, fireworks that start, end and clean up. Sample house only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom"), tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
// node test1617.js 2 runs one part only, so the four can run side by side; without a number all of them run
const part = Number(process.argv[2]) || 0, runs = (n) => !part || part === n;
(async () => {
  let calm = false;
  const make = async (fest, at, el, az, weather = "sunny") => {
    const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true }).window; let marks = 0;
    w.ImageData = class { constructor(d, a, b) { if (b === undefined) { b = a; a = d; d = new Uint8ClampedArray(a * b * 4); } this.data = d; this.width = a; this.height = b; } };
    w.matchMedia = () => ({ matches: calm, addEventListener() {}, removeEventListener() {} });
    w.HTMLCanvasElement.prototype.getContext = function () { const f = this.className === "fest"; return new Proxy({}, { get: (t, k) => k in t ? t[k] : k === "getImageData" ? (x, y, a, b) => ({ data: new Uint8ClampedArray(a * b * 4).fill(200) }) : k === "createRadialGradient" ? () => ({ addColorStop() {} }) : k === "stroke" || k === "fill" ? () => { if (f) marks++; } : () => {}, set: (t, k, v) => { t[k] = v; return true; } }); };
    w.Image = class { set src(p) { setTimeout(() => this.onload(), 1); } };
    for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
    await tick(); const real = Date.now, t0 = real(); let skew = at ? at.getTime() - t0 : 0; w.Date.now = () => real() + skew;
    const N = 400, c = w.document.createElement("wall-home-card"), sq = (a, b, d, e) => [[a, b], [d, b], [d, e], [a, e]];
    c.setConfig({ hero: { weather: "weather.a" }, sections: [], templates: {}, sheets: {}, wall: { idle: 60, wide: 1.26, map: { dir: "/media/local/x", size: [N, N], ...(fest ? { fest } : {}), sky: { house: sq(150, 150, 250, 250), carport: sq(80, 150, 150, 250), roofs: [sq(250, 180, 300, 220)], faces: [{ p: sq(150, 240, 250, 250), az: 180 }], trees: [[350, 60, 30]] }, layers: [{ file: "a.jpg", at: [0, 0, N, N], max: 0.02, base: 0 }] }, modes: [{ name: "Lights", icon: "mdi:a", items: [] }] } });
    w.document.body.appendChild(c);
    const put = async (e, a, wx = weather) => { c.hass = { user: { id: "u" }, states: { "weather.a": { state: wx, last_updated: String(Math.random()), attributes: { temperature: 57 } }, "sun.sun": { state: e > 0 ? "above_horizon" : "below_horizon", attributes: { elevation: e, azimuth: a } } }, callService: () => Promise.resolve(), callWS: (m) => Promise.resolve({ path: m.path }), connection: { subscribeMessage: () => Promise.resolve(() => {}) } }; await tick(900); };
    await put(el, az); for (let i = 0; i < 40 && !c._map.ready; i++) await tick(20); await put(el, az);
    const sum = (x, y) => { let t = 0; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) for (let j = 0; j < 3; j++) t += c._map.seen[((y + b) * N + x + a) * 4 + j]; return t / 243; };
    return { w, c, put, sum, marks: () => marks, jump: (d) => { skew = d.getTime() - real(); } };
  };
  if (runs(1)) { // the sun
  const A = await make(null, null, 32, 180); let s = A.sum;
  assert.ok(s(200, 90) < s(200, 330) * 0.7, `winter noon: shade north of the house ${s(200, 90)} ${s(200, 330)}`); assert.ok(s(20, 330) > 60, "the yard is bright to its edge"); const face = s(200, 245), roof = s(270, 200), open = s(100, 243);
  assert.ok(s(110, 158) < open * 0.8, `under the roof it is shade, its south end gets sun ${s(110, 158)} ${open}`); assert.ok(face > s(200, 200) + 8, "the south wall is in the sun");
  assert.deepStrictEqual([...A.c._map.sunOn(200, 200) || []], [], "no sun on a cat indoors"); const cat = A.c._map.sunOn(200, 350); assert.ok(cat[2] > 0.8 && cat[1] < -4, `a cat's shadow goes north ${cat}`); assert.ok(A.c._map.sunOn(200, 90)[2] < 0.2, "nor in the shade");
  { const N = 400, m = A.c._map, px = (away) => { const q = new Uint8ClampedArray(N * N * 4); m.gr = null; m.c.sky.solid = [[[100, 120], [130, 120], [130, 160], [100, 160]]]; m.outdoors(q, m.sky, away); return (x, y) => q[(y * N + x) * 4]; }, home = px(false), gone = px(true); assert.ok(home(115, 135) < 3 && home(60, 135) > 20, `no gravel on a car that sticks out ${home(115, 135)} ${home(60, 135)}`); assert.ok(gone(115, 135) > 20, "gravel again when it has left"); assert.strictEqual(home(115, 155), gone(115, 155)); m.gr = null; delete m.c.sky.solid; }
  const len = () => Math.hypot(...A.c._outside().off), noon = len(); await A.put(75, 180); assert.ok(len() < noon / 2, "short in summer"); await A.put(12, 250); assert.ok(len() > noon && A.c._outside().off[0] > 0, "long and to the east late in the day"); assert.ok(s(200, 245) < face, "and that wall has less of it");
  await A.put(32, 180, "cloudy"); assert.ok(s(200, 90) > s(200, 330) * 0.7, "clouds: hardly a shadow"); assert.strictEqual(A.c.style.getPropertyValue("--mapw"), "1.26fr"); assert.strictEqual(A.c._map.festEl, undefined, "no holidays unless asked for"); A.c.remove();
  // a tap draws only its own part again, and it comes out the same as the whole house drawn afresh
  { const B = await make(null, null, 32, 180), m = B.c._map, N = 400, px = (n, f) => Uint8Array.from({ length: n * 3 }, (_, i) => f(i)), lamp = (name, at, k) => ({ lamp: name, at, max: 0.9, px: px(at[2] * at[3], (i) => (i * k) % 200) });
    m.main = [...m.main, lamp("a", [160, 160, 80, 60], 7), lamp("b", [200, 180, 120, 90], 11), lamp("c", [60, 200, 60, 90], 5)]; m.c.awayAt = [90, 210, 40, 40]; m.away = [lamp("c", [90, 210, 40, 40], 3), { at: [90, 210, 40, 40], base: 0, max: 0.3, px: px(1600, () => 90) }]; m.mem = null;
    const lit = (...l) => new Map(l.map(([n, v]) => [n, [v, v * 0.8, v * 0.6]])), steps = [[lit(["a", 1]), false], [lit(["a", 1], ["b", 0.5]), false], [lit(["b", 0.5]), false], [lit(["b", 0.2], ["c", 1]), false], [lit(["c", 1]), true], [lit(["c", 0.3], ["a", 1]), true], [lit(["a", 1]), true]]; let bits = 0;
    for (const [want, away] of steps) { const one = m.mix(want, away, 0.5, "", m.sky), mem = m.mem; if (one.box) bits++; m.mem = null; const full = m.mix(want, away, 0.5, "", m.sky).next; m.mem = mem; let most = 0; for (let i = 0; i < full.length; i++) most = Math.max(most, Math.abs(full[i] - one.next[i])); assert.ok(most <= 1, `same picture ${most}`); }
    assert.strictEqual(bits, 5, "only a part, unless the car came or went"); B.c.remove(); }
  }
  if (runs(2)) { // holidays by date, each only on its own days
  const day = async (d, show) => { const X = await make({ show }, d, -30, 280), n = X.c._map.fest && X.c._map.fest.now; X.c.remove(); return n && n.name; };
  const all = await Promise.all([[2026, 11, 31], [2027, 0, 1], [2027, 0, 2], [2027, 1, 14], [2027, 2, 17], [2027, 2, 28], [2027, 2, 29], [2028, 3, 16], [2027, 6, 4], [2027, 9, 31], [2027, 10, 25], [2027, 10, 26], [2027, 11, 24], [2027, 7, 9]].map(([y, m, d]) => day(new Date(y, m, d, 20, 0, 5))));
  assert.deepStrictEqual(all.map((x) => x || ""), ["newyear", "newyear", "", "valentine", "patrick", "easter", "", "easter", "july", "halloween", "thanksgiving", "christmas", "christmas", ""]);
  }
  if (runs(3)) { // New Year's Eve: a show on the hour, then the count, the year, and it ends
  const E = await make({}, new Date(2026, 11, 31, 20, 0, 1), -30, 280), F = E.c._map.fest; await tick(3500); assert.ok(F.bits.length > 60, `sparks ${F.bits.length}`); assert.ok(E.marks() > 100); assert.ok(Number(E.c._map.els[0].style.opacity) < 1, "the house is darker behind them");
  E.jump(new Date(2026, 11, 31, 23, 59, 56)); await tick(700); assert.ok(F.bits.some((b) => b.to), "the last seconds are counted"); E.jump(new Date(2027, 0, 1, 0, 0, 0, 200)); await tick(900); assert.ok(F.wrote && F.bits.filter((b) => b.to).length > 100, "the year"); let most = 0; for (let i = 0; i < 30; i++) { await tick(100); most = Math.max(most, F.bits.length); } assert.ok(most < 6000, `not too many ${most}`);
  E.jump(new Date(2027, 0, 1, 3, 0, 0)); await tick(5200); assert.strictEqual(F.bits.length + F.jobs.length + F.flares.length, 0, "over in the night"); assert.strictEqual(Number(E.c._map.els[0].style.opacity), 1);
  // by day none; a page that is gone draws nothing
  E.jump(new Date(2027, 0, 1, 13, 0, 0)); await E.put(35, 190); F.next = 0; await tick(800); assert.strictEqual(F.bits.length, 0, "no fireworks by day"); E.c.remove(); await tick(500); const n = E.marks(); await tick(600); assert.strictEqual(E.marks(), n);
  }
  if (runs(4)) { // reduced motion: lights only
  calm = true; const Q = await make({}, new Date(2026, 11, 31, 20, 0, 1), -30, 280); await tick(800); assert.strictEqual(Q.c._map.fest.bits.length, 0); assert.ok(Q.marks() > 0); Q.c.remove(); }
  console.log("test1617 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
