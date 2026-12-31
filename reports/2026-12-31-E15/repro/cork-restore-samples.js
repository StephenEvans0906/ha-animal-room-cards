// E15 (Rule 0 for sip-restore-samples.js): Corkbark with its sample animals, restoring a real backup: does the Restore
// sheet's new "would be lost" line count the samples' log entries? REPO=<checkout> node cork-restore-samples.js
const B = require("./e15-boot"), { tick } = B;
const J = JSON.stringify;
(async () => {
  const h = await B.BOOT.corkbark({}); // (sample animals loaded, as Try Sample Animals)
  const R = h.w.__reptile;
  const an = R.db.lists.animals.map((x) => x.summary), nl = R.db.lists.log.length;
  const S = h.w.ReptileStore || null;
  const rec = (summary, d) => ({ uid: "u-" + summary, summary, status: "needs_action", description: J(d) });
  const doc = { format: "reptile-room-backup", version: 1, lists: { animals: [rec("Rex", { id: "rex", name: "Rex", species: "Ball Python" })], log: [], freezer: [], supplies: [], deleted: [] }, settings: {} };
  // the backup's own format name, from a real backup of this phone
  let fmt = null; try { const m = h.w.document.documentElement.innerHTML; } catch (e) {}
  const src = require("fs").readFileSync(require("path").join(B.REPO, "apps/reptile/www/rstore.js"), "utf8"); const fm = src.match(/FORMAT = "([^"]+)"/); if (fm) doc.format = fm[1];
  const vm = src.match(/VERSION = (\d+)/); if (vm) doc.version = +vm[1];
  R.importText(J(doc)); await tick(300);
  const sh = (h.w.document.getElementById("sheethost") || {}).textContent || "";
  console.log(`${B.REPO}\nphone before: ${J(an)}, ${nl} log entries\nsheet: ${sh.replace(/\s+/g, " ").trim().slice(0, 600)}`);
  process.exit(0);
})();
