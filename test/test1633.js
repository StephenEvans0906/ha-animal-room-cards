// Shadows that all but meet are one, and window glass follows the sky. Sample data only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), src = fs.readFileSync(path.join(__dirname, "../cards/scene-cards.js"), "utf8");
const at = (name) => { const i = src.indexOf(`\n    ${name}(`) + 1; let d = 0, j = src.indexOf(") {", i) + 2, k = j; do { if (src[k] === "{") d++; if (src[k] === "}") d--; k++; } while (d); return src.slice(i, k).trim(); };
const clampLine = src.match(/  const mix3 = .*\n/)[0], seasons = src.match(/  const SEASONS = .*\n/)[0];
const Map1 = new Function(`${clampLine} ${seasons} return class { constructor(c) { this.c = c; } ${at("ground")} ${at("pools")} ${at("shadows")} ${at("outdoors")} };`)();
const size = [400, 400], make = (sky, x) => new Map1({ size, view: [0, 0, 400, 400], sky: { house: [[300, 100], [390, 100], [390, 300], [300, 300]], carport: [[100, 100], [300, 100], [300, 300], [100, 300]], ...sky }, ...x });
// a wall's shadow that ends a little before the roof's begins: no bright line between them, but an open yard stays open
const m = make({}, { people: { trailer: { foot: [[62, 100], [62, 300]] } } }); m.gr = m.ground(); const sh = m.shadows([22, -4]), row = (y) => Array.from({ length: 100 }, (_, x) => sh[(y / 4) * 100 + x]), line = row(200), a = line.findIndex((v) => v > 0.9), dip = Math.min(...line.slice(a, 72)); assert.ok(dip > 0.55, `no stripe: ${dip}`); assert.ok(line[3] > 0.9 && sh[(360 / 4) * 100 + 50] < 0.05, "open ground stays in the sun"); assert.ok(line.every(Number.isFinite));
// glass: bright blue by day, dark at night, the frame beside it untouched
const P = [[[320, 110], [360, 110], [360, 122], [320, 122]]], tint = (sky) => { const g = make({ windows: P }), px = new Uint8ClampedArray(400 * 400 * 4).fill(70); g.outdoors(px, { off: [20, -20], g: [174, 146, 125], car: [1, 1, 1], sh: 0.5, k: 1, sun: [0, 1, 1], season: "summer", ...sky }, false); const q = (x, y) => [...px.slice((y * 400 + x) * 4, (y * 400 + x) * 4 + 3)]; return { glass: q(340, 116), wall: q(340, 130) }; };
const day = tint({}), night = tint({ g: [17, 22, 36], k: 0, sun: [0, 0, 0] }); assert.ok(day.glass[2] > 130 && day.glass[2] > day.glass[0] * 1.15, `sky by day ${day.glass}`); assert.ok(night.glass[2] < 62, `dark at night ${night.glass}`); assert.deepStrictEqual(day.wall, [70, 70, 70]);
// drawn in pieces or at once: the same
const one = make({ windows: P }), A = new Uint8ClampedArray(640000).fill(70), B = A.slice(), S = { off: [20, -20], g: [174, 146, 125], car: [1, 1, 1], sh: 0.5, k: 1, sun: [0, 1, 1], season: "summer" }; one.outdoors(A, S, false); one.outdoors(B, S, false, [0, 0, 400, 116]); one.outdoors(B, S, false, [0, 116, 400, 284]); assert.ok(A.every((v, i) => v === B[i]), "pieces match the whole");
console.log("ok");
