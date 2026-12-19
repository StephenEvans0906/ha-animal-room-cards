// Edit Tank with the review showing, but neither Use These nor Start Empty tapped: saving another change must not save a plant list.
const L = require("./lib.js");
const { J, rec, boot } = L;
(async () => {
  const h = await boot({ tanks: [rec("T", { id: "t", name: "T", group: "Fish", plants: "Back: Rotala, Ludwigia", wcDays: 7 })] });
  await h.open("T"); await h.click(h.$("editbtn"));
  const shown = !!h.q(".plreview");
  h.set("ed_wcDays", "10"); await h.save();
  const t = h.tankRaw("T");
  console.log(`review shown: ${shown}; save: ${h.last()}; wcDays=${t.wcDays}; plants2=${J(t.plants2)}`);
  console.log(t.plants2 === undefined && t.wcDays === 10 ? "OK other change saved, no plant list written" : "FAIL");
  await h.open("T"); console.log(`offer still there: ${!!h.$("plreview")}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
