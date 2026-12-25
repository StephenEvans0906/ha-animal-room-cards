// test1081: the big room with photos (26 tanks, a photo on each, ~800 log entries) in Chromium with the CPU slowed 4x:
// taps, tank page tabs, the Log sheet, search keys and a save stay inside their time budgets (test/perf/photoroom.js,
// scaled by a calibration run in the same page, as test790). CI fails if Chromium is missing, like test790.
const assert = require("assert");
(async () => {
  if (process.env.NO_BROWSER) { console.log("test1081 skipped (NO_BROWSER)"); return; }
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) {}
  let browser = null; if (chromium) { try { browser = await chromium.launch(); } catch (e) { browser = null; } }
  if (!browser && process.env.CI) throw new Error("test1081: Chromium must be installed in CI (see .github/workflows/test.yml)");
  if (!browser) { console.log("test1081: Chromium not available, skipped"); return; }
  try {
    const { check } = require("./perf/photoroom.js");
    const res = await check({ browser });
    console.log("test1081 timings", JSON.stringify(res.times), "speed", res.speed);
    assert.deepStrictEqual(res.errors, [], "no page errors");
    assert.ok(res.all.saveWrites.every((n) => n === 2), `a save writes the log once (main and spare copy): ${res.all.saveWrites}`);
    assert.deepStrictEqual(res.over, [], `over budget on the 4x-slowed room with photos:\n${res.over.join("\n")}`);
  } finally { await browser.close(); }
  console.log("test1081 ok");
})().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
