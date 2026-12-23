// Spreadsheet import (test181): reading files: BOM, quoted fields with commas, quotes and new lines, CRLF / LF / CR,
// tab and semicolon files (decimal commas), Windows-1252 (Excel on Windows), UTF-16, blank lines, title rows above the
// headings, a Siphon backup, an old .xls and one-column files refused with clear steps.
const assert = require("assert");
const I = require("../app/www/importer.js");
const rowsOf = async (text, name = "x.csv") => { const r = await I.readFile({ name, text }); assert.ok(r.ok, r.error); return r.sheets[0].rows; };
(async () => {
  // quotes, embedded commas, "" and new lines; BOM; CRLF
  {
    const rows = await rowsOf('\uFEFFDate,Notes,pH\r\n12/1/2026,"Trimmed, then ""big"" WC\r\nnext line",7.2\r\n');
    assert.deepStrictEqual(rows[0], ["Date", "Notes", "pH"], "BOM gone");
    assert.deepStrictEqual(rows[1], ["12/1/2026", 'Trimmed, then "big" WC\r\nnext line', "7.2"]);
    assert.strictEqual(rows.length, 2);
  }
  // LF only, old Mac CR only, a last line without a new line, empty fields kept in place
  assert.deepStrictEqual(await rowsOf("a,b,c\n1,,3"), [["a", "b", "c"], ["1", "", "3"]]);
  assert.deepStrictEqual(await rowsOf("a,b\r1,2\r"), [["a", "b"], ["1", "2"]]);
  // delimiters
  assert.strictEqual(I.sniffDelim("Date\tpH\tKH\n1/1/2026\t7.2\t4\n"), "\t");
  assert.strictEqual(I.sniffDelim("Date;pH;Nitrate\n01.12.2026;7,2;10\n02.12.2026;7,4;15\n"), ";");
  assert.strictEqual(I.sniffDelim('Date,Notes\n1/1/2026,"a; b; c"\n'), ",", "a delimiter inside quotes doesn't count");
  {
    const r = await I.readFile({ name: "eu.csv", text: "Datum;pH;Nitrate;Temp °C\n03.12.2026;7,2;10;25,5\n04.12.2026;7,4;15;26\n" });
    assert.strictEqual(r.delim, ";");
    const an = I.analyze(r.sheets[0]);
    const p = await I.plan([{ sheet: r.sheets[0], an, mapping: an.mapping, delim: r.delim }], { tank: "Tank A", dates: "dmy" }, { tanks: [] });
    assert.strictEqual(p.entries.length, 2);
    assert.strictEqual(p.entries[0].vals.ph, 7.2, "decimal comma");
    assert.strictEqual(p.entries[0].vals.temp, 77.9, "25.5 °C → 77.9 °F");
    assert.strictEqual(p.entries[0].date, "2026-12-03", "D.M.Y with the answer");
  }
  // Windows-1252 bytes (° as 0xB0) and UTF-16 LE
  {
    const head = Buffer.from("Date,Temp (\xB0F)\r\n12/1/2026,78\r\n", "latin1");
    const r = await I.readFile({ name: "ansi.csv", bytes: new Uint8Array(head) });
    assert.ok(r.ok); assert.strictEqual(r.sheets[0].rows[0][1], "Temp (°F)");
    const u16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("Date,pH\r\n1/2/2026,7\r\n", "utf16le")]);
    const r2 = await I.readFile({ name: "u16.csv", bytes: new Uint8Array(u16) });
    assert.deepStrictEqual(r2.sheets[0].rows[1], ["1/2/2026", "7"]);
  }
  // title rows and blank rows above the headings: the heading row is found
  {
    const rows = await rowsOf("My Reef Log,,\n,,\nUpdated weekly,,\nDate,Alk (dKH),Calcium\n12/1/2026,8.4,420\n");
    assert.strictEqual(I.headerRow(rows), 3);
  }
  // refused with steps, never half-read
  {
    const bk = await I.readFile({ name: "b.json", text: '{"format":"fish-room-backup","version":1,"lists":{}}' });
    assert.ok(!bk.ok && /Siphon Backup: Use Restore A Backup Above/.test(bk.error));
    const xls = await I.readFile({ name: "old.xls", bytes: new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]) });
    assert.ok(!xls.ok && /Old Excel File/.test(xls.error) && /File → Save As → CSV/.test(xls.error) && /Google Sheets, File → Download/.test(xls.error));
    const num = await I.readFile({ name: "log.numbers", bytes: new Uint8Array([1, 2, 3]) });
    assert.ok(!num.ok && /Save It As CSV/.test(num.error));
    const one = await I.readFile({ name: "one.csv", text: "pH\n7.2\n7.4\n" });
    assert.ok(!one.ok && /Only One Column/.test(one.error));
    const empty = await I.readFile({ name: "e.csv", text: "  \n" });
    assert.ok(!empty.ok && /Empty/.test(empty.error));
    const junk = await I.readFile({ name: "e.csv", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3]) });
    assert.ok(!junk.ok);
  }
  // values a hobbyist types
  const v = (s, dc) => I.readValue(s, dc);
  assert.strictEqual(v("7.2").v, 7.2); assert.strictEqual(v(" 20 ppm ").v, 20); assert.strictEqual(v("1,500").v, 1500);
  assert.strictEqual(v("<0.25").v, 0.25); assert.strictEqual(v("0-5").v, 2.5); assert.strictEqual(v("~20").v, 20); assert.strictEqual(v("7,2", true).v, 7.2);
  assert.strictEqual(v("25%").v, 25); assert.strictEqual(v("78°F").unit, "F"); assert.strictEqual(v("25.5 °C").unit, "C");
  assert.ok(v("").none && v("-").none && v("N/A").none && v("not tested").none);
  assert.ok(v("abc").err && v("high").err && v("7.2.3x").err);
  console.log("test181 ok");
})().catch((e) => { console.error(e); process.exit(1); });
