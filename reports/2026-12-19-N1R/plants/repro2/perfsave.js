// N1R: Edit Tank Save with 2,000 plants, profiled (node --cpu-prof), to see what got slower since N1
const L = require("./lib.js");
(async () => {
  const note = Array.from({ length: 2000 }, (_, i) => `Plant ${i}`).join(", ");
  const h = await L.boot({ tanks: [L.rec("T", { id: "t", name: "T", group: "Fish", plants: note })] });
  await h.open("T"); await h.click(h.$("editbtn")); await h.click(h.$("pl_use"));
  const t0 = Date.now(); await h.save(); console.log(`save ${Date.now() - t0} ms ${h.last()}`);
  process.exit(0);
})();
