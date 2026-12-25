// Reptile app care guide v3: look-alike entries stay apart. Reticulated python and the dwarf locality form, gray and
// black rat snakes, Stimson's and Children's pythons each have their own scientific name, and every common name, alias
// and scientific name of one resolves to that entry, not its look-alike.
const assert = require("assert");
const G = require("../apps/reptile/www/rguide.js");
const PAIRS = [["reticulated-python", "dwarf-reticulated-python"], ["gray-rat-snake", "black-rat-snake"], ["stimsons-python", "childrens-python"]];
const SCI = { "dwarf-reticulated-python": "Malayopython reticulatus jampeanus", "reticulated-python": "Malayopython reticulatus", "gray-rat-snake": "Pantherophis spiloides", "black-rat-snake": "Pantherophis alleghaniensis", "stimsons-python": "Antaresia stimsoni", "childrens-python": "Antaresia childreni" };
for (const [a, b] of PAIRS) {
  const A = G.byId(a), B = G.byId(b);
  assert.ok(A && B, a + " / " + b);
  assert.notStrictEqual(G.key(A.sci), G.key(B.sci), `${a} and ${b} share a scientific name`);
  assert.notStrictEqual(A.n, B.n);
  for (const e of [A, B]) {
    assert.strictEqual(e.sci, SCI[e.id], e.id + " sci");
    for (const q of [e.n, e.sci, ...e.syn]) {
      const m = G.match(q);
      assert.ok(m && m.entry.id === e.id, `"${q}" resolves to ${m && m.entry.id}, not ${e.id}`);
    }
    // the card shows its own name
    assert.ok(G.search(e.n)[0].id === e.id, e.id + " search");
  }
}
assert.strictEqual(G.match("Selayar Retic").entry.id, "dwarf-reticulated-python");
assert.strictEqual(G.match("Malayopython reticulatus").entry.id, "reticulated-python");
console.log("test1104 ok");
