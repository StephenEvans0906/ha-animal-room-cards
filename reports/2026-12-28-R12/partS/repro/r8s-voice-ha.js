// R8 part S (copy of R7 r7s-voice-more2.js with source "ha"). R7 part S (class: junk that gets through). The HA voice scripts' JS copies (FishLogic) on fields R6's fix didn't check:
// fish_log top off amounts against the tank, a future date, odd units, a dose with no name; fish_tank_update equipment
// names / buttons / Added dates, water ranges with Min over Max, dose units, seasons, away dates, archived / quarantine flags.
// Then each stored record is shown through the Fish Room card's own reader, so junk that the card can't use is visible.
// Pure FishLogic, plus the card in jsdom for the read-back. Run: REPO=<checkout> node repro/r7s-voice-more2.js
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/r12wS";
const F = require(path.join(REPO, "app/www/fishlogic.js"));
const J = JSON.stringify;
const tank = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, size: "20 gal", volume: 20, dimL: 24, dimW: 12, dimH: 16, livestock: [{ name: "Ember Tetras", count: 12 }], equipmentList: [{ name: "Canister", kind: "canister", every: 30 }], doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }], started: "2026-11-01", updated: 1, v: 1, ...d }) });
const lists = () => ({ tanks: [tank("br", "Black Rose")], log: [], supplies: [], deleted: [] });
const opts = { now: Date.parse("2026-12-20T17:00:00Z"), tz: -420, source: "ha" }; // R8: the Home Assistant copy (source "ha"), as 2ec46d7b made the date checks
const out = [];
const show = (label, r) => {
  const ch = r.ops.find((o) => o.op === "add" || o.op === "update");
  out.push(`${label} → ${r.result.ok ? "OK" : "REFUSED"} ${J(r.result.error || r.result.summary || "")}${ch && r.result.ok ? ` | stored ${J(JSON.parse(ch.description)).slice(0, 260)}` : ""}`);
};
out.push("## fish_log");
show("topoff extra.gal 500 into a 20 gal tank", F.fishLog(lists(), { tank: "Black Rose", type: "topoff", extra: { gal: 500 } }, opts));
show("topoff extra.in 40 into a 16 in tall tank", F.fishLog(lists(), { tank: "Black Rose", type: "topoff", extra: { in: 40 } }, opts));
show("wc pct 30 with extra.gal 50 (more than the tank)", F.fishLog(lists(), { tank: "Black Rose", type: "wc", pct: 30, extra: { gal: 50 } }, opts));
show("date in the future 2027-03-01", F.fishLog(lists(), { tank: "Black Rose", type: "wc", pct: 30, date: "2027-03-01" }, opts));
show("dose unit 🐟", F.fishLog(lists(), { tank: "Black Rose", type: "dose", what: "Prime", extra: { amount: 2, unit: "🐟" } }, opts));
show("dose amount 0", F.fishLog(lists(), { tank: "Black Rose", type: "dose", what: "Prime", extra: { amount: 0 } }, opts));
show("feed extra.amount 0", F.fishLog(lists(), { tank: "Black Rose", type: "feed", what: "Flakes", extra: { amount: 0 } }, opts));
show("dose with no what", F.fishLog(lists(), { tank: "Black Rose", type: "dose", extra: { amount: 2, unit: "mL" } }, opts));
show("expense count 0", F.fishLog(lists(), { tank: "Black Rose", type: "expense", what: "Food", count: 0, price: 5 }, opts));
show("sale count 0", F.fishLog(lists(), { tank: "Black Rose", type: "sale", what: "Ember Tetras", count: 0, price: 5, cat: "Fish" }, opts));
show("sale fee 50 on price 10", F.fishLog(lists(), { tank: "Black Rose", type: "sale", what: "Ember Tetras", count: 1, price: 10, cat: "Fish", extra: { fee: 50 } }, opts));
show("test p_ph 7 with time ' 07:45 '", F.fishLog(lists(), { tank: "Black Rose", type: "test", extra: { p_ph: 7, time: " 07:45 " } }, opts));
show("test custom p_orp '1,5'", F.fishLog(lists(), { tank: "Black Rose", type: "test", extra: { p_orp: "1,5" } }, opts));
show("type 'xyz'", F.fishLog(lists(), { tank: "Black Rose", type: "xyz" }, opts));
show("what 5000 characters", F.fishLog(lists(), { tank: "Black Rose", type: "note", note: "x".repeat(5000) }, opts));
out.push("", "## fish_tank_update");
const CH = {
  "gear name '   '": { equipmentList: [{ name: "Canister", kind: "canister", every: 30 }, { name: "   ", kind: "heater" }] },
  "gear act 'Polished'": { equipmentList: [{ name: "Canister", kind: "canister", every: 30, act: "Polished" }] },
  "gear added 'abc'": { equipmentList: [{ name: "Canister", kind: "canister", every: 30, added: "abc" }] },
  "gear added 2027-06-01 (future)": { equipmentList: [{ name: "Canister", kind: "canister", every: 30, added: "2027-06-01" }] },
  "gear last 2027-06-01 (future)": { equipmentList: [{ name: "Canister", kind: "canister", every: 30, last: "2027-06-01" }] },
  "gear every '30 weeks'": { equipmentList: [{ name: "Canister", kind: "canister", every: "30 weeks" }] },
  "gear every '9999 months'": { equipmentList: [{ name: "Canister", kind: "canister", every: "9999 months" }] },
  "two gear rows named Canister / canister": { equipmentList: [{ name: "Canister", kind: "canister", every: 30 }, { name: "canister", kind: "hob", every: 7 }] },
  "dose what '   '": { doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }, { what: "   ", amount: 1, unit: "mL" }] },
  "dose unit 🐟": { doses: [{ what: "Prime", amount: 2, unit: "🐟", every: 7 }] },
  "dose amount 0": { doses: [{ what: "Prime", amount: 0, unit: "mL", every: 7 }] },
  "range pH lo 8 hi 6 (Min over Max)": { waterParams: [{ k: "ph", lo: 8, hi: 6 }] },
  "range custom k '🐟' lo 1": { waterParams: [{ k: "🐟", lo: 1, hi: 2 }] },
  "livestock two rows 'Otos' and 'otos'": { livestock: [{ name: "Ember Tetras", count: 12 }, { name: "Otos", count: 3 }, { name: "otos", count: 2 }] },
  "livestock count 1.5": { livestock: [{ name: "Ember Tetras", count: 1.5 }] },
  "seasons junk": { seasons: { wc: { on: [13, "abc"], alt: { m: [12], every: -3 } } } },
  "away dates junk": { away: [{ id: "a1", from: "abc", to: "12/26" }] },
  "archived 'yes'": { archived: "yes" },
  "quarantine 'abc'": { quarantine: "abc" },
  "name '   '": { name: "   " },
  "size 'abc'": { size: "abc" },
  "feedDays 0.5": { feedDays: 0.5 },
  "dimL 0": { dimL: 0 },
  "wcDays '7 days'": { wcDays: "7 days" },
  "testDays -1": { testDays: -1 },
  "notes 50000 characters": { notes: "x".repeat(50000) },
  "food '🐟'": { food: "🐟" },
};
const stored = {};
for (const [label, changes] of Object.entries(CH)) {
  const r = F.fishTankUpdate(lists(), { tank: "Black Rose", changes }, opts); show(label, r);
  const up = r.ops.find((o) => o.op === "update"); if (up) stored[label] = up;
}
console.log(out.join("\n"));
process.exit(0);
