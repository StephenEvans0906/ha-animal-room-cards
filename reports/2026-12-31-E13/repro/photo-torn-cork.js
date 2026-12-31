// E13: Corkbark's photo timeline index (photos/photos-<id>.json) is written straight over the old one (no spare copy). Killed
// while it is written (torn), every earlier photo of that animal drops out of view; the next photo added writes a fresh index
// with just the new one, and the start-up tidy then deletes the earlier photo files for good.
//   REPO=<checkout> node photo-torn-cork.js
const fs = require("fs"), path = require("path");
const C = require("./cork-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const NOW = Date.parse("2027-01-04T09:00:00");
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const pics = (files, id) => Object.keys(files).filter((k) => new RegExp(`photos/photo-${id}\\.\\d+\\.txt$`).test(k)).length;
(async () => {
  const files = {};
  let T = await C.boot({ native: true, files, now: NOW }); await T.addAnimal("Pickles"); const id = T.recs()[0].id;
  for (let i = 0; i < 3; i++) { T.setNow(NOW + i * 864e5); await T.R.addPhotoUrl(id, PNG); }
  say(`3 photos: files ${pics(files, id)} · timeline ${(await T.R.db.photoList(id)).length}`);
  // the 4th photo: the photo file lands, its index write is cut in half (the app is killed)
  let dead = false;
  T = await C.boot({ native: true, files, now: NOW + 4 * 864e5, onWrite: (p, d) => { if (dead) throw new Error("killed"); if (/photos-.*\.json$/.test(p) && typeof d === "string") { dead = true; files[p] = d.slice(0, Math.floor(d.length / 2)); throw new Error("killed"); } } });
  await T.R.addPhotoUrl(id, PNG); await C.sleep(100);
  T = await C.boot({ native: true, files, now: NOW + 5 * 864e5 }); await C.sleep(300);
  say(`after the cut-off 4th photo, cold start: files ${pics(files, id)} · timeline ${(await T.R.db.photoList(id)).length} · says "${T.toasts.join(" | ")}"`);
  await T.R.addPhotoUrl(id, PNG); await C.sleep(100);
  say(`one more photo added: files ${pics(files, id)} · timeline ${(await T.R.db.photoList(id)).length}`);
  T = await C.boot({ native: true, files, now: NOW + 6 * 864e5 }); await C.sleep(600);
  say(`next cold start (tidy runs): files ${pics(files, id)} · timeline ${(await T.R.db.photoList(id)).length}`);
  say(pics(files, id) >= 4 ? "✓ the earlier photos are kept" : "✗ the earlier photos were deleted");
  fs.writeFileSync(path.join(OUT, "photo-torn-cork.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
