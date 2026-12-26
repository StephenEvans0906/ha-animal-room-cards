// D4: hostile files through Siphon's importer (readFile → analyze → questions → plan → build), each case in its own
// child process (30 s limit, 1.5 GB heap) so a hang or a crash is seen, not suffered. `node d4-hostile-siphon.js` runs
// all; `node d4-hostile-siphon.js <case>` runs one in this process. The pass mark: done (imported or refused with a
// message) in under 5 s here, no crash. A phone's WebView is about 2-4x slower than this machine.
process.env.TZ = "America/Phoenix";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const { xlsx, zip, sheetXml } = require("./xlsx.js");
const pad = (n) => String(n).padStart(2, "0");
const CASES = {
  // ---- xlsx ----
  "xlsx-row-number-huge": () => ({ name: "a.xlsx", bytes: xlsx([{ name: "S", xml: `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Date</t></is></c><c r="B1" t="inlineStr"><is><t>pH</t></is></c></row><row r="900000000"><c r="A900000000" t="inlineStr"><is><t>12/01/2026</t></is></c><c r="B900000000"><v>8</v></c></row></sheetData></worksheet>` }]) }),
  "xlsx-column-ref-huge": () => ({ name: "a.xlsx", bytes: xlsx([{ name: "S", xml: `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Date</t></is></c><c r="ZZZZZZ1" t="inlineStr"><is><t>pH</t></is></c></row></sheetData></worksheet>` }]) }),
  "xlsx-sharedstrings-unclosed": () => ({ name: "a.xlsx", bytes: xlsx([{ name: "S", rows: [["Date", "pH"], ["12/01/2026", 8]] }], { shared: `<sst>${"<si><t>x</t>".repeat(60000)}</sst>` }) }),
  "xlsx-rows-unclosed": () => ({ name: "a.xlsx", bytes: xlsx([{ name: "S", xml: `<worksheet><sheetData>${'<row r="1"><c r="A1"><v>1</v></c>'.repeat(60000)}</sheetData></worksheet>` }]) }),
  "xlsx-cells-unclosed": () => ({ name: "a.xlsx", bytes: xlsx([{ name: "S", xml: `<worksheet><sheetData><row r="1">${'<c r="A1" t="inlineStr"><is><t>x</t></is>'.repeat(60000)}</row></sheetData></worksheet>` }]) }),
  "xlsx-zip-bomb-300MB": () => ({ name: "a.xlsx", bytes: xlsx([{ name: "S", xml: `<worksheet><sheetData>${'<row r="1"><c r="A1"><v>1</v></c></row>'.repeat(300e6 / 40)}</sheetData></worksheet>` }], { deflate: true }) }),
  "xlsx-not-a-zip": () => ({ name: "a.xlsx", bytes: new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0]) }),
  "xlsx-entry-count-lies": () => { const b = xlsx([{ name: "S", rows: [["Date", "pH"], ["12/01/2026", 8]] }]); const dv = new DataView(b.buffer); dv.setUint16(b.length - 22 + 10, 65535, true); return { name: "a.xlsx", bytes: b }; },
  "xlsx-many-sheets": () => ({ name: "a.xlsx", bytes: xlsx(Array.from({ length: 2000 }, (_, i) => ({ name: `T${i}`, rows: [["Date", "pH"], ["12/01/2026", 8]] }))) }),
  // ---- CSV ----
  "csv-empty": () => ({ name: "a.csv", text: "" }),
  "csv-bom-only": () => ({ name: "a.csv", text: "\uFEFF" }),
  "csv-newlines-only": () => ({ name: "a.csv", text: "\r\n\r\n\n\n" }),
  "csv-commas-only": () => ({ name: "a.csv", text: ",,,,\n,,,,\n" }),
  "csv-header-only": () => ({ name: "a.csv", text: "Date,pH,Nitrate\n" }),
  "csv-binary": () => ({ name: "a.csv", bytes: new Uint8Array(Array.from({ length: 5000 }, (_, i) => (i * 7919) % 256)) }),
  "csv-unclosed-quote": () => ({ name: "a.csv", text: 'Date,pH\n"12/01/2026,8\n' + "12/02/2026,8\n".repeat(100000) }),
  "csv-40MB-apex": () => { const rows = ["Date,Tmp,pH,ORP,Salt,Alkx4"]; let n = 0; for (let d = new Date(2024, 0, 1); rows.join("").length < 0 || n < 620000; n++) { const t = new Date(2024, 0, 1, 0, n * 2); rows.push(`${t.getMonth() + 1}/${t.getDate()}/${t.getFullYear()} ${pad(t.getHours())}:${pad(t.getMinutes())}:00,78.${n % 9},8.0${n % 9},35${n % 9},34.5,8.${n % 9}`); } return { name: "a.csv", text: rows.join("\n") }; },
  "csv-20000-columns": () => ({ name: "a.csv", text: ["Date," + Array.from({ length: 20000 }, (_, i) => `P${i}`).join(","), "12/01/2026," + Array.from({ length: 20000 }, (_, i) => i).join(",")].join("\n") }),
  "csv-50000-date-columns": () => ({ name: "a.csv", text: ["x," + Array.from({ length: 50000 }, (_, i) => `H${i}`).join(","), "a," + Array(50000).fill("12/01/2026").join(","), "b," + Array(50000).fill("12/02/2026").join(",")].join("\n") }),
  "csv-tank-blocks-single-cells": () => ({ name: "a.csv", text: "Date,pH\n12/01/2026,8\nDate,pH\n" + "Trimmed the plants\n".repeat(60000) }),
  "csv-long-same-param-same-day": () => ({ name: "a.csv", text: "Date,Parameter,Value\n12/01/2026,pH,8\n" + ",pH,8\n".repeat(60000) }),
  "csv-one-huge-cell": () => ({ name: "a.csv", text: `Date,pH,Notes\n12/01/2026,8,${"x".repeat(30e6)}\n` }),
  "csv-huge-numbers": () => ({ name: "a.csv", text: "Date,pH,Nitrate,ORP,Water Change %,Fed\n12/01/2026,1e309,-1e309,1e999999,1e308,NaN\n12/02/2026,Infinity,0x10,-0,99999999999999999999,true\n" }),
  "csv-proto-headings": () => ({ name: "a.csv", text: "Date,Tank,__proto__,constructor,toString,hasOwnProperty,prototype\n12/01/2026,Reef,1,2,3,4,5\n" }),
  "csv-proto-tank-names": () => ({ name: "a.csv", text: "Date,Tank,pH\n12/01/2026,__proto__,8.1\n12/01/2026,constructor,8.2\n12/01/2026,toString,8.3\n12/01/2026,hasOwnProperty,8.4\n" }),
  "csv-deep-quotes": () => ({ name: "a.csv", text: "Date,pH\n" + `"${'""'.repeat(2e6)}",8\n` }),
};
async function one(name) {
  const L = require("./lib.js");
  const t0 = Date.now();
  const f = CASES[name]();
  const made = Date.now() - t0;
  const size = f.bytes ? f.bytes.length : Buffer.byteLength(f.text);
  const t1 = Date.now();
  let res;
  try {
    const x = await L.runImport(f, { tank: "Reef 40" });
    res = x.ok ? `imported ${x.log.length} entries, ${x.lists.tanks.length} tanks (${x.lists.tanks.map((t) => JSON.stringify(t.summary)).slice(0, 6).join(", ")}); skipped ${x.p.skipped.length}, left out ${x.p.problems.length}` : `refused at ${x.stage}: ${x.error}`;
    if (x.ok && /proto|hasOwn/.test(name)) { const ids = x.lists.tanks.map((t) => JSON.parse(t.description).id); const logT = x.log.map((e) => `${e.tankId}:${e.p_ph}`); res += ` · tank ids ${JSON.stringify(ids)} · log tankIds ${JSON.stringify(logT)} · Object.prototype keys now ${JSON.stringify(Object.keys(Object.prototype))}`; }
    if (x.ok && name === "csv-huge-numbers") res += ` · ${JSON.stringify(x.log.map((e) => Object.fromEntries(Object.entries(e).filter(([k]) => /^p_|pct|what/.test(k)))))}`;
    if (x.ok && name === "csv-proto-headings") res += ` · values ${JSON.stringify(x.log.map((e) => Object.fromEntries(Object.entries(e).filter(([k]) => /^p_/.test(k)))))} · water params ${JSON.stringify(JSON.parse(x.lists.tanks[0].description).waterParams)}`;
  } catch (e) { res = `THREW ${e && e.stack ? e.stack.split("\n").slice(0, 2).join(" / ") : e}`; }
  console.log(JSON.stringify({ name, size, ms: Date.now() - t1, res }));
}
if (process.argv[2]) one(process.argv[2]).then(() => process.exit(0));
else {
  const lines = [];
  for (const name of Object.keys(CASES)) {
    const t0 = Date.now();
    const r = cp.spawnSync(process.execPath, ["--max-old-space-size=1536", __filename, name], { encoding: "utf8", timeout: 30000, env: process.env, maxBuffer: 1 << 26 });
    const wall = Date.now() - t0;
    let line;
    const last = (r.stdout || "").trim().split("\n").pop();
    if (r.error && r.error.code === "ETIMEDOUT") line = `${name}: HANG: still running after 30 s (killed)`;
    else if (r.status !== 0) line = `${name}: CRASH: exit ${r.status} ${r.signal || ""} ${(r.stderr || "").split("\n").filter(Boolean).slice(0, 3).join(" / ").slice(0, 300)}`;
    else { const j = JSON.parse(last); line = `${name}: ${j.ms > 5000 ? "SLOW " : ""}${j.ms} ms (file ${(j.size / 1048576).toFixed(2)} MB): ${j.res.slice(0, 900)}`; }
    lines.push(line); console.log(line);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-hostile-siphon.txt"), lines.join("\n") + "\n");
}
