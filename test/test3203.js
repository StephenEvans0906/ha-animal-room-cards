// test3203 (D9, competing inputs): two boxes that give the same thing never disagree silently. On the Fed sheet, Prey
// Weight starts as the feeder's Each Weighs and follows a different Feeder pick (it used to keep the first feeder's
// weight), unless the person typed their own. In Edit Animal, typing 0 in Feeds Every (the old way to say no schedule)
// presses Don't Track Feeding, and picking Every N Days with 0 in the box puts 7 back, so what's saved is what's shown.
const assert = require("assert");
const { item, J, boot, act, sleep } = require("./corkbark-d9-rig.js");
(async () => {
  const fz = [item("Small Rat", { id: "sr", name: "Small Rat", grams: 40 }, "f1"), item("Medium Rat", { id: "mr", name: "Medium Rat", grams: 90 }, "f2")];
  const rex = item("Rex", { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7, freezerItem: "sr", acquired: "2025-01-01", updated: 1, v: 1 }, "u-rex");
  const T = await boot({ "reptileroom/animals.json": J([rex]), "reptileroom/freezer.json": J(fz), "reptileroom/settings.json": J({ pro: true }) });
  const pick = async (v) => { const s = T.$("#f_fz"); s.value = v; s.dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(10); };
  await act(T, "log", { kind: "feed", id: "rex" });
  if (!T.$("#f_preyg")) { await act(T, "close"); await act(T, "log", { kind: "more", id: "rex" }); }
  assert.strictEqual(T.$("#f_preyg").value, "40");
  await pick("mr"); assert.strictEqual(T.$("#f_preyg").value, "90", "follows the feeder");
  T.$("#f_preyg").value = "85"; T.$("#f_preyg").dispatchEvent(new T.w.Event("input", { bubbles: true }));
  await pick("sr"); assert.strictEqual(T.$("#f_preyg").value, "85", "a typed weight stays");
  T.$('#sheethost [data-act="save"]').click(); await sleep(100);
  assert.strictEqual(JSON.parse(T.R.db.lists.log[T.R.db.lists.log.length - 1].description).preyG, 85);
  // Feeds Every 0 and the Feeding chips
  await act(T, "close"); await act(T, "editanimal", { id: "rex" });
  const on = () => T.$('[data-act="pickf"][aria-pressed="true"]').dataset.v;
  assert.strictEqual(on(), "schedule");
  T.$("#a_feed").value = "0"; T.$("#a_feed").dispatchEvent(new T.w.Event("input", { bubbles: true }));
  assert.strictEqual(on(), "none", "0 presses Don't Track Feeding");
  T.$('[data-act="pickf"][data-v="schedule"]').click(); await sleep(20);
  assert.strictEqual(T.$("#a_feed").value, "7"); assert.strictEqual(on(), "schedule");
  console.log("test3203 ok: competing inputs follow each other; what's saved is what's shown");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
