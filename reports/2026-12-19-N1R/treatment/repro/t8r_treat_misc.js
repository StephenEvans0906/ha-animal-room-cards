// N1R version of t8 (checks corrected): the voice / Log-form dose of the course's medicine counts (decision), double tap,
// Undo, End Course on the last day ("Finished X", toast "Course Ended"), deleting the End Course note.
// Run: TZ=America/Phoenix BOOT=app node t8r_treat_misc.js   (BOOT=dash for the dashboard)
const H = require("./h.js"), X = require("./hx.js");
const { check, J } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
(async () => {
  if (dash) H.setNow(Date.UTC(2026, 11, 19, 19, 0)); else H.setNow(H.localMs("2026-12-19T12:00:00"));
  const T = dash ? "2026-12-19" : H.localToday();
  const h = await boot({ tanks: [H.tk("alpha"), H.tk("beta")], log: [
    H.lg("alpha", "treat", H.addD(T, -1), { id: "c1", what: "Paraguard", days: 5 }),
    H.lg("beta", "treat", H.addD(T, -2), { id: "c2", what: "Metroplex", days: 3 }),
    H.lg("alpha", "dose", T, { what: "paraguard", source: "ha" }), // voice: "dosed paraguard in alpha"
  ] });
  const a = X.tankM(h, "Alpha");
  check("voice dose of the medicine counts for Alpha's course today", a.treats[0].dosedOn.has(T) && a.treatRun[0].dosedToday, J([...a.treats[0].dosedOn]));
  const ds = h.card.dueSchedule(3);
  check("dueSchedule today counts only Beta's course (1 Treatment Due)", ds.find((x) => x.date === T)?.text === "1 Treatment Due", J(ds));
  await h.open("Alpha");
  check("…and the box shows ✅ Dosed Today (no second dose offered)", !h.R.querySelector("[data-tdose]"), h.txt(h.R.querySelector(".treat")));
  await X.dropLog(h, (d) => d.source === "ha" && d.type === "dose");
  check("voice dose deleted: Dosed Today button back", !!h.R.querySelector("[data-tdose]"), h.txt(h.R.querySelector(".treat")));
  const b = h.R.querySelector("[data-tdose]"); b.click(); b.click(); await H.tick(250);
  const doses = h.logs().filter((x) => x.treat === "c1");
  check("double tap logs one dose", doses.length === 1, doses.length);
  const t = h.toasts.filter((x) => x.action).pop();
  await t.action.action(); await H.tick(250);
  check("Undo of Dosed Today: course due again", h.logs().filter((x) => x.treat === "c1").length === 0 && !!h.R.querySelector("[data-tdose]"), h.last());
  await h.close(); await h.open("Beta");
  check("Beta last day: Day 3 Of 3", h.txt(h.R.querySelector(".treat")).includes("Day 3 Of 3"));
  h.R.querySelector("[data-tend]").click(); await H.tick(250);
  const end = h.logs().find((x) => x.treatEnd === "c2");
  check("End Course toast reads 'Course Ended' (decision)", /Course Ended/.test(h.last()), h.last());
  check("End Course on the last day: note 'Finished Metroplex' (decision)", end && end.note === "Finished Metroplex", end && end.note);
  const uid = h.lists().log.find((x) => H.P(x.description).treatEnd === "c2").uid;
  const del = () => [...h.R.querySelectorAll("[data-del]")].find((x) => x.dataset.del === uid);
  del().click(); await H.tick(600); del().click(); await H.tick(300);
  check("deleting the End Course note brings the course back", h.txt(h.R.querySelector(".treat")).includes("Metroplex"), h.last());
  // early end on Alpha (Day 2 Of 5)
  await h.close(); await h.open("Alpha");
  h.R.querySelector("[data-tend]").click(); await H.tick(250);
  const e2 = h.logs().find((x) => x.treatEnd === "c1");
  check("End Course before the last day: 'Ended Paraguard Early'", e2 && e2.note === "Ended Paraguard Early", e2 && e2.note);
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
