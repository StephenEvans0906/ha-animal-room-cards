// D9 finding 10 (test3150): an older size with words or dimensions in the text reads as a volume and dimensions for every
// feature ("10g (rack)", "40g Breeder", "20g long", "~20 gal", "75 gallon (48x18x21)", "150g stock tank", "about 31 gal cube
// (20x18x20 in)", '36"x18"x16"'), by the one shared reader; the size text stays exactly as typed for the tile.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
  const S = [["rk", "10g (rack)", 10], ["br", "40g Breeder", 40], ["lg", "20g long", 20], ["tl", "~20 gal", 20], ["gp", "75 gallon (48x18x21)", 75, [48, 18, 21]], ["st", "150g stock tank", 150],
    ["cu", "about 31 gal cube (20x18x20 in)", 31, [20, 18, 20]], ["dq", '36"x18"x16"', null, [36, 18, 16]], ["tg", "1,000 gal", 1000], ["cm", "60x30x30 cm", null, [23.6, 11.8, 11.8]],
    ["cmma", "10,5 gal", null], ["hex", "0x10 gal", null], ["exp", "1e3 gal", null], ["w", "big one", null]];
  const h = await boot({ files: { "fishroom/tanks.json": J(S.map(([id, size]) => mk(id, id, { size }))) } });
  const { card } = h;
  const by = (id) => card()._model().tanks.find((t) => t.id === id);
  for (const [id, size, vol, dims] of S) {
    const t = by(id);
    assert.strictEqual(t.size, size, `${id}: the text stays as typed`);
    assert.strictEqual(t.volume === "" || t.volume == null ? null : t.volume, vol, `${id}: volume read from ${size}`);
    if (dims) assert.deepStrictEqual([t.dimL, t.dimW, t.dimH], dims, `${id}: dimensions read from ${size}`);
    else assert.ok(!(t.dimL > 0), `${id}: no dimensions`);
  }
  // features see the size: calculators, Share
  assert.strictEqual(+card()._calcVolOf(by("br")).vol.toFixed(1), 40);
  assert.strictEqual(card()._shareData(by("gp"), []).volume, 75);
  // the cube's own dimensions give its top off area (no assumed footprint needed)
  assert.ok(!by("cu")._std, "the cube is never given a standard footprint");
  assert.strictEqual(card()._topGal(by("cu"), 1), 1.6, "20 × 18 in: 1 in ≈ 1.6 gal");
  // nothing is written back by reading
  assert.ok(h.recs("tanks").every((x) => x.d.volume == null && x.d.dimL == null), "records unchanged");
  console.log("test3150 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
