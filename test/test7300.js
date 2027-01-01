// Corkbark's hour-by-hour Temperature and Humidity line (test7300): on the Growth tab, above each 90-day chart, the
// readings of the first climate source (rclimate.js series) for the Last 24 Hours or Last 7 Days, over the target band
// as it steps between day and night (bandSteps). Checks, in Chromium: the switch, a gap breaks the line, the band steps
// at lights on / off, a tap and Previous / Next show the reading at that time, no hourly box without readings, and the
// stronger band (edges and labels) on the 90-day chart too. Made-up readings on the sample animals only.
const assert = require("assert"), path = require("path");
const SHOTS = process.env.SHOT_DIR || "";
(async () => {
  // store builds: the hour-by-hour chart goes only through the climate sources (rclimate.js), never Home Assistant code
  const fs = require("fs"), ROOT = path.join(__dirname, "..");
  const app = fs.readFileSync(ROOT + "/apps/reptile/www/rapp.js", "utf8"), i0 = app.indexOf("const HWIN = "), i1 = app.indexOf("// logged readings and the Govee sensor's", i0);
  assert.ok(i0 > 0 && i1 > i0, "the hourly chart's code found");
  assert.ok(!/LINK|CorkbarkLive|Home Assistant|haTemp|haRh|@test/.test(app.slice(i0, i1)), "no Home Assistant code in the hourly chart");
  const cl = fs.readFileSync(ROOT + "/apps/reptile/www/rclimate.js", "utf8").replace(/^\s*\/\/.*$/gm, "");
  assert.ok(!/CorkbarkLive|LINK|haTemp/.test(cl), "rclimate.js stays free of Home Assistant code");
  const { chromium } = require("playwright");
  const R = require("./kit-rig");
  const b = await chromium.launch();
  try {
    const h = await R.open(b, "corkbark", { dpr: SHOTS ? 2 : 1 });
    const { page } = h;
    // the phone's clock: Dec 24 2026, 3 PM in Arizona (the page's own zone is whatever Chromium runs in: hours below are
    // read with the page's getHours, so the test holds in any zone)
    const NOW = await page.evaluate(() => { const t = new Date(2026, 11, 24, 15, 0, 0).getTime(); window.__now = () => t; return t; });
    const id = await page.evaluate(() => window.__reptile.model.active[0].id);
    // a made-up source: readings every 30 minutes for 7 days, with a 5-hour gap 10 hours ago; humidity too
    await page.evaluate(([NOW, id]) => {
      const H = 3600000, pts = [];
      for (let ms = NOW - 7 * 24 * H; ms <= NOW - 20 * 60000; ms += H / 2) {
        if (ms > NOW - 10 * H && ms < NOW - 5 * H) continue;
        const hr = new Date(ms).getHours(), day = hr >= 7 && hr < 19;
        pts.push([ms, day ? 84 + (ms / H) % 3 : 72, day ? 55 : 70]);
      }
      const tgt = { dayStart: 7, dayEnd: 19, tDay: [80, 88], tNight: [68, 76], rhDay: [40, 60], rhNight: [60, 80] };
      window.__fakePts = pts;
      window.__reptile.climate.register({ id: "fake", label: "Test Sensor", has: (a) => a && a.id === id, current: () => null, history: (a, f, t) => (a.id === id ? pts.filter((p) => p[0] >= f && p[0] <= t) : null), targets: () => tgt }, { first: true });
    }, [NOW, id]);
    const open = async () => { await page.evaluate((id) => { const R = window.__reptile; R.ui.animal = id; R.ui.atab = "growth"; R.ui.view = "animal"; R.render(); }, id); await h.wait(300); };
    await page.evaluate((id) => { const b = window.__deep(`[data-act="animal"][data-id="${id}"]`)[0]; if (b) b.click(); }, id); await h.wait(500);
    await h.click('[data-act="atab"][data-t="growth"]', 400).catch(open);
    const info = () => page.evaluate(() => [...window.__deep(".ghourc")].map((c) => {
      const svg = c.querySelector("svg.ghour"), on = c.querySelector('[data-act="hwin"][aria-pressed="true"]');
      return { tk: c.dataset.hour, win: on && on.textContent, runs: svg ? +svg.dataset.runs : 0, lines: svg ? svg.querySelectorAll("polyline.gline.hr").length : 0, steps: svg ? [...svg.querySelectorAll("rect.gband")].map((r) => r.getAttribute("class").replace("gband ", "")) : [], edges: svg ? svg.querySelectorAll(".gbedge").length : 0, labs: svg ? svg.querySelectorAll(".gblab").length : 0, read: (c.querySelector(".gval") || {}).textContent || "", stat: (c.querySelector(".gstat") || {}).textContent || "", n: svg ? JSON.parse(svg.getAttribute("data-xs")).length : 0, text: c.textContent };
    }));
    let x = await info();
    assert.strictEqual(x.length, 2, "an hourly card for Temperature and for Humidity: " + JSON.stringify(x.map((c) => c.tk)));
    assert.deepStrictEqual(x.map((c) => c.tk), ["t", "rh"]);
    const t = x[0];
    assert.strictEqual(t.win, "Last 24 Hours", "Last 24 Hours by default");
    assert.ok(t.n >= 30 && t.n <= 48, "24 hours of half-hour readings less the gap: " + t.n);
    assert.strictEqual(t.runs, 2, "the 5-hour gap breaks the line in two");
    assert.strictEqual(t.lines, 2, "two polylines, none across the gap");
    // 24 hours back from 3 PM: day (to 7 PM), ramp 7-9 PM, night 9 PM-7 AM, ramp 7-9 AM, day 9 AM-3 PM
    assert.deepStrictEqual(t.steps, ["day", "ramp", "night", "ramp", "day"], "the band steps at the day / night change");
    assert.strictEqual(t.edges, 10, "a dashed edge at each step's low and high");
    assert.ok(t.labs >= 2, "the band's low and high labeled");
    assert.ok(/^Newest 8\d\.\d °F · /.test(t.read), "the newest reading: " + t.read);
    assert.ok(/Low 72\.0°F · High 8\d\.\d°F/.test(t.stat) && /Test Sensor/.test(t.stat), "low / high for the window: " + t.stat);
    const ninety = await page.evaluate(() => ({ charts: window.__deep("svg.gsvg:not(.ghour)").filter((x) => x.querySelector(".gband")).length, subs: window.__deep(".gsub").map((e) => e.textContent) }));
    assert.ok(ninety.subs.length >= ninety.charts && ninety.subs.every((t) => t === "Last 90 Days: Day And Night"), "each 90-day chart titled: " + JSON.stringify(ninety));
    const shot = async (n) => { if (!SHOTS) return; await page.evaluate(() => { const n = window.__deep(".k-nav, .nav, .k-fab, .fab"); n.forEach((e) => { e.style.visibility = "hidden"; }); }); const el = await page.$(".ghourc"); if (el) await el.screenshot({ path: path.join(SHOTS, n) }); };
    await shot("hourly-24h.png");

    // ---- a tap: the reading at that time; Previous / Next step through ----
    await page.evaluate(() => { window.__chartFrac = 0.2; window.__deep('.ghourc[data-hour="t"] [data-act="gpt"]')[0].click(); window.__chartFrac = null; }); await h.wait(300);
    x = await info();
    const picked = x[0].read;
    assert.ok(/^8\d\.\d °F · |^7\d\.\d °F · /.test(picked) && !/Newest/.test(picked), "the tapped reading with its time: " + picked);
    assert.ok(/\d{1,2}:\d\d (AM|PM)/.test(picked), "the time of day shown: " + picked);
    assert.ok(await page.evaluate(() => !!window.__deep('.ghourc[data-hour="t"] svg .gsel')[0]), "a guide line at the pick");
    await h.click('.ghourc[data-hour="t"] [data-act="gstep"][data-d="1"]', 300);
    x = await info();
    assert.notStrictEqual(x[0].read, picked, "Next moves to the next reading");
    await h.click('.ghourc[data-hour="t"] [data-act="gstep"][data-d="-1"]', 300);
    assert.strictEqual((await info())[0].read, picked, "Previous goes back");

    // ---- Last 7 Days ----
    await h.click('.ghourc[data-hour="t"] [data-act="hwin"][data-v="168"]', 400);
    x = await info();
    assert.strictEqual(x[0].win, "Last 7 Days");
    assert.strictEqual(x[1].win, "Last 7 Days", "one switch for both charts");
    assert.ok(x[0].n > 250, "7 days of readings: " + x[0].n);
    assert.ok(/^Newest/.test(x[0].read), "switching clears the pick");
    assert.ok(x[0].steps.filter((k) => k === "night").length >= 7, "a night step each night: " + x[0].steps.join());
    await shot("hourly-7d.png");
    await h.click('.ghourc[data-hour="t"] [data-act="hwin"][data-v="24"]', 400);
    assert.strictEqual((await info())[0].win, "Last 24 Hours");

    // ---- the 90-day chart's band: stronger fill with edges ----
    const band = await page.evaluate(() => { const r = window.__deep("svg.gsvg:not(.ghour) rect.gband")[0]; return r ? { op: +getComputedStyle(r).opacity, edges: r.parentNode.querySelectorAll(".gbedge").length } : null; });
    if (band) { assert.ok(band.op >= 0.2, "a clearly visible band: " + band.op); assert.ok(band.edges >= 2, "edge lines on the 90-day band"); }
    const hb = await page.evaluate(() => +getComputedStyle(window.__deep("svg.ghour rect.gband")[0]).opacity);
    assert.ok(hb >= 0.2, "the hourly band's fill is clearly visible: " + hb);

    // ---- no readings in either window: no hourly box ----
    await page.evaluate(() => { window.__fakePts.length = 0; window.__reptile.render(); }); await h.wait(300);
    assert.strictEqual((await info()).length, 0, "no empty hourly box");
    assert.deepStrictEqual(h.errors, [], "no page errors");
    await h.close();
  } finally { await b.close(); }
  console.log("ok test7300");
})().catch((e) => { console.error(e); process.exit(1); });
