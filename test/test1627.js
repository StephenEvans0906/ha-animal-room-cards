// The light in the charging cable: a canvas of its own, as small as the cable, in the right place; it stops and is wiped when charging ends. Sample numbers only.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), src = fs.readFileSync(path.join(__dirname, "../cards/scene-cards.js"), "utf8"), i = src.indexOf("    flow(still, off) {"), j = src.indexOf("    floors(here, rooms) {", i); assert.ok(i > 0 && j > i);
let timers = [], drawn = 0, wiped = 0; const M = new Function("clamp", "beat", "setTimeout", `return {${src.slice(i, j)}}`)((v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), (ms) => ms, (f, ms) => timers.push([f, ms]));
const g = { clearRect() { wiped++; }, save() {}, restore() {}, translate(x, y) { this.at = [x, y]; } }, el = { width: 1, height: 1, style: {}, isConnected: true, getContext: () => g }, G = { flows: true, cable: [340, 330, 336, 382, 325, 465, 299, 419], current(c, k) { assert.strictEqual(k, this.cable); drawn++; } };
const m = Object.assign(M, { flowEl: el, go: G, c: { size: [1200, 1400], view: [0, 40, 1200, 1300] } }); let hide = false; const off = () => hide;
m.flow(false, off); assert.strictEqual(drawn, 1); assert.ok(el.width * el.height < (1200 * 1400) / 100, `small: ${el.width}x${el.height}`); assert.deepStrictEqual(g.at, [-283, -314]); assert.strictEqual(el.style.left, `${((283 / 1200) * 100).toFixed(4)}%`); assert.strictEqual(el.style.top, `${(((314 - 40) / 1300) * 100).toFixed(4)}%`);
m.flow(false, off); assert.strictEqual(timers.length, 1, "one clock only"); const next = () => { const [f, ms] = timers.shift(); f(); return ms; }; assert.ok(next() >= 66); assert.strictEqual(drawn, 2);
hide = true; next(); assert.strictEqual(drawn, 2, "nobody looks: nothing drawn"); assert.strictEqual(timers[0][1], 1500); hide = false; next(); assert.strictEqual(drawn, 3);
const n = wiped; G.flows = false; next(); assert.ok(wiped > n && timers.length === 0, "done charging: wiped and stopped"); m.flow(false, off); assert.strictEqual(timers.length, 0); G.flows = true; m.flow(true, off); assert.strictEqual(timers[0][1], 30000, "reduced motion: a still picture");
console.log("test1627 ok");
