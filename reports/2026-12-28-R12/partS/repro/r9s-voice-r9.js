// R9 part S (class: junk that gets through): the HA voice scripts' JS copies (app/www/fishlogic.js fishTankUpdate / fishLog,
// source "ha") on the checks R8 added: Seasonal Schedules (seasons), Away Dates (away), dose units. Each stored rule is then
// read back with the card's own SEASON reader (cards/animal-room-cards.js) and the app's Away Dates reader, so a rule the
// script takes but the card can't use shows. Pure FishLogic + the card in jsdom. Run: REPO=<checkout> node repro/r9s-voice-r9.js
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/r12wS";
const F = require(path.join(REPO, "app/www/fishlogic.js"));
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify;
const tank = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, size: "20 gal", volume: 20, livestock: [], equipmentList: [{ name: "Winter Filter", kind: "canister", every: 30 }], doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }], ...d }) });
const lists = (d) => ({ tanks: [tank("br", "Black Rose", d)], log: [], supplies: [], deleted: [] });
const opts = { now: Date.parse("2026-12-20T17:00:00Z"), tz: -420, source: "ha" };
// the card's SEASON reader, pulled out of the card file as the card defines it
const w = new JSDOM("<!doctype html>", { runScripts: "outside-only" }).window;
w.eval(fs.readFileSync(path.join(REPO, "cards/shared.js"), "utf8"));
const src = fs.readFileSync(path.join(REPO, "cards/animal-room-cards.js"), "utf8").split("\n");
const a0 = src.findIndex((l) => /^const SEASON = \(\(\) => \{/.test(l)), a1 = src.findIndex((l, i) => i > a0 && /^\}\)\(\);/.test(l));
let SEASON = null; try { w.eval(`const { nameKey, todayStr, realDate, addDays, daysBetween } = window.ARC; const MAX_DAYS = 3650;\n${src.slice(a0, a1 + 1).join("\n")}\nwindow.__S = SEASON;`); SEASON = w.__S; } catch (e) { console.log("(SEASON reader not loaded: " + e.message + ")"); }
const out = [];
const show = (label, r, key) => {
  const up = r.ops.find((o) => o.op === "update"), d = up ? JSON.parse(up.description) : null;
  let read = "";
  if (r.result.ok && d && key && SEASON) { try { const rule = (d.seasons || {})[key]; read = ` | card SEASON.clean reads ${J(SEASON.clean(rule))}`; } catch (e) { read = ` | card reader threw ${e.message}`; } }
  out.push(`${label} → ${r.result.ok ? "OK" : "REFUSED"} ${J(r.result.error || r.result.summary || "")}${r.result.ok && d && key ? ` | stored ${J((d.seasons || {})[key])}` : ""}${r.result.ok && d && !key && d.away ? ` | stored away ${J(d.away)}` : ""}${read}`);
};
out.push("## seasons");
const SE = {
  "on [true]": ["wc", { on: [true] }], "on [[4]]": ["wc", { on: [[4]] }], "on ['4.0']": ["wc", { on: ["4.0"] }], "on [' 4 ']": ["wc", { on: [" 4 "] }],
  "on [4, 4, 4]": ["wc", { on: [4, 4, 4] }], "on {}": ["wc", { on: {} }], "alt every '10'": ["wc", { alt: { m: [12], every: "10" } }], "alt every 10.5": ["wc", { alt: { m: [12], every: 10.5 } }],
  "alt every true": ["wc", { alt: { m: [12], every: true } }], "alt m [] ": ["wc", { alt: { m: [], every: 5 } }], "alt with no m": ["wc", { alt: { every: 5 } }],
  "rule {} (no on, no alt)": ["wc", {}], "rule with extra key": ["wc", { on: [4], junk: "x".repeat(500) }], "rule 'abc'": ["wc", "abc"],
  "key dose:nothing (no such dose)": ["dose:nothing", { on: [4] }], "key gear:winter filter": ["gear:winter filter", { on: [4] }], "key top": ["top", { on: [4] }], "key test": ["test", { on: [4] }],
  "key 'gear:winter  filter' (two spaces)": ["gear:winter  filter", { on: [4] }],
};
for (const [label, [k, rule]] of Object.entries(SE)) show(label, F.fishTankUpdate(lists(), { tank: "Black Rose", changes: { seasons: { [k]: rule } } }, opts), k);
show("seasons [] (an array)", F.fishTankUpdate(lists(), { tank: "Black Rose", changes: { seasons: [] } }, opts), "0");
out.push("", "## away");
const AW = {
  "id {}": [{ id: {}, from: "2027-01-10", to: "2027-01-12" }], "id ''": [{ id: "", from: "2027-01-10", to: "2027-01-12" }],
  "from 2026-02-30": [{ id: "x", from: "2026-02-30", to: "2026-03-02" }], "room 'yes'": [{ id: "x", from: "2027-01-10", to: "2027-01-12", room: "yes" }],
  "note 141 chars": [{ id: "x", from: "2027-01-10", to: "2027-01-12", note: "x".repeat(141) }], "note 5 (a number)": [{ id: "x", from: "2027-01-10", to: "2027-01-12", note: 5 }],
  "two trips, same id": [{ id: "x", from: "2027-01-10", to: "2027-01-12" }, { id: "x", from: "2027-02-10", to: "2027-02-12" }],
  "trip 3 years long": [{ id: "x", from: "2027-01-01", to: "2030-01-01" }], "trip in 1990": [{ id: "x", from: "1990-01-01", to: "1990-01-05" }],
  "extra field 5,000 chars": [{ id: "x", from: "2027-01-10", to: "2027-01-12", junk: "x".repeat(5000) }], "a trip that is a string": ["2027-01-10"],
  "400 trips": Array.from({ length: 400 }, (_, i) => ({ id: `t${i}`, from: "2027-01-10", to: "2027-01-12" })),
};
for (const [label, away] of Object.entries(AW)) { const r = F.fishTankUpdate(lists(), { tank: "Black Rose", changes: { away } }, opts); const up = r.ops.find((o) => o.op === "update"); out.push(`${label} → ${r.result.ok ? "OK" : "REFUSED"} ${J(r.result.error || r.result.summary || "")}${r.result.ok && up ? ` | stored ${J(JSON.parse(up.description).away).slice(0, 160)} (${J(JSON.parse(up.description).away).length} chars)` : ""}`); }
out.push("", "## dose units");
for (const u of ["mL", "ml/gal", "drops", "%", "µL", "1/2 tsp", "tsp.", "a".repeat(21), "mL\n", " mL "]) {
  const r1 = F.fishLog(lists(), { tank: "Black Rose", type: "dose", what: "Prime", extra: { amount: 2, unit: u } }, opts);
  const r2 = F.fishTankUpdate(lists(), { tank: "Black Rose", changes: { doses: [{ what: "Prime", amount: 2, unit: u, every: 7 }] } }, opts);
  const st = (r) => { const o = r.ops.find((x) => x.op === "add" || x.op === "update"); if (!o) return ""; const d = JSON.parse(o.description); return ` (stored ${J(d.unit !== undefined ? d.unit : d.doses ? d.doses[0].unit : undefined)})`; };
  out.push(`unit ${J(u)} → fish_log ${r1.result.ok ? "OK" : "REFUSED " + J(r1.result.error)}${r1.result.ok ? st(r1) : ""} | fish_tank_update ${r2.result.ok ? "OK" : "REFUSED " + J(r2.result.error)}${r2.result.ok ? st(r2) : ""}`);
}
console.log(out.join("\n"));
