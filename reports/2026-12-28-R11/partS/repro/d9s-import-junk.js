// D9 part S, step 1 (the importer's column mapping): junk in mapped cells, and a size / volume column.
// Run: REPO=<checkout> node repro/d9s-import-junk.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { bootApp, rec } = require(path.join(REPO, "test/import-rig.js"));
const CSV = "Date,Tank,Tank Size,Temp,pH,Nitrate,Water Change %,Notes\r\n" +
  "12/1/2026,Big One,75g,78°F,½,10,30%,first\r\n" +
  "12/2/2026,Big One,75g,78,\"1,5\",\"7,5\",5 gal,\"line one\nline two\"\r\n" +
  "12/3/2026,Big One,75g,-5,7.2-7.4,🐟,-10,\r\n" +
  "12/4/2026,Big One,75g,99999999,7,<5,0,   \r\n" +
  "12/26,Big One,75g,78,7,5,30,date without a year\r\n" +
  "2026-12-06,Big One,75g,25 C,7,5,abc,\r\n";
(async () => {
  const h = await bootApp({ "fishroom/tanks.json": JSON.stringify([rec("Big One", { id: "big-one", name: "Big One", group: "Fish", size: "75g" })]) });
  const { $ } = h;
  await h.open("junk.csv", CSV);
  const cols = [...h.w.document.querySelectorAll(".sicols label")].map((l) => `${l.firstChild.textContent} → ${h.$(l.getAttribute("for")).value}`);
  console.log("mapping guesses:", cols.join(" | "));
  await h.check();
  console.log("summary:", $("si_sum") && $("si_sum").textContent);
  console.log("skipped:", $("si_skipped") && $("si_skipped").textContent);
  console.log("problems:", $("si_problems") && $("si_problems").textContent);
  if ($("si_go")) await h.go(); else console.log("warn:", $("si_warn") && $("si_warn").textContent);
  console.log("toast:", h.toast());
  for (const d of h.log()) console.log("entry:", JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k]) => ["date", "type", "pct", "gal", "note", "p_temp", "p_ph", "p_no3", "time"].includes(k)))));
  console.log("tank:", JSON.stringify(h.tanks().map((t) => ({ name: t.name, size: t.size, volume: t.volume, notes: t.notes }))));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
