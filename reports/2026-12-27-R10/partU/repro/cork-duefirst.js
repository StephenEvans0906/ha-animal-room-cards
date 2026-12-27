// R7 part U (3): Due first, Corkbark (apps/reptile/www, rmodel.js + rapp.js) against the Reptiles dashboard card
// (cards/reptile-room-card.js, _model0 + _careHtml), the SAME Home Assistant items with older shapes of dates and schedules.
// For every Care / Gear row: the big line (due status), its urgency colour (red / amber / plain) and the small line
// (last done, how often). Maintenance Days and Your Own Care Items are app-only on purpose (AGENTS.md), so they are left off.
// A row prints SAME (status and colour agree) or DIFF. Run: REPO=<checkout> node cork-duefirst.js
const path = require("path");
const C = require("./cork-lib.js");
const rig = require("./card-rig.js");
const REPO = C.REPO, J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z"); // Mon Dec 21 2026, 12:00 Phoenix (the card rig's clock)
let uid = 1;
const item = (summary, d) => ({ uid: "x" + uid++, summary, status: "needs_action", description: J(d) });
const sk = (d, h = 9) => Date.parse(d + "T00:00:00-07:00") + h * 3600000;
const animals = [
  // schedules as text, start dates in older shapes
  item("Rex", { id: "rex", species: "Ball Python", feedDays: 10, care: { water: "every 3 days", spot: "weekly", substrate: "2 weeks", soak: "3d" }, careSet: { water: "12/01/2026", spot: "Dec 14, 2026", substrate: "2026-12-10", soak: "12/19/2026" } }),
  // a care set with no start (older card / HA chat): due today in both now (R6)
  item("Mo", { id: "mo", species: "Corn Snake", feedDays: 10, care: { spot: 7, mist: "1" } }),
  // care done, logged with older date shapes
  item("Cy", { id: "cy", species: "Leopard Gecko", feedDays: 7, care: { water: 3, dust: "every 2 days", mist: 1 }, careSet: { water: "2026-12-01" } }),
  // gear: every as text, Last in older shapes, a gear entry in an older shape, gear with no schedule, a UVB bulb kind
  item("Ada", { id: "ada", species: "Ball Python", feedDays: 14, gear: [{ name: "UVB", kind: "uvb", every: "180", last: "Jun 1, 2026" }, { name: "Heat Mat", every: "monthly", last: "12/01/2026" }, { name: "Hide", last: "12/15/2026" }] }),
  item("Kai", { id: "kai", species: "Crested Gecko", feedDays: 3, gear: [{ name: "Mister Filter", kind: "other", every: "2 weeks", last: "2026-12-01" }, { name: "Café Bulb", kind: "heat", every: 30, last: "2026-11-01" }], care: { mist: 1 }, careSet: { mist: "Dec 22, 2026" } }),
  // junk / edge: zero, negative, "10-14", huge, a careSet in the future, a "[object Object]" careSet
  item("Zed", { id: "zed", species: "Tegu", feedDays: 7, care: { water: "10-14", spot: 0, mist: -3, substrate: "99999", soak: "every 5 days" }, careSet: { water: "2026-12-15", soak: "2027-01-10", substrate: "[object Object]" } }),
];
const log = [
  item("Cy water", { id: "l1", animalId: "cy", type: "care", care: "water", date: "12/19/2026", sortKey: sk("2026-12-19"), ts: sk("2026-12-19") }),
  item("Cy dust", { id: "l2", animalId: "cy", type: "care", care: "dust", date: "Dec 20, 2026", sortKey: sk("2026-12-20"), ts: sk("2026-12-20") }),
  item("Cy mist", { id: "l3", animalId: "cy", type: "care", care: "mist", date: "2026-12-20T21:00:00", sortKey: sk("2026-12-20", 21), ts: sk("2026-12-20", 21) }),
  item("Ada UVB", { id: "l4", animalId: "ada", type: "gear", what: "uvb", date: "07/01/2026", sortKey: sk("2026-07-01"), ts: sk("2026-07-01") }),
  item("Kai bulb", { id: "l5", animalId: "kai", type: "gear", what: "Cafe Bulb", date: "2026-12-05", sortKey: sk("2026-12-05"), ts: sk("2026-12-05") }),
  item("Kai mist", { id: "l6", animalId: "kai", type: "care", care: "mist", date: "2026-12-21", sortKey: sk("2026-12-21", 8), ts: sk("2026-12-21", 8) }),
];
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const urg = (cls) => (/\blate\b|\bneg\b/.test(cls) ? "red" : /\bwarnc?\b/.test(cls) ? "amber" : "plain");
// "Overdue 5d" / "5 Days Late" → +5, "Due Today" → 0, "Due In 3d" / "Due In 3 Days" → -3
const late = (s) => { let m; if ((m = /Overdue (\d+)d/.exec(s)) || (m = /(\d+) Days? Late/.exec(s))) return +m[1]; if (/Due Today/.test(s)) return 0; if ((m = /Due In (\d+)/.exec(s))) return -m[1]; return null; };
// STATE=<out/state-cork-*.json>: run on an old phone's carried-over data instead (the same items Home Assistant holds after its sync)
if (process.env.STATE) { const st = JSON.parse(require("fs").readFileSync(process.env.STATE, "utf8")); animals.length = 0; log.length = 0; animals.push(...JSON.parse(st["reptileroom/animals.json"] || "[]")); log.push(...JSON.parse(st["reptileroom/log.json"] || "[]")); }
(async () => {
  const store = { "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]" };
  const h = await C.boot(REPO, store, Date.parse("2026-12-21T12:00:00"));
  const app = {};
  for (const a of h.R.model.animals) {
    await h.openAnimal(a.name);
    const rows = h.$$(".trow").filter((r) => r.querySelector('[data-act="caredone"],[data-act="gearrep"]'));
    app[a.id] = rows.map((r) => { const d = r.querySelector(".tdue"); return { name: sq(r.querySelector(".tn").textContent), big: d ? sq(d.textContent) : sq(r.querySelector(".tx").textContent), cls: d ? d.className : "", small: d ? sq(r.querySelector(".tx").textContent) : "" }; });
  }
  const r = rig.make({ "todo.reptiles": animals.map((x) => ({ ...x })), "todo.reptile_log": log.map((x) => ({ ...x })) }, { now: NOW });
  await r.ready();
  const cm = r.card._model(), card = {};
  const doc = r.w.document;
  for (const a of cm.animals) {
    if (!a.id) continue;
    const div = doc.createElement("div"); div.innerHTML = r.card._careHtml(a);
    card[a.id] = [...div.querySelectorAll(".kv.care")].map((k) => { const b = k.querySelector(".duebig"), s = b && b.nextElementSibling && b.nextElementSibling.tagName === "DIV" ? b.nextElementSibling : null; return { name: sq(k.firstElementChild.textContent).replace(/^\S+\s/, ""), big: b ? sq(b.textContent) : "", cls: b ? b.className : "", small: s ? sq(s.textContent) : "" }; });
  }
  // the card's own Care Today list and the app's Today, for the same animals
  const appToday = h.R.model.todayRows.filter((x) => x.kind === "care" || x.kind === "gear").map((x) => `${x.a.name}: ${x.text}`);
  console.log(`# Corkbark app vs Reptiles card, Due first rows, the same items; app today ${h.R.model.today}; ${REPO}`);
  console.log(`Corkbark errors: ${h.errors.length ? h.errors.join(" | ") : "none"}`);
  let diffs = 0, word = 0;
  const NAMES = { "Fresh Water": "Water Change", "Substrate Change": "Full Substrate Change", "Calcium / Vitamins": "Calcium / Vitamin Dusting" };
  for (const id of Object.keys(app)) {
    const A = app[id], Bs = card[id] || [];
    const seen = new Set();
    for (const x of A) {
      const y = Bs.find((z) => z.name === (NAMES[x.name] || x.name)); if (y) seen.add(y.name);
      const la = late(x.big), lb = y ? late(y.big) : undefined;
      const same = y && la === lb && urg(x.cls) === urg(y.cls);
      if (!same) diffs++;
      if (same && x.big !== y.big) word++;
      console.log(`${same ? "SAME" : "DIFF"} ${id} ${x.name}: app "${x.big}" [${urg(x.cls)}] "${x.small}" | card ${y ? `"${y.big}" [${urg(y.cls)}] "${y.small}"` : "NO ROW"}`);
    }
    for (const y of Bs) if (!seen.has(y.name)) { diffs++; console.log(`DIFF ${id} ${y.name}: app NO ROW | card "${y.big}" [${urg(y.cls)}] "${y.small}"`); }
  }
  console.log(`app Today care/gear rows: ${J(appToday)}`);
  console.log(`${diffs} DIFF rows; ${word} rows agree on the status but word it differently`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
