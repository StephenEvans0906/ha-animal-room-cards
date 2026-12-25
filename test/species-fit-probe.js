// Will It Fit? on fixed tanks, for comparing two versions of the species guide (test1141, docs/launch/species-guide-v2.md).
// probe(S) → {match: {typed name: id}, fit: {"tank|species": {v: verdict, bad, know, crowd: ratio or null}}}
// Tanks: Stephen's real tanks (fit-tanks.js) and every tank of the big room (perf/bigroom.js), whose livestock names are
// linked with S.match as the tank popup would. Not a test itself.
const T = require("./fit-tanks.js");
const { make } = require("./perf/bigroom.js");
const ADD = ["neon-tetra", "cardinal-tetra", "ember-tetra", "harlequin-rasbora", "betta", "guppy", "bronze-cory", "panda-cory", "pygmy-cory", "otocinclus", "bristlenose-pleco", "kuhli-loach", "honey-gourami", "dwarf-gourami", "angelfish", "german-blue-ram", "zebra-danio", "cherry-barb", "tiger-barb", "rummy-nose-tetra", "neocaridina-shrimp", "amano-shrimp", "nerite-snail", "mystery-snail", "axolotl", "endlichers-bichir", "senegal-bichir", "oscar", "exodon", "white-cloud-mountain-minnow", "electric-blue-crayfish", "clown-loach", "common-pleco", "fancy-goldfish"];
module.exports = (S) => {
  const match = {}, fit = {};
  const tanks = Object.entries(T).filter(([k]) => typeof T[k] === "object" && T[k].rows).map(([k, t]) => ({ key: k, gal: t.gal, w: t.w, targets: t.targets, rows: t.rows }));
  const big = make({ tanks: 100, log: 0, tests: 0, rows: 500, plants: 0, money: 0, supplies: 0 });
  for (const r of big.tanks) {
    const d = JSON.parse(r.description);
    const rows = d.livestock.map((x, i) => { const m = S.match(x.name); match[x.name.replace(/ \d+$/, "")] = m ? m.id : null; return { name: x.name, count: /shrimp/i.test(x.name) ? 20 : /snail/i.test(x.name) ? 3 : 6 + (i % 3) * 2, sp: m ? m.id : null }; });
    tanks.push({ key: d.id, gal: d.volume, w: "fresh", targets: Object.fromEntries(d.waterParams.filter((p) => ["temp", "ph", "gh", "kh"].includes(p.k)).map((p) => [p.k === "temp" ? "t" : p.k, [p.lo, p.hi]])), rows });
  }
  for (const t of tanks) {
    const adds = [...new Set([...t.rows.map((r) => r.sp).filter(Boolean), ...ADD])].filter((id) => S.byId(id));
    for (const id of adds) {
      const own = t.rows.some((r) => r.sp === id), res = S.fit(t, t.rows, { sp: id, count: own ? 1 : Math.max(1, +S.byId(id).school || 1) });
      if (!res) continue;
      const cr = res.items.find((x) => x.kind === "crowd");
      fit[`${t.key}|${id}`] = { v: res.verdict, bad: res.n.bad, know: res.n.know, crowd: cr ? Math.round(cr.ratio * 100) / 100 : null, kinds: res.items.filter((x) => x.lv !== "good").map((x) => x.kind).sort().join(",") };
    }
  }
  return { match, fit };
};
