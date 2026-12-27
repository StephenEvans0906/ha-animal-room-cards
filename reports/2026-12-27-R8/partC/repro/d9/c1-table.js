// D9 part C: turns out/c1-fields.json (from c1-fields.js) into the report's field table: field → type → junk tried →
// result → pass/fail. A number box fails when junk is saved as a different number ("1,5" → 15, "0x10" → 16, "1 5" → 15);
// a refusal passes when it names the field. Run: node c1-table.js   (output out/c1-table.md)
const fs = require("fs"), path = require("path");
const rows = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "out", "d9", "c1-fields.json"), "utf8"));
const by = new Map(); for (const r of rows) { const k = `${r.group} · ${r.field}`; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
const TYPE = (f, rs) => (/date|_acq|_hatch|_qsince|_exp|_start/.test(f) ? "date (YYYY-MM-DD)" : rs.some((r) => r.junk === "1,5") ? "number" : "text");
const out = ["| Screen · field | Stores | Junk tried | Result | Pass / Fail |", "|---|---|---|---|---|"];
for (const [k, rs] of by) {
  const f = k.split(" · ")[1], t = TYPE(f, rs);
  const parts = [], bad = [];
  for (const r of rs) {
    const j = JSON.stringify(r.junk.length > 12 ? r.junk.slice(0, 6) + "…" : r.junk).replace(/\|/g, "\\|");
    const res = r.err ? "refused" : r.closed ? `saved ${r.stored}` : "kept open";
    parts.push(`${j} ${res}`);
    if (t === "number" && !r.err && r.closed && ["1,5", "0x10", "1 5", "1e3"].includes(r.junk) && r.stored !== "(not saved)") bad.push(`${r.junk}→${r.stored}`);
  }
  const msgs = [...new Set(rs.filter((r) => r.err).map((r) => r.err.replace(/^⚠️ /, "")))].slice(0, 2).join("; ");
  const set = t === "number" ? "number set (14)" : t === "text" ? "text set (5)" : "date set (5)";
  const sh = (j) => (j.length > 12 ? "3000×x" : /^\s+$/.test(j) ? "(spaces)" : j.replace(/\n/g, "⏎"));
  const refused = rs.filter((r) => r.err).map((r) => sh(r.junk)).join(", ");
  const saved = rs.filter((r) => !r.err && r.closed).map((r) => `${sh(r.junk)}→${String(r.stored).length > 24 ? String(r.stored).slice(0, 18) + "…" : r.stored}`).join(", ");
  const cell = (x) => x.replace(/\|/g, "\\|");
  out.push(`| ${k.replace(" · ", " · `") + "`"} | ${t} | ${set} | ${cell(`${refused ? `Refused ${refused}${msgs ? ` ("${msgs}")` : ""}` : "Nothing refused"}${saved ? `. Saved ${saved}` : ""}`)} | ${bad.length ? `FAIL (${cell(bad.join(", "))})` : "pass"} |`);
}
fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c1-table.md"), out.join("\n") + "\n"); console.log(out.length - 2, "rows");
