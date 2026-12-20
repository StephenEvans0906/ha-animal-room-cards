// N1R: after opening a tank log result from Search (newest entry) and closing its editor, is "Show More" there, as on a normal open?
const { boot, rec, lg, tick, J } = require("./harness");
(async () => {
  const tanks = [rec("Busy", { id: "tb", name: "Busy", group: "Fish", livestock: [] })];
  const log = []; for (let j = 0; j < 100; j++) log.push(lg(`e${j}`, "tb", "note", Math.floor((100 - j) / 3) + 1, { note: `entry x${j}x`, ms: j }));
  const h = await boot({ tanks, log });
  await h.open("Busy"); const normal = { more: !!h.$("recentmore"), text: (h.$("ov").textContent.match(/Showing the newest \d+ of \d+/) || [""])[0] };
  h.$("close").click(); await tick();
  await h.search("x99x"); h.$("sres").querySelector("[data-sle]").click(); await tick();
  const fromSearch = { more: !!h.$("recentmore"), text: (h.$("ov").textContent.match(/Showing[^.]{0,40}/) || [""])[0] };
  h.$("lecancel").click(); await tick();
  const afterCancel = { more: !!h.$("recentmore"), text: (h.$("ov").textContent.match(/Showing[^.]{0,40}/) || [""])[0] };
  const r = { normal, fromSearch, afterCancel }; console.log(J(r));
  require("fs").writeFileSync(__dirname + "/out/s20_showmore.json", J(r, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
