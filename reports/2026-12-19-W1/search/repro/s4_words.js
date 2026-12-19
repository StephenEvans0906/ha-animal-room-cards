// What Search matches vs what the result line shows: the stored summary (tank name at log time, "Expense", ISO date,
// no buyer) against the line drawn from the data (today's tank name, "Purchase", "Dec 9", "→ Club").
const L = require("./lib.js");
const { roomHarness, dumpRes } = require("./s1_queries.js");
const { search, tapResult, where } = require("./s2_open_back.js");
(async () => {
  const h = await roomHarness();
  for (const q of ["purchase", "expense", "club", "→ club", "dec 9", "2026-12-09", "dec", "wed"]) { await search(h, q); console.log(`🔍 "${q}"\n${dumpRes(h)}`); }

  console.log("\n=== Rename QT 10 → Hospital Tank (✏️ Edit, Name, Save) ===");
  L.click(h, "close"); await L.tick();
  L.openTank(h, "QT 10"); await L.tick();
  await L.act(h, "Edit → Name 'Hospital Tank' → Save", async () => { L.click(h, "editbtn"); await L.tick(); L.set(h, "ed_name", "Hospital Tank"); L.click(h, "edsave"); await L.tick(300); }, { wait: 300 });
  L.click(h, "close"); await L.tick();
  for (const q of ["hospital", "hospital fed", "qt", "qt 10 fed", "white spots"]) { await search(h, q); console.log(`🔍 "${q}"\n${dumpRes(h)}`); }

  console.log("\n=== Rename a livestock row: Planted 29 → Edit → 'Otocinclus' → 'Oto Catfish' → Save ===");
  L.click(h, "close"); await L.tick(); L.openTank(h, "Planted 29"); await L.tick(); L.click(h, "editbtn"); await L.tick();
  const row = [...h.R().querySelectorAll('#rows_ls .erow')].find((r) => r.querySelector(".r-name").value === "Otocinclus");
  await L.act(h, "rename row, Save", async () => { const i = row.querySelector(".r-name"); i.value = "Oto Catfish"; i.dispatchEvent(new h.w.Event("input", { bubbles: true })); L.click(h, "edsave"); await L.tick(300); }, { wait: 300 });
  L.click(h, "close"); await L.tick();
  for (const q of ["oto catfish", "catfish", "otocinclus"]) { await search(h, q); console.log(`🔍 "${q}"\n${dumpRes(h)}`); }
  console.log("Oto Catfish count:", h.count("Planted 29", "Oto Catfish"));

  console.log("\n=== Edit an entry's What: Search 'easy green' → newest dose → What 'Easy Carbo' → Save ===");
  await search(h, "easy green"); await tapResult(h, "Log", /Dose/);
  console.log("  now:", where(h));
  await L.act(h, "What → Easy Carbo, Save", async () => { L.set(h, "le_what", "Easy Carbo"); L.click(h, "lesave"); await L.tick(300); }, { wait: 300 });
  L.click(h, "close"); await L.tick();
  for (const q of ["easy carbo", "carbo"]) { await search(h, q); console.log(`🔍 "${q}"\n${dumpRes(h)}`); }

  console.log("\n=== Edit an entry's Tank: Search 'kuhli' → the Added in Hospital Tank → Tank: Shrimp Rack 10 → Save ===");
  await search(h, "kuhli"); console.log(dumpRes(h)); await tapResult(h, "Log", /Added · Kuhli/);
  console.log("  now:", where(h), "| Tank select options:", [...h.$("le_tankId").options].map((o) => o.text).join(", "));
  const before = { hosp: h.count("Hospital Tank", "Kuhli Loach"), shr: h.count("Shrimp Rack 10", "Kuhli Loach") };
  await L.act(h, "Tank → Shrimp Rack 10, Save", async () => { const o = [...h.$("le_tankId").options].find((x) => /Shrimp/.test(x.text)); L.set(h, "le_tankId", o.value, "change"); L.click(h, "lesave"); await L.tick(300); }, { wait: 300 });
  console.log("  now:", where(h), "| counts before", before, "after hosp", h.count("Hospital Tank", "Kuhli Loach"), "shrimp", h.count("Shrimp Rack 10", "Kuhli Loach"), "planted", h.count("Planted 29", "Kuhli Loach"));
  for (let i = 0; i < 3 && h.$("ov"); i++) { L.click(h, "close"); await L.tick(); }
  await search(h, "kuhli"); console.log(dumpRes(h));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
