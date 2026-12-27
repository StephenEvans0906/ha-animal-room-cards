// Standard footprint from a size typed as text (test3117; Stephen's Axolotl tank, 26 Dec 2026): a tank saved with only
// size "75g" (no volume number) still gets the standard 75 footprint, as do "75 gal", "40g Breeder", "20g long" and
// "10g (rack)". The shape is read from the size only, so a 75 named "Murder Bowl" keeps its footprint, while a size of
// "150g stock tank", "about 31 gal cube" or "10 gal bowl" never matches. A volume number, when there is one, wins.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
  const tanks = [
    mk("ax", "Axolotl", { size: "75g" }),
    mk("mb", "Murder Bowl", { size: "75 gal", volume: 75, volumeUnit: "gal" }),
    mk("es", "Essie's", { size: "40g Breeder" }),
    mk("pl", "Pluto's", { size: "20g long" }),
    mk("rk", "Fire Red", { size: "10g (rack)" }),
    mk("pp", "Patio Pond", { size: "150g stock tank" }),
    mk("cu", "Opae Ula Cube", { size: "about 31 gal cube (20x18x20 in)" }),
    mk("bw", "Desk", { size: "10 gal bowl" }),
    mk("nv", "Number Wins", { size: "75g", volume: 33, volumeUnit: "gal" }),
    mk("tx", "Words Only", { size: "big one" }),
  ];
  const h = await boot({ files: { "fishroom/tanks.json": J(tanks) } });
  const { card } = h;
  const m = card()._model(), by = (id) => m.tanks.find((t) => t.id === id);
  const foot = (id) => (by(id)._std ? `${by(id)._std.std}:${by(id)._std.l}x${by(id)._std.w}` : "none");
  assert.strictEqual(foot("ax"), "75:48x18", "size \"75g\" alone");
  assert.strictEqual(foot("mb"), "75:48x18", "named Murder Bowl, still a 75");
  assert.strictEqual(foot("es"), "40:36x18", "40g Breeder");
  assert.strictEqual(foot("pl"), "20 Long:30x12", "20g long");
  assert.strictEqual(foot("rk"), "10:20x10", "10g (rack)");
  assert.strictEqual(foot("pp"), "none", "stock tank");
  assert.strictEqual(foot("cu"), "none", "cube");
  assert.strictEqual(foot("bw"), "none", "bowl by size");
  assert.strictEqual(foot("nv"), "none", "the volume number (33) wins over the size text");
  assert.strictEqual(foot("tx"), "none");
  assert.strictEqual(card()._topGal(by("ax"), 1), 3.7, "75: 1 in ≈ 3.7 gal");
  assert.ok(!("_std" in JSON.parse(J(by("ax")))), "never written into a record");
  // a plain text size becomes a real volume number for every feature; words-and-number sizes keep only the footprint
  assert.strictEqual(by("ax").volume, 75, "\"75g\" reads as volume 75");
  assert.strictEqual(by("ax").size, "75g", "the text stays as typed");
  assert.strictEqual(by("nv").volume, 33, "a real volume number is never replaced");
  console.log("ok test3117");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
