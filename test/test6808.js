// test6808 (E9 #6, Stephen Dec 31 2026), Corkbark: once Pro is off (a trial or a subscription ended), Free's limit on active
// animals applies again, also to someone already over it. Nothing is deleted or hidden: the next start opens "Pick The 5 To
// Keep Active" with the first 5 picked; a 6th can't be ticked; Keep These 5 Active parks the rest in Archived Animals
// ("limit", as an import does) in one save, and Pro's Bring Back All returns them. Closing it asks again on the next start.
// Samples don't count; with Pro on, or at or under the limit, nothing is asked.
const assert = require("assert");
const { boot: boot0, sleep } = require("./reptile-app-rig.js");
// a test build (build.json, no billing): the Pro test switch works
const boot = (store) => boot0(store, Date.parse("2026-12-24T15:00:00"), (w) => { w.fetch = async () => ({ ok: true, json: async () => ({ number: 9, commit: "abc" }) }); });
(async () => {
  let T = await boot({});
  const proSwitch = async () => { await T.click('[data-act="tab"][data-t="more"]'); await T.click('[data-act="more:pro"]'); await T.click('[data-act="protest"]'); await sleep(40); if (T.$(".sheet")) await T.click('[data-act="close"]'); };
  await proSwitch();
  assert.ok(T.R.Gate.isPro(), "Pro on (test build)");
  const names = ["Kernel", "Pepper", "Noodle", "Slinky", "Mango", "Biscuit", "Zuko"];
  for (const n of names) await T.addAnimal(n);
  assert.strictEqual(T.R.model.active.length, 7);
  assert.ok(!T.$(".sheet") || !/To Keep Active/.test(T.$(".sheet").textContent), "Pro: nothing asked");
  await proSwitch(); assert.ok(!T.R.Gate.isPro(), "Pro off: the trial ended");
  let store = T.dump();
  // the trial ended: the next start asks
  T = await boot(store); await sleep(80);
  const sheet = () => (T.$(".sheet") ? T.$(".sheet").textContent : "");
  assert.ok(/Pick The 5 To Keep Active/.test(sheet()), "asked at start: " + sheet().slice(0, 200));
  assert.ok(/nothing is deleted/.test(sheet()) && /Corkbark Pro brings them all back/.test(sheet()) && /5 Of 5 Picked/.test(sheet()));
  const boxes = T.$$("[data-lapsepick]");
  assert.strictEqual(boxes.length, 7); assert.strictEqual(boxes.filter((b) => b.checked).length, 5, "the first 5 picked");
  assert.ok(boxes.filter((b) => !b.checked).every((b) => b.disabled), "a 6th can't be ticked");
  // swap: untick Kernel, tick Zuko
  const box = (n) => T.$$("[data-lapsepick]").find((b) => T.R.model.byId[b.dataset.lapsepick].name === n);
  box("Kernel").checked = false; box("Kernel").dispatchEvent(new T.w.Event("change")); await sleep(30);
  assert.ok(/4 Of 5 Picked/.test(sheet()));
  box("Zuko").checked = true; box("Zuko").dispatchEvent(new T.w.Event("change")); await sleep(30);
  // closing asks again next start
  await T.click('[data-act="close"]');
  store = T.dump(); T = await boot(store); await sleep(80);
  assert.ok(/Pick The 5 To Keep Active/.test(sheet()), "asked again on the next start");
  box("Kernel").checked = false; box("Kernel").dispatchEvent(new T.w.Event("change")); await sleep(30);
  box("Zuko").checked = true; box("Zuko").dispatchEvent(new T.w.Event("change")); await sleep(30);
  await T.click('[data-act="lapsekeep"]'); await sleep(60);
  assert.ok(/5 Kept Active · 2 Animals In Archived Animals/.test(T.toast()), T.toast());
  const act = T.R.model.active.map((a) => a.name).sort(), arch = T.R.model.archived;
  assert.strictEqual(act.length, 5); assert.ok(!act.includes("Kernel") && act.includes("Zuko"), "the picks stay active: " + act);
  assert.strictEqual(arch.length, 2); assert.ok(arch.every((a) => a.archivedWhy === "limit"), "parked for the limit");
  assert.strictEqual(T.R.model.animals.length, 7, "nothing deleted");
  // done: not asked again
  store = T.dump(); T = await boot(store); await sleep(80);
  assert.ok(!/To Keep Active/.test(sheet()), "at the limit: not asked");
  console.log("ok test6808");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
