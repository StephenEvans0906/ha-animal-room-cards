// E15 (E4 #14's Rule 0 fix in Siphon): a new phone that tried Try Sample Tanks, then restores the keeper's real backup.
// Does the preview say the samples "would be lost"? Corkbark and Leaflitter leave samples out of that line.
// REPO=<checkout> node sip-restore-samples.js
const B = require("./e15-boot"), { tick } = B;
const J = JSON.stringify;
(async () => {
  const h = await B.BOOT.siphon({ samples: false });
  h.w.document.dispatchEvent(new h.w.CustomEvent("siphon-samples")); await tick(2500);
  const $ = (id) => h.w.document.getElementById(id);
  const tanks = JSON.parse(h.files["fishroom/tanks.json"]).map((x) => x.summary), nlog = JSON.parse(h.files["fishroom/log.json"]).length;
  const rec = (summary, d) => ({ summary, status: "needs_action", description: J(d) });
  const bk = J({ format: "fish-room-backup", version: 1, lists: { tanks: [rec("My Reef", { id: "r1", name: "My Reef", group: "Fish" })], log: [rec("Fed", { id: "e1", tankId: "r1", type: "feed", date: "2026-12-01" })], supplies: [], deleted: [] } });
  $("pasteopen").click(); $("pastetext").value = bk; $("pastego").click(); await tick(150);
  console.log(`${B.REPO}\nphone before: ${J(tanks)}, ${nlog} log entries (all samples)\npreview: ${$("p_detail").textContent.replace(/\s+/g, " ").trim()}`);
  process.exit(0);
})();
