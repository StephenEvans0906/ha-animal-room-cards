// The tree is made of soft leaves that stay inside its crown, and the smile turns up at the corners. Sample data only.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), src = fs.readFileSync(path.join(__dirname, "../cards/scene-cards.js"), "utf8"), cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
const M = new Function("clamp", `return {${cut("    ground() {", "    // Where water stands")}}`)((v, a = 0, b = 1) => Math.min(b, Math.max(a, v)));
const T = [[250, 130, 70], [390, 20, 60]], sky = { house: [[20, 20], [120, 20], [120, 120], [20, 120]], trees: T }, go = (s) => ({ ...M, c: { size: [400, 260], sky: s } }).ground(), t0 = Date.now(), G = go(sky), ms = Date.now() - t0;
let soft = 0, full = 0, out = 0, kinds = new Set(), up = [0, 0], down = [0, 0];
for (let y = 0; y < 260; y++) for (let x = 0; x < 400; x++) { const n = y * 400 + x, c = G.cover[n]; if (!c) continue; if (T.every(([a, b, r]) => Math.hypot(x - a, y - b) > r * 1.3)) out++; if (c > 250) full++; else soft++; if (c > 128) kinds.add(G.kind[n]); const d = x - 250 + y - 130; if (Math.hypot(x - 250, y - 130) < 60) { const q = d < -40 ? up : d > 40 ? down : null; if (q) { q[0] += G.leaf[n]; q[1]++; } } }
assert.strictEqual(out, 0, "no leaf outside the crown"); assert.ok(soft > 300, "leaves have soft edges " + soft); assert.ok(full > soft, "and the crown is closed " + full); assert.ok(kinds.size > 100, "many leaves " + kinds.size);
assert.ok(up[1] && down[1]); assert.deepStrictEqual(Buffer.compare(Buffer.from(G.leaf), Buffer.from(go(sky).leaf)), 0, "the same tree every time");
const none = go({ house: sky.house }); assert.strictEqual(none.leaf, null); assert.strictEqual(none.cover, null); assert.ok(ms < 4000, "quick " + ms);
// the open smile: its corners lie higher than the middle of the teeth, and the tongue is inside
const s = cut('if (happy) { shape("#6e2026"', "} else {"); const pts = []; const g = { moveTo: (x, y) => pts.push([x, y]), quadraticCurveTo: (a, b, x, y) => pts.push([a, b], [x, y]), bezierCurveTo: (a, b, c, d, x, y) => pts.push([a, b], [c, d], [x, y]) }, ovals = [];
new Function("happy", "shape", "oval", "ox", "g", s + "}")(true, (c, f) => f(), (...a) => ovals.push(a), 0, g);
assert.ok(pts.flat().every(Number.isFinite)); const [corner, mid] = pts; assert.ok(corner[1] < mid[1], "corners up"); assert.ok(ovals[0][1] > 9 && ovals[0][1] < 12.6);
console.log("ok tree", ms + " ms");
