// N1R: accent folding (searchFold = NFD, strip \p{M}, lower case) with decomposed forms and other scripts.
// Each line: query -> which tank names match. "should" = what a person would expect.
const { boot, rec, J } = require("./harness");
(async () => {
  const names = ["Café Shrimp", "Cafe\u0301 Cherry (NFD)", "Plécostomus", "Ølstykke Tank", "Straße Tank", "Łódź Tank", "Ψάρια Tank", "ガラス Tank (glass)", "カラス Tank (crow)", "ปลา Tank (fish)", "ปู Tank (crab)", "मछली Tank (fish)", "मछला Tank", "Ｎｅｏｎ Fullwidth", "ﬁsh Ligature", "❤️ Heart", "1️⃣ Keycap", "Ñandú", "İzmir"];
  const tanks = names.map((n, i) => rec(n, { id: `t${i}`, name: n, group: "Fish", livestock: [] }));
  const h = await boot({ tanks });
  const S = h.w.ARC.searchModel, m = h.card._model();
  const q = (x) => S(m, x).groups.tanks.map((t) => t.name);
  const cases = [
    ["cafe", "Café Shrimp + Café Cherry (NFD)"], ["caf\u00e9", "both Café"], ["cafe\u0301", "both Café (query typed decomposed)"],
    ["pleco", "Plécostomus"], ["nandu", "Ñandú"], ["izmir", "İzmir"], ["ψαρια", "Ψάρια"],
    ["olstykke", "Ølstykke (Ø has no decomposition)"], ["strasse", "Straße (ß)"], ["lodz", "Łódź (Ł has no decomposition)"],
    ["ガラス", "only ガラス (glass)"], ["カラス", "only カラス (crow)"], ["ปู", "only ปู (crab)"], ["मछली", "only मछली"],
    ["neon", "Ｎｅｏｎ (fullwidth)"], ["fish", "ﬁsh (ligature)"], ["❤", "❤️ Heart"], ["1", "1️⃣ Keycap"], ["\u0301", "nothing (query is only a mark)"],
  ];
  const out = cases.map(([x, should]) => `${J(x)} -> ${J(q(x))}   | expected: ${should}`);
  out.push("searchFold('ガ') = " + J(h.w.eval("(x)=>x")(String("ガ").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase())) + "  (dakuten U+3099 is \\p{M})");
  console.log(out.join("\n"));
  require("fs").writeFileSync(__dirname + "/out/s15_fold.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
