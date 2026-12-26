// D4: an .xlsx whose last used row is Excel's bottom row (1,048,576), as when a value or format was left at the bottom of
// the sheet: how long readFile → plan → build take, and what comes in. Also a column at Excel's last column (XFD).
process.env.TZ = "America/Phoenix";
const L = require("./lib.js");
const { xlsx } = require("./xlsx.js");
const fs = require("fs"), path = require("path");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const cell = (r, c, v) => (typeof v === "number" ? `<c r="${c}${r}"><v>${v}</v></c>` : `<c r="${c}${r}" t="inlineStr"><is><t>${v}</t></is></c>`);
(async () => {
  const head = `<row r="1">${cell(1, "A", "Date")}${cell(1, "B", "pH")}</row><row r="2">${cell(2, "A", "12/01/2026")}${cell(2, "B", 8.1)}</row>`;
  for (const [label, xml] of [
    ["a stray cell at row 1,048,576", `<worksheet><sheetData>${head}<row r="1048576">${cell(1048576, "A", "end")}</row></sheetData></worksheet>`],
    ["a stray cell at column XFD (16,384)", `<worksheet><sheetData>${head}<row r="3">${cell(3, "XFD", "x")}</row></sheetData></worksheet>`],
  ]) {
    const t0 = Date.now(); const mem0 = process.memoryUsage().heapUsed;
    const x = await L.runImport({ name: "log.xlsx", bytes: xlsx([{ name: "Reef", xml }]) });
    say(`${label}: ${Date.now() - t0} ms, heap +${Math.round((process.memoryUsage().heapUsed - mem0) / 1048576)} MB: ${x.ok ? `${x.log.length} tests, ${x.p.skipped.length} rows skipped` : x.error}`);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-xlsx-lastrow.txt"), lines.join("\n") + "\n");
})();
