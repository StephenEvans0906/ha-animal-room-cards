// Import From Spreadsheet Or App (test180): the whole flow in the real app on a messy spreadsheet: the entry on Phone Data,
// column guesses with samples, the preview's counts, new tanks, skipped rows, saving as one batch with source "import" and an
// import key, Undo, the same file again skipping duplicates, and Download A Template.
const assert = require("assert");
const { bootApp, rec, tick, P } = require("./import-rig");
const CSV = "\uFEFFMy Tank Log\r\nDate,Tank,Temp (°F),pH,Ammonia,Nitrite,Nitrate (ppm),Water Change %,Fed,Iron,Notes\r\n" +
  "12/1/2026,29 Gallon,78,7.2,0,0,10,25,Yes,0.1,\"Trimmed, vacuumed\"\r\n" +
  "12/8/2026,,77.5,7.0,0.25,0,20,30%,x,,\r\n" +
  "12/15/2026,shrimp rack,76,abc,0,0,5,,,,\r\n" +
  "13/40/2026,29 Gallon,78,7,0,0,0,,,,\r\n" +
  "12/20/2026,,,,,,,,,,\r\n" +
  "12/9/2027,Shrimp Rack,76,7,0,0,5,,,,\r\n";
(async () => {
  const files = { "fishroom/tanks.json": JSON.stringify([rec("Shrimp Rack", { id: "shrimp-rack", name: "Shrimp Rack", group: "Shrimp" })]) };
  const h = await bootApp(files);
  const { $ } = h;
  // the entry sits on Phone Data, in its own block, Title Case
  assert.ok($("sheetcard"), "the Import From Spreadsheet Or App card");
  assert.strictEqual($("sheetcard").querySelector("h2").textContent, "Import From Spreadsheet Or App");
  assert.ok($("sheetcard").querySelector("label[for=sheetfile]") && $("sheettpl"), "Choose A File and Download A Template");
  assert.ok($("sheetimp").classList.contains("hidden"));
  await h.open("Tank Log.csv", CSV);
  assert.ok(!$("sheetimp").classList.contains("hidden"), "the import opens");
  assert.ok($("dataview").hasAttribute("inert"), "the page behind can't be reached");
  const guess = (hd) => h.colSel(hd).value;
  assert.strictEqual(guess("Date"), "date"); assert.strictEqual(guess("Tank"), "tank"); assert.strictEqual(guess("Temp (°F)"), "wp:temp");
  assert.strictEqual(guess("Ammonia"), "wp:nh3"); assert.strictEqual(guess("Nitrate (ppm)"), "wp:no3"); assert.strictEqual(guess("Water Change %"), "wc");
  assert.strictEqual(guess("Fed"), "fed"); assert.strictEqual(guess("Iron"), "custom"); assert.strictEqual(guess("Notes"), "note");
  assert.ok(/78 · 77\.5 · 76/.test(h.colSel("Temp (°F)").closest("li").textContent), "samples beside each guess");
  assert.ok(["skip", "note"].every((v) => [...h.colSel("Iron").options].some((o) => o.value === v)), "Skip and Keep As Note offered");
  assert.ok(/Row/.test($("si_body").textContent) && /One Row Per Test/.test($("si_body").textContent));
  await h.check();
  const sum = $("si_sum").textContent;
  assert.strictEqual(sum, "2 Tanks (1 New) · 3 Water Tests · 2 Water Changes · 2 Feedings · 2 Rows Skipped", sum);
  const skipped = $("si_skipped").textContent;
  assert.ok(/Row 6: Can't Read The Date "13\/40\/2026"/.test(skipped), skipped);
  assert.ok(/Row 8: Date Is In The Future/.test(skipped), skipped);
  assert.ok(/Row 5: pH "abc" Isn't A Number \(Left Out\)/.test($("si_problems").textContent));
  assert.ok(/29 Gallon/.test($("si_body").querySelector(".sitanks").textContent) && /New/.test($("si_body").querySelector(".sitanks").textContent));
  assert.ok(/Dec 1, 2026 · 29 Gallon · Test · Temp 78°F, pH 7\.2/.test($("si_sample").textContent), $("si_sample").textContent);
  // rename the new tank before saving
  const nameBox = [...$("si_body").querySelectorAll("input[data-tk]")][0];
  h.type(nameBox.id, "living room 29");
  await h.go();
  assert.ok($("sheetimp").classList.contains("hidden"), "closed after saving");
  assert.ok(/✅ Imported 3 Water Tests, 2 Water Changes, 2 Feedings Into 2 Tanks \(1 New\)/.test(h.toast()), h.toast());
  assert.strictEqual($("toastact").textContent, "Undo", "one Undo");
  let tanks = h.tanks(), log = h.log();
  const lr = tanks.find((t) => t.name === "Living Room 29");
  assert.ok(lr, "renamed and capitalized"); assert.strictEqual(lr.wcDays, 0);
  assert.ok(lr.waterParams.some((p) => p.k === "c_iron" && p.name === "Iron"), "the custom value is tracked on the tank");
  assert.strictEqual(log.length, 7);
  assert.ok(log.every((e) => e.source === "import" && /^imp-/.test(e.importKey)), "source and import key");
  const t1 = log.find((e) => e.type === "test" && e.date === "2026-12-01");
  assert.strictEqual(t1.tankId, lr.id); assert.strictEqual(t1.p_temp, 78); assert.strictEqual(t1.p_c_iron, 0.1); assert.strictEqual(t1.note, "Trimmed, vacuumed");
  assert.strictEqual(log.find((e) => e.type === "test" && e.date === "2026-12-08").p_nh3, 0.25);
  assert.strictEqual(log.find((e) => e.type === "wc" && e.date === "2026-12-08").pct, 30, "30% read");
  const sr = log.find((e) => e.type === "test" && e.date === "2026-12-15");
  assert.strictEqual(sr.tankId, "shrimp-rack", "matched the phone's tank ignoring case"); assert.ok(!("p_ph" in sr));
  // the same file again: everything is a duplicate
  await h.open("Tank Log.csv", CSV);
  await h.check();
  assert.ok(/7 Entries Already Imported Before: Skipped As Duplicates/.test($("si_dupes").textContent), $("si_dupes").textContent);
  assert.ok($("si_go").disabled && /Nothing New To Import/.test($("si_none").textContent));
  $("si_back").click(); await tick();
  assert.ok($("si_check"), "Back goes to the columns");
  $("si_cancel").click(); await tick();
  assert.ok($("sheetimp").classList.contains("hidden") && /Import cancelled/.test($("msg").textContent));
  // Undo takes it all back out (with deletion markers), the new tank too
  await h.open("Tank Log.csv", CSV.replace("12/15/2026,shrimp rack,76,abc", "12/16/2026,shrimp rack,75,7.4"));
  await h.check();
  assert.ok(/1 Water Test$/.test($("si_sum").textContent.split(" · ").slice(0, 2).join(" · ")) || /1 Water Test/.test($("si_sum").textContent), $("si_sum").textContent);
  await h.go();
  assert.strictEqual(h.log().length, 8, `${h.toast()} ${h.$("si_warn") ? h.$("si_warn").textContent : ""} ${h.$("si_sum") ? h.$("si_sum").textContent : ""}`);
  await h.undo();
  assert.strictEqual(h.log().length, 7, "the second import undone");
  assert.ok(/↩️ Import Undone: 1 Entry Removed/.test(h.toast()), h.toast());
  assert.ok(h.deleted().some((d) => d.list === "log"), "a deletion marker");
  // Download A Template
  let saved = null; h.w.ARC.saveFile = async (f) => { saved = f; return `Shared ${f.name}`; };
  $("sheettpl").click(); await tick();
  assert.strictEqual(saved.name, "siphon-import-template.csv");
  const lines = saved.text.replace(/^\uFEFF/, "").trim().split(/\r\n/);
  assert.strictEqual(lines.length, 3, "headings and two example rows");
  assert.ok(/^Date,Tank,Temp \(°F\),pH,Ammonia \(ppm\)/.test(lines[0]));
  assert.ok(/✅ Shared siphon-import-template\.csv/.test($("msg").textContent));
  // the template imports cleanly
  await h.open("siphon-import-template.csv", saved.text);
  await h.check();
  assert.ok(/^1 Tank · 2 Water Tests · 2 Water Changes · 2 Feedings$/.test($("si_sum").textContent), $("si_sum").textContent);
  // Android Back: preview → columns → closed
  assert.ok(h.w.SiphonSheetImport.back() && $("si_check")); h.w.SiphonSheetImport.back();
  assert.ok($("sheetimp").classList.contains("hidden"));
  console.log("test180 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
