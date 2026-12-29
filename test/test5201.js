// The niche catfish a tester missed (test5201): the black lancer (Bagrichthys macracanthus), the harlequin or marbled
// lancer (Bagroides melapterus, the fish sold under "harlequin" and "marble lancer") and the true jaguar catfish
// (Liosomadoras oncinus) are found by their common names, trade names and scientific names, while the short words
// they share keep pointing at the older entries ("Harlequin" is the rasbora, "Jaguar" the cichlid). Each has sources,
// a check month and what Will It Fit? and the planner read.
const assert = require("assert");
const S = require("./species-load.js")();
const m = (q) => (S.match(q) || {}).id || null;
const top = (q) => (S.search(q, 5)[0] || {}).id || null;
const want = {
  "Black Lancer": "black-lancer", "black lancer catfish": "black-lancer", "Bagrichthys macracanthus": "black-lancer", "Lancer Catfish": "black-lancer",
  "Harlequin Lancer": "harlequin-lancer", "harlequin lancer catfish": "harlequin-lancer", "Harlequin Catfish": "harlequin-lancer", "Marble Lancer": "harlequin-lancer", "marbled lancer": "harlequin-lancer", "Bagroides melapterus": "harlequin-lancer",
  "Jaguar Catfish": "jaguar-catfish", "Liosomadoras oncinus": "jaguar-catfish", "True Jaguar Catfish": "jaguar-catfish",
  "False Jaguar Catfish": "false-jaguar-catfish", "Liosomadoras morrowi": "false-jaguar-catfish",
  "Harlequin": "harlequin-rasbora", "Harlequin Rasbora": "harlequin-rasbora", "Jaguar": "jaguar-cichlid", "Jaguar Cichlid": "jaguar-cichlid",
};
const bad = Object.entries(want).filter(([q, id]) => m(q) !== id || top(q) !== id).map(([q, id]) => `${q}: match ${m(q)}, top ${top(q)} (want ${id})`);
assert.deepStrictEqual(bad, [], "\n" + bad.join("\n"));
assert.ok(S.search("lancer", 10).some((x) => x.id === "black-lancer") && S.search("lancer", 10).some((x) => x.id === "harlequin-lancer"), "a search for lancer offers both");
for (const id of ["black-lancer", "harlequin-lancer", "jaguar-catfish", "false-jaguar-catfish"]) {
  const s = S.byId(id);
  assert.ok(s && s.g === "Fish" && s.w === "fresh", id);
  assert.ok(Array.isArray(s.src) && s.src.length >= 2 && s.checked === "2026-12", `${id}: sourced`);
  assert.ok(s.pred, `${id}: eats small fish`);
  const f = S.fit({ gal: 75, w: "fresh", targets: {} }, [{ name: "Neons", count: 10, sp: "neon-tetra" }], { sp: id, count: 1 });
  assert.ok(f && f.items.some((x) => x.kind === "pred" && x.lv === "bad" && x.dir === "it"), `${id}: Will It Fit? warns it would eat the neons`);
}
console.log("test5201 ok");
