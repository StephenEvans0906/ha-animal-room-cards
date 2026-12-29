// Copies the Fish Room card source into www/card/ so the app runs the same code as the HA dashboard.
// Run by `npm run card`, and by the APK build before `cap sync`.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "..");
const out = path.join(__dirname, "..", "www", "card");
fs.mkdirSync(out, { recursive: true });
for (const f of ["shared.js", "share-card.js", "calculators.js", "journal.js", "applayout.js", "phototimeline.js", "animal-room-cards.js"]) {
  fs.copyFileSync(path.join(root, "cards", f), path.join(out, f));
  console.log(`copied cards/${f} -> www/card/${f}`);
}
// the shared app kit (all three apps; never in the dashboard bundle)
fs.copyFileSync(path.join(root, "apps", "shared", "appkit.js"), path.join(out, "appkit.js"));
console.log("copied apps/shared/appkit.js -> www/card/appkit.js");
// photo sync with Home Assistant's media folder (all three apps and the dashboard's app look; docs/launch/roomapps-photosync.md)
fs.copyFileSync(path.join(root, "apps", "shared", "photosync.js"), path.join(out, "photosync.js"));
console.log("copied apps/shared/photosync.js -> www/card/photosync.js");
