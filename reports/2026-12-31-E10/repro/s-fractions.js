// E10 (Siphon, fractions in number boxes, new since R12): what ARC.readNum (cards/shared.js, every Siphon number box)
// makes of hostile fractions, and whether a fraction's value can be saved again unchanged (Edit Entry). Then the real app:
// a Dose of "1/3" mL logged, then Edit Entry → Save with no change. REPO=<checkout> node s-fractions.js
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/e10w";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const out = []; const say = (s) => { out.push(s); console.log(s); };
const w = new JSDOM("<body></body>", { runScripts: "outside-only" }).window;
w.eval(fs.readFileSync(path.join(REPO, "cards/shared.js"), "utf8"));
const rn = w.ARC.readNum;
for (const kind of ["amount", "pos", "value", "big", "money", "count", "pct"]) {
  const row = [];
  for (const t of ["1/2", "1/3", "2/3", "1/16", "1 1/2", "1-1/2", "3/2", "1/0", "0/0", "0/5", "1/100000", "1/2/3", "-1/2", "½", "1/2.5", "99999999/1", "7 1/3", "1 / 4", "0.3333", "0.6667", "0.0625"]) {
    const r = rn(t, kind, "Amount"); row.push(`${JSON.stringify(t)}→${r.err ? "✗ " + r.err.replace("⚠️ ", "") : r.v}`);
  }
  say(`${kind}: ${row.join(" · ")}`);
}
// a fraction's own value typed again: refused?
for (const kind of ["amount", "pos"]) for (const f of ["1/3", "2/3", "1/7", "1/16", "1/32", "5/8"]) { const v = rn(f, kind, "Amount").v; if (v == null) continue; const again = rn(String(v), kind, "Amount"); say(`${kind} "${f}" saves ${v}; that value typed again: ${again.err ? "REFUSED " + again.err : "ok " + again.v}`); }
fs.writeFileSync(path.join(__dirname, "../out/s-fractions.txt"), out.join("\n") + "\n");
