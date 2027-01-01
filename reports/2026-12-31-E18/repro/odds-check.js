// Independent check of the Genetics Calculator's odds (apps/reptile/www/rgenetics.js) against a brute-force Punnett
// enumeration written here from scratch: every full genotype of each parent (possible hets as weighted genotypes), every
// gamete, every baby. Compares, for random pairings, P(each gene shows), P(two genes show together), and each baby's het
// chance. Usage: REPO=<checkout> node odds-check.js [n]
const path = require("path"); const REPO = path.resolve(process.env.REPO || "/root/w/e18w");
const G = require(path.join(REPO, "apps/reptile/www/rgenetics.js"));
const N = +process.argv[2] || 3000;
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
// independent model: per locus list of {a:[x,y], p}
function parentLoci(sp, picks) {
  const S = G.SPECIES[sp], loci = {};
  const locusOf = (g) => g.locus || g.id;
  const inc = {};
  for (const [id, st] of Object.entries(picks)) {
    const g = S.genes.find((x) => x.id === id);
    if (g.type === "rec") loci[id] = st === "vis" ? [[[id, id], 1]] : st === "het" ? [[[id, "+"], 1]] : st === "66" ? [[[id, "+"], 2 / 3], [["+", "+"], 1 / 3]] : [[[id, "+"], 0.5], [["+", "+"], 0.5]];
    else { const L = locusOf(g); (inc[L] = inc[L] || []).push(...(st === "2" ? [id, id] : [id])); }
  }
  for (const [L, al] of Object.entries(inc)) loci[L] = [[al.length === 2 ? al : [al[0], "+"], 1]];
  return loci;
}
function babies(sp, dam, sire) {
  const A = parentLoci(sp, dam), B = parentLoci(sp, sire);
  const L = [...new Set([...Object.keys(A), ...Object.keys(B)])];
  // enumerate: for each locus, all (damGenotype, sireGenotype, damAllele, sireAllele)
  let out = [{ p: 1, g: {} }];
  for (const l of L) {
    const da = A[l] || [[["+", "+"], 1]], sa = B[l] || [[["+", "+"], 1]], nx = [];
    for (const o of out) for (const [dg, dp] of da) for (const [sg, spp] of sa) for (const x of dg) for (const y of sg) nx.push({ p: o.p * dp * spp / 4, g: { ...o.g, [l]: [x, y] } });
    out = nx;
  }
  return { L, out };
}
const S = (sp) => G.SPECIES[sp];
const showsGene = (sp, g, id) => { const gene = S(sp).genes.find((x) => x.id === id); const L = gene.locus || gene.id; const a = g[L]; if (!a) return false; return gene.type === "rec" ? a[0] === id && a[1] === id : a.includes(id); };
const isHet = (g, id) => { const a = g[id]; return !!a && (a[0] === id) !== (a[1] === id); };
let fails = 0, checks = 0; const lines = [];
function genPicks(sp) {
  const genes = S(sp).genes, picks = {}; const n = 1 + Math.floor(rnd() * 4); let bel = 0;
  for (let i = 0; i < n; i++) {
    const g = pick(genes); if (picks[g.id]) continue;
    const st = pick(G.statesFor(g).map((x) => x[0]));
    if (g.locus === "bel") { const add = st === "2" ? 2 : 1; if (bel + add > 2) continue; bel += add; }
    picks[g.id] = st;
  }
  return picks;
}
for (let t = 0; t < N; t++) {
  const sp = rnd() < 0.6 ? "bp" : "leo";
  const dam = genPicks(sp), sire = genPicks(sp);
  const r = G.pair(sp, dam, sire); checks++;
  if (!r.ok) { fails++; lines.push(`FAIL error ${r.error} ${JSON.stringify([sp, dam, sire])}`); continue; }
  const { out } = babies(sp, dam, sire);
  const tot = r.outcomes.reduce((n, o) => n + o.p, 0);
  if (Math.abs(tot - 1) > 1e-9) { fails++; lines.push(`FAIL sum ${tot}`); }
  const used = [...new Set(Object.keys(dam).concat(Object.keys(sire)))];
  // marginal P(gene shows)
  for (const id of used) {
    const exp = out.filter((b) => showsGene(sp, b.g, id)).reduce((n, b) => n + b.p, 0);
    const got = r.outcomes.filter((o) => o.genes.includes(id)).reduce((n, o) => n + o.p, 0);
    checks++; if (Math.abs(exp - got) > 1e-9) { fails++; lines.push(`FAIL shows ${id} exp ${exp} got ${got} ${JSON.stringify([sp, dam, sire])}`); }
  }
  // joint P(two genes show)
  for (const a of used) for (const b of used) if (a < b) {
    const exp = out.filter((x) => showsGene(sp, x.g, a) && showsGene(sp, x.g, b)).reduce((n, x) => n + x.p, 0);
    const got = r.outcomes.filter((o) => o.genes.includes(a) && o.genes.includes(b)).reduce((n, o) => n + o.p, 0);
    checks++; if (Math.abs(exp - got) > 1e-9) { fails++; lines.push(`FAIL joint ${a}+${b} exp ${exp} got ${got} ${JSON.stringify([sp, dam, sire])}`); }
  }
  // het chance for recessive genes among babies that don't show it: expected P(het & not visual), from labels (floored %)
  for (const id of used) {
    const gene = S(sp).genes.find((x) => x.id === id); if (gene.type !== "rec") continue;
    const exp = out.filter((b) => isHet(b.g, id)).reduce((n, b) => n + b.p, 0);
    const sn = (gene.short || gene.name);
    let lo = 0, hi = 0;
    r.outcomes.forEach((o) => { if (o.genes.includes(id)) return; const h = o.hets.find((x) => x.endsWith(" " + sn) && new RegExp(`(^|% Possible )Het ${sn}$`).test(x) || x === `Het ${sn}`); if (!h) return; const m = /^(\d+)%/.exec(h); const q = m ? +m[1] / 100 : 1; lo += o.p * q; globalThis.__hl=(globalThis.__hl||0)+1; hi += o.p * (m ? q + 0.01 : 1); });
    checks++; if (exp < lo - 1e-9 || exp > hi + 1e-9) { fails++; lines.push(`FAIL het ${id} exp ${exp.toFixed(4)} label range ${lo.toFixed(4)}-${hi.toFixed(4)} ${JSON.stringify([sp, dam, sire])}`); }
  }
  // het chance must be the same in every outcome class that doesn't show it (loci independent)
}
console.log("het label checks with a label found:", globalThis.__hl||0);
console.log(lines.slice(0, 40).join("\n"));
console.log(`${fails} FAIL / ${checks} checks over ${N} random pairings`);
require("fs").writeFileSync(path.join(__dirname, "..", "out", "odds-check.txt"), lines.slice(0, 40).join("\n") + `\n${fails} FAIL / ${checks} checks over ${N} random pairings\n`);
