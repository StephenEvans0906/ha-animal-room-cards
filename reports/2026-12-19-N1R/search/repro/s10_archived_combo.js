// The combined tank archived while its treatment course is running: reminders and header counts.
const { tick } = require("./harness");
const { combo } = require("./s4_combo_dump");
(async () => {
  const h = await combo();
  console.log("before archive: dueSchedule(3):", JSON.stringify(h.card.dueSchedule(3).map((x) => x.text)));
  console.log("  header:", (h.R.querySelector(".big") || {}).textContent);
  await h.open("Combo"); h.w.confirm = () => true;
  h.$("archbtn").click(); await tick(); h.$("archbtn").click(); await tick(200);
  console.log("archive toast:", h.last());
  console.log("after archive: dueSchedule(3):", JSON.stringify(h.card.dueSchedule(3).map((x) => x.text)));
  console.log("  header:", (h.R.querySelector(".big") || {}).textContent);
  // the archived tank's popup still renders everything
  const b = [...h.R.querySelectorAll("[data-open]")].find((x) => x.dataset.open === "u-tc"); b.click(); await tick();
  const t = h.$("ov").textContent.replace(/\s+/g, " ");
  console.log("archived popup has Treatment box:", t.includes("Dosed Today"), "| Tank Map:", t.includes("Tank Map"), "| quarantine line:", t.includes("Clear On"), "| banner:", !!h.R.querySelector('[data-thumb="tank:tc"] img'));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
