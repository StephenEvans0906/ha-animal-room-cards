// E18: the Genetics Calculator's findings in one run (apps/reptile/www/rgenetics.js; the same functions the screen calls:
// readMorph for an animal's Morph / Hets, pair for the results, and the welfare notes it shows).
// Usage: REPO=<checkout> node genetics-findings.js   (writes ../out/genetics-findings.txt)
const fs = require("fs"), path = require("path"); const REPO = path.resolve(process.env.REPO || "/root/w/e18w");
const G = require(path.join(REPO, "apps/reptile/www/rgenetics.js"));
const out = []; const ok = (c, s, d = "") => out.push(`${c ? "ok  " : "FAIL"} ${s}${d ? "\n       " + d : ""}`);
const res = (r) => r.outcomes.map((o) => `${o.pct} ${o.name}${o.hets.length ? " [" + o.hets.join(", ") + "]" : ""}`).join(" | ");
// 1. a super form typed as "Super X" where X's other spelling has "super x" as an alias
for (const [m, gene, want] of [["Super Yellow Belly", "yellowbelly", "2"], ["Super Fire", "fire", "2"], ["Ivory", "yellowbelly", "2"], ["Super Pastel", "pastel", "2"]]) {
  const r = G.readMorph("bp", m, ""); const p = G.pair("bp", r.picks, {});
  ok(r.picks[gene] === want, `BP Morph "${m}" is read as ${want === "2" ? "two copies" : "one copy"} of ${gene}`, `read: ${JSON.stringify(r.picks)} → "${G.describe("bp", r.picks)}"; × Normal: ${res(p)}`);
}
// 2. possible hets: the calculator's own labels typed back in, and common spellings (see hets-read.js for the full list)
for (const [h, want] of [["33% Possible Het Clown", 1 / 3], ["60% Possible Het Clown", 0.6], ["45% Possible Het Clown", 5 / 11], ["Het Clown 66%", 2 / 3], ["Pos Clown", 0.5]]) {
  const r = G.readMorph("bp", "Normal", h); const st = r.picks.clown; const q = st === "het" ? 1 : st === "66" ? 2 / 3 : st === "50" ? 0.5 : 0;
  const p = G.pair("bp", r.picks, { clown: "vis" }), got = p.outcomes.filter((o) => o.genes.includes("clown")).reduce((n, o) => n + o.p, 0);
  ok(Math.abs(q - want) < 0.01, `Hets "${h}" × a Clown male: ${G.pct(want / 2)} Clown babies expected`, `read as ${st}; shown ${G.pct(got)} Clown`);
}
// 3. welfare: pairings breeders treat as lethal or a problem
const sp = G.pair("bp", { spider: "1" }, { spider: "1" });
ok(sp.warns.concat(sp.notes).some((t) => /homozygous|super spider|two copies|survive|lethal/i.test(t)), "Spider × Spider says something about the Spider (Homozygous) quarter (reported not to survive / never proven), as Champagne × Champagne does", `${res(sp)} · warns: ${sp.warns.join(" / ")}`);
for (const [a, n] of [["cinnamon", "Super Cinnamon"], ["blackpastel", "Super Black Pastel"]]) { const r = G.pair("bp", { [a]: "1" }, { [a]: "1" }); ok(r.warns.concat(r.notes).length > 0, `${n} (25% of a ${n.slice(6)} × ${n.slice(6)} clutch) gets a welfare note (kinks / duckbill reported in the supers)`, `${res(r)} · notes ${r.warns.length + r.notes.length}`); }
const ch = G.pair("bp", { champagne: "1" }, { champagne: "1" });
ok(ch.warns.length === 1, "Champagne × Champagne shows its super-Champagne warning once", ch.warns.map((t, i) => `${i + 1}. ${t}`).join("\n       "));
const ch2 = G.genotypes("bp", { champagne: "2" });
ok(!!ch2.error, "a parent picked as Champagne \"Two Copies (Homozygous)\" (reported not to survive) is questioned", JSON.stringify(ch2).slice(0, 120));
// 4. polygenic / line-bred traits
const tg = G.readMorph("leo", "Tangerine", ""), tgp = G.pair("leo", tg.picks, G.readMorph("leo", "Tangerine", "").picks);
ok(!/^100% Normal$/.test(res(tgp)), "Tangerine × Tangerine (a line-bred, polygenic trait) isn't shown as 100% Normal", `parents read ${JSON.stringify(tg)}; results: ${res(tgp)}; any=${tgp.any}`);
// the parent card's hint for a name it doesn't know
const ui = fs.readFileSync(path.join(REPO, "apps/reptile/www/rgeneticsui.js"), "utf8");
ok(!/Add any gene that's missing with Edit Genes/.test(ui), "the \"Not In The Gene List\" hint doesn't promise Edit Genes can add a missing gene (Edit Genes lists only the curated genes)", "rgeneticsui.js:36 says \"Add any gene that's missing with Edit Genes.\"; :70 lists only sp.genes");
// 5. names
const db = G.pair("leo", { tremper: "vis", eclipse: "vis", blizzard: "vis" }, { tremper: "vis", eclipse: "vis", blizzard: "vis" });
ok(/Diablo Blanco/.test(res(db)), "Tremper Albino + Eclipse + Blizzard is named Diablo Blanco (on the masterlist the gene list cites)", res(db));
console.log(out.join("\n")); fs.writeFileSync(path.join(__dirname, "..", "out", "genetics-findings.txt"), out.join("\n") + "\n");
