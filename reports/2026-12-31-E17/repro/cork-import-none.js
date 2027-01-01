// E17 part A1b: does Corkbark's Import A Spreadsheet store "Feeding: Not Tracked" as feedMode "none" without
// noFeedTracking (the shape the Reptiles card reads as a schedule, cork-card-parity.js row "none")?
// REPO=<checkout> node repro/cork-import-none.js → OUT/out/cork-import-none.txt
process.env.TZ = "America/Phoenix";
const fs = require("fs"), path = require("path");
const C = require("./cork-lib.js");
(async () => {
  const h = await C.boot({ store: C.seedStore({ settings: { feedDay: 6 } }), now: Date.parse("2026-12-31T12:00:00") });
  const csv = "Name,Species,Feeding Mode,Feeds Every\nTumbleweed,Ball Python,Not Tracked,\nPepper,Corn Snake,Schedule,10\n";
  await h.R.addFileBytes("animals.csv", new TextEncoder().encode(csv)); await C.sleep(120);
  const sheet = h.sheet();
  const go = [...h.w.document.querySelectorAll("#sheethost [data-act]")].find((b) => /Add|Import/i.test(b.textContent) && !/Cancel/i.test(b.textContent));
  if (go) { go.click(); await C.sleep(200); }
  const recs = h.recs().map((a) => ({ name: a.name, feedMode: a.feedMode, noFeedTracking: a.noFeedTracking, feedDays: a.feedDays }));
  const lines = [`sheet: ${sheet.slice(0, 200)}`, `tapped: ${go ? go.textContent.trim() : "(no button)"}`, `toast: ${h.toasts.slice(-1)[0] || ""}`, `stored: ${JSON.stringify(recs)}`];
  console.log(lines.join("\n")); fs.writeFileSync(path.join(__dirname, "../out/cork-import-none.txt"), lines.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
