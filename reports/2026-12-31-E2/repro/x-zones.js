// E2, all three apps: a phone that changes time zone with the app open (Phoenix → Sydney → London across the new year),
// daylight-saving changes in zones that have them (New York, London, Sydney: the reminder plan's days and times), and a
// phone clock that's a day ahead, then put right. The time zone is changed in the running process (process.env.TZ, which
// Node applies at once), the clock with a fake Date; the app is told it resumed where it listens for that.
// Run: REPO=<checkout> node x-zones.js   (sets its own zones)
const L = require("./lib.js"), J = L.J;
const T = L.results();
const hm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const ymdL = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const odd = /NaN|Invalid Date|undefined|null|-\d+d\b|In -|Ago -/;
const T0 = Date.parse("2026-12-31T22:00:00Z"); // Phoenix Thu Dec 31 3 PM · Sydney Fri Jan 1 9 AM · London Thu Dec 31 10 PM
const rec = (uid, d) => ({ uid, summary: d.type || "x", status: "needs_action", description: J({ id: uid, ...d }) });

(async () => {
  // ================= Siphon =================
  {
    L.setTZ("America/Phoenix");
    const h = await L.siphon({ now: T0 });
    await L.siphonSeed(h, [["Reef", { group: "Fish", wcDays: 7, feedDays: 1, livestock: [] }]]);
    await L.siphonLogs(h, [["Reef", { type: "wc", pct: 30 }], ["Reef", { type: "feed", date: "2026-12-30" }]]);
    T.ok("S Phoenix 3 PM Dec 31: the water change is dated 2026-12-31", h.recs("log").some((x) => x.d.type === "wc" && x.d.date === "2026-12-31"));
    // landing in Sydney: the same instant, the phone's zone changed
    L.setTZ("Australia/Sydney"); await h.resume(); await h.render();
    T.ok("S Sydney: the app's day is now 2027-01-01", h.w.ARC.todayStr() === "2027-01-01", h.w.ARC.todayStr());
    const td = await h.tab("today");
    T.ok("S Sydney: Today says Friday, January 1", /Friday, January 1/.test(td), td.slice(0, 80));
    await L.siphonLogs(h, [["Reef", { type: "feed" }], ["Reef", { type: "sale", what: "Frag", price: 10 }]]);
    const fd = h.recs("log").filter((x) => x.d.type === "feed").map((x) => x.d.date);
    T.ok("S Sydney: a feed logged now is dated 2027-01-01", fd.includes("2027-01-01"), fd);
    let p = await h.plan();
    T.ok("S Sydney: the reminder plan names Australia/Sydney and each day is at 09:00 Sydney", p && p.zone === "Australia/Sydney" && p.days.every((d) => hm(new Date(d.at)) === "09:00" && ymdL(new Date(d.at)) === d.date), p && { zone: p.zone, days: p.days.slice(0, 3).map((d) => [d.date, new Date(d.at).toString()]) });
    // on to London an hour later: the phone's day goes back to Dec 31
    L.setTZ("Europe/London"); h.C.set(T0 + 3600e3); await h.resume(); await h.render();
    T.ok("S London 11 PM: the app's day is 2026-12-31 again", h.w.ARC.todayStr() === "2026-12-31", h.w.ARC.todayStr());
    const c = h.card(), t = c._model().tanks[0];
    c._state.open = t.uid; await h.render(); const pg = L.vtext(h.R("#ov")); c._state.open = null; await h.render();
    T.info(`S London: Reef's page: ${(pg.match(/Feeding.{0,60}/) || [""])[0]} | ${(pg.match(/Recent.{0,80}/) || [""])[0]}`);
    T.ok("S London: nothing odd on Reef's page (NaN, negative days)", !odd.test(pg), pg.match(new RegExp(`.{0,40}(${odd.source}).{0,40}`, "g")));
    const tl = await h.tab("today"); T.ok("S London: nothing odd on Today", !odd.test(tl), tl.slice(0, 300));
    p = await h.plan();
    T.ok("S London: the plan names Europe/London, each day at 09:00 London", p && p.zone === "Europe/London" && p.days.every((d) => hm(new Date(d.at)) === "09:00" && ymdL(new Date(d.at)) === d.date), p && p.days.slice(0, 3).map((d) => [d.date, new Date(d.at).toString()]));
    const M = h.w.ARC.MONEY, m = c._model().money, yrs = M.years(m.moneySales, m.moneySpends, h.w.ARC.todayStr());
    T.info(`S London Dec 31: the Jan 1 sale (logged in Sydney): years in the picker ${J(yrs)}; This Year In ${M.tile(m.moneySales, m.moneySpends, "2026-12-31").year.in}; All Time In ${M.totals(m.moneySales, m.moneySpends, { k: "all", a: "" }).in}`);
  }
  // ================= Corkbark =================
  {
    L.setTZ("America/Phoenix");
    const c = await L.corkbark({ now: T0 });
    await c.addAnimal("Leapy", { a_feed: "7", a_acq: "2026-01-01" });
    const R = c.R, aid = JSON.parse(R.db.lists.animals[0].description).id;
    R.db.lists.log.push(rec("f0", { type: "feed", animalId: aid, date: "2026-12-25" })); R.db.settings.remind = { on: true, hour: 8 }; await R.db.save(); R.refresh();
    L.setTZ("Australia/Sydney"); c.setNow(T0);
    T.ok("C Sydney: the model's day is 2027-01-01", R.model.today === "2027-01-01", R.model.today);
    await c.tab("today"); const qf = c.$(`[data-act="quickfeed"][data-id="${aid}"]`) || c.$('[data-act="quickfeed"]');
    T.ok("C Sydney: Leapy's feed (Dec 25 + 7) is due today with a Fed button", !!qf, c.text().slice(0, 300));
    if (qf) { await c.click(qf); await c.tick(100); }
    const feeds = R.db.lists.log.map((x) => JSON.parse(x.description)).filter((d) => d.type === "feed").map((d) => d.date);
    T.ok("C Sydney: the feed is dated 2027-01-01", feeds.includes("2027-01-01"), feeds);
    L.setTZ("Europe/London"); c.setNow(T0 + 3600e3);
    T.ok("C London 11 PM: the model's day is 2026-12-31", R.model.today === "2026-12-31", R.model.today);
    await c.tab("animals"); await c.click(`[data-act="animal"][data-id="${aid}"]`);
    const pg = c.text().replace(/:where\(.*$/, "");
    T.info(`C London: Leapy's page: ${(pg.match(/Feeding.{0,60}/) || [""])[0]}`);
    T.ok("C London: nothing odd on Leapy's page", !odd.test(pg), pg.match(new RegExp(`.{0,40}(${odd.source}).{0,40}`, "g")));
    // Edit the Sydney feed's note in London (its date, Jan 1, is tomorrow here and left as it is)
    const it = R.db.lists.log.find((x) => { const d = JSON.parse(x.description); return d.type === "feed" && d.date === "2027-01-01"; });
    if (it) {
      await c.tab("animals"); await c.click(`[data-act="animal"][data-id="${aid}"]`);
      const hist = c.$('[data-act="atab"][data-t="history"]') || [...c.w.document.querySelectorAll("[data-act]")].find((b) => /History/.test(b.textContent));
      if (hist) await c.click(hist);
      const ed = c.$(`[data-act="editlog"][data-uid="${it.uid}"]`);
      T.ok("C London: the Sydney feed has an Edit button in History", !!ed, c.text().slice(0, 200));
      if (ed) {
        await c.click(ed); c.fill("e_note", "Ate fast"); await c.click('[data-act="save"]'); await c.tick(80);
        const d = JSON.parse(R.db.lists.log.find((x) => x.uid === it.uid).description), err = (c.w.document.querySelector(".err, .sheeterr, [role=alert]") || {}).textContent || "";
        T.ok("C London: editing only its note saves (the date is kept)", d.note === "Ate fast" && d.date === "2027-01-01", { note: d.note, date: d.date, toast: c.toast(), err });
      }
    }
    const pl = R.reminderPlan();
    T.ok("C London: each reminder at 08:00 London on its wall day", pl.every((n) => hm(n.schedule.at) === "08:00" && ymdL(n.schedule.at) === n.extra.wall.slice(0, 10)), pl.slice(0, 3).map((n) => [n.extra.wall, n.schedule.at.toString()]));
  }
  // ================= Leaflitter =================
  {
    L.setTZ("America/Phoenix");
    const bin = { uid: "u-RD", summary: "Rubber Ducky", status: "needs_action", description: J({ id: "bin-RD", added: "2026-01-01", last_care: "2026-12-30", count: 20, v: 1, every: { mist: 2 } }) };
    const h = await L.leaflitter({ files: { "fishroom/tanks.json": J([bin]), "fishroom/log.json": "[]" }, now: T0, ls: { "isopod/remind": "on", "isopod/remindAt": "09:00" } });
    L.setTZ("Australia/Sydney"); await h.setNow(T0);
    T.ok("L Sydney: the app's day is 2027-01-01", h.w.ARC.todayStr() === "2027-01-01");
    const r = await h.card._script("isopod_log", { species: "Rubber Ducky", event: "Misted & Fed" }); await h.tick(200);
    const ent = h.lists().log.map((x) => JSON.parse(x.description)).filter((d) => /Mist/.test(d.event || x.summary || ""));
    T.ok("L Sydney: Misted & Fed is dated 2027-01-01", r && r.ok !== false && h.lists().log.some((x) => /2027-01-01/.test(x.description)), { r, log: h.lists().log.map((x) => x.description).slice(0, 2) });
    L.setTZ("Europe/London"); await h.setNow(T0 + 3600e3);
    T.ok("L London 11 PM: the app's day is 2026-12-31", h.w.ARC.todayStr() === "2026-12-31");
    const td = await h.tab("today"), co = await h.tab("colonies");
    T.info(`L London: Today: ${td.slice(0, 200)} | Colonies: ${(co.match(/Rubber Ducky~.{0,80}/) || [""])[0]}`);
    T.ok("L London: nothing odd on Today or Colonies", !odd.test(td + co), (td + co).match(new RegExp(`.{0,40}(${odd.source}).{0,40}`, "g")));
    const pl = h.w.IsoApp.remPlan();
    T.ok("L London: each reminder at 09:00 London on its wall day", pl.every((n) => hm(n.schedule.at) === "09:00" && ymdL(n.schedule.at) === n.extra.wall.slice(0, 10)), pl.slice(0, 3).map((n) => [n.extra.wall, n.schedule.at.toString()]));
    void ent;
  }
  // ================= Daylight saving: the plan on the days the clocks change =================
  for (const [tz, before, dst, time] of [["America/New_York", "2027-03-13T12:00:00", "2027-03-14", "02:30"], ["America/New_York", "2027-11-06T12:00:00", "2027-11-07", "01:30"], ["Europe/London", "2027-03-27T12:00:00", "2027-03-28", "01:30"], ["Europe/London", "2027-10-30T12:00:00", "2027-10-31", "01:30"], ["Australia/Sydney", "2027-04-03T12:00:00", "2027-04-04", "02:30"], ["Australia/Sydney", "2027-10-02T12:00:00", "2027-10-03", "02:30"], ["America/New_York", "2027-03-13T12:00:00", "2027-03-14", "09:00"]]) {
    L.setTZ(tz);
    // Siphon (any reminder time)
    const h = await L.siphon({ now: before, remTime: time });
    await L.siphonSeed(h, [["Reef", { group: "Fish", feedDays: 1, livestock: [] }]]);
    await L.siphonLogs(h, [["Reef", { type: "feed" }]]);
    const p = await h.plan(), days = p ? p.days.map((d) => d.date) : [];
    const want = [dst, ...[1, 2].map((k) => new Date(Date.UTC(+dst.slice(0, 4), +dst.slice(5, 7) - 1, +dst.slice(8, 10) + k)).toISOString().slice(0, 10))];
    T.ok(`S ${tz} ${dst} at ${time}: the plan has the clock-change day and the two after, once each`, want.every((d) => days.filter((x) => x === d).length === 1), days);
    const bad = (p ? p.days : []).filter((d) => ymdL(new Date(d.at)) !== d.date);
    T.ok(`S ${tz} ${dst} at ${time}: each day's reminder falls on its own day`, !bad.length, bad.map((d) => [d.date, new Date(d.at).toString()]));
    const dd = (p ? p.days : []).find((d) => d.date === dst);
    T.info(`S ${tz} ${dst}: reminder at ${dd ? new Date(dd.at).toString() : "-"}; next day ${(() => { const n = p && p.days.find((d) => d.date === want[1]); return n ? new Date(n.at).toString() : "-"; })()}`);
    const offTime = (p ? p.days : []).filter((d) => d.date !== dst && hm(new Date(d.at)) !== time);
    T.ok(`S ${tz} ${dst} at ${time}: every other day at exactly ${time}`, !offTime.length, offTime.map((d) => [d.date, new Date(d.at).toString()]));
    // Leaflitter (any reminder time)
    const bin = { uid: "u-RD", summary: "Rubber Ducky", status: "needs_action", description: J({ id: "bin-RD", added: "2026-01-01", last_care: before.slice(0, 10), count: 20, v: 1, every: { mist: 1 } }) };
    const l = await L.leaflitter({ files: { "fishroom/tanks.json": J([bin]), "fishroom/log.json": "[]" }, now: before, ls: { "isopod/remind": "on", "isopod/remindAt": time } });
    const lp = l.w.IsoApp.remPlan(), lb = lp.filter((n) => ymdL(n.schedule.at) !== n.extra.wall.slice(0, 10));
    T.ok(`L ${tz} ${dst} at ${time}: each reminder on its own day, the change day there once`, !lb.length && lp.filter((n) => n.extra.wall.startsWith(dst)).length === 1, lp.slice(0, 3).map((n) => [n.extra.wall, n.schedule.at.toString()]));
    // Corkbark (whole hours 7 AM – 9 PM, so never in the changed hour): days only
    const c = await L.corkbark({ now: before });
    await c.addAnimal("Bo", { a_feed: "1", a_acq: "2026-01-01" }); c.R.db.settings.remind = { on: true, hour: 8 }; await c.R.db.save(); c.R.refresh();
    const cp = c.R.reminderPlan(), cb = cp.filter((n) => ymdL(n.schedule.at) !== n.extra.wall.slice(0, 10) || hm(n.schedule.at) !== "08:00");
    T.ok(`C ${tz} ${dst}: each reminder 08:00 on its own day`, !cb.length && cp.some((n) => n.extra.wall.startsWith(dst)), cp.slice(0, 3).map((n) => [n.extra.wall, n.schedule.at.toString()]));
  }
  // ================= A phone clock a day ahead, then put right =================
  {
    L.setTZ("America/Phoenix");
    const h = await L.siphon({ now: "2027-01-02T10:00:00" }); // the real day is Jan 1
    await L.siphonSeed(h, [["Reef", { group: "Fish", wcDays: 7, livestock: [] }]]);
    await L.siphonLogs(h, [["Reef", { type: "wc", pct: 30 }]]);
    await h.setNow("2027-01-01T10:05:00"); // the clock put right
    const c = h.card(), t = c._model().tanks[0];
    c._state.open = t.uid; await h.render(); const pg = L.vtext(h.R("#ov")); c._state.open = null; await h.render();
    T.info(`S clock fixed: Reef's water change: ${(pg.match(/Water Change.{0,50}/) || [""])[0]} | ${(pg.match(/Recent.{0,40}/) || [""])[0]}`);
    T.ok("S clock fixed: nothing odd on Reef's page", !odd.test(pg), pg.match(new RegExp(`.{0,40}(${odd.source}).{0,40}`, "g")));
    // the entry can be moved back to the real day
    const e = h.recs("log").find((x) => x.d.type === "wc");
    const r = await h.send("fish_edit", { id: e.d.id, changes: { date: "2027-01-01" } }).catch((x) => ({ ok: false, error: String(x) }));
    T.info(`S clock fixed: moving the entry to Jan 1 with fish_edit: ${J(r)}`);
  }
  {
    L.setTZ("America/Phoenix");
    const c = await L.corkbark({ now: "2027-01-02T10:00:00" });
    await c.addAnimal("Leapy", { a_feed: "7", a_acq: "2026-01-01" });
    const aid = JSON.parse(c.R.db.lists.animals[0].description).id;
    c.R.db.lists.log.push(rec("f0", { type: "feed", animalId: aid, date: "2026-12-26" })); await c.R.db.save(); c.R.refresh();
    await c.tab("today"); const qf = c.$('[data-act="quickfeed"]'); if (qf) await c.click(qf);
    c.setNow("2027-01-01T10:05:00");
    await c.tab("animals"); await c.click(`[data-act="animal"][data-id="${aid}"]`);
    const pg = c.text().replace(/:where\(.*$/, "");
    T.info(`C clock fixed: Leapy's page: ${(pg.match(/Feeding.{0,60}/) || [""])[0]}`);
    T.ok("C clock fixed: nothing odd on Leapy's page", !odd.test(pg), pg.match(new RegExp(`.{0,40}(${odd.source}).{0,40}`, "g")));
    const it = c.R.db.lists.log.find((x) => JSON.parse(x.description).date === "2027-01-02");
    const hist = [...c.w.document.querySelectorAll("[data-act]")].find((b) => /^History$/.test(b.textContent.trim())); if (hist) await c.click(hist);
    const ed = it && c.$(`[data-act="editlog"][data-uid="${it.uid}"]`);
    if (ed) { await c.click(ed); c.fill("e_date", "2027-01-01"); await c.click('[data-act="save"]'); await c.tick(60); const d = JSON.parse(c.R.db.lists.log.find((x) => x.uid === it.uid).description); T.ok("C clock fixed: the Jan 2 feed can be moved back to Jan 1", d.date === "2027-01-01", { date: d.date, toast: c.toast() }); }
    else T.ok("C clock fixed: the Jan 2 feed has an Edit button in History", false, pg.slice(0, 200));
  }
  process.exit(T.print("x-zones") ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
