// R11 part S: Today (and Log, which opens through Today) when nothing is due today, on the new look.
// REPO=<checkout> node r11s-today-empty.js      (NOKIT=1: without the shared kit, as R10 594b96e ran and as test/app-boot.js boots)
const B = require("./s-boot");
(async () => {
  console.log(`REPO ${B.REPO} kit ${!process.env.NOKIT}`);
  const cases = [
    ["A: one tank, water change every 30 days, done Dec 20 (nothing due this week: 'All Caught Up')", { wcDays: 30 }, [{ type: "wc", pct: 30, date: "2026-12-20" }]],
    ["B: one tank with no schedule ('Nothing Scheduled Yet')", {}, []],
    ["C: water change every 10 days, done Dec 20 (due Dec 30, in 2 days: 'Nothing Due Today' with Upcoming)", { wcDays: 10 }, [{ type: "wc", pct: 30, date: "2026-12-20" }]],
    ["D: water change every 7 days, done Dec 20 (due today: control)", { wcDays: 7 }, [{ type: "wc", pct: 30, date: "2026-12-21" }]],
  ];
  for (const [name, ch, logs] of cases) {
    const h = await B.boot({});
    await h.send("fish_tank_update", { add: true, tank: "Lone Tank", changes: { size: "10 gal", ...ch } });
    for (const l of logs) await h.send("fish_log", { tank: "Lone Tank", ...l });
    await h.render(); await h.tick(150);
    const e0 = h.errors.length;
    await h.tap(h.$("nav_today"), 200);
    const title = h.R("#apptitle") ? h.sq(h.R("#apptitle").textContent) : "";
    const st = h.card()._state.appTab;
    console.log(`\n${name}\n  tap Today: errors ${h.errors.slice(e0).map((e) => e.split("\n")[0]).join(" ; ") || "none"}`);
    console.log(`  card tab "${st}" · title "${title}" · Today tab selected ${h.$("nav_today").getAttribute("aria-selected")} · Tanks selected ${h.$("nav_tanks").getAttribute("aria-selected")}`);
    console.log(`  shows: ${h.sq((h.R(".k-empty, .tempty") || {}).textContent || "(no empty state)").slice(0, 120)} · tank list on screen ${!!h.R("[data-open]")}`);
    if (h.$("nav_log")) {
      const e1 = h.errors.length;
      await h.tap(h.$("nav_log"), 200);
      console.log(`  tap Log: errors ${h.errors.slice(e1).map((e) => e.split("\n")[0]).join(" ; ") || "none"} · card tab "${h.card()._state.appTab}" · Log selected ${h.$("nav_log").getAttribute("aria-selected")} · Lone Tank's entry on screen ${/Water Change/.test(h.sq(h.root().textContent))}`);
    }
    console.log(`  RESULT: ${h.errors.length > e0 ? "BROKEN" : "ok"}`);
  }
  process.exit(0);
})().catch((e) => { console.log("CRASH", e.stack); process.exit(1); });
