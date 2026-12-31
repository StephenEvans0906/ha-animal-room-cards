// Corkbark: a weight typed 10× too big (test6453, Duet E4 #11), Done For All with dusting (E4 #15), an arrival checklist
// that was started (E4 #18).
// #11: the Log sheet and Done For All: Weigh ask once about a weight 5× the animal's last one or under a fifth of it
// ("450 g Is 12× Gizmo's Last Weight (37 g): Tap Save Again To Keep It"); Save again keeps it; a normal weight saves at once.
// #15: Done For All: Feeding has one Dusting row when a lizard or frog is due ("Not Logged" first, as the quick Fed); a
// powder picked goes on every non-snake feed it logs, never on a snake's. #18: the first-week steps of a started arrival
// checklist leave Today two weeks after arrival (still on the animal's page).
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal, entry } = require("./breed-rig.js");
const J = JSON.stringify;
(async () => {
  const log = [entry("w", { id: "app-w1", animalId: "gizmo", type: "weight", date: "2026-12-01", grams: 37 }), entry("w", { id: "app-w2", animalId: "dex", type: "weight", date: "2026-12-01", grams: 1571 })];
  const T = await boot(seed({ animals: [animal("Gizmo", { species: "Leopard Gecko", group: "lizard", stage: "adult" }), animal("Dex", { species: "Ball Python", group: "snake", stage: "adult" })], log }));
  const { w, $, click, fill, toast, R } = T;
  const tap = async (attrs) => { const b = w.document.createElement("button"); Object.entries(attrs).forEach(([k, v]) => b.setAttribute(k, v)); w.document.body.appendChild(b); await click(b); b.remove(); };
  const weights = (id) => R.db.lists.log.map((it) => JSON.parse(it.description)).filter((d) => d.type === "weight" && d.animalId === id).map((d) => d.grams);
  const err = () => $("#sherr").textContent;
  // ---- the Log sheet
  await tap({ "data-act": "log", "data-kind": "weight", "data-id": "gizmo" });
  fill("f_g", "450"); await click('#sheethost [data-act="save"]');
  assert.strictEqual(err(), "⚠️ 450 g Is 12× Gizmo's Last Weight (37 g): Tap Save Again To Keep It");
  assert.strictEqual(J(weights("gizmo")), "[37]", "not saved yet");
  fill("f_g", "45"); await click('#sheethost [data-act="save"]'); // (the typo put right: saves at once)
  assert.ok(/Gizmo Weighed 45 g/.test(toast()), toast());
  await tap({ "data-act": "log", "data-kind": "weight", "data-id": "gizmo" });
  fill("f_g", "4"); await click('#sheethost [data-act="save"]');
  assert.strictEqual(err(), "⚠️ 4 g Is Under A Fifth Of Gizmo's Last Weight (45 g): Tap Save Again To Keep It");
  await click('#sheethost [data-act="save"]');
  assert.ok(/Gizmo Weighed 4 g/.test(toast()), "the second Save keeps it: " + toast());
  // ---- Done For All: Weigh
  await tap({ "data-act": "batch", "data-w": "weight" });
  const box = (id) => [...w.document.querySelectorAll("#sheethost input[id^=bw_]")].find((el) => el.dataset.id === id);
  box("dex").value = "15000"; box("gizmo").value = "";
  await click('#sheethost [data-act="save"]');
  assert.strictEqual(err(), "⚠️ 15000 g Is 9.5× Dex's Last Weight (1571 g): Tap Save Again To Keep It");
  assert.strictEqual(J(weights("dex")), "[1571]");
  box("dex").value = "1600"; await click('#sheethost [data-act="save"]');
  assert.ok(/Logged: 1 Weight/.test(toast()), toast());
  assert.strictEqual(J(weights("dex")), "[1571,1600]");

  // ---- E4 #15: Done For All: Feeding with a powder
  const today = "2026-12-24";
  const fl = [entry("f", { id: "f1", animalId: "frog", type: "feed", date: "2026-12-17", prey: "Fruit Flies" }), entry("f", { id: "f2", animalId: "gecko", type: "feed", date: "2026-12-17", prey: "Crickets" }), entry("f", { id: "f3", animalId: "noodle", type: "feed", date: "2026-12-17", prey: "Small Rat" })];
  const F = await boot(seed({ animals: [animal("Frog", { species: "Dart Frog", group: "amphibian", stage: "adult", prey: "Fruit Flies", feedMode: "schedule" }), animal("Gecko", { species: "Leopard Gecko", group: "lizard", stage: "adult", prey: "Crickets", feedMode: "schedule" }), animal("Noodle", { species: "Ball Python", group: "snake", stage: "adult", prey: "Small Rat", feedMode: "schedule" })], log: fl }));
  await F.click('[data-act="tab"][data-t="today"]');
  await F.click('[data-act="bulk"][data-k="feed"]');
  const chips = [...F.w.document.querySelectorAll('#sheethost [data-act="pickdust"]')];
  assert.deepStrictEqual(chips.map((b) => b.textContent).join("|"), "Not Logged|Plain|Calcium|Calcium + D3|Multivitamin");
  assert.strictEqual(chips[0].getAttribute("aria-pressed"), "true");
  await F.click(chips.find((b) => b.textContent === "Calcium"));
  await F.click('#sheethost [data-act="save"]');
  assert.ok(/Logged: 3 Fed/.test(F.toast()), F.toast());
  const fed = F.R.db.lists.log.map((it) => JSON.parse(it.description)).filter((d) => d.type === "feed" && d.date === today);
  const dustOf = (id) => { const d = fed.find((x) => x.animalId === id); return d ? d.dust || "" : "none logged"; };
  assert.deepStrictEqual([dustOf("frog"), dustOf("gecko"), dustOf("noodle")].join(), "cal,cal,", "the powder on the frog and the gecko, never on the snake");
  // snakes only: no Dusting row
  const S = await boot(seed({ animals: [animal("Noodle", { species: "Ball Python", group: "snake", stage: "adult", prey: "Small Rat", feedMode: "schedule" }), animal("Nyx", { species: "Ball Python", group: "snake", stage: "adult", prey: "Small Rat", feedMode: "schedule" })], log: [entry("f", { id: "f3", animalId: "noodle", type: "feed", date: "2026-12-17", prey: "Small Rat" }), entry("f", { id: "f4", animalId: "nyx", type: "feed", date: "2026-12-17", prey: "Small Rat" })] }));
  await S.click('[data-act="tab"][data-t="today"]'); await S.click('[data-act="bulk"][data-k="feed"]');
  assert.ok(!S.$('#sheethost [data-act="pickdust"]'), "no Dusting row for snakes");

  // ---- E4 #18: a checklist started in June, never finished: off Today by December, still on its page
  const steps = [{ k: "leave", t: "Leave Alone 5–7 Days Before Handling", n: "", day: 7, log: "" }, { k: "heat", t: "Check Warm And Cool Sides", n: "", day: 0, log: "" }];
  const mk = (on) => animal("Fig", { species: "Leopard Gecko", group: "lizard", stage: "adult", acquired: on, arrival: { on, state: "open", steps, done: {} } });
  const A1 = await boot(seed({ animals: [mk("2026-12-14")] }));
  await A1.click('[data-act="tab"][data-t="today"]');
  assert.ok(/Arrival: Leave Alone 5–7 Days Before Handling/.test(A1.$("main").textContent), "in its first two weeks the steps are on Today");
  const A2 = await boot(seed({ animals: [mk("2026-06-15")] }));
  await A2.click('[data-act="tab"][data-t="today"]');
  assert.ok(!/Arrival:/.test(A2.$("main").textContent), A2.$("main").textContent);
  await A2.click('[data-act="tab"][data-t="animals"]'); await A2.click('[data-act="animal"][data-id="fig"]');
  assert.ok(/Leave Alone 5–7 Days Before Handling/.test(A2.$("main").textContent), "still on the animal's page");
  console.log("test6453: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
