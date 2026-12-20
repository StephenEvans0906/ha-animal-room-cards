// Z7 dates beyond the D round (dates-D.js covers the schedule wording in 11 time zones):
//  1. the clocks-back night in every zone that has one, found automatically (southern hemisphere, half-hour Lord Howe,
//     Chatham, St John's): a backdated entry logged late that night must not sort as the newest
//  2. a phone clock set years ahead, entries logged, then set back (app shell, with a sync to a fake Home Assistant)
//  3. year end: Money's "This Year" and the export year at 23:59 Dec 31 and 00:01 Jan 1; leap day logging and Money
//  4. 24-hour phones: what the app shows for times
// Run: REPO=<checkout> node dates-Z7.js   (spawns itself once per time zone for part 1)
const { spawnSync } = require("child_process");
const L = require("./lib.js");
const { tick, J, P } = L;
const out = []; let fails = 0;
const ok = (name, cond, detail = "") => { out.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${detail}`}`); if (!cond) fails++; };
const info = (s) => out.push(`INFO  ${s}`);
const TZ = process.env.TZ;
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const todayAt = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const plus = (s, k) => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) + k * 864e5).toISOString().slice(0, 10);
const tileOf = (h, name) => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); return b ? b.textContent.replace(/\s+/g, " ").trim() : ""; };
const logWc = async (h, name, date) => { h.openTank(name); await tick(20); h.set("ev", "wc", "change"); await tick(5); h.set("f_pct", "25"); if (date) h.set("fdate", date); const n0 = h.toasts.length; h.$("logbtn").click(); const s = await h.waitToast(n0, 3000); await tick(100); h.close(); await tick(50); return s; };

// ---- 1. clocks-back night, every zone ----
function fallBackDays(year) {
  // local days in `year` whose offset grows smaller across the day (the clocks go back): found hour by hour
  const days = []; let prev = null;
  for (let t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += 3600e3) { const off = -new Date(t).getTimezoneOffset(); if (prev != null && off < prev) days.push({ at: t, day: todayAt(t - 1) }); prev = off; }
  return days;
}
async function fallBack() {
  const days = fallBackDays(2026);
  if (!days.length) { info(`${TZ}: no clocks-back night in 2026`); return; }
  for (const { day } of days) {
    const [y, m, d] = day.split("-").map(Number);
    const morning = new Date(y, m - 1, d, 0, 10).getTime(), late = new Date(y, m - 1, d, 23, 30).getTime();
    const T = rec("Order", { id: "o", name: "Order", group: "Fish", wcDays: 7, livestock: [] });
    const h = await L.bootApp({ tanks: [T], log: [] }, { at: morning, waitTanks: 1 });
    await logWc(h, "Order");
    h.setNow(late); h.card()._render(); await tick(20);
    await logWc(h, "Order", plus(day, -1));
    const es = h.logs().filter((x) => x.type === "wc").sort((a, b) => a.sortKey - b.sortKey);
    ok(`${TZ} clocks go back ${day}: WC at 00:10, then one backdated to the day before at 23:30: date order kept`, es.length === 2 && es[0].date < es[1].date, J(es.map((x) => [x.date, new Date(x.sortKey).toISOString()])));
    ok(`${TZ} clocks go back ${day}: tile still "Last WC Today", "WC In 7d"`, /Last WC Today/.test(tileOf(h, "Order")) && /WC In 7d/.test(tileOf(h, "Order")), tileOf(h, "Order"));
    h.w.close();
  }
}

// ---- 2. a phone clock set years ahead, then back ----
async function clockAhead() {
  const real = L.AT, ahead = Date.UTC(2031, 5, 1, 19, 0);
  const tanks = [rec("Clock", { id: "ck", name: "Clock", group: "Fish", wcDays: 7, started: "2026-01-01", livestock: [{ name: "Neon", count: 20 }] })];
  const log = [rec("w0", { id: "w0", tankId: "ck", type: "wc", date: "2026-12-15", sortKey: Date.UTC(2026, 11, 15, 19), ts: Date.UTC(2026, 11, 15, 19) })];
  const ha = L.fakeHA({ tanks, log, supplies: [], deleted: [] });
  const h = await L.bootApp({ tanks, log }, { at: ahead, ha, waitTanks: 1 });
  for (let i = 0; i < 300 && !/Waiting For Your OK|Synced/.test(h.$a("syncline").textContent); i++) await tick(10);
  if (/Waiting For Your OK/.test(h.$a("syncline").textContent)) { h.$a("syncline").click(); h.$a("sp_go").click(); for (let i = 0; i < 300 && !/Synced/.test(h.$a("syncline").textContent); i++) await tick(10); h.$a("back").click(); }
  info(`clock set to 2031-06-01 (phone shows today ${h.w.ARC.todayStr()}); sync line "${h.$a("syncline").textContent}"`);
  // while ahead: a water change and a Count of 50 Neon, both dated "today" (2031)
  await logWc(h, "Clock");
  h.openTank("Clock"); await tick(20); h.set("ev", "count", "change"); await tick(5); h.set("f_count", "50"); let n0 = h.toasts.length; h.$("logbtn").click(); info(`count logged while ahead: ${await h.waitToast(n0, 3000)}`); await tick(100); h.close();
  await tick(4600); // the automatic sync after a change
  const synced = ha.lists["todo.fish_log"].map((x) => P(x.description)).filter((d) => d.date && d.date >= "2031");
  info(`entries dated 2031 now in Home Assistant too: ${synced.length}`);
  // the clock goes back to the real date
  h.setNow(real); h.card()._render(); await tick(20);
  info(`clock set back to ${h.w.ARC.todayStr()}: tile "${tileOf(h, "Clock")}"`);
  ok("after the clock goes back, the tile does not say the last water change is in the future (In ~1625d)", !/Last WC In \d{3,}d/.test(tileOf(h, "Clock")), tileOf(h, "Clock"));
  ok("after the clock goes back, the water-change schedule is not pushed years out", !/WC In \d{3,}d/.test(tileOf(h, "Clock")), tileOf(h, "Clock"));
  // a loss now: does the 2031 Count still hold the number?
  h.openTank("Clock"); await tick(20); h.set("ev", "loss", "change"); await tick(5); h.set("f_count", "5"); n0 = h.toasts.length; h.$("logbtn").click(); const lossSaid = await h.waitToast(n0, 3000); await tick(100); h.close();
  const row = h.tanks()[0].livestock.find((x) => x.name === "Neon");
  info(`a Loss of 5 logged after the clock went back: "${lossSaid}"; Neon now ${row && row.count}`);
  ok("a Loss of 5 logged after the clock went back lowers the count (50 → 45)", row && row.count === 45, `count ${row && row.count}; toast "${lossSaid}"`);
  // anything on screen that says some entries are dated in the future?
  h.openTank("Clock"); await tick(20); const pop = h.R().querySelector(".modal").textContent.replace(/\s+/g, " "); h.close();
  info(`popup after clock back: ${pop.slice(0, 320)}`);
  const warnM = (pop + " | " + (h.R().querySelector("ha-card") || h.R()).textContent.replace(/\s+/g, " ")).match(/.{0,60}(future|ahead|phone's (clock|date)).{0,60}/i);
  info(`words about future dates on screen: ${warnM ? JSON.stringify(warnM[0]) : "none"}`);
  ok("the popup or the page warns that entries are dated in the future", !!warnM, "no word about it");
  // the future entry can be fixed: Edit Entry on it, note only
  h.openTank("Clock"); await tick(20);
  const ed = h.R().querySelector("[data-editlog]"); ed.click(); await tick(20);
  const dateBox = h.$("le_date"); info(`Edit Entry on the newest (2031) entry shows date ${dateBox && dateBox.value}`);
  h.set("le_note", "fixing"); n0 = h.toasts.length; h.$("lesave").click(); const edSaid = await h.waitToast(n0, 3000); info(`saving only a note on it: "${edSaid}"`);
  h.close(); h.close();
  // HA side: a rename made on the dashboard after the clock went back, while the phone also edits (both changed since the last sync)
  const T = ha.lists["todo.fish_tanks"][0], d = P(T.description); d.notes = "dashboard note"; d.updated = real + 5000; T.description = J(d);
  info("(the phone's 2031 records stay newer than anything made on a correct clock until 2031: 'newer wins' then keeps the phone's copy in a conflict; KNOWN_ISSUES lists clocks that are minutes off)");
  h.w.close();
}

// ---- 3. year end and leap day: Money ----
async function yearEnd() {
  const tanks = [rec("Money", { id: "mo", name: "Money", group: "Fish", wcDays: 7, livestock: [{ name: "Guppy", count: 50 }] })];
  const log = [rec("s1", { id: "s1", tankId: "mo", type: "sale", what: "Guppy", count: 2, price: 10, date: "2026-12-31", sortKey: new Date(2026, 11, 31, 20).getTime(), ts: 1 })];
  for (const [label, at, wantYear] of [["Dec 31 23:59", new Date(2026, 11, 31, 23, 59).getTime(), "2026"], ["Jan 1 00:01", new Date(2027, 0, 1, 0, 1).getTime(), "2027"]]) {
    const h = await L.bootApp({ tanks, log }, { at, waitTanks: 1 });
    const mb = h.$("moneyopen"); const txt = mb ? mb.textContent.replace(/\s+/g, " ").trim() : "(no Money button)";
    h.$("exportopen").click(); await tick(10); const yr = h.$("ex_year") ? h.$("ex_year").value : "?"; h.close();
    info(`${TZ} ${label}: Money button "${txt}"; export year picked ${yr}; today ${h.w.ARC.todayStr()}`);
    ok(`${TZ} ${label}: today is ${wantYear} and the export year offered first is ${wantYear}`, h.w.ARC.todayStr().startsWith(wantYear) && yr === wantYear, `${h.w.ARC.todayStr()} / ${yr}`);
    if (wantYear === "2027") ok(`${TZ} Jan 1: Money doesn't say "No Purchases Or Sales Logged Yet" when last year has a sale`, !/Logged Yet/.test(txt), txt);
    h.w.close();
  }
  // leap day: log a sale on Feb 29 2028 through the form, then the 2028 export has it
  const at = new Date(2028, 1, 29, 12, 0).getTime();
  const h = await L.bootApp({ tanks, log: [] }, { at, waitTanks: 1 });
  h.openTank("Money"); await tick(20); h.set("ev", "sale", "change"); await tick(5); h.set("f_count", "3"); h.set("f_price", "15"); let n0 = h.toasts.length; h.$("logbtn").click(); const said = await h.waitToast(n0, 3000); await tick(100); h.close();
  ok(`${TZ} a sale logged on Feb 29 2028 is dated 2028-02-29`, h.logs().some((x) => x.type === "sale" && x.date === "2028-02-29"), `${said} ${J(h.logs().map((x) => x.date))}`);
  h.openTank("Money"); await tick(20); h.set("ev", "sale", "change"); await tick(5); h.set("f_count", "1"); h.set("f_price", "5"); h.set("fdate", "2027-02-29"); n0 = h.toasts.length; h.$("logbtn").click(); const s2 = await h.waitToast(n0, 3000); await tick(50); h.close();
  info(`${TZ} typing 2027-02-29 into the Log form's date box: the box is <input type="date">, which can't hold a day that doesn't exist (jsdom empties it, a phone's picker never offers it), so the entry is dated today: "${s2}" (readDate's own refusal is covered by dates-D.js)`);
  h.$("exportopen").click(); await tick(10); h.$("ex_money").click(); await tick(150);
  const csv = h.files[Object.keys(h.files).find((k) => /siphon-money-2028/.test(k))] || "";
  ok(`${TZ} Feb 29 sale is in the 2028 Sales & Purchases export`, /2028-02-29,Sale/.test(csv), csv.slice(0, 200));
  h.w.close();
}

// ---- 4. 24-hour phones ----
async function clock24() {
  const T = rec("A", { id: "a", name: "A", group: "Fish", wcDays: 1 });
  const h = await L.bootApp({ tanks: [T], log: [] }, { waitTanks: 1 });
  const ha = h.w.document.getElementById("remtime");
  info(`reminder time box: <input type="${ha && ha.type}"> (Android draws it in the phone's own 12/24-hour style); the app's own text always uses en-US 12-hour ("9:00 AM", app.js:294, :501) and en-US dates (shared.js:26-29), whatever the phone's language or 24-hour setting`);
  h.w.close();
}

(async () => {
  if (process.argv[2] === "one") {
    await fallBack();
    if (process.env.ALSO) { await clockAhead(); await yearEnd(); await clock24(); }
    console.log(out.join("\n")); console.log(`${TZ}: ${out.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed`);
    process.exit(0);
  }
  for (const tz of (process.env.TZS || "America/Phoenix,America/Denver,Europe/London,Australia/Sydney,Australia/Lord_Howe,Pacific/Chatham,America/St_Johns,America/Santiago,Pacific/Kiritimati,Etc/GMT+12").split(",")) {
    const r = spawnSync(process.execPath, [__filename, "one"], { env: { ...process.env, TZ: tz, ALSO: /Phoenix|Kiritimati|GMT\+12|Sydney/.test(tz) ? "1" : "" }, encoding: "utf8", maxBuffer: 64e6 });
    console.log(`==== TZ=${tz} ====\n${r.stdout}${r.stderr}`);
  }
})().catch((e) => { console.error(e); console.log(out.join("\n")); process.exit(2); });
