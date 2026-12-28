// D9 part S: Log For Several Tanks → Dose with an amount: is the amount kept? And Percent "75g" / "-5" / "1,5".
// Run: REPO=<checkout> node repro/d9s-several-dose.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { boot, seed } = require(path.join(REPO, "test/app-boot.js"));
(async () => {
  const run = async (kind, box, val) => {
    const h = await boot(); await seed(h); const { R, card } = h;
    await h.tap(h.$("nav_tanks")); Object.assign(card()._state, { logTank: null, open: null }); await h.render();
    await h.tap("#appfab"); await h.tap("#logmulti"); await h.tap("#lognone");
    for (const n of ["Black Rose", "Lotl Lounge"]) await h.tap(`[data-logsel="${card()._model().tanks.find((t) => t.name === n).uid}"]`);
    await h.tap(`[data-logkind="${kind}"]`);
    const put = (id, v) => { const e = R("#" + id); e.value = v; e.dispatchEvent(new h.w.Event("input")); };
    if (kind === "dose") put("lm_what", "Prime");
    put(box, val); await h.tap("#lmgo", 400);
    const d = h.recs("log").slice(-1)[0].d;
    console.log(`${kind} ${box}=${JSON.stringify(val)} → toast ${JSON.stringify(h.toast().trim())}; last entry amount=${JSON.stringify(d.amount)} unit=${JSON.stringify(d.unit)} pct=${JSON.stringify(d.pct)} summary=${JSON.stringify(h.recs("log").slice(-1)[0].summary)}`);
    h.w.close();
  };
  await run("dose", "lm_amt", "2");
  await run("dose", "lm_amt", "1,5");
  for (const v of ["75g", "-5", "1,5", "30%"]) await run("wc", "lm_pct", v);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
