// Nobody sits on a cat: cats keep off a place somebody has or is on the way to, and get up when somebody comes. Sample room only.
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "../cards/scene-cards.js"), "utf8"), a = src.indexOf("  class CatLife {"), b = src.indexOf("  // People on the map", a); assert.ok(a > 0 && b > a);
const clampAt = src.match(/const clamp = .*?;/), body = src.slice(a, src.indexOf("\n  }\n", a) + 5);
const CatLife = new Function("Cat", "clamp", "turn", "nowMs", body + "; return CatLife;")(class { }, (v, l = 0, h = 1) => Math.min(h, Math.max(l, v)), (x, y) => { let d = (y - x) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; }, () => new Date(2026, 0, 5, 12).getTime());
let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
const c = { nodes: { a: [100, 300], b: [200, 300], c: [300, 300] }, links: ["a b", "b c"], list: [{}, {}], spots: [{ at: "a", xy: [100, 200], do: ["sleep", "loaf"] }, { at: "b", xy: [200, 200], do: ["sleep", "loaf"] }, { at: "c", xy: [300, 200], do: ["sleep", "loaf"] }, { at: "b", do: ["sit", "wash"] }] };
const under = (q, [x, y]) => !q.hop && q.act !== "walk" && Math.abs(q.x - x) < 42 && q.y > y - 78 && q.y < y + 28;
for (let round = 0; round < 40; round++) {
  const L = new CatLife(c, () => [1, 1, 1], rnd); let who = []; L.folk = () => who; for (let i = 0; i < 50; i++) L.tick(0.1);
  const q = L.cats[0], seat = [q.x + 4, q.y + 33]; who = [[...seat, 400]]; L.tick(0.1); const was = q.act; who = [[...seat, 60]]; L.tick(0.1);
  assert.ok(was === "walk" || q.hop || q.act === "walk" || !under(q, seat), "she gets up before anybody is there");
  who = [[...seat, 0]]; let bad = 0; for (let i = 0; i < 6000; i++) { L.tick(0.1); for (const o of L.cats) if (under(o, seat)) bad++; } assert.ok(bad < 90, `hardly ever under somebody: ${bad} of 12000`);
}
const S = new CatLife(c, () => [1, 1, 1], rnd), q = S.cats[0], seat = [q.x, q.y + 30]; S.folk = () => [[...seat, 0]]; for (let i = 0; i < 20; i++) S.tick(0); assert.ok(!under(q, seat) && !q.hop && q.act !== "walk", "without moving pictures she is simply somewhere else");
console.log("test1625 ok");
