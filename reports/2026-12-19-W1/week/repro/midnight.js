// App left open over midnight (no resume): does the Treatment box, the quarantine badge and the header move to the new day?
// Waits ~62 s for the app's own once-a-minute day check. Run: REPO=<checkout> node midnight.js
const H = require("./h.js");
const { set, setEl, click, clickSel, openTank, closeAll, T, tick, setNow } = H;
(async () => {
  setNow("2026-12-19T08:00");
  const h = await H.boot({});
  click(h, "firsttank"); await tick(); set(h, "ed_name", "QT 10"); click(h, "wcq0"); await tick();
  const q = h.$("ed_quarantine"); q.checked = true; q.dispatchEvent(new h.w.Event("change", { bubbles: true }));
  set(h, "ed_qDays", "5"); clickSel(h, '[data-addrow="ls"]'); await tick(); const r = h.R().querySelector("#rows_ls .erow"); setEl(h, r.querySelector(".r-name"), "Guppy"); setEl(h, r.querySelector(".r-count"), "4");
  click(h, "edsave"); await tick(500);
  await openTank(h, "QT 10"); clickSel(h, "[data-treat]"); await tick(); set(h, "f_what", "Paraguard"); set(h, "f_days", "3"); click(h, "logbtn"); await tick(300); clickSel(h, "[data-tdose]"); await tick(300);
  setNow("2026-12-19T23:59");
  const show = (tag) => console.log(`${tag}: treat "${T(h.R().querySelector(".modal .treat"))}" · rows "${(T(h.R().querySelector(".modal")).match(/Guppy.*?(?=Counts)/) || [""])[0]}" · date box ${h.$("fdate") && h.$("fdate").value}`);
  show("23:59 popup open");
  setNow("2026-12-20T00:00:30");
  await tick(62000);
  show("00:01 popup still open");
  await closeAll(h);
  console.log("tile:", T(h.R().querySelector(".tile")), "· header:", T(h.R().querySelector(".head .big")));
  process.exit(0);
})();
