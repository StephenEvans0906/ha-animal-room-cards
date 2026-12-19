// Search: what a new user types, and what comes back. Boots on the room built by room.js through the UI
// (out/room-files.json; run room.js first, or this builds it).
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { buildRoom } = require("./room.js");
async function roomHarness() {
  const f = path.join(__dirname, "../out/room-files-" + require("crypto").createHash("md5").update(L.REPO).digest("hex").slice(0, 8) + ".json"); // one per checkout (rebuilt through the UI when missing)
  if (!fs.existsSync(f)) { const h0 = await L.boot({}, { dayShift: -16 }); await buildRoom(h0); fs.writeFileSync(f, JSON.stringify(h0.files)); }
  return L.boot(JSON.parse(fs.readFileSync(f, "utf8")), { dayShift: 0 });
}
module.exports = { roomHarness };
const dumpRes = (h) => {
  const box = h.$("sres"); if (!box) return "(no results box)";
  const out = []; let grp = "";
  for (const el of box.children) {
    if (el.classList.contains("offrow")) out.push(`   [${grp}] ${L.txt(el.querySelector("b"))} | ${L.txt(el.querySelector("span"))}`);
    else { const t = L.txt(el); if (/^(Tanks|Livestock|Plants|Log)$/.test(t)) grp = t; else out.push("   " + t); }
  }
  return out.join("\n") || "   (empty)";
};
module.exports.dumpRes = dumpRes;
if (require.main === module) (async () => {
  const h = await roomHarness();
  console.log("Today:", h.today());
  const sb = h.$("searchbtn");
  console.log("Search button on the main page:", sb ? `"${sb.textContent}" aria-label="${sb.getAttribute("aria-label")}" title="${sb.getAttribute("title") || ""}"` : "MISSING");
  sb.click(); await L.tick();
  console.log("Search popup:", h.modalText(), "| placeholder:", h.$("sq").placeholder, "| focus on box?", h.R().activeElement && h.R().activeElement.id);
  const Q = ["neon", "Neon Tetra", "neons", "tetras", "neon planted", "oto", "otocinclus", "otocinlcus", "kuhli", "kuhli loaches", "cherry", "shrimp", "rotala", "blood red", "rotalla", "java", "monte", "susswassertang", "süßwassertang", "suesswassertang", "Sußwassertang", "shrimp rack", "betta", "cloudy", "behind the filter", "senor", "señor", "diaz", "fluval", "filter", "easy green", "nitrate", "no3", "water change", "wc", "30%", "trim", "stems", "sold", "sale", "club", "dead", "loss", "died", "moved", "move", "dec 9", "89.99", "$89", "quarantine", "qt", "fed", "white spots", "ich"];
  for (const q of Q) {
    L.set(h, "sq", q); await L.tick(20);
    console.log(`\n🔍 "${q}"\n${dumpRes(h)}`);
  }
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
