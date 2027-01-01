// Corkbark trust fixes on Today and the animal page (corktrust #12 #16 #17 #36), and the Reptiles dashboard card (#2 #8):
// an out-of-range reading is one Out Of Range row with its age and a short tip (not repeated under Needs Doing); a ball
// python's page has a What's Normal card (free) that leads with the refusal tip after a refusal; Growth draws Temperature
// and Humidity charts (free, no Pro) from the logged readings, one line over the target band; Coming Up This Week lists a care job
// due tomorrow beside the next feed. The dashboard card keeps In Blue through a refusal and never pulls a feed earlier.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({});
  const { $, $$, click, fill, toast, R } = T;
  await T.addAnimal("Pretzel", { a_species: "Ball Python", a_feed: "11", a_acq: "2026-12-01", a_care_water: "3" });
  const P = () => R.model.animals.find((a) => a.name === "Pretzel");
  // (the guide's Ball Python targets, as picking it from the guide fills them)
  R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); d.guide = "ball-python"; d.tgt = { tDay: [75, 90], tNight: [75, 78], rhDay: [70, 80], rhNight: [75, 85] }; it.description = JSON.stringify(d); }); R.refresh(); R.render();
  const page = async (tab) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${P().id}"]`); if (tab) await click(`[data-act="atab"][data-t="${tab}"]`); };
  // readings over five days; the last one's humidity is low for the Day target
  const reading = async (date, rh, tf, night) => { await page(); await click('main [data-act="log"][data-kind="more"]'); await click('[data-act="pickk"][data-v="reading"]'); fill("f_date", date); if (rh != null) fill("f_rh", String(rh)); if (tf != null) fill("f_tf", String(tf)); await click(`[data-act="pickn"][data-v="${night ? 1 : 0}"]`); await click('#sheethost [data-act="save"]'); return toast(); };
  for (const [d, rh, tf, n] of [["2026-12-20", 72, 82], ["2026-12-21", 74, 77, true], ["2026-12-22", 75, 84], ["2026-12-23", 71, 76, true], ["2026-12-24", 62, 86]]) await reading(d, rh, tf, n);
  assert.ok(/^⚠️ Logged, Out Of Range: Pretzel 62% Humidity/.test(toast()), toast());
  assert.strictEqual($("#toastgo").textContent, "What To Do");
  await click('[data-act="tab"][data-t="today"]');
  const oor = $$(".oor"); assert.strictEqual(oor.length, 1, "one row");
  assert.ok(/Humidity Low: 62% \(Day Target \d+–\d+%\) · Today/.test(oor[0].textContent), oor[0].textContent);
  assert.ok(/bigger water bowl/.test(oor[0].querySelector(".oortip").textContent));
  assert.ok(!$$(".trow").some((r) => !r.classList.contains("oor") && /Humidity Low/.test(r.textContent)), "not again under Needs Doing");
  // #17 Growth: Temperature and Humidity charts from the logged readings alone (no sensor), one line over the band as it
  // steps between day and night (Stephen, Jan 1 2027: one chart style; test7301); free (no Pro on this phone)
  assert.ok(!R.Gate.isPro());
  await page("growth");
  const heads = $$("main .sect").map((x) => x.textContent); assert.ok(heads.includes("Temperature") && heads.includes("Humidity"), heads.join("|"));
  // (the last 24 hours: last night's reading at 22:00 and today's at 12:00)
  let svgs = $$("main svg.gsvg.ghour");
  assert.deepStrictEqual(svgs.map((s) => s.getAttribute("aria-label")), ["Temperature, Last 24 Hours: 2 readings", "Humidity, Last 24 Hours: 2 readings"]);
  assert.ok(!$$("main svg.gsvg:not(.ghour)").length && !/Last 90 Days: Day And Night/.test($("main").textContent), "no 90-day day and night chart");
  assert.ok(/^Newest 86\.0 °F · Today 12:00 PM$/.test($$("main .ghourc .gval")[0].textContent), $$("main .ghourc .gval")[0].textContent);
  assert.ok(/From your logged readings/.test($(".ghourc .glog").textContent));
  await click('.ghourc [data-act="hwin"][data-v="168"]');
  svgs = $$("main svg.gsvg.ghour");
  assert.strictEqual(svgs[0].getAttribute("aria-label"), "Temperature, Last 7 Days: 5 readings");
  assert.ok(svgs[0].querySelector("polyline.gline.hr") && svgs[0].querySelector(".gband.day") && svgs[0].querySelector(".gband.night"), "one line over a day and a night band");
  await click('.ghourc [data-act="hwin"][data-v="24"]');
  // #16 What's Normal, the refusal tip first after a refusal (free)
  await page();
  await click('.qgrid [data-act="quickrefuse"], .k-qmenu [data-act="quickrefuse"]');
  assert.ok(/^✅ Logged: Pretzel Refused\. Refusals are common in ball pythons/.test(toast()), toast());
  await page("overview");
  const sect = $$("main .sect").find((x) => x.textContent === "What's Normal"); assert.ok(sect, "What's Normal card");
  const tips = [...sect.nextElementSibling.querySelectorAll("li")].map((x) => x.textContent);
  assert.ok(/^Refusals are common in ball pythons/.test(tips[0]), tips[0]); assert.ok(tips.length >= 3);
  // #36 Coming Up This Week: the water change due tomorrow (every 3 from the add day) next to the feed
  T.setNow(Date.parse("2026-12-26T15:00:00")); R.refresh(); R.render();
  await click('[data-act="tab"][data-t="today"]');
  const cu = $$(".sect").find((x) => x.textContent === "Coming Up This Week"); assert.ok(cu, $("main").textContent.slice(0, 400));
  assert.ok(/Water Change Tomorrow/.test(cu.nextElementSibling.textContent) && /Next Feed|Feed/.test(cu.nextElementSibling.textContent), cu.nextElementSibling.textContent);
  // the dashboard card: a refusal keeps In Blue; an early refusal doesn't pull the feed earlier
  const RR = require("./reptile-rig.js");
  const h = RR.make(RR.SEED()); await h.ready();
  const an = (n) => h.card._model().animals.find((a) => a.realName === n);
  const name = "Snakey";
  await h.click("[data-open='a1']");
  h.advance(5000); await h.click("[data-q='blue']"); assert.strictEqual(an(name).status, "blue");
  h.advance(5000); await h.click("[data-q='refuse']"); assert.strictEqual(an(name).status, "blue", "card: a refusal keeps In Blue");
  console.log("test6003 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
