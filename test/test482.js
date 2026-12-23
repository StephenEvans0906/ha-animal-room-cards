// Smart Reminders (test482): "Use My Usual N Days" sets a fixed schedule from the habit (water change, a gear piece, a
// Regular Dose, water tests, feeding) through fish_tank_update, keeping every other field, toasts with Undo, and Undo
// puts back exactly what it changed (refused once the tank changed again). Gear entries naming several pieces ("FX6,
// CO2") count for each; a second button's word (CO2 Refilled) is its own rhythm.
const assert = require("assert");
const { boot, txt, tick, openTank, J } = require("./habits-boot");

(async () => {
  const { F, toasts } = await boot(({ T, gaps }) => ({
    tanks: [
      T("dutch-40", "Dutch 40g", { wcDays: 7, testDays: 14, feedDays: 2, food: "Flakes", equipmentList: [{ name: "FX6", kind: "canister", every: 30, last: "2026-01-01", added: "2025-12-01" }, { name: "CO2", kind: "co2", every: 0 }], doses: [{ what: "Easy Green", amount: 2, unit: "ml", every: 7 }, { what: "Prime", amount: 5, unit: "ml" }], notes: "keep me" }),
    ],
    log: [
      ...gaps("dutch-40", "wc", [5, 5, 5, 5], 1, { pct: 20 }),
      ...gaps("dutch-40", "filter", [20, 20, 20], 3, { what: "FX6, CO2" }),
      ...gaps("dutch-40", "filter", [9, 9, 9], 4, { what: "CO2", act: "Refilled" }),
      ...gaps("dutch-40", "dose", [3, 3, 3, 3], 1, { what: "easy green" }),
      ...gaps("dutch-40", "test", [7, 7, 7, 8], 2),
      ...gaps("dutch-40", "feed", [1, 1, 1, 1, 1, 1], 0, { what: "Flakes" }),
    ],
  }));
  const raw = () => JSON.parse(F._data["todo.fish_tanks"][0].description);
  const calls = [];
  // fish_tank_update as the app does it: the changes merged into the record (a new list, so the model is rebuilt)
  F._script = async (name, args) => {
    calls.push({ name, args: JSON.parse(J(args)) });
    if (name !== "fish_tank_update") return { ok: false, error: "no" };
    const it = F._data["todo.fish_tanks"][0];
    F._data["todo.fish_tanks"] = [{ ...it, description: J({ ...JSON.parse(it.description), ...args.changes, updated: Date.now() }) }];
    return { ok: true, summary: "Updated" };
  };
  const keys = () => F._habOf(F._model().tanks[0]).map((x) => `${x.key}:${x.h.every}${x.sched ? `:s${x.sched}` : ""}${x.offer ? ":offer" : ""}`);
  assert.strictEqual(J(keys()), J(["wc:5:s7:offer", "gear|fx6|Cleaned:20:s30:offer", "gear|co2|Checked:20", "gear|co2|Refilled:9", "test:7:s14:offer", "dose|easy green:3:s7:offer", "feed:1:s2:offer"]), J(keys()));
  let ov = await openTank(F, "u-dutch-40");
  const btns = () => [...F.shadowRoot.querySelectorAll("[data-habuse]")].map((b) => `${b.dataset.habuse}=${txt(b)}`);
  assert.strictEqual(J(btns()), J(["wc=Use My Usual 5 Days", "gear|fx6|Cleaned=Use My Usual 20 Days", "test=Use My Usual 7 Days", "dose|easy green=Use My Usual 3 Days", "feed=Use My Usual: Every Day"]), J(btns()));
  // CO2's two buttons: two rhythms, each its own line (unscheduled, not late)
  const lines = [...ov.querySelectorAll(".habl")].map(txt);
  assert.ok(lines.some((l) => /^🧽 CO2: Every 20 Days/.test(l)) && lines.some((l) => /^🧽 CO2: Every 9 Days/.test(l)), J(lines));

  const tap = async (k) => { F.shadowRoot.querySelector(`[data-habuse="${k}"]`).click(); await tick(30); };
  const before = raw();
  // ---- water change ----
  await tap("wc");
  assert.strictEqual(J(calls[0]), J({ name: "fish_tank_update", args: { tank: "dutch-40", changes: { wcDays: 5 } } }));
  let t = toasts[toasts.length - 1];
  assert.strictEqual(t.message, "✅ Using Your Usual: Water Change every 5 days on Dutch 40g"); assert.strictEqual(t.action.text, "Undo");
  assert.strictEqual(raw().wcDays, 5); assert.strictEqual(raw().notes, "keep me");
  assert.ok(!F.shadowRoot.querySelector('[data-habuse="wc"]'), "the offer goes once the schedule matches");
  await t.action.action(); await tick(20);
  assert.strictEqual(J(calls[1].args), J({ tank: "dutch-40", changes: { wcDays: 7 } })); assert.strictEqual(raw().wcDays, 7);
  assert.strictEqual(toasts[toasts.length - 1].message, "↩️ Undone: Water Change Schedule Put Back");

  // ---- a gear piece: only its `every` changes, every other field and piece kept ----
  await tap("gear|fx6|Cleaned");
  const eq = raw().equipmentList;
  assert.strictEqual(J(eq), J([{ name: "FX6", kind: "canister", every: 20, last: "2026-01-01", added: "2025-12-01" }, { name: "CO2", kind: "co2", every: 0 }]), J(eq));
  t = toasts[toasts.length - 1]; assert.strictEqual(t.message, "✅ Using Your Usual: FX6 every 20 days on Dutch 40g");
  // the tank changed again since (the CO2 piece edited): Undo is refused, nothing written
  const it = F._data["todo.fish_tanks"][0], r2 = JSON.parse(it.description); r2.equipmentList[0].every = 25;
  F._data["todo.fish_tanks"] = [{ ...it, description: J(r2) }];
  const n0 = calls.length; await t.action.action(); await tick(20);
  assert.strictEqual(calls.length, n0, "nothing written"); assert.strictEqual(toasts[toasts.length - 1].message, "⚠️ Couldn't Undo: Dutch 40g Changed Since");

  // ---- a Regular Dose (matched ignoring case), water tests, feeding ----
  await openTank(F, "u-dutch-40");
  await tap("dose|easy green");
  assert.strictEqual(J(raw().doses), J([{ what: "Easy Green", amount: 2, unit: "ml", every: 3 }, { what: "Prime", amount: 5, unit: "ml" }]));
  assert.strictEqual(toasts[toasts.length - 1].message, "✅ Using Your Usual: Easy Green every 3 days on Dutch 40g");
  await tap("test"); assert.strictEqual(raw().testDays, 7); assert.strictEqual(toasts[toasts.length - 1].message, "✅ Using Your Usual: Water Test every 7 days on Dutch 40g");
  await tap("feed"); assert.strictEqual(raw().feedDays, 1); assert.strictEqual(toasts[toasts.length - 1].message, "✅ Using Your Usual: Feeding every day on Dutch 40g");
  await toasts[toasts.length - 1].action.action(); await tick(20); assert.strictEqual(raw().feedDays, 2, "Undo puts feeding back");
  assert.strictEqual(raw().food, "Flakes"); assert.strictEqual(raw().notes, "keep me");

  // ---- a failed save says so and changes nothing ----
  F._script = async () => ({ ok: false, error: "Home Assistant Is Offline" });
  await openTank(F, "u-dutch-40");
  const w0 = raw().wcDays; await tap("wc");
  assert.strictEqual(toasts[toasts.length - 1].message, "⚠️ Not Saved: Home Assistant Is Offline"); assert.strictEqual(raw().wcDays, w0);
  // a stale tap (nothing to offer any more) is refused with a toast, never silent
  await F._habUse(F._model().tanks[0], "test");
  assert.ok(/Nothing To Change/.test(toasts[toasts.length - 1].message), toasts[toasts.length - 1].message);
  console.log("test482 ok");
})().catch((e) => { console.error(e); process.exit(1); });
