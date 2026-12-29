// Brumation in the app (test1443): Start Brumation from Details (for its enclosure mates too, by the Enclosure typed in),
// the toast and Undo, the animal's card and page, Today's weekly weigh-in, the daily reminder leaving its feeds out,
// End Brumation (date checks, enclosure mates) with "Feeding Reminders Are Back On" and Undo, Past Brumations.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const lbl = (el) => (el.getAttribute("aria-label") || el.textContent).replace(/\(Optional\)/g, "").trim();
const titleCaseOk = (s) => s.split(/\s+/).filter((w) => /^[a-z]/.test(w) && !/^(g|oz|of|in|to|and|or|a|the|for|on|by|with|from|at)$/.test(w)).length === 0;
const it = (id, name, o) => ({ uid: "a-" + id, summary: name, description: JSON.stringify({ id, feedDays: 7, species: "Corn Snake", ...o }) });
const lg = (o) => ({ uid: "l" + Math.random(), summary: "x", description: JSON.stringify({ id: "app-" + Math.random(), sortKey: Date.parse(o.date + "T12:00:00Z"), ts: 1, ...o }) });
(async () => {
  const store = {
    "reptileroom/animals.json": JSON.stringify([it("noodle", "Noodle", { enclosure: "Rack A" }), it("pickle", "Pickle", { enclosure: "rack a " }), it("bean", "Bean", { enclosure: "Tub 3" })]),
    "reptileroom/log.json": JSON.stringify(["noodle", "pickle", "bean"].map((id) => lg({ animalId: id, type: "feed", date: "2026-12-10" })).concat([lg({ animalId: "noodle", type: "weight", grams: 610, date: "2026-11-30" })])),
    "reptileroom/settings.json": JSON.stringify({ remind: { on: true, hour: 9 } }),
  };
  const r = await boot(store, Date.parse("2026-12-24T15:00:00"));
  const { $, $$, click, fill, toast, R } = r;
  assert.ok(R.reminderPlan().some((p) => /Feed .*Noodle/.test(p.body)), "Noodle's feeds are reminded before");
  await click('[data-act="animal"][data-id="noodle"]');
  await click('[data-act="atab"][data-t="details"]');
  await click('[data-act="brumstart"]');
  const also = $$(".b_also"); assert.strictEqual(also.length, 1, "Pickle shares Rack A (case and spaces ignored); Bean doesn't");
  assert.strictEqual(also[0].value, "pickle"); assert.ok(/Same Enclosure \(Rack A\)/.test($("#sheethost").textContent) && /Start For Pickle Too/.test($("#sheethost").textContent));
  $$("#sheethost button, #sheethost label, #sheethost h2").map(lbl).filter(Boolean).forEach((t) => assert.ok(titleCaseOk(t), "Title Case: " + t));
  fill("b_start", "2027-01-02"); await click('[data-act="save"]');
  assert.ok(/Future/.test($("#sherr").textContent));
  fill("b_start", "2026-12-12"); also[0].checked = true; fill("b_note", "Cooling down for winter"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Brumation Started For Noodle And Pickle: Feeding Reminders Paused");
  const brums = () => R.db.lists.log.map((l) => JSON.parse(l.description)).filter((d) => d.type === "brum");
  assert.strictEqual(brums().length, 2); assert.ok(brums().every((d) => d.phase === "start" && d.date === "2026-12-12" && d.note === "Cooling down for winter"));
  // Undo takes both back
  await click("#toastact"); assert.strictEqual(toast(), "↩️ Undone"); assert.strictEqual(brums().length, 0);
  await click('[data-act="brumstart"]'); $(".b_also").checked = true; fill("b_start", "2026-12-12"); await click('[data-act="save"]');
  assert.strictEqual(brums().length, 2);
  // the page: status, the card with weight since the start, Weigh and End Brumation; no Start button now
  await click('[data-act="atab"][data-t="overview"]');
  const main = $("main").textContent;
  assert.ok(/Brumating Since Dec 12, Feeding Paused/.test(main));
  assert.ok(/❄️ Brumating: Day 13/.test(main) && /No Weigh-In Yet Since It Started/.test(main) && /Weigh-In Due/.test(main), main);
  await click('[data-act="atab"][data-t="details"]'); assert.ok(!$('[data-act="brumstart"]'));
  // the card on Animals; Today: no feeds for them, a weigh-in each (Bean is still fed as usual)
  await click('[data-act="tab"][data-t="animals"]');
  assert.ok($('.acard.st-brum[data-id="noodle"]') && /Brumating Since Dec 12/.test($('.acard[data-id="pickle"]').textContent));
  await click('[data-act="tab"][data-t="today"]');
  const today = $("main").textContent;
  assert.ok(/NoodleBrumation Weigh-InWeigh/.test(today) && /PickleBrumation Weigh-InWeigh/.test(today) && /Bean/.test(today), today);
  assert.ok(!/Noodle[^P]*Feed/.test(today.split("Pickle")[0].replace("Brumation Weigh-In", "")), "no feed row for Noodle");
  // the daily reminder: Bean's feed and the weigh-ins, nothing to feed Noodle or Pickle
  const plan = R.reminderPlan();
  assert.ok(plan.length && plan.every((p) => !/Feed [^.]*(Noodle|Pickle)/.test(p.body)), plan.map((p) => p.body).join(" / "));
  assert.ok(plan.some((p) => /Brumation weigh-in for Noodle\./.test(p.body)));
  // Weigh from Today opens the weight sheet; the weigh-in row goes, the change since the start shows
  await click('[data-act="log"][data-id="noodle"][data-kind="weight"]');
  assert.ok($("#f_g")); fill("f_g", "596"); await click('[data-act="save"]');
  assert.ok(!/NoodleBrumation Weigh-In/.test($("main").textContent), "Noodle's weigh-in row is done");
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="animal"][data-id="noodle"]');
  assert.ok(/Weight −14 g \(−0\.49 oz\) Since Nov 30: 610 g → 596 g/.test($("main").textContent), $("main").textContent);
  assert.ok(/Next Weigh-In Dec 31/.test($("main").textContent));
  assert.ok(!/Verdict|Healthy|Too Thin|Worry|Danger/i.test($("main").textContent));
  // End Brumation: date checks, the mate offered, the toast and Undo
  await click('[data-act="brumend"]');
  assert.ok(/End For Pickle Too/.test($("#sheethost").textContent));
  fill("b_end", "2026-12-01"); await click('[data-act="save"]');
  assert.ok(/Noodle Started On Dec 12: Pick That Day Or Later/.test($("#sherr").textContent), $("#sherr").textContent);
  fill("b_end", "2026-12-24"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Brumation Ended For Noodle: Feeding Reminders Are Back On");
  assert.ok(/Next Feed Dec 31/.test(R.model.byId[R.ui.animal].statusText) && /Feeding\s*In 7d/.test($("main").textContent), "first feed a week after the end (the Feeding tile says it; declutter: no hero status line)");
  await click("#toastact"); assert.ok(/Brumating Since Dec 12/.test($("main").textContent), "Undo: brumating again");
  await click('[data-act="brumend"]'); $(".b_also").checked = true; await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Brumation Ended For Noodle And Pickle: Feeding Reminders Are Back On");
  assert.ok(R.model.byId.pickle.status !== "brum");
  // history: Details lists the period, History shows the entries
  await click('[data-act="atab"][data-t="details"]');
  assert.ok(/Past Brumations/.test($("main").textContent) && /Dec 12, 2026To Dec 24, 2026 · 13 Days · −14 g \(−0\.49 oz\)/.test($("main").textContent), $("main").textContent);
  assert.ok($('[data-act="brumstart"]'), "Start again");
  await click('[data-act="atab"][data-t="history"]');
  assert.ok(/Brumation · Ended/.test($("main").textContent) && /Brumation · Started/.test($("main").textContent));
  // reminders for Noodle's feeds are back
  r.setNow(Date.parse("2026-12-28T15:00:00"));
  assert.ok(R.reminderPlan().some((p) => p.schedule.at.getDate() === 31 && /Feed [^.]*Noodle/.test(p.body)), "Noodle's feed on Dec 31 is reminded");
  console.log("test1443 ok: brumation in the app (enclosure mates, Undo, weigh-ins, reminders paused and back, history)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
