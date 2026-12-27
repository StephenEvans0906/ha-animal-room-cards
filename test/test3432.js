// test3432 (R9 findings 6, 13, 22): Day / Night Temps text read the same in Corkbark (rmodel.js readTemp) and on the card
// (RR.readTemp): the unit on the range wins ("84-88°F (29-31°C)" is °F), and an unmarked range above 35 ("39-46", a
// hibernation fridge) stays °F. reptilelogic.js (the script copy) saves a gear Every of spaces as No Schedule, caps the
// text R9 found uncapped, and refuses entries that name a mate, bulb or gear piece the animal doesn't have. Corkbark's care
// is "Water Change" (as the card names it), its Today gear row doesn't say "Replace", and its due line is clearly bigger.
const assert = require("assert");
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const M = require(path.join(root, "apps/reptile/www/rmodel.js"));
const L = require(path.join(root, "app/www/reptilelogic.js"));
const J = JSON.stringify;
const src = fs.readFileSync(path.join(root, "cards/reptile-room-card.js"), "utf8");
const block = src.slice(src.indexOf("const RR = (() => {"), src.indexOf("// text that is only another record's junk"));
const ctx = { realDate: M.realDate }; vm.createContext(ctx); vm.runInContext(block + "\nthis.RR = RR;", ctx);
const T = { "28-30°C": [82, 86], "28–30 C": [82, 86], "26-32": [79, 90], "84-88°F (29-31°C)": [84, 88], "29-31°C (84-88°F)": [84, 88], "39-46": [39, 46], "40-45": [40, 45], "84-88": [84, 88], "84 - 88 F": [84, 88] };
for (const [t, want] of Object.entries(T)) {
  assert.strictEqual(J(M.readTemp(t)), J(want), `Corkbark ${t}: ${J(M.readTemp(t))}`);
  assert.strictEqual(J(ctx.RR.readTemp(t)), J(want), `card ${t}: ${J(ctx.RR.readTemp(t))}`);
}
// the script copy
const NOW = Date.parse("2026-12-21T19:00:00Z");
const rex = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, gear: [{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01" }, { name: "Hide", every: "2 weeks" }], bulbs: [{ id: "b1", kind: "uvb", type: "t5", installed: "2026-06-01", months: 12 }] };
const luna = { id: "luna", name: "Luna", species: "Leopard Gecko", sex: "Female" };
const lists = () => ({ "todo.reptiles": [{ uid: "u-rex", summary: "Rex", description: J(rex) }, { uid: "u-luna", summary: "Luna", description: J(luna) }], "todo.reptile_freezer": [], "todo.reptile_log": [] });
const up = (ch) => L.update(lists(), { animal: "Rex", changes: ch }, NOW);
const lg = (x) => L.log(lists(), x, NOW);
const no = (p, re) => { assert.ok(!p.result.ok && re.test(p.result.error), J(p.result)); };
const yes = (p) => { assert.ok(p.result.ok, J(p.result)); return p; };
for (const every of ["   ", " 0 "]) assert.strictEqual(JSON.parse(yes(up({ gear: [...rex.gear, { name: "Cork Hide", every }] })).updates[0].description).gear[2].every, 0);
assert.strictEqual(JSON.parse(yes(up({ gear: [rex.gear[1], rex.gear[0]] })).updates[0].description).gear[0].every, "2 weeks", "a swap keeps each row as stored");
no(up({ gear: [{ ...rex.gear[0], note: "N".repeat(501) }, rex.gear[1]] }), /Thermostat Note Can Be Up To 500/);
no(up({ gear: [rex.gear[1], rex.gear[1]] }), /Hide Is Already In The Gear List/); // (a whole stored row brought onto another's name)
no(up({ bulbs: [{ ...rex.bulbs[0], brand: "B".repeat(41) }] }), /Bulb Brand Can Be Up To 40/);
no(up({ careOwn: [{ k: "own_x", name: "C".repeat(41), every: 7 }] }), /Own Care Item Name Can Be Up To 40/);
for (const [k, re] of [["lineage", /Lineage/], ["encType", /Enclosure Type/], ["sireName", /Sire/]]) no(up({ [k]: "x".repeat(300) }), re);
no(lg({ type: "pair", animal: "Luna", extra: { mateId: "nobody" } }), /No Animal With That mateId/);
yes(lg({ type: "pair", animal: "Luna", extra: { mateId: "rex" } }));
no(lg({ type: "bulb", animal: "Rex", extra: { bulb: "nope" } }), /Rex Has No Bulb nope/);
yes(lg({ type: "bulb", animal: "Rex", what: "UVB", extra: { bulb: "b1" } }));
no(lg({ type: "gear", animal: "Rex", what: "No Such Gear" }), /No Such Gear Isn't In Rex's Gear/);
yes(lg({ type: "gear", animal: "Rex", what: "thermostat", extra: { act: "Replaced" } }));
no(lg({ type: "feed", animal: "Rex", prey: "P".repeat(81) }), /Prey Can Be Up To 80/);
no(lg({ type: "sale", animal: "Rex", what: "Rex", price: 100, buyer: "B".repeat(81) }), /Buyer Can Be Up To 80/);
no(lg({ type: "expense", what: "Tubs", price: 10, cat: "C".repeat(41) }), /Category Can Be Up To 40/);
no(lg({ type: "feed", animal: "Rex", prey: "Mouse", extra: { foo: "x".repeat(501) } }), /foo Can Be Up To 500/);
// Corkbark wording and size
assert.ok(M.CARE.some((c) => c[0] === "water" && c[1] === "Water Change"), "Water Change, as the card");
assert.ok(/\["water", "Water Change"/.test(src), "the card names it Water Change");
const mdl = M.build({ animals: [{ uid: "u", summary: "Rex", description: J({ id: "rex", name: "Rex", feedMode: "log", gear: [{ name: "Thermostat", kind: "heat", every: 30, last: "2026-11-01" }] }) }], log: [], freezer: [], supplies: [] }, {}, "2026-12-21");
const row = (mdl.todayRows || []).find((r) => r.kind === "gear");
assert.ok(row && /^Thermostat: Overdue \d+d$/.test(row.text), J(row && row.text));
const css = fs.readFileSync(path.join(root, "apps/reptile/www/styles.css"), "utf8");
const fs1 = +((css.match(/\.trow \.tdue \{[^}]*font-size:\s*([\d.]+)em/) || [])[1]);
assert.ok(fs1 >= 1.2, `Corkbark due line ${fs1}em`);
console.log("test3432 ok");
