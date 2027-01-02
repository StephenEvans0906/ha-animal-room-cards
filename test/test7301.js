// Corkbark's one Temperature and Humidity chart style (test7301; Stephen, Jan 1 2027: one continuous line of readings
// over a single target band that steps between day, ramp and night, as his old dashboard). On the Growth tab:
//   - the switch has four chips (24 Hours, 7 Days, 30 Days, 90 Days), one pressed, in a labeled group;
//   - no sensor (free): the logged readings alone draw the line (a day reading at 12:00, a night one at 22:00), and a
//     window with too few says so in a muted line, never an empty box;
//   - a sensor: 30 days are 3-hour means and 90 days 6-hour means (the line breaks on a gap scaled to that), the logged
//     readings merged in as points; the axis shows dates from 7 days up; Previous / Next work on the averages;
//   - no "Last 90 Days: Day And Night" chart with separate day and night lines any more.
// jsdom, made-up readings on a made-up animal only.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({}); // (the phone's clock: Dec 24 2026, 3 PM)
  const { w, $, $$, click, fill, toast, R } = T;
  await T.addAnimal("Pretzel", { a_species: "Ball Python", a_feed: "11", a_acq: "2026-09-01" });
  const P = () => R.model.animals.find((a) => a.name === "Pretzel");
  R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); if (d.name !== "Pretzel" && it.summary !== "Pretzel") return; d.tgt = { dayStart: 7, dayEnd: 19, tDay: [80, 88], tNight: [70, 78], rhDay: [50, 60], rhNight: [60, 70] }; it.description = JSON.stringify(d); });
  R.refresh(); R.render();
  const page = async (tab) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${P().id}"]`); if (tab) await click(`[data-act="atab"][data-t="${tab}"]`); };
  const reading = async (date, rh, tf, night) => { await page(); await click('main [data-act="log"][data-kind="more"]'); await click('[data-act="pickk"][data-v="reading"]'); fill("f_date", date); fill("f_rh", String(rh)); fill("f_tf", String(tf)); await click(`[data-act="pickn"][data-v="${night ? 1 : 0}"]`); await click('#sheethost [data-act="save"]'); return toast(); };
  for (const [d, rh, tf, n] of [["2026-12-20", 55, 82], ["2026-12-21", 65, 74, true], ["2026-12-24", 56, 85]]) assert.ok(/Logged/.test(await reading(d, rh, tf, n)), toast());
  assert.ok(P().tgt && P().tgt.dayStart === 7, "the made-up targets: " + JSON.stringify(P().tgt));
  const info = () => $$(".ghourc").map((c) => {
    const svg = c.querySelector("svg.ghour"), chips = [...c.querySelectorAll('[data-act="hwin"]')], txt = svg ? [...svg.querySelectorAll(".gtxt:not(.gblab)")].map((e) => e.textContent) : [];
    return { tk: c.dataset.hour, group: (c.querySelector(".gwin") || { getAttribute: () => "" }).getAttribute("aria-label"), chips: chips.map((b) => b.textContent), on: chips.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent), label: svg ? svg.getAttribute("aria-label") : "", n: svg ? JSON.parse(svg.getAttribute("data-xs")).length : 0, runs: svg ? +svg.dataset.runs : 0, lines: svg ? svg.querySelectorAll("polyline.gline.hr").length : 0, bands: svg ? [...svg.querySelectorAll("rect.gband")].map((r) => r.getAttribute("class").replace("gband ", "")) : [], axis: txt.slice(-2), read: (c.querySelector(".gval") || {}).textContent || "", muted: (c.querySelector("p.muted") || {}).textContent || "", logged: !!c.querySelector(".glog"), text: c.textContent };
  });
  const win = async (h) => { await click(`.ghourc [data-act="hwin"][data-v="${h}"]`); return info(); };
  const no90 = () => { assert.ok(!$$(".apage svg.gsvg:not(.ghour)").some((s) => /readings|Temperature|Humidity/.test(s.getAttribute("aria-label") || "")), "no 90-day day and night chart"); assert.ok(!$(".gsub") && !/Day And Night/.test($(".apage").textContent) && !$(".gline.night"), "no Day And Night card or night line"); };

  // ---- free, no sensor: the logged readings alone ----
  await page("growth");
  let x = info();
  assert.deepStrictEqual(x.map((c) => c.tk), ["t", "rh"], "a chart for Temperature and for Humidity");
  assert.deepStrictEqual(x[0].chips, ["24 Hours", "7 Days", "30 Days", "90 Days"], "four chips, short labels");
  assert.deepStrictEqual(x[0].on, ["24 Hours"], "24 Hours by default, one pressed");
  assert.strictEqual(x[0].group, "Temperature: Time Span");
  assert.strictEqual(x[0].muted, "No Temperature Readings In The Last 24 Hours.", "one reading in 24 hours: a muted line, no empty box: " + x[0].muted);
  assert.ok(!$(".ghourc svg"), "no chart drawn for one reading");
  no90();
  x = await win(168);
  assert.deepStrictEqual(x[0].on, ["7 Days"]); assert.deepStrictEqual(x[1].on, ["7 Days"], "one switch for both");
  assert.strictEqual(x[0].label, "Temperature, Last 7 Days: 3 readings");
  assert.strictEqual(x[0].runs, 1, "logged readings a day or two apart: one line"); assert.strictEqual(x[0].lines, 1);
  assert.ok(x[0].bands.includes("day") && x[0].bands.includes("night") && x[0].bands.includes("ramp"), "the band steps: " + x[0].bands.join());
  assert.ok(x[0].logged && /From your logged readings/.test(x[0].text), "says the line is the logged readings");
  assert.strictEqual(x[0].read, "Newest 85.0 °F · Today 12:00 PM");
  assert.ok(x[0].axis.every((t) => !/AM|PM|Now/.test(t)), "dates on the axis for 7 days: " + x[0].axis.join(" | "));
  await click('.ghourc[data-hour="t"] [data-act="gstep"][data-d="-1"]');
  assert.strictEqual(info()[0].read, "74.0 °F · Dec 21 10:00 PM", "Previous: the night reading at 22:00 on its date: " + info()[0].read);
  x = await win(2160);
  assert.strictEqual(x[0].label, "Temperature, Last 90 Days: 3 6-hour averages");
  assert.strictEqual(x[1].label, "Humidity, Last 90 Days: 3 6-hour averages");
  no90();

  // ---- a sensor: readings every 30 minutes for 90 days (80 and 84 in turn), with a 2-day gap 20 days back ----
  const NOW = R.now ? R.now() : w.__now();
  const src = w.eval(`(function (NOW, id) {
    const H = 3600000, pts = []; let k = 0;
    for (let ms = NOW - 90 * 24 * H + H / 2; ms <= NOW - 10 * 60000; ms += H / 2) { k++; if (ms > NOW - 22 * 24 * H && ms < NOW - 20 * 24 * H) continue; pts.push([ms, k % 2 ? 80 : 84, k % 2 ? 50 : 54]); }
    window.__reptile.climate.register({ id: "fake", label: "Test Sensor", has: (a) => a && a.id === id, current: () => null, history: (a, f, t) => (a.id === id ? pts.filter((p) => p[0] >= f && p[0] <= t) : null) }, { first: true });
    return pts;
  })`)(NOW, P().id);
  const inWin = (h) => src.filter((p) => p[0] >= NOW - h * 3600000 && p[0] <= NOW).length;
  R.render();
  x = await win(168);
  assert.strictEqual(x[0].n, inWin(168) + 3, "7 days: every reading, the 3 logged ones merged in: " + x[0].n);
  assert.ok(!x[0].logged, "a sensor line is not called logged readings");
  x = await win(720);
  assert.deepStrictEqual(x[0].on, ["30 Days"]);
  assert.ok(/^Temperature, Last 30 Days: \d+ 3-hour averages$/.test(x[0].label), x[0].label);
  assert.ok(x[0].n >= 220 && x[0].n <= 242, "30 days of 3-hour means, less the gap: " + x[0].n);
  assert.strictEqual(x[0].runs, 2, "the 2-day gap breaks the averaged line"); assert.strictEqual(x[0].lines, 2);
  assert.ok(x[0].axis.every((t) => !/AM|PM|Now/.test(t)), "dates on the axis: " + x[0].axis.join(" | "));
  x = await win(2160);
  assert.ok(/^Temperature, Last 90 Days: \d+ 6-hour averages$/.test(x[0].label), x[0].label);
  assert.ok(x[0].n >= 340 && x[0].n <= 362 && x[0].n < inWin(2160) / 10, "90 days of 6-hour means, not every reading: " + x[0].n + " of " + inWin(2160));
  assert.strictEqual(x[0].runs, 2, "the gap still breaks the line at 90 days (scaled to the 6-hour points)");
  assert.ok(/^Newest 8\d\.\d °F · Today \d{1,2}:\d\d (AM|PM)$/.test(x[0].read), x[0].read);
  // the averages: 80 and 84 in turn make 82 (the buckets with a logged reading, or an odd count at an edge, aside)
  await click('.ghourc[data-hour="t"] [data-act="gstep"][data-d="-1"]');
  const back = info()[0].read;
  assert.ok(/^8\d\.\d °F · (Today|Yesterday|Dec \d+) \d{1,2}:\d\d (AM|PM)$/.test(back) && !/Newest/.test(back), "Previous steps through the averages: " + back);
  assert.ok(/^82\.0 °F/.test(back), "a 6-hour mean of 80 and 84: " + back);
  assert.ok($(".ghourc .gstat") && /Test Sensor/.test($(".ghourc .gstat").textContent), "the stats line for the window");
  no90();

  // ---- nothing in any window: no box at all ----
  src.length = 0;
  R.db.lists.log.splice(0, R.db.lists.log.length); R.refresh(); R.render(); await page("growth");
  assert.strictEqual($$(".ghourc").length, 0, "no readings: no chart box");
  assert.ok(!/Temperature|Humidity/.test($$(".apage .sect").map((e) => e.textContent).join("|")), "no empty Temperature or Humidity section");
  console.log("test7301 ok: one line over the stepping band; 4 windows; 3- and 6-hour means at 30 and 90 days; logged readings alone or merged; no 90-day day and night chart");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
