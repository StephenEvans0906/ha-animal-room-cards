// Merges out/census-*.json (from wrap-census.js, ha-user.js) and prints the Z8 words census. Output: out/census.txt
const fs = require("fs"), path = require("path"), C = require("./census2.js");
const dir = path.join(__dirname, "..", "out");
for (const f of fs.readdirSync(dir).filter((f) => /^census-.*\.json$/.test(f))) {
  for (const v of JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))) {
    const k = `${v.kind}|${v.text}`; if (!C.seen.has(k)) C.seen.set(k, { ...v, where: new Set() });
    v.where.forEach((w) => C.seen.get(k).where.add(`${f.replace(/^census-|\.json$/g, "")}: ${w}`));
  }
}
const txt = C.report();
fs.writeFileSync(path.join(dir, "census.txt"), txt + "\n");
fs.writeFileSync(path.join(dir, "census-all.tsv"), C.all() + "\n");
console.log(txt);
