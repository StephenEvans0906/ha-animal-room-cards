// R8: does sync.js joinGone's `stable` give the same id fishlogic gives a row on its first touch (stableRid)?
// sync's helper is taken from the source text (it is local to joinGone); fishlogic's by logging on a base-less row.
// Run: node r8-stable.js (REPO env)
const R = require("../new/rlib.js");
const { L, J, P, mk, go, tankOf } = R;
const src = require("fs").readFileSync(require("path").join(R.REPO, "app/www/sync.js"), "utf8");
const m = src.match(/const stable = \(name\) => \{[^\n]*\};/); if (!m) throw new Error("stable not found");
const mkStable = new Function("w", m[0] + "\nreturn stable;");
const out = []; let bad = 0;
for (const tid of ["t", "T 1", "75g-ÄÖ"]) for (const name of ["Neon", " Neon ", "NEON", "Neon Tetra", "Неон", "ネオン", "🦐", "🐟 🐠", "👨‍👩‍👧", "❤️", "Ελληνικός Σ", "ΣΣ", "İstanbul", "a-b", "#1", "١٢", "Ⅻ", "café", "cafe\u0301", "x\u200by"]) {
  const l = mk([{ id: tid, name: "T", livestock: [{ name, count: 5 }] }], []);
  const g = go(l, L.fishLog, { tank: tid, type: "count", what: name, count: 5 });
  const row = (tankOf(g.lists, tid).livestock || [])[0];
  const fl = g.r.result.ok && row && row.base ? row.base.rid : `(refused/none: ${g.r.result.error || J(row)})`;
  const sy = mkStable({ id: tid })(row ? row.name : name);
  const ok = fl === sy; if (!ok) bad++;
  out.push(`${ok ? "OK   " : "DIFF "} tank ${J(tid)} name ${J(name)} (stored ${J(row && row.name)}): fishlogic ${J(fl)} · sync ${J(sy)}`);
}
console.log(out.join("\n")); console.log(`${bad} differ`);
require("fs").writeFileSync(require("path").join(__dirname, "out/r8-stable.txt"), out.join("\n") + `\n${bad} differ\n`);
