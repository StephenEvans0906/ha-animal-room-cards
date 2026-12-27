// test2601 (Duet campaign 3, D4 #6): small hostile .xlsx files are refused quickly with "That Excel file couldn't be read"
// instead of running the phone out of memory or hanging: a row number past Excel's last row, a cell past its last column,
// a zip bomb (the sheet's XML is read up to 150 MB: "too big"), and tags that are never closed (<si>, <row>, <c>). A real
// workbook with a stray cell at Excel's last row still reads, quickly (a long gap of empty rows is one empty row).
const assert = require("assert");
const zlib = require("zlib");
const I = require("../app/www/importer.js");
const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const locals = [], cds = []; let off = 0;
  for (const [name, data] of Object.entries(files)) {
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data, "utf8"), comp = zlib.deflateRawSync(raw), nb = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(raw.length < 1e7 ? crc(raw) : 0, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nb.length, 26);
    const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(raw.length, 24); cd.writeUInt16LE(nb.length, 28); cd.writeUInt32LE(off, 42);
    locals.push(lh, nb, comp); cds.push(cd, nb); off += 30 + nb.length + comp.length;
  }
  const cdBuf = Buffer.concat(cds), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(cds.length / 2, 8); end.writeUInt16LE(cds.length / 2, 10); end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...locals, cdBuf, end]));
}
const book = (sheet, shared) => zip({
  "[Content_Types].xml": "<Types/>",
  "xl/workbook.xml": `<workbook xmlns:r="r"><sheets><sheet name="Reef 40" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/></Relationships>`,
  ...(shared != null ? { "xl/sharedStrings.xml": shared } : {}),
  "xl/worksheets/sheet1.xml": Buffer.isBuffer(sheet) ? sheet : `<worksheet><sheetData>${sheet}</sheetData></worksheet>`,
});
const head = `<row r="1"><c r="A1" t="inlineStr"><is><t>Date</t></is></c><c r="B1" t="inlineStr"><is><t>pH</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>2026-12-01</t></is></c><c r="B2"><v>8.1</v></c></row>`;
const timed = async (bytes) => { const t0 = Date.now(); const r = await I.readFile({ name: "a.xlsx", bytes }); return { r, ms: Date.now() - t0 }; };
(async () => {
  const bad = /That Excel file couldn't be read/;
  // a row number of 900,000,000 (1 KB file) and a cell past column XFD
  let x = await timed(book(head + `<row r="900000000"><c r="A900000000"><v>1</v></c></row>`));
  assert.ok(!x.r.ok && bad.test(x.r.error), JSON.stringify(x.r).slice(0, 200)); assert.ok(x.ms < 2000, `${x.ms} ms`);
  x = await timed(book(head + `<row r="3"><c r="ZZZZZZ3"><v>1</v></c></row>`));
  assert.ok(!x.r.ok && bad.test(x.r.error), JSON.stringify(x.r).slice(0, 200)); assert.ok(x.ms < 2000, `${x.ms} ms`);
  // a stray cell at Excel's real last row: read, and quickly (not a million empty rows)
  x = await timed(book(head + `<row r="1048576"><c r="A1048576" t="inlineStr"><is><t>end</t></is></c></row>`));
  assert.ok(x.r.ok, x.r.error); assert.ok(x.ms < 1500, `${x.ms} ms`);
  assert.ok(x.r.sheets[0].rows.length < 10, `${x.r.sheets[0].rows.length} rows`);
  // short gaps keep their empty rows (row numbers stay right in "Row N" messages)
  x = await timed(book(head + `<row r="5"><c r="A5" t="inlineStr"><is><t>2026-12-02</t></is></c><c r="B5"><v>8.2</v></c></row>`));
  assert.ok(x.r.ok); assert.strictEqual(x.r.sheets[0].rows.length, 5); assert.deepStrictEqual(x.r.sheets[0].rows[4], ["2026-12-02", "8.2"]);
  // a self-closing empty row doesn't swallow the rows after it
  x = await timed(book(head + `<row r="3"/><row r="4"><c r="A4" t="inlineStr"><is><t>2026-12-03</t></is></c><c r="B4"><v>8.3</v></c></row>`));
  assert.ok(x.r.ok); assert.deepStrictEqual(x.r.sheets[0].rows.map((r) => r[1] || ""), ["pH", "8.1", "", "8.3"]);
  // tags never closed: refused at once (each used to scan to the end of the file for every tag)
  x = await timed(book(head + "<row r=\"3\"><c r=\"A3\"><v>1</v></c>".repeat(1)  + "<row r=\"4\"><c r=\"A4\"><v>1</v>".repeat(60000)));
  assert.ok(!x.r.ok && bad.test(x.r.error)); assert.ok(x.ms < 3000, `unclosed rows: ${x.ms} ms`);
  x = await timed(book(`<row r="1">${"<c r=\"A1\"><v>1</v>".repeat(80000)}</row>`));
  assert.ok(!x.r.ok && bad.test(x.r.error)); assert.ok(x.ms < 3000, `unclosed cells: ${x.ms} ms`);
  x = await timed(book(head, `<sst>${"<si><t>x</t>".repeat(60000)}</sst>`));
  assert.ok(!x.r.ok && bad.test(x.r.error)); assert.ok(x.ms < 3000, `unclosed shared strings: ${x.ms} ms`);
  // a zip bomb: 160 MB of sheet XML in a small file
  const bomb = Buffer.concat([Buffer.from(`<worksheet><sheetData>${head}`), Buffer.alloc(160 * 1024 * 1024, 0x20), Buffer.from("</sheetData></worksheet>")]);
  const bombFile = book(bomb);
  assert.ok(bombFile.length < 2e6, `${bombFile.length} bytes`);
  x = await timed(bombFile);
  assert.ok(!x.r.ok && /too big to read here/.test(x.r.error), JSON.stringify(x.r).slice(0, 200));
  // and a plain workbook still reads, shared strings and all
  x = await timed(book(`<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>8.1</v></c></row>`, `<sst><si><t>Date</t></si><si><r><t>p</t></r><r><t>H</t></r></si><si><t>2026-12-01</t></si></sst>`));
  assert.ok(x.r.ok, x.r.error); assert.deepStrictEqual(x.r.sheets[0].rows, [["Date", "pH"], ["2026-12-01", "8.1"]]);
  console.log("test2601 ok: hostile .xlsx files refused quickly, real ones still read");
})().catch((e) => { console.error(e); process.exit(1); });
