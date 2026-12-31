// E2 Siphon: every date feature across Dec 31 2026 → Jan 1 2027, Dec 31 2027 → Jan 1 2028 and Feb 28 → Feb 29 → Mar 1
// 2028 (and Feb 28 → Mar 1 2027), with the phone clock moved while the app stays open (setNow) and on a fresh open.
// Due dates and Due In, Add A Job (Every N Days / Months, On These Days, Just Once), Maintenance Days, Seasonal Schedules
// that wrap the year, Away Dates over the year end, tank age, the reminder plan (dates, 09:00 local), the widget rows,
// Money (tile This Month / This Year, the ‹ › switcher, presets, Free's Last Month) and the Tank Journal's year range.
// Run: REPO=<checkout> TZ=<zone> node s-dates.js   (default TZ America/Phoenix)
const L = require("./lib.js"), J = L.J;
const TZ = process.env.TZ || "America/Phoenix"; L.setTZ(TZ);
const T = L.results();
const job = (id, name, o) => ({ id, name, ...o });

async function room(now, extra = {}) {
  const h = await L.siphon({ now, ...extra });
  await L.siphonSeed(h, [
    ["Reef", { group: "Fish", started: "2024-02-29", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, testDays: 7, livestock: [{ name: "Clownfish", count: 2 }] }],
    ["Pond", { group: "Fish", started: "2025-12-31", wcDays: 14, seasons: { wc: { on: [11, 12, 1, 2] } }, livestock: [] }],
    ["Summer", { group: "Fish", started: "2026-01-01", wcDays: 7, feedDays: 1, seasons: { wc: { on: [3, 4, 5, 6, 7, 8, 9, 10] }, feed: { alt: { m: [12, 1], every: 3 } } }, livestock: [] }],
  ]);
  return h;
}
const tankPage = async (h, name) => { const c = h.card(), t = c._model().tanks.find((x) => x.name === name); c._state.open = t.uid; await h.render(); const s = L.vtext(h.R("#ov")); c._state.open = null; await h.render(); return s; };
const jobsOf = (h, name) => { const t = h.card()._model().tanks.find((x) => x.name === name); return (t.jobList || []).map((s) => ({ name: s.name, next: s.next, left: s.left })); };
const planDays = (p) => (p ? p.days : []).map((d) => ({ date: d.date, hm: (() => { const x = new Date(d.at); return `${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`; })(), remind: d.remind, lines: d.lines }));

(async () => {
  // ================= 1. Dec 31 2026 → Jan 1 2027, the app left open =================
  {
    const h = await room("2026-12-31T20:00:00");
    const c = h.card();
    await L.siphonLogs(h, [["Reef", { type: "wc", pct: 30, date: "2026-12-25" }], ["Reef", { type: "test", date: "2026-12-27", extra: { p_ph: 8.1 } }], ["Reef", { type: "feed", date: "2026-12-31" }],
      ["Pond", { type: "wc", pct: 20, date: "2026-12-20" }], ["Summer", { type: "feed", date: "2026-12-30" }],
      ["Reef", { type: "sale", what: "Clownfish", price: 40, date: "2026-12-15" }], ["Reef", { type: "expense", what: "Salt", price: 25, date: "2026-12-02" }], ["Reef", { type: "sale", what: "Frag", price: 100, date: "2026-03-10" }]]);
    const t = c._model().tanks.find((x) => x.name === "Reef");
    const jobs = [job("j-fri", "Fri Glass", { weekdays: [5], every: 7, unit: "d", start: "2026-12-01" }), job("j-mon", "Month Job", { every: 1, unit: "m", start: "2026-11-30" }), job("j-once", "New Year Once", { once: true, start: "2027-01-01" }), job("j-yr", "Yearly", { every: 12, unit: "m", start: "2026-01-01" })];
    let r = await h.send("fish_tank_update", { tank: t.id, changes: { jobs } }); T.ok("1 jobs saved", r && r.ok !== false, r);
    await L.siphonLogs(h, [["Reef", { type: "note", what: "Fri Glass", job: "j-fri", date: "2026-12-25" }], ["Reef", { type: "note", what: "Month Job", job: "j-mon", date: "2026-12-31" }], ["Reef", { type: "note", what: "Yearly", job: "j-yr", date: "2026-01-01" }]]);
    await h.setNow("2026-12-31T23:59:00");
    const j1 = jobsOf(h, "Reef");
    T.info(`${TZ} 1 Dec 31 23:59 jobs: ${J(j1)}`);
    const want1 = { "Fri Glass": ["2027-01-01", 1], "Month Job": ["2027-01-31", 31], "New Year Once": ["2027-01-01", 1], "Yearly": ["2027-01-01", 1] };
    for (const [n, [nx, left]] of Object.entries(want1)) { const s = j1.find((x) => x.name === n); T.ok(`${TZ} 1 Dec 31 23:59: job ${n} next ${nx}, Due In ${left}d`, s && s.next === nx && s.left === left, s); }
    const p1 = await h.plan(), d1 = planDays(p1);
    T.info(`${TZ} 1 plan made Dec 31 23:59: ${J(d1.slice(0, 5))}`);
    T.ok(`${TZ} 1 plan: every day at 09:00 local`, d1.every((d) => d.hm === "09:00"), d1.filter((d) => d.hm !== "09:00"));
    T.ok(`${TZ} 1 plan: Jan 1 2027 has Reef's water change and the jobs`, d1.some((d) => d.date === "2027-01-01" && d.lines.some((l) => /Water Change/.test(l))), d1.slice(0, 3));
    const days = d1.map((d) => d.date); T.ok(`${TZ} 1 plan: dates unique and in order`, days.every((d, i) => !i || d > days[i - 1]), days);
    // money tile at Dec 31
    const tile1 = h.w.ARC.MONEY.tile(c._model().money.moneySales, c._model().money.moneySpends, h.w.ARC.todayStr());
    T.ok(`${TZ} 1 Dec 31: This Year In $140, Spent $25`, tile1.year.in === 140 && tile1.year.spent === 25, tile1.year);
    // the clock passes midnight with the app open
    await h.setNow("2027-01-01T00:00:30");
    T.ok(`${TZ} 1 Jan 1 00:00:30: today is 2027-01-01`, h.w.ARC.todayStr() === "2027-01-01", h.w.ARC.todayStr());
    const j2 = jobsOf(h, "Reef");
    for (const n of ["Fri Glass", "New Year Once", "Yearly"]) { const s = j2.find((x) => x.name === n); T.ok(`${TZ} 1 Jan 1: job ${n} Due Today`, s && s.left === 0 && s.next === "2027-01-01", s); }
    const td = await h.tab("today");
    T.ok(`${TZ} 1 Jan 1: Today says Friday, January 1`, /Friday, January 1(?!\d)|Friday, January 10 Of/.test(td), td.slice(0, 120));
    T.ok(`${TZ} 1 Jan 1: Today lists Fri Glass, New Year Once and Yearly`, /Fri Glass/.test(td) && /New Year Once/.test(td) && /Yearly/.test(td), td.slice(0, 600));
    T.ok(`${TZ} 1 Jan 1: nothing Overdue on Today but the never-done gear`, !/Overdue/.test(td.replace(/Clean Canister Filter[^·]*· Overdue \d+d/g, "")), td.match(/.{0,60}Overdue.{0,20}/g));
    const tile2 = h.w.ARC.MONEY.tile(c._model().money.moneySales, c._model().money.moneySpends, h.w.ARC.todayStr());
    T.ok(`${TZ} 1 Jan 1: This Month and This Year start at $0`, tile2.year.in === 0 && tile2.month.in === 0 && tile2.year.spent === 0, tile2);
    // the money switcher December → January
    const M = h.w.ARC.MONEY, today = "2027-01-01", first = M.first(c._model().money.moneySales, c._model().money.moneySpends, today);
    const jan = M.preset("thisMonth", today), dec = M.step(jan, -1, today, first);
    T.ok(`${TZ} 1 ‹ from January 2027 is December 2026`, dec.a === "2026-12" && M.label(dec) === "December 2026", dec);
    T.ok(`${TZ} 1 › from December 2026 is January 2027, and no further`, M.step(dec, 1, today, first).a === "2027-01" && !M.canStep(jan, 1, today, first), M.step(dec, 1, today, first));
    T.ok(`${TZ} 1 Last Month on Jan 1 is December 2026 (and free)`, M.preset("lastMonth", today).a === "2026-12" && M.free(M.preset("lastMonth", today), today));
    T.ok(`${TZ} 1 Last Year on Jan 1 is 2026 and This Year 2027`, M.preset("lastYear", today).a === "2026" && M.preset("thisYear", today).a === "2027");
    T.ok(`${TZ} 1 year step: 2027 ‹ 2026, › stops at 2027`, M.step({ k: "year", a: "2027" }, -1, today, first).a === "2026" && !M.canStep({ k: "year", a: "2027" }, 1, today, first));
    T.ok(`${TZ} 1 Free: November 2026 is Pro on Jan 1 (only Last Month of last year is free)`, !M.free({ k: "month", a: "2026-11" }, today) && M.free({ k: "month", a: "2026-12" }, today));
    // the open Money popup over midnight keeps its period; This Month moves
    c.appTab("money"); await h.tick(80);
    const mt = await h.tab("money");
    T.ok(`${TZ} 1 Jan 1: Money tab opens on January 2027`, /January 2027/.test(mt), mt.slice(0, 200));
    // a sale on Jan 1 counts this year, not last
    await L.siphonLogs(h, [["Reef", { type: "sale", what: "Clownfish", price: 10 }]]);
    const s1 = h.recs("log").find((x) => x.d.type === "sale" && +x.d.price === 10);
    T.ok(`${TZ} 1 a sale logged Jan 1 00:00:30 is dated 2027-01-01`, s1 && s1.d.date === "2027-01-01", s1 && s1.d);
    const tile3 = h.w.ARC.MONEY.tile(c._model().money.moneySales, c._model().money.moneySpends, h.w.ARC.todayStr());
    T.ok(`${TZ} 1 Jan 1: This Year In $10 after it`, tile3.year.in === 10, tile3.year);
    // the Tank Journal: This Year on Jan 1 is one day; Last Year is all of 2026 with its $140 in
    if (h.w.ARC.journal) {
      const J0 = h.w.ARC.journal;
      const d = c._jnData("all");
      const last = J0.build(d, { period: "last", scope: "all" }), year = J0.build(d, { period: "year", scope: "all" });
      T.ok(`${TZ} 1 Jan 1: journal Last Year = Jan 1 – Dec 31 2026 ("2026")`, last.F.R.from === "2026-01-01" && last.F.R.to === "2026-12-31" && last.F.R.short === "2026", last.F.R);
      T.ok(`${TZ} 1 Jan 1: journal This Year = Jan 1 2027 only ("2027 So Far")`, year.F.R.from === "2027-01-01" && year.F.R.to === "2027-01-01" && year.F.R.short === "2027 So Far", year.F.R);
      T.info(`${TZ} 1 journal files: ${last.file} · ${year.file}; pages ${last.pages.length} / ${year.pages.length}`);
      const svg = J0.svg(last, 0); const words = svg.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      T.ok(`${TZ} 1 Jan 1: Last Year's journal page 1 names 2026`, /2026/.test(words) && !/2027/.test(words.replace(/Made[^·]*2027/, "")), words.slice(0, 400));
      const allTxt = last.pages.map((_, i) => J0.svg(last, i)).join(" ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const mny = allTxt.match(/\$[\d,.]+/g) || [];
      T.info(`${TZ} 1 Last Year journal money amounts: ${J(mny.slice(0, 12))}`);
      T.ok(`${TZ} 1 Last Year journal: In $140 (Mar $100 + Dec $40), not Jan 1's $10`, /\$140\b/.test(allTxt) && !/\$150\b/.test(allTxt), mny);
      // the same journal made on Dec 31 (This Year = 2026)
      const d31 = { ...d, today: "2026-12-31" }, y31 = J0.build(d31, { period: "year", scope: "all" });
      T.ok(`${TZ} 1 Dec 31: journal This Year = all of 2026 so far`, y31.F.R.from === "2026-01-01" && y31.F.R.to === "2026-12-31", y31.F.R);
    } else T.info("journal not loaded");
  }

  // ================= 2. Away Dates over the year end (Dec 28 – Jan 3), whole room =================
  {
    const h = await room("2026-12-26T10:00:00");
    const c = h.card();
    await L.siphonLogs(h, [["Reef", { type: "wc", pct: 30, date: "2026-12-24" }], ["Reef", { type: "feed", date: "2026-12-26" }], ["Pond", { type: "wc", pct: 20, date: "2026-12-20" }]]);
    const r = await h.w.ARC.AWAY.save(c, "", { from: "2026-12-28", to: "2027-01-03", room: true, note: "New Year" }); await h.tick(80);
    T.ok(`${TZ} 2 trip saved`, r && r.id, h.toast());
    const p = await h.plan(), on = planDays(p).filter((d) => d.date >= "2026-12-28" && d.date <= "2027-01-03" && d.remind);
    T.ok(`${TZ} 2 plan made Dec 26: no reminder Dec 28 – Jan 2 (Back Jan 3 is the first day home)`, !on.filter((d) => d.date <= "2027-01-02").length, on);
    T.ok(`${TZ} 2 plan: Jan 3 2027 (Back) reminds`, planDays(p).some((d) => d.date === "2027-01-03" && d.remind), planDays(p).map((d) => d.date));
    for (const now of ["2026-12-31T23:59:00", "2027-01-01T00:01:00", "2027-01-02T21:00:00"]) {
      await h.setNow(now);
      const td = await h.tab("today"), tk = await h.tab("tanks");
      T.ok(`${TZ} 2 ${now}: nothing Late/Overdue on Today or Tanks while away`, !/Overdue \d|\bLate\b/.test(td + tk), (td + tk).match(/.{0,60}(Overdue \d|Late).{0,30}/g));
    }
    await h.setNow("2027-01-03T08:00:00");
    const td = await h.tab("today");
    T.info(`${TZ} 2 Jan 3 Today: ${td.slice(0, 400)}`);
    T.ok(`${TZ} 2 Jan 3: Welcome Back`, /Welcome Back/i.test(td), td.slice(0, 300));
    const pg = await tankPage(h, "Reef");
    T.ok(`${TZ} 2 Jan 3: Reef's water change is due, not 'Overdue 4d' (the trip's days left out)`, !/Water Change\s*Overdue [2-9]/.test(pg), pg.match(/Water Change.{0,40}/));
  }

  // ================= 3. Maintenance Days (Saturday, later) over the year end =================
  {
    const h = await room("2026-12-31T10:00:00");
    const c = h.card();
    await h.w.ARC.maintSave({ days: [6], mode: "later" }); await h.tick(80);
    await L.siphonLogs(h, [["Reef", { type: "wc", pct: 30, date: "2026-12-25" }]]);
    const t = c._model().tanks.find((x) => x.name === "Reef");
    T.ok(`${TZ} 3 Reef's water change (real Jan 1, Friday) moves to Sat Jan 2`, t && (await tankPage(h, "Reef")).match(/Water Change[^L]*?(Sat, Jan 2|Jan 2|In 2d)/), (await tankPage(h, "Reef")).match(/Water Change.{0,60}/));
    await h.setNow("2027-01-02T07:00:00");
    const pg = await tankPage(h, "Reef");
    T.ok(`${TZ} 3 Jan 2: Due Today (Maintenance Day), not Overdue`, /Water Change\s*Today/.test(pg) && !/Water Change\s*Overdue/.test(pg), pg.match(/Water Change.{0,60}/));
    const p = await h.plan(); T.ok(`${TZ} 3 plan: no water change line on Jan 1`, !planDays(p).some((d) => d.date === "2027-01-01" && d.lines.some((l) => /Water Change/.test(l))), planDays(p).slice(0, 3));
  }

  // ================= 4. Dec 31 2027 → Jan 1 2028 (fresh opens) =================
  {
    const h = await room("2027-12-31T22:00:00");
    const c = h.card();
    await L.siphonLogs(h, [["Reef", { type: "sale", what: "Frag", price: 30, date: "2027-12-31" }], ["Reef", { type: "sale", what: "Frag", price: 20, date: "2026-12-31" }], ["Reef", { type: "wc", pct: 30, date: "2027-12-25" }]]);
    const M = h.w.ARC.MONEY, m = c._model().money;
    let tile = M.tile(m.moneySales, m.moneySpends, h.w.ARC.todayStr());
    T.ok(`${TZ} 4 Dec 31 2027: This Year In $30 (not 2026's $20)`, tile.year.in === 30, tile.year);
    await h.setNow("2028-01-01T00:00:30");
    tile = M.tile(m.moneySales, m.moneySpends, h.w.ARC.todayStr());
    T.ok(`${TZ} 4 Jan 1 2028: This Year $0, Last Year 2027 $30`, tile.year.in === 0 && M.totals(m.moneySales, m.moneySpends, M.preset("lastYear", "2028-01-01")).in === 30, tile);
    const y = M.years(m.moneySales, m.moneySpends, "2028-01-01");
    T.ok(`${TZ} 4 Jan 1 2028: Year picker 2028, 2027, 2026`, J(y) === J(["2028", "2027", "2026"]), y);
    const pg = await tankPage(h, "Reef");
    T.ok(`${TZ} 4 Jan 1 2028: Reef's water change Due Today (Dec 25 + 7)`, /Water Change\s*Today/.test(pg), pg.match(/Water Change.{0,40}/));
    T.ok(`${TZ} 4 Jan 1 2028: tank age 46 mo (Feb 29 2024)`, /Feb 29, 2024 \(46 mo\)/.test(pg), pg.match(/Started.{0,40}/));
  }

  // ================= 5. Leap day 2028 (and no leap day in 2027) =================
  for (const [y, feb] of [["2028", "29"], ["2027", "28"]]) {
    const h = await room(`${y}-02-27T12:00:00`);
    const c = h.card(), t = c._model().tanks.find((x) => x.name === "Reef");
    await h.send("fish_tank_update", { tank: t.id, changes: { jobs: [job("j-m29", "Month From 29", { every: 1, unit: "m", start: `${y}-01-01` }), job("j-m31", "Month From 31", { every: 1, unit: "m", start: `${y}-01-01` }), job("j-12", "Every 12 Months", { every: 12, unit: "m", start: "2024-01-01" }), job("j-tue", "Tue Job", { weekdays: [2], every: 7, unit: "d", start: `${y}-02-01` })] } });
    await L.siphonLogs(h, [["Reef", { type: "wc", pct: 30, date: `${y}-02-22` }], ["Reef", { type: "note", what: "Month From 29", job: "j-m29", date: `${y}-01-29` }], ["Reef", { type: "note", what: "Month From 31", job: "j-m31", date: `${y}-01-31` }], ["Reef", { type: "note", what: "Every 12 Months", job: "j-12", date: y === "2028" ? "2027-02-28" : "2026-02-28" }]]);
    const js = jobsOf(h, "Reef");
    T.info(`${TZ} 5 ${y} Feb 27 jobs: ${J(js)}`);
    const mf = (n) => (js.find((x) => x.name === n) || {}).next;
    T.ok(`${TZ} 5 ${y}: monthly from Jan 29 → Feb ${feb}`, mf("Month From 29") === `${y}-02-${feb}`, mf("Month From 29"));
    T.ok(`${TZ} 5 ${y}: monthly from Jan 31 → Feb ${feb} (last day)`, mf("Month From 31") === `${y}-02-${feb}`, mf("Month From 31"));
    T.ok(`${TZ} 5 ${y}: every 12 months from Feb 28 last year → Feb 28 ${y}`, mf("Every 12 Months") === `${y}-02-28`, mf("Every 12 Months"));
    await h.setNow(`${y}-02-${feb}T00:00:30`);
    const pg = await tankPage(h, "Reef");
    T.ok(`${TZ} 5 ${y}-02-${feb}: Reef water change (Feb 22 + 7) is ${feb === "29" ? "Due Today" : "Due Tomorrow (Mar 1)"}`, feb === "29" ? /Water Change\s*Today/.test(pg) : /Water Change\s*Tomorrow/.test(pg), pg.match(/Water Change.{0,40}/));
    const p = await h.plan(), d = planDays(p);
    T.ok(`${TZ} 5 ${y}: plan has no Feb 29 day ${feb === "29" ? "missing" : "made up"}`, feb === "29" ? d.some((x) => x.date === "2028-02-29") : !d.some((x) => x.date === "2027-02-29"), d.map((x) => x.date));
    T.ok(`${TZ} 5 ${y}: plan days at 09:00`, d.every((x) => x.hm === "09:00"), d.filter((x) => x.hm !== "09:00"));
    await h.setNow(`${y}-03-01T00:00:30`);
    const pg2 = await tankPage(h, "Reef");
    T.ok(`${TZ} 5 ${y}-03-01: water change ${feb === "29" ? "Overdue 1d" : "Due Today"}`, feb === "29" ? /Water Change\s*Overdue 1d/.test(pg2) : /Water Change\s*Today/.test(pg2), pg2.match(/Water Change.{0,40}/));
    if (y === "2028") T.ok(`${TZ} 5 Mar 1 2028: tank age 48 mo (Feb 29 2024, four years)`, /Feb 29, 2024 \(4[78] mo\)/.test(pg2), pg2.match(/Started.{0,40}/));
  }
  process.exit(T.print(`s-dates ${TZ}`) ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
