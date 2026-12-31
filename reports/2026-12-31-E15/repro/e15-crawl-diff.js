// E15: compare two crawls (e15-crawl.js) of one app and size: buttons that went or came, taps that now reach another
// screen, a changed toast, and new errors. node e15-crawl-diff.js <old.json> <new.json>  (prints; tee into OUT/out)
const fs = require("fs");
const [A, B] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const norm = (s) => String(s || "").replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "").replace(/\s+/g, " ").trim();
const L = [`== ${B.app} ${B.size}: ${A.label} (${Object.keys(A.taps).length} taps) → ${B.label} (${Object.keys(B.taps).length} taps)`];
if (B.bootErrs.length || A.bootErrs.length) L.push(`boot errors: old ${JSON.stringify(A.bootErrs)} new ${JSON.stringify(B.bootErrs)}`);
for (const rt of new Set([...Object.keys(A.routes), ...Object.keys(B.routes)])) {
  const a = A.routes[rt] || {}, b = B.routes[rt] || {};
  if (a.error !== b.error) L.push(`route ${rt}: old ${a.error || a.title} / new ${b.error || b.title}`);
  else if (a.title !== b.title) L.push(`route ${rt}: title "${a.title}" → "${b.title}"`);
  const ta = new Set(a.targets || []), tb = new Set(b.targets || []);
  const gone = [...ta].filter((x) => !tb.has(x)), came = [...tb].filter((x) => !ta.has(x));
  if (gone.length) L.push(`route ${rt}: buttons only on old: ${gone.map((x) => JSON.stringify(x)).join(", ")}`);
  if (came.length) L.push(`route ${rt}: buttons only on new: ${came.map((x) => JSON.stringify(x)).join(", ")}`);
  if ((b.errs || []).length) L.push(`route ${rt}: NEW ERRORS ${JSON.stringify(b.errs)}`);
}
let same = 0;
for (const k of Object.keys(B.taps)) {
  const a = A.taps[k], b = B.taps[k]; if (!a) continue;
  const d = [];
  if (norm(a.title) !== norm(b.title)) d.push(`screen "${a.title}" → "${b.title}"`);
  if (norm(a.toast) !== norm(b.toast)) d.push(`toast "${a.toast}" → "${b.toast}"`);
  if ((a.error || "") !== (b.error || "")) d.push(`error "${a.error || ""}" → "${b.error || ""}"`);
  if (a.gone !== b.gone) d.push(`gone ${!!a.gone} → ${!!b.gone}`);
  const ea = (a.errs || []).length, eb = (b.errs || []).length; if (eb && JSON.stringify(a.errs) !== JSON.stringify(b.errs)) d.push(`ERRORS new: ${JSON.stringify(b.errs).slice(0, 600)}${ea ? ` (old had ${ea})` : ""}`);
  if (!d.length && norm(a.text) !== norm(b.text)) { // the same screen, other words: the first place they part
    const x = norm(a.text), y = norm(b.text); let i = 0; while (i < x.length && x[i] === y[i]) i++;
    d.push(`text differs at ${i}: old "…${x.slice(Math.max(0, i - 40), i + 80)}…" / new "…${y.slice(Math.max(0, i - 40), i + 80)}…"`);
  }
  if (d.length) L.push(`${k}\n    ${d.join("\n    ")}`); else same++;
}
const onlyOld = Object.keys(A.taps).filter((k) => !B.taps[k]);
if (onlyOld.length) L.push(`taps only on old: ${onlyOld.join(" | ")}`);
L.push(`(${same} taps the same)`);
console.log(L.join("\n"));
