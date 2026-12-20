// Duet D (dates, time zones and schedules). Run from the repo root: node reports/2026-12-18-D/duet-D.js
// The main run spawns itself once per time zone (America/Phoenix, America/Denver, Europe/London, Asia/Tokyo).
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const ROOT = process.env.REPO || "/root/w/zr2wC";
const { JSDOM } = require(require("path").join(ROOT, "node_modules/jsdom"));

const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const results = []; let fails = 0;
const ok = (name, cond, detail = "") => { results.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${detail}`}`); if (!cond) fails++; };
const TZ = process.env.TZ;
const localMs = (y, mo, d, h, mi) => new Date(y, mo - 1, d, h, mi).getTime();

// ---- independent date arithmetic (whole days, UTC) ----
const dn = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const ds = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const plus = (s, k) => ds(dn(s) + k);
const todayAt = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const wdOf = (s) => WD[new Date(dn(s) * 864e5).getUTCDay()];

async function bootCard(lists, at, { units = null } = {}) {
  const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
  const LocalHass = require(path.join(ROOT, "app/www/localhass.js"));
  const FishLogic = require(path.join(ROOT, "app/www/fishlogic.js"));
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date; let shift = at - RD.now();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  w.SiphonPro = { active: true };
  if (units) w.localStorage.setItem("fishroom/pref.tempUnit", units);
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const logic = { ...FishLogic, runScript: (s, svc, d, o) => FishLogic.runScript(s, svc, d, { ...(o || {}), now: w.Date.now() }) };
  const local = LocalHass.createLocalHass(st, logic);
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, pro_gate: true, free_tanks: 5, units_pref: true });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  return { w, st, card, R, $: (id) => R.getElementById(id),
    setAt: async (ms) => { shift = ms - RD.now(); card._render(); await tick(); },
    set: (id, v, ev = "change") => { const el = R.getElementById(id); if (!el) throw new Error(`#${id} missing`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    tileText: (name) => { const b = [...R.querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); return b ? b.textContent.replace(/\s+/g, " ") : ""; },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); } };
}

// ---- 1. schedule wording at the phone clock's edges ----
const INSTANTS = [
  ["DST start (US)", 2026, 3, 8, 1, 59], ["DST start (US) +1h", 2026, 3, 8, 3, 1],
  ["DST end (US)", 2026, 11, 1, 0, 30], ["DST end (US) repeat hour", 2026, 11, 1, 1, 30], ["DST end (US) late", 2026, 11, 1, 23, 59],
  ["DST start (UK)", 2026, 3, 29, 0, 59], ["DST start (UK) +1h", 2026, 3, 29, 2, 1], ["DST end (UK)", 2026, 10, 25, 1, 30], ["DST end (UK) late", 2026, 10, 25, 23, 30],
  ["Jan 31 23:59", 2026, 1, 31, 23, 59], ["Feb 1 00:00", 2026, 2, 1, 0, 0], ["Feb 28 23:59 (2027)", 2027, 2, 28, 23, 59], ["Mar 1 00:01 (2027)", 2027, 3, 1, 0, 1],
  ["Feb 29 (2028)", 2028, 2, 29, 12, 0], ["Mar 1 (2028)", 2028, 3, 1, 0, 0], ["Dec 31 23:59", 2026, 12, 31, 23, 59], ["Jan 1 00:00", 2027, 1, 1, 0, 0], ["midnight", 2026, 12, 18, 0, 0],
];
async function scheduleEdges() {
  for (const [label, ...a] of INSTANTS) {
    const at = localMs(...a), today = todayAt(at), L = `${TZ} ${label} (today ${today})`;
    const T = (n, x) => rec(n, { id: n, name: n, group: "Fish", livestock: [], ...x });
    const wcs = [0, 1, 6, 7, 8, 40];
    const tanks = wcs.map((k) => T(`W${k}`, { wcDays: 7 }));
    tanks.push(T("Gear", { wcDays: 0, equipmentList: [{ name: "Filter", every: 30, last: plus(today, -31) }, { name: "Light", every: 30, last: plus(today, -30) }] }));
    tanks.push(T("Test", { wcDays: 0, testDays: 14 }), T("Dose", { wcDays: 0, doses: [{ what: "Ferts", every: 3 }] }));
    const fast = wdOf(plus(today, 2));
    tanks.push(T("Feed", { wcDays: 0, feedDays: 3, fastDays: [fast] }), T("FastToday", { wcDays: 0, feedDays: 1, fastDays: [wdOf(today)] }));
    tanks.push(T("Started", { wcDays: 7, started: plus(today, -9) }));
    const log = wcs.map((k, i) => rec(`wc${k}`, { id: `wc${k}`, tankId: `W${k}`, type: "wc", date: plus(today, -k), sortKey: i + 1 }));
    log.push(rec("t", { id: "t", tankId: "Test", type: "test", date: plus(today, -14), sortKey: 20, p_ph: 7 }), rec("d", { id: "d", tankId: "Dose", type: "dose", what: "Ferts", date: plus(today, -5), sortKey: 21 }));
    log.push(rec("f", { id: "f", tankId: "Feed", type: "feed", date: plus(today, -1), sortKey: 22 }), rec("f2", { id: "f2", tankId: "FastToday", type: "feed", date: plus(today, -3), sortKey: 23 }));
    const h = await bootCard({ tanks, log }, at);
    const m = h.card._model(), by = Object.fromEntries(m.tanks.map((t) => [t.name, t]));
    ok(`${L} page's today`, h.w.ARC.todayStr() === today, h.w.ARC.todayStr());
    for (const k of wcs) {
      const left = 7 - k, want = left < 0 ? `WC Overdue ${-left}d` : left === 0 ? "WC Due Today" : `WC In ${left}d`;
      const ago = k === 0 ? "Today" : k === 1 ? "Yesterday" : `${k}d Ago`;
      ok(`${L} wc ${k}d ago: "${want}"`, by[`W${k}`].statusText === want, by[`W${k}`].statusText);
      ok(`${L} wc ${k}d ago: tile "Last WC ${ago}"`, h.tileText(`W${k}`).includes(`Last WC ${ago}`), h.tileText(`W${k}`));
    }
    ok(`${L} no WC logged, started 9d ago, every 7: "WC Overdue 2d"`, by.Started.statusText === "WC Overdue 2d", by.Started.statusText);
    const g = by.Gear.gear;
    ok(`${L} gear 31d/30: overdue 1d, 30d/30: due today`, g[0].late && g[0].left === -1 && g[1].due && g[1].left === 0, J(g.map((x) => [x.left, x.late, x.due])));
    ok(`${L} test every 14, last 14d ago: due today`, by.Test.testInfo.due && by.Test.testInfo.left === 0, J(by.Test.testInfo));
    ok(`${L} dose every 3, last 5d ago: overdue 2d`, by.Dose.doseDue[0] && by.Dose.doseDue[0].left === -2, J(by.Dose.doseAll));
    // feeding: fed yesterday, every 3 days -> today+2, which is a fast day -> today+3
    ok(`${L} feed skips the fast day: "Next Feed In 3d"`, by.Feed.feedText === "Next Feed In 3d" && by.Feed.nextFeed === plus(today, 3), `${by.Feed.feedText} ${by.Feed.nextFeed}`);
    ok(`${L} today is a fast day and feeding is overdue: "Fast Day"`, by.FastToday.feedText === "Fast Day", by.FastToday.feedText);
    // the 14-day reminder schedule, worked out by hand
    const sched = h.card.dueSchedule(14);
    const want = [];
    for (let i = 0; i < 14; i++) {
      const d = plus(today, i);
      const wc = wcs.filter((k) => plus(today, 7 - k) <= d).length + (plus(today, -2) <= d ? 1 : 0);
      const feed = (i === 0 ? 0 : (wdOf(d) !== fast && plus(today, 3) <= d ? 1 : 0)) + (i === 0 ? 0 : (wdOf(d) !== wdOf(today) && plus(today, -2) <= d ? 1 : 0));
      const gear = 1, test = plus(today, 0) <= d ? 1 : 0, dose = 1;
      const txt = [wc ? `${wc} WC Due` : "", feed ? `${feed} Feeding${feed > 1 ? "s" : ""} Due` : "", gear ? `Gear Due On ${gear} Tank` : "", test ? `${test} Test Due` : "", dose ? `${dose} Dose Due` : ""].filter(Boolean).join(" · ");
      want.push({ date: d, text: txt });
    }
    const diff = want.map((x, i) => (sched[i] && sched[i].date === x.date && sched[i].text === x.text ? null : { want: x, got: sched[i] })).filter(Boolean);
    ok(`${L} dueSchedule(14): 14 days, dates and wording`, sched.length === 14 && !diff.length, J(diff.slice(0, 2)));
  }
}

// ---- 2. logging at the edge of a day through the Log form ----
async function logWc(h, name, date) {
  await h.open(name); h.set("ev", "wc"); await tick();
  h.set("f_pct", "25", "input"); if (date) h.set("fdate", date, "input");
  h.$("logbtn").click(); await tick(300);
  h.$("close") && h.$("close").click(); await tick(600);
}
async function dayEdges() {
  const T = rec("Edge", { id: "e", name: "Edge", group: "Fish", wcDays: 7, livestock: [] });
  for (const [label, a, b] of [["US DST end", [2026, 11, 1, 23, 59], [2026, 11, 2, 0, 1]], ["UK DST end", [2026, 10, 25, 23, 59], [2026, 10, 26, 0, 1]], ["year end", [2026, 12, 31, 23, 59], [2027, 1, 1, 0, 1]], ["leap day", [2028, 2, 28, 23, 59], [2028, 2, 29, 0, 1]]]) {
    const at = localMs(...a), today = todayAt(at), L = `${TZ} ${label}`;
    const h = await bootCard({ tanks: [T] }, at);
    await logWc(h, "Edge");
    const e = h.st.lists.log.map((x) => P(x.description)).find((x) => x.type === "wc");
    ok(`${L}: WC logged at 23:59 is dated ${today}`, e && e.date === today, J(e));
    ok(`${L}: right after, "WC In 7d" and "Last WC Today"`, h.tileText("Edge").includes("WC In 7d") && h.tileText("Edge").includes("Last WC Today"), h.tileText("Edge"));
    await h.setAt(localMs(...b));
    ok(`${L}: two minutes later (${todayAt(localMs(...b))}), "WC In 6d" and "Last WC Yesterday"`, h.tileText("Edge").includes("WC In 6d") && h.tileText("Edge").includes("Last WC Yesterday"), h.tileText("Edge"));
  }
}

async function futureDates() {
  const T = rec("Fut", { id: "fu", name: "Fut", group: "Fish", wcDays: 7, livestock: [] });
  const at = localMs(2026, 12, 18, 12, 0), today = todayAt(at);
  const h = await bootCard({ tanks: [T] }, at);
  await logWc(h, "Fut", plus(today, 1));
  const e = h.st.lists.log.map((x) => P(x.description)).find((x) => x.type === "wc");
  results.push(`INFO  ${TZ} WC dated tomorrow: saved ${J(e && e.date)}, tile "${h.tileText("Fut")}", status "${h.card._model().tanks[0].statusText}"`);
  ok(`${TZ} WC dated tomorrow: the tile does not say "Last WC In 1d"`, !/Last WC In 1d/.test(h.tileText("Fut")), h.tileText("Fut"));
  const h2 = await bootCard({ tanks: [T] }, at);
  await h2.open("Fut"); h2.set("ev", "wc"); await tick(); h2.set("f_pct", "25", "input"); h2.set("fdate", plus(today, 2), "input");
  h2.$("logbtn").click(); await tick(300);
  ok(`${TZ} WC dated 2 days ahead is refused`, !h2.st.lists.log.length, J(h2.st.lists.log));
}

// ---- 3. a backdated entry logged late on the day the clocks go back ----
async function fallBackOrder() {
  const T = rec("Order", { id: "o", name: "Order", group: "Fish", wcDays: 7, livestock: [] });
  for (const [label, day] of [["US", [2026, 11, 1]], ["UK", [2026, 10, 25]]]) {
    const morning = localMs(...day, 0, 10), late = localMs(...day, 23, 30), today = todayAt(morning), L = `${TZ} ${label} clocks-back day`;
    const h = await bootCard({ tanks: [T] }, morning);
    await logWc(h, "Order");
    await h.setAt(late);
    await logWc(h, "Order", plus(today, -1));
    const es = h.st.lists.log.map((x) => P(x.description)).filter((x) => x.type === "wc").sort((a, b) => a.sortKey - b.sortKey);
    ok(`${L}: WC at 00:10 today, then one backdated to yesterday at 23:30: the list keeps them in date order`, es.length === 2 && es[0].date < es[1].date, J(es.map((x) => [x.date, new Date(x.sortKey).toISOString()])));
    ok(`${L}: the tile still says "Last WC Today" and "WC In 7d"`, h.tileText("Order").includes("Last WC Today") && h.tileText("Order").includes("WC In 7d"), h.tileText("Order"));
  }
}

// ---- 4. °F / °C ----
async function units() {
  const at = localMs(2026, 12, 18, 12, 0);
  const T = rec("Temp", { id: "tt", name: "Temp", group: "Fish", wcDays: 0, livestock: [], waterParams: [{ k: "temp", lo: 76, hi: 80 }], testDays: 0 });
  const h = await bootCard({ tanks: [T] }, at, { units: "C" });
  await h.open("Temp");
  h.set("ev", "test"); await tick();
  const inp = [...h.R.querySelectorAll("input")].find((x) => /temp/i.test(x.id));
  inp.value = "26.7"; inp.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  h.$("logbtn").click(); await tick(300);
  const e = h.st.lists.log.map((x) => P(x.description)).find((x) => x.type === "test");
  const m = h.card._model().tanks[0];
  h.card._render(); await tick();
  const pop = (h.R.querySelector(".modal") || h.R).textContent.replace(/\s+/g, " ");
  const warn = (pop.match(/Temp 26\.7[^)]*\)/) || [""])[0];
  results.push(`INFO  °C popup after logging 26.7 °C against a 76–80 °F target: "${warn}"; tile "${h.tileText("Temp")}"`);
  ok(`°C: the tile's warning badge shows the reading in °C (26.7), not the stored °F number`, !/Temp 80\.1/.test(h.tileText("Temp")), h.tileText("Temp"));
  ok(`°C: the target is shown as 24.4–26.7`, /24\.4–26\.7/.test(pop), pop.slice(0, 200));
  ok(`°C: a reading of 26.7 °C (the target's own top, as shown) counts as in range`, !m.outRange.length, `stored ${e && e.p_temp} °F; out of range: ${J(m.outRange.map((x) => [x.p.k, x.v]))}`);
  // the same the other way at the bottom
  const h2 = await bootCard({ tanks: [T] }, at, { units: "C" });
  await h2.open("Temp"); h2.set("ev", "test"); await tick();
  const i2 = [...h2.R.querySelectorAll("input")].find((x) => /temp/i.test(x.id)); i2.value = "24.4"; i2.dispatchEvent(new h2.w.Event("input", { bubbles: true }));
  h2.$("logbtn").click(); await tick(300);
  const m2 = h2.card._model().tanks[0], e2 = h2.st.lists.log.map((x) => P(x.description)).find((x) => x.type === "test");
  ok(`°C: a reading of 24.4 °C (the target's own bottom, as shown) counts as in range`, !m2.outRange.length, `stored ${e2 && e2.p_temp} °F; out of range: ${J(m2.outRange.map((x) => [x.p.k, x.v]))}`);
  // switching back to °F shows the stored value; editing in °C and saving unchanged keeps the °F value
  const T2 = rec("Kept", { id: "tk", name: "Kept", group: "Fish", wcDays: 0, livestock: [], waterParams: [{ k: "temp" }] });
  const h3 = await bootCard({ tanks: [T2], log: [rec("x", { id: "x", tankId: "tk", type: "test", date: "2026-12-17", sortKey: 1, p_temp: 78, note: "a" })] }, at, { units: "C" });
  await h3.open("Kept");
  const ed = [...h3.R.querySelectorAll("[data-editlog]")].find((b) => b.dataset.editlog === "u-x"); ed.click(); await tick();
  ok(`°C edit box shows 78 °F as 25.6`, h3.$("le_p_temp") && h3.$("le_p_temp").value === "25.6", h3.$("le_p_temp") && h3.$("le_p_temp").value);
  h3.set("le_note", "b", "input"); h3.$("lesave").click(); await tick(300);
  ok(`°C: editing only the note keeps 78 °F exactly`, P(h3.st.lists.log[0].description).p_temp === 78, h3.st.lists.log[0].description);
}

// ---- 5. Phone Reminders across a clock change (the app page) ----
async function reminders() {
  const res = [];
  for (const [label, now, time] of [["fall back", localMs(2026, 10, 26, 10, 0), "09:00"], ["spring forward", localMs(2026, 3, 2, 10, 0), "09:00"], ["spring forward, 2:30 AM", localMs(2026, 3, 2, 10, 0), "02:30"], ["UK fall back", localMs(2026, 10, 20, 10, 0), "09:00"]]) {
    const files = {}; const lists = { tanks: [rec("A", { id: "ta", name: "A", group: "Fish", wcDays: 1 })], log: [rec("w", { id: "w", tankId: "ta", type: "wc", date: "2026-01-01", sortKey: 1 })] };
    for (const k of ["tanks", "log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = J(lists[k] || []);
    const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    const RD = w.Date, shift = now - RD.now();
    w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
    w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => ({ number: 5, commit: "abc", date: "2026-12-17", store: "test" }) }; throw new Error("x"); };
    Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
    const calls = { schedule: [] };
    const LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule(o) { calls.schedule.push(o); return {}; }, async cancel() {}, async getPending() { const l = calls.schedule[calls.schedule.length - 1]; return { notifications: l ? l.notifications : [] }; }, async checkExactNotificationSetting() { return { exact_alarm: "granted" }; } };
    w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return {}; }, async deleteFile({ path: p }) { delete files[p]; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; }, async readdir() { return { files: [] }; }, async mkdir() {}, async rename({ from, to }) { files[to] = files[from]; delete files[from]; } }, LocalNotifications, Preferences: { async get() { return { value: null }; }, async set() {} }, App: { addListener() {} } } };
    w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time }));
    w.ARC_DEVICE_DATES = true;
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
    await tick(2800);
    const list = (calls.schedule[calls.schedule.length - 1] || { notifications: [] }).notifications;
    const [hh, mm] = time.split(":").map(Number);
    const days = list.map((n) => { const d = n.schedule.at; return `${todayAt(d.getTime())} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; });
    const today = todayAt(now);
    const want = Array.from({ length: 13 }, (_, i) => `${plus(today, i + 1)} ${time}`);
    const off = days.filter((x, i) => x !== want[i]);
    ok(`${TZ} reminders, ${label}: 13 days (today's ${time} has passed), each at ${time} local`, list.length === 13 && !off.length, `${list.length} scheduled; differing: ${J(off.slice(0, 3))}`);
    res.push(`INFO  ${TZ} ${label}: first ${days[0]}, last ${days[days.length - 1]}, status line "${w.document.getElementById("remstatus").textContent}"`);
  }
  results.push(...res);
}

(async () => {
  const which = process.argv[2];
  if (which === "one") {
    await scheduleEdges(); await dayEdges(); await fallBackOrder(); await futureDates();
    if (TZ === "America/Phoenix") await units();
    await reminders();
    console.log(results.join("\n")); console.log(`\n${TZ}: ${results.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed`);
    process.exit(fails ? 1 : 0);
  }
  let bad = 0;
  for (const tz of (process.env.TZS || "America/Phoenix,America/Denver,Europe/London,Asia/Tokyo,Etc/GMT+12,Pacific/Kiritimati,Australia/Lord_Howe,Asia/Kolkata,America/St_Johns,Pacific/Chatham,Australia/Sydney").split(",")) {
    const r = spawnSync(process.execPath, [__filename, "one"], { env: { ...process.env, TZ: tz }, encoding: "utf8", maxBuffer: 64e6 });
    console.log(`==== TZ=${tz} ====\n${r.stdout}${r.stderr}`); if (r.status) bad++;
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
