// test3271 (R6 #36, #38, competing inputs): on the Fed form Prey follows the Feeder picked (the feeder's name; back to
// the animal's usual prey on its own feeder) until Prey is typed, so the entry names the food taken from the freezer.
// Candled: Good and Slugs follow each other (Good + Slugs = the eggs) until the other box is typed in itself; Log A
// Clutch fills Slugs from a typed Good and leaves a blank Good blank.
const assert = require("assert");
const { act, type, bootR6, sleep } = require("./corkbark-r6-rig.js");
(async () => {
  const T = await bootR6(Date.parse("2026-12-21T19:00:00Z"));
  const pick = async (v) => { const fz = T.$("#f_fz"); fz.value = v; fz.dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(20); };
  await act(T, "log", { kind: "feed", id: "rex" });
  assert.deepStrictEqual([T.$("#f_fz").value, T.$("#f_prey").value, T.$("#f_preyg").value], ["small_rat", "Small Rat", "40"]);
  await pick("weaned_rat");
  assert.deepStrictEqual([T.$("#f_prey").value, T.$("#f_preyg").value], ["Weaned Rat", "30"], "Prey follows the Feeder");
  await pick("small_rat"); assert.strictEqual(T.$("#f_prey").value, "Small Rat", "back to the usual prey");
  await pick("weaned_rat");
  T.$('#sheethost [data-act="save"]').click(); await sleep(150);
  const fed = T.R.db.lists.log.map((x) => JSON.parse(x.description)).filter((d) => d.type === "feed").pop();
  assert.deepStrictEqual([fed.prey, fed.preyG, fed.freezerItem], ["Weaned Rat", 30, "weaned_rat"]);
  // a Prey typed is kept when the Feeder changes after it
  await act(T, "close"); await act(T, "log", { kind: "feed", id: "rex" });
  type(T, "f_prey", "Rat Pup"); await pick("weaned_rat");
  assert.strictEqual(T.$("#f_prey").value, "Rat Pup");
  // Candled on an 8-egg clutch (c1: 8 laid): Good 5 → Slugs 3; then Slugs typed 1 → Good stays 5 (typed)
  await act(T, "close"); await act(T, "brcandle", { id: "c1" });
  type(T, "b_good", "5"); assert.strictEqual(T.$("#b_slugs").value, "3");
  type(T, "b_slugs", "1"); assert.strictEqual(T.$("#b_good").value, "5", "a typed Good is kept");
  // a fresh sheet: Slugs typed first → Good follows
  await act(T, "close"); await act(T, "brcandle", { id: "c1" });
  type(T, "b_slugs", "2"); assert.strictEqual(T.$("#b_good").value, "6");
  // Log A Clutch: Good typed fills Slugs; a blank Good stays blank when Slugs is typed
  await act(T, "close"); await act(T, "brclutchnew", { id: "luna" });
  type(T, "b_count", "10"); type(T, "b_slugs", "2"); assert.strictEqual(T.$("#b_good").value, "", "blank Good stays blank");
  await act(T, "close"); await act(T, "brclutchnew", { id: "luna" });
  type(T, "b_count", "10"); type(T, "b_good", "7"); assert.strictEqual(T.$("#b_slugs").value, "3");
  type(T, "b_count", "12"); assert.strictEqual(T.$("#b_slugs").value, "5", "Slugs follows the eggs too until typed");
  console.log("test3271 ok: Prey follows the Feeder; Good and Slugs follow each other");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
