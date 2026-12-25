// Reptile app care guide rules (apps/reptile/www/rguide.js): search, "Is this the right species?" matching from what a
// keeper types (morphs, sexes, plurals, other names), and what picking a species fills in (feed days by life stage,
// prey % rule for snakes, the tgt keys the dashboard card reads) and the card's Title Case lines.
const assert = require("assert");
const G = require("../apps/reptile/www/rguide.js");
assert.ok(G.ready() && G.data().length >= 120);
const m = (q) => { const r = G.match(q); return r ? r.entry.id : null; };
assert.strictEqual(m("Ball Python"), "ball-python"); assert.strictEqual(G.match("ball python").exact, true);
assert.strictEqual(m("Female Pastel Ball Python Hatchling"), "ball-python");
assert.strictEqual(m("royal python"), "ball-python");
assert.strictEqual(m("Python regius"), "ball-python");
assert.strictEqual(m("jungle carpet"), "jungle-carpet-python");
assert.strictEqual(m("GTP"), "green-tree-python");
assert.strictEqual(m("cali king"), "california-kingsnake");
assert.strictEqual(m("Blackfoot Dart Frog"), "golden-poison-frog"); // the Phyllobates terribilis "Black Foot" morph (guide v2)
assert.strictEqual(m("blue dart frogs"), "blue-poison-dart-frog");
assert.strictEqual(m("White’s Tree Frogs"), "whites-tree-frog");
assert.strictEqual(m("chubby frog"), "chubby-frog");
assert.strictEqual(m("veiled cham"), "veiled-chameleon"); assert.strictEqual(G.match("veiled cham").exact, false, "a cut-off name asks first");
assert.strictEqual(m("kingsnake"), null, "too vague: several kingsnakes");
assert.strictEqual(m("Noodle"), null); assert.strictEqual(m(""), null);
assert.ok(G.search("veiled cham").some((e) => e.id === "veiled-chameleon"));
assert.ok(G.search("ball py")[0].id === "ball-python");
assert.ok(G.search("king").filter((e) => /kingsnake/.test(e.id)).length >= 4);
assert.ok(G.search("", { group: "Tortoise" }).every((e) => e.g === "Tortoise"));
assert.ok(G.search("<b>zzqx</b>").length === 0);
// fill: a hatchling ball python
const bp = G.byId("ball-python"), f = G.fill(bp, "baby");
assert.strictEqual(f.species, "Ball Python"); assert.strictEqual(f.guide, "ball-python"); assert.strictEqual(f.group, "Snake"); assert.strictEqual(f.stage, "baby");
assert.strictEqual(f.feedDays, Math.round((bp.feed.baby[0] + bp.feed.baby[1]) / 2));
assert.deepStrictEqual(f.preyPct, bp.prey.grow); assert.deepStrictEqual(G.fill(bp, "adult").preyPct, bp.prey.adult);
assert.deepStrictEqual(f.tgt, { tDay: bp.day, tNight: bp.night, rhDay: bp.rh, rhNight: bp.rhN, bask: bp.bask });
assert.strictEqual(G.fill(bp, "nonsense").stage, "adult");
// a frog: no prey %, no basking key; axolotl: water temp, no humidity
const wtf = G.fill(G.byId("whites-tree-frog"), "adult"); assert.ok(!("preyPct" in wtf) && !("bask" in wtf.tgt));
const ax = G.fill(G.byId("axolotl")); assert.ok(ax.tgt.water && !ax.tgt.rhDay);
// card lines: Title Case labels, °F, "About" for less certain values
const c = G.card(G.byId("veiled-chameleon")); const lbl = c.map((r) => r[0]);
assert.ok(lbl.includes("Day Temp") && lbl.includes("Basking Spot") && lbl.includes("UVB") && lbl.includes("Feeding (Adult)"));
assert.ok(c.every(([k]) => k.split(" ").every((w) => /^[A-Z(]/.test(w))));
assert.ok(c.find((r) => r[0] === "Day Temp")[1].endsWith("°F"));
assert.ok(G.card(G.byId("ball-python")).some((r) => r[0] === "Prey Size" && /10–15% Of Body Weight Growing, 5–7% Adult/.test(r[1])));
assert.ok(G.card(G.byId("ball-python")).some((r) => /^About /.test(r[1])), "uncertain fields say About");
console.log("test1021 ok");
