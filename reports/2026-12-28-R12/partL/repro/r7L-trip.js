// R7 part L: on a trip (Pet Sitter Sheet Away Dates), what Today and the colony popup say about the same overdue colony.
// Run: REPO=<checkout> node r7L-trip.js   → out/r7L-trip.txt
const { app, tick } = require("./lib.js");
(async () => { const out = []; const a = await app();
 await a.seed({ tanks: [{ summary: "Late", d: { id: "f3", added: "2026-11-01", count: 30, last_care: "2026-12-10", protein: "2026-12-01" } }], log: [], supplies: [] });
 await a.A.sitterSave({ ...(a.A.sitterLoad() || {}), away: true, from: "2026-12-22", to: "2026-12-30" }); await tick(150);
 await a.tab("today"); out.push("TODAY: " + a.sr().textContent.replace(/\s+/g," ").replace(/.*}\s*/,"").slice(0,600));
 await a.open("Late"); const m = a.$(".modal"); out.push("POPUP: " + m.textContent.replace(/\s+/g," ").slice(0,500));
 require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r7L-trip.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0); })();
