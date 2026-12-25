// A big room with photos (26 tanks, ~800 log entries, a 1280 px photo on every tank, as Siphon saves them) on a CPU
// slowed 4x (about a mid-range Android phone), at 412 x 915: the taps, search keys and a save, timed. Used by test1081;
// run by itself to see the numbers:  node test/perf/photoroom.js      (REPS=3: 3 rounds, default 2)
// Budgets are "reference ms" on the machine they were set on (Dec 2026, the Claude Code cloud box), scaled by the same
// calibration as budget.js, about 2-3x what that machine measured after the Dec 24 2026 pass (docs/launch/performance.md).
const { open } = require("./harness.js");
const { make } = require("./bigroom.js");
const { calibrate, REF_CAL } = require("./budget.js");
// (before that pass, on that machine: openTank 460, tab 500-740, tabFromLog 520, closeTank 435, tanksTab 537, logSheet 500,
// sheetClose 529, searchOpen 699, logKind 960, saveWc 1347; after: 190, 40, 110, 80, 180, 80, 65, 75, 190, 170)
const BUDGET = { openTank: 500, tab: 150, tabFromLog: 350, closeTank: 250, tanksTab: 600, logSheet: 250, sheetClose: 250, searchOpen: 350, searchKey: 200, logKind: 500, saveWc: 600, scrollFrame: 120 };
// a step timed several times a round (a tab, a search key): the median of all; any other: the quickest round
const MANY = ["tab", "searchKey"];
async function check({ browser, rate = 4, reps = Number(process.env.REPS || 2) } = {}) {
  const lists = make({ tanks: 26, log: 800, tests: 120, money: 80, rows: 130, plants: 78, supplies: 20 });
  const h = await open({ lists, rate: 1, width: 412, height: 915, browser });
  const res = {}, put = (k, v) => (res[k] = res[k] || []).push(v);
  try {
    // the photos first, at full speed: one per tank, a 1280 x 960 JPEG with enough detail to be the usual size
    await h.page.goto(h.base, { waitUntil: "load" });
    await h.page.waitForFunction(() => window.ARC && window.ARC.photos);
    await h.page.evaluate(async (ids) => {
      const P = window.ARC.photos, c = document.createElement("canvas"); c.width = 1280; c.height = 960; const g = c.getContext("2d");
      for (const [n, id] of ids.entries()) {
        for (let i = 0; i < 300; i++) { g.fillStyle = `hsl(${(n * 37 + i * 13) % 360},60%,${30 + (i % 40)}%)`; g.fillRect((i * 97 + n * 11) % 1280, (i * 53 + n) % 960, 60 + (i % 90), 40 + (i % 70)); }
        await P.add(P.tankKey(id), c.toDataURL("image/jpeg", 0.8));
      }
    }, lists.tanks.map((r) => JSON.parse(r.description).id));
    if (rate > 1) await h.cdp.send("Emulation.setCPUThrottlingRate", { rate });
    await h.launch();
    await h.wait(5000); // (the start-up work, and the photos' smaller copies)
    const cal = [await calibrate(h), await calibrate(h), await calibrate(h)].sort((a, b) => a - b)[1];
    const ov = "R.getElementById('ov')", noOv = "!R.getElementById('ov')", T = async (k, a, u) => put(k, await h.time(a, u));
    const sel = (k) => `R.getElementById('tt-${k}').getAttribute('aria-selected') === 'true'`;
    for (let rep = 0; rep < reps; rep++) {
      put("scrollFrame", await h.page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => r(performance.now())));
        const se = document.scrollingElement; let worst = 0, last = await frame();
        for (let y = 0; y < se.scrollHeight; y += 300) { window.scrollTo(0, y); const t = await frame(); worst = Math.max(worst, t - last); last = t; }
        window.scrollTo(0, 0); await frame(); return Math.round(worst);
      }));
      await T("openTank", "R.querySelectorAll('[data-open]')[3].click()", ov);
      await T("tab", "R.getElementById('tt-water').click()", sel("water"));
      await T("tab", "R.getElementById('tt-log').click()", sel("log"));
      await T("tabFromLog", "R.getElementById('tt-livestock').click()", sel("livestock"));
      await T("tab", "R.getElementById('tt-overview').click()", sel("overview"));
      await T("closeTank", "R.getElementById('close').click()", noOv);
      await T("tanksTab", "document.getElementById('nav_today').click(); await new Promise((r) => setTimeout(r, 0)); document.getElementById('nav_tanks').click()", "R.querySelector('[data-open]')");
      await T("logSheet", "R.getElementById('appfab').click()", "R.getElementById('sheetov')");
      await T("sheetClose", "R.getElementById('sheetclose').click()", "!R.getElementById('sheetov')");
      await T("searchOpen", "R.getElementById('searchbtn').click()", "R.getElementById('sq')");
      await h.wait(300);
      for (const q of ["c", "ch", "che", "cher"]) await T("searchKey", `const q = R.getElementById('sq'); q.value = ${JSON.stringify(q)}; q.dispatchEvent(new Event('input', { bubbles: true }))`, "true");
      await T("closeSearch", "R.getElementById('close').click()", noOv);
      // a Water Change from the Log sheet, saved (to its toast)
      await T("logKind", "R.getElementById('appfab').click(); await new Promise((r) => setTimeout(r, 0)); R.querySelector('[data-logkind=wc]').click()", "R.getElementById('logbtn')");
      await h.page.evaluate(() => { const R = document.querySelector("fish-room-card").shadowRoot; R.getElementById("f_pct").value = "25"; document.getElementById("toast").classList.add("hidden"); window.__t.writes.length = 0; });
      await T("saveWc", "R.getElementById('logbtn').click()", "!document.getElementById('toast').classList.contains('hidden')");
      put("saveWrites", await h.page.evaluate(() => window.__t.writes.filter((w) => /fishroom\/log\.json/.test(w[0])).length));
      await h.wait(400);
      await T("closeTank", "R.getElementById('close').click()", noOv);
      await h.wait(300);
    }
    const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
    const times = Object.fromEntries(Object.entries(res).map(([k, v]) => [k, MANY.includes(k) ? med(v) : Math.min(...v)]));
    const speed = +(cal / REF_CAL).toFixed(2), over = [];
    for (const [k, b] of Object.entries(BUDGET)) { const lim = Math.round(b * Math.max(0.5, speed)); if (!(times[k] >= 0) || times[k] > lim) over.push(`${k}: ${times[k]} ms (budget ${lim} ms at speed ${speed})`); }
    return { times, all: res, cal, speed, over, errors: h.errors };
  } finally { await h.close(); }
}
module.exports = { check, BUDGET };
if (require.main === module) check().then((r) => console.log(JSON.stringify(r, null, 1))).catch((e) => { console.error(e); process.exit(1); });
