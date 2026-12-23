// Spreadsheet import (test184): asked only when the file can't say: M/D vs D/M when every day is ≤ 12 (US first),
// a temperature / hardness / salinity unit the range can't tell, the tank of a file with no Tank column. Answers change
// the result; a clear file asks nothing.
const assert = require("assert");
const I = require("../app/www/importer.js");
const sheetOf = async (text) => (await I.readFile({ name: "q.csv", text })).sheets[0];
const qsOf = async (text, answers = {}) => { const sh = await sheetOf(text); const an = I.analyze(sh); return { sh, an, qs: I.questions(an, an.mapping, answers, { rows: sh.rows, fileName: "q.csv", tanks: [] }) }; };
(async () => {
  // clear: nothing asked
  {
    const { qs } = await qsOf("Date,Tank,Temp (°F),KH (dKH),pH\n12/13/2026,A,78,4,7\n12/20/2026,A,79,5,7.1\n");
    assert.deepStrictEqual(qs, []);
    assert.deepStrictEqual(I.dateOrder(["13/12/2026", "1/2/2026"]), { order: "dmy", ask: false }, "a day over 12 first: D/M");
  }
  // every day ≤ 12: asked once, US first; the answer is used
  {
    const text = "Date,Tank,pH\n03/04/2026,A,7\n05/06/2026,A,7.1\n";
    const { sh, an, qs } = await qsOf(text);
    const q = qs.find((x) => x.id === "dates");
    assert.ok(q && /Dates Like 03\/04\/2026 Are/.test(q.label) && q.value === "mdy");
    assert.deepStrictEqual(q.options.map((o) => o[1]), ["Month/Day/Year (US)", "Day/Month/Year"]);
    const us = await I.plan([{ sheet: sh, an, mapping: an.mapping }], {}, { tanks: [] });
    assert.strictEqual(us.entries[0].date, "2026-03-04");
    const eu = await I.plan([{ sheet: sh, an, mapping: an.mapping }], { dates: "dmy" }, { tanks: [] });
    assert.strictEqual(eu.entries[0].date, "2026-04-03");
    // dots (3.4.2026) lean D.M.Y but are still asked
    const dq = (await qsOf("Date,Tank,pH\n03.04.2026,A,7\n")).qs.find((x) => x.id === "dates");
    assert.strictEqual(dq.value, "dmy");
  }
  // both orders in one file: asked, said so
  {
    const { qs } = await qsOf("Date,Tank,pH\n12/13/2026,A,7\n13/12/2026,A,7.1\n");
    assert.ok(/Mix Both Orders/.test(qs.find((x) => x.id === "dates").label));
  }
  // temperature the range can't tell (38-45: cold °F or hot °C?)
  {
    const text = "Date,Tank,Temp\n12/13/2026,A,38\n12/14/2026,A,45\n";
    const { sh, an, qs } = await qsOf(text);
    const q = qs.find((x) => /^unit:/.test(x.id));
    assert.ok(q && /^Temp Is In$/.test(q.label), JSON.stringify(q));
    const pF = await I.plan([{ sheet: sh, an, mapping: an.mapping }], { [q.id]: "F" }, { tanks: [] });
    assert.strictEqual(pF.entries[0].vals.temp, 38, "kept in °F");
    const pC = await I.plan([{ sheet: sh, an, mapping: an.mapping }], { [q.id]: "C" }, { tanks: [] });
    assert.strictEqual(pC.entries[0].vals.temp, 100.4);
  }
  // hardness mixed (8 and 120): asked with dKH / ppm; heading names it: not asked
  {
    const { qs } = await qsOf("Date,Tank,GH\n12/13/2026,A,8\n12/14/2026,A,120\n");
    const q = qs.find((x) => /^unit:/.test(x.id));
    assert.deepStrictEqual(q.options.map((o) => o[1]), ["dGH", "ppm (mg/L)"]);
    assert.strictEqual((await qsOf("Date,Tank,GH (ppm)\n12/13/2026,A,8\n12/14/2026,A,120\n")).qs.length, 0);
  }
  // long layout: per parameter
  {
    const { qs } = await qsOf("Date,Tank,Parameter,Value\n12/13/2026,A,Temperature,38\n12/14/2026,A,Temperature,45\n12/14/2026,A,KH,4\n");
    assert.ok(qs.some((q) => q.id === "unit:temp") && !qs.some((q) => q.id === "unit:kh"));
  }
  // no Tank column: one tank question; kept answers stay when the mapping changes
  {
    const { an, qs } = await qsOf("Date,pH\n12/13/2026,7\n");
    assert.strictEqual(qs.filter((q) => q.kind === "tank").length, 1);
    const again = I.questions(an, an.mapping, { tank: "Reef" }, { rows: [], tanks: [] });
    assert.strictEqual(again.find((q) => q.kind === "tank").value, "Reef");
  }
  // every question label and option is Title Case
  {
    const { qs } = await qsOf("Date,Temp,GH,Salinity\n03/04/2026,38,8,1.5\n05/06/2026,45,120,30\n");
    assert.ok(qs.length >= 3);
    const words = qs.flatMap((q) => [/\?$/.test(q.label) ? "" : q.label, ...(q.options || []).map((o) => o[1])]).join(" ").replace(/\([^)]*\)/g, " ").split(/[\s/]+/).filter((w) => /^[a-z]/.test(w) && !["dKH", "dGH", "ppm", "ppt", "meq"].some((u) => w.startsWith(u.slice(0, 2)) && /^(d[KG]H|ppm|ppt|meq)/.test(w)));
    assert.deepStrictEqual(words, [], words.join(","));
  }
  // no year in the dates: asked once, defaulting so the last date isn't in the future; Dec → Jan moves on a year
  {
    const now = new Date(2026, 11, 23).getTime();
    const text = "Date,Tank,pH\nNov 30,A,7\nDec 7,A,7.1\nJan 4,A,7.2\n";
    const sh = (await I.readFile({ name: "q.csv", text })).sheets[0], an = I.analyze(sh);
    const q = I.questions(an, an.mapping, {}, { rows: sh.rows, tanks: [], now }).find((x) => x.id === "year");
    assert.ok(q && q.label === "These Dates Have No Year: The First One Is In" && q.value === "2025", JSON.stringify(q));
    const p = await I.plan([{ sheet: sh, an, mapping: an.mapping }], { year: "2025" }, { tanks: [], now });
    assert.deepStrictEqual(p.entries.map((e) => e.date), ["2025-11-30", "2025-12-07", "2026-01-04"]);
    const q2 = I.questions(I.analyze((await I.readFile({ name: "q.csv", text: "Date,Tank,pH\n1/5,A,7\n2/5,A,7\n" })).sheets[0]), ["date", "tank", "wp:ph"], {}, { rows: [], tanks: [], now }).find((x) => x.id === "year");
    assert.strictEqual(q2.value, "2026");
  }
  console.log("test184 ok");
})().catch((e) => { console.error(e); process.exit(1); });
