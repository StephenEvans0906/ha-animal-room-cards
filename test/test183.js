// Spreadsheet import (test183): the heading synonym table, unit conversion (°C, ppm hardness, meq/L, ppt, ppb, mg/L) and
// dates (US M/D/Y first, ISO, D-Mon-YYYY, month names, Excel day numbers, times; impossible dates refused).
const assert = require("assert");
const I = require("../app/www/importer.js");
(async () => {
  const to = (h) => I.matchHeading(h).to;
  const cases = {
    "wp:no3": ["Nitrate", "NO3", "Nitrate (ppm)", "NO3-", "nitrates", "Nitrate (API)", "NO3 (mg/L)"],
    "wp:nh3": ["Ammonia", "NH3", "NH4", "NH3/NH4", "Ammonia (ppm)", "Total Ammonia"],
    "wp:no2": ["Nitrite", "NO2", "nitrite (ppm)"], "wp:po4": ["Phosphate", "PO4", "PO4 (ppm)"], "wp:ph": ["pH", "PH", "ph level"],
    "wp:kh": ["KH", "dKH", "KH (dKH)", "Carbonate Hardness"], "wp:alk": ["Alkalinity", "Alk", "Alk (dKH)"],
    "wp:gh": ["GH", "dGH", "GH (dGH)", "General Hardness"],
    "wp:temp": ["Temp", "Temperature", "°F", "°C", "Temp (°F)", "Water Temp (C)", "F"],
    "wp:tds": ["TDS", "TDS (ppm)"], "wp:sg": ["Salinity", "SG", "Specific Gravity", "Salinity (ppt)"],
    "wp:ca": ["Calcium", "Ca", "Calcium (ppm)"], "wp:mg": ["Magnesium", "Mg", "Mg (ppm)"],
    wc: ["Water Change", "WC", "% Changed", "WC %", "Water Change %", "PWC"], wcgal: ["Gallons Changed", "Water Change (gal)"],
    fed: ["Fed", "Feeding", "Food", "Fed?"], note: ["Notes", "Comments", "Observations"], date: ["Date", "Test Date", "Date/Time", "Timestamp"],
    tank: ["Tank", "Aquarium", "Tank Name"], time: ["Time"],
    live: ["Livestock", "Species", "Fish"], count: ["Count", "Qty", "Quantity", "How Many"],
    item: ["Item", "Product"], price: ["Price", "Cost", "Paid"], seller: ["Store", "Seller", "Vendor"],
    param: ["Parameter", "Test Type"], value: ["Value", "Result", "Reading"], unit: ["Unit", "Units"],
  };
  for (const [t, hs] of Object.entries(cases)) for (const h of hs) assert.strictEqual(to(h), t, `${h} → ${t} (got ${to(h)})`);
  const cu = (h) => I.matchHeading(h);
  assert.deepStrictEqual([cu("Iron").to, cu("Iron").name], ["custom", "Iron"]); assert.strictEqual(cu("CO2 (ppm)").name, "CO2"); assert.strictEqual(cu("Fe").name, "Iron");
  assert.strictEqual(to("Favorite Color"), "", "unknown: decided by its values");
  // unknown headings: numbers become their own value, text a note; a second Nitrate column its own value
  {
    const sh = (await I.readFile({ name: "a.csv", text: "Date,Nitrate (API),Nitrate (Salifert),Mood,Random Number\n1/1/2026,10,12,happy,3\n" })).sheets[0];
    const an = I.analyze(sh);
    assert.deepStrictEqual(an.mapping, ["date", "wp:no3", "custom", "note", "custom"]);
    assert.strictEqual(an.cols[2].name, "Nitrate");
  }
  // units
  const st = I.toStored;
  assert.strictEqual(st("temp", 25, "C"), 77); assert.strictEqual(st("temp", 78, "F"), 78);
  assert.strictEqual(st("kh", 71.4, "ppm"), 4); assert.strictEqual(st("gh", 143, "ppm"), 8);
  assert.strictEqual(st("alk", 3, "meq"), 8.4); assert.strictEqual(st("sg", 35, "ppt"), 1.0264); assert.strictEqual(st("sg", 1.025, "sg"), 1.025);
  assert.strictEqual(st("no3", 20, "ppm"), 20, "mg/L = ppm"); assert.strictEqual(st("po4", 30, "ppb"), 0.03);
  assert.strictEqual(st("ph", 15, ""), null, "impossible readings left out"); assert.strictEqual(st("temp", 200, "F"), null);
  const u = (k, h, vals) => I.unitOf(k, h, vals, []);
  assert.deepStrictEqual(u("temp", "Temp", ["24", "26.5"]), { unit: "C", ask: false }, "aquarium °C range");
  assert.deepStrictEqual(u("temp", "Temp", ["77", "79"]), { unit: "F", ask: false });
  assert.deepStrictEqual(u("temp", "Temp (°C)", ["77"]), { unit: "C", ask: false }, "the heading wins");
  assert.ok(u("temp", "Temp", ["38", "45"]).ask, "can't tell: asked");
  assert.deepStrictEqual(u("kh", "KH", ["4", "6"]), { unit: "deg", ask: false }); assert.deepStrictEqual(u("kh", "KH", ["71", "107"]), { unit: "ppm", ask: false });
  assert.ok(u("kh", "KH", ["8", "120"]).ask); assert.deepStrictEqual(u("kh", "KH (ppm)", ["4"]), { unit: "ppm", ask: false });
  assert.deepStrictEqual(u("alk", "Alk (meq/L)", ["3"]), { unit: "meq", ask: false }); assert.deepStrictEqual(u("sg", "Salinity", ["34", "35"]), { unit: "ppt", ask: false });
  // dates
  const d = (s, o = "mdy") => { const r = I.readDate(s, o); return r && r.date; };
  assert.strictEqual(d("12/3/2026"), "2026-12-03"); assert.strictEqual(d("12/3/26"), "2026-12-03"); assert.strictEqual(d("3/12/2026", "dmy"), "2026-12-03");
  assert.strictEqual(d("2026-12-03"), "2026-12-03"); assert.strictEqual(d("2026/12/3"), "2026-12-03"); assert.strictEqual(d("2026-12-03T14:30:00Z"), "2026-12-03");
  assert.strictEqual(d("3-Dec-2026"), "2026-12-03"); assert.strictEqual(d("03 Dec 2026"), "2026-12-03"); assert.strictEqual(d("Dec 3, 2026"), "2026-12-03");
  assert.strictEqual(d("December 3 2026"), "2026-12-03"); assert.strictEqual(d("Thu, Dec 3, 2026"), "2026-12-03"); assert.strictEqual(d("3rd December 2026"), "2026-12-03");
  assert.strictEqual(d("46359"), "2026-12-03", "Excel day number"); assert.strictEqual(d("20261203"), "2026-12-03");
  assert.strictEqual(d("2/30/2026"), null); assert.strictEqual(d("13/13/2026"), null); assert.strictEqual(d("hello"), null);
  assert.strictEqual(I.readDate("12/3/2026 3:45 PM", "mdy").time, (15 * 60 + 45) * 60000);
  assert.strictEqual(I.readDate("2026-12-03 07:05", "mdy").time, (7 * 60 + 5) * 60000);
  assert.strictEqual(I.readTime("12:15 AM"), 15 * 60000); assert.strictEqual(I.readTime("3pm"), 15 * 3600000); assert.strictEqual(I.readTime("hello"), null);
  assert.strictEqual(I.serialToText(46359.5), "2026-12-03 12:00");
  // review fixes: "?" in headings, dates named in a heading, what was bought, tank size, liters, colour words after a value
  assert.strictEqual(to("Water change?"), "wc"); assert.strictEqual(to("WC?"), "wc"); assert.strictEqual(to("Water change? (gal)"), "wcgal");
  assert.strictEqual(to("Water Change (L)"), "wcgal"); assert.strictEqual(to("Purchase Date"), "date"); assert.strictEqual(to("Date Added"), "date");
  assert.strictEqual(to("What I Bought"), "item"); assert.strictEqual(to("Tank Size"), "size", "fills the tank's size (D9, test3173)"); assert.strictEqual(to("Tank Name"), "tank");
  assert.strictEqual(I.readValue("0 ppm (yellow)").v, 0);
  assert.strictEqual(I.readValue("1.025", true).v, 1.025, "a dot without a comma stays a decimal point");
  assert.strictEqual(I.readValue("1.234,5", true).v, 1234.5);
  // no-year dates
  assert.strictEqual(I.readDate("1/5", "mdy", 2026).date, "2026-01-05"); assert.strictEqual(I.readDate("Jan 5", "mdy", 2025).date, "2025-01-05");
  assert.strictEqual(I.readDate("5 January", "mdy", 2026).date, "2026-01-05"); assert.strictEqual(I.readDate("1/5", "mdy"), null, "no year: none without the answer");
  assert.strictEqual(I.readDate("Monday 1/5/2026", "mdy").date, "2026-01-05");
  assert.strictEqual(I.serialToText(0.3541666), "08:30", "an Excel time-only cell");
  console.log("test183 ok");
})().catch((e) => { console.error(e); process.exit(1); });
