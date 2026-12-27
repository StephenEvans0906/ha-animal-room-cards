// R7 part S (class: saves that change what wasn't touched). Edit Entry (✏️ on a tank's Log tab) opened on entries in shapes
// R6 didn't seed, then Save with nothing changed: an entry for a tank that is no longer there, a tank id saved as a number,
// a type this version doesn't know, a Health case, a Treatment with "7 days", a clean with a button word the form doesn't
// list, a Loss with a capitalized cause, a Sale with fee "$3", a Move, a test with a custom value and a "7:45" time, an
// order (Added with orderState), a text count. Then: a typed change followed by a change of What Happened (the form redraws).
// Run: REPO=<checkout> node repro/r7s-editentry-more.js     (DASH=1: the dashboard card)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { rig, mk, tank, J } = require(path.join(REPO, "test/r6s-rig.js"));
const T = [tank("u-t1", "Reef 20", { id: "t1", volume: 20 }), tank("u-t5", "Five", { id: "5" })];
const L = (uid, d) => mk(uid, "x", { id: uid, tankId: "t1", sortKey: Date.parse(d.date || "2026-12-10"), date: "2026-12-10", ...d });
const LOG = [
  L("gone-tank", { tankId: "deleted-tank", type: "wc", pct: 30 }),
  L("num-id", { tankId: 5, type: "wc", pct: 30 }),
  L("odd-type", { type: "xyz", note: "from the HA chat" }),
  L("health", { type: "health", what: "Ember Tetras", syms: ["white spots"], outcome: "recovered" }),
  L("treat-text", { type: "treat", what: "Paraguard", days: "7 days" }),
  L("filter-odd", { type: "filter", what: "Canister", act: "Polished" }),
  L("loss-cap", { type: "loss", what: "Ember Tetras", count: 1, cause: "Jumped" }),
  L("sale-fee", { type: "sale", what: "Ember Tetras", count: 1, price: 10, fee: "$3", platform: "fb", buyer: "sam", cat: "Fish" }),
  L("move", { type: "loss", what: "Ember Tetras", count: 2, move: true, note: "Moved to Five" }),
  L("test-custom", { type: "test", p_orp: 250, p_ph: 7.2, time: "7:45" }),
  L("order", { type: "added", what: "Cherry Shrimp", count: 10, price: 30, orderState: "open", orderId: "o1" }),
  L("count-text", { type: "count", what: "Ember Tetras", count: "lots" }),
  L("dose-unit", { type: "dose", what: "Prime", amount: 2, unit: "🐟" }),
  L("general", { tankId: "", type: "expense", what: "Salt", price: 12, cat: "Supplies" }),
  L("dose-retype", { type: "dose", what: "Prime", amount: 2, unit: "mL" }),
];
(async () => {
  const DASH = !!process.env.DASH;
  const { h, c, rec, type, editLog } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(LOG) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}: Edit Entry, Save with no change`, "entry | stored before | toast | fields changed"];
  for (const l of LOG.slice(0, -1)) {
    const before = JSON.parse(l.description);
    let r; try { r = await editLog(l.uid); } catch (e) { r = { toast: "ERR " + e.message, changed: [], after: {} }; }
    out.push(`${l.uid} | ${J(Object.fromEntries(Object.entries(before).filter(([k]) => !["v", "updated", "sortKey", "id"].includes(k))))} | ${J(r.toast)} | ${r.changed.length ? r.changed.map((k) => `${k}: ${J(before[k])} → ${J(r.after[k])}`).join("; ") : "(unchanged)"}`);
  }
  // a typed amount, then What Happened changed to Treatment (the form adds Days and redraws), then Save
  out.push("", "## Typed Amount 5, then What Happened → Treatment, then Save");
  const before = JSON.parse(LOG[LOG.length - 1].description);
  const r = await editLog("dose-retype", async (hh) => {
    type(hh.R("#le_amount"), "5");
    const sel = hh.R("#le_type"); sel.value = "treat"; sel.dispatchEvent(new hh.w.Event("change")); await hh.tick(120);
    const days = hh.R("#le_days"); if (days) type(days, "5");
    out.push(`boxes after the redraw: amount=${J(hh.R("#le_amount") && hh.R("#le_amount").value)} (defaultValue ${J(hh.R("#le_amount") && hh.R("#le_amount").defaultValue)}) days=${J(days && days.value)}`);
  });
  out.push(`toast ${J(r.toast)} | changed: ${r.changed.map((k) => `${k}: ${J(before[k])} → ${J(r.after[k])}`).join("; ")}`);
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
