// Treatment odds and ends: a Dose of the medicine logged another way (Log form / voice) doesn't count for the course;
// Undo of Dosed Today; a double tap; End Course on the last day; the End Course toast; deleting the End Course note.
// Run: TZ=America/Phoenix node t8_treat_misc.js   (BOOT=dash for the dashboard)
const H = require("./h.js");
const { check, J } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
(async () => {
  if (dash) H.setNow(Date.UTC(2026, 11, 19, 19, 0)); else H.setNow(H.localMs("2026-12-19T12:00:00"));
  const T = dash ? "2026-12-19" : H.localToday();
  const h = await boot({ tanks: [H.tk("alpha"), H.tk("beta")], log: [
    H.lg("alpha", "treat", H.addD(T, -1), { id: "c1", what: "Paraguard", days: 5 }),
    H.lg("beta", "treat", H.addD(T, -2), { id: "c2", what: "Metroplex", days: 3 }),
    // voice: "dosed paraguard in alpha" (script.fish_log, no course id)
    H.lg("alpha", "dose", T, { what: "Paraguard", source: "ha" }),
  ] });
  check("a Paraguard dose logged today another way (voice / Log form) counts as today's course dose", !h.card.dueSchedule(3).some((x) => x.date === T), J(h.card.dueSchedule(3)));
  await h.open("Alpha");
  check("…and the box shows ✅ Dosed Today (no second dose offered)", !h.R.querySelector("[data-tdose]"), h.txt(h.R.querySelector(".treat")));
  // take the voice dose out so the rest runs as before
  { const u = h.lists().log.find((x) => H.P(x.description).source === "ha" && H.P(x.description).type === "dose"); if (u) { h.lists().log.splice(h.lists().log.indexOf(u), 1); if (h.st) { await h.st.saveList("log"); h.local.notify(); } else { h.card.hass = { ...h.card._hass }; } await H.tick(100); } }
  // double tap Dosed Today
  const b = h.R.querySelector("[data-tdose]"); b.click(); b.click(); await H.tick(250);
  const doses = h.logs().filter((x) => x.treat === "c1");
  check("double tap logs one dose", doses.length === 1, doses.length);
  const t = h.toasts.filter((x) => x.action).pop();
  await t.action.action(); await H.tick(250);
  check("Undo of Dosed Today: course due again", h.logs().filter((x) => x.treat === "c1").length === 0 && !!h.R.querySelector("[data-tdose]") && h.card.dueSchedule(1).length === 1, h.last());
  await h.close(); await h.open("Beta");
  check("Beta last day: Day 3 Of 3", h.txt(h.R.querySelector(".treat")).includes("Day 3 Of 3"));
  h.R.querySelector("[data-tend]").click(); await H.tick(250);
  const end = h.logs().find((x) => x.treatEnd === "c2");
  check("End Course toast names the course", /Metroplex/.test(h.last()), h.last());
  check("End Course on the last day of a course is not 'Early'", end && !/Early/.test(end.note), end && end.note);
  // delete the End Course note: the course comes back
  const uid = h.lists().log.find((x) => H.P(x.description).treatEnd === "c2").uid;
  const del = () => [...h.R.querySelectorAll("[data-del]")].find((x) => x.dataset.del === uid);
  del().click(); await H.tick(600); del().click(); await H.tick(300);
  check("deleting the End Course note brings the course back", h.txt(h.R.querySelector(".treat")).includes("Metroplex"), h.last());
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
