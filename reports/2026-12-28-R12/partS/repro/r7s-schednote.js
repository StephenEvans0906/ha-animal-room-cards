// R7 part S: R6 N12 re-check. Edit Tank on a tank whose schedules are saved as "10,5" and "-7": the note under each box.
// Run: REPO=<checkout> node repro/r7s-schednote.js
const path = require("path"); const REPO = process.env.REPO || "/root/w/r12wS";
const { rig, tank, J } = require(path.join(REPO, "test/r6s-rig.js"));
(async () => { const { h, c } = await rig({ "fishroom/tanks.json": J([tank("u-s3", "Sched Comma", { wcDays: "10,5", testDays: "-7" })]) });
  Object.assign(c()._state, { open: "u-s3", editing: "u-s3" }); await h.render();
  console.log(h.RA("*").map((e) => e.children.length ? "" : h.sq(e.textContent)).filter((x) => /Saved Before/.test(x)).join("\n")); process.exit(0); })();
