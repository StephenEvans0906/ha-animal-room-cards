// test5843 (Leaflitter, Dec 30 2026): Import From A Spreadsheet (free). More → Your Data → 📥 Import From A Spreadsheet
// reads a CSV or .xlsx list of colonies with Siphon's file reader (app/www/importer.js, copied to www/lib by the build) and
// Corkbark's analyze → plan pattern (apps/isopod/src/isoimport.js): name, species / morph, count, rack, the dates, What I
// Paid and notes. What Add Species refuses is named and left out; a colony already here is skipped; Undo takes it all out;
// past the free limit the rest go to Archived and the sheet offers Pro.
const { boot, check, done, tick, read } = require("./iso-boot.js");
const X = require("../app/www/importer.js"), M = require("../apps/isopod/src/isoimport.js"), L = require("../app/www/isopodlogic.js");
(async () => {
  // ---- the build copies the reader; the page loads it ----
  check(/"app\/www\/importer\.js": "lib\/importer\.js"/.test(read("apps/isopod/scripts/build.js")), "the build copies Siphon's reader into www/lib");
  const html = read("apps/isopod/src/index.html");
  check(html.indexOf('src="lib/importer.js"') > 0 && html.indexOf('src="isoimport.js"') > html.indexOf('src="lib/importer.js"') && html.indexOf('src="isoimport.js"') < html.indexOf('src="isoapp.js"'), "index.html loads the reader, then isoimport.js, before the app");
  check(!/home assistant|\bowner\b/i.test(read("apps/isopod/src/isoimport.js").replace(/^\s*\/\/.*$/gm, "")), "no Home Assistant or owner in what it shows");

  // ---- the pure part: headings, names, values ----
  check(M.heading("Colony Name") === "name" && M.heading("Species") === "species" && M.heading("Morph") === "morph" && M.heading("Rack") === "rack" && M.heading("Shelf") === "shelf" && M.heading("Genus/species") === "species" && M.heading("Source") === "lineFrom" && M.heading("Generation") === "gen", "headings: name, species, morph, rack, shelf, Genus/species, Source, Generation");
  check(M.heading("What I Paid ($)") === "starterPrice" && M.heading("Starter Price") === "starterPrice" && M.heading("Date Acquired") === "added" && M.heading("Last Misted") === "last_care" && M.heading("Qty") === "count", "headings: What I Paid / Starter Price, Date Acquired, Last Misted, Qty");
  const csv = [
    "My Isopods,,,,,,,",
    "Name,Species,Morph,Count,Rack,Date Acquired,Last Misted,Starter Price,Notes",
    "Dairy Cow,Porcellio laevis,,~60,A1,03/04/2026,12/20/2026,$35,from the winter show",
    ",Cubaris murina,Papaya,24,A2,2026-05-01,,60,",
    "Dairy Cow,Porcellio laevis,,30,B1,,,,second tub",
    "Rubber Ducky,Cubaris sp.,,lots and lots,B2,2027-05-01,,12.345,",
    "Zebra,Armadillidium maculatum,,10,C1,13/40/2026,,,",
    "Powder Orange,,,20-30,,,,,",
    ",,,,,,,,",
    "1234,,,5,,,,,",
  ].join("\r\n");
  const f = await X.readFile({ name: "colonies.csv", text: csv });
  check(f.ok && f.sheets.length === 1, "Siphon's reader reads the CSV");
  const an = M.analyze(f.sheets[0], X);
  check(an.ok && an.header === 1 && an.used.includes("Rack") && an.used.includes("Starter Price"), `the heading row under a title row is found (${an.ok ? an.used.join("|") : an.error})`);
  const existing = [{ summary: "Powder Orange", description: "{}" }];
  const pl = M.plan(an, { X, L, existing, today: "2026-12-24" });
  const by = Object.fromEntries(pl.colonies.map((c) => [c.name, c]));
  check(pl.colonies.map((c) => c.name).join("|") === "Dairy Cow|Papaya|Dairy Cow #2|Rubber Ducky|Zebra", `names: the Name, else the morph; a second Dairy Cow is #2 (${pl.colonies.map((c) => c.name).join("|")})`);
  check(by["Dairy Cow"].data.count === "~60" && by["Dairy Cow"].added === "2026-03-04" && by["Dairy Cow"].set.last_care === "2026-12-20" && by["Dairy Cow"].data.starterPrice === "35", "count, Added, Misted & Fed and What I Paid ($35) are read");
  check(by["Dairy Cow"].rack === "A1" && by["Dairy Cow"].set.rack === "A1" && by["Dairy Cow"].set.notes === "from the winter show" && by["Dairy Cow"].speciesNote === "Species: Porcellio laevis", `the rack goes in Rack Or Shelf only; the species is kept as typed, for the notes if the guide doesn't know it (${JSON.stringify(by["Dairy Cow"].set.notes)})`);
  check(by.Papaya.added === "2026-05-01" && by.Papaya.speciesNote === "Species: Cubaris murina" && by.Papaya.species === "Cubaris murina" && by.Papaya.morph == null, "a morph-only name keeps its species (as typed)");
  check(by["Rubber Ducky"].data.count == null && by["Rubber Ducky"].added == null && by["Rubber Ducky"].data.starterPrice == null, "a count, date or price the forms wouldn't take is left out");
  const bad = pl.bad.join("\n");
  check(/Row 6: Count lots and lots Not Read/.test(bad) && /Row 6: Added 2027-05-01 Is In The Future/.test(bad) && /Row 6: What I Paid 12\.345 Not Read/.test(bad) && /Row 7: Added 13\/40\/2026 Isn't A Date/.test(bad), `each is named with its row (${bad})`);
  check(/Row 10: 1234: A Bin Name Needs A Letter/.test(bad) && pl.dupes === 1 && pl.dupeNames[0] === "Powder Orange", "a name with no letter is refused; one already on the phone is skipped");
  // a D/M file: the order is asked, and Day / Month reads it
  const an2 = M.analyze({ rows: [["Species", "Started"], ["Dairy Cow", "3/4/2026"]] }, X);
  check(an2.ok && an2.askOrder && M.plan(an2, { X, L, existing: [], today: "2026-12-24", order: "dmy" }).colonies[0].added === "2026-04-03", "3/4/2026 asks Month / Day or Day / Month");
  check(!M.analyze({ rows: [["Date", "Temp"], ["1/1/2026", "70"]] }, X).ok, "a file with no colony names says so");
  check(/^\uFEFFName,Species,Count,Rack Or Shelf,Line,Generation,From,Added,Misted & Fed,What I Paid,Notes\r\n/.test(M.template("2026-12-24")) && M.analyze({ rows: X.parseDelimited(M.template("2026-12-24").slice(1)).rows }, X).ok, "the template reads back in");

  // ---- the app: Pro test build ----
  const a = await boot();
  const doc = a.w.document, sheet = () => doc.getElementById("sheetbody").textContent, open = () => !doc.getElementById("appsheet").classList.contains("hidden");
  await a.tab("more");
  check(!!a.$('[data-app="import"]') && /Import From A Spreadsheet/.test(a.$('[data-app="import"]').textContent), "More → Your Data has Import From A Spreadsheet");
  await a.w.IsoApp.importBytes("colonies.csv", new TextEncoder().encode(csv)); await tick(60);
  check(open() && doc.getElementById("sheett").textContent === "📥 Import From A Spreadsheet" && /6 New Colonies/.test(sheet()) && /Racks Or Shelves: A1, A2, B1, B2, C1/.test(sheet()) && /5 Values Not Used/.test(sheet()), `the sheet says what will be added (${sheet().slice(0, 220)})`);
  check(doc.getElementById("imgo").textContent === "📥 Import 6 Colonies" && !doc.getElementById("impro"), "Import 6 Colonies (Powder Orange isn't on this phone); Pro: no Pro button");
  doc.getElementById("imgo").click(); await tick(400);
  const bins = a.bins(), bn = Object.fromEntries(bins.map((b) => [b.name, b]));
  check(!open() && /^✅ Imported 6 Colonies( · \d Linked To The Guide)?$/.test(a.toast()) && doc.getElementById("toastact").textContent === "Undo", `the toast confirms, with Undo (${a.toast()})`);
  const dc = bn["Dairy Cow"].d;
  check(dc.count === "~60" && dc.added === "Mar 4, 2026" && dc.last_care === "2026-12-20" && dc.starterPrice === 35 && dc.rack === "A1" && dc.notes === "from the winter show" && !dc.archived, `Dairy Cow: count, Added, Misted & Fed, What I Paid, Rack Or Shelf, notes (${JSON.stringify(dc).slice(0, 200)})`);
  check(dc.guide && /laevis|dairy/i.test(dc.guide), `Dairy Cow is linked to the species guide (${dc.guide})`);
  const addEv = a.lists().log.map((x) => JSON.parse(x.description)).find((e) => e.species === "Dairy Cow" && e.event === "Added");
  check(addEv && addEv.date === "2026-03-04" && addEv.qty === "~60", "its Added entry is on the day it came");
  check(!!bn["Dairy Cow #2"] && bn["Dairy Cow #2"].d.count === "30" && /second tub/.test(bn["Dairy Cow #2"].d.notes), "the second tub is Dairy Cow #2");
  // again: nothing new
  await a.w.IsoApp.importBytes("colonies.csv", new TextEncoder().encode(csv)); await tick(60);
  check(/Already On This Phone \(Skipped\)/.test(sheet()) && doc.getElementById("imgo").disabled && /Nothing New To Import/.test(doc.getElementById("imgo").textContent), "the same file again adds nothing");
  doc.getElementById("sheetx").click(); await tick(30);
  // Undo takes it all out
  await a.w.IsoApp.importBytes("x.csv", new TextEncoder().encode("Name,Count\nTiny Tim,4\n")); await tick(60);
  doc.getElementById("imgo").click(); await tick(300);
  check(a.bins().some((b) => b.name === "Tiny Tim") && /Imported 1 Colony/.test(a.toast()), "one more imports");
  doc.getElementById("toastact").click(); await tick(300);
  check(!a.bins().some((b) => b.name === "Tiny Tim") && a.bins().length === 6 && !a.lists().log.some((x) => /Tiny Tim/.test(x.summary)), "Undo takes it back out, entry and all");
  // a backup file is pointed to Restore; an empty file says so
  await a.w.IsoApp.importBytes("b.json", new TextEncoder().encode('{"format":"isopod-backup"}')); await tick(30);
  check(/That's A Backup File: Use Restore From A Backup/.test(a.toast()), "a backup file points to Restore");
  await a.w.IsoApp.importBytes("e.csv", new TextEncoder().encode("Date,Temp\n1/1/2026,70\n")); await tick(60);
  check(/Couldn't Find Colony Names/.test(sheet()) && !!doc.getElementById("imtpl") && !doc.getElementById("imgo"), "a file with no colonies says what it reads, with a template");

  // ---- free: past the limit the rest go to Archived, and the sheet offers Pro ----
  const b = await boot({ previewFree: true });
  const bd = b.w.document, bsheet = () => bd.getElementById("sheetbody").textContent;
  await b.w.IsoApp.importBytes("colonies.csv", new TextEncoder().encode(["Name,Count", "A One,1", "B Two,2", "C Three,3", "D Four,4", "E Five,5", "F Six,6", "G Seven,7"].join("\n"))); await tick(60);
  check(/The Free Version Keeps 5 Active Colonies: pick the 5 to keep active/.test(bsheet()) && /5 Of 5 Free/.test(bsheet()) && !!bd.getElementById("impro"), `free: the sheet lets you pick the 5 and offers Pro (${bsheet().slice(0, 200)})`);
  bd.getElementById("impro").click(); await tick(60);
  check(/⭐ Leaflitter Pro/.test(bd.getElementById("sheett").textContent) && /Get Pro To Import Them All As Active/.test(bsheet()), "See Leaflitter Pro opens the Pro sheet, saying why");
  await b.w.IsoApp.importBytes("colonies.csv", new TextEncoder().encode(["Name,Count", "A One,1", "B Two,2", "C Three,3", "D Four,4", "E Five,5", "F Six,6", "G Seven,7"].join("\n"))); await tick(60);
  bd.getElementById("imgo").click(); await tick(500);
  const arch = b.bins().filter((x) => x.d.archived).map((x) => x.name);
  check(b.bins().length === 7 && arch.join("|") === "F Six|G Seven" && /Imported 7 Colonies \(2 In Archived\)/.test(b.toast()), `free: 5 active, 2 archived (${arch.join("|")}; ${b.toast()})`);
  done("test5843");
})().catch((e) => { console.error(e); process.exit(1); });
