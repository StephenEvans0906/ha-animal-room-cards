// Counts must not change: a Treatment / Dosed Today / End Course whose medicine name is the same as a livestock row,
// logged, edited to another date, and deleted, on a tank with a live (log-counted) row.
// Run: TZ=America/Phoenix node t9_treat_counts.js   (BOOT=dash for the dashboard)
const H = require("./h.js");
const { check, J } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
(async () => {
  if (dash) H.setNow(Date.UTC(2026, 11, 19, 19, 0)); else H.setNow(H.localMs("2026-12-19T12:00:00"));
  const T = dash ? "2026-12-19" : H.localToday();
  const h = await boot({ tanks: [H.tk("alpha", { livestock: [{ name: "Neon", count: 12 }] })], log: [H.lg("alpha", "added", H.addD(T, -5), { what: "Neon", count: 2 })] });
  const cnt = () => h.tankRec("Alpha").livestock.map((x) => `${x.name}:${x.count}`).join(",");
  const c0 = cnt();
  await h.open("Alpha");
  h.R.querySelector("[data-treat]").click(); await H.tick();
  h.set("f_what", "Neon"); h.set("f_days", "4"); h.set("fdate", H.addD(T, -1)); h.$("logbtn").click(); await H.tick(250);
  check("Treatment named like a row logged", h.last().startsWith("✅"), h.last());
  h.R.querySelector("[data-tdose]").click(); await H.tick(250);
  const tid = h.logs().find((x) => x.type === "treat").id;
  const uid = h.lists().log.find((x) => H.P(x.description).id === tid).uid;
  h.R.querySelector(`[data-editlog="${uid}"]`).click(); await H.tick();
  h.set("le_date", H.addD(T, -3)); h.$("lesave").click(); await H.tick(250);
  check("edit date saved", h.last().startsWith("✅ Saved"), h.last());
  h.R.querySelector("[data-tend]").click(); await H.tick(250);
  const del = () => [...h.R.querySelectorAll("[data-del]")].find((x) => x.dataset.del === uid);
  del().click(); await H.tick(600); del().click(); await H.tick(300);
  check("counts unchanged through it all", cnt() === c0, `${c0} -> ${cnt()} · ${h.last()}`);
  check("no entry got a row id / fx", h.logs().filter((x) => ["treat", "dose", "note"].includes(x.type)).every((x) => !x.rid && !x.fx), J(h.logs()));
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
