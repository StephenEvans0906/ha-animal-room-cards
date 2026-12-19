// N1R: "any dose of the course's medicine counts" (decision: same name, case-insensitive, that tank, a course day).
// Case, plural, extra spaces/punctuation, partial names, a brand prefix, two courses with similar names, two courses of
// the same medicine, other tank, before start / after end, a dose on a day with no course, editing a dose's What.
// Run: TZ=America/Phoenix BOOT=app node t12_dose_match.js   (BOOT=dash)
const H = require("./h.js"), X = require("./hx.js");
const { check, J } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
(async () => {
  if (dash) H.setNow(Date.UTC(2026, 11, 19, 19, 0)); else H.setNow(H.localMs("2026-12-19T12:00:00"));
  const T = dash ? "2026-12-19" : H.localToday(), D = (k) => H.addD(T, k);
  const course = (tid, id, what, start = D(-1), days = 5) => H.lg(tid, "treat", start, { id, what, days });
  const dose = (tid, what, date = T, x = {}) => H.lg(tid, "dose", date, { what, source: "ha", ...x });
  const tanks = ["lc", "uc", "pl", "sp", "part", "brand", "sim", "same", "other", "edge", "blank", "abbr"].map((id) => H.tk(id));
  const h = await boot({ tanks, log: [
    course("lc", "c-lc", "Paraguard"), dose("lc", "paraguard"),
    course("uc", "c-uc", "Paraguard"), dose("uc", "PARAGUARD"),
    course("pl", "c-pl", "Paraguard"), dose("pl", "Paraguards"),
    course("sp", "c-sp", "Para Guard"), dose("sp", "para-guard"),
    course("part", "c-part", "Paraguard"), dose("part", "para"),
    course("brand", "c-brand", "Seachem Kanaplex"), dose("brand", "Kanaplex"),
    course("sim", "c-k", "Kanaplex"), course("sim", "c-kp", "Kanaplex Plus"), dose("sim", "Kanaplex Plus"),
    course("same", "c-s1", "Metroplex", D(-3), 7), course("same", "c-s2", "Metroplex", D(-1), 3), dose("same", "Metroplex", T, { treat: "c-s1" }),
    course("other", "c-o", "Paraguard"), dose("lc", "Paraguard", D(-1)), // a dose on another tank (lc) doesn't reach 'other'
    course("edge", "c-e", "Paraguard", D(-2), 2), dose("edge", "Paraguard", D(-3)), dose("edge", "Paraguard", T),
    course("blank", "c-b", ""), dose("blank", ""), dose("blank", "Treatment"),
    course("abbr", "c-a", "API General Cure"), dose("abbr", "general cure"),
  ] });
  const tm = (n) => X.tankM(h, n[0].toUpperCase() + n.slice(1));
  const dt = (n, id) => { const t = tm(n).treats.find((x) => x.id === id); return t ? [...t.dosedOn] : null; };
  check("lowercase 'paraguard' counts", dt("lc", "c-lc").includes(T), J(dt("lc", "c-lc")));
  check("UPPERCASE counts", dt("uc", "c-uc").includes(T), J(dt("uc", "c-uc")));
  check("plural 'Paraguards' counts (nameKey drops plurals)", dt("pl", "c-pl").includes(T), J(dt("pl", "c-pl")));
  check("'para-guard' vs course 'Para Guard' counts (punctuation)", dt("sp", "c-sp").includes(T), J(dt("sp", "c-sp")));
  check("partial 'para' does not count (decision: same name)", !dt("part", "c-part").includes(T), J(dt("part", "c-part")));
  check("'Kanaplex' vs course 'Seachem Kanaplex': does NOT count (decision: same name) [note]", !dt("brand", "c-brand").includes(T), J(dt("brand", "c-brand")));
  check("two courses Kanaplex + Kanaplex Plus: a 'Kanaplex Plus' dose counts only for Plus", dt("sim", "c-kp").includes(T) && !dt("sim", "c-k").includes(T), J({ k: dt("sim", "c-k"), kp: dt("sim", "c-kp") }));
  check("two overlapping courses of the same medicine: one dose (tagged for course 1) covers both", dt("same", "c-s1").includes(T) && dt("same", "c-s2").includes(T), J({ s1: dt("same", "c-s1"), s2: dt("same", "c-s2") }));
  check("dose on another tank doesn't count", !dt("other", "c-o").includes(D(-1)), J(dt("other", "c-o")));
  check("dose the day before the course start doesn't count; dose after the end doesn't count", J(dt("edge", "c-e")) === "[]", J(dt("edge", "c-e")));
  check("course with no medicine name: an empty / 'Treatment' dose doesn't count", J(dt("blank", "c-b")) === "[]", J(dt("blank", "c-b")));
  check("'general cure' vs course 'API General Cure': does NOT count [note]", !dt("abbr", "c-a").includes(T), J(dt("abbr", "c-a")));
  // header / dueSchedule consistency: tanks whose medicine was dosed aren't due
  const due = h.card.dueSchedule(1)[0];
  const exp = ["part", "brand", "sim", "other", "blank", "abbr"].length; // not dosed today: part, brand, sim(Kanaplex), other, blank, abbr ... and edge (no course today: ended)
  check(`dueSchedule today: ${exp} Treatments Due`, due && due.text.includes(`${exp} Treatments Due`), J(due));
  // Edit Entry: rename a matching dose's What to something else -> the course is due again; rename back -> dosed
  await h.open("Lc");
  const uid = h.lists().log.find((x) => { const d = H.P(x.description); return d.tankId === "lc" && d.type === "dose" && d.date === T; }).uid;
  const ed = [...h.R.querySelectorAll("[data-editlog]")].find((x) => x.dataset.editlog === uid); ed.click(); await H.tick();
  h.set("le_what", "Prime"); h.$("lesave").click(); await H.tick(300);
  check("Edit Entry: the dose renamed to Prime -> course due again (Dosed Today offered)", !!h.R.querySelector("[data-tdose]") && !dt("lc", "c-lc").includes(T), `${h.last()} · ${J(dt("lc", "c-lc"))}`);
  // Log form Dose of the medicine: counts
  h.set("ev", "dose", "change"); await H.tick();
  if (h.$("f_what_sel")) { const o = [...h.$("f_what_sel").options].map((x) => x.value); h.set("f_what_sel", o.includes("") ? "" : o[o.length - 1], "change"); await H.tick(); }
  if (h.$("f_what")) h.set("f_what", "Paraguard");
  if (h.$("f_amount")) h.set("f_amount", "5");
  h.$("logbtn").click(); await H.tick(300);
  check("Log form Dose 'Paraguard' -> box shows ✅ Dosed Today", !h.R.querySelector("[data-tdose]") && dt("lc", "c-lc").includes(T), `${h.last()} · ${h.txt(h.R.querySelector(".treat"))}`);
  check("counts never changed", h.lists().tanks.every((x) => J(H.P(x.description).livestock) === J([{ name: "Neon", count: 10 }])), J(h.lists().tanks.map((x) => H.P(x.description).livestock)));
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
