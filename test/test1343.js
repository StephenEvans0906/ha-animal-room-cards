// Corkbark Share Enclosure: animals with the same Enclosure (case and spaces ignored, archived left out, 2+ needed)
// share one picture: a collage of their photos (each whole, never cropped), the enclosure's name, species with counts,
// names, Bioactive / Planted from its words, Together Since, fun stats, "Made With Corkbark". In the app: the Share sheet's
// Animal / Whole Enclosure switch, the Details button, its own switches, and no switch for an enclosure of one.
const assert = require("assert");
const path = require("path");
const RS = require(path.join(__dirname, "../apps/reptile/www/rshare.js"));
const { boot } = require("./reptile-app-rig.js");
const T = "2026-12-24";
const frog = (id, name, species, acquired, extra = {}) => ({ id, name, species, acquired, enclosure: "Bioactive Dart Frog Viv", logs: [{ d: { type: "feed", date: "2026-12-01" } }, { d: { type: "feed", date: "2026-12-08" } }], ...extra });
const viv = [frog("a", "Kiwi", "Azureus Dart Frog", "2025-03-02"), frog("b", "Mango", "Azureus Dart Frog", "2025-04-10", { enclosure: "  bioactive dart frog  VIV " }), frog("c", "Lime", "Azureus Dart Frog", "2025-04-10"), frog("d", "Fig", "Leucomelas", "2025-06-01")];
const all = viv.concat([frog("e", "Ghost", "Azureus Dart Frog", "2024-01-01", { archived: true }), { id: "f", name: "Noodle", species: "Ball Python", enclosure: "Rack Tub 3", logs: [] }, { id: "g", name: "Solo", enclosure: "", logs: [] }]);

// ---- who shares ----
assert.deepStrictEqual(RS.mates(all, viv[0]).map((a) => a.name), ["Kiwi", "Mango", "Lime", "Fig"], "same text, case and spaces ignored; archived left out");
assert.deepStrictEqual(RS.mates(all, all[5]), [], "an enclosure of one isn't shared");
assert.deepStrictEqual(RS.mates(all, all[6]), [], "no enclosure");

// ---- what the picture says ----
let f = RS.encFacts(RS.mates(all, viv[0]), { today: T, photos: { a: "data:image/png;base64,AA", d: "data:image/png;base64,BB" } });
assert.strictEqual(f.kind, "enc"); assert.strictEqual(f.name, "Bioactive Dart Frog Viv");
assert.strictEqual(f.species, "Azureus Dart Frog ×3 · Leucomelas");
assert.strictEqual(f.morph, "Kiwi, Mango, Lime & Fig");
assert.deepStrictEqual(f.tiles.map((t) => [t.label, t.value]), [["Animals", "4"], ["Species", "2"], ["Setup", "Bioactive · Planted"], ["Together Since", "March 2025"]]);
assert.deepStrictEqual(f.stats, ["🍽️ 8 Feedings", "📅 662 Days Running"]);
assert.deepStrictEqual(f.photos, ["data:image/png;base64,AA", "data:image/png;base64,BB"], "the photos there are, in order");
// switches
f = RS.encFacts(viv, { today: T, show: { names: false, species: false, stats: false, photo: false }, photos: { a: "x" } });
assert.strictEqual(f.morph, ""); assert.strictEqual(f.species, ""); assert.deepStrictEqual(f.stats, []); assert.deepStrictEqual(f.photos, []);
assert.ok(f.tiles.some((t) => t.label === "Species"), "species hidden: still the count");
// one species: no Species tile; a plain tub: no Setup
f = RS.encFacts([{ name: "A", species: "Leopard Gecko", enclosure: "Tub", logs: [] }, { name: "B", species: "Leopard Gecko", enclosure: "Tub", logs: [] }], { today: T });
assert.strictEqual(f.species, "Leopard Gecko ×2"); assert.deepStrictEqual(f.tiles.map((t) => t.label), ["Animals"]);
assert.strictEqual(f.morph, "A & B");

// ---- the collage: cells inside the photo box, never overlapping; each photo whole ----
for (let n = 1; n <= 6; n++) {
  const box = { x: 0, y: 0, w: 1080, h: 520 }, c = RS.cells(n, box);
  assert.strictEqual(c.length, n, n + " cells");
  c.forEach((r) => assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1080.01 && r.y + r.h <= 520.01 && r.w > 100 && r.h > 100, `cell inside (${n})`));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = c[i], b = c[j]; assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01, `cells ${i} and ${j} apart (${n})`); }
}
const ph = { a: "data:image/png;base64,AA", b: "data:image/png;base64,BB", c: "data:image/png;base64,CC", d: "data:image/png;base64,DD" };
for (const layout of ["square", "story"]) {
  const svg = RS.svg(RS.build(RS.encFacts(viv, { today: T, photos: ph }), { layout }));
  assert.strictEqual((svg.match(/class="whole"[^>]*preserveAspectRatio="xMidYMid meet"/g) || []).length, 4, layout + ": four photos, each whole");
  for (const t of ["Bioactive Dart Frog Viv", "Azureus Dart Frog ×3", "Kiwi, Mango, Lime &amp; Fig", "Together Since".toUpperCase(), "Made With Corkbark"]) assert.ok(svg.includes(t), `${layout}: ${t}`);
  assert.ok(!/⚠️|overdue|too small|warning/i.test(svg), "no verdicts");
}

// ---- in the app ----
(async () => {
  const t = await boot();
  for (const [n, sp] of [["Kiwi", "Azureus Dart Frog"], ["Mango", "Azureus Dart Frog"], ["Fig", "Leucomelas"]]) await t.addAnimal(n, { a_species: sp, a_enc: "Bioactive Dart Frog Viv" });
  await t.addAnimal("Noodle", { a_species: "Ball Python", a_enc: "Rack Tub 3" });
  const open = async (name) => { await t.click('[data-act="tab"][data-t="animals"]'); await t.click(t.$$('[data-act="animal"]').find((e) => e.textContent.includes(name))); };
  // an enclosure of one: no switch, no Details button
  await open("Noodle"); await t.click('.appbar [data-act="sharea"]');
  assert.ok(!t.$('[data-act="shwhat"]'), "no Whole Enclosure for an enclosure of one"); await t.click('[data-act="close"]');
  await t.click('[data-act="atab"][data-t="details"]'); assert.ok(!t.$('[data-act="shareenc"]'));
  // a shared one
  await open("Kiwi"); await t.click('[data-act="atab"][data-t="details"]');
  const btn = t.$('[data-act="shareenc"]'); assert.ok(btn); assert.strictEqual(btn.textContent, "📸 Share Whole Enclosure (3 Animals)");
  await t.click(btn);
  assert.strictEqual(t.$(".sheet h2").textContent, "Share Bioactive Dart Frog Viv");
  const prev = () => t.$(".sprev svg").outerHTML;
  for (const s of ["Azureus Dart Frog ×2 · Leucomelas", "Kiwi, Mango &amp; Fig", "Bioactive · Planted"]) assert.ok(prev().includes(s), "preview: " + s);
  assert.strictEqual(t.$('[data-act="shwhat"][data-v="enc"]').getAttribute("aria-pressed"), "true");
  assert.deepStrictEqual(t.$$('[data-act="shtog"]').map((b) => b.textContent), ["Photos", "Names", "Species", "Fun Stats"], "the enclosure's own switches");
  assert.ok(/No photos yet: add one to any of these animals/.test(t.$(".sheet").textContent));
  await t.click('[data-act="shtog"][data-v="names"]'); assert.ok(!prev().includes("Kiwi, Mango"), "names hidden");
  await t.click('[data-act="shgo"]'); await t.sleep(20);
  assert.strictEqual(t.toast(), "✅ Picture Saved");
  assert.strictEqual(t.w.__lastShare.name, "corkbark-bioactive-dart-frog-viv-square-2026-12-24.png");
  // back to the one animal: its own switches and picture
  await t.click('[data-act="shwhat"][data-v="animal"]');
  assert.strictEqual(t.$(".sheet h2").textContent, "Share Kiwi"); assert.ok(t.$('[data-act="shtog"][data-v="weight"]'));
  // the enclosure's switch choices are kept apart from the animal's
  await t.click('[data-act="close"]'); await t.click('[data-act="shareenc"]');
  assert.strictEqual(t.$('[data-act="shtog"][data-v="names"]').getAttribute("aria-pressed"), "false", "kept");
  // Title Case buttons
  t.$$(".sheet button").forEach((b) => { const x = b.textContent.trim(); if (x && !/^[✕]/.test(x)) assert.ok(/^[^a-z]/.test(x), "Title Case: " + x); });
  console.log("test1343 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
