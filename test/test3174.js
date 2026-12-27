// Commas in a typed number, the same rule in every app (Stephen, 26 Dec 2026): a comma before exactly three digits is a
// thousands separator ("1,250" = 1250, "1,250.50" = 1250.5); any other comma is refused with "Use A Period For
// Decimals (3.5)", never read as "3,5" = 35 or 3.5. Hex ("0x10") and exponents ("1e3") are refused (ARC.readNum).
const assert = require("assert");
const { boot } = require("./app-boot.js");
(async () => {
  const h = await boot();
  const { readNum } = h.w.ARC;
  const ok = (t, kind, v) => assert.strictEqual(JSON.stringify(readNum(t, kind, "Box")), JSON.stringify({ v }), `${t} (${kind})`);
  const no = (t, kind, err) => assert.strictEqual(readNum(t, kind, "Box").err, err, `${t} (${kind})`);
  ok("1,250", "count", 1250); ok("1,250", "amount", 1250); ok("1,250.50", "money", 1250.5); ok("$1,250.50", "money", 1250.5);
  ok("123,456", "value", 123456); ok("3.5", "value", 3.5); ok("30%", "pct", 30);
  for (const t of ["3,5", "1,5", "0,25", "0,250", "25,50", "1,25,000", "1,2345", ",5", "5,"]) for (const k of ["value", "amount", "money", "count"]) no(t, k, "⚠️ Use A Period For Decimals (3.5)");
  for (const t of ["0x10", "1e3", "1E3", "Infinity"]) { no(t, "value", "⚠️ Box Must Be A Number"); no(t, "count", "⚠️ Box Must Be A Whole Number"); }
  console.log("test3174 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
