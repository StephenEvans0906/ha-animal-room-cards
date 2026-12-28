// R10 part S (class: junk that gets through; two readers): the HA scripts' JS copy (app/www/fishlogic.js, source "ha") after
// R9's Away Dates / seasons / dose checks. New cases: a trip on one tank with the id of another tank's trip (the app reads
// one trip per id across the room), dose rows and long names, and the trip limits at their edges.
// Pure FishLogic + the app's AWAY reader (app/www/away.js pure part, in jsdom). Run: REPO=<checkout> node repro/r10s-voice-r10.js
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/r11wS";
const F = require(path.join(REPO, "app/www/fishlogic.js"));
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify;
const tank = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, size: "20 gal", volume: 20, livestock: [], ...d }) });
const opts = { now: Date.parse("2026-12-20T17:00:00Z"), tz: -420, source: "ha" };
const w = new JSDOM("<!doctype html>", { runScripts: "outside-only", url: "https://x.invalid/" }).window;
w.eval(fs.readFileSync(path.join(REPO, "cards/shared.js"), "utf8"));
let AWAY = null; try { w.eval(fs.readFileSync(path.join(REPO, "app/www/away.js"), "utf8")); AWAY = w.ARC && w.ARC.AWAY; } catch (e) { console.log("(away.js not loaded: " + e.message + ")"); }
const out = [];
const res = (r) => (r.result.ok ? "OK" : "REFUSED " + J(r.result.error));
// 1. a trip id another tank already uses for a different trip
{
  const L = { tanks: [tank("a", "Alpha", { away: [{ id: "trip1", from: "2027-01-10", to: "2027-01-14" }] }), tank("b", "Beta", { away: [] })], log: [], supplies: [], deleted: [] };
  const r = F.fishTankUpdate(L, { tank: "Beta", changes: { away: [{ id: "trip1", from: "2027-03-01", to: "2027-03-05", note: "Beta's own trip" }] } }, opts);
  out.push(`1. Beta gets {id "trip1", Mar 1-5} while Alpha has {id "trip1", Jan 10-14} → ${res(r)}`);
  if (r.result.ok && AWAY) {
    const up = r.ops.find((o) => o.op === "update"), recs = [L.tanks[0], { description: up.description }];
    out.push(`   stored on Beta: ${J(JSON.parse(up.description).away)}`);
    out.push(`   the app's trips (AWAY.trips): ${J(AWAY.trips(recs))}`);
    out.push(`   Beta's trips (forTank): ${J(AWAY.forTank(AWAY.trips(recs), "b").map((x) => [x.from, x.to, x.note || ""]))} | Beta away on Mar 3? ${J(!!AWAY.onDay && AWAY.onDay(AWAY.forTank(AWAY.trips(recs), "b"), "2027-03-03"))}`);
  }
}
// 2. trip limits at their edges (today Dec 20, 2026)
for (const [label, x] of [["120 days", { from: "2027-01-01", to: "2027-04-30" }], ["121 days", { from: "2027-01-01", to: "2027-05-01" }], ["ended 365 days ago", { from: "2025-12-15", to: "2025-12-20" }], ["ended 366 days ago", { from: "2025-12-14", to: "2025-12-19" }], ["leaves in 730 days", { from: "2028-12-19", to: "2028-12-21" }], ["leaves in 731 days", { from: "2028-12-20", to: "2028-12-22" }]]) {
  const L = { tanks: [tank("a", "Alpha", {})], log: [], supplies: [], deleted: [] };
  const r = F.fishTankUpdate(L, { tank: "Alpha", changes: { away: [{ id: "t", ...x }] } }, opts);
  const f = AWAY && AWAY.check ? AWAY.check : null;
  out.push(`2. trip ${label} → script ${res(r)}${f ? ` | form check ${J((() => { try { return f(x.from, x.to, "", "2026-12-20"); } catch (e) { return "threw " + e.message; } })())}` : ""}`);
}
// 3. dose rows
{
  const L = { tanks: [tank("a", "Alpha", { doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }] })], log: [], supplies: [], deleted: [] };
  for (const [label, doses] of [["'Prime' and 'prime ' (one name)", [{ what: "Prime", amount: 2, unit: "mL", every: 7 }, { what: "prime ", amount: 1, unit: "mL", every: 3 }]],
    ["a 1,000-character product", [{ what: "P".repeat(1000), amount: 2, unit: "mL", every: 7 }]],
    ["an amount of 0", [{ what: "Prime", amount: 0, unit: "mL", every: 7 }]], ["an amount of '2 mL'", [{ what: "Prime", amount: "2 mL", unit: "mL", every: 7 }]],
    ["every 'weekly'", [{ what: "Prime", amount: 2, unit: "mL", every: "weekly" }]], ["every 4000", [{ what: "Prime", amount: 2, unit: "mL", every: 4000 }]],
    ["unit '' and amount 2", [{ what: "Prime", amount: 2, unit: "", every: 7 }]]]) {
    const r = F.fishTankUpdate(L, { tank: "Alpha", changes: { doses } }, opts), up = r.ops.find((o) => o.op === "update");
    out.push(`3. doses ${label} → ${res(r)}${up ? ` | stored ${J(JSON.parse(up.description).doses).slice(0, 160)}` : ""}`);
  }
}
console.log(out.join("\n"));
