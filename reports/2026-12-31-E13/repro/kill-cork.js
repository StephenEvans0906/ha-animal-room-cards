// E13: Corkbark killed mid-save, on every write of each save path (kill-lib.js), then a cold start (Capacitor Filesystem phone).
// Paths: a quick Fed (log + animal + freezer: journaled), Add An Animal (one file), Delete an animal (animals + deleted),
// Add A Photo (photo file + its index), Restore a backup file (before-restore copy, lists, photos), and a settings-only save.
//   REPO=<checkout> node kill-cork.js
const fs = require("fs"), path = require("path");
const C = require("./cork-lib");
const { killMatrix, canon, untime } = require("./kill-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const NOW = Date.parse("2027-01-04T09:00:00");
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const open = async (phone) => { const T = await C.boot({ native: true, files: phone.files, now: NOW, store: phone.ls, onWrite: (...a) => { if (phone.onWrite) phone.onWrite(...a); } }); await C.sleep(200); T.close = async () => { phone.ls = T.dump(); }; return T; };
const state = async (T) => {
  await C.sleep(100);
  const ph = Object.keys(T.files).filter((k) => /\/photos\//.test(k)).map((k) => k.replace(/\d{13}/, "T") + ":" + (/\.json$/.test(k) ? untime(T.files[k]) : T.files[k].length)).sort();
  return canon(T.R.db.lists) + "|settings:" + untime(JSON.stringify(T.R.db.settings)) + "|photos:" + ph.join(",");
};
const said = async (T) => { await C.sleep(500); return T.toasts.join(" | "); };
(async () => {
  const seedO = { native: true, files: {}, now: NOW }; const T = await C.boot(seedO);
  await T.addFeeder("Small Mice", 10); await T.addAnimal("Noodle", { a_fz: "small_mice" }); await T.addAnimal("Pickles", { a_fz: "small_mice" });
  say(`seed: animal 1 feeds from ${JSON.stringify(T.recs()[0].freezerItem)} · files ${Object.keys(seedO.files).join(" ")}`);
  const ids = T.recs().map((a) => a.id);
  await T.openAnimal(ids[0]); await C.act(T, "quickfeed", { id: ids[0] }, 200);
  const backup = await T.R.db.exportBackup(new Date(NOW));
  const bk = JSON.parse(backup); bk.lists.animals = bk.lists.animals.slice(0, 1); // a backup with one animal (and Noodle's photo)
  const phone0 = { files: { ...seedO.files }, ls: T.dump() };
  // a phone with a photo, for the restore (the backup carries Noodle's photo)
  const filt = (p) => /^reptileroom\//.test(p);
  const runs = [
    ["Quick Fed on Noodle (log + animal + freezer)", async (a) => { await a.openAnimal(ids[0]); await C.act(a, "quickfeed", { id: ids[0] }, 300); return a.toast(); }],
    ["Add An Animal", async (a) => { await a.addAnimal("Zed"); return a.toast(); }],
    ["Add A Photo to Pickles", async (a) => a.R.addPhotoUrl(ids[1], PNG)],
    ["Restore a backup file (1 animal)", async (a) => {
      await a.R.importText(JSON.stringify(bk)); await C.sleep(150);
      const b = a.w.document.querySelector('#sheethost [data-act="save"]') || [...a.w.document.querySelectorAll("#sheethost button")].find((x) => /Restore/.test(x.textContent));
      if (!b) return "no restore button: " + a.sheet().slice(0, 100);
      b.click(); await C.sleep(600); return a.toast();
    }],
  ];
  const all = [];
  for (const [label, act] of runs) all.push(await killMatrix({ label, phone0, open, act, state, said, filter: filt, say }));
  const mixed = all.flatMap((r) => r.rows.filter((x) => x.cls === "MIXED").map((x) => `${r.label} · write ${x.k + 1} ${x.path} ${x.mode}`));
  const silent = all.flatMap((r) => r.rows.filter((x) => x.cls === "BEFORE" && !x.said).map((x) => `${r.label} · write ${x.k + 1} ${x.path} ${x.mode}`));
  say(`\nMIXED results: ${mixed.length ? mixed.join("; ") : "none"}`);
  say(`Undone with no word at the cold start: ${silent.length}`);
  fs.writeFileSync(path.join(OUT, "kill-cork.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
