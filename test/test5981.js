// test5981 (Leaflitter, importfix): the import preview's Columns step, I'm Caught Up, the lasting Undo Last Import, the free
// limit's picks (springtail cultures don't count) and Bring Back All after Pro.
const { boot, check, done, tick, read } = require("./iso-boot.js");
const enc = (rows) => new TextEncoder().encode(rows.join("\n"));
(async () => {
  // ---- l-collector's second sheet: the app's own template headings, tending dated ----
  const a = await boot({ now: "2027-01-04T19:30:00" });
  a.w.TextDecoder = TextDecoder; // (jsdom has none; a phone's WebView does)
  const d = a.w.document, sheet = () => d.getElementById("sheetbody").textContent;
  await a.w.IsoApp.importBytes("v2.csv", new TextEncoder().encode(read("test/fixtures/import/l-collector-collection-v2.csv"))); await tick(80);
  check(!d.getElementById("imcaught").checked, "Misted & Fed is in the file: I'm Caught Up starts off");
  const notes = d.querySelector('[data-imcol="7"]');
  check(notes && notes.value === "notes" && [...notes.options].some((o) => o.value === "skip" && o.textContent === "Not Used"), "each column has a field or Not Used");
  notes.value = "skip"; notes.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(60);
  check(/⚠️ Not Used: Notes/.test(d.querySelector(".pro-why") ? d.querySelector(".pro-why").textContent : "") && /Not Used/.test(a.toast()), `Not Used leads the sheet (${a.toast()})`);
  const cu = d.getElementById("imcaught"); cu.checked = true; cu.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(60);
  d.getElementById("imgo").click(); await tick(1500);
  const r1 = a.bins().find((b) => b.name === "R1-S1-1 Rubber Ducky A");
  check(r1 && r1.d.last_care === "2027-01-03" && r1.d.protein === "2027-01-04" && !r1.d.notes, `caught up: a dated Misted & Fed stays, the undated start today; Notes not used (${JSON.stringify(r1 && [r1.d.last_care, r1.d.protein, r1.d.notes])})`);
  check(r1.d.guide === "cubaris-rubber-ducky" && r1.d.rack === "Rack 1 · Shelf 1", `"Cubaris Rubber Ducky" links the guide (${r1.d.guide}, ${r1.d.rack})`);

  // ---- Undo Last Import lasts: a row in More › Your Data until the next import ----
  const n0 = a.bins().length;
  await a.tab("more"); await tick(60);
  const row = a.sr().querySelector('[data-app="undoimport"]');
  check(row && /Undo Last Import/.test(row.textContent) && /Removes the 80 Colonies it added \(Jan 4\)/.test(row.textContent), `the row (${row && row.textContent.trim()})`);
  row.click(); await tick(60);
  check(/Remove 80 Colonies/.test(sheet()), sheet().slice(0, 120));
  d.getElementById("unimgo").click(); await tick(400);
  check(a.bins().length === n0 - 80 && /Import Undone: 80 Colonies Removed/.test(a.toast()), `undone (${a.bins().length}; ${a.toast()})`);
  await a.tab("more"); await tick(60);
  check(!a.sr().querySelector('[data-app="undoimport"]'), "and the row goes");

  // ---- free: 7 colonies and 2 springtail cultures, room for 5; the keeper picks ----
  const b = await boot({ previewFree: true, now: "2027-01-04T19:30:00" });
  const bd = b.w.document, bs = () => bd.getElementById("sheetbody").textContent;
  const rows = ["Name,Kind,Count", "A One,Isopods,1", "B Two,Isopods,2", "C Three,Isopods,3", "D Four,Isopods,4", "E Five,Isopods,5", "F Six,Isopods,6", "G Seven,Isopods,7", "Orange Springs,Springtails,", "White Springs,Springtails,"];
  await b.w.IsoApp.importBytes("c.csv", enc(rows)); await tick(80);
  const picks = () => [...bd.querySelectorAll("[data-impick]")];
  check(picks().length === 7 && picks().filter((x) => x.checked).length === 5 && /5 Of 5 Free/.test(bs()), `7 to pick from, the first 5 picked (${bs().slice(0, 240)})`);
  check(picks().find((x) => !x.checked).disabled, "a sixth can't be picked while 5 are");
  const pick = async (i, on) => { const el = picks()[i]; el.checked = on; el.dispatchEvent(new b.w.Event("change", { bubbles: true })); await tick(60); };
  await pick(0, false);
  check(/4 Of 5 Free/.test(bs()) && /4 Of 5 Free Picked/.test(b.toast()), b.toast());
  await pick(6, true);
  bd.getElementById("imgo").click(); await tick(800);
  const arch = b.bins().filter((x) => x.d.archived).map((x) => x.name).sort();
  check(arch.join("|") === "A One|F Six" && b.bins().filter((x) => x.d.parked === "import").length === 2, `the ones not picked go to Archived (${arch.join("|")})`);
  check(b.bins().filter((x) => x.d.kind === "springtail" && !x.d.archived).length === 2, "springtail cultures stay active, not counted");
  // ---- Pro: Bring Back All 2 ----
  b.w.localStorage.setItem("isopod/previewFree", "0");
  b.w.IsoApp.local.notify(); await tick(100);
  await b.tab("more"); await tick(60);
  const bb = b.sr().querySelector('[data-app="bringback"]');
  check(bb && /Bring Back All 2/.test(bb.textContent), `More › Your Data offers it (${bb && bb.textContent.trim()})`);
  bb.click(); await tick(400);
  check(b.bins().every((x) => !x.d.archived && !x.d.parked) && /Brought Back 2 Colonies/.test(b.toast()), `all back (${b.toast()})`);

  // ---- Select on the Colonies list: archive and delete several ----
  const live = b.bins().length;
  await b.tab("colonies"); await tick(60);
  const selBtn = b.sr().querySelector('[data-app="selectbins"]');
  check(!!selBtn, "a Select button on the list");
  b.w.IsoApp.action("selectbins"); await tick(60);
  const boxes = () => [...bd.querySelectorAll("[data-selbin]")];
  const tickBox = (n) => { const el = boxes().find((x) => x.closest("label").textContent.includes(n)); el.checked = true; el.dispatchEvent(new b.w.Event("change", { bubbles: true })); };
  tickBox("B Two"); tickBox("C Three"); await tick(40);
  bd.getElementById("selarch").click(); await tick(400);
  check(b.bins().filter((x) => x.d.archived).map((x) => x.name).sort().join("|") === "B Two|C Three" && /Archived 2 Colonies/.test(b.toast()), `archive 2 (${b.toast()})`);
  b.w.IsoApp.action("selectbins"); await tick(60);
  tickBox("D Four"); await tick(40);
  bd.getElementById("seldel").click(); await tick(60);
  check(/Tap Again To Delete 1 Colony/.test(bd.getElementById("seldel").textContent), bd.getElementById("seldel").textContent);
  bd.getElementById("seldel").click(); await tick(400);
  check(b.bins().length === live - 1 && !b.bins().some((x) => x.name === "D Four") && /Deleted 1 Colony/.test(b.toast()), `delete 1 (${b.toast()})`);
  done("test5981");
})().catch((e) => { console.error(e); process.exit(1); });
