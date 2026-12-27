// Top Off inches in spreadsheets (test3113): Export → Log CSV adds "Top Off Gallons" and "Inches" columns once a top off
// was logged by the inch (none before, so older exports look the same), with each top off's gallons and inches. Import From
// Spreadsheet reads a "Top Off (in)" / "Inches" column as Top Off (Inches): kept as typed beside the row's Top Off
// gallons, nothing worked out again; inches alone are a top off whose gallons are worked out when read.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const { bootApp, rec } = require("./import-rig");
const SI = require("../app/www/importer.js");
(async () => {
  const h = await boot();
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  ok(await h.send("fish_tank_update", { add: true, tank: "Reef Long", changes: { group: "Fish", dimL: 36, dimW: 18, dimH: 16, dimUnit: "in", wcDays: 7, livestock: [] } }));
  ok(await h.send("fish_log", { tank: "Reef Long", type: "topoff", date: "2026-12-18", extra: { gal: 3 }, detail: " · 3 gal" }));
  await h.tick(100);
  let csv = h.card()._exportData("log").text.replace(/^\uFEFF/, "");
  assert.ok(!/Inches/.test(csv.split(/\r?\n/)[0]), `no inches yet, no new columns: ${csv.split(/\r?\n/)[0]}`);
  ok(await h.send("fish_log", { tank: "Reef Long", type: "topoff", date: "2026-12-19", what: "RO/DI", extra: { gal: 2.8, in: 1 }, detail: " · 1 in (≈2.8 gal)" }));
  await h.tick(100);
  csv = h.card()._exportData("log").text.replace(/^\uFEFF/, "");
  const rows = csv.trim().split(/\r?\n/).map((l) => l.split(","));
  const hd = rows[0], gi = hd.indexOf("Top Off Gallons"), ii = hd.indexOf("Inches");
  assert.ok(gi > 0 && ii === gi + 1 && hd[hd.length - 1] === "Note", `columns: ${hd.join(",")}`);
  const r1 = rows.find((r) => r[0] === "2026-12-19"), r0 = rows.find((r) => r[0] === "2026-12-18");
  assert.ok(r1[gi] === "2.8" && r1[ii] === "1", `by the inch: ${r1.join(",")}`);
  assert.ok(r0[gi] === "3" && r0[ii] === "", `by the gallon: ${r0.join(",")}`);

  // headings
  for (const x of ["Top Off (in)", "Inches", "Top Off Inches", "Top Off (inches)"]) assert.strictEqual(SI.matchHeading(x).to, "topoffin", x);
  for (const x of ["Top Off (gal)", "Top Off", "Top Off Gallons"]) assert.strictEqual(SI.matchHeading(x).to, "topoff", x);

  // a spreadsheet with gallons and inches
  const files = { "fishroom/tanks.json": JSON.stringify([rec("Reef Long", { id: "reef-long", name: "Reef Long", group: "Fish", dimL: 36, dimW: 18, dimH: 16, dimUnit: "in" })]) };
  const a = await bootApp(files);
  await a.open("Log.csv", "Date,Tank,Top Off (gal),Top Off (in)\r\n12/1/2026,Reef Long,3,1\r\n12/2/2026,Reef Long,,2\r\n12/3/2026,Reef Long,1.5,\r\n");
  assert.strictEqual(a.colSel("Top Off (in)").value, "topoffin");
  assert.ok([...a.colSel("Top Off (in)").options].some((o) => o.value === "topoffin" && o.textContent === "Top Off (Inches)"), "offered by name");
  await a.check(); await a.go();
  const tops = a.log().filter((e) => e.type === "topoff").sort((x, y) => x.date.localeCompare(y.date));
  assert.strictEqual(tops.length, 3, `three top offs: ${a.toast()}`);
  assert.ok(tops[0].gal === 3 && tops[0].in === 1, `both kept as typed (nothing worked out again): ${JSON.stringify(tops[0])}`);
  assert.ok(tops[1].in === 2 && tops[1].gal == null, `inches alone: ${JSON.stringify(tops[1])}`);
  assert.ok(tops[2].gal === 1.5 && tops[2].in == null, JSON.stringify(tops[2]));
  assert.ok(/ · 1 in \(≈3 gal\)$/.test(tops[0]._summary), tops[0]._summary);
  const t = a.w.document.querySelector("fish-room-card")._model().tanks[0];
  assert.strictEqual(t.logs.find((l) => l._d.in === 2)._d.gal, 5.6, "inches alone: gallons worked out when read");

  console.log("test3113 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
