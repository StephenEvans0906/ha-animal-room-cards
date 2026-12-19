// N1R: Edit Entry: a Dose entry changed into a Treatment. The editor has no Days box for it (fields follow the saved
// type), so no Days can be given. Is it refused, or saved as a Treatment with no Days (a course that never shows)?
// Run: TZ=America/Phoenix BOOT=app node t15_dose_to_treat.js   (BOOT=dash)
const H = require("./h.js");
const { check, J } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
(async () => {
  if (dash) H.setNow(Date.UTC(2026, 11, 19, 19, 0)); else H.setNow(H.localMs("2026-12-19T12:00:00"));
  const T = dash ? "2026-12-19" : H.localToday();
  const h = await boot({ tanks: [H.tk("main")], log: [H.lg("main", "dose", T, { what: "Paraguard", amount: 5, unit: "mL" })] });
  await h.open("Main");
  [...h.R.querySelectorAll("[data-editlog]")].pop().click(); await H.tick();
  h.set("le_type", "treat", "change"); await H.tick(100);
  const ids = [...h.R.querySelectorAll("[id^=le_]")].map((x) => x.id);
  check("after picking Treatment the editor offers a Days box", ids.includes("le_days"), ids.join(","));
  h.$("lesave").click(); await H.tick(300);
  const d = h.logs()[0];
  const shown = h.txt(h.R.querySelector(".treat"));
  check("Dose -> Treatment with no Days: refused, not saved as a course that never shows", h.last().startsWith("⚠️") || (d.type === "treat" ? +d.days >= 1 : true), `toast: ${h.last()} · stored ${J({ type: d.type, what: d.what, days: d.days })} · box: "${shown}" · tile: ${h.txt(h.tile("Main"))}`);
  // the same through a Note with a What (a Note has no What box, so this one is refused: compare)
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
