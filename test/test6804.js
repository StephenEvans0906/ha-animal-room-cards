// test6804 (E10 #7, #8, #10), all three apps:
// - #7: a name copied from a web page or a chat can carry zero-width characters (U+200B-U+200D, U+FEFF), direction marks or
//   control characters. They come out before the name is checked and saved, so "Reef" and "Reef\u200B" are one name and a
//   name of only those is no name: Siphon's fish_tank_update (fishlogic.js), Corkbark's Add An Animal and import (rapp.js,
//   rimport.js), Leaflitter's isopod_add and import (isoscripts.js, isoimport.js). A joiner inside an emoji stays.
// - #8: a name cut to its length never ends in half an emoji (Leaflitter's and Corkbark's imports, Siphon's Store).
// - #10: the PDFs (journal.js win) print zero-width, BOM and direction marks as nothing, not "?"; a name that prints as
//   nothing (only emoji) gets "<Word> (Emoji Name)" on the Pet Sitter Sheet and Corkbark's labels.
const assert = require("assert"), fs = require("fs"), path = require("path");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const F = require("../app/www/fishlogic.js");
const lists = { tanks: [{ summary: "Reef", description: JSON.stringify({ id: "reef", name: "Reef" }), uid: "1" }] };
const add = (t) => F.fishTankUpdate(lists, { tank: t, add: true, changes: {} }, { now: 1 }).result;
assert.ok(/already exists/.test(add("Reef\u200B").error) && /already exists/.test(add("Re\u200Bef").error), "Siphon: a zero-width twin is the same name");
assert.ok(/Give the tank a name/.test(add("\u200B\u200C\uFEFF").error), "Siphon: only invisible characters is no name");
assert.strictEqual(add("Reef\nTank").summary, "Added Reef Tank", "Siphon: a line break is a space");
assert.strictEqual(add("Reef\u0000\u001bTank").summary, "Added Reef Tank", "Siphon: control characters out");
assert.strictEqual(add("👨‍👩‍👧 Tank").summary, "Added 👨‍👩‍👧 Tank", "Siphon: an emoji's joiner stays");

global.IsopodLogic = require("../app/www/isopodlogic.js");
const I = require("../apps/isopod/src/isoscripts.js");
const bins = { tanks: [{ summary: "Dairy Cow", description: "{}" }], log: [] };
assert.ok(/already a bin named Dairy Cow/.test(I.isopodAdd(bins, { species: "Dairy Cow\u200B" }).result.error), "Leaflitter: a twin is refused");
assert.ok(/Type a species name first/.test(I.isopodAdd(bins, { species: "\u200B\u200C" }).result.error), "Leaflitter: no name");
const r = I.isopodAdd(bins, { species: "Rubber\u200B Ducky" });
assert.ok(r.result.ok && r.ops.some((o) => o.summary === "Rubber Ducky"), "Leaflitter: saved without the invisible character");

const cork = read("apps/reptile/www/rapp.js");
assert.ok(/const tidyName = /.test(cork) && /M\.titleCase\(tidyName\(val\("a_name"\)\)\)/.test(cork) && /tidyName\(o\.name\)\.toLowerCase\(\) === tidyName\(name\)\.toLowerCase\(\)/.test(cork), "Corkbark: Add An Animal tidies the name and compares tidied names");
assert.ok(/u200D\(\?!\\p\{Extended_Pictographic\}\)/.test(read("apps/reptile/www/rimport.js")) && /cut16\(nm0, 60\)/.test(read("apps/reptile/www/rimport.js")), "Corkbark's import: tidied, cut on a whole character");
const iso = read("apps/isopod/src/isoimport.js");
assert.ok(/cut16\(title\(nm0 \|\| mo \|\| sp\), 80\)/.test(iso) && /u200D\(\?!/.test(iso), "Leaflitter's import: tidied, cut on a whole character");
assert.ok(/cut16\(d\.name, NAME_MAX\)/.test(read("app/www/store.js")), "Siphon's Store: cut on a whole character");
// the cut itself (one copy of it in each file)
const cut16 = eval(read("apps/isopod/src/isoimport.js").match(/const cut16 = (.+?\}); \/\//)[1]);
const s = "a".repeat(79) + "🦐";
assert.strictEqual(cut16(s, 80), "a".repeat(79), "no lone surrogate"); assert.strictEqual(cut16("abc", 80), "abc");

// the PDFs
global.window = global; global.ARC = {};
require("../cards/journal.js");
const J = global.ARC.journal;
assert.strictEqual(J.win("Ze\u200Bro\u200C\u200D\uFEFFWidth"), "ZeroWidth");
assert.strictEqual(J.win("Tank\u202Eevil\u202C\u2066x\u2069\u200F"), "Tankevilx", "direction marks print as nothing");
assert.strictEqual(J.printable("👨‍👩‍👧‍👦 🏳️‍🌈", "Tank (Emoji Name)"), "Tank (Emoji Name)");
assert.strictEqual(J.printable("Betta 🐟", "x"), "Betta 🐟");
assert.ok(/Jn\.printable\(it\.name, `\$\{it\.word \|\| "Pet"\} \(Emoji Name\)`\)/.test(read("app/www/sitter.js")), "the Pet Sitter Sheet's name");
assert.ok(/win\(f\.name\)\.trim\(\) \? f\.name : "Animal \(Emoji Name\)"/.test(read("apps/reptile/www/rlabel.js")), "Corkbark's labels");
console.log("ok test6804");
