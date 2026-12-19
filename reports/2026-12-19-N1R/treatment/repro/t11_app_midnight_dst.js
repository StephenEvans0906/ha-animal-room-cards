// N1R: phone app across midnight in a DST zone (run TZ=America/New_York): a course across Mar 8 2026 (spring forward)
// and Nov 1 2026 (fall back): Day N, the dose's date, dueSchedule dates. Then the Edit Entry date box at midnight.
// Run: TZ=America/New_York node t11_app_midnight_dst.js   (also Phoenix / Tokyo)
const H = require("./h.js");
const { check, J } = H;
(async () => {
  for (const night of ["2026-03-07", "2026-10-31", "2026-03-08", "2026-11-01"]) {
    H.setNow(H.localMs(`${night}T23:58:00`));
    const T = H.localToday();
    const h = await H.bootApp({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", H.addD(T, -1), { id: "c1", what: "Paraguard", days: 4 })] });
    check(`[${night}] today is ${night}`, T === night, T);
    await h.open("Alpha"); h.R.querySelector("[data-tdose]").click(); await H.tick(150);
    const d1 = h.logs().find((x) => x.type === "dose");
    check(`[${night}] 23:58 dose dated ${night}`, d1 && d1.date === night, J(d1));
    H.setNow(H.localMs(`${night}T23:58:00`) + 5 * 60e3); // 5 real minutes later (00:03 local)
    h.w.document.dispatchEvent(new h.w.Event("visibilitychange")); h.local.notify(); await H.tick(80);
    const T2 = H.localToday();
    check(`[${night}] 5 min later is the next day`, T2 === H.addD(night, 1), T2);
    const box = h.txt(h.R.querySelector(".treat"));
    check(`[${night}] box Day 3 Of 4, Dosed Today offered`, box.includes("Day 3 Of 4") && !!h.R.querySelector("[data-tdose]"), box);
    const ds = h.card.dueSchedule(5).map((x) => x.date);
    check(`[${night}] dueSchedule ${T2} and the day after`, J(ds) === J([T2, H.addD(T2, 1)]), J(ds));
    h.R.querySelector("[data-tdose]").click(); await H.tick(150);
    const d2 = h.logs().filter((x) => x.type === "dose").map((x) => x.date);
    check(`[${night}] second dose dated ${T2}`, J(d2) === J([night, T2]), J(d2));
    check(`[${night}] counts untouched`, h.tankRec("Alpha").livestock[0].count === 10);
  }
  // Edit Entry date box changed to "today" just before midnight
  {
    H.setNow(H.localMs("2026-12-19T23:58:00"));
    const h = await H.bootApp({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "note", "2026-12-17", { note: "older note" })] });
    await h.open("Alpha");
    [...h.R.querySelectorAll("[data-editlog]")].pop().click(); await H.tick();
    const ld = h.$("le_date"); ld.value = "2026-12-19"; ld.dispatchEvent(new h.w.Event("change", { bubbles: true })); ld.blur();
    H.setNow(H.localMs("2026-12-20T00:01:00")); h.local.notify(); await H.tick(80);
    check("app: Edit Entry date the user changed to 2026-12-19 (old today) kept after the midnight redraw", h.$("le_date") && h.$("le_date").value === "2026-12-19", h.$("le_date") && h.$("le_date").value);
    const sv = h.R.querySelector("[data-lesave], #lesave, [id^=le_save]"); if (sv) { sv.click(); await H.tick(250); }
    const e = h.logs().find((x) => x.note === "older note");
    check("app: …and Save stores 2026-12-19", e && e.date === "2026-12-19", `${e && e.date} · ${h.last()}`);
  }
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
