// Dashboard (wall tablet left open): the fish card never redraws when the date changes, so after midnight the
// Treatment box still says "✅ Dosed Today" and the header doesn't count the new day's dose.
// Run: TZ=America/Phoenix node t2_dash_midnight.js  (the dashboard works in Phoenix time whatever TZ is)
const H = require("./h.js");
const { check, J } = H;
(async () => {
  // 23:58 Phoenix on Dec 31 = 06:58 UTC Jan 1
  H.setNow(Date.UTC(2027, 0, 1, 6, 58));
  const T = "2026-12-31";
  const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", "2026-12-30", { id: "c1", what: "Paraguard", days: 3 })] });
  await h.open("Alpha");
  h.R.querySelector("[data-tdose]").click(); await H.tick(200);
  const dose = h.logs().find((x) => x.type === "dose");
  check("dose logged on the dashboard dated Dec 31 (Phoenix)", dose && dose.date === T, J(dose) + " " + h.last());
  check("box: ✅ Dosed Today", h.txt(h.R.querySelector(".treat")).includes("✅ Dosed Today"));
  // 00:05 Phoenix Jan 1. Home Assistant hands the card a new hass object many times a minute.
  H.setNow(Date.UTC(2027, 0, 1, 7, 5));
  for (let i = 0; i < 3; i++) { h.card.hass = { ...h.hass }; await H.tick(20); }
  const box = h.txt(h.R.querySelector(".treat"));
  check("after midnight the box shows Day 3 Of 3 and a Dosed Today button", box.includes("Day 3 Of 3") && !!h.R.querySelector("[data-tdose]"), "box: " + box);
  await h.close();
  // main page left open (no popup) across midnight
  H.setNow(Date.UTC(2027, 0, 1, 6, 59)); h.render(); await H.tick();
  const tileBefore = h.txt(h.tile("Alpha"));
  H.setNow(Date.UTC(2027, 0, 1, 7, 5));
  for (let i = 0; i < 3; i++) { h.card.hass = { ...h.hass }; await H.tick(20); }
  check("main page left open: tile moves to Day 3 Of 3 after midnight", h.txt(h.tile("Alpha")).includes("Day 3 Of 3"), "before: " + tileBefore + " | after: " + h.txt(h.tile("Alpha")));
  const big = h.txt(h.R.querySelector(".big")) + " | " + h.txt(h.tile("Alpha"));
  check("after midnight header counts 1 Treatment Due", /1 Treatment Due/.test(h.txt(h.R)), big);
  // what any redraw shows (e.g. after an unrelated save)
  h.render(); await H.tick();
  check("a redraw does show it (model is right; only the redraw is missing)", /1 Treatment Due/.test(h.txt(h.R)) && h.txt(h.tile("Alpha")).includes("Day 3 Of 3"), h.txt(h.tile("Alpha")));
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
