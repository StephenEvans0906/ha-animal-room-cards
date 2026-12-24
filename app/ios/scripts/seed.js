// Writes the script the simulator checks run in the page (SiphonSeed.swift): it adds Stephen's own tank photos (store/photos) to
// the made-up tanks of scripts/emulator/seed-backup.json, through the app's own photo store.   node seed.js <out.js>
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "../../../store/photos");
const list = [["Planted Community", "1-betta-planted.jpg"], ["Blue Crayfish", "2-blue-crayfish.jpg"], ["Guppy Tank", "3-guppy-driftwood.jpg"], ["Bichir Planted", "4-bichir-planted.jpg"], ["Axolotl Tank", "5-axolotl-ledges.jpg"], ["Cory Tank", "6-cory-driftwood.jpg"]]
  .map(([tank, f]) => ({ tank, src: "data:image/jpeg;base64," + fs.readFileSync(path.join(DIR, f)).toString("base64") }));
fs.writeFileSync(process.argv[2], `(function () {
  try { localStorage.setItem("fishroom/pref.tipsSeen", "1"); } catch (e) {}
  var list = ${JSON.stringify(list)}, n = 0;
  var go = async function () {
    var c = document.querySelector("fish-room-card"), P = window.ARC && window.ARC.photos;
    var tanks = c && c._model ? c._model().tanks : [];
    if (!P || !tanks.length) { if (n++ < 60) setTimeout(go, 500); return; }
    if (await P.count()) return;
    for (const x of list) { var t = tanks.find(function (y) { return y.name === x.tank; }); if (t) await P.add(P.tankKey(t.id), await P.shrink(x.src)); }
    P.rev = (P.rev || 0) + 1; c._render();
    if (window.SiphonWidgetWrite) await window.SiphonWidgetWrite();
  };
  go();
})(); 0;
`);
