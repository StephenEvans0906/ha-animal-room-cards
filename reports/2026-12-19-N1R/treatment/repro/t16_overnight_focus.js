// N1R: dashboard (wall tablet): a popup left open overnight with the focus in its empty Note box. The midnight redraw
// waits for the focus to leave a box, so in the morning the page shows yesterday; typing a note and tapping Log then
// saves it on yesterday's date (the date box still says yesterday). Also: a WC logged that way.
// Run: TZ=America/Phoenix node t16_overnight_focus.js
const H = require("./h.js");
const { check, J } = H;
const push = async (h, n = 3) => { for (let i = 0; i < n; i++) { h.card.hass = { ...h.hass }; await H.tick(20); } };
const phx = (d, hh, mm) => Date.parse(`${d}T00:00:00Z`) + (hh + 7) * 3600e3 + mm * 60e3;
(async () => {
  H.setNow(phx("2026-12-19", 22, 0));
  const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", "2026-12-18", { id: "c1", what: "Paraguard", days: 3 })] });
  await h.open("Alpha"); h.set("ev", "note", "change"); await H.tick(); h.$("fnote").focus();
  H.setNow(phx("2026-12-20", 7, 30)); await push(h, 30);
  const box = h.txt(h.R.querySelector(".treat"));
  check("7:30 AM, focus still in the Note box: Treatment box shows today's Day 3 Of 3", box.includes("Day 3 Of 3"), box);
  check("7:30 AM: the date box shows today", h.$("fdate").value === "2026-12-20", h.$("fdate").value);
  const n = h.$("fnote"); n.value = "Lights on, all fish fine"; n.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  h.$("logbtn").click(); await H.tick(300);
  const e = h.logs().find((x) => x.type === "note");
  check("the note typed at 7:30 AM Dec 20 is dated Dec 20", e && e.date === "2026-12-20", `${J(e && { date: e.date, note: e.note })} · ${h.last()}`);
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
