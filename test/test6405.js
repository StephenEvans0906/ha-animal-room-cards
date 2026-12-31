// Siphon, keepers' first weeks (test6405, Duet E3 #3, #4, #7, #10):
// - #3: a tank with animals that isn't tracking cycling, whose test this week reads ammonia or nitrite at 0.25 ppm or more,
//   gets the fish-in advice on its page ("change 25–50% of the water today… retest tomorrow") and a Track Cycling button;
//   no animals, or an old test, or zero readings: nothing.
// - #4: Pro water insights for a keeper who tests just before each water change: no insight to give, so the Water tab
//   says what to do ("Test Nitrate once more between water changes…"); Free doesn't see it.
// - #7: a Regular Dose added today in Edit Tank is due today (stamped `added`), never "Overdue 63d" from the tank's start.
// - #10: an amount under 0.1 keeps its 4th decimal ("1/16" tsp is 0.0625, never "0.063").
const assert = require("assert");
const { boot } = require("./app-boot.js");
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
const NOW = "2027-01-04T10:00:00";
const page = async (h, name, tab) => { const c = h.card(), t = c._model().tanks.find((x) => x.name === name); Object.assign(c._state, { open: t.uid, ttab: tab || "overview", ttabKeep: true, modal: null }); await h.render(); await h.tick(40); return h.sq(h.root().textContent); };
(async () => {
  // ---- #3 ----
  {
    const h = await boot({ extra: ["app/www/cycling.js"], now: NOW, pro: false });
    ok(await h.send("fish_tank_update", { add: true, tank: "Finn's Tank", changes: { group: "Fish", started: "2027-01-04", volume: 5, volumeUnit: "gal", wcDays: 7, livestock: [] } }));
    ok(await h.send("fish_tank_update", { add: true, tank: "Empty", changes: { group: "Fish", started: "2027-01-01", livestock: [] } }));
    ok(await h.send("fish_log", { tank: "Finn's Tank", type: "added", what: "Betta", count: 1 }));
    ok(await h.send("fish_log", { tank: "Finn's Tank", type: "test", extra: { p_nh3: 1, p_no2: 0 } }));
    ok(await h.send("fish_log", { tank: "Empty", type: "test", extra: { p_nh3: 1 } }));
    await h.tick(80);
    let pg = await page(h, "Finn's Tank");
    assert.ok(/⚠️ Ammonia 1 ppm with fish in: change 25–50% of the water today \(with a conditioner\) and retest tomorrow\./.test(pg), pg.slice(0, 600));
    const btn = h.R("[data-cycstart]");
    assert.ok(btn && h.sq(btn.textContent) === "Track Cycling");
    await h.tap(btn, 300);
    assert.ok(/✅ Tracking Cycling: Finn's Tank/.test(h.toast()), h.toast());
    pg = await page(h, "Finn's Tank");
    assert.ok(/Cycling Tracker/.test(pg) && (pg.match(/with fish in: change 25–50%/g) || []).length === 1, "the tracker's own card now, once");
    assert.ok(!/with fish in/.test(await page(h, "Empty")), "no animals: no fish-in advice");
    console.log("ok - #3");
  }
  // ---- #4 ----
  for (const pro of [true, false]) {
    const h = await boot({ now: NOW, pro });
    ok(await h.send("fish_tank_update", { add: true, tank: "Dutch 75", changes: { group: "Fish", started: "2026-06-01", volume: 75, volumeUnit: "gal", wcDays: 7, waterParams: [{ k: "no3", lo: 0, hi: 40 }], livestock: [] } }));
    // every Sunday: the test, then a 50% water change
    for (const d of ["2026-12-13", "2026-12-20", "2026-12-27", "2027-01-03"]) {
      ok(await h.send("fish_log", { tank: "Dutch 75", type: "test", date: d, extra: { p_no3: 30 } }));
      ok(await h.send("fish_log", { tank: "Dutch 75", type: "wc", date: d, pct: 50 }));
    }
    await h.tick(80);
    const pg = await page(h, "Dutch 75", "water");
    const w = h.R("#inswait");
    if (pro) assert.ok(w && /Test Nitrate once more between water changes \(a day or two after one\) to see how fast it builds up\./.test(h.sq(w.textContent)), pg.slice(0, 500));
    else assert.ok(!w, "Free: not shown");
    // a test between changes: the insight itself, and the hint goes
    if (pro) {
      ok(await h.send("fish_log", { tank: "Dutch 75", type: "test", date: "2027-01-04", extra: { p_no3: 20 } }));
      ok(await h.send("fish_log", { tank: "Dutch 75", type: "test", date: "2027-01-04", extra: { p_no3: 20 } }));
      await h.tick(80); await page(h, "Dutch 75", "water");
      assert.ok(!h.R("#inswait"));
    }
  }
  console.log("ok - #4");
  // ---- #7 ----
  {
    const h = await boot({ now: NOW, pro: true });
    ok(await h.send("fish_tank_update", { add: true, tank: "Dutch 75", changes: { group: "Fish", started: "2026-11-01", volume: 75, volumeUnit: "gal", wcDays: 7, livestock: [] } }));
    ok(await h.send("fish_log", { tank: "Dutch 75", type: "wc", pct: 50 }));
    await h.tick(80);
    await page(h, "Dutch 75");
    await h.tap("#editbtn", 200);
    await h.tap("[data-addrow=dose]", 120);
    const r = h.RA("#rows_dose .erow").pop();
    const put = (c, v) => { const e = r.querySelector("." + c); e.value = v; e.dispatchEvent(new h.w.Event("input", { bubbles: true })); e.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
    put("r-name", "Excel"); put("r-amt", "1/16"); put("r-unit", "tsp"); put("r-every", "1");
    await h.tap("#edsave", 400);
    assert.ok(/Saved/.test(h.toast()), h.toast());
    const d = h.recs("tanks").find((x) => x.d.name === "Dutch 75").d.doses[0];
    assert.strictEqual(d.added, "2027-01-04"); assert.strictEqual(d.amount, 0.0625);
    const t = h.card()._model().tanks.find((x) => x.name === "Dutch 75"), x = t.doseAll[0];
    assert.ok(x.due && !x.late && x.next === "2027-01-04", JSON.stringify(x));
    const pg = await page(h, "Dutch 75");
    assert.ok(/Excel ?Due Today/.test(pg) && !/Overdue \d+d/.test(pg), pg.slice(pg.indexOf("Regular Doses"), pg.indexOf("Regular Doses") + 120));
    // a second save of the tank keeps the day it was added
    await h.tap("#editbtn", 200); await h.tap("#edsave", 400);
    assert.strictEqual(h.recs("tanks").find((x) => x.d.name === "Dutch 75").d.doses[0].added, "2027-01-04");
    // #10: the dose shows as typed, 0.0625 tsp (never 0.063)
    const shown = await page(h, "Dutch 75");
    assert.ok(/0\.0625 tsp/.test(shown) && !/0\.063 tsp/.test(shown), shown.slice(shown.indexOf("Regular Doses"), shown.indexOf("Regular Doses") + 160));
    console.log("ok - #7, #10");
  }
  console.log("test6405 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
