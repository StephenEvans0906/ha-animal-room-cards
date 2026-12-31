// R10 part U (3), Due First status across the apps: on a Pet Sitter trip, a care / gear job that falls due LATER in the trip
// (not today). Siphon (R9, cards/animal-room-cards.js:36 sitIn, AGENTS.md "the same rule as Leaflitter and Corkbark") and
// Leaflitter (cards/isopod-room-card.js:146, R8) say "With The Sitter" for a job due any day up to the last night away.
// Corkbark? Rex: Water Change every 3 (done Dec 19 → due Dec 22), Spot Clean every 7 (done Dec 14 → due today Dec 21),
// gear Thermostat every 30 (last Nov 23 → due Dec 23), gear UVB every 180 (due Feb). Trip: leave Dec 21, back Dec 27.
// The Pet Sitter Sheet's own list of what the sitter does is printed too.  REPO=<main> node cork-trip-later.js
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js"), { J, sleep } = C, OUT = path.resolve(__dirname, "..");
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const out = []; const say = (s) => { out.push(s); console.log(s); };
const sk = (d) => Date.parse(d + "T09:00:00-07:00");
const REX = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 30, acquired: "2025-01-01", care: { water: 3, spot: 7 }, gear: [{ name: "Thermostat", kind: "heat", every: 30, last: "2026-11-23" }, { name: "UVB Tube", kind: "uvb", every: 180, last: "2026-09-01" }], updated: 1, v: 1 };
const log = [["c1", "care", "water", "2026-12-19"], ["c2", "care", "spot", "2026-12-14"], ["f1", "feed", null, "2026-12-15"]].map(([id, type, care, date]) => ({ uid: id, summary: `${date} · Rex · ${type}`, status: "needs_action", description: J({ id, animalId: "rex", type, ...(care ? { care, what: care } : { prey: "Small Mice" }), date, sortKey: sk(date), ts: sk(date) }) }));
(async () => {
  say(`# Corkbark on a Pet Sitter trip (Dec 21 → back Dec 27): jobs due later in the trip; ${C.REPO}`);
  for (const sitter of [null, { from: "2026-12-21", to: "2026-12-27" }]) {
    const st = { "reptileroom/animals.json": J([{ uid: "a1", summary: "Rex", status: "needs_action", description: J(REX) }]), "reptileroom/log.json": J(log), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]", "reptileroom/settings.json": J({ pro: true, ...(sitter ? { sitter } : {}) }) };
    const h = await C.boot(C.REPO, st, Date.parse("2026-12-21T12:00:00")); await h.openAnimal("Rex");
    say(`\n## ${sitter ? "on the trip" : "no trip (control)"}`);
    h.$$(".trow").forEach((r) => { const d = r.querySelector(".tdue"); if (r.querySelector('[data-act="caredone"],[data-act="gearrep"]')) say(`  ${sq(r.querySelector(".tn") && r.querySelector(".tn").textContent)}: ${sq(d && d.textContent)} [${d ? d.className : "-"}] · ${sq((r.querySelector(".tx") || {}).textContent)}`); });
    await h.tab("today"); say(`  Today: ${sq((h.$("main") || {}).textContent).slice(0, 400)}`);
    const m = h.R.model; say(`  model away: ${J(m.away && { from: m.away.from, last: m.away.last, now: m.away.now })}`);
  }
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "cork-trip-later.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
