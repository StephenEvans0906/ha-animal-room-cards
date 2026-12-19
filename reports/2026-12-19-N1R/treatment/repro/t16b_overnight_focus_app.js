// N1R: phone app version of t16: focus left in the empty Note box overnight, the app's newDay() at 7:30 AM.
// Run: TZ=America/Phoenix node t16b_overnight_focus_app.js
const H = require("./h.js");
const { check, J } = H;
(async () => {
  H.setNow(H.localMs("2026-12-19T22:00:00"));
  const h = await H.bootApp({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", "2026-12-18", { id: "c1", what: "Paraguard", days: 3 })] });
  await h.open("Alpha"); h.set("ev", "note", "change"); await H.tick(); h.$("fnote").focus();
  H.setNow(H.localMs("2026-12-20T07:30:00")); h.local.notify(); await H.tick(100);
  check("app 7:30 AM, focus in the Note box: box shows Day 3 Of 3", h.txt(h.R.querySelector(".treat")).includes("Day 3 Of 3"), h.txt(h.R.querySelector(".treat")));
  const n = h.$("fnote"); n.value = "Lights on"; n.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  h.$("logbtn").click(); await H.tick(300);
  const e = h.logs().find((x) => x.type === "note");
  check("app: the note is dated Dec 20", e && e.date === "2026-12-20", `${J(e && e.date)} · ${h.last()}`);
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
