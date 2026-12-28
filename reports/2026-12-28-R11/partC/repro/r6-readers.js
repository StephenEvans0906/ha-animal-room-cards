// R6 part C, class 2 (two readers for one value): the same todo.reptiles / todo.reptile_log items, read by Corkbark
// (apps/reptile, rmodel.js) and by the Reptiles dashboard card (cards/reptile-room-card.js). Each case is one animal with
// one value written the way Home Assistant's chat (script.reptile_update `changes`, script.reptile_log `date`) or an
// older build stores it. Prints what each app makes of it.
// Run: REPO=<checkout> node r6-readers.js   (output out/r6-readers.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const CR = require("./card-rig.js");
const { item, seedStore, act, sleep } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const sk = (d, n) => Date.parse(d + "T15:00:00Z") + n;
let n = 0;
const A = (id, name, extra) => item(name, { id, name, species: "Ball Python", group: "snake", sex: "Male", acquired: "2025-01-01", added: "2025-01-01", feedDays: 7, updated: 1, v: 1, ...extra }, "u-" + id);
const E = (aid, type, date, extra = {}) => item(`${date} · ${aid} · ${type}`, { id: "e" + (++n), animalId: aid, type, date, sortKey: sk(/^\d{4}-\d\d-\d\d$/.test(String(date)) ? date : "2026-12-18", n), ts: 1000 + n, updated: 1, v: 1, ...extra }, "ul-" + n);
const CASES = [
  // [id, what, animal extras, log entries]
  ["ctl", "control: Feeds Every 7, fed 2026-12-18", {}, (id) => [E(id, "feed", "2026-12-18", { prey: "Small Rat" })]],
  ["fd1", "Feeds Every \"every 10 days\" (HA chat), fed 2026-12-18", { feedDays: "every 10 days" }, (id) => [E(id, "feed", "2026-12-18")]],
  ["fd2", "Feeds Every \"10-14\", fed 2026-12-18", { feedDays: "10-14" }, (id) => [E(id, "feed", "2026-12-18")]],
  ["fd3", "Feeds Every \"2 weeks\", fed 2026-12-18", { feedDays: "2 weeks" }, (id) => [E(id, "feed", "2026-12-18")]],
  ["fd4", "Feeds Every \"10 days\", fed 2026-12-18", { feedDays: "10 days" }, (id) => [E(id, "feed", "2026-12-18")]],
  ["dt1", "fed, dated \"12/18/2026\" (HA chat date)", {}, (id) => [E(id, "feed", "12/18/2026")]],
  ["dt2", "fed, dated \"Dec 18, 2026\"", {}, (id) => [E(id, "feed", "Dec 18, 2026")]],
  ["dt3", "fed, dated \"2026-12-18T10:00:00\"", {}, (id) => [E(id, "feed", "2026-12-18T10:00:00")]],
  ["dt4", "weighed 1500 g dated \"12/15/2026\", then fed 40 g on 2026-12-18 (prey % check)", { preyPct: [10, 15] }, (id) => [E(id, "weight", "12/15/2026", { grams: 1500 }), E(id, "feed", "2026-12-18", { preyG: 40 })]],
  ["pp1", "Prey % \"10-15%\" (text), weighed 1500 g, fed 40 g", { preyPct: "10-15%" }, (id) => [E(id, "weight", "2026-12-15", { grams: 1500 }), E(id, "feed", "2026-12-18", { preyG: 40 })]],
  ["pp2", "Prey % [\"10\",\"15\"] (strings), weighed 1500 g, fed 40 g", { preyPct: ["10", "15"] }, (id) => [E(id, "weight", "2026-12-15", { grams: 1500 }), E(id, "feed", "2026-12-18", { preyG: 40 })]],
  ["tg1", "Day target \"84-88\" (text)", { tgt: { tDay: "84-88" } }, () => []],
  ["tg2", "no targets, Day Temps \"88-90°F warm hide\" (dashboard note)", { tempDay: "88-90°F warm hide", humidity: "55-65%" }, () => []],
  ["aq1", "Acquired \"10/15/2026\", never fed", { acquired: "10/15/2026", added: undefined }, () => []],
  ["q1", "Quarantine Since \"12/01/2026\", Days \"60 days\"", { qSince: "12/01/2026", qDays: "60 days" }, () => []],
  ["q2", "Quarantine Since \"2026-12-01\", Days \"60 days\"", { qSince: "2026-12-01", qDays: "60 days" }, () => []],
  ["gr1", "gear Thermostat every 180, last \"06/01/2026\" (HA chat date)", { gear: [{ name: "Thermostat", every: 180, last: "06/01/2026" }] }, () => []],
  ["gr2", "gear Thermostat every \"180 days\", last 2026-06-01", { gear: [{ name: "Thermostat", every: "180 days", last: "2026-06-01" }] }, () => []],
  ["bu1", "UVB bulb T5, went in \"06/01/2026\" (HA chat date) — Corkbark only", { bulbs: [{ id: "u1", kind: "uvb", type: "t5", installed: "06/01/2026" }] }, () => []],
  ["cs0", "care Misting every 3, careSet.mist \"12/01/2026\" (the day the schedule was set)", { care: { mist: 3 }, careSet: { mist: "12/01/2026" } }, () => []],
  ["cs1", "care Misting every \"2 days\" (text)", { care: { mist: "2 days" } }, () => []],
  ["cs2", "care Misting every \"every 2 days\"", { care: { mist: "every 2 days" } }, () => []],
  ["rd1", "reading tempF \"88°F\", rh \"60%\" (text)", {}, (id) => [E(id, "reading", "2026-12-20", { tempF: "88°F", rh: "60%" })]],
  ["md1", "medication course days \"7 days\" from 2026-12-18", {}, (id) => [E(id, "med", "2026-12-18", { what: "Baytril", days: "7 days", doseMl: 0.2 })]],
  ["md2", "medication course days 7 from \"12/18/2026\"", {}, (id) => [E(id, "med", "12/18/2026", { what: "Baytril", days: 7, doseMl: 0.2 })]],
  ["sh1", "sheds dated \"11/15/2026\" and 2026-12-15 (shed gap)", {}, (id) => [E(id, "shed", "11/15/2026", { quality: "clean" }), E(id, "shed", "2026-12-15", { quality: "clean" })]],
  ["bl1", "blue dated \"12/19/2026\" after a feed on 2026-12-10", {}, (id) => [E(id, "feed", "2026-12-10"), E(id, "blue", "12/19/2026")]],
];
const animals = CASES.map(([id, , ex]) => { const it = A(id, id.toUpperCase(), ex); const d = JSON.parse(it.description); Object.keys(d).forEach((k) => d[k] === undefined && delete d[k]); it.description = JSON.stringify(d); return it; });
const logs = CASES.flatMap(([id, , , f]) => f(id));
(async () => {
  // Corkbark, same clock day as the card rig (Dec 21, 2026)
  const T = await L.boot({ store: seedStore({ animals, log: logs, settings: { pro: true } }), now: Date.parse("2026-12-21T19:00:00Z") });
  const h = CR.make({ "todo.reptiles": animals.map((x) => ({ ...x })), "todo.reptile_log": logs.map((x) => ({ ...x })) }); await h.ready();
  const cm = h.card._model();
  say(`Corkbark boot errors ${JSON.stringify(T.errors)} · clock: both Dec 21, 2026`);
  say("(The card feeds on Saturdays by design: compare which values are read, not the weekday.)\n");
  for (const [id, what] of CASES) {
    const a = T.R.model.byId[id], c = cm.animals.find((x) => x.id === id);
    const ck = [];
    const cc = [];
    if (/^fd|ctl|^dt[123]|^aq|^bl/.test(id)) { ck.push(`feedDays ${JSON.stringify(a.feedDays)} · last fed ${a.lastFeed ? a.lastFeed.d.date : "none"} · "${a.statusText}" (due ${a.due})`); cc.push(`feedDays ${JSON.stringify(c.feedDays)} · last fed ${c.lastFeed ? JSON.stringify(c.lastFeed._d.date) : "none"} · "${c.statusText}" (due ${c.due})`); }
    if (/^dt4|^pp/.test(id)) { ck.push(`preyPct ${JSON.stringify(a.preyPct)} · weight ${a.lastW ? a.lastW.g + " g " + a.lastW.date : "none"} · prey check ${a.preySize ? JSON.stringify({ pct: a.preySize.pct && +a.preySize.pct.toFixed(1), state: a.preySize.state || a.preySize.verdict }) : "none"} · alerts ${JSON.stringify(a.alerts.map((x) => x.text || x))}`); cc.push(`preyPct ${JSON.stringify(c.preyPct)} · weights ${JSON.stringify(c.weights.map((w) => [w.date, w.g]))} · prey check ${c.preyChk ? JSON.stringify({ pct: +c.preyChk.pct.toFixed(1), stepUp: c.preyChk.stepUp }) : "none"} · alerts ${JSON.stringify(c.alerts)}`); }
    if (/^tg/.test(id)) { ck.push(`targets ${JSON.stringify(a.targets)}`); cc.push(`tgt as stored ${JSON.stringify(c.tgt)}`); }
    if (/^q/.test(id)) { ck.push(`quarantine ${JSON.stringify(a.quarantine && { since: a.quarantine.since || a.qSince, days: a.quarantine.days, end: a.quarantine.end, day: a.quarantine.day })}`); cc.push(`quarantine ${JSON.stringify(h.card._quar(c))}`); }
    if (/^gr/.test(id)) { ck.push(`gear ${JSON.stringify(a.gearList.map((g) => ({ name: g.name, every: g.every, last: g.last, due: g.due })))}`); cc.push(`gear ${JSON.stringify(c.gearList.map((g) => ({ name: g.name, every: g.every, last: g.last, due: g.due })))}`); }
    if (/^cs/.test(id)) { ck.push(`care ${JSON.stringify(a.careDue && a.careDue.map ? a.careDue.map((x) => ({ k: x.k, every: x.every, due: x.due })) : a.care)} · care read ${JSON.stringify(a.care)}`); cc.push(`care ${JSON.stringify(c.careDue.map((x) => ({ k: x.k, every: x.every, due: x.due })))}`); }
    if (/^bu/.test(id)) { ck.push(`bulbs ${JSON.stringify(a.bulbList.map((b) => ({ label: b.label, since: b.since, replaceBy: b.replaceBy, state: b.state })))}`); cc.push("(the card has no bulbs)"); }
    if (/^rd/.test(id)) { ck.push(`last reading ${JSON.stringify(a.lastReading && { tempF: a.lastReading.tempF, rh: a.lastReading.rh, date: a.lastReading.date })}`); }
    if (/^md/.test(id)) { ck.push(`course ${JSON.stringify(a.course && { what: a.course.what, days: a.course.days, date: a.course.date })} · today rows ${JSON.stringify(T.R.model.todayRows.filter((r) => r.a && r.a.id === id).map((r) => r.text))}`); cc.push(`courses ${JSON.stringify(h.card._courses(c).map((x) => ({ what: x.what, days: x.days, start: x.start, day: x.day })))}`); }
    if (/^sh/.test(id)) { ck.push(`sheds ${JSON.stringify((a.sheds || []).map((s) => s.date || (s.d && s.d.date)))} · avg ${a.shedAvg}`); cc.push(`sheds ${JSON.stringify(c.sheds.map((s) => s.date))} · avg ${c.shedAvg}`); }
    // the card popup's Details / Status text, for the values it only shows
    await h.click(`[data-open='u-${id}']`).catch(() => {}); const pop = h.modal(); if (h.q("#close")) await h.click("#close");
    if (/^tg|^rd|^aq|^q/.test(id)) cc.push(`popup: ${pop.replace(/^.*?Details & Notes/, "Details: ").slice(0, 260)}${/^rd/.test(id) ? " · status " + (pop.match(/Last Reading[^A-Z]*[^ ]*/) || [""])[0] : ""}`);
    await act(T, "tab", { t: "animals" }); await act(T, "animal", { id }); await act(T, "atab", { t: /^tg|^rd|^aq|^q/.test(id) ? "details" : "overview" });
    if (/^tg|^rd|^aq|^q/.test(id)) ck.push(`page: ${T.text("main").replace(/^.*?Details/, "").slice(0, 260)}`);
    say(`== ${id}: ${what}\n   Corkbark: ${ck.join("\n             ")}\n   Card:     ${cc.join("\n             ")}`);
  }
  // the Vet Sheet (Corkbark) for the animal with dashboard Day Temps text: the Overview reads targets from it, does the Vet Sheet?
  say(`\nCorkbark errors: ${JSON.stringify(T.errors)}`);
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r6-readers.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", "r6-readers.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
