// E15 (Rule 0 for sip-restore-samples.js): Leaflitter with its sample colonies, restoring a real backup: does the Restore
// sheet's new "would be lost" line count the samples? REPO=<checkout> node leaf-restore-samples.js
const B = require("./e15-boot"), { tick } = B;
const J = JSON.stringify;
(async () => {
  const h = await B.BOOT.leaflitter({});
  const A = h.w.IsoApp, l = A.store.lists;
  const rec = (summary, d) => ({ uid: "u-" + summary, summary, status: "needs_action", description: J(d) });
  const doc = { format: "isopod-backup", v: 1, lists: { bins: [rec("Rubber Ducky", { id: "rd1", count: 10 })], log: [], supplies: [], deleted: [], notes: [] } };
  A.restore(J(doc)); await tick(300);
  const sh = [...h.w.document.querySelectorAll("#sheet, .sheet, #sheetbody, [role=dialog]")].map((e) => e.textContent).join(" ").replace(/\s+/g, " ").trim();
  console.log(`${B.REPO}\nphone before: ${J(l.tanks.map((x) => x.summary))}, ${l.log.length} log entries\nsheet: ${sh.slice(0, 500)}`);
  process.exit(0);
})();
