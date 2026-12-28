// D9 part S, step 1 (HA voice scripts' JS copies): junk passed to FishLogic.fishLog / fishTankUpdate / fishMove, as the
// Home Assistant chat or voice could pass it (strings from speech). Shows what each would store. Pure: no app.
// Run: REPO=<checkout> node repro/d9s-voice.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const F = require(path.join(REPO, "app/www/fishlogic.js"));
const J = JSON.stringify;
const tank = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [{ name: "Ember Tetras", count: 12 }], started: "2026-11-01", updated: 1, v: 1, ...d }) });
const lists = () => ({ tanks: [tank("br", "Black Rose"), tank("ll", "Lotl Lounge")], log: [], supplies: [], deleted: [] });
const opts = { now: Date.parse("2026-12-20T17:00:00Z"), tz: -420 };
const out = [];
const show = (label, r) => {
  const adds = r.ops.filter((o) => o.op === "add").map((o) => JSON.parse(o.description)), ups = r.ops.filter((o) => o.op === "update").map((o) => JSON.parse(o.description));
  out.push(`${label} → ${r.result.ok ? "OK" : "REFUSED"} ${J(r.result.error || r.result.summary || "")}${adds.length ? ` | stored ${J(Object.fromEntries(Object.entries(adds[0]).filter(([k]) => ["count", "pct", "price", "what", "date", "gal", "in", "amount", "p_temp", "p_ph", "note"].includes(k))))}` : ""}${ups.length ? ` | tank ${J(ups.map((u) => (u.livestock || []).map((x) => [x.name, x.count])))}` : ""}`);
};
const JUNK = ["abc", "twelve", "75g", "1,5", "½", "-5", "0", "99999999", "🐟", "   ", "12/26", "3\n4", "$12", "12.7"];
out.push("## fish_log count (Added Ember Tetras)");
for (const j of JUNK) show(`count ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "added", what: "Ember Tetras", count: j }, opts));
out.push("## fish_log count (Loss Ember Tetras)");
for (const j of JUNK) show(`count ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "loss", what: "Ember Tetras", count: j }, opts));
out.push("## fish_log pct (Water Change)");
for (const j of JUNK) show(`pct ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "wc", pct: j }, opts));
out.push("## fish_log price (Sale)");
for (const j of JUNK) show(`price ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "sale", what: "Ember Tetras", count: 1, price: j, cat: "Fish" }, opts));
out.push("## fish_log date");
for (const j of ["12/26", "2026-12-5", "yesterday", "2026-13-01", "2027-06-01", "1900-01-01", "   "]) show(`date ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "wc", pct: 30, date: j }, opts));
out.push("## fish_log test values (extra)");
for (const j of JUNK) show(`p_temp ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "test", extra: { p_temp: j } }, opts));
out.push("## fish_log top off (extra.gal / in)");
for (const j of ["abc", "-5", "0", "99999999", "2 gal"]) show(`gal ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "topoff", extra: { gal: j } }, opts));
out.push("## fish_log what (spaces / line breaks)");
for (const j of ["   ", "line one\nline two", "🐟"]) show(`what ${J(j)}`, F.fishLog(lists(), { tank: "Black Rose", type: "added", what: j, count: 2 }, opts));
out.push("## fish_tank_update changes");
const ch = { volume: ["75g", "abc", "-5", "0", "99999999", "1,5"], wcDays: ["7 days", "weekly", "-7", "0", "99999", "abc"], size: ["40g Breeder", "   "], started: ["12/26/2025", "abc"], feedDays: ["daily"], topDays: ["3d"] };
for (const [k, vs] of Object.entries(ch)) for (const v of vs) {
  const r = F.fishTankUpdate(lists(), { tank: "Black Rose", changes: { [k]: v } }, opts);
  const up = r.ops.find((o) => o.op === "update");
  out.push(`${k} ${J(v)} → ${r.result.ok ? "OK" : "REFUSED"} ${J(r.result.error || r.result.summary || "")}${up ? ` | stored ${k}=${J(JSON.parse(up.description)[k])}` : ""}`);
}
out.push("## fish_tank_update add with junk");
{ const r = F.fishTankUpdate(lists(), { add: true, tank: "   ", changes: {} }, opts); out.push(`add name "   " → ${r.result.ok ? "OK" : "REFUSED"} ${J(r.result.error || r.result.summary)}`); }
{ const r = F.fishTankUpdate(lists(), { add: true, tank: "🐟", changes: { volume: "75g" } }, opts); out.push(`add name "🐟" volume "75g" → ${r.result.ok ? "OK" : "REFUSED"} ${J(r.result.error || r.result.summary)} ${r.ops[0] ? J(JSON.parse(r.ops[0].description).id) : ""}`); }
out.push("## fish_move count");
for (const j of ["abc", "-5", "0", "99999999", "1,5", "3"]) { const r = F.fishMove(lists(), { from: "Black Rose", to: "Lotl Lounge", what: "Ember Tetras", count: j }, opts); out.push(`move count ${J(j)} → ${r.result.ok ? "OK" : "REFUSED"} ${J(r.result.error || r.result.summary || "")}`); }
console.log(out.join("\n"));
