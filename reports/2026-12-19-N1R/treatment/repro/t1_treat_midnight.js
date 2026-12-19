// Treatment Course across midnight and a month / year end, in the phone app (device dates).
// Run: TZ=America/Phoenix node t1_treat_midnight.js ; TZ=Asia/Tokyo node t1_treat_midnight.js
const H = require("./h.js");
const { check, J } = H;
(async () => {
  for (const [startNight, label] of [["2026-12-31T23:58:00", "year end"], ["2027-02-28T23:58:00", "Feb 28 -> Mar 1"]]) {
    H.setNow(H.localMs(startNight));
    const T = H.localToday();
    const start = H.addD(T, -1);
    const h = await H.bootApp({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", start, { id: "c1", what: "Paraguard", days: 3, amount: 5, unit: "mL" })] });
    check(`[${label}] 23:58 tile Day 2 Of 3`, h.txt(h.tile("Alpha")).includes("💊 Paraguard Day 2 Of 3"), h.txt(h.tile("Alpha")));
    check(`[${label}] dueSchedule today + tomorrow`, J(h.card.dueSchedule(5).map((x) => x.date)) === J([T, H.addD(T, 1)]), J(h.card.dueSchedule(5)));
    await h.open("Alpha");
    h.R.querySelector("[data-tdose]").click(); await H.tick(150);
    const dose = h.logs().find((x) => x.type === "dose");
    check(`[${label}] Dosed Today at 23:58 toasts`, h.last().startsWith("✅"), h.last());
    check(`[${label}] dose dated ${T}`, dose && dose.date === T && dose.treat === "c1", J(dose));
    check(`[${label}] box shows ✅ Dosed Today`, h.txt(h.R.querySelector(".treat")).includes("✅ Dosed Today"));
    // past midnight: the app's newDay() calls local.notify()
    H.setNow(H.localMs(startNight) + 3 * 60000);
    const T2 = H.localToday();
    h.local.notify(); await H.tick(60);
    check(`[${label}] after midnight today is ${T2}`, T2 === H.addD(T, 1));
    const box = h.txt(h.R.querySelector(".treat"));
    check(`[${label}] 00:01 box Day 3 Of 3, not dosed`, box.includes("Day 3 Of 3") && !box.includes("✅ Dosed Today") && !!h.R.querySelector("[data-tdose]"), box);
    check(`[${label}] 00:01 dueSchedule only today`, J(h.card.dueSchedule(5).map((x) => x.date)) === J([T2]), J(h.card.dueSchedule(5)));
    h.R.querySelector("[data-tdose]").click(); await H.tick(150);
    const doses = h.logs().filter((x) => x.type === "dose");
    check(`[${label}] second dose dated ${T2}`, doses.length === 2 && doses[1].date === T2, J(doses.map((x) => x.date)));
    check(`[${label}] nothing due after last day dosed`, h.card.dueSchedule(5).length === 0, J(h.card.dueSchedule(5)));
    // the day after the last day: the course is over
    H.setNow(H.localMs(startNight) + (24 * 60 + 3) * 60000); h.local.notify(); await H.tick(60);
    check(`[${label}] day after: no box, no badge`, !h.R.querySelector(".treat") && !h.txt(h.tile("Alpha")).includes("💊"));
    check(`[${label}] counts untouched`, h.tankRec("Alpha").livestock[0].count === 10);
  }
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
