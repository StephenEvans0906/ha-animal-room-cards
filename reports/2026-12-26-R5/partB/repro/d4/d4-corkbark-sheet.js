// D4: what Corkbark's Import A Spreadsheet sheet says for a European sensor file (semicolons, decimal commas) and for a
// Govee-style "Temperature_Celsius" file, and what it saves.
const path = require("path"), fs = require("fs");
const { boot, sleep } = require("./corkbark-rig.js");
const { seed, animal } = require("./corkbark-seed.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const enc = (s) => new TextEncoder().encode(s);
const files = {
  "semicolons, decimal commas": "Date;Temperature (°C);Humidity (%)\n2026-12-20 10:00;24,0;60,5\n2026-12-20 22:00;21,5;65,0\n2026-12-21 10:00;24,5;58,0\n",
  "Govee style Temperature_Celsius": "Timestamp for sample frequency every 1 min,Temperature_Celsius,Relative_Humidity\n2026-12-20 10:00:00,24.0,60\n2026-12-20 22:00:00,21.5,65\n",
  "European weights (Name;Date;Weight (g))": "Name;Date;Weight (g)\nRex;20.12.2026;1250,5\nRex;21.12.2026;1.262\n",
};
(async () => {
  for (const [label, text] of Object.entries(files)) {
    const T = await boot(seed({ animals: [animal("Rex", { species: "Ball Python", group: "snake" })], settings: { pro: true } }), undefined, (w) => { w.TextDecoder = TextDecoder; });
    await T.click('[data-act="tab"][data-t="more"]'); await T.click('[data-act="more:backup"]');
    await T.R.addFileBytes("sensor.csv", enc(text)); await sleep(40);
    const sh = T.$("#sheethost") ? T.$("#sheethost").textContent.replace(/\s+/g, " ") : "(no sheet)";
    let after = "";
    if (T.$('[data-act="save"]')) { await T.click('[data-act="save"]'); await sleep(60); after = T.toast(); }
    const saved = T.R.db.lists.log.map((x) => x.description);
    say(`== ${label}\n   sheet: "${sh.slice(0, 400)}"\n   → "${after}"; saved ${JSON.stringify(saved)}`);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-corkbark-sheet.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
