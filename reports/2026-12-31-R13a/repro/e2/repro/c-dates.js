// E2 Corkbark: every date feature across Dec 31 2026 → Jan 1 2027, Dec 31 2027 → Jan 1 2028 and Feb 28 → Feb 29 → Mar 1
// 2028, with the phone clock moved while the app is open: feeding due / Due In, care, gear, Add A Job On These Days, the
// yearly checkup, UVB Replace By, Away Dates over the year end, Maintenance Days, ages from a Feb 29 hatch date (photo
// timeline and share card), the Overview weight chart across a year, the reminder plan, Money's month switcher.
// Run: REPO=<checkout> TZ=<zone> node c-dates.js
const L = require("./lib.js"), J = L.J;
const TZ = process.env.TZ || "America/Phoenix"; L.setTZ(TZ);
const T = L.results();
const rec = (uid, d) => ({ uid, summary: d.type || "x", status: "needs_action", description: J({ id: uid, ...d }) });

async function room(now, { sitter, maint } = {}) {
  const c = await L.corkbark({ now });
  await c.addAnimal("Leapy", { a_feed: "7", a_acq: "2024-03-15", a_hatch: "2024-02-29", a_species: "Ball Python" });
  await c.addAnimal("Kyle", { a_feed: "2", a_acq: "2026-01-01", a_hatch: "2025-12-31", a_species: "Veiled Chameleon" });
  const R = c.R, A = R.db.lists.animals;
  const id = (n) => JSON.parse(A.find((x) => x.summary === n).description).id;
  const set = (name, f) => { const it = A.find((x) => x.summary === name), d = JSON.parse(it.description); f(d); it.description = J(d); };
  R.db.settings.remind = { on: true, hour: 8 };
  if (sitter) R.db.settings.sitter = { v: 1, ...sitter };
  if (maint) R.db.settings.maint = maint;
  return { c, R, id, set, save: async () => { await R.db.save(); R.refresh(); R.render(); } };
}
const page = async (c, aid) => { await c.tab("animals"); await c.click(`[data-act="animal"][data-id="${aid}"]`); return c.text().replace(/:where\(.*$/, ""); };
const plan = (R) => R.reminderPlan().map((p) => ({ wall: p.extra.wall, at: new Date(p.schedule.at), title: p.title, body: p.body }));
const hm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const ymdL = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

(async () => {
  // ================= 1. Dec 31 2026 → Jan 1 2027 =================
  {
    const X = await room("2026-12-31T20:00:00"), { c, R, id, set } = X;
    set("Kyle", (d) => { d.checkup = 12; d.jobs = [{ id: "j-fri", name: "Fri Clean", weekdays: [5], every: 7, unit: "d", start: "2026-12-01" }]; d.care = { ...(d.care || {}), mist: 2 }; d.careSet = { ...(d.careSet || {}), mist: "2026-12-30" }; });
    R.db.lists.log.push(rec("f1", { type: "feed", animalId: id("Leapy"), date: "2026-12-25", prey: "Mouse" }), rec("f2", { type: "feed", animalId: id("Kyle"), date: "2026-12-30" }), rec("n1", { type: "note", animalId: id("Kyle"), what: "Fri Clean", job: "j-fri", date: "2026-12-25" }));
    R.db.lists.log.push(rec("s1", { type: "sale", animalId: id("Leapy"), what: "Clutch", price: 300, date: "2026-12-20" }), rec("p1", { type: "expense", what: "Rats", price: 40, date: "2026-12-05" }));
    await X.save();
    c.setNow("2026-12-31T23:59:00");
    let pg = await page(c, id("Leapy"));
    T.ok(`${TZ} 1 Dec 31 23:59: Leapy's feed (Dec 25 + 7) is Tomorrow`, /Feeding\s*Tomorrow/.test(pg), pg.match(/Feeding.{0,40}/));
    let td = await c.tab("today");
    T.ok(`${TZ} 1 Dec 31: Kyle's checkup (acquired Jan 1 2026) not due yet`, !/Kyle[^K]{0,10}Yearly Checkup Due/.test(td), td.slice(0, 400));
    const p = plan(R);
    T.info(`${TZ} 1 plan made Dec 31 23:59: ${J(p.slice(0, 3).map((x) => [x.wall, x.at.toString().slice(0, 24), x.title]))}`);
    T.ok(`${TZ} 1 plan: every reminder at 08:00 local on its wall day`, p.every((x) => hm(x.at) === "08:00" && ymdL(x.at) === x.wall.slice(0, 10)), p.filter((x) => hm(x.at) !== "08:00" || ymdL(x.at) !== x.wall.slice(0, 10)).map((x) => [x.wall, x.at.toString()]));
    T.ok(`${TZ} 1 plan: first day Jan 1 2027, days unique`, p[0] && p[0].wall.startsWith("2027-01-01") && new Set(p.map((x) => x.wall)).size === p.length, p.map((x) => x.wall));
    c.setNow("2027-01-01T00:00:30");
    T.ok(`${TZ} 1 Jan 1 00:00:30: the model's today is 2027-01-01`, R.model.today === "2027-01-01", R.model.today);
    pg = await page(c, id("Leapy"));
    T.ok(`${TZ} 1 Jan 1: Leapy's feed Due Today`, /Feeding\s*Due Today/.test(pg), pg.match(/Feeding.{0,40}/));
    td = await c.tab("today");
    T.ok(`${TZ} 1 Jan 1: Kyle's Yearly Checkup Due, Fri Clean Due Today, Misting Due Today`, /Kyle\s*Yearly Checkup Due/.test(td) && /Fri Clean Due Today/.test(td) && /Misting Due Today/.test(td), td.slice(0, 600));
    T.ok(`${TZ} 1 Jan 1: nothing Overdue on Today`, !/Overdue \d/.test(td), td.match(/.{0,40}Overdue \d+d/g));
    // Money: the kit's month switcher
    const mt = await c.tab("money");
    T.ok(`${TZ} 1 Jan 1: Money shows January 2027`, /January 2027/.test(mt), mt.slice(0, 200));
    const prev = c.$('[data-act="kmonth"][aria-label="Previous Month"]');
    T.ok(`${TZ} 1 Jan 1: Previous Month goes to 2026-12`, prev && prev.dataset.kmonth === "2026-12" && !prev.disabled, prev && prev.outerHTML.slice(0, 160));
    if (prev) { await c.click(prev); const m2 = c.text(); T.ok(`${TZ} 1 December 2026 shows the $300 sale and $40 spent`, /December 2026/.test(m2) && /\$300/.test(m2) && /\$40/.test(m2), m2.slice(0, 300));
      const nxt = c.$('[data-act="kmonth"][aria-label="Next Month"]'); T.ok(`${TZ} 1 from December, Next Month goes to 2027-01`, nxt && nxt.dataset.kmonth === "2027-01" && !nxt.disabled, nxt && nxt.outerHTML.slice(0, 160)); }
  }
  // ================= 2. Away Dates over the year end: Leave Dec 28, Back Jan 3 =================
  {
    const X = await room("2026-12-26T10:00:00", { sitter: { from: "2026-12-28", to: "2027-01-03" } }), { c, R, id } = X;
    R.db.lists.log.push(rec("f1", { type: "feed", animalId: id("Leapy"), date: "2026-12-24" }), rec("f2", { type: "feed", animalId: id("Kyle"), date: "2026-12-26" }));
    await X.save();
    const days = plan(R).map((x) => x.wall.slice(0, 10));
    T.ok(`${TZ} 2 plan made Dec 26: no reminder Dec 28 – Jan 2`, !days.some((d) => d >= "2026-12-28" && d <= "2027-01-02"), days);
    T.ok(`${TZ} 2 plan: a reminder on Jan 3 (Back)`, days.includes("2027-01-03"), days);
    for (const now of ["2026-12-31T23:59:00", "2027-01-01T00:00:30", "2027-01-02T22:00:00"]) {
      c.setNow(now); const td = await c.tab("today"), an = await c.tab("animals");
      T.ok(`${TZ} 2 ${now}: nothing Late / Overdue while away`, !/Overdue \d|\bLate\b/.test(td + an), (td + an).match(/.{0,50}(Overdue \d|Late).{0,20}/g));
    }
    c.setNow("2027-01-03T08:30:00"); const td = await c.tab("today");
    T.info(`${TZ} 2 Jan 3 Today: ${td.slice(0, 300)}`);
    T.ok(`${TZ} 2 Jan 3: Welcome Back`, /Welcome Back/i.test(td), td.slice(0, 200));
  }
  // ================= 3. Maintenance Days: Saturday, Later =================
  {
    const X = await room("2026-12-31T10:00:00", { maint: { days: [6], mode: "later" } }), { c, R, id } = X;
    R.db.lists.log.push(rec("f1", { type: "feed", animalId: id("Leapy"), date: "2026-12-25" }));
    await X.save();
    let pg = await page(c, id("Leapy"));
    T.ok(`${TZ} 3 Dec 31: Leapy's feed (real Fri Jan 1) moves to Sat Jan 2 (Due In 2d / Maintenance Day)`, /Feeding\s*(In 2 Days|Due In 2d|Sat|Jan 2)/.test(pg) || /Maintenance Day/.test(pg), pg.match(/Feeding.{0,60}/));
    c.setNow("2027-01-01T12:00:00"); pg = await page(c, id("Leapy"));
    T.ok(`${TZ} 3 Jan 1: not Due Today (moved to Jan 2)`, !/Feeding\s*Due Today/.test(pg), pg.match(/Feeding.{0,60}/));
    c.setNow("2027-01-02T12:00:00"); pg = await page(c, id("Leapy"));
    T.ok(`${TZ} 3 Jan 2: Due Today`, /Feeding\s*Due Today/.test(pg), pg.match(/Feeding.{0,60}/));
  }
  // ================= 4. Leap day: ages, Replace By, checkup, feed due =================
  {
    const X = await room("2028-02-27T12:00:00"), { c, R, id, set } = X;
    set("Kyle", (d) => { d.bulbs = [{ id: "b1", kind: "uvb", type: "t5", months: 12, installed: "2028-02-29".replace("2028-02-29", "2027-02-28") }]; d.checkup = 12; });
    set("Leapy", (d) => { d.checkup = 12; d.bulbs = [{ id: "b2", kind: "uvb", type: "t5", months: 1, installed: "2028-01-31" }]; });
    R.db.lists.log.push(rec("f1", { type: "feed", animalId: id("Leapy"), date: "2028-02-22" }), rec("v1", { type: "vet", animalId: id("Kyle"), date: "2027-02-28" }));
    await X.save();
    const kyle = R.model.byId[id("Kyle")], leapy = R.model.byId[id("Leapy")];
    T.ok(`${TZ} 4 bulb in Jan 31 2028 for 1 month: Replace By Feb 29 2028`, leapy.bulbList[0] && leapy.bulbList[0].replaceBy === "2028-02-29", leapy.bulbList[0]);
    T.ok(`${TZ} 4 bulb in Feb 28 2027 for 12 months: Replace By Feb 28 2028`, kyle.bulbList[0] && kyle.bulbList[0].replaceBy === "2028-02-28", kyle.bulbList[0]);
    c.setNow("2028-02-29T00:00:30");
    const pg = await page(c, id("Leapy"));
    T.ok(`${TZ} 4 Feb 29 2028: Leapy's feed (Feb 22 + 7) Due Today`, /Feeding\s*Due Today/.test(pg), pg.match(/Feeding.{0,40}/));
    const days = plan(R).map((x) => x.wall.slice(0, 10)); T.ok(`${TZ} 4 plan has Feb 29 2028 at 08:00`, plan(R).some((x) => x.wall === "2028-02-29T08:00" && hm(x.at) === "08:00"), days);
    // ages of an animal hatched on Feb 29 2024: the photo timeline (rstore.js PT) and the share card (rshare.js age)
    const PT = c.w.ReptileStore ? c.w.ReptileStore.PT : null, RS = c.w.ReptileShare || c.w.RSHARE || null;
    const shareAge = (t) => { const S = c.w.__reptile && null; return (c.w.ReptileShare && c.w.ReptileShare.age) ? c.w.ReptileShare.age("2024-02-29", t) : null; };
    const at = (s) => new Date(`${s}T12:00:00`).getTime();
    const rows = ["2025-02-28", "2025-03-01", "2027-02-28", "2027-03-01", "2028-02-28", "2028-02-29"].map((t) => [t, PT ? PT.animalAge({ hatched: "2024-02-29" }, at(t)) : "?", shareAge(t) ? shareAge(t).text : "?"]);
    T.info(`${TZ} 4 hatched Feb 29 2024, age by day [day, photo timeline, share card]: ${J(rows)}`);
    const jan = ["2027-02-28"].map((t) => [PT ? PT.animalAge({ hatched: "2027-01-31" }, at(t)) : "?", shareAge ? (c.w.ReptileShare && c.w.ReptileShare.age ? c.w.ReptileShare.age("2027-01-31", t).text : "?") : "?"]);
    T.info(`${TZ} 4 hatched Jan 31 2027, on Feb 28 2027 [photo timeline, share card]: ${J(jan)}`);
    const disagree = rows.filter(([, a, b]) => a !== "?" && b !== "?" && a.replace(/^Age /, "").replace(/ Yr/, " Year").replace(/Year(?!s)/, (m) => m) !== b);
    const r27 = rows.find((x) => x[0] === "2027-02-28"), norm = (s) => String(s).replace(/^Age /, "").replace(/ Yr/, " Years").replace(/ Mo$/, " Months").replace(/^1 Years/, "1 Year");
    T.ok(`${TZ} 4 Feb 28 2027 (hatched Feb 29 2024): the photo timeline and the share card give the same age`, r27 && norm(r27[1]) === r27[2], r27);
    T.ok(`${TZ} 4 Feb 28 2027 (hatched Jan 31 2027): the photo timeline and the share card give the same age`, jan[0][0].replace(/^Age /, "") === jan[0][1], jan[0]);
    void disagree; void RS;
  }
  // ================= 5. The Overview weight chart across a year =================
  {
    const X = await room("2027-01-05T12:00:00"), { c, R, id } = X;
    [["2025-12-28", 1400], ["2026-06-01", 1500], ["2026-12-28", 1560]].forEach(([d, g], i) => R.db.lists.log.push(rec(`w${i}`, { type: "weight", animalId: id("Leapy"), date: d, grams: g })));
    await X.save();
    const pg = await page(c, id("Leapy"));
    const lab = (pg.match(/[A-Z][a-z]{2} \d{1,2}(, \d{4})? → [A-Z][a-z]{2} \d{1,2}(, \d{4})?/) || [""])[0];
    T.info(`${TZ} 5 Overview weight chart label: "${lab}"`);
    T.ok(`${TZ} 5 the Overview weight chart's dates (Dec 28 2025 → Dec 28 2026) say their years`, /2025/.test(lab), lab || pg.match(/Weight.{0,200}/));
  }
  process.exit(T.print(`c-dates ${TZ}`) ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
