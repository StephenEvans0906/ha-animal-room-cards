// Standard footprint from the gallon size (test3115): a tank with no length and width but a standard US aquarium volume
// gets that size's footprint for top offs only. 75 gal (and 74.8 gal, and 284 L) is 48 × 18; "20 Long" / "20L" in the
// name or size picks 30 × 12; 33 gal matches nothing, a bowl never does, and typed dimensions always win. Nothing assumed
// is ever saved. Edit Tank shows the assumed size as the empty boxes' placeholders and "Assumed Standard 75 Gal: 48 × 18
// × 21 In. Type your own to change it.", which goes once real dimensions are typed.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
  const tanks = [
    mk("a", "Big Display", { volume: 75, volumeUnit: "gal" }),
    mk("b", "Near Enough", { volume: 74.8, volumeUnit: "gal" }),
    mk("c", "Metric 75", { volume: 284, volumeUnit: "L" }),
    mk("d", "20 Long", { volume: 20, volumeUnit: "gal" }),
    mk("e", "Shrimp Rack", { volume: 20, volumeUnit: "gal", size: "20L" }),
    mk("f", "Odd One", { volume: 33, volumeUnit: "gal" }),
    mk("g", "Betta Bowl", { volume: 10, volumeUnit: "gal", size: "10 gal bowl" }),
    mk("h", "Typed", { volume: 75, volumeUnit: "gal", dimL: 60, dimW: 15, dimH: 20, dimUnit: "in" }),
    mk("i", "Twenty High", { volume: 20, volumeUnit: "gal" }),
    mk("j", "Forty Long", { volume: 40, volumeUnit: "gal", size: "40 long" }),
  ];
  const h = await boot({ files: { "fishroom/tanks.json": J(tanks) } });
  const { R, card } = h;
  const m = card()._model(), by = (id) => m.tanks.find((t) => t.id === id);
  const foot = (id) => (by(id)._std ? `${by(id)._std.std}:${by(id)._std.l}x${by(id)._std.w}` : "none");
  assert.strictEqual(foot("a"), "75:48x18");
  assert.strictEqual(foot("b"), "75:48x18", "74.8 gal is within 0.5");
  assert.strictEqual(foot("c"), "75:48x18", "284 L is within 2% of 75 gal");
  assert.strictEqual(foot("d"), "20 Long:30x12", "20 Long by name");
  assert.strictEqual(foot("e"), "20 Long:30x12", "20L in the size");
  assert.strictEqual(foot("i"), "20:24x12", "a plain 20 is the high");
  assert.strictEqual(foot("j"), "40 Long:48x12");
  assert.strictEqual(foot("f"), "none", "33 gal: no standard size");
  assert.strictEqual(foot("g"), "none", "never a bowl (by its size)");
  assert.strictEqual(foot("h"), "none", "typed dimensions win");
  assert.strictEqual(card()._topGal(by("h"), 1), 3.9, "60 × 15 typed: 3.9 gal");
  assert.ok(!("_std" in JSON.parse(J(by("a")))), "never written into a record");

  // Edit Tank: the assumed size as placeholders and a line; typing real dimensions takes it away
  Object.assign(card()._state, { open: by("a").uid, editing: by("a").uid, modal: null }); await h.render();
  assert.deepStrictEqual(["dimL", "dimW", "dimH"].map((k) => R(`#ed_${k}`).placeholder), ["48", "18", "21"]);
  assert.ok(["dimL", "dimW", "dimH"].every((k) => R(`#ed_${k}`).value === ""), "the boxes stay empty");
  assert.strictEqual(R("#ed_stdfoot").textContent, "Assumed Standard 75 Gal: 48 × 18 × 21 In. Type your own to change it.");
  await h.tap("#edsave", 300);
  const saved = h.recs("tanks").find((x) => x.d.id === "a").d;
  assert.ok(saved.dimL == null && saved.dimW == null && saved.dimH == null, `nothing assumed saved: ${J(saved)}`);
  Object.assign(card()._state, { open: by("a").uid, editing: by("a").uid, modal: null }); await h.render();
  R("#ed_dimL").value = "48"; R("#ed_dimW").value = "20"; R("#ed_dimW").dispatchEvent(new h.w.Event("input"));
  assert.strictEqual(R("#ed_stdfoot").textContent, "", "typed dimensions: no assumed size");
  assert.strictEqual(R("#ed_dimH").placeholder, "H");
  Object.assign(card()._state, { editing: null, open: null }); await h.render();
  Object.assign(card()._state, { open: by("e").uid, editing: by("e").uid, modal: null }); await h.render();
  assert.strictEqual(R("#ed_stdfoot").textContent, "Assumed Standard 20 Gal Long: 30 × 12 × 12 In. Type your own to change it.");
  console.log("test3115 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
