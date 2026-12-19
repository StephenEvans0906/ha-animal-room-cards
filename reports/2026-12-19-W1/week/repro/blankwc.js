// A second tank saved with "Water Change Every (Days)" left blank (the hint says "Blank or 0: no reminders").
// Log a water change and look at the tile, then 31 days later. Run: REPO=<checkout> node blankwc.js
const H = require("./h.js");
const { set, click, clickSel, openTank, closeAll, T, tick, setNow, notif } = H;
(async () => {
  setNow("2026-12-19T08:00");
  const h = await H.boot({});
  click(h, "firsttank"); await tick(); set(h, "ed_name", "First"); click(h, "wcq0"); await tick(); click(h, "edsave"); await tick(400);
  click(h, "addtankbtn"); await tick();
  console.log("second tank form shows the 🔔/📋 question?", !!h.$("wcq7"), "· hint:", T([...h.R().querySelectorAll(".modal .muted.small")].find((x) => /Blank or 0/.test(x.textContent))));
  set(h, "ed_name", "Second"); click(h, "edsave"); await tick(400);
  const rec = JSON.parse(JSON.parse(h.files["fishroom/tanks.json"]).find((x) => x.summary === "Second").description);
  console.log("saved wcDays:", JSON.stringify(rec.wcDays));
  await openTank(h, "Second"); clickSel(h, '[data-wc="30"]'); await tick(400); await closeAll(h);
  console.log("tile after a WC:", T([...h.R().querySelectorAll(".tile")].find((t) => /Second/.test(t.textContent))));
  await openTank(h, "Second"); console.log("Tank Details:", (T(h.R().querySelector(".modal")).match(/Water Changes[^✏]*/) || [""])[0]); await closeAll(h);
  click(h, "dataopen", h.w.document); await tick(200); click(h, "remtoggle", h.w.document); await tick(800); click(h, "back", h.w.document);
  setNow("2027-01-18T09:01"); await h.resume();
  console.log("Jan 18 tile:", T([...h.R().querySelectorAll(".tile")].find((t) => /Second/.test(t.textContent))), "· header:", T(h.R().querySelector(".head .big")), "· shown:", notif.shown.map((x) => x.at + " " + x.body).join(" ; "));
  process.exit(0);
})();
