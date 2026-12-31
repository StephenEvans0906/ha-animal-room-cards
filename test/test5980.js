// test5980 (Leaflitter, importfix): Import From A Spreadsheet keeps a collector's records, and the Bins export imports back
// exactly. l-collector's own sheet (test/fixtures/import/l-collector-collection.csv: Bin, Rack, Shelf, Genus/species, Morph,
// Line, Parent, Source, Acquired, Count, Notes): every column is read (Species links the guide, Rack + Shelf → Rack Or Shelf,
// Line / Source → the bin's Line and From), nothing lands in Notes twice, and with no tending dates in the file "I'm Caught
// Up" is on, so no colony starts overdue. Then Export → Bins · CSV, into a fresh phone, and its export is the same file.
const { boot, check, done, tick, read } = require("./iso-boot.js");
(async () => {
  const csv = read("test/fixtures/import/l-collector-collection.csv");
  const a = await boot({ now: "2027-01-04T19:30:00" });
  const doc = a.w.document, sheet = () => doc.getElementById("sheetbody").textContent;
  await a.w.IsoApp.importBytes("l-collector-collection.csv", new TextEncoder().encode(csv)); await tick(80);
  check(/80 New Colonies/.test(sheet()) && !/Not Used:/.test(sheet()), `every column is read (${sheet().slice(0, 160)})`);
  check(doc.getElementById("imcaught") && doc.getElementById("imcaught").checked, "no tending dates in the file: I'm Caught Up starts on");
  const sel = [...doc.querySelectorAll("[data-imcol]")].map((x) => `${x.closest("li").querySelector("b").textContent}=${x.value}`).join(" ");
  check(/Bin=name Rack=rack Shelf=shelf Genus\/species=species Morph=morph Line=line Parent=parent Source=lineFrom Acquired=added Count=count Notes=notes/.test(sel), `the Columns step's guesses (${sel})`);
  doc.getElementById("imgo").click(); await tick(1500);
  check(/^✅ Imported 80 Colonies · \d+ Linked To The Guide/.test(a.toast()), a.toast());
  const bn = Object.fromEntries(a.bins().map((b) => [b.name, b]));
  const rd = bn["R1-S1-1 Rubber Ducky"];
  check(rd && rd.d.guide === "cubaris-rubber-ducky" && rd.d.rack === "R1 · Shelf 1" && rd.d.line === "Rubber Ducky Line A" && rd.d.lineFrom === "Bugs4U" && rd.d.count === "50+", `a bin code takes its morph; species, rack, line and source land (${JSON.stringify(rd && [rd.d.guide, rd.d.rack, rd.d.line, rd.d.lineFrom])})`);
  check(!rd.d.notes, `nothing read goes into Notes as well (${JSON.stringify(rd.d.notes)})`);
  const unl = a.bins().find((b) => !b.d.guide);
  check(unl && /^Species: Cubaris sp\./.test(unl.d.notes || ""), `a species the guide doesn't know stays in its notes, as typed (${unl && unl.name}: ${unl && JSON.stringify(unl.d.notes)})`);
  check(a.bins().every((b) => b.d.last_care === "2027-01-04" && b.d.protein === "2027-01-04" && b.d.calcium === "2027-01-04" && b.d.topup === "2027-01-04"), "I'm Caught Up: every schedule starts today");
  let due = 0; try { due = a.card.dueSchedule(1)[0].items.length; } catch (e) { due = -1; }
  check(due === 0, `nothing is due tonight (${due})`);

  // ---- the rest of a bin's record: generation, Selected For, a problem, quarantine, own schedules, archived ----
  const st = a.w.IsoApp.store, up = (name, f) => { const it = st.lists.tanks.find((x) => x.summary === name); return { op: "update", list: "tanks", uid: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), ...f }) }; };
  await st.applyOps([up("R1-S1-1 Rubber Ducky", { gen: "F2", selFor: "High Yellow", every: { mist: 3, protein: 10 } }), up("R1-S1-2 Panda King", { problem: "Grain Mites: a few", quarantine: { since: "2026-12-20", days: 30 }, notes: "line two\nsecond line, with \"quotes\"" }), up("R1-S1-3 Jupiter", { archived: true, starterSize: 12, starterPrice: 45.5 })]);
  a.w.IsoApp.local.notify(); await tick(200);
  const ex1 = a.card._exportData("bins").text;
  const head = ex1.split("\r\n")[0];
  check(head === "Name,Kind,Count,Count As Typed,Species,Rack Or Shelf,Line,Generation,From,Selected For,Split From,Added,Last Misted,Protein,Calcium,Mancae Seen,Top-Up,Problem,Quarantine Since,Quarantine Days,Archived,Starter Size,Starter Price,Misting Every (Days),Protein Every (Days),Calcium Every (Days),Top-Up Every (Days),Notes", head);
  check(/R1-S1-1 Rubber Ducky,Isopods,50,50\+,"?Cubaris sp\. ""?Rubber Ducky""?"?,R1 · Shelf 1,Rubber Ducky Line A,F2,Bugs4U,High Yellow/.test(ex1), ex1.split("\r\n")[1]);

  // ---- into a fresh phone: the same export comes out ----
  const b = await boot({ now: "2027-01-04T19:30:00" });
  // (jsdom has no TextDecoder, so the importer would read the bytes as Latin-1; a phone's WebView has one)
  b.w.TextDecoder = TextDecoder;
  const bd = b.w.document, bs = () => bd.getElementById("sheetbody").textContent;
  await b.w.IsoApp.importBytes("isopods-bins.csv", new TextEncoder().encode(ex1)); await tick(80);
  check(/80 New Colonies/.test(bs()) && !/Not Used:/.test(bs()) && !/Added To Each Colony's Notes/.test(bs()), `the export's columns are all read (${bs().slice(0, 200)})`);
  check(!bd.getElementById("imcaught").checked, "the export dates its tending: I'm Caught Up starts off");
  bd.getElementById("imgo").click(); await tick(1500);
  const ex2 = b.card._exportData("bins").text;
  const l1 = ex1.split("\r\n"), l2 = ex2.split("\r\n"), diff = l1.map((x, i) => (x === l2[i] ? "" : `${x}\n   ≠ ${l2[i]}`)).filter(Boolean);
  check(ex1 === ex2, `export → import → export is the same file (${diff.length} lines differ${diff.length ? `: ${diff.slice(0, 3).join(" | ")}` : ""})`);
  done("test5980");
})().catch((e) => { console.error(e); process.exit(1); });
