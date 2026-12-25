// Reptile app care guide v2: search finds common-name aliases, old scientific names and morph / locality names; the
// species page's source line ("Sources: ReptiFiles, Reptile Database · Checked Dec 2026"); "About" marks the fields
// not confirmed in two sources, feeding included; caecilians are amphibians to the app.
const assert = require("assert");
const G = require("../apps/reptile/www/rguide.js");
const M = require("../apps/reptile/www/rmodel.js");
const D = G.data();
const top = (q) => (G.search(q)[0] || {}).id;
// every alias and old scientific name finds its own species first (or ties with it at the top)
let checked = 0;
for (const e of D) for (const nm of [e.n, e.sci, ...e.syn]) {
  const r = G.search(nm, { limit: 400 });
  assert.ok(r.length && G.score(r[0], nm) === G.score(e, nm), `"${nm}" finds ${e.id} first (got ${r[0] && r[0].id})`);
  checked++;
}
// old names people still type
const old = [["Python curtus brongersmai", "blood-python"], ["Chamaeleo calyptratus", "veiled-chameleon"], ["azureus", "blue-poison-dart-frog"], ["Litoria caerulea", "whites-tree-frog"], ["Royal Python", "ball-python"], ["Crestie", "crested-gecko"], ["Rhacodactylus ciliatus", "crested-gecko"], ["Ptychozoon kuhli", "kuhls-flying-gecko"]];
for (const [q, id] of old) assert.strictEqual(top(q), id, `${q} → ${id}`);
// match() for a typed name with morph words
assert.strictEqual(G.match("Female Pastel Ball Python").entry.id, "ball-python");
assert.strictEqual(G.match("Kaloula pulchra").entry.id, "chubby-frog");
// sources line and links
const bp = G.byId("ball-python");
const line = G.sourceLine(bp);
assert.ok(/^Sources: [A-Z][^·]+ · Checked [A-Z][a-z]{2} 20\d\d$/.test(line), line);
assert.ok(line.includes("ReptiFiles"), line);
assert.strictEqual(G.sourceLine({ src: ["rf:x-care-guide", "rdb:genus=A&species=b", "rf:y"], checked: "2026-12" }), "Sources: ReptiFiles, Reptile Database · Checked Dec 2026");
assert.deepStrictEqual(G.sources({ src: ["rf:x-care-guide", "rdb:genus=A&species=b", "zz:nope", "aw:"] }).map((s) => s.url), ["https://reptifiles.com/x-care-guide/", "https://reptile-database.reptarium.cz/species?genus=A&species=b"]);
assert.strictEqual(G.sourceLine({}), "");
assert.strictEqual(G.sourceLine({ src: [], checked: "2026-13" }), "");
// "About" on unconfirmed fields only, feeding rows included; "None Needed" never gets "About"
const card = (e) => Object.fromEntries(G.card(e));
const fake = { ...bp, unc: ["feed", "rh", "bask"], bask: null };
const c = card(fake);
assert.ok(/^About Every/.test(c["Feeding (Adult)"]) && /^About /.test(c["Humidity Day"]) && c["Basking Spot"] === "None Needed" && !/^About/.test(c["Day Temp"]), JSON.stringify(c));
const c2 = card({ ...bp, unc: [] });
assert.ok(Object.values(c2).every((v) => !/^About /.test(v)), "no About when everything is confirmed");
// caecilians count as amphibians
const cae = D.find((e) => e.g === "Caecilian");
assert.ok(cae, "a caecilian is in the guide");
assert.strictEqual(M.groupOf({ group: "Caecilian" }), "amphibian");
assert.ok(G.GROUPS.includes("Caecilian"));
console.log(`test1101 ok (${checked} names searched)`);
