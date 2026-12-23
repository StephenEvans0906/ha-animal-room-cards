// Smart Reminders (test485): review fixes. A piece whose Equipment line says it was just done (its own Last date, set in
// Edit Tank or by Home Assistant) is never "late"; the plain Filter stays quiet once a filter piece has a newer date; a
// scheduled two-button piece (CO2 Checked / Refilled) learns its usual from both buttons (the schedule counts from
// either); an old treatment course doesn't take a product's rhythm away (only the doses during the course are left
// out); two pieces with the same key ("FX-6", "FX 6") stay apart and Use My Usual changes the right one; a stale habit
// is never offered as the schedule; a sample tank renamed and kept learns only from real entries.
const assert = require("assert");
const { boot, tick, openTank, J } = require("./habits-boot");

(async () => {
  const { F, toasts } = await boot(({ T, L, gaps, d }) => ({
    tanks: [
      // FX4 cleaned weekly until 20 days ago, then its Last date set to yesterday in Edit Tank
      T("a", "Alpha", { equipmentList: [{ name: "FX4", kind: "canister", every: 0, last: d(-1) }] }),
      // plain 🧽 Filter entries every 7 days, the last 12 days ago, but the canister was cleaned 2 days ago
      T("b", "Bravo", { equipmentList: [{ name: "Sponge", kind: "sponge" }] }),
      // CO2 every 7 (scheduled): Checked every 14, Refilled every 14 on the days between: touched every 7
      T("c", "Charlie", { equipmentList: [{ name: "CO2", kind: "co2", every: 10 }] }),
      // Prime used in a course 3 months ago; dosed every 3 days as a habit since
      T("p", "Papa", {}),
      // two pieces whose names make one key
      T("x", "Xray", { equipmentList: [{ name: "FX-6", kind: "canister", every: 30 }, { name: "FX 6", kind: "canister", every: 40 }] }),
      // a stale habit: changes every 6 days until 60 days ago, schedule 14
      T("s", "Sierra", { wcDays: 14 }),
      // Try Sample Tanks renamed and kept: its made-up entries don't count, the real ones do
      T("k", "My Kept Tank", { sample: true }),
    ],
    log: [
      ...gaps("a", "filter", [7, 7, 7, 7], 20, { what: "FX4" }),
      ...gaps("b", "filter", [7, 7, 7, 7], 12, {}), L("b", "filter", d(-2), { what: "Sponge" }),
      ...gaps("c", "filter", [28, 28, 28], 2, { what: "CO2", act: "Checked" }), ...gaps("c", "filter", [28, 28, 28], 9, { what: "CO2", act: "Refilled" }),
      ...gaps("c", "filter", [28, 28], 16, { what: "CO2", act: "Checked" }), ...gaps("c", "filter", [28, 28], 23, { what: "CO2", act: "Refilled" }),
      L("p", "treat", d(-100), { what: "Prime", days: 5 }), ...gaps("p", "dose", [1, 1, 1], 96, { what: "Prime" }), ...gaps("p", "dose", [3, 3, 3, 3], 1, { what: "Prime" }),
      ...gaps("x", "filter", [20, 20, 20], 1, { what: "FX-6" }),
      ...gaps("s", "wc", [6, 6, 6, 6], 60),
      ...gaps("k", "wc", [5, 5, 5, 5], 30, { sample: true }), ...gaps("k", "wc", [9, 9, 9], 2),
    ],
  }));
  const tk = (id) => F._model().tanks.find((t) => t.id === id);
  const keys = (id) => F._habOf(tk(id)).map((x) => `${x.key}:${x.h.every}:${x.late ? "late" : x.h.state}${x.offer ? ":offer" : ""}`);
  // 1. the piece's Last date counts: done yesterday, not late
  assert.strictEqual(J(keys("a")), J(["gear|fx4|Cleaned:7:ontrack"]), J(keys("a")));
  // 1b. the plain Filter is quiet once a filter piece has a newer date (the piece itself has 1 date: no rhythm)
  assert.strictEqual(J(keys("b")), "[]", J(keys("b")));
  // 2. a scheduled two-button piece: one line from both buttons (every 7 days), offered against its 10
  assert.strictEqual(J(keys("c")), J(["gear|co2|Checked:7:ontrack:offer"]), J(keys("c")));
  // 3. the old course's doses are left out, the habit since stays
  assert.strictEqual(J(keys("p")), J(["dose|prime:3:ontrack"]), J(keys("p")));
  // 4. two pieces with one key stay apart
  // (an entry "FX-6" names both, as the Equipment lines count it; each row's button is its own piece)
  assert.strictEqual(J(keys("x")), J(["gear|fx 6|Cleaned|0:20:ontrack:offer", "gear|fx 6|Cleaned|1:20:ontrack:offer"]), J(keys("x")));
  // 6. a stale habit (quiet) is never offered
  assert.strictEqual(J(keys("s")), J(["wc:6:quiet"]), J(keys("s")));
  // 5. a kept sample tank: only its real entries (every 9 days)
  assert.strictEqual(J(keys("k")), J(["wc:9:ontrack"]), J(keys("k")));

  // Use My Usual on the duplicate-key piece changes that row's piece, FX-6, not FX 6
  const calls = [];
  F._script = async (name, args) => { calls.push(args); const it = F._data["todo.fish_tanks"].find((x) => x.uid === "u-x"); F._data["todo.fish_tanks"] = F._data["todo.fish_tanks"].map((x) => (x === it ? { ...it, description: J({ ...JSON.parse(it.description), ...args.changes }) } : x)); return { ok: true }; };
  await openTank(F, "u-x");
  F.shadowRoot.querySelector('[data-habuse="gear|fx 6|Cleaned|0"]').click(); await tick(30);
  assert.strictEqual(J(calls[0].changes.equipmentList.map((g) => [g.name, g.every])), J([["FX-6", 20], ["FX 6", 40]]), J(calls));
  assert.strictEqual(toasts[toasts.length - 1].message, "✅ Using Your Usual: FX-6 every 20 days on Xray");
  // the two-button piece's line and offer
  const ov = await openTank(F, "u-c");
  assert.ok(/^🧽 CO2: Set To Every 10 Days · You Usually Go 7/.test(ov.querySelector(".habl.sched").textContent.trim()), ov.querySelector(".habs").textContent);
  console.log("test485 ok");
})().catch((e) => { console.error(e); process.exit(1); });
