// Launch usability fixes (test800), from three fresh-eyes personas (first betta tank, shrimp breeder, reef keeper):
// - More → Siphon Pro before the first tank shows the Pro card (it was a blank page)
// - Today's Upcoming covers the next 7 days: a weekly water change logged today is listed (it was missing)
// - the guided setup and Edit Tank's Schedules say where reminders show (Today; phone notifications are Siphon Pro)
// - the free-limit box doesn't say "for one payment" (Pro is also sold as a subscription)
// - the Log sheet has Loss beside Livestock, opening the tank's Loss form
// - the care card: a semi-aggressive fish that lives alone reads "Fine Alone" (not "In Pairs" beside "one male per
//   tank"), and Diet says what to feed
// - the Saltwater preset tracks Phosphate
// - Add Equipment on a tank with none opens Edit Tank with Equipment open and an empty row to fill
// - Today with tanks but no schedules says "Nothing Scheduled Yet" and where to set one (not "All Caught Up")
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot } = require("./app-boot.js");
(async () => {
  // ---- Pro page before any tank (Siphon Free) ----
  {
    const h = await boot({ pro: false });
    await h.tap(h.$("nav_more"));
    await h.tap(h.$("morehome").querySelector('[data-more="pro"]'));
    assert.ok(h.shown(h.$("procard")), "More → Siphon Pro shows the Pro card with no tanks yet");
    assert.ok(h.$("prostatus").textContent.trim(), "with its words");
  }
  // ---- the rest on a free phone with one tank ----
  const h = await boot({ pro: false });
  const { R, RA, card, w } = h;
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  const today = w.ARC.todayStr();
  ok(await h.send("fish_tank_update", { add: true, tank: "Betta Tank", changes: { group: "Fish", size: "10 gal", volume: 10, volumeUnit: "gal", wcDays: 7, livestock: [] } }));
  ok(await h.send("fish_log", { tank: "Betta Tank", type: "added", what: "Nerite Snail", count: 1, date: today }));
  ok(await h.send("fish_log", { tank: "Betta Tank", type: "wc", pct: 30, date: today }));
  await h.tick(80);
  const t = () => card()._model().tanks.find((x) => x.name === "Betta Tank");

  // Today: next week's water change is listed under Upcoming
  const up = card()._appToday().upcoming;
  const wk = w.ARC.addDays(today, 7);
  assert.ok(up.some((g) => g.date === wk && g.rows.some((r) => r.kind === "wc")), "the water change due in 7 days is Upcoming");
  await h.tap(h.$("nav_today"));
  assert.ok(/Water Change/.test(R("#today").textContent) && R("#tup"), "Today shows it");

  // Edit Tank's Schedules: where reminders show
  card()._state.open = t().uid; card()._state.editing = t().uid; await h.render();
  assert.strictEqual(h.sq(R("#ed_remhint").textContent), "Due tasks show on Today. Phone Reminders in More send a daily summary.");
  w.SiphonPro.active = true; await h.render();
  assert.ok(/More → Phone Reminders/.test(R("#ed_remhint").textContent), "with Pro: where to turn phone notifications on");
  w.SiphonPro.active = false; card()._state.editing = null; card()._state.open = null; await h.render();

  // the guided setup's water change step doesn't promise a notification
  const src = fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8");
  assert.ok(!/Siphon reminds you when it's due/.test(src), "no reminder promise in the guided setup");
  assert.ok(/Siphon shows it on Today when it's due/.test(src));

  // the free-limit box
  card()._state.modal = "prolimit"; await h.render();
  assert.ok(R("#ov") && /Siphon Free covers 3 active tanks; planned ones don't count/.test(R("#ov").textContent) && !/one payment/.test(R("#ov").textContent), "no 'one payment' (Pro is also a subscription)");
  card()._state.modal = null; await h.render();

  // the Log sheet: Loss
  await h.tap(h.$("nav_tanks"));
  await h.tap(R(`[data-open="${t().uid}"]`));
  await h.tap("#tpfab");
  assert.ok(R('[data-logkind="loss"]') && h.sq(R('[data-logkind="loss"]').textContent) === "Loss", "Loss on the Log sheet");
  await h.tap('[data-logkind="loss"]');
  assert.ok(!R("#sheetov") && R("#ev").value === "loss" && R("#f_count"), "Loss → the tank's Loss form");

  // the care card
  const S = card()._sp();
  const betta = card()._spCardHtml(S.byId("betta"));
  assert.ok(/Fine Alone</.test(betta) && !/In Pairs/.test(betta), "a betta: Fine Alone");
  assert.ok(/Carnivore: Meaty Pellets, Frozen Or Live Foods/.test(betta), "Diet says what to feed");
  const peaceful = S.list.find((x) => x.temp === "peaceful" && !(+x.school > 1));
  if (peaceful) assert.ok(/Fine Alone Or In Pairs/.test(card()._spCardHtml(peaceful)), "a peaceful loner: Fine Alone Or In Pairs");

  // the Saltwater preset tracks Phosphate
  assert.ok((src.split("\n").find((l) => l.includes('["marine", "Saltwater')) || "").includes("po4: [0, 0.1]"), "Saltwater preset: Phosphate");

  // Add Equipment (a tank with no equipment): Edit Tank, Equipment open, an empty row
  await h.tap("#close"); await h.render();
  card()._state.open = t().uid; card()._state.ttab = "overview"; await h.render();
  const add = R('[data-onbfix="gear"]');
  assert.ok(add, "Add Equipment on a tank with none");
  {
    await h.tap(add);
    const sec = R('details.esect[data-esec="gear"]');
    assert.ok(sec && sec.open, "Equipment's section open");
    assert.strictEqual(RA('#ov [data-row="gear"]').length, 1, "one empty row to fill");
  }
  // Today with tanks but no schedule at all ("No Reminders" at setup): "Nothing Scheduled Yet", not "All Caught Up"
  {
    const h2 = await boot({ pro: false });
    ok(await h2.send("fish_tank_update", { add: true, tank: "B1", changes: { group: "Shrimp", wcDays: 0, livestock: [] } }));
    await h2.tick(80); await h2.tap(h2.$("nav_today"));
    const txt = () => h2.sq(h2.R("#today").textContent);
    assert.ok(!+h2.card()._model().tanks[0].wcDays, "no water change schedule");
    assert.ok(/Nothing Scheduled Yet/.test(txt()) && !/All Caught Up/.test(txt()), "no schedules: says so and where to set one");
    ok(await h2.send("fish_log", { tank: "B1", type: "wc", pct: 30, date: h2.w.ARC.todayStr() }));
    ok(await h2.send("fish_tank_update", { tank: "B1", changes: { wcDays: 30 } }));
    await h2.tick(80); await h2.render();
    assert.ok(!/Nothing Scheduled Yet/.test(txt()), "a schedule set: the usual Today");
  }
  console.log("ok test800");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
