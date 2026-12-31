#!/usr/bin/env node
// The versionName of a Corkbark or Leaflitter Google Play build: the newest "play" version in the app's What's New
// (apps/reptile/www/whatsnew.json, apps/isopod/src/whatsnew.json), so it goes up with each release's notes, as Siphon's
// does. It was always "1.0", so after an update the What's New card never showed (a running 1.0 is never newer than a
// seen 1.0, and the 1.0.1 / 1.0.2 notes were "newer" than it) and the More footer said Version 1.0 (E1 #4).
//   node scripts/roomapp-version.js <corkbark|leaflitter>   → prints e.g. 1.0.2 ("1.0" when the file has no play entry)
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const FILES = { corkbark: "apps/reptile/www/whatsnew.json", leaflitter: "apps/isopod/src/whatsnew.json" };
const valid = (v) => typeof v === "string" && /^\d+(\.\d+){1,3}$/.test(v.trim());
const vnum = (v) => String(v).split(".").map((x) => parseInt(x, 10) || 0);
const vcmp = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
function playVersion(notes) {
  const list = Array.isArray(notes) ? notes : (notes && Array.isArray(notes.notes) ? notes.notes : []);
  let best = null;
  for (const n of list) { const v = n && (valid(n.play) ? n.play.trim() : valid(n.version) ? n.version.trim() : null); if (v && (!best || vcmp(v, best) > 0)) best = v; }
  return best || "1.0";
}
function forApp(app, root = ROOT) {
  const f = FILES[app]; if (!f) throw new Error(`no such app: ${app} (corkbark or leaflitter)`);
  return playVersion(JSON.parse(fs.readFileSync(path.join(root, f), "utf8")));
}
module.exports = { playVersion, forApp, FILES };
if (require.main === module) {
  try { process.stdout.write(forApp(process.argv[2]) + "\n"); } catch (e) { console.error(e.message); process.exit(1); }
}
