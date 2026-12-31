// E3 personas: who each simulated keeper is and what they do each day (run by e3-sim.js).
const { addDays, dow } = require("./e3-sim");
const PLAY = { number: 2412, commit: "9be7746", date: "2026-12-31", store: "play" };
const BETA = { ...PLAY, proForAll: true };
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------------------------------------------------------------
// 1. A beginner with one betta (Siphon Free, Play build 1.0.9 updated to 1.0.12 in January): set up through the guide,
//    a fishless... no, a fish-in cycle, feeds most days, changes water when she remembers, goes away for Christmas, loses
//    the betta in February and buys another.
const betta = {
  who: "beginner, one betta in a 5 gal, Siphon Free, Play 1.0.9 → 1.0.12", seed: 11, start: "2026-11-20", days: 150,
  build: PLAY, version: "1.0.9", tipsSeen: false,
  async daily(s, i) {
    const d = s.day, wd = dow(d);
    const awayTrip = d >= "2026-12-22" && d <= "2027-01-03";
    if (awayTrip) { if (d === "2026-12-22") { await s.quit(); s.log("away for Christmas (12 days, app not opened)"); } return; }
    if (d === "2027-01-10") { s.phone.version = "1.0.12"; await s.quit(); s.log("Play updated the app to 1.0.12"); }
    if (i > 0 && s.rand() < 0.12) return; // some days she doesn't open it
    await s.open(i % 6 === 0 || !s.h ? "07:45" : "07:50", i % 6 === 0 || !s.h);
    const h = s.H;
    if (i === 0) {
      const scr = s.screen();
      s.ok(/Set Up My First Tank/.test(scr), "a fresh install offers Set Up My First Tank");
      s.ok(!/Is Available/.test(sq(h.vis(h.w.document.body))), "no update banner on the first run's onboarding", sq(h.vis(h.w.document.body)).slice(0, 200));
      const card = await s.addTankGuide({ name: "Finn's Tank", kind: "betta", vol: 5, wc: 7 });
      s.note("guide's last card", card);
      const t = s.recsTank ? null : h.recs("tanks")[0];
      s.ok(!!t, "the guide made a tank", t && t.summary);
      if (t) s.note("Betta picked in the guide: saved water preset", `${t.d.waterPreset} ${JSON.stringify(t.d.waterParams)}`);
      // the tips / tour after the guide
      const tips = h.$("tips"); if (tips && !h.hidden(tips)) { s.note("Quick Tips shown after the guide", sq(h.vis(tips)).slice(0, 200)); const x = h.byName(/^(Got It|Done|Skip|Close)/); if (x) await s.tapEl(x, 150); }
      let r = await s.logKind("Finn's Tank", "added", { f_what: "betta", f_count: "1" });
      s.ok(r.ok, "Livestock: added 1 betta", r.toast);
      s.ok(s.lsCount("Finn's Tank", "Betta") === 1, "the betta counts 1", JSON.stringify(s.tankModel("Finn's Tank").livestock));
      r = await s.logKind("Finn's Tank", "expense", { bwhat: "Betta", bqty: "1", bprice: "12.99", bseller: "petco" });
      s.ok(r.ok, "Purchase: betta $12.99", `${r.toast} ${r.warn}`);
      s.note("after Livestock › Added 1 Betta, then a Purchase of 1 Betta: the betta counts", `${s.lsCount("Finn's Tank", "Betta")} · toast "${r.toast}"`);
      s.ok(s.lsCount("Finn's Tank", "Betta") === 1, "one betta after adding it and then logging what it cost", `count ${s.lsCount("Finn's Tank", "Betta")} · toast "${r.toast}"`);
      // first test: a new tank with a fish in it
      r = await s.logKind("Finn's Tank", "test", { f_p_nh3: "1", f_p_no2: "0", f_p_ph: "7.6", f_p_temp: "74" });
      s.ok(r.ok, "first water test", r.toast);
      s.ok(/Ammonia|NH3/i.test(r.toast + r.warn), "the toast says ammonia 1.0 is out of range", r.toast + " / " + r.warn);
      s.note("first test with ammonia 1.0: toast / warn", `${r.toast} / ${r.warn}`);
      await s.openTank("Finn's Tank"); await s.tapSel("[data-ttab=water]", 150);
      s.note("Water tab after ammonia 1.0 (betta in the tank)", sq(s.screen()).slice(sq(s.screen()).indexOf("Overview"), sq(s.screen()).indexOf("Overview") + 700));
      const rem = await s.reminders(true, "08:00");
      s.ok(rem.ok, "Siphon Free: daily summary on", `${rem.toast} · ${rem.status}`);
      s.betta = { lastWc: d, alive: true };
      return;
    }
    // what's due, as Today says
    const today = await s.dueNow();
    if (i % 10 === 1) s.note("Today", today.slice(0, 260));
    // feed most days
    if (s.rand() < 0.85) { const r = await s.quickFeed("Finn's Tank"); if (!r.ok) s.ok(false, "quick Fed logs", r.toast); }
    // a mistake on day 3: two 30% water changes (a double tap), then Undo
    if (i === 3) {
      const a = await s.quickWc("Finn's Tank", 30); const b = await s.quickWc("Finn's Tank", 30);
      s.ok(a.ok && b.ok, "two quick 30% water changes logged", `${a.toast} / ${b.toast}`);
      const u = await s.undo(); s.ok(u.ok && u.n === 1, "Undo takes back the second one only", JSON.stringify(u));
      s.betta.lastWc = d; return;
    }
    // weekly-ish water change: she remembers when Today shows it, about 2 times in 3
    if (/Water Change/.test(today) && s.rand() < 0.66) { const r = await s.quickWc("Finn's Tank", s.pick([25, 30, 50])); if (!r.ok && !s.cfgPct) { const r2 = await s.quickWc("Finn's Tank", 30); s.ok(r2.ok, "water change logged", r2.toast); } s.betta.lastWc = d; }
    // dosing conditioner with a fraction (a half capful)
    if (i === 9) { const r = await s.logKind("Finn's Tank", "dose", { f_what: "Prime", f_amount: "1/2", f_unit: "capfuls" }); s.ok(r.ok, "Dosed Prime 1/2 (a fraction)", `${r.toast} ${r.warn}`); if (r.ok) { const e = s.H.recs("log").find((x) => x.d.type === "dose"); s.note("the dose as saved", e && `${e.summary} ${JSON.stringify(e.d.amount ?? e.d.extra)}`); } }
    // ‹ Back from a form to Log, nothing saved
    if (i === 12) {
      const n0 = s.nlog(); await s.logKind("Finn's Tank", "test", { f_p_ph: "7.4" }, { save: false });
      const bk = h.R("#logback"); s.ok(!!bk, "a form opened from Log Something has ‹ Back To Log");
      if (bk) { await s.tapEl(bk, 200); const scr = sq(s.screen()); s.ok(/Log Something|Water Change\s*Top Off/.test(scr) || !!h.R("[data-logkind]"), "‹ Back goes to the Log choices", `${s.toast()} · ${scr.slice(-300)}`); s.note("Back with a typed value: what it said", s.toast()); }
      s.ok(s.nlog() === n0, "nothing saved by Back");
      // and the typed pH: is it kept for the tank (test5936) when she comes back?
      await s.home(); await s.logKind("Finn's Tank", "test", {}, { save: false });
      s.note("Test form opened again after Back: pH box", String((h.R("#f_p_ph") || {}).value));
      await s.home();
    }
    // tests: the cycle in a fish-in tank, ammonia then nitrite then nitrate
    if (i % 9 === 4 && i < 60) {
      const k = Math.min(6, Math.floor(i / 9));
      const nh3 = ["1", "0.5", "0.25", "0", "0", "0", "0"][k], no2 = ["0", "0.5", "1", "0.5", "0.25", "0", "0"][k], no3 = ["0", "5", "10", "10", "20", "20", "10"][k];
      const r = await s.logKind("Finn's Tank", "test", { f_p_nh3: nh3, f_p_no2: no2, f_p_no3: no3, f_p_ph: "7.4", f_p_temp: String(76 + Math.round(s.rand() * 3)) });
      s.ok(r.ok, `test (NH3 ${nh3}, NO2 ${no2})`, r.toast);
      if (+nh3 > 0 || +no2 > 0) s.ok(/Out Of Range|Ammonia|Nitrite|⚠️/i.test(r.toast + r.warn), "an out-of-range value is said when logged", r.toast);
    }
    // the species guide: what can live with a betta?
    if (i === 20) await bettaGuide(s);
    // the free daily summary: what the phone would say
    if (i % 7 === 2) {
      const p = s.lastPlan();
      s.ok(!!p && p.free === true && p.days.every((x) => x.tasks.length === 0 && x.lines.length === 1), "Free plan: one summary line a day, no tasks", p && JSON.stringify(p.days.slice(0, 2)));
      if (p) s.note("free plan", `made ${new Date(p.made).toISOString().slice(0, 16)} · ${p.days.length} days · first ${p.days[0] && p.days[0].date + " " + p.days[0].lines[0]} · last ${p.days.length && p.days[p.days.length - 1].date}`);
    }
    // back from Christmas: what she sees
    if (d >= "2027-01-04" && !s.backSeen) {
      s.backSeen = true;
      s.note("back after 12 days: Today", today.slice(0, 400));
      s.note("back after 12 days: Tanks", sq((await (async () => { await s.home(); return s.screen(); })())).slice(0, 300));
      const body = sq(h.vis(h.w.document.body)); s.note("update banner on 1.0.9?", (body.match(/Siphon [\d.]+ Is Available[^.]*/) || ["none"])[0]);
      await moneyLook(s, "after New Year (Free): Money");
    }
    if (d === "2027-01-10" || (d > "2027-01-10" && !s.wnSeen)) {
      s.wnSeen = true;
      const body = sq(h.vis(h.w.document.body)); const m = body.match(/What's New[^]*?(Got It|Close|OK)/);
      s.note("after the update to 1.0.12: What's New card", m ? m[0].slice(0, 400) : `none · ${body.slice(0, 200)}`);
    }
    // February: the betta dies; Loss from its row
    if (d === "2027-02-08") {
      await s.openTank("Finn's Tank"); await s.tapSel("[data-ttab=livestock]", 150);
      const lb = h.R("[data-lsloss]"); s.ok(!!lb, "the betta's row has Loss");
      if (lb) { await s.tapEl(lb, 200); s.note("Loss form opened from the row", `${(h.R("#f_what") || {}).value} / count ${(h.R("#f_count") || {}).value}`); const n0 = s.nlog(); await s.tapSel("#logbtn", 350); s.ok(s.nlog() === n0 + 1, "Loss logged", s.toast()); }
      s.ok(s.lsCount("Finn's Tank", "Betta") === 0 || s.lsCount("Finn's Tank", "Betta") == null, "the betta now counts 0", String(s.lsCount("Finn's Tank", "Betta")));
      await s.home(); s.note("Tanks after the loss", sq(s.screen()).slice(0, 200));
    }
    if (d === "2027-02-14") {
      const r = await s.logKind("Finn's Tank", "expense", { bwhat: "Betta", bqty: "1", bprice: "24.99", bcat: "Fish" });
      s.ok(r.ok, "Purchase: a new betta", r.toast);
      s.note("after the 2nd betta's Purchase (Added?)", `${r.toast} · count ${s.lsCount("Finn's Tank", "Betta")}`);
      if (s.lsCount("Finn's Tank", "Betta") !== 1) { const r2 = await s.logKind("Finn's Tank", "added", { f_what_sel: "Betta", f_count: "1" }); s.note("then Livestock › Added", `${r2.toast} · count ${s.lsCount("Finn's Tank", "Betta")}`); }
      await moneyLook(s, "Money with a 2026 and a 2027 betta");
    }
  },
  async end(s) {
    await s.open("20:00", true);
    const t = s.tankModel("Finn's Tank");
    s.note("end: tank status", `${t.statusText} · wc last ${t.lastWc && (t.lastWc.date || t.lastWc)} · count ${s.lsCount("Finn's Tank", "Betta")}`);
    s.note("end: log entries", String(s.nlog()));
  },
};
async function bettaGuide(s) {
  const h = s.H;
  await s.home();
  // she looks for the species guide; where is it?
  // a beginner looks in More first
  await s.tab("more");
  let g = h.byName(/Species|Guide/);
  if (!g) { s.note("More has no Species & Plant Guide row; it's under Tanks › ⋮ More Options"); await s.tab("tanks"); await s.tapSel("#appmenu", 150); g = h.byName(/Species & Plant Guide/); }
  if (!g) { s.give("can't find the species guide from Tanks or More", h.dump().map((b) => b.name).join(" ; ").slice(0, 400)); return; }
  await s.tapEl(g, 300, "guide:open");
  const f = h.R("#sgdq") || h.RA("input").find((e) => !h.hidden(e) && /search|find/i.test((e.placeholder || "") + (e.getAttribute("aria-label") || "")));
  if (!f) { s.give("species guide: no search box", sq(s.screen()).slice(0, 300)); return; }
  h.type(f, "betta"); await h.tick(400);
  const hit = h.RA("[data-sp], [data-species], [data-spopen], .sprow, button").find((e) => !h.hidden(e) && /Betta/i.test(h.nameOf(e)) && /splendens|Betta$|Siamese|Betta,/i.test(h.nameOf(e)));
  if (!hit) { s.give("species guide: 'betta' shows no Betta to tap", sq(s.screen()).slice(0, 400)); return; }
  await s.tapEl(hit, 300, "guide:species");
  const scr = sq(s.screen()); const i0 = scr.search(/Good Tankmates|Tankmates/);
  s.note("Betta's tankmates in the guide", scr.slice(i0, i0 + 500));
  s.ok(!/Neon Tetra|Tiger Barb|Serpae|Gourami|Kribensis|Lionhead/i.test(scr.slice(i0, scr.indexOf("Bad Tankmates") > i0 ? scr.indexOf("Bad Tankmates") : i0 + 500)), "a betta's Good Tankmates name no nippers, gouramis or cichlids", scr.slice(i0, i0 + 400));
  await s.home();
}
async function moneyLook(s, tag) {
  const h = s.H; await s.tab("money"); await h.tick(150);
  s.note(tag, sq(s.screen()).slice(0, 500));
}

module.exports = { betta };

// ---------------------------------------------------------------------------------------------------------------------
// shared steps
async function editTank(s, tank, fn) {
  const h = s.H;
  if (!(await s.openTank(tank))) return { ok: false };
  if (!(await s.tapSel("#editbtn", 200))) { s.give(`no Edit Tank on ${tank}`); return { ok: false }; }
  await fn(h);
  const t = Date.now(); await s.tapSel("#edsave", 0); s.time("editTankSave", Date.now() - t); await h.tick(400);
  return { ok: true, toast: s.toast() };
}
async function addDoseRow(s, h, { what, amt, unit, every, days }) {
  await s.tapSel("[data-addrow=dose]", 120);
  const rows = h.RA("#rows_dose .erow"), r = rows[rows.length - 1];
  if (!r) { s.give("+ Add Dose made no row"); return; }
  const put = (cls, v) => { const e = r.querySelector("." + cls); if (!e) return false; e.value = v; e.dispatchEvent(new h.w.Event("input", { bubbles: true })); e.dispatchEvent(new h.w.Event("change", { bubbles: true })); return true; };
  put("r-name", what); put("r-amt", amt); if (unit) put("r-unit", unit);
  if (days) { put("r-rep", "wd"); await h.tick(40); for (const x of r.querySelectorAll(".r-wdd")) { x.checked = days.includes(+x.value); x.dispatchEvent(new h.w.Event("change", { bubbles: true })); } }
  else if (every) put("r-every", String(every));
}
async function multiLog(s, names, kind, vals = {}) {
  const h = s.H; await s.home();
  if (!(await s.tapSel("#appfab", 150))) { s.give("no + Log"); return { ok: false }; }
  if (!(await s.tapSel("#logmulti", 120))) { s.give("no Several Tanks in Log"); return { ok: false }; }
  // what's picked already (the tank you came from): clear first
  if (h.R("#lognone") && !h.R("#lognone").disabled) await s.tapSel("#lognone", 60);
  for (const n of names) { const b = h.RA("[data-logsel]").find((e) => h.sq(e.textContent) === n); if (b) await s.tapEl(b, 40); else s.note(`Several Tanks: no ${n} chip`); }
  const n0 = s.nlog();
  if (!(await s.tapSel(`[data-logkind=${kind}]`, 120))) { s.give(`Several Tanks: ${kind} not offered`); return { ok: false }; }
  if (vals.pct) await s.tapSel(`[data-lmpct='${vals.pct}']`, 40);
  const t = Date.now(); if (h.R("#lmgo")) { await s.tapSel("#lmgo", 0); s.time(`multi:${kind}`, Date.now() - t); } await h.tick(600);
  return { ok: s.nlog() > n0, added: s.nlog() - n0, toast: s.toast() };
}
async function logSale(s, tank, what, qty, price, extra = {}) { return s.logKind(tank, "sale", { swhat: what, sqty: String(qty), sprice: String(price), ...extra }); }
async function moneyText(s) { await s.tab("money"); await s.H.tick(120); return sq(s.screen()); }
const ppm = (x, d = 1) => String(Math.round(x * 10 ** d) / 10 ** d);

// ---------------------------------------------------------------------------------------------------------------------
// 2. A planted-tank nerd testing weekly (Siphon Pro lifetime through Play): two high-tech planted tanks, macros on
//    Mon/Wed/Fri and micros on Tue/Thu/Sat in fractions, a 7-value test every Sunday evening, 50% water change Sundays,
//    per-task reminders with Saturday quiet, typos fixed with Edit, a duplicate test deleted, a year long.
const planted = {
  who: "planted-tank nerd, 2 high-tech tanks, weekly 7-value tests, doses on these days in fractions, Pro lifetime", seed: 22,
  start: "2026-06-07", days: 365, build: PLAY, store: { sub: null, lifetime: true },
  async daily(s, i) {
    const d = s.day, wd = dow(d), h0 = s.H;
    if (d >= "2026-08-14" && d <= "2026-08-24") { if (d === "2026-08-14") { await s.quit(); s.log("away 11 days (sitter doses)"); } return; }
    await s.open(wd === 0 ? "19:30" : "06:40", !s.h || i % 9 === 0);
    const h = s.H;
    if (i === 0) {
      s.ok(h.w.SiphonPro.active, "Pro from the lifetime purchase", JSON.stringify(h.w.SiphonPro));
      for (const t of [{ name: "Iwagumi 60P", vol: 17, wc: 7, test: 7, preset: "planted" }, { name: "Dutch 75", vol: 75, wc: 7, test: 7, preset: "planted" }]) {
        const r = await s.addTankForm({ ...t, group: "Fish", started: "2026-05-01" }); s.ok(r.ok, `added ${t.name}`, r.toast || r.screen);
      }
      for (const t of ["Iwagumi 60P", "Dutch 75"]) {
        const big = t === "Dutch 75";
        const r = await editTank(s, t, async (h) => {
          await addDoseRow(s, h, { what: "Macros (NPK)", amt: big ? "1 1/2" : "1/2", unit: big ? "tsp" : "mL", days: [1, 3, 5] });
          await addDoseRow(s, h, { what: "Micros (CSM+B)", amt: big ? "1/16" : "1/4", unit: "tsp", days: [2, 4, 6] });
          await addDoseRow(s, h, { what: "Excel", amt: "2.5", unit: "mL", every: 1 });
        });
        s.ok(r.ok && /Saved|✅/.test(r.toast), `doses saved on ${t} (fractions, On These Days)`, r.toast);
        const rec = h.recs("tanks").find((x) => x.d.name === t);
        s.note(`${t} doses as saved`, JSON.stringify(rec && rec.d.doses));
        const fail = (rec && rec.d.doses || []).filter((x) => x.what !== "Excel" && !Array.isArray(x.weekdays));
        s.ok(!fail.length && (rec && rec.d.doses || []).length === 3, `${t}: 3 doses, two on weekdays`, JSON.stringify(rec && rec.d.doses));
      }
      s.note("a dose just added to a tank started May 1", "see the page line below (Overdue counted from the tank's start)");
      await s.openTank("Dutch 75"); s.note("Dutch 75 page with doses", sq(s.screen()).match(/Regular Doses[^]{0,400}/) ? sq(s.screen()).match(/Regular Doses[^]{0,400}/)[0] : sq(s.screen()).slice(0, 400));
      const rem = await s.reminders(true, "06:30");
      s.ok(rem.ok, "Pro reminders on", `${rem.toast} · ${rem.status}`);
      // quiet Saturdays
      const qs = h.$("remquiet"), sat = qs && qs.querySelector("[data-d='6']"); if (sat) await s.tapEl(sat, 200); else s.give("no Quiet Days in Phone Reminders (Pro)");
      s.nit = { "Iwagumi 60P": 5, "Dutch 75": 8 }; s.ph = { "Iwagumi 60P": 6.6, "Dutch 75": 6.8 }; s.kh = { "Iwagumi 60P": 2, "Dutch 75": 4 };
      return;
    }
    // every morning: Today › Log All (the doses due; Excel daily)
    const due = await s.dueNow();
    if (/Dose|Macros|Micros|Excel/.test(due)) {
      const r = await s.logAllToday();
      s.ok(r.added >= 1, "Today › Log All logged the doses", `${r.groups} groups, +${r.added} · ${r.toast}`);
      if (i % 30 === 1) s.note("Today before Log All", due.slice(0, 300));
      const after = (await s.dueNow()).replace(/Done Today[^]*/, ""); s.ok(!/Macros|Micros|Excel/.test(after), "nothing left on Today after Log All", after.slice(0, 300));
    }
    if (i === 2) { const e = h.recs("log").filter((x) => x.d.type === "dose" && /Micros/.test(x.d.what || "")).map((x) => `${x.summary} amount=${x.d.amount}`); s.note("Micros 1/16 tsp as logged by Log All", e.join(" ‖ ")); }
    // the dose plan matches the weekday: macros Mon/Wed/Fri, micros Tue/Thu/Sat
    if (i < 40) { const m = /Macros/.test(due), mi = /Micros/.test(due); s.ok(m === [1, 3, 5].includes(wd) || (i < 3), `Macros due only on Mon/Wed/Fri (${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][wd]})`, due.slice(0, 200)); s.ok(mi === [2, 4, 6].includes(wd) || i < 3, `Micros due only on Tue/Thu/Sat (${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][wd]})`, due.slice(0, 200)); }
    // nitrate builds a little each day; a water change halves it
    for (const t of ["Iwagumi 60P", "Dutch 75"]) s.nit[t] += t === "Dutch 75" ? 2.2 : 1.4;
    // Sunday evening: test both, then 50% water change, trim every other week
    if (wd === 0) {
      for (const t of ["Iwagumi 60P", "Dutch 75"]) {
        s.ph[t] = Math.max(6.0, Math.min(7.4, s.ph[t] + (s.rand() - 0.5) * 0.3)); s.kh[t] = Math.max(0, s.kh[t] + (s.rand() < 0.2 ? -1 : s.rand() < 0.2 ? 1 : 0));
        let no3 = ppm(s.nit[t], 0);
        const typo = i === 42 && t === "Dutch 75"; if (typo) no3 = no3 + "0"; // 220 for 22
        const r = await s.logKind(t, "test", { f_p_temp: String(76 + Math.round(s.rand() * 3)), f_p_ph: ppm(s.ph[t]), f_p_nh3: "0", f_p_no2: "0", f_p_no3: no3, f_p_gh: String(5 + Math.round(s.rand() * 2)), f_p_kh: String(s.kh[t]) });
        s.ok(r.ok, `weekly test ${t} (NO3 ${no3})`, r.toast);
        if (+no3 > 20) s.ok(/Nitrate|Out Of Range/i.test(r.toast), "a nitrate over 20 is said when logged", r.toast);
        if (typo) {
          s.note("typo 10x nitrate: toast", r.toast);
          const e = await s.editLatest(async (h) => { const f = h.RA("input").find((x) => !h.hidden(x) && /no3|Nitrate/i.test((x.id || "") + (x.getAttribute("aria-label") || ""))); if (f) h.type(f, ppm(s.nit[t], 0)); else s.give("Edit Entry: no Nitrate box", h.RA("input").filter((x) => !h.hidden(x)).map((x) => x.id).join(",")); });
          const last = h.recs("log").filter((x) => x.d.type === "test" && x.d.tank === "dutch-75" || /Dutch 75/.test(x.summary)).sort((a, b) => (b.d.sortKey || 0) - (a.d.sortKey || 0))[0];
          s.ok(e.ok && last && +((last.d.extra || {}).p_no3 ?? last.d.p_no3) === +ppm(s.nit[t], 0), "Edit Entry fixes the nitrate", `${e.toast} · ${last && JSON.stringify(last.d.extra)}`);
        }
      }
      // a duplicate test logged by mistake (twice the same form, a minute apart), then deleted from the Log tab
      if (i === 70) {
        s.at("19:45"); const r = await s.logKind("Iwagumi 60P", "test", { f_p_no3: ppm(s.nit["Iwagumi 60P"], 0), f_p_ph: ppm(s.ph["Iwagumi 60P"]) });
        s.note("second test the same evening", r.toast);
        const del = await s.deleteLatest(); s.ok(del.ok, "deleted the duplicate test (tap twice)", del.toast);
      }
      if (i > 7) {
        for (const t of ["Iwagumi 60P", "Dutch 75"]) {
          const r = await s.quickWc(t, 50); s.ok(r.ok, `50% water change ${t}`, r.toast); s.nit[t] *= 0.5;
          if (i % 14 === 0) { const r2 = await s.logKind(t, "trim", { fnote: "trimmed stems" }); s.ok(r2.ok, `trim ${t}`, r2.toast); }
        }
      }
      // the Water tab after 8 weeks: graph, insights (Pro), falling / swing warnings
      if (i === 56 || i === 182 || i === 357) {
        await s.openTank("Dutch 75"); await s.tapSel("[data-ttab=water]", 200);
        const w = sq(s.screen()); const k = w.indexOf("Graph");
        s.note(`Dutch 75 Water tab after ${i} days`, w.slice(k, k + 900));
        s.ok(/Insight|a day|Days Until|Change Water Every/i.test(w), "Pro water insights show after weeks of tests (nitrate rising between changes)", w.slice(k, k + 400));
        const ov = h.R("[data-wover]"); s.ok(!!ov, "Graph Overlay (Pro) is offered");
      }
    }
    // the reminder plan (Pro): one task per thing due, quiet Saturday
    if (i % 15 === 3) {
      const p = s.lastPlan();
      s.ok(p && !p.free && p.days.some((x) => x.tasks.length), "Pro plan has per-task reminders", p && JSON.stringify(p.days[0]).slice(0, 300));
      if (p) { const sat = p.days.filter((x) => new Date(x.at).getDay() === 6); s.ok(sat.every((x) => !x.remind), "no reminder on a quiet Saturday", JSON.stringify(sat.map((x) => [x.date, x.remind]))); }
      if (p) s.note("Pro plan", `${p.days.length} days · ${p.days.slice(0, 3).map((x) => `${x.date} ${x.remind ? "🔔" : "🔕"} ${x.lines.join(" / ").slice(0, 120)} [${x.tasks.length} tasks]`).join(" ‖ ")}`);
    }
    // the size of the phone's data and the time to start, now and then
    if (i % 60 === 59) s.note("data", `${JSON.stringify(s.sizes())} · ${s.nlog()} log entries`);
  },
  async end(s) {
    await s.open("20:00", true);
    for (const t of ["Iwagumi 60P", "Dutch 75"]) { const m = s.tankModel(t); s.note(`end ${t}`, `${m.statusText} · tests ${(m.tests || []).length} · ${JSON.stringify((m.doseAll || []).map((x) => [x.what, x.next, x.wdTxt || x.every]))}`); }
    await s.tab("log"); s.note("Log tab (a year in)", sq(s.screen()).slice(0, 300));
  },
};

// ---------------------------------------------------------------------------------------------------------------------
// 3. A 30-tank fish room (Siphon Pro yearly, renewing): every tank fed daily from Today's Log All, racks changed with Log
//    For Several Tanks, sales twice a week. The scale and speed one: timings as the log grows.
const ROOM = Array.from({ length: 30 }, (_, i) => `${["A", "B", "C"][Math.floor(i / 10)]}${(i % 10) + 1}`);
const fishroom = {
  who: "30-tank fish room, daily Log All, rack water changes, sales twice a week, Pro yearly", seed: 33,
  start: "2026-10-01", days: 120, build: PLAY, store: { sub: { plan: "yearly", expires: "2027-09-30T00:00:00Z", willCancel: false }, lifetime: false },
  async daily(s, i) {
    const d = s.day, wd = dow(d);
    await s.open("06:15", !s.h || i % 7 === 0);
    const h = s.H;
    if (i === 0) {
      s.ok(h.w.SiphonPro.active, "Pro from the yearly subscription", JSON.stringify(h.w.SiphonPro));
      const t0 = Date.now();
      for (const n of ROOM) {
        const r = await s.addTankForm({ name: n, vol: n[0] === "A" ? 10 : n[0] === "B" ? 20 : 29, wc: 7, feed: 1, group: n[0] === "C" ? "Shrimp" : "Fish", food: "Repashy" });
        if (!r.ok) { s.ok(false, `added ${n}`, r.toast || r.screen); break; }
      }
      s.note("30 tanks added through the form", `${Math.round((Date.now() - t0) / 1000)} s wall (jsdom) · ${h.list("tanks").length} tanks`);
      for (const n of ROOM.slice(0, 20)) { const r = await s.logKind(n, "added", { f_what: n[0] === "A" ? "Endler Livebearer" : "Corydoras Sterbai", f_count: String(20 + Math.floor(s.rand() * 30)) }); if (!r.ok) s.ok(false, `stock ${n}`, r.toast); }
      for (const n of ROOM.slice(20)) { const r = await s.logKind(n, "added", { f_what: "Neocaridina Red Cherry", f_count: "50" }); if (!r.ok) s.ok(false, `stock ${n}`, r.toast); }
      return;
    }
    // every morning: feed every tank from Today
    const tt = Date.now(); const due = await s.dueNow(); s.time("today:render", Date.now() - tt);
    const r = await s.logAllToday();
    s.ok(r.added >= 30 || !/Feed/.test(due), "Log All fed every tank", `${r.groups} groups +${r.added} · ${r.toast}`);
    // Wednesday: rack A; Thursday: rack B; Friday: rack C (Log For Several Tanks)
    const rack = { 3: "A", 4: "B", 5: "C" }[wd];
    if (rack) { const m = await multiLog(s, ROOM.filter((n) => n[0] === rack), "wc", { pct: 30 }); s.ok(m.ok && m.added === 10, `rack ${rack} water change for 10 tanks`, `${m.added} · ${m.toast}`); }
    // sales Tue and Sat
    if (wd === 2 || wd === 6) {
      const n = s.pick(ROOM.slice(0, 20)), what = n[0] === "A" ? "Endler Livebearer" : "Corydoras Sterbai", have = s.lsCount(n, what);
      if (have > 6) { const q = 2 + Math.floor(s.rand() * 4); const sr = await logSale(s, n, what, q, (q * 4.5).toFixed(2), { sbuyer: s.pick(["Mike", "Auction", "Sara"]), sfee: wd === 6 ? "3" : "" }); s.ok(sr.ok && s.lsCount(n, what) === have - q, `sale of ${q} ${what} from ${n} lowers the count`, `${sr.toast} · ${have} → ${s.lsCount(n, what)}`); }
    }
    // the speed of the screens as the log grows
    if (i % 10 === 0) {
      let t = Date.now(); await s.tab("tanks"); s.time("tab:tanks@" + i, Date.now() - t);
      t = Date.now(); await s.openTank("B5"); s.time("openTank@" + i, Date.now() - t);
      t = Date.now(); await s.tab("log"); s.time("tab:log@" + i, Date.now() - t);
      t = Date.now(); await s.tab("money"); s.time("tab:money@" + i, Date.now() - t);
      t = Date.now(); await s.tab("today"); s.time("tab:today@" + i, Date.now() - t);
      t = Date.now(); s.H.card()._render(); s.time("render@" + i, Date.now() - t);
      s.note(`day ${i}`, `${s.nlog()} entries · ${JSON.stringify(s.sizes())} · cold start ${s.H.bootMs} ms`);
    }
  },
  async end(s) {
    await s.open("20:00", true);
    s.note("end", `${s.nlog()} entries · ${JSON.stringify(s.sizes())} · cold start ${s.H.bootMs} ms`);
    const t = Date.now(); const a = s.H.card()._model(); s.note("model build", `${Date.now() - t} ms`);
  },
};

module.exports.planted = planted; module.exports.fishroom = fishroom;

// log a kind that isn't one of Log Something's tiles (Count, Birth, Berried, Molt): open a form, then pick it in What To Log
async function logEv(s, tank, ev, fields = {}) {
  const h = s.H;
  const r0 = await s.logKind(tank, "note", {}, { save: false }); if (!r0.ok) return r0;
  const sel = h.R("#ev"); if (!sel || ![...sel.options].some((o) => o.value === ev)) { s.give(`What To Log has no ${ev}`, sel && [...sel.options].map((o) => o.value).join(",")); return { ok: false }; }
  sel.value = ev; sel.dispatchEvent(new h.w.Event("change", { bubbles: true })); await h.tick(150);
  for (const [k, v] of Object.entries(fields)) {
    const ss = h.R(`#${k}_sel`);
    if (ss && !h.hidden(ss)) { const o = [...ss.options].find((x) => x.value.toLowerCase() === String(v).toLowerCase()); if (o) { s.set(`${k}_sel`, o.value); continue; } s.set(`${k}_sel`, "__other__"); }
    if (!s.set(k, v)) s.note(`form ${ev}: no box ${k}`);
  }
  const n0 = s.nlog(); await s.tapSel("#logbtn", 350);
  return { ok: s.nlog() > n0, toast: s.toast() };
}

// ---------------------------------------------------------------------------------------------------------------------
// 4. A shrimp breeder (Pro monthly, renewing): six 10 gal racks, births and berried females, a recount each month, weekly
//    sales with fees, losses, a Planned tank set up later with shrimp moved into it, TDS and GH off target in the crystals.
const LINES = { R1: "Blue Dream", R2: "Bloody Mary", R3: "Orange Sakura", R4: "Crystal Red" };
const shrimp = {
  who: "shrimp breeder, 6 racks, births, recounts, sales with fees, a Planned tank, Pro monthly", seed: 44,
  start: "2026-08-01", days: 200, build: PLAY, store: { sub: { plan: "monthly", expires: "2027-12-31T00:00:00Z", willCancel: false }, lifetime: false },
  async daily(s, i) {
    const d = s.day, wd = dow(d);
    if (i > 0 && s.rand() < 0.08) return;
    await s.open("21:10", !s.h || i % 8 === 0);
    const h = s.H;
    if (i === 0) {
      s.cnt = {};
      for (const [n, line] of Object.entries(LINES)) {
        const r = await s.addTankForm({ name: n, group: "Shrimp", vol: 10, wc: 7, feed: 2, test: 7, preset: n === "R4" ? "caridina" : "neo" });
        s.ok(r.ok, `added ${n}`, r.toast || r.screen);
        const a = await s.logKind(n, "added", { f_what: line, f_count: n === "R4" ? "20" : "30" }); s.ok(a.ok, `stocked ${n} with ${line}`, a.toast);
        s.cnt[n] = n === "R4" ? 20 : 30;
      }
      const g = await s.addTankForm({ name: "R5 Grow Out", group: "Shrimp", vol: 10, wc: 7 }); s.ok(g.ok, "added R5", g.toast);
      const p = await s.addTankForm({ name: "R6", group: "Shrimp", vol: 10, wc: 7, planned: true }); s.ok(p.ok, "added R6 as Planned", p.toast);
      await s.home(); const sc = sq(s.screen());
      s.note("Tanks with a Planned tank", sc.slice(0, 400));
      s.ok(/Planned/.test(sc), "the Planned tank is listed as Planned", sc.slice(0, 300));
      s.ok(/\b6\s*Tanks\b|^Siphon: Tanks6/.test(sc) || !/\b7\s*Tanks/.test(sc), "the Planned tank isn't counted as a running tank", sc.slice(0, 120));
      await s.tapSel("[data-kview=cards]", 150); const cards = sq(s.screen()); s.note("Photo Cards view with a Planned tank", cards.slice(cards.indexOf("Planned") - 50, cards.indexOf("Planned") + 200));
      await s.tapSel("[data-kview=list]", 150);
      return;
    }
    // feed every other day, all racks at once (Several Tanks)
    if (i % 2 === 0) { const m = await multiLog(s, Object.keys(LINES).concat(["R5 Grow Out"]), "feed"); s.ok(m.ok && m.added === 5, "fed 5 racks at once", `${m.added} · ${m.toast}`); }
    // Saturday: water changes on every rack, a test on each
    if (wd === 6) {
      const m = await multiLog(s, Object.keys(LINES).concat(["R5 Grow Out"]), "wc", { pct: 10 }); s.ok(m.ok, "weekly 10% on 5 racks", m.toast);
      for (const n of Object.keys(LINES)) {
        const cr = n === "R4"; const tds = cr ? String(150 + Math.round(s.rand() * 60)) : String(180 + Math.round(s.rand() * 40)), gh = cr ? String(5 + Math.round(s.rand() * 2)) : "7";
        const r = await s.logKind(n, "test", { f_p_tds: tds, f_p_gh: gh, f_p_kh: cr ? "0" : "3", f_p_ph: cr ? "6.2" : "7.2", f_p_temp: "72" });
        if (!r.ok) s.ok(false, `test ${n}`, r.toast);
        if (cr && (+tds > 160 || +gh > 6)) { s.ok(/Out Of Range|⚠️/.test(r.toast), `crystal rack: TDS ${tds} / GH ${gh} said as out of range`, r.toast); }
        if (i === 6 && n === "R1") s.note("shrimp test form boxes", h.RA("input").filter((x) => !h.hidden(x) && /^f_p_/.test(x.id)).map((x) => x.id).join(","));
      }
    }
    // births / berried
    if (i % 9 === 4) {
      const n = s.pick(["R1", "R2", "R3"]), born = 8 + Math.floor(s.rand() * 15);
      await s.openTank(n); await s.tapSel("[data-ttab=livestock]", 120);
      const b = h.R(`[data-brlog=birth][data-brrow='${LINES[n]}']`) || h.R("[data-brlog=birth]");
      if (!b) s.give(`no Births on ${n}'s livestock`); else { await s.tapEl(b, 200); s.set("f_count", String(born)); const n0 = s.nlog(); await s.tapSel("#logbtn", 350); if (s.nlog() > n0) s.cnt[n] += born; s.ok(s.nlog() > n0, `births ${born} in ${n}`, s.toast()); }
      s.ok(s.lsCount(n, LINES[n]) === s.cnt[n], `${n} counts ${s.cnt[n]} after births`, `app says ${s.lsCount(n, LINES[n])}`);
    }
    if (i % 11 === 6) { const n = s.pick(["R1", "R2"]); const r = await logEv(s, n, "berried", { f_what: LINES[n], f_count: String(2 + Math.floor(s.rand() * 4)) }); s.ok(r.ok, `berried in ${n}`, r.toast); s.ok(s.lsCount(n, LINES[n]) === s.cnt[n], `berried doesn't change ${n}'s count`, `${s.lsCount(n, LINES[n])} vs ${s.cnt[n]}`); }
    // losses from the row
    if (i % 13 === 7) {
      const n = s.pick(Object.keys(LINES)); await s.openTank(n); await s.tapSel("[data-ttab=livestock]", 120);
      const lb = h.R(`[data-lsloss='${LINES[n]}']`); if (!lb) s.give(`no Loss on ${n}'s ${LINES[n]}`); else { await s.tapEl(lb, 200); const k = 1 + Math.floor(s.rand() * 3); s.set("f_count", String(k)); const n0 = s.nlog(); await s.tapSel("#logbtn", 350); if (s.nlog() > n0) s.cnt[n] -= k; }
      s.ok(s.lsCount(n, LINES[n]) === s.cnt[n], `${n} counts ${s.cnt[n]} after a loss`, `app says ${s.lsCount(n, LINES[n])}`);
    }
    // a monthly recount: the colony is bigger than the log knows
    if (d.slice(8) === "01") {
      const n = s.pick(["R1", "R2", "R3"]), real = s.cnt[n] + 10 + Math.floor(s.rand() * 20);
      const r = await logEv(s, n, "count", { f_what: LINES[n], f_count: String(real) }); s.ok(r.ok, `recount ${n}: ${real}`, r.toast); if (r.ok) s.cnt[n] = real;
      s.ok(s.lsCount(n, LINES[n]) === real, `${n} reads the recount`, `app ${s.lsCount(n, LINES[n])}`);
    }
    // weekly sale with fees
    if (wd === 0) {
      const n = s.pick(["R1", "R2", "R3"]), q = 10, have = s.lsCount(n, LINES[n]);
      if (have >= 15) {
        const r = await logSale(s, n, LINES[n], q, "30", { sbuyer: s.pick(["Jen", "Tom", "Ana", "jen"]), splatform: "Facebook", sfee: "4.5" });
        s.ok(r.ok, `sale of 10 ${LINES[n]}`, r.toast); if (r.ok) s.cnt[n] -= q;
        s.ok(s.lsCount(n, LINES[n]) === s.cnt[n], `${n} counts ${s.cnt[n]} after the sale`, `app ${s.lsCount(n, LINES[n])}`);
        s.money = (s.money || 0) + 30 - 4.5;
      }
    }
    // the Planned tank set up on day 60, then 20 Blue Dream moved into it
    if (i === 60) {
      const r = await editTank(s, "R6", async (h) => { const c = h.R("#ed_planned"); if (c && c.checked) { c.click(); await h.tick(60); } });
      s.ok(r.ok, "R6 set up (Planned off)", r.toast);
      await s.home(); s.note("Tanks after setting R6 up", sq(s.screen()).slice(0, 300));
      await s.openTank("R1"); await s.tapSel("#movebtn", 200);
      s.note("Move Livestock form", sq(h.vis(h.R("#ov") || h.root())).slice(0, 400) + " · " + h.RA("#ov input, #ov select").map((e) => `${e.id}[${e.tagName}]`).join(","));
      const to = h.RA("#ov select").find((e) => [...e.options].some((o) => o.textContent.trim() === "R6"));
      if (!to) s.give("Move: R6 isn't offered as a destination", h.RA("#ov select").map((e) => [...e.options].map((o) => o.textContent).join("/")).join(" ; "));
      else {
        to.value = [...to.options].find((o) => o.textContent.trim() === "R6").value; to.dispatchEvent(new h.w.Event("change", { bubbles: true })); await h.tick(80);
        const cnt = h.RA("#ov input").find((e) => !h.hidden(e) && /count|how many/i.test(e.id + (e.getAttribute("aria-label") || "")));
        if (cnt) h.type(cnt, "20"); else s.note("Move: no How Many box", h.RA("#ov input").map((e) => e.id).join(","));
        const go = h.byName(/^(Move|Save)/, h.R("#ov")); if (go) { const n0 = s.nlog(); await s.tapEl(go, 400); s.note("Move", `${s.toast()} · +${s.nlog() - n0} entries`); }
        s.ok(s.lsCount("R6", "Blue Dream") === 20 && s.lsCount("R1", "Blue Dream") === s.cnt.R1 - 20, "Move: 20 Blue Dream from R1 to R6", `R1 ${s.lsCount("R1", "Blue Dream")} (was ${s.cnt.R1}) · R6 ${s.lsCount("R6", "Blue Dream")}`);
        s.cnt.R1 = s.lsCount("R1", "Blue Dream");
      }
    }
    if (i % 50 === 49) { const m = await moneyText(s); s.note("Money", m.slice(0, 300)); }
  },
  async end(s) {
    await s.open("21:00", true);
    for (const n of Object.keys(LINES)) s.ok(s.lsCount(n, LINES[n]) === s.cnt[n], `end: ${n} counts what the breeder knows (${s.cnt[n]})`, `app ${s.lsCount(n, LINES[n])}`);
    const m = await moneyText(s); s.note("end Money", m.slice(0, 400));
    s.note("end", `${s.nlog()} entries · ${JSON.stringify(s.sizes())}`);
  },
};

// ---------------------------------------------------------------------------------------------------------------------
// 5. A reef-curious freshwater keeper (Siphon Free): two freshwater tanks and a Planned 40 gal reef, the guide for
//    clownfish and corals, Will It Fit? in the wrong tank, then she tries to set the reef up while at 3 tanks.
const reef = {
  who: "reef-curious freshwater keeper, 2 FW tanks and a Planned reef, Siphon Free", seed: 55,
  start: "2026-12-01", days: 120, build: PLAY,
  async daily(s, i) {
    const d = s.day, wd = dow(d);
    if (i > 0 && s.rand() < 0.3) return;
    await s.open("18:30", !s.h || i % 10 === 0);
    const h = s.H;
    if (i === 0) {
      await s.addTankGuide({ name: "Community 29", kind: "community", vol: 29, wc: 7 });
      for (const t of [{ name: "Shrimp 10", group: "Shrimp", vol: 10, wc: 14 }, { name: "Reef 40B", group: "Other", vol: 40, wc: 7, planned: true, preset: "marine" }]) { const r = await s.addTankForm(t); s.ok(r.ok, `added ${t.name}`, r.toast || r.screen); }
      await s.home(); s.note("Tanks with a Planned reef", sq(s.screen()).slice(0, 400));
      // a 3rd running tank: allowed? (Planned isn't running)
      const q = await s.addTankForm({ name: "QT 5", group: "Fish", vol: 5, wc: 7 });
      s.note("a 3rd running tank while one Planned (Free)", `${q.ok} · ${q.toast} · ${q.screen || ""}`);
      await s.interrupts();
      return;
    }
    if (s.rand() < 0.5) await s.quickFeed("Community 29");
    if (/Water Change/.test(await s.dueNow())) { await s.quickWc("Community 29", 25); await s.quickWc("Shrimp 10", 25); }
    if (i === 5 || i === 40) {
      // the guide: clownfish and a coral
      await s.home(); await s.tapSel("#appmenu", 150); const g = h.byName(/Species & Plant Guide/);
      if (!g) { s.give("no Species & Plant Guide in Tanks › ⋮"); } else {
        await s.tapEl(g, 300); await h.tick(400);
        for (const q of ["clownfish", "zoanthid", "cleaner shrimp", "salt"]) {
          const f = h.R("#sgdq");
          if (!f) { s.give("guide: no search box", sq(s.screen()).slice(-300)); break; }
          h.type(f, q); await h.tick(300);
          const scr = sq(s.screen()); const k = scr.indexOf("Species & Plant Guide");
          s.note(`guide search "${q}"`, scr.slice(k, k + 300));
        }
        await s.home();
      }
    }
    if (i === 12) {
      // Will It Fit? a clownfish in the community tank
      await s.openTank("Community 29"); await s.tapSel("#tpmenu", 150);
      const w = h.byName(/Will It Fit/); if (!w) { s.give("no Will It Fit? in the tank's ⋮", h.dump().map((b) => b.name).slice(-20).join(" ; ")); }
      else {
        await s.tapEl(w, 300); const f = h.R("#fitq"); if (f) { h.type(f, "clown"); await h.tick(300); const hit = h.RA("#fitres button").find((e) => /Clown/i.test(e.textContent)); if (hit) { await s.tapEl(hit, 300); s.note("Will It Fit? Ocellaris Clownfish in a freshwater 29", sq(h.vis(h.R("#ov") || h.root())).slice(0, 600)); s.ok(/salt|marine|reef|brackish|Won't|No\b/i.test(sq(h.vis(h.R("#ov") || h.root()))), "Will It Fit? says a clownfish can't go in a freshwater tank", sq(h.vis(h.R("#ov") || h.root())).slice(0, 400)); } else s.give("Will It Fit?: no clownfish result", sq(h.vis(h.R("#ov"))).slice(0, 300)); }
        await s.home();
      }
    }
    if (i === 90 || i === 91) {
      // the reef is set up: Planned off, with 3 tanks already running (Free)
      const r = await editTank(s, "Reef 40B", async (h) => { const c = h.R("#ed_planned"); if (c && c.checked) { c.click(); await h.tick(60); } });
      const ps = h.$("prosheet"), up = ps && !h.hidden(ps);
      s.note("setting the Planned reef up as a 4th running tank (Free)", `${r.toast} · Pro sheet ${up ? sq(h.vis(ps)).slice(0, 200) : "no"} · card ${sq(h.vis(h.R("#ov") || h.root())).slice(0, 250)}`);
      const rec = h.recs("tanks").find((x) => x.d.name === "Reef 40B");
      s.ok(!rec || rec.d.planned === true || up || /Pro|3 Tanks|Free/.test(r.toast), "Free at 3 running tanks: setting a Planned tank up is refused or asks for Pro", `planned now ${rec && rec.d.planned} · ${r.toast}`);
      s.keepPro = false; await s.interrupts(); await s.home();
      await s.home(); s.note("Tanks after", sq(s.screen()).slice(0, 300));
    }
  },
  async end(s) { await s.open("20:00", true); await s.home(); s.note("end Tanks", sq(s.screen()).slice(0, 400)); },
};

// ---------------------------------------------------------------------------------------------------------------------
// 6. A forgetful weekend keeper (Siphon Free): two tanks, opens Siphon on Saturdays (sometimes Sunday), logs what he
//    did midweek with the date set back, and twice disappears for five weeks. The daily summary is on.
const weekend = {
  who: "forgetful weekend keeper, 2 tanks, Saturdays only, backdates entries, two 5-week gaps, Siphon Free", seed: 66,
  start: "2026-09-05", days: 270, build: PLAY,
  async daily(s, i) {
    const d = s.day, wd = dow(d);
    const gap = (d >= "2026-10-18" && d <= "2026-11-27") || (d >= "2027-02-07" && d <= "2027-03-19");
    if (i > 0 && (gap || !(wd === 6 && s.rand() < 0.8 || wd === 0 && s.rand() < 0.3))) { if (s.h && i % 7 === 3) await s.quit(); return; }
    await s.open(wd === 6 ? "10:30" : "16:00", true);
    const h = s.H;
    if (i === 0) {
      for (const t of [{ name: "Living Room 55", group: "Fish", vol: 55, wc: 14 }, { name: "Kids 10", group: "Fish", vol: 10, wc: 7 }]) { const r = await s.addTankForm(t); s.ok(r.ok, `added ${t.name}`, r.toast || r.screen); }
      const rem = await s.reminders(true, "09:00"); s.ok(rem.ok, "daily summary on", rem.toast);
      return;
    }
    const due = await s.dueNow();
    if (s.lastOpen && s.lastOpen < addDays(d, -20)) {
      s.note(`back after ${Math.round((new Date(d) - new Date(s.lastOpen)) / 864e5)} days: Today`, due.slice(0, 400));
      await s.home(); s.note("back: Tanks", sq(s.screen()).slice(0, 300));
      const p = s.plansBefore; if (p) { const last = p.days.length ? p.days[p.days.length - 1].date : "(none)"; s.note("the last reminder plan before the gap", `made ${new Date(p.made).toISOString().slice(0, 10)} · ${p.days.length} days · last reminder ${last} · then nothing until he opened Siphon on ${d}`); s.ok(last >= addDays(d, -1), "reminders kept coming while he was away (the tanks were overdue all along)", `last reminder day ${last}, back ${d}`); }
    }
    s.lastOpen = d;
    // he did the Kids 10 water change on Wednesday: logs it with the date set back
    const wed = addDays(d, wd === 6 ? -3 : -4);
    if (s.rand() < 0.7) { const r = await s.logKind("Kids 10", "wc", { f_pct: "25", fdate: wed }); s.ok(r.ok, `Kids 10 water change dated ${wed}`, r.toast); const t = s.tankModel("Kids 10"); s.ok(t && (t.lastWc && (t.lastWc.date || t.lastWc._d && t.lastWc._d.date || String(t.lastWc)).includes(wed) || /In \dd|In 1d|Water Change In/.test(t.statusText)), "the backdated change counts from Wednesday", `${t && t.statusText}`); }
    if (/Living Room 55/.test(due) && s.rand() < 0.75) { const r = await s.quickWc("Living Room 55", 50); s.ok(r.ok, "big tank 50%", r.toast); }
    if (d.slice(8) <= "07" && s.rand() < 0.6) { const r = await s.logKind("Living Room 55", "test", { f_p_ph: "7.8", f_p_no3: String(20 + Math.round(s.rand() * 30)), f_p_temp: "77" }); s.ok(r.ok, "monthly test", r.toast); }
    // before a gap: remember the plan the phone holds
    s.plansBefore = s.lastPlan();
  },
  async end(s) { await s.open("10:30", true); s.note("end Today", (await s.dueNow()).slice(0, 300)); },
};

// ---------------------------------------------------------------------------------------------------------------------
// 7. A Siphon Free user at the 3-tank limit: three tanks, a 4th refused, archive one to make room, sales in 2026 that
//    become last year's Money on January 1.
const free3 = {
  who: "Siphon Free at the 3-tank limit, archives to make room, Money across the new year", seed: 77,
  start: "2026-11-15", days: 150, build: PLAY,
  async daily(s, i) {
    const d = s.day, wd = dow(d);
    if (i > 0 && s.rand() < 0.35) return;
    await s.open("19:00", !s.h || i % 6 === 0);
    const h = s.H;
    if (i === 0) {
      for (const n of ["Guppy 20", "Pleco 40", "Nano 5"]) { const r = await s.addTankForm({ name: n, group: "Fish", vol: +n.split(" ")[1], wc: 7 }); s.ok(r.ok, `added ${n}`, r.toast || r.screen); }
      await s.logKind("Guppy 20", "added", { f_what: "Guppy", f_count: "12" });
      s.keepPro = true;
      const r4 = await s.addTankForm({ name: "Betta 3", group: "Fish", vol: 3, wc: 7 });
      const ps = h.$("prosheet"); const why = sq(h.vis(ps && !h.hidden(ps) ? ps : h.R("#ov") || h.root())).slice(0, 300);
      s.ok(!r4.ok, "a 4th tank on Siphon Free is refused", `${r4.toast} · ${why}`);
      s.note("what the 4th tank shows", `${r4.toast} · ${why}`);
      s.keepPro = false; await s.interrupts(); await s.home();
      return;
    }
    if (s.rand() < 0.5) await s.quickFeed("Guppy 20");
    const due = await s.dueNow();
    for (const n of ["Guppy 20", "Pleco 40", "Nano 5"]) if (due.includes(n) && s.rand() < 0.7) await s.quickWc(n, 30);
    // guppies breed: births, then sales in November / December
    if (i % 10 === 3) { await s.openTank("Guppy 20"); await s.tapSel("[data-ttab=livestock]", 120); const b = h.R("[data-brlog=birth]"); if (b) { await s.tapEl(b, 200); s.set("f_count", "15"); await s.tapSel("#logbtn", 350); } }
    if (i % 7 === 5 && (s.lsCount("Guppy 20", "Guppy") || 0) > 15) { const r = await logSale(s, "Guppy 20", "Guppy", 6, "18", { sbuyer: "LFS" }); s.ok(r.ok, "guppy sale", r.toast); (s.sales = s.sales || []).push([d, 18]); }
    // archive Nano 5 on day 20, then the 4th tank fits
    if (i === 20) {
      await s.openTank("Nano 5"); await s.tapSel("#tpmenu", 150);
      const ab = h.R("#archbtn") || h.byName(/Archive/);
      if (!ab) s.give("no Archive on Nano 5's page", h.dump().map((b) => b.name).slice(-15).join(" ; "));
      else { await s.tapEl(ab, 200); const again = h.R("#archbtn") || h.byName(/Archive|Tap Again|Yes/); if (again && /Again|Sure|Yes|Archive/.test(h.nameOf(again))) await s.tapEl(again, 300); s.note("archive Nano 5", s.toast()); }
      const r = await s.addTankForm({ name: "Betta 3", group: "Fish", vol: 3, wc: 7 }); s.ok(r.ok, "after archiving one, a new 3rd tank fits", `${r.toast} ${r.screen || ""}`);
      await s.interrupts();
    }
    // the new year: last year's money
    if (d >= "2027-01-01" && !s.nySeen) {
      s.nySeen = true;
      const m = await moneyText(s); s.note("Money on the first day of 2027 (Free)", m.slice(0, 500));
      const tot = (s.sales || []).filter((x) => x[0] < "2027").reduce((a, x) => a + x[1], 0);
      s.ok(/Last Year|2026/.test(m), "January's Money says what last year made (free)", `sold $${tot} in 2026 · ${m.slice(0, 300)}`);
      // Export 2026: free may export any year
      await s.home();
    }
  },
  async end(s) { await s.open("19:00", true); const m = await moneyText(s); s.note("end Money", m.slice(0, 400)); },
};

// ---------------------------------------------------------------------------------------------------------------------
// 8. A Pro user whose monthly subscription lapses: six tanks and per-task reminders; she cancels in January, Pro ends on
//    Feb 14 (the app closed that day), she picks 3 tanks, tries to log on a paused one, then subscribes again on May 1.
const lapsed = {
  who: "Pro monthly that lapses (cancelled, ends Feb 14), keeps 3 tanks, subscribes again May 1", seed: 88,
  start: "2026-12-01", days: 200, build: PLAY, store: { sub: { plan: "monthly", expires: "2027-01-01T00:00:00Z", willCancel: false }, lifetime: false },
  async daily(s, i) {
    const d = s.day, st = s.phone.store;
    // the store: renews monthly; cancelled on Jan 20 (runs to Feb 14); bought again May 1 (through the Pro sheet)
    if (st.sub && d >= st.sub.expires.slice(0, 10) && !st.sub.willCancel) st.sub.expires = `${addDays(st.sub.expires.slice(0, 10), 31)}T00:00:00Z`;
    if (d === "2027-01-20") { st.sub = { plan: "monthly", expires: "2027-02-14T00:00:00Z", willCancel: true }; s.log("store: subscription cancelled, runs until Feb 14"); }
    if (i > 0 && s.rand() < 0.15 && d !== "2027-02-14" && d !== "2027-05-01") return;
    await s.open("07:10", !s.h || i % 5 === 0 || d === "2027-02-14");
    const h = s.H;
    if (i === 0) {
      s.ok(h.w.SiphonPro.active, "Pro from the monthly subscription", JSON.stringify(h.w.SiphonPro));
      for (const n of ["Main 75", "Shell Dwellers", "Plant 20", "Breeder 1", "Breeder 2", "Quarantine"]) { const r = await s.addTankForm({ name: n, group: "Fish", vol: 20, wc: 7, feed: 1 }); s.ok(r.ok, `added ${n}`, r.toast || r.screen); }
      const rem = await s.reminders(true, "07:00"); s.ok(rem.ok, "Pro reminders on", rem.toast);
      s.entries0 = s.nlog();
      return;
    }
    // every day: Log All (Pro), or open each of the 3 active tanks (Free)
    if (h.w.SiphonPro.active) { const r = await s.logAllToday(); if (r.added === 0 && /Feed/.test(await s.dueNow())) s.ok(false, "Log All fed the tanks", r.toast); }
    else { for (const n of s.kept || []) await s.quickFeed(n); }
    // the plan just before the end date: per-task days stop at the end, the free summary after
    if (d === "2027-02-10") {
      const p = s.lastPlan(); s.note("plan 4 days before Pro ends", p && `ends ${p.ends && new Date(p.ends).toISOString()} · ${p.days.map((x) => `${x.date}:${x.tasks.length}t`).join(" ")}`);
      s.ok(p && p.ends && p.days.filter((x) => x.at >= p.ends).every((x) => x.tasks.length === 0), "after the end date the plan is the free summary (no Log It)", p && JSON.stringify(p.days.slice(-3)).slice(0, 300));
    }
    if (d === "2027-02-14") {
      await h.tick(800); await s.interrupts();
      const pro = h.w.SiphonPro.active, sheet = h.card()._state.modal;
      s.ok(!pro, "Pro has ended on Feb 14", JSON.stringify(h.w.SiphonPro));
      s.note("Feb 14: what she sees", `modal ${sheet} · toast "${s.toast()}" · ${sq(h.vis(h.R("#ov") || h.root())).slice(0, 400)}`);
      s.ok(sheet === "actives", "Siphon Pro Ended: pick 3 tanks", sheet);
      if (sheet === "actives") {
        const picked = h.RA("[data-actsel][aria-checked=true]").map((b) => h.sq(b.textContent));
        s.note("picked for her (most used)", picked.join(", "));
        // she wants Main 75, Breeder 1, Breeder 2
        for (const b of h.RA("[data-actsel][aria-checked=true]")) await s.tapEl(b, 60);
        for (const n of ["Main 75", "Breeder 1", "Breeder 2"]) { const b = h.RA("[data-actsel]").find((e) => h.sq(e.textContent).startsWith(n)); if (b) await s.tapEl(b, 60); }
        await s.tapSel("#actsave", 400); s.note("Keep These 3", s.toast()); s.kept = ["Main 75", "Breeder 1", "Breeder 2"];
      }
      const p = s.lastPlan(); s.ok(p && p.free === true, "reminders are now the free daily summary", p && JSON.stringify({ free: p.free, pro: p.pro, d0: p.days[0] }).slice(0, 300));
      const t = s.tankModel("Quarantine"); s.ok(t && t.paused === true, "Quarantine is paused", JSON.stringify(t && { paused: t.paused }));
      s.ok(s.nlog() >= s.entries0, "nothing deleted when Pro ended", `${s.nlog()} entries`);
      s.entriesEnd = s.nlog();
    }
    if (d === "2027-02-16") {
      // she tries to log on a paused tank
      await s.openTank("Quarantine"); s.note("a paused tank's page", sq(s.screen()).slice(0, 300));
      const r = await s.quickWc("Quarantine", 30); s.ok(!r.ok, "a water change on a paused tank isn't saved", r.toast); s.note("Water Change on a paused tank", `${r.toast} · ${sq(h.vis(h.R("#ov") || h.root())).slice(0, 300)}`);
      await s.home(); await s.tab("more"); s.note("More: Phone Reminders row", sq(h.vis(h.w.document.querySelector("[data-more=reminders]"))));
      const m = await moneyText(s); s.note("Money (now Free)", m.slice(0, 300));
    }
    if (d === "2027-05-01") {
      // subscribe again from More › Siphon Pro
      await s.tab("more"); s.keepPro = true; await s.tapSel("[data-more=pro]", 300);
      s.note("More › Siphon Pro", sq(h.vis(h.w.document.querySelector("[data-grp=pro]") || h.w.document.body)).slice(0, 200));
      if (!(await s.tapSel("#proget", 300))) s.give("More › Siphon Pro: no Unlock Siphon Pro");
      const ps = h.$("prosheet"); s.note("Pro sheet as it opens", sq(h.vis(ps)).slice(0, 300));
      await h.tick(1500); s.note("Pro sheet with the store's prices", sq(h.vis(ps)).slice(0, 500));
      const mb = h.$("plan_monthly"); if (mb && !h.hidden(mb)) await s.tapEl(mb, 150); else s.give("Pro sheet: no Monthly plan to pick", sq(h.vis(ps)).slice(0, 300));
      const buy = h.$("probuy"); if (buy && !h.hidden(buy)) { s.note("Buy button", h.nameOf(buy)); await s.tapEl(buy, 1200); } else s.give("Pro sheet: no Buy button");
      s.keepPro = false; await h.tick(600); await s.interrupts();
      s.ok(h.w.SiphonPro.active, "Pro again after buying", `${JSON.stringify(h.w.SiphonPro)} · ${s.toast()}`);
      await h.tick(500);
      const paused = h.card()._model().tanks.filter((t) => t.paused === true).map((t) => t.name);
      s.ok(!paused.length, "every tank active again", paused.join(", ") + " · " + s.toast());
      s.ok(s.nlog() >= s.entriesEnd, "nothing lost while Free", `${s.nlog()} vs ${s.entriesEnd}`);
      const p = s.lastPlan(); s.ok(p && !p.free, "reminders are per-task again", p && JSON.stringify({ free: p.free }).slice(0, 100));
    }
  },
  async end(s) { await s.open("07:10", true); s.note("end", `${s.nlog()} entries · pro ${s.H.w.SiphonPro.active}`); },
};

Object.assign(module.exports, { shrimp, reef, weekend, free3, lapsed });
