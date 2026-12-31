// R5 findings 13, 14 and 15, polish (test3054):
// - Corkbark's Vet Sheet says Owned Since the earliest log date when the Acquired date is later (never "(Today)" above
//   months of history); the clutch hatch window says when the incubator's temperature is outside the guide's band;
// - one form for a late feed in Corkbark: "Feed Overdue Since …" on Today and the widget too, as on the animal page;
// - Leaflitter: "Nothing shows as late while you're away", "💵 Sale Or Trade"; Siphon's trip heading "✈️ Away Until
//   <last day away>" and its pre-trip line end on the last day away, as Welcome Back does;
// - finding 15 (by design): one muted line under Maintenance Days in each app.
const fs = require("fs"), path = require("path");
const V = require("../apps/reptile/www/rvet.js");
const M = require("../apps/reptile/www/rmodel.js");
const Br = require("../apps/reptile/www/rbreed.js");
const src = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const J = JSON.stringify;
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log("FAIL - " + msg); } else console.log("ok - " + msg); };
const today = "2026-12-24";
const animal = (acq) => ({ uid: "bo", summary: "Bo", description: J({ id: "bo", group: "snake", species: "Ball Python", feedMode: "schedule", feedDays: 7, acquired: acq }) });
const log = [["2026-06-02", "feed"], ["2026-09-01", "feed"], ["2026-12-10", "feed"]].map(([d, type], i) => ({ uid: `l${i}`, summary: "x", description: J({ id: `l${i}`, type, animalId: "bo", date: d, sortKey: Date.parse(d) + i }) }));
const owned = (acq) => { const m = M.build({ animals: [animal(acq)], log, freezer: [] }, { today }); const F = V.facts(m.animals[0], { today, months: 12 }); const row = (F.id || []).find((x) => x[0] === "Owned Since"); return row ? row[1] : ""; };
check(owned(today) === "Jun 2, 2026 (6 Months)" || /^Jun 2, 2026 \(/.test(owned(today)), `Acquired today, logs since June: Owned Since the first log (${owned(today)})`);
check(!/Today/.test(owned(today)), "never \"(Today)\" above months of history");
check(/^Jan 5, 2026 \(/.test(owned("2026-01-05")), `an earlier Acquired date stays (${owned("2026-01-05")})`);
// the hatch window outside the guide's band
const w1 = Br.hatchWindow({ laid: "2026-12-01", incF: 95 }, Br.incOf({ inc: { days: [55, 65], f: [88, 90] } }));
check(/95°F Is Outside The Guide's Range$/.test(w1.label) && w1.outside === true && w1.about, `one band, 95°F: ${w1.label}`);
const w2 = Br.hatchWindow({ laid: "2026-12-01", incF: 89 }, Br.incOf({ inc: { days: [55, 65], f: [88, 90] } }));
check(w2.label === "At 88–90°F: 55–65 Days" && !w2.outside, `inside the band: as before (${w2.label})`);
// a late feed: one form
const m = M.build({ animals: [animal("2026-01-05")], log, freezer: [] }, { today });
const row = m.todayRows.find((r) => r.kind === "feed");
check(row && row.state === "late" && /^Feed Overdue Since /.test(row.text), `Today's row: ${row && row.text}`);
const wd = M.widgetData(m, []);
check(J(wd).includes("Feed Overdue Since") && !/Feed: \d+ Days? Late/.test(J(wd)), "the widget says it the same way");
check(!/Feed: \$\{r\.late\}/.test(src("apps/reptile/www/rapp.js")), "Today draws the row's own text");
// Leaflitter and Siphon wording
check(/Nothing shows as late while you're away/.test(src("apps/isopod/src/isoroom.js")) && !/Nothing shows as due/.test(src("apps/isopod/src/isoroom.js")), "Leaflitter: Nothing shows as late");
check((src("apps/isopod/src/isolayout.js").match(/💵 Log A Sale Or Trade/g) || []).length === 2 && !/Sale \/ Trade<\/b/.test(src("apps/isopod/src/isolayout.js")), "Leaflitter: 💵 Sale Or Trade");
const aw = src("app/www/away.js");
check(/✈️ Away Until \$\{esc\(short\(lastAway\(now\)\)\)\}/.test(aw) && !/Away · Back/.test(aw), "Siphon: ✈️ Away Until the last day away");
check(/✈️ Away \$\{esc\(span\(soon\.from, lastAway\(soon\)\)\)\}/.test(aw), "Siphon: the pre-trip line ends on the last day away, as Welcome Back");
// finding 15
const L15 = "With one day a week, a job lands every 1 or 2 weeks; its schedule line says which.";
for (const f of ["cards/animal-room-cards.js", "apps/reptile/www/rapp.js", "apps/isopod/src/isoapp.js"]) check(src(f).includes(`id="md_one">${L15}<`), `${f}: the muted line under Maintenance Days`);
console.log(bad ? `test3054: ${bad} failed` : "test3054: all passed");
process.exit(bad ? 1 : 0);
