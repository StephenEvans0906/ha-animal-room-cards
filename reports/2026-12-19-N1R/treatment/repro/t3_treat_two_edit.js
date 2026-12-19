// Two courses at once on one tank; editing and deleting the Treatment entry afterwards; End Course + Undo;
// reminders (dueSchedule) when due, when done, after End Course. Counts must not change.
// Run: TZ=America/Phoenix node t3_treat_two_edit.js   (also with BOOT=dash for the dashboard)
const H = require("./h.js");
const { check, J } = H;
const boot = process.env.BOOT === "dash" ? H.bootDash : H.bootApp;
(async () => {
  if (process.env.BOOT === "dash") H.setNow(Date.UTC(2026, 11, 19, 19, 0)); else H.setNow(H.localMs("2026-12-19T12:00:00"));
  const T = process.env.BOOT === "dash" ? "2026-12-19" : H.localToday();
  const h = await boot({ tanks: [H.tk("alpha", { livestock: [{ name: "Neon", count: 10 }, { name: "Otto", count: 3 }] })], log: [
    H.lg("alpha", "treat", H.addD(T, -2), { id: "c1", what: "Paraguard", days: 5, amount: 5, unit: "mL" }),
    H.lg("alpha", "treat", H.addD(T, -1), { id: "c2", what: "Ich-X", days: 3 }),
  ] });
  const ds = () => h.card.dueSchedule(7);
  check("two courses: both badges", h.txt(h.tile("Alpha")).includes("💊 Paraguard Day 3 Of 5") && h.txt(h.tile("Alpha")).includes("💊 Ich-X Day 2 Of 3"), h.txt(h.tile("Alpha")));
  check("two courses: header 2 Treatments Due", /2 Treatments Due/.test(h.txt(h.R)));
  check("two courses: dueSchedule", J(ds()) === J([{ date: T, text: "2 Treatments Due" }, { date: H.addD(T, 1), text: "2 Treatments Due" }, { date: H.addD(T, 2), text: "1 Treatment Due" }]), J(ds()));
  await h.open("Alpha");
  const btns = [...h.R.querySelectorAll("[data-tdose]")];
  check("two Dosed Today buttons", btns.length === 2, btns.length);
  btns.find((b) => b.dataset.tdose === "c2").click(); await H.tick(200);
  check("Ich-X dosed toast", h.last().startsWith("✅") && h.last().includes("Ich-X"), h.last());
  let box = h.txt(h.R.querySelector(".treat"));
  check("only Ich-X shows ✅ Dosed Today, Paraguard still has its button", (box.match(/✅ Dosed Today/g) || []).length === 1 && [...h.R.querySelectorAll("[data-tdose]")].map((b) => b.dataset.tdose).join() === "c1", box);
  check("dueSchedule today: 1 Treatment Due", ds()[0].date === T && ds()[0].text === "1 Treatment Due", J(ds()));
  // End Course on Paraguard
  h.R.querySelector('[data-tend="c1"]').click(); await H.tick(200);
  const endT = h.toasts[h.toasts.length - 1];
  check("End Course toasts with Undo", endT.message.startsWith("✅") && endT.action && endT.action.text === "Undo", endT.message);
  check("after End Course: Paraguard gone from dueSchedule", J(ds().map((x) => x.text)) === J(["1 Treatment Due"]) && ds()[0].date === H.addD(T, 1), J(ds()));
  // Undo the End Course: the course is back
  await endT.action.action(); await H.tick(200);
  check("Undo End Course: Paraguard runs again", ds()[0].date === T && ds()[0].text === "1 Treatment Due" && ds().length === 3, J(ds()) + " " + h.last());
  // ---- edit the Treatment entry: 5 days -> 3 days (it started 2 days ago, so today is its last day) ----
  const uidOf = (id) => h.lists().log.find((x) => H.P(x.description).id === id).uid;
  h.R.querySelector(`[data-editlog="${uidOf("c1")}"]`).click(); await H.tick();
  check("editor has Days box with 5", h.$("le_days") && h.$("le_days").value === "5", h.$("le_days") && h.$("le_days").value);
  h.set("le_days", "3"); h.$("lesave").click(); await H.tick(200);
  check("edit days toasts", h.last().startsWith("✅ Saved"), h.last());
  check("course now Day 3 Of 3", h.txt(h.R.querySelector(".treat")).includes("Day 3 Of 3"), h.txt(h.R.querySelector(".treat")));
  // edit Days to 0: allowed? (the Log form refuses a course under 1 day)
  h.R.querySelector(`[data-editlog="${uidOf("c1")}"]`).click(); await H.tick();
  h.set("le_days", "0"); h.$("lesave").click(); await H.tick(200);
  const c1 = H.P(h.lists().log.find((x) => H.P(x.description).id === "c1").description);
  check("Edit Entry refuses Days 0 like the Log form (Enter The Course Length)", h.last().startsWith("⚠️") && c1.days === 3, `toast: ${h.last()} · days saved: ${c1.days}`);
  // put it back to 3 if it took 0
  if (c1.days !== 3) { h.R.querySelector(`[data-editlog="${uidOf("c1")}"]`).click(); await H.tick(); h.set("le_days", "3"); h.$("lesave").click(); await H.tick(200); }
  // rename the medicine: the dose already logged today stays tied to the course (by id)
  h.R.querySelector(`[data-editlog="${uidOf("c2")}"]`).click(); await H.tick();
  h.set("le_what", "Ich-X Plus"); h.$("lesave").click(); await H.tick(200);
  box = h.txt(h.R.querySelector(".treat"));
  check("renamed course keeps today's dose", box.includes("Ich-X Plus") && (box.match(/✅ Dosed Today/g) || []).length === 1, box);
  // change the Treatment entry's type to Note: the course stops
  h.R.querySelector(`[data-editlog="${uidOf("c2")}"]`).click(); await H.tick();
  h.set("le_type", "note", "change"); await H.tick();
  if (h.$("le_note")) h.set("le_note", "was a course");
  h.$("lesave").click(); await H.tick(200);
  check("type changed to Note: course gone", !h.txt(h.R.querySelector(".treat") || null).includes("Ich-X"), h.last());
  // delete the Paraguard Treatment entry: box gone, nothing due; its dose / note entries stay (orphans)
  const del = () => [...h.R.querySelectorAll("[data-del]")].find((b) => b.dataset.del === uidOf("c1"));
  del().click(); await H.tick(600); del().click(); await H.tick(300);
  check("delete Treatment entry toasts", /Deleted|Undone|✅|🗑/.test(h.last()), h.last());
  check("deleted: no Treatment box, nothing due", !h.R.querySelector(".treat") && ds().length === 0, J(ds()));
  check("counts untouched", J(h.tankRec("Alpha").livestock.map((x) => x.count)) === J([10, 3]), J(h.tankRec("Alpha").livestock));
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
