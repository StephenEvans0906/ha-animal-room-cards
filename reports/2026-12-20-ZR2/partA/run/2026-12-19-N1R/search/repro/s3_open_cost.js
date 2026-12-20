// Opening a log entry from Search renders EVERY entry of its tank (recentN = t.logs.length). Normal open renders 12.
const { boot, rec, lg, tick, J } = require("./harness");
(async () => {
  const res = [];
  for (const N of [100, 500, 1000, 3000]) {
    const tanks = [rec("Busy", { id: "tb", name: "Busy", group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 10 }] })];
    const log = []; for (let j = 0; j < N; j++) log.push(lg(`e${j}`, "tb", j % 2 ? "feed" : "note", Math.floor(j / 3) + 1, { what: j % 2 ? "pellets" : "", note: `entry ${j}`, ms: j }));
    const h = await boot({ tanks, log });
    let t0 = Date.now(); await h.open("Busy"); const normal = Date.now() - t0;
    const normalRows = h.R.querySelectorAll("#ov [data-le], #ov .le, #ov .lrow").length;
    h.$("close").click(); await tick();
    await h.search(`entry ${N - 1}`); // the newest entry
    const el = h.$("sres").querySelector("[data-sle]");
    t0 = Date.now(); el.click(); const fromSearch = Date.now() - t0;
    const kb = Math.round(h.$("ov").innerHTML.length / 1024);
    t0 = Date.now(); h.$("lecancel").click(); const after = Date.now() - t0;
    const more = h.$("recentmore") ? "Show More shown" : "no Show More (all rendered)";
    res.push({ entries: N, normalOpenMs: normal, openFromSearchMs: fromSearch, popupKB: kb, cancelEditorMs: after, more });
    h.card.remove();
  }
  console.log(J(res, null, 1));
  require("fs").writeFileSync(__dirname + "/out/s3_open_cost.json", J(res, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
