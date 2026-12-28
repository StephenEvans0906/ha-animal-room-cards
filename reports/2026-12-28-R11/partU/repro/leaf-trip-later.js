// R10 part U (3), the control for cork-trip-later.js: Leaflitter on a Pet Sitter trip (today Dec 24, leave Dec 24, back
// Dec 30): Protein due Dec 26 (later in the trip), Calcium due today, Misting due Dec 25. Prints the bin popup's Status rows.
//   REPO=<main> node leaf-trip-later.js   (output OUT/out/leaf-trip-later.txt)
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wU"), OUT = path.resolve(__dirname, "..");
const B = require(path.join(__dirname, "iso-kit.js"))(REPO);
const J = JSON.stringify, sq = (s) => String(s || "").replace(/\s+/g, " ").trim(); const out = []; const say = (s) => { out.push(s); console.log(s); };
const bin = { id: "dc", species: "Porcellio laevis 'Dairy Cow'", kind: "isopod", count: 30, added: "2026-11-01", last_care: "2026-12-22", protein: "2026-12-12", calcium: "2026-11-24", every: { mist: 3, protein: 14, calcium: 30 } };
(async () => {
  say(`# Leaflitter on a Pet Sitter trip: jobs due later in the trip; ${REPO}`);
  for (const sitter of [null, { away: true, from: "2026-12-24", to: "2026-12-30" }]) {
    const files = { "fishroom/tanks.json": J([{ uid: "b0", summary: "Dairy Cow", status: "completed", description: J(bin) }]), "fishroom/log.json": "[]", "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]", ...(sitter ? { "sitter.json": J(sitter), "fishroom/sitter.json": J(sitter) } : {}) };
    const a = await B.boot({ files, freeColonies: 99 }); const w = a.w, card = w.document.querySelector("isopod-room-card"), R = card.shadowRoot;
    await new Promise((r) => setTimeout(r, 200));
    const t = w.IsoRoom && w.IsoRoom.awayNow ? w.IsoRoom.awayNow() : null;
    const tile = R.querySelector('[data-open="Dairy Cow"]'); tile && tile.click(); await new Promise((r) => setTimeout(r, 80));
    const rows = [...R.querySelectorAll(".modal .kv")].filter((k) => k.querySelector(".duebig")).map((k) => sq(k.textContent));
    say(`\n## ${sitter ? "on the trip" : "no trip (control)"} · awayNow ${J(t)}`); rows.forEach((x) => say("  " + x));
  }
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "leaf-trip-later.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
