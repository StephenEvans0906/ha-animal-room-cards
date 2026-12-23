// Spreadsheet import (test187): Excel .xlsx read without a library: shared strings, inline strings, numbers, date-formatted
// cells (Excel day numbers → dates), missing cells, several sheets (each one tank, named after the sheet) through the app,
// and a damaged workbook refused with Save As CSV steps.
const assert = require("assert");
const zlib = require("zlib");
const I = require("../app/www/importer.js");
const { bootApp } = require("./import-rig");
// a minimal zip writer (deflated entries, as Excel writes them)
function zip(files) {
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const locals = [], cds = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text, "utf8"), comp = zlib.deflateRawSync(raw), nb = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc(raw), 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nb.length, 26);
    const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(crc(raw), 16); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(raw.length, 24); cd.writeUInt16LE(nb.length, 28); cd.writeUInt32LE(off, 42);
    locals.push(lh, nb, comp); cds.push(cd, nb); off += 30 + nb.length + comp.length;
  }
  const cdBuf = Buffer.concat(cds), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(cds.length / 2, 8); end.writeUInt16LE(cds.length / 2, 10); end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...locals, cdBuf, end]));
}
const sheetXml = (rows) => `<?xml version="1.0"?><worksheet><sheetData>${rows}</sheetData></worksheet>`;
const book = zip({
  "[Content_Types].xml": "<Types/>",
  "xl/workbook.xml": `<workbook xmlns:r="r"><sheets><sheet name="Planted 29" sheetId="1" r:id="rId1"/><sheet name="Betta &amp; Co" sheetId="2" r:id="rId2"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="x" Target="/xl/worksheets/sheet2.xml"/></Relationships>`,
  "xl/sharedStrings.xml": `<sst><si><t>Date</t></si><si><t>Nitrate (ppm)</t></si><si><r><t>p</t></r><r><t>H</t></r></si><si><t>Notes</t></si><si><t xml:space="preserve">Fed &lt;lots&gt; &amp; trimmed</t></si></sst>`,
  "xl/styles.xml": `<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="mm/dd/yyyy"/></numFmts><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="14"/></cellXfs></styleSheet>`,
  "xl/worksheets/sheet1.xml": sheetXml(`<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row><row r="2"><c r="A2" s="1"><v>46357</v></c><c r="B2"><v>10</v></c><c r="C2"><v>7.2</v></c><c r="D2" t="s"><v>4</v></c></row><row r="4"><c r="A4" s="2"><v>46364</v></c><c r="C4"><v>7</v></c><c r="D4" t="inlineStr"><is><t>Water looked cloudy</t></is></c></row>`),
  "xl/worksheets/sheet2.xml": sheetXml(`<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>2</v></c></row><row r="2"><c r="A2" s="1"><v>46360</v></c><c r="B2"><v>7.6</v></c></row>`),
});
(async () => {
  const r = await I.readFile({ name: "My Tanks.xlsx", bytes: book });
  assert.ok(r.ok, r.error);
  assert.strictEqual(r.kind, "xlsx");
  assert.deepStrictEqual(r.sheets.map((s) => s.name), ["Planted 29", "Betta & Co"]);
  const s1 = r.sheets[0].rows;
  assert.deepStrictEqual(s1[0], ["Date", "Nitrate (ppm)", "pH", "Notes"], "shared strings, also in runs");
  assert.deepStrictEqual(s1[1], ["2026-12-01", "10", "7.2", "Fed <lots> & trimmed"], "a date-formatted cell is a date");
  assert.deepStrictEqual(s1[2], [], "a missing row stays empty");
  assert.deepStrictEqual(s1[3], ["2026-12-08", "", "7", "Water looked cloudy"], "missing cells are blank, inline strings read");
  // damaged
  const bad = book.slice(0, 200);
  const rb = await I.readFile({ name: "x.xlsx", bytes: bad });
  assert.ok(!rb.ok && /couldn't be read/.test(rb.error) && /Save As → CSV/.test(rb.error));
  // time-only cells, percent cells and Mac Excel's 1904 day numbers
  {
    const b2 = zip({
      "xl/workbook.xml": `<workbook xmlns:r="r"><workbookPr date1904="1"/><sheets><sheet name="Log" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/></Relationships>`,
      "xl/styles.xml": `<styleSheet><cellXfs count="4"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="20"/><xf numFmtId="9"/></cellXfs></styleSheet>`,
      "xl/worksheets/sheet1.xml": sheetXml(`<row r="1"><c r="A1" t="inlineStr"><is><t>Date</t></is></c><c r="B1" t="inlineStr"><is><t>Time</t></is></c><c r="C1" t="inlineStr"><is><t>WC %</t></is></c><c r="D1" t="inlineStr"><is><t>Tank</t></is></c><c r="E1" t="inlineStr"><is><t>pH</t></is></c></row><row r="2"><c r="A2" s="1"><v>44897</v></c><c r="B2" s="2"><v>0.8541666667</v></c><c r="C2" s="3"><v>1</v></c><c r="D2" t="inlineStr"><is><t>A</t></is></c><c r="E2"><v>7</v></c></row>`),
    });
    const r2 = await I.readFile({ name: "mac.xlsx", bytes: b2 });
    assert.deepStrictEqual(r2.sheets[0].rows[1], ["2026-12-03", "20:30", "100%", "A", "7"], JSON.stringify(r2.sheets[0].rows[1]));
    const an2 = I.analyze(r2.sheets[0]);
    const p2 = await I.plan([{ sheet: r2.sheets[0], an: an2, mapping: an2.mapping }], {}, { tanks: [] });
    assert.strictEqual(p2.entries[0].time, 20.5 * 3600000); assert.strictEqual(p2.entries.find((e) => e.kind === "wc").args.pct, 100);
  }
  // in the app: All Sheets (One Tank Each)
  const h = await bootApp({});
  await h.open("My Tanks.xlsx", book);
  const sel = h.$("si_sheet");
  assert.ok(sel && [...sel.options].map((o) => o.textContent).join("|") === "Planted 29|Betta & Co|All 2 Tank Sheets (One Tank Each)");
  assert.ok(h.$("si_q_tank"), "one sheet: which tank is asked");
  h.select("si_sheet", "all");
  assert.ok(!h.$("si_q_tank"), "every sheet is its own tank: not asked");
  await h.check();
  assert.ok(/^2 Tanks \(2 New\) · 3 Water Tests$/.test(h.$("si_sum").textContent), h.$("si_sum").textContent);
  await h.go();
  const tanks = h.tanks().map((t) => t.name).sort();
  assert.deepStrictEqual(tanks, ["Betta & Co", "Planted 29"]);
  const log = h.log();
  assert.strictEqual(log.find((e) => e.date === "2026-12-01").note, "Fed <lots> & trimmed");
  assert.strictEqual(log.find((e) => e.date === "2026-12-04").p_ph, 7.6);
  console.log("test187 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
