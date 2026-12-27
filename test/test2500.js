// Backup (test2500, D1 #1): a Health case's photos (key entry:<log entry id>) are kept by Restore, as every other photo is.
// parseBackup (Phone Data's Restore, Cloud Backup and Restore Automatic Backup all read files through it) used to pass on
// only tank:, row: and plant: photos, so a case's photos were in the file but never came back. Bad keys still stay out.
const assert = require("assert");
const FishStore = require("../app/www/store.js");
const img = `data:image/jpeg;base64,${Buffer.from("JPEG:spots").toString("base64")}`;
const rec = (id, extra) => ({ summary: "Reef 40", status: "needs_action", description: JSON.stringify({ id, ...extra }) });
const doc = {
  format: "fish-room-backup", version: 1, exported: "2026-12-26T10:00:00Z",
  lists: { tanks: [rec("reef-40", { name: "Reef 40" })], log: [{ summary: "Health", status: "needs_action", description: JSON.stringify({ id: "app-17", tankId: "reef-40", type: "health", date: "2026-12-20" }) }], supplies: [], deleted: [] },
  photos: [
    { key: "entry:app-17", at: 1, data: img, cap: "Day 1" },
    { key: "tank:reef-40", at: 2, data: img },
    { key: "row:reef-40:r1", at: 3, data: img },
    { key: "plant:reef-40:p1", at: 4, data: img },
    { key: "entry:", at: 5, data: img },
    { key: "entry:a:b", at: 6, data: img },
    { key: "other:x", at: 7, data: img },
    { key: "entry:app-18", at: 8, data: "data:text/html;base64,AAAA" },
  ],
};
const p = FishStore.parseBackup(JSON.stringify(doc));
assert.ok(p.ok, p.error);
assert.deepStrictEqual(p.photos.map((x) => x.key), ["entry:app-17", "tank:reef-40", "row:reef-40:r1", "plant:reef-40:p1"]);
assert.deepStrictEqual(p.photos[0], { key: "entry:app-17", at: 1, data: img, cap: "Day 1" }, "the case's photo comes through whole");
console.log("test2500 ok");
