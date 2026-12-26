// Spreadsheet import (test2505, D1 #9): Siphon's own Export → Full Log, imported back, brings back the water tests; its
// other entry types come in as notes. The Check And Import step says so, and points to Full Backup → Restore for moving
// everything. Other files don't get the note.
const assert = require("assert");
const { bootApp, rec } = require("./import-rig");
const J = JSON.stringify;
const HEAD = "Date,Tank,Type,What,Count,Percent,Price,Fee,Buyer,Platform,From,Category,Amount,Unit,Ammonia (ppm),Nitrite (ppm),Nitrate (ppm),Temp (°F),pH,Time,Note";
const fullLog = `\uFEFF${HEAD}\n2026-11-01,Reef 40,Added,Clownfish,4,,,,,,,Fish,,,,,,,,,\n2026-12-05,Reef 40,Test,,,,,,,,,,,,0,0,10,78,8.1,07:45,\n2026-12-06,Reef 40,Loss,Clownfish,1,,,,,,,,,,,,,,,,Jumped\n`;
(async () => {
  const files = { "fishroom/tanks.json": J([rec("Reef 40", { id: "reef-40", name: "Reef 40", livestock: [] })]) };
  const h = await bootApp(files);
  await h.open("siphon-full-log.csv", fullLog);
  await h.check();
  const note = h.$("si_fulllog");
  assert.ok(note, "the Full Log note is shown");
  assert.ok(/Siphon's own Full Log/.test(note.textContent) && /comes in as a note/.test(note.textContent) && /Export → Full Backup, then Phone Data → Restore/.test(note.textContent), note.textContent);
  // another file: no note
  const k = await bootApp({ "fishroom/tanks.json": files["fishroom/tanks.json"] });
  await k.open("tests.csv", "Date,Tank,Nitrate,pH\n12/05/2026,Reef 40,10,8.1\n");
  await k.check();
  assert.ok(k.$("si_go"), "the check finished");
  assert.ok(!k.$("si_fulllog"), "no Full Log note on another file");
  console.log("test2505 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
