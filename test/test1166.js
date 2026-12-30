// test1166: tankmate advice that people can trust (guide v2.1, QA). `solo` (kept with its own kind only: axolotl, Exodon,
// most puffers, big crayfish, newts) and `grp` / `rivals` (kinds that fight: male bettas and gouramis, Labeo sharks) feed
// warnings(), fit() and mates(): such pairs are never Good Tankmates, they are Bad ones with a reason, and Will It Fit? names
// the conflict. Own-kind groups stay fine, and peaceful small gouramis aren't rivals.
const assert = require("assert");
const S = require("./species-load.js")();
const good = (id) => S.mates(id, { limit: 50 }).good.map((x) => x.id);
const bad = (id) => S.mates(id, { limit: S.list.length }).bad; // every Bad one (the guide outgrew a fixed 800 on Dec 29)
// the two QA finds
assert.ok(!good("axolotl").length, "axolotl: no Good tankmates: " + good("axolotl"));
for (const g of ["comet-goldfish", "fancy-goldfish"]) assert.ok(!good(g).includes("axolotl") && !good("axolotl").includes(g), `${g} and axolotl`);
const ax = bad("axolotl").find((x) => x.id === "comet-goldfish");
assert.ok(ax && /own kind only|may eat|swallow/i.test(ax.why), "comet goldfish is a Bad tankmate for the axolotl: " + JSON.stringify(ax));
assert.deepStrictEqual(good("exodon"), [], "Exodon: no Good tankmates");
assert.ok(bad("exodon").some((x) => x.id === "severum"), "severum now a Bad one for Exodon");
// the sweep: kept-alone kinds have no Good tankmates, and are no one's Good tankmate
const SOLO = S.list.filter((s) => s.solo).map((s) => s.id);
for (const id of ["axolotl", "exodon", "pea-puffer", "fahaka-puffer", "mbu-puffer", "flowerhorn-cichlid", "electric-blue-crayfish", "red-claw-crayfish", "marbled-crayfish", "thunderbolt-crayfish", "red-claw-crab", "african-clawed-frog", "fire-belly-newt"]) assert.ok(SOLO.includes(id), `${id} is solo`);
for (const id of SOLO) assert.deepStrictEqual(good(id), [], `${id}: no Good tankmates`);
for (const s of S.list) { const g = good(s.id).filter((x) => SOLO.includes(x)); assert.deepStrictEqual(g, [], `${s.id} lists a kept-alone kind as Good: ${g}`); }
// rivals: never Good together, a Bad tankmate with a reason
const rival = (a, b) => (Array.isArray(a.rivals) && a.rivals.includes(b.grp)) || (Array.isArray(b.rivals) && b.rivals.includes(a.grp));
for (const s of S.list) for (const id of good(s.id)) assert.ok(!rival(s, S.byId(id)), `${s.id} and ${id} fight but are Good tankmates`);
for (const id of ["three-spot-gourami", "dwarf-gourami", "banded-gourami"]) assert.ok(!good("betta").includes(id), `betta and ${id}`);
assert.ok(bad("betta").some((x) => x.id === "three-spot-gourami" && /fight/.test(x.why)), "betta: three spot gourami is Bad, they fight");
assert.ok(!good("red-tail-shark").includes("rainbow-shark") && bad("red-tail-shark").some((x) => x.id === "rainbow-shark"), "red tail and rainbow shark");
assert.ok(!S.byId("honey-gourami").grp && !S.byId("sparkling-gourami").grp, "small peaceful gouramis aren't a betta's rivals");
// warnings() and fit() say it too; own kind stays fine
const w = S.warnings({}, [{ name: "Axolotl", count: 1, sp: "axolotl" }, { name: "Comets", count: 2, sp: "comet-goldfish" }]);
assert.ok(w.some((x) => x.kind === "solo" && x.s.id === "axolotl" && x.victims.some((v) => v.id === "comet-goldfish")), "solo warning");
assert.ok(!S.warnings({}, [{ name: "Axolotls", count: 2, sp: "axolotl" }, { name: "Nerites", count: 3, sp: "nerite-snail" }]).some((x) => x.kind === "solo"), "axolotls together, with snails: no solo warning");
const c = S.warnings({}, [{ name: "Red Tail", count: 1, sp: "red-tail-shark" }, { name: "Rainbow", count: 1, sp: "rainbow-shark" }]).filter((x) => x.kind === "clash");
assert.strictEqual(c.length, 1, "one clash warning per pair");
const f = S.fit({ gal: 20 }, [{ name: "Betta", count: 1, sp: "betta" }], { sp: "dwarf-gourami", count: 1 });
assert.ok(f.verdict === "bad" && f.items.some((x) => x.kind === "clash" && x.lv === "bad"), "Will It Fit?: a dwarf gourami with a betta");
const f2 = S.fit({ gal: 40 }, [{ name: "Comets", count: 2, sp: "comet-goldfish" }], { sp: "axolotl", count: 1 });
assert.ok(f2.items.some((x) => x.kind === "solo" && x.lv === "bad" && x.dir === "it"), "Will It Fit?: an axolotl with comets");
const f3 = S.fit({ gal: 40 }, [{ name: "Axolotl", count: 1, sp: "axolotl" }], { sp: "comet-goldfish", count: 2 });
assert.ok(f3.items.some((x) => x.kind === "solo" && x.lv === "bad" && x.dir === "them"), "Will It Fit?: comets in an axolotl tank");
// the card words both kinds (Fish Room card text helpers exist for them)
const card = require("fs").readFileSync(require("path").join(__dirname, "../cards/animal-room-cards.js"), "utf8");
assert.ok(/case "solo": return x\.dir === "it"/.test(card) && /case "clash": return `\$\{P\} and \$\{your\} tend to fight\.`/.test(card) && /case "solo": return `\$\{p\(w\.s\)\} are best kept/.test(card), "card wording for solo and clash");
console.log(`test1166 ok (${SOLO.length} kept-alone kinds, rivals checked across ${S.list.length} species)`);
