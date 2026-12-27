// R6 part S (class: junk that gets through). The HA voice scripts' JS copies (FishLogic) on the fields D9's fix didn't
// check: fish_log extra.fee / extra.time / days / cat / unit, and fish_tank_update's lists (livestock counts, doses,
// equipment Every / Last, water ranges, Quarantine Days) and Started text. Pure: no app.
// Run: REPO=<checkout> node repro/r6s-voice-more.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const F = require(path.join(REPO, "app/www/fishlogic.js"));
const J = JSON.stringify;
const tank = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [{ name: "Ember Tetras", count: 12 }], started: "2026-11-01", updated: 1, v: 1, ...d }) });
const lists = () => ({ tanks: [tank("br", "Black Rose"), tank("ll", "Lotl Lounge")], log: [], supplies: [], deleted: [] });
const opts = { now: Date.parse("2026-12-20T17:00:00Z"), tz: -420 };
const out = [];
const KEEP = ["count", "pct", "price", "what", "date", "fee", "time", "days", "cat", "unit", "amount", "buyer", "cause"];
const show = (label, r) => {
  const adds = r.ops.filter((o) => o.op === "add").map((o) => JSON.parse(o.description));
  out.push(`${label} → ${r.result.ok ? "OK" : "REFUSED"} ${J(r.result.error || r.result.summary || "")}${adds.length ? ` | stored ${J(Object.fromEntries(Object.entries(adds[0]).filter(([k]) => KEEP.includes(k))))}` : ""}`);
};
out.push("## fish_log sale extra.fee");
for (const j of ["abc", "-5", "99999999", "1,5", "$3"]) show(`fee ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "sale", what: "Ember Tetras", count: 1, price: 10, cat: "Fish", extra: { fee: j } }, opts));
out.push("## fish_log test extra.time");
for (const j of ["25:99", "abc", "7pm", "07:45"]) show(`time ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "test", extra: { p_ph: 7, time: j } }, opts));
out.push("## fish_log treat days (top level and extra)");
for (const j of ["abc", "-5", "0", "99999"]) { show(`days ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "treat", what: "Paraguard", days: j }, opts)); show(`extra.days ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "treat", what: "Paraguard", extra: { days: j } }, opts)); }
out.push("## fish_log cat / unit / cause");
show(`cat "🐟"`, F.fishLog(lists(), { tank: "Black Rose", type: "sale", what: "Ember Tetras", count: 1, price: 10, cat: "🐟" }, opts));
show(`dose unit "   " amount 2`, F.fishLog(lists(), { tank: "Black Rose", type: "dose", what: "Prime", extra: { amount: 2, unit: "   " } }, opts));
show(`loss cause "abc"`, F.fishLog(lists(), { tank: "Black Rose", type: "loss", what: "Ember Tetras", count: 1, extra: { cause: "abc" } }, opts));
out.push("## fish_tank_update lists");
const CH = {
  "livestock count abc": { livestock: [{ name: "Ember Tetras", count: "abc" }] },
  "livestock count -5": { livestock: [{ name: "Ember Tetras", count: -5 }] },
  "livestock name spaces": { livestock: [{ name: "Ember Tetras", count: 12 }, { name: "   ", count: 3 }] },
  "doses amount abc": { doses: [{ what: "Prime", amount: "abc", unit: "mL", every: 7 }] },
  "doses every -7": { doses: [{ what: "Prime", amount: 2, unit: "mL", every: -7 }] },
  "gear every abc": { equipmentList: [{ name: "Canister", kind: "canister", every: "abc" }] },
  "gear last 12/26": { equipmentList: [{ name: "Canister", kind: "canister", every: 30, last: "12/26" }] },
  "gear kind 🐟": { equipmentList: [{ name: "Canister", kind: "🐟", every: 30 }] },
  "range pH hi 34": { waterParams: [{ k: "ph", lo: 6, hi: 34 }] },
  "range temp lo abc": { waterParams: [{ k: "temp", lo: "abc", hi: 80 }] },
  "qDays abc": { quarantine: true, qDays: "abc" },
  "started Spring 2024": { started: "Spring 2024" },
  "started 13/45/2024": { started: "13/45/2024" },
  "group 🐟": { group: "🐟" },
};
for (const [label, changes] of Object.entries(CH)) {
  const r = F.fishTankUpdate(lists(), { tank: "Black Rose", changes }, opts);
  const up = r.ops.find((o) => o.op === "update"), d = up ? JSON.parse(up.description) : {};
  out.push(`${label} → ${r.result.ok ? "OK" : "REFUSED"} ${J(r.result.error || r.result.summary || "")}${up ? ` | stored ${J(Object.fromEntries(Object.keys(changes).map((k) => [k, d[k]])))}` : ""}`);
}
console.log(out.join("\n"));
