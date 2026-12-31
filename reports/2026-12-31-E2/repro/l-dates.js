// E2 Leaflitter: every date feature across Dec 31 2026 → Jan 1 2027, Dec 31 2027 → Jan 1 2028 and Feb 28 → Feb 29 → Mar 1
// 2028, with the phone clock moved while the app is open: misting / protein / calcium due, Add A Job On These Days, the
// nightly reminder plan (what each later day's reminder lists), the widget's days, Away Mode over the year end,
// Maintenance Days, colony ages from a Feb 29 start, Money's month switcher.
// Run: REPO=<checkout> TZ=<zone> node l-dates.js
const L = require("./lib.js"), J = L.J;
const TZ = process.env.TZ || "America/Phoenix"; L.setTZ(TZ);
const T = L.results();
const bin = (name, last, every, extra = {}) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: J({ id: `bin-${name}`, added: "2024-02-29", last_care: last, protein: "2026-12-25", calcium: "2026-12-18", topup: "2026-12-20", count: 20, v: 1, every: { mist: every, protein: 7, calcium: 14, topup: 60 }, ...extra }) });
const LS = { "isopod/pref.remind": "on", "isopod/remind": "on", "isopod/remindAt": "09:00" };
const plan = (h) => h.w.IsoApp.remPlan().map((n) => ({ day: n.extra.wall.slice(0, 10), at: n.schedule.at, title: n.title, body: n.body }));
const hm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const ymdL = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const sitter = (o) => J({ v: 1, owner: { name: "Sam", phone: "" }, backup: { name: "", phone: "" }, vet: { name: "", phone: "" }, notes: "", itemNotes: {}, skip: [], ...o });

(async () => {
  // ================= 1. Dec 31 2026 → Jan 1 2027 =================
  {
    const files = { "fishroom/tanks.json": J([bin("Rubber Ducky", "2026-12-30", 2, { jobs: [{ id: "j-fri", name: "Fri Sort", weekdays: [5], every: 7, unit: "d", start: "2026-12-01" }] }), bin("Zebra", "2026-12-31", 3)]), "fishroom/log.json": "[]" };
    const h = await L.leaflitter({ files, now: "2026-12-31T20:00:00", ls: LS });
    const r = await h.card._script("isopod_log", { species: "Zebra", event: "Sold", quantity: 5, price: 50, date: "2026-12-20" }); await h.tick(200);
    T.ok(`${TZ} 1 a December sale logged`, r && r.ok !== false, r);
    await h.setNow("2026-12-31T23:59:00"); h.w.dispatchEvent(new h.w.Event("focus")); await h.tick(900);
    const w31 = h.widget[h.widget.length - 1], wd = w31 && w31.days ? w31.days : {};
    T.info(`${TZ} 1 widget written Dec 31: ${J(Object.entries(wd).slice(0, 3).map(([d, v]) => [d, (v.rows || []).map((x) => `${x.name}: ${x.what}${x.late ? ` (late ${x.late})` : ""}`)]))}`);
    const wj2 = wd["2027-01-02"], rd2 = wj2 && (wj2.rows || []).find((x) => x.name === "Rubber Ducky");
    T.ok(`${TZ} 1 widget written Dec 31, shown Jan 2 (app not opened): Rubber Ducky's misting (due Jan 1), 1 day late`, rd2 && /Misting/.test(rd2.what) && rd2.late === 1, wj2);
    const p1 = plan(h);
    T.info(`${TZ} 1 plan made Dec 31 23:59: ${J(p1.slice(0, 3).map((x) => [x.day, x.at.toString().slice(0, 24), x.title]))}`);
    T.ok(`${TZ} 1 plan: each at 09:00 on its own day`, p1.every((x) => hm(x.at) === "09:00" && ymdL(x.at) === x.day), p1.filter((x) => hm(x.at) !== "09:00" || ymdL(x.at) !== x.day).map((x) => [x.day, x.at.toString()]));
    const jan2a = p1.find((x) => x.day === "2027-01-02");
    T.ok(`${TZ} 1 plan made Dec 31: Jan 2's reminder still lists Rubber Ducky's misting (due Jan 1, nothing logged)`, jan2a && /Misting: [^·]*Rubber Ducky/.test(jan2a.body), jan2a);
    await h.setNow("2027-01-01T00:00:30");
    T.ok(`${TZ} 1 Jan 1 00:00:30: today is 2027-01-01`, h.w.ARC.todayStr() === "2027-01-01");
    const td = await h.tab("today");
    T.ok(`${TZ} 1 Jan 1: Rubber Ducky's misting, protein and Fri Sort are Due Today`, /Rubber Ducky.*Misted \+ FedDue Today/.test(td) && /Fri SortDue Today/.test(td), td.slice(0, 500));
    T.ok(`${TZ} 1 Jan 1: nothing Overdue`, !/Overdue \d/.test(td), td.match(/.{0,40}Overdue \d+d/g));
    const p2 = plan(h), jan2b = p2.find((x) => x.day === "2027-01-02");
    T.info(`${TZ} 1 Jan 2's reminder, plan made Dec 31 23:59: "${jan2a && jan2a.title}" / made Jan 1 00:00:30: "${jan2b && jan2b.title}"`);
    T.ok(`${TZ} 1 the same Jan 2 reminder before and after midnight (nothing logged in between)`, jan2a && jan2b && jan2a.title === jan2b.title, [jan2a && jan2a.title, jan2b && jan2b.title]);
    // the widget's coming days (written by the app for the widget to show by its own clock)
    await h.tick(800);
    const wj = h.widget[h.widget.length - 1];
    if (wj && wj.days) T.info(`${TZ} 1 widget days: ${J(Object.entries(wj.days).slice(0, 3).map(([d, v]) => [d, v.count, (v.rows || []).map((x) => `${x.name}: ${x.what}`)]))}`);
    // Money
    const mt = await h.tab("money");
    T.ok(`${TZ} 1 Jan 1: Money shows January 2027`, /January 2027/.test(mt), mt.slice(0, 160));
    const prev = h.$('[data-kmonth][aria-label="Previous Month"]');
    T.ok(`${TZ} 1 Jan 1: Previous Month → 2026-12`, prev && prev.dataset.kmonth === "2026-12" && !prev.disabled, prev && prev.outerHTML.slice(0, 200));
    if (prev) { await h.click(prev); const m2 = h.text(); T.ok(`${TZ} 1 December 2026 shows the $50 sale`, /December 2026/.test(m2) && /\$50/.test(m2), m2.slice(0, 200)); }
  }
  // ================= 2. Away Mode over the year end: Leave Dec 28, Back Jan 3 =================
  {
    const files = { "fishroom/tanks.json": J([bin("Rubber Ducky", "2026-12-26", 2), bin("Zebra", "2026-12-26", 3)]), "fishroom/log.json": "[]", "fishroom/sitter.json": sitter({ away: true, from: "2026-12-28", to: "2027-01-03" }) };
    const h = await L.leaflitter({ files, now: "2026-12-26T10:00:00", ls: LS });
    const days = plan(h).map((x) => x.day);
    T.ok(`${TZ} 2 plan made Dec 26: no reminder Dec 28 – Jan 2`, !days.some((d) => d >= "2026-12-28" && d <= "2027-01-02"), days);
    T.ok(`${TZ} 2 plan: a reminder Jan 3 (Back)`, days.includes("2027-01-03"), days);
    for (const now of ["2026-12-31T23:59:00", "2027-01-01T00:00:30"]) { await h.setNow(now); const t = (await h.tab("today")) + (await h.tab("colonies")); T.ok(`${TZ} 2 ${now}: nothing Late / Overdue while away`, !/Overdue \d|\bLate\b|Missed/.test(t), t.match(/.{0,50}(Overdue \d|Late|Missed).{0,20}/g)); }
    await h.setNow("2027-01-03T08:00:00"); const t3 = await h.tab("today");
    T.ok(`${TZ} 2 Jan 3: Welcome Back`, /Welcome Back/.test(t3), t3.slice(0, 200));
  }
  // ================= 2b. Maintenance Days (Saturday, Later): protein every 7 last Dec 25 → real Fri Jan 1 → Sat Jan 2 =================
  {
    const files = { "fishroom/tanks.json": J([bin("Zebra", "2026-12-31", 30)]), "fishroom/log.json": "[]" };
    const h = await L.leaflitter({ files, now: "2026-12-31T20:00:00", ls: LS });
    h.w.IsoApp.maintSave({ days: [6], mode: "later" }); await h.tick(100);
    await h.setNow("2027-01-01T08:00:00"); let td = await h.tab("today");
    T.ok(`${TZ} 2b Jan 1: Zebra's protein (real Jan 1, a Friday) isn't due yet: moved to Sat Jan 2`, !/Protein[^C]{0,30}Due Today/.test(td), td.slice(0, 300));
    await h.setNow("2027-01-02T08:00:00"); td = await h.tab("today");
    T.ok(`${TZ} 2b Jan 2: Zebra's protein Due Today (Maintenance Day), not Overdue`, /Protein[^C]{0,30}Due Today/.test(td) && !/Protein[^C]{0,30}Overdue/.test(td), td.slice(0, 300));
  }
  // ================= 3. Leap day 2028 =================
  {
    const files = { "fishroom/tanks.json": J([bin("Leap", "2028-02-27", 2, { added: "2024-02-29", started: "2024-02-29" })]), "fishroom/log.json": "[]" };
    const h = await L.leaflitter({ files, now: "2028-02-28T12:00:00", ls: LS });
    const p = plan(h); T.ok(`${TZ} 3 Feb 28 2028: the plan's first reminder is Feb 29 at 09:00`, p[0] && p[0].day === "2028-02-29" && hm(p[0].at) === "09:00", p.slice(0, 2));
    await h.setNow("2028-02-29T00:00:30");
    const td = await h.tab("today");
    T.ok(`${TZ} 3 Feb 29 2028: Leap's misting (Feb 27 + 2) Due Today`, /Misted \+ FedDue Today/.test(td), td.slice(0, 300));
    const C = h.w.ARC.ISOCHARTS || h.w.IsoCharts || null;
    const at = C && C.ageText ? ["2027-02-28", "2027-03-01", "2028-02-29"].map((t) => [t, C.ageText("2024-02-29", t)]) : null;
    T.info(`${TZ} 3 colony started Feb 29 2024, age text: ${J(at)}`);
  }
  process.exit(T.print(`l-dates ${TZ}`) ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
