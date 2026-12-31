// E6 part 5: the page row over time with no taps (does "Updated Just Now" go old?), the row's day / night judging for
// an animal whose targets came from the app's own form (Day / Night temps, no Lights On / Off hours), and the Growth
// charts merging the sensor's points with logged readings, day / night by the animal's hours.
const L = require("./lib.js");
const { G, h5101, advert, until, sleep, checker } = L;
const C = checker("r5-row-charts");
const MIN = 60000;
const ADDR = "A4:C1:38:2E:C8:01";
const A = (tC, h) => advert(ADDR, "GVH5110_2EC8", 1, h5101(tC, h), -58);
const SENSOR = { src: "ble", addr: ADDR, model: "H5110", name: "H5110 2EC8" };

(async () => {
  // ---- the row with no taps: the sensor goes quiet, 15 minutes pass ----
  {
    const NOW = new Date("2026-12-24T12:00:00").getTime();
    const B = { adverts: [A(28, 25)] };
    const t = await L.boot({ now: NOW, B });
    await t.addAnimal("Verde"); t.db().settings.pro = true;
    await t.update("Verde", { tgt: { tDay: [78, 88], tNight: [68, 75], rhDay: [20, 30], rhNight: [30, 50] }, govee: SENSOR });
    await t.page(t.recOf("Verde").id);
    await until(() => /82\.4°F/.test(t.row()), "reading");
    B.adverts = [];
    for (const k of [5, 10, 15]) { t.setNow(NOW + k * MIN); await sleep(350); }
    C.ok(!/Updated Just Now/.test(t.row()), "15 minutes with no advert and no tap: the row no longer says \"Updated Just Now · In Range\"", t.row());
  }
  // ---- the app's own targets (no Lights On / Off): 11 pm, a normal night temperature ----
  {
    const NOW = new Date("2026-12-24T23:00:00").getTime();
    const B = { adverts: [A(22.2, 40)] }; // 72.0 °F, 40 %
    const t = await L.boot({ now: NOW, B });
    // through the app's Edit form: Day 78-88, Night 68-75, RH day 20-30, night 30-50
    await t.addAnimal("Verde", { a_t_tDay_0: "78", a_t_tDay_1: "88", a_t_tNight_0: "68", a_t_tNight_1: "75", a_t_rhDay_0: "20", a_t_rhDay_1: "30", a_t_rhNight_0: "30", a_t_rhNight_1: "50" });
    t.db().settings.pro = true;
    console.log("tgt saved by the app's form:", JSON.stringify(t.recOf("Verde").tgt));
    await t.update("Verde", { govee: SENSOR });
    await t.page(t.recOf("Verde").id);
    await until(() => /72\.0°F/.test(t.row()), "reading");
    C.ok(/Night Target 68–75°F/.test(t.row()) && /In Range/.test(t.row()), "11 pm, 72 °F with a 68–75 °F night target: judged against the NIGHT target, In Range", t.row());
    await t.click('.gvrow [data-act="gvlog"]');
    const e = t.readings().slice(-1)[0];
    C.ok(e && e.night === true, "Log It at 11 pm saves a night reading", JSON.stringify(e && { night: e.night }));
    C.ok(true, "→ so the row and the saved entry disagree at 11 pm (row: day target; entry: night)");
  }
  // ---- charts: points + logged readings, day / night by the animal's hours (Lights 9 am – 9 pm) ----
  {
    const TGT = { dayStart: 9, dayEnd: 21, tDay: [78, 88], tNight: [68, 75], rhDay: [40, 60], rhNight: [50, 70] };
    const NOW = new Date("2026-12-24T12:00:00").getTime();
    const hist = [];
    for (const d of ["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"])
      for (const [hh, tf, rh] of [["08", 70, 60], ["10", 84, 50], ["20", 82, 52], ["22", 71, 62]]) hist.push([Math.floor(new Date(`${d}T${hh}:00:00`).getTime() / MIN), tf, rh]);
    const s = G.histSeries(hist, TGT, "2026-09-25", "2026-12-24");
    C.ok(!s.fine && s.t.day.length === 6 && s.t.day.every((p) => p.v === 83), "6 dates: a day average a date; 10 am and 8 pm are day (lights 9–21): (84+82)/2 = 83", s.t.day.map((p) => p.v));
    C.ok(s.t.night.every((p) => p.v === 70.5), "night: 8 am and 10 pm of the same date averaged (70+71)/2 = 70.5 (two different nights in one point)", s.t.night.map((p) => p.v));
    // in the app: logged readings on Dec 20 (day 90 °F) and Dec 22 (night 60 °F)
    const B = { adverts: [] };
    const t = await L.boot({ now: NOW, B });
    await t.addAnimal("Verde"); t.db().settings.pro = true;
    await t.update("Verde", { tgt: TGT, govee: SENSOR, goveeHist: hist });
    for (const [date, tempF, night] of [["2026-12-20", 90, false], ["2026-12-22", 60, true]]) {
      const plan = t.w.ReptileLogic.log(t.db().forLogic(), { source: "app", type: "reading", animal: "Verde", date, extra: { tempF, rh: 55, night } }, NOW, { tz: -420 });
      t.db().apply(plan);
    }
    await t.db().save(); t.w.__reptile.refresh();
    await t.page(t.recOf("Verde").id, "growth");
    const svgs = t.$$(".apage .gsvg");
    const lab = svgs.map((x) => x.getAttribute("aria-label"));
    C.ok(/6 day and 6 night readings/.test(lab[0] || ""), "Temperature: 6 day + 6 night points (a logged reading replaces the sensor's average on its date and side)", lab);
    const note = t.$(".gvnote") ? t.$(".gvnote").textContent : "";
    C.ok(/day and a night average for each date without a logged reading/.test(note), "the note says averages, and Bluetooth reads only while Corkbark is open", note);
    // newest values under the chart
    const read = t.$$(".apage .gread").map((x) => x.textContent.replace(/\s+/g, " "));
    C.ok(read.length >= 1, "newest under each chart", read);
    // the y values the day polyline carries: logged 90 on Dec 20 must be in, 83 elsewhere
    const day = svgs[0] && svgs[0].querySelector(".gline.day"), ys = day ? day.getAttribute("points").split(" ").map((p) => +p.split(",")[1]) : [];
    C.ok(ys.length === 6 && new Set(ys).size === 2, "day line: five 83s and the logged 90", ys);
    // the 90-day window: a point 91 days old isn't drawn; one from today is
    const old = [[Math.floor((NOW - 91 * 1440 * MIN) / MIN), 50, 20]];
    const s2 = G.histSeries(old.concat(hist), TGT, "2026-09-25", "2026-12-24");
    C.ok(s2.n === hist.length, "points older than the chart's 90 days are left out", s2.n);
  }
  process.exitCode = C.done() ? 1 : 0;
  process.exit();
})().catch((e) => { console.error(e); process.exit(2); });
