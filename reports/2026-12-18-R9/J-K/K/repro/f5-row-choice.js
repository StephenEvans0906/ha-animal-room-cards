// F5: which row voice picks, and refusals, side by side with the app given the very same input.
const K = require("./lib.js");
const NOW = 1797350400123;
const out = [];
function both(label, rows, args) {
  const mk = () => K.mkLists([{ id: "t", name: "Tank", livestock: rows }]);
  const h = mk(), p = mk();
  const v = K.say(h, args, NOW);
  const a = K.run(p, K.L.fishLog, args, NOW);
  out.push({ label, input: args, voice: { said: v.summary, rows: K.rows(h, "t") }, app: { said: a.ok ? a.summary : a.error, rows: K.rows(p, "t") } });
}
both("a Count names an animal the one-row tank doesn't have", [{ name: "Blue Dream Shrimp", count: 30 }], { tank: "t", type: "count", what: "guppies", count: 5 });
both("a Count names an animal, two-row tank (control)", [{ name: "Blue Dream Shrimp", count: 30 }, { name: "Nerite", count: 2 }], { tank: "t", type: "count", what: "guppies", count: 5 });
both("b loose name picks the first row that contains it", [{ name: "Black Neon Tetra", count: 6 }, { name: "Neon Tetra", count: 12 }], { tank: "t", type: "loss", what: "neon", count: 1 });
both("c sale of more than there are today", [{ name: "Neon", count: 12 }], { tank: "t", type: "sale", what: "Neon", count: 15, price: 30 });
const txt = JSON.stringify(out, null, 1); console.log(txt); require("fs").writeFileSync(__dirname + "/out/f5-row-choice.json", txt);
