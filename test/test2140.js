// Corkbark Enclosure QR Labels, the pure part (test2140, apps/reptile/www/rlabel.js): the QR encoder matches a reference
// encoder module for module (versions 4, 6 and 9: several blocks, the version bits), every finder / timing pattern is in
// place, the link holds the animal id and reads back (corkbark://a/<id>), and the PDF page lays out 4 × 2 in labels
// (Avery 5163, 10 a page) with the name, species, morph, sex · hatched and a scannable code.
const assert = require("assert");
const crypto = require("crypto");
const LB = require("../apps/reptile/www/rlabel.js");
global.window = global.window || {}; window.ARC = window.ARC || {};
require("../cards/journal.js");
const J = window.ARC.journal;
const sha = (q) => crypto.createHash("sha1").update(q.dark.map((r) => r.map((d) => (d ? 1 : 0)).join("")).join("\n")).digest("hex");
// the same matrix (mask choice too) as the qrcode npm package makes for these (hashes taken from it, error correction M)
assert.strictEqual(sha(LB.qr("b".repeat(60))), "13066edfcbc654ef939daf76ed6cd371f842ffb2", "version 4, 2 blocks");
assert.strictEqual(sha(LB.qr("c".repeat(100))), "8f29fc0ed8d20efff084cbc7321b4614d3934b86", "version 6, 4 blocks");
assert.strictEqual(sha(LB.qr("corkbark://a/" + "z".repeat(150))), "a5babfc25d50deee5982d9735ef9fc5f6eae9a25", "version 9: version bits");
// the structure of a short one
const q = LB.qr(LB.link("pumpkin"));
assert.strictEqual(q.version, 2); assert.strictEqual(q.size, 25);
const finder = (x0, y0) => { for (let dy = 0; dy < 7; dy++) for (let dx = 0; dx < 7; dx++) { const d = Math.max(Math.abs(dx - 3), Math.abs(dy - 3)); assert.strictEqual(q.dark[y0 + dy][x0 + dx], d !== 2, `finder ${x0},${y0} at ${dx},${dy}`); } };
finder(0, 0); finder(18, 0); finder(0, 18);
for (let i = 8; i < 17; i++) { assert.strictEqual(q.dark[6][i], i % 2 === 0, "timing row"); assert.strictEqual(q.dark[i][6], i % 2 === 0, "timing column"); }
assert.strictEqual(q.dark[17][8], true, "the dark module");
assert.strictEqual(LB.qr("x".repeat(400)), null, "too long for version 10: none (the caller never sends one)");
assert.strictEqual(LB.qr("é").version, 1, "UTF-8 bytes");
assert.deepStrictEqual(LB.utf8("é🐍"), [0xc3, 0xa9, 0xf0, 0x9f, 0x90, 0x8d]);
// the link
assert.strictEqual(LB.link("pumpkin"), "corkbark://a/pumpkin");
assert.strictEqual(LB.link("a b/ü"), "corkbark://a/a%20b%2F%C3%BC");
assert.strictEqual(LB.idOf(LB.link("a b/ü")), "a b/ü");
assert.strictEqual(LB.idOf("corkbark://animal/rex?x=1"), "rex");
assert.strictEqual(LB.idOf("CORKBARK://a/rex"), "rex");
assert.strictEqual(LB.idOf("app.onemoretank.reptiles://auth-callback?code=1"), null, "the sign-in link is not a label");
assert.strictEqual(LB.idOf("https://example.com/a/rex"), null);
assert.strictEqual(LB.idOf("corkbark://a/%E0%A4%A"), null, "bad escapes: none");
assert.strictEqual(LB.idOf(""), null);
// what a label says
assert.deepStrictEqual(LB.facts({ id: "p", name: "Pumpkin", species: "Ball Python", morph: "Pastel", sex: "Female", hatched: "2024-06-03", enclosure: "Rack 2" }).lines, ["Ball Python", "Pastel", "Female · Hatched Jun 3, 2024", "Enclosure: Rack 2"]);
assert.deepStrictEqual(LB.facts({ id: "r", name: "Rex", sex: "male", acquired: "2025-01-01" }).lines, ["Male · Since Jan 1, 2025"]);
assert.deepStrictEqual(LB.facts({ id: "x", name: "" }), { id: "x", name: "Animal", lines: [], link: "corkbark://a/x" });
// the page
const animals = Array.from({ length: 12 }, (_, i) => ({ id: `a${i}`, name: i === 3 ? "Sir Reginald Montgomery Fitzgerald The Third" : `Animal ${i + 1}`, species: "Leopard Gecko", morph: "Tremper Albino", sex: "Female", hatched: "2025-05-01" }));
const d = LB.doc(animals, { J, appName: "Corkbark", today: "2026-12-25" });
assert.strictEqual(d.pages.length, 2, "10 a page"); assert.strictEqual(d.count, 12);
assert.strictEqual(d.file, "corkbark-labels-2026-12-25.pdf"); assert.strictEqual(d.title, "Corkbark Enclosure Labels");
const borders = d.pages[0].ops.filter((o) => o.t === "rect" && o.stroke);
assert.strictEqual(borders.length, 10);
assert.deepStrictEqual(borders.slice(0, 3).map((b) => [b.x, b.y]), [[13.25, 38], [314.75, 38], [13.25, 182]], "Avery 5163 positions");
borders.forEach((b) => assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= LB.PAGE.w && b.y + b.h <= LB.PAGE.h, "on the page"));
const texts = d.pages[0].ops.filter((o) => o.t === "text");
assert.ok(texts.some((t) => t.s === "Animal 1" && t.bold), "the name");
assert.ok(texts.some((t) => t.s === "Tremper Albino"), "the morph");
assert.ok(texts.some((t) => t.s === "Female · Hatched May 1, 2025".replace("·", "\u00B7")), texts.map((t) => t.s).join("|"));
// a long name is made smaller or cut with "…", never past the label's edge
const lab4 = borders[3], tx = texts.filter((t) => t.x > lab4.x && t.x < lab4.x + lab4.w && t.y > lab4.y && t.y < lab4.y + lab4.h);
tx.forEach((t) => assert.ok(t.x + J.width(t.s, t.size, t.bold) <= lab4.x + lab4.w, `"${t.s}" fits`));
// one animal: its name in the file; copies fill a page
const one = LB.doc([animals[0]], { J, appName: "Corkbark", copies: 10, today: "2026-12-25" });
assert.strictEqual(one.file, "corkbark-label-animal-1-2026-12-25.pdf"); assert.strictEqual(one.count, 10); assert.strictEqual(one.pages.length, 1);
assert.strictEqual(LB.doc([animals[0]], { J, copies: 50 }).count, 10, "copies: at most 10");
// a real PDF
const bin = J.pdf(d);
assert.ok(bin.startsWith("%PDF-1.4") && /\/Count 2/.test(bin) && bin.trim().endsWith("%%EOF"));
assert.ok(J.svg(d, 0, { width: 360 }).startsWith("<svg"));
console.log("test2140 ok");
