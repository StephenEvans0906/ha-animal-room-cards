// R5: the base each J row gets on its first touch (Added 1, nothing saved): start n, off, at, frozen ids, text.
// Run: node r5-jbases.js   (needs ../repro/out/old-phone-files.json from build-old.js)
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/c2-J";
process.env.TZ = "America/Phoenix";
const L = require(path.join(REPO, "app/www/fishlogic.js"));
const files = JSON.parse(fs.readFileSync(path.join(__dirname, "../repro/out/old-phone-files.json"), "utf8"));
const lists = { tanks: JSON.parse(files["tanks.json"]), log: JSON.parse(files["log.json"]), supplies: JSON.parse(files["supplies.json"]), deleted: JSON.parse(files["deleted.json"]) };
const out = [];
for (const it of lists.tanks) { const t = JSON.parse(it.description);
  for (const row of t.livestock || []) {
    const r = L.fishLog(lists, { tank: t.id, type: "added", what: row.name, count: 1 }, { now: Date.now() });
    if (!r.result.ok) { out.push(`${t.name} / ${row.name}: refused ${r.result.error}`); continue; }
    const op = r.ops.find((o) => o.list === "tanks"); const nt = JSON.parse(op.description); const b = (nt.livestock.find((x) => x.name === row.name) || {}).base || {};
    out.push(`${t.name} / ${row.name} (${JSON.stringify(row.count)}): start ${JSON.stringify(b.n)}${b.off ? `, off ${b.off} as of ${b.at.date}` : ""}${b.ids && b.ids.length ? `, FROZEN ${b.ids.length}` : ""}${b.text ? `, text ${JSON.stringify(b.text)}` : ""}`);
  } }
console.log(out.join("\n")); fs.writeFileSync(path.join(__dirname, "out/r5-jbases.txt"), out.join("\n") + "\n");
